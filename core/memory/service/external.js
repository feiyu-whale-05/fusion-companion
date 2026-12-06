/**
 * 外部记忆服务接缝（memory-brain 忆核大脑）。
 *
 * 配置在 config.modules.memory.externalService：enabled / baseUrl / token。
 * 服务不可达时返回空结果，不阻塞内置账本链路。
 *
 * 接缝方法：
 *   recall(query, limit)  → 候选记忆 [{id, text, source, score, evidence}]
 *   store(entry)          → 入库原话/事实
 *   snapshot()            → 服务侧用量/概览
 */
import { moduleConfig } from '../../common/config.js'

export class ExternalMemoryService {
  constructor() {
    const cfg = moduleConfig('memory')?.externalService ?? {}
    this.enabled = Boolean(cfg.enabled)
    this.baseUrl = (cfg.baseUrl || '').replace(/\/$/, '')
    this.token = cfg.token || ''
  }

  get available() { return this.enabled && Boolean(this.baseUrl) }

  async _get(path) {
    if (!this.available) return null
    const headers = this.token ? { Authorization: `Bearer ${this.token}` } : {}
    const res = await fetch(this.baseUrl + path, { headers })
    if (!res.ok) throw new Error(`external memory ${res.status}`)
    return res.json()
  }

  async _post(path, body) {
    if (!this.available) return null
    const headers = { 'Content-Type': 'application/json' }
    if (this.token) headers.Authorization = `Bearer ${this.token}`
    const res = await fetch(this.baseUrl + path, { method: 'POST', headers, body: JSON.stringify(body) })
    if (!res.ok) throw new Error(`external memory ${res.status}`)
    return res.json()
  }

  async recall(query, limit = 6) {
    try { return (await this._get(`/api/memory/recall?q=${encodeURIComponent(query)}&limit=${limit}`)) ?? [] }
    catch { return [] }
  }

  async store(entry) {
    try { return await this._post('/api/memory/store', entry) }
    catch { return null }
  }

  async snapshot() {
    try { return await this._get('/api/memory/state') }
    catch { return { unavailable: true } }
  }
}
