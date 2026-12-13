# Workflow 还是 Agent：同一个"退款工单"任务，固定流程 vs 自主循环，比较调用次数、token 和可预测性
from dataclasses import dataclass


@dataclass
class Case:
    name: str
    steps_known: bool      # 步骤能不能提前写死
    branches: int          # 需要处理的分支数
    open_ended: bool       # 是否需要边做边探索
    error_cost: str        # 出错代价：low / high


def decide(c: Case) -> str:
    # 判断表的代码版：能写成流程图的就别交给模型决定下一步
    if c.steps_known and c.branches <= 5:
        return "Workflow"
    if c.open_ended and c.error_cost == "low":
        return "Agent"
    if c.open_ended:
        return "Agent + 人工审批"
    return "Workflow + 局部 LLM 节点"


# 固定流程：分类 → 查订单 → 生成回复，每一步写死，只有 2 个节点用 LLM
def workflow(ticket: str) -> tuple[int, int]:
    calls = [("classify", 300), ("lookup_order", 0), ("reply", 500)]
    return sum(1 for _, t in calls if t), sum(t for _, t in calls)


# Agent 循环：每一轮都把历史塞回模型，让它决定下一步（假模型按脚本选工具）
def agent(ticket: str) -> tuple[int, int]:
    script = ["lookup_order", "lookup_policy", "lookup_order", "reply"]  # 多查了一次订单
    history, llm_calls, tokens = 400, 0, 0
    for tool in script:
        llm_calls += 1
        tokens += history + 80          # 输入 = 系统提示 + 全部历史，输出约 80
        history += 250                  # 工具结果追加进上下文，越滚越长
        if tool == "reply":
            break
    return llm_calls, tokens


w_calls, w_tokens = workflow("订单 1024 要退款")
a_calls, a_tokens = agent("订单 1024 要退款")
print(f"Workflow: LLM 调用 {w_calls} 次，约 {w_tokens} token，步骤固定")
print(f"Agent   : LLM 调用 {a_calls} 次，约 {a_tokens} token，步骤由模型决定")
print(f"Agent 成本是 Workflow 的 {a_tokens / w_tokens:.1f} 倍")

cases = [
    Case("退款工单分类回复", True, 3, False, "high"),
    Case("每日日报汇总", True, 1, False, "low"),
    Case("排查线上告警根因", False, 20, True, "low"),
    Case("自动修改生产配置", False, 10, True, "high"),
    Case("合同字段抽取 + 规则校验", False, 8, False, "high"),
]
for c in cases:
    print(f"{c.name} -> {decide(c)}")
