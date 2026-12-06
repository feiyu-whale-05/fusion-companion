/**
 * 进程内事件总线：把「身 → 心 → 记忆 → 主动触达」之间的反射弧接起来。
 *
 * 对应上游识海的三根线（抄送 / 叫醒 / 执受），以及心情、身体、记忆之间的互相进料：
 *  - body:event     身体秒级事件，只读抄给记忆与心情
 *  - mood:event     情绪现行让身体「心头一动」（执受，反射弧，身不由己）
 *  - memory:event   旧账被翻起 / 转识成智，递给心情与身体
 *  - reach:schedule 给自己留一句话，到点递回会话
 *  - channel:inbound 通道收到消息（私聊白名单 / 群 @ / 群流）
 *  - channel:outbound 待发出站消息（文本 / 语音条 / 表情 / 图片）
 *
 * 总线不认识任何宿主；宿主适配器在接入处把自己的事件翻译成上面这些名字。
 */
export class Bus {
  constructor() {
    this._handlers = new Map()
  }

  on(name, handler) {
    if (!this._handlers.has(name)) this._handlers.set(name, new Set())
    this._handlers.get(name).add(handler)
    return () => this._handlers.get(name)?.delete(handler)
  }

  emit(name, payload) {
    const handlers = this._handlers.get(name)
    if (!handlers) return
    for (const h of [...handlers]) {
      try { h(payload) } catch (err) { this._onError(name, err) }
    }
  }

  _onError(name, err) {
    // 总线兜底：一个订阅者炸了不影响别的链路；宿主可以挂自己的 logger。
    if (this.logger) this.logger.warn(`[bus:${name}] ${err?.message || err}`)
  }
}
