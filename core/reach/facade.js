/**
 * 主动触达门面（ReachFacade）：给自己留一句话，到点递回会话。
 *
 * 上游来源：
 *  - shihai dsh-reach   reach_out 定时留话；空手回合与心事灯共享唤醒池；频率是上限不是要求
 *  - dsh-her           回到电脑前 / 有事快到了主动说一句；夜里不打扰
 *  - fish_heart        先读带时间线的真实对话再开口；多句拆 2–4 条；晚安 / 赖床 / 做梦
 *
 * 纪律：宁可漏、不可吵；承诺在先的话不占池；静默窗（默认 23:00–07:00）不主动开口。
 */
import { moduleConfig } from '../common/config.js'
import { moduleFile } from '../common/paths.js'
import { loadJson, saveJson } from '../common/store.js'
import { reachOut } from '../common/events.js'

const SCHEMA = 1
const DEFAULTS = {
  queue: [],        // 待递出的话
  poolCount: 0,     // 今日已用唤醒池次数
  lastSpeakAt: 0,
  quietStart: '23:00',
  quietEnd: '07:00',
}

export class ReachFacade {
  constructor({ bus } = {}) {
    this.bus = bus
    this.state = null
    this.path = moduleFile('reach', 'state.json')
  }

  load() {
    if (this.state) return this.state
    const { data } = loadJson(this.path, DEFAULTS, SCHEMA)
    this.state = data
    return this.state
  }

  save() { if (this.state) saveJson(this.path, this.state) }

  cfg() { return moduleConfig('reach') }

  /** 留一句话。promise=true 的承诺话不占唤醒池。 */
  schedule(opts = {}) {
    const s = this.load()
    const maxPerDay = this.cfg()?.maxPerDay ?? 3
    const today = dayKey()
    if (s.poolDay !== today) {
      s.poolDay = today
      s.poolCount = 0
    }
    const ro = reachOut(opts)
    if (!ro.promise && s.poolCount >= maxPerDay) return { ok: false, reason: 'pool-exhausted' }
    if (!ro.promise) s.poolCount += 1
    s.queue.push(ro)
    if (s.queue.length > 200) s.queue.splice(0, s.queue.length - 200)
    this.save()
    this.bus?.emit('reach:schedule', ro)
    return { ok: true, item: ro }
  }

  /** 到点该递出的话（唤醒池节流 + 静默窗判断）。 */
  due(now = Date.now(), sessionId = null) {
    const s = this.load()
    if (inQuietHours(now, this.cfg()?.quietHours ?? [s.quietStart, s.quietEnd])) return []
    const maxAge = Math.max(60_000, Number(this.cfg()?.maxAgeMs) || 24 * 60 * 60 * 1000)
    const isExpired = (q) => Number(q.dueAt) < now - maxAge
    const matches = (q) => q.dueAt <= now
      && (sessionId == null || q.sessionId === sessionId || q.sessionId === 'default')
    const due = s.queue.filter((q) => !isExpired(q) && matches(q))
    const expired = s.queue.filter(isExpired).length
    s.queue = s.queue.filter((q) => !isExpired(q) && !matches(q))
    if (due.length || expired) this.save()
    if (expired) console.warn(`[fusion] reach 丢弃 ${expired} 条过期留话`)
    return due
  }

  /** 一轮空回合后决定是否需要主动开口（上限判断）。 */
  maybeProactive(sessionId) {
    const due = this.due(Date.now(), sessionId)
    for (const d of due) this.bus?.emit('reach:deliver', d)
    return due
  }

  snapshot() { return this.load() }
}

function dayKey(now = Date.now()) {
  const d = new Date(now)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function inQuietHours(now, [start, end]) {
  if (!start || !end) return false
  const d = new Date(now)
  const cur = d.getHours() * 60 + d.getMinutes()
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  const s = sh * 60 + sm
  const e = eh * 60 + em
  if (s <= e) return cur >= s && cur < e
  return cur >= s || cur < e // 跨午夜
}
