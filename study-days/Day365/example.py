# 年度总结的数据页：按阶段统计学习天数、里程碑、周测正确率，算出最长连续学习天数（记录为示例，换成"进度"页导出的数据）
PHASES = [  # (阶段, 起始天, 结束天)
    ("P1 Python 后端", 1, 56),
    ("P2 LLM / RAG", 57, 112),
    ("P3 Agent 核心", 113, 182),
    ("P4 Agent 工程化", 183, 252),
    ("P5 YokeDev 与包装", 253, 308),
    ("P6 投递与面试", 309, 364),
]
# 示例：没完成的天（生病、加班、面试冲突），其余视为完成
MISSED = {12, 13, 40, 77, 78, 79, 130, 131, 160, 201, 202, 203, 204, 260, 300, 318, 330}
MILESTONE_FAIL = {29, 40}  # 示例：验收项没有全部勾上的里程碑（后来在 M51 补）
QUIZ = {"P1 Python 后端": (52, 60), "P2 LLM / RAG": (49, 60), "P3 Agent 核心": (55, 70),
        "P4 Agent 工程化": (58, 70), "P5 YokeDev 与包装": (50, 56), "P6 投递与面试": (51, 56)}  # (答对, 总题数)

print("完成 / 完成率 / 周测正确率 / 阶段")
for name, a, b in PHASES:
    total = b - a + 1
    done = sum(1 for d in range(a, b + 1) if d not in MISSED)
    ok, n = QUIZ[name]
    print(f"{done:>3}/{total:<3} {done / total:>5.0%}   {ok / n:>5.0%}      {name}")

days_done = 365 - len(MISSED)
best = cur = 0
for d in range(1, 366):  # 最长连续学习天数
    cur = 0 if d in MISSED else cur + 1
    best = max(best, cur)
ms_total = 52
print(f"全年完成 {days_done}/365 天（{days_done / 365:.0%}），最长连续 {best} 天")
print(f"里程碑 {ms_total - len(MILESTONE_FAIL)}/{ms_total} 一次验收通过，未通过：{', '.join(f'M{m}' for m in sorted(MILESTONE_FAIL))}")
weakest = min(QUIZ, key=lambda k: (QUIZ[k][0] / QUIZ[k][1], k))
print(f"周测最弱阶段：{weakest}，下一年第一个月的复习从这里开始")
