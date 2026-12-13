# 断点续跑 + 幂等键：崩溃发生在"副作用做完、检查点还没写"的窗口里，重跑也不能重复扣款
import sqlite3


class Crash(Exception):
    pass


class FakePaymentAPI:
    """模拟下游支付接口：像 Stripe 一样支持 Idempotency-Key，同一个 key 只扣一次"""

    def __init__(self) -> None:
        self.charges: list[int] = []
        self.seen: dict[str, str] = {}

    def charge(self, amount: int, idem_key: str) -> str:
        if idem_key in self.seen:
            return self.seen[idem_key]          # 重复请求：返回第一次的结果
        self.charges.append(amount)
        self.seen[idem_key] = f"pay-{len(self.charges)}"
        return self.seen[idem_key]


def run(db: sqlite3.Connection, api: FakePaymentAPI, run_id: str, crash_after_charge: bool,
        key_fn) -> None:
    steps = ["plan", "charge", "notify"]
    done = {r[0] for r in db.execute("SELECT step FROM checkpoints WHERE run_id = ?", (run_id,))}
    for i, step in enumerate(steps):
        if step in done:
            print(f"  跳过 {step}（检查点已有）")
            continue
        if step == "charge":
            key = key_fn(run_id, i, step)
            result = api.charge(99, idem_key=key)
            if crash_after_charge:
                raise Crash("扣款成功，但检查点还没写进去")
        else:
            result = "ok"
        db.execute("INSERT INTO checkpoints VALUES (?, ?, ?)", (run_id, step, result))
        db.commit()
        print(f"  完成 {step} -> {result}")


def stable_key(run_id: str, i: int, step: str) -> str:
    return f"{run_id}:{i}:{step}"               # 由 run + 步骤位置决定，重跑时完全一样


counter = iter(range(100))
def random_key(run_id: str, i: int, step: str) -> str:
    return f"uuid-{next(counter)}"              # 错误示范：每次调用现生成，等于没有幂等


for name, key_fn in [("稳定幂等键", stable_key), ("每次新生成 key", random_key)]:
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE checkpoints (run_id TEXT, step TEXT, result TEXT, PRIMARY KEY (run_id, step))")
    api = FakePaymentAPI()
    print(f"== {name}")
    try:
        run(db, api, "run-7", crash_after_charge=True, key_fn=key_fn)
    except Crash as e:
        print(f"  崩溃：{e}")
    print("  -- 重启，断点续跑 --")
    run(db, api, "run-7", crash_after_charge=False, key_fn=key_fn)
    print(f"  实际扣款次数 = {len(api.charges)}，金额 = {sum(api.charges)}")

# 检查点表的主键也是一层保护：同一步重复写会被数据库拒绝
try:
    db.execute("INSERT INTO checkpoints VALUES ('run-7', 'plan', 'ok')")
except sqlite3.IntegrityError as e:
    print("重复写检查点被拒绝:", e)
