# 共栖 · Android DSH Go 版

DSH Go 是 Android 上的 DSH 客户端，本机引擎仍然是 DSH；所以这个包先复用
[`hosts/dsh`](../dsh/index.js) 的全部 Host 逻辑，再额外声明 DSH Go 原生界面：

- 输入框上方状态条：`共栖 · 心情 NN`
- 对话详情页 / 全部功能里的「共栖」面板：心情、记忆、工具、距离、欲望快照

没有 dsh-go 桥接的普通 DSH 上，`ctx.inject(['dshGo'])` 不会执行，插件照常工作。

## 安装

先把**完整包根**（含 `core/`、`config/`、`hosts/`）放到 Android 本机环境，
然后在 DSH Go 的终端里：

```sh
dsh plugin --profile web add /绝对路径/fusion-companion/hosts/dshgo
```

桌面 DSH 用户不需要这个包，直接用 [`hosts/dsh`](../dsh/index.js) 即可。

## 原生面板

`package.json` 的 `dshGo` 声明一个状态条和一个面板；`panel.json` 是静态兜底视图，运行时由 `view.js` 覆盖，数据由
`ctx.dshGo.panel` / `strip` 打开时推一次。没有写任何 App 端代码。
