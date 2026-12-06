/**
 * 时间补推：不挂定时器，谁读谁写的时候按时间差一次性把衰减走完。
 *
 * 上游 body-clock / soma / feel 都用同一纪律：状态不依赖进程一直活着，
 * 重启后按「上次落盘时间 → 现在」补推；离线超过上限的部分不再补，
 * 因为压痕、红、余温本来就退干净了。
 */

/** 单次补推最多认多久（默认 24 小时）。 */
export const MAX_ADVANCE_MS = 24 * 3600 * 1000

/** 钟差超过这个值记一笔外部动表（改时间 / 虚拟机暂停 / 休眠回来）。 */
export const CLOCK_SKEW_MS = 90 * 1000

/**
 * 计算补推步长（毫秒）。
 * @param {number} lastAt 上次落盘 epoch ms
 * @param {number} now 当前 epoch ms
 * @param {number} maxMs 单次上限
 * @returns {{ deltaMs:number, skew:boolean }}
 */
export function advanceWindow(lastAt, now = Date.now(), maxMs = MAX_ADVANCE_MS) {
  const delta = Math.max(0, (now - Number(lastAt) || 0))
  const clamped = Math.min(delta, maxMs)
  return { deltaMs: clamped, skew: Math.abs(now - Number(lastAt) || 0) > CLOCK_SKEW_MS }
}

/** 按半衰期把旧值往基线退。 */
export function decayTo(value, baseline, halfLifeMs, elapsedMs) {
  if (halfLifeMs <= 0) return value
  const k = Math.LN2 / halfLifeMs
  return baseline + (value - baseline) * Math.exp(-k * elapsedMs)
}
