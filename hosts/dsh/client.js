/**
 * DSH 客户端半端：设置页里的「融合套件」面板。
 *
 * 形态对齐 DSH 客户端插件：
 *  - window.__ModuleLoader__.load({ id, factory })
 *  - factory 返回 { inject, apply(ctx) }，在 apply 里注入 slot
 *  - 只 fetch /api/fusion/state；不在 factory 里做副作用
 */
window.__ModuleLoader__.load({
  id: 'fusion-companion',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const API = '/api/fusion'

    async function asJson(res) {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json()
    }

    function FusionPanel() {
      const [state, setState] = React.useState(null)
      React.useEffect(() => {
        let alive = true
        const load = () => fetch(`${API}/state`, { credentials: 'same-origin', cache: 'no-store' })
          .then(asJson)
          .then((s) => { if (alive) setState(s) })
          .catch(() => {})
        load()
        const timer = setInterval(load, 3000)
        return () => { alive = false; clearInterval(timer) }
      }, [])

      if (!state) return h('div', null, '加载中…')
      const body = state.body ?? {}
      const mood = state.mood ?? {}
      return h('div', { 'data-fusion-page': true },
        h('h2', null, '融合套件'),
        h('section', null,
          h('h3', null, '身体'),
          h('pre', null, JSON.stringify({
            libido: body.libido,
            distance: body.distance,
            dims: body.dims,
            vitals: body.vitals,
          }, null, 2))),
        h('section', null,
          h('h3', null, '心情'),
          h('pre', null, JSON.stringify({ mood: mood.mood, dims: mood.dims }, null, 2))),
        h('section', null,
          h('h3', null, '已注册工具'),
          h('div', null, (state.tools ?? []).join(' · '))))
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'fusion-companion',
          order: 90,
        }, FusionPanel))
      },
    }
  },
})
