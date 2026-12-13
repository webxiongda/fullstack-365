# M21 最小闭环：Checkpoint 落盘 + 危险操作前 interrupt 审批 + 工具幂等，进程崩溃重启后不重复退款
import sqlite3
import tempfile
from pathlib import Path
from typing import TypedDict

from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt


class State(TypedDict):
    order_id: str
    amount: int
    status: str


DB = Path(tempfile.mkdtemp()) / "yoke.sqlite"
CRASH_AFTER_REFUND = {"on": True}

def refund_tool(conn: sqlite3.Connection, key: str, amount: int) -> str:
    # 幂等：同一个 key 只真正执行一次，重复调用直接返回第一次的结果
    conn.execute("CREATE TABLE IF NOT EXISTS effects(key TEXT PRIMARY KEY, result TEXT)")
    row = conn.execute("SELECT result FROM effects WHERE key=?", (key,)).fetchone()
    if row:
        return row[0] + "（幂等命中，未重复执行）"
    conn.execute("INSERT INTO effects VALUES(?, ?)", (key, f"已退款 {amount} 元"))
    conn.commit()
    return f"已退款 {amount} 元"


def build(conn: sqlite3.Connection):
    def approve(s: State) -> Command:
        ok = interrupt({"action": "refund", "order_id": s["order_id"], "amount": s["amount"]})
        return Command(goto="refund" if ok else END, update={"status": "审批通过" if ok else "审批拒绝"})

    def refund(s: State) -> dict:
        result = refund_tool(conn, f"refund:{s['order_id']}", s["amount"])  # 幂等键 = 动作 + 业务 id
        if CRASH_AFTER_REFUND["on"]:
            raise SystemExit("退款成功后、checkpoint 落盘前进程崩溃")
        return {"status": result}

    g = StateGraph(State)
    g.add_node("approve", approve, destinations=("refund", END))
    g.add_node("refund", refund)
    g.add_edge(START, "approve")
    g.add_edge("refund", END)
    return g.compile(checkpointer=SqliteSaver(conn))


cfg = lambda tid: {"configurable": {"thread_id": tid}}  # noqa: E731

# 进程 1：两个任务都停在审批
c1 = sqlite3.connect(DB, check_same_thread=False)
app = build(c1)
for oid, amt in [("A100", 99), ("B200", 5000)]:
    app.invoke({"order_id": oid, "amount": amt, "status": "待审批"}, cfg(f"task-{oid}"))
c1.close()

# 进程 2：前端的"待审批列表"直接从 checkpoint 里查
c2 = sqlite3.connect(DB, check_same_thread=False)
app = build(c2)
threads = sorted({c.config["configurable"]["thread_id"] for c in app.checkpointer.list(None)})
pending = [t for t in threads if app.get_state(cfg(t)).interrupts]
print("待审批:", [(t, app.get_state(cfg(t)).interrupts[0].value["amount"]) for t in pending])
print("B200 拒绝 ->", app.invoke(Command(resume=False), cfg("task-B200"))["status"])
try:
    app.invoke(Command(resume=True), cfg("task-A100"))
except SystemExit as e:
    print("A100 批准后崩溃:", e)
c2.close()

# 进程 3：重启续跑，refund 节点会重跑，但幂等键挡住了第二次退款
CRASH_AFTER_REFUND["on"] = False
c3 = sqlite3.connect(DB, check_same_thread=False)
app = build(c3)
print("重启后 next:", app.get_state(cfg("task-A100")).next)
print("A100 续跑 ->", app.invoke(None, cfg("task-A100"))["status"])
print("真实退款记录:", c3.execute("SELECT key, result FROM effects").fetchall())
c3.close()
