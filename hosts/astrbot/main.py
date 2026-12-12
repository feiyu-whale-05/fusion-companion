"""
融合陪伴套件 · AstrBot 端入口。

职责：
  1. 收 AstrBot 事件 → 翻译成统一入站消息 → 交 CoreBridge
  2. 把内核注入段挂到本轮 LLM 请求的用户提示末尾（不改 system_prompt，保前缀缓存）
  3. 一轮结束后把对话交给心情判定；主动触达由桥接侧调度

设计原则（沿用上游 fish_heart）：
  - 不建第二套记忆，不 import 其它插件模块，不改写已有记忆数据
  - 注入钩子只做追加，不覆盖别人的内容
  - 任何外部依赖（LLM / 桥接 / 历史）失败只降级、不抛错

API 基线：AstrBot >= 4.24.2
  - 消息入口用 @filter.event_message_type(filter.EventMessageType.ALL)
  - 私聊判定用 event.is_private_chat()
  - @/唤醒判定用 event.is_wake_up()
  - 结果用 event.set_result(event.plain_result(...))，chain_result 只负责构造结果
"""
from __future__ import annotations

import asyncio
from typing import Any

from astrbot.api import logger
from astrbot.api.event import AstrMessageEvent, filter
from astrbot.api.message_components import Plain  # noqa: F401  (保留给后续富文本回复)
from astrbot.api.star import Context, Star, register

from .bridge import CoreBridge


@register(
    "fusion_companion",
    "融合陪伴套件",
    "身体 / 记忆 / 心情 / 角色统一内核的 AstrBot 适配",
    "0.1.0",
)
class FusionCompanion(Star):
    def __init__(self, context: Context):
        super().__init__(context)
        self.bridge = CoreBridge()
        self._local_modules: dict[str, Any] = {}
        self._injections: dict[str, str] = {}

    # ---------- 本地降级模块懒加载（移植自 fish_heart） ----------
    def _load_local(self, name: str):
        if name in self._local_modules:
            return self._local_modules[name]
        try:
            import importlib
            mod = importlib.import_module(f".modules.{name}", __package__)
            self._local_modules[name] = mod
            return mod
        except Exception as err:  # 兜底：缺模块不阻塞主链路
            logger.warning(f"[fusion] 本地模块 {name} 加载失败：{err}")
            return None

    # ---------- 消息入口 ----------
    @filter.event_message_type(filter.EventMessageType.ALL)
    async def on_message(self, event: AstrMessageEvent):
        text = self._event_text(event)
        if not text:
            return

        msg = {
            "sessionId": event.session_id,
            "channel": "astrbot",
            "senderId": str(event.get_sender_id()),
            "senderName": event.get_sender_name() or "",
            "groupId": event.get_group_id() or None,
            "text": text,
            "atMe": self._at_me(event),
            "whisper": event.is_private_chat(),
        }

        result = await asyncio.to_thread(self.bridge.accept_inbound, msg)
        injection = result.get("injection") or ""
        if injection:
            # 不在 on_message 里直接回 QQ；留给本轮 LLM 请求的用户提示末尾。
            self._injections[event.session_id] = injection

        # 一轮结束后交心情判定。没有模型判官时用极轻的本地语气兜底；
        # 接上真正的模型判定后，替换这里即可，内核仍走同一个 applyJudge。
        await asyncio.to_thread(self.bridge.apply_judge, self._local_judge(text))

    # ---------- 注入到 LLM 请求（不改 system_prompt） ----------
    @filter.on_llm_request()
    async def on_llm_request(self, event: AstrMessageEvent, req):
        injection = self._injections.pop(event.session_id, None)
        if not injection:
            return
        base = req.prompt or ""
        req.prompt = f"{base}\n\n（{injection}）" if base else f"（{injection}）"

    # ---------- 命令：看快照 ----------
    @filter.command("fusion_state")
    async def fusion_state(self, event: AstrMessageEvent):
        snap = await asyncio.to_thread(self.bridge.snapshot)
        event.set_result(event.plain_result(str(snap)[:500]))

    # ---------- 工具 ----------
    @staticmethod
    def _local_judge(text: str) -> dict:
        positive = ("开心", "喜欢", "可爱", "谢谢", "抱", "亲", "夸", "好棒", "爱")
        negative = ("生气", "讨厌", "滚", "烦", "难过", "哭", "笨", "坏", "恨")
        pos = sum(1 for word in positive if word in text)
        neg = sum(1 for word in negative if word in text)
        delta = max(-9, min(9, (pos - neg) * 3))
        dims = {}
        if delta > 0:
            dims = {"happy": 2, "sweet": 1}
        elif delta < 0:
            dims = {"sad": 2, "worry": 1}
        return {"source": "user", "userText": text[:80], "delta": delta, "dims": dims,
                "why": "对话语气", "confidence": 0.55}

    @staticmethod
    def _event_text(event: AstrMessageEvent) -> str:
        try:
            return event.message_str or ""
        except Exception:
            return ""

    @staticmethod
    def _at_me(event: AstrMessageEvent) -> bool:
        try:
            return bool(event.is_wake_up())
        except Exception:
            return False
