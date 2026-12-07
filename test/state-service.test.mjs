/**
 * state-service 端到端测试：真实起 HTTP 服务，两个客户端读写同一份状态。
 * 跑法：node --test test/state-service.test.mjs
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const tmp = mkdtempSync(join(tmpdir(), 'fusion-state-'))
process.env.FUSION_HOME = tmp

const { createContext } = await import('../core/context.js')
const { StateService } = await import('../core/state/service.mjs')
const { StateClient, createRemoteFusion } = await import('../core/state/client.mjs')

const TOKEN = 'test-token-123'
let service
let baseUrl
let clientA
let clientB

before(async () => {
  service = new StateService({
    fusion: createContext({ host: 'test-server' }),
    dataDir: join(tmp, 'state-service'),
    host: '127.0.0.1',
    port: 0,
    auth: { mode: 'bearer', token: TOKEN },
    allowCidrs: [],
  })
  await service.start()
  const addr = service.address()
  baseUrl = `http://127.0.0.1:${addr.port}`
  clientA = new StateClient({ baseUrl, token: TOKEN, deviceId: 'client-a' })
  clientB = new StateClient({ baseUrl, token: TOKEN, deviceId: 'client-b' })
  await clientA.init()
  await clientB.init()
})

after(async () => {
  await service?.stop()
  rmSync(tmp, { recursive: true, force: true })
})

test('health 只返回 ok，不泄露 rev/地址', async () => {
  const h = await new StateClient({ baseUrl }).health()
  assert.deepEqual(h, { ok: true })
})

test('POST 只接受 application/json', async () => {
  const res = await fetch(`${baseUrl}/v1/events`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'text/plain' },
    body: '{}',
  })
  assert.equal(res.status, 415)
})

test('跨站 Origin / 未信任代理头被拒绝', async () => {
  const originRes = await fetch(`${baseUrl}/v1/state`, {
    headers: { Authorization: `Bearer ${TOKEN}`, Origin: 'https://evil.example' },
  })
  assert.equal(originRes.status, 403)

  const proxyRes = await fetch(`${baseUrl}/v1/state`, {
    headers: { Authorization: `Bearer ${TOKEN}`, 'X-Forwarded-For': '10.8.0.2' },
  })
  assert.equal(proxyRes.status, 403)
})

test('trustProxy + bearer 接受代理来源，none 模式拒绝启动', async () => {
  const proxyService = new StateService({
    fusion: createContext({ host: 'proxy-test' }),
    dataDir: join(tmp, 'proxy-service'),
    host: '127.0.0.1',
    port: 0,
    auth: { mode: 'bearer', token: TOKEN },
    allowCidrs: ['10.8.0.0/24'],
    trustProxy: true,
  })
  await proxyService.start()
  const proxyBase = `http://127.0.0.1:${proxyService.address().port}`
  const res = await fetch(`${proxyBase}/v1/state`, {
    headers: { Authorization: `Bearer ${TOKEN}`, 'X-Forwarded-For': '10.8.0.2' },
  })
  assert.equal(res.status, 200)
  await proxyService.stop()

  const insecureProxy = new StateService({
    fusion: createContext({ host: 'proxy-insecure' }),
    dataDir: join(tmp, 'proxy-insecure'),
    auth: { mode: 'none' },
    trustProxy: true,
  })
  await assert.rejects(() => insecureProxy.start(), /trustProxy requires bearer auth/)
})

test('deviceId 被清洗，不能用来做路径穿越', () => {
  const client = new StateClient({ baseUrl, deviceId: '../evil' })
  assert.equal(client.deviceId, '___evil')
})

test('缺少/错误 token 返回 401', async () => {
  const noToken = new StateClient({ baseUrl })
  await assert.rejects(() => noToken.init(), (err) => err.status === 401)
  const wrong = new StateClient({ baseUrl, token: 'wrong' })
  await assert.rejects(() => wrong.init(), (err) => err.status === 401)
})

test('一个客户端写的记忆，另一个客户端能读到', async () => {
  const node = await clientA.dispatchTool('memory_remember', { text: 'state service 共享测试', weight: 0.8 })
  assert.equal(node.status, 'seed')
  await clientB.refresh()
  const entries = clientB.cachedState()?.memory?.entries ?? []
  assert.ok(entries.some((e) => e.text === 'state service 共享测试'))
  assert.ok(clientB.rev > 0)
})

test('eventId 幂等：重复提交不涨 rev', async () => {
  const id = 'evt-idempotent-1'
  const r1 = await clientA.submitEvent('memory.remember', { text: '只记一次', weight: 0.4 }, { eventId: id })
  const rev1 = r1.rev
  const r2 = await clientA.submitEvent('memory.remember', { text: '只记一次', weight: 0.4 }, { eventId: id })
  assert.equal(r2.results[0].duplicate, true)
  assert.equal(r2.rev, rev1)
})

test('baseRev 过期返回 409', async () => {
  await assert.rejects(
    () => clientA.submitEvent('mood.feel', { kindId: 'happy', intensity: 10 }, { baseRev: 0 }),
    (err) => err.status === 409 && err.payload?.error === 'revision-conflict',
  )
})

test('身体工具经服务落账，另一个客户端可见', async () => {
  await clientA.dispatchTool('body_distance', { event: '靠近' })
  await clientB.refresh()
  assert.equal(clientB.cachedState()?.body?.distance, '靠近')
})

test('RemoteFusion 包出 14 个工具，注入行可读', async () => {
  const remote = createRemoteFusion(clientA)
  assert.equal(remote.tools.list().length, 14)
  const sensed = await remote.tools.dispatch('body_sense', {})
  assert.equal(typeof sensed, 'string')
  assert.ok(remote.injectionText().length > 0)
})

test('重启后 rev 与状态从事件日志/账本恢复', async () => {
  const beforeRev = clientA.rev
  await service.stop()

  service = new StateService({
    fusion: createContext({ host: 'test-server-2' }),
    dataDir: join(tmp, 'state-service'),
    host: '127.0.0.1',
    port: 0,
    auth: { mode: 'bearer', token: TOKEN },
    allowCidrs: [],
  })
  await service.start()
  const addr = service.address()
  baseUrl = `http://127.0.0.1:${addr.port}`

  const clientC = new StateClient({ baseUrl, token: TOKEN, deviceId: 'client-c' })
  await clientC.init()
  assert.ok(clientC.rev >= beforeRev)
  const entries = clientC.cachedState()?.memory?.entries ?? []
  assert.ok(entries.some((e) => e.text === 'state service 共享测试'))
})

test('离线队列持久化到磁盘，重启客户端后能 flush', async () => {
  const queuePath = join(tmp, 'queue-persist.json')
  await service.stop()

  const offline = new StateClient({
    baseUrl, token: TOKEN, deviceId: 'queue-device', queuePath,
  })
  const queued = await offline.submitEvent('memory.remember', {
    text: 'queued before restart', weight: 0.3,
  })
  assert.equal(queued.queued, true)

  const reloaded = new StateClient({
    baseUrl, token: TOKEN, deviceId: 'queue-device', queuePath,
  })
  assert.equal(reloaded.queue.length, 1)

  service = new StateService({
    fusion: createContext({ host: 'test-server-3' }),
    dataDir: join(tmp, 'state-service'),
    host: '127.0.0.1',
    port: 0,
    auth: { mode: 'bearer', token: TOKEN },
    allowCidrs: [],
  })
  await service.start()
  baseUrl = `http://127.0.0.1:${service.address().port}`

  const fresh = new StateClient({
    baseUrl, token: TOKEN, deviceId: 'queue-device', queuePath,
  })
  const flushed = await fresh.flush()
  assert.equal(flushed.flushed, 1)
  assert.equal(fresh.queue.length, 0)

  await fresh.refresh()
  const entries = fresh.cachedState()?.memory?.entries ?? []
  assert.ok(entries.some((e) => e.text === 'queued before restart'))
})

test('批量 baseRev 过期时整批拒绝，不留半批', async () => {
  const current = new StateClient({ baseUrl, token: TOKEN, deviceId: 'batch-test' })
  await current.init()
  const beforeRev = current.rev
  const beforeEntries = (current.cachedState()?.memory?.entries ?? []).length

  await assert.rejects(
    () => current.submit([
      { id: 'batch-a', type: 'memory.remember', payload: { text: 'batch-a', weight: 0.2 } },
      { id: 'batch-b', type: 'memory.remember', payload: { text: 'batch-b', weight: 0.2 } },
    ], { baseRev: 0 }),
    (err) => err.status === 409,
  )

  await current.refresh()
  assert.equal(current.rev, beforeRev)
  const entries = current.cachedState()?.memory?.entries ?? []
  assert.equal(entries.length, beforeEntries)
  assert.ok(!entries.some((e) => e.text === 'batch-a' || e.text === 'batch-b'))
})

test('allowAnonymous 只对 mode=none 生效', () => {
  const req = { socket: { remoteAddress: '10.8.0.2' }, headers: {} }
  const open = new StateService({
    fusion: createContext({ host: 'auth-open' }),
    dataDir: join(tmp, 'auth-open'),
    auth: { mode: 'none', allowAnonymous: true },
  })
  assert.deepEqual(open._authenticate(req), { deviceId: 'anonymous' })

  const strict = new StateService({
    fusion: createContext({ host: 'auth-strict' }),
    dataDir: join(tmp, 'auth-strict'),
    auth: { mode: 'none', allowAnonymous: false },
  })
  assert.equal(strict._authenticate(req), null)
})

test('since 超出历史时返回 gap 标记', async () => {
  const gapService = new StateService({
    fusion: createContext({ host: 'gap-test' }),
    dataDir: join(tmp, 'gap-service'),
    host: '127.0.0.1',
    port: 0,
    auth: { mode: 'bearer', token: TOKEN },
    historyLimit: 1,
  })
  await gapService.start()
  const gapBase = `http://127.0.0.1:${gapService.address().port}`
  const gapClient = new StateClient({ baseUrl: gapBase, token: TOKEN, deviceId: 'gap-client' })
  await gapClient.init()

  for (let i = 0; i < 3; i += 1) {
    await gapClient.submitEvent('mood.feel', { kindId: 'happy', intensity: 1 })
  }
  const res = await gapClient.state(1)
  assert.equal(res.gap, true)
  assert.equal(res.oldestAvailableRev, 3)
  assert.deepEqual(res.events, [])

  await gapService.stop()
})

test('批量 baseRev 匹配时整批成功', async () => {
  const current = new StateClient({ baseUrl, token: TOKEN, deviceId: 'batch-ok' })
  await current.init()
  const before = current.rev

  const res = await current.submit([
    { id: 'batch-ok-a', type: 'memory.remember', payload: { text: 'batch-ok-a', weight: 0.2 } },
    { id: 'batch-ok-b', type: 'memory.remember', payload: { text: 'batch-ok-b', weight: 0.2 } },
  ], { baseRev: before })

  assert.equal(res.results.length, 2)
  assert.equal(res.rev, before + 2)
  await current.refresh()
  const entries = current.cachedState()?.memory?.entries ?? []
  assert.ok(entries.some((e) => e.text === 'batch-ok-a'))
  assert.ok(entries.some((e) => e.text === 'batch-ok-b'))
})
