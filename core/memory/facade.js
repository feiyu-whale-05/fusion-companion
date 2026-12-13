/**
 * 记忆门面（MemoryFacade）：四套上游记忆能力收成一扇门。
 *
 * 上游来源（详见 docs/MAPPING.md）：
 *  - ledger/   shihai dsh-remember   只增不改账本 / 激活度四路信号 / 思量链 / 转识成智
 *  - evolving/  dsh-mnemosyne         证据来源 / 时间性 / 情境 / 冲突更新与纠错
 *  - palace/    dsh-dafeiyu-dot       带出处事实文件 / 回复前召回 / 压缩前补存
 *  - service/   memory-brain(忆核)    独立 Python 记忆服务，HTTP 接入，3D 面板
 *
 * 纪律（沿用上游）：
 *  - 账本只增不改：写下来的才算数；旧条不删，盖「已转化」旗指路。
 *  - 分量只在写入时给（0..1），淡出靠半衰期，不改历史。
 *  - 显式动作族：remember / narrate / transform 都是 AI 显式调用，系统不替她转化。
 *  - 派生主张仍需结合原话核实；引用跨度有效 ≠ 主/谓/值都已被语义证明。
 */
import { moduleConfig } from '../common/config.js'
import { moduleFile } from '../common/paths.js'
import { loadJson, saveJson, clampNum } from '../common/store.js'
import { memoryEntry } from '../common/events.js'
import { activationOf } from './ledger/vendor/core/activation.js'

const SCHEMA = 1
const DEFAULTS = {
  enabled: true,
  entries: [],      // 账本条目（append-only）
  thoughts: [],     // 思量链 narrate
  wisdoms: [],      // 转识成智 transform
  seq: 0,
}

export class MemoryFacade {
  constructor({ bus, adapters = [] } = {}) {
    this.bus = bus
    this.adapters = adapters
    this.state = null
    this.path = moduleFile('memory', 'ledger.json')
  }

  load() {
    if (this.state) return this.state
    const { data } = loadJson(this.path, DEFAULTS, SCHEMA)
    delete data.__repairs
    // 手改账本也不能把越界分量或空文本带进注入。
    data.entries = (Array.isArray(data.entries) ? data.entries : [])
      .filter((n) => n && typeof n.text === 'string' && n.text.trim())
      .map((n) => ({ ...n, text: n.text.trim(), weight: clampNum(n.weight, 0, 1, 0.5) }))
    data.thoughts = (Array.isArray(data.thoughts) ? data.thoughts : []).filter((t) => t && typeof t.text === 'string' && t.text.trim())
    data.wisdoms = (Array.isArray(data.wisdoms) ? data.wisdoms : []).filter((w) => w && typeof w.insight === 'string' && w.insight.trim())
    this.state = data
    return this.state
  }

  save() {
    if (!this.state) return
    saveJson(this.path, this.state)
  }

  cfg() { return moduleConfig('memory') }

  /** 写入一条账（显式 remember）。 */
  remember(entry = {}) {
    const s = this.load()
    const text = String(entry.text ?? '').trim()
    if (!text) return null
    const e = memoryEntry({ ...entry, text, weight: clampNum(entry.weight, 0, 1, 0.5) })
    s.seq += 1
    const node = {
      id: `m${s.seq}`,
      text: e.text,
      weight: e.weight,
      source: e.source,
      truthStatus: e.truthStatus,
      tags: e.tags,
      refs: e.refs,
      createdAt: e.time,
      lastRecalledAt: 0,
      recallCount: 0,
      status: 'seed', // seed | narrated | transformed
      prevSelf: null,
    }
    s.entries.push(node)
    this.bus?.emit('memory:event', { type: 'remember', node })
    this.save()
    return node
  }

  /** 按激活度翻账：分量 / 新近 / 契合 / 复现四路信号凸组合。 */
  recall(query = '', limit = 6, { track = true } = {}) {
    const s = this.load()
    const q = String(query || '').trim().toLowerCase()
    const now = Date.now()
    const scored = s.entries
      .filter((n) => n.status !== 'transformed' && typeof n.text === 'string' && n.text.trim())
      .map((n) => {
        // 接线：shihai ledger 的四路激活度（weight / recency / fit / repeat）。
        // 查询命中仍由门面补一点，避免空 query 时只有时间衰减。
        let score = 0
        try {
          const { activation } = activationOf(n, now, {})
          score = Number(activation) || 0
        } catch {
          score = n.weight * 0.4 + recencyScore(n.createdAt) * 0.25
        }
        if (q && n.text.toLowerCase().includes(q)) score += 0.15
        return { node: n, score: Math.max(0, Math.min(1, score)) }
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
    if (track) {
      for (const { node } of scored) {
        node.recallCount += 1
        node.lastRecalledAt = Date.now()
      }
      this.save()
    }
    return scored.map((x) => ({ ...x.node, score: Number(x.score.toFixed(3)) }))
  }

  /** 思量：第一人称写「我怎么看最近的自己」，逐条相续成链。 */
  narrate(text, refs = []) {
    const s = this.load()
    const last = s.thoughts[s.thoughts.length - 1] ?? null
    const node = {
      id: `t${s.thoughts.length + 1}`,
      text, refs, prevSelf: last?.id ?? null,
      createdAt: Date.now(),
    }
    s.thoughts.push(node)
    this.save()
    return node
  }

  /** 转识成智：从种子提炼「我从中明白了什么」，一种子一转化，可链式升华。 */
  transform(seedId, insight) {
    const s = this.load()
    const seed = s.entries.find((n) => n.id === seedId)
    if (!seed) return null
    seed.status = 'transformed'
    const wisdom = {
      id: `w${s.wisdoms.length + 1}`,
      insight, seedId,
      createdAt: Date.now(),
    }
    s.wisdoms.push(wisdom)
    this.save()
    return wisdom
  }

  list() {
    const s = this.load()
    return { entries: s.entries, thoughts: s.thoughts, wisdoms: s.wisdoms }
  }

  /** 注入行：分量最重的几条 + 思量 + 未结的事。 */
  injectLines() {
    const s = this.load()
    if (s.enabled === false) return []
    const lines = []
    const top = this.recall('', 3, { track: false })
    if (top.length) {
      lines.push('【我记得的】')
      for (const n of top) lines.push(`· ${n.text}`)
    }
    const lastThought = s.thoughts[s.thoughts.length - 1]
    if (lastThought) lines.push(`【思量】${lastThought.text}`)
    return lines
  }

  toolDefs() {
    return [
      {
        name: 'memory_remember',
        description: '把真事掂量成账：三问——改变了我什么／跟旧的对上还是撞上／我会做得不一样吗。',
        parameters: {
          type: 'object',
          properties: {
            text: { type: 'string' },
            weight: { type: 'number', description: '0..1，这事多重要；重的淡得慢' },
            truthStatus: { type: 'string', enum: ['observed', 'stated', 'inferred'] },
            tags: { type: 'array', items: { type: 'string' } },
          },
          required: ['text'],
        },
        execute: (a) => this.remember(a) ?? { ok: false, error: 'text-required' },
      },
      {
        name: 'memory_recall',
        description: '按激活度翻旧账：分量、新近、契合、复现四路信号。',
        parameters: { type: 'object', properties: { query: { type: 'string' }, limit: { type: 'number' } } },
        execute: (a) => this.recall(a?.query, Math.max(1, Math.min(50, Number(a?.limit) || 6))),
      },
      {
        name: 'memory_narrate',
        description: '思量：以第一人称写「我怎么看最近的自己」，可引种子。',
        parameters: { type: 'object', properties: { text: { type: 'string' }, refs: { type: 'array', items: { type: 'string' } } }, required: ['text'] },
        execute: (a) => this.narrate(a?.text, a?.refs ?? []),
      },
      {
        name: 'memory_transform',
        description: '转识成智：从种子提炼明白，原种子不删、盖已转化旗指路。',
        parameters: { type: 'object', properties: { seedId: { type: 'string' }, insight: { type: 'string' } }, required: ['seedId', 'insight'] },
        execute: (a) => this.transform(a?.seedId, a?.insight),
      },
      {
        name: 'memory_list',
        description: '列出账本、思量链与已提炼的智。',
        parameters: { type: 'object', properties: {} },
        execute: () => this.list(),
      },
    ]
  }
}

function recencyScore(createdAt) {
  const ageMs = Date.now() - Number(createdAt)
  if (ageMs <= 0) return 1
  const halfLife = 2 * 24 * 3600 * 1000
  return Math.exp(-Math.LN2 * ageMs / halfLife)
}
