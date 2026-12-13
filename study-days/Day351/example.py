# 短板雷达：按全年 5 条主线自查打分，找出最该补的 3 项（分数为示例，换成你自己的）
from dataclasses import dataclass

# 0 = 讲不出来，1 = 能讲概念但写不出代码 / 答不到第 2 层追问，2 = 能写代码 + 能扛 3 层追问
@dataclass(frozen=True)
class Item:
    line: str  # 属于哪条主线
    name: str
    score: int
    freq: int  # 面试里被问到的频率：1 低、2 中、3 高（来自求职页的面试记录）

ITEMS = [
    Item("Python 后端", "asyncio 取消与超时", 1, 3),
    Item("Python 后端", "事务隔离级别与行锁", 1, 2),
    Item("Python 后端", "缓存一致性（先写库再删缓存）", 2, 2),
    Item("LLM / RAG", "混合检索 + RRF 融合", 2, 3),
    Item("LLM / RAG", "召回评测 Recall@k / MRR", 1, 3),
    Item("LLM / RAG", "上下文窗口与 token 计费", 2, 2),
    Item("Agent 核心", "Checkpoint 与 interrupt 恢复", 2, 3),
    Item("Agent 核心", "MCP 传输与能力协商", 0, 2),
    Item("Agent 工程化", "租约 + fencing token", 1, 2),
    Item("Agent 工程化", "pass@k 与 pass^k", 2, 2),
    Item("Agent 工程化", "提示注入与污点追踪", 1, 3),
    Item("YokeDev", "补丁冲突与重读", 2, 2),
    Item("YokeDev", "防止 Agent 改弱测试", 1, 3),
]

def bar(ratio: float, width: int = 10) -> str:
    filled = round(ratio * width)
    return "█" * filled + "░" * (width - filled)

# 1. 每条主线的掌握度 = 得分 / 满分
lines: dict[str, list[Item]] = {}
for it in ITEMS:
    lines.setdefault(it.line, []).append(it)
print("== 五条主线掌握度 ==")
for line, items in lines.items():
    ratio = sum(i.score for i in items) / (2 * len(items))
    print(f"{bar(ratio)} {ratio:>4.0%}  {line}")

# 2. 补强优先级 = 差距 × 面试频率；同分时按名字排序，保证输出确定
def priority(it: Item) -> int:
    return (2 - it.score) * it.freq

todo = sorted((i for i in ITEMS if i.score < 2), key=lambda i: (-priority(i), i.name))
print("== 补强优先级 Top 3 ==")
for rank, it in enumerate(todo[:3], 1):
    print(f"{rank}. [{it.line}] {it.name}：差距 {2 - it.score} × 频率 {it.freq} = {priority(it)}")
print(f"其余 {len(todo) - 3} 项放进复习卡，每周过一遍")
