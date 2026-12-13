# SSE 线上格式：标准库起一个本地 SSE 服务，客户端按规范逐行解析（不联网，只连 127.0.0.1）
import http.client
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

FRAMES = [
    ": connected\n\n",                                    # 冒号开头是注释，常用来做心跳
    "retry: 3000\n\n",                                    # 告诉浏览器断线后 3 秒重连
    "id: 1\nevent: step.started\ndata: {\"step\": \"search\"}\n\n",
    "id: 2\nevent: llm.delta\ndata: 第一行\ndata: 第二行\n\n",  # 多个 data 行用 \n 拼起来
    "id: 3\ndata: 没写 event 就是 message\n\n",
    "id: 4\nevent: run.finished\ndata: {\"status\": \"ok\"}\n\n",
]

class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Accel-Buffering", "no")       # 让 Nginx 别缓冲，否则前端一次性收到
        self.end_headers()
        for frame in FRAMES:
            self.wfile.write(frame.encode())
            self.wfile.flush()

    def log_message(self, *args) -> None:                 # 关掉访问日志，保持输出干净
        pass

def parse_sse(lines):
    # 规范要点：空行触发派发；data 多行拼接；id 会被记住（断线重连时作为 Last-Event-ID）
    event, data, last_id = "message", [], None
    for raw in lines:
        line = raw.decode().rstrip("\n")
        if line == "":
            if data:
                yield last_id, event, "\n".join(data)
            event, data = "message", []
            continue
        if line.startswith(":"):
            continue
        field, _, value = line.partition(":")
        value = value[1:] if value.startswith(" ") else value
        if field == "data":
            data.append(value)
        elif field == "event":
            event = value
        elif field == "id":
            last_id = value
        elif field == "retry":
            print("收到 retry =", value, "毫秒")

server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
conn = http.client.HTTPConnection("127.0.0.1", server.server_address[1])
conn.request("GET", "/runs/r1/events", headers={"Accept": "text/event-stream"})
resp = conn.getresponse()
print("Content-Type:", resp.getheader("Content-Type"))
for last_id, event, data in parse_sse(iter(resp.readline, b"")):
    print(f"id={last_id} event={event} data={data!r}")
server.shutdown()
