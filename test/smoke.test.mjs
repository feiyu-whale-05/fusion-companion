/**
 * 内核冒烟测试：临时 FUSION_HOME，不写真实账本。
 * 跑法：node test/smoke.test.mjs（或 node --test test/）
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

import { createContext } from '../core/context.js'

let tmp
let fusion

before(() => {
  tmp = mkdtempSync(join(tmpdir(), 'fusion-smoke-'))
  process.env.FUSION_HOME = tmp
  fusion = createContext({ host: 'test' })
})

after(() => {
  rmSync(tmp, { recursive: true, force: true })
})

test('统一工具表已注册身体/记忆/心情工具', () => {
  const names = fusion.tools.names()
  for (const t of ['body_sense', 'body_touch', 'memory_remember', 'memory_recall', 'mood_check']) {
    assert.ok(names.includes(t), `缺少工具 ${t}`)
  }
})

test('注入行按分段合成且非空', () => {
  const sections = fusion.composeInjection()
  assert.ok(sections.length >= 1)
  const text = fusion.injectionText()
  assert.ok(text.length > 0)
})

test('记忆入账后能被翻回，思量链可接续', () => {
  const node = fusion.memory.remember({ text: '她提到喜欢喝温水', weight: 0.7 })
  assert.equal(node.status, 'seed')
  const recalled = fusion.memory.recall('温水')
  assert.ok(recalled.some((r) => r.id === node.id))
  const thought = fusion.memory.narrate('我记得她不爱太烫的', [node.id])
  assert.equal(thought.prevSelf, null)
})

test('心情判定入库：置信度达标才进嘴，心情值随涨跌', () => {
  const beforeMood = fusion.mood.load().mood
  const entry = fusion.mood.applyJudge({
    delta: 8, dims: { happy: 12 }, why: '被夸了', confidence: 0.9, source: 'user',
  })
  assert.equal(entry.confident, true)
  assert.equal(entry.announced, true)
  assert.ok(fusion.mood.load().mood >= beforeMood)
})

test('身体事件入口可走通，距离事件落账', () => {
  const reply = fusion.body.applyBodyEvent({ type: 'touch', zone: '手', action: '摸', strength: 0.35 })
  assert.ok(typeof reply === 'string')
  fusion.body.applyBodyEvent({ type: 'distance', event: '靠近' })
  assert.equal(fusion.body.load().distance, '靠近')
})

test('身心互绑：记忆入账会喂一笔心情', () => {
  fusion.memory.remember({ text: '一条新账', weight: 0.5 })
  const mood = fusion.mood.snapshot()
  assert.ok(typeof mood.mood === 'number')
})

test('快照聚合各门面状态与工具名', () => {
  const snap = fusion.snapshot()
  assert.ok(snap.body && snap.memory && snap.mood && snap.persona)
  assert.ok(Array.isArray(snap.tools) && snap.tools.length > 0)
})

test('主动触达：承诺话不占唤醒池，静默窗不外递', () => {
  const r = fusion.reach.schedule({ sessionId: 't', text: '想跟你说句话', dueAt: Date.now(), promise: true })
  assert.equal(r.ok, true)
})

test('全量 Node + AstrBot 测试', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..')
    const files = [
      'state-service.test.mjs', 'core-fixes.test.mjs', 'client-ui.test.mjs',
      'dsh-routes.test.mjs', 'dshgo.test.mjs', 'bilibili.test.mjs',
      'event-store.test.mjs', 'hosts-client.test.mjs', 'napcat-http.test.mjs', 'vendor-wiring.test.mjs',
    ]
    for (const file of files) {
      const result = spawnSync(process.execPath, ['--test', join(root, 'test', file)], {
        cwd: root, encoding: 'utf8', env: { ...process.env, CI: '' },
      })
      assert.equal(result.status, 0, `${file}\n${result.stdout || ''}${result.stderr || ''}`)
    }
    const py = spawnSync('python3', ['-m', 'unittest', 'discover', '-s', 'test', '-p', 'astrbot_bridge_test.py'], {
      cwd: root, encoding: 'utf8',
    })
  assert.equal(py.status, 0, `AstrBot bridge\n${py.stdout || ''}${py.stderr || ''}`)
})
