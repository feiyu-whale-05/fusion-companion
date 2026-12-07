#!/usr/bin/env node
/**
 * Bilibili 直播弹幕 → 共栖内核的最小桥。
 *
 * 默认只读：把触发消息交给 ChannelFacade（记忆/心情/注入），不自动发弹幕。
 * `--echo` 是联调开关：把注入摘要截到 20 字发回直播间；务必先确认不会刷屏。
 *
 * 用法：
 *   BILI_COOKIE='SESSDATA=...; bili_jct=...' \
 *     node hosts/bilibili/standalone.mjs --room 12345
 */
import { createContext } from '../../core/context.js'
import { config } from '../../core/common/config.js'
import { BilibiliLiveClient } from './client.mjs'

const args = parseArgs(process.argv.slice(2))
const cfg = config().modules?.channel?.bilibili ?? {}
const roomId = args.room || process.env.BILI_ROOM_ID || cfg.roomId
const cookie = process.env[cfg.cookieEnv || 'BILI_COOKIE'] || ''
const keywords = Array.isArray(cfg.keywords) ? cfg.keywords : ['大肥鱼', '鲸鱼娘', '共栖']
const echo = Boolean(args.echo)
const minIntervalMs = Number(cfg.minIntervalMs ?? 5000)
const maxPerMinute = Number(cfg.maxPerMinute ?? 3)

if (!roomId) {
  console.error('[bilibili] 缺少直播间号：--room 或 BILI_ROOM_ID / modules.channel.bilibili.roomId')
  process.exit(2)
}
if (cfg.enabled === false && !args.force) {
  console.error('[bilibili] modules.channel.bilibili.enabled=false；确认要开再传 --force，或改配置为 true。')
  process.exit(2)
}

const fusion = createContext({ host: 'bilibili' })
const client = new BilibiliLiveClient({ roomId, cookie, uid: Number(cfg.uid || 0) })
let lastSentAt = 0
let sentThisMinute = 0
let minuteStart = Date.now()

client.on('error', (err) => console.error(`[bilibili] ${err?.message || err}`))
client.on('ready', () => console.log(`[bilibili] 已连上直播间 ${client.roomId}`))
client.on('danmaku', async (msg) => {
  try {
  if (String(cfg.uid || '') && msg.uid === String(cfg.uid)) return
  const text = msg.text
  const atMe = text.includes('@') || keywords.some((k) => k && text.includes(k))
  if (!atMe) return

  const accepted = fusion.channel.accept({
    channel: 'bilibili',
    sessionId: `bili:${client.roomId}`,
    senderId: msg.uid,
    senderName: msg.uname,
    groupId: `bili:${client.roomId}`,
    text,
    atMe: true,
    whisper: false,
    raw: msg,
  })
  if (!accepted.accepted) return

  const injection = fusion.injectionText()
  console.log(`[bilibili] ${msg.uname || msg.uid}: ${text}`)
  if (!injection || !echo) return

  const now = Date.now()
  if (now - minuteStart > 60_000) { minuteStart = now; sentThisMinute = 0 }
  if (now - lastSentAt < minIntervalMs || sentThisMinute >= maxPerMinute) {
    console.warn('[bilibili] 触发太频繁，跳过本次回显')
    return
  }
  try {
    await client.sendDanmaku(injection.slice(0, 20))
    lastSentAt = now
    sentThisMinute += 1
  } catch (err) {
    console.error(`[bilibili] 发送失败：${err?.message || err}`)
  }
  } catch (err) {
    console.error(`[bilibili] 处理弹幕失败：${err?.message || err}`)
  }
})

try {
  client.start()
} catch (err) {
  console.error(`[bilibili] 启动失败：${err?.message || err}`)
  process.exit(2)
}
console.log(`[bilibili] 连接直播间 ${client.roomId}（${echo ? '联调回显' : '只读，不发弹幕'}）`)

const stop = async () => {
  await client.stop()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--room') out.room = argv[++i]
    else if (argv[i] === '--echo') out.echo = true
    else if (argv[i] === '--force') out.force = true
  }
  return out
}
