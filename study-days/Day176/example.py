# FastAPI 流式接口：鉴权和校验在流开始前做，流里按 meta → delta → citations → done 发事件
import asyncio
import json

from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

app = FastAPI()
MESSAGES: dict[str, dict] = {}  # 代替 messages 表


class ChatIn(BaseModel):
    conversation_id: str
    message: str = Field(min_length=1, max_length=2000)


async def fake_llm(prompt: str):
    """假模型：按脚本逐个吐 token；问题里带"故障"就在第 3 个 token 后模拟上游断开"""
    for i, tok in enumerate(["根据", "《报销制度》", "，发票需", "在 30 天内", "提交。"]):
        if "故障" in prompt and i == 3:
            raise ConnectionError("upstream reset")
        await asyncio.sleep(0)  # 让出事件循环，模拟网络等待
        yield tok


def sse(event: str, data) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


@app.post("/api/chat/stream")
async def chat_stream(body: ChatIn, authorization: str = Header()):
    if authorization != "Bearer demo-token":  # 流开始前的错误走普通 HTTP 状态码
        raise HTTPException(401, "未登录")
    msg_id = f"msg_{len(MESSAGES) + 1}"
    MESSAGES[msg_id] = {"status": "streaming", "content": ""}  # 先占位，前端可以拿 id 做停止 / 重新生成

    async def gen():
        yield sse("meta", {"message_id": msg_id})
        parts: list[str] = []
        try:
            async for tok in fake_llm(body.message):
                parts.append(tok)
                yield sse("delta", {"text": tok})
            yield sse("citations", [{"doc": "报销制度.pdf", "page": 3}])
            MESSAGES[msg_id] = {"status": "done", "content": "".join(parts)}
            yield sse("done", {"usage": {"completion_tokens": len(parts)}})
        except ConnectionError as e:  # 流已经开始，状态码改不了，只能发 error 事件
            MESSAGES[msg_id] = {"status": "failed", "content": "".join(parts)}
            yield sse("error", {"code": "UPSTREAM_ERROR", "message": "模型服务中断，已保留部分回答", "detail": str(e)})

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


client = TestClient(app)
ok_headers = {"Authorization": "Bearer demo-token"}
r = client.post("/api/chat/stream", json={"conversation_id": "c1", "message": "报销"}, headers={"Authorization": "x"})
print("错误 token:", r.status_code, r.json())
r = client.post("/api/chat/stream", json={"conversation_id": "c1", "message": ""}, headers=ok_headers)
print("空消息:", r.status_code, r.json()["detail"][0]["type"])

for question in ("发票多久内报销？", "制造一次故障"):
    print(f"== {question}")
    with client.stream("POST", "/api/chat/stream", json={"conversation_id": "c1", "message": question},
                       headers=ok_headers) as resp:
        print("  content-type:", resp.headers["content-type"])
        event = ""
        for line in resp.iter_lines():
            if line.startswith("event: "):
                event = line[7:]
            elif line.startswith("data: "):
                print(f"  {event}: {line[6:]}")
print("落库结果:", MESSAGES)
