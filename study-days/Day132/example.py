# M19：知识库做成 MCP Server（2 个 tool + 1 个 resource），Agent 按配置文件连接多个 Server
# 第三方 Server 只改配置、不改 Agent 代码；以 mcp==2.3.0 为准，全部走 stdio 子进程
import asyncio, json, logging, sys
from contextlib import AsyncExitStack

from mcp import Client, StdioServerParameters
from mcp.server.mcpserver import MCPServer

logging.disable(logging.CRITICAL)
DOCS = {"d1": "退款 7 天内原路返回", "d2": "发票在订单详情页申请"}


def kb_server() -> MCPServer:  # 我们自己的知识库 Server
    srv = MCPServer("yoke-kb")

    @srv.tool()
    def search(query: str) -> list[str]:
        """检索知识库，返回文档 id"""
        return [k for k, v in sorted(DOCS.items()) if query in v]

    @srv.tool()
    def get_doc(doc_id: str) -> str:
        """读取文档全文"""
        return DOCS[doc_id]

    @srv.resource("kb://stats")
    def stats() -> str:
        return f"docs={len(DOCS)}"
    return srv


def clock_server() -> MCPServer:  # 假装是社区下载的第三方 Server
    srv = MCPServer("third-party-clock")

    @srv.tool()
    def today() -> str:
        """返回今天日期（演示用固定值）"""
        return "2027-04-26"
    return srv


async def run(config: dict, question: str) -> None:
    async with AsyncExitStack() as stack:
        clients: dict[str, Client] = {}
        for name, cfg in sorted(config["mcpServers"].items()):  # 和 Claude Desktop / Cursor 的配置格式一样
            params = StdioServerParameters(command=cfg["command"], args=cfg["args"])
            clients[name] = await stack.enter_async_context(Client(params))
        tools = {f"{n}__{t.name}": (n, t.name) for n, c in clients.items() for t in (await c.list_tools()).tools}
        print("工具:", sorted(tools))
        stats = await clients["kb"].read_resource("kb://stats")  # resource 由 Agent（Host）主动读，放进上下文
        print("上下文 resource:", stats.contents[0].text)
        # 假模型：有日期工具就先查日期，再检索、读文档
        plan = [("kb__search", {"query": "退款"}), ("kb__get_doc", {"doc_id": "d1"})]
        if "clock__today" in tools:
            plan.insert(0, ("clock__today", {}))
        for full, args in plan:
            server, tool = tools[full]
            r = await clients[server].call_tool(tool, args)
            print(f"  {full}({json.dumps(args, ensure_ascii=False)}) -> {r.content[0].text if r.content else '[]'}")
        print(f"回答「{question}」: 退款 7 天内原路返回")


def cfg(*names: str) -> dict:
    return {"mcpServers": {n: {"command": sys.executable, "args": [__file__, n]} for n in names}}


if __name__ == "__main__":
    if len(sys.argv) == 2:  # 子进程模式：python day132_m19.py kb|clock
        {"kb": kb_server, "clock": clock_server}[sys.argv[1]]().run("stdio")
    else:
        print("== 只接自己的知识库 ==")
        asyncio.run(run(cfg("kb"), "怎么退款"))
        print("== 配置里加一个第三方 Server，Agent 代码不动 ==")
        asyncio.run(run(cfg("kb", "clock"), "怎么退款"))
