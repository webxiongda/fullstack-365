# 用标准库模拟 A2A：先 GET Agent Card 发现能力，再用 JSON-RPC 的 message/send 委托任务，tasks/get 查状态
import json
import threading
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer

CARD = {"name": "invoice-agent", "description": "开发票的远程 Agent", "url": "", "version": "1.0.0",
        "capabilities": {"streaming": False, "pushNotifications": False},
        "defaultInputModes": ["text/plain"], "defaultOutputModes": ["application/json"],
        "skills": [{"id": "issue_invoice", "name": "开发票", "description": "根据订单号开电子发票", "tags": ["finance"]}]}
TASKS: dict[str, dict] = {}


def handle_rpc(req: dict) -> dict:
    method, params = req["method"], req.get("params", {})
    if method == "message/send":
        text = params["message"]["parts"][0]["text"]
        tid = f"task-{len(TASKS) + 1}"
        if "订单" not in text:  # 缺信息：任务停在 input-required，等调用方补充
            task = {"id": tid, "kind": "task", "status": {"state": "input-required"}, "artifacts": []}
        else:
            art = {"artifactId": "a1", "parts": [{"kind": "data", "data": {"invoice_no": "FP-0001", "amount": 199}}]}
            task = {"id": tid, "kind": "task", "status": {"state": "completed"}, "artifacts": [art]}
        TASKS[tid] = task
        return {"jsonrpc": "2.0", "id": req["id"], "result": task}
    if method == "tasks/get":
        return {"jsonrpc": "2.0", "id": req["id"], "result": TASKS[params["id"]]}
    return {"jsonrpc": "2.0", "id": req["id"], "error": {"code": -32601, "message": "Method not found"}}


class Handler(BaseHTTPRequestHandler):
    def _send(self, obj: dict) -> None:
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # 约定路径：/.well-known/agent-card.json
        self._send(CARD)

    def do_POST(self) -> None:
        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self._send(handle_rpc(req))

    def log_message(self, *args: object) -> None:  # 不打印访问日志（里面有端口和时间）
        pass


server = HTTPServer(("127.0.0.1", 0), Handler)
base = f"http://127.0.0.1:{server.server_port}"
threading.Thread(target=server.serve_forever, daemon=True).start()
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # 本机有代理变量，访问本地服务要绕开


def rpc(i: int, method: str, params: dict) -> dict:
    data = json.dumps({"jsonrpc": "2.0", "id": i, "method": method, "params": params}).encode()
    req = urllib.request.Request(base + "/", data=data, headers={"Content-Type": "application/json"})
    return json.loads(opener.open(req).read())


card = json.loads(opener.open(base + "/.well-known/agent-card.json").read())
print("发现 Agent:", card["name"], "技能:", [s["id"] for s in card["skills"]])
msg = lambda t: {"message": {"role": "user", "messageId": t[:4], "parts": [{"kind": "text", "text": t}]}}
r1 = rpc(1, "message/send", msg("帮我开发票"))["result"]
print("第 1 次委托:", r1["id"], r1["status"]["state"])
r2 = rpc(2, "message/send", msg("订单 1024 开发票"))["result"]
print("第 2 次委托:", r2["id"], r2["status"]["state"], r2["artifacts"][0]["parts"][0]["data"])
print("查询任务:", rpc(3, "tasks/get", {"id": "task-1"})["result"]["status"])
print("未知方法:", rpc(4, "tasks/delete", {})["error"])
server.shutdown()
