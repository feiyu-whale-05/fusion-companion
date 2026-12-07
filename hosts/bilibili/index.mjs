/**
 * Bilibili 直播通道的纯导出：不自动连网，方便测试与宿主按需启动。
 */
export { BilibiliLiveClient, createBilibiliLive } from './client.mjs'
export { OP, authPacket, decodePackets, encodePacket, heartbeatPacket, parseDanmaku, pickWss } from './protocol.mjs'
