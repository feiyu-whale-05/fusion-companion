/**
 * iOS 原生能力可选接缝。
 *
 * Fish Pocket 的本机能力由 `dsh_ios_native` addon 提供（process._linkedBinding），
 * 第三方插件够得到但不被承诺；这里只做**可选探测**：addon 缺席或调用失败一律静默降级，
 * 绝不因为原生能力不可用而阻塞内核链路。
 *
 * 目前接缝只留两个钩子位：
 *   - notify(title, body)  本机通知（主动触达递话时可选）
 *   - speak(text)          本机朗读（走 App 自己的语音通道，引擎不造音频）
 *
 * 具体 addon 协议以所装 Fish Pocket 版本的 native/ios-native 为准；
 * 未链接 addon 时 `optionalNative()` 返回空对象。
 */

let cached
let checked = false

function binding() {
  if (checked) return cached
  checked = true
  try {
    cached = process._linkedBinding?.('dsh_ios_native') ?? null
  } catch {
    cached = null
  }
  return cached
}

export function optionalNative(ctx) {
  const addon = binding()
  if (!addon) return {}

  return {
    attach(fusion) {
      // 主动触达递话时尝试本机通知；失败只记日志，不外抛。
      fusion.bus?.on('reach:deliver', (item) => {
        try {
          addon.notify?.('融合套件', item.text)
        } catch (err) {
          ctx?.logger?.warn?.(`[fusion-ios] notify 降级：${err?.message ?? err}`)
        }
      })
    },
    notify(title, body) {
      try { addon.notify?.(title, body) } catch { /* noop */ }
    },
    speak(text) {
      try { addon.speak?.(text) } catch { /* noop */ }
    },
  }
}
