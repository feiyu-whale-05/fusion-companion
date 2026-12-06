/**
 * DSH（DeepSeek Harness）主端入口 —— 融合套件的中心宿主。
 *
 * 契约对齐上游 DSH 插件：
 *  - ESM 模块；`export const inject` 声明依赖的 Cordis 服务
 *  - `export function apply(ctx)` 挂载工具 / 注入段 / Web 路由 / 事件钩子
 *  - cordis.patch.yml 在 profile 层把本包插进插件栈
 *
 * 这里不直接写业务公式：所有能力都来自统一内核 core/context.js；
 * 本文件只做「DSH 体系 ↔ 内核」的翻译。
 */
import { createContext } from '../../core/context.js'
import { config } from '../../core/common/config.js'
import { registerRoutes } from './routes.js'

export const inject = ['tools', 'systemPrompt', 'webServer', 'agents', 'llm', 'timer']
export const name = 'fusion-companion'

const API_PREFIX = config().hosts?.dsh?.apiPrefix ?? '/api/fusion'

export function apply(ctx) {
  const fusion = createContext({ host: 'dsh' })

  // 1. 统一工具表 → DSH 工具注册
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

  // 2. 系统提示注入：按分段 order 挂 context，保前缀缓存（不改 system prompt 本身）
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

  // 3. Web 路由：面板快照 / 配置读写
  const routeOff = registerRoutes(ctx, fusion, API_PREFIX)

  // 4. 入站钩子：把 DSH 会话事件翻译成内核事件
  ctx.on('agent/inbox/inserted', ({ message }) => {
    const text = messageText(message)
    if (!text) return
    fusion.channel.accept({ text, sessionId: 'dsh', atMe: true })
  })

  // 5. 主动触达：定时器到点递话（静默窗在内核判断）
  if (fusion._on('reach')) {
    const timer = setInterval(() => {
      fusion.reach.maybeProactive('dsh')
    }, 60 * 1000)
    cleanups.push(() => clearInterval(timer))
  }

  return () => { cleanups.forEach((off) => off?.()); routeOff?.() }
}

function messageText(message) {
  if (!message) return ''
  if (typeof message === 'string') return message
  return message.text ?? message.content ?? message.message ?? ''
}
