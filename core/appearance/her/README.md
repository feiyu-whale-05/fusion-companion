# 捆绑对接 · dsh-her（桌面娘）

上游：https://github.com/AIcivilization/dsh-her （MIT）

## 为什么不内嵌

dsh-her 是自包含的桌面/前端包（桌面程序、壁纸渲染、语音、皮肤素材、像素表情管线，约 150–210MB 运行体）。
融合套件不复制其素材与渲染代码，只在门面层保留共享状态与事件联动：

- 工作状态档位（idle / talking / working / sleeping）→ `AppearanceFacade.setState`
- 主动开口开关、夜间免打扰 → `config.modules.appearance.her`
- 角色人设 / 称呼 / 音色 → 与 `PersonaFacade` 对齐

## 接入方式

DSH 端通过 cordis patch 一并挂载上游 dsh-her 包；融合内核的会话事件（心情、身体、待办）经总线推给外观层。
独立桌面模式由上游包自身提供；本仓不重新打包 Electron 体。
