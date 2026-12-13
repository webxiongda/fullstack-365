# Reducer：多个节点写同一个字段时怎么合并（以 langgraph==1.3.2 + langchain-core==1.9.4 为准）
import operator
from typing import Annotated, TypedDict

from langchain_core.messages import AIMessage, HumanMessage, RemoveMessage
from langgraph.errors import InvalidUpdateError
from langgraph.graph import END, START, StateGraph, add_messages


def merge_dict(old: dict, new: dict) -> dict:  # 自定义 reducer：(旧值, 新值) -> 合并后的值
    return {**old, **new}


class State(TypedDict):
    query: str  # 没写 reducer：后写覆盖前写，同一步两个节点都写会报错
    hits: Annotated[list[str], operator.add]  # 列表拼接
    cost: Annotated[dict[str, int], merge_dict]  # 字典合并
    messages: Annotated[list, add_messages]  # 消息专用：追加、按 id 替换、删除


def search_kb(s: State) -> dict:
    return {"hits": ["kb:退款规则"], "cost": {"kb": 3}}


def search_web(s: State) -> dict:
    return {"hits": ["web:消费者权益法"], "cost": {"web": 8}}


def summarize(s: State) -> dict:
    return {"messages": [AIMessage(content=f"找到 {len(s['hits'])} 条", id="a1")]}


g = StateGraph(State)
g.add_node("search_kb", search_kb)
g.add_node("search_web", search_web)
g.add_node("summarize", summarize)
g.add_edge(START, "search_kb")  # START 同时连两个节点 = 并行分支（fan-out）
g.add_edge(START, "search_web")
g.add_edge(["search_kb", "search_web"], "summarize")  # 两个都完成再汇合（fan-in）
g.add_edge("summarize", END)
out = g.compile().invoke({"query": "退款", "hits": ["cache:旧结果"], "cost": {"llm": 1},
                          "messages": [HumanMessage(content="怎么退款", id="h1")]})
print("hits:", out["hits"])
print("cost:", out["cost"])
print("messages:", [(m.id, m.content) for m in out["messages"]])

# add_messages 的三种行为：新 id 追加，同 id 替换，RemoveMessage 删除
old = [HumanMessage(content="怎么退款", id="h1"), AIMessage(content="找到 2 条", id="a1")]
print("同 id 替换:", [m.content for m in add_messages(old, [AIMessage(content="找到 3 条", id="a1")])])
print("删除 h1  :", [m.id for m in add_messages(old, [RemoveMessage(id="h1")])])


# 反例：没有 reducer 的字段在同一步被两个并行节点写入
class Bad(TypedDict):
    query: str


bad = StateGraph(Bad)
bad.add_node("a", lambda s: {"query": "A 改写"})
bad.add_node("b", lambda s: {"query": "B 改写"})
bad.add_edge(START, "a")
bad.add_edge(START, "b")
try:
    bad.compile().invoke({"query": "退款"})
except InvalidUpdateError as e:
    print("InvalidUpdateError:", str(e).splitlines()[0])
