/**
 * 统一数据目录解析。
 *
 * 所有模块的账本/状态/配置都落在同一个根目录下，按模块分文件夹：
 *
 *   $FUSION_HOME/                 环境变量优先；否则沿用 DSH 主目录；再退回 ~/.fusion
 *     body/      身体（soma 感官 / zones 十二格 / organs 器官 / feel 体感）
 *     memory/    账本 / 演化记忆 / 记忆宫殿 / 外部记忆服务缓存
 *     mood/      心情判断 / 心境与念头
 *     persona/   角色卡 / 称呼 / 音色
 *     reach/     主动开口与唤醒池
 *     channel/   OneBot 通道会话缓存
 *     appearance/桌宠 / 桌面娘素材状态
 *
 * 各宿主（DSH / AstrBot / NapCat / SnowLuma）通过环境变量或配置把根目录指到自己
 * 的数据区；内核代码不硬编码任何用户机器路径。
 */
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))

/** 仓库根目录（core/common 上溯三层）。 */
export const REPO_ROOT = join(HERE, '..', '..')

/** 解析数据根目录。 */
export function dataRoot() {
  if (process.env.FUSION_HOME) return process.env.FUSION_HOME
  // iOS（Fish Pocket）引擎把 App 共享数据目录放在 DSH_IOS_DATA；内核数据落其下 fusion/。
  const iosData = process.env.DSH_IOS_DATA
  if (iosData) return join(iosData, 'fusion')
  const dshHome = process.env.DSH_HOME
  if (dshHome) return join(dshHome, 'fusion')
  return join(homedir(), '.fusion')
}

/** 某模块的数据目录，不存在则不创建（写盘时再建）。 */
export function moduleDir(module) {
  return join(dataRoot(), module)
}

/** 某模块下的文件完整路径。 */
export function moduleFile(module, file) {
  return join(moduleDir(module), file)
}
