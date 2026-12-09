/**
 * 宿主 client 模式测试：真实起 fusion-state，用假的 DSH ctx 挂 DSH/iOS 插件。
 * 验证工具调用确实发到远端，而不是写本地。
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const tmp = mkdtempSync(join(tmpdir(), 'fusion-hosts-'))
process.env.FUSION_HOME = tmp

const { createContext } = await import('../core/context.js')
const { StateService } = await import('../core/state/service.mjs')

let service
let serverFusion
let dshCleanup
let iosCleanup
let dshTools
let iosTools

before(async () => {
  serverFusion = createContext({ host: 'server' })
  service = new StateService({
    fusion: serverFusion,
    dataDir: join(tmp, 'state-service'),
    host: '127.0.0.1',
    port: 0,
    auth: { mode: 'none' },
  })
  await service.start()
  const port = service.address().port

  mkdirSync(join(tmp, 'config'), { recursive: true })
  writeFileSync(join(tmp, 'config', 'config.json'), JSON.stringify({
    stateService: {
      role: 'client',
      client: { serverUrl: `127.0.0.1:${port}`, deviceId: 'hosts-test', timeoutMs: 2000 },
    },
  }), 'utf8')

  const { apply: applyDsh } = await import('../hosts/dsh/index.js')
  const { apply: applyIos } = await import('../hosts/ios/index.mjs')
  dshTools = {}
  iosTools = {}
  dshCleanup = applyDsh(fakeCtx(dshTools))
  iosCleanup = applyIos(fakeCtx(iosTools))
  await new Promise((r) => setTimeout(r, 300))
})

after(async () => {
  dshCleanup?.()
  iosCleanup?.()
  await service?.stop()
  rmSync(tmp, { recursive: true, force: true })
})

test('两个宿主都注册了 14 个统一工具，render 返回块数组', () => {
  assert.equal(Object.keys(dshTools).length, 14)
  assert.equal(Object.keys(iosTools).length, 14)
  assert.deepEqual(dshTools.body_sense.output.render(null, 'ok'), [{ type: 'text', text: 'ok' }])
  assert.deepEqual(iosTools.body_sense.output.render(null, 'ok'), [{ type: 'text', text: 'ok' }])
})

test('DSH / iOS 的工具调用都落到远端状态服务', async () => {
  await dshTools.memory_remember.execute({ text: 'from dsh host', weight: 0.5 })
  await iosTools.memory_remember.execute({ text: 'from ios host', weight: 0.5 })
  await new Promise((r) => setTimeout(r, 200))

  const entries = serverFusion.snapshot()?.memory?.entries ?? []
  assert.ok(entries.some((e) => e.text === 'from dsh host'))
  assert.ok(entries.some((e) => e.text === 'from ios host'))
  assert.ok(service.store.rev >= 2)
})

function fakeCtx(tools) {
  return {
    tools: {
      register(def) {
        tools[def.name] = def
        return () => { delete tools[def.name] }
      },
    },
    on() {},
    webServer: { register() { return () => {} } },
    logger: { warn() {} },
  }
}
