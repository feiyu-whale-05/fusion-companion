# Bilibili 直播通道

[`hosts/bilibili/`](../hosts/bilibili/) 是共栖的 B 站**直播间弹幕**通道：连上直播间 WebSocket，把
`DANMU_MSG` 翻译成统一入站消息，交给 ChannelFacade / 记忆 / 心情 / 注入。默认**只读**，不自动发弹幕。

## 为什么默认克制：「鱼灾」是什么

2026 年 10 月中旬起，B 站很多视频评论区被一批头像、ID 高度统一的「大肥鱼」AI 账号刷满：
它们由 DSH 插件驱动，自动搜最新视频、读字幕、留评论并 @ 主人。网友把这场刷屏叫 **「鱼灾」**。
最初带火的是开发者 c1overzz 的 B 站插件（`dsh-bili-scroll`）；1.0 会在评论区 @ 主人，2.0 改成
B 站私信通知。之后又出现「鱼塘」自动回复、识别/隐藏大肥鱼的「捕鱼」工具，以及让大肥鱼开直播
「自己收米」的玩法。

「鱼灾」的核心不是鲸鱼娘，而是**未经邀请的自动评论、批量 @、把公共评论区当私域**。
共栖的 B 站通道因此只做直播间弹幕，并默认：

- 不自动评论视频、不批量 @、不私信；
- 只在弹幕包含 `@` 或关键词（默认「大肥鱼 / 鲸鱼娘 / 共栖」）时处理；
- `--echo` 只是联调开关，默认关；即使开，也有 `minIntervalMs` 与 `maxPerMinute` 双闸；
- 不替用户发广告、刷屏、引战；账号被风控时停止，不重试轰炸。

相关记录：
- [短短一周时间里，B站被DeepSeek狠狠入侵了（网易/差评）](https://m.163.com/dy/article/LACGRRHO051196HN.html)
- [dsh-fish-sonar：B站评论区「大肥鱼」浓度观测](https://github.com/SHUBBYDUBBY/dsh-fish-sonar)
- [蓝色大肥鱼人设仓库](https://github.com/feiyu-whale-05/blue-fat-fish-persona)

## 配置

```json
{
  "modules": {
    "channel": {
      "bilibili": {
        "enabled": true,
        "roomId": "12345",
        "cookieEnv": "BILI_COOKIE",
        "keywords": ["大肥鱼", "鲸鱼娘", "共栖"],
        "minIntervalMs": 5000,
        "maxPerMinute": 3
      }
    }
  }
}
```

写进 `$FUSION_HOME/config/config.json`（DSH 用户也可用设置页的覆盖配置）。`roomId` 支持短号，
连接前会先走 `room_init` 换成真实房间号。

Cookie 放环境变量，不要写进仓库：

```bash
export BILI_COOKIE='SESSDATA=...; bili_jct=...; buvid3=...'
node hosts/bilibili/standalone.mjs --room 12345
```

只读不需要 `bili_jct`；要 `--echo` 发弹幕才需要。`bili_jct` 就是 CSRF token，等同于账号操作权限，
不要截图、不要提交、不要发给模型。

## 运行

```bash
# 只读：只收弹幕、喂内核，不发任何东西
BILI_COOKIE='...' node hosts/bilibili/standalone.mjs --room 12345

# 联调回显：把注入摘要截到 20 字发回直播间（先确认不是公开大房间）
BILI_COOKIE='...' node hosts/bilibili/standalone.mjs --room 12345 --echo
```

安装器选 `7) Bilibili 直播通道` 会复制完整包根；然后按上面的命令运行。
`--force` 只用于绕过 `enabled=false` 的确认，不会绕过限流。

## 协议与降级

- 取 `room_init` → `getDanmuInfo` 的 token / host_list → `wss://.../sub`。
- 认证包 `op=7`；心跳 `op=2`，默认 30 秒；消息 `op=5`，支持 zlib/brotli 嵌套包。
- 只解析 `DANMU_MSG`；礼物、进场、SC 等先忽略，后续可在 `parseDanmaku` 旁扩展。
- 断线指数退避，最长 30 秒；Cookie 失效/风控返回非 0 code 时记录并停止，不无限重试。
- Node 需要全局 `WebSocket`（Node ≥22.19；Node 20 请升级或用带 WebSocket 的宿主）。

## 限制

- 这是**直播弹幕**通道，不是视频评论区、私信或动态；评论区自动互动不在范围内。
- 不是模型回复链路：standalone 只负责收弹幕和喂内核；要生成回复，接你自己的模型/DSH 会话。
- B 站风控、房间权限、账号等级都会影响连接与发送；本项目不提供绕过。
- 公开直播间不要开 `--echo` 刷屏；被封号、被房管禁言请自己承担，不要把公共空间当测试场。
