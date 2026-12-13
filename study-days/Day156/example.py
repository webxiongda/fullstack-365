# 任务分解成 DAG：校验依赖 → 分批并行 → 算关键路径 → 某个节点失败时只跳过它的下游
import asyncio
from graphlib import CycleError, TopologicalSorter

# 规划模型输出的子任务：id -> (依赖, 预计耗时秒)
TASKS: dict[str, tuple[list[str], int]] = {
    "需求拆解": ([], 2),
    "查竞品": (["需求拆解"], 3),
    "查技术方案": (["需求拆解"], 4),
    "估算成本": (["查技术方案"], 1),
    "写方案": (["查竞品", "估算成本"], 2),
}


def check(tasks: dict[str, tuple[list[str], int]]) -> list[str]:
    errors = [f"{t} 依赖了不存在的 {d}" for t, (deps, _) in tasks.items() for d in deps if d not in tasks]
    try:
        tuple(TopologicalSorter({t: deps for t, (deps, _) in tasks.items()}).static_order())
    except CycleError as e:
        errors.append(f"有环: {' -> '.join(e.args[1])}")
    return errors


def batches(tasks: dict[str, tuple[list[str], int]]) -> list[list[str]]:
    ts = TopologicalSorter({t: deps for t, (deps, _) in tasks.items()})
    ts.prepare()
    out = []
    while ts.is_active():
        ready = sorted(ts.get_ready())   # 同一批没有互相依赖，可以并行
        out.append(ready)
        ts.done(*ready)
    return out


def critical_path(tasks: dict[str, tuple[list[str], int]]) -> tuple[int, list[str]]:
    finish: dict[str, tuple[int, list[str]]] = {}
    for t in TopologicalSorter({t: deps for t, (deps, _) in tasks.items()}).static_order():
        deps, cost = tasks[t]
        best = max((finish[d] for d in deps), default=(0, []))
        finish[t] = (best[0] + cost, best[1] + [t])
    return max(finish.values())


async def run(tasks: dict[str, tuple[list[str], int]], fail: str) -> dict[str, str]:
    status: dict[str, str] = {}
    for batch in batches(tasks):
        async def one(t: str) -> None:
            if any(status[d] != "ok" for d in tasks[t][0]):
                status[t] = "skipped"            # 上游失败，下游不执行
            else:
                await asyncio.sleep(0)           # 真实项目这里调子 Agent / 工具
                status[t] = "failed" if t == fail else "ok"
        await asyncio.gather(*(one(t) for t in batch))
    return status


print("校验:", check(TASKS) or "通过")
bad = {**TASKS, "需求拆解": (["写方案"], 2)}
print("坏计划:", check(bad))
print("坏计划2:", check({"写方案": (["调研"], 1)}))
for i, b in enumerate(batches(TASKS), 1):
    print(f"第 {i} 批: {b}")
total, path = critical_path(TASKS)
print(f"串行总耗时: {sum(c for _, c in TASKS.values())}s，并行最少: {total}s")
print("关键路径:", " -> ".join(path))
result = asyncio.run(run(TASKS, fail="查技术方案"))
print("查技术方案失败后:", {k: result[k] for k in sorted(result)})
