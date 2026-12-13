# 面试复盘（六）：总监问"这个平台值不值"——用一张 ROI 表回答（全部为示例数字）
from dataclasses import dataclass

@dataclass
class Scenario:
    name: str
    tickets_per_month: int  # 每月工单量
    human_minutes: float  # 人工处理一单要几分钟
    agent_success: float  # Agent 独立完成率（来自评测集 / 灰度数据）
    review_minutes: float  # Agent 完成后人工抽检一单几分钟
    llm_cost_per_ticket: float  # 每单模型费用（元）

HOURLY_COST = 80.0  # 示例：一线人员每小时综合成本（元）
PLATFORM_MONTHLY = 15000.0  # 示例：平台每月运维 + 服务器成本（元）

def monthly_saving(s: Scenario) -> tuple[float, float, float]:
    before = s.tickets_per_month * s.human_minutes / 60 * HOURLY_COST
    done = s.tickets_per_month * s.agent_success  # Agent 做完的单
    left = s.tickets_per_month - done  # 失败的单仍由人工处理
    after_hours = (done * s.review_minutes + left * s.human_minutes) / 60
    after = after_hours * HOURLY_COST + s.tickets_per_month * s.llm_cost_per_ticket + PLATFORM_MONTHLY
    return before, after, before - after

def break_even_success(s: Scenario) -> str:
    # 成功率达到多少才不亏：逐个百分点试，结果确定
    for pct in range(0, 101):
        trial = Scenario(s.name, s.tickets_per_month, s.human_minutes, pct / 100, s.review_minutes, s.llm_cost_per_ticket)
        if monthly_saving(trial)[2] >= 0:
            return f"{pct}%"
    return "无法回本"  # 成功率 100% 也省不下钱：抽检太贵或平台固定成本太高

cases = [
    Scenario("客服退款工单", 20000, 6, 0.62, 1.0, 0.08),
    Scenario("内部 IT 工单", 3000, 12, 0.45, 2.0, 0.15),
    Scenario("合同条款审查", 400, 40, 0.30, 15.0, 1.20),
]
print("| 场景 | 改造前(元/月) | 改造后(元/月) | 节省(元/月) | 回本成功率 |")
print("|---|---|---|---|---|")
for c in cases:
    before, after, save = monthly_saving(c)
    print(f"| {c.name} | {before:,.0f} | {after:,.0f} | {save:,.0f} | {break_even_success(c)} |")
best = max(cases, key=lambda c: monthly_saving(c)[2])
print(f"建议先落地：{best.name}（量大、规则清楚、失败可兜底）")
