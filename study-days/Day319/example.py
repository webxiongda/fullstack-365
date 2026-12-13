# 场景题：任务执行到一半 Worker 崩溃。复现"重跑导致邮件发两次"，再用 租约接管 + Checkpoint + 幂等键 修复
import sqlite3

STEPS = ["拉取订单", "生成发票", "发送邮件", "更新状态"]


class Mailbox:
    """外部邮件服务：支持幂等键，同一个键只真正发送一次"""
    def __init__(self) -> None:
        self.sent: list[str] = []
        self.keys: set[str] = set()

    def send(self, body: str, key: str | None = None) -> str:
        if key and key in self.keys:
            return "（幂等键已存在，没有重发）"
        if key:
            self.keys.add(key)
        self.sent.append(body)
        return 


class Crash(Exception):
    pass


def execute(db: sqlite3.Connection, mail: Mailbox, run_id: str, worker: str, fixed: bool, crash_at: str = "") -> None:
    row = db.execute("SELECT next_step FROM runs WHERE id=?", (run_id,)).fetchone()
    start = row[0] if fixed else 0                     # 修复前：重启后从头跑
    for i in range(start, len(STEPS)):
        step, note = STEPS[i], ""
        if step == "发送邮件":
            note = mail.send(f"发票 {run_id}", key=f"{run_id}:{i}" if fixed else None)
        print(f"  {worker} 完成第 {i} 步 {step}{note}")
        if step == crash_at:                           # 副作用已发生、Checkpoint 还没写时崩溃
            raise Crash(f"{worker} 在第 {i} 步之后被 kill")
        db.execute("UPDATE runs SET next_step=? WHERE id=?", (i + 1, run_id))  # 每步写 Checkpoint
    db.execute("UPDATE runs SET status='done' WHERE id=?", (run_id,))


def claim(db: sqlite3.Connection, run_id: str, worker: str, now: int) -> bool:
    """租约：只有没人持有、或者租约已过期，才能抢到；原子 UPDATE 保证只有一个 Worker 成功"""
    cur = db.execute("UPDATE runs SET owner=?, lease_until=? WHERE id=? AND status='running' AND lease_until<?",
                     (worker, now + 30, run_id, now))
    return cur.rowcount == 1


for fixed in (False, True):
    print("== 修复后 ==" if fixed else "== 修复前 ==")
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE runs(id TEXT PRIMARY KEY, status TEXT, next_step INT, owner TEXT, lease_until INT)")
    db.execute("INSERT INTO runs VALUES('run-9', 'running', 0, NULL, -1)")
    mail = Mailbox()
    print(f"  t=0  A 抢租约：{claim(db, 'run-9', 'A', 0)}")
    try:
        execute(db, mail, "run-9", "A", fixed, crash_at="发送邮件")
    except Crash as e:
        print(f"  💥 {e}，心跳停止")
    print(f"  t=10 B 抢租约：{claim(db, 'run-9', 'B', 10)}（A 的租约到 t=30）")
    print(f"  t=31 B 抢租约：{claim(db, 'run-9', 'B', 31)}")
    execute(db, mail, "run-9", "B", fixed)
    status, step = db.execute("SELECT status, next_step FROM runs").fetchone()
    print(f"  结果：status={status} next_step={step}，客户收到邮件 {len(mail.sent)} 封")
