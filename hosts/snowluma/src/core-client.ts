/**
 * 内核 HTTP 客户端：SnowLuma 插件 ↔ 统一内核服务。
 *
 * 统一协议（推荐）：
 *   GET  /v1/state
 *   GET  /v1/tools
 *   POST /v1/events                批量事件（eventId 幂等）
 *   POST /v1/tools/:name           工具调用（{args}）
 *
 * 兼容端点 /api/fusion/* 仍由服务端保留，但本客户端优先走 /v1。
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

interface EventResponse {
  ok: boolean
  rev: number
  results?: Array<{ result?: Record<string, unknown> | null }>
  injection?: string
  state?: Record<string, unknown>
}

function newEventId(): string {
  const c = globalThis as unknown as { crypto?: { randomUUID?: () => string } }
  if (c.crypto?.randomUUID) return c.crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export class CoreClient {
  baseUrl: string
  token: string

  constructor(baseUrl: string, token: string = process.env.FUSION_STATE_TOKEN ?? '') {
    this.baseUrl = baseUrl.replace(/\/$/, '')
    this.token = token
  }

  private async call<T>(path: string, init?: RequestInit): Promise<T> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (this.token) headers.Authorization = `Bearer ${this.token}`
    const res = await fetch(this.baseUrl + path, {
      ...init,
      headers: { ...headers, ...(init?.headers as Record<string, string> | undefined) },
    })
    if (!res.ok) throw new Error(`core http ${res.status}`)
    return (await res.json()) as T
  }

  private submitEvent(type: string, payload: unknown): Promise<EventResponse> {
    return this.call<EventResponse>('/v1/events', {
      method: 'POST',
      body: JSON.stringify({
        events: [{
          id: newEventId(),
          type,
          payload,
          deviceId: 'snowluma',
          at: Date.now(),
        }],
      }),
    })
  }

  async acceptInbound(msg: InboundMessage): Promise<{ accepted: boolean; injection: string; mood?: unknown }> {
    const res = await this.submitEvent('channel.inbound', msg)
    const result = res.results?.[0]?.result ?? {}
    return {
      accepted: Boolean((result as { accepted?: boolean }).accepted),
      injection: res.injection ?? '',
      mood: (res.state as { mood?: unknown } | undefined)?.mood,
    }
  }

  async applyJudge(judge: Record<string, unknown>) {
    const res = await this.submitEvent('mood.judge', judge)
    return res.results?.[0]?.result ?? null
  }

  async scheduleReach(item: Record<string, unknown>) {
    const res = await this.submitEvent('reach.schedule', item)
    return res.results?.[0]?.result ?? null
  }

  listTools(): Promise<ToolDef[]> {
    return this.call<ToolDef[]>('/v1/tools')
  }

  async dispatch(name: string, args: Record<string, unknown>) {
    const res = await this.call<{ result?: unknown }>(`/v1/tools/${encodeURIComponent(name)}`, {
      method: 'POST',
      body: JSON.stringify({ args }),
    })
    return res.result
  }

  async snapshot(): Promise<Record<string, unknown>> {
    const res = await this.call<{ state?: Record<string, unknown> }>('/v1/state')
    return res.state ?? {}
  }
}

export function createCoreClient(baseUrl: string, token?: string) {
  return new CoreClient(baseUrl, token)
}
