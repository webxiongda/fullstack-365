"""GIL：IO 密集用线程，CPU 密集用进程。只打印结果和"快没快"，不打印具体耗时。"""
import threading
import time
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor


def fake_io(task_id: int) -> str:
    time.sleep(0.2)  # 模拟等 HTTP / 数据库：sleep 时会释放 GIL
    return f"task{task_id}"


def cpu_heavy(n: int) -> int:
    return sum(i * i for i in range(n))  # 纯计算，一直占着 GIL


def timed(fn: Callable[[], object]) -> tuple[object, float]:
    start = time.perf_counter()
    result = fn()
    return result, time.perf_counter() - start


if __name__ == "__main__":  # 多进程在 macOS / Windows 用 spawn 启动，必须有这个保护
    # 1. IO 密集：5 个任务串行约 1 秒，线程池并发约 0.2 秒
    serial, t_serial = timed(lambda: [fake_io(i) for i in range(5)])
    with ThreadPoolExecutor(max_workers=5) as pool:
        threaded, t_thread = timed(lambda: list(pool.map(fake_io, range(5))))
    print("线程结果:", threaded)
    print("线程池比串行快 3 倍以上:", t_serial / t_thread > 3)

    # 2. 线程共享内存：多个线程改同一个变量要加锁
    counter = 0
    lock = threading.Lock()

    def add_many() -> None:
        global counter
        for _ in range(100_000):
            with lock:  # 不加锁时 counter += 1 不是原子操作，结果可能偏小
                counter += 1

    threads = [threading.Thread(target=add_many) for _ in range(4)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    print("加锁计数:", counter)

    # 3. CPU 密集：进程池让多个核同时算，每个进程有自己的解释器和 GIL
    with ProcessPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(cpu_heavy, [10, 100, 1000, 10_000]))
    print("进程结果:", results)
    print("当前线程:", threading.current_thread().name)
