# 同一个"查订单 -> 审批 -> 退款"任务，自研 Runtime 和 LangGraph 各写一遍，看暂停 / 恢复要自己做多少事
import json
from typing import TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt

TOOLS = {"query": lambda a: f"订单 {a} 已支付 199 元", "refund": lambda a: f"订单 {a} 已退款"}
PLAN = [("query", "1024"), ("refund", "1024")]  # 假模型给出的两步，refund 是危险工具
STORE: dict[str, str] = {}  # 自研版的"数据库"


# ---------- 方案 A：自研 Runtime，暂停 / 恢复全靠自己 ----------
def own_run(run_id: str, state: dict, approved: bool | None = None) -> dict:
    while state["step"] < len(PLAN):
        tool, arg = PLAN[state["step"]]
        if tool == "refund" and approved is None:
            STORE[run_id] = json.dumps(state, ensure_ascii=False)  # 自己序列化，字段改名就要写迁移
            return {"status": "waiting_approval", "tool": tool}
        if tool == "refund" and not approved:
            return {"status": "rejected", "log": state["log"]}
        state["log"].append(TOOLS[tool](arg))
        state["step"] += 1
    return {"status": "done", "log": state["log"]}


def own_resume(run_id: str, approved: bool) -> dict:
    state = json.loads(STORE.pop(run_id))  # 自己写恢复入口，还要防重复点击
    return own_run(run_id, state, approved)


# ---------- 方案 B：LangGraph，Checkpoint + interrupt 现成 ----------
class S(TypedDict):
    log: list[str]


def query(s: S) -> dict:
    return {"log": s["log"] + [TOOLS["query"]("1024")]}


def approve(s: S) -> Command:
    ok = interrupt({"tool": "refund"})  # 状态自动存进 checkpointer，进程重启也能接着跑
    return Command(goto="refund" if ok else END)


def refund(s: S) -> dict:
    return {"log": s["log"] + [TOOLS["refund"]("1024")]}


g = StateGraph(S)
g.add_node("query", query)
g.add_node("approve", approve, destinations=("refund", END))
g.add_node("refund", refund)
g.add_edge(START, "query")
g.add_edge("query", "approve")
g.add_edge("refund", END)
app = g.compile(checkpointer=InMemorySaver())

print("A 自研 第一次:", own_run("r1", {"step": 0, "log": []}))
print("A 自研 存下的状态:", STORE["r1"])
print("A 自研 恢复后:", own_resume("r1", True))

cfg = {"configurable": {"thread_id": "r1"}}
first = app.invoke({"log": []}, cfg)
print("B LangGraph 第一次:", first["__interrupt__"][0].value, "next =", app.get_state(cfg).next)
print("B LangGraph 恢复后:", app.invoke(Command(resume=True), cfg)["log"])
print("B LangGraph 历史快照数:", len(list(app.get_state_history(cfg))))
