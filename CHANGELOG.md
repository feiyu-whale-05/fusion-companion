# Changelog

本文件记录用户可见的变更。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [Semantic Versioning](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### Added

- `fusion-state` 跨端状态服务：`/v1/state`、`/v1/tools`、`/v1/events`、`/v1/stream`，
  以及 `/api/fusion/*` 兼容端点。
- `StateClient`：状态缓存、离线事件队列、轮询恢复、`RemoteFusion` 包装。
- DSH 主端和 iOS（Fish Pocket）端的 `stateService.role=client` 模式。
- AstrBot / SnowLuma 桥接携带 `FUSION_STATE_TOKEN`，并切到 `/v1/events`（eventId 幂等）。
- iOS 离线队列持久化到 `state-client/*.queue.json`。
- AstrBot 桥接协议测试（mock HTTP，3 条）。
- Bearer token、CIDR 白名单、可选 TLS；非回环地址缺少 token/CIDR 时拒绝启动。
- `rev` 单调递增、`eventId` 幂等、`baseRev` 冲突返回 409。
- README 改版：项目中文名「共栖」、主旨「同一个她，在五个世界里醒来」、中英双语入口与 banner。
- GitHub Pages 中英双语介绍页：`docs/index.html` + `docs/assets/site.css`。
- 文档：[docs/STATE-SERVICE.md](docs/STATE-SERVICE.md)、[docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)。
- 社区文件：CONTRIBUTING、SECURITY、SUPPORT、CODE_OF_CONDUCT、ROADMAP、THIRD_PARTY_NOTICES、Issue/PR 模板、CI。

### Changed

- SnowLuma `setup` 改为同步注册（工具表异步加载），修复旧代码在非 async 函数里 `await` 的问题。
- `scripts/SHA256SUMS.txt` 重新生成，排除 `.git/`，并覆盖新增文件。
- `docs/STATUS.md` 增加跨端状态服务 P0 状态与后续项。
- README 增加跨端共享状态与贡献入口。

### Fixed

- 批量 `baseRev` 只在整批前校验，避免“第一条已提交、第二条 409”的半批。
- `trustProxy` 默认 false；Tunnel/反代带 `X-Forwarded-For` 时未显式开启直接 403，开启时必须 bearer。
- POST 强制 `application/json`，并拒绝跨站 Origin / Sec-Fetch-Site；`/v1/health` 只返回 `{ok:true}`。
- DSH 配置 GET 脱敏 token，POST 只接受已知顶层键、同源 JSON、原子写入。
- 人设正文现在会注入；channel 接受宿主传入的 `senderId`；reach 日上限跨日重置并按会话消费。
- `body_dim` 保留 0；mood 默认走 `calm`，未知维度明确返回 `unknown-dim`。
- NapCat：`--port 0` 生效；默认不回注入（需 `--echo`）；畸形 Host 返回 400；HTTP 面支持 `--http-token`，并校验 JSON/Origin。
- 安装器：DSH/NapCat/iOS 改为复制完整包根 + 入口 import 冒烟；修复 BASH_SOURCE 守卫与 bash 数组依赖。
- iOS：补 `locale`/`icon` 导出，工具 `render` 同样改为块数组。
- 修复：主面板/设置页在 DSH centerCol 内不滚动，面板根节点改为独立滚动容器。
- vendor 首批接线（分支 feat/vendor-wiring）：soma 身体 adapter、feel 体感 adapter、shihai ledger 激活度进入门面。
- 审计修复批次：NapCat HTTP 异常兜底、坏配置回退/留档、memory 空文本/召回写放大、mood 去重、body_feel 最小后果、reach 过期/投递、状态快照远程脱敏、配置/缓存 0600、CI 全量门禁。
- 所有插件图标统一为新的蓝色鲸鱼娘 PNG：DSH / iOS / DSH Go 包图标、AstrBot `logo.png`、客户端设置/侧栏内联图标。
- DSH 工具输出 `render` 改为返回 `[{type:"text",...}]` 块数组，避免 0.2.x 的 `content.some` 崩溃。
- DSH 插件面板高保真 HTML 设计稿：左侧「共栖」入口、主面板、记忆/工具 Tab、响应式窄栏；设置页拆成独立的 `settings-panel.html`。
- DSH 客户端：设置页导航补 `label` + `settings.section.icon`，修复 iOS/设置页按钮文字空白；左侧导航新增 `sidebar.panellist`「共栖」入口 + `main` 主面板，保留底部 `sidebar.footer.action` 快捷浮层。
- 新增 Bilibili 直播弹幕通道：WebSocket 认证/心跳/zlib+brotli/DANMU，默认只读，`--echo` 限流。
- 新增默认蓝色大肥鱼人设 preset（压缩版，可覆盖）。
- 新增 Python 安装器 `scripts/install.py`，并加强 sh/ps1/bat/scpt 的失败兜底。
- 新增 Android DSH Go 端：`hosts/dshgo` 复用 DSH Host，提供原生状态条/面板；安装器加第 6 项。
- AstrBot：按 4.24.2+ API 改用 `event_message_type(ALL)`、`is_private_chat`、`is_wake_up`、`on_llm_request` 注入。
- DSH：补 `exports`/`dsh.client`、locale、icon、README，client.js 改为 `{inject, apply}` 形态。
- `deviceId` 清洗，避免 cachePath 路径穿越。
- LICENSE 恢复纯 MIT 文本；第三方声明保留在 `THIRD_PARTY_NOTICES.md`。
- `--insecure` 现在真的允许 `mode=none` 的非回环匿名访问（仍受 CIDR 限制）。
- 启动时截断 `events.jsonl` 未写完的尾部半条，避免后续追加粘连。
- `/v1/state?since=` 历史不足时返回 `gap: true` 与 `oldestAvailableRev`，不再静默给不完整增量。

### Security

- 状态服务默认只监听 `127.0.0.1`；非回环监听必须显式配置 token 与 CIDR。
- 明确 VPN 只提供网络隔离，不代替 token/TLS。

## [0.1.0] - 2026-12-06

### Added

- 以 DSH 为中心的统一内核：body / memory / mood / persona / appearance / voice / reach / channel。
- 14 个统一工具：6 个身体、5 个记忆、3 个心情。
- DSH、AstrBot、NapCat、SnowLuma、iOS（Fish Pocket）五个宿主骨架。
- 12 个上游项目的源码迁入 / 捆绑包 / 服务接缝与 `upstream/manifest.json` 溯源。
- 本地 JSON 账本、`.bak`/`.bak2`、坏档留档与时间补推。
- 冒烟测试 8 条、状态服务测试 8 条、宿主 client 测试 2 条。
