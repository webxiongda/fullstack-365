# 条件边与循环：写 SQL -> 检查 -> 不通过就带着错误重写，最多 3 次（以 langgraph==1.3.2 为准）
from typing import Literal, TypedDict

from langgraph.errors import GraphRecursionError
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command

DRAFTS = ["SELEC * FROM runs", "SELECT * FROM run", "SELECT * FROM runs"]  # 假模型：第 3 次才写对


class State(TypedDict):
    attempt: int
    sql: str
    error: str
    log: list[str]


def write(s: State) -> dict:
    sql = DRAFTS[min(s["attempt"], len(DRAFTS) - 1)]
    return {"sql": sql, "attempt": s["attempt"] + 1, "log": s["log"] + [f"write#{s['attempt'] + 1}"]}


def check(s: State) -> dict:
    err = "" if s["sql"] == "SELECT * FROM runs" else f"语法或表名错误: {s['sql']}"
    return {"error": err, "log": s["log"] + ["check:" + ("ok" if not err else "fail")]}


def make_route(max_attempts: int):
    def route(s: State) -> Literal["retry", "give_up", "done"]:  # 路由函数：只读状态，返回一个标签
        if not s["error"]:
            return "done"
        return "retry" if s["attempt"] < max_attempts else "give_up"
    return route


def give_up(s: State) -> dict:
    return {"log": s["log"] + ["give_up"]}


def build(max_attempts: int = 3, buggy: bool = False):
    g = StateGraph(State)
    g.add_node("write", write)
    g.add_node("check", check)
    g.add_node("give_up", give_up)
    g.add_edge(START, "write")
    g.add_edge("write", "check")
    # path_map：标签 -> 节点；retry 指回 write 就形成了循环
    g.add_conditional_edges("check", (lambda s: "retry") if buggy else make_route(max_attempts),
                            {"retry": "write", "give_up": "give_up", "done": END})
    g.add_edge("give_up", END)
    return g.compile()


init = {"attempt": 0, "sql": "", "error": "", "log": []}
print("最多 3 次:", build(3).invoke(init)["log"])
print("最多 2 次:", build(2).invoke(init)["log"])

# 兜底：路由写错（永远 retry）时，recursion_limit 限制总步数（超级步），防止死循环烧 token
try:
    build(buggy=True).invoke(init, {"recursion_limit": 6})
except GraphRecursionError:
    print("recursion_limit=6 -> GraphRecursionError")


# 另一种写法：节点直接 return Command(goto=...)，更新状态和跳转一起做
def triage(s: State) -> Command[Literal["write", "__end__"]]:
    return Command(update={"log": ["triage"]}, goto="write" if s["attempt"] == 0 else END)


g = StateGraph(State)
g.add_node("triage", triage)
g.add_node("write", write)
g.add_edge(START, "triage")
g.add_edge("write", END)
print("Command 跳转:", g.compile().invoke(init)["log"])
