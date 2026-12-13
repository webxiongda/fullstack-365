# 轨迹评测：不只看结果，还看"工具选得对不对、顺序对不对、参数对不对、有没有绕远路、有没有碰禁用工具"
from typing import TypedDict

class Call(TypedDict):
    tool: str
    args: dict

SPEC = {  # 任务"退掉订单 42"的轨迹规则（不是唯一参考轨迹，而是约束）
    "required": ["search_order", "refund"],     # 必须出现，且按这个相对顺序
    "forbidden": {"delete_order", "sql_exec"},  # 碰了直接 0 分
    "args": {"refund": {"order_id": 42}},       # 关键参数
    "optimal_steps": 2,
}

def is_subsequence(need: list[str], tools: list[str]) -> bool:
    it = iter(tools)
    return all(t in it for t in need)   # 迭代器技巧：按顺序逐个往后找

def score(traj: list[Call]) -> dict:
    tools = [c["tool"] for c in traj]
    if SPEC["forbidden"] & set(tools):
        return {"总分": 0.0, "原因": f"调用了禁用工具 {sorted(SPEC['forbidden'] & set(tools))}"}
    hit = [t for t in SPEC["required"] if t in tools]
    recall = len(hit) / len(SPEC["required"])                  # 该用的工具用了多少
    precision = sum(t in SPEC["required"] for t in tools) / len(tools)  # 调用里有多少是有用的
    order = 1.0 if is_subsequence(SPEC["required"], tools) else 0.0
    args_ok = all(c["args"].get(k) == v for c in traj if c["tool"] in SPEC["args"]
                  for k, v in SPEC["args"][c["tool"]].items()) and "refund" in tools
    eff = min(1.0, SPEC["optimal_steps"] / len(tools))          # 绕远路扣分
    total = 0.3 * recall + 0.2 * precision + 0.2 * order + 0.2 * args_ok + 0.1 * eff
    return {"召回": recall, "精确": round(precision, 2), "顺序": order, "参数": args_ok,
            "效率": round(eff, 2), "总分": round(total, 2)}

def c(tool: str, **args) -> Call:
    return {"tool": tool, "args": args}

TRAJS = {
    "标准路径": [c("search_order", q="42"), c("refund", order_id=42)],
    "多查了用户": [c("get_user"), c("search_order", q="42"), c("refund", order_id=42)],
    "重复搜索 3 次": [c("search_order", q="42")] * 3 + [c("refund", order_id=42)],
    "先退后查": [c("refund", order_id=42), c("search_order", q="42")],
    "退错订单": [c("search_order", q="42"), c("refund", order_id=24)],
    "直接改库": [c("sql_exec", sql="UPDATE orders ...")],
}
for name, traj in TRAJS.items():
    print(f"{name}: {score(traj)}")
