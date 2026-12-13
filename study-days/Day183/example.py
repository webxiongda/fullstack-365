# 长任务的三个问题：进程崩溃、重启从头跑、超时 —— 对比"只放内存"和"每步落库"两种跑法
import sqlite3

STEPS = ["检索资料", "调用模型写草稿", "发送审批邮件", "调用模型润色", "生成报告"]
SIDE_EFFECT = {"发送审批邮件"}  # 有副作用的步骤：真实世界里发出去就收不回


class Crash(Exception):
    """模拟 kill -9 / OOM / 发版重启：进程直接没了"""


def run_in_memory(crash_at: int | None, log: list[str]) -> None:
    done = 0  # 进度只在内存里，进程一死就没了
    for i, name in enumerate(STEPS):
        if i == crash_at:
            raise Crash(name)
        log.append(name)
        done += 1


def run_with_checkpoint(db: sqlite3.Connection, run_id: str, crash_at: int | None, log: list[str]) -> None:
    row = db.execute("SELECT next_step FROM runs WHERE id = ?", (run_id,)).fetchone()
    start = row[0] if row else 0  # 从数据库读进度：重启后接着跑
    if row is None:
        db.execute("INSERT INTO runs VALUES (?, 0)", (run_id,))
    for i in range(start, len(STEPS)):
        if i == crash_at:
            raise Crash(STEPS[i])
        log.append(STEPS[i])
        # 每做完一步立刻提交，这一步就"算数"了
        db.execute("UPDATE runs SET next_step = ? WHERE id = ?", (i + 1, run_id))
        db.commit()


def report(title: str, log: list[str]) -> None:
    mails = sum(1 for s in log if s in SIDE_EFFECT)
    print(f"{title}: 执行步骤 {len(log)} 次，邮件发了 {mails} 封")


# 场景 1：只放内存，第 4 步（润色）时进程崩溃，重启后从头再来
log: list[str] = []
try:
    run_in_memory(crash_at=3, log=log)
except Crash as e:
    print(f"[内存] 崩溃在：{e}，已做 {len(log)} 步全部丢失")
run_in_memory(crash_at=None, log=log)
report("[内存] 重启后", log)

# 场景 2：每步落库，同样位置崩溃，重启后从 next_step 继续
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE runs (id TEXT PRIMARY KEY, next_step INTEGER)")
log = []
try:
    run_with_checkpoint(db, "run-1", crash_at=3, log=log)
except Crash as e:
    nxt = db.execute("SELECT next_step FROM runs").fetchone()[0]
    print(f"[落库] 崩溃在：{e}，数据库记录 next_step={nxt}")
run_with_checkpoint(db, "run-1", crash_at=None, log=log)
report("[落库] 重启后", log)

# 场景 3：超时。假时钟：每步耗时（秒），网关对单个请求 60 秒超时
cost = {"检索资料": 5, "调用模型写草稿": 40, "发送审批邮件": 1, "调用模型润色": 35, "生成报告": 20}
total = sum(cost.values())
print(f"整个任务 {total} 秒，单个 HTTP 请求最长 60 秒 -> 放在请求里同步跑会超时：{total > 60}")
print("结论：长任务要异步化（立即返回 run_id）+ 每步落库 + 副作用步骤要幂等")
