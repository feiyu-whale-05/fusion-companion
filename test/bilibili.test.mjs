/**
 * B 站直播协议：只测包格式/解压/DANMU 解析，不联网、不使用 Cookie。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync, brotliCompressSync } from 'node:zlib'
import {
  OP, authPacket, csrfFromCookie, decodePackets, encodePacket, heartbeatPacket,
  packetJson, parseDanmaku, pickWss,
} from '../hosts/bilibili/protocol.mjs'

test('包头字段与长度正确', () => {
  const p = encodePacket(OP.HEARTBEAT, Buffer.alloc(0))
  assert.equal(p.length, 16)
  assert.equal(p.readUInt32BE(0), 16)
  assert.equal(p.readUInt16BE(4), 16)
  assert.equal(p.readUInt16BE(6), 1)
  assert.equal(p.readUInt32BE(8), OP.HEARTBEAT)
})

test('认证包带 roomid/uid/token', () => {
  const p = authPacket({ roomId: 123, uid: 9, token: 'tok' })
  const decoded = decodePackets(p)
  assert.equal(decoded.length, 1)
  assert.equal(decoded[0].op, OP.AUTH)
  assert.deepEqual(packetJson(decoded[0]), {
    uid: 9, roomid: 123, protover: 3, platform: 'web', type: 2, key: 'tok',
  })
})

test('zlib / brotli 嵌套包都能解出 DANMU_MSG', () => {
  const info = [
    [0, 1, 25, 16777215, 1710000000000, 1, 0, 'crc', 0, 0, 0, 0, 0, 0, 0, {}],
    '你好呀',
    [42, '鱼片'],
  ]
  const payload = Buffer.from(JSON.stringify({ cmd: 'DANMU_MSG:4:0:2:2:2:0', info }))
  const inner = encodePacket(OP.MESSAGE, payload)
  const zlibPacket = encodePacket(OP.MESSAGE, deflateSync(inner), 2)
  const brotliPacket = encodePacket(OP.MESSAGE, brotliCompressSync(inner), 3)

  for (const packet of [zlibPacket, brotliPacket]) {
    const packets = decodePackets(packet)
    assert.equal(packets.length, 1)
    const msg = parseDanmaku(packetJson(packets[0]))
    assert.equal(msg.text, '你好呀')
    assert.equal(msg.uid, '42')
    assert.equal(msg.uname, '鱼片')
  }
})

test('坏包与未知 cmd 安全返回', () => {
  assert.deepEqual(decodePackets(Buffer.from('nope')), [])
  assert.equal(parseDanmaku({ cmd: 'SEND_GIFT', info: [] }), null)
  assert.equal(parseDanmaku({ cmd: 'DANMU_MSG', info: [] }), null)
})

test('cookie CSRF 与 host_list 选择', () => {
  assert.equal(csrfFromCookie('SESSDATA=a; bili_jct=xyz; foo=b'), 'xyz')
  assert.equal(csrfFromCookie('SESSDATA=a'), '')
  assert.equal(pickWss([{ host: 'a.example', wss_port: 443 }]), 'wss://a.example:443/sub')
  assert.equal(pickWss([]), 'wss://broadcastlv.chat.bilibili.com/sub')
})
