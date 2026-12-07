# 一键安装脚本

## 跨端状态服务

`state-service.mjs` 不是安装器，是让多个宿主共享同一份状态的独立服务：

```bash
FUSION_STATE_TOKEN='...' node scripts/state-service.mjs --host 10.8.0.1 --allow 10.8.0.0/24
```

它只监听给定的 `host:port`，不实现 VPN；协议、鉴权和 VPN 示例见 [docs/STATE-SERVICE.md](../docs/STATE-SERVICE.md)。

## 启动器对照

| 脚本 | 平台 | 说明 |
| --- | --- | --- |
| `install.sh` | Linux / macOS | 参考实现，完整流程；`install.app`、`install.scpt` 最终都调到它 |
| `install.py` | 跨平台 | 仅标准库；哈希/冒烟/完整包根/import 冒烟，可 `--platform --target --yes` 非交互 |
| `install.ps1` | Windows PowerShell 5.1+ / pwsh | 完整流程，逻辑与 `install.sh` 对齐 |
| `install.bat` | Windows cmd | 入口包装，自动找 `pwsh` / `powershell` 并以 Bypass 执行策略调用 `install.ps1` |
| `install.scpt` | macOS | AppleScript，双击在「终端」里打开并运行 `install.sh` |
| `install.app` | macOS | 应用包双击入口（`Contents/MacOS/fusion-install` → `install.sh`） |

## 安装流程

1. **哈希校验**：按 `SHA256SUMS.txt` 逐个核对仓内文件 SHA-256。
   - 通过 → 进入下一步。
   - 不通过 → 提示「文件有可能损坏」，三选一：
     - **是，继续安装**：带风险继续；
     - **否，停止并重新下载 / 重新克隆**：退出后按 `FUSION_REPO_URL` 重新克隆（未配置则提示手动重下）；
     - **否，停止安装**：直接退出。
2. **冒烟测试门禁**：运行 `node test/smoke.test.mjs`。
   - 通过 → 进入平台选择。
   - 不通过 → 四选一：
     - **给出提示词让 Agent 修复**：按 `fix-prompt.md` 模板填好错误信息与测试输出，整段打印；
     - **提 Issue**：按 `issue-template.md` 填好后写到 `issue-report.md` 并打印；
     - **重新下载 / 重新克隆仓库**；
     - **停止安装**。
3. **平台选择**：冒烟通过后列出 DSH / AstrBot / NapCat / SnowLuma / iOS（Fish Pocket）/ Android DSH Go / Bilibili 直播通道：
   - DSH / DSH Go / NapCat / iOS / Bilibili：复制**完整包根**（`core/ config/ hosts/ scripts/ upstream/` + 根清单），并跑一次入口 import 冒烟；
   - AstrBot：复制 `hosts/astrbot`（Python 端不依赖 JS 内核）；
   - SnowLuma：在仓库内 `npm install && npm run build`。
4. **装完后**：DSH 插件页指向 `<target>/hosts/dsh`；DSH Go 在终端执行 `dsh plugin --profile web add <target>/hosts/dshgo`；Bilibili 配 `modules.channel.bilibili` 后运行 `<target>/hosts/bilibili/standalone.mjs`；iOS patch `name` 指向 `./plugins/fusion-companion-ios/hosts/ios/index.mjs`；NapCat 运行 `<target>/hosts/napcat/standalone.mjs`。

## 模板与清单

- `SHA256SUMS.txt`：哈希清单，由 `build-sums.sh` 生成。改动源码后重新运行：

  ```bash
  bash scripts/build-sums.sh
  ```

- `fix-prompt.md`：Agent 修复提示词模板，占位符 `{{ERROR}}`、`{{TEST_OUTPUT}}`、`{{PLATFORM}}`、`{{NODE}}`、`{{COMMIT}}`、`{{SCRIPT}}` 等。
- `issue-template.md`：Issue 报告模板，同样占位；填好的成品落 `issue-report.md`（不进 git）。

## 非交互安装

```bash
python3 scripts/install.py --platform dsh --target ~/.dsh/plugins/fusion-companion --yes
python3 scripts/install.py --platform bilibili --target ~/fusion-bilibili --yes
```

`--skip-hash` / `--skip-smoke` 只用于明确知道风险的调试；安装失败不会删除已有目标。

## 环境变量

| 变量 | 作用 | 默认 |
| --- | --- | --- |
| `FUSION_REPO_URL` | 哈希 / 测试失败后自动重新克隆的仓库地址 | 空（只提示手动重下） |
| `FUSION_NODE_BIN` | Node 可执行名 / 路径 | `node` |
| `DSH_HOME` | DSH 主端安装根目录 | `~/.dsh` |
| `ASTRBOT_DATA` | AstrBot 数据目录 | `~/AstrBot/data` |
| `NAPCAT_HOME` | NapCat 桥接目录 | `~/fusion-napcat` |
| `FISH_POCKET_ENGINE` | Fish Pocket 引擎目录 | `~/fish-pocket/engine` |

## 注意

- 脚本只做文件放置与构建触发；DSH / AstrBot / SnowLuma 的 patch 条目合并需按各端文档在宿主侧完成，脚本会给出提示。
- iOS 端在本机没有 Fish Pocket 工程时，只完成插件文件放置；patch 合并与引擎构建在 macOS / Xcode 侧完成。
- `issue-report.md` 含本机环境信息，提交 Issue 前请再次脱敏。
