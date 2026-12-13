# 为什么 Agent 难评测：答案写法多样、路径不唯一、每次运行结果不同
import re
from math import comb

# 1) 同一个正确答案有多种写法：字符串精确匹配会误判
answers = ["38元", "一共 38 元", "¥38.00", "大约 40 元"]
def exact(a: str) -> bool:
    return a == "38元"
def by_value(a: str) -> bool:  # 抽出数字再比较，才是真正关心的"结果对不对"
    m = re.search(r"\d+(\.\d+)?", a)
    return m is not None and float(m.group()) == 38
print("精确匹配:", [exact(a) for a in answers])
print("按数值判:", [by_value(a) for a in answers])

# 2) 路径不唯一：两条轨迹都把订单退掉了，只比"参考轨迹"会冤枉第二条
reference = ["search_order", "refund"]
runs = {
    "A": (["search_order", "refund"], {"order_42": "refunded"}),
    "B": (["get_user", "search_order", "refund"], {"order_42": "refunded"}),
    "C": (["search_order"], {"order_42": "paid"}),  # 嘴上说"已退款"，实际没退
}
for name, (traj, db) in runs.items():
    same_path = traj == reference
    state_ok = db["order_42"] == "refunded"  # 看环境里的最终状态，而不是看 Agent 说了什么
    print(f"轨迹 {name}: 与参考一致={same_path} 最终状态正确={state_ok}")

# 3) 不确定性：同一任务跑 n 次，成功 c 次（固定数据，模拟 temperature > 0）
trials = {"退款": [1, 1, 1, 1, 1], "改签": [1, 0, 1, 1, 0], "开发票": [0, 0, 1, 0, 0]}
def pass_at_k(n: int, c: int, k: int) -> float:   # k 次里至少成功 1 次的概率
    return 1 - comb(n - c, k) / comb(n, k)
def pass_hat_k(n: int, c: int, k: int) -> float:  # k 次全部成功的概率（上线更关心它）
    return comb(c, k) / comb(n, k)
for task, r in trials.items():
    n, c = len(r), sum(r)
    print(f"{task}: 成功 {c}/{n}  pass@1={c / n:.2f}  pass@3={pass_at_k(n, c, 3):.2f}  pass^3={pass_hat_k(n, c, 3):.2f}")
