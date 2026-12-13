# 多 Agent 任务调度：DAG 依赖 + 优先级 + 按 Agent 类型限并发 + 失败重试（按秒推进的确定性模拟）
import heapq
from dataclasses import dataclass, field

POOLS = {"researcher": 2, "coder": 1, "tester": 1}     # 每类 Agent 同时最多跑几个


@dataclass
class Task:
    name: str
    agent: str
    cost: int                       # 需要几秒
    prio: int                       # 数字越小越优先：0 = P0 线上故障
    deps: list[str] = field(default_factory=list)
    arrive: int = 0
    fail_times: int = 0             # 假设前几次会失败（模拟不稳定的测试）
    attempts: int = 0


TASKS = [
    Task("调研登录方案", "researcher", 2, 2),
    Task("写登录接口", "coder", 3, 2, ["调研登录方案"]),
    Task("写登录页面", "coder", 2, 2, ["调研登录方案"]),
    Task("登录测试", "tester", 2, 2, ["写登录接口", "写登录页面"], fail_times=1),
    Task("修线上 Bug", "coder", 2, 0, arrive=3),
    Task("验证修复", "tester", 1, 0, ["修线上 Bug"], arrive=3),
]
by_name = {t.name: t for t in TASKS}
done: set[str] = set()
ready: list[tuple[int, int, str]] = []       # (优先级, 进入就绪的顺序, 任务名)
running: dict[str, int] = {}                 # 任务名 -> 结束时间
queued: set[str] = set()
finish: dict[str, int] = {}
seq, t, MAX_ATTEMPTS = 0, 0, 3
while len(done) < len(TASKS):
    for name, end in sorted(running.items()):
        if end == t:
            task = by_name[name]
            del running[name]
            if task.attempts <= task.fail_times and task.attempts < MAX_ATTEMPTS:
                print(f"t={t:>2} ✗ {name} 第 {task.attempts} 次失败，1 秒后重试")
                task.arrive, queued = t + 1, queued - {name}     # 退避 1 秒后重新进就绪队列
            else:
                done.add(name)                                   # 超过重试次数的进死信，这里也算结束
                finish[name] = t
                print(f"t={t:>2} {'☠ 进死信' if task.attempts <= task.fail_times else '✓'} {name}")
    for task in TASKS:                       # 依赖全部完成 + 已到达，才进入就绪队列
        if task.name not in done | queued | running.keys() and task.arrive <= t and set(task.deps) <= done:
            heapq.heappush(ready, (task.prio, seq, task.name))
            queued.add(task.name)
            seq += 1
    skipped = []
    while ready:                             # 按优先级派发，池子满了的先放一边
        prio, s, name = heapq.heappop(ready)
        task = by_name[name]
        busy = sum(by_name[r].agent == task.agent for r in running)
        if busy >= POOLS[task.agent]:
            skipped.append((prio, s, name))
            continue
        task.attempts += 1
        running[name] = t + task.cost
        print(f"t={t:>2} ▶ {name}（{task.agent}，P{prio}）")
    for item in skipped:
        heapq.heappush(ready, item)
    t += 1
print(f"全部完成用时 {t - 1} 秒；P0 故障 t=3 到达，t={finish['验证修复']} 验证完，插在了「写登录页面」前面")
