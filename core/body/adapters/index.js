import { SomaAdapter } from './soma.js'
import { FeelAdapter } from './feel.js'

/** 默认身体 adapter；每个都可独立关闭，坏了只降级。 */
export function createBodyAdapters() {
  const out = []
  try { out.push(new SomaAdapter()) } catch (err) { console.warn(`[fusion] soma 未接线：${err?.message || err}`) }
  try { out.push(new FeelAdapter()) } catch (err) { console.warn(`[fusion] feel 未接线：${err?.message || err}`) }
  return out
}
