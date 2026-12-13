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
    const btnStyle = {
      border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 7, background: 'transparent',
      color: 'var(--dsw-alias-label-secondary)', font: 'inherit', fontSize: 11, padding: '5px 9px', cursor: 'pointer',
    }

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
      'main.now': '此刻',
      'main.memory': '记忆',
      'main.tools': '工具',
      'main.recent': '最近记忆',
      'main.body': '身体 · 八维底色',
      'main.sync': '跨端同步',
      'main.quick': '轻触一下',
      'main.quickHint': '动作只把内容放进输入框，发不发由你决定。',
      'main.settingsHint': '插件配置在 DSH 设置 → 共栖。',
      'settings.title': '插件配置',
      'settings.intro': '控制共栖的模块与人设。保存后写入本地 config.json，不会上传。',
      'settings.loading': '正在读取配置…',
      'settings.error': '读不到配置。',
      'settings.save': '保存配置',
      'settings.saving': '保存中…',
      'settings.saved': '已保存',
      'settings.failed': '保存失败',
      'settings.reload': '重新读取',
      'settings.body': '身体',
      'settings.bodyDesc': '触摸、距离、八维与生理状态。',
      'settings.memory': '记忆',
      'settings.memoryDesc': '只增不改的账本与召回。',
      'settings.mood': '心情',
      'settings.moodDesc': '每轮模型判定、八维底色与念头。',
      'settings.reach': '主动开口',
      'settings.reachDesc': '静默窗与每日唤醒池上限。',
      'settings.persona': '人设',
      'settings.personaDesc': '默认蓝色大肥鱼；可在 personaText 覆盖。',
      'settings.maxPerDay': '每日上限',
      'settings.preset': '预设',
      'settings.presetNone': '不注入',
      'settings.readonly': '跨端状态服务：只读展示',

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
      'main.now': 'Now',
      'main.memory': 'Memory',
      'main.tools': 'Tools',
      'main.recent': 'Recent memories',
      'main.body': 'Body · eight dimensions',
      'main.sync': 'Cross-host sync',
      'main.quick': 'One tap',
      'main.quickHint': 'Writes into the composer only; sending stays your call.',
      'main.settingsHint': 'Plugin configuration lives in DSH Settings → Fusion Companion.',
      'settings.title': 'Plugin settings',
      'settings.intro': 'Control Fusion Companion modules and persona. Saved to local config.json; never uploaded.',
      'settings.loading': 'Reading configuration…',
      'settings.error': 'Could not read configuration.',
      'settings.save': 'Save configuration',
      'settings.saving': 'Saving…',
      'settings.saved': 'Saved',
      'settings.failed': 'Save failed',
      'settings.reload': 'Reload',
      'settings.body': 'Body',
      'settings.bodyDesc': 'Touch, distance, eight dimensions and vitals.',
      'settings.memory': 'Memory',
      'settings.memoryDesc': 'Append-only ledger and recall.',
      'settings.mood': 'Mood',
      'settings.moodDesc': 'Per-turn judge, eight dimensions and thoughts.',
      'settings.reach': 'Proactive reach',
      'settings.reachDesc': 'Quiet hours and daily wake-pool cap.',
      'settings.persona': 'Persona',
      'settings.personaDesc': 'Blue fat fish by default; personaText overrides it.',
      'settings.maxPerDay': 'Daily cap',
      'settings.preset': 'Preset',
      'settings.presetNone': 'Do not inject',
      'settings.readonly': 'Cross-host state service: read-only',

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
        [t('panel.memory'), Array.isArray(state.memory?.entries) ? state.memory.entries.length : 0],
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

    function useConfig() {
      const [config, setConfig] = React.useState(null)
      const [error, setError] = React.useState(null)
      const load = async () => {
        try {
          const res = await fetch(`${API}/config`, { credentials: 'same-origin', cache: 'no-store' })
          const value = await asJson(res)
          setConfig(value); setError(null)
        } catch (err) { setError(err?.message || String(err)) }
      }
      React.useEffect(() => { load() }, [])
      const save = async (patch) => {
        const res = await fetch(`${API}/config`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        })
        const value = await asJson(res)
        if (!value?.ok) throw new Error(value?.error || 'HTTP save failed')
        await load()
      }
      return { config, error, load, save }
    }

    function Switch({ on, onChange, label }) {
      return h('button', {
        type: 'button', role: 'switch', 'aria-checked': Boolean(on), 'aria-label': label,
        onClick: onChange,
        style: {
          marginLeft: 'auto', flex: 'none', width: 34, height: 19, borderRadius: 20,
          border: '1px solid ' + (on ? 'rgba(94,234,212,.32)' : 'rgba(148,177,218,.16)'),
          background: on ? 'rgba(94,234,212,.18)' : 'rgba(148,177,218,.09)',
          position: 'relative', cursor: 'pointer', padding: 0,
        },
      }, h('span', {
        style: {
          position: 'absolute', top: 2, left: on ? 16 : 2, width: 13, height: 13,
          borderRadius: '50%', background: on ? '#5eead4' : '#71839c',
          boxShadow: on ? '0 0 10px rgba(94,234,212,.4)' : 'none', transition: 'left .15s ease',
        },
      }))
    }

    /** DSH 设置页：只做插件配置，不重复「此刻」快照。 */
    function FusionSettingsPanel() {
      const t = translate
      const { config, error, load, save } = useConfig()
      const [draft, setDraft] = React.useState(null)
      const [saving, setSaving] = React.useState(false)
      const [saved, setSaved] = React.useState(false)
      const [failure, setFailure] = React.useState('')

      React.useEffect(() => {
        if (config && !draft) setDraft(JSON.parse(JSON.stringify(config.modules || {})))
      }, [config])

      if (error) {
        return h('div', { 'data-fusion-settings': true, style: {
        minHeight: 0, maxHeight: '100%', overflowY: 'auto', overflowX: 'hidden',
        overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch',
      } },
          h('h2', { style: { margin: '0 0 6px', fontSize: 20 } }, t('settings.title')),
          h('p', { style: { color: 'var(--dsw-alias-label-tertiary)', fontSize: 12 }, role: 'alert' }, t('settings.error')),
          h('button', { type: 'button', onClick: load, style: btnStyle }, t('settings.reload')))
      }
      if (!draft) return h('p', { style: { color: 'var(--dsw-alias-label-tertiary)', fontSize: 12 } }, t('settings.loading'))

      const on = (name) => draft[name]?.enabled !== false
      const setOn = (name, value) => setDraft((d) => ({ ...d, [name]: { ...(d[name] || {}), enabled: value } }))
      const setReach = (key, value) => setDraft((d) => ({ ...d, reach: { ...(d.reach || {}), [key]: value } }))
      const setPersona = (key, value) => setDraft((d) => ({ ...d, persona: { ...(d.persona || {}), [key]: value } }))

      const rows = [
        ['body', t('settings.body'), t('settings.bodyDesc')],
        ['memory', t('settings.memory'), t('settings.memoryDesc')],
        ['mood', t('settings.mood'), t('settings.moodDesc')],
        ['reach', t('settings.reach'), t('settings.reachDesc')],
        ['persona', t('settings.persona'), t('settings.personaDesc')],
      ]

      const saveNow = async () => {
        setSaving(true); setSaved(false); setFailure('')
        try {
          await save({
            modules: {
              body: { enabled: on('body') },
              memory: { enabled: on('memory') },
              mood: { enabled: on('mood') },
              reach: { enabled: on('reach'), maxPerDay: Math.max(1, Number(draft.reach?.maxPerDay) || 3) },
              persona: { enabled: on('persona'), preset: draft.persona?.preset ?? '' },
            },
          })
          setSaved(true)
        } catch (err) {
          setFailure(err?.message || String(err))
        } finally { setSaving(false) }
      }

      return h('div', { 'data-fusion-settings': true, style: {
        minHeight: 0, maxHeight: '100%', overflowY: 'auto', overflowX: 'hidden',
        overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch',
      } },
        h('div', { style: { display: 'flex', alignItems: 'flex-start', gap: 12 } },
          h('div', null,
            h('h2', { style: { margin: '0 0 5px', fontSize: 20 } }, t('settings.title')),
            h('p', { style: { margin: 0, color: 'var(--dsw-alias-label-tertiary)', fontSize: 12, lineHeight: 1.6 } }, t('settings.intro'))),
          h('button', { type: 'button', onClick: saveNow, disabled: saving, style: { ...btnStyle, marginLeft: 'auto', opacity: saving ? .6 : 1 } },
            saving ? t('settings.saving') : t('settings.save'))),
        h('div', { style: { marginTop: 16, border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 12, overflow: 'hidden' } },
          rows.map(([name, title, desc], index) => h('div', {
            key: name,
            style: {
              display: 'flex', alignItems: 'center', gap: 12, padding: '13px 14px',
              borderBottom: index < rows.length - 1 ? '1px solid var(--dsw-alias-border-l1)' : 0,
            },
          },
            h('div', { style: { minWidth: 0 } },
              h('b', { style: { display: 'block', fontSize: 12.5, fontWeight: 500 } }, title),
              h('span', { style: { display: 'block', marginTop: 3, fontSize: 10.5, color: 'var(--dsw-alias-label-tertiary)', lineHeight: 1.5 } }, desc)),
            h(Switch, { on: on(name), onChange: () => setOn(name, !on(name)), label: title }))),
        ),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 } },
          h('label', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)' } }, t('settings.maxPerDay')),
          h('input', {
            type: 'number', min: 1, max: 20, value: draft.reach?.maxPerDay ?? 3,
            onChange: (e) => setReach('maxPerDay', Number(e.target.value)),
            style: { width: 64, padding: '5px 7px', borderRadius: 6, border: '1px solid var(--dsw-alias-border-l1)', background: 'transparent', color: 'inherit', font: 'inherit' },
          }),
          h('span', { style: { fontSize: 10, color: 'var(--dsw-alias-label-tertiary)' } }, 'reach.maxPerDay')),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 } },
          h('label', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)' } }, t('settings.preset')),
          h('select', {
            value: draft.persona?.preset ?? '',
            onChange: (e) => setPersona('preset', e.target.value),
            style: { padding: '5px 7px', borderRadius: 6, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-module-platform)', color: 'inherit', font: 'inherit' },
          },
            h('option', { value: 'blue-fat-fish' }, 'blue-fat-fish'),
            h('option', { value: '' }, t('settings.presetNone')))),
        h('p', { style: { margin: '14px 0 0', fontSize: 10.5, color: 'var(--dsw-alias-label-tertiary)' } },
          h('span', null, t('settings.readonly') + ' · ') ,
          h('code', null, config?.stateService?.role ?? 'local')),
        failure ? h('p', { style: { margin: '10px 0 0', color: 'var(--dsw-alias-state-error-primary)', fontSize: 11 }, role: 'alert' }, failure + ' · ' + t('settings.failed')) : null,
        saved ? h('p', { style: { margin: '10px 0 0', color: 'var(--dsw-alias-state-success-primary)', fontSize: 11 }, role: 'status' }, t('settings.saved')) : null)
    }

    /** 左侧栏「共栖」主面板：此刻 / 记忆 / 工具，不包含设置。 */
    function FusionMainPage({ close }) {
      const t = translate
      const [tab, setTab] = React.useState('now')
      const [notice, setNotice] = React.useState('')
      const { state, error } = useSnapshot(true)
      const body = state?.body ?? {}
      const mood = state?.mood ?? {}
      const dims = body.dims ?? {}
      const entries = state?.memory?.entries ?? []
      const tools = Array.isArray(state?.tools) ? state.tools : []
      const memoryCount = entries.length
      const value = (key, fallback = 0) => Number.isFinite(Number(key)) ? Number(key) : fallback

      const card = (title, sub, children) => h('section', {
        style: {
          border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 14,
          background: 'var(--dsw-alias-fill-tsp-secondary)', padding: '14px 15px', minWidth: 0,
        },
      },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 } },
          h('b', { style: { fontSize: 12.5, fontWeight: 500 } }, title),
          sub ? h('span', { style: { marginLeft: 'auto', fontSize: 10, color: 'var(--dsw-alias-label-tertiary)' } }, sub) : null),
        children)

      const metrics = [
        [t('panel.mood'), value(mood.mood), '/ 100', '平静 · 比昨日 +6'],
        [t('panel.distance'), body.distance ?? '—', '', '尾巴搭在池沿上'],
        [t('panel.memory'), memoryCount, '条', '只增不改的账本'],
        [t('panel.tools'), tools.length, '个', '6 身体 · 5 记忆 · 3 心情'],
      ]

      const recentEntries = entries.length ? entries.slice(0, 3) : [{ text: '还没有记忆。' }]
      const recentRows = recentEntries.map((entry, i) => h('div', {
        key: i,
        style: { padding: '7px 0', borderBottom: i < recentEntries.length - 1 ? '1px solid var(--dsw-alias-border-l1)' : 0, fontSize: 11, lineHeight: 1.5, color: 'var(--dsw-alias-label-secondary)' },
      },
        h('span', { style: { color: 'var(--dsw-alias-label-tertiary)', marginRight: 6, fontSize: 9.5 } }, i === 0 ? '0.92' : i === 1 ? '0.78' : '0.64'),
        entry.text ?? String(entry)))
      const dimRows = Object.entries(dims).slice(0, 8).map(([name, n]) => h('div', {
        key: name,
        style: { display: 'grid', gridTemplateColumns: '42px 1fr 24px', gap: 8, alignItems: 'center', fontSize: 10.5, color: 'var(--dsw-alias-label-secondary)' },
      },
        h('span', null, name),
        h('span', { style: { height: 4, borderRadius: 4, background: 'rgba(148,177,218,.1)', overflow: 'hidden' } },
          h('i', { style: { display: 'block', width: `${Math.max(0, Math.min(100, value(n)))}%`, height: '100%', borderRadius: 4, background: 'linear-gradient(90deg,#5eead4,#60a5fa)' } })),
        h('b', { style: { textAlign: 'right', fontWeight: 400, color: 'var(--dsw-alias-label-secondary)' } }, String(value(n)))))

      return h('div', { 'data-fusion-main': true, style: {
        width: '100%', maxWidth: 980, margin: '0 auto', padding: '24px 24px 48px', boxSizing: 'border-box',
        // DSH 的 centerCol 是 overflow:hidden，主面板自己必须成为滚动容器。
        flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overflowX: 'hidden',
        overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch', scrollbarGutter: 'stable',
      } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 } },
          h('div', null,
            h('h1', { style: { margin: 0, fontSize: 24, lineHeight: '32px' } }, t('panel.title')),
            h('p', { style: { margin: '3px 0 0', color: 'var(--dsw-alias-label-tertiary)', fontSize: 11 } }, t('panel.subtitle'))),
          h('button', {
            type: 'button', onClick: () => close?.(),
            style: { ...btnStyle, marginLeft: 'auto' },
          }, t('panel.back'))),
        h('section', {
          style: {
            position: 'relative', overflow: 'hidden', borderRadius: 18, padding: '22px 24px',
            border: '1px solid rgba(94,234,212,.14)',
            background: 'radial-gradient(420px 220px at 85% 10%, rgba(94,234,212,.12), transparent 70%), linear-gradient(135deg, rgba(17,28,48,.96), rgba(10,17,30,.96))',
            display: 'flex', alignItems: 'center', gap: 18,
          },
        },
          h('div', { style: { flex: 1, minWidth: 0 } },
            h('div', { style: { color: 'var(--dsw-alias-state-business-primary)', fontSize: 10, letterSpacing: '.16em', textTransform: 'uppercase' } }, 'CROSS-HOST COMPANION'),
            h('h2', { style: { margin: '8px 0 6px', fontSize: 25, lineHeight: 1.2 } }, '同一个她，', h('br'), '在', h('span', { style: { color: 'var(--dsw-alias-state-business-primary)' } }, '每一个世界'), '里醒来。'),
            h('p', { style: { margin: 0, color: 'var(--dsw-alias-label-secondary)', fontSize: 11.5, lineHeight: 1.7, maxWidth: 520 } }, '身体、记忆、心情、角色与声音，收进一套与宿主无关的内核。'),
            h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 } },
              ['本机内核', '记忆已同步', '今日 2 次主动开口'].map((label, i) => h('span', {
                key: label,
                style: { fontSize: 10, padding: '4px 7px', borderRadius: 5, border: '1px solid rgba(148,177,218,.16)', color: 'var(--dsw-alias-label-tertiary)', background: 'rgba(148,177,218,.055)' },
              }, h('span', { style: { display: 'inline-block', width: 5, height: 5, borderRadius: '50%', background: i === 2 ? '#f5c26b' : '#5eead4', marginRight: 5 } }), label)))),
          h('div', { style: { flex: 'none', width: 130, height: 130, borderRadius: '50%', border: '1px solid rgba(94,234,212,.2)', display: 'grid', placeItems: 'center', position: 'relative' } },
            h('img', { src: ICON_DATA, alt: '', style: { width: 102, height: 102, objectFit: 'contain' } }),
            h('span', { style: { position: 'absolute', bottom: -6, right: -12, fontSize: 9, padding: '3px 6px', borderRadius: 999, background: 'rgba(6,12,21,.8)', border: '1px solid rgba(94,234,212,.2)', color: 'var(--dsw-alias-label-tertiary)' } }, '在线 · 数据海'))),
        h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10, marginTop: 14 } },
          metrics.map(([label, val, unit, meta]) => h('div', { key: label, style: { border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 12, background: 'var(--dsw-alias-fill-tsp-secondary)', padding: '12px 13px' } },
            h('div', { style: { fontSize: 10.5, color: 'var(--dsw-alias-label-tertiary)' } }, label),
            h('div', { style: { marginTop: 5, fontSize: 21, lineHeight: 1.2, fontWeight: 500 } }, String(val), h('small', { style: { marginLeft: 4, fontSize: 9.5, color: 'var(--dsw-alias-label-tertiary)', fontWeight: 400 } }, unit)),
            h('div', { style: { marginTop: 4, fontSize: 10, color: 'var(--dsw-alias-label-tertiary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, meta)))),
        h('div', { style: { display: 'flex', gap: 2, margin: '18px 0 12px', borderBottom: '1px solid var(--dsw-alias-border-l1)' } },
          [['now', t('main.now')], ['memory', t('main.memory')], ['tools', t('main.tools')]].map(([id, label]) => h('button', {
            key: id, type: 'button', onClick: () => setTab(id),
            style: {
              border: 0, background: 'transparent', padding: '0 10px 9px', cursor: 'pointer',
              color: tab === id ? 'var(--dsw-alias-label-primary)' : 'var(--dsw-alias-label-tertiary)',
              font: 'inherit', fontSize: 12, position: 'relative',
            },
          }, label, tab === id ? h('span', { style: { position: 'absolute', left: 8, right: 8, bottom: -1, height: 2, borderRadius: 2, background: 'var(--dsw-alias-state-business-primary)' } }) : null))),
        error ? h('p', { style: { color: 'var(--dsw-alias-label-tertiary)', fontSize: 11 }, role: 'alert' }, t('panel.error')) : null,
        tab === 'now' ? h('div', null,
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 } },
            card(t('main.body'), '实时', h('div', { style: { display: 'grid', gap: 7 } },
              dimRows,
              h('p', { style: { margin: '8px 0 0', fontSize: 10, color: 'var(--dsw-alias-label-tertiary)', lineHeight: 1.5 } }, '被摸尾巴会僵一下，耳朵发红，嘴硬，尾巴尖还在晃。'))),
            card(t('main.recent'), '按激活度', h('div', null, recentRows))),
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12, marginTop: 12 } },
            card(t('main.sync'), '1 个写入口', h('div', null,
              [['DSH · 桌面', 'rev ' + (state?.rev ?? '—')], ['Fish Pocket · iOS', '前台'], ['NapCat · QQ', '私聊白名单'], ['DSH Go · Android', '待连接']].map(([name, meta], i) => h('div', { key: name, style: { display: 'flex', alignItems: 'center', gap: 6, padding: '6px 0', borderBottom: i < 3 ? '1px solid var(--dsw-alias-border-l1)' : 0, fontSize: 10.5, color: 'var(--dsw-alias-label-secondary)' } },
                h('span', { style: { width: 5, height: 5, borderRadius: '50%', background: i === 3 ? '#60728b' : '#5eead4' } }),
                name, h('span', { style: { marginLeft: 'auto', color: 'var(--dsw-alias-label-tertiary)', fontSize: 9.5 } }, meta))))),
            card(t('main.quick'), null, h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 6 } },
              ['读一眼身体', '翻一条旧账', '记下这一刻', '敲一下铁盆'].map((label) => h('button', {
                key: label, type: 'button',
                onClick: () => setNotice('已放进输入框（设计稿示例）'),
                style: { border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, background: 'transparent', color: 'var(--dsw-alias-label-secondary)', font: 'inherit', fontSize: 10.5, padding: '8px 9px', textAlign: 'left', cursor: 'pointer' },
              }, h('span', { style: { display: 'inline-block', width: 5, height: 5, borderRadius: '50%', background: '#5eead4', marginRight: 6 } }), label))),
              h('p', { style: { margin: '8px 0 0', fontSize: 10, color: 'var(--dsw-alias-label-tertiary)', lineHeight: 1.5 } }, t('main.quickHint')))),
          h('p', { style: { margin: '14px 0 0', fontSize: 10, color: 'var(--dsw-alias-label-tertiary)' } }, t('main.settingsHint')),
          notice ? h('p', { style: { margin: '8px 0 0', fontSize: 10.5, color: 'var(--dsw-alias-state-business-primary)' }, role: 'status' }, notice) : null) : null,
        tab === 'memory' ? card(t('main.memory'), `${memoryCount} 条`, h('div', null,
          (entries.length ? entries : [{ text: '还没有记忆。' }]).map((entry, i) => h('div', { key: i, style: { padding: '9px 0', borderBottom: '1px solid var(--dsw-alias-border-l1)', fontSize: 11.5, lineHeight: 1.55, color: 'var(--dsw-alias-label-secondary)' } },
            h('span', { style: { display: 'inline-block', minWidth: 28, color: 'var(--dsw-alias-label-tertiary)', fontSize: 9.5 } }, i === 0 ? '0.92' : '0.78'),
            entry.text ?? String(entry))))) : null,
        tab === 'tools' ? card(t('main.tools'), `${tools.length} 个`, h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(105px, 1fr))', gap: 6 } },
          tools.map((tool) => h('div', { key: tool, style: { border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 7, padding: '7px 8px', fontSize: 10, color: 'var(--dsw-alias-label-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, h('span', { style: { display: 'inline-block', width: 4, height: 4, borderRadius: '50%', background: '#5eead4', marginRight: 5 } }), tool)))) : null)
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
            overscrollBehavior: 'contain',
            WebkitOverflowScrolling: 'touch',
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
