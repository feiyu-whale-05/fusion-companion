/**
 * feel adapter：dsh-body 的「只报体感、不报数字」纯逻辑。
 *
 * 它不替代门面的八维，只把饥饿/精力/心情余温接到注入行和 emotion-mark 上。
 */
import { moduleConfig } from '../../common/config.js'
import { moduleFile } from '../../common/paths.js'
import { loadJson, saveJson, clampNum } from '../../common/store.js'
import { defaultState, advance } from '../feel/vendor/lib/body.js'

export class FeelAdapter {
  id = 'feel'
  constructor() {
    this.state = null
    this.path = moduleFile('body', 'vendor-feel.json')
  }

  enabled(cfg) {
    return cfg?.feel?.enabled !== false
  }

  load() {
    if (this.state) return this.state
    const { data } = loadJson(this.path, defaultState(Date.now()), 1)
    this.state = { ...defaultState(Date.now()), ...data }
    return this.state
  }

  save() {
    if (this.state) saveJson(this.path, this.state)
  }

  onSave() { this.save() }

  onAdvance() {
    try {
      this.state = advance(this.load(), Date.now())
      this.save()
    } catch (err) {
      console.warn(`[fusion] feel 补推失败：${err?.message || err}`)
    }
  }

  zoneLines() {
    const s = this.load()
    const words = []
    if (Number(s.hunger) >= 75) words.push('肚子空了')
    if (Number(s.energy) <= 30) words.push('有点撑不住')
    if (Number(s.sadness) >= 30) words.push('心里发闷')
    else if (Number(s.anger) >= 30) words.push('还憋着气')
    else if (Number(s.mood) <= -20) words.push('不太提得起劲')
    return words.length ? [`[feel] ${words.slice(0, 2).join('、')}`] : []
  }

  inject() { return this.zoneLines() }

  snapshot() {
    try { return { ...this.load() } } catch { return null }
  }

  handleEvent(ev) {
    if (!ev || ev.type !== 'emotion-mark') return null
    try {
      const s = this.load()
      const v = clampNum(ev.intensity, 0, 100, 50)
      s.lastActiveAt = new Date().toISOString()
      if (ev.kindId === 'joy') {
        s.mood = clampNum(s.mood + v * 0.2, -100, 100, 0)
        s.anger = clampNum(s.anger - v * 0.1, 0, 100, 0)
      } else if (ev.kindId === 'sadness') {
        s.sadness = clampNum(s.sadness + v * 0.35, 0, 100, 0)
        s.mood = clampNum(s.mood - v * 0.2, -100, 100, 0)
      } else if (ev.kindId === 'anger') {
        s.anger = clampNum(s.anger + v * 0.35, 0, 100, 0)
        s.mood = clampNum(s.mood - v * 0.2, -100, 100, 0)
      } else if (ev.kindId === 'fear') {
        s.mood = clampNum(s.mood - v * 0.15, -100, 100, 0)
      }
      this.save()
      return null
    } catch (err) {
      console.warn(`[fusion] feel 事件降级：${err?.message || err}`)
      return null
    }
  }

  reset() {
    this.state = defaultState(Date.now())
    saveJson(this.path, this.state)
  }
}
