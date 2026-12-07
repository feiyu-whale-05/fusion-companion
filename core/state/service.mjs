/**
 * fusion-state：统一内核的 HTTP 状态服务。
 *
 * 它不实现 VPN、不做 NAT 穿透：只监听一个可配置的 host:port。
 * 这个 host 可以是 127.0.0.1、WireGuard 的 10.8.0.1、Tailscale 的 100.x，
 * 或者被 Cloudflare Tunnel / 反向代理包一层；通道由用户自己提供。
 *
 * 职责：
 *  - 唯一写入口：宿主把动作/事件发到这里，由这里调用 FusionContext 落账；
 *  - rev 单调递增，配合 eventId 做幂等、配合 baseRev 做冲突检测；
 *  - 给客户端提供状态快照、注入行、工具表和 SSE 增量；
 *  - 保留 /api/fusion/* 兼容端点，让 AstrBot / SnowLuma / NapCat 现有桥接可直接改指过来。
 */
import { createServer as createHttpServer } from 'node:http'
import { createServer as createHttpsServer } from 'node:https'
import { existsSync, readFileSync } from 'node:fs'
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import { EventStore } from './store.mjs'

const MAX_BODY = 1024 * 1024
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

export class StateService {
  constructor({
    fusion,
    dataDir,
    host = '127.0.0.1',
    port = 12742,
    auth = {},
    allowCidrs = [],
    tls = null,
    historyLimit = 2000,
    trustProxy = false,
    allowedOrigins = [],
    logger = console,
  }) {
    this.fusion = fusion
    this.host = host
    this.port = Number(port) || 0
    this.auth = auth ?? {}
    this.allowCidrs = allowCidrs ?? []
    this.tls = tls
    this.trustProxy = Boolean(trustProxy)
    this.allowedOrigins = Array.isArray(allowedOrigins) ? allowedOrigins : []
    this.logger = logger
    this.store = new EventStore(dataDir, { historyLimit })
    this.server = null
    this.startedAt = 0
    this.sseClients = new Set()
    this.heartbeat = null
    this.reducers = this._buildReducers()
  }

  _buildReducers() {
    const f = this.fusion
    return {
      'body.event': (p) => f.body.applyBodyEvent(p),
      'body.touch': (p) => f.tools.dispatch('body_touch', p),
      'body.distance': (p) => f.tools.dispatch('body_distance', p),
      'body.dim': (p) => f.tools.dispatch('body_dim', p?.set ? p : { set: p }),
      'body.feel': (p) => f.tools.dispatch('body_feel', p),
      'body.reset': () => f.tools.dispatch('body_reset', {}),
      'memory.remember': (p) => f.memory.remember(p),
      'memory.narrate': (p) => f.memory.narrate(p.text, p.refs ?? []),
      'memory.transform': (p) => f.memory.transform(p.seedId, p.insight),
      'mood.judge': (p) => f.mood.applyJudge(p),
      'mood.feel': (p) => f.mood.feel(p),
      'mood.thought': (p) => f.mood.addThought(p.text, p.kind),
      'reach.schedule': (p) => f.reach.schedule(p),
      'channel.inbound': (p) => f.channel.accept(p),
      'tool': (p) => f.tools.dispatch(p.name, p.args ?? {}),
    }
  }

  async start() {
    if (this.server) return this
    if (this.trustProxy && (this.auth?.mode || 'none') !== 'bearer') {
      throw new Error('trustProxy requires bearer auth; do not trust proxy headers in none mode')
    }
    this.store.open()
    if (this.store.repairs.length) {
      this.logger?.warn?.('[fusion-state] repaired event log', this.store.repairs)
    }
    const handler = (req, res) => {
      this._handle(req, res).catch((err) => {
        if (!err.status || err.status >= 500) this.logger?.error?.('[fusion-state] request failed', err)
        if (!res.headersSent) {
          const payload = { ok: false, error: err.code || err.message || 'internal' }
          if (err.rev !== undefined) payload.rev = err.rev
          if (err.partial !== undefined) payload.partial = err.partial
          this._json(res, err.status || 500, payload)
        } else res.end()
      })
    }

    if (this.tls?.enabled) {
      if (!this.tls.cert || !this.tls.key) throw new Error('tls.enabled requires cert and key')
      this.server = createHttpsServer({ cert: readFileSync(this.tls.cert), key: readFileSync(this.tls.key) }, handler)
    } else {
      this.server = createHttpServer(handler)
    }

    await new Promise((resolve, reject) => {
      const onError = (err) => reject(err)
      this.server.once('error', onError)
      this.server.listen(this.port, this.host, () => {
        this.server.off('error', onError)
        resolve()
      })
    })

    this.port = this.server.address().port
    this.startedAt = Date.now()
    this.heartbeat = setInterval(() => this._sseHeartbeat(), 15000)
    this.heartbeat.unref?.()
    return this
  }

  address() {
    const a = this.server?.address()
    if (!a || typeof a === 'string') return { host: this.host, port: this.port }
    return { host: a.address, port: a.port }
  }

  async stop() {
    if (!this.server) return
    if (this.heartbeat) clearInterval(this.heartbeat)
    this.heartbeat = null
    for (const res of this.sseClients) {
      try { res.end() } catch { /* noop */ }
    }
    this.sseClients.clear()
    const server = this.server
    this.server = null
    server.closeAllConnections?.()
    await new Promise((resolve) => server.close(resolve))
    this.store.close()
  }

  // ---------------------------------------------------------------- HTTP

  async _handle(req, res) {
    const url = new URL(req.url || '/', 'http://localhost')
    const socketIp = normalizeIp(req.socket.remoteAddress)
    const proxiedIp = this._forwardedIp(req)
    if (proxiedIp && !this.trustProxy) {
      return this._json(res, 403, { ok: false, error: 'proxy-not-trusted' })
    }
    const remote = this.trustProxy ? (proxiedIp || socketIp) : socketIp

    if (!this._networkAllowed(remote)) {
      return this._json(res, 403, { ok: false, error: 'network-not-allowed' })
    }

    if (!this._originAllowed(req)) {
      return this._json(res, 403, { ok: false, error: 'origin-not-allowed' })
    }

    if (req.method === 'GET' && url.pathname === '/v1/health') {
      return this._json(res, 200, { ok: true })
    }

    if (req.method === 'POST') {
      const ct = String(req.headers['content-type'] || '').toLowerCase()
      if (!ct.includes('application/json')) {
        return this._json(res, 415, { ok: false, error: 'json-content-type-required' })
      }
    }

    const principal = this._authenticate(req, remote)
    if (!principal) return this._json(res, 401, { ok: false, error: 'unauthorized' })

    // 统一协议
    if (req.method === 'GET' && url.pathname === '/v1/state') {
      const since = Number(url.searchParams.get('since') || 0)
      if (since > this.store.rev) return this._json(res, 409, { ok: false, error: 'revision-ahead', rev: this.store.rev })
      const gap = since > 0 && this.store.hasGap(since)
      return this._json(res, 200, {
        ok: true,
        rev: this.store.rev,
        ...this._summary(),
        events: gap ? [] : (since ? this.store.since(since) : []),
        gap,
        oldestAvailableRev: this.store.oldestRev(),
      })
    }

    if (req.method === 'GET' && url.pathname === '/v1/tools') {
      return this._json(res, 200, this._toolList())
    }

    if (req.method === 'GET' && url.pathname === '/v1/stream') {
      return this._openSse(req, res)
    }

    if (req.method === 'POST' && url.pathname === '/v1/events') {
      const body = await this._readJson(req)
      const list = Array.isArray(body.events) ? body.events : [body]

      // 批量 baseRev 只校验一次：否则第一条提交后 rev 变化，第二条必然 409，
      // 客户端会以为整批失败，实际前半已经落账。
      if (body.baseRev !== undefined && Number(body.baseRev) !== this.store.rev) {
        const err = new Error('revision-conflict')
        err.status = 409
        err.code = 'revision-conflict'
        err.rev = this.store.rev
        throw err
      }

      // 先做一次静态校验，避免中间才因为未知类型留下半批。
      for (const ev of list) {
        if (!this.reducers[String(ev?.type || '')]) {
          const err = new Error(`unknown event type: ${ev?.type || ''}`)
          err.status = 400
          err.code = 'unknown-event-type'
          throw err
        }
      }

      const results = []
      try {
        for (const ev of list) {
          const normalized = body.baseRev === undefined ? ev : { ...ev, baseRev: undefined }
          results.push(await this._apply(normalized, principal))
        }
      } catch (err) {
        err.partial = results.length
        throw err
      }
      return this._json(res, 200, {
        ok: true, rev: this.store.rev, results, ...this._summary(),
      })
    }

    const toolMatch = url.pathname.match(/^\/v1\/tools\/(.+)$/)
    if (req.method === 'POST' && toolMatch) {
      const body = await this._readJson(req)
      const name = decodeURIComponent(toolMatch[1])
      const result = await this._apply({
        id: body.eventId,
        type: 'tool',
        deviceId: body.deviceId,
        baseRev: body.baseRev,
        payload: { name, args: body.args ?? body },
      }, principal)
      return this._json(res, 200, { ok: true, rev: this.store.rev, ...result, ...this._summary() })
    }

    // 兼容旧桥接（AstrBot / SnowLuma / NapCat）
    if (req.method === 'GET' && url.pathname === '/api/fusion/state') {
      return this._json(res, 200, this.fusion.snapshot())
    }
    if (req.method === 'GET' && url.pathname === '/api/fusion/tools') {
      return this._json(res, 200, this._toolList())
    }
    const legacyTool = url.pathname.match(/^\/api\/fusion\/tools\/(.+)$/)
    if (req.method === 'POST' && legacyTool) {
      const body = await this._readJson(req)
      const result = await this._apply({
        type: 'tool',
        payload: { name: decodeURIComponent(legacyTool[1]), args: body },
      }, principal)
      return this._json(res, 200, result.result ?? { ok: false })
    }
    if (req.method === 'POST' && url.pathname === '/api/fusion/inbound') {
      const body = await this._readJson(req)
      const result = await this._apply({ type: 'channel.inbound', payload: body }, principal)
      return this._json(res, 200, {
        accepted: Boolean(result.result?.accepted),
        injection: this.fusion.injectionText(),
        mood: this.fusion.mood.snapshot(),
      })
    }
    if (req.method === 'POST' && url.pathname === '/api/fusion/mood/judge') {
      const body = await this._readJson(req)
      const result = await this._apply({ type: 'mood.judge', payload: body }, principal)
      return this._json(res, 200, result.result)
    }
    if (req.method === 'POST' && url.pathname === '/api/fusion/reach') {
      const body = await this._readJson(req)
      const result = await this._apply({ type: 'reach.schedule', payload: body }, principal)
      return this._json(res, 200, result.result)
    }

    return this._json(res, 404, { ok: false, error: 'not-found' })
  }

  _summary() {
    return {
      state: this.fusion.snapshot(),
      injection: this.fusion.injectionText(),
      sections: this.fusion.composeInjection(),
    }
  }

  _toolList() {
    return this.fusion.tools.list().map((t) => ({
      name: t.name, description: t.description, parameters: t.parameters,
    }))
  }

  async _apply(event, principal) {
    const id = event.id ? String(event.id) : randomUUID()
    if (this.store.has(id)) {
      return { id, duplicate: true, rev: this.store.rev, result: null }
    }
    if (event.baseRev !== undefined && Number(event.baseRev) !== this.store.rev) {
      const err = new Error('revision-conflict')
      err.status = 409
      err.code = 'revision-conflict'
      err.rev = this.store.rev
      throw err
    }

    const type = String(event.type || '')
    const reducer = this.reducers[type]
    if (!reducer) {
      const err = new Error(`unknown event type: ${type}`)
      err.status = 400
      err.code = 'unknown-event-type'
      throw err
    }

    let result
    try {
      result = await reducer(event.payload ?? {})
    } catch (err) {
      err.status = err.status || 400
      err.code = err.code || 'event-failed'
      throw err
    }

    const record = {
      rev: this.store.rev + 1,
      id,
      type,
      deviceId: event.deviceId || principal?.deviceId || 'unknown',
      at: Number(event.at) || Date.now(),
      serverAt: Date.now(),
      payload: event.payload ?? {},
    }
    this.store.append(record)
    this._broadcast({ type: 'event', rev: record.rev, event: record })
    return { id, duplicate: false, rev: record.rev, result: result ?? null }
  }

  _openSse(req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    res.write(`retry: 3000\n\n`)
    res.write(`data: ${JSON.stringify({ type: 'hello', rev: this.store.rev })}\n\n`)
    this.sseClients.add(res)
    req.on('close', () => this.sseClients.delete(res))
  }

  _broadcast(payload) {
    const line = `data: ${JSON.stringify(payload)}\n\n`
    for (const res of this.sseClients) {
      try { res.write(line) } catch { this.sseClients.delete(res) }
    }
  }

  _sseHeartbeat() {
    for (const res of this.sseClients) {
      try { res.write(': ping\n\n') } catch { this.sseClients.delete(res) }
    }
  }

  _forwardedIp(req) {
    const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
    const real = String(req.headers['x-real-ip'] || '').trim()
    return normalizeIp(xff || real || '')
  }

  _originAllowed(req) {
    if (String(req.headers['sec-fetch-site'] || '').toLowerCase() === 'cross-site') return false
    const origin = String(req.headers.origin || '').trim()
    if (!origin) return true
    if (this.allowedOrigins.includes(origin)) return true
    try {
      const u = new URL(origin)
      return u.host === String(req.headers.host || '')
    } catch {
      return false
    }
  }

  _networkAllowed(remote) {
    if (!remote || LOOPBACK.has(remote) || remote.startsWith('127.')) return true
    if (!this.allowCidrs.length) return false
    return this.allowCidrs.some((cidr) => cidrContains(cidr, remote))
  }

  _authenticate(req, remote = normalizeIp(req.socket.remoteAddress)) {
    const mode = this.auth?.mode || 'none'
    if (mode === 'none') {
      if (this.auth?.allowAnonymous) return { deviceId: 'anonymous' }
      return LOOPBACK.has(remote) || remote.startsWith('127.') ? { deviceId: 'local' } : null
    }
    if (mode !== 'bearer') return null

    const header = String(req.headers.authorization || '')
    const m = header.match(/^Bearer\s+(.+)$/i)
    if (!m) return null
    const digest = sha256(m[1].trim())
    const tokens = this._tokens()
    for (const t of tokens) {
      if (safeEqual(digest, t.sha256)) return { deviceId: t.deviceId }
    }
    return null
  }

  _tokens() {
    const list = []
    const add = (token, deviceId) => {
      if (token) list.push({ deviceId: deviceId || 'default', sha256: sha256(String(token)) })
    }
    add(this.auth?.token, this.auth?.deviceId)
    const envName = this.auth?.tokenEnv || 'FUSION_STATE_TOKEN'
    add(process.env[envName], this.auth?.deviceId)
    if (this.auth?.tokensFile && existsSync(this.auth.tokensFile)) {
      try {
        const raw = JSON.parse(readFileSync(this.auth.tokensFile, 'utf8'))
        if (Array.isArray(raw?.tokens)) {
          for (const t of raw.tokens) {
            if (t?.sha256) list.push({ deviceId: t.deviceId || 'default', sha256: String(t.sha256) })
            else add(t?.token, t?.deviceId)
          }
        } else if (Array.isArray(raw)) {
          for (const t of raw) {
            if (t?.sha256) list.push({ deviceId: t.deviceId || 'default', sha256: String(t.sha256) })
            else add(t?.token, t?.deviceId)
          }
        } else if (raw && typeof raw === 'object') {
          for (const [key, value] of Object.entries(raw)) {
            if (typeof value === 'string') list.push({ deviceId: value, sha256: key })
          }
        }
      } catch (err) {
        this.logger?.warn?.('[fusion-state] tokensFile parse failed', err?.message ?? err)
      }
    }
    return list
  }

  _json(res, status, payload) {
    const body = JSON.stringify(payload)
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Length', Buffer.byteLength(body))
    res.end(body)
  }

  async _readJson(req) {
    let raw = ''
    for await (const chunk of req) {
      raw += chunk
      if (raw.length > MAX_BODY) {
        const err = new Error('payload-too-large')
        err.status = 413
        throw err
      }
    }
    try {
      return raw ? JSON.parse(raw) : {}
    } catch {
      const err = new Error('invalid-json')
      err.status = 400
      throw err
    }
  }
}

export function createStateService(opts) {
  return new StateService(opts)
}

function sha256(text) {
  return createHash('sha256').update(String(text)).digest('hex')
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a))
  const bb = Buffer.from(String(b))
  if (ba.length !== bb.length) return false
  return timingSafeEqual(ba, bb)
}

function normalizeIp(ip) {
  if (!ip) return ''
  return ip.startsWith('::ffff:') ? ip.slice(7) : ip
}

function ipv4ToInt(ip) {
  const parts = String(ip).split('.')
  if (parts.length !== 4) return null
  let n = 0
  for (const p of parts) {
    const v = Number(p)
    if (!Number.isInteger(v) || v < 0 || v > 255) return null
    n = (n << 8) + v
  }
  return n >>> 0
}

function cidrContains(cidr, ip) {
  const [base, bitsRaw] = String(cidr).split('/')
  const bits = Number(bitsRaw)
  const baseInt = ipv4ToInt(base)
  const ipInt = ipv4ToInt(ip)
  if (baseInt === null || ipInt === null || !Number.isInteger(bits) || bits < 0 || bits > 32) return false
  if (bits === 0) return true
  const mask = (0xffffffff << (32 - bits)) >>> 0
  return (baseInt & mask) === (ipInt & mask)
}
