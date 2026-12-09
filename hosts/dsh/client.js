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
    const ICON_DATA = 'data:image/png;base64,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';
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
      'panel.back': '返回对话',
      'panel.subtitle': '跨宿主内核快照',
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
      'panel.back': 'Back to chat',
      'panel.subtitle': 'Cross-host kernel snapshot',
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

    /** 左侧栏「共栖」主面板：从侧栏入口打开。 */
    function FusionMainPage({ close }) {
      const t = translate
      const { state, error } = useSnapshot(true)
      return h('div', {
        'data-fusion-main': true,
        style: { maxWidth: 760, margin: '0 auto', padding: '24px 24px 48px', boxSizing: 'border-box' },
      },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 } },
          h('h1', { style: { margin: 0, fontSize: 24, lineHeight: '32px' } }, t('panel.title')),
          h('button', {
            type: 'button',
            onClick: () => close?.(),
            style: {
              marginLeft: 'auto', border: '1px solid var(--dsw-alias-border-l1)',
              borderRadius: 8, background: 'transparent', color: 'var(--dsw-alias-label-secondary)',
              font: 'inherit', fontSize: 12, padding: '6px 10px', cursor: 'pointer',
            },
          }, t('panel.back'))),
        h('p', { style: { margin: '0 0 16px', color: 'var(--dsw-alias-label-tertiary)', fontSize: 12 } }, t('panel.subtitle')),
        h(SnapshotBody, { state, error, t }),
        h('section', { style: { marginTop: 20 } },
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
      inject: ['slots', 'locale', 'layout'],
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

        // 左侧栏全局面板：主面板 + 同一 id 的导航图标/文字。
        const PANEL_ID = 'fusion-companion'
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ close: () => ctx.layout.selectPanel(null) }),
        }, FusionMainPage))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 30,
          locale: NS,
          label: () => ctx.locale.bind(NS)('sidebar.label'),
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
