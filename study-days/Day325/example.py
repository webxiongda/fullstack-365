# 薄弱点补强：用户点"停止"、工具超时、一个工具报错时，asyncio 怎么把取消传下去
import asyncio

log: list[str] = []


async def tool(name: str, seconds: float, fail: bool = False) -> str:
    try:
        await asyncio.sleep(seconds)  # 模拟调用外部 API
        if fail:
            raise ValueError(f"{name} 参数错误")
        log.append(f"{name} 完成")
        return name
    except asyncio.CancelledError:
        log.append(f"{name} 被取消")
        raise  # 必须重新抛出，否则上层以为它正常结束
    finally:
        log.append(f"{name} 释放连接")  # 不管成功、失败、取消都会执行


async def bad_tool() -> str:
    try:
        await asyncio.sleep(1)
    except asyncio.CancelledError:
        return "吞掉了取消"  # 反例：取消信号到这里就断了
    return "正常结束"


async def main() -> None:
    print("== 1. 单个工具超时 ==")
    try:
        async with asyncio.timeout(0.05):
            await tool("search", 0.5)
    except TimeoutError:
        print("search 超时，标记 timeout，Agent 继续下一步")
    print(log); log.clear()

    print("== 2. TaskGroup：一个失败，兄弟任务一起取消 ==")
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(tool("read_file", 0.01))
            tg.create_task(tool("run_tests", 0.5))
            tg.create_task(tool("lint", 0.03, fail=True))
    except* ValueError as eg:
        print("捕获：", [str(e) for e in eg.exceptions])
    print(log); log.clear()

    print("== 3. 用户点停止：取消整个 run ==")
    run = asyncio.create_task(tool("deploy", 0.5))
    await asyncio.sleep(0.02)
    run.cancel()
    try:
        await run
    except asyncio.CancelledError:
        print("run 状态：cancelled =", run.cancelled())
    print(log); log.clear()

    print("== 4. 反例：吞掉 CancelledError ==")
    t = asyncio.create_task(bad_tool())
    await asyncio.sleep(0.02)
    t.cancel()
    print("结果：", await t, "| cancelled =", t.cancelled())


asyncio.run(main())
