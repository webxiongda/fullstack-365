# 模型网关的第一层：统一用 OpenAI Chat Completions 格式，对"非兼容厂商"写适配器
import json, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import httpx


class FakeVendors(BaseHTTPRequestHandler):
    """本地假服务：/a 是 OpenAI 兼容厂商，/b 是 Anthropic 风格厂商（字段名都不一样）"""
    def log_message(self, *args): pass
    def do_POST(self):
        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        last = req["messages"][-1]["content"]
        if self.path == "/a/v1/chat/completions":
            out = {"choices": [{"message": {"role": "assistant", "content": f"A 答：{last}"}, "finish_reason": "stop"}],
                   "usage": {"prompt_tokens": 12, "completion_tokens": 5, "total_tokens": 17}}
        else:  # /b/v1/messages：system 单独一个字段、必须给 max_tokens、内容是 block 数组
            assert "max_tokens" in req and all(m["role"] != "system" for m in req["messages"])
            out = {"content": [{"type": "text", "text": f"B 答（system={req['system']}）：{last}"}],
                   "stop_reason": "max_tokens", "usage": {"input_tokens": 20, "output_tokens": 8}}
        data = json.dumps(out, ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def to_vendor_b(req: dict) -> dict:
    # 统一格式 → B 厂商格式：抽出 system，补默认 max_tokens
    system = "\n".join(m["content"] for m in req["messages"] if m["role"] == "system")
    msgs = [m for m in req["messages"] if m["role"] != "system"]
    return {"model": req["model"], "system": system, "messages": msgs, "max_tokens": req.get("max_tokens", 1024)}


STOP_MAP = {"end_turn": "stop", "max_tokens": "length", "tool_use": "tool_calls"}


def from_vendor_b(resp: dict) -> dict:
    # B 厂商响应 → 统一格式：拼文本、映射结束原因、改 usage 字段名
    text = "".join(b["text"] for b in resp["content"] if b["type"] == "text")
    u = resp["usage"]
    return {"content": text, "finish_reason": STOP_MAP[resp["stop_reason"]],
            "usage": {"prompt_tokens": u["input_tokens"], "completion_tokens": u["output_tokens"],
                      "total_tokens": u["input_tokens"] + u["output_tokens"]}}


def from_openai(resp: dict) -> dict:
    c = resp["choices"][0]
    return {"content": c["message"]["content"], "finish_reason": c["finish_reason"], "usage": resp["usage"]}


# 模型名 → (厂商前缀, 路径, 请求转换, 响应转换)
PROVIDERS = {
    "vendor-a/chat-small": ("/a", "/v1/chat/completions", lambda r: r, from_openai),
    "vendor-b/chat-large": ("/b", "/v1/messages", to_vendor_b, from_vendor_b),
}


def chat(client: httpx.Client, req: dict) -> dict:
    prefix, path, to_req, from_resp = PROVIDERS[req["model"]]
    upstream = {**to_req(req), "model": req["model"].split("/")[1]}  # 去掉厂商前缀再发给上游
    r = client.post(prefix + path, json=upstream)
    r.raise_for_status()
    return {"model": req["model"], **from_resp(r.json())}


srv = ThreadingHTTPServer(("127.0.0.1", 0), FakeVendors)
threading.Thread(target=srv.serve_forever, daemon=True).start()
# trust_env=False：不读系统代理环境变量，本地假服务直连
with httpx.Client(base_url=f"http://127.0.0.1:{srv.server_port}", trust_env=False, timeout=5) as client:
    for model in PROVIDERS:
        req = {"model": model, "messages": [{"role": "system", "content": "你是客服"},
                                            {"role": "user", "content": "退款多久到账"}]}
        print(json.dumps(chat(client, req), ensure_ascii=False))
print("B 请求体:", json.dumps(to_vendor_b({"model": "x", "messages": [{"role": "system", "content": "s"},
                                                                    {"role": "user", "content": "u"}]}), ensure_ascii=False))
srv.shutdown()
