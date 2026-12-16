# 流式事件：同一次运行同时拿 updates（节点完成）、custom（进度）、messages（模型 token）
import json
from typing import TypedDict

from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage
from langgraph.config import get_stream_writer
from langgraph.graph import END, START, StateGraph

# 假模型：固定回复，stream 时按空格切成多个 token 块
llm = GenericFakeChatModel(messages=iter([AIMessage(content="断点 续跑 靠 Checkpoint")]))


class State(TypedDict):
    question: str
    docs: list[str]
    answer: str


def retrieve(state: State) -> dict:
    writer = get_stream_writer()  # 自定义事件通道，前端可以画进度条
    docs = []
    for i in range(1, 4):
        docs.append(f"doc{i}")
        writer({"progress": f"检索 {i}/3"})
    return {"docs": docs}


def generate(state: State) -> dict:
    msg = llm.invoke(f"根据 {state['docs']} 回答 {state['question']}")
    return {"answer": msg.content}


g = StateGraph(State)
g.add_node("retrieve", retrieve)
g.add_node("generate", generate)
g.add_edge(START, "retrieve")
g.add_edge("retrieve", "generate")
g.add_edge("generate", END)
app = g.compile()

tokens: list[str] = []
counts: dict[str, int] = {}
for part in app.stream({"question": "怎么续跑", "docs": [], "answer": ""},
                       stream_mode=["updates", "custom", "messages"], version="v2"):
    kind, data = part["type"], part["data"]
    counts[kind] = counts.get(kind, 0) + 1
    if kind == "custom":
        print("[custom ]", data["progress"])
    elif kind == "messages":
        chunk, meta = data  # (消息块, 元数据)
        tokens.append(chunk.content)
        print("[token  ]", repr(chunk.content), "来自节点", meta["langgraph_node"])
    elif kind == "updates":
        node, update = next(iter(data.items()))
        print("[updates]", node, "完成 ->", update)

print("前端拼出来的答案:", "".join(tokens))
print("各类事件条数:", dict(sorted(counts.items())))
# 转成 SSE 推给前端：event 用 type，data 用 JSON
print("SSE 示例:", repr(f"event: updates\ndata: {json.dumps({'answer': '...'})}\n\n"))
