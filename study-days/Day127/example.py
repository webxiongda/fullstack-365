# 不用 SDK 的 Client，自己当 Host：起一个 MCP Server 子进程，用 stdio 手发 JSON-RPC，看清协议长什么样
# 以 mcp==2.3.0 为准；Server 端用 SDK 的 MCPServer（v1 叫 FastMCP）
import json
import subprocess
import sys

from mcp.server.mcpserver import MCPServer

server = MCPServer("yoke-kb", version="0.1.0")


@server.tool()
def search_docs(query: str, top_k: int = 2) -> list[str]:
    """在 YokeAgent 知识库里检索文档标题"""
    docs = ["MCP 协议入门", "MCP 传输方式", "Agent Loop 设计"]
    return [d for d in docs if query.lower() in d.lower()][:top_k]


def short(obj: dict) -> str:
    # 一行 JSON，超过 110 个字符截断，方便看结构
    text = json.dumps(obj, ensure_ascii=False)
    return text if len(text) <= 110 else text[:110] + " ..."


def host() -> None:
    # Host 负责拉起 Server 进程：stdin 发请求，stdout 收响应，一行一条 JSON
    proc = subprocess.Popen(
        [sys.executable, __file__, "serve"],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True,
    )

    def send(msg: dict) -> dict | None:
        print("→", short(msg))
        proc.stdin.write(json.dumps(msg) + "\n")
        proc.stdin.flush()
        if "id" not in msg:  # 通知（notification）没有 id，不等回复
            return None
        resp = json.loads(proc.stdout.readline())
        print("←", short(resp))
        return resp

    # 1. 握手：协商协议版本和能力
    init = send({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {
        "protocolVersion": "2025-11-25", "capabilities": {},
        "clientInfo": {"name": "yoke-host", "version": "0.1"}}})
    r = init["result"]
    print("   协商版本:", r["protocolVersion"], "| 服务端:", r["serverInfo"]["name"], "| 能力:", sorted(r["capabilities"]))
    send({"jsonrpc": "2.0", "method": "notifications/initialized"})
    # 2. 发现工具
    tools = send({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
    t0 = tools["result"]["tools"][0]
    print("   工具:", t0["name"], "| 必填参数:", t0["inputSchema"]["required"])
    # 3. 调用工具
    call = send({"jsonrpc": "2.0", "id": 3, "method": "tools/call",
                 "params": {"name": "search_docs", "arguments": {"query": "mcp"}}})
    print("   isError:", call["result"]["isError"], "| structuredContent:", call["result"]["structuredContent"])
    # 4. 调一个不存在的方法：协议层错误
    send({"jsonrpc": "2.0", "id": 4, "method": "tools/run"})
    proc.stdin.close()
    proc.wait()
    print("Server 退出码:", proc.returncode)


if __name__ == "__main__":
    if sys.argv[1:] == ["serve"]:
        server.run("stdio")  # 子进程：从 stdin 读请求，往 stdout 写响应
    else:
        host()
