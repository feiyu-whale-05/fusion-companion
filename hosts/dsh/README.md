# Fusion Companion · DSH 主端

这是融合套件的 DSH bundle 入口。安装时把 **完整包根** 放在某个目录，然后在 DSH 插件页
「添加插件」指向 `<包根>/hosts/dsh`。

- `index.js`：Host 半端；注册 14 个统一工具、注入段、`/api/fusion/*` 路由、会话事件。
- `client.js`：设置页「共栖」导航（label + icon），左侧边栏底部入口与浮层面板；读 `/api/fusion/state`。
- `routes.js`：`/api/fusion/state`、`/api/fusion/config`；GET 脱敏 token，POST 同源 JSON + 白名单。
- `cordis.patch.yml`：bundle patch；`name: ./index.js`。
- 依赖 `../../core/`、`../../config/`，所以不能只复制 `hosts/dsh` 到空目录。

装完重启一次 DSH。
