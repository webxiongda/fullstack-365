# Planner / Executor / Reviewer：规划拆子任务 → Send 并行派给多个 Executor → Reviewer 逐个审，不过的带意见打回重做
from typing import Annotated, TypedDict

from langgraph.graph import END, START, StateGraph
from langgraph.types import Send


def merge(a: dict, b: dict) -> dict:
    return {**a, **b}   # 并行分支各写各的 key，reducer 合并，不会互相覆盖


class State(TypedDict):
    goal: str
    subtasks: list[str]
    results: Annotated[dict[str, str], merge]
    reviews: Annotated[dict[str, str], merge]   # 子任务 -> "ok" 或修改意见
    round: int


def fake_executor_llm(subtask: str, comment: str) -> str:
    if subtask == "写接口文档" and not comment:
        return "文档：POST /runs"                      # 第一次漏了错误码
    return f"{subtask}：完成" + ("（已补充 401/429 错误码）" if comment else "")


def planner(s: State) -> dict:
    return {"subtasks": ["写数据表", "写接口文档", "写单元测试"], "round": 1}


def fan_out(s: State) -> list[Send]:
    # Send(节点名, 这个分支自己的输入)：每个子任务一个 Executor 实例，同一步并行执行
    return [Send("executor", {"subtask": t, "comment": ""}) for t in s["subtasks"]]


def executor(job: dict) -> dict:
    return {"results": {job["subtask"]: fake_executor_llm(job["subtask"], job["comment"])}}


def reviewer(s: State) -> dict:
    reviews = {}
    for t, r in s["results"].items():
        # Reviewer 用的是检查清单，不是"再生成一遍"
        reviews[t] = "缺少错误码说明" if t == "写接口文档" and "错误码" not in r else "ok"
    return {"reviews": reviews, "round": s["round"] + 1}


def after_review(s: State):
    todo = [t for t in s["subtasks"] if s["reviews"][t] != "ok"]
    if not todo or s["round"] > 3:
        return END
    return [Send("executor", {"subtask": t, "comment": s["reviews"][t]}) for t in todo]   # 只重做没过的


g = StateGraph(State)
g.add_node("planner", planner)
g.add_node("executor", executor)
g.add_node("reviewer", reviewer)
g.add_edge(START, "planner")
g.add_conditional_edges("planner", fan_out, ["executor"])
g.add_edge("executor", "reviewer")
g.add_conditional_edges("reviewer", after_review, ["executor", END])
app = g.compile()

batch: list[str] = []   # 并行分支完成顺序不固定，先攒起来排序再打印
for chunk in app.stream({"goal": "做一个 Run 查询接口", "subtasks": [], "results": {}, "reviews": {}, "round": 0},
                        stream_mode="updates"):
    for node, upd in chunk.items():
        if node == "executor":
            batch += upd["results"].values()
            continue
        if batch:
            print(f"executor x{len(batch)}:", sorted(batch))
            batch = []
        if node == "reviewer":
            print("reviewer:", {k: upd["reviews"][k] for k in sorted(upd["reviews"])})
        else:
            print(node, upd)
