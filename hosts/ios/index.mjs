/**
 * iOS（Fish Pocket）端入口 —— 在 iPhone / iPad 本机 DSH 引擎里跑的融合套件插件。
 *
 * Fish Pocket（https://github.com/imsai-sh/fish-pocket）把 DSH 0.2.2-rc.5 跑在
 * 内嵌 nodejs-mobile Worker 里；其插件契约与桌面 DSH Cordis bundle 一致：
 *   - `export const inject` 声明依赖服务
 *   - `export function apply(ctx)` 挂载工具 / 注入段 / Web 路由 / 事件钩子
 *   - 经 overlay patch（ios.patch.yml）`insert` 进插件栈
 *
 * 两种模式：
 *  - local：本机 JSON 账本（默认；离线可用）
 *  - client：经 VPN/局域网连远端 fusion-state，与本机/桌面共享同一份状态
 *
 * iOS 约束：无 fork/exec、后台寿命有限、沙盒目录；client 模式只在前台拉取/提交，
 * 不保持长连接，主动触达定时器也只在引擎存活期间运行。
 */
import { createContext } from '../../core/context.js'
import { config } from '../../core/common/config.js'
import { moduleFile } from '../../core/common/paths.js'
import { StateClient, createRemoteFusion } from '../../core/state/client.mjs'
import { registerRoutes } from '../dsh/routes.js'
import { optionalNative } from './native.mjs'

export const name = 'fusion-companion-ios'
export const inject = ['tools', 'systemPrompt', 'webServer', 'agents', 'timer']

const API_PREFIX = config().hosts?.ios?.apiPrefix ?? '/api/fusion-ios'

export function apply(ctx) {
  const stateCfg = config().stateService ?? {}
  const remoteCfg = stateCfg.client ?? {}
  let fusion
  let remoteClient = null

  if (stateCfg.role === 'client' && remoteCfg.serverUrl) {
    const local = createContext({ host: 'ios' })
    const deviceId = String(remoteCfg.deviceId || 'ios').replace(/[^A-Za-z0-9_-]/g, '_')
    remoteClient = new StateClient({
      baseUrl: remoteCfg.serverUrl,
      token: remoteCfg.token || readToken(stateCfg),
      deviceId,
      timeoutMs: remoteCfg.timeoutMs ?? 4000,
      offlineQueue: remoteCfg.offlineQueue !== false,
      cachePath: moduleFile('state-client', `ios-${deviceId}.json`),
    })
    fusion = createRemoteFusion(remoteClient, local.tools.list())
    remoteClient.init().catch((err) => {
      ctx?.logger?.warn?.(`[fusion-ios] state service 未连上，先用本地缓存：${err?.message ?? err}`)
    })
    // iOS 不做高频轮询：进前台/首次挂载拉一次即可，后续由工具调用与手动刷新更新。
    remoteClient.startPolling(Math.max(10000, remoteCfg.pollMs ?? 15000))
  } else {
    fusion = createContext({ host: 'ios' })
  }

  const native = optionalNative(ctx)

  // 1. 统一工具表 → DSH 工具注册（与桌面端同名同义）
  const cleanups = fusion.tools.list().map((def) => {
    return ctx.tools.register({
      name: def.name,
      description: def.description,
      parameters: def.parameters,
      output: { schema: { type: 'string' }, render: (_a, v) => [{ type: 'text', text: String(v ?? '') }] },
      async execute(args) {
        const result = await fusion.tools.dispatch(def.name, args)
        if (result == null) return ''
        return typeof result === 'string' ? result : JSON.stringify(result, null, 2)
      },
    })
  })

  // 2. 系统提示注入：分段 order 挂 context，保前缀缓存
  ctx.on('agent/created', ({ agent }) => {
    if (!agent?.ctx?.systemPrompt) return
    for (const section of fusion.composeInjection()) {
      agent.ctx.systemPrompt.context({
        name: section.name,
        order: section.order,
        text: () => section.lines.join('\n'),
        interpolate: false,
      })
    }
  })

  // 3. Web 路由：原生 SwiftUI 界面经 HTTP 读快照 / 写配置
  const routeOff = registerRoutes(ctx, fusion, API_PREFIX)

  // 4. 入站会话事件 → 内核（iOS 通道出站默认不开，见模块配置 channel.enabled）
  ctx.on('agent/inbox/inserted', ({ message }) => {
    const text = messageText(message)
    if (!text) return
    Promise.resolve(fusion.channel.accept({ text, sessionId: 'ios', atMe: true, channel: 'ios' })).catch((err) => {
      ctx?.logger?.warn?.(`[fusion-ios] inbound 未送达：${err?.message ?? err}`)
    })
  })

  // 5. 主动触达：本地模式自己跑；client 模式交给状态服务，避免多端重复开口
  let timer
  if (stateCfg.role !== 'client' && fusion._on('reach')) {
    timer = setInterval(() => fusion.reach.maybeProactive('ios'), 60 * 1000)
  }

  // 6. 原生接缝：有 addon 时挂通知/语音钩子，缺席则 no-op
  native?.attach?.(fusion, ctx)

  return () => {
    cleanups.forEach((off) => off?.())
    routeOff?.()
    if (timer) clearInterval(timer)
    remoteClient?.stop()
  }
}

function readToken(stateCfg) {
  const envName = stateCfg?.auth?.tokenEnv || 'FUSION_STATE_TOKEN'
  return process.env[envName] || ''
}

function messageText(message) {
  if (!message) return ''
  if (typeof message === 'string') return message
  return message.text ?? message.content ?? message.message ?? ''
}
