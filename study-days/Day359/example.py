# 带人看数据：统计新人 4 周 PR 里 Review 意见的类型变化，判断辅导有没有效果、下一步练什么（数据为示例）
from collections import Counter

# 每条意见：(第几周, 类型)。类型：bug 逻辑错误、test 缺测试、design 设计问题、style 风格
REVIEWS = [
    (1, "bug"), (1, "bug"), (1, "test"), (1, "test"), (1, "test"), (1, "style"), (1, "style"), (1, "design"),
    (2, "bug"), (2, "test"), (2, "test"), (2, "style"), (2, "design"),
    (3, "bug"), (3, "test"), (3, "design"), (3, "design"),
    (4, "test"), (4, "design"), (4, "design"),
]
PRS = {1: 2, 2: 2, 3: 3, 4: 3}  # 每周合并的 PR 数
KINDS = ("bug", "test", "design", "style")
ACTIONS = {  # 每类问题对应的辅导动作：教方法，不替他改
    "bug": "结对调试 1 次，让他先写复现用例",
    "test": "给 pytest 失败场景清单，PR 模板加'测了哪些失败场景'",
    "design": "改动超过 200 行先写半页设计，评审 15 分钟再动手",
    "style": "交给 ruff + pre-commit，Review 不再人工提",
}

print("周  PR  意见/PR  " + "  ".join(KINDS))
for w in sorted(PRS):
    c = Counter(k for week, k in REVIEWS if week == w)
    per_pr = sum(c.values()) / PRS[w]
    print(f"{w:>2}  {PRS[w]:>2}  {per_pr:>7.2f}  " + "  ".join(f"{c[k]:>{len(k)}}" for k in KINDS))

first = Counter(k for w, k in REVIEWS if w == 1)
last = Counter(k for w, k in REVIEWS if w == 4)
print("== 第 1 周 → 第 4 周 ==")
for k in KINDS:
    trend = "下降 ✅" if last[k] < first[k] else ("持平" if last[k] == first[k] else "上升 ⚠")
    print(f"{k:<6} {first[k]} → {last[k]} {trend}")
focus = max(KINDS, key=lambda k: (last[k], k))  # 第 4 周最多的一类，就是下个月的辅导重点
print(f"下个月重点：{focus}，动作：{ACTIONS[focus]}")
