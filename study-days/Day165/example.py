# Agent 间通信：共享状态（黑板）怎么写才不打架——LangGraph 并行写同一个 key 会直接报错，要用 reducer / 命名空间
import operator
from typing import Annotated, TypedDict

from langgraph.errors import InvalidUpdateError
from langgraph.graph import END, START, StateGraph


def build(state_cls: type, researcher, coder, analyst=None):
    g = StateGraph(state_cls)
    g.add_node("researcher", researcher)
    g.add_node("coder", coder)
    g.add_edge(START, "researcher")
    g.add_edge(START, "coder")            # 两个子 Agent 同一步并行
    if analyst:
        g.add_node("analyst", analyst)
        g.add_edge(["researcher", "coder"], "analyst")   # 两个都完成才执行（汇合）
        g.add_edge("analyst", END)
    return g.compile()


# 1. 错误写法：共享一个普通字段，两个 Agent 同一步都写 → 后写的覆盖谁？LangGraph 直接拒绝
class Bad(TypedDict):
    notes: str


bad = build(Bad, lambda s: {"notes": "竞品支持断点续跑"}, lambda s: {"notes": "原型已跑通"})
try:
    bad.invoke({"notes": ""})
except InvalidUpdateError as e:
    print("错误写法:", type(e).__name__, "-", str(e).splitlines()[0])


# 2. 正确写法：公共频道用 reducer 追加；各自产物写进自己的命名空间
def merge(a: dict, b: dict) -> dict:
    return {**a, **b}


class Good(TypedDict):
    channel: Annotated[list[str], operator.add]    # 公共频道：大家都能追加的消息
    artifacts: Annotated[dict[str, str], merge]    # 产物：key = Agent 名，只写自己那格
    report: str                                    # 只有 analyst 写，不需要 reducer


def analyst(s: Good) -> dict:
    # 汇合节点读"黑板"上的全部内容，而不是去问每个 Agent
    return {"report": f"综合 {len(s['channel'])} 条消息、{len(s['artifacts'])} 份产物 -> 建议上线"}


good = build(
    Good,
    lambda s: {"channel": ["researcher: 竞品支持断点续跑"], "artifacts": {"researcher": "调研.md"}},
    lambda s: {"channel": ["coder: 原型已跑通"], "artifacts": {"coder": "checkpoint.py"}},
    analyst,
)
out = good.invoke({"channel": [], "artifacts": {}, "report": ""})
print("频道:", sorted(out["channel"]))
print("产物:", dict(sorted(out["artifacts"].items())))
print("报告:", out["report"])


# 3. 跨进程的黑板（Redis / PostgreSQL）没有 reducer，用版本号做乐观锁，防止"读旧值再覆盖"
board = {"value": "v1", "version": 1}


def write(new: str, read_version: int) -> str:
    if board["version"] != read_version:
        return f"冲突：你读到的是版本 {read_version}，当前是 {board['version']}，请重新读取后合并"
    board.update(value=new, version=read_version + 1)
    return f"写入成功，版本 -> {board['version']}"


print("A 写:", write("A 的结论", read_version=1))
print("B 写:", write("B 的结论", read_version=1))   # B 也是基于版本 1 改的
