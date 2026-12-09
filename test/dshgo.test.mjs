/**
 * DSH Go 原生界面：纯视图 + 在假 DSH context 上跑一遍 apply。
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const tmp = mkdtempSync(join(tmpdir(), 'fusion-dshgo-'))
process.env.FUSION_HOME = tmp

let panelView, panelData, stripData, apply

before(async () => {
  ({ panelView, panelData, stripData } = await import('../hosts/dshgo/view.js'))
  ;({ apply } = await import('../hosts/dshgo/index.js'))
})

after(() => rmSync(tmp, { recursive: true, force: true }))

const snapshot = {
  body: { distance: '很近', libido: 42, dims: {} },
  mood: { mood: 73, dims: {} },
  memory: [{ text: 'a' }, { text: 'b' }],
  tools: ['body_touch', 'memory_recall'],
}

test('panel data / view 绑定对得上', () => {
  const data = panelData(snapshot)
  assert.equal(data.mood, 73)
  assert.equal(data.memory, 2)
  assert.equal(data.tools, 2)
  assert.equal(data.distance, '很近')
  assert.equal(data.libido, 42)

  const view = panelView({ locale: 'zh-CN' })
  assert.equal(view.type, 'stack')
  const metrics = view.children[0].children
  assert.deepEqual(metrics.map((m) => m.value.$), ['data.mood', 'data.memory', 'data.tools'])
})

test('状态条 <= 24 字，且中英切换', () => {
  assert.ok(stripData(snapshot, 'zh').text.length <= 24)
  assert.match(stripData(snapshot, 'zh').text, /心情 73/)
  assert.match(stripData(snapshot, 'en-US').text, /mood 73/)
})

test('假 DSH context 上注册 panel 与 strip，并清理注册', () => {
  const effects = []
  const tools = []
  const registered = { panel: null, strip: null }
  const ctx = {
    tools: { register: (def) => { tools.push(def); return () => {} } },
    webServer: { register: () => () => {} },
    on: () => () => {},
    effect: (fn) => { effects.push(fn()) },
    inject: (_deps, cb) => cb(ctx),
    dshGo: {
      panel: (id, spec) => { registered.panel = { id, spec }; return () => {} },
      strip: (id, spec) => { registered.strip = { id, spec }; return () => {} },
    },
  }

  const cleanup = apply(ctx)
  try {
    assert.equal(registered.panel.id, 'fusion-panel')
    assert.deepEqual(tools[0].output.render(null, 'ok'), [{ type: 'text', text: 'ok' }])
    assert.equal(registered.strip.id, 'fusion-status')

    const emitted = []
    const off = registered.panel.spec.data({}, (d) => emitted.push(d))
    try {
      assert.equal(typeof emitted[0].mood, 'number')
      assert.equal(emitted[0].memory, 0)
    } finally {
      off()
    }

    const stripEmitted = []
    const offStrip = registered.strip.spec({}, (d) => stripEmitted.push(d))
    try {
      assert.match(stripEmitted[0].text, /心情 \d+/)
    } finally {
      offStrip()
    }
  } finally {
    cleanup()
    for (const offEffect of effects) offEffect?.()
  }
})
