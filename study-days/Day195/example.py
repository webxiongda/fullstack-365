# M28 最小闭环：Worker 池 + 按租户轮转调度 + 模型调用令牌桶 + 取消信号传到工具，最后用断言当并发测试
import asyncio
import selectors
from collections import deque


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


class Bucket:                                    # 令牌桶（第 192 天），排队等而不是报错
    def __init__(self, rate: float, cap: float) -> None:
        self.rate, self.cap, self.tokens, self.last, self.lock = rate, cap, cap, 0.0, asyncio.Lock()

    async def acquire(self) -> None:
        async with self.lock:
            while True:
                now = asyncio.get_running_loop().time()
                self.tokens, self.last = min(self.cap, self.tokens + (now - self.last) * self.rate), now
                if self.tokens >= 1 - 1e-9:          # 留一点浮点误差余量
                    self.tokens -= 1
                    return
                await asyncio.sleep((1 - self.tokens) / self.rate)


async def main() -> None:
    loop = asyncio.get_running_loop()
    queues = {"A": deque(f"A{i}" for i in range(100)), "B": deque(f"B{i}" for i in range(3)), "C": deque(["C-long"])}
    order = deque(queues)                        # 轮转顺序：A → B → C → A ...
    bucket, status, done_at, running = Bucket(rate=4, cap=4), {}, {}, {}
    stats = {"llm_calls": 0, "llm_errors": 0, "tool_cancelled": 0}

    def pick() -> str | None:
        for _ in range(len(order)):
            tenant = order[0]
            order.rotate(-1)                     # 不管取没取到，都轮到下一个租户
            if queues[tenant]:
                return queues[tenant].popleft()
        return None

    async def run_job(job: str) -> None:
        await bucket.acquire()                   # 所有模型调用统一过令牌桶
        stats["llm_calls"] += 1
        await asyncio.sleep(0.2)                 # 假模型
        try:
            await asyncio.sleep(10 if job == "C-long" else 0.3)   # 工具执行
        except asyncio.CancelledError:
            stats["tool_cancelled"] += 1         # 工具层收到取消：杀子进程、清理临时文件
            raise
        done_at[job] = loop.time()

    async def worker() -> None:
        while (job := pick()) is not None:
            task = running[job] = asyncio.create_task(run_job(job))
            await asyncio.wait([task])           # 用 wait 不用 await：子任务被取消时 Worker 自己不跟着退出
            status[job] = "cancelled" if task.cancelled() else "succeeded"

    loop.call_at(1.0, lambda: running["C-long"].cancel())   # 用户在 t=1 点了"停止"
    await asyncio.gather(*(worker() for _ in range(4)))

    b_last = max(done_at[f"B{i}"] for i in range(3))
    assert b_last < 2, "小租户被饿死了"
    assert stats["llm_errors"] == 0 and stats["llm_calls"] == 104
    assert status["C-long"] == "cancelled" and stats["tool_cancelled"] == 1
    print(f"[测试1] A 提交 100 个，B 的 3 个任务最晚 t={b_last:.1f}s 完成（FIFO 要等到 A 跑完）")
    print(f"[测试2] 模型调用 {stats['llm_calls']} 次，报错 {stats['llm_errors']} 次，超速时按 4 次/秒排队")
    print(f"[测试3] C-long 状态 {status['C-long']}，工具收到取消 {stats['tool_cancelled']} 次")
    print(f"全部结束 t={loop.time():.1f}s，成功 {sum(v == 'succeeded' for v in status.values())} 个")


asyncio.run(main(), loop_factory=FakeTimeLoop)
