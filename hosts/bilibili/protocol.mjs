/**
 * B 站直播弹幕协议的最小实现（只处理 v1 的 JSON 包）。
 *
 * 包格式：16 字节头 + body
 *   uint32 总长 | uint16 头长(16) | uint16 版本 | uint32 操作码 | uint32 序号
 * 版本 2 = zlib，版本 3 = brotli；内容仍是嵌套的同类包。
 */
import { inflateSync, brotliDecompressSync } from 'node:zlib'

export const OP = {
  HEARTBEAT: 2,
  HEARTBEAT_REPLY: 3,
  MESSAGE: 5,
  AUTH: 7,
  AUTH_REPLY: 8,
}

export function encodePacket(op, body = Buffer.alloc(0), version = 1, sequence = 1) {
  const data = Buffer.isBuffer(body) ? body : Buffer.from(body)
  const out = Buffer.alloc(16 + data.length)
  out.writeUInt32BE(out.length, 0)
  out.writeUInt16BE(16, 4)
  out.writeUInt16BE(version, 6)
  out.writeUInt32BE(op, 8)
  out.writeUInt32BE(sequence, 12)
  data.copy(out, 16)
  return out
}

export function authPacket({ roomId, uid = 0, token = '', protover = 3 }) {
  return encodePacket(OP.AUTH, Buffer.from(JSON.stringify({
    uid: Number(uid) || 0,
    roomid: Number(roomId),
    protover,
    platform: 'web',
    type: 2,
    key: token,
  })), 1, 1)
}

export function heartbeatPacket() {
  return encodePacket(OP.HEARTBEAT, Buffer.alloc(0), 1, 1)
}

/** 解开一层或多层包；坏包直接跳过，不炸整条连接。 */
export function decodePackets(input, depth = 0) {
  const buf = Buffer.from(input)
  const out = []
  let offset = 0
  while (offset + 16 <= buf.length) {
    const total = buf.readUInt32BE(offset)
    const header = buf.readUInt16BE(offset + 4)
    const version = buf.readUInt16BE(offset + 6)
    const op = buf.readUInt32BE(offset + 8)
    const seq = buf.readUInt32BE(offset + 12)
    if (total < 16 || header < 16 || offset + total > buf.length) break
    const body = buf.subarray(offset + header, offset + total)
    offset += total
    if ((version === 2 || version === 3) && depth < 3) {
      try {
        const unpacked = version === 2 ? inflateSync(body) : brotliDecompressSync(body)
        out.push(...decodePackets(unpacked, depth + 1))
      } catch {
        // 压缩包损坏：跳过，不让心跳/后续消息一起断。
      }
      continue
    }
    out.push({ op, version, seq, body })
  }
  return out
}

export function packetJson(packet) {
  try { return JSON.parse(packet.body.toString('utf8')) } catch { return null }
}

/** DANMU_MSG -> 统一入站字段；其它 cmd 返回 null。 */
export function parseDanmaku(data) {
  if (!data || typeof data !== 'object') return null
  const cmd = String(data.cmd || '').split(':')[0]
  if (cmd !== 'DANMU_MSG') return null
  const info = Array.isArray(data.info) ? data.info : []
  const user = Array.isArray(info[2]) ? info[2] : []
  const text = String(info[1] ?? '').trim()
  if (!text) return null
  return {
    type: 'danmaku',
    text,
    uid: String(user[0] ?? ''),
    uname: String(user[1] ?? ''),
    timestamp: Number(info[0]?.[4] ?? Date.now()),
    medal: String(info[3]?.[1] ?? ''),
    raw: data,
  }
}

/** 从 Cookie 取 bili_jct（发弹幕的 CSRF token）。 */
export function csrfFromCookie(cookie = '') {
  const m = String(cookie).match(/(?:^|;\s*)bili_jct=([^;]+)/)
  return m ? decodeURIComponent(m[1]) : ''
}

/** 从 getDanmuInfo 的 host_list 选第一个可用的 wss 地址。 */
export function pickWss(hostList = []) {
  const host = hostList.find((h) => h && h.host) || null
  if (!host) return 'wss://broadcastlv.chat.bilibili.com/sub'
  const port = host.wss_port || 443
  return `wss://${host.host}:${port}/sub`
}
