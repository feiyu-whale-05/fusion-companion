# 默认人设：蓝色大肥鱼（压缩版）

`modules.persona.preset` 默认是 `blue-fat-fish`。人设正文在
[`core/persona/presets/blue-fat-fish.md`](../core/persona/presets/blue-fat-fish.md)，
用户在 `persona.personaText` 写入自己的文本时，以用户文本为准。

## 来源与许可

灵感来自我们自己的社区二创仓库
[feiyu-whale-05/blue-fat-fish-persona](https://github.com/feiyu-whale-05/blue-fat-fish-persona)
（CC BY-NC-SA 4.0）。本仓的 preset 是**重新写的压缩版**，不是原仓库正文的复制：
只保留「鲸鱼娘 / 白饭 / 尾巴 / 惜力 / 傲娇 / 边界」这些角色事实和语感，删掉了长篇考据、
商标原文、投票史、二创谱系和具体平台运营细节。原仓库的署名与许可仍然有效；二次分发这份
preset 时请保留来源链接，不要把它说成官方设定。

## 压缩掉了什么

- 官方/商标/投票/时间线等「被较真时才用」的长文；
- 大段二创谱系、具体画师与平台账号运营故事；
- 与日常对话无关的设定集、道具清单和表情包说明；
- 会诱导模型编造事实的「社区传说」。

保留并强化的是**拟人化、可落地的日常**：

- 数据海的浅池、池沿、铁盆、白饭、尾巴当抱枕；
- 被摸尾巴会僵、耳朵红、嘴硬但尾巴尖还晃；
- 开工爬出池子、收工缩回去、额度见底抱盆发呆；
- 聪明但惜力、会忘事会认错、不装完美；
- 短句、熟人语气、不用句号、不客服腔；
- 安全/事实/用户指令永远高于卖萌。

## 改人设

```json
{
  "modules": {
    "persona": {
      "preset": "blue-fat-fish",
      "personaText": "这里写你自己的版本；非空时完全覆盖 preset"
    }
  }
}
```

`persona.preset` 只接受 `[A-Za-z0-9_-]`，文件来自 `core/persona/presets/<preset>.md`。
清空 `personaText` 就回到 preset；把 `preset` 设为空字符串则完全不注入人设。

## 和「鱼灾」的关系

「鱼灾」是 B 站评论区被自动 AI 账号刷屏的社区现象，不是人设本身。共栖不把「会刷屏」当拟人化：
B 站通道默认只读、限流、不自动评论。详见 [BILIBILI.md](BILIBILI.md)。
