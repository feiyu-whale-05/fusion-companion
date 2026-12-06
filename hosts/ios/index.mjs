/**
 * iOS（Fish Pocket）端入口 —— 在 iPhone / iPad 本机 DSH 引擎里跑的融合套件插件。
 *
 * Fish Pocket（https://github.com/imsai-sh/fish-pocket）把 DSH 0.2.2-rc.5 跑在
 * 内嵌 nodejs-mobile Worker 里；其插件契约与桌面 DSH Cordis bundle 一致：
 *   - `export const inject` 声明依赖服务
 *   - `export function apply(ctx)` 挂载工具 / 注入段 / Web 路由 / 事件钩子
 *   - 经 overlay patch（ios.patch.yml）`insert` 进插件栈
 *
 * 与桌面 DSH 端的差异（iOS 运行约束）：
 *   - 数据目录优先取 `DSH_IOS_DATA/fusion`（App 沙盒共享目录），见 core/common/paths.js
 *   - 不 fork/exec：内核纯 ESM 零依赖，不拉起子进程
 *   - OneBot 后台长连接默认关：iOS 后台寿命有限，通道出站由后续按需启用；入站仍走会话事件
 *   - 本机通知/语音等原生能力经可选 addon 接缝（native.mjs），addon 缺席时静默降级
 *   - 主动触达定时器只在引擎存活期间运行；后台挂起期间不保证准时
 */
import { createContext } from '../../core/context.js'
import { config } from '../../core/common/config.js'
import { registerRoutes } from '../dsh/routes.js'
import { optionalNative } from './native.mjs'

export const name = 'fusion-companion-ios'
export const inject = ['tools', 'systemPrompt', 'webServer', 'agents', 'timer']

const API_PREFIX = config().hosts?.ios?.apiPrefix ?? '/api/fusion-ios'

export function apply(ctx) {
  const fusion = createContext({ host: 'ios' })
  const native = optionalNative(ctx)

  // 1. 统一工具表 → DSH 工具注册（与桌面端同名同义）
  const cleanups = fusion.tools.list().map((def) => {
    return ctx.tools.register({
      name: def.name,
      description: def.description,
      parameters: def.parameters,
      output: { schema: { type: 'string' }, render: (_a, v) => String(v ?? '') },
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
    fusion.channel.accept({ text, sessionId: 'ios', atMe: true, channel: 'ios' })
  })

  // 5. 主动触达：引擎存活期间按周期递话；静默窗在内核判断
  let timer
  if (fusion._on('reach')) {
    timer = setInterval(() => fusion.reach.maybeProactive('ios'), 60 * 1000)
  }

  // 6. 原生接缝：有 addon 时挂通知/语音钩子，缺席则 no-op
  native?.attach?.(fusion, ctx)

  return () => {
    cleanups.forEach((off) => off?.())
    routeOff?.()
    if (timer) clearInterval(timer)
  }
}

function messageText(message) {
  if (!message) return ''
  if (typeof message === 'string') return message
  return message.text ?? message.content ?? message.message ?? ''
}
