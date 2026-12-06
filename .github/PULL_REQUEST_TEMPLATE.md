## 这个 PR 做了什么

<!-- 一句话说明目的；关联 Issue 用 "Closes #123"。 -->

## 改动类型

- [ ] 新功能
- [ ] 修复
- [ ] 文档
- [ ] 重构 / 性能
- [ ] 宿主适配
- [ ] 许可证 / 第三方组件

## 怎么验证

<!-- 贴命令和结果；涉及状态服务时说明 server/client 角色、是否走 VPN。 -->

```bash
node --test test/smoke.test.mjs
node --test test/state-service.test.mjs
node --test test/hosts-client.test.mjs
python3 -m py_compile hosts/astrbot/bridge.py
```

## 检查清单

- [ ] 没有提交 token、`config.json`、`state/`、聊天记录、真实角色卡或本机路径
- [ ] 改了状态字段时同步更新 `docs/DATA.md`
- [ ] 改了协议/端点时同步更新 `docs/STATE-SERVICE.md`
- [ ] 新增/升级上游时同步更新 `upstream/manifest.json`、`core/VENDOR-NOTICE.md`、`THIRD_PARTY_NOTICES.md`
- [ ] `scripts/SHA256SUMS.txt` 已重新生成并通过
- [ ] 破坏性变更已在 Issue 讨论，并写了迁移说明

## 备注 / 已知限制

<!-- 可选：还没做的部分、需要真机验证的部分。 -->
