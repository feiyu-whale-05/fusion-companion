# 故障排查


## B 站直播通道连不上

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| `getDanmuInfo` 返回非 0 | Cookie 过期 / 未登录 / 房间号错误 | 更新 `BILI_COOKIE`；先用浏览器打开直播间确认 `roomId` |
| `Bilibili API -352` | 风控 | 停一会儿，别反复重试；换网络/账号风险自负 |
| `当前 Node 没有全局 WebSocket` | Node <22 | 升到 Node ≥22.19，或在带 WebSocket 的宿主里跑 |
| `--echo` 发送失败 | Cookie 没有 `bili_jct` / 账号被禁言 | 补 `bili_jct`；先只读运行，别在公开大房间测试 |
| 弹幕收到但不回 | 默认只读 / 没命中关键词 | 加关键词或 `--echo`；限流会跳过过频触发 |

## 插件装了，但工具/注入没出现

1. **重启宿主**：DSH 的 bundle/面板要重启一次；AstrBot 重载插件。
2. **确认路径**：`hosts/dsh/index.js` 用 `../../core/...` 相对路径。安装脚本如果把 `hosts/dsh` 单独复制到
   `plugins/fusion-companion`，`../../core` 会解析不到。优先把插件页指到**完整仓库的** `hosts/dsh/`，
   或按 `core/`、`config/`、`hosts/` 的相对布局打包。
3. **看角色**：`config.stateService.role` 是 `local` 还是 `client`；client 模式下工具会走远端，
   服务没起来时工具会报错而不是写本地。
4. **看日志**：DSH 启动日志里搜 `fusion`；client 模式连不上会打 `[fusion] state service 未连上`。

## 状态服务连不上

```bash
curl -s http://127.0.0.1:12742/v1/health
```

- `connection refused`：服务没起、host/port 不对、防火墙/VPN 没通。
- 服务端只监听 `--host` 指定的地址；填 `10.8.0.1` 时客户端必须走 VPN 到那个地址。
- `--host 0.0.0.0` 会监听所有网卡，**必须**配 token + CIDR，且前面要有防火墙。
- 服务端和客户端不在同一台机器时，`client.serverUrl` 填 VPN 地址，不要填 `127.0.0.1`。
- `--port` 是状态服务端口，不是 WireGuard 的 `ListenPort`。

## 401 / 403

| 返回 | 原因 | 处理 |
|---|---|---|
| `401 unauthorized` | 没带 token / token 不对 / 服务端没配 token | 两端设同一个 `FUSION_STATE_TOKEN`；`auth.mode=bearer` |
| `403 network-not-allowed` | 来源不在 `allowCidrs`，或非回环 + `auth.mode=none` | 加 `--allow 10.8.0.0/24`；非回环必须 bearer |
| `403 proxy-not-trusted` | 请求带了 `X-Forwarded-For`/`X-Real-IP`，但没开 `trustProxy` | Tunnel/反代场景加 `--trust-proxy`，并同时启用 bearer |
| `403 origin-not-allowed` | 浏览器跨站 Origin / Sec-Fetch-Site | 用服务端客户端；或把可信 Origin 加进 `allowedOrigins` |
| `415 json-content-type-required` | POST 没带 `application/json` | 客户端补 `Content-Type: application/json` |
| 启动即退出 | 非回环但没 token/CIDR | 加 `--token-env FUSION_STATE_TOKEN` 和 `--allow` |

VPN 只提供网络隔离，**不代替 token**。

## 409 revision-conflict

客户端带的 `baseRev` 落后于服务端。处理：

1. `GET /v1/state` 拉最新快照；
2. 用新 `rev` 重放未提交事件；
3. 不要盲目重试同一个 `baseRev`。

工具调用（DSH/iOS）一般不带 `baseRev`；批量事件/离线队列才需要。
批量请求的 `baseRev` 只在整批开始前校验：不匹配会整批 409，不会出现“前半批已落账”。
如果响应里出现 `gap: true`，说明 `since` 早于服务端保留的 2000 条历史；
直接用响应里的完整 `state` 对齐，不要拿 `events` 当完整增量。

## 重复事件 / rev 不涨

同一 `eventId` 会被服务端判为重复，返回 `duplicate: true` 且不涨 `rev`。这是幂等，不是故障。
需要真正再记一次时换新的 `eventId`。

## iOS 后台不同步

iOS 后台不允许长连接。client 模式只保证前台拉取/提交；后台挂起期间状态不会更新，
回到前台后下一次轮询/工具调用才补上。离线队列已持久化到 `state-client/<device>.queue.json`，重启后仍保留；但只在 App 前台时 flush。

## AstrBot / SnowLuma 连不上远端

- 它们优先走 `/v1/events`（eventId 幂等）；`FUSION_BRIDGE_URL` 指到 `http://10.8.0.1:12742`。
- 远端需要 token 时，设置 `FUSION_STATE_TOKEN`（桥接会自动带 Bearer）。
- 旧 `/api/fusion/*` 端点仍保留；但新代码不要在旧端点上做多端并发写。

## 校验失败

改了任何源码后：

```bash
bash scripts/build-sums.sh
sha256sum -c scripts/SHA256SUMS.txt
```

`build-sums.sh` 会排除 `.git/`；如果输出里出现 `.git/... FAILED`，说明用了旧脚本/旧清单。
CI 也会跑这一步。

## 状态文件坏了

- 每个 JSON 旁边有 `.bak` / `.bak2`；解析失败会留 `corrupt-<时间>`。
- 先停宿主，把 `.bak` 复制回原名，再启动。
- 不要直接删整个 `$FUSION_HOME`，除非确认不需要历史；记忆账本是 append-only。

## Python 桥接语法检查

```bash
python3 -m py_compile hosts/astrbot/bridge.py
```

AstrBot 端依赖 Python 3；桥接不可达时会降级到本地心情模块。

## 不要做的事

- 不要把 `12742` 直接暴露公网；
- 不要在 Issue 里贴 token、内网 IP、聊天原文、角色卡或状态 JSON 全文；
- 不要把 `config.json`、`state/`、`*.bak` 提交到仓库。
