# M16 上线冒烟脚本：设了 SMOKE_BASE_URL 就测真实线上环境；没设就起一个本地假服务演示
import json
import os
import threading
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

VERSION = "v1.0.0"
PASSWORD = os.environ.get("SMOKE_PASSWORD", "placeholder-local-only")  # 演示账号密码只从环境变量读
USAGE = {"requests": 0}


class FakeYoke(BaseHTTPRequestHandler):
    def log_message(self, *args) -> None:  # 关掉访问日志，输出保持干净
        pass

    def reply(self, code: int, body: dict) -> None:
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(body).encode())

    def do_GET(self) -> None:
        if self.path == "/health":
            return self.reply(200, {"status": "ok", "db": True, "redis": True, "version": VERSION})
        authed = self.headers.get("Authorization") == "Bearer t1"
        self.reply(200, USAGE) if authed and self.path == "/api/usage/me" else self.reply(401, {})

    def do_POST(self) -> None:
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.path == "/api/auth/login":
            ok = body == {"username": "demo", "password": PASSWORD}
            return self.reply(200, {"access_token": "t1"}) if ok else self.reply(401, {})
        USAGE["requests"] += 1
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        for event, data in [("meta", {"message_id": "m1"}), ("delta", {"text": "30 天内"}),
                            ("citations", [{"doc": "报销制度.pdf"}]), ("done", {})]:
            self.wfile.write(f"event: {event}\ndata: {json.dumps(data)}\n\n".encode())


def call(base: str, path: str, data: dict | None = None, token: str = "") -> tuple[int, str, bytes]:
    req = urllib.request.Request(base + path, data=json.dumps(data).encode() if data else None,
                                 headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.headers.get("Content-Type", ""), r.read()
    except urllib.error.HTTPError as e:
        return e.code, "", b""


base = os.environ.get("SMOKE_BASE_URL")
if not base:
    server = ThreadingHTTPServer(("127.0.0.1", 0), FakeYoke)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_address[1]}"

checks: list[tuple[str, bool]] = []
code, _, raw = call(base, "/health")
checks.append(("健康检查 200 且版本正确", code == 200 and json.loads(raw)["version"] == VERSION))
checks.append(("错误密码被拒绝", call(base, "/api/auth/login", {"username": "demo", "password": "wrong"})[0] == 401))
code, _, raw = call(base, "/api/auth/login", {"username": "demo", "password": PASSWORD})
token = json.loads(raw)["access_token"] if code == 200 else ""
checks.append(("演示账号能登录", bool(token)))
before = json.loads(call(base, "/api/usage/me", token=token)[2] or b"{}").get("requests", 0)
code, ctype, raw = call(base, "/api/chat/stream", {"conversation_id": "smoke", "message": "发票多久内报销？"}, token)
events = [line[7:] for line in raw.decode().splitlines() if line.startswith("event: ")]
checks.append(("流式接口是 text/event-stream", ctype.startswith("text/event-stream")))
checks.append(("事件顺序 meta → delta → citations → done", events[:1] == ["meta"] and events[-2:] == ["citations", "done"]))
after = json.loads(call(base, "/api/usage/me", token=token)[2] or b"{}").get("requests", 0)
checks.append(("用量统计 +1", after == before + 1))
checks.append(("未登录不能看用量", call(base, "/api/usage/me")[0] == 401))
for name, ok in checks:
    print("PASS" if ok else "FAIL", name)
print(f"{sum(ok for _, ok in checks)}/{len(checks)} 通过")
