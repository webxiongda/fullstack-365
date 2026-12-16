# 用量统计 + 每日 token 配额（先预扣、后结算）+ 令牌桶限流（每分钟请求数）
from collections import defaultdict
from dataclasses import dataclass
from decimal import Decimal

PRICE = {"small": (Decimal("1"), Decimal("4")), "large": (Decimal("10"), Decimal("40"))}  # 示例价：元 / 百万 token（输入, 输出）


def cost(model: str, prompt: int, completion: int) -> Decimal:
    pin, pout = PRICE[model]
    return ((pin * prompt + pout * completion) / 1_000_000).quantize(Decimal("0.000001"))


@dataclass
class TokenBucket:
    rate: float        # 每秒补多少个令牌
    capacity: float    # 桶容量 = 允许的突发量
    tokens: float = -1
    last: float = 0.0
    def allow(self, now: float) -> bool:
        if self.tokens < 0:
            self.tokens = self.capacity
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)  # 按流逝时间补令牌
        self.last = now
        if self.tokens >= 1:
            self.tokens -= 1
            return True
        return False


class Quota:
    def __init__(self, daily_limit: int):
        self.limit, self.used, self.reserved = daily_limit, defaultdict(int), defaultdict(int)
        self.ledger: list[tuple] = []
    def reserve(self, user: str, prompt: int, max_tokens: int) -> bool:
        need = prompt + max_tokens  # 调用前按最坏情况预扣，防止并发请求一起把配额打穿
        if self.used[user] + self.reserved[user] + need > self.limit:
            return False
        self.reserved[user] += need
        return True
    def settle(self, user: str, model: str, prompt: int, max_tokens: int, completion: int) -> None:
        self.reserved[user] -= prompt + max_tokens  # 拿到真实 usage 后退回预扣、记实际
        self.used[user] += prompt + completion
        self.ledger.append((user, model, prompt, completion, cost(model, prompt, completion)))


quota = Quota(daily_limit=10_000)
buckets: dict[str, TokenBucket] = {}  # 每个用户一个桶：每分钟 10 次，允许突发 3 次
calls = [(0, "u1", "small", 1200, 1000, 300), (0, "u1", "large", 3000, 2000, 900), (1, "u1", "large", 500, 4000, 200),
         (2, "u1", "small", 800, 500, 100), (20, "u1", "small", 800, 4000, 100), (20, "u2", "small", 9000, 2000, 0), (21, "u2", "small", 2000, 500, 400)]
for now, user, model, prompt, max_tokens, real_out in calls:
    if not buckets.setdefault(user, TokenBucket(rate=1 / 6, capacity=3)).allow(now):
        print(f"t={now} {user} 429 请求太频繁")
        continue
    if not quota.reserve(user, prompt, max_tokens):
        left = quota.limit - quota.used[user] - quota.reserved[user]
        print(f"t={now} {user} 429 配额不足：需要 {prompt + max_tokens}，剩余 {left}")
        continue
    quota.settle(user, model, prompt, max_tokens, real_out)
    print(f"t={now} {user} {model} ok，已用 {quota.used[user]}")

report: dict[str, list] = defaultdict(lambda: [0, Decimal("0")])
for user, model, p, c, money in quota.ledger:
    report[f"{user}/{model}"][0] += p + c
    report[f"{user}/{model}"][1] += money
for k in sorted(report):
    print(f"账单 {k}: {report[k][0]} tokens, ¥{report[k][1]}")
