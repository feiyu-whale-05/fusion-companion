# 上游 → 融合模块对照表

## 身体域 body

| 上游 | 能力 | 融合位置 | 对接方式 |
| --- | --- | --- | --- |
| dsh-soma | 42 皮肤分区/压强/温度/C-tactile/重力/内脏/昼夜/稳态/激素/脑干/耳/眼/月经/代谢/睡眠分期/残留记忆；微分方程自走；`soma_do`/`soma_note`；输出预算随状态 | `core/body/soma/vendor/` | 引擎源码迁入；经 `BodyFacade` 事件入口与注入行对外；工具并入统一 `body_*` |
| universal-body-clock | 十二格/八维/欲望/情绪余温/距离；六工具；读话落账；热红传导；夜间敏感；不应期；湿与绷 | `core/body/zones/vendor/` | 引擎源码迁入；门面复用其状态契约与工具口径 |
| dsh-body | 分钟级器官生理仿真；吃喝/运动/睡眠/冷热；多身体绑定；本地 gateway；自然语言动作翻译官；味觉口感反馈 | `core/body/organs/`（seam） | 捆绑包对接；门面留器官事件与多身体绑定接口；参数文件不内嵌 |
| shihai dsh-body | 饭点饿/熬夜困；被夸开心被骂难受；只说体感不报数字；受识（身心互绑） | `core/body/feel/vendor/` | 源码迁入；情绪现行经总线进身体 |

## 记忆域 memory

| 上游 | 能力 | 融合位置 | 对接方式 |
| --- | --- | --- | --- |
| shihai dsh-remember | 只增不改账本；分量 0–1；激活度四路信号（分量/新近/契合/复现）；熏习/违熏；思量链；转识成智；快层；意图层；情绪流；九工具 | `core/memory/ledger/vendor/core/` | 纯函数核迁入；门面实现账本/思量/转智工具 |
| dsh-mnemosyne | 证据来源（观察/陈述/推断）；时间性；情境；冲突更新与纠错；情绪事件长期影响；可追溯 | `core/memory/evolving/vendor/src/` | 源码迁入；与账本门面共用条目结构，truthStatus 字段对齐 |
| dsh-dafeiyu-dot 记忆宫殿 | 带出处事实文件；回复前召回；压缩前补存；关系/精读/更正/遗忘/备份；本地检索 | `core/memory/palace/vendor/` | 源码迁入；门面接 recall/store 接缝 |
| memory-brain 忆核大脑 | 独立 Python 服务；持久原话/队列/词法+语义索引/异步摘要事实；四路候选+实体关系；3D 脑体面板；上下文管理；用量估费 | `services/memory-brain/` | 服务经 HTTP 接入；`config.modules.memory.externalService` 配 baseUrl/token |

## 心情域 mood

| 上游 | 能力 | 融合位置 | 对接方式 |
| --- | --- | --- | --- |
| dsh-feiyu-mood | 每轮模型判涨跌+七维+理由+置信度；一次变化只说一次；低置信只记后台；时间线；挂饰；口径区分 user/speak-up/duty | `core/mood/model-judge/vendor/` | 源码迁入；门面 `applyJudge` 落地判定与节流 |
| astrbot fish_heart | 九维情绪/五档状态/怀疑戒心；生气只认道歉讲清；按人记仇不迁怒；念头；高亲密层；生日纪念日/小气象/小约定/做梦；早安晚安；群友模式；代词联动 | `hosts/astrbot/modules/` | Python 参考实现迁入；JS 侧 `MoodFacade` 对齐九维/念头/约定口径 |

## 角色 / 外观 / 语音 / 触达 / 通道

| 上游 | 能力 | 融合位置 |
| --- | --- | --- |
| dsh-dafeiyu-dot 角色/语音/QQ | 名字称呼提示词编辑；标准/鲸鱼娘模式；本地 VoiceStudio/audio.cpp/Breeze TTS/云端 BreezeBlue；OpenAI 兼容 TTS；FFmpeg 调速；NapCat OneBot WS；语音条/主题表情；半双工通话；挂件 | `core/persona/`、`core/voice/vendor/`、`core/channel/` |
| dsh-her | 壁纸/桌面/网页/手机；快捷键语音；打断；主动开口；点按/摸头反应；多角色；皮肤与开机动画；像素表情/GIF | `core/appearance/her/`（bundle 对接） |
| dsh-pet | 100+ 动画；点击/拖拽/甩抛/弹弓物理；多开；触屏/重力/震动；碎碎念对话；说与听；余额动画；天气位置；待办；睡觉梦话；独立模式 | `core/appearance/pet/`（bundle 对接） |
| shihai dsh-reach | `reach_out` 定时留话；空手回合/心事灯共享唤醒池；承诺在先不占池；并轨冷却；宁可漏不可吵 | `core/reach/vendor/`；门面 `ReachFacade` |
| shihai dsh-qq-bridge | 私聊白名单；群仅 @ 答话；@ 后 8 分钟群流；照片表情收发；掉线私聊补回；隔离规则 | `core/channel/vendor/`；门面 `ChannelFacade` |
| dsh-nexttavern | 社区卡导入；作者开场；作者前端表单/按钮/状态栏；MVU 数值状态；Ruby 分析；结构化世界书/EJS；社区预设正则；原生创作/世界线/侧聊/导出 | 捆绑角色酒馆包（可选伴侣包） |

## 工具名对照

| 融合统一工具 | 上游对应 |
| --- | --- |
| `body_sense` | body-clock `body_sense`；soma `soma_note` |
| `body_touch` | body-clock `body_touch`；soma `soma_do`；dsh-body 动作翻译官 |
| `body_distance` | body-clock `body_distance` |
| `body_dim` | body-clock `body_dim` |
| `body_feel` | body-clock `body_feel`；shihai emotion_tune；mood `mood_feel` |
| `body_reset` | body-clock `body_reset` |
| `memory_remember` | shihai `remember`；palace 事实入库 |
| `memory_recall` | shihai `recall`；palace 召回；memory-brain 检索 |
| `memory_narrate` | shihai `narrate` |
| `memory_transform` | shihai `transform` |
| `memory_list` | shihai `memory_list` |
| `mood_check` | feiyu-mood 状态读取；fish-heart 心境面板 |
| `mood_feel` | shihai `emotion_tune`；fish-heart 情绪进料 |
| `mood_thought` | fish-heart 念头攒存 |
