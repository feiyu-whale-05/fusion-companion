/**
 * JSON 账本通用件：读、写、双备份、坏值留档、逐字段夹回范围。
 *
 * 设计沿用上游各账本插件的共同纪律（见 docs/DATA.md）：
 *  - 只增不改的账本子系统自己维护 append-only；这里管的是「状态容器」的持久化。
 *  - 解析不了的文件不静默吞掉：留档成 corrupt-*，再从空白起。
 *  - 能解析但字段坏了：迁移 → 补默认 → 逐字段夹范围，修完就地写回。
 *  - 版本比代码新：只读展示，绝不覆盖。
 */
import {
  readFileSync, writeFileSync, mkdirSync, existsSync,
  renameSync, copyFileSync, readdirSync,
} from 'node:fs'
import { join, dirname } from 'node:path'

/** 读一份 JSON。返回 { data, repairs, corrupt }。 */
export function loadJson(path, defaults, schemaVersion = 1) {
  const repairs = []
  if (!existsSync(path)) {
    return { data: structuredClone(defaults), repairs, corrupt: false, fresh: true }
  }
  let raw
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    archiveCorrupt(path)
    repairs.push('parse-failed')
    return { data: structuredClone(defaults), repairs, corrupt: true, fresh: false }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    archiveCorrupt(path)
    repairs.push('not-object')
    return { data: structuredClone(defaults), repairs, corrupt: true, fresh: false }
  }
  const data = mergeDefaults(structuredClone(defaults), raw, repairs)
  if ((raw.schemaVersion ?? 1) > schemaVersion) {
    repairs.push('newer-schema-readonly')
    data.__readonly = true
  } else {
    data.schemaVersion = schemaVersion
  }
  return { data, repairs, corrupt: false, fresh: false }
}

/** 写盘：先写临时文件再替换，旁边留 .bak / .bak2 两份旧档。 */
export function saveJson(path, data) {
  mkdirSync(dirname(path), { recursive: true })
  if (existsSync(path)) {
    const bak2 = path + '.bak2'
    const bak1 = path + '.bak'
    if (existsSync(bak1)) copyFileSync(bak1, bak2)
    copyFileSync(path, bak1)
  }
  const tmp = path + '.tmp'
  writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8')
  renameSync(tmp, path)
}

/** 深合并：defaults 提供骨架，raw 覆盖；未知字段保留。 */
function mergeDefaults(base, raw, repairs) {
  for (const key of Object.keys(base)) {
    if (!(key in raw)) continue
    const b = base[key]
    const r = raw[key]
    if (b && typeof b === 'object' && !Array.isArray(b) && r && typeof r === 'object' && !Array.isArray(r)) {
      base[key] = mergeDefaults(b, r, repairs)
    } else if (r === undefined || r === null) {
      repairs.push(`default-${key}`)
    } else {
      base[key] = r
    }
  }
  for (const key of Object.keys(raw)) {
    if (!(key in base)) base[key] = raw[key]
  }
  return base
}

function archiveCorrupt(path) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const archived = `${path}.corrupt-${stamp}`
  try { renameSync(path, archived) } catch { /* 留档失败不阻塞 */ }
}

/** 数值夹到 [min, max]。 */
export function clampNum(v, min, max, fallback) {
  const n = Number(v)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

/** 列出某目录下的账本文件（调试/观测台用）。 */
export function listFiles(dir, pattern) {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((f) => !pattern || pattern.test(f)).sort()
}
