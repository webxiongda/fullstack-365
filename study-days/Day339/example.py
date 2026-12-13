# 薄弱点补强（五）：SSE 断线续传——服务端按 Last-Event-ID 从事件日志里补发
import http.client
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

# 一个 Run 产生的事件先落库（这里用列表代替），id 单调递增
EVENTS = [(i, t) for i, t in enumerate(["plan", "tool:search", "tool:read", "token:退款", "token:规则", "done"], 1)]

class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        last = int(self.headers.get("Last-Event-ID", "0"))  # 断线前收到的最后一个 id
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        for eid, data in EVENTS:
            if eid <= last:
                continue  # 已经收过的不重发
            try:
                self.wfile.write(f"id: {eid}\ndata: {data}\n\n".encode())
                self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError):
                return  # 客户端断开：Run 本身继续跑，只是不推了

    def log_message(self, *args: object) -> None:
        pass  # 不打印访问日志，保证输出确定

def read_events(port: int, last_id: int | None, limit: int) -> list[tuple[int, str]]:
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    headers = {"Last-Event-ID": str(last_id)} if last_id is not None else {}
    conn.request("GET", "/runs/42/events", headers=headers)
    resp = conn.getresponse()
    got: list[tuple[int, str]] = []
    eid = 0
    while len(got) < limit:
        line = resp.readline().decode().rstrip("\n")
        if not line and resp.isclosed():
            break
        if line.startswith("id: "):
            eid = int(line[4:])
        elif line.startswith("data: "):
            got.append((eid, line[6:]))
    conn.close()  # 读够 limit 条就主动断开，模拟网络中断
    return got

server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
port = server.server_address[1]

first = read_events(port, None, limit=3)
print("第一次连接收到:", first)
last_id = first[-1][0]
second = read_events(port, last_id, limit=99)
print(f"带 Last-Event-ID: {last_id} 重连收到:", second)
ids = [e for e, _ in first + second]
print("拼起来的 id:", ids, "| 不重不漏:", ids == list(range(1, len(EVENTS) + 1)))
server.shutdown()
