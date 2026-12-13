# 同一个需求，三种做法：普通 LLM 调用 / 写死流程的工具调用 / Agent 循环
import json

def call(i: int, name: str, args: dict) -> dict:  # 构造 OpenAI 格式的 tool_call
    return {"id": f"call_{i}", "type": "function",
            "function": {"name": name, "arguments": json.dumps(args, ensure_ascii=False)}}

class FakeLLM:
    """按脚本依次返回固定回复，代替真实大模型（不联网、输出确定）"""
    def __init__(self, script: list[dict]):
        self.script, self.calls = script, 0
    def chat(self, messages: list[dict]) -> dict:
        reply = self.script[self.calls]
        self.calls += 1
        return {"role": "assistant", "content": reply.get("content"), "tool_calls": reply.get("tool_calls")}

TOOLS = {
    "get_weather": lambda city: {"city": city, "weather": "小雨", "temp": 12},
    "list_events": lambda date: [{"time": "15:00", "title": "户外团建"}],
}
QUESTION = "明天下午的户外团建要不要改期？"

# 1. 普通 LLM 调用：一问一答，模型拿不到真实数据，只能凭感觉回答
llm = FakeLLM([{"content": "建议看看天气预报再决定。"}])
print("[普通调用]", llm.chat([{"role": "user", "content": QUESTION}])["content"], "| 调用次数", llm.calls)

# 2. 写死流程：开发者决定"先查天气，再总结"，步数固定为 2
llm = FakeLLM([{"tool_calls": [call(1, "get_weather", {"city": "武汉"})]},
               {"content": "明天小雨 12 度，建议改期。"}])
msgs = [{"role": "user", "content": QUESTION}]
first = llm.chat(msgs)
tc = first["tool_calls"][0]
result = TOOLS[tc["function"]["name"]](**json.loads(tc["function"]["arguments"]))
msgs += [first, {"role": "tool", "tool_call_id": tc["id"], "content": json.dumps(result, ensure_ascii=False)}]
print("[写死流程]", llm.chat(msgs)["content"], "| 调用次数", llm.calls)

# 3. Agent：循环由模型决定下一步，直到它不再调用工具（这里模型自己决定先查日程、再查天气）
def run_agent(llm: FakeLLM, question: str, max_steps: int = 5) -> str:
    msgs = [{"role": "user", "content": question}]
    for step in range(1, max_steps + 1):
        reply = llm.chat(msgs)
        msgs.append(reply)
        if not reply["tool_calls"]:  # 没有工具调用 = 模型认为可以交卷了
            return reply["content"]
        for tc in reply["tool_calls"]:
            name, args = tc["function"]["name"], json.loads(tc["function"]["arguments"])
            out = TOOLS[name](**args)
            print(f"  第 {step} 步 -> {name}({args}) = {out}")
            msgs.append({"role": "tool", "tool_call_id": tc["id"], "content": json.dumps(out, ensure_ascii=False)})
    return "达到步数上限"

llm = FakeLLM([{"tool_calls": [call(1, "list_events", {"date": "明天"})]},
               {"tool_calls": [call(2, "get_weather", {"city": "武汉"})]},
               {"content": "明天 15:00 有户外团建，但武汉小雨 12 度，建议改到室内或改期。"}])
print("[Agent]")
answer = run_agent(llm, QUESTION)
print("[Agent]", answer, "| 调用次数", llm.calls)
