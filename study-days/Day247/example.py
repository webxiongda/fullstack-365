# 面试串讲演示：有界队列（背压）+ Worker 池（并发上限）+ 令牌桶（模型 RPM）+ 截止时间传播，用虚拟时钟保证输出确定
import asyncio
import selectors


class VirtualClockLoop(asyncio.SelectorEventLoop):
    # 假时钟：事件循环要"睡"多久，时间就直接跳过去多久，不真的等
    def __init__(self) -> None:
        self.now = 0.0
        loop = self

        class Sel(selectors.SelectSelector):
            def select(self, timeout=None):
                if timeout and timeout > 0:
                    loop.now += timeout
                return []
        super().__init__(Sel())

    def time(self) -> float:
        return self.now


class TokenBucket:
    def __init__(self, rate: float, burst: int) -> None:
        self.rate, self.tokens, self.last = rate, float(burst), 0.0
        self.burst = burst

    async def acquire(self) -> None:
        loop = asyncio.get_running_loop()
        while True:
            now = loop.time()
            self.tokens = min(self.burst, self.tokens + (now - self.last) * self.rate)
            self.last = now
            if self.tokens >= 1:
                self.tokens -= 1
                return
            await asyncio.sleep((1 - self.tokens) / self.rate)     # 不够就等到下一枚令牌


async def main() -> None:
    loop = asyncio.get_running_loop()
    queue: asyncio.Queue = asyncio.Queue(maxsize=6)
    bucket = TokenBucket(rate=2, burst=2)          # 模型接口限 2 次/秒，允许突发 2 次
    result: dict[str, str] = {}
    for i in range(8):                             # 8 个任务同时进来，队列只收 6 个
        try:
            queue.put_nowait((f"t{i}", loop.time() + 3.2))          # 每个任务 3.2 秒截止
        except asyncio.QueueFull:
            result[f"t{i}"] = "拒绝（队列满，返回 429 让客户端退避）"

    async def worker() -> None:
        while not queue.empty():
            tid, deadline = queue.get_nowait()
            try:
                async with asyncio.timeout_at(deadline):       # 截止时间一路传下去，排队等令牌也算
                    await bucket.acquire()
                    start = loop.time()
                    await asyncio.sleep(1.5)                   # mock 模型调用 1.5 秒
                    result[tid] = f"完成 开始={start:.1f}s 结束={loop.time():.1f}s"
            except TimeoutError:
                result[tid] = f"超时取消 @ {loop.time():.1f}s"

    await asyncio.gather(*(worker() for _ in range(3)))       # Worker 池：最多 3 个并发
    for tid in sorted(result):
        print(tid, result[tid])
    print(f"总耗时(虚拟) {loop.time():.1f}s")


asyncio.run(main(), loop_factory=VirtualClockLoop)
