/**
 * 审计修复的 facade 级回归测试：人设注入、senderId、reach 日重置/会话过滤、
 * body_dim 零值、mood 默认维度。
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const tmp = mkdtempSync(join(tmpdir(), 'fusion-core-fixes-'))
process.env.FUSION_HOME = tmp

const { createContext } = await import('../core/context.js')
const { redactConfig } = await import('../hosts/dsh/routes.js')
const { config, saveOverride } = await import('../core/common/config.js')
const { loadJson, saveJson } = await import('../core/common/store.js')
let fusion

before(() => {
  fusion = createContext({ host: 'test' })
})

after(() => {
  rmSync(tmp, { recursive: true, force: true })
})

test('内置蓝色大肥鱼预设可加载且已压缩', () => {
  const text = fusion.persona.presetText()
  assert.match(text, /蓝色大肥鱼/)
  assert.ok(text.length <= 700)
})

test('人设正文会进入注入行', () => {
  fusion.persona.setPatch({ name: '阿鱼', nick: '你', personaText: '这是角色卡正文，不能被吞掉。' })
  const text = fusion.persona.injectLines().join('\n')
  assert.ok(text.includes('这是角色卡正文'))
})

test('channel 接受宿主传入的 senderId', () => {
  const r = fusion.channel.accept({ sessionId: 's1', senderId: 'u1', text: 'hi' })
  assert.equal(r.accepted, true)
  assert.equal(r.msg.senderId, 'u1')
})

test('reach 的日上限跨日重置', () => {
  const state = fusion.reach.load()
  state.poolDay = '2000-01-01'
  state.poolCount = 3
  fusion.reach.save()

  const first = fusion.reach.schedule({ sessionId: 's1', text: 'one', dueAt: Date.now() - 1, promise: false })
  assert.equal(first.ok, true)
  assert.equal(fusion.reach.load().poolCount, 1)
})

test('reach 按会话消费到期项，不丢其它会话', () => {
  const r = fusion.reach
  saveOverride({ modules: { reach: { quietHours: [] } } })
  r.schedule({ sessionId: 'a', text: 'a', dueAt: Date.now() - 10, promise: true })
  r.schedule({ sessionId: 'b', text: 'b', dueAt: Date.now() - 10, promise: true })

  const a = r.maybeProactive('a')
  assert.equal(a.length, 1)
  assert.equal(a[0].sessionId, 'a')
  const b = r.maybeProactive('b')
  assert.equal(b.length, 1)
  assert.equal(b[0].sessionId, 'b')
})

test('body_dim 保留 0，非法值不乱写', async () => {
  await fusion.tools.dispatch('body_dim', { set: { 亲密: 0, 信任: 'not-a-number' } })
  assert.equal(fusion.body.load().dims.亲密, 0)
  assert.equal(fusion.body.load().dims.信任, 50)
})

test('mood 默认走合法维度，未知维度明确拒绝', () => {
  const before = fusion.mood.load().dims.calm
  const r = fusion.mood.feel({ intensity: 10 })
  assert.equal(r.dim, 'calm')
  assert.ok(fusion.mood.load().dims.calm >= before)

  const bad = fusion.mood.feel({ kindId: 'not-a-dim' })
  assert.equal(bad.value, null)
  assert.equal(bad.reason, 'unknown-dim')
})

test('DSH 配置路由返回时脱敏 token', () => {
  const input = {
    stateService: { auth: { token: 'secret-a' }, client: { token: 'secret-b' } },
    modules: {
      memory: { externalService: { token: 'secret-c' } },
      channel: { onebot: { accessToken: 'secret-d' } },
    },
  }
  const out = redactConfig(input)
  assert.equal(out.stateService.auth.token, '')
  assert.equal(out.stateService.client.token, '')
  assert.equal(out.modules.memory.externalService.token, '')
  assert.equal(out.modules.channel.onebot.accessToken, '')
  assert.equal(input.stateService.auth.token, 'secret-a')
})

test('saveOverride 只存覆盖差异，不冻结默认值', () => {
  saveOverride({ stateService: { trustProxy: true } })
  const raw = JSON.parse(readFileSync(join(tmp, 'config', 'config.json'), 'utf8'))
  assert.ok(Object.keys(raw).every((k) => ['modules', 'stateService'].includes(k)))
  assert.equal(raw.stateService.trustProxy, true)
  assert.equal(config().stateService.role, 'local')
})

test('saveJson 拒绝覆盖只读的新 schema', () => {
  const path = join(tmp, 'readonly.json')
  writeFileSync(path, JSON.stringify({ schemaVersion: 2, value: 1 }), 'utf8')
  const { data } = loadJson(path, { value: 0 }, 1)
  assert.equal(data.__readonly, true)
  assert.equal(saveJson(path, data), false)
})
