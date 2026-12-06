# 支持

## 先看文档

| 我想…… | 入口 |
|---|---|
| 了解项目结构 | [README.md](README.md)、[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| 装到 DSH / AstrBot / NapCat / SnowLuma / iOS | [docs/HOSTS.md](docs/HOSTS.md) |
| 让多个端共享同一份状态 | [docs/STATE-SERVICE.md](docs/STATE-SERVICE.md) |
| 查状态字段与存档纪律 | [docs/DATA.md](docs/DATA.md) |
| 看哪些已经做了、哪些还是骨架 | [docs/STATUS.md](docs/STATUS.md) |
| 排查常见故障 | [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) |
| 看变更记录 / 路线图 | [CHANGELOG.md](CHANGELOG.md)、[ROADMAP.md](ROADMAP.md) |

## 提问

- **Bug / 功能请求**：用 [Issues](https://github.com/feiyu-whale-05/fusion-companion/issues)，优先用模板。
- **安全问题**：不要公开提 Issue，按 [SECURITY.md](SECURITY.md) 走私密渠道。
- **第三方上游问题**：DSH 宿主、AstrBot、NapCat、SnowLuma、各 vendor 引擎的问题请先到对应仓库查。

提问时请附：版本/commit、宿主、`config.stateService.role`、最小复现、脱敏后的日志。
**不要**贴 token、内网 IP、聊天原文、角色卡、真实 QQ 号或状态 JSON 全文。

## 项目状态

这是一个**实验性融合骨架**，不是成熟产品：部分 vendor 引擎还没接完，安装脚本仍是骨架，
iOS 端待真机联调。先读 [docs/STATUS.md](docs/STATUS.md) 再判断是否适合你的场景。
