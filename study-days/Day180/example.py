# 半年复盘：把 Agent Runtime 的骨架用 80 行讲清楚——Run 状态机、Step 落库、审批暂停、崩溃后恢复、副作用幂等
import json
import sqlite3

ALLOWED = {"pending": {"running"}, "running": {"waiting_approval", "succeeded", "failed"},
           "waiting_approval": {"running", "cancelled"}}
PLAN = [("search", {"q": "退款规则"}, False), ("refund", {"order": 1024}, True), ("reply", {"text": "已退款"}, False)]
SIDE_EFFECTS: list[str] = []  # 真实世界里已经发生的事（退款、发邮件），不能重复

db = sqlite3.connect(":memory:")
db.executescript("""
create table runs(id text primary key, status text, cursor int, tokens int);
create table steps(run_id text, idx int, tool text, output text, primary key(run_id, idx));
""")


def set_status(run_id: str, new: str) -> None:
    old = db.execute("select status from runs where id=?", (run_id,)).fetchone()[0]
    if new not in ALLOWED.get(old, set()):
        raise ValueError(f"非法状态迁移 {old} -> {new}")
    db.execute("update runs set status=? where id=?", (new, run_id))
    print(f"  {run_id}: {old} -> {new}")


def run_tool(run_id: str, idx: int, tool: str, args: dict) -> str:
    key = f"{run_id}:{idx}"  # 幂等键：同一个 Run 的同一步只真正执行一次
    if tool == "refund" and key not in SIDE_EFFECTS:
        SIDE_EFFECTS.append(key)
    return f"{tool} ok"


def advance(run_id: str, approved: bool = False, crash_at: int | None = None, budget: int = 1000) -> None:
    status, cursor, tokens = db.execute("select status, cursor, tokens from runs where id=?", (run_id,)).fetchone()
    set_status(run_id, "running")
    while cursor < len(PLAN):
        tool, args, dangerous = PLAN[cursor]
        if dangerous and not approved:
            return set_status(run_id, "waiting_approval")
        if tokens + 300 > budget:
            return set_status(run_id, "failed")
        out = run_tool(run_id, cursor, tool, args)
        if crash_at == cursor:  # 工具已执行、结果还没落库时进程挂了
            raise RuntimeError("进程崩溃")
        cursor, tokens, approved = cursor + 1, tokens + 300, False
        with db:  # Step 结果和游标在同一个事务里提交
            db.execute("insert or replace into steps values(?,?,?,?)", (run_id, cursor - 1, tool, json.dumps(out)))
            db.execute("update runs set cursor=?, tokens=? where id=?", (cursor, tokens, run_id))
    set_status(run_id, "succeeded")


db.execute("insert into runs values('r1','pending',0,0)")
print("1. 启动，遇到危险工具暂停")
advance("r1")
print("2. 审批通过后继续，但退款后进程崩溃")
try:
    advance("r1", approved=True, crash_at=1)
except RuntimeError as e:
    print("  崩溃:", e, "| 库里的游标:", db.execute("select cursor from runs").fetchone()[0])
db.execute("update runs set status='waiting_approval' where id='r1'")  # 恢复程序把卡在 running 的 Run 拉回可恢复状态
print("3. 重启后从游标恢复")
advance("r1", approved=True)
print("  步骤:", db.execute("select idx, tool from steps order by idx").fetchall())
print("  真实退款次数:", len(SIDE_EFFECTS), "| tokens:", db.execute("select tokens from runs").fetchone()[0])
print("4. 预算不够的 Run")
db.execute("insert into runs values('r2','pending',0,0)")
advance("r2", budget=200)
try:
    set_status("r1", "running")
except ValueError as e:
    print("5.", e)
