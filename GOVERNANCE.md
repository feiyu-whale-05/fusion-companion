# 治理

## 当前模式

这是一个**单一维护者**项目：`@feiyu-whale-05` 负责合并、发布与安全响应。
`CODEOWNERS` 目前把所有路径指向维护者；出现长期协作者后再拆分 owner。

## 决策

- 普通 bug/文档：Issue 或 PR 中 lazy consensus；维护者合并即生效。
- 新宿主/新模块：先开 Issue 写清契约、数据目录、许可证和测试方式，再动代码。
- **协议/状态 schema 变更**（`/v1/*`、`docs/DATA.md` 字段、工具名）：必须走 Issue 讨论，
  PR 里写迁移/兼容说明；破坏性变更要保留旧字段读取或提供迁移脚本。
- **许可证变更**：需要维护者明确同意，并更新 `LICENSE`、`THIRD_PARTY_NOTICES.md`、`upstream/manifest.json`。
  上游 `vendor/` 的许可证不能被本项目重新授权。
- **安全**：按 [SECURITY.md](SECURITY.md) 走私密渠道；修复发布前不公开细节。

## 发布

1. CI 全绿（Node 20/22/24、Python 语法、校验和）。
2. `CHANGELOG.md` 增加条目；必要时更新 `ROADMAP.md` / `STATUS.md`。
3. `bash scripts/build-sums.sh` 重新生成并验证 `SHA256SUMS.txt`。
4. 打 tag / 发布说明；涉及状态 schema 时写迁移提示。

## 行为

参与即同意 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。维护者可以以项目健康为由拒绝或回退变更，
但应在 Issue/PR 里给出理由。
