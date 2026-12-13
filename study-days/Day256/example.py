# 可暂停恢复：每步写 Checkpoint（带版本号乐观锁），等审批时释放 Worker，副作用用幂等键防重复
import json
import sqlite3

STEPS = ["draft", "approve", "send_mail", "archive"]
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE runs(run_id TEXT PRIMARY KEY, status TEXT, cursor INT, state TEXT, version INT);
CREATE TABLE effects(idem_key TEXT PRIMARY KEY, result TEXT);   -- 副作用账本
""")
db.execute("INSERT INTO runs VALUES('r1', 'pending', 0, '{}', 0)")


def load(run_id: str) -> tuple[str, int, dict, int]:
    status, cursor, state, version = db.execute(
        "SELECT status, cursor, state, version FROM runs WHERE run_id = ?", (run_id,)).fetchone()
    return status, cursor, json.loads(state), version


def save(run_id: str, version: int, status: str, cursor: int, state: dict) -> bool:
    # 乐观锁：只有版本号没变才能写成功，防止"以为自己还活着"的旧 Worker 覆盖新进度
    cur = db.execute("UPDATE runs SET status=?, cursor=?, state=?, version=version+1 "
                     "WHERE run_id=? AND version=?",
                     (status, cursor, json.dumps(state, ensure_ascii=False), run_id, version))
    return cur.rowcount == 1


def do_step(run_id: str, step: str) -> str:
    if step != "send_mail":
        return f"{step} ok"
    inserted = db.execute("INSERT OR IGNORE INTO effects VALUES(?, '已发送')",
                          (f"{run_id}:send_mail",)).rowcount
    return "真的发出 1 封邮件" if inserted else "幂等键已存在，跳过发送"


def execute(worker: str, run_id: str) -> tuple | None:
    status, cursor, state, version = load(run_id)
    if status in ("waiting", "succeeded"):
        return None
    step = STEPS[cursor]
    if step == "approve" and "approved_by" not in state:
        save(run_id, version, "waiting", cursor, state)
        print(f"[{worker}] 到达审批点，状态 waiting，Worker 释放")
        return None
    return version, cursor, state, step, do_step(run_id, step)   # 已执行，还没写 Checkpoint


def commit(worker: str, run_id: str, pending: tuple) -> None:
    version, cursor, state, step, result = pending
    status = "succeeded" if cursor + 1 == len(STEPS) else "running"
    ok = save(run_id, version, status, cursor + 1, {**state, step: result})
    print(f"[{worker}] {step}: {result} -> {f'checkpoint v{version + 1}' if ok else '写回被拒绝（版本已变）'}")


def drive(worker: str, run_id: str) -> None:
    while (pending := execute(worker, run_id)) is not None:
        commit(worker, run_id, pending)


drive("worker-1", "r1")
status, cursor, state, version = load("r1")
save("r1", version, "pending", cursor + 1, {**state, "approved_by": "王经理"})   # 三天后审批通过
print("审批通过，重新入队")
stale = execute("worker-2", "r1")        # worker-2 发完邮件后卡住（网络分区 / 长 GC），没来得及写 Checkpoint
print("worker-2 卡住，租约过期，worker-3 接管")
drive("worker-3", "r1")
commit("worker-2", "r1", stale)          # worker-2 醒来想写回旧进度
status, cursor, state, version = load("r1")
print("最终:", status, f"v{version}", "| 邮件账本:", db.execute("SELECT COUNT(*) FROM effects").fetchone()[0], "条")
print("state:", state)
