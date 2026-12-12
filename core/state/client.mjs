/**
 * fusion-state 客户端 / 远程门面。
 *
 * 宿主用它在 client 模式下接远端状态服务：
 *  - 工具调用、入站消息、心情判定都发到 /v1/*；
 *  - 本地缓存最后一次 state/injection/tools，供系统提示和面板同步读取；
 *  - 网络失败时把事件放进本地队列（可选），恢复后 flush。
 *
 * 它不处理 VPN：serverUrl 填 WireGuard/Tailscale/反代给的地址即可。
 */
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'

export class StateError extends Error {
  constructor(message, status = 0, payload = null) {
    super(message)
    this.name = 'StateError'
    this.status = status
    this.payload = payload
  }
}

export class StateClient {
  constructor({
    baseUrl,
    token = '',
    deviceId = '',
    timeoutMs = 5000,
    offlineQueue = true,
    cachePath = null,
    queuePath = null,
    fetchImpl = null,
  }) {
    this.baseUrl = String(baseUrl || '').trim().replace(/\/$/, '')
    if (this.baseUrl && !/^https?:\/\//i.test(this.baseUrl)) this.baseUrl = `http://${this.baseUrl}`
    this.token = token || ''
    this.deviceId = String(deviceId || 'device').replace(/[^A-Za-z0-9_-]/g, '_') || 'device'
    this.timeoutMs = Number(timeoutMs) || 5000
    this.offlineQueue = offlineQueue !== false
    this.cachePath = cachePath
    this.queuePath = queuePath || (cachePath ? cachePath.replace(/\.json$/, '.queue.json') : null)
    this.fetchImpl = fetchImpl || globalThis.fetch
    this.queue = []
    this.timer = null
    this.cache = {
      rev: 0,
      state: null,
      injection: '',
      sections: [],
      tools: [],
      updatedAt: 0,
    }
    this.loadCache()
    this.loadQueue()
  }

  // ---------------------------------------------------------------- cache

  loadCache() {
    if (!this.cachePath || !existsSync(this.cachePath)) return this
    try {
      const raw = JSON.parse(readFileSync(this.cachePath, 'utf8'))
      if (raw && typeof raw === 'object') {
        this.cache = {
          rev: Number(raw.rev) || 0,
          state: raw.state ?? null,
          injection: typeof raw.injection === 'string' ? raw.injection : '',
          sections: Array.isArray(raw.sections) ? raw.sections : [],
          tools: Array.isArray(raw.tools) ? raw.tools : [],
          updatedAt: Number(raw.updatedAt) || 0,
        }
      }
    } catch {
      // 缓存损坏不影响连接；下一次 refresh 会覆盖。
    }
    return this
  }

  saveCache() {
    if (!this.cachePath) return
    try {
      mkdirSync(dirname(this.cachePath), { recursive: true, mode: 0o700 })
      const tmp = this.cachePath + '.tmp'
      writeFileSync(tmp, JSON.stringify(this.cache, null, 2), { encoding: 'utf8', mode: 0o600 })
      renameSync(tmp, this.cachePath)
      try { chmodSync(this.cachePath, 0o600) } catch { /* 移动端可能不支持 */ }
    } catch {
      // 缓存写失败不阻塞主链路。
    }
  }

  loadQueue() {
    if (!this.queuePath || !existsSync(this.queuePath)) return this
    try {
      const raw = JSON.parse(readFileSync(this.queuePath, 'utf8'))
      this.queue = Array.isArray(raw) ? raw.filter((e) => e && typeof e === 'object') : []
    } catch {
      this.queue = []
    }
    return this
  }

  saveQueue() {
    if (!this.queuePath) return
    try {
      mkdirSync(dirname(this.queuePath), { recursive: true, mode: 0o700 })
      const tmp = this.queuePath + '.tmp'
      writeFileSync(tmp, JSON.stringify(this.queue, null, 2), { encoding: 'utf8', mode: 0o600 })
      renameSync(tmp, this.queuePath)
      try { chmodSync(this.queuePath, 0o600) } catch { /* 移动端可能不支持 */ }
    } catch {
      // 队列写失败不影响主链路；事件仍在内存里。
    }
  }

  // ---------------------------------------------------------------- HTTP

  async _request(path, { method = 'GET', body = null, timeoutMs = this.timeoutMs } = {}) {
    if (!this.baseUrl) throw new StateError('state service baseUrl is empty', 0)
    if (!this.fetchImpl) throw new StateError('fetch is not available', 0)

    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    try {
      const headers = { Accept: 'application/json' }
      if (body !== null) headers['Content-Type'] = 'application/json'
      if (this.token) headers.Authorization = `Bearer ${this.token}`
      const res = await this.fetchImpl(this.baseUrl + path, {
        method,
        headers,
        body: body === null ? undefined : JSON.stringify(body),
        signal: ctrl.signal,
      })
      const text = await res.text()
      let payload = {}
      if (text) {
        try { payload = JSON.parse(text) } catch { payload = { raw: text } }
      }
      if (!res.ok) {
        throw new StateError(payload.error || `state http ${res.status}`, res.status, payload)
      }
      return payload
    } catch (err) {
      if (err instanceof StateError) throw err
      if (err?.name === 'AbortError') throw new StateError('state request timeout', 0)
      throw new StateError(err?.message || 'state request failed', 0)
    } finally {
      clearTimeout(timer)
    }
  }

  async health() {
    return this._request('/v1/health')
  }

  async init() {
    const [state, tools] = await Promise.all([
      this._request('/v1/state'),
      this._request('/v1/tools'),
    ])
    this._applyState(state)
    this.cache.tools = Array.isArray(tools) ? tools : []
    this.saveCache()
    if (this.queue.length) {
      try { await this.flush() } catch { /* 409 / 网络失败：保留队列 */ }
    }
    return this
  }

  async state(since = 0) {
    const q = Number(since) > 0 ? `?since=${encodeURIComponent(since)}` : ''
    return this._request(`/v1/state${q}`)
  }

  async refresh() {
    const state = await this.state()
    this._applyState(state)
    return state
  }

  async refreshTools() {
    const tools = await this._request('/v1/tools')
    this.cache.tools = Array.isArray(tools) ? tools : []
    this.saveCache()
    return this.cache.tools
  }

  _applyState(payload) {
    if (!payload || typeof payload !== 'object') return
    this.cache.rev = Number(payload.rev) || this.cache.rev
    if (payload.state) this.cache.state = payload.state
    if (typeof payload.injection === 'string') this.cache.injection = payload.injection
    if (Array.isArray(payload.sections)) this.cache.sections = payload.sections
    this.cache.updatedAt = Date.now()
    this.saveCache()
  }

  // ---------------------------------------------------------------- write

  async submit(events, { baseRev } = {}) {
    const list = Array.isArray(events) ? events : [events]
    try {
      const res = await this._request('/v1/events', {
        method: 'POST',
        body: { events: list, ...(baseRev === undefined ? {} : { baseRev }) },
      })
      this._applyState(res)
      return res
    } catch (err) {
      if (this.offlineQueue && !err.status) {
        this.queue.push(...list)
        this.saveQueue()
        return { ok: false, queued: true, rev: this.cache.rev }
      }
      throw err
    }
  }

  async submitEvent(type, payload, { eventId, baseRev } = {}) {
    return this.submit([{
      id: eventId || randomUUID(),
      type,
      payload,
      deviceId: this.deviceId,
      at: Date.now(),
      ...(baseRev === undefined ? {} : { baseRev }),
    }], { baseRev })
  }

  async dispatchTool(name, args, { eventId, baseRev } = {}) {
    const res = await this.submitEvent('tool', { name, args }, { eventId, baseRev })
    if (res.queued) throw new StateError('state service offline; tool call queued', 0)
    const first = Array.isArray(res.results) ? res.results[0] : null
    return first?.result ?? res.result ?? null
  }

  async inbound(msg) {
    const res = await this.submitEvent('channel.inbound', msg)
    if (res.queued) return { accepted: false, queued: true }
    const first = Array.isArray(res.results) ? res.results[0] : null
    return {
      accepted: Boolean(first?.result?.accepted),
      injection: this.cache.injection,
      mood: this.cache.state?.mood ?? null,
    }
  }

  async moodJudge(judge) {
    const res = await this.submitEvent('mood.judge', judge)
    return Array.isArray(res.results) ? res.results[0]?.result : res.result
  }

  async reach(item) {
    const res = await this.submitEvent('reach.schedule', item)
    return Array.isArray(res.results) ? res.results[0]?.result : res.result
  }

  async flush() {
    if (!this.queue.length) return { flushed: 0 }
    const list = this.queue.slice()
    const res = await this._request('/v1/events', { method: 'POST', body: { events: list } })
    this.queue = []
    this.saveQueue()
    this._applyState(res)
    return { flushed: list.length, rev: this.cache.rev }
  }

  // ---------------------------------------------------------------- lifecycle

  startPolling(intervalMs = 5000) {
    this.stopPolling()
    this.timer = setInterval(() => {
      this.refresh()
        .then(() => (this.queue.length ? this.flush() : null))
        .catch(() => {})
    }, Math.max(1000, Number(intervalMs) || 5000))
    this.timer.unref?.()
    return this
  }

  stopPolling() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  stop() {
    this.stopPolling()
  }

  get rev() { return this.cache.rev }
  cachedState() { return this.cache.state }
  cachedInjection() { return this.cache.injection }
  cachedSections() { return this.cache.sections }
  toolList() { return this.cache.tools }
}

/**
 * 把 StateClient 包成 DSH 宿主认识的最小 FusionContext 形状。
 * 工具 schema 优先用远端返回的；远端还没连上时用本地 fallback 定义。
 */
export function createRemoteFusion(client, fallbackDefs = []) {
  const list = () => {
    const remote = client.toolList()
    const defs = remote.length ? remote : fallbackDefs
    return defs.map((def) => ({
      ...def,
      execute: (args) => client.dispatchTool(def.name, args),
    }))
  }

  return {
    host: 'remote',
    tools: {
      list,
      names: () => list().map((d) => d.name),
      dispatch: (name, args) => client.dispatchTool(name, args),
    },
    composeInjection: () => client.cachedSections(),
    injectionText: () => client.cachedInjection(),
    snapshot: () => client.cachedState() ?? { host: 'remote', rev: client.rev, tools: list().map((d) => d.name) },
    channel: {
      accept: (msg) => client.inbound(msg),
    },
    reach: {
      maybeProactive: () => [],
    },
    _on: () => true,
  }
}
