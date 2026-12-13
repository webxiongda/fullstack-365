"""async / await、Task 与 gather：对照 Promise.all / Promise.allSettled。"""
import asyncio
import time


async def call_tool(name: str, sec: float, fail: bool = False) -> str:
    await asyncio.sleep(sec)  # 模拟调用外部工具
    if fail:
        raise RuntimeError(f"{name} 挂了")
    print(f"  完成 {name}")
    return f"{name}:ok"


async def main() -> None:
    # 1. 顺序 await：一个等完再开始下一个，总时间相加（对照 for 循环里逐个 await）
    start = time.perf_counter()
    a = await call_tool("search", 0.1)
    b = await call_tool("db", 0.1)
    print("顺序:", [a, b], "超过 0.18 秒:", time.perf_counter() - start > 0.18)

    # 2. 先 create_task 再 await：两个任务同时跑
    start = time.perf_counter()
    t1 = asyncio.create_task(call_tool("search", 0.1))
    t2 = asyncio.create_task(call_tool("db", 0.12))
    print("并发:", [await t1, await t2], "小于 0.2 秒:", time.perf_counter() - start < 0.2)

    # 3. gather：结果顺序 = 传参顺序，不是完成顺序（同 Promise.all）
    print("gather:", await asyncio.gather(call_tool("slow", 0.3), call_tool("fast", 0.1), call_tool("mid", 0.2)))

    # 4. 有一个失败：默认把第一个异常抛给你，但其他任务不会被取消（和 Promise.all 一样不会停）
    try:
        await asyncio.gather(call_tool("ok", 0.2), call_tool("bad", 0.1, fail=True))
    except RuntimeError as e:
        print("gather 抛出:", e)
    await asyncio.sleep(0.15)  # 等一下，会看到 ok 仍然完成了

    # 5. return_exceptions=True：异常当结果返回（对照 Promise.allSettled）
    results = await asyncio.gather(
        call_tool("a", 0.1), call_tool("b", 0.05, fail=True), return_exceptions=True
    )
    print("allSettled 风格:", [r if isinstance(r, str) else f"错误({r})" for r in results])

    # 6. as_completed：谁先完成先处理谁（对照 Promise.race 循环）
    done_order = []
    for fut in asyncio.as_completed([call_tool("x", 0.2), call_tool("y", 0.1)]):
        done_order.append(await fut)
    print("完成顺序:", done_order)

    # 7. Task 对象：可以查状态、取结果、取消（对照 Promise 拿不到状态）
    task = asyncio.create_task(call_tool("bg", 0.05))
    print("Task 状态:", task.done())
    await task
    print("Task 状态:", task.done(), task.result())


asyncio.run(main())
