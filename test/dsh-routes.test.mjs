/**
 * DSH 面板路由：本机保留快照，非回环请求脱敏记忆/人设文本。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerRoutes, redactState } from '../hosts/dsh/routes.js'

const snapshot = {
  memory: { entries: [{ text: 'private memory', weight: 0.5 }], thoughts: [{ text: 'private thought' }], wisdoms: [] },
  persona: { personaText: 'private persona', name: '她' },
  mood: { mood: 70 },
}

function capture(remoteAddress) {
  const handlers = []
  const ctx = { webServer: { register: (h) => { handlers.push(h.handler); return () => {} } } }
  registerRoutes(ctx, { snapshot: () => structuredClone(snapshot) }, '/api/fusion')
  const res = {
    headersSent: false, statusCode: 200, body: '',
    setHeader() {}, end(body) { this.body = body; this.headersSent = true },
  }
  handlers[0]({ method: 'GET', socket: { remoteAddress }, headers: {} }, res)
  return JSON.parse(res.body)
}

test('本机快照保留正文', () => {
  const out = capture('127.0.0.1')
  assert.equal(out.memory.entries[0].text, 'private memory')
  assert.equal(out.persona.personaText, 'private persona')
})

test('非回环快照脱敏正文', () => {
  const out = capture('10.0.0.9')
  assert.equal(out.memory.entries[0].text, '[redacted]')
  assert.equal(out.memory.thoughts[0].text, '[redacted]')
  assert.equal(out.persona.personaText, '')
})

test('redactState 不改原始对象', () => {
  const input = structuredClone(snapshot)
  const out = redactState(input)
  assert.equal(input.memory.entries[0].text, 'private memory')
  assert.equal(out.memory.entries[0].text, '[redacted]')
})
