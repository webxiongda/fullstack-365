# 面试串讲演示：状态机 + 乐观锁抢任务 + 步骤检查点 + 幂等键，模拟"副作用做完、检查点没写就崩了"
import sqlite3

ALLOWED = {"pending": {"running"}, "running": {"succeeded", "failed", "interrupted"},
           "interrupted": {"running"}, "succeeded": set(), "failed": set()}
STEPS = ["plan", "search", "send_email", "summarize"]
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE runs(id TEXT PRIMARY KEY, status TEXT, version INT);
CREATE TABLE steps(run_id TEXT, step TEXT, output TEXT, PRIMARY KEY(run_id, step));
INSERT INTO runs VALUES('r1', 'pending', 0);
""")
mailbox: dict[str, str] = {}          # 外部邮件服务：按幂等键去重（真实场景是对方 API 的 Idempotency-Key）


def transit(run_id: str, to: str, worker: str) -> bool:
    status, ver = db.execute("SELECT status, version FROM runs WHERE id=?", (run_id,)).fetchone()
    if to not in ALLOWED[status]:
        print(f"  {worker}: 非法迁移 {status} -> {to}，拒绝")
        return False
    cur = db.execute("UPDATE runs SET status=?, version=version+1 WHERE id=? AND version=?", (to, run_id, ver))
    ok = cur.rowcount == 1                # 乐观锁：版本号变了说明别人先改了
    print(f"  {worker}: {status} -> {to} {'成功' if ok else '失败（版本冲突）'}")
    return ok


def send_email(key: str, body: str) -> str:
    if key in mailbox:
        return f"重复请求，返回上次结果（{mailbox[key]}）"
    mailbox[key] = f"msg-{len(mailbox) + 1}"
    return f"已发送 {mailbox[key]}"


def execute(run_id: str, worker: str, crash_at: str | None) -> None:
    done = {s for (s,) in db.execute("SELECT step FROM steps WHERE run_id=?", (run_id,))}
    for step in STEPS:
        if step in done:
            print(f"  {step}: 跳过（检查点已有）")
            continue
        out = send_email(f"{run_id}:{step}", "周报") if step == "send_email" else f"{step} ok"
        print(f"  {step}: {out}")
        if step == crash_at:
            raise RuntimeError("进程被 kill")        # 副作用已经发生，检查点还没写
        db.execute("INSERT INTO steps VALUES(?, ?, ?)", (run_id, step, out))   # 写检查点
    transit(run_id, "succeeded", worker)


print("第 1 次执行:")
transit("r1", "running", "worker-A")
try:
    execute("r1", "worker-A", crash_at="send_email")
except RuntimeError as e:
    print("  崩溃:", e)
    transit("r1", "interrupted", "recovery")      # 真实场景：租约过期后由恢复任务标记
print("两个 worker 同时抢恢复:")
_, ver = db.execute("SELECT status, version FROM runs WHERE id='r1'").fetchone()
for w in ["worker-B", "worker-C"]:                # 两人读到的是同一个版本号
    cur = db.execute("UPDATE runs SET status='running', version=version+1 WHERE id='r1' AND version=?", (ver,))
    print(f"  {w}: {'抢到' if cur.rowcount else '没抢到'}")
print("worker-B 续跑:")
execute("r1", "worker-B", crash_at=None)
transit("r1", "running", "worker-C")
print("邮件实际发送次数:", len(mailbox))
print("最终:", db.execute("SELECT status, version FROM runs").fetchone(),
      [s for (s,) in db.execute("SELECT step FROM steps ORDER BY rowid")])
