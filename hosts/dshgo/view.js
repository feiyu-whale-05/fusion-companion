/**
 * DSH Go 原生面板/状态条的纯函数。
 *
 * 只依赖快照，不碰 DSH service；面板视图用 data 绑定，桥接只推小补丁。
 */

const WORDS = {
  zh: {
    mood: '心情',
    memory: '记忆',
    tools: '工具',
    distance: '距离',
    libido: '欲望',
    note: '身体、记忆与心情由同一套内核驱动；这里只显示快照。',
    strip: (mood) => `共栖 · 心情 ${mood}`,
  },
  en: {
    mood: 'Mood',
    memory: 'Memory',
    tools: 'Tools',
    distance: 'Distance',
    libido: 'Libido',
    note: 'Body, memory and mood come from the same kernel. This is a read-only snapshot.',
    strip: (mood) => `Fusion · mood ${mood}`,
  },
}

export function words(locale) {
  return typeof locale === 'string' && locale.toLowerCase().startsWith('en') ? WORDS.en : WORDS.zh
}

export function panelView(caps = {}) {
  const w = words(caps.locale)
  return {
    type: 'stack',
    children: [
      {
        type: 'row',
        children: [
          { type: 'metric', label: w.mood, value: { $: 'data.mood' } },
          { type: 'metric', label: w.memory, value: { $: 'data.memory' } },
          { type: 'metric', label: w.tools, value: { $: 'data.tools' } },
        ],
      },
      {
        type: 'keyValue',
        items: [
          [w.distance, { $: 'data.distance' }],
          [w.libido, { $: 'data.libido' }],
        ],
      },
      { type: 'text', text: w.note, tone: 'muted' },
    ],
  }
}

export function panelData(snapshot = {}) {
  const mood = snapshot.mood ?? {}
  const body = snapshot.body ?? {}
  const memory = Array.isArray(snapshot.memory) ? snapshot.memory : []
  const tools = Array.isArray(snapshot.tools) ? snapshot.tools : []
  return {
    mood: Math.round(Number(mood.mood ?? 0)),
    memory: memory.length,
    tools: tools.length,
    distance: String(body.distance ?? '—'),
    libido: Math.round(Number(body.libido ?? 0)),
  }
}

export function stripData(snapshot = {}, locale = 'zh') {
  const data = panelData(snapshot)
  return { text: words(locale).strip(data.mood), icon: 'heart' }
}
