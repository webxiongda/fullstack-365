# Offer 对比与选择：多维加权打分 + 权重敏感性检查（所有公司和数字都是示例）
WEIGHTS = {  # 权重之和 = 100，按自己的阶段来定
    "现金": 30, "方向匹配": 25, "成长": 15, "稳定性": 10, "团队与 leader": 10, "通勤与强度": 10,
}
# 每项打 1～5 分；"现金"不用拍脑袋，按到手现金 + 公积金折算
OFFERS = {
    "A 大厂平台组": {"cash": 415_871, "方向匹配": 5, "成长": 4, "稳定性": 4, "团队与 leader": 3, "通勤与强度": 2},
    "B 大厂应用组": {"cash": 420_311, "方向匹配": 3, "成长": 3, "稳定性": 5, "团队与 leader": 5, "通勤与强度": 4},
    "C 创业公司": {"cash": 374_178, "方向匹配": 5, "成长": 5, "稳定性": 2, "团队与 leader": 4, "通勤与强度": 3},
}

def cash_score(cash: int) -> float:
    lo = min(o["cash"] for o in OFFERS.values())
    hi = max(o["cash"] for o in OFFERS.values())
    return 1 + 4 * (cash - lo) / (hi - lo)  # 最低的 1 分、最高的 5 分，线性映射

def total(o: dict[str, float], weights: dict[str, int]) -> float:
    s = weights["现金"] * cash_score(int(o["cash"]))
    s += sum(weights[k] * o[k] for k in weights if k != "现金")
    return s / 5  # 满分 100

def rank(weights: dict[str, int]) -> list[tuple[str, float]]:
    return sorted(((n, total(o, weights)) for n, o in OFFERS.items()), key=lambda x: (-x[1], x[0]))

print("| Offer | 现金分 | 加权总分 |")
print("|---|---|---|")
for name, score in rank(WEIGHTS):
    print(f"| {name} | {cash_score(int(OFFERS[name]['cash'])):.1f} | {score:.1f} |")

# 敏感性：把每个维度的权重 +10（从现金里挪），看第一名会不会变
base_top = rank(WEIGHTS)[0][0]
print(f"当前第一：{base_top}")
for k in WEIGHTS:
    if k == "现金":
        continue
    w = dict(WEIGHTS)
    w[k] += 10
    w["现金"] -= 10
    top, score = rank(w)[0]
    flag = "" if top == base_top else "  ← 第一名变了"
    print(f"  {k} 权重 +10：第一 {top}（{score:.1f}）{flag}")

# 一票否决项：任何一个不满足，分数再高也不选
VETO = {"C 创业公司": "社保按最低基数缴纳，未写进合同的口头承诺"}
for name, reason in VETO.items():
    print(f"否决检查：{name} → {reason}，先书面确认再决定")
