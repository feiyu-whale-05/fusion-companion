/**
 * SnowLuma 端插件入口。
 *
 * SnowLuma 是带 WebUI / MCP 的开源 QQ 运行时（OneBot v11）。本插件：
 *  1. 通过 @snowluma/sdk 注册消息与 MCP 工具
 *  2. 消息与工具调用经 CoreClient 走统一内核 HTTP 服务（同 NapCat standalone --serve）
 *  3. MCP 工具面与 DSH 主端工具表保持同名同义，跨端行为一致
 *
 * 注意：SDK 具体装饰器 / 注册函数以所装 @snowluma/sdk 版本为准；
 * 这里把「内核翻译」留在 CoreClient，宿主侧注册留最小接缝，便于按版本替换。
 */
import { createCoreClient } from './core-client.js'
// 类型仅用于编译期；运行期由 SDK 注入。
import type { SnowLumaPlugin } from './sdk-types.js'

const core = createCoreClient(process.env.FUSION_BRIDGE_URL ?? 'http://127.0.0.1:12742')

export const plugin: SnowLumaPlugin = {
  name: 'fusion-companion',
  setup(sdk) {
    // 入站消息 → 内核
    sdk.onMessage(async (event) => {
      const accepted = await core.acceptInbound({
        sessionId: event.sessionId,
        channel: 'snowluma',
        senderId: event.senderId,
        senderName: event.senderName,
        groupId: event.groupId ?? null,
        text: event.text,
        atMe: event.atMe,
        whisper: !event.groupId,
      })
      // 注入文本可能含身体/记忆私密内容；默认只喂内核，不直接回群。
      // 联调时才显式打开 FUSION_SNOWLUMA_ECHO=1。
      if (accepted.injection && process.env.FUSION_SNOWLUMA_ECHO === '1') {
        await event.reply(accepted.injection)
      }
    })

    // MCP 工具镜像统一工具表；工具名与 DSH 端一致。
    // setup 保持同步：把注册放到 then 里，避免 SDK 不等待 async setup。
    core.listTools()
      .then((tools) => {
        for (const tool of tools) {
          sdk.registerMcpTool({
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters,
            handler: (args: Record<string, unknown>) => core.dispatch(tool.name, args),
          })
        }
      })
      .catch((err: unknown) => {
        console.warn(`[fusion-snowluma] 工具表加载失败：${err instanceof Error ? err.message : String(err)}`)
      })
  },
}

export default plugin
