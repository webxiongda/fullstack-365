# 并行工具调用 + 错误回传：一次返回多个 tool_calls，并发执行；失败不抛给用户，而是作为结果交回模型
import asyncio
import json

done_order: list[str] = []


async def get_run(run_id: str) -> dict:
    if run_id not in {"run_1", "run_2"}:
        await asyncio.sleep(0.1)
        raise ValueError(f"找不到 {run_id}，可用的有 run_1、run_2")
    await asyncio.sleep(0.15)
    return {"run_id": run_id, "status": "succeeded"}


async def divide(a: float, b: float) -> dict:
    await asyncio.sleep(0.05)
    return {"value": a / b}


async def search_docs(q: str) -> dict:
    await asyncio.sleep(2)  # 模拟一个卡住的工具
    return {"hits": []}


TOOLS = {"get_run": get_run, "divide": divide, "search_docs": search_docs}


async def run_one(call: dict, timeout: float = 0.8) -> dict:
    name, args = call["name"], json.loads(call["arguments"])
    try:
        result = await asyncio.wait_for(TOOLS[name](**args), timeout)
        content = {"ok": True, **result}
    except TimeoutError:
        content = {"ok": False, "error": f"{name} 超过 {timeout}s 未返回", "retryable": True}
    except Exception as e:  # 工具异常转成结构化错误，让模型自己决定怎么办
        content = {"ok": False, "error": f"{type(e).__name__}: {e}", "retryable": False}
    done_order.append(call["id"])
    return {"role": "tool", "tool_call_id": call["id"], "content": json.dumps(content, ensure_ascii=False)}


def fake_llm(messages: list[dict]) -> list[dict]:
    # 假模型：第一轮并行要 4 个工具；看到"找不到 run_9"后改参数重试；最后不再调工具
    tool_msgs = [m for m in messages if m["role"] == "tool"]
    if not tool_msgs:
        return [{"id": "c1", "name": "get_run", "arguments": '{"run_id": "run_1"}'},
                {"id": "c2", "name": "get_run", "arguments": '{"run_id": "run_9"}'},
                {"id": "c3", "name": "divide", "arguments": '{"a": 1, "b": 0}'},
                {"id": "c4", "name": "search_docs", "arguments": '{"q": "重试策略"}'}]
    if any("找不到 run_9" in m["content"] for m in tool_msgs) and len(tool_msgs) == 4:
        return [{"id": "c5", "name": "get_run", "arguments": '{"run_id": "run_2"}'}]
    return []


async def main() -> None:
    messages: list[dict] = [{"role": "user", "content": "看看我的运行情况"}]
    for round_no in range(1, 4):
        calls = fake_llm(messages)
        if not calls:
            print(f"第 {round_no} 轮：模型不再调用工具，给出最终回答")
            break
        messages.append({"role": "assistant", "tool_calls": calls})
        done_order.clear()
        results = await asyncio.gather(*(run_one(c) for c in calls))  # 结果顺序 = 调用顺序
        print(f"第 {round_no} 轮：{len(calls)} 个工具并发执行，完成顺序 {done_order}")
        for r in results:
            print(f"  {r['tool_call_id']} -> {r['content']}")
        messages.extend(results)  # 每个 tool_call_id 都必须有对应的 tool 消息，失败的也要
    print("消息角色:", [m["role"] for m in messages])


asyncio.run(main())
