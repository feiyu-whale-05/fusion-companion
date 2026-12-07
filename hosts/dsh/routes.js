/**
 * DSH Web 路由：面板读快照、读/写配置。
 * 走 handler（Node req/res），不走 resource：resource 只放 GET，POST 在门外回 405。
 *
 * 安全边界：GET 脱敏 token；POST 只接受 JSON、只允许已知顶层键、做同源检查。
 */
import { config, saveOverride } from '../../core/common/config.js'

const ALLOWED_ROOTS = new Set(['modules', 'inject', 'hosts', 'stateService'])
const MAX_BODY = 1024 * 1024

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
        if ((req.method || 'GET').toUpperCase() === 'GET') return sendJson(res, 200, redactConfig(config()))

        if (!isSameOrigin(req)) return sendJson(res, 403, { ok: false, error: 'origin-not-allowed' })
        if (!String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) {
          return sendJson(res, 415, { ok: false, error: 'json-content-type-required' })
        }

        let raw = ''
        req.setEncoding('utf8')
        req.on('data', (c) => {
          raw += c
          if (raw.length > MAX_BODY) {
            if (!res.headersSent) sendJson(res, 413, { ok: false, error: 'payload-too-large' })
            req.destroy()
          }
        })
        req.on('end', () => {
          if (res.headersSent) return
          try {
            const patch = JSON.parse(raw || '{}', safeReviver)
            validatePatch(patch)
            saveOverride(patch)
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

export function redactConfig(input) {
  const out = structuredClone(input)
  if (out.stateService?.auth) out.stateService.auth.token = ''
  if (out.stateService?.client) out.stateService.client.token = ''
  if (out.modules?.memory?.externalService) out.modules.memory.externalService.token = ''
  if (out.modules?.channel?.onebot) out.modules.channel.onebot.accessToken = ''
  return out
}

function validatePatch(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error('patch must be an object')
  for (const key of Object.keys(patch)) {
    if (!ALLOWED_ROOTS.has(key)) throw new Error(`config key not allowed: ${key}`)
  }
}

function safeReviver(key, value) {
  if (key === '__proto__' || key === 'constructor' || key === 'prototype') return undefined
  return value
}

function isSameOrigin(req) {
  const origin = String(req.headers.origin || '').trim()
  if (!origin) return true
  try {
    return new URL(origin).host === String(req.headers.host || '')
  } catch {
    return false
  }
}

function sendJson(res, code, payload) {
  const body = JSON.stringify(payload)
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Length', Buffer.byteLength(body))
  res.end(body)
}
