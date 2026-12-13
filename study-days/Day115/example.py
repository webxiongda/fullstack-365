# 手写 Agent Loop（上）：最小循环 = 调模型 → 有 tool_calls 就执行 → 结果回填 → 再调模型
import json
from typing import Callable

def tc(i: int, name: str, **args) -> dict:
    return {"id": f"call_{i}", "type": "function", "function": {"name": name, "arguments": json.dumps(args)}}

class FakeLLM:
    """脚本化假模型：第 n 次调用返回 script[n]，并记录每次收到了几条消息"""
    def __init__(self, script: list[dict]):
        self.script, self.seen = script, []
    def chat(self, messages: list[dict], tools: list[dict]) -> dict:
        self.seen.append(len(messages))
        r = self.script[len(self.seen) - 1]
        return {"role": "assistant", "content": r.get("content"), "tool_calls": r.get("tool_calls", [])}

# 工具实现 + 给模型看的说明书（JSON Schema），明天开始自动生成
def get_order(order_id: str) -> dict:
    return {"order_id": order_id, "status": "已发货", "carrier": "顺丰"}
def track(carrier: str, order_id: str) -> dict:
    return {"location": "武汉转运中心", "eta": "明天"}
TOOLS: dict[str, Callable] = {"get_order": get_order, "track": track}
SCHEMAS = [{"type": "function", "function": {"name": n, "parameters": {"type": "object"}}} for n in TOOLS]

def run(llm: FakeLLM, user: str) -> list[dict]:
    messages = [{"role": "system", "content": "你是电商客服 Agent"}, {"role": "user", "content": user}]
    while True:  # 今天先不设上限，明天补上步数、预算和超时
        reply = llm.chat(messages, SCHEMAS)
        messages.append(reply)  # 先追加 assistant 消息，再追加对应的 tool 消息，顺序不能反
        if not reply["tool_calls"]:
            return messages
        for call in reply["tool_calls"]:  # 一轮可能有多个调用（并行工具调用）
            fn = TOOLS[call["function"]["name"]]
            result = fn(**json.loads(call["function"]["arguments"]))
            messages.append({"role": "tool", "tool_call_id": call["id"],  # 用 id 对上是哪一次调用
                             "content": json.dumps(result, ensure_ascii=False)})

llm = FakeLLM([
    {"tool_calls": [tc(1, "get_order", order_id="A1001")]},
    {"tool_calls": [tc(2, "track", carrier="顺丰", order_id="A1001"), tc(3, "get_order", order_id="A1002")]},
    {"content": "A1001 已到武汉转运中心，预计明天送达；A1002 也已发货。"},
])
history = run(llm, "我的 A1001 和 A1002 到哪了？")
for m in history:
    calls = [f'{c["function"]["name"]}#{c["id"]}' for c in m.get("tool_calls") or []]
    body = m.get("content") if not calls else "调用 " + ", ".join(calls)
    print(f'{m["role"]:9} {m.get("tool_call_id", ""):7} {body}')
print("模型调用次数:", len(llm.seen), "| 每次输入的消息条数:", llm.seen)
