/**
 * DSH 客户端半端：设置页里的「融合套件」面板。
 *
 * 约定同上游 DSH 客户端插件：
 *  1. client bundle 不是 ESM，是自注册脚本 window.__ModuleLoader__.load({ id, factory })
 *  2. 进设置靠 slots.inject('settings.section', ...)
 *  3. 页面只做 fetch，改完立刻生效；样式只用宿主主题 token
 *
 * 面板读 /api/fusion/state 聚合快照；配置写 /api/fusion/config。
 */
window.__ModuleLoader__.load({
  id: 'fusion-companion',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const API = '/api/fusion'

    const asJson = async (res) => {
      if (!res.ok) throw new Error('HTTP ' + res.status)
      return res.json()
    }

    function FusionPanel() {
      const [state, setState] = React.useState(null)
      React.useEffect(() => {
        let alive = true
        const load = () => fetch(API + '/state', { credentials: 'same-origin', cache: 'no-store' })
          .then(asJson).then((s) => alive && setState(s)).catch(() => {})
        load()
        const t = setInterval(load, 3000)
        return () => { alive = false; clearInterval(t) }
      }, [])

      if (!state) return h('div', null, '加载中…')
      const body = state.body ?? {}
      const mood = state.mood ?? {}
      return h('div', { 'data-fusion-page': true },
        h('h2', null, '融合套件'),
        h('section', null,
          h('h3', null, '身体'),
          h('pre', null, JSON.stringify({ libido: body.libido, distance: body.distance, dims: body.dims, vitals: body.vitals }, null, 2))),
        h('section', null,
          h('h3', null, '心情'),
          h('pre', null, JSON.stringify({ mood: mood.mood, dims: mood.dims }, null, 2))),
        h('section', null,
          h('h3', null, '已注册工具'),
          h('div', null, (state.tools ?? []).join(' · '))),
      )
    }

    return {
      slots: { 'settings.section': { label: '融合套件', component: FusionPanel } },
    }
  },
})
