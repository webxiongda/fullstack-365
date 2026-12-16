# 断线补发：服务端按 seq 保存最近的事件，客户端重连时带 Last-Event-ID，只补发之后的；太旧就让前端拉快照
import http.client
import json
import threading
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BUFFER = deque(maxlen=5)                     # 只保留最近 5 条（真实项目放 Redis Stream / 数据库）
for seq in range(1, 9):
    BUFFER.append({"seq": seq, "type": "step.finished" if seq % 2 == 0 else "step.started"})

class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        last = int(self.headers.get("Last-Event-ID") or 0)
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        oldest = BUFFER[0]["seq"]
        if last and last < oldest - 1:       # 缺的那段已经被淘汰，补不全
            frames = [f"event: reset\ndata: {json.dumps({'snapshot_url': '/runs/r1'})}\n\n"]
        else:
            frames = [f"id: {e['seq']}\nevent: {e['type']}\ndata: {json.dumps(e)}\n\n"
                      for e in BUFFER if e["seq"] > last]
        try:
            for f in frames:
                self.wfile.write(f.encode())
        except (BrokenPipeError, ConnectionResetError):  # 客户端提前断开是常态，不算错误
            pass

    def log_message(self, *args) -> None:
        pass

def events(port: int, last_id: int | None):
    conn = http.client.HTTPConnection("127.0.0.1", port)
    conn.request("GET", "/runs/r1/events", headers={"Last-Event-ID": str(last_id)} if last_id else {})
    block: dict[str, str] = {}
    for raw in iter(conn.getresponse().readline, b""):
        line = raw.decode().rstrip("\n")
        if line:
            k, _, v = line.partition(": ")
            block[k] = v
        elif block:
            yield block
            block = {}
    conn.close()

server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
port, seen = server.server_address[1], []

def consume(last_id: int | None, stop_at: int | None = None) -> None:
    got: list[int] = []
    for ev in events(port, last_id):
        if ev.get("event") == "reset":
            print(f"  收到 reset -> 丢弃本地状态，GET {json.loads(ev['data'])['snapshot_url']} 拉快照")
            return
        seq = int(ev["id"])
        if seen and seq <= seen[-1]:
            continue                          # 去重：重复到达的事件直接丢
        seen.append(seq)
        got.append(seq)
        if seq == stop_at:
            print(f"  收到 {got}，读到 seq={seq} 时网络断了")
            return
    print(f"  补发 {got}")

print("第 1 次连接（服务端只剩 seq 4～8）:"); consume(None, stop_at=5)
print("第 2 次连接 Last-Event-ID=5:"); consume(seen[-1])
print("收到的 seq:", seen)
print("另一个客户端很久才回来 Last-Event-ID=1:"); consume(1)
server.shutdown()
