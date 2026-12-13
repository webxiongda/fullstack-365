# LangGraph 高频题一次演示：reducer、条件边循环、thread_id 隔离、interrupt 恢复、历史快照与分叉（langgraph==1.3.2）
import operator
from typing import Annotated, TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt


class State(TypedDict):
    logs: Annotated[list[str], operator.add]  # 有 reducer：各节点返回的列表会追加
    draft: str                                # 没有 reducer：后写覆盖前写
    tries: int


def write(s: State) -> dict:
    n = s["tries"] + 1
    return {"draft": f"v{n}", "tries": n, "logs": [f"write v{n}"]}


def check(s: State) -> dict:
    return {"logs": [f"check {s['draft']}"]}


def route(s: State) -> str:  # 条件边：没通过就回到 write，最多 3 次
    return "review" if s["tries"] >= 2 else "write"


def review(s: State) -> dict:
    verdict = interrupt({"draft": s["draft"]})  # 暂停等人；恢复时本节点从头重跑
    return {"logs": [f"人工审核：{verdict}"]}


g = StateGraph(State)
g.add_node("write", write)
g.add_node("check", check)
g.add_node("review", review)
g.add_edge(START, "write")
g.add_edge("write", "check")
g.add_conditional_edges("check", route, ["write", "review"])
g.add_edge("review", END)
app = g.compile(checkpointer=InMemorySaver())

a, b = {"configurable": {"thread_id": "A"}}, {"configurable": {"thread_id": "B"}}
init = {"logs": [], "draft": "", "tries": 0}
out = app.invoke(init, a)
print("A 暂停在:", app.get_state(a).next, "等待审核:", out["__interrupt__"][0].value)
print("B 还没开始:", app.get_state(b).values)
done = app.invoke(Command(resume="通过"), a)
print("A 完成 logs:", done["logs"])
print("A draft（被覆盖）:", done["draft"], "tries:", done["tries"])

history = list(app.get_state_history(a))  # 最新在前
print("A 快照数:", len(history))
final_cfg = history[0].config  # 记住原来那条线的最终快照
target = next(h for h in history if h.next == ("check",) and h.values["tries"] == 1)
fork = app.update_state(target.config, {"draft": "v1-人工改"})  # 从旧快照分叉，不影响原历史
forked = app.invoke(None, fork)
print("分叉后 A 最新暂停在:", app.get_state(a).next, "draft:", forked["draft"])
print("分叉 logs:", forked["logs"])
print("原来那条线的结果还在:", app.get_state(final_cfg).values["logs"][-1])
print("A 快照数（分叉后）:", len(list(app.get_state_history(a))))
