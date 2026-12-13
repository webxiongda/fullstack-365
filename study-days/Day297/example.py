# Agent 与 MCP 闭卷自测：按 tool_call_id 回填、参数错误回传让模型自修正、相同调用签名判死循环（假模型）
import json

TOOLS = {  # 命名空间前缀：kb__ 来自知识库 MCP Server，crm__ 来自 CRM MCP Server
    "kb__search": lambda query, k=5: f"命中 2 篇（k={k}）：{query}规则",
    "crm__get_order": lambda order_id: f"订单 {order_id}：已发货",
}
REQUIRED = {"kb__search": ["query"], "crm__get_order": ["order_id"]}


def call_tool(name: str, args_json: str) -> str:
    if name not in TOOLS:
        return json.dumps({"ok": False, "error": f"工具 {name} 不存在，可用：{sorted(TOOLS)}"}, ensure_ascii=False)
    try:
        args = json.loads(args_json)
    except json.JSONDecodeError:
        return json.dumps({"ok": False, "error": "arguments 不是合法 JSON"}, ensure_ascii=False)
    missing = [k for k in REQUIRED[name] if k not in args]
    if missing:                                    # 不抛异常，告诉模型错在哪、该怎么改
        return json.dumps({"ok": False, "error": f"缺少参数 {missing}"}, ensure_ascii=False)
    return json.dumps({"ok": True, "result": TOOLS[name](**args)}, ensure_ascii=False)


def signature(name: str, args_json: str) -> str:
    try:                                           # 键排序后再比较，{"a":1,"b":2} 和 {"b":2,"a":1} 算同一次调用
        return name + json.dumps(json.loads(args_json), sort_keys=True)
    except json.JSONDecodeError:
        return name + args_json


def fake_llm(script: list[list[tuple[str, str]]]):
    turn = iter(script)                            # 每轮返回一组 tool_calls；空列表表示给出最终回答
    return lambda messages: next(turn)


def run(llm, max_steps: int = 6, repeat_limit: int = 3) -> None:
    messages: list[dict] = [{"role": "user", "content": "订单 42 能退款吗"}]
    last_sig, same = None, 0
    for step in range(1, max_steps + 1):
        calls = llm(messages)
        if not calls:
            print(f"  step {step}: 最终回答，stop_reason=final")
            return
        messages.append({"role": "assistant", "tool_calls": calls})
        for i, (name, args) in enumerate(calls):
            sig = signature(name, args)
            same = same + 1 if sig == last_sig else 1
            last_sig = sig
            if same >= repeat_limit:
                print(f"  step {step}: {name} 相同参数连续 {same} 次，stop_reason=loop_detected")
                return
            out = call_tool(name, args)
            messages.append({"role": "tool", "tool_call_id": f"call_{step}_{i}", "content": out})
            print(f"  step {step}: {name}({args}) -> {out}")
    print("  stop_reason=max_steps")


print("Q1 并行调用 + 参数错误回传 + 自修正:")
run(fake_llm([
    [("kb__search", '{"query": "退款"}'), ("crm__get_order", '{"id": 42}')],
    [("crm__get_order", '{"order_id": 42}')],
    [],
]))
print("Q2 幻觉工具:")
run(fake_llm([[("crm__refund", '{"order_id": 42}')], []]))
print("Q3 死循环检测（参数键顺序不同也算同一调用）:")
run(fake_llm([
    [("kb__search", '{"query": "退款", "k": 3}')],
    [("kb__search", '{"k": 3, "query": "退款"}')],
    [("kb__search", '{"query": "退款", "k": 3}')],
]))
