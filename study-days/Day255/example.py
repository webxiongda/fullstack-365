# 1000 个 Agent 任务同时涌入：用按秒推进的模拟，看 Worker 并发数、模型限额和公平调度各起什么作用
from collections import deque
from itertools import zip_longest

CALLS, CALL_SECONDS = 5, 2          # 每个任务 5 次模型调用，每次 2 秒（I/O 等待）
TENANTS = {"A": 700, "B": 200, "C": 50, "D": 50}
FIFO = [(t, i) for t, n in TENANTS.items() for i in range(n)]   # 先来先服务：A 的 700 个排最前


def fair_order() -> list[tuple[str, int]]:
    # 按租户轮转：A0 B0 C0 D0 A1 B1 ...，小租户不会被大租户饿死
    lanes = [[(t, i) for i in range(n)] for t, n in TENANTS.items()]
    return [x for group in zip_longest(*lanes) for x in group if x]


def simulate(workers: int, rps: int, order: list[tuple[str, int]]) -> dict:
    queue = deque(order)
    running: dict[tuple[str, int], list] = {}    # 任务 -> [剩余调用次数, 本次调用结束时间]
    done: dict[tuple[str, int], int] = {}
    t, max_starved = 0, 0
    while queue or running:
        tokens = rps                              # 令牌桶：每秒补满 rps 个
        for task, st in list(running.items()):
            if st[1] == t:                        # 这次模型调用返回了
                st[0], st[1] = st[0] - 1, None
                if st[0] == 0:
                    done[task] = t
                    del running[task]
        while queue and len(running) < workers:   # 有空闲 Worker 槽位就从队列取任务
            running[queue.popleft()] = [CALLS, None]
        starved = 0
        for st in running.values():
            if st[1] is None:
                if tokens > 0:
                    tokens -= 1
                    st[1] = t + CALL_SECONDS
                else:
                    starved += 1                  # 占着 Worker 却拿不到模型额度
        max_starved = max(max_starved, starved)
        t += 1
    last = {name: max(v for k, v in done.items() if k[0] == name) for name in TENANTS}
    return {"makespan": max(done.values()), "starved": max_starved, "last": last}


print("1) 模型限额 20 次/秒，只加 Worker：")
for w in (20, 40, 100, 1000):
    r = simulate(w, 20, FIFO)
    print(f"   Worker={w:>4}: 全部完成 {r['makespan']:>3} 秒，最多 {r['starved']:>3} 个任务干等额度")
print("2) 模型限额翻倍到 40 次/秒：")
for w in (40, 80):
    print(f"   Worker={w:>4}: 全部完成 {simulate(w, 40, FIFO)['makespan']} 秒")
print("3) Worker=40、限额 20 次/秒，各租户最后一个任务完成时间：")
for label, order in (("FIFO", FIFO), ("租户轮转", fair_order())):
    print(f"   {label:<4}: {simulate(40, 20, order)['last']}")
