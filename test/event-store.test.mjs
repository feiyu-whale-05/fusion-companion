/**
 * EventStore 单测：尾部半条记录修复、历史缺口检测。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { EventStore } from '../core/state/store.mjs'

test('启动时截断未写完的尾部记录，后续追加不再粘连', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fusion-store-tail-'))
  try {
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      join(dir, 'events.jsonl'),
      '{"rev":1,"id":"a","type":"x"}\n{"rev":2,"id":"b","type":"x"',
      'utf8',
    )
    const first = new EventStore(dir)
    first.open()
    assert.equal(first.rev, 1)
    assert.deepEqual(first.repairs, ['truncated-partial-tail'])
    first.append({ rev: 2, id: 'b', type: 'x' })
    first.close()

    const second = new EventStore(dir)
    second.open()
    assert.equal(second.rev, 2)
    assert.ok(second.has('a'))
    assert.ok(second.has('b'))
    second.close()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('历史上限之外返回 gap 标记', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fusion-store-gap-'))
  try {
    const store = new EventStore(dir, { historyLimit: 2 })
    store.open()
    for (let i = 1; i <= 4; i += 1) {
      store.append({ rev: i, id: `e${i}`, type: 'x' })
    }
    assert.equal(store.oldestRev(), 3)
    assert.equal(store.hasGap(1), true)
    assert.equal(store.hasGap(2), false)
    assert.equal(store.hasGap(3), false)
    assert.deepEqual(store.since(2).map((r) => r.rev), [3, 4])
    store.close()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
