/**
 * soma adapter：把 dsh-soma 的微分方程身体接进 BodyFacade。
 *
 * 只负责「多出来的生理细节」；门面的八维/距离仍是权威。
 * 坏文件、坏事件、vendor 版本漂移都只降级，不炸身体工具。
 */
import { moduleConfig } from '../../common/config.js'
import { moduleFile } from '../../common/paths.js'
import { loadJson, saveJson, clampNum } from '../../common/store.js'
import { Soma } from '../soma/vendor/soma.mjs'

const ZONE_MAP = {
  脸: 'cheek', 口腔: 'tongue_tip', 颈肩: 'neck_side', 胸: 'chest', 腰: 'waist_side',
  小腹: 'belly', 臀: 'hip', 下面: 'hip', 手: 'palm', 腿: 'thigh', 脚: 'sole', 背: 'back_upper',
}

export class SomaAdapter {
  id = 'soma'
  constructor() {
    this.soma = null
    this.path = moduleFile('body', 'vendor-soma.json')
  }

  enabled(cfg) {
    return cfg?.soma?.enabled !== false
  }

  load() {
    if (this.soma) return this.soma
    const cfg = moduleConfig('body')?.soma ?? {}
    const state = loadJson(this.path, { t: 0, channels: {}, savedAt: 0 }).data
    const soma = new Soma({
      weight: clampNum(cfg.weight, 20, 200, 50),
      intimate: cfg.intimate === true,
      tail: cfg.tail === true,
      catEars: cfg.catEars === true,
      dress: cfg.dress || 'casual',
      pose: cfg.pose || 'standing',
    })
    soma.t = Number.isFinite(Number(state.t)) ? Number(state.t) : 0
    for (const [id, dump] of Object.entries(state.channels || {})) {
      const ch = soma.get(id)
      try { ch?.restore?.(dump) } catch { /* 单通道坏档只丢这一层 */ }
    }
    this.soma = soma
    return soma
  }

  save() {
    if (!this.soma) return
    const channels = {}
    for (const [id, ch] of this.soma.channels) {
      try { if (typeof ch.dump === 'function') channels[id] = ch.dump() } catch { /* 跳过坏通道 */ }
    }
    saveJson(this.path, { t: this.soma.t, channels, savedAt: Date.now() })
  }

  onSave() { this.save() }

  reset() {
    this.soma = null
    saveJson(this.path, { t: 0, channels: {}, savedAt: Date.now() })
  }

  onAdvance(deltaMs) {
    if (!(deltaMs > 500)) return
    try {
      // 长时间关机只补最近半小时；soma 是细粒度微分方程，整段补算会卡住宿主启动。
      this.load().step(Math.min(1800, deltaMs / 1000))
      this.save()
    } catch (err) {
      console.warn(`[fusion] soma 补推失败，保持门面状态：${err?.message || err}`)
    }
  }

  snapshot() {
    try {
      const soma = this.load()
      return { t: soma.t, touch: soma.touchCh?.read?.() ?? null, vitals: soma.get('vitals')?.read?.() ?? null }
    } catch {
      return null
    }
  }

  zoneLines() {
    try {
      const touch = this.load().touchCh
      const regions = touch?.regions || []
      const hot = regions
        .filter((r) => Number(r.painNow) > 0.2 || Number(r.P) > 0.8)
        .slice(0, 2)
        .map((r) => `${r.label}${Number(r.painNow) > 0.2 ? '发疼' : '压着'}`)
      return hot.length ? [`[soma] ${hot.join('、')}`] : []
    } catch {
      return []
    }
  }

  inject() { return this.zoneLines() }

  handleEvent(ev) {
    if (!ev || ev.type === 'distance') return null
    try {
      const soma = this.load()
      if (ev.type === 'touch') {
        const part = ZONE_MAP[ev.zone] || 'palm'
        const strength = clampNum(ev.strength, 0, 1, 0.5)
        soma.touch(part, Math.max(0.2, strength * 20), { contact: 'finger' })
        soma.step(1)
      } else if (ev.type === 'emotion-mark') {
        const intensity = clampNum(ev.intensity, 0, 100, 50) / 100
        if (ev.kindId === 'joy') soma.reward(intensity)
        else if (ev.kindId === 'anger' || ev.kindId === 'fear') soma.stress(intensity)
        else soma.soothe()
        soma.step(1)
      } else {
        return null
      }
      return null
    } catch (err) {
      console.warn(`[fusion] soma 事件降级：${err?.message || err}`)
      return null
    }
  }
}
