# M20：用 LangGraph 重写第 17 周的手写 Agent Runtime：plan -> act -> observe 循环（langgraph==1.3.2）
import operator
from typing import Annotated, Literal, TypedDict

from langgraph.graph import END, START, StateGraph


def flaky(q: str) -> str:  # 模拟一个永远超时的工具
    raise TimeoutError("超时")


# 沿用第 18 周 Tool Registry 的思路：名字 -> 函数
TOOLS = {"search": lambda q: f"找到 3 篇关于{q}的文档", "flaky": flaky, "write": lambda q: f"已写入报告《{q}》"}


class RunState(TypedDict):
    goal: str
    plan: list[tuple[str, str]]  # 待执行的 (工具, 参数)
    cursor: int  # 执行到第几步
    steps: int  # 总步数，防死循环
    max_steps: int
    last: dict  # 最近一次工具结果
    trace: Annotated[list[str], operator.add]  # 执行轨迹，reducer 追加
    status: str


def plan(s: RunState) -> dict:  # 假模型：按目标关键词出计划
    p = [("search", "MCP"), ("write", "MCP 周报")] if "周报" in s["goal"] else [("flaky", s["goal"])]
    return {"plan": p, "cursor": 0, "steps": 0, "trace": [f"plan {[t for t, _ in p]}"]}


def act(s: RunState) -> dict:
    tool, arg = s["plan"][s["cursor"]]
    try:
        last = {"ok": True, "out": TOOLS[tool](arg)}
    except Exception as e:  # 工具错误不让整张图崩，交给 observe 决定怎么办
        last = {"ok": False, "out": f"{type(e).__name__}: {e}"}
    return {"last": last, "steps": s["steps"] + 1, "trace": [f"act {tool} -> {last['out']}"]}


def observe(s: RunState) -> dict:
    cursor = s["cursor"] + 1 if s["last"]["ok"] else s["cursor"]  # 失败就停在原地重试
    return {"cursor": cursor, "trace": [f"observe cursor={cursor}"]}


def route(s: RunState) -> Literal["act", "finish", "stop"]:  # 条件边：计划做完 / 超步数 / 继续
    return "finish" if s["cursor"] >= len(s["plan"]) else "stop" if s["steps"] >= s["max_steps"] else "act"


g = StateGraph(RunState)
g.add_node("plan", plan)
g.add_node("act", act)
g.add_node("observe", observe)
g.add_node("finish", lambda s: {"status": "succeeded", "trace": ["finish"]})
g.add_node("stop", lambda s: {"status": "stopped", "trace": [f"stop: 超过 max_steps={s['max_steps']}"]})
g.add_edge(START, "plan")
g.add_edge("plan", "act")
g.add_edge("act", "observe")
g.add_conditional_edges("observe", route, ["act", "finish", "stop"])
for end_node in ("finish", "stop"):
    g.add_edge(end_node, END)
runtime = g.compile()


def run(goal: str, max_steps: int = 5) -> RunState:
    return runtime.invoke({"goal": goal, "max_steps": max_steps, "trace": [], "status": "running"})


# 原来手写版的测试，换成 LangGraph 后原样跑（真实项目放 tests/ 用 pytest）
def test_runtime() -> None:
    ok, stuck = run("写一份 MCP 周报"), run("调用不稳定的接口", max_steps=3)
    assert ok["status"] == "succeeded" and ok["steps"] == 2, ok
    assert stuck["status"] == "stopped" and stuck["steps"] == 3, stuck


for goal, limit in [("写一份 MCP 周报", 5), ("调用不稳定的接口", 3)]:
    print(f"== {goal} ==", *run(goal, limit)["trace"], sep="\n")
test_runtime()
print("PASSED test_runtime")
