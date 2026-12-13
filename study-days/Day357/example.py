# 全年复习卡留存分析：按主线统计"最近一次是否答对"和连续答对次数，找出下一年还要重点复习的卡（记录为示例）
from collections import defaultdict

# 每条记录：(卡片编号, 主线, 复习结果序列，1 = 答对，0 = 答错，按时间顺序)
LOG = [
    ("c001", "Python 后端", [1, 1, 1, 1]),
    ("c002", "Python 后端", [0, 1, 0, 1]),
    ("c003", "Python 后端", [1, 0, 0]),
    ("c101", "LLM / RAG", [1, 1, 1]),
    ("c102", "LLM / RAG", [0, 1, 1, 1]),
    ("c201", "Agent 核心", [1, 1, 0]),
    ("c202", "Agent 核心", [0, 0, 1]),
    ("c203", "Agent 核心", [1, 1, 1, 1]),
    ("c301", "Agent 工程化", [0, 1, 1]),
    ("c302", "Agent 工程化", [1, 0, 1, 0]),
    ("c401", "YokeDev", [1, 1, 1]),
    ("c402", "YokeDev", [0, 1, 1]),
]

def streak(results: list[int]) -> int:
    # 末尾连续答对的次数，>= 3 视为"已掌握"，可以把复习间隔拉长
    n = 0
    for r in reversed(results):
        if r == 0:
            break
        n += 1
    return n

def flips(results: list[int]) -> int:
    # 对错来回翻转的次数：翻得多说明是"背下来的"而不是"理解了的"
    return sum(a != b for a, b in zip(results, results[1:]))

by_line: dict[str, list[tuple]] = defaultdict(list)
for cid, line, res in LOG:
    by_line[line].append((cid, res))

print("留存 / 留存率 / 已掌握 / 主线")
for line in by_line:  # dict 保持插入顺序，输出确定
    cards = by_line[line]
    kept = sum(res[-1] for _, res in cards)  # 最近一次答对算留存
    mastered = sum(streak(res) >= 3 for _, res in cards)
    print(f"{kept}/{len(cards)}  {kept / len(cards):>4.0%}  {mastered}  {line}")

total_kept = sum(res[-1] for _, _, res in LOG)
print(f"全年留存率 {total_kept}/{len(LOG)} = {total_kept / len(LOG):.0%}")
weak = sorted((c for c in LOG if c[2][-1] == 0 or flips(c[2]) >= 2), key=lambda c: (-flips(c[2]), c[0]))
print("下一年重点复习：")
for cid, line, res in weak:
    reason = "最近答错" if res[-1] == 0 else "对错反复"
    print(f"- {cid} [{line}] {reason}，翻转 {flips(res)} 次，记录 {res}")
