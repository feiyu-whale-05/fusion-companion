# 捆绑伴侣包 · dsh-nexttavern（长篇角色扮演酒馆）

上游：https://github.com/a86582751/dsh-nexttavern （GPL-3.0-only）

## 定位

NextTavern 是 DSH 的长篇角色扮演插件：社区卡导入、作者开场、作者前端表单/按钮/状态栏、
MVU 数值状态机、Ruby 额外分析、结构化世界书与 EJS、社区预设正则、原生创作/世界线/侧聊/导出。

## 融合方式

该包体积大、自包含（近 3000 文件），不内嵌进内核。作为**可选伴侣包**在 DSH 端经 cordis patch 挂载：

- 角色卡 / 世界书状态与内核记忆门面互通：卡内设定经 `MemoryFacade` 落账；剧情数值走上游 MVU 状态机。
- 心情/身体段注入与酒馆剧情上下文并存，分段 order 见 `config.inject`。
- 许可证 GPL-3.0-only：随包分发时须遵守其条款。

## 启用前提

DSH ≥ 0.2.2-rc.5；Web / 官方 Windows Desktop。迁移旧环境前先导出卡片与手稿。
