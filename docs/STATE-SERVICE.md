# fusion-state：跨端共享状态服务（P0）

## 1. 它解决什么

默认情况下，每个宿主在自己的数据目录里读写 JSON：桌面 DSH、手机 iOS、AstrBot 各有一份“她”。
`fusion-state` 把内核放到一个独立进程里，作为**唯一写入口**：

```
DSH 桌面 ─┐
iOS      ─┤   用户自建 VPN / 局域网 / Tunnel
AstrBot  ─┼──────────────►  fusion-state（唯一写入口）
SnowLuma ─┘                 10.8.0.1:12742
                                  │
                                  ├─ $FUSION_HOME/<module>/*.json   状态本体
                                  └─ $FUSION_HOME/state-service/    事件日志 + rev
```

它**不实现 VPN**，也不做 NAT 穿透、密钥管理、云账号或中继。只认一个可达的 `host:port` 和 token。
WireGuard、Tailscale、ZeroTier、路由器 VPN、Cloudflare Tunnel 都行。

## 2. 角色

`config.stateService.role`：

| 值 | 谁用 | 行为 |
|---|---|---|
| `local` | 默认 | 进程内 `FusionContext`，本地 JSON，不连远端 |
| `server` | 常开机器上的 `scripts/state-service.mjs` | 起 HTTP 服务，接受事件、落账、广播 |
| `client` | DSH / iOS / AstrBot / SnowLuma | 工具、入站、心情判定发到远端；本地留缓存与离线队列 |

DSH 主端和 iOS 端已经接了 `client` 模式；AstrBot / SnowLuma 也切到 `/v1/events`（带 eventId）。旧 `/api/fusion/*` 端点仍保留，供旧桥接兼容。

## 3. 启动服务

```bash
# 本机（只给同一台机器的客户端用）
node scripts/state-service.mjs

# VPN 内网：只监听 WireGuard 接口，只放行 10.8.0.0/24
FUSION_STATE_TOKEN='a-long-random-token' \
  node scripts/state-service.mjs \
  --host 10.8.0.1 --port 12742 --allow 10.8.0.0/24

# Tailscale
FUSION_STATE_TOKEN='...' \
  node scripts/state-service.mjs --host 100.x.y.z --port 12742 --allow 100.64.0.0/10

# 本机 + Cloudflare Tunnel / 反向代理（不开入站端口）
FUSION_STATE_TOKEN='...' node scripts/state-service.mjs --host 127.0.0.1 --port 12742 --trust-proxy
```

参数：

| 参数 | 说明 |
|---|---|
| `--host` | 监听地址；默认 `config.stateService.listen.host` |
| `--port` | 默认 `12742` |
| `--allow` | 允许来源 CIDR，逗号分隔；非回环地址必填 |
| `--token` | 开发用直接给 bearer token；生产建议 `FUSION_STATE_TOKEN` |
| `--data-dir` | 数据根目录，设置 `FUSION_HOME` |
| `--tls-cert` / `--tls-key` | 启用 HTTPS；也可以交给 Caddy/nginx 终止 TLS |
| `--insecure` | 非回环 + `auth.mode=none` 时允许匿名访问（仍受 `--allow` 限制）；仅限完全隔离的 VPN 内网 |

非回环地址如果没有 token 或没有 `--allow`，脚本会拒绝启动。
`FUSION_STATE_TOKEN` 非空时 CLI 会自动切到 bearer（`--insecure` 除外），所以文档里的 `FUSION_STATE_TOKEN=… node …` 示例不会静默无鉴权。

`--port` 是**状态服务**的端口（默认 `12742`），不是 WireGuard/Tailscale 自己的端口；
VPN 的 `ListenPort`（如 `51820`）在 VPN 配置里，本项目不读取也不修改。

## 4. 客户端配置

### DSH 桌面

```json
{
  "stateService": {
    "role": "client",
    "client": {
      "serverUrl": "http://10.8.0.1:12742",
      "token": "",
      "deviceId": "dsh-desktop",
      "timeoutMs": 5000,
      "offlineQueue": true
    }
  }
}
```

token 建议放环境变量 `FUSION_STATE_TOKEN`（`auth.tokenEnv` 可改），不要写进仓库。
`serverUrl` 可以写完整 URL，也可以只写 `10.8.0.1:12742`（自动补 `http://`）。
重启 DSH 后，`body_*` / `memory_*` / `mood_*` 工具会发到远端；系统提示注入读本地缓存，断网时仍可用上一次快照。

覆盖文件位置：DSH 是 `$DSH_HOME/fusion/config/config.json`（设了 `FUSION_HOME` 则为 `$FUSION_HOME/config/config.json`）。

### iOS（Fish Pocket）

同一段配置写进 iOS 侧数据目录的 `config/config.json`，`role` 改 `client`，`deviceId` 改 `ios`。
iOS 的数据根是 `$DSH_IOS_DATA/fusion`；覆盖文件为 `$DSH_IOS_DATA/fusion/config/config.json`。
iOS 不保持长连接：挂载时拉一次，之后低频轮询；后台挂起期间不同步，回到前台继续。

### AstrBot / SnowLuma

把 `FUSION_BRIDGE_URL` / `baseUrl` 指到 `http://10.8.0.1:12742`，并把 `FUSION_STATE_TOKEN` 设成服务端同一个 token。
两端的桥接已自动带 `Authorization: Bearer ...`，优先走 `/v1/events`（eventId 幂等）和 `/v1/tools`；
旧 `/api/fusion/*` 端点仍保留，供旧版本兼容。

## 5. 协议

### 统一端点

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/v1/health` | 健康检查，不需要 token |
| GET | `/v1/state?since=<rev>` | 快照 + 注入行 + 工具名 + 增量事件；历史不足时带 `gap: true` |
| GET | `/v1/tools` | 工具表（name/description/parameters） |
| POST | `/v1/events` | 批量提交事件，带 `eventId`、`baseRev` |
| GET | `/v1/stream` | SSE 增量推送 |
| POST | `/v1/tools/:name` | 工具调用（`{args,eventId,baseRev}`） |

事件类型：

```
body.event / body.touch / body.distance / body.dim / body.feel / body.reset
memory.remember / memory.narrate / memory.transform
mood.judge / mood.feel / mood.thought
reach.schedule / channel.inbound / tool
```

### 版本与幂等

- 每次成功 apply，`rev` +1，写入 `events.jsonl` 并 fsync。
- 同一 `eventId` 重复提交返回 `duplicate: true`，不重复改状态。
- 请求带 `baseRev` 且落后时返回 `409 revision-conflict` + 当前 `rev`；客户端应拉 `/v1/state` 后重放。
- 记忆是 append-only 事件，天然可合并；身体/心情目前是服务端权威，按到达顺序 apply（P0 不做字段级 CRDT）。
- 批量 `baseRev` 只在整批开始前校验一次；不匹配直接 409，不会出现“前半批已落账、后半批冲突”的半批。
- `/v1/state?since=` 的增量历史只保留最近 2000 条；更早的 `since` 返回 `gap: true`、`events: []` 和 `oldestAvailableRev`，客户端应直接用响应里的完整 `state` 重新对齐。

### 离线

- `StateClient` 在工具/事件网络失败时把事件放进本地队列；轮询恢复后 `flush()`。
- 工具调用如果离线，会明确报错而不是假装成功；只有事件会排队。
- iOS 的离线队列持久化到与缓存同目录的 `*.queue.json`（如 `state-client/dsh-default.queue.json`）；重启/断网后继续保留，`init` 或轮询恢复时自动 flush。

## 6. VPN / 网络示例

### WireGuard

服务端 `wg0`：`10.8.0.1/24`。

```bash
FUSION_STATE_TOKEN='...' node scripts/state-service.mjs --host 10.8.0.1 --allow 10.8.0.0/24
```

客户端 `serverUrl`：`http://10.8.0.1:12742`。WireGuard 自己的 `ListenPort`（如 `51820`）在 VPN 配置里，本项目不碰。

### Tailscale

服务端用 Tailscale IP 或 `0.0.0.0` + 只放行 tailnet CIDR：

```bash
FUSION_STATE_TOKEN='...' node scripts/state-service.mjs --host 100.x.y.z --allow 100.64.0.0/10
```

客户端填 MagicDNS 名或 `100.x.y.z`。

### Cloudflare Tunnel

服务端仍听 `127.0.0.1:12742`，并显式加 `--trust-proxy`；Tunnel 把 `https://fusion.example.com` 映射过来。
客户端填 `https://fusion.example.com`，由 Tunnel/反代负责 TLS。**不要**把 12742 直接暴露公网。
`--trust-proxy` 必须与 bearer token 一起用；没有 token 时服务会拒绝启动，避免把回环连接误判成本机。

## 7. 安全边界

- 默认只监听 `127.0.0.1`，默认 `auth.mode=none` 只允许回环。
- 默认不信任 `X-Forwarded-For` / `X-Real-IP`：带了代理头但未开 `--trust-proxy` 的请求直接 403。
- POST 只接受 `Content-Type: application/json`，跨站 `Origin`/`Sec-Fetch-Site` 会被拒；这是 CSRF 的最低门槛。
- 非回环：必须 `auth.mode=bearer` + `allowCidrs`，否则拒绝启动。
- `--insecure` 是显式例外：它把 `allowAnonymous` 打开，只应在完全隔离的 VPN 内网临时使用；不能把它当默认部署方式。
- token 只存哈希对比；`tokensFile` 支持 `{ "sha256hex": "deviceId" }` 或 `{ "tokens": [{ "token": "...", "deviceId": "..." }] }`。
- VPN 只提供网络隔离，不是身份认证；token 仍然要开。
- 建议 TLS（内置 `--tls-cert/key` 或 Caddy/nginx），尤其是跨公网/Tunnel。
- 服务只监听业务端口；不要把它和 NapCat/QQ 的网关混在一个暴露面。

## 8. 当前限制（P0）

- 事件日志目前负责审计/幂等/rev，**不是完整 WAL**；状态本体仍由服务端门面写 JSON。崩溃在“状态已写、事件未写”的窄窗口里可能少一条 rev，P1 再做快照 + 重放。
- 没有字段级 CRDT；并发写靠单写者和 `baseRev` 409，不做自动合并。
- 主动触达（reach）仍按宿主机本地逻辑跑；client 模式暂不把“该开口了”广播到指定设备。
- AstrBot / SnowLuma 已切 `/v1/events`（eventId / rev），但还没有用 `baseRev` 做 409 重放；并发冲突保护弱于 DSH/iOS。
- iOS 后台不保持连接；离线期间的事件只保证前台补推。
- 没有账号体系、设备注册、端到端加密；这些不在本项目范围。

## 9. 测试

```bash
node --test test/state-service.test.mjs
node --test test/event-store.test.mjs
node --test test/hosts-client.test.mjs
python3 -m unittest discover -s test -p 'astrbot_bridge_test.py'
```

覆盖：健康检查、401、跨客户端读写、eventId 幂等、baseRev 409/整批拒绝、身体工具落账、RemoteFusion 包装、重启后 rev/状态恢复、离线队列持久化；以及尾部半条修复、历史 gap、DSH/iOS client 模式、AstrBot 桥接的 eventId 与返回解析。
