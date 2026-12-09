/**
 * DSH 客户端半端：
 *  1. 设置页「共栖」页 + 导航图标（修复 iOS/设置页按钮文字空白）
 *  2. 左侧边栏底部入口按钮 + 浮层面板（宽栏显示文字，收起栏只显示图标）
 *
 * 形态对齐 DSH 客户端插件：window.__ModuleLoader__.load({ id, factory })；
 * factory 返回 { inject: ['slots','locale'], apply(ctx) }，所有副作用在 apply 里注册。
 */
window.__ModuleLoader__.load({
  id: 'fusion-companion',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const NS = 'fusion-companion'
    const API = '/api/fusion'
    let translate = (key) => key

    const zh = {
      'settings.label': '共栖',
      'sidebar.label': '共栖',
      'panel.title': '共栖 · 此刻',
      'panel.loading': '正在读取…',
      'panel.error': '暂时读不到状态',
      'panel.mood': '心情',
      'panel.memory': '记忆',
      'panel.tools': '工具',
      'panel.distance': '距离',
      'panel.hint': '身体、记忆与心情来自同一个内核。',
    }
    const en = {
      'settings.label': 'Fusion Companion',
      'sidebar.label': 'Fusion',
      'panel.title': 'Fusion · right now',
      'panel.loading': 'Reading…',
      'panel.error': 'State unavailable',
      'panel.mood': 'Mood',
      'panel.memory': 'Memory',
      'panel.tools': 'Tools',
      'panel.distance': 'Distance',
      'panel.hint': 'Body, memory and mood share one kernel.',
    }

    async function asJson(res) {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json()
    }

    function useSnapshot(active = true) {
      const [state, setState] = React.useState(null)
      const [error, setError] = React.useState(null)
      React.useEffect(() => {
        if (!active) return undefined
        let alive = true
        const load = () => fetch(`${API}/state`, { credentials: 'same-origin', cache: 'no-store' })
          .then(asJson)
          .then((value) => { if (alive) { setState(value); setError(null) } })
          .catch((err) => { if (alive) setError(err?.message || String(err)) })
        load()
        const timer = setInterval(load, 5000)
        return () => { alive = false; clearInterval(timer) }
      }, [active])
      return { state, error }
    }

    /** 一只很简的鲸：侧身、尾巴、眼睛。颜色跟随 currentColor。 */
    function WhaleIcon({ size = 16, active = false }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        style: { display: 'block', color: active ? 'var(--dsw-alias-state-business-primary)' : 'currentColor' },
      },
        h('path', {
          d: 'M2.5 12.2c2.7-3.4 6.2-5.1 9.7-5.1 3.2 0 6.1 1.4 8.3 4.2-1.9.4-3.2 1.6-3.9 3.5-.9-1.8-2.5-2.8-4.6-2.8-2.9 0-5.6 1.5-8.1 4.1-.9-1.1-1.4-2.5-1.4-3.9Z',
          fill: 'currentColor',
        }),
        h('path', {
          d: 'M18.1 7.7c1.3-1.1 2.7-1.5 4.1-1.1-.4 1.2-1.2 2.2-2.4 2.9',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
        }),
        h('circle', { cx: 8.2, cy: 12.6, r: 0.9, fill: 'var(--dsw-alias-bg-module-platform, #fff)' }),
      )
    }

    function SnapshotBody({ state, error, t }) {
      if (error) return h('p', { style: { color: 'var(--dsw-alias-label-tertiary)', margin: '8px 0' }, role: 'alert' }, t('panel.error'))
      if (!state) return h('p', { style: { color: 'var(--dsw-alias-label-tertiary)', margin: '8px 0' } }, t('panel.loading'))
      const body = state.body ?? {}
      const mood = state.mood ?? {}
      const rows = [
        [t('panel.mood'), mood.mood ?? '—'],
        [t('panel.distance'), body.distance ?? '—'],
        [t('panel.memory'), Array.isArray(state.memory) ? state.memory.length : 0],
        [t('panel.tools'), Array.isArray(state.tools) ? state.tools.length : 0],
      ]
      return h('div', null,
        h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 } },
          rows.map(([label, value]) => h('div', {
            key: label,
            style: { background: 'var(--dsw-alias-fill-tsp-secondary)', borderRadius: 8, padding: '8px 10px' },
          },
            h('div', { style: { fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' } }, label),
            h('div', { style: { fontSize: 18, lineHeight: '24px', color: 'var(--dsw-alias-label-primary)' } }, String(value))))),
        h('p', { style: { margin: '10px 0 0', fontSize: 12, color: 'var(--dsw-alias-label-tertiary)' } }, t('panel.hint')))
    }

    /** 设置页里的完整页。 */
    function FusionSettingsPanel() {
      const t = translate
      const { state, error } = useSnapshot(true)
      return h('div', { 'data-fusion-page': true },
        h('h2', { style: { margin: '0 0 6px', fontSize: 20 } }, t('settings.label')),
        h(SnapshotBody, { state, error, t }),
        h('section', { style: { marginTop: 16 } },
          h('h3', { style: { margin: '0 0 6px', fontSize: 14 } }, t('panel.tools')),
          h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)', lineHeight: 1.6 } },
            (state?.tools ?? []).join(' · '))))
    }

    /** 左侧边栏底部入口：点击弹出浮层。 */
    function FusionSidebarEntry({ wide }) {
      const t = translate
      const [open, setOpen] = React.useState(false)
      const buttonRef = React.useRef(null)
      const [anchor, setAnchor] = React.useState(null)
      const { state, error } = useSnapshot(open)

      React.useLayoutEffect(() => {
        if (!open) return undefined
        const place = () => {
          const rect = buttonRef.current?.getBoundingClientRect()
          if (rect) setAnchor({ left: rect.left, bottom: window.innerHeight - rect.top + 8 })
        }
        place()
        window.addEventListener('resize', place)
        return () => window.removeEventListener('resize', place)
      }, [open])

      return h('div', { style: { position: 'relative', width: '100%' } },
        open && anchor && h('section', {
          'data-fusion-sidebar-panel': true,
          'aria-label': t('panel.title'),
          style: {
            position: 'fixed',
            left: Math.max(8, Math.min(anchor.left, window.innerWidth - 328)),
            bottom: anchor.bottom,
            zIndex: 30,
            width: 316,
            maxWidth: 'calc(100vw - 16px)',
            maxHeight: '60vh',
            overflowY: 'auto',
            padding: 12,
            borderRadius: 12,
            border: '1px solid var(--dsw-alias-border-l1)',
            background: 'var(--dsw-specific-menu)',
            boxShadow: 'var(--dsw-elevation-prominent)',
            backdropFilter: 'var(--dsw-menu-backdrop-filter)',
            color: 'var(--dsw-alias-label-primary)',
          },
        },
          h('h3', { style: { margin: '0 0 8px', fontSize: 14 } }, t('panel.title')),
          h(SnapshotBody, { state, error, t })),
        h('button', {
          ref: buttonRef,
          type: 'button',
          'aria-label': t('sidebar.label'),
          'aria-expanded': open,
          title: t('sidebar.label'),
          onClick: () => setOpen((value) => !value),
          style: {
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            width: '100%',
            height: 36,
            padding: wide ? '0 10px' : 0,
            justifyContent: wide ? 'flex-start' : 'center',
            border: 0,
            borderRadius: 10,
            background: open ? 'var(--dsw-alias-interactive-bg-hover)' : 'transparent',
            color: 'var(--dsw-alias-label-primary)',
            font: 'inherit',
            fontSize: 13,
            cursor: 'pointer',
            overflow: 'hidden',
          },
        },
          h(WhaleIcon, { size: wide ? 16 : 18 }),
          wide && h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, t('sidebar.label'))))
    }

    /** settings.section.icon：与 settings.section id 对齐。 */
    function FusionSectionIcon({ size = 16, active = false }) {
      return h(WhaleIcon, { size, active })
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'fusion-companion: locale')
        translate = ctx.locale.bind(NS)

        // 修复：不传 label 时 DSH 导航按钮没有文字；icon 走独立 slot。
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'fusion-companion',
          order: 90,
          label: () => ctx.locale.bind(NS)('settings.label'),
          locale: NS,
        }, FusionSettingsPanel))
        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon',
          id: 'fusion-companion',
        }, FusionSectionIcon))

        // 左侧边栏底部入口；宽栏显示「共栖」，收起栏只显示鲸鱼图标。
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'fusion-companion',
          order: 80,
          locale: NS,
        }, FusionSidebarEntry))
      },
    }
  },
})
