# 安全策略

## 支持范围

当前维护 `0.1.x`。更早的提交/分支不承诺安全修复。

## 报告漏洞

请使用 GitHub 的私密安全公告：

<https://github.com/feiyu-whale-05/fusion-companion/security/advisories/new>

不要在公开 Issue 里贴 token、内网地址、聊天记录、角色卡或可复现的凭据。
如果 GitHub 安全公告不可用，请通过维护者 GitHub 主页上的联系方式私下联系。

报告里尽量包含：

- 受影响版本/commit、宿主（DSH / iOS / AstrBot / NapCat / SnowLuma）；
- 复现步骤与影响（读状态、写状态、越权、泄露、拒绝服务）；
- 是否涉及 `stateService` 的 token/CIDR/TLS 配置；
- 你建议的修复方向（可选）。

## 重点威胁模型

Fusion Companion 会在本机保存高度私密的状态：身体、记忆、心情、角色卡、约定。
`fusion-state` 把这些状态暴露成一个 HTTP 服务，因此以下边界按「默认不安全」处理：

- **token 不是可选项**：非回环监听必须 `auth.mode=bearer` + `allowCidrs`，否则启动器拒绝启动。
  唯一例外是显式的 `--insecure`（打开 `auth.allowAnonymous`），只应在完全隔离的 VPN 内网临时使用。
- **VPN 不是认证**：WireGuard/Tailscale 只提供网络隔离；token、TLS、CIDR 仍要配。
- **不要暴露 12742 到公网**：需要远程时用 VPN 或 Cloudflare Tunnel/反代，并加 TLS。
- **状态目录含隐私**：`$FUSION_HOME` 下的 JSON 不要提交、不要打包进公开镜像；备份也要按隐私数据处理。
- **桥接兼容端点**：AstrBot / SnowLuma 走 `/api/fusion/*`，没有 `eventId/baseRev`，并发保护弱于 `/v1/events`。
- **第三方上游**：`vendor/` 中的代码有各自许可证与上游安全问题，请同时关注对应仓库。

## 不在范围内

- DSH 宿主本身、AstrBot、NapCat、SnowLuma、QQ/微信平台的安全问题；
- 用户自己配置的 VPN、反向代理、TLS 证书；
- 用户把 token/状态文件主动发到公开渠道造成的泄露；
- 身体/器官仿真的「医学正确性」——它是工程假设，不是医疗建议。

## 响应

维护者会尽量在 7 天内确认收到，30 天内给出修复或缓解计划；这是尽力而为的承诺，不是 SLA。
修复发布后会在 [CHANGELOG.md](CHANGELOG.md) 记录（不泄露利用细节）。
