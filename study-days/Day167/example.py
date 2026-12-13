# M24 最小闭环：Supervisor 调度 Research / Coding / Analysis，共享状态传结果，按 Agent 记 token，再和单 Agent 对比
from typing import Annotated, Literal, TypedDict

from langgraph.graph import END, START, StateGraph
from langgraph.types import Command

COST = {"supervisor": 300, "research": 1200, "coding": 1800, "analysis": 900}   # 假模型每次调用的 token


def merge(a: dict, b: dict) -> dict:
    return {**a, **b}


def add_tokens(a: dict, b: dict) -> dict:
    return {k: a.get(k, 0) + b.get(k, 0) for k in sorted(a.keys() | b.keys())}


class State(TypedDict):
    needs: list[str]                                  # 任务需要哪些能力（真实项目由 Supervisor 的 LLM 判断）
    artifacts: Annotated[dict[str, str], merge]       # 共享状态：子 Agent 的产出
    tokens: Annotated[dict[str, int], add_tokens]     # 每个 Agent 的 token 消耗
    route: list[str]


def supervisor(s: State) -> Command[Literal["research", "coding", "analysis", "__end__"]]:
    todo = [n for n in s["needs"] if n not in s["artifacts"]]
    nxt = todo[0] if todo else END
    return Command(goto=nxt, update={"tokens": {"supervisor": COST["supervisor"]},
                                     "route": s["route"] + [nxt if todo else "END"]})


def worker(name: str, make):
    def run(s: State) -> Command[Literal["supervisor"]]:
        return Command(goto="supervisor", update={"artifacts": {name: make(s["artifacts"])},
                                                  "tokens": {name: COST[name]}})
    return run


g = StateGraph(State)
g.add_node("supervisor", supervisor)
g.add_node("research", worker("research", lambda a: "3 篇资料"))
g.add_node("coding", worker("coding", lambda a: f"脚本（基于{a.get('research', '需求')}）"))
g.add_node("analysis", worker("analysis", lambda a: f"结论（基于{a.get('coding', '资料')}）"))
g.add_edge(START, "supervisor")
app = g.compile()


def single_agent(needs: list[str]) -> tuple[bool, int]:
    # 单 Agent 基线：一个上下文干完所有事，每多一步要多带 500 token 历史；假设 3 种能力同时要时会漏步骤
    tokens = sum(COST[n] + 500 * i for i, n in enumerate(needs))
    return len(needs) < 3, tokens


TASKS = {"查资料": ["research"], "查资料+写脚本": ["research", "coding"],
         "写脚本+分析": ["coding", "analysis"], "调研→实现→分析": ["research", "coding", "analysis"]}
stats = {"multi": [0, 0], "single": [0, 0]}   # [成功数, 总 token]
for task, needs in TASKS.items():
    out = app.invoke({"needs": needs, "artifacts": {}, "tokens": {}, "route": []})
    ok = all(n in out["artifacts"] for n in needs)
    total = sum(out["tokens"].values())
    s_ok, s_tokens = single_agent(needs)
    stats["multi"][0] += ok
    stats["multi"][1] += total
    stats["single"][0] += s_ok
    stats["single"][1] += s_tokens
    print(f"{task}: {' -> '.join(out['route'])}")
    print(f"   token 明细 {out['tokens']}，多 Agent {total} vs 单 Agent {s_tokens}（{'成功' if s_ok else '漏步骤'}）")

n = len(TASKS)
for k, label in [("single", "单 Agent"), ("multi", "多 Agent")]:
    print(f"{label}: 成功 {stats[k][0]}/{n}，平均 {stats[k][1] // n} token")
