# 修复提示词（粘贴给 Agent）

> 安装时冒烟测试未通过。请把下面整段发给具备代码修改能力的 Agent，让它在本仓内定位并修复问题，然后重跑 `node test/smoke.test.mjs` 直到通过。

---

我正在安装 Fusion Companion（以 DSH 为中心的融合陪伴套件），一键安装脚本在冒烟测试门禁处失败。请在当前仓库根目录内完成排查与修复，**不要改动上游 vendor 目录里的许可证声明**，修复后必须让 `node test/smoke.test.mjs` 全部通过。

## 环境信息

- 平台：{{PLATFORM}}
- Node 版本：{{NODE}}
- 安装脚本：{{SCRIPT}}

## 失败现象

```
{{ERROR}}
```

## 冒烟测试完整输出

```
{{TEST_OUTPUT}}
```

## 排查要求

1. 先读 `docs/ARCHITECTURE.md`、`docs/STATUS.md` 与 `core/context.js`，确认内核门面与工具表接线。
2. 对照报错定位是公共件（`core/common/`）、门面（`core/*/facade.js`）还是宿主适配层（`hosts/`）的问题。
3. 修复遵循既有约定：内核不 import 任何宿主符号；外部依赖失败降级到内置状态，不向会话抛异常；跨端工具名/参数语义以 DSH 主端为准。
4. 不要把密钥、本地路径或运行期账本（`*.json.bak`、`~/.fusion` 数据）写进提交。
5. 改完运行 `node test/smoke.test.mjs`，把通过条数与残留警告一并回报。

## 自检清单

- [ ] `node --check` 覆盖改动到的所有 `.js/.mjs`
- [ ] `node test/smoke.test.mjs` 全部 pass
- [ ] `config/default.json`、`upstream/manifest.json` 可被 JSON 解析
- [ ] 未删除任何 `vendor/` 内的 LICENSE
