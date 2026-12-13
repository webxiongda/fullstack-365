# 同一个"退款 Agent"流程：手写 while 循环 vs LangGraph 状态图（以 langgraph==1.3.2 为准）
from typing import TypedDict

from langgraph.graph import END, START, StateGraph


class State(TypedDict):
    amount: int
    tries: int
    trace: list[str]


# ---------- 写法 1：手写循环，流程藏在 if / while 里 ----------
def hand_written(amount: int) -> list[str]:
    s: State = {"amount": amount, "tries": 0, "trace": []}
    step = "classify"
    while step != "done":
        s["trace"].append(step)
        if step == "classify":
            step = "review" if s["amount"] > 1000 else "refund"
        elif step == "review":
            step = "refund"
        elif step == "refund":
            s["tries"] += 1
            step = "refund" if s["tries"] < 2 else "done"  # 第 1 次假装失败，重试
    return s["trace"]


# ---------- 写法 2：状态图，节点只管干活，流转写在边上 ----------
def classify(s: State) -> dict:
    return {"trace": s["trace"] + ["classify"]}


def review(s: State) -> dict:
    return {"trace": s["trace"] + ["review"]}


def refund(s: State) -> dict:
    return {"tries": s["tries"] + 1, "trace": s["trace"] + ["refund"]}


g = StateGraph(State)
g.add_node("classify", classify)
g.add_node("review", review)
g.add_node("refund", refund)
g.add_edge(START, "classify")
g.add_conditional_edges("classify", lambda s: "review" if s["amount"] > 1000 else "refund", ["review", "refund"])
g.add_edge("review", "refund")
g.add_conditional_edges("refund", lambda s: "refund" if s["tries"] < 2 else END, ["refund", END])
app = g.compile()

for amount in (300, 5000):
    print(f"金额 {amount}")
    print("  手写:", hand_written(amount))
    print("  图  :", app.invoke({"amount": amount, "tries": 0, "trace": []})["trace"])

print("图的结构（Mermaid 边，实线=固定边，虚线=条件边）:")
for line in app.get_graph().draw_mermaid().splitlines():
    if "-->" in line or "-.->" in line:
        print("  " + line.strip())

print("图能逐步观察每个节点的输出（stream_mode='updates'）:")
for chunk in app.stream({"amount": 5000, "tries": 0, "trace": []}, stream_mode="updates"):
    for node, update in chunk.items():
        print(f"  {node:<8} 更新了 {sorted(update)}")
