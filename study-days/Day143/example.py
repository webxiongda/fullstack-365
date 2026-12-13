# 子图：检索子图共享父图的 key，直接当节点挂上去；审查子图状态不同，在节点函数里做输入输出转换
import operator
from typing import Annotated, TypedDict

from langgraph.graph import END, START, StateGraph


class Parent(TypedDict):
    question: str
    docs: Annotated[list[str], operator.add]
    answer: str


# ---- 子图 1：检索（和父图共享 question / docs）----
def rewrite(s: Parent) -> dict:
    return {"question": s["question"].replace("咋", "如何")}  # 假模型：查询改写


def search(s: Parent) -> dict:
    return {"docs": [f"doc:{s['question']}#1", f"doc:{s['question']}#2"]}


rg = StateGraph(Parent)
rg.add_node("rewrite", rewrite)
rg.add_node("search", search)
rg.add_edge(START, "rewrite")
rg.add_edge("rewrite", "search")
retrieve_graph = rg.compile()


# ---- 子图 2：审查（自己的状态，和父图没有公共 key）----
class Review(TypedDict):
    draft: str
    issues: list[str]


def lint(s: Review) -> dict:
    return {"issues": [] if "来源" in s["draft"] else ["缺少引用来源"]}


vg = StateGraph(Review)
vg.add_node("lint", lint)
vg.add_edge(START, "lint")
review_graph = vg.compile()


# ---- 父图 ----
def answer(s: Parent) -> dict:
    return {"answer": f"{s['question']}：见 {len(s['docs'])} 篇文档"}


def review(s: Parent) -> dict:
    out = review_graph.invoke({"draft": s["answer"], "issues": []})  # 父状态 → 子状态
    fixed = s["answer"] + "（来源：" + "、".join(s["docs"]) + "）" if out["issues"] else s["answer"]
    return {"answer": fixed}  # 子状态 → 父状态


pg = StateGraph(Parent)
pg.add_node("retrieve", retrieve_graph)  # 编译好的子图直接当节点
pg.add_node("answer", answer)
pg.add_node("review", review)
pg.add_edge(START, "retrieve")
pg.add_edge("retrieve", "answer")
pg.add_edge("answer", "review")
pg.add_edge("review", END)
app = pg.compile()

for ns, update in app.stream({"question": "咋做断点续跑", "docs": [], "answer": ""}, stream_mode="updates", subgraphs=True):
    where = "父图" if not ns else "子图 " + ns[0].split(":")[0]  # ns 里带随机 task id，只取节点名
    print(where, "|", list(update)[0], "->", list(update.values())[0])

final = app.invoke({"question": "咋做断点续跑", "docs": [], "answer": ""})
print("最终答案:", final["answer"])
print("父图节点:", sorted(n for n in app.get_graph().nodes if not n.startswith("__")))
