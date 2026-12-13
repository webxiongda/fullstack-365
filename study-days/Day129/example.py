# 用 mcp==2.3.0 的 MCPServer（v1 叫 FastMCP）写一个知识库 Server：lifespan、Context、结构化输出、错误
import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass

from pydantic import BaseModel, Field

from mcp import Client
from mcp.server.mcpserver import Context, MCPServer
from mcp.server.mcpserver.exceptions import ToolError

logging.disable(logging.CRITICAL)  # 关掉 SDK 日志，只看业务输出


@dataclass
class KB:  # 假的知识库连接，真实项目里是数据库连接池 / 向量库客户端
    docs: dict[str, str]


@asynccontextmanager
async def lifespan(_: MCPServer) -> AsyncIterator[KB]:
    print("[server] 打开知识库连接")  # 对照 FastAPI 的 lifespan：启动时建连接
    yield KB({"d1": "MCP 用 JSON-RPC 通信", "d2": "MCP 支持 stdio 和 HTTP", "d3": "LangGraph 是状态图"})
    print("[server] 关闭知识库连接")


server = MCPServer("yoke-kb", instructions="YokeAgent 知识库，先 search 再 get", lifespan=lifespan)


class Hit(BaseModel):  # 返回 Pydantic 模型 -> 自动生成 outputSchema + structuredContent
    doc_id: str
    score: float


@server.tool()
async def search(query: str, ctx: Context, top_k: int = Field(default=2, ge=1, le=5)) -> list[Hit]:
    """按关键词检索知识库"""
    kb: KB = ctx.request_context.lifespan_context  # 拿到 lifespan 里 yield 的对象
    words = query.split()
    hits = []
    for i, (doc_id, text) in enumerate(sorted(kb.docs.items())):
        await ctx.report_progress(i + 1, len(kb.docs))  # 进度通知，长任务用
        score = sum(w in text for w in words) / len(words)
        if score > 0:
            hits.append(Hit(doc_id=doc_id, score=round(score, 2)))
    return sorted(hits, key=lambda h: -h.score)[:top_k]


@server.tool()
def get_doc(doc_id: str, ctx: Context) -> str:
    """读取文档全文"""
    kb: KB = ctx.request_context.lifespan_context
    if doc_id not in kb.docs:
        raise ToolError(f"文档 {doc_id} 不存在，请先调用 search")  # 预期内的错误：原文回给模型
    return kb.docs[doc_id]


async def on_progress(progress: float, total: float | None, message: str | None) -> None:
    print(f"  进度 {progress:.0f}/{total:.0f}")


async def main() -> None:
    async with Client(server) as c:  # 像 FastAPI 的 TestClient：进程内连 Server 写测试
        print("instructions:", c.instructions)
        tool = next(t for t in (await c.list_tools()).tools if t.name == "search")
        print("top_k schema:", tool.input_schema["properties"]["top_k"])
        r = await c.call_tool("search", {"query": "MCP 通信"}, progress_callback=on_progress)
        print("search ->", r.structured_content)
        r = await c.call_tool("get_doc", {"doc_id": "d9"})
        print("get_doc d9 -> is_error =", r.is_error, "|", r.content[0].text)
        r = await c.call_tool("search", {"query": "MCP", "top_k": 9})
        print("top_k=9 -> is_error =", r.is_error, "|", r.content[0].text.splitlines()[2].strip())


asyncio.run(main())
