# 终面与总监面：多轮面试"口径一致性"检查——终面官会翻前几轮的面评，对不上就扣分
FACTS = ["离职原因", "期望薪资", "到岗时间", "YokeAgent 我负责的部分", "成功率数字", "其他 Offer"]

# 每轮面试后当天记下自己说过的关键口径（示例记录）
ROUNDS: dict[str, dict[str, str]] = {
    "一面 技术": {"YokeAgent 我负责的部分": "全部独立完成", "成功率数字": "30 题评测集 80% → 90%"},
    "二面 技术深度": {"YokeAgent 我负责的部分": "全部独立完成", "成功率数字": "30 题评测集 80% → 90%",
                  "离职原因": "想做 Agent 平台核心研发"},
    "HR 面": {"离职原因": "想做 Agent 平台核心研发", "期望薪资": "35K×15，可谈", "到岗时间": "一个月内",
             "其他 Offer": "有一家在流程中"},
    "总监面": {"离职原因": "现在公司加班太多", "期望薪资": "40K 以上", "到岗时间": "一个月内",
             "成功率数字": "评测成功率提升了 20%", "其他 Offer": "有一家在流程中"},
}

def check(rounds: dict[str, dict[str, str]]) -> list[str]:
    issues: list[str] = []
    for fact in FACTS:
        said = [(r, v[fact]) for r, v in rounds.items() if fact in v]
        values = sorted({v for _, v in said})  # 排序保证输出顺序确定
        if len(values) > 1:
            detail = "；".join(f"{r}说「{v}」" for r, v in said)
            issues.append(f"❌ {fact} 不一致：{detail}")
        elif said:
            issues.append(f"✅ {fact}：{values[0]}（{len(said)} 轮一致）")
        else:
            issues.append(f"⬜ {fact}：还没被问到，提前准备一句话版本")
    return issues

for line in check(ROUNDS):
    print(line)

# 总监面前的修正稿：同一件事只保留一种说法，数字带上条件
FIX = {
    "离职原因": "想做 Agent 平台核心研发（不提加班，不说前东家坏话）",
    "期望薪资": "35K×15 左右，看整体包和职级（和 HR 面一致）",
    "成功率数字": "30 题评测集 80% → 90%，提升 10 个百分点（不说'提升了 20%'）",
}
print("—— 终面前统一口径 ——")
for k, v in FIX.items():
    print(f"{k}: {v}")
