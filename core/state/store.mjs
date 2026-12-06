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
  readFileSync, renameSync, writeFileSync, writeSync,
} from 'node:fs'
import { join } from 'node:path'

const HISTORY_LIMIT = 2000

export class EventStore {
  constructor(dir) {
    this.dir = dir
    this.eventsPath = join(dir, 'events.jsonl')
    this.metaPath = join(dir, 'meta.json')
    this.rev = 0
    this.ids = new Map()
    this.history = []
    this.fd = null
  }

  open() {
    mkdirSync(this.dir, { recursive: true })

    if (existsSync(this.eventsPath)) {
      const raw = readFileSync(this.eventsPath, 'utf8')
      for (const line of raw.split('\n')) {
        if (!line.trim()) continue
        try {
          this._ingest(JSON.parse(line))
        } catch {
          // 单行坏了不拖垮整本账；后续可以加 corrupt 标记。
        }
      }
    }

    try {
      const meta = JSON.parse(readFileSync(this.metaPath, 'utf8'))
      if (Number.isFinite(meta?.rev) && meta.rev > this.rev) this.rev = meta.rev
    } catch {
      // meta 缺失/损坏时以 events.jsonl 的最后一行为准。
    }

    this.fd = openSync(this.eventsPath, 'a')
    this._writeMeta()
    return this
  }

  _ingest(rec) {
    if (!rec || typeof rec !== 'object') return
    if (rec.id) this.ids.set(String(rec.id), Number(rec.rev) || 0)
    if (Number.isFinite(rec.rev) && rec.rev > this.rev) this.rev = rec.rev
    this.history.push(rec)
    if (this.history.length > HISTORY_LIMIT) this.history.splice(0, this.history.length - HISTORY_LIMIT)
  }

  has(id) {
    return this.ids.has(String(id))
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
    writeFileSync(tmp, JSON.stringify({ rev: this.rev, updatedAt: Date.now() }, null, 2), 'utf8')
    renameSync(tmp, this.metaPath)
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
