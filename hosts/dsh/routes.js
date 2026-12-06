/**
 * DSH Web 路由：面板读快照、读/写配置。
 * 走 handler（Node req/res），不走 resource：resource 只放 GET，POST 在门外回 405。
 */
import { config, saveOverride } from '../../core/common/config.js'

export function registerRoutes(ctx, fusion, prefix) {
  const handlers = [
    {
      kind: 'exact',
      path: `${prefix}/state`,
      handler(req, res) {
        sendJson(res, 200, fusion.snapshot())
      },
    },
    {
      kind: 'exact',
      path: `${prefix}/config`,
      handler(req, res) {
        if ((req.method || 'GET').toUpperCase() === 'GET') return sendJson(res, 200, config())
        let raw = ''
        req.setEncoding('utf8')
        req.on('data', (c) => (raw += c))
        req.on('end', () => {
          try {
            saveOverride(JSON.parse(raw || '{}'))
            sendJson(res, 200, { ok: true })
          } catch (err) {
            sendJson(res, 400, { ok: false, error: err.message })
          }
        })
      },
    },
  ]
  const offs = handlers.map((h) => ctx.webServer.register(h))
  return () => offs.forEach((off) => off?.())
}

function sendJson(res, code, payload) {
  const body = JSON.stringify(payload)
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Length', Buffer.byteLength(body))
  res.end(body)
}
