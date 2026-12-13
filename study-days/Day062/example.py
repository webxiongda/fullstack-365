# M9 最小闭环：FastAPI 流式调用上游大模型（本地假服务），解析上游 SSE 再推给前端，支持停止生成
import asyncio, json, os, threading, warnings
warnings.filterwarnings("ignore", message=".*httpx2")  # 屏蔽 TestClient 的弃用提示
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import httpx
from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from fastapi.testclient import TestClient
from pydantic import BaseModel

SEEN: dict = {}  # 记录上游收到了什么，用来验证 Key 只在服务端

class FakeUpstream(BaseHTTPRequestHandler):  # 假的 OpenAI 兼容服务，按 SSE 分块返回
    def do_POST(self) -> None:
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        SEEN.update(auth=self.headers["Authorization"], stream=body["stream"])
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        try:
            for piece in ["流式", "输出", "已经", "跑通"]:
                b = ("data: " + json.dumps({"choices": [{"delta": {"content": piece}}]}) + "\n\n").encode()
                for part in (b[:9], b[9:]):  # 故意把一行切成两个包发出去
                    self.wfile.write(part)
                    self.wfile.flush()
            self.wfile.write(b"data: [DONE]\n\n")
        except BrokenPipeError:  # 下游停止生成后连接被断开
            pass

    def log_message(self, *args) -> None: ...

upstream = ThreadingHTTPServer(("127.0.0.1", 0), FakeUpstream)  # 端口 0 = 随机空闲端口
threading.Thread(target=upstream.serve_forever, daemon=True).start()
os.environ["LLM_API_KEY"] = "sk-only-on-server"  # 演示用；真实项目由部署环境注入，绝不下发给前端
UPSTREAM = f"http://127.0.0.1:{upstream.server_port}/v1/chat/completions"
LOG: list[str] = []

async def relay(prompt: str):  # 上游 SSE → 解析出增量文本 → 重新编码成我们自己的 SSE 事件
    payload = {"model": "fake", "stream": True, "messages": [{"role": "user", "content": prompt}]}
    async with httpx.AsyncClient(timeout=httpx.Timeout(10, read=30), trust_env=False) as client:  # 不读系统代理
        async with client.stream("POST", UPSTREAM, json=payload,
                                 headers={"Authorization": f"Bearer {os.environ['LLM_API_KEY']}"}) as resp:
            try:
                async for line in resp.aiter_lines():  # 按行切，跨包的半行会被缓冲
                    if not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        yield "event: done\ndata: {}\n\n"
                        return
                    delta = json.loads(data)["choices"][0]["delta"].get("content", "")
                    yield f"data: {json.dumps({'delta': delta}, ensure_ascii=False)}\n\n"
            finally:
                LOG.append("上游请求已关闭")  # 正常结束、异常、停止生成都会走到这里

app = FastAPI()

class ChatIn(BaseModel):
    prompt: str  # 真实项目里是 messages 列表

@app.post("/chat/stream")
async def chat_stream(body: ChatIn) -> StreamingResponse:
    return StreamingResponse(relay(body.prompt), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})

with TestClient(app) as c, c.stream("POST", "/chat/stream", json={"prompt": "hi"}) as r:
    print("状态码", r.status_code, r.headers["content-type"])
    events = [ln for ln in r.iter_lines() if ln]
print("前端收到:", events)
print("上游看到的鉴权头:", SEEN["auth"], "stream =", SEEN["stream"])

async def stop_after_two() -> None:
    gen = relay("hi")
    got = [await gen.__anext__() for _ in range(2)]  # 前端收到两段后点了"停止"
    await gen.aclose()  # 断开连接时 Starlette 会取消生成器，效果等同 aclose
    print("停止前收到", len(got), "段:", [json.loads(g[6:])["delta"] for g in got])

asyncio.run(stop_after_two())
print("两次请求的日志:", LOG)
upstream.shutdown()
