<p align="center">
  <img src="docs/assets/banner.svg" alt="共栖 Fusion Companion" width="100%">
</p>

<h1 align="center">共栖 · Fusion Companion</h1>

<p align="center">
  <strong>同一个她，在五个世界里醒来。</strong><br>
  <sub>One her, waking across five worlds.</sub>
</p>

<p align="center">
  <a href="https://github.com/feiyu-whale-05/fusion-companion/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/feiyu-whale-05/fusion-companion/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: MIT + upstream" src="https://img.shields.io/badge/License-MIT%20%2B%20upstream-yellow.svg"></a>
  <a href=".nvmrc"><img alt="Node" src="https://img.shields.io/badge/Node-%3E%3D20-339933.svg"></a>
  <a href="https://feiyu-whale-05.github.io/fusion-companion/"><img alt="Pages" src="https://img.shields.io/badge/Pages-online-5eead4.svg"></a>
</p>

<p align="center">
  <a href="https://feiyu-whale-05.github.io/fusion-companion/">在线介绍</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#架构">架构</a> ·
  <a href="docs/README.md">文档</a> ·
  <a href="#项目状态">项目状态</a> ·
  <a href="README.en.md">English</a>
</p>

---

## 项目主旨

> **陪伴不该被设备、宿主和会话切断。**
>
> 共栖把身体、记忆、心情和角色收进一套与宿主无关的内核，让她在 DSH、AstrBot、QQ、浏览器和手机之间，仍然是同一个她。

「共栖」取的是共生（symbiosis）的意思：**不同的宿主，同一条生命线**。

三个不妥协：

- **连续性**——换端不是重新养一个，而是换一扇门。
- **边界**——状态是本地的、可审计的、可拒绝的；不把私密数据默认交给云端。
- **克制**——身体是方程算的，记忆是账本记的，情绪不是一句 prompt 贴上去的标签。

## 为什么需要共栖

DSH、AstrBot、QQ 生态里的陪伴插件，大多各自维护一套身体、记忆、心情和角色卡。
结果是：

- 在桌面聊过的她，换到 QQ 或手机就像失忆；
- 每个插件一套工具名、一套注入格式、一套状态目录；
- 想加一个“会累的身体”或“会淡的记忆”，要改遍所有宿主；
- 插件一多，上下文互相覆盖，system prompt 越堆越长，缓存全废。

共栖不是“再做一个更大的插件”。它把已有插件拆成**与宿主无关的领域内核**，
再给每个宿主一层薄适配：工具名、注入口径、状态账本只有一套。

## 是什么

一套跨宿主陪伴内核，八个域：

| 域 | 能力 |
|---|---|
| **body** | 触觉、温度、疲劳、饥饿、激素、器官、十二格身体、距离与欲望 |
| **memory** | 只增不改的账本、四路激活度、思量链、转识成智、带出处的事实 |
| **mood** | 每轮模型判定、八维底色、念头、约定、置信门槛与“一次只说一次” |
| **persona** | 角色名、称呼、代词、人设正文、模式与音色 |
| **appearance** | 桌宠 / 桌面娘 / 壁纸 / Live2D 状态与素材接缝 |
| **voice** | TTS / STT 抽象；缺服务时降级为纯文本 |
| **reach** | 主动开口、唤醒池、静默窗、按会话消费 |
| **channel** | OneBot、QQ 私聊白名单、群 @ 窗口、消息补回 |

配套：**14 个统一工具**（6 身体 + 5 记忆 + 3 心情）、五个宿主家族（含 Android DSH Go）、一个可选的跨端状态服务。
核心零第三方依赖，纯 Node ESM；`core/` 不 import 任何 DSH 符号。

## 架构

```text
                ┌──────────── core/ · 与宿主无关 ────────────┐
                │ body │ memory │ mood │ persona             │
                │ appearance │ voice │ reach │ channel      │
                └───────────────▲───────────────▲─────────────┘
                                │               │
        ┌───────────────────────┴───────┐   ┌───┴──────────────────────┐
        │ hosts/dsh    Cordis bundle    │   │ hosts/ios   Fish Pocket  │
        │ hosts/astrbot Python Star     │   │ hosts/napcat OneBot v11  │
        │ hosts/snowluma TS + MCP       │   │                          │
        └───────────────────────────────┘   └──────────────────────────┘
                                │
                    fusion-state（可选，唯一写入口）
                    rev · eventId 幂等 · baseRev 409 · Bearer/CIDR
```

设计原则：

- **宿主适配不写业务公式**；`core/` 可以被任何宿主捡走复用。
- **注入走 `systemPrompt.context` 或消息末尾**，不改 system prompt 本身，保前缀缓存。
- **记忆只增不改**；身体/心情按时间差补衰减，不挂定时器。
- **外部依赖失败只降级**：桥接不可达 → 本地模块；语音缺失 → 文本；通道未配 → 内核照常运转。
- **跨端共享是显式选项**：默认只落本机；要共享时由你提供 VPN/局域网和 token。

## 五个宿主家族

| 宿主 | 形态 | 状态 |
|---|---|---|
| **DSH / DSH Go** | Cordis bundle：工具、注入、Web 路由、事件钩子；设置页入口、左侧导航「共栖」入口 + 主面板；Android 版额外带原生状态条/面板 | ✅ DSH 安装实测；UI 注册/DSH Go 面板测试通过 |
| **AstrBot** | Python Star + HTTP 桥接；不可达时本地心情模块 | ✅ 按 4.24.2+ API 重写；待真机 |
| **NapCat** | 独立 OneBot v11 进程；可选 HTTP token | ✅ 可启动；默认不回注入 |
| **SnowLuma** | TypeScript + MCP 工具镜像 | ⚠️ 骨架；SDK 版本待对齐 |
| **iOS（Fish Pocket）** | 纯 JS 插件；沙盒、无 fork/exec、后台受限 | ✅ 安装/入口 import 已实测；待真机 |

## Bilibili 直播通道

`hosts/bilibili/` 连直播间弹幕：`DANMU_MSG` → 统一入站消息 → 记忆/心情/注入。默认**只读**，不自动评论、不批量 @、不私信；`--echo` 只是联调开关，带 5 秒 + 每分钟 3 条双重限流。

为什么这么克制：2026 年 10 月 B 站评论区被 DSH 插件驱动的「大肥鱼」账号刷屏，网友叫 **「鱼灾」**。起因是 `dsh-bili-scroll` 一类自动评论/读字幕插件；后来社区又做了识别与隐藏工具。共栖不把「会刷屏」当拟人化，只做直播间弹幕，并且默认不替用户发内容。来龙去脉与配置见 [docs/BILIBILI.md](docs/BILIBILI.md)。

```bash
export BILI_COOKIE='SESSDATA=...; bili_jct=...; buvid3=...'
node hosts/bilibili/standalone.mjs --room 12345
```

## 跨端同一份状态

默认每个宿主各写本地 JSON。要让桌面、手机、QQ 共用同一个她，启动 `fusion-state`：

```bash
FUSION_STATE_TOKEN='一长串随机字符' \
  node scripts/state-service.mjs \
  --host 10.8.0.1 --port 12742 \
  --allow 10.8.0.0/24
```

客户端把 `stateService.client.serverUrl` 指到 `10.8.0.1:12742`。
项目**不实现 VPN**：`--host` 填 WireGuard / Tailscale 的接口地址，通道由你提供。

- `eventId` 幂等；`baseRev` 冲突返回 409；批量 `baseRev` 整批拒绝，不会半批。
- 非回环监听必须 Bearer + CIDR；`--trust-proxy` 必须同时启用 bearer。
- POST 只接受 JSON，跨站 Origin 默认拒绝；`/v1/health` 只返回 `{ok:true}`。
- 历史窗口不足时返回 `gap:true` + 完整快照，客户端不会把不完整增量当真。

完整协议、Tunnel 示例和限制见 [docs/STATE-SERVICE.md](docs/STATE-SERVICE.md)。

## 快速开始

**要求**：Node.js ≥ 20（推荐 22）；AstrBot 端另需 Python 3；核心不需要 `npm install`。

```bash
git clone https://github.com/feiyu-whale-05/fusion-companion.git
cd fusion-companion
bash scripts/install.sh
# 没有 bash 时，用 Python 标准库安装器：
# python3 scripts/install.py
```

安装器会校验哈希、跑冒烟，然后让你选宿主：

- **DSH**：选 `1`。装完在 DSH 插件页「添加插件」指向安装目录下的 `hosts/dsh`，重启一次。
- **iOS**：选 `5`。把 `hosts/ios/ios.patch.yml` 的条目并入 `engine/ios.patch.yml`，再构建引擎。
- **NapCat**：选 `3`。运行 `<target>/hosts/napcat/standalone.mjs --napcat ...`。
- **AstrBot**：选 `2`。把目录放进 `AstrBot/data/plugins/`，重载插件。
- **Android DSH Go**：选 `6`。在 DSH Go 终端执行 `dsh plugin --profile web add <target>/hosts/dshgo`，再在 App 插件页启用。
- **Bilibili**：选 `7`。改 `modules.channel.bilibili.enabled=true` 和 `roomId`，再按上面的 `BILI_COOKIE=... node ...` 运行。

手动验证：

```bash
node --test test/smoke.test.mjs
node --test test/state-service.test.mjs
node --test test/core-fixes.test.mjs
node --test test/event-store.test.mjs
node --test test/hosts-client.test.mjs
node --test test/dsh-routes.test.mjs
node --test test/napcat-http.test.mjs
node --test test/client-ui.test.mjs
node --test test/vendor-wiring.test.mjs
node --test test/dshgo.test.mjs
node --test test/bilibili.test.mjs
python3 -m unittest discover -s test -p 'astrbot_bridge_test.py'
```

## 项目状态

这是一个**可安装、可启动的实验性内核**，不是生产级产品：

- ✅ 统一内核、14 工具、宿主骨架；DSH / DSH Go / iOS 安装与入口 import 实测通过。
- ✅ 状态服务：rev、幂等、409、gap、离线队列、Bearer/CIDR、trustProxy、配置脱敏。
- ✅ 人设正文注入、reach 日重置/会话过滤、body_dim 零值、mood 默认维度等审计修复。
- 🚧 12 个上游的源码/接缝已在仓库；`soma`/`feel` 身体与 `ledger` 激活度已接门面，其余 vendor 仍在 `feat/vendor-wiring` 分支继续。
- ⚠️ B 站真实直播间/Cookie、DSH Go 真机、DSH 面板 slot、AstrBot 真机、iOS 真机、Windows 安装器尚未逐项验证。
- ⚠️ 许可证是混合的（MIT + AGPL/GPL/自有许可），分发前读 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 目录

```text
core/                统一内核：common + 八域门面 + vendor 引擎
hosts/               dsh / astrbot / napcat / snowluma / ios
config/default.json  模块开关、注入顺序、stateService
docs/                架构 / 宿主 / 状态服务 / 配置 / 排障 / 状态
scripts/             安装器、状态服务、校验清单
test/                冒烟、状态、事件日志、宿主、核心修复
upstream/            12 仓溯源与许可证
```

## 文档

| 我想…… | 入口 |
|---|---|
| 装到某个宿主 | [docs/HOSTS.md](docs/HOSTS.md) |
| 在 Android DSH Go 里用 | [docs/DSHGO.md](docs/DSHGO.md) |
| 接 B 站直播弹幕 | [docs/BILIBILI.md](docs/BILIBILI.md) |
| 改/换默认人设 | [docs/PERSONA.md](docs/PERSONA.md) |
| 看插件面板设计稿 | [docs/design/plugin-panel.html](docs/design/plugin-panel.html) · [设置页设计](docs/design/settings-panel.html) |
| 多端共享状态 | [docs/STATE-SERVICE.md](docs/STATE-SERVICE.md) |
| 改代码 / 看契约 | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| 查配置字段 | [docs/CONFIG.md](docs/CONFIG.md) |
| 排查故障 | [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) |
| 看哪些还没做完 | [docs/STATUS.md](docs/STATUS.md) · [ROADMAP.md](ROADMAP.md) |

## 参与贡献

见 [CONTRIBUTING.md](CONTRIBUTING.md)。安全问题不要公开提 Issue，走 [SECURITY.md](SECURITY.md)。
第三方许可证与上游署名见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 和
[upstream/manifest.json](upstream/manifest.json)。

## 许可

自研部分 **MIT**；`vendor/`、`bundle/`、`hosts/astrbot/modules/`、`services/memory-brain/`
中的上游代码保留各自许可证（AGPL-3.0 / GPL-3.0 / 自有许可 1.2）。
二次分发前请逐个核对，不要声称整个组合是纯 MIT。

---

<p align="center"><sub>共栖 · 不同的宿主，同一条生命线。</sub></p>
