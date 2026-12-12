/**
 * State service 的事件日志。
 *
 * 设计目标（P0）：
 *  - 单进程唯一写者；事件追加 + fsync，重启后能重建 rev 与幂等集合。
 *  - meta.json 只存 rev 快照，方便启动；events.jsonl 才是权威。
 *  - 不依赖 SQLite / 原生模块，Node 20+ 直接跑；后续可换 SQLite 而不改协议。
 *
 * 说明：当前状态本体仍由各门面写 `$FUSION_HOME/<module>/*.json`；
 * 事件日志负责审计、幂等与版本号。真正的 WAL 重放放到 P1。
 */
import {
  appendFileSync, closeSync, existsSync, fsyncSync, mkdirSync, openSync,
  readFileSync, renameSync, truncateSync, writeFileSync, writeSync, chmodSync,
} from 'node:fs'
import { join } from 'node:path'

const HISTORY_LIMIT = 2000

export class EventStore {
  constructor(dir, { historyLimit = HISTORY_LIMIT, idLimit = 50_000 } = {}) {
    this.dir = dir
    this.idLimit = Math.max(1000, Number(idLimit) || 50_000)
    this.eventsPath = join(dir, 'events.jsonl')
    this.metaPath = join(dir, 'meta.json')
    this.rev = 0
    this.ids = new Map()
    this.history = []
    this.historyLimit = Math.max(1, Number(historyLimit) || HISTORY_LIMIT)
    this.droppedThroughRev = 0
    this.repairs = []
    this.fd = null
  }

  open() {
    mkdirSync(this.dir, { recursive: true })
    this._repairTail()

    if (existsSync(this.eventsPath)) {
      const raw = readFileSync(this.eventsPath, 'utf8')
      for (const line of raw.split('\n')) {
        if (!line.trim()) continue
        try {
          this._ingest(JSON.parse(line))
        } catch {
          // 完整行里的坏记录不拖垮整本账；尾部半条已在 _repairTail 处理。
          this.repairs.push('skipped-corrupt-line')
        }
      }
    }

    try {
      const meta = JSON.parse(readFileSync(this.metaPath, 'utf8'))
      if (Number.isFinite(meta?.rev) && meta.rev > this.rev) this.rev = meta.rev
    } catch {
      // meta 缺失/损坏时以 events.jsonl 的最后一行为准。
    }

    this.fd = openSync(this.eventsPath, 'a', 0o600)
    try { chmodSync(this.eventsPath, 0o600) } catch { /* 某些文件系统不支持 */ }
    this._writeMeta()
    return this
  }

  /**
   * 崩溃可能留下“没有换行符的半条 JSON”。直接 append 会把它和新事件粘成一行，
   * 从此整段都解析不了。这里在打开前把尾部修到最后一个完整记录：
   *  - 末尾是换行：无事；
   *  - 尾部是完整 JSON：补一个换行；
   *  - 尾部是半条：截断到上一个换行（没有就截到 0）。
   */
  _repairTail() {
    if (!existsSync(this.eventsPath)) return
    const buf = readFileSync(this.eventsPath)
    if (!buf.length || buf[buf.length - 1] === 0x0a) return

    const lastNewline = buf.lastIndexOf(0x0a)
    const tail = buf.subarray(lastNewline + 1).toString('utf8').trim()
    if (!tail) {
      truncateSync(this.eventsPath, lastNewline + 1)
      return
    }
    try {
      JSON.parse(tail)
      appendFileSync(this.eventsPath, '\n')
    } catch {
      truncateSync(this.eventsPath, lastNewline + 1)
      this.repairs.push('truncated-partial-tail')
    }
  }

  _ingest(rec) {
    if (!rec || typeof rec !== 'object') return
    if (rec.id) {
      this.ids.set(String(rec.id), Number(rec.rev) || 0)
      while (this.ids.size > this.idLimit) {
        const oldest = this.ids.keys().next().value
        this.ids.delete(oldest)
      }
    }
    if (Number.isFinite(rec.rev) && rec.rev > this.rev) this.rev = rec.rev
    this.history.push(rec)
    while (this.history.length > this.historyLimit) {
      const dropped = this.history.shift()
      this.droppedThroughRev = Math.max(this.droppedThroughRev, Number(dropped?.rev) || 0)
    }
  }

  has(id) {
    return this.ids.has(String(id))
  }

  /** 请求的 since 是否早于仍保留的历史，导致增量不完整。 */
  hasGap(since) {
    const from = Number(since) || 0
    return from > 0 && this.droppedThroughRev > from
  }

  oldestRev() {
    return this.history.length ? Number(this.history[0].rev) || 0 : this.rev
  }

  /** 追加一条已应用事件；调用方负责先应用状态。 */
  append(record) {
    const line = JSON.stringify(record) + '\n'
    writeSync(this.fd, line)
    fsyncSync(this.fd)
    this._ingest(record)
    this._writeMeta()
  }

  _writeMeta() {
    const tmp = this.metaPath + '.tmp'
    writeFileSync(tmp, JSON.stringify({ rev: this.rev, updatedAt: Date.now() }, null, 2), { encoding: 'utf8', mode: 0o600 })
    renameSync(tmp, this.metaPath)
    try { chmodSync(this.metaPath, 0o600) } catch { /* 某些文件系统不支持 */ }
  }

  since(rev) {
    const from = Number(rev) || 0
    return this.history.filter((r) => Number(r.rev) > from)
  }

  close() {
    if (this.fd !== null) {
      closeSync(this.fd)
      this.fd = null
    }
  }
}
