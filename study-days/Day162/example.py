# Supervisor 模式：一个"主管"决定下一步派给谁，子 Agent 干完活一律交回主管，主管说 FINISH 才结束
import operator
from typing import Annotated, Literal, TypedDict

from langgraph.graph import END, START, StateGraph
from langgraph.types import Command

WORKERS = ["researcher", "coder", "writer"]
MAX_TURNS = 6   # 主管最多调度 6 次，防止来回踢皮球


class State(TypedDict):
    task: str
    results: dict[str, str]                       # 各子 Agent 的产出，主管靠它判断进度
    trace: Annotated[list[str], operator.add]
    turns: int
    buggy: bool                                   # 模拟"主管模型犯糊涂，一直派同一个人"


def fake_supervisor_llm(task: str, results: dict[str, str], buggy: bool) -> str:
    # 假模型：真实项目让 LLM 用结构化输出返回 {"next": "...", "reason": "..."}
    if buggy or "researcher" not in results:
        return "researcher"
    if "coder" not in results:
        return "coder"
    if "writer" not in results:
        return "writer"
    return "FINISH"


def supervisor(s: State) -> Command[Literal["researcher", "coder", "writer", "__end__"]]:
    nxt = fake_supervisor_llm(s["task"], s["results"], s["buggy"])
    if s["turns"] >= MAX_TURNS:
        nxt = "FINISH（超过调度上限，强制结束）"
    goto = END if nxt.startswith("FINISH") else nxt
    return Command(goto=goto, update={"turns": s["turns"] + 1, "trace": [f"supervisor -> {nxt}"]})


def make_worker(name: str, produce):
    def worker(s: State) -> Command[Literal["supervisor"]]:
        out = produce(s["results"])
        # 子 Agent 只写自己那一格结果，再把控制权交回主管
        return Command(goto="supervisor",
                       update={"results": {**s["results"], name: out}, "trace": [f"  {name}: {out}"]})
    return worker


g = StateGraph(State)
g.add_node("supervisor", supervisor)
g.add_node("researcher", make_worker("researcher", lambda r: "竞品都支持断点续跑"))
g.add_node("coder", make_worker("coder", lambda r: f"写了 checkpoint 原型（依据：{r['researcher']}）"))
g.add_node("writer", make_worker("writer", lambda r: "方案文档 3 页"))
g.add_edge(START, "supervisor")
app = g.compile()

start = {"task": "调研并实现断点续跑", "results": {}, "trace": [], "turns": 0, "buggy": False}
final = app.invoke(start)
print("\n".join(final["trace"]))
print("调度次数:", final["turns"], "产出:", sorted(final["results"]))
stuck = app.invoke({**start, "buggy": True})
print("主管犯糊涂时:", stuck["trace"][-1], "调度次数:", stuck["turns"])
