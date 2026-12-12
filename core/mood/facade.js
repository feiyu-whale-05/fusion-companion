/**
 * 心情门面（MoodFacade）：两套上游心情能力收成一扇门。
 *
 * 上游来源（详见 docs/MAPPING.md）：
 *  - model-judge/  dsh-feiyu-mood   每轮聊完用模型判心情涨跌 + 七维 + 理由 + 置信度；
 *                                    一次变化只说一次；置信度低于门槛只记后台不进嘴。
 *  - heart/        astrbot fish_heart 九维情绪 / 五档状态 / 怀疑戒心 / 念头 / 小约定 /
 *                                    生日纪念日 / 做梦 / 早安晚安 / 群友模式。
 *                                    纯 Python 参考实现见 hosts/astrbot/modules/。
 *
 * 分工纪律（沿用上游）：心情插件管「她此刻什么心情、在惦记什么」，不建第二套记忆、
 * 不碰已有记忆数据；记忆插件管「她记得什么」。两者互不改写。
 */
import { moduleConfig } from '../common/config.js'
import { moduleFile } from '../common/paths.js'
import { loadJson, saveJson, clampNum } from '../common/store.js'
import { moodEvent } from '../common/events.js'

const SCHEMA = 1
const DIMS = ['happy', 'calm', 'sweet', 'heartache', 'worry', 'sad', 'jealous', 'angry']
const DEFAULTS = {
  enabled: true,
  mood: 70,
  dims: Object.fromEntries(DIMS.map((d) => [d, 20])),
  timeline: [],       // {at, delta, dims, why, confidence, announced}
  thoughts: [],       // 心里攒的念头 {id, text, kind, satisfied, createdAt, cooledAt}
  promises: [],       // 短期小约定 {id, text, dueAt, fulfilled}
  lastAnnouncedKey: '',
}

export class MoodFacade {
  constructor({ bus } = {}) {
    this.bus = bus
    this.state = null
    this.path = moduleFile('mood', 'state.json')
  }

  load() {
    if (this.state) return this.state
    const { data } = loadJson(this.path, DEFAULTS, SCHEMA)
    delete data.__repairs
    data.mood = clampNum(data.mood, 0, 100, 70)
    data.dims = Object.fromEntries(DIMS.map((d) => [d, clampNum(data.dims?.[d], 0, 100, 20)]))
    data.timeline = (Array.isArray(data.timeline) ? data.timeline : []).slice(-200)
    this.state = data
    return this.state
  }

  save() {
    if (!this.state) return
    saveJson(this.path, this.state)
  }

  cfg() { return moduleConfig('mood') }

  /**
   * 一轮结束后的心情判定结果入库。
   * @param {{delta:number, dims:object, why:string, confidence:number, source:string}} judge
   */
  applyJudge(judge = {}) {
    const s = this.load()
    const floor = this.cfg()?.modelJudge?.confidenceFloor ?? 0.5
    const confident = (judge.confidence ?? 1) >= floor
    const entry = {
      at: Date.now(),
      delta: Number.isFinite(Number(judge.delta)) ? Number(judge.delta) : 0,
      dims: judge.dims && typeof judge.dims === 'object' && !Array.isArray(judge.dims) ? judge.dims : {},
      why: judge.why ?? '',
      confidence: Number.isFinite(Number(judge.confidence)) ? Number(judge.confidence) : 1,
      announced: false,
      confident,
    }
    s.mood = clampNum(s.mood + entry.delta, 0, 100, 70)
    for (const [k, v] of Object.entries(entry.dims)) {
      if (k in s.dims) s.dims[k] = clampNum(s.dims[k] + (Number(v) || 0), 0, 100, s.dims[k])
    }
    s.timeline.push(entry)
    if (s.timeline.length > 200) s.timeline.splice(0, s.timeline.length - 200)

    // 一次变化只说一次：同一份判定进了历史就不重复念；没底的不进嘴。
    const key = `${entry.delta}:${entry.why}:${JSON.stringify(entry.dims)}`
    if (confident && this.cfg()?.modelJudge?.announceOnce !== false && key !== s.lastAnnouncedKey) {
      entry.announced = true
      s.lastAnnouncedKey = key
      this.bus?.emit('mood:announce', entry)
    }
    this.bus?.emit('mood:event', moodEvent({
      kindId: dominantDim(s.dims), intensity: entry.confidence * 100, why: entry.why, source: judge.source,
    }))
    this.save()
    return entry
  }

  /** 记一笔情绪现行（身体/对话直接进料，不等模型判定）。 */
  feel(ev = {}) {
    const s = this.load()
    const dim = ev.kindId ?? 'calm'
    if (!(dim in s.dims)) return { dim, value: null, reason: 'unknown-dim' }
    s.dims[dim] = clampNum(s.dims[dim] + (ev.intensity ?? 30) * 0.3, 0, 100, s.dims[dim])
    this.bus?.emit('mood:event', { ...ev, kindId: dim })
    this.save()
    return { dim, value: s.dims[dim] }
  }

  /** 攒一个念头（想被夸 / 想被抱 / 想听你说今天怎么样……）。 */
  addThought(text, kind = 'wish') {
    const s = this.load()
    const t = { id: `th${s.thoughts.length + 1}`, text, kind, satisfied: false, createdAt: Date.now() }
    s.thoughts.push(t)
    this.save()
    return t
  }

  /** 兑现一个念头 / 小约定。 */
  fulfill(id) {
    const s = this.load()
    const t = [...s.thoughts, ...s.promises].find((x) => x.id === id)
    if (!t) return null
    t.satisfied = true
    t.fulfilledAt = Date.now()
    this.save()
    return t
  }

  /** 注入行：当前心情 + 未兑现念头；只在跨档或跨十位分界线时往外走。 */
  injectLines() {
    const s = this.load()
    if (s.enabled === false) return []
    const lines = []
    const label = moodLabel(s.mood)
    const dims = Object.entries(s.dims).filter(([, v]) => v >= 30).map(([k, v]) => `${dimName(k)}${Math.round(v)}`)
    lines.push(`[心情] ${label}（${Math.round(s.mood)}）${dims.length ? '　' + dims.join(' ') : ''}`)
    const pending = s.thoughts.filter((t) => !t.satisfied).slice(0, 3)
    if (pending.length) lines.push('惦记着：' + pending.map((t) => t.text).join('、'))
    return lines
  }

  snapshot() {
    const s = this.load()
    return { mood: s.mood, dims: s.dims, timeline: s.timeline.slice(-20), pendingThoughts: s.thoughts.filter((t) => !t.satisfied) }
  }

  toolDefs() {
    return [
      {
        name: 'mood_check',
        description: '读此刻心情档位、八维数值与最近时间线。',
        parameters: { type: 'object', properties: {} },
        execute: () => this.snapshot(),
      },
      {
        name: 'mood_feel',
        description: '记一笔情绪现行；事退了才结到底色上。',
        parameters: {
          type: 'object',
          properties: {
            kindId: { type: 'string', enum: DIMS },
            intensity: { type: 'number' },
            why: { type: 'string' },
            toward: { type: 'string', description: '按人记：谁惹的，不迁怒别人' },
          },
          required: [],
        },
        execute: (a) => this.feel(a),
      },
      {
        name: 'mood_thought',
        description: '攒一个心里的念头；被满足留下心情，凉掉轻微回落。',
        parameters: { type: 'object', properties: { text: { type: 'string' }, kind: { type: 'string' } }, required: ['text'] },
        execute: (a) => this.addThought(a?.text, a?.kind),
      },
    ]
  }
}

function moodLabel(m) {
  if (m >= 85) return '很轻快'
  if (m >= 70) return '平静'
  if (m >= 50) return '有点低落'
  if (m >= 30) return '委屈'
  return '很难受'
}

function dominantDim(dims) {
  return Object.entries(dims).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'calm'
}

function dimName(k) {
  return { happy: '开心', calm: '踏实', sweet: '甜蜜', heartache: '心疼', worry: '担心', sad: '难过', jealous: '吃醋', angry: '生气' }[k] ?? k
}
