# 数据与账本约定

## 目录布局

```
$FUSION_HOME/                     # 环境变量优先；否则 $DSH_HOME/fusion；再退 ~/.fusion
├── body/        state.json       # 身体门面聚合状态（欲望/距离/八维/格子/体感）
├── memory/      ledger.json       # 账本条目 + 思量链 + 已提炼的智
├── mood/        state.json        # 心情值/七维/时间线/念头/约定
├── persona/     state.json        # 角色名/称呼/代词/人设文本/模式/音色/人设卡
├── appearance/  state.json        # 桌宠/桌面娘开关与状态、待办、睡觉
├── reach/       state.json        # 待递出的话/唤醒池计数/静默窗锚
├── channel/     会话缓存           # 群开窗状态等（运行态为主）
├── state-service/                 # 跨端状态服务（server 角色）
│   ├── events.jsonl               # 事件日志：rev / eventId / type / payload
│   │                              # 启动时自动截断未写完的尾部半条
│   └── meta.json                  # rev 快照（events 才是权威）
├── state-client/                  # client 角色的本地缓存
│   └── <device>.json              # 最近一次 state / injection / tools
└── config/      config.json        # 用户覆盖配置（默认骨架在 config/default.json）
```

## 存档纪律（沿用上游各账本插件）

1. **写盘安全**：先写 `.tmp` 再改名；旁边留 `.bak`、`.bak2` 两份旧档。
2. **坏值修复**：能解析 → 迁移 → 补默认 → 逐字段夹范围，修完就地写回并记 `repairs`；解析不了/不是对象 → 留档 `corrupt-<时间戳>` 后从空白起，旧文件不删。
3. **新 schema 只读**：文件版本比代码新，只展示不覆盖。
4. **append-only 记忆**：账本旧条不改不删；转智后盖 `transformed` 旗，原种子保留指路。
5. **分量只在写入时给**（0–1）；淡出靠半衰期，不改历史值。

## 时间补推

- 不挂定时器：读/写时按「上次落盘 → 现在」一次性把衰减走完。
- 单次补推上限 24h；超过部分不再补（压痕/红/余温本就退干净）。
- 钟差 > 90s 记一笔外部动表，不进账本。
- 睡眠时段不计入残留记忆衰减（睡一觉不该把睡前的事忘掉）。

## 状态字段要点

### 身体 `body/state.json`
- `libido` 0–100，基线 12；`distance`：隐没/靠近/隔布/贴肤。
- `dims` 八维：亲密/信任/警觉/疲惫/自制/敏感/羞/放松，起手 50。
- `vitals`：hunger/thirst/fatigue/warmth/sleepDebt，0–100。
- `zones` 十二格：脸/口腔/颈肩/胸/腰/小腹/臀/下面/手/腿/脚/背。

### 记忆 `memory/ledger.json`
- `entries[]`：`id,text,weight,source,truthStatus,tags,refs,createdAt,lastRecalledAt,recallCount,status`。
- `truthStatus`：observed 观察 / stated 陈述 / inferred 推断。
- `thoughts[]`：思量链，`prevSelf` 串演化史；`wisdoms[]`：转识成智。

### 心情 `mood/state.json`
- `mood` 0–100，基线 70，无底线；`dims` 七+一维：happy/calm/sweet/heartache/worry/sad/jealous/angry。
- `timeline[]`：`at,delta,dims,why,confidence,announced,confident`。
- `thoughts[]` 念头；`promises[]` 小约定；兑现记 `fulfilledAt`。

## 外部记忆服务（memory-brain）

- 默认关闭；`config.modules.memory.externalService` 配 `enabled/baseUrl/token`。
- 服务自管原话库/索引/摘要/面板；内核只做召回与上下文衔接。
- 派生主张仍需结合原话核实；引用跨度有效 ≠ 主/谓/值都已被语义证明。

## 隐私与清理

- 所有数据默认只落本机；不上报使用数据。
- 卸载不自动删账本；清理时按目录手动删除对应 JSON 与备份。
- 通道白名单、群 @ 策略、静默窗在 `config.modules.channel` 与 `config.modules.reach`。
