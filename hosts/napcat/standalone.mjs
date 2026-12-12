/**
 * NapCat 端独立桥：无 DSH 时，直连 NapCatQQ（OneBot v11）收发消息，背后是统一内核。
 *
 * 两种用法：
 *   1. 只起内核 HTTP 服务（给 AstrBot / SnowLuma 桥接用）：
 *        node standalone.mjs --serve --port 12742
 *   2. 连 NapCat 正向 WebSocket，跑完整桥：
 *        node standalone.mjs --napcat ws://127.0.0.1:3001 --token <accessToken>
 *
 * OneBot v11 动作：send_private_msg / send_group_msg；
 * 入站：message 事件（private / group），@me 由 segment type=at 且 qq=self 判定。
 *
 * 注意：网关默认只监听本机；不要直接转发公网。
 */
import { createContext } from '../../core/context.js'
import { config } from '../../core/common/config.js'

const args = parseArgs(process.argv.slice(2))
const fusion = createContext({ host: args.napcat ? 'napcat' : 'service' })

// ---------- HTTP 内核服务 ----------
const HTTP_PORT = args.port !== undefined ? Number(args.port) : Number(process.env.FUSION_PORT ?? 12742)
const ECHO_INJECTION = Boolean(args.echo) || process.env.FUSION_NAPCAT_ECHO === '1'
const HTTP_TOKEN = args.httpToken || process.env.FUSION_NAPCAT_TOKEN || ''

async function startHttp() {
  const { createServer } = await import('node:http')
  const server = createServer((req, res) => {
    if (HTTP_TOKEN && String(req.headers.authorization || '') !== `Bearer ${HTTP_TOKEN}`) {
      return sendJson(res, 401, { ok: false, error: 'unauthorized' })
    }
    if (req.method === 'POST') {
      if (!String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) {
        return sendJson(res, 415, { ok: false, error: 'json-content-type-required' })
      }
      const origin = String(req.headers.origin || '').trim()
      if (origin) {
        try {
          if (new URL(origin).host !== String(req.headers.host || '')) {
            return sendJson(res, 403, { ok: false, error: 'origin-not-allowed' })
          }
        } catch {
          return sendJson(res, 403, { ok: false, error: 'origin-not-allowed' })
        }
      }
    }
    let url
    try {
      url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`)
    } catch {
      return sendJson(res, 400, { ok: false, error: 'bad-host' })
    }
    if (req.method === 'GET' && url.pathname === '/api/fusion/state') {
      return sendJson(res, 200, fusion.snapshot())
    }
    if (req.method === 'GET' && url.pathname === '/api/fusion/tools') {
      return sendJson(res, 200, fusion.tools.list().map((t) => ({ name: t.name, description: t.description, parameters: t.parameters })))
    }
    if (req.method === 'POST') {
      let raw = ''
      let tooLarge = false
      req.setEncoding('utf8')
      req.on('data', (c) => {
        if (tooLarge) return
        raw += c
        if (raw.length > 1024 * 1024) {
          tooLarge = true
          sendJson(res, 413, { ok: false, error: 'payload-too-large' })
          req.destroy()
        }
      })
      req.on('end', async () => {
        if (tooLarge || res.headersSent) return
        let body = {}
        try { body = raw ? JSON.parse(raw) : {} } catch { return sendJson(res, 400, { ok: false, error: 'invalid-json' }) }
        try {
          const toolMatch = url.pathname.match(/^\/api\/fusion\/tools\/(.+)$/)
          if (toolMatch) {
            const result = await fusion.tools.dispatch(decodeURIComponent(toolMatch[1]), body)
            return sendJson(res, 200, result ?? { ok: false, reason: 'unknown-tool' })
          }
          if (url.pathname === '/api/fusion/inbound') {
            const r = fusion.channel.accept(body)
            return sendJson(res, 200, { accepted: r.accepted, injection: fusion.injectionText(), mood: fusion.mood.snapshot() })
          }
          if (url.pathname === '/api/fusion/mood/judge') {
            return sendJson(res, 200, fusion.mood.applyJudge(body))
          }
          if (url.pathname === '/api/fusion/reach') {
            return sendJson(res, 200, fusion.reach.schedule(body))
          }
          sendJson(res, 404, { ok: false })
        } catch (err) {
          // 工具/门面异常只回 500，不能让整个 OneBot 桥进程退出。
          console.error('[fusion] HTTP 请求失败：', err?.stack || err)
          if (!res.headersSent) sendJson(res, 500, { ok: false, error: 'internal' })
        }
      })
      return
    }
    sendJson(res, 404, { ok: false })
  })
  server.listen(HTTP_PORT, '127.0.0.1', () => {
    console.log(`[fusion] core http on 127.0.0.1:${HTTP_PORT}`)
  })
  return server
}

// ---------- OneBot v11 客户端（NapCat / Lagrange 等通用） ----------
let selfId = ''

function connectOneBot(wsUrl, token) {
  // 延迟加载 ws：Node 22 自带 WebSocket 全局；旧版可换 ws 包。
  const WS = globalThis.WebSocket
  if (!WS) {
    console.error('[fusion] 当前运行时没有全局 WebSocket，请用 Node >=22 或安装 ws')
    process.exit(1)
  }
  const ws = new WS(wsUrl, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined)

  ws.onopen = () => console.log(`[fusion] onebot connected ${wsUrl}`)
  ws.onclose = () => setTimeout(() => connectOneBot(wsUrl, token), 5000)
  ws.onerror = (e) => console.error('[fusion] onebot error', e?.message || e)

  ws.onmessage = (ev) => {
    let payload
    try { payload = JSON.parse(ev.data) } catch { return }
    if (payload.post_type === 'message') handleMessage(payload)
  }

  function action(action, params = {}) {
    ws.send(JSON.stringify({ action, params, echo: Date.now() }))
  }

  function handleMessage(msg) {
    selfId = String(msg.self_id || selfId)
    const isGroup = msg.message_type === 'group'
    const atMe = (msg.message ?? []).some((seg) => seg.type === 'at' && String(seg.data?.qq) === selfId)
    const text = (msg.message ?? []).filter((s) => s.type === 'text').map((s) => s.data?.text ?? '').join(' ').trim()
    const accepted = fusion.channel.accept({
      sessionId: String(msg.user_id),
      channel: 'napcat',
      senderId: String(msg.user_id),
      senderName: msg.sender?.nickname ?? '',
      groupId: isGroup ? String(msg.group_id) : null,
      text,
      segments: msg.message ?? [],
      atMe,
      whisper: !isGroup,
      raw: msg,
    })
    if (!accepted.accepted) return

    // 内核产出：默认只写日志，不把注入（身体/心情/记忆片段）当回复发出去。
    const injection = fusion.injectionText()
    if (!ECHO_INJECTION) {
      console.log(`[fusion] inbound accepted (${injection.length} chars) ${injection.slice(0, 80)}`)
      return
    }
    if (isGroup) {
      action('send_group_msg', { group_id: msg.group_id, message: [{ type: 'text', data: { text: injection } }] })
    } else {
      action('send_private_msg', { user_id: msg.user_id, message: [{ type: 'text', data: { text: injection } }] })
    }
  }
}

// ---------- 启动 ----------
const servers = []
if (!args.napcat) {
  servers.push(startHttp())
} else {
  servers.push(startHttp())
  connectOneBot(args.napcat, args.token || config().modules?.channel?.onebot?.accessToken || '')
}

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--serve') out.serve = true
    else if (a === '--napcat') out.napcat = argv[++i]
    else if (a === '--token') out.token = argv[++i]
    else if (a === '--port') out.port = Number(argv[++i])
    else if (a === '--echo') out.echo = true
    else if (a === '--http-token') out.httpToken = argv[++i]
  }
  return out
}

function sendJson(res, code, payload) {
  const body = JSON.stringify(payload)
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Content-Length', Buffer.byteLength(body))
  res.end(body)
}

process.on('SIGINT', () => process.exit(0))
