/**
 * 通道门面（ChannelFacade）：QQ 等 OneBot v11 通道的统一收发与群策略。
 *
 * 上游来源：
 *  - shihai dsh-qq-bridge  私聊白名单；群里仅 @ 答话；@ 后 8 分钟话题窗收群流；
 *                           照片/表情收发；掉线私聊从记录补回
 *  - dsh-dafeiyu-dot       NapCat 正向 WS；语音条 / 主题表情 / 消息摘要看板；语音通话
 *
 * 适配器契约（hosts/napcat、hosts/snowluma 各自实现）：
 *   connect(), sendOutbound(msg), onInbound(cb), startGroupWindow(groupId)
 * 门面不直接连网关；具体客户端按宿主配置注入。
 */
import { moduleConfig } from '../common/config.js'
import { inboundMessage, outboundMessage } from '../common/events.js'

export class ChannelFacade {
  constructor({ bus, client = null } = {}) {
    this.bus = bus
    this.client = client
    this.windows = new Map() // groupId -> {openAt, members: []}
  }

  cfg() { return moduleConfig('channel') }

  /** 接收入站原始消息，翻译 + 群策略过滤后上总线。 */
  accept(raw) {
    const c = this.cfg()?.onebot ?? {}
    const msg = inboundMessage({
      channel: raw.channel ?? 'qq',
      sessionId: raw.sessionId ?? raw.senderId ?? raw.userId ?? raw.groupId ?? 'default',
      senderId: raw.senderId ?? raw.userId ?? '',
      senderName: raw.senderName ?? '',
      groupId: raw.groupId ?? null,
      text: raw.text ?? '',
      segments: raw.segments ?? [],
      atMe: Boolean(raw.atMe),
      whisper: !raw.groupId,
      raw,
    })

    // 私聊白名单
    if (msg.whisper && c.whitelist?.length && !c.whitelist.includes(msg.senderId)) {
      return { accepted: false, reason: 'whitelist' }
    }
    // 群里仅 @ 答话；@ 之后开窗收群流（仅供知悉，看见不等于要回应）
    if (msg.groupId) {
      if (c.groupAtOnly && !msg.atMe && !this.inWindow(msg.groupId)) {
        return { accepted: false, reason: 'group-no-at' }
      }
      if (msg.atMe) this.openWindow(msg.groupId, c.groupWindowSec ?? 480)
    }
    this.bus?.emit('channel:inbound', msg)
    return { accepted: true, msg }
  }

  /** 出站：文本 / 语音条 / 表情 / 图片。 */
  send(outbound) {
    const msg = outboundMessage(outbound)
    if (!this.client?.sendOutbound) return { sent: false, reason: 'no-client' }
    this.client.sendOutbound(msg)
    this.bus?.emit('channel:outbound', msg)
    return { sent: true }
  }

  openWindow(groupId, sec) {
    this.windows.set(groupId, { openAt: Date.now(), until: Date.now() + sec * 1000 })
  }

  inWindow(groupId) {
    const w = this.windows.get(groupId)
    return Boolean(w && Date.now() < w.until)
  }
}
