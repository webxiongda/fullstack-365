# 面试复盘打分：每道题按 4 个维度自评 0～2 分，找出最弱的维度和需要重答的题
from dataclasses import dataclass

DIMS = ["结论先行", "原理讲透", "项目证据", "扛住追问"]


@dataclass(frozen=True)
class Answer:
    no: str
    question: str
    tag: str                   # 知识领域，后面薄弱点排序要用
    scores: tuple[int, ...]    # 依次对应 DIMS，0 没做到 / 1 做到一半 / 2 做到


# 示例：一次 Agent 开发岗一面的自评（面完 2 小时内凭记忆写下来再打分）
ANSWERS = [
    Answer("Q1", "Agent 和普通 LLM 调用有什么区别", "Agent 基础", (2, 2, 2, 2)),
    Answer("Q2", "Function Calling 的完整调用链", "工具调用", (2, 1, 2, 1)),
    Answer("Q3", "工具调用失败了怎么处理", "工具调用", (1, 1, 2, 0)),
    Answer("Q4", "MCP 解决什么问题，和 Function Calling 什么关系", "MCP", (2, 1, 0, 1)),
    Answer("Q5", "RAG 召回不准怎么排查", "RAG", (1, 1, 1, 0)),
    Answer("Q6", "asyncio 里怎么给一个任务加超时", "Python 并发", (2, 0, 1, 0)),
    Answer("Q7", "怎么防止 Agent 死循环", "Agent 基础", (2, 2, 2, 1)),
]

print("== 每道题得分（满分 8）==")
for a in ANSWERS:
    total = sum(a.scores)
    weak = [d for d, s in zip(DIMS, a.scores) if s == 0]
    flag = "重答" if total <= 5 else "通过"
    print(f"{a.no} {total}/8 {flag} {a.question}" + (f"  丢分：{'、'.join(weak)}" if weak else ""))

print("== 维度平均分（满分 2）==")
avg = {d: sum(a.scores[i] for a in ANSWERS) / len(ANSWERS) for i, d in enumerate(DIMS)}
for d, v in sorted(avg.items(), key=lambda kv: kv[1]):
    print(f"{d}：{v:.2f}")
worst = min(avg, key=avg.get)
print(f"最弱维度：{worst}")

# 按知识领域汇总丢分，丢分多的领域进入第 312 天的薄弱点清单
lost: dict[str, int] = {}
for a in ANSWERS:
    lost[a.tag] = lost.get(a.tag, 0) + 8 - sum(a.scores)
print("== 按领域丢分（进薄弱点清单）==")
for tag, n in sorted(lost.items(), key=lambda kv: (-kv[1], kv[0])):
    print(f"{tag}：丢 {n} 分")
total = sum(sum(a.scores) for a in ANSWERS)
print(f"整场 {total}/{8 * len(ANSWERS)} = {total / (8 * len(ANSWERS)):.0%}，需要重答 {sum(sum(a.scores) <= 5 for a in ANSWERS)} 题")
