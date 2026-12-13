# Day 127 · MCP 协议：Host / Client / Server

> 第 19 周 · MCP ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-19（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 MCP 解决什么问题、Host / Client / Server 各自的职责，能看懂一次握手、发现工具、调用工具的 JSON-RPC 报文

**为什么值得学**：MCP 是 Agent 接工具的事实标准，面试必问"MCP 和 Function Calling 是什么关系"；YokeAgent 的工具层从这周起既能用第 18 周的 Tool Registry，也能接任何 MCP Server

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. MCP 的 Host、Client、Server 分别是什么？
2. MCP 和 Function Calling 是什么关系？
3. MCP 的协议错误和工具错误怎么区分？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| MCP | Model Context Protocol，让 AI 应用用统一方式接入工具和数据的开放协议 |
| Host 宿主 | 用户直接使用的 AI 应用，比如 Claude Desktop、Cursor，以及我们的 YokeAgent |
| Client 客户端 | Host 内部的连接器，**一个 Client 只连一个 Server**，负责握手和收发消息 |
| Server 服务端 | 把工具、资源、提示词按 MCP 格式暴露出来的程序，可以是本地子进程，也可以是远程服务 |
| JSON-RPC 2.0 | MCP 的消息格式：请求带 id 和 method，响应用同一个 id 对应，没有 id 的是通知 |
| capabilities 能力 | 握手时双方声明"我支持哪些功能"，没声明的功能不能用 |

**结论**：MCP 把"工具从哪来、怎么调用"标准化了：工具方写一次 Server，任何支持 MCP 的 Host 都能直接用。它**不替代** Function Calling：模型仍然通过 tool_calls 决定调哪个工具、传什么参数，MCP 负责把工具列表交给 Host、把调用转发到真正执行的地方。前端类比：**LSP**（Language Server Protocol）。VS Code 不用为每种语言单独写补全逻辑，语言服务器实现一次 LSP 就能被所有编辑器使用。MCP 官方也说它借鉴了 LSP 的思路。

**1. 为什么需要 MCP**

- 没有标准时，N 个 AI 应用接 M 个工具，要写 N×M 套适配代码；有了 MCP，每个应用实现一次 Client、每个工具实现一次 Server，变成 N+M。
- 第 18 周手写的 Tool Registry 只能在 YokeAgent 进程里用。把知识库检索做成 MCP Server 之后，Cursor、Claude Desktop 也能调它；反过来，社区现成的 GitHub、文件系统、数据库、浏览器 Server，YokeAgent 改配置就能接。

**2. 三个角色**

| 角色 | 职责 | 在 YokeAgent 里 |
| --- | --- | --- |
| Host | 管理多个 Client；决定把哪些工具交给模型；负责用户授权、人工确认、上下文拼装 | Agent Runtime（第 17 周的 Agent Loop 所在的进程） |
| Client | 和一个 Server 一对一保持连接：握手、发请求、收通知 | McpHub 里的每一个连接（第 130 天写） |
| Server | 暴露 tools / resources / prompts，执行真正的操作 | 知识库 Server（M19）、第三方 Server |

注意：**模型从不直接连 Server**。模型只看到 Host 塞进请求里的 tools 列表，它返回 tool_calls 后，由 Host 通过对应的 Client 去调用。所以权限控制、审计、人工确认都应该放在 Host。

**3. 一次会话的生命周期（今天代码打印的就是这些报文）**

```
① initialize            请求：protocolVersion、capabilities、clientInfo
   ← result              协商后的 protocolVersion、服务端 capabilities、serverInfo
② notifications/initialized   通知（没有 id，不回复），表示客户端准备好了
③ tools/list            ← tools[]：name、description、inputSchema（JSON Schema）
④ tools/call            {name, arguments} ← content[]、structuredContent、isError
⑤ 关闭                  stdio 传输下：Host 关掉 Server 的 stdin，Server 自己退出
```

**4. JSON-RPC 2.0 的几个要点**

- **请求**有 `id`，**响应**带同一个 id，所以可以同时发多个请求，按 id 对上结果（类似前端用 requestId 匹配 WebSocket 回包）。
- **通知**没有 id，对方不回复。`notifications/initialized`、进度通知、日志通知都是这种。
- **错误分两层**：协议层错误放在 `error` 字段（`-32601` 方法不存在、`-32602` 参数不合法）；**工具执行失败**放在 `result` 里，`isError: true` 加错误文本。后一种是给模型看的，模型读到后可以改参数重试。第 18 周的"错误回传"在协议里被标准化了。

**5. 能力协商**

握手时 Server 声明自己支持 `tools`、`resources`、`prompts`、`logging` 等；Client 也可以声明 `sampling`（Server 反过来借用 Host 的模型生成内容）、`roots`（告诉 Server 能访问哪些目录）、`elicitation`（Server 向用户追问信息）。没声明的能力双方都不能用。今天代码里服务端声明了 `['prompts', 'resources', 'tools']`。

**6. 版本说明（以 mcp==2.3.0 为准）**

- MCP 规范按日期发版：2024-11-05、2025-03-26、2025-06-18、2025-11-25，这几个版本都先走 `initialize` 握手。今天代码手动发 initialize，协商出 `2025-11-25`。
- SDK 2.x 还支持 `2026-07-28` 版。SDK 的 `Client` 默认 `mode="auto"`：先发 `server/discover` 探测，对方不认识再退回 initialize 握手。第 131 天用 SDK Client 连同样的 Server，会看到协商出 2026-07-28。
- SDK 2.x 把 v1 的 `FastMCP` 改名为 `MCPServer`（`from mcp.server.mcpserver import MCPServer`）。网上大量 `from mcp.server.fastmcp import FastMCP` 的教程，在 2.x 上会直接报 `ModuleNotFoundError`，报错信息里会提示改名。

**7. 三个容易混的东西**

|  | Function Calling | Tool Registry（第 18 周） | MCP |
| --- | --- | --- | --- |
| 解决什么 | 模型决定调哪个工具、传什么参数 | 进程内注册、校验、执行工具 | 跨进程、跨应用接入工具和数据 |
| 谁提供 | 模型厂商的 API | 自己写的代码 | 开放协议 + 各语言 SDK |
| 关系 | 模型用 Function Calling 选工具 → Host 查 Tool Registry：本地工具直接执行，MCP 工具交给对应 Client 调用 |  |  |

**面试这样答：**MCP 是 AI 应用接入工具和上下文的开放协议，有三个角色：Host 是用户用的 AI 应用，负责管理连接和权限；Client 在 Host 里面，和一个 Server 一对一连接；Server 暴露工具、资源和提示词。消息用 JSON-RPC 2.0，先 initialize 协商版本和能力，再 tools/list 发现工具、tools/call 调用。它和 Function Calling 不冲突：模型仍然用 tool_calls 选工具，MCP 解决的是工具从哪来、怎么调，把 N×M 的适配变成 N+M。工具执行失败放在结果的 isError 里给模型看，协议错误才走 JSON-RPC 的 error。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day127_mcp_wire.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 127        # 打开这一天
node study-days/day.js 127 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with mcp==2.3.0 python day127_mcp_wire.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 13 | `def search_docs()` |
| 19 | `def short()` |
| 25 | `def host()` |
| 32 | `def send()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# 不用 SDK 的 Client，自己当 Host：起一个 MCP Server 子进程，用 stdio 手发 JSON-RPC，看清协议长什么样
# 以 mcp==2.3.0 为准；Server 端用 SDK 的 MCPServer（v1 叫 FastMCP）
import json
import subprocess
import sys
```

#### 第 2 段 · 原文件第 7 行

```python
from mcp.server.mcpserver import MCPServer
```

#### 第 3 段 · 原文件第 9 行

```python
server = MCPServer("yoke-kb", version="0.1.0")
```

#### 第 4 段 · 原文件第 12～16 行

```python
@server.tool()
def search_docs(query: str, top_k: int = 2) -> list[str]:
    """在 YokeAgent 知识库里检索文档标题"""
    docs = ["MCP 协议入门", "MCP 传输方式", "Agent Loop 设计"]
    return [d for d in docs if query.lower() in d.lower()][:top_k]
```

#### 第 5 段 · 原文件第 19～22 行

```python
def short(obj: dict) -> str:
    # 一行 JSON，超过 110 个字符截断，方便看结构
    text = json.dumps(obj, ensure_ascii=False)
    return text if len(text) <= 110 else text[:110] + " ..."
```

#### 第 6 段 · 原文件第 25～30 行

```python
def host() -> None:
    # Host 负责拉起 Server 进程：stdin 发请求，stdout 收响应，一行一条 JSON
    proc = subprocess.Popen(
        [sys.executable, __file__, "serve"],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True,
    )
```

#### 第 7 段 · 原文件第 32～40 行

```python
    def send(msg: dict) -> dict | None:
        print("→", short(msg))
        proc.stdin.write(json.dumps(msg) + "\n")
        proc.stdin.flush()
        if "id" not in msg:  # 通知（notification）没有 id，不等回复
            return None
        resp = json.loads(proc.stdout.readline())
        print("←", short(resp))
        return resp
```

#### 第 8 段 · 原文件第 42～57 行

```python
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
```

#### 第 9 段 · 原文件第 58～61 行

```python
    send({"jsonrpc": "2.0", "id": 4, "method": "tools/run"})
    proc.stdin.close()
    proc.wait()
    print("Server 退出码:", proc.returncode)
```

#### 第 10 段 · 原文件第 64～68 行

```python
if __name__ == "__main__":
    if sys.argv[1:] == ["serve"]:
        server.run("stdio")  # 子进程：从 stdin 读请求，往 stdout 写响应
    else:
        host()
```

### 参考输出（你的程序最后应该打印出这些）

```text
→ {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-11-25", "capabilities" ...
← {"jsonrpc": "2.0", "id": 1, "result": {"capabilities": {"prompts": {"listChanged": false}, "resources": {"list ...
   协商版本: 2025-11-25 | 服务端: yoke-kb | 能力: ['prompts', 'resources', 'tools']
→ {"jsonrpc": "2.0", "method": "notifications/initialized"}
→ {"jsonrpc": "2.0", "id": 2, "method": "tools/list"}
← {"jsonrpc": "2.0", "id": 2, "result": {"tools": [{"description": "在 YokeAgent 知识库里检索文档标题", "inputSchema": {"pr ...
   工具: search_docs | 必填参数: ['query']
→ {"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "search_docs", "arguments": {"query": " ...
← {"jsonrpc": "2.0", "id": 3, "result": {"content": [{"text": "MCP 协议入门", "type": "text"}, {"text": "MCP 传输方式",  ...
   isError: False | structuredContent: {'result': ['MCP 协议入门', 'MCP 传输方式']}
→ {"jsonrpc": "2.0", "id": 4, "method": "tools/run"}
← {"jsonrpc": "2.0", "id": 4, "error": {"code": -32601, "message": "Method not found", "data": "tools/run"}}
Server 退出码: 0
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码：第 4 个请求调了一个不存在的方法
send({"jsonrpc": "2.0", "id": 4, "method": "tools/run"})
# 响应是？
```

- A. result 里 isError: true
- B. error 字段：code -32601，Method not found
- C. Server 进程崩溃退出

<details><summary>答案与解析</summary>

**正确答案：B**。方法不存在属于协议层错误，放在 JSON-RPC 的 error 字段；输出里 Server 之后正常退出，退出码 0。

</details>

### 2. 先作答

为什么发出 notifications/initialized 之后，代码没有读取响应？

- A. Server 漏回了
- B. 它没有 id，是通知，按 JSON-RPC 规定对方不回复
- C. stdio 传输不支持回复

<details><summary>答案与解析</summary>

**正确答案：B**。有 id 的是请求，必须回复；没有 id 的是通知，只通知不回复。

</details>

### 3. 先作答

知识库工具执行时发现文档不存在，MCP 推荐怎么返回？

- A. 返回 JSON-RPC error -32603
- B. 正常返回 result，isError: true，content 里写清原因
- C. 让 Server 进程退出

<details><summary>答案与解析</summary>

**正确答案：B**。工具执行失败要让模型看到并调整，所以放在 result 里；协议错误才用 error。

</details>

### 4. 先作答

Cursor 同时配置了 GitHub 和 PostgreSQL 两个 MCP Server，Cursor 里有几个 MCP Client？

- A. 1 个
- B. 2 个
- C. 3 个

<details><summary>答案与解析</summary>

**正确答案：B**。一个 Client 只连一个 Server，Host 为每个 Server 建一个 Client。

</details>

### 5. 先作答

下面哪句话是对的？

- A. 有了 MCP 就不需要模型支持 Function Calling
- B. 模型直接通过 MCP 连接 Server 调工具
- C. 模型用 tool_calls 选工具，Host 再通过 MCP Client 去调用

<details><summary>答案与解析</summary>

**正确答案：C**。模型只和 Host 交互；MCP 是 Host 和工具之间的协议。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. MCP 的 Host、Client、Server 分别是什么？</summary>

Host 是用户用的 AI 应用，管理连接和权限；Client 在 Host 里，和一个 Server 一对一连接；Server 暴露工具、资源和提示词。

</details>

<details><summary>2. MCP 和 Function Calling 是什么关系？</summary>

Function Calling 让模型决定调哪个工具、传什么参数；MCP 解决工具从哪来、怎么调用。Host 把 MCP 工具转成 tools 给模型，再用 MCP 执行模型返回的 tool_calls。

</details>

<details><summary>3. MCP 的协议错误和工具错误怎么区分？</summary>

协议错误放在 JSON-RPC 的 error（如 -32601 方法不存在）；工具执行失败放在 result 里 isError: true，模型能看到并调整。

</details>

## 动手任务

改今天的代码：① 在 `tools/list` 之后加一个 `{"jsonrpc": "2.0", "id": 5, "method": "ping"}`，看响应是什么；② 给 `tools/call` 传错类型的参数（`"top_k": "两"`），观察结果是 `error` 还是 `isError`，用一句话解释为什么；③ 画一张图：YokeAgent（Host）里 2 个 Client 分别连知识库 Server 和 GitHub Server，箭头上标出 initialize、tools/list、tools/call。交付：代码 + 输出 + 图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学了 MCP 的 Host / Client / Server 架构和 JSON-RPC 生命周期。请你扮演面试官，先让我用 1 分钟讲清"MCP 解决了什么问题，和 Function Calling 什么关系"，然后依次追问：握手时协商了哪些内容、请求和通知的区别、工具执行失败应该放在哪一层、为什么权限控制要放在 Host。一次只问一个问题，等我回答后再点评和追问，不要直接给出标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 127 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day126](../Day126/README.md) ｜ [总目录](../INDEX.md) ｜ [Day128 →](../Day128/README.md)
