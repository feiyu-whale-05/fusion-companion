# 配置参考

## 文件与合并顺序

```
config/default.json                 仓库默认骨架，不要在这里写个人值
$FUSION_HOME/config/config.json     用户覆盖（DSH：$DSH_HOME/fusion/config/config.json）
```

`config()` 按「默认 → 用户覆盖」深合并，并按文件 mtime 热加载；改完不一定需要重启（宿主是否重新读取取决于它何时调用 `config()`）。
状态服务角色、端口、token 等字段见 [STATE-SERVICE.md](STATE-SERVICE.md)。

## 顶层

| 键 | 作用 |
|---|---|
| `schemaVersion` | 配置结构版本 |
| `modules` | 八域与子模块开关/常数 |
| `inject` | 系统提示注入分段顺序与总长度 |
| `hosts` | 各宿主的 API 前缀/桥接地址 |
| `stateService` | 跨端状态服务（local / server / client） |

## modules

| 模块 | 关键子项 | 说明 |
|---|---|---|
| `body` | `soma` / `zones` / `organs` / `feel` | 身体四引擎；`zones.nightMultiplier`、`touchDampen`、`soma.offlineCatchupHours` |
| `memory` | `ledger` / `evolving` / `palace` / `externalService` | 账本激活度权重、证据策略、记忆宫殿、memory-brain HTTP |
| `mood` | `modelJudge` / `heart` | 模型判心情的置信门槛、一次只说一次；高亲密/群友模式开关 |
| `persona` | `defaultName` / `pronouns` / `voice` | 角色名、代词、语音 provider/voiceId |
| `appearance` | `pet` / `her` | 桌宠/桌面娘开关；多开、夜间免打扰 |
| `voice` | `ttsProvider` / `sttProvider` | 语音抽象；缺服务时降级为文本 |
| `reach` | `maxPerDay` / `quietHours` / `sharedWakePool` | 主动触达上限、静默窗、唤醒池 |
| `channel` | `adapter` / `onebot` / `bilibili` | OneBot 地址、白名单、群 @ 策略、补回；B 站直播间号/Cookie 环境变量/关键词/限流 |

## inject

| 键 | 默认 | 说明 |
|---|---|---|
| `personaOrder` | 10340 | 角色段顺序 |
| `bodyOrder` | 10310 | 身体段顺序 |
| `memoryOrder` | 10320 | 记忆段顺序 |
| `moodOrder` | 10330 | 心情段顺序 |
| `maxChars` | 600 | 注入总长度上限 |
| `backgroundNote` | `（背景，别念出来）` | 头行备注 |

注入走 `systemPrompt.context`（或消息末尾注记），不改 system prompt 本身，保前缀缓存。
同一段为空时不出行；模型判定置信度低的只记后台，不进嘴。

## hosts

| 键 | 说明 |
|---|---|
| `dsh.apiPrefix` | DSH Web 路由前缀，默认 `/api/fusion` |
| `astrbot.bridgeUrl` | AstrBot 桥接地址，默认 `http://127.0.0.1:12742` |
| `astrbot.localHeart` | 桥接不可达时是否用本地 Python 心情模块 |
| `napcat.standalone` | 是否独立进程 |
| `snowluma.sdk` | SDK 包名 |
| `ios.apiPrefix` | iOS 路由前缀，默认 `/api/fusion-ios` |
| `ios.channelOutbound` | iOS 通道出站默认关 |
| `ios.nativeBridge` | 是否探测原生 addon |

## stateService

```json
{
  "role": "local",
  "listen": { "host": "127.0.0.1", "port": 12742 },
  "allowCidrs": [],
  "auth": { "mode": "none", "tokenEnv": "FUSION_STATE_TOKEN" },
  "tls": { "enabled": false, "cert": "", "key": "" },
  "client": { "serverUrl": "http://127.0.0.1:12742", "token": "", "deviceId": "", "offlineQueue": true }
}
```

| 字段 | 说明 |
|---|---|
| `role` | `local`（默认）/ `server`（独立服务）/ `client`（连远端） |
| `listen.host` | 只监听这个地址；VPN 填接口 IP，不要随便 `0.0.0.0` |
| `listen.port` | 状态服务端口，默认 12742；不是 VPN 的 ListenPort |
| `allowCidrs` | 允许来源；非回环地址必填 |
| `auth.mode` | `none` 只允许回环（除非 `allowAnonymous`）；非回环必须 `bearer` |
| `auth.tokenEnv` | token 环境变量名；也可用 `tokensFile` |
| `auth.allowAnonymous` | `--insecure` 打开；只应在隔离 VPN 内网临时用 |
| `tls` | 内置 HTTPS；也可交给反代 |
| `trustProxy` | 默认 false；Tunnel/反代场景显式开，且必须 bearer |
| `allowedOrigins` | 允许的浏览器 Origin；默认空（同源仍放行） |
| `client.serverUrl` | 可写完整 URL 或 `host:port` |
| `client.deviceId` | 每台设备唯一 |
| `client.offlineQueue` | 网络失败时事件是否排队 |

## 安全注意

- token、`config.json`、`state/`、`.env` 不要提交。
- `config/default.json` 只放默认值；个人地址/密钥放覆盖文件或环境变量。
- 改端口后同时改客户端 `serverUrl` 和防火墙/VPN 放行规则。
- 详细部署与限制见 [STATE-SERVICE.md](STATE-SERVICE.md)。
