# Agent 工程化闭卷自测：虚拟时钟令牌桶、崩溃重试 + 幂等键、pass@k 与 pass^k（输出确定）
from math import comb


class TokenBucket:
    def __init__(self, rate: float, capacity: int) -> None:
        self.rate, self.capacity = rate, capacity
        self.tokens, self.last = float(capacity), 0.0

    def acquire(self, now: float) -> float:
        # 惰性补充：按距离上次的时间补令牌，返回需要等待的秒数（0 表示马上放行）
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)
        self.last = now
        if self.tokens >= 1:
            self.tokens -= 1
            return 0.0
        wait = (1 - self.tokens) / self.rate
        self.tokens = 0.0
        self.last = now + wait
        return wait


print("Q1 令牌桶：每秒 2 个、容量 3，第 0 秒同时来 6 个请求")
bucket, now = TokenBucket(rate=2, capacity=3), 0.0
for i in range(1, 7):
    wait = bucket.acquire(now)
    now += wait                                # 排队等令牌而不是报错
    print(f"  请求{i}: 等待 {wait:.1f}s，第 {now:.1f}s 发出")

print("Q2 崩溃重试：副作用做完、检查点没写就崩")
charged: dict[str, int] = {}                   # 下游支付系统：按幂等键去重


def charge(key: str, amount: int) -> str:
    if key in charged:
        return f"重复请求，返回上次结果（{charged[key]} 元）"
    charged[key] = amount
    return f"扣款 {amount} 元"


for attempt, key in [(1, "run7:step3"), (2, "run7:step3")]:
    print(f"  第 {attempt} 次执行:", charge(key, 99))
print("  键 = run_id:step，实际扣款笔数:", len(charged))
charged.clear()
print("  重试时现生成 uuid 当键:", charge("uuid-aaa", 99), "/", charge("uuid-bbb", 99))
print("  实际扣款笔数:", len(charged), "← 重复扣款")


def pass_at_k(n: int, c: int, k: int) -> float:
    return 1 - comb(n - c, k) / comb(n, k)    # k 次里至少成功一次（无偏估计）


def pass_pow_k(n: int, c: int, k: int) -> float:
    return comb(c, k) / comb(n, k)            # k 次全部成功


print("Q3 一个用例跑 10 次成功 7 次")
for k in (1, 3):
    print(f"  k={k}: pass@k={pass_at_k(10, 7, k):.3f} pass^k={pass_pow_k(10, 7, k):.3f}")
