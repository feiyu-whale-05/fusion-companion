#!/usr/bin/env node
/**
 * 启动 fusion-state 状态服务。
 *
 * 例：
 *   node scripts/state-service.mjs --host 10.8.0.1 --port 12742 --allow 10.8.0.0/24
 *   FUSION_STATE_TOKEN='...' node scripts/state-service.mjs --host 0.0.0.0
 *
 * 本项目不实现 VPN：--host 填 WireGuard/Tailscale 的接口地址即可；
 * 远程客户端把 stateService.client.serverUrl 指到同一个 host:port。
 */
import { join } from 'node:path'

const args = parseArgs(process.argv.slice(2))
if (args.help) {
  console.log(`用法: node scripts/state-service.mjs [选项]

  --host <ip>          监听地址，默认取 config.stateService.listen.host
  --port <port>        监听端口，默认 12742
  --allow <cidrs>      允许的来源，逗号分隔，如 10.8.0.0/24,100.64.0.0/10
  --token <token>      开发用：直接给 bearer token（生产建议用环境变量）
  --token-env <name>   token 环境变量名，默认 FUSION_STATE_TOKEN
  --data-dir <path>    数据根目录（会设置 FUSION_HOME）
  --tls-cert <path>    TLS 证书；与 --tls-key 一起启用 https
  --tls-key <path>     TLS 私钥
  --insecure           允许非回环地址且 auth.mode=none（仅限完全隔离的 VPN 内网）
  --trust-proxy        信任 X-Forwarded-For / X-Real-IP；必须同时启用 bearer
  -h, --help           显示帮助`)
  process.exit(0)
}

if (args.dataDir) process.env.FUSION_HOME = args.dataDir

const { config } = await import('../core/common/config.js')
const { dataRoot } = await import('../core/common/paths.js')
const { createContext } = await import('../core/context.js')
const { StateService } = await import('../core/state/service.mjs')

const cfg = config().stateService ?? {}
const listen = cfg.listen ?? {}
const host = args.host ?? listen.host ?? '127.0.0.1'
const port = Number(args.port ?? listen.port ?? 12742)

const auth = { ...(cfg.auth ?? {}) }
if (args.token) {
  auth.mode = 'bearer'
  auth.token = args.token
}
if (args.tokenEnv) {
  auth.tokenEnv = args.tokenEnv
  if ((auth.mode ?? 'none') === 'none') auth.mode = 'bearer'
}

const allowCidrs = args.allow
  ? String(args.allow).split(',').map((s) => s.trim()).filter(Boolean)
  : (cfg.allowCidrs ?? [])

let tls = cfg.tls ?? { enabled: false }
if (args.tlsCert && args.tlsKey) {
  tls = { enabled: true, cert: args.tlsCert, key: args.tlsKey }
}

if (args.insecure) {
  auth.allowAnonymous = true
  console.warn('[fusion-state] 警告：--insecure 允许无 token 访问；仅限完全隔离的 VPN 内网')
} else {
  const tokenConfigured = auth.token || process.env[auth.tokenEnv || 'FUSION_STATE_TOKEN']
  if (tokenConfigured && (auth.mode ?? 'none') === 'none') auth.mode = 'bearer'
}

const loopback = isLoopbackHost(host)
if (!loopback && auth.mode !== 'bearer' && !args.insecure) {
  console.error('[fusion-state] 拒绝启动：非回环地址必须配置 bearer token（或显式 --insecure）')
  process.exit(1)
}
if (!loopback && allowCidrs.length === 0) {
  console.error('[fusion-state] 拒绝启动：非回环地址必须用 --allow 指定允许的 CIDR')
  process.exit(1)
}

const fusion = createContext({ host: 'server' })
const service = new StateService({
  fusion,
  dataDir: join(dataRoot(), 'state-service'),
  host,
  port,
  auth,
  allowCidrs,
  tls,
  trustProxy: Boolean(args.trustProxy || cfg.trustProxy),
  allowedOrigins: cfg.allowedOrigins ?? [],
})

await service.start()
const addr = service.address()
const scheme = tls.enabled ? 'https' : 'http'
console.log(`[fusion-state] ${scheme}://${addr.host}:${addr.port} rev=${service.store.rev}`)
if (!loopback) {
  console.log(`[fusion-state] 客户端 serverUrl 填 ${scheme}://${addr.host}:${addr.port}`)
  console.log(`[fusion-state] 来源白名单：${allowCidrs.join(', ')}`)
}

let stopping = false
async function shutdown() {
  if (stopping) return
  stopping = true
  await service.stop()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '-h' || a === '--help') out.help = true
    else if (a === '--host') out.host = argv[++i]
    else if (a === '--port') out.port = argv[++i]
    else if (a === '--allow') out.allow = argv[++i]
    else if (a === '--token') out.token = argv[++i]
    else if (a === '--token-env') out.tokenEnv = argv[++i]
    else if (a === '--data-dir') out.dataDir = argv[++i]
    else if (a === '--tls-cert') out.tlsCert = argv[++i]
    else if (a === '--tls-key') out.tlsKey = argv[++i]
    else if (a === '--insecure') out.insecure = true
    else if (a === '--trust-proxy') out.trustProxy = true
    else {
      console.error(`未知参数: ${a}`)
      process.exit(2)
    }
  }
  return out
}

function isLoopbackHost(h) {
  return h === 'localhost' || h === '::1' || /^127\./.test(h)
}
