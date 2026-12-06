"""
统一内核桥接（AstrBot ↔ Fusion Core）。

两条路：
  1. 远程内核服务：Node 侧独立进程（见 hosts/napcat/standalone.mjs 的 --serve 模式）
     暴露 HTTP JSON API；本桥接把入站消息、心情判定、主动触达递过去。
  2. 本地降级：内核服务不可达时，用内置 Python 心情/念头模块（modules/，移植自
     fish_heart）维持最小可用闭环；记忆仍交给 AstrBot 自己的记忆插件，不另建库。

桥接失败永远降级、不抛错——对应上游「兜底优先」原则。
"""
from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
import uuid
from typing import Any, Optional

DEFAULT_BASE = os.environ.get("FUSION_BRIDGE_URL", "http://127.0.0.1:12742")
DEFAULT_TOKEN = os.environ.get("FUSION_STATE_TOKEN", "")
TIMEOUT = 5


class CoreBridge:
    def __init__(self, base_url: str = DEFAULT_BASE, local_fallback: bool = True, token: Optional[str] = None):
        self.base_url = base_url.rstrip("/")
        self.local_fallback = local_fallback
        self.token = token if token is not None else os.environ.get("FUSION_STATE_TOKEN", DEFAULT_TOKEN)
        self._reachable: Optional[bool] = None
        self._rev = 0

    def _headers(self, with_json: bool = False) -> dict[str, str]:
        headers: dict[str, str] = {}
        if with_json:
            headers["Content-Type"] = "application/json"
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        return headers

    # ---------- HTTP 低层 ----------
    def _post(self, path: str, payload: dict[str, Any]) -> Optional[dict]:
        body = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            self.base_url + path,
            data=body,
            headers=self._headers(with_json=True),
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
                self._reachable = True
                return json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError):
            self._reachable = False
            return None

    def _get(self, path: str) -> Optional[dict]:
        req = urllib.request.Request(self.base_url + path, headers=self._headers())
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
                self._reachable = True
                return json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError):
            self._reachable = False
            return None

    # ---------- 业务接口 ----------
    def _submit(self, kind: str, payload: dict[str, Any]) -> Optional[dict]:
        """走 /v1/events：带 eventId，服务端可幂等、可回 rev。"""
        event = {
            "id": uuid.uuid4().hex,
            "type": kind,
            "payload": payload,
            "deviceId": "astrbot",
            "at": int(time.time() * 1000),
        }
        res = self._post("/v1/events", {"events": [event]})
        if res is not None:
            self._rev = int(res.get("rev") or self._rev)
        return res

    @staticmethod
    def _first_result(res: Optional[dict]) -> Optional[dict]:
        if not res:
            return None
        results = res.get("results") or []
        if results and isinstance(results[0], dict):
            return results[0].get("result")
        return None

    def accept_inbound(self, msg: dict[str, Any]) -> dict[str, Any]:
        """入站消息递内核；返回 {accepted, injection, mood}。"""
        res = self._submit("channel.inbound", msg)
        result = self._first_result(res) or {}
        if res is not None:
            return {
                "accepted": bool(result.get("accepted")),
                "injection": res.get("injection") or "",
                "mood": (res.get("state") or {}).get("mood"),
            }
        return {"accepted": self.local_fallback, "injection": "", "mood": None, "fallback": True}

    def apply_judge(self, judge: dict[str, Any]) -> Optional[dict]:
        """一轮结束后的心情判定入库。"""
        return self._first_result(self._submit("mood.judge", judge))

    def schedule_reach(self, item: dict[str, Any]) -> Optional[dict]:
        """主动触达留话。"""
        return self._first_result(self._submit("reach.schedule", item))

    def snapshot(self) -> dict[str, Any]:
        res = self._get("/v1/state")
        if res is not None:
            return res.get("state") or {"rev": self._rev}
        return self._get("/api/fusion/state") or {"fallback": True}

    @property
    def reachable(self) -> Optional[bool]:
        return self._reachable
