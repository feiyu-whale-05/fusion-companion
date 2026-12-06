# 架构说明

## 1. 分层

```
┌──────────────────────────────────────────────────────────┐
│ 宿主适配器 hosts/                                          │
│  DSH(Cordis) · AstrBot(Star/Python) · NapCat(OneBot WS)   │
│  · SnowLuma(TS SDK/MCP)                                    │
│  职责：宿主体系 ↔ 内核翻译；不写业务公式                     │
├──────────────────────────────────────────────────────────┤
│  门面层 core/*/facade.js                                   │
│  BodyFacade · MemoryFacade · MoodFacade · PersonaFacade    │
│  AppearanceFacade · VoiceFacade · ReachFacade · ChannelF.  │
│  职责：统一读状态 → 注入行；统一事件入口；注册统一工具      │
├──────────────────────────────────────────────────────────┤
│  内核公共件 core/common/                                   │
│  paths 目录 · store JSON 存档备份 · clock 时间补推          │
│  bus 事件总线 · events 统一事件模型 · config 配置热加载     │
├──────────────────────────────────────────────────────────┤
│  上游引擎 vendor/                                          │
│  迁入的纯内核源码（ledger / evolving / soma / zones / …）  │
└──────────────────────────────────────────────────────────┘
```

## 2. 为什么以 DSH 为中心

- 12 个上游里 10 个本就是 DSH Cordis bundle，插件契约一致：`inject` 服务声明、`apply(ctx)` 挂载、`tools.register`、`systemPrompt.context`、`webServer.register`、`agent/*` 事件。
- DSH 端直接挂统一工具表与注入分段；其它宿主通过内核 HTTP 服务或本地降级模块接入，工具名与行为与 DSH 端对齐。
- 内核代码不 import 任何 DSH 符号：`core/` 可以被 AstrBot / NapCat / SnowLuma 捡走复用（沿用 shihai 拆核纪律：反向 import 归零）。

## 3. 事件总线与身心互绑

总线事件名（宿主适配器把自己的事件翻译成这些名字）：

| 事件 | 方向 | 说明 |
| --- | --- | --- |
| `body:event` | 身 → 心/记 | 身体秒级事件，只读抄给心情与记忆 |
| `mood:event` | 心 → 身 | 情绪现行让身体「心头一动」（执受反射弧） |
| `memory:event` | 记 → 心/身 | 旧账翻起 / 转识成智，递给心情与身体 |
| `reach:schedule` / `reach:deliver` | 主动触达 | 留话到点递回会话 |
| `channel:inbound` / `channel:outbound` | 通道 | 入站翻译后分发；出站经适配器发出 |

跨模块接线在 `core/context.js#_wireCrossModule`：
- 心情事件 → 身体情绪印记；
- 新记忆入账 → 心情记一笔踏实。

## 4. 注入合成

`FusionContext.composeInjection()` 按 `config.inject.*Order` 排序分段：角色 → 身体 → 记忆 → 心情。
- 注入走 `systemPrompt.context`（或消息末尾注记），**不改 system prompt 本身**，保前缀缓存。
- 每段空着就不出行；总长度截断到 `inject.maxChars`。
- 心情「一次变化只说一次」：同一份判定进过历史就不重复念；置信度低于门槛只记后台不进嘴。

## 5. 工具面

统一工具表（`core/tools/registry.js`）跨端同名同义：

| 工具 | 门面 | 作用 |
| --- | --- | --- |
| `body_sense` / `body_touch` / `body_distance` / `body_dim` / `body_feel` / `body_reset` | body | 读身体 / 碰一处 / 距离事件 / 改八维 / 记情绪现行 / 重置 |
| `memory_remember` / `memory_recall` / `memory_narrate` / `memory_transform` / `memory_list` | memory | 入账 / 翻账 / 思量 / 转识成智 / 列表 |
| `mood_check` / `mood_feel` / `mood_thought` | mood | 读心情 / 记情绪 / 攒念头 |

DSH 端包成 `ctx.tools.register`；SnowLuma 端注册成 MCP 工具；AstrBot/NapCat 经 HTTP 调度。

## 6. 状态持久化与补推

- 账本/状态落在 `$FUSION_HOME/<module>/`（未设则 `$DSH_HOME/fusion/`，再退 `~/.fusion`）。
- JSON 存档写前留 `.bak` / `.bak2`；坏值迁移补默认、逐字段夹范围；解析失败留档 `corrupt-*` 再起空白；新 schema 只读不覆盖。
- 不挂定时器：谁读谁写时按时间差一次性补衰减；离线超过上限（默认 24h）的部分不再补。
- 记忆账本 append-only：旧条不删，转智后盖「已转化」旗指路；分量只在写入时给，淡出靠半衰期。

## 7. 大体积自包含包的处理

dsh-her、dsh-pet、dsh-nexttavern、dsh-body 素材/前端体量大、自包含，不内嵌进内核：
- 内核保留共享状态与事件联动（工作档位、待办、睡觉、碎碎念、主动开口、夜间免打扰）；
- 完整素材与渲染由各自上游包在宿主端挂载（DSH 走 cordis patch 一并装载）；
- 集成接缝在对应门面与 `upstream/manifest.json` 记录。

## 8. 降级纪律

任何外部依赖（模型判定、TTS/STT、外部记忆服务、通道网关）失败只降级、不抛错：
- 内核门面加载 vendor 失败 → 内置最小状态兜底；
- AstrBot 桥接不可达 → 本地 Python 心情模块；
- 语音服务缺失 → 纯文本；
- 通道未配置 → 内核照常自洽运转，不出站。

## 9. 跨端状态服务（P0）

```
宿主（DSH / iOS / AstrBot / SnowLuma）
        │  HTTP + Bearer（VPN / Tunnel 由用户提供）
        ▼
fusion-state（scripts/state-service.mjs）
        │
        ├─ core/state/service.mjs   HTTP 路由 / 鉴权 / rev / 幂等
        ├─ core/state/store.mjs     events.jsonl + meta.json
        └─ core/state/client.mjs    客户端缓存 / 离线队列 / RemoteFusion
```

- `role=local`：宿主进程内 `FusionContext`，行为与之前一致。
- `role=client`：工具、入站、心情判定走远端；注入读本地缓存，断网保留上次快照。
- `role=server`：独立进程持有唯一写入口；事件落 `events.jsonl`，状态仍由门面写 `$FUSION_HOME`。
- 协议：`/v1/state`、`/v1/tools`、`/v1/events`、`/v1/stream`；`eventId` 幂等，`baseRev` 冲突返回 409。
- 旧 `/api/fusion/*` 保留，AstrBot / SnowLuma / NapCat 可把 `baseUrl` 直接指过来。

它不实现 VPN、NAT 穿透或账号体系；只监听配置的 `host:port`，安全由 token + CIDR + 可选 TLS 负责。
详细部署与限制见 [STATE-SERVICE.md](STATE-SERVICE.md)。
