# Run 状态机：转换表 + 条件更新（WHERE status = 旧状态）+ 每次转换写事件
import sqlite3
from enum import StrEnum


class S(StrEnum):
    PENDING = "pending"
    RUNNING = "running"
    WAITING = "waiting"      # 等人工审批 / 等外部回调
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    CANCELLED = "cancelled"


# 允许的转换：key 是 (from, event)，value 是 to；表里没有的一律拒绝
TRANSITIONS: dict[tuple[S, str], S] = {
    (S.PENDING, "start"): S.RUNNING,
    (S.PENDING, "cancel"): S.CANCELLED,
    (S.RUNNING, "wait"): S.WAITING,
    (S.RUNNING, "succeed"): S.SUCCEEDED,
    (S.RUNNING, "fail"): S.FAILED,
    (S.RUNNING, "cancel"): S.CANCELLED,
    (S.RUNNING, "requeue"): S.PENDING,   # Worker 挂了，交给别人重新领
    (S.WAITING, "resume"): S.RUNNING,
    (S.WAITING, "cancel"): S.CANCELLED,
}
TERMINAL = {S.SUCCEEDED, S.FAILED, S.CANCELLED}


class IllegalTransition(Exception):
    pass


def fire(db: sqlite3.Connection, run_id: str, event: str, actor: str) -> S:
    cur = S(db.execute("SELECT status FROM runs WHERE id = ?", (run_id,)).fetchone()[0])
    to = TRANSITIONS.get((cur, event))
    if to is None:
        raise IllegalTransition(f"{cur} --{event}--> ?")
    # 条件更新：只有状态还是 cur 时才改，相当于一次 CAS，防止两个 Worker 同时改
    n = db.execute("UPDATE runs SET status = ? WHERE id = ? AND status = ?", (to, run_id, cur)).rowcount
    if n == 0:
        raise IllegalTransition(f"{actor} 晚了一步，状态已被别人改掉")
    db.execute("INSERT INTO run_events (run_id, frm, event, to_status, actor) VALUES (?,?,?,?,?)",
               (run_id, cur, event, to, actor))
    db.commit()
    return to


db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE runs (id TEXT PRIMARY KEY, status TEXT NOT NULL);
CREATE TABLE run_events (seq INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT, frm TEXT,
                         event TEXT, to_status TEXT, actor TEXT);
INSERT INTO runs VALUES ('r1', 'pending'), ('r2', 'pending');
""")

for ev, actor in [("start", "worker-a"), ("wait", "worker-a"), ("resume", "api"), ("succeed", "worker-a")]:
    print(f"r1 {ev:8} -> {fire(db, 'r1', ev, actor)}")

for ev in ["resume", "cancel"]:  # 已结束的 run 不能再动
    try:
        fire(db, "r1", ev, "api")
    except IllegalTransition as e:
        print("拒绝:", e)

# 并发抢同一个 pending 任务：A 读到 pending 后，B 先完成了更新
cur = db.execute("SELECT status FROM runs WHERE id='r2'").fetchone()[0]
fire(db, "r2", "start", "worker-b")
n = db.execute("UPDATE runs SET status='running' WHERE id='r2' AND status=?", (cur,)).rowcount
print(f"worker-a 用旧状态 {cur} 做条件更新，影响行数 = {n}")

print("r1 事件日志:")
for row in db.execute("SELECT seq, frm, event, to_status, actor FROM run_events WHERE run_id='r1'"):
    print("  ", row)
print("终态:", sorted(str(s) for s in TERMINAL))
