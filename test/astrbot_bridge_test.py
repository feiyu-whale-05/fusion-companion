"""AstrBot 桥接的协议测试：用本地 HTTP mock 校验 /v1/events 的 eventId 与返回解析。"""
from __future__ import annotations

import json
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from hosts.astrbot.bridge import CoreBridge  # noqa: E402


class _Handler(BaseHTTPRequestHandler):
    last_event = None
    last_auth = None

    def log_message(self, fmt, *args):  # noqa: D401
        return

    def _send(self, payload, status=200):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != "/v1/events":
            return self._send({"ok": False, "error": "not-found"}, 404)
        length = int(self.headers.get("Content-Length", "0"))
        body = json.loads(self.rfile.read(length).decode("utf-8"))
        type(self).last_event = body
        type(self).last_auth = self.headers.get("Authorization")
        return self._send({
            "ok": True,
            "rev": 7,
            "results": [{"result": {"accepted": True}}],
            "injection": "[body] test",
            "state": {"mood": {"mood": 70}},
        })

    def do_GET(self):
        if self.path != "/v1/state":
            return self._send({"ok": False}, 404)
        return self._send({"ok": True, "rev": 7, "state": {"mood": {"mood": 70}}})


class BridgeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        _Handler.last_event = None
        _Handler.last_auth = None
        self.bridge = CoreBridge(
            base_url=f"http://127.0.0.1:{self.port}",
            token="test-token",
        )

    def test_accept_inbound_uses_v1_event(self):
        result = self.bridge.accept_inbound({"sessionId": "s1", "text": "hello"})
        self.assertTrue(result["accepted"])
        self.assertEqual(result["injection"], "[body] test")
        self.assertEqual(result["mood"], {"mood": 70})
        self.assertEqual(_Handler.last_auth, "Bearer test-token")

        event = _Handler.last_event["events"][0]
        self.assertEqual(event["type"], "channel.inbound")
        self.assertEqual(event["deviceId"], "astrbot")
        self.assertTrue(event["id"])
        self.assertEqual(event["payload"]["text"], "hello")

    def test_apply_judge_returns_result(self):
        result = self.bridge.apply_judge({"source": "user", "confidence": 1.0})
        self.assertTrue(result["accepted"])
        self.assertEqual(_Handler.last_event["events"][0]["type"], "mood.judge")

    def test_snapshot_reads_v1_state(self):
        snap = self.bridge.snapshot()
        self.assertEqual(snap["mood"], {"mood": 70})


if __name__ == "__main__":
    unittest.main()
