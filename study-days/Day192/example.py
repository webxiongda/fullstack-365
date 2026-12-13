# 模型 API 限流：请求数桶（RPM）+ Token 桶（TPM）双桶，超速时排队等待而不是报错
import asyncio
import selectors


class FakeTimeLoop(asyncio.SelectorEventLoop):
    """假时钟：没事可做时直接把时间拨到下一个定时器，顺序完全确定"""
    def __init__(self) -> None:
        self.now, sel = 0.0, selectors.DefaultSelector()
        real = sel.select
        def select(timeout=None):
            self.now += timeout or 0
            return real(0)
        sel.select = select
        super().__init__(sel)
    def time(self) -> float: return self.now


class TokenBucket:
    def __init__(self, rate: float, capacity: float) -> None:
        self.rate, self.capacity = rate, capacity   # 每秒补充 rate 个，最多存 capacity 个（允许的突发量）
        self.tokens = capacity
        self.last = asyncio.get_running_loop().time()
        self.lock = asyncio.Lock()                  # 排队取令牌：先来先得，大请求不会被小请求一直插队

    def _refill(self) -> None:
        now = asyncio.get_running_loop().time()
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)  # 惰性补充：用时才算
        self.last = now

    async def acquire(self, cost: float) -> None:
        if cost > self.capacity:
            raise ValueError(f"单次请求 {cost} 超过桶容量 {self.capacity}，永远拿不到")
        async with self.lock:
            self._refill()
            while self.tokens < cost:
                await asyncio.sleep((cost - self.tokens) / self.rate)   # 算出还差多久，睡到那时
                self._refill()
            self.tokens -= cost

    def refund(self, n: float) -> None:
        self.tokens = min(self.capacity, self.tokens + n)   # 预估多扣了，按实际用量退回


async def main() -> None:
    loop = asyncio.get_running_loop()
    rpm = TokenBucket(rate=1, capacity=3)          # 每秒 1 个请求，可突发 3 个
    tpm = TokenBucket(rate=500, capacity=4000)     # 每秒 500 token，可突发 4000
    starts: list[str] = []

    async def call_llm(name: str, est_tokens: int, real_tokens: int) -> None:
        await rpm.acquire(1)
        await tpm.acquire(est_tokens)              # 按预估 token（prompt + max_tokens）先扣
        starts.append(f"{name}@{loop.time():.1f}s")
        await asyncio.sleep(0.2)                   # 假模型调用
        tpm.refund(est_tokens - real_tokens)

    reqs = [("q1", 500, 300), ("q2", 500, 300), ("q3", 2500, 2000), ("q4", 2500, 2000),
            ("q5", 500, 500), ("q6", 3000, 1000), ("q7", 500, 400)]
    await asyncio.gather(*(call_llm(*r) for r in reqs))
    print("开始时间:", ", ".join(starts))
    print(f"全部完成 t={loop.time():.1f}s，0 个请求报错（超速的都在排队）")
    try:
        await tpm.acquire(5000)
    except ValueError as e:
        print("拒绝:", e)


asyncio.run(main(), loop_factory=FakeTimeLoop)
