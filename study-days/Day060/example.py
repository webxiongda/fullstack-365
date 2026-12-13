# Chat Completions 多轮对话：接口无状态，历史要自己每次带上（openai SDK + 本地假模型）
import json
import re

import httpx
from openai import OpenAI


def fake_llm(req: httpx.Request) -> httpx.Response:
    # 假模型：只看本次请求里的 messages，从历史里找"我叫 X"
    body = json.loads(req.content)
    msgs = body["messages"]
    names = [m.group(1) for x in msgs if x["role"] == "user" and (m := re.search(r"我叫(?!什么)(\w+)", x["content"]))]
    last = msgs[-1]["content"]
    if "我叫什么" in last:
        text = f"你叫{names[-1]}。" if names else "我不知道你叫什么，你还没告诉我。"
    else:
        text = "你好，记住了。"
    finish = "stop"
    if body.get("max_tokens") and len(text) > body["max_tokens"]:
        text, finish = text[: body["max_tokens"]], "length"  # 输出被 max_tokens 截断
    prompt_tokens = sum(len(x["content"]) for x in msgs)  # 假的计数：按字符数
    return httpx.Response(200, json={
        "id": f"chatcmpl-{len(msgs)}", "object": "chat.completion", "created": 0, "model": body["model"],
        "choices": [{"index": 0, "finish_reason": finish, "message": {"role": "assistant", "content": text}}],
        "usage": {"prompt_tokens": prompt_tokens, "completion_tokens": len(text),
                  "total_tokens": prompt_tokens + len(text)}})


client = OpenAI(api_key="sk-fake", base_url="http://fake.local/v1", max_retries=0,
                http_client=httpx.Client(transport=httpx.MockTransport(fake_llm)))


def chat(history: list[dict], user_text: str, **kw) -> str:
    history.append({"role": "user", "content": user_text})
    resp = client.chat.completions.create(model="fake-mini", messages=history, temperature=0, **kw)
    choice = resp.choices[0]
    history.append({"role": "assistant", "content": choice.message.content})  # 回答也要存进历史
    u = resp.usage
    print(f"[{len(history) - 1} 条入参] {choice.message.content} | finish={choice.finish_reason} "
          f"| tokens {u.prompt_tokens}+{u.completion_tokens}={u.total_tokens}")
    return choice.message.content


history = [{"role": "system", "content": "你是助手"}]
chat(history, "我叫polarBear")
chat(history, "我叫什么？")
print("历史角色:", [m["role"] for m in history])

print("--- 新开一个会话（不带历史）")
chat([{"role": "system", "content": "你是助手"}], "我叫什么？")

print("--- max_tokens 太小")
chat(history, "我叫什么？", max_tokens=4)
