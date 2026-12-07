#!/usr/bin/env node
/**
 * 安装后 import 冒烟：验证目标目录里的入口能在干净 Node 进程里加载。
 * 用法：node scripts/check-install.mjs /path/to/hosts/dsh/index.js
 */
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const target = process.argv[2]
if (!target) {
  console.error('usage: node scripts/check-install.mjs <entry.js>')
  process.exit(2)
}
try {
  const url = pathToFileURL(resolve(target)).href
  const mod = await import(url)
  console.log(`[check-install] import ok: ${target} (${Object.keys(mod).join(', ') || 'no exports'})`)
} catch (err) {
  console.error(`[check-install] import failed: ${target}`)
  console.error(err?.stack || err)
  process.exit(1)
}
