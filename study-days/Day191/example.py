# 公平调度：大租户一次提交 12 个任务，小租户 3 个。FIFO 会让小租户干等，按租户轮转 + 每租户并发上限就不会
import asyncio
import selectors
from collections import OrderedDict, deque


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


class FairQueue:
    """每个租户一条子队列，轮流取；fair=False 时退化成一条全局 FIFO"""
    def __init__(self, fair: bool, per_tenant_limit: int) -> None:
        self.fair, self.limit = fair, per_tenant_limit
        self.queues: OrderedDict[str, deque[str]] = OrderedDict()
        self.fifo: deque[tuple[str, str]] = deque()
        self.running: dict[str, int] = {}             # 每个租户正在跑几个
        self.cond = asyncio.Condition()

    def put(self, tenant: str, job: str) -> None:   # 同一个线程里同步调用，不需要加锁
        self.queues.setdefault(tenant, deque()).append(job)
        self.fifo.append((tenant, job))

    def _pick(self) -> tuple[str, str] | None:
        if not self.fair:
            return self.fifo.popleft() if self.fifo else None
        for tenant in list(self.queues):            # 按轮转顺序找第一个"有活且没超并发上限"的租户
            if self.queues[tenant] and self.running.get(tenant, 0) < self.limit:
                self.queues.move_to_end(tenant)     # 取完挪到队尾，下次轮到别人
                return tenant, self.queues[tenant].popleft()
        return None

    async def get(self) -> tuple[str, str]:
        async with self.cond:
            while (item := self._pick()) is None:
                await self.cond.wait()                  # 没有可取的任务就睡，等 done() 唤醒
            self.running[item[0]] = self.running.get(item[0], 0) + 1
            return item

    async def done(self, tenant: str) -> None:
        async with self.cond:
            self.running[tenant] -= 1
            self.cond.notify_all()                  # 名额空出来了，唤醒等待的 Worker


async def simulate(fair: bool, limit: int) -> None:
    loop, q = asyncio.get_running_loop(), FairQueue(fair, per_tenant_limit=limit)
    finish: dict[str, list[float]] = {}
    for tenant, n in [("tenant-A", 12), ("tenant-B", 3)]:   # A 先一口气提交 12 个，B 后提交 3 个
        for i in range(n):
            q.put(tenant, f"{tenant[-1]}{i}")

    async def worker() -> None:
        while True:
            tenant, job = await q.get()
            await asyncio.sleep(1)                  # 每个任务 1 秒
            finish.setdefault(tenant, []).append(loop.time())
            await q.done(tenant)

    workers = [asyncio.create_task(worker()) for _ in range(3)]  # 全局并发上限 = 3 个 Worker
    while sum(map(len, finish.values())) < 15:
        await asyncio.sleep(0.5)
    for w in workers:
        w.cancel()
    a, b = finish["tenant-A"], finish["tenant-B"]
    name = f"轮转，每租户上限 {limit}" if fair else "全局 FIFO"
    print(f"{name}: A 最后完成 {max(a):.0f}s | B 完成于 {b} 平均 {sum(b) / 3:.1f}s")


for fair, limit in [(False, 99), (True, 99), (True, 2)]:
    asyncio.run(simulate(fair, limit), loop_factory=FakeTimeLoop)
