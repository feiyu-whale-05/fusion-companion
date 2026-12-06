# 贡献指南

感谢你愿意参与 Fusion Companion。这个项目把多个 DSH / AstrBot / QQ 陪伴插件收敛到一套内核，
所以「改哪里」比「改多少」更重要。提 PR 前请先读 [ARCHITECTURE.md](docs/ARCHITECTURE.md) 和 [STATUS.md](docs/STATUS.md)。

## 先确认边界

- **自研代码 MIT**；`vendor/` 里的上游代码保留各自许可证（AGPL/GPL/自有许可），不要重新授权、不要删除版权头。
- **`core/` 不 import 任何 DSH 符号**。宿主适配放在 `hosts/`，内核只依赖 Node 标准库。
- **状态只从门面进**：宿主不要直接 `saveJson`，走 `FusionContext` / `StateClient`；新增字段先改 `docs/DATA.md`。
- **大体积素材不内嵌**：dsh-her / dsh-pet / dsh-body / dsh-nexttavern / memory-brain 以 bundle 或 service 接入，保持接缝，不要把素材搬进 `core/`。
- **新增上游**：同时更新 `upstream/manifest.json`、`core/VENDOR-NOTICE.md`、`THIRD_PARTY_NOTICES.md`，并保留上游 LICENSE。

## 开发环境

- Node.js **>= 20**（推荐 22，见 `.nvmrc`）；内核零依赖，不需要 `npm install`。
- Python 3 仅用于 `hosts/astrbot/` 的桥接语法检查。
- SnowLuma 端需要 `cd hosts/snowluma && npm install && npm run build`。

```bash
node --test test/smoke.test.mjs
node --test test/state-service.test.mjs
node --test test/hosts-client.test.mjs
python3 -m py_compile hosts/astrbot/bridge.py
```

改了源码后重新生成哈希清单，并确认通过：

```bash
bash scripts/build-sums.sh
sha256sum -c scripts/SHA256SUMS.txt
```

## 提交与 PR

- 提交信息用 Conventional Commits：`feat(state): ...`、`fix(hosts/ios): ...`、`docs: ...`。
- 一个 PR 只做一件事；包含行为变化时补测试，包含状态字段时补 `docs/DATA.md`。
- PR 描述写清：改了什么、为什么、怎么验证、是否影响许可证/数据格式。
- 不要提交 `config.json`、`state/`、`*.bak`、token、聊天记录、真实角色卡或本机路径。
- 破坏性变更（状态 schema、工具名、协议端点）先在 Issue 里讨论，并在 PR 里写迁移说明。

## 安全问题

不要用公开 Issue 报告安全漏洞，按 [SECURITY.md](SECURITY.md) 走私密渠道。

## 行为准则

参与本项目即表示同意 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。
