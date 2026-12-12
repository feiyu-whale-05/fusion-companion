/**
 * 统一配置加载：默认骨架 + 数据目录下的 config.json 覆盖；按文件修改时间热加载。
 *
 * 常数与上游各插件自己的 config/*.json 对齐；这里只做合并与取值，不改业务公式。
 */
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync, renameSync, copyFileSync, chmodSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { REPO_ROOT, moduleFile } from './paths.js'

const DEFAULT_PATH = join(REPO_ROOT, 'config', 'default.json')
const OVERRIDE_PATH = moduleFile('config', 'config.json')

let cache = null
let cacheMtime = 0

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

/** 用户覆盖配置坏了：留档后从默认值继续，不让所有宿主一起启动失败。 */
function archiveBrokenOverride() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const dest = `${OVERRIDE_PATH}.corrupt-${stamp}`
  try {
    renameSync(OVERRIDE_PATH, dest)
    try { chmodSync(dest, 0o600) } catch { /* 某些文件系统不支持 */ }
    console.warn(`[fusion] config.json 解析失败，已留档到 ${dest}，本次使用默认配置。`)
    return dest
  } catch (err) {
    try {
      copyFileSync(OVERRIDE_PATH, dest)
      try { chmodSync(dest, 0o600) } catch { /* 某些文件系统不支持 */ }
      writeFileSync(OVERRIDE_PATH, '{}\n', { encoding: 'utf8', mode: 0o600 })
      console.warn(`[fusion] config.json 解析失败，已复制到 ${dest}，本次使用默认配置。`)
      return dest
    } catch (copyErr) {
      console.warn(`[fusion] config.json 解析失败且无法留档：${err?.message || err} / ${copyErr?.message || copyErr}`)
      return null
    }
  }
}

/** 取配置（带热加载）。 */
export function config() {
  let mtime = 0
  if (existsSync(OVERRIDE_PATH)) mtime = statSync(OVERRIDE_PATH).mtimeMs
  if (cache && mtime === cacheMtime) return cache

  let base
  try {
    base = readJson(DEFAULT_PATH)
  } catch (err) {
    console.warn(`[fusion] 默认配置读取失败：${err?.message || err}`)
    base = { modules: {}, inject: { maxChars: 600 }, hosts: {}, stateService: {} }
  }
  let over = {}
  if (existsSync(OVERRIDE_PATH)) {
    try {
      over = readJson(OVERRIDE_PATH)
    } catch (err) {
      console.warn(`[fusion] 用户配置读取失败：${err?.message || err}`)
      over = {}
      archiveBrokenOverride()
    }
  }
  let merged
  try {
    merged = deepMerge(base, over)
  } catch (err) {
    console.warn(`[fusion] 配置合并失败，使用默认配置：${err?.message || err}`)
    merged = base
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
  let existing = {}
  if (existsSync(OVERRIDE_PATH)) {
    try { existing = readJson(OVERRIDE_PATH) } catch { existing = {} }
    try { copyFileSync(OVERRIDE_PATH, OVERRIDE_PATH + '.bak'); chmodSync(OVERRIDE_PATH + '.bak', 0o600) } catch { /* 备份失败不阻塞 */ }
  }
  const next = deepMerge(existing, patch)
  mkdirSync(dirname(OVERRIDE_PATH), { recursive: true, mode: 0o700 })
  const tmp = OVERRIDE_PATH + '.tmp'
  writeFileSync(tmp, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 })
  renameSync(tmp, OVERRIDE_PATH)
  try { chmodSync(OVERRIDE_PATH, 0o600) } catch { /* 某些文件系统不支持 */ }
  cache = null
}
