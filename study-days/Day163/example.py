# StateGraph 三件套：State（共享状态）、Node（函数，返回要改的字段）、Edge（下一步去哪），以 langgraph==1.3.2 为准
from typing import TypedDict

from langgraph.graph import END, START, StateGraph


class State(TypedDict):  # 整张图共享的一份状态，像一个全局 store
    question: str
    intent: str
    answer: str
    steps: int


class Input(TypedDict):  # 调用方只需要传 question
    question: str


class Output(TypedDict):  # 调用方只看到 answer
    answer: str


def classify(s: State) -> dict:
    intent = "refund" if "退款" in s["question"] else "chat"
    return {"intent": intent, "steps": s.get("steps", 0) + 1}  # 只返回要改的字段，其余保持不变


def answer(s: State) -> dict:
    text = "退款 7 天内原路返回" if s["intent"] == "refund" else "你好，我是 YokeAgent"
    return {"answer": text, "steps": s["steps"] + 1}


def build(with_schema: bool = False) -> StateGraph:
    g = StateGraph(State, input_schema=Input, output_schema=Output) if with_schema else StateGraph(State)
    g.add_node("classify", classify)  # 节点 = 名字 + 普通函数
    g.add_node("answer", answer)
    g.add_edge(START, "classify")  # 边 = 固定的下一步
    g.add_edge("classify", "answer")
    g.add_edge("answer", END)
    return g


app = build().compile()  # compile 时检查结构：节点是否存在、有没有走不到的点
print("完整状态:", app.invoke({"question": "我要退款"}))
print("对外接口:", build(with_schema=True).compile().invoke({"question": "在吗"}))

print("逐步更新:")
for chunk in app.stream({"question": "我要退款"}, stream_mode="updates"):
    print("  ", chunk)


# 坑 1：原地修改 state 不会生效，只有 return 的字段才会写回
def bad_node(s: State) -> dict:
    s["answer"] = "我是原地改的"
    return {"steps": 1}


g = StateGraph(State)
g.add_node("bad", bad_node)
g.add_edge(START, "bad")
g.add_edge("bad", END)
print("原地修改:", g.compile().invoke({"question": "q", "answer": "原值"}))

# 坑 2：边指向不存在的节点，compile 时就报错
g = StateGraph(State)
g.add_node("classify", classify)
g.add_edge(START, "clasify")  # 拼错
try:
    g.compile()
except ValueError as e:
    print("compile 报错:", e)
