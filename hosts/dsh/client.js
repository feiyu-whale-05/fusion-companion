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
    const ICON_DATA = 'data:image/png;base64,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'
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
      return h('img', {
        src: ICON_DATA,
        width: size,
        height: size,
        alt: '',
        draggable: false,
        'aria-hidden': true,
        style: {
          display: 'block',
          objectFit: 'contain',
          opacity: active ? 1 : 0.92,
          flex: 'none',
        },
      })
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
