# Tool Calling 完整调用链：模型说"要调哪个工具" → 我们执行 → 结果作为 tool 消息交回 → 模型给最终回答
import json

import httpx
from openai import OpenAI

RUNS = {"run_42": {"status": "failed", "step": 3, "error": "工具 search 超时"}}


def get_run_status(run_id: str) -> dict:  # 真正干活的是我们自己的代码，模型只负责"点菜"
    return RUNS.get(run_id, {"error": f"找不到 {run_id}"})


TOOLS = [{"type": "function", "function": {
    "name": "get_run_status", "description": "查询 YokeAgent 某次运行的状态",
    "parameters": {"type": "object", "properties": {"run_id": {"type": "string"}},
                   "required": ["run_id"], "additionalProperties": False}}}]


def fake_llm(req: httpx.Request) -> httpx.Response:
    body = json.loads(req.content)
    msgs = body["messages"]
    print(f"  -> 模型收到 {len(msgs)} 条消息: {[m['role'] for m in msgs]}，工具 {[t['function']['name'] for t in body.get('tools', [])]}")
    if msgs[-1]["role"] == "tool":  # 第二轮：看到工具结果，组织成自然语言
        r = json.loads(msgs[-1]["content"])
        msg, finish = {"role": "assistant", "content": f"run_42 在第 {r['step']} 步失败，原因：{r['error']}。"}, "stop"
    else:  # 第一轮：决定调用工具，arguments 是 JSON 字符串
        call = {"id": "call_1", "type": "function",
                "function": {"name": "get_run_status", "arguments": json.dumps({"run_id": "run_42"})}}
        msg, finish = {"role": "assistant", "content": None, "tool_calls": [call]}, "tool_calls"
    return httpx.Response(200, json={"id": "x", "object": "chat.completion", "created": 0, "model": body["model"],
                                     "choices": [{"index": 0, "finish_reason": finish, "message": msg}]})


client = OpenAI(api_key="sk-fake", base_url="http://fake.local/v1", max_retries=0,
                http_client=httpx.Client(transport=httpx.MockTransport(fake_llm)))
REGISTRY = {"get_run_status": get_run_status}
messages: list[dict] = [{"role": "user", "content": "run_42 为什么失败了？"}]

for round_no in range(1, 5):  # 设上限，防止模型一直要调工具
    print(f"第 {round_no} 轮请求")
    resp = client.chat.completions.create(model="fake", messages=messages, tools=TOOLS)
    choice = resp.choices[0]
    print(f"  <- finish_reason={choice.finish_reason}")
    if choice.finish_reason != "tool_calls":
        print("最终回答:", choice.message.content)
        break
    calls = choice.message.tool_calls
    # 先把"模型要调工具"这条 assistant 消息原样放回历史，否则下一轮 tool 消息对不上
    messages.append({"role": "assistant", "content": None, "tool_calls": [c.model_dump() for c in calls]})
    for c in calls:
        args = json.loads(c.function.arguments)  # 参数是字符串，要自己解析（下一课会校验）
        result = REGISTRY[c.function.name](**args)
        print(f"  执行 {c.function.name}({args}) -> {result}")
        messages.append({"role": "tool", "tool_call_id": c.id, "content": json.dumps(result, ensure_ascii=False)})
