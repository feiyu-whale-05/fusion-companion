# 第三方源码归属说明（VENDOR NOTICE）

`vendor/` 目录保留上游项目源码，供统一内核调用。融合套件自研门面/接线代码与上游引擎源码分离；
各引擎的许可证随上游保留，二次分发须遵守对应许可证。完整溯源见 `../upstream/manifest.json`。

| vendor 目录 | 上游仓库 | 许可证 |
| --- | --- | --- |
| `body/soma/vendor/` | https://github.com/Tlr18348452080-hub/dsh-soma | MIT |
| `body/zones/vendor/` | https://github.com/zxhahhhh/universal-body-clock | MIT |
| `body/feel/vendor/` | https://github.com/05shizuku/shihai（dsh-body 子包） | MIT |
| `memory/ledger/vendor/` | https://github.com/05shizuku/shihai（core/ + dsh-remember 口径） | MIT |
| `memory/evolving/vendor/` | https://github.com/DSH-Raising-Plan/dsh-mnemosyne | AGPL-3.0-or-later |
| `memory/palace/vendor/` | https://github.com/wz20/dsh-dafeiyu-dot（memory 系列） | MIT |
| `mood/model-judge/vendor/` | https://github.com/Yuuyuko-uu/dsh-feiyu-mood | 上游插件许可 1.2（见 vendor/LICENSE） |
| `voice/vendor/` | https://github.com/wz20/dsh-dafeiyu-dot（speech 系列） | MIT |
| `reach/vendor/` | https://github.com/05shizuku/shihai（dsh-reach 子包） | MIT |
| `channel/vendor/` | https://github.com/05shizuku/shihai（dsh-qq-bridge 子包） | MIT |

未迁入源码的上游（dsh-her、dsh-pet、dsh-body、dsh-nexttavern、memory-brain）以捆绑包/独立服务方式接入，
来源与接缝记录在 `../upstream/manifest.json`。
