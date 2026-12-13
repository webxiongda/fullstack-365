# 把 MCP 工具接进第 17 周手写的 Agent Loop：发现工具 -> 转成 OpenAI tools 格式 -> 模型选 -> call_tool 回填
import asyncio
import json
import logging
from contextlib import AsyncExitStack

from mcp import Client
from mcp.server.mcpserver import MCPServer

logging.disable(logging.CRITICAL)  # 只看业务输出
kb, calc = MCPServer("kb"), MCPServer("calc")


@kb.tool()
def search(query: str) -> str:
    """检索知识库"""
    return "YokeAgent 第 19 周学 MCP，共 5 节课" if "MCP" in query else "没有结果"


@calc.tool()
def add(a: int, b: int) -> int:
    """两数相加"""
    return a + b


class McpHub:  # 管理多个 MCP 连接；工具名加 server 前缀，避免两个 Server 都有 search 时撞名
    def __init__(self, servers: dict[str, MCPServer]) -> None:
        self.servers, self.stack, self.routes = servers, AsyncExitStack(), {}

    async def __aenter__(self) -> "McpHub":
        for prefix, srv in self.servers.items():
            self.routes[prefix] = await self.stack.enter_async_context(Client(srv))
        return self

    async def __aexit__(self, *exc: object) -> None:
        await self.stack.aclose()

    async def openai_tools(self) -> list[dict]:
        out = []
        for prefix, client in self.routes.items():
            for t in (await client.list_tools()).tools:  # MCP inputSchema 就是 JSON Schema，直接当 parameters
                out.append({"type": "function", "function": {
                    "name": f"{prefix}__{t.name}", "description": t.description, "parameters": t.input_schema}})
        return out

    async def call(self, full_name: str, args: dict) -> str:
        prefix, name = full_name.split("__", 1)
        r = await self.routes[prefix].call_tool(name, args)
        text = "\n".join(c.text for c in r.content if c.type == "text")
        return f"[工具错误] {text}" if r.is_error else text


def fake_llm(messages: list[dict], tools: list[dict]) -> dict:  # 假模型：按工具结果条数走剧本
    def call(i: int, name: str, args: dict) -> dict:
        return {"tool_calls": [{"id": f"c{i}", "name": name, "arguments": json.dumps(args, ensure_ascii=False)}]}
    script = [call(1, "kb__search", {"query": "MCP"}),
              call(2, "calc__add", {"a": 5, "b": "两"}),  # 参数类型错，看错误怎么回传
              call(3, "calc__add", {"a": 5, "b": 2}),
              {"content": "MCP 一共 5 节课，加上 2 天项目和复盘，第 19 周共 7 天。"}]
    return script[sum(m["role"] == "tool" for m in messages)]


async def run_agent(question: str) -> None:
    async with McpHub({"kb": kb, "calc": calc}) as hub:
        tools = await hub.openai_tools()
        print("可用工具:", [t["function"]["name"] for t in tools])
        messages = [{"role": "user", "content": question}]
        for step in range(1, 6):  # 步数上限，第 17 周讲过
            reply = fake_llm(messages, tools)
            if "content" in reply:
                print(f"step {step} 最终回答: {reply['content']}")
                return
            messages.append({"role": "assistant", "tool_calls": reply["tool_calls"]})
            for tc in reply["tool_calls"]:
                result = await hub.call(tc["name"], json.loads(tc["arguments"]))
                print(f"step {step} {tc['name']}({tc['arguments']}) -> {result.splitlines()[0][:80]}")
                messages.append({"role": "tool", "tool_call_id": tc["id"], "content": result})


asyncio.run(run_agent("第 19 周一共几天？"))
