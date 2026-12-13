# M25 选型对比：把三种实现跑同一组 10 个任务的记录汇总成指标，按权重打分，输出可以直接贴进 ADR 的 Markdown 表
from dataclasses import dataclass


@dataclass(frozen=True)
class TaskRun:
    ok: bool
    tokens: int
    steps: int


# 示例数据：换成你自己 runs/*.jsonl 里的实测结果（每种实现 10 条）
RUNS: dict[str, list[TaskRun]] = {
    "自研 Runtime": [TaskRun(i not in (3, 7), 2100 + i * 40, 4) for i in range(10)],
    "LangGraph": [TaskRun(i != 7, 2300 + i * 40, 4) for i in range(10)],
    "OpenAI Agents SDK": [TaskRun(i not in (3, 7), 1900 + i * 40, 3) for i in range(10)],
}
LOC = {"自研 Runtime": 420, "LangGraph": 180, "OpenAI Agents SDK": 120}  # 核心代码行数（不含工具实现）
# 可控性：断点恢复 / 人工审批 / 换模型厂商 / 读得懂内部，每项 0～2 分，人工评
CONTROL = {"自研 Runtime": [1, 1, 2, 2], "LangGraph": [2, 2, 2, 1], "OpenAI Agents SDK": [1, 1, 1, 1]}
WEIGHTS = {"成功率": 0.35, "成本": 0.15, "代码量": 0.15, "可控性": 0.35}  # YokeAgent 看重可控性
PRICE_PER_1K = 0.002  # 假设的每千 token 价格（元）


def metrics(name: str) -> dict[str, float]:
    runs = RUNS[name]
    return {
        "成功率": sum(r.ok for r in runs) / len(runs),
        "平均 token": sum(r.tokens for r in runs) / len(runs),
        "平均步数": sum(r.steps for r in runs) / len(runs),
        "代码行": LOC[name],
        "可控性": sum(CONTROL[name]) / 8,
    }


def normalize(values: dict[str, float], lower_better: bool) -> dict[str, float]:
    lo, hi = min(values.values()), max(values.values())
    if hi == lo:
        return {k: 1.0 for k in values}
    return {k: (hi - v) / (hi - lo) if lower_better else (v - lo) / (hi - lo) for k, v in values.items()}


table = {n: metrics(n) for n in RUNS}
scores = {"成功率": normalize({n: m["成功率"] for n, m in table.items()}, False),
          "成本": normalize({n: m["平均 token"] for n, m in table.items()}, True),
          "代码量": normalize({n: m["代码行"] for n, m in table.items()}, True),
          "可控性": normalize({n: m["可控性"] for n, m in table.items()}, False)}
total = {n: round(sum(WEIGHTS[k] * scores[k][n] for k in WEIGHTS), 2) for n in RUNS}

print("| 方案 | 成功率 | 平均 token | 单任务成本(元) | 平均步数 | 代码行 | 可控性 | 加权分 |")
print("|---|---|---|---|---|---|---|---|")
for n, m in table.items():
    cost = m["平均 token"] / 1000 * PRICE_PER_1K
    print(f"| {n} | {m['成功率']:.0%} | {m['平均 token']:.0f} | {cost:.4f} | {m['平均步数']:.1f} "
          f"| {m['代码行']} | {m['可控性']:.2f} | {total[n]:.2f} |")
best = max(total, key=total.get)
print(f"\n结论：选 {best}（加权分 {total[best]}）")
# 敏感性检查：权重换成"更看重成本和代码量"，结论会不会变
WEIGHTS.update({"成功率": 0.25, "成本": 0.3, "代码量": 0.3, "可控性": 0.15})
alt = {n: round(sum(WEIGHTS[k] * scores[k][n] for k in WEIGHTS), 2) for n in RUNS}
print("换一组权重后:", alt, "-> 选", max(alt, key=alt.get))
