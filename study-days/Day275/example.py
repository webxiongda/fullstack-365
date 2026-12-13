# 简历要点检查器：每条项目经历要"动词开头 + 技术点 + 数字结果"，不写没做到的事
import re

VERBS = ("设计", "实现", "搭建", "主导", "重构", "优化", "落地", "封装", "接入", "编写")
WEAK = ("参与", "协助", "负责", "了解", "学习")  # 看不出你做了什么
EMPTY = ("赋能", "抓手", "极致", "大幅", "显著")  # 没有信息量的形容词
FUTURE = ("计划", "将会", "准备", "打算")  # 还没做到的不写进简历
KEYWORDS = ("Agent", "RAG", "MCP", "LangGraph", "FastAPI", "Checkpoint", "Trace", "评测", "沙箱")

def lint(line: str) -> list[str]:
    problems = []
    if not line.startswith(VERBS):
        problems.append("不是动词开头" + ("（弱动词）" if line.startswith(WEAK) else ""))
    if not re.search(r"\d", line):
        problems.append("没有数字")
    if hits := [w for w in EMPTY + FUTURE if w in line]:
        problems.append(f"空话/未完成: {hits}")
    if len(line) > 70:
        problems.append(f"太长 {len(line)} 字（建议 ≤ 70）")
    if not any(k in line for k in KEYWORDS):
        problems.append("没有岗位关键词")
    return problems

bullets = [
    "负责 YokeAgent 平台的开发，大幅提升了研发效率",
    "设计 Agent Runtime 的步数、token、超时三道闸和死循环检测，5 类停止条件全部有测试覆盖",
    "实现基于 LangGraph Checkpoint 的断点续跑，进程被杀后从最后一步恢复，已执行工具不重复",
    "计划接入 K8s 做弹性伸缩",
    "搭建 30 题 Agent 评测集并接入 CI，成功率下降超过 5% 时阻止合并",
    "参与前端页面开发",
]
total = 0
for i, b in enumerate(bullets, 1):
    probs = lint(b)
    total += not probs
    print(f"{i}. {'✅' if not probs else '❌'} {b}")
    for p in probs:
        print(f"     - {p}")
print(f"合格 {total}/{len(bullets)} 条")
