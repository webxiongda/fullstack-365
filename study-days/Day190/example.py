# 任务队列 + Worker 池：N 个 Worker 抢同一个队列，失败重新入队，超过次数进死信，最后优雅停机
import asyncio
import selectors
from dataclasses import dataclass


class FakeTimeLoop(asyncio.SelectorEventLoop):
    """假时钟：没事可做时直接把时间拨到下一个定时器，sleep(10) 瞬间完成，顺序完全确定"""
    def __init__(self) -> None:
        self.now, sel = 0.0, selectors.DefaultSelector()
        real = sel.select
        def select(timeout=None):
            self.now += timeout or 0          # 不真等，直接快进
            return real(0)
        sel.select = select
        super().__init__(sel)

    def time(self) -> float:
        return self.now


@dataclass
class Job:
    name: str
    cost: float          # 执行需要的秒数（假时钟）
    fail_times: int = 0  # 前几次执行会失败（模拟模型接口 502）
    attempts: int = 0


MAX_ATTEMPTS = 3


async def worker(wid: str, q: asyncio.Queue[Job], done: list[str], dead: list[str], verbose: bool) -> None:
    loop = asyncio.get_running_loop()
    while True:
        job = await q.get()                   # 队列空时挂起等待，不占 CPU
        job.attempts += 1
        try:
            await asyncio.sleep(job.cost)
            if job.attempts <= job.fail_times:
                raise RuntimeError("502")
            done.append(job.name)
            if verbose:
                print(f"  t={loop.time():4.1f} {wid} 完成 {job.name}（第 {job.attempts} 次）")
        except RuntimeError:
            if job.attempts < MAX_ATTEMPTS:
                q.put_nowait(job)             # 重新入队，排到队尾
                if verbose:
                    print(f"  t={loop.time():4.1f} {wid} {job.name} 失败，重新入队")
            else:
                dead.append(job.name)         # 进死信队列，等人工处理
                if verbose:
                    print(f"  t={loop.time():4.1f} {wid} {job.name} 失败 {job.attempts} 次，进死信")
        finally:
            q.task_done()                     # 每个 get 都要配一个 task_done，否则 join 永远不返回


async def run_pool(n_workers: int, verbose: bool) -> None:
    jobs = [Job("A", 2), Job("B", 1), Job("C", 3), Job("D", 1, fail_times=1), Job("E", 2), Job("F", 1, fail_times=9)]
    q: asyncio.Queue[Job] = asyncio.Queue()
    for j in jobs:
        q.put_nowait(j)
    done: list[str] = []
    dead: list[str] = []
    workers = [asyncio.create_task(worker(f"w{i}", q, done, dead, verbose)) for i in range(1, n_workers + 1)]
    await q.join()                            # 等所有任务（包括重新入队的）都处理完
    for w in workers:
        w.cancel()                            # 优雅停机：队列清空后再取消 Worker
    await asyncio.gather(*workers, return_exceptions=True)
    loop = asyncio.get_running_loop()
    print(f"{n_workers} 个 Worker：总耗时 {loop.time():.1f}s，完成 {sorted(done)}，死信 {dead}")


asyncio.run(run_pool(1, verbose=False), loop_factory=FakeTimeLoop)
asyncio.run(run_pool(3, verbose=True), loop_factory=FakeTimeLoop)
