/**
 * 身体门面（BodyFacade）：把四套上游身体引擎收成一扇门。
 *
 * 上游来源（详见 docs/MAPPING.md）：
 *  - soma/    dsh-soma        微分方程感官：触觉 / 温度 / 内脏 / 激素 / 昼夜 / 残留记忆
 *  - zones/   universal-body-clock  十二格 / 八维 / 欲望 / 情绪余温
 *  - organs/  dsh-body        分钟级器官生理仿真，多身体绑定
 *  - feel/    shihai dsh-body 饿 / 困 / 受识，只说体感不报数字
 *
 * 门面职责：
 *  1. 统一读状态 → 合成注入行（系统提示里那几行背景）
 *  2. 统一事件入口：外部动作（碰 / 温度 / 进食 / 作息）翻译成各子引擎能吃的事件
 *  3. 注册统一工具：body_sense / body_touch / body_distance / body_dim / body_feel / body_reset
 *  4. 身心互绑：身体事件上总线，供心情与记忆订阅
 *
 * 子引擎适配器契约（见 adapters/*.js）：
 *   id, enabled(cfg), load(), save(), snapshot(), inject(), handleEvent(ev), toolDefs()
 * 适配器可懒加载 vendor 实现；加载失败降级到内置最小状态，不炸整条链路。
 */
import { moduleConfig } from '../common/config.js'
import { moduleFile } from '../common/paths.js'
import { loadJson, saveJson, clampNum } from '../common/store.js'
import { advanceWindow } from '../common/clock.js'
import { bodyEvent } from '../common/events.js'

const SCHEMA = 1
const DEFAULTS = {
  enabled: true,
  lastAt: 0,
  libido: 12,
  distance: '隐没',
  dims: { 亲密: 50, 信任: 50, 警觉: 50, 疲惫: 50, 自制: 50, 敏感: 50, 羞: 50, 放松: 50 },
  zones: {},
  vitals: { hunger: 0, thirst: 0, fatigue: 0, warmth: 0, sleepDebt: 0 },
  moodMark: null,
}

export class BodyFacade {
  constructor({ bus, adapters = [] } = {}) {
    this.bus = bus
    this.adapters = adapters
    this.state = null
    this.path = moduleFile('body', 'state.json')
  }

  /** 载入状态（首次调工具 / 注入前惰性加载）。 */
  load() {
    if (this.state) return this.state
    const { data, repairs } = loadJson(this.path, DEFAULTS, SCHEMA)
    data.libido = clampNum(data.libido, 0, 100, 12)
    data.dims = Object.fromEntries(Object.entries(DEFAULTS.dims).map(([k, fallback]) => [k, clampNum(data.dims?.[k], 0, 100, fallback)]))
    data.vitals = Object.fromEntries(Object.entries(DEFAULTS.vitals).map(([k, fallback]) => [k, clampNum(data.vitals?.[k], 0, 100, fallback)]))
    this.state = data
    this.repairs = repairs
    const { deltaMs } = advanceWindow(data.lastAt)
    // 补推钩子：各适配器按时间差自己退；内置基线这里只记窗口。
    for (const a of this.adapters) a.onAdvance?.(deltaMs)
    return this.state
  }

  save() {
    if (!this.state) return
    this.state.lastAt = Date.now()
    saveJson(this.path, this.state)
    for (const a of this.adapters) a.onSave?.()
  }

  cfg() { return moduleConfig('body') }

  /** 全量快照（面板 / 观测台用）。 */
  snapshot() {
    const s = this.load()
    const out = { ...s, adapters: {} }
    for (const a of this.adapters) {
      try { out.adapters[a.id] = a.snapshot?.() ?? null } catch { out.adapters[a.id] = null }
    }
    return out
  }

  /** 合成注入行：头行 → 八维 → 格子 → 体感 → 指路。空着就少行。 */
  injectLines() {
    const s = this.load()
    if (s.enabled === false) return []
    const lines = []
    const dims = s.dims
    const head = `[身体] ${timeTag()}｜欲望 ${Math.round(s.libido)}｜距离 ${s.distance}`
    lines.push(head)
    lines.push('八维 ' + Object.entries(dims).map(([k, v]) => `${k}${Math.round(v)}`).join(' '))

    const zoneLines = this.adapters
      .flatMap((a) => a.zoneLines?.() ?? [])
      .filter(Boolean)
    if (zoneLines.length) lines.push(...zoneLines.slice(0, 2))

    const v = s.vitals
    const feelWords = [
      v.hunger > 60 ? '有点饿' : '',
      v.thirst > 60 ? '有点渴' : '',
      v.fatigue > 60 ? '犯困' : '',
      v.warmth > 70 ? '发热' : v.warmth < 30 ? '发凉' : '',
    ].filter(Boolean)
    if (feelWords.length) lines.push('体感 ' + feelWords.join('、'))

    lines.push('碰之前调 body_sense 读一次，碰完它会回数。')
    return lines
  }

  /** 统一事件入口。 */
  applyBodyEvent(ev) {
    const s = this.load()
    if (s.enabled === false) return '身体关着，这一下不算。'
    const amount = clampNum(ev.intensity, 0, 100, 50) / 100
    // 距离事件在门面层落账（与 body_distance 工具同口径）。
    if (ev.type === 'distance') {
      const next = ev.event === '走开' ? '隐没' : ev.event
      if (next) s.distance = next
    }
    // 无 vendor adapter 时也保留最小生理后果；adapter 存在时再叠加其细节。
    if (ev.type === 'touch') {
      const strength = clampNum(ev.strength, 0, 1, 0.5)
      s.dims.敏感 = clampNum(s.dims.敏感 + strength * 6, 0, 100, s.dims.敏感)
      s.dims.放松 = clampNum(s.dims.放松 - strength * 3, 0, 100, s.dims.放松)
      s.vitals.warmth = clampNum(s.vitals.warmth + strength * 8, 0, 100, s.vitals.warmth)
      s.lastTouchAt = Date.now()
    }
    if (ev.type === 'emotion-mark') {
      const table = {
        joy: { 亲密: 2, 放松: 3, 信任: 1 }, anger: { 警觉: 5, 信任: -3, 放松: -4 },
        sadness: { 疲惫: 4, 放松: -3, 亲密: -1 }, fear: { 警觉: 6, 自制: -3 },
        surprise: { 敏感: 4, 警觉: 3 }, disgust: { 警觉: 4, 亲密: -3 },
      }
      for (const [k, v] of Object.entries(table[ev.kindId] || {})) {
        s.dims[k] = clampNum(s.dims[k] + v * amount, 0, 100, s.dims[k])
      }
      s.moodMark = { kindId: ev.kindId ?? 'calm', intensity: clampNum(ev.intensity, 0, 100, 50), why: ev.why ?? '', at: Date.now() }
    }
    const replies = []
    for (const a of this.adapters) {
      try { replies.push(a.handleEvent?.(ev)) } catch (err) { replies.push(`[${a.id}] 降级：${err.message}`) }
    }
    this.bus?.emit('body:event', ev)
    this.save()
    return replies.filter(Boolean).join('\n') || '记下了。'
  }

  /** 工具定义（统一注册到宿主工具表）。 */
  toolDefs() {
    return [
      {
        name: 'body_sense',
        description: '读此刻身体：十二格压痕/红/温度/余韵，八维底色，欲望与距离，体感。碰之前先读一次。',
        parameters: { type: 'object', properties: {}, required: [], additionalProperties: false },
        execute: () => this.describe(),
      },
      {
        name: 'body_touch',
        description: '碰一处，算这一下的后果并写回。参数全是部位/动作/力度/速度/时长，不写主观感觉词。',
        parameters: {
          type: 'object',
          properties: {
            zone: { type: 'string', description: '部位：脸/口腔/颈肩/胸/腰/小腹/臀/下面/手/腿/脚/背' },
            action: { type: 'string', description: '动作族：按/捏/掐/拍/揉/擦/贴/舔/咬/压/打/蹭/搓/吹' },
            direction: { type: 'string', enum: ['上', '下', '左', '右', '里', '外', '顺', '逆'] },
            strength: { type: 'number', description: '0..1，轻 0.35 / 中 0.65 / 重 1' },
            speed: { type: 'number', description: '0..1，慢 0.7 / 中 1 / 快 1.35' },
            durationSec: { type: 'number', description: '停留秒数，默认 1' },
          },
          required: ['zone', 'action'],
        },
        execute: (args) => this.applyBodyEvent(bodyEvent({
          zone: args?.zone, action: args?.action, direction: args?.direction,
          strength: args?.strength ?? 0.5, speed: args?.speed ?? 0.5,
          durationSec: args?.durationSec ?? 1,
        })),
      },
      {
        name: 'body_distance',
        description: '报距离事件：靠近/隔布/贴肤/走开。不报厘米数；收不到就保持上一档慢慢落。',
        parameters: {
          type: 'object',
          properties: { event: { type: 'string', enum: ['靠近', '隔布', '贴肤', '走开'] } },
          required: ['event'],
        },
        execute: (args) => {
          const s = this.load()
          s.distance = args?.event === '走开' ? '隐没' : args?.event
          this.save()
          return `距离 → ${args?.event}`
        },
      },
      {
        name: 'body_dim',
        description: '改八维底色。一次只动两三处：亲密/信任/警觉/疲惫/自制/敏感/羞/放松，0..100。',
        parameters: {
          type: 'object',
          properties: { set: { type: 'object', additionalProperties: { type: 'number' } } },
          required: ['set'],
        },
        execute: (args) => {
          const s = this.load()
          const set = args?.set ?? {}
          const changed = []
          for (const [k, v] of Object.entries(set)) {
            if (k in s.dims) {
              const n = Number(v)
              if (!Number.isFinite(n)) continue
              s.dims[k] = Math.min(100, Math.max(0, n))
              changed.push(`${k} ${s.dims[k]}`)
            }
          }
          this.save()
          return changed.length ? `八维 ${changed.join('　')}` : '没有认得出来的维。'
        },
      },
      {
        name: 'body_feel',
        description: '记一笔情绪现行，顺手推到身上；没到线的只往身体里走，不进嘴。',
        parameters: {
          type: 'object',
          properties: {
            kindId: { type: 'string', enum: ['joy', 'anger', 'sadness', 'fear', 'surprise', 'disgust'] },
            intensity: { type: 'number' },
            why: { type: 'string' },
          },
          required: [],
        },
        execute: (args) => this.applyBodyEvent(bodyEvent({
          type: 'emotion-mark', kindId: args?.kindId, intensity: args?.intensity ?? 50, why: args?.why,
        })),
      },
      {
        name: 'body_reset',
        description: '按回平静：格子清零、欲望回基线、八维回中性。',
        parameters: { type: 'object', properties: {}, required: [] },
        execute: () => {
          this.state = structuredClone(DEFAULTS)
          for (const a of this.adapters) a.reset?.()
          this.save()
          return '清零了。'
        },
      },
    ]
  }

  /** 读状态的人话描述。 */
  describe() {
    const s = this.load()
    const lines = this.injectLines().slice(1)
    return lines.join('\n')
  }
}

function timeTag() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
