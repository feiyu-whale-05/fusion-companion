# 路线图

这是方向，不是承诺。实际优先级以 [STATUS.md](docs/STATUS.md) 和 Issue 为准。

## 现在（P0）

- [x] 统一内核：八域门面、14 个工具、注入分段、事件总线。
- [x] 宿主骨架：DSH / DSH Go (Android) / AstrBot / NapCat / SnowLuma / iOS；Bilibili 直播通道。
- [x] `fusion-state` 状态服务：rev、eventId 幂等、baseRev 409、bearer/CIDR、可选 TLS。
- [x] DSH / iOS `client` 模式；AstrBot / SnowLuma 带 token 的 `/v1/events` 桥接。
- [x] 冒烟 + 状态服务 + 宿主 client 测试。
- [x] 社区文件与 CI。

## 下一步（P1）

- [ ] **状态 WAL**：`events.jsonl` 从审计日志升级为快照 + 重放，消除「状态已写、事件未写」窗口。
- [x] AstrBot / SnowLuma 切 `/v1/events`（eventId 已用；`baseRev` 重放待补）。
- [ ] **reach 广播**：服务端按设备路由 `reach:deliver`，避免多端重复开口。
- [x] iOS 队列持久化（`state-client/*.queue.json`）；前台补推/断网重连已验证，后台恢复待真机。
- [x] DSH 客户端 UI：设置页 label/icon、左侧边栏入口 + 浮层面板（注册测试通过）。
- [ ] **DSH / DSH Go 真机联调**：真实 profile 里的 `tools.register`、`systemPrompt.context`、Web 路由签名；DSH Go 原生面板。
- [x] **vendor 首批接线**：`soma`/`feel` 身体 adapter + shihai ledger 激活度进入门面（`feat/vendor-wiring`）。
- [ ] **vendor 继续接线**：`zones` / `organs` / `feel` / evolving / palace。
- [x] 安全审计首批：`trustProxy`/Origin/Content-Type、health 脱敏、配置脱敏/白名单、deviceId 清洗、LICENSE 纯 MIT。
- [x] AstrBot API 重写：`event_message_type(ALL)`、`is_private_chat`、`is_wake_up`、`on_llm_request` 注入；待真机。
- [x] 安装器自包含：DSH/NapCat/iOS 复制完整包根 + 入口 import 冒烟；DSH/iOS 临时目标实测。
- [ ] **NapCat HTTP 鉴权**：至少可选 bearer，默认不暴露注入。

## 再往后（P2）

- [ ] SnowLuma SDK 版本对齐（`src/sdk-types.ts` / `setup(sdk)`）。
- [ ] AstrBot 桥接不可达时的完整本地降级（念头/约定/梦/早安）。
- [ ] 安装脚本真机验证；DSH/iOS 的目录打包方式（`../../core` 相对路径）。
- [ ] 更完整的配置参考与示例（不提交真实 token/状态）。
- [ ] 性能：状态快照大小、历史事件裁剪、SSE 重连。

## 非目标

- 不实现 VPN、NAT 穿透、账号云或中继；只认用户提供的 `host:port`。
- 不把项目包装成「有意识」或医疗/健康工具。
- 不替上游项目做兼容性承诺；换 DSH / 模型 / 平台前先重测。
- 不把 `vendor/` 的上游代码重新授权；许可证各自保留。

## 怎么参与

见 [CONTRIBUTING.md](CONTRIBUTING.md)。想认领某项，先在 Issue 里说明宿主/版本/复现方式，避免并行返工。
