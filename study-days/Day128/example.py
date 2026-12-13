# MCP 三种能力：Tools（模型决定调）、Resources（应用决定读）、Prompts（用户决定用）
# 以 mcp==2.3.0 为准：Client(server) 直接在进程内连接，适合演示和写测试
import asyncio
import json

from mcp import Client
from mcp.server.mcpserver import MCPServer
from mcp.types import ToolAnnotations

server = MCPServer("yoke-kb")
DOCS = {"d1": "MCP 用 JSON-RPC 2.0 通信", "d2": "Resource 是只读的上下文数据"}


# Tool：有副作用或需要计算的动作，模型在 Agent Loop 里自己决定调不调
@server.tool(annotations=ToolAnnotations(read_only_hint=True))
def search_docs(query: str) -> list[str]:
    """按关键词检索知识库，返回文档 id"""
    return [k for k, v in sorted(DOCS.items()) if query in v]


@server.tool(annotations=ToolAnnotations(destructive_hint=True))
def delete_doc(doc_id: str) -> str:
    """删除一篇文档（危险操作）"""
    DOCS.pop(doc_id, None)
    return f"deleted {doc_id}"


# Resource：用 URI 标识的只读数据，由 Host 决定什么时候读、放进上下文
@server.resource("kb://stats", mime_type="application/json")
def stats() -> dict[str, int]:
    return {"docs": len(DOCS)}


@server.resource("kb://docs/{doc_id}")  # 带参数的 URI 是资源模板
def read_doc(doc_id: str) -> str:
    return DOCS.get(doc_id, "not found")


# Prompt：预制的提示词模板，通常做成斜杠命令给用户点
@server.prompt()
def summarize(doc_id: str) -> str:
    """总结一篇文档"""
    return f"请用 3 句话总结文档 {doc_id}，并标出引用。"


async def main() -> None:
    async with Client(server) as c:
        for t in (await c.list_tools()).tools:
            a = t.annotations
            print(f"tool  {t.name:<12} 只读={a.read_only_hint} 危险={a.destructive_hint}")
        for r in (await c.list_resources()).resources:
            print(f"res   {r.uri}  ({r.mime_type})")
        for rt in (await c.list_resource_templates()).resource_templates:
            print(f"tmpl  {rt.uri_template}")
        for p in (await c.list_prompts()).prompts:
            print(f"prompt {p.name} 参数={[a.name for a in p.arguments]}")

        print("---- 使用 ----")
        hit = await c.call_tool("search_docs", {"query": "JSON-RPC"})
        print("call_tool   ->", hit.structured_content)
        doc = await c.read_resource("kb://docs/d1")
        print("read d1     ->", doc.contents[0].text)
        st = await c.read_resource("kb://stats")
        print("read stats  ->", json.loads(st.contents[0].text))  # dict 会被序列化成 JSON 文本
        p = await c.get_prompt("summarize", {"doc_id": "d2"})
        print("get_prompt  ->", p.messages[0].role, p.messages[0].content.text)


asyncio.run(main())
