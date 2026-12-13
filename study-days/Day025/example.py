"""超时、取消与 TaskGroup：对照 AbortController / AbortSignal.timeout。"""
import asyncio


async def run_step(name: str, sec: float, fail: bool = False, log: list[str] | None = None) -> str:
    say = log.append if log is not None else print  # 传了 log 就先记下来，不直接打印
    try:
        await asyncio.sleep(sec)
        if fail:
            raise ValueError(f"{name} 参数错误")
        return f"{name}:ok"
    except asyncio.CancelledError:
        say(f"  {name} 收到取消，清理中")
        raise  # 一定要重新抛出，否则调用方以为任务正常结束
    finally:
        say(f"  {name} finally 释放资源")


async def main() -> None:
    # 1. asyncio.timeout（3.11+）：到点取消里面的代码，再抛 TimeoutError
    try:
        async with asyncio.timeout(0.1):
            await run_step("llm", 1.0)
    except TimeoutError:
        print("1. 超时 → TimeoutError")

    # 2. wait_for：给单个协程加超时，老写法，效果相同
    try:
        await asyncio.wait_for(run_step("tool", 1.0), timeout=0.1)
    except TimeoutError:
        print("2. wait_for 超时")

    # 3. 手动取消：task.cancel() 只是"请求"取消，任务在下一个 await 点收到 CancelledError
    task = asyncio.create_task(run_step("job", 1.0))
    await asyncio.sleep(0.05)
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        print("3. 任务已取消:", task.cancelled())

    # 4. TaskGroup：一个失败，同组其他任务全部取消，异常打包成 ExceptionGroup
    #    A、C 谁先收到取消不固定（TaskGroup 内部用 set 存任务），所以先记下来再排序打印
    log: list[str] = []
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(run_step("A", 0.3, log=log))
            tg.create_task(run_step("B", 0.1, fail=True, log=log))
            tg.create_task(run_step("C", 0.3, log=log))
    except* ValueError as eg:
        errors = [str(e) for e in eg.exceptions]
    print("\n".join(sorted(log, key=lambda line: line.split()[0])))  # 按任务名排，同一任务内保持先后
    print("4. TaskGroup 失败:", errors)

    # 5. 全部成功时，TaskGroup 结束 = 所有任务都完成
    async with asyncio.TaskGroup() as tg:
        t1 = tg.create_task(run_step("X", 0.05))
        t2 = tg.create_task(run_step("Y", 0.1))
    print("5. 全部完成:", t1.result(), t2.result())

    # 6. shield：外层超时了，里面关键的写库操作继续跑完
    inner = asyncio.create_task(run_step("save", 0.2))
    try:
        async with asyncio.timeout(0.05):
            await asyncio.shield(inner)
    except TimeoutError:
        print("6. 外层超时，save 还在跑:", not inner.done())
    print("   save 结果:", await inner)


asyncio.run(main())
