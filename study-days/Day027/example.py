"""M4：异步执行器原型——并发上限、单任务超时、异常隔离、整体取消。"""
import asyncio
from dataclasses import dataclass, field
from typing import Literal

Status = Literal["succeeded", "failed", "timeout", "cancelled"]


@dataclass
class TaskResult:
    task_id: int
    status: Status
    detail: str = ""


@dataclass
class Executor:
    max_concurrency: int = 3
    task_timeout: float = 0.3
    running: int = 0
    peak: int = 0
    log: list[str] = field(default_factory=list)

    async def _run_one(self, task_id: int, sec: float, fail: bool, sem: asyncio.Semaphore) -> TaskResult:
        async with sem:
            self.running += 1
            self.peak = max(self.peak, self.running)
            self.log.append(f"start t{task_id} running={self.running}")
            try:
                async with asyncio.timeout(self.task_timeout):
                    await asyncio.sleep(sec)  # 模拟一次模型调用 / 工具执行
                    if fail:
                        raise ValueError("工具参数错误")
                return TaskResult(task_id, "succeeded")
            except TimeoutError:
                return TaskResult(task_id, "timeout", f">{self.task_timeout}s")
            except ValueError as e:  # 只吞业务异常；CancelledError 继续往上抛
                return TaskResult(task_id, "failed", str(e))
            finally:
                self.running -= 1  # 无论成功、失败、超时、取消都要释放

    async def run_all(self, jobs: list[tuple[float, bool]]) -> list[TaskResult]:
        """jobs: 每个任务的 (耗时秒数, 是否抛异常)。"""
        sem = asyncio.Semaphore(self.max_concurrency)
        tasks = [asyncio.create_task(self._run_one(i, s, f, sem)) for i, (s, f) in enumerate(jobs)]
        try:
            return await asyncio.gather(*tasks)
        except asyncio.CancelledError:  # 整体取消：把还没结束的任务都取消掉，等它们清理完
            for t in tasks:
                t.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)
            raise


JOBS = [(0.05, False), (0.13, True), (0.5, False), (0.07, False), (0.11, False),
        (0.05, False), (0.09, False), (0.6, False), (0.03, False), (0.08, False)]


async def main() -> None:
    ex = Executor()
    results = await ex.run_all(JOBS)
    print(" | ".join(ex.log))
    for r in results:
        print(f"t{r.task_id}: {r.status} {r.detail}".rstrip())
    print("最大并发:", ex.peak, "| 结束后 running:", ex.running)
    assert ex.peak == 3 and [r.status for r in results].count("timeout") == 2

    # 整体取消：0.1 秒后用户点了"停止"
    ex2 = Executor()
    job = asyncio.create_task(ex2.run_all([(1.0, False)] * 5))
    await asyncio.sleep(0.1)
    job.cancel()
    try:
        await job
    except asyncio.CancelledError:
        print("整体取消完成，running =", ex2.running)


asyncio.run(main())
