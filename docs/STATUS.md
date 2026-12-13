# 融合进度与接入状态

## 已落地（本仓内可运行/可校验）

| 层 | 内容 | 状态 |
| --- | --- | --- |
| 公共内核 | 路径/存档备份/时间补推/事件总线/统一事件模型/配置热加载 | ✅ 完成，冒烟测试通过 |
| 身体门面 | 注入行、事件入口、六个统一身体工具、距离/八维落账；soma + feel vendor 已接 | ✅ soma/feel 已接线，zones/organs 待接 |
| 记忆门面 | 账本/思量链/转识成智/召回排序；五个记忆工具；ledger 激活度已接 | ✅ ledger 已接线，evolving/palace 待接 |
| 心情门面 | 模型判定入库（置信门槛/只说一次）、八维、念头、约定；AstrBot 判定仍待接模型 | ✅ 门面完成，判定待接 |
| 角色/外观/语音/触达/通道门面 | 人设卡、外观状态与待办、TTS/STT 抽象、唤醒池/过期清理/DSH 投递、OneBot 群策略 | ✅ 门面完成，真机待验 |
| 默认人设 | `core/persona/presets/blue-fat-fish.md` 压缩版；可被 `personaText` 覆盖 | ✅ 完成，人设测试通过 |
| 工具注册表 | 跨端同名同义，DSH/NapCat/SnowLuma 三侧调度打通 | ✅ 完成 |
| DSH 主端 | `apply(ctx)` 挂载工具/注入/路由/事件；cordis patch；面板客户端 | ✅ 骨架完成，契约对齐上游 |
| DSH 客户端 UI | 主面板（此刻/记忆/工具）+ 独立设置页（模块/人设配置）；`sidebar.panellist` 入口、label/icon、底部快捷浮层 | ✅ 注册/渲染冒烟通过；待真机视觉验收 |
| Android DSH Go | `hosts/dshgo` 复用 DSH Host + `dshGo` 状态条/原生面板 | ✅ 官方 plugin-kit `check --load` 通过；待真机 |
| Bilibili 直播通道 | 直播间 WebSocket、zlib/brotli、DANMU_MSG、默认只读 + 限流回显 | ✅ 协议测试通过；待真实房间/Cookie |
| AstrBot 端 | Star 壳 + HTTP 桥接 + 本地降级；按 4.24.2+ API 重写（event_message_type/is_private_chat/on_llm_request） | ✅ 代码完成，待真机验证 |
| NapCat 端 | 独立 OneBot v11 客户端 + 内核 HTTP 服务（state/tools/inbound/judge/reach） | ✅ 联调通过 |
| SnowLuma 端 | TS 插件 + MCP 工具镜像 + 内核客户端 | ✅ 骨架完成，待按所装 SDK 版本对齐装饰器 |
| iOS 端（Fish Pocket） | 纯 JS 插件入口 + patch 条目 + 可选原生接缝；补 locale/icon，工具 render 块数组 | ✅ 代码完成，待真机/自编译引擎联调 |
| CI 全量门禁 | smoke 测试串跑全部 Node 测试与 AstrBot Python 测试；`npm test` 走同一门禁 | ✅ 本机通过；workflow 步骤未改（token 缺 workflow scope） |
| 一键安装脚本 | sh/ps1/bat/scpt/app；完整包根复制 + 入口 import 冒烟 + 哈希/冒烟门禁 | ✅ DSH/iOS 临时目标实测通过；Windows/macOS 未真机 |
| 跨端状态服务 | `core/state/` + `scripts/state-service.mjs`：HTTP 事件 API、rev、eventId 幂等、baseRev 409、bearer/CIDR、DSH/iOS client 模式；AstrBot/SnowLuma 已切 `/v1/events`；iOS 队列持久化 | ✅ P0 完成，状态 17 + 核心 16 + 宿主 2 + DSH Go 3 + Bilibili 5 + AstrBot 3 + 事件 3 + UI 1 + 路由 3 + NapCat 2 + vendor 3 + 冒烟 8 条测试通过 |
| vendor 接线（分支 feat/vendor-wiring） | `core/body/adapters/soma.js`、`feel.js` + `core/memory/ledger` 激活度进入门面；坏档/坏事件降级 | 🚧 首批完成，其余 vendor 待接 |
| 审计报告修复 | NapCat HTTP 异常兜底、坏 config 留档回退、memory/mood/body 边界、reach 过期/投递、远程快照脱敏、0600 权限、CI 全量门禁 | ✅ 本批完成，vendor 接线仍待办 |
| 安全审计修复 | trustProxy/Origin/Content-Type、health 脱敏、配置脱敏/白名单、deviceId 清洗、LICENSE 纯 MIT | ✅ 首批完成，TOP5 其余见 ROADMAP |
| 溯源清单 | 12 仓 + iOS 宿主平台 → 模块/许可证/路径/工具对照 | ✅ 完成 |

## 源码迁入 vendor（保留上游实现）

- 身体：dsh-soma 引擎与 26 通道；universal-body-clock 引擎/常数/多语言；shihai dsh-body
- 记忆：shihai 纯函数核（memory/activation/search/fast/emotion/intent/fit/protocol）；mnemosyne src；dafeiyu 记忆宫殿
- 心情：feiyu-mood 判定库；fish-heart 15 个 Python 模块
- 通道/触达/语音：shihai qq-bridge、dsh-reach；dafeiyu speech 系列

## 捆绑包对接（源码不内嵌，需在宿主端挂载上游包）

| 上游 | 体量 | 融合侧已留接缝 | 待办 |
| --- | --- | --- | --- |
| dsh-her | 桌面/壁纸/语音/皮肤素材 | 工作档位、主动开口、夜间免打扰、人设音色对齐 | DSH 端随 patch 挂载上游包；Electron 体不重打包 |
| dsh-pet | 100+ 动画素材/物理渲染 | 多开开关、状态联动、待办、睡觉/碎碎念开关 | 挂载上游包；素材生成链沿用上游 |
| dsh-body | 56 份器官参数/420 参数 | 器官事件入口、多身体绑定位、开关 | 挂载上游包；参数文件不内嵌 |
| dsh-nexttavern | 近 3000 文件酒馆前端 | 卡/世界书状态与记忆门面互通；注入分段并存 | 作为可选伴侣包挂载；GPL-3.0 随包遵守 |
| memory-brain | Python 独立记忆服务 | HTTP 接缝 `core/memory/service/external.js` | 按上游文档起服务，配 externalService.baseUrl/token |

## 后续建议

1. **DSH 实机联调**：把 `hosts/dsh/` 挂进真实 DSH profile，核对 `tools.register`、`systemPrompt.context` 顺序与 Web 路由在当前宿主版本的签名。
2. **vendor 引擎接线**：当前门面用内置最小状态兜底；逐步把 soma/zones/ledger 等 vendor 引擎的 `load/save/inject/handleEvent` 接到门面适配器契约（见 `core/body/facade.js` 注释的适配器接口）。
3. **SnowLuma SDK 对齐**：按安装的 `@snowluma/sdk` 版本替换 `src/sdk-types.ts` 与 `setup(sdk)` 注册函数。
4. **iOS 真机联调**：在 Fish Pocket 自编译引擎里装载 `hosts/ios/`，核对 `tools.register`/`systemPrompt.context` 签名与 `/api/fusion-ios/*` 路由；确认 `DSH_IOS_DATA` 落盘与原生 addon 探测。
5. **AstrBot 降级路径**：桥接不可达时，把 `modules/` 里的念头/约定/梦/早安模块接到 `MoodFacade` 的 Python 对等状态。
6. **许可证合规**：分发前复核 AGPL/GPL/自有许可组件的打包与披露要求（见 `LICENSE` 与 `upstream/manifest.json`）。

## 跨端状态服务（P0 之后）

7. ~~AstrBot / SnowLuma 切 `/v1/events`~~（已完成；`baseRev` 409 重放仍待补）。
8. **状态 WAL**：`events.jsonl` 目前只做审计/幂等/rev；把状态本体也做成快照 + 重放，消掉“状态已写、事件未写”的窄窗口。
9. **reach 广播**：client 模式下“该开口了”还留在各宿主本地；需要服务端按设备路由 `reach:deliver`。
10. **iOS VPN 真机测试**：队列已持久化；后台挂起、WireGuard/Tailscale 切换、断网重连仍需真机各跑一遍。
