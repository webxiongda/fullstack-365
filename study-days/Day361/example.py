# 下一年路线排期：能力差距按依赖关系和每季度工时上限排进 4 个季度（差距和工时为示例）
from dataclasses import dataclass

@dataclass(frozen=True)
class Goal:
    name: str
    hours: int
    prio: int  # 1 最高
    after: tuple[str, ...] = ()  # 依赖：这些做完才能开始

GOALS = [
    Goal("分布式系统基础：一致性、共识、消息语义", 60, 1),
    Goal("Temporal / 持久化工作流深入", 50, 2, ("分布式系统基础：一致性、共识、消息语义",)),
    Goal("Agent 评测体系：线上 A/B + 人工标注闭环", 50, 1),
    Goal("推理服务：vLLM 部署与 KV Cache", 60, 2),
    Goal("多租户 Agent 平台架构设计文档 v1", 40, 1, ("Temporal / 持久化工作流深入", "Agent 评测体系：线上 A/B + 人工标注闭环")),
    Goal("技术影响力：4 篇长文 + 1 次公司内分享", 30, 3),
    Goal("带 1 名新人独立交付一个模块", 40, 2),
]
CAP = 100  # 每季度约 100 小时（工作之外每周 8 小时左右）


def downstream(name: str) -> int:
    # 关键路径：做完它之后还被多少小时的工作等着；越长越要早开始
    kids = [g for g in GOALS if name in g.after]
    return max((g.hours + downstream(g.name) for g in kids), default=0)

done: set[str] = set()
left = list(GOALS)
for q in range(1, 5):
    used, plan = 0, []
    # 本季度可开始的：依赖都已在之前季度完成；先按优先级，再让关键路径长的先做，最后工时小的先排
    ready = sorted((g for g in left if all(a in done for a in g.after)),
                   key=lambda g: (g.prio, -downstream(g.name), g.hours, g.name))
    for g in ready:
        if used + g.hours <= CAP:
            plan.append(g)
            used += g.hours
    for g in plan:
        left.remove(g)
    done |= {g.name for g in plan}  # 季度结束才算完成，依赖它的目标下季度才能开始
    print(f"Q{q}（{used}/{CAP}h）")
    for g in plan:
        print(f"  P{g.prio} {g.name}（{g.hours}h，后面还有 {downstream(g.name)}h 等它）")
print("排不进去的：", "、".join(g.name for g in left) or "无")
