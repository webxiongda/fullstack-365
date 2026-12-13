# 背压与过载保护：请求 4 个/秒，处理能力只有 2 个/秒。对比"无界队列"、"有界 + 拒绝"、"有界 + 等待"、"过期丢弃"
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


async def simulate(mode: str) -> None:
    loop = asyncio.get_running_loop()
    q: asyncio.Queue[float] = asyncio.Queue(maxsize=0 if mode in ("无界队列", "过期丢弃") else 4)
    stats = {"accepted": 0, "rejected": 0, "expired": 0, "max_depth": 0}
    waits: list[float] = []

    async def worker() -> None:
        while True:
            enq_at = await q.get()
            waited = loop.time() - enq_at
            if mode == "过期丢弃" and waited > 2:   # 用户早就不等了，做了也白做
                stats["expired"] += 1
            else:
                waits.append(waited)
                await asyncio.sleep(1)             # 每个请求处理 1 秒，2 个 Worker = 2 个/秒
            q.task_done()

    workers = [asyncio.create_task(worker()) for _ in range(2)]
    for _ in range(20):                            # 5 秒内来 20 个请求
        if mode == "有界 + 等待":
            await q.put(loop.time())               # 队列满就让生产者等：压力传回上游
            stats["accepted"] += 1
        else:
            try:
                q.put_nowait(loop.time())
                stats["accepted"] += 1
            except asyncio.QueueFull:
                stats["rejected"] += 1             # 直接回 429 + Retry-After，比让用户干等好
        stats["max_depth"] = max(stats["max_depth"], q.qsize())
        await asyncio.sleep(0.25)
    produced_at = loop.time()
    await q.join()
    for w in workers:
        w.cancel()
    print(f"{mode:8}| 接收 {stats['accepted']:2} 拒绝 {stats['rejected']:2} 过期 {stats['expired']} "
          f"| 队列最深 {stats['max_depth']:2} | 最长排队 {max(waits):.2f}s | "
          f"生产者 {produced_at:.1f}s 发完，全部处理完 {loop.time():.1f}s")


for mode in ["无界队列", "有界 + 拒绝", "有界 + 等待", "过期丢弃"]:
    asyncio.run(simulate(mode), loop_factory=FakeTimeLoop)
