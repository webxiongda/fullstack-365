# M27 最小闭环：状态机 + 租约/心跳 + fencing 版本号 + 幂等键 + 事件日志（sqlite3 + 假时钟）
import sqlite3

LEASE = 30                                   # 租约 30 秒，Worker 每做完一步续一次
STEPS = ["search", "send_email", "summarize"]
ALLOWED = {("pending", "running"), ("running", "succeeded"),
           ("running", "failed"), ("pending", "cancelled"), ("running", "cancelled")}
db = sqlite3.connect(":memory:", isolation_level=None)
db.executescript("""
CREATE TABLE runs (id TEXT PRIMARY KEY, status TEXT, owner TEXT, lease_until INT, version INT, next_step INT);
CREATE TABLE events (seq INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT, at INT, msg TEXT);
CREATE TABLE idem (key TEXT PRIMARY KEY, result TEXT);
INSERT INTO runs VALUES ('r1', 'pending', NULL, 0, 0, 0);
""")
emails_sent: list[str] = []


def log(run_id: str, now: int, msg: str) -> None:
    db.execute("INSERT INTO events (run_id, at, msg) VALUES (?, ?, ?)", (run_id, now, msg))


def set_status(run_id: str, to: str, now: int) -> None:
    cur = db.execute("SELECT status FROM runs WHERE id = ?", (run_id,)).fetchone()[0]
    if (cur, to) not in ALLOWED:
        raise ValueError(f"非法转换 {cur} -> {to}")
    db.execute("UPDATE runs SET status = ? WHERE id = ?", (to, run_id))
    log(run_id, now, f"{cur} -> {to}")


def claim(worker: str, now: int) -> tuple[str, int, int] | None:
    # 领取：pending 的，或者 running 但租约已过期的（原 Worker 大概率挂了）
    row = db.execute("""UPDATE runs SET owner = ?, lease_until = ?, version = version + 1
        WHERE id = (SELECT id FROM runs WHERE status = 'pending' OR (status = 'running' AND lease_until < ?) LIMIT 1)
        RETURNING id, version, next_step, status""", (worker, now + LEASE, now)).fetchone()
    if row is None:
        return None
    run_id, version, step, status = row
    if status == "pending":
        set_status(run_id, "running", now)
    else:
        log(run_id, now, "租约过期，原 Worker 视为失联")
    log(run_id, now, f"{worker} 领取 version={version} 从第 {step} 步开始")
    return run_id, version, step


def commit_step(run_id: str, version: int, step: int, now: int) -> bool:
    # fencing：带着领取时的 version 写，被别人接管后 version 变了，旧 Worker 的写入全部作废
    n = db.execute("UPDATE runs SET next_step = ?, lease_until = ? WHERE id = ? AND version = ?",
                   (step + 1, now + LEASE, run_id, version)).rowcount
    return n == 1


def do_step(run_id: str, step: int) -> str:
    key = f"{run_id}:{step}:{STEPS[step]}"   # 幂等键：run + 步骤位置，重做时不变
    if (hit := db.execute("SELECT result FROM idem WHERE key = ?", (key,)).fetchone()):
        return f"{hit[0]}（幂等命中，未重复执行）"
    if STEPS[step] == "send_email":
        emails_sent.append(key)
    db.execute("INSERT INTO idem VALUES (?, ?)", (key, f"{STEPS[step]} ok"))
    return f"{STEPS[step]} ok"


run_id, va, _ = claim("worker-a", now=0)
print("A:", do_step(run_id, 0), "| 提交", commit_step(run_id, va, 0, now=10))
print("A:", do_step(run_id, 1), "| 然后卡死（GC 停顿 / 网络分区），没来得及提交")
print("t=20 B 尝试领取:", claim("worker-b", now=20))                 # 租约到 40，还没过期
run_id, vb, step = claim("worker-b", now=45)
for s in range(step, len(STEPS)):
    print("B:", do_step(run_id, s), "| 提交", commit_step(run_id, vb, s, now=45 + s))
set_status(run_id, "succeeded", now=48)
print("t=50 A 醒来提交第 1 步:", commit_step(run_id, va, 1, now=50))
try:
    set_status(run_id, "running", now=51)
except ValueError as e:
    print("拒绝:", e)
print("邮件实际发送:", len(emails_sent), "封")
for row in db.execute("SELECT seq, at, msg FROM events"):
    print("  event", row)
