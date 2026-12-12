/**
 * NapCat HTTP 崩溃回归：工具/门面抛错必须回 500，进程不能退出。
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const tmp = mkdtempSync(join(tmpdir(), 'fusion-napcat-http-'))
const port = 19000 + Math.floor(Math.random() * 500)
let child
let base

before(async () => {
  child = spawn(process.execPath, ['hosts/napcat/standalone.mjs', '--serve', '--port', String(port)], {
    cwd: root,
    env: { ...process.env, FUSION_HOME: tmp },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('server start timeout')), 5000)
    let out = ''
    child.stdout.on('data', (chunk) => {
      out += chunk
      if (out.includes('core http')) { clearTimeout(timer); resolve() }
    })
    child.stderr.on('data', (chunk) => { out += chunk })
    child.on('exit', (code) => { clearTimeout(timer); reject(new Error(`server exited ${code}: ${out}`)) })
  })
  base = `http://127.0.0.1:${port}`
})

after(async () => {
  if (child && child.exitCode === null) {
    child.kill('SIGTERM')
    await new Promise((resolve) => child.once('exit', resolve))
  }
  rmSync(tmp, { recursive: true, force: true })
})

test('非法 reach 参数返回 500 且进程存活', async () => {
  const res = await fetch(`${base}/api/fusion/reach`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: 'null',
  })
  assert.equal(res.status, 500)
  const body = await res.json()
  assert.equal(body.ok, false)
  assert.equal(child.exitCode, null)
})

test('坏 JSON 返回 400，进程仍存活', async () => {
  const res = await fetch(`${base}/api/fusion/reach`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
  })
  assert.equal(res.status, 400)
  assert.equal(child.exitCode, null)
})
