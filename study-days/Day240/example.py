# Human-in-the-loop：危险工具执行前 interrupt 暂停，人审批后用 Command(resume=...) 恢复
import sqlite3
import tempfile
from pathlib import Path
from typing import TypedDict

from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt


class State(TypedDict):
    tool: str
    args: dict
    result: str


ENTER = {"approve": 0}  # 记录审批节点被进入了几次


def fake_llm(state: State) -> dict:
    # 假模型：固定决定调用危险工具 drop_table
    return {"tool": "drop_table", "args": {"table": "orders_2023"}}


def approve(state: State) -> Command:
    ENTER["approve"] += 1  # 注意：恢复时这个节点会从头再跑一遍
    decision = interrupt({"question": "允许执行危险工具吗？", "tool": state["tool"], "args": state["args"]})
    if decision["approved"]:
        return Command(goto="run_tool")
    return Command(goto=END, update={"result": f"已拒绝：{decision['reason']}"})


def run_tool(state: State) -> dict:
    return {"result": f"已执行 {state['tool']}({state['args']['table']})"}


g = StateGraph(State)
g.add_node("llm", fake_llm)
g.add_node("approve", approve, destinations=("run_tool", END))
g.add_node("run_tool", run_tool)
g.add_edge(START, "llm")
g.add_edge("llm", "approve")
g.add_edge("run_tool", END)

db = Path(tempfile.mkdtemp()) / "hitl.sqlite"
conn = sqlite3.connect(db, check_same_thread=False)
app = g.compile(checkpointer=SqliteSaver(conn))

for tid in ["t-yes", "t-no"]:
    out = app.invoke({"tool": "", "args": {}, "result": ""}, {"configurable": {"thread_id": tid}})
    intr = out["__interrupt__"][0]
    print(tid, "暂停，等待审批:", intr.value["tool"], intr.value["args"])
    print(tid, "next =", app.get_state({"configurable": {"thread_id": tid}}).next)

# 审批人第二天才点按钮：重新编译图（模拟重启），同一个 thread_id 恢复
app2 = g.compile(checkpointer=SqliteSaver(conn))
yes = app2.invoke(Command(resume={"approved": True}), {"configurable": {"thread_id": "t-yes"}})
no = app2.invoke(Command(resume={"approved": False, "reason": "生产表不能删"}), {"configurable": {"thread_id": "t-no"}})
print("t-yes 结果:", yes["result"])
print("t-no 结果:", no["result"])
print("approve 节点进入次数:", ENTER["approve"])
conn.close()
