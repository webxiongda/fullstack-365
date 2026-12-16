# 并行工具调用与推测执行：用"虚拟时钟"跑 asyncio，耗时是算出来的，不受机器快慢影响
import asyncio
import heapq
import itertools


class VirtualClock:
    def __init__(self) -> None:
        self.now = 0
        self._timers: list[tuple[int, int, asyncio.Future]] = []
        self._seq = itertools.count()

    async def sleep(self, ms: int) -> None:
        fut = asyncio.get_running_loop().create_future()
        heapq.heappush(self._timers, (self.now + ms, next(self._seq), fut))
        await fut

    async def run(self, coro) -> object:
        self.now, self._timers = 0, []
        task = asyncio.ensure_future(coro)
        while not task.done():
            for _ in range(20):
                await asyncio.sleep(0)               # 让所有就绪的协程跑到下一个 sleep
            if self._timers and not task.done():
                self.now, _, fut = heapq.heappop(self._timers)   # 时间直接跳到最早的定时器
                if not fut.done():                       # 被取消的协程，它的定时器直接丢掉
                    fut.set_result(None)
        return task.result()


clock = VirtualClock()
LATENCY = {"get_weather": 400, "get_calendar": 300, "search_kb": 600}
calls: list[str] = []


async def tool(name: str) -> str:
    calls.append(name)
    await clock.sleep(LATENCY[name])
    return f"{name}:ok"


async def serial(names: list[str]) -> list[str]:
    return [await tool(n) for n in names]


async def parallel(names: list[str], limit: int) -> list[str]:
    sem = asyncio.Semaphore(limit)                   # 并发上限：别把下游打爆，也受模型 API 限流约束

    async def one(n: str) -> str:
        async with sem:
            return await tool(n)
    return list(await asyncio.gather(*(one(n) for n in names)))   # 结果顺序和传入顺序一致


async def agent_turn(speculate: str | None, model_wants: str) -> str:
    # 模型规划要 800ms；推测执行：规划的同时先跑"大概率会用到"的只读工具
    pre = asyncio.ensure_future(tool(speculate)) if speculate else None
    await clock.sleep(800)                          # 假模型思考中，最后决定调用 model_wants
    if pre and speculate == model_wants:
        return await pre                              # 猜对了：结果可能已经好了
    if pre:
        pre.cancel()                                  # 猜错了：取消，浪费的调用要记账
    return await tool(model_wants)


async def main() -> None:
    names = list(LATENCY)
    for label, make in [("串行", lambda: serial(names)), ("并行 limit=3", lambda: parallel(names, 3)),
                        ("并行 limit=2", lambda: parallel(names, 2))]:
        result = await clock.run(make())
        print(f"{label:<12} 耗时 {clock.now:>4}ms  结果 {result}")
    for label, guess in [("不推测", None), ("推测对了", "search_kb"), ("推测错了", "get_weather")]:
        calls.clear()
        await clock.run(agent_turn(guess, "search_kb"))
        print(f"{label:<8} 耗时 {clock.now:>4}ms  实际发起的调用 {calls}")


asyncio.run(main())
