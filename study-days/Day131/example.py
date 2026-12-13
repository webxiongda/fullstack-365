# 同一个 MCPServer，两种传输：stdio（本地子进程）和 Streamable HTTP（远程 + Bearer 鉴权），以 mcp==2.3.0 为准
import asyncio, logging, os, socket, sys, threading, time

import httpx2  # mcp 2.x 自带的 HTTP 客户端（httpx 的分支）
import uvicorn
from mcp import Client, StdioServerParameters
from mcp.client.streamable_http import streamable_http_client
from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.auth.provider import AccessToken
from mcp.server.auth.settings import AuthSettings
from mcp.server.mcpserver import MCPServer

logging.disable(logging.CRITICAL)
# 演示用的假 token 表；真实项目里是 JWT 校验或 OAuth introspection（第 7 周学过 JWT）
TOKENS = {"tk-alice": AccessToken(token="tk-alice", client_id="yoke", scopes=["kb:read"], subject="alice"),
          "tk-bob": AccessToken(token="tk-bob", client_id="yoke", scopes=["chat"], subject="bob")}


class DemoVerifier:  # 实现 TokenVerifier 协议：只有一个 verify_token 方法
    async def verify_token(self, token: str) -> AccessToken | None:
        return TOKENS.get(token)


def build(auth_url: str | None = None) -> MCPServer:
    auth = AuthSettings(issuer_url="https://auth.example.com", resource_server_url=auth_url,
                        required_scopes=["kb:read"], validate_token_resource=False) if auth_url else None
    srv = MCPServer("kb", token_verifier=DemoVerifier() if auth else None, auth=auth)

    @srv.tool()
    def whoami() -> str:
        """返回调用者身份"""
        token = get_access_token()  # HTTP 模式下由鉴权中间件放进上下文
        return f"user={token.subject} scopes={token.scopes}" if token else f"stdio, KB_KEY={os.environ.get('KB_KEY')}"
    return srv


async def demo_stdio() -> None:
    # Host 拉起子进程；密钥通过 env 传给本地 Server（stdio 没有 HTTP 头，靠进程环境）
    params = StdioServerParameters(command=sys.executable, args=[__file__, "serve"], env={"KB_KEY": "local-demo"})
    async with Client(params) as c:
        print("[stdio] 协议版本", c.protocol_version, "|", (await c.call_tool("whoami", {})).content[0].text)


async def demo_http(url: str) -> None:
    async with httpx2.AsyncClient(trust_env=False) as h:  # trust_env=False：不走系统代理
        for name, tok in [("无 token", None), ("bob(缺 kb:read)", "tk-bob")]:
            headers = {"Accept": "application/json, text/event-stream"} | ({"Authorization": f"Bearer {tok}"} if tok else {})
            r = await h.post(url, json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"}, headers=headers)
            print(f"[http] {name:<15} -> {r.status_code} {r.json()['error']}")
    async with httpx2.AsyncClient(trust_env=False, headers={"Authorization": "Bearer tk-alice"}) as h:
        async with Client(streamable_http_client(url, http_client=h)) as c:
            print("[http] alice           ->", (await c.call_tool("whoami", {})).content[0].text)


def main() -> None:
    asyncio.run(demo_stdio())
    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))  # 随机端口，避免冲突
    url = f"http://127.0.0.1:{sock.getsockname()[1]}/mcp"
    app = build(url).streamable_http_app(stateless_http=True, json_response=True)
    web = uvicorn.Server(uvicorn.Config(app, log_level="critical"))
    th = threading.Thread(target=web.run, kwargs={"sockets": [sock]}, daemon=True)
    th.start()
    while not web.started:
        time.sleep(0.05)
    asyncio.run(demo_http(url))
    web.should_exit = True
    th.join()


if __name__ == "__main__":
    build().run("stdio") if sys.argv[1:] == ["serve"] else main()
