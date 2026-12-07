# Android · DSH Go 支持

[DSH Go](https://github.com/ccch1mneyyy/dsh-Go) 是 Android 上的 DeepSeek Harness 客户端：本机引擎仍然是 DSH，所以共栖不需要重写一套业务逻辑，只需要：

1. 复用 `hosts/dsh` 的 Host 半端；
2. 给 App 一份 `dshGo` 声明；
3. 用 `ctx.dshGo` 注册原生状态条和面板。

包在 [`hosts/dshgo/`](../hosts/dshgo/)。

## 安装

安装器选：

```text
6) Android DSH Go
```

或手动把**完整包根**（含 `core/`、`config/`、`hosts/`）放到 DSH Go 可访问的目录，然后在 DSH Go 的终端执行：

```sh
dsh plugin --profile web add /绝对路径/fusion-companion/hosts/dshgo
```

回到 App 的插件页启用。原生状态条在输入框上方，面板在对话详情页「插件」和「全部功能」里。

> 不要把 `hosts/dshgo` 单独拷到空目录：它 import `../dsh/index.js` 与 `../../core/`。
> 也不要和 `hosts/dsh` 同时装进同一个 profile，两者会注册同一套工具。

## App 里看到什么

| 位置 | 内容 | 来源 |
|---|---|---|
| 输入框上方状态条 | `共栖 · 心情 NN` | `dshGo.contributes.composer.strip` + `ctx.dshGo.strip` |
| 对话详情页「插件」/「全部功能」 | 心情、记忆、工具、距离、欲望快照 | `dshGo.contributes.panels` + `ctx.dshGo.panel` |
| 普通工具 | 14 个统一工具，与桌面端同名同参 | `hosts/dsh` 的 `apply` |

原生视图只读，不申请剪贴板、消息正文或无障碍权限；数据在打开面板/订阅状态条时推一次；不做后台定时器。

## 降级

- 普通 DSH / 旧版 DSH Go 没有 `dshGo` 服务：`ctx.inject(['dshGo'])` 回调不执行，原生 UI 不出现，工具与注入照常。
- 没有 DSH Go 桥接的远程主机：同上；网页/终端仍可用 `/api/fusion/state`。
- 面板视图解析失败：App 显示插件问题条目，不会影响工具调用。

## 自查

```sh
node --test test/dshgo.test.mjs
node scripts/check-install.mjs hosts/dshgo/index.js
```

DSH Go 自带的 `plugin-kit` 也可以在 DSH Go 仓库里跑：

```sh
node sdk/plugin-kit/bin/check.mjs /绝对路径/fusion-companion/hosts/dshgo --load
```

它会检查 `dshGo` 清单、视图绑定与宿主半端能否加载。注意 `check` 的 `--load` 会执行插件代码，仍不是代码沙箱。

## 版本

- 协议：`dshGo.v = 1`
- `engines.dsh`：`>=0.2.1-rc.2 <0.3.0-0`
- Node：`>=22.19`（DSH Go 本机引擎的要求）
- 桥接要求：DSH Go 本机引擎自带 `dshGo` 服务；远程主机需自行安装 `dsh-go-bridge`。

## 许可

DSH Go 本体是 AGPL-3.0；本仓库只通过公开插件协议对接，不复制其代码。`hosts/dshgo` 仍是本仓库 MIT 部分。
