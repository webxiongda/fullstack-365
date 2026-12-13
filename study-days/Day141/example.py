# Checkpoint 落盘到 SQLite：第一次运行在第 2 步"崩溃"，换一个连接（模拟重启）用同一个 thread_id 续跑
import operator
import sqlite3
import tempfile
from pathlib import Path
from typing import Annotated, TypedDict

from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import END, START, StateGraph


class State(TypedDict):
    task: str
    logs: Annotated[list[str], operator.add]  # reducer：每个节点返回的日志追加进来


CALLS: dict[str, int] = {"search": 0, "write": 0}  # 统计每个节点真实执行了几次
CRASH = {"on": True}  # 第一次运行时让 write 节点模拟进程崩溃


def search(state: State) -> dict:
    CALLS["search"] += 1
    return {"logs": [f"search: 查到 3 篇关于 {state['task']} 的资料"]}


def write(state: State) -> dict:
    CALLS["write"] += 1
    if CRASH["on"]:
        raise RuntimeError("进程被 kill（模拟）")
    return {"logs": ["write: 报告已生成"]}


def build(conn: sqlite3.Connection):
    g = StateGraph(State)
    g.add_node("search", search)
    g.add_node("write", write)
    g.add_edge(START, "search")
    g.add_edge("search", "write")
    g.add_edge("write", END)
    return g.compile(checkpointer=SqliteSaver(conn))


db = Path(tempfile.mkdtemp()) / "yoke_ckpt.sqlite"
cfg = {"configurable": {"thread_id": "task-42"}}

# ---- 第一次"进程"：跑到 write 时崩溃 ----
conn1 = sqlite3.connect(db, check_same_thread=False)
try:
    build(conn1).invoke({"task": "LangGraph", "logs": []}, cfg)
except RuntimeError as e:
    print("第一次运行失败:", e)
conn1.close()  # 进程退出，内存里的图对象全部丢掉

# ---- 第二次"进程"：重新连库、重新编译图 ----
CRASH["on"] = False
conn2 = sqlite3.connect(db, check_same_thread=False)
app = build(conn2)
snap = app.get_state(cfg)
print("重启后读到的进度:", snap.values["logs"])
print("下一个要跑的节点:", snap.next)
result = app.invoke(None, cfg)  # 传 None = 不给新输入，从断点继续
print("最终日志:", result["logs"])
print("节点执行次数:", CALLS)
steps = [c.metadata["step"] for c in app.checkpointer.list(cfg)]
print("task-42 的 checkpoint 步号（新→旧）:", steps)
conn2.close()
