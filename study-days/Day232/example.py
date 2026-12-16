# 用 asyncio.Queue 模拟"API 投递 → Broker → Worker 执行 → 结果后端"，看清任务队列的分工
import asyncio
from dataclasses import dataclass, field


@dataclass
class Task:
    id: str
    name: str
    cost: float  # 模拟执行耗时（秒）
    status: str = "pending"
    result: str | None = None
    worker: str | None = None
    log: list[str] = field(default_factory=list)


RESULTS: dict[str, Task] = {}  # 结果后端：真实项目里是 Redis / PostgreSQL


def submit(broker: asyncio.Queue, name: str, cost: float) -> dict:
    """API 层只做两件事：落库（这里是 RESULTS）+ 投递，然后立刻返回 task_id"""
    task = Task(id=f"t{len(RESULTS) + 1}", name=name, cost=cost)
    RESULTS[task.id] = task
    broker.put_nowait(task.id)  # 队列里只放 id，任务详情从结果后端读
    return {"task_id": task.id, "status": task.status}


async def worker(name: str, broker: asyncio.Queue, done_order: list[str]) -> None:
    while True:
        task_id = await broker.get()
        task = RESULTS[task_id]
        task.status, task.worker = "running", name
        await asyncio.sleep(task.cost)  # 真实场景：调大模型、解析文档、跑 Agent
        task.status, task.result = "succeeded", f"{task.name} 完成"
        done_order.append(task_id)
        broker.task_done()  # 相当于 ack：告诉 Broker 这条处理完了


async def main() -> None:
    broker: asyncio.Queue[str] = asyncio.Queue()
    print("API 返回:", submit(broker, "解析 PDF", 0.06))
    print("API 返回:", submit(broker, "生成周报", 0.02))
    print("API 返回:", submit(broker, "跑 Agent", 0.10))
    print("API 返回:", submit(broker, "发通知", 0.02))
    print("投递后队列长度:", broker.qsize(), "t1 状态:", RESULTS["t1"].status)

    done_order: list[str] = []
    workers = [asyncio.create_task(worker(f"w{i}", broker, done_order)) for i in (1, 2)]
    await broker.join()  # 等队列里所有任务都 task_done
    for w in workers:
        w.cancel()  # Worker 是常驻循环，结束演示时取消
    await asyncio.gather(*workers, return_exceptions=True)

    print("完成顺序:", done_order)
    for t in RESULTS.values():
        print(f"{t.id} {t.name} {t.status} by {t.worker}")


asyncio.run(main())
