# Fusion Companion · 融合陪伴套件

[![CI](https://github.com/feiyu-whale-05/fusion-companion/actions/workflows/ci.yml/badge.svg)](https://github.com/feiyu-whale-05/fusion-companion/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node-%3E%3D20-339933.svg)](.nvmrc)
[![Pages](https://img.shields.io/badge/Pages-online-5eead4.svg)](https://feiyu-whale-05.github.io/fusion-companion/)

把 12 个 DSH / AstrBot / QQ 生态的陪伴插件融合为一体：**以 DSH 为中心宿主**，同一套领域内核（身体、记忆、心情、角色、外观、语音、主动触达、OneBot 通道），分别出 DSH 主端、AstrBot 端、NapCat 端、SnowLuma 端、iOS（Fish Pocket）端五版。

## 一句话结构

```
                ┌──────────── 统一内核 core/（与宿主无关）────────────┐
                │ body 身体 │ memory 记忆 │ mood 心情 │ persona 角色  │
                │ appearance 外观 │ voice 语音 │ reach 主动触达 │ channel 通道 │
                └───────────────▲───────────────▲───────────────▲────┘
                          ┌─────┴─────┐   ┌─────┴─────┐   ┌────┴─────┐   ┌────┴─────┐
                     DSH 主端(中心)  AstrBot 端   NapCat 端   SnowLuma 端  iOS(Fish Pocket)
                     hosts/dsh       hosts/astrbot hosts/napcat hosts/snowluma hosts/ios
```

- **DSH 主端**：Cordis bundle，直接挂工具表、系统提示分段、Web 面板路由与事件钩子。
- **AstrBot 端**：Python Star 插件，经本地桥接服务调内核；桥接不可达时降级到内置 Python 心情模块。
- **NapCat 端**：独立 OneBot v11 客户端，无 DSH 时直连 NapCatQQ，背后是内核 HTTP 服务。
- **SnowLuma 端**：TypeScript 插件，走 `@snowluma/sdk` 与 MCP，工具名与 DSH 端对齐。
- **iOS 端**：在 Fish Pocket 内嵌引擎里运行的纯 JS 插件，契约与 DSH Cordis bundle 一致；适配沙盒目录、无 fork/exec、后台寿命与可选原生 addon 降级。

## 五个端怎么装

| 端 | 位置 | 接入方式 |
| --- | --- | --- |
| DSH | `hosts/dsh/` | 插件页指向本目录；`cordis.patch.yml` 自动插入插件栈；重启一次 |
| AstrBot | `hosts/astrbot/` | 整目录放入 `AstrBot/data/plugins/`；重载插件；`/fusion_state` 看快照 |
| NapCat | `hosts/napcat/` | `node standalone.mjs --napcat ws://127.0.0.1:3001 --token <token>`；或 `--serve` 只起内核服务 |
| SnowLuma | `hosts/snowluma/` | `npm i && npm run build`；按 SnowLuma 插件目录加载；`FUSION_BRIDGE_URL` 指内核服务 |
| iOS | `hosts/ios/` | 放入 Fish Pocket `engine/plugins/fusion-companion-ios/`，`ios.patch.yml` 条目并入 `engine/ios.patch.yml`；详见 `hosts/ios/README.md` |

详细契约与配置见 [docs/HOSTS.md](docs/HOSTS.md)。

### 跨端共享同一份状态（P0）

默认每个宿主各写本地 JSON。要让桌面 DSH、iOS、AstrBot、SnowLuma 共用同一个“她”，把 `config.stateService.role` 改成 `client`，在常开机器上跑状态服务：

```bash
FUSION_STATE_TOKEN='...' node scripts/state-service.mjs \
  --host 10.8.0.1 --port 12742 --allow 10.8.0.0/24
```

`10.8.0.1` 换成你的 WireGuard / Tailscale / 局域网地址；本项目不实现 VPN，只认一个可达的 `host:port`。客户端把 `stateService.client.serverUrl` 指过去即可。协议、鉴权、离线队列和限制见 [docs/STATE-SERVICE.md](docs/STATE-SERVICE.md)。

## 内核模块对照（12 个上游 → 统一模块）

| 上游仓库 | 归入模块 | 集成方式 |
| --- | --- | --- |
| dsh-soma | `core/body/soma` 微分方程感官/内脏/激素/昼夜 | 源码迁入 vendor |
| universal-body-clock | `core/body/zones` 十二格/八维/欲望/情绪余温 | 源码迁入 vendor |
| dsh-body | `core/body/organs` 分钟级器官仿真 | 捆绑包对接 |
| shihai（remember/body/reach/qq-bridge） | `core/memory/ledger`、`core/body/feel`、`core/reach`、`core/channel` | 源码迁入 vendor |
| dsh-dafeiyu-dot | `core/memory/palace`、`core/persona`、`core/voice` | 源码迁入 vendor |
| memory-brain 忆核大脑 | `services/memory-brain` 独立 Python 记忆服务 | HTTP 接入 |
| dsh-mnemosyne | `core/memory/evolving` 演化记忆 | 源码迁入 vendor |
| dsh-nexttavern | 捆绑角色酒馆包（可选伴侣包） | 挂载清单 + 事件胶水 |
| astrbot fish_heart | `hosts/astrbot/modules` 九维心情/念头/约定/梦 | 源码迁入 vendor |
| dsh-feiyu-mood | `core/mood/model-judge` 模型判心情/七维/时间线 | 源码迁入 vendor |
| dsh-her | `core/appearance/her` 桌面娘/壁纸/语音/主动开口 | 捆绑包对接 |
| dsh-pet | `core/appearance/pet` 桌宠动画/物理/待办/睡觉 | 捆绑包对接 |

完整溯源（许可证、路径、工具名）见 [upstream/manifest.json](upstream/manifest.json)，设计取舍见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)，数据账本约定见 [docs/DATA.md](docs/DATA.md)。

## 目录速览

```
fusion-companion/
├── config/default.json          # 全局模块开关与常数
├── core/
│   ├── common/                  # 路径/存档/时钟/总线/事件/配置
│   ├── body/  memory/  mood/     # 身体 / 记忆 / 心情门面 + vendor 上游引擎
│   ├── persona/ appearance/ voice/ reach/ channel/ tools/
│   └── context.js               # FusionContext 组装全部门面与工具表
├── hosts/
│   ├── dsh/                     # ★ DSH Cordis bundle 主端
│   ├── astrbot/                 # AstrBot Python Star 壳 + 桥接 + 心情模块
│   ├── napcat/                  # 独立 OneBot v11 桥 + 内核 HTTP 服务
│   ├── snowluma/                # TS 插件 + MCP 工具镜像
│   └── ios/                     # iOS（Fish Pocket）纯 JS 插件 + 原生接缝
├── services/memory-brain/        # 外部记忆服务接入说明
├── upstream/manifest.json        # 12 仓溯源清单
├── docs/                        # 架构 / 对照 / 宿主 / 数据
└── test/smoke.test.mjs          # 内核冒烟测试
```

## 文档

在线介绍页：[feiyu-whale-05.github.io/fusion-companion](https://feiyu-whale-05.github.io/fusion-companion/)

完整索引见 [docs/README.md](docs/README.md)：

- 架构与分层：[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- 各宿主安装：[docs/HOSTS.md](docs/HOSTS.md)
- 跨端状态服务：[docs/STATE-SERVICE.md](docs/STATE-SERVICE.md)
- 配置字段：[docs/CONFIG.md](docs/CONFIG.md)
- 数据与账本：[docs/DATA.md](docs/DATA.md)
- 故障排查：[docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)
- 进度与待办：[docs/STATUS.md](docs/STATUS.md)

## 跑测试

```bash
node --test test/smoke.test.mjs
node --test test/state-service.test.mjs
node --test test/event-store.test.mjs
node --test test/core-fixes.test.mjs
node --test test/hosts-client.test.mjs
python3 -m py_compile hosts/astrbot/bridge.py
python3 -m unittest discover -s test -p 'astrbot_bridge_test.py'
```

冒烟用临时 `FUSION_HOME`，不写真实账本：建上下文、注册工具、合成注入行、走一次记忆→心情→身体的互绑链路。
状态服务测试覆盖跨客户端读写、幂等、409、重启恢复；宿主测试覆盖 DSH/iOS 的 client 模式。

## 一键安装

跨平台启动器在 `scripts/`：`install.sh`（Linux/macOS）、`install.ps1`（PowerShell）、`install.bat`（cmd）、`install.scpt` 与 `install.app`（macOS 双击）。流程：哈希校验 → 冒烟测试门禁 → 平台选择 → 安装到对应宿主；失败时可生成 Agent 修复提示词或 Issue 模板。详见 [scripts/README.md](scripts/README.md)。

> 安装器会复制**完整包根**（`core/`、`config/`、`hosts/`、`scripts/` 等），并跑一次入口 import 冒烟。DSH 装完后在插件页指向 `<target>/hosts/dsh`；iOS 的 patch `name` 指向 `./plugins/fusion-companion-ios/hosts/ios/index.mjs`。只拷 `hosts/<端>` 会缺 `../../core/`。

## 参与贡献

- 想改代码：先读 [CONTRIBUTING.md](CONTRIBUTING.md)、[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)、[docs/STATUS.md](docs/STATUS.md)。
- 遇到问题：[docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) 和 [SUPPORT.md](SUPPORT.md)。
- 安全漏洞：不要公开提 Issue，走 [SECURITY.md](SECURITY.md)。
- 变更记录与方向：[CHANGELOG.md](CHANGELOG.md)、[ROADMAP.md](ROADMAP.md)。
- 作者与治理：[AUTHORS.md](AUTHORS.md)、[GOVERNANCE.md](GOVERNANCE.md)。
- 第三方许可证：[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 许可与合规

- 融合套件自研部分：MIT。
- 上游各组件许可证随源码保留在对应 `vendor/` 与 `upstream/manifest.json`：其中 memory-brain 为 AGPL-3.0-only、dsh-mnemosyne 为 AGPL-3.0-or-later、dsh-nexttavern 为 GPL-3.0-only、dsh-feiyu-mood 为其自有插件许可 1.2。二次分发时须分别遵守对应许可证。
- 身体/器官仿真参数均为工程假设，未经人体或临床实测，不构成医疗、营养或健康判断依据。
