# 优先级队列 + 取消传播 + 截止时间传播：取消 Run 时正在跑的工具也要收到，子调用只能用剩余时间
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


def t() -> str:
    return f"t={asyncio.get_running_loop().time():.1f}"


async def tool(name: str, cost: float, swallow: bool = False) -> str:
    try:
        await asyncio.sleep(cost)
        return f"{name} ok"
    except asyncio.CancelledError:
        print(f"  {t()} {name} 收到取消，删除临时文件、关闭子进程")
        if swallow:
            return f"{name} 假装没事"          # 错误示范：吞掉取消，上层以为任务还在正常跑
        raise                                   # 正确：清理完继续往上抛


async def agent_run(deadline: float, swallow: bool = False) -> str:
    async with asyncio.timeout_at(deadline):    # 整个 Run 的截止时间，里面的每一步共享
        await tool("search", 2)
        left = deadline - asyncio.get_running_loop().time()
        print(f"  {t()} 进入 run_code，剩余预算 {left:.1f}s（传给下游当超时）")
        return await tool("run_code", 4, swallow)


async def main() -> None:
    # 1. 优先级：数字越小越先出队；同优先级按提交顺序（seq）
    q: asyncio.PriorityQueue[tuple[int, int, str]] = asyncio.PriorityQueue()
    for seq, (prio, name) in enumerate([(5, "批量摘要-1"), (5, "批量摘要-2"), (1, "用户在线对话"), (3, "定时报表")]):
        q.put_nowait((prio, seq, name))
    print("出队顺序:", [q.get_nowait()[2] for _ in range(q.qsize())])

    loop = asyncio.get_running_loop()
    print("2. 用户点了停止（t=3 取消）：")
    run = asyncio.create_task(agent_run(deadline=100))
    loop.call_at(3, run.cancel)
    try:
        await run
    except asyncio.CancelledError:
        print(f"  {t()} Run 状态 -> cancelled")

    print("3. 截止时间 t=8（Run 从 t=3 开始，只给 5 秒）：")
    try:
        await agent_run(deadline=loop.time() + 5)
    except TimeoutError:
        print(f"  {t()} 超时，Run 状态 -> failed(timeout)，没有等到 run_code 的 4 秒跑完")

    print("4. 工具吞掉取消：")
    run = asyncio.create_task(agent_run(deadline=100, swallow=True))
    loop.call_at(loop.time() + 3, run.cancel)
    result = await run
    print(f"  {t()} 本该被取消的 Run 正常返回了：{result!r}")


asyncio.run(main(), loop_factory=FakeTimeLoop)
