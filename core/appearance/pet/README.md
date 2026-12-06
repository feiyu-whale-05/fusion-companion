# 捆绑对接 · dsh-pet（桌宠）

上游：https://github.com/PC2005-cloud/dsh-pet （MIT）

## 为什么不内嵌

dsh-pet 是「提示词配方 → 素材生成链 → 插件」三件套，含 100+ 段透明动画素材与物理/渲染代码（千余文件）。
融合套件不复制动画素材，门面层保留：

- 多开 / 大小位置开关 → `config.modules.appearance.pet`
- 工作状态联动动画、头顶气泡 → `AppearanceFacade.setState`
- 待办事项（一句话 + 到期时间，临近加密提醒）→ `AppearanceFacade.addTodo`
- 睡觉 / 碎碎念 / 语音 / 余额 / 天气 由上游包提供，事件经总线互通

## 接入方式

DSH 端随 cordis patch 挂载上游 dsh-pet；独立模式（Windows/Linux 绿色包）由上游 Release 提供。
