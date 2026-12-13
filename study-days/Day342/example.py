# 项目日 M49：补"评测成功率涨了 6 个点，是真提升还是运气"这个短板——两比例 z 检验
import math

def z_test(pass_a: int, n_a: int, pass_b: int, n_b: int) -> tuple[float, float]:
    # 两个版本的成功率差是否显著：返回 (z 值, 双侧 p 值)
    p_a, p_b = pass_a / n_a, pass_b / n_b
    pooled = (pass_a + pass_b) / (n_a + n_b)
    se = math.sqrt(pooled * (1 - pooled) * (1 / n_a + 1 / n_b))
    z = (p_b - p_a) / se
    p_value = math.erfc(abs(z) / math.sqrt(2))  # 标准正态双侧尾概率
    return z, p_value

def min_cases(p_a: float, p_b: float) -> int:
    # 粗估：想在 95% 置信度、80% 把握下测出这个差，每个版本至少要几题
    z_alpha, z_beta = 1.96, 0.84
    p_bar = (p_a + p_b) / 2
    n = (z_alpha * math.sqrt(2 * p_bar * (1 - p_bar)) + z_beta * math.sqrt(p_a * (1 - p_a) + p_b * (1 - p_b))) ** 2
    return math.ceil(n / (p_b - p_a) ** 2)

# 示例数据：旧 Prompt vs 新 Prompt，在同一套评测集上各跑一遍
# 注意：同一道题重复跑不是完全独立的样本，这里按独立近似；更严谨的做法是按题配对比较
runs = [("30 题 × 1 次", 24, 30, 26, 30), ("30 题 × 5 次", 120, 150, 129, 150), ("200 题 × 5 次", 800, 1000, 860, 1000)]
print("| 样本 | 旧版 | 新版 | z | p 值 | 结论 |")
print("|---|---|---|---|---|---|")
for name, a, na, b, nb in runs:
    z, p = z_test(a, na, b, nb)
    verdict = "显著提升，可以合并" if p < 0.05 and z > 0 else "差异可能是运气，不能下结论"
    p_text = "<0.001" if p < 0.001 else f"{p:.3f}"
    print(f"| {name} | {a / na:.0%} | {b / nb:.0%} | {z:.2f} | {p_text} | {verdict} |")
print(f"80% → 86% 想测出来，每个版本至少需要约 {min_cases(0.80, 0.86)} 次独立运行")

# M49 验收清单：代码能证明的打勾，其余要你在真实项目里完成
checklist = [
    ("挑出 2 个短板", True), ("补实现或文档", True),
    ("更新题库", False), ("重新模拟面试", False),
]
for item, ok in checklist:
    print(("✅ " if ok else "⬜ ") + item)
