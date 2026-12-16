# 工具调用节点：假模型节点产出 tool_calls -> ToolNode 执行 -> 结果回到模型（langgraph==1.3.2 + langchain-core==1.9.4）
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from langchain_core.tools import tool
from langgraph.graph import START, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition

ORDERS = {"A100": "已发货", "A200": "待付款"}


@tool
def get_order(order_id: str) -> str:
    """查询订单状态"""
    if order_id not in ORDERS:
        raise ValueError(f"订单 {order_id} 不存在")
    return f"{order_id} {ORDERS[order_id]}"


@tool
def refund(order_id: str, amount: int) -> str:
    """发起退款，amount 单位是分"""
    return f"{order_id} 退款 {amount / 100:.2f} 元已受理"


TOOLS = [get_order, refund]


def on_tool_error(e: ValueError) -> str:  # 默认只兜住"参数不合法"；业务异常要自己声明，否则整张图崩掉
    return f"工具报错：{e}。请换个参数或告诉用户。"


def fake_model(s: MessagesState) -> dict:
    """假模型：看最后几条 ToolMessage 决定下一步，结构和真实模型返回的 AIMessage 一样"""
    results = [m for m in s["messages"] if isinstance(m, ToolMessage)]
    if not results:  # 第 1 轮：一次返回两个工具调用（并行工具调用）
        calls = [{"name": "get_order", "args": {"order_id": "A100"}, "id": "c1"},
                 {"name": "get_order", "args": {"order_id": "A999"}, "id": "c2"}]
        return {"messages": [AIMessage(content="", tool_calls=calls)]}
    if len(results) == 2:  # 第 2 轮：看到 A999 报错，只给 A100 退款
        return {"messages": [AIMessage(content="", tool_calls=[
            {"name": "refund", "args": {"order_id": "A100", "amount": 2990}, "id": "c3"}])]}
    return {"messages": [AIMessage(content="A100 已退款 29.90 元；A999 查无此单，请核对单号。")]}


g = StateGraph(MessagesState)
g.add_node("model", fake_model)
g.add_node("tools", ToolNode(TOOLS, handle_tool_errors=on_tool_error))  # 执行 tool_calls，结果包成 ToolMessage
g.add_edge(START, "model")
g.add_conditional_edges("model", tools_condition)  # 有 tool_calls 去 tools，否则结束
g.add_edge("tools", "model")  # 工具结果回到模型：这就是 Agent Loop
app = g.compile()

print("工具 Schema:", get_order.name, get_order.args)
for chunk in app.stream({"messages": [HumanMessage(content="A100 和 A999 帮我退款")]}, stream_mode="updates"):
    for node, update in chunk.items():
        for m in update["messages"]:
            if isinstance(m, AIMessage) and m.tool_calls:
                print(f"[{node}] 调用", [(c["name"], c["args"]) for c in m.tool_calls])
            elif isinstance(m, ToolMessage):
                print(f"[{node}] {m.tool_call_id} status={m.status} -> {m.content}")
            else:
                print(f"[{node}] 回答: {m.content}")
