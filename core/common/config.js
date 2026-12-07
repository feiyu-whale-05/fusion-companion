/**
 * 统一配置加载：默认骨架 + 数据目录下的 config.json 覆盖；按文件修改时间热加载。
 *
 * 常数与上游各插件自己的 config/*.json 对齐；这里只做合并与取值，不改业务公式。
 */
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { REPO_ROOT, moduleFile } from './paths.js'

const DEFAULT_PATH = join(REPO_ROOT, 'config', 'default.json')
const OVERRIDE_PATH = moduleFile('config', 'config.json')

let cache = null
let cacheMtime = 0

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

/** 取配置（带热加载）。 */
export function config() {
  let mtime = 0
  if (existsSync(OVERRIDE_PATH)) mtime = statSync(OVERRIDE_PATH).mtimeMs
  if (cache && mtime === cacheMtime) return cache

  const base = readJson(DEFAULT_PATH)
  let merged = base
  if (existsSync(OVERRIDE_PATH)) {
    merged = deepMerge(base, readJson(OVERRIDE_PATH))
  }
  cache = merged
  cacheMtime = mtime
  return cache
}

/** 取某模块子树。 */
export function moduleConfig(name) {
  return config().modules?.[name] ?? {}
}

function deepMerge(base, over) {
  if (!over || typeof over !== 'object' || Array.isArray(over)) return over ?? base
  const out = structuredClone(base)
  for (const k of Object.keys(over)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue
    if (out[k] && typeof out[k] === 'object' && !Array.isArray(out[k]) && over[k] && typeof over[k] === 'object' && !Array.isArray(over[k])) {
      out[k] = deepMerge(out[k], over[k])
    } else {
      out[k] = over[k]
    }
  }
  return out
}

/** 写入用户覆盖配置（宿主设置页调用）。 */
export function saveOverride(patch) {
  const existing = existsSync(OVERRIDE_PATH) ? readJson(OVERRIDE_PATH) : {}
  const next = deepMerge(existing, patch)
  mkdirSync(dirname(OVERRIDE_PATH), { recursive: true })
  const tmp = OVERRIDE_PATH + '.tmp'
  writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8')
  renameSync(tmp, OVERRIDE_PATH)
  cache = null
}
