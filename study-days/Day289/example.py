# 闭卷自测：asyncio 最容易答错的 3 个点，先自己写下答案再运行对照
import asyncio
import time

events: list[str] = []


async def send_email(to: str) -> None:
    events.append(f"发邮件给 {to}")


async def heartbeat() -> None:
    for i in range(3):
        events.append(f"心跳{i}")
        await asyncio.sleep(0)           # 让出控制权，给别的协程机会


async def blocking_job() -> None:
    for i in range(3):
        time.sleep(0.01)                 # 同步阻塞：整个事件循环停住，心跳插不进来
        events.append(f"块{i}")


async def polite_job() -> None:
    for i in range(3):
        events.append(f"块{i}")
        await asyncio.sleep(0)           # 有 await 才是让出点


async def fail_fast() -> None:
    await asyncio.sleep(0.01)
    raise ValueError("工具调用失败")


async def slow_job() -> None:
    try:
        await asyncio.sleep(0.05)
        events.append("慢任务照样跑完了")
    except asyncio.CancelledError:
        events.append("慢任务被取消")
        raise


async def main() -> None:
    # Q1 调用协程函数但不 await
    coro = send_email("a@yoke.dev")
    print("Q1 send_email(...) 不 await，邮件发了吗？", events or "没发，只得到一个", type(coro).__name__, "对象")
    coro.close()                         # 演示用：关掉它，避免 never awaited 警告

    # Q2 async 函数里用 time.sleep
    events.clear()
    await asyncio.gather(heartbeat(), blocking_job())
    print("Q2 time.sleep 版本顺序:", events)
    events.clear()
    await asyncio.gather(heartbeat(), polite_job())
    print("   await 让出版本顺序:", events)

    # Q3 gather 里一个任务抛异常，另一个会怎样？
    events.clear()
    try:
        await asyncio.gather(fail_fast(), slow_job())
    except ValueError as e:
        print("Q3 gather 抛出:", e)
    await asyncio.sleep(0.1)
    print("   gather 抛异常之后:", events, "（兄弟任务没有被取消）")
    events.clear()
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(fail_fast())
            tg.create_task(slow_job())
    except* ValueError as eg:
        print("   TaskGroup 抛出:", type(eg).__name__, [str(e) for e in eg.exceptions])
    print("   TaskGroup 之后:", events, "（其余任务自动取消）")


asyncio.run(main())
