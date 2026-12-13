# Day 131 · 传输方式与鉴权：stdio / Streamable HTTP

> 第 19 周 · MCP ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-23（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 stdio 和 Streamable HTTP 两种传输的区别和选型，知道远程 MCP Server 的 OAuth 鉴权流程，并能用 Bearer token 和 scope 保护 Server

**为什么值得学**：本地开发用 stdio，YokeAgent 平台化后知识库 Server 要部署成多租户的远程服务；"MCP 远程 Server 怎么鉴权"是区分做过 Demo 和做过平台的问题

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. stdio 和 Streamable HTTP 怎么选？
2. 远程 MCP Server 的鉴权流程？
3. MCP Server 能把用户 token 转发给下游 API 吗？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| stdio 传输 | Host 把 Server 当子进程启动，通过 stdin / stdout 一行一条 JSON 通信 |
| Streamable HTTP | Server 提供一个 HTTP 端点（如 /mcp），客户端 POST 请求，服务端回 JSON 或 SSE 流 |
| Mcp-Session-Id | 有状态模式下服务端分配的会话 id，放在响应头里，后续请求要带上 |
| Resource Server 资源服务器 | OAuth 里"只校验 token、不发 token"的一方；远程 MCP Server 就是这个角色 |
| Protected Resource Metadata | Server 公开的一份 JSON，告诉客户端"去哪个授权服务器拿 token"（RFC 9728） |
| scope | token 允许做的事，比如 `kb:read`；token 有效但 scope 不够返回 403 |

**结论**：stdio 是本地子进程、一对一、凭据走环境变量，简单可靠，适合本地工具；Streamable HTTP 是一个 HTTP 端点，可以远程部署、多客户端共享，鉴权用 OAuth 2.1 的 Bearer token。前端类比：stdio 像 Node 的 child_process 管道通信，Streamable HTTP 像普通的 REST 接口，需要时把响应升级成 SSE 流（第 9 周学过 SSE）。

**1. 两种传输对比**

|  | stdio | Streamable HTTP |
| --- | --- | --- |
| 部署 | 和 Host 在同一台机器，Host 负责启停 | 独立服务，可以部署在服务器上 |
| 连接 | 一个 Host 进程对应一个 Server 进程 | 多个客户端共享一个服务 |
| 消息 | 一行一条 JSON-RPC，stdout 只能写协议消息 | POST /mcp，响应是 JSON 或 SSE 流 |
| 鉴权 | 不走 OAuth，凭据通过环境变量传 | OAuth 2.1 Bearer token + scope |
| 适合 | 文件系统、git、本地数据库这类本地工具 | 团队共享的知识库、SaaS 服务、多租户平台 |

**2. stdio 的细节**

- Host 用 `StdioServerParameters(command, args, env)` 启动子进程。关闭时先关 stdin 等 Server 自己退出，超时再发 SIGTERM，最后 SIGKILL。
- **环境变量隔离**：以 2.3.0 源码为准，子进程只继承 HOME、LOGNAME、PATH、SHELL、TERM、USER 这几个变量（Windows 是另一组），再合并你显式传入的 env。所以父进程里的 OPENAI_API_KEY 不会泄露给第三方 Server，需要什么凭据就显式传什么。
- 日志写 stderr。今天代码里 Server 读到的 `KB_KEY=local-demo` 就是通过 env 传进去的。

**3. Streamable HTTP 的细节**

- 2025-03-26 版规范引入，替代早期的"HTTP + SSE 双端点"方案。只有一个端点：客户端 POST JSON-RPC 消息，请求头 `Accept` 同时声明 `application/json` 和 `text/event-stream`。
- 服务端可以直接回 JSON，也可以回 SSE 流（中途推进度和日志，最后推结果）。今天用 `json_response=True`，回的是普通 JSON。
- **有状态**模式：服务端在响应头给出 `Mcp-Session-Id`，客户端后续请求带上，GET 可以打开服务端推送流，DELETE 结束会话。**无状态**模式（`stateless_http=True`）：每个请求独立，可以放在负载均衡后面水平扩展，YokeAgent 平台部署优先用这种。
- 安全：本地服务只绑 127.0.0.1；服务端要校验 Origin 头，防止 DNS rebinding 攻击（SDK 有 `transport_security` 配置）。经过 Nginx 时按第 8 周的做法关掉 proxy_buffering，调大超时。

**4. 远程 Server 的鉴权流程（2025-06-18 版规范起）**

```
① 客户端不带 token 请求  → 401
   WWW-Authenticate: Bearer error="invalid_token",
       resource_metadata="https://kb.example.com/.well-known/oauth-protected-resource/mcp"
② 客户端读这份元数据，找到 authorization_servers（授权服务器地址）
③ 走 OAuth 授权码 + PKCE 流程，请求时带 resource 参数（RFC 8707），拿到只对这个 Server 有效的 access token
④ 之后每个请求带 Authorization: Bearer token；Server 校验签名、过期时间、audience 和 scope
⑤ token 有效但 scope 不够 → 403 insufficient_scope
```

今天的代码把第 ③ 步换成了一张假 token 表，其余和真实流程一致：无 token 得到 401，bob 的 token 只有 `chat` 权限得到 403，alice 调用成功，并且工具里用 `get_access_token()` 拿到了调用者身份。

**5. SDK 写法（以 2.3.0 为准）**

```
server = MCPServer("kb", token_verifier=MyVerifier(),        # 实现 verify_token(token) -> AccessToken | None
    auth=AuthSettings(issuer_url="https://auth.example.com",
                      resource_server_url="https://kb.example.com/mcp",
                      required_scopes=["kb:read"],
                      validate_token_resource=True))          # 2.3.0 不设会警告，3.0 将默认为 True
app = server.streamable_http_app(stateless_http=True)          # 交给 uvicorn 运行
```

- `verify_token` 里做第 7 周学的 JWT 校验，或调用授权服务器的 introspection 接口。
- 多租户：tenant_id 从 token 的 claims 里取，工具里按它过滤数据，绝不信任参数里传的租户。
- **禁止 token 透传**：规范明确要求 Server 不能把收到的 token 原样转发给下游 API。Server 调 GitHub 要用自己为下游申请的凭据。

**6. YokeAgent 怎么选**：开发期知识库 Server 用 stdio，调试方便；平台上部署为无状态 Streamable HTTP 服务，挂在 Nginx 后面，token 里带 tenant_id 和 scope。用户自己配置的本地工具（文件系统、git）继续用 stdio。

**面试这样答：**MCP 有两种标准传输：stdio 由 Host 启动子进程，一行一条 JSON-RPC，适合本地工具，凭据通过环境变量传，SDK 默认只继承少量安全的环境变量；Streamable HTTP 是一个端点，POST 请求、响应可以是 JSON 或 SSE 流，支持有状态会话和无状态模式，适合远程和多租户。远程 Server 按 OAuth 2.1 做资源服务器：没 token 返回 401，并在 WWW-Authenticate 里给出受保护资源元数据，客户端据此找到授权服务器拿 token；Server 校验签名、过期、audience 和 scope，scope 不够返回 403。另外要校验 Origin，并且不能把用户 token 透传给下游。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day131_transports.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 131        # 打开这一天
node study-days/day.js 131 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with mcp==2.3.0 python day131_transports.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 19 | `class DemoVerifier` |
| 20 | `def verify_token()` |
| 24 | `def build()` |
| 30 | `def whoami()` |
| 37 | `def demo_stdio()` |
| 44 | `def demo_http()` |
| 55 | `def main()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 同一个 MCPServer，两种传输：stdio（本地子进程）和 Streamable HTTP（远程 + Bearer 鉴权），以 mcp==2.3.0 为准
import asyncio, logging, os, socket, sys, threading, time
```

#### 第 2 段 · 原文件第 4～11 行

```python
import httpx2  # mcp 2.x 自带的 HTTP 客户端（httpx 的分支）
import uvicorn
from mcp import Client, StdioServerParameters
from mcp.client.streamable_http import streamable_http_client
from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.auth.provider import AccessToken
from mcp.server.auth.settings import AuthSettings
from mcp.server.mcpserver import MCPServer
```

#### 第 3 段 · 原文件第 13～16 行

```python
logging.disable(logging.CRITICAL)
# 演示用的假 token 表；真实项目里是 JWT 校验或 OAuth introspection（第 7 周学过 JWT）
TOKENS = {"tk-alice": AccessToken(token="tk-alice", client_id="yoke", scopes=["kb:read"], subject="alice"),
          "tk-bob": AccessToken(token="tk-bob", client_id="yoke", scopes=["chat"], subject="bob")}
```

#### 第 4 段 · 原文件第 19～21 行

```python
class DemoVerifier:  # 实现 TokenVerifier 协议：只有一个 verify_token 方法
    async def verify_token(self, token: str) -> AccessToken | None:
        return TOKENS.get(token)
```

#### 第 5 段 · 原文件第 24～27 行

```python
def build(auth_url: str | None = None) -> MCPServer:
    auth = AuthSettings(issuer_url="https://auth.example.com", resource_server_url=auth_url,
                        required_scopes=["kb:read"], validate_token_resource=False) if auth_url else None
    srv = MCPServer("kb", token_verifier=DemoVerifier() if auth else None, auth=auth)
```

#### 第 6 段 · 原文件第 29～34 行

```python
    @srv.tool()
    def whoami() -> str:
        """返回调用者身份"""
        token = get_access_token()  # HTTP 模式下由鉴权中间件放进上下文
        return f"user={token.subject} scopes={token.scopes}" if token else f"stdio, KB_KEY={os.environ.get('KB_KEY')}"
    return srv
```

#### 第 7 段 · 原文件第 37～41 行

```python
async def demo_stdio() -> None:
    # Host 拉起子进程；密钥通过 env 传给本地 Server（stdio 没有 HTTP 头，靠进程环境）
    params = StdioServerParameters(command=sys.executable, args=[__file__, "serve"], env={"KB_KEY": "local-demo"})
    async with Client(params) as c:
        print("[stdio] 协议版本", c.protocol_version, "|", (await c.call_tool("whoami", {})).content[0].text)
```

#### 第 8 段 · 原文件第 44～52 行

```python
async def demo_http(url: str) -> None:
    async with httpx2.AsyncClient(trust_env=False) as h:  # trust_env=False：不走系统代理
        for name, tok in [("无 token", None), ("bob(缺 kb:read)", "tk-bob")]:
            headers = {"Accept": "application/json, text/event-stream"} | ({"Authorization": f"Bearer {tok}"} if tok else {})
            r = await h.post(url, json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"}, headers=headers)
            print(f"[http] {name:<15} -> {r.status_code} {r.json()['error']}")
    async with httpx2.AsyncClient(trust_env=False, headers={"Authorization": "Bearer tk-alice"}) as h:
        async with Client(streamable_http_client(url, http_client=h)) as c:
            print("[http] alice           ->", (await c.call_tool("whoami", {})).content[0].text)
```

#### 第 9 段 · 原文件第 55～68 行

```python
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
```

#### 第 10 段 · 原文件第 71～72 行

```python
if __name__ == "__main__":
    build().run("stdio") if sys.argv[1:] == ["serve"] else main()
```

### 参考输出（你的程序最后应该打印出这些）

```text
[stdio] 协议版本 2026-07-28 | stdio, KB_KEY=local-demo
[http] 无 token         -> 401 invalid_token
[http] bob(缺 kb:read)  -> 403 insufficient_scope
[http] alice           -> user=alice scopes=['kb:read']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码：bob 的 token 有效，但 scopes=["chat"]
# Server 要求 required_scopes=["kb:read"]，请求结果是？
```

- A. 401 invalid_token
- B. 403 insufficient_scope
- C. 200，正常返回工具列表

<details><summary>答案与解析</summary>

**正确答案：B**。token 本身有效所以不是 401；权限范围不够，返回 403 insufficient_scope。

</details>

### 2. 看代码，猜输出

```python
StdioServerParameters(command=..., env={"KB_KEY": "x"})
# 子进程能读到父进程里的 OPENAI_API_KEY 吗？
```

- A. 能，子进程继承全部环境变量
- B. 不能，SDK 只继承 HOME、PATH 等少数变量，再合并显式传入的 env
- C. 只有 Windows 上不能

<details><summary>答案与解析</summary>

**正确答案：B**。以 2.3.0 源码为准，默认环境只包含少量安全变量，防止把密钥泄露给第三方 Server。

</details>

### 3. 先作答

知识库 Server 要部署 3 个实例放在负载均衡后面，最省事的是？

- A. stdio 传输
- B. Streamable HTTP 的无状态模式 stateless_http=True
- C. 有状态模式，并且不做会话粘滞

<details><summary>答案与解析</summary>

**正确答案：B**。无状态模式每个请求独立，任何实例都能处理；有状态模式需要会话粘滞或共享会话存储。

</details>

### 4. 先作答

MCP Server 收到用户的 Bearer token 后，要调用 GitHub API，可以直接把这个 token 转发给 GitHub 吗？

- A. 可以，省得再申请
- B. 不可以，规范禁止 token 透传，要用 Server 自己为下游申请的凭据
- C. 只要 HTTPS 就可以

<details><summary>答案与解析</summary>

**正确答案：B**。透传会让 token 的受众边界失效，也绕过了下游的审计和权限控制。

</details>

### 5. 先作答

第 127 天手写 initialize 协商出 2025-11-25，今天用 SDK 的 Client 连 stdio Server 协商出 2026-07-28，原因是？

- A. Server 升级了
- B. Client 默认 mode="auto"，先用 server/discover 探测新版本，对方支持就直接用
- C. 随机选的

<details><summary>答案与解析</summary>

**正确答案：B**。手写报文时我们自己指定了握手版本；SDK Client 会先尝试 2026-07-28，不支持才退回 initialize。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. stdio 和 Streamable HTTP 怎么选？</summary>

本地工具、Host 负责启停用 stdio，凭据走环境变量；远程共享、多租户用 Streamable HTTP，鉴权用 OAuth Bearer token，部署优先无状态模式。

</details>

<details><summary>2. 远程 MCP Server 的鉴权流程？</summary>

无 token 返回 401，WWW-Authenticate 里给出受保护资源元数据；客户端找到授权服务器走 OAuth + PKCE 拿 token；Server 校验签名、过期、audience、scope，scope 不够返回 403。

</details>

<details><summary>3. MCP Server 能把用户 token 转发给下游 API 吗？</summary>

不能。规范禁止 token 透传，Server 调下游要用自己申请的凭据。

</details>

## 动手任务

改今天的代码：① 在 `TOKENS` 里加一个带 `claims={"tenant": "t2"}` 的 token，让 `whoami` 返回租户；② 再加一个工具 `search(query)`，只返回 token 里那个租户的文档，用 alice（t1）和新 token（t2）各调一次，证明数据隔离；③ 写一段 100 字以内的说明：为什么 tenant 必须从 token 里取，不能作为工具参数。交付：代码 + 输出 + 说明。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 MCP 的传输方式和鉴权：stdio、Streamable HTTP（有状态 / 无状态）、OAuth 2.1 资源服务器、401 / 403、scope、token 透传。请你出一道场景题："公司要把知识库 MCP Server 部署给 20 个租户使用，Agent 跑在 Worker 集群里"，让我设计传输方式、鉴权和租户隔离方案。你通过追问来检验我的方案（比如 token 过期怎么办、Worker 怎么拿 token、Nginx 要注意什么），每次一个问题，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 131 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day130](../Day130/README.md) ｜ [总目录](../INDEX.md) ｜ [Day132 →](../Day132/README.md)
