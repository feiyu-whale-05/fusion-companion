/**
 * 共栖 · Android DSH Go 变体。
 *
 * DSH Go 的引擎仍然是 DSH：先复用 hosts/dsh 的 Host 逻辑（工具、注入、路由、
 * 事件），再在 dsh-go 桥接存在时注册原生状态条/面板。桌面上没有 dshGo 服务时
 * `ctx.inject(['dshGo'])` 不会执行，插件照常作为普通 DSH 插件运行。
 */
import { apply as applyDsh, fusionContexts, inject as dshInject } from '../dsh/index.js'
import { panelData, panelView, stripData } from './view.js'

export const name = 'fusion-companion-dshgo'
export const inject = dshInject

export function apply(ctx) {
  const cleanup = applyDsh(ctx)
  const fusion = fusionContexts.get(ctx)

  if (fusion) {
    ctx.inject(['dshGo'], (ctx) => {
      const panelOff = ctx.dshGo.panel('fusion-panel', {
        view: (_scope, caps) => panelView(caps),
        data: (_scope, emit) => {
          const push = () => emit(panelData(fusion.snapshot()))
          push()
          const timer = setInterval(push, 5000)
          return () => clearInterval(timer)
        },
      })
      ctx.effect(() => () => panelOff?.())

      const stripOff = ctx.dshGo.strip('fusion-status', (_scope, emit, caps) => {
        const push = () => emit(stripData(fusion.snapshot(), caps?.locale))
        push()
        const timer = setInterval(push, 5000)
        return () => clearInterval(timer)
      })
      ctx.effect(() => () => stripOff?.())
    })
  }

  return cleanup
}
