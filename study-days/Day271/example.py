# 成本预算与熔断：调用前预估、调用后记账；80% 降级到小模型，100% 停止并通知；模型接口连续失败就熔断
from dataclasses import dataclass, field

PRICE = {"large": (4.0, 16.0), "small": (0.3, 1.2)}     # (输入, 输出) 分 / 千 token，假价格


class FakeClock:
    now = 0


@dataclass
class Budget:
    limit: float                                       # 单任务预算（分）
    spent: float = 0.0
    events: list[str] = field(default_factory=list)

    def estimate(self, model: str, in_tok: int, max_out: int) -> float:
        p_in, p_out = PRICE[model]
        return (in_tok * p_in + max_out * p_out) / 1000   # 按 max_tokens 估上限，宁可估高

    def choose(self, in_tok: int, max_out: int) -> str | None:
        for model in ["large", "small"]:
            if self.spent >= 0.8 * self.limit and model == "large":
                continue                               # 花到 80%：不再用大模型，降级
            if self.spent + self.estimate(model, in_tok, max_out) <= self.limit:
                return model
        self.events.append(f"预算不足：已花 {self.spent:.2f} 分 / 上限 {self.limit} 分，停止并通知负责人")
        return None

    def charge(self, model: str, in_tok: int, out_tok: int) -> None:
        p_in, p_out = PRICE[model]
        self.spent += (in_tok * p_in + out_tok * p_out) / 1000   # 按 usage 里的真实 token 记账


class Breaker:                                         # 熔断器：closed → open → half_open → closed
    def __init__(self, fails: int, cooldown_ms: int) -> None:
        self.state, self.fail, self.max_fail, self.cooldown, self.opened_at = "closed", 0, fails, cooldown_ms, 0

    def allow(self) -> bool:
        if self.state == "open" and FakeClock.now - self.opened_at >= self.cooldown:
            self.state = "half_open"                   # 冷却结束：放一个探测请求过去
        return self.state != "open"

    def record(self, ok: bool) -> None:
        if ok:
            self.state, self.fail = "closed", 0
            return
        self.fail += 1
        if self.state == "half_open" or self.fail >= self.max_fail:
            self.state, self.opened_at = "open", FakeClock.now


b = Budget(limit=60.0)
in_tok = 2000
for step in range(1, 9):                               # 一个"停不下来"的 Agent，每步上下文变长
    model = b.choose(in_tok, max_out=500)
    if model is None:
        break
    b.charge(model, in_tok, out_tok=300)
    print(f"第 {step} 步 用 {model:<5} 输入 {in_tok} token  累计 {b.spent:5.2f} 分")
    in_tok += 1500
print(b.events[-1])

br = Breaker(fails=3, cooldown_ms=10_000)
script = [False, False, False, None, None, True, True]  # 假模型接口：连续 3 次 503；None 表示那时请求被熔断挡住，不会发出
for i, ok in enumerate(script):
    FakeClock.now = i * 4000
    if not br.allow():
        print(f"t={FakeClock.now:>5}ms 熔断中，直接走 fallback 模型，不打上游")
        continue
    before = br.state
    br.record(ok is not False)
    print(f"t={FakeClock.now:>5}ms 调用{'成功' if ok is not False else '失败'}  状态 {before} -> {br.state}")
