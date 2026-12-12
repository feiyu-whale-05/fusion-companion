/**
 * 统一事件模型。宿主适配器把各自的消息对象翻译成这里的形状；
 * 内核模块只认这一套，不直接碰 AstrBot event / OneBot payload / DSH agent。
 */

/** 入站消息（来自人或其它通道）。 */
export function inboundMessage(opts = {}) {
  return {
    kind: 'inbound',
    sessionId: String(opts.sessionId ?? 'default'),
    channel: opts.channel ?? 'dsh', // dsh | astrbot | napcat | snowluma | qq
    senderId: String(opts.senderId ?? ''),
    senderName: opts.senderName ?? '',
    groupId: opts.groupId ? String(opts.groupId) : null,
    text: opts.text ?? '',
    segments: opts.segments ?? [], // {type:'text'|'image'|'sticker'|'voice', ...}
    atMe: Boolean(opts.atMe),
    whisper: Boolean(opts.whisper),
    raw: opts.raw ?? null,
    time: Number(opts.time) || Date.now(),
  }
}

/** 身体事件：谁碰了哪儿、多重、多快，或生理状态被外部动作改变。 */
export function bodyEvent(opts = {}) {
  return {
    kind: 'body',
    type: opts.type ?? 'touch', // touch | thermal | vitals | rhythm | organ | emotion-mark
    zone: opts.zone ?? '',
    action: opts.action ?? '',
    kindId: opts.kindId ?? '',
    why: opts.why ?? '',
    direction: opts.direction ?? '',
    strength: opts.strength ?? 0.5, // 0..1
    speed: opts.speed ?? 0.5,
    durationSec: opts.durationSec ?? 1,
    physical: opts.physical ?? {}, // 牛顿 / °C / cm/s 等物理量，不含「疼」这类主观词
    time: Number(opts.time) || Date.now(),
  }
}

/** 心情事件：一笔情绪现行；事退了才结到底色/八维上。 */
export function moodEvent(opts = {}) {
  return {
    kind: 'mood',
    kindId: opts.kindId ?? 'calm',
    intensity: Number.isFinite(Number(opts.intensity)) ? Number(opts.intensity) : 50,
    why: opts.why ?? '',
    toward: opts.toward ?? '', // 按人记：A 惹的不撒到 B 头上
    source: opts.source ?? 'inbound', // inbound | speak-up | duty | runtime
    time: Number(opts.time) || Date.now(),
  }
}

/** 记忆写入候选：掂量过分量的一条账。 */
export function memoryEntry(opts = {}) {
  return {
    kind: 'memory',
    text: opts.text ?? '',
    weight: Number.isFinite(Number(opts.weight)) ? Number(opts.weight) : 0.5, // 0..1，只在写入时给
    source: opts.source ?? 'inbound',
    tags: opts.tags ?? [],
    truthStatus: opts.truthStatus ?? 'observed', // observed | stated | inferred | inferred-conflict
    refs: opts.refs ?? [],
    time: Number(opts.time) || Date.now(),
  }
}

/** 主动开口：给自己留一句话，到点递回会话。 */
export function reachOut(opts = {}) {
  return {
    kind: 'reach',
    sessionId: String(opts.sessionId ?? 'default'),
    text: opts.text ?? '',
    dueAt: Number(opts.dueAt) || Date.now(),
    reason: opts.reason ?? '', // 心事灯 / 空手回合 / 作息
    promise: Boolean(opts.promise),
  }
}

/** 出站消息。 */
export function outboundMessage(opts = {}) {
  return {
    kind: 'outbound',
    sessionId: String(opts.sessionId ?? 'default'),
    channel: opts.channel ?? 'dsh',
    text: opts.text ?? '',
    segments: opts.segments ?? [],
    voice: opts.voice ?? null,
    replyTo: opts.replyTo ?? null,
  }
}
