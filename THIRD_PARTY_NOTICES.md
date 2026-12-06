# 第三方组件与许可证

本仓库**自研代码**（门面、宿主适配、状态服务、脚本、文档）使用 [MIT](LICENSE)。

`vendor/`、`bundle/`、`hosts/astrbot/modules/`、`services/memory-brain/` 中保留了上游项目的源码或接缝。
它们**不是 MIT**，二次分发/商用前必须逐个核对上游许可证。完整清单以
[upstream/manifest.json](upstream/manifest.json) 为准；本文件只是摘要，不是法律意见。

## 源码迁入（vendored）

| 路径 | 上游 | 许可证 | 备注 |
|---|---|---|---|
| `core/body/soma/vendor/` | [dsh-soma](https://github.com/Tlr18348452080-hub/dsh-soma) | MIT | 微分方程身体引擎 |
| `core/body/zones/vendor/` | [universal-body-clock](https://github.com/zxhahhhh/universal-body-clock) | MIT | 十二格/八维/欲望 |
| `core/body/feel/vendor/` | [shihai](https://github.com/05shizuku/shihai)（dsh-body 子包） | MIT | 体感/受识 |
| `core/memory/ledger/vendor/` | [shihai](https://github.com/05shizuku/shihai)（dsh-remember） | MIT | 只增账本/思量/转智 |
| `core/memory/evolving/vendor/` | [dsh-mnemosyne](https://github.com/DSH-Raising-Plan/dsh-mnemosyne) | **AGPL-3.0-or-later** | 演化记忆 |
| `core/memory/palace/vendor/` | [dsh-dafeiyu-dot](https://github.com/wz20/dsh-dafeiyu-dot) | MIT | 记忆宫殿 |
| `core/mood/model-judge/vendor/` | [dsh-feiyu-mood](https://github.com/Yuuyuko-uu/dsh-feiyu-mood) | **上游插件许可 1.2**（见 `vendor/LICENSE`） | 模型判心情 |
| `core/voice/vendor/` | [dsh-dafeiyu-dot](https://github.com/wz20/dsh-dafeiyu-dot) | MIT | 语音链路 |
| `core/reach/vendor/` | [shihai](https://github.com/05shizuku/shihai)（dsh-reach） | MIT | 主动触达 |
| `core/channel/vendor/` | [shihai](https://github.com/05shizuku/shihai)（dsh-qq-bridge） | MIT | OneBot 通道 |
| `hosts/astrbot/modules/` | [astrbot_plugin_fish_heart](https://github.com/Vivy33/astrbot_plugin_fish_heart) | MIT | 九维心情/念头/约定/梦 |

## 捆绑包 / 独立服务（不内嵌源码）

| 上游 | 许可证 | 接入方式 |
|---|---|---|
| [dsh-her](https://github.com/AIcivilization/dsh-her) | MIT | bundle，DSH patch 挂载 |
| [dsh-pet](https://github.com/PC2005-cloud/dsh-pet) | MIT | bundle，桌宠素材/渲染 |
| [dsh-body](https://github.com/P-A-N-52/dsh-body) | MIT | bundle，器官参数 |
| [dsh-nexttavern](https://github.com/a86582751/dsh-nexttavern) | **GPL-3.0-only** | 可选伴侣包，随包遵守 GPL |
| [memory-brain](https://github.com/peterpoal134/memory-brain) | **AGPL-3.0-only** | 独立 Python 服务，HTTP 接入 |

## 合规提示

- **AGPL-3.0**（memory-brain、dsh-mnemosyne）：如果分发修改版或通过网络提供服务，需要按 AGPL 提供对应源码；
  不要把这部分静态链接/合并进闭源分发。
- **GPL-3.0**（dsh-nexttavern）：作为整体分发时，GPL 部分的源码与许可证要随包提供；不要声称整个组合是纯 MIT。
- **自有许可 1.2**（dsh-feiyu-mood）：不是 OSI 标准开源；商用/再分发前读 `vendor/LICENSE`，必要时联系上游。
- 上游 LICENSE 文件已保留在对应目录；不要删除或替换。
- 本项目不是法律意见；有商业分发计划时请让法务复核。

## 变更流程

新增/升级上游时，同时更新：

1. `upstream/manifest.json`（仓库、许可证、模块、路径、工具）；
2. `core/VENDOR-NOTICE.md`（vendor 表）；
3. 本文件；
4. 对应 `vendor/LICENSE` 与来源说明。
