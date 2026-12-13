/**
 * vendor 接线第一层：soma 身体引擎 + shihai ledger 激活度。
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const tmp = mkdtempSync(join(tmpdir(), 'fusion-vendor-'))
process.env.FUSION_HOME = tmp
let fusion
let createContext

before(async () => {
  ;({ createContext } = await import('../core/context.js'))
  fusion = createContext({ host: 'vendor-test' })
})

after(() => rmSync(tmp, { recursive: true, force: true }))

test('soma 已接进门面，触摸会推进 vendor 身体', () => {
  fusion.body.applyBodyEvent({ type: 'touch', zone: '手', strength: 0.6, action: '按' })
  const snap = fusion.body.snapshot()
  assert.ok(snap.adapters.soma)
  assert.ok(snap.adapters.soma.t >= 1)
  assert.ok(fusion.body.injectLines().some((line) => line.includes('[soma]')))
})

test('feel 已接进门面，情绪会落成体感', () => {
  fusion.body.applyBodyEvent({ type: 'emotion-mark', kindId: 'sadness', intensity: 90 })
  const feel = fusion.body.snapshot().adapters.feel
  assert.ok(feel)
  assert.ok(feel.sadness > 0)
  assert.ok(fusion.body.injectLines().some((line) => line.includes('[feel]')))
})

test('ledger 激活度参与 recall 排序、分数在 0..1', () => {
  fusion.memory.remember({ text: '今天吃了白饭', weight: 0.9 })
  const hits = fusion.memory.recall('白饭', 3)
  assert.ok(hits.length >= 1)
  assert.ok(hits[0].score >= 0 && hits[0].score <= 1)
})
