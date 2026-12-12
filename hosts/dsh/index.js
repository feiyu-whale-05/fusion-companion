/**
 * DSH（DeepSeek Harness）主端入口 —— 融合套件的中心宿主。
 *
 * 契约对齐上游 DSH 插件：
 *  - ESM 模块；`export const inject` 声明依赖的 Cordis 服务
 *  - `export function apply(ctx)` 挂载工具 / 注入段 / Web 路由 / 事件钩子
 *  - cordis.patch.yml 在 profile 层把本包插进插件栈
 *
 * 两种模式（config.stateService.role）：
 *  - local / server：进程内 FusionContext，本地 JSON 账本（默认）
 *  - client：工具/入站/心情都发到远端 fusion-state；本地只留缓存与 fallback schema
 */
import { randomUUID } from 'node:crypto'
import { createContext } from '../../core/context.js'
import { config } from '../../core/common/config.js'
import { moduleFile } from '../../core/common/paths.js'
import { StateClient, createRemoteFusion } from '../../core/state/client.mjs'
import { registerRoutes } from './routes.js'

export const inject = ['tools', 'systemPrompt', 'webServer']
export const name = 'fusion-companion'

/** 同一进程内让 dsh-go 等变体拿到本插件创建的 FusionContext。 */
export const fusionContexts = new WeakMap()

const API_PREFIX = config().hosts?.dsh?.apiPrefix ?? '/api/fusion'

export function apply(ctx) {
  const stateCfg = config().stateService ?? {}
  const remoteCfg = stateCfg.client ?? {}
  let fusion
  let remoteClient = null

  if (stateCfg.role === 'client' && remoteCfg.serverUrl) {
    const local = createContext({ host: 'dsh' })
    const deviceId = String(remoteCfg.deviceId || 'dsh').replace(/[^A-Za-z0-9_-]/g, '_')
    remoteClient = new StateClient({
      baseUrl: remoteCfg.serverUrl,
      token: remoteCfg.token || readToken(stateCfg),
      deviceId,
      timeoutMs: remoteCfg.timeoutMs,
      offlineQueue: remoteCfg.offlineQueue !== false,
      cachePath: moduleFile('state-client', `dsh-${deviceId}.json`),
    })
    fusion = createRemoteFusion(remoteClient, local.tools.list())
    remoteClient.init().catch((err) => {
      console.warn(`[fusion] state service 未连上，先用本地缓存：${err?.message ?? err}`)
    })
    remoteClient.startPolling(remoteCfg.pollMs ?? 5000)
  } else {
    fusion = createContext({ host: 'dsh' })
  }

  fusionContexts.set(ctx, fusion)
  let activeAgent = null

  // 主动触达：DSH 端把到点的留话作为 followup 注入当前 agent（没有就只记日志）。
  if (fusion.bus?.on) {
    fusion.bus.on('reach:deliver', (item) => {
      if (!activeAgent?.followup) {
        console.warn(`[fusion] 主动留话到点但当前没有可投递的 agent：${item?.text ?? ''}`)
        return
      }
      try {
        activeAgent.followup({
          id: randomUUID(),
          role: 'user',
          content: [{ type: 'text', text: `【主动】${item.text}` }],
          source: { kind: 'fusion-reach' },
        })
      } catch (err) {
        console.warn(`[fusion] 主动留话投递失败：${err?.message ?? err}`)
      }
    })
  }

  // 1. 统一工具表 → DSH 工具注册
  // 兼容 dsh-go plugin-kit 的最小测试宿主：它只提供 dshGo 服务，没有 tools。
  const cleanups = []
  if (ctx.tools?.register) {
    for (const def of fusion.tools.list()) {
      cleanups.push(ctx.tools.register({
        name: def.name,
        description: def.description,
        parameters: def.parameters,
        // DSH 0.2.x 的 render 返回值直接进消息 content，必须是块数组；字符串会让 content.some 崩。
        output: { schema: { type: 'string' }, render: (_a, v) => [{ type: 'text', text: String(v ?? '') }] },
        async execute(args) {
          const result = await fusion.tools.dispatch(def.name, args)
          if (result == null) return ''
          return typeof result === 'string' ? result : JSON.stringify(result, null, 2)
        },
      }))
    }
  }

  // 2. 系统提示注入：按分段 order 挂 context，保前缀缓存（不改 system prompt 本身）
  ctx.on?.('agent/created', ({ agent }) => {
    if (agent) activeAgent = agent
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

  ctx.on?.('agent/disposed', ({ agent }) => {
    if (activeAgent === agent) activeAgent = null
  })

  // 3. Web 路由：面板快照 / 配置读写
  const routeOff = ctx.webServer?.register ? registerRoutes(ctx, fusion, API_PREFIX) : () => {}

  // 4. 入站钩子：把 DSH 会话事件翻译成内核事件
  ctx.on?.('agent/inbox/inserted', ({ message }) => {
    const text = messageText(message)
    if (!text) return
    Promise.resolve(fusion.channel.accept({ text, sessionId: 'dsh', atMe: true })).catch((err) => {
      console.warn(`[fusion] inbound 未送达：${err?.message ?? err}`)
    })
  })

  // 5. 主动触达：本地模式自己跑；client 模式交给状态服务，避免多端重复开口
  if (stateCfg.role !== 'client' && fusion._on('reach') && ctx.webServer?.register) {
    const timer = setInterval(() => {
      fusion.reach.maybeProactive('dsh')
    }, 60 * 1000)
    cleanups.push(() => clearInterval(timer))
  }

  return () => {
    cleanups.forEach((off) => off?.())
    routeOff?.()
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
