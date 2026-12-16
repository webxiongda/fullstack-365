"""asyncio 事件循环：对照 JS Event Loop 看执行顺序。"""
import asyncio
import time


async def greet(name: str) -> str:
    print(f"   {name}: 函数体开始执行")
    await asyncio.sleep(0)  # 主动让出控制权，对照 await Promise.resolve()
    print(f"   {name}: await 之后继续")
    return f"hi {name}"


async def main() -> None:
    loop = asyncio.get_running_loop()

    # 1. 调用 async 函数只得到协程对象，函数体一行都没执行（JS 会同步执行到第一个 await）
    print("1. 调用 greet() 不会执行")
    coro = greet("A")
    print("   拿到:", type(coro).__name__)
    print("   await 之后才执行:", await coro)

    # 2. create_task 把协程排进循环，当前协程让出时才轮到它
    print("2. create_task")
    task = asyncio.create_task(greet("B"))
    print("   任务已创建，还没开始")
    await asyncio.sleep(0)
    print("   主协程让出一次后，B 跑到了第一个 await")
    print("   结果:", await task)

    # 3. call_soon / call_later 对照 queueMicrotask / setTimeout
    print("3. 回调顺序")
    loop.call_later(0.02, print, "   call_later 20ms")
    loop.call_later(0.01, print, "   call_later 10ms")
    loop.call_soon(print, "   call_soon（下一轮就跑）")
    print("   同步代码先跑完")
    await asyncio.sleep(0.05)

    # 4. 并发等待：两个 sleep 是同时等的
    print("4. 两个协程同时等待")

    async def wait(name: str, sec: float) -> str:
        await asyncio.sleep(sec)
        print(f"   {name} 醒了")
        return name

    start = time.perf_counter()
    print("   结果:", await asyncio.gather(wait("慢", 0.2), wait("快", 0.1)))
    print("   总耗时接近 0.2 秒而不是 0.3 秒:", time.perf_counter() - start < 0.28)

    # 5. 在协程里写 time.sleep 会卡住整个循环，别的协程全部停摆
    print("5. 阻塞调用")
    ticker = asyncio.create_task(wait("ticker", 0.01))
    time.sleep(0.05)  # 错误示范：阻塞 50ms，ticker 到点了也跑不了
    print("   time.sleep 结束时 ticker 完成了吗:", ticker.done())
    await ticker


asyncio.run(main())  # 创建事件循环、跑完 main、关闭循环，对照 Node 进程自带的循环
