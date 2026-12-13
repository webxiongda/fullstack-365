# Plan-and-Execute：先让"规划模型"出整份计划，再逐步执行；某步失败就带着原因重规划
import json
import operator
from typing import Annotated, TypedDict

from langgraph.graph import END, START, StateGraph


def fake_planner(task: str, feedback: str) -> str:
    # 假模型：第一次给 3 步计划；收到失败原因后换备用数据源（真实项目这里调 LLM）
    if not feedback:
        return json.dumps(["search:武汉 Agent 岗位", "fetch:site_a", "summarize:技能要求"])
    return json.dumps(["fetch:site_b", "summarize:技能要求"])


def run_tool(step: str) -> str:
    name, arg = step.split(":", 1)
    if step == "fetch:site_a":
        raise RuntimeError("403 被反爬拦截")
    return {"search": f"找到 12 条「{arg}」", "fetch": f"{arg} 抓到 12 份 JD",
            "summarize": "Python、LangGraph、RAG 出现最多"}[name]


class State(TypedDict):
    task: str
    plan: list[str]                            # 还没执行的步骤
    done: Annotated[list[str], operator.add]   # 已完成步骤的结果，reducer 追加
    feedback: str                              # 上一次失败原因，给重规划用
    replans: int


def planner(s: State) -> dict:
    plan = json.loads(fake_planner(s["task"], s["feedback"]))
    print(f"[planner] 第 {s['replans'] + 1} 版计划: {plan}")
    return {"plan": plan, "replans": s["replans"] + 1, "feedback": ""}


def executor(s: State) -> dict:
    step, rest = s["plan"][0], s["plan"][1:]
    try:
        result = run_tool(step)
    except RuntimeError as e:
        print(f"[executor] {step} 失败: {e}")
        return {"plan": [], "feedback": f"{step} 失败：{e}"}
    print(f"[executor] {step} -> {result}")
    return {"plan": rest, "done": [f"{step} => {result}"]}


def route(s: State) -> str:
    if s["feedback"]:
        return "planner" if s["replans"] < 3 else END   # 重规划有上限，防止无限循环
    return "executor" if s["plan"] else END


g = StateGraph(State)
g.add_node("planner", planner)
g.add_node("executor", executor)
g.add_edge(START, "planner")
g.add_edge("planner", "executor")
g.add_conditional_edges("executor", route, ["planner", "executor", END])
app = g.compile()

final = app.invoke({"task": "调研武汉 Agent 岗位技能要求", "plan": [], "done": [],
                    "feedback": "", "replans": 0})
print("规划次数:", final["replans"])
print("完成步骤:", len(final["done"]))
for line in final["done"]:
    print(" -", line)
