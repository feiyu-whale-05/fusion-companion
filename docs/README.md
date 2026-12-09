# 文档索引

在线介绍页（中英双语）：<https://feiyu-whale-05.github.io/fusion-companion/>

| 文档 | 内容 |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | 分层、事件总线、注入、工具面、状态服务位置 |
| [HOSTS.md](HOSTS.md) | DSH / DSH Go / AstrBot / NapCat / SnowLuma / iOS 的契约与安装 |
| [DSHGO.md](DSHGO.md) | Android DSH Go：原生状态条/面板、安装、降级 |
| [BILIBILI.md](BILIBILI.md) | B 站直播弹幕：协议、配置、鱼灾背景与安全边界 |
| [PERSONA.md](PERSONA.md) | 默认蓝色大肥鱼人设：来源、压缩范围、覆盖方式 |
| [design/plugin-panel.html](design/plugin-panel.html) | 共栖插件面板高保真 HTML 设计稿（左侧导航入口 + 主面板） |
| [design/settings-panel.html](design/settings-panel.html) | 独立的插件设置页设计稿（模块/人设配置） |
| [STATE-SERVICE.md](STATE-SERVICE.md) | 跨端共享状态：协议、鉴权、VPN 示例、限制 |
| [CONFIG.md](CONFIG.md) | 配置文件位置、modules/inject/hosts/stateService 字段 |
| [DATA.md](DATA.md) | 状态目录、字段、存档纪律、时间补推 |
| [MAPPING.md](MAPPING.md) | 12 个上游 → 融合模块 / 工具对照 |
| [STATUS.md](STATUS.md) | 已完成、骨架、待办与下一步 |
| [TROUBLESHOOTING.md](TROUBLESHOOTING.md) | 常见故障：插件没生效、401/403/409、iOS 后台、校验失败 |

## 按任务找

- **第一次装**：根目录 [README.md](../README.md) → [HOSTS.md](HOSTS.md)；Android 看 [DSHGO.md](DSHGO.md)。
- **多端共享**：[STATE-SERVICE.md](STATE-SERVICE.md) → [TROUBLESHOOTING.md](TROUBLESHOOTING.md)。
- **改代码**：[ARCHITECTURE.md](ARCHITECTURE.md) → [STATUS.md](STATUS.md) → [CONTRIBUTING.md](../CONTRIBUTING.md)。
- **看许可证**：[THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)、[upstream/manifest.json](../upstream/manifest.json)。
