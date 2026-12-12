/**
 * 审计修复的 facade 级回归测试：人设注入、senderId、reach 日重置/会话过滤、
 * body_dim 零值、mood 默认维度。
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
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

test('空记忆不入账，注入不产生写放大', () => {
  assert.equal(fusion.memory.remember({}), null)
  assert.ok(!fusion.memory.injectLines().some((line) => line === '· '))
  const before = fusion.memory.load().entries.map((n) => n.recallCount || 0)
  fusion.memory.injectLines()
  assert.deepEqual(fusion.memory.load().entries.map((n) => n.recallCount || 0), before)
})

test('body_dim 保留 0，非法值不乱写', async () => {
  await fusion.tools.dispatch('body_dim', { set: { 亲密: 0, 信任: 'not-a-number' } })
  assert.equal(fusion.body.load().dims.亲密, 0)
  assert.equal(fusion.body.load().dims.信任, 50)
})

test('body_feel 会产生最小身体后果', async () => {
  const before = fusion.body.load().dims.放松
  await fusion.tools.dispatch('body_feel', { kindId: 'joy', intensity: 80 })
  const st = fusion.body.load()
  assert.equal(st.moodMark.kindId, 'joy')
  assert.ok(st.dims.放松 >= before)
})

test('mood 判定去重不依赖时间戳', () => {
  const st = fusion.mood.load()
  st.lastAnnouncedKey = ''
  st.timeline = []
  fusion.mood.save()
  const first = fusion.mood.applyJudge({ delta: 1, why: 'same', confidence: 1 })
  const second = fusion.mood.applyJudge({ delta: 1, why: 'same', confidence: 1 })
  assert.equal(first.announced, true)
  assert.equal(second.announced, false)
})

test('mood 手改超范围会夹回 0..100', () => {
  writeFileSync(join(tmp, 'mood', 'state.json'), JSON.stringify({ schemaVersion: 1, mood: 999, dims: { calm: -5 }, timeline: [] }), 'utf8')
  fusion.mood.state = null
  const st = fusion.mood.load()
  assert.equal(st.mood, 100)
  assert.equal(st.dims.calm, 0)
})

test('reach 无 session 条目按 wildcard 投递，过期条目被清理', () => {
  saveOverride({ modules: { reach: { quietHours: [] } } })
  const r = fusion.reach
  r.state = null
  const st = r.load()
  st.queue = [
    { sessionId: 'default', dueAt: Date.now() - 3 * 24 * 3600 * 1000, text: 'old' },
    { sessionId: 'default', dueAt: Date.now() - 1, text: 'new' },
  ]
  r.save()
  const due = r.maybeProactive('dsh')
  assert.deepEqual(due.map((d) => d.text), ['new'])
  assert.ok(!r.load().queue.some((q) => q.text === 'old'))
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
  const configPath = join(tmp, 'config', 'config.json')
  assert.equal(statSync(configPath).mode & 0o777, 0o600)
  assert.ok(existsSync(configPath + '.bak'))
  const raw = JSON.parse(readFileSync(configPath, 'utf8'))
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

test('坏 config.json 不拖垮全宿主，会被留档并回退默认', () => {
  const path = join(tmp, 'config', 'config.json')
  writeFileSync(path, '{broken json', 'utf8')
  const cfg = config()
  assert.equal(cfg.modules.body.enabled, true)
  assert.equal(existsSync(path), false)
})
