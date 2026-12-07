# 共栖 · Bilibili 直播通道

`standalone.mjs` 连 B 站直播间 WebSocket，把弹幕交给统一内核。默认只读，不自动发弹幕、不评论视频、不批量 @。

```bash
export BILI_COOKIE='SESSDATA=...; bili_jct=...; buvid3=...'
node standalone.mjs --room 12345
```

- 先在配置里开：`modules.channel.bilibili.enabled=true`，填 `roomId` 和 `keywords`。
- `--echo` 才发弹幕；带 5 秒 + 每分钟 3 条限流，只适合联调，不适合公开大房间。
- `bili_jct` 是 CSRF token，等同账号操作权限，不要提交、不要截图。
- 协议、鱼灾背景与限制见 [docs/BILIBILI.md](../../docs/BILIBILI.md)。
