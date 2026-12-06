/**
 * 内核 HTTP 客户端：SnowLuma 插件 ↔ 统一内核服务。
 * 与 AstrBot bridge.py 对齐同一组端点：
 *   GET  /api/fusion/state
 *   POST /api/fusion/inbound
 *   POST /api/fusion/mood/judge
 *   POST /api/fusion/reach
 *   POST /api/fusion/tools/:name   （工具调度）
 */
export interface InboundMessage {
  sessionId: string
  channel: string
  senderId: string
  senderName?: string
  groupId?: string | null
  text: string
  atMe: boolean
  whisper: boolean
}

export interface ToolDef {
  name: string
  description: string
  parameters: Record<string, unknown>
}

export class CoreClient {
  constructor(private baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/$/, '')
  }

  private async call<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(this.baseUrl + path, {
      headers: { 'Content-Type': 'application/json' },
      ...init,
    })
    if (!res.ok) throw new Error(`core http ${res.status}`)
    return (await res.json()) as T
  }

  acceptInbound(msg: InboundMessage) {
    return this.call<{ accepted: boolean; injection: string; mood: unknown }>('/api/fusion/inbound', {
      method: 'POST',
      body: JSON.stringify(msg),
    })
  }

  applyJudge(judge: Record<string, unknown>) {
    return this.call('/api/fusion/mood/judge', { method: 'POST', body: JSON.stringify(judge) })
  }

  scheduleReach(item: Record<string, unknown>) {
    return this.call('/api/fusion/reach', { method: 'POST', body: JSON.stringify(item) })
  }

  listTools(): Promise<ToolDef[]> {
    return this.call<ToolDef[]>('/api/fusion/tools')
  }

  dispatch(name: string, args: Record<string, unknown>) {
    return this.call(`/api/fusion/tools/${encodeURIComponent(name)}`, {
      method: 'POST',
      body: JSON.stringify(args),
    })
  }

  snapshot() {
    return this.call<Record<string, unknown>>('/api/fusion/state')
  }
}

export function createCoreClient(baseUrl: string) {
  return new CoreClient(baseUrl)
}
