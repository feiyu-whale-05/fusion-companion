# iOS 端 · Fish Pocket 插件

在 iPhone / iPad 本机运行的 DSH（[Fish Pocket](https://github.com/imsai-sh/fish-pocket)）里装载融合套件。

## 契约对齐

Fish Pocket 在内嵌 nodejs-mobile Worker 里跑 DSH `0.2.2-rc.5`，插件形态与桌面 DSH Cordis bundle 一致：

- 入口 `index.mjs`：`export const inject` + `export function apply(ctx)`
- 挂载：overlay patch `insert` 一条 `{id, name: './plugins/<id>/index.mjs'}`
- 工具：`ctx.tools.register`；注入：`systemPrompt.context`；路由：`ctx.webServer.register`

本端复用统一内核 `core/`，工具名/注入口径与桌面 DSH 端一致。

## 安装

### 方式一：作为 Fish Pocket 工程内置插件（自编译）

1. 把**完整包根**（含 `core/`、`config/`、`hosts/`）放到：
   `engine/plugins/fusion-companion-ios/`
   只拷 `hosts/ios` 会缺 `../../core/`。
2. 在 `engine/ios.patch.yml` 的 `insert:` 段加入（口径见本仓 `ios.patch.yml`）：

   ```yaml
   - id: fusion-companion-ios
     name: ./plugins/fusion-companion-ios/hosts/ios/index.mjs
   ```
3. 按 Fish Pocket 文档构建引擎与 App（`scripts/build-engine.sh` 等）。

### 方式二：作为纯 JS 插件包装载

内核纯 ESM、零第三方依赖，符合 Fish Pocket「直接从 npm 安装纯 JavaScript 插件」的口径；
以 bundle 方式装进 profile 后，patch 条目指向本入口即可。

## iOS 运行约束与降级

| 约束 | 本端处理 |
| --- | --- |
| 无 fork/exec | 内核不拉起子进程；不依赖 shell 构建脚本 |
| 数据落沙盒 | 优先 `$DSH_IOS_DATA/fusion`，未设再回落 `$DSH_HOME/fusion`、`~/.fusion` |
| 后台寿命有限 | OneBot 后台长连接默认关（`channel.enabled=false`）；入站走会话事件 |
| 原生能力可选 | 通知/朗读经 `native.mjs` 探测 `dsh_ios_native` addon，缺席静默降级 |
| 主动触达 | 定时器只在引擎存活期间运行；后台挂起不保证准时，静默窗在内核判断 |

## 路由

- `GET /api/fusion-ios/state` 聚合快照（原生界面 HTTP 读取）
- `GET/POST /api/fusion-ios/config` 配置读写

## 跨端共享（client 模式）

把 `config.stateService.role` 设为 `client`，`client.serverUrl` 指到远端 `fusion-state`，token 放 `FUSION_STATE_TOKEN`。
iOS 只在前台拉取/提交，后台挂起期间不保持连接；离线队列只在进程内，重启不保证保留。
传输通道由 WireGuard / Tailscale 等提供，本项目不实现 VPN。详见 [docs/STATE-SERVICE.md](../../docs/STATE-SERVICE.md)。

## 边界

- 本机日历/提醒/健康等能力属于 Fish Pocket 原生 addon 范畴；第三方插件可调但不被承诺，
  本套件不主动申请这些权限，也不把会话内容描述为本机能力读取。
- 身体/器官仿真为工程假设，不构成医疗判断依据（见根 README）。
