# 错题本清零：按"连续闭卷答对 3 次才移出"的规则整理错题，统计高频错点，再复测 3 个常错点
from dataclasses import dataclass
from datetime import date, timedelta

INTERVALS = [1, 3, 7]          # 莱特纳盒子：答对一次进下一个盒子，复习间隔变长；答错回到第 1 盒


@dataclass
class Mistake:
    question: str
    tag: str                   # 错因分类：概念不清 / 记混 / 表达不完整 / 没想到追问
    topic: str
    box: int = 0               # 连续答对次数，到 3 就清零移出


book = [
    Mistake("可变默认参数为什么会共享", "概念不清", "基础"),
    Mistake("gather 抛异常后兄弟任务会不会取消", "记混", "asyncio"),
    Mistake("Depends 在同一请求里执行几次", "记混", "FastAPI"),
    Mistake("先删缓存再写库为什么会脏", "没想到追问", "缓存"),
    Mistake("复合索引最左前缀与排序", "表达不完整", "数据库"),
    Mistake("TaskGroup 和 gather 的区别", "记混", "asyncio"),
]
today = date(2027, 10, 1)
answers = {0: [True, True, True], 1: [True, False], 2: [True, True, True], 3: [False], 4: [True, True], 5: [True, True, True]}

remaining = []
for i, m in enumerate(book):
    for ok in answers[i]:                     # 最近几次闭卷复测的结果
        m.box = m.box + 1 if ok else 0
    if m.box >= 3:
        print(f"清零 ✓ [{m.topic}] {m.question}")
    else:
        remaining.append(m)
for m in remaining:
    due = today + timedelta(days=INTERVALS[m.box])
    print(f"保留   [{m.topic}] {m.question}：连续答对 {m.box} 次，下次复测 {due}")

count: dict[str, int] = {}
for m in book:
    count[m.tag] = count.get(m.tag, 0) + 1
print("错因分布:", sorted(count.items(), key=lambda kv: (-kv[1], kv[0])))

# 高频错点复测：先写下你的答案再看输出
grid = [[0] * 3] * 3
grid[0][0] = 1
print("Q1 [[0]*3]*3 改 grid[0][0] 后:", grid, "<- 三行是同一个 list")

gen = (x * 2 for x in range(3))
print("Q2 生成器遍历两次:", list(gen), list(gen), "<- 只能消费一次")


def save() -> str:
    try:
        raise ValueError("写库失败")
    finally:
        return "ok"                          # finally 里的 return 会吞掉异常


print("Q3 try 抛异常、finally 里 return:", save(), "<- 异常被吞，3.14 起会给出 SyntaxWarning")
