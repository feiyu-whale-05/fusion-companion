/**
 * SDK 类型占位：实际类型随所装 @snowluma/sdk 版本对齐。
 * 这里只描述本插件用到的最小表面，避免在没有 SDK 的环境里硬依赖类型包。
 */
export interface InboundEvent {
  sessionId: string
  senderId: string
  senderName: string
  groupId?: string
  text: string
  atMe: boolean
  reply(text: string): Promise<void>
}

export interface McpTool {
  name: string
  description: string
  parameters: Record<string, unknown>
  handler(args: Record<string, unknown>): unknown
}

export interface SdkSurface {
  onMessage(handler: (event: InboundEvent) => Promise<void>): void
  registerMcpTool(tool: McpTool): void
}

export interface SnowLumaPlugin {
  name: string
  setup(sdk: SdkSurface): void
}
