# 薄弱点排序：优先级 = 被问频率 × 岗位权重 × (1 - 掌握度) ÷ 补强小时数，在本周时间预算内挑最划算的
from dataclasses import dataclass


@dataclass(frozen=True)
class Weak:
    name: str
    freq: int       # 最近几场面试里被问到的次数（来自复盘记录）
    weight: float   # 目标岗位 JD 里的重要程度 1～3
    mastery: float  # 自评掌握度 0～1（用检验题的正确率，不要凭感觉）
    hours: float    # 补到"讲清原理 + 有小 demo"需要的小时数


# 示例：第 310、311 天两次复盘整理出来的薄弱点
WEAKS = [
    Weak("asyncio 超时与取消", 2, 2.0, 0.3, 2.0),
    Weak("工具失败重试与幂等", 3, 3.0, 0.5, 2.5),
    Weak("RAG 召回排查与指标", 2, 2.5, 0.4, 3.0),
    Weak("多实例限流（Redis 令牌桶）", 1, 2.0, 0.2, 2.0),
    Weak("LangGraph Checkpoint 限制", 1, 1.5, 0.3, 1.5),
    Weak("MCP 与 Function Calling 的关系", 1, 2.0, 0.6, 1.0),
    Weak("PostgreSQL 隔离级别", 1, 1.0, 0.5, 2.0),
]
BUDGET = 8.0  # 本周能拿出来补强的小时数


def priority(w: Weak) -> float:
    return w.freq * w.weight * (1 - w.mastery) / w.hours


ranked = sorted(WEAKS, key=lambda w: (-priority(w), w.name))
print("== 优先级排序 ==")
for i, w in enumerate(ranked, 1):
    print(f"{i}. {w.name}：{priority(w):.2f}（问到 {w.freq} 次，掌握 {w.mastery:.0%}，需 {w.hours}h）")

# 贪心：按优先级依次放进本周，放不下的顺延到下周（不是最优解，但简单、可解释）
week, nxt, used = [], [], 0.0
for w in ranked:
    if used + w.hours <= BUDGET:
        week.append(w.name)
        used += w.hours
    else:
        nxt.append(w.name)
print(f"== 本周补强（{used}/{BUDGET}h）==")
print("、".join(week))
print("== 顺延到下周 ==")
print("、".join(nxt))
