# M36 压测最小闭环：100 个并发任务 + mock 模型（模拟真实时延）+ 数据库连接池，虚拟时钟算吞吐 / P95 / 错误率
import asyncio
import selectors


class VirtualClockLoop(asyncio.SelectorEventLoop):
    def __init__(self) -> None:          # 假时钟：sleep 多久时间就跳多久，压测几秒钟的"虚拟时间"瞬间跑完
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


def model_latency(task: int, step: int) -> float:
    x = (task * 37 + step * 11) % 100              # 确定的"伪随机"：95% 落在 0.6～1.5s，5% 长尾 4s
    return 4.0 if x >= 95 else 0.6 + (x % 10) / 10


async def run_task(i: int, pool: asyncio.Semaphore, hold_whole_task: bool) -> float | None:
    loop = asyncio.get_running_loop()
    start = loop.time()
    await asyncio.sleep(i * 0.05)                   # 5 秒内均匀到达 100 个任务
    arrive = loop.time()

    async def db_write(secs: float) -> None:
        async with asyncio.timeout(3):              # 拿连接最多等 3 秒，超时算错误（像 QueuePool timeout）
            await pool.acquire()
        try:
            await asyncio.sleep(secs)
        finally:
            pool.release()

    try:
        if hold_whole_task:                         # v1 的 bug：整个任务占着一个连接，模型调用期间也不放
            async with asyncio.timeout(3):
                await pool.acquire()
        try:
            for step in range(3):
                await asyncio.sleep(model_latency(i, step))           # mock 模型
                await asyncio.sleep(0.02) if hold_whole_task else await db_write(0.02)   # 写步骤记录
        finally:
            if hold_whole_task:
                pool.release()
    except TimeoutError:
        return None
    return loop.time() - arrive


def p(values: list[float], q: float) -> float:      # nearest-rank 分位数
    s = sorted(values)
    return s[max(0, int(round(q * len(s))) - 1)]


async def bench(name: str, hold: bool, pool_size: int) -> None:
    loop = asyncio.get_running_loop()
    t0 = loop.time()
    pool = asyncio.Semaphore(pool_size)
    res = await asyncio.gather(*(run_task(i, pool, hold) for i in range(100)))
    ok = [r for r in res if r is not None]
    span = loop.time() - t0
    print(f"{name} | 成功 {len(ok)} | 错误率 {1 - len(ok) / len(res):.0%} | 吞吐 {len(ok) / span:.1f}/s"
          f" | P50 {p(ok, 0.5):.2f}s | P95 {p(ok, 0.95):.2f}s")


async def main() -> None:
    await bench("v1 连接占满整个任务", hold=True, pool_size=10)
    await bench("v1 连接池加到 30", hold=True, pool_size=30)
    await bench("v2 只在写库时拿连接", hold=False, pool_size=10)


asyncio.run(main(), loop_factory=VirtualClockLoop)
