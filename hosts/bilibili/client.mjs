/**
 * B 站直播弹幕客户端：取房间 token → 连 wss → 认证/心跳 → 解析 DANMU_MSG。
 * 只读默认；sendDanmaku 是显式调用的副作用，调用方负责节流与内容审核。
 */
import { EventEmitter } from 'node:events'
import {
  authPacket, csrfFromCookie, decodePackets, heartbeatPacket, packetJson, parseDanmaku, pickWss,
} from './protocol.mjs'

const API = 'https://api.live.bilibili.com'
const UA = 'Mozilla/5.0 (compatible; FusionCompanion/0.1; +https://github.com/feiyu-whale-05/fusion-companion)'

export class BilibiliLiveClient extends EventEmitter {
  constructor({
    roomId,
    cookie = '',
    uid = 0,
    heartbeatMs = 30_000,
    reconnectMaxMs = 30_000,
    logger = console,
    fetchImpl = globalThis.fetch,
    WebSocketImpl = globalThis.WebSocket,
  } = {}) {
    super()
    this.roomId = String(roomId || '').trim()
    this.cookie = cookie
    this.uid = uid
    this.heartbeatMs = heartbeatMs
    this.reconnectMaxMs = reconnectMaxMs
    this.logger = logger
    this.fetch = fetchImpl
    this.WebSocket = WebSocketImpl
    this.ws = null
    this.running = false
    this.heartbeatTimer = null
    this._loop = null
    this._token = ''
    this._wss = ''
    this._backoff = 1000
  }

  async _json(url, init = {}) {
    const res = await this.fetch(url, {
      ...init,
      headers: {
        'User-Agent': UA,
        Referer: `https://live.bilibili.com/${this.roomId}`,
        ...(this.cookie ? { Cookie: this.cookie } : {}),
        ...(init.headers || {}),
      },
    })
    if (!res.ok) throw new Error(`Bilibili HTTP ${res.status}`)
    const body = await res.json()
    if (body && body.code !== 0) throw new Error(`Bilibili API ${body.code}: ${body.message || ''}`)
    return body
  }

  async resolveRoom() {
    const body = await this._json(`${API}/room/v1/Room/room_init?id=${encodeURIComponent(this.roomId)}`)
    const id = body?.data?.room_id
    if (id) this.roomId = String(id)
    return this.roomId
  }

  async prepare() {
    if (!this.roomId) throw new Error('缺少 Bilibili 直播间号（roomId）')
    await this.resolveRoom()
    const body = await this._json(`${API}/xlive/web-room/v1/index/getDanmuInfo?id=${encodeURIComponent(this.roomId)}&type=0`)
    this._token = String(body?.data?.token || '')
    this._wss = pickWss(body?.data?.host_list || [])
    if (!this._token) throw new Error('getDanmuInfo 没有返回 token；检查房间号和 Cookie')
  }

  start() {
    if (this.running) return this
    if (!this.WebSocket) {
      throw new Error('当前 Node 没有全局 WebSocket；请用 Node >=22.19，或在支持 WebSocket 的宿主里运行')
    }
    this.running = true
    this._loop = this._run()
    return this
  }

  async _run() {
    while (this.running) {
      try {
        await this.prepare()
        await this._connectOnce()
        this._backoff = 1000
      } catch (err) {
        this.emit('error', err)
        if (!this.running) break
        const wait = this._backoff
        this._backoff = Math.min(this.reconnectMaxMs, this._backoff * 2)
        this.logger.warn?.(`[bilibili] ${err?.message || err}；${Math.round(wait / 1000)}s 后重连`)
        await new Promise((r) => setTimeout(r, wait))
      }
    }
  }

  _connectOnce() {
    return new Promise((resolve, reject) => {
      const ws = new this.WebSocket(this._wss)
      this.ws = ws
      let settled = false
      const done = (err) => {
        if (settled) return
        settled = true
        clearTimeout(connectTimer)
        clearInterval(this.heartbeatTimer)
        this.heartbeatTimer = null
        this.ws = null
        if (err) reject(err)
        else resolve()
      }
      const connectTimer = setTimeout(() => {
        try { ws.close() } catch {}
        done(new Error('WebSocket 连接超时'))
      }, 15_000)

      const onOpen = () => {
        clearTimeout(connectTimer)
        ws.send(authPacket({ roomId: this.roomId, uid: this.uid, token: this._token }))
        this.heartbeatTimer = setInterval(() => {
          try { ws.send(heartbeatPacket()) } catch {}
        }, this.heartbeatMs)
        this.emit('open', { roomId: this.roomId, url: this._wss })
      }

      const onMessage = async (event) => {
        let buf
        try {
          const data = event?.data
          if (Buffer.isBuffer(data)) buf = data
          else if (data instanceof ArrayBuffer) buf = Buffer.from(data)
          else if (ArrayBuffer.isView(data)) buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
          else if (typeof data === 'string') buf = Buffer.from(data, 'utf8')
          else if (data?.arrayBuffer) buf = Buffer.from(await data.arrayBuffer())
          else return
        } catch {
          return
        }
        for (const packet of decodePackets(buf)) {
          if (packet.op === 8) {
            this.emit('ready', { roomId: this.roomId })
            continue
          }
          if (packet.op !== 5) continue
          const payload = packetJson(packet)
          const msg = parseDanmaku(payload)
          if (msg) this.emit('danmaku', msg)
        }
      }

      const onError = (err) => {
        this.emit('socket-error', err)
        // 让 close 处理重连；有些实现只发 error 不 close。
        done(new Error(err?.message || 'WebSocket error'))
      }
      const onClose = () => done(new Error('WebSocket closed'))

      if (typeof ws.addEventListener === 'function') {
        ws.addEventListener('open', onOpen)
        ws.addEventListener('message', onMessage)
        ws.addEventListener('error', onError)
        ws.addEventListener('close', onClose)
      } else {
        ws.onopen = onOpen
        ws.onmessage = onMessage
        ws.onerror = onError
        ws.onclose = onClose
      }
    })
  }

  async sendDanmaku(text) {
    const msg = String(text || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 20)
    if (!msg) throw new Error('弹幕为空')
    const csrf = csrfFromCookie(this.cookie)
    if (!csrf) throw new Error('Cookie 里没有 bili_jct，无法发送弹幕')
    const form = new URLSearchParams({
      roomid: this.roomId,
      msg,
      color: '16777215',
      fontsize: '25',
      mode: '1',
      rnd: String(Math.floor(Date.now() / 1000)),
      csrf_token: csrf,
      csrf,
    })
    const body = await this._json(`${API}/msg/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://live.bilibili.com' },
      body,
    })
    return { ok: true, msg, code: body.code }
  }

  async stop() {
    this.running = false
    clearInterval(this.heartbeatTimer)
    this.heartbeatTimer = null
    try { this.ws?.close?.(1000, 'bye') } catch {}
    this.ws = null
    if (this._loop) await this._loop.catch(() => {})
  }
}

export function createBilibiliLive(options) {
  return new BilibiliLiveClient(options)
}
