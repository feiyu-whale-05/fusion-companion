# 宿主与通道契约与安装

## 1. DSH 主端（中心）

目录：`hosts/dsh/`

**插件契约**（对齐上游 DSH Cordis bundle）：
- `index.js`：`export const inject = ['tools','systemPrompt','webServer','agents','llm','timer']`；`export function apply(ctx)`。
- `cordis.patch.yml`：`insert` 一条 `{id, name, config}`，安装时由宿主插入插件栈。
- `package.json`：`dsh.bundle.patch` 指向 patch 文件。

**挂载内容**：
- 工具：`fusion.tools.list()` → `ctx.tools.register(...)`，输出统一转字符串。
- 注入：`agent/created` 上按分段 `systemPrompt.context({name, order, text, interpolate:false})`。
- 路由：`GET /api/fusion/state` 快照；`GET/POST /api/fusion/config` 配置读写。
- 事件：`agent/inbox/inserted` 翻译入站；定时器跑主动触达（静默窗在内核）。

**安装**：DSH 插件页「添加插件」指向 `hosts/dsh/` 目录；装完重启一次 DSH（面板/工具要重启才齐）。

**跨端 client 模式**：把 `config.stateService.role` 设为 `client`，`client.serverUrl` 指到远端 `fusion-state`（见 [STATE-SERVICE.md](STATE-SERVICE.md)）。工具/入站/心情判定走远端；注入读本地缓存，断网时保留上一次快照。主动触达不再由 DSH 端定时器触发，避免多端重复开口。

## 2. AstrBot 端

目录：`hosts/astrbot/`

**插件契约**（AstrBot ≥ 4.24.2）：
- `metadata.yaml`：插件名/描述/支持平台/版本约束。
- `main.py`：`@register` 装饰的 `Star` 子类；`@filter.event_message_type(filter.EventMessageType.ALL)` 收消息；`@filter.on_llm_request()` 注入；`@filter.command('fusion_state')` 看快照。
- `bridge.py`：`CoreBridge` 走 HTTP 调内核服务；不可达返回 `fallback:true`，本地心情模块兜底。

**链路**：
1. AstrBot 事件 → `_event_text` 取文本 → 翻译成统一入站消息 → `bridge.accept_inbound`。
2. 内核注入段挂本轮消息末尾（不改 system_prompt，保前缀缓存）。
3. 一轮结束 `apply_judge` 递心情判定；判定口径在内核。

**本地模块**：`modules/` 为 fish-heart 移植的纯 Python 件（念头/约定/梦/早安/代词/怀疑/天气底色等），懒加载，缺模块不阻塞主链路。

**安装**：整目录复制到 `AstrBot/data/plugins/`，重启或重载；在目标会话 `/fusion_state` 验证。

## 3. NapCat 端

目录：`hosts/napcat/`

**形态**：独立 Node 进程，两种模式：

```bash
# 只起内核 HTTP 服务（给 AstrBot / SnowLuma 桥接）
node standalone.mjs --serve --port 12742

# 连 NapCatQQ 正向 WebSocket，跑完整桥
node standalone.mjs --napcat ws://127.0.0.1:3001 --token <accessToken>

# 给本机 HTTP 面加可选 bearer（建议；不设则仅 127.0.0.1 + Origin/Content-Type 校验）
node standalone.mjs --serve --http-token <local-token>
```

**默认不回注入**：独立桥收到消息后只写日志，不会把 `injectionText()`（身体/心情/记忆片段）当 QQ 回复发出去；
需要联调回显时显式加 `--echo` 或设 `FUSION_NAPCAT_ECHO=1`。

**OneBot v11 对接**：
- 入站：`post_type=message`；私聊 `message_type=private`，群聊 `group`；`@me` 由 `segment.type=at` 且 `qq=self_id` 判定。
- 出站：`send_private_msg` / `send_group_msg`，消息体 `[{type:text,data:{text}}]`。
- 群策略：白名单私聊；群里仅 @ 答话；@ 后开窗收群流（仅供知悉）。

**HTTP 端点**（与 SnowLuma 客户端、AstrBot 桥接共用）：

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| GET | `/api/fusion/state` | 聚合快照 |
| GET | `/api/fusion/tools` | 统一工具表 |
| POST | `/api/fusion/tools/:name` | 工具调度 |
| POST | `/api/fusion/inbound` | 入站消息 |
| POST | `/api/fusion/mood/judge` | 心情判定入库 |
| POST | `/api/fusion/reach` | 主动触达留话 |

> 安全：网关默认只监听 127.0.0.1；HTTP 面默认无 token，但会拒绝非 `application/json` 的 POST 和跨站 Origin。
> 跨进程/跨网段使用时请加 `--http-token`（或 `FUSION_NAPCAT_TOKEN`），或改用 `fusion-state` 的 bearer + CIDR；不要把 12742 直接转发公网。

## 4. SnowLuma 端

目录：`hosts/snowluma/`

**形态**：TypeScript 插件，基于 `@snowluma/sdk`，OneBot v11 + MCP。

- `src/index.ts`：插件入口；`setup(sdk)` 挂消息回调与 MCP 工具。
- `src/core-client.ts`：内核 HTTP 客户端，端点与 NapCat 服务一致。
- `src/sdk-types.ts`：最小 SDK 类型占位，按所装 SDK 版本替换。

**构建**：
```bash
npm install
npm run build   # tsc 输出 dist/
```

**配置**：`FUSION_BRIDGE_URL` 指向内核服务（默认 `http://127.0.0.1:12742`）。MCP 工具名与 DSH 端统一，跨端行为一致。

## 5. iOS 端（Fish Pocket）

目录：`hosts/ios/`

**宿主背景**：[Fish Pocket](https://github.com/imsai-sh/fish-pocket) 把 DSH `0.2.2-rc.5` 跑在 iPhone/iPad 内嵌 nodejs-mobile Worker 里；其插件契约与桌面 DSH Cordis bundle 一致，纯 JS 插件可直接装载。

**插件契约**：
- `index.mjs`：`export const name`、`export const inject`、`export function apply(ctx)`。
- `ios.patch.yml`：`insert` 一条 `{id, name: './plugins/fusion-companion-ios/hosts/ios/index.mjs'}`，口径对齐 `engine/ios.patch.yml`。
- `native.mjs`：可选原生 addon（`dsh_ios_native`）探测接缝，缺席静默降级。

**挂载内容**：与 DSH 主端同一套工具表、注入分段与路由（前缀 `/api/fusion-ios`）；入站走会话事件；主动触达定时器只在引擎存活期间运行。

**iOS 运行约束与降级**：

| 约束 | 处理 |
| --- | --- |
| 无 fork/exec | 内核纯 ESM 零依赖，不拉起子进程、不跑构建脚本 |
| 沙盒文件系统 | 数据优先 `$DSH_IOS_DATA/fusion`，回落 `$DSH_HOME/fusion`、`~/.fusion` |
| 后台寿命有限 | OneBot 后台长连接默认关（`channel.enabled=false`）；出站按需启用 |
| 原生能力可选 | 通知/朗读经 addon 接缝，失败只记日志不外抛 |
| 主动触达 | 后台挂起不保证准时；静默窗判断在内核 |

**安装**：把**完整包根**（含 `core/`、`config/`、`hosts/`）放到 Fish Pocket `engine/plugins/fusion-companion-ios/`；patch 条目 `name` 指向 `./plugins/fusion-companion-ios/hosts/ios/index.mjs`，并入 `engine/ios.patch.yml` 后构建引擎。只拷 `hosts/ios` 会缺 `../../core/`。详见 `hosts/ios/README.md`。

**跨端 client 模式**：同 `config.stateService.role=client` + `client.serverUrl`。iOS 只在前台拉取/提交，后台挂起期间不保持连接；离线队列只在进程内，重启不保证保留。


## 6. Android · DSH Go

目录：`hosts/dshgo/`

**宿主背景**：[DSH Go](https://github.com/ccch1mneyyy/dsh-Go) 是 Android 上的 DSH 客户端，本机引擎仍是 DSH Cordis。普通 DSH 插件可直接运行；`dsh-go-bridge` 额外提供输入框胶囊、消息菜单、状态条和原生面板。

**插件契约**：
- 复用 `hosts/dsh` 的 Host 逻辑：`index.js` 先调用 `applyDsh(ctx)`，工具、注入、路由、事件与桌面端一致。
- `package.json` 增加 `dshGo` 清单：一个 `composer.strip`、一个 `panels` 条目。
- `ctx.inject(['dshGo'], ...)` 注册 `panel()` / `strip()`；没有桥接的普通 DSH 上回调不执行，插件自动退回普通 DSH 形态。
- 原生视图在 `view.js`，只读快照，打开时推一次；不执行 App 端代码。

**安装**：
1. 安装器选 `6) Android DSH Go`，或把**完整包根**放到 Android 本机环境。
2. 在 DSH Go 的终端执行：

   ```sh
   dsh plugin --profile web add /绝对路径/fusion-companion/hosts/dshgo
   ```

3. 在 App 插件页启用；对话页/全部功能里出现「共栖」面板，输入框上方出现状态条。

**降级**：没有 `dshGo` 服务（桌面 DSH、旧版 DSH Go）时，原生状态条/面板不显示，工具与注入照常。原生面板只读，不申请剪贴板、消息或无障碍权限。

**不要**在同一个 profile 里同时装 `hosts/dsh` 与 `hosts/dshgo`，两者都会注册同一套工具。

## 7. Bilibili 直播通道

目录：`hosts/bilibili/`

**形态**：独立 Node 进程，连 B 站直播间 WebSocket；不是宿主，是 `ChannelFacade` 的一个入站来源。

**协议**：`room_init` → `getDanmuInfo` token/host_list → `wss://.../sub`；认证 `op=7`，心跳 `op=2`，消息 `op=5`，支持 zlib/brotli 嵌套包；只解析 `DANMU_MSG`。

**默认**：只读；仅在弹幕含 `@` 或关键词（默认「大肥鱼 / 鲸鱼娘 / 共栖」）时交给内核；`--echo` 才发弹幕，且 5 秒/每分钟 3 条双闸。

**安装**：安装器选 `7`；改 `modules.channel.bilibili.enabled=true`、`roomId`；Cookie 放 `BILI_COOKIE`，再运行 `node hosts/bilibili/standalone.mjs --room <id>`。详见 [BILIBILI.md](BILIBILI.md)。

**边界**：不做视频评论区自动评论、批量 @、私信；不绕过 B 站风控；公开大房间不要开 `--echo`。

## 跨端一致性约定

- 工具名、参数语义、注入分段口径以 DSH 主端为准；其它端适配偏差须在门面层抹平。
- 数据目录由 `FUSION_HOME` 统一；未设时按宿主数据区回落。
- 任一端的外部依赖失败都降级到内置状态，不向会话抛异常。
