# 时间旅行：翻 checkpoint 历史 → 回到某一步 → 改状态分叉重跑（原历史保留）
import sqlite3
import tempfile
from pathlib import Path
from typing import TypedDict

from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import END, START, StateGraph


class State(TypedDict):
    question: str
    query: str
    answer: str


RUNS = {"plan": 0, "search": 0}


def plan(s: State) -> dict:
    RUNS["plan"] += 1
    return {"query": "langgraph 0.2 checkpoint"}  # 假模型：生成了一个过时的查询词


def search(s: State) -> dict:
    RUNS["search"] += 1
    return {"answer": f"按「{s['query']}」检索到的结论"}


g = StateGraph(State)
g.add_node("plan", plan)
g.add_node("search", search)
g.add_edge(START, "plan")
g.add_edge("plan", "search")
g.add_edge("search", END)

conn = sqlite3.connect(Path(tempfile.mkdtemp()) / "tt.sqlite", check_same_thread=False)
app = g.compile(checkpointer=SqliteSaver(conn))
cfg = {"configurable": {"thread_id": "debug-7"}}
print("第一次:", app.invoke({"question": "怎么持久化", "query": "", "answer": ""}, cfg)["answer"])

print("--- 历史（新 → 旧）---")
history = list(app.get_state_history(cfg))
for snap in history:
    print(f"step={snap.metadata['step']:>2} next={snap.next} query={snap.values.get('query')!r}")

# 找到"plan 刚跑完、search 还没跑"的那一刻
before_search = next(s for s in history if s.next == ("search",))

# 1) 回放：从这个 checkpoint 继续，plan 不会重跑，search 会重跑
app.invoke(None, before_search.config)
print("回放后执行次数:", RUNS)

# 2) 分叉：改掉错误的 query，生成一个新 checkpoint，再从它继续
fork_cfg = app.update_state(before_search.config, {"query": "langgraph 1.3 checkpoint"})
print("分叉后:", app.invoke(None, fork_cfg)["answer"])
print("分叉后执行次数:", RUNS)
print("当前最新状态:", app.get_state(cfg).values["answer"])
after = list(app.get_state_history(cfg))
print("历史条数:", len(history), "->", len(after))
print("新增的 (step, source)，新 → 旧:", [(s.metadata["step"], s.metadata["source"]) for s in after[:4]])
conn.close()
