# M51 补短板：从全年记录里挑出剩余短板，按"影响 × 频率 ÷ 成本"排序选 2 项，做完后生成复习卡并检查验收
from dataclasses import dataclass, field

@dataclass
class Gap:
    name: str
    kind: str  # 项目 / 知识
    impact: int  # 1～3：补上后对面试和作品的帮助
    freq: int  # 1～3：全年记录里被问倒或出错的次数分档
    cost_h: int  # 预计小时数
    done: bool = False
    cards: list[tuple[str, str]] = field(default_factory=list)

    @property
    def score(self) -> float:
        return round(self.impact * self.freq / self.cost_h, 2)

GAPS = [  # 示例：来自求职页面试记录、错题本和第 353 天的证据自查
    Gap("M21 断点续跑补崩溃恢复测试", "项目", 3, 3, 2),
    Gap("M40 YokeDev 补端到端成功率数据", "项目", 3, 2, 3),
    Gap("MCP 传输与能力协商重学", "知识", 2, 2, 2),
    Gap("作品集补一张总架构图", "项目", 2, 1, 1),
    Gap("PostgreSQL MVCC 与隔离级别", "知识", 2, 2, 3),
]
BUDGET_H = 3  # 项目日 3 小时，挑能做完的
picked, used = [], 0
for g in sorted(GAPS, key=lambda g: (-g.score, g.name)):
    if used + g.cost_h <= BUDGET_H:  # 贪心：得分高的先拿，放不下就跳过，换更小的
        picked.append(g)
        used += g.cost_h
if len(picked) < 2:  # 验收要求至少完成 2 项：放不下就拆小任务，而不是硬塞
    print("⚠ 预算内不足 2 项，把大任务拆小再排")
print("== 剩余短板（按得分）==")
for g in sorted(GAPS, key=lambda g: (-g.score, g.name)):
    print(f"{g.score:>4}  [{g.kind}] {g.name}（{g.cost_h}h）")
print(f"== 今天做：{'、'.join(g.name for g in picked)}，共 {used}h")

# 模拟做完：每项至少产出 1 张复习卡
picked[0].done = True
picked[0].cards.append(("Worker 写检查点前崩溃，副作用会重复吗", "会重放这一步，靠幂等键 run_id:step 挡住重复副作用"))
picked[1].done = True
picked[1].cards.append(("作品集架构图要画出哪几层", "API、队列、Worker、Runtime、模型网关、工具沙箱、Trace / 评测"))

ACCEPT = {
    "列出剩余短板": len(GAPS) > 0,
    "至少完成 2 项": sum(g.done for g in GAPS) >= 2,
    "更新作品集": any(g.done and g.kind == "项目" for g in GAPS),
    "更新复习卡": sum(len(g.cards) for g in GAPS) >= 2,
}
for k, ok in ACCEPT.items():
    print(f"{'✅' if ok else '❌'} {k}")
