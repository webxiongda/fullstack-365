# 追问链断点分析：二面的每个主问题都会被追问好几层，找出你在第几层"断"了、断在哪一类
from dataclasses import dataclass, field


@dataclass
class Node:
    q: str
    result: str                     # ok 答好 / weak 答得含糊 / fail 答不上
    kids: list["Node"] = field(default_factory=list)


# 示例：一次 Agent 平台研发岗二面（项目深挖）的追问链，面完凭记忆还原
CHAINS = [
    Node("YokeAgent 任务崩溃后怎么恢复", "ok", [
        Node("Checkpoint 存在哪、多久存一次", "ok", [
            Node("工具执行完、Checkpoint 还没写就崩了怎么办", "weak", [
                Node("外部系统不支持幂等键怎么办", "fail")])])]),
    Node("你的模型网关怎么做限流", "ok", [
        Node("令牌桶参数怎么定", "weak", [
            Node("多实例部署时令牌桶放在哪", "fail")])]),
    Node("Trace 里一次 Run 有哪些 Span", "ok", [
        Node("跨进程的 Trace 怎么串起来", "ok", [
            Node("采样率怎么定，错误的 Run 会不会被采丢", "ok")])]),
    Node("为什么选 LangGraph 而不是自研", "weak", [
        Node("LangGraph 的 Checkpoint 有什么限制", "fail")]),
]
LAYER = {1: "基础概念没讲清", 2: "原理或取舍讲不透", 3: "边界情况没想过", 4: "超出项目规模的追问"}
MARK = {"ok": "✓", "weak": "△", "fail": "✗"}


def show(n: Node, depth: int = 1) -> None:
    print("  " * (depth - 1) + f"{MARK[n.result]} L{depth} {n.q}")
    for k in n.kids:
        show(k, depth + 1)


def break_point(n: Node, depth: int = 1) -> tuple[int, str] | None:
    """沿追问链往下找，第一个不是 ok 的节点就是断点"""
    if n.result != "ok":
        return depth, n.q
    for k in n.kids:
        found = break_point(k, depth + 1)
        if found:
            return found
    return None


stats: dict[int, int] = {}
for chain in CHAINS:
    show(chain)
    bp = break_point(chain)
    if bp:
        stats[bp[0]] = stats.get(bp[0], 0) + 1
        print(f"  → 断在第 {bp[0]} 层（{LAYER[bp[0]]}）：{bp[1]}")
    else:
        print("  → 整条链扛住了，这个点可以当亮点主动讲")
print("== 断点分布 ==")
for layer in sorted(stats):
    print(f"第 {layer} 层：{stats[layer]} 条，{LAYER[layer]}")
