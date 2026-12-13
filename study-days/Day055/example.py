# M8 任务状态机：用 SQLite 演示"条件更新抢任务 + 状态流转校验 + 重试计数 + 死信表"
# PostgreSQL 写法一样，只是把 ? 换成 $1 / :name
import sqlite3

ALLOWED = {  # 合法流转；其他一律拒绝，防止 succeeded 被改回 running 这类脏写
    "pending": {"running"},
    "running": {"succeeded", "retrying", "failed"},
    "retrying": {"running"},
}
MAX_RETRIES = 3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE tasks (id TEXT PRIMARY KEY, status TEXT NOT NULL, attempts INT NOT NULL DEFAULT 0,
                    next_run_at INT NOT NULL DEFAULT 0, error TEXT);
CREATE TABLE dead_letters (task_id TEXT PRIMARY KEY, error TEXT);
INSERT INTO tasks (id, status) VALUES ('t_ok', 'pending'), ('t_bad', 'pending');
""")


def move(task_id: str, src: str, dst: str, **cols) -> bool:
    if dst not in ALLOWED.get(src, set()):
        raise ValueError(f"非法流转 {src} -> {dst}")
    sets = ", ".join(["status = ?"] + [f"{k} = ?" for k in cols])
    # WHERE 带上旧状态：两个 Worker 同时抢，只有一个 rowcount == 1
    cur = db.execute(f"UPDATE tasks SET {sets} WHERE id = ? AND status = ?", (dst, *cols.values(), task_id, src))
    return cur.rowcount == 1


def status(task_id: str) -> tuple:
    return db.execute("SELECT status, attempts, next_run_at FROM tasks WHERE id = ?", (task_id,)).fetchone()


print("worker-1 抢 t_ok:", move("t_ok", "pending", "running"))
print("worker-2 抢 t_ok:", move("t_ok", "pending", "running"))
move("t_ok", "running", "succeeded")
print("t_ok:", status("t_ok"))
try:
    move("t_ok", "succeeded", "running")
except ValueError as e:
    print("重放已完成任务:", e)

now, src = 0, "pending"
while True:
    move("t_bad", src, "running")
    attempts = status("t_bad")[1] + 1
    error = "LLM 超时"
    if attempts > MAX_RETRIES:
        move("t_bad", "running", "failed", attempts=attempts, error=error)
        db.execute("INSERT INTO dead_letters VALUES (?, ?)", ("t_bad", error))
        break
    delay = 2 ** attempts  # 2、4、8 秒
    move("t_bad", "running", "retrying", attempts=attempts, next_run_at=now + delay, error=error)
    print(f"t={now:>2} 第 {attempts} 次失败，{delay}s 后重试 ->", status("t_bad"))
    now, src = now + delay, "retrying"
db.commit()
print(f"t={now:>2} 超过重试次数 ->", status("t_bad"))
print("死信表:", db.execute("SELECT * FROM dead_letters").fetchall())
