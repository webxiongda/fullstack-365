# Day 132 · 项目 M19：MCP Server 与 Client

> 第 19 周 · MCP ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-24（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M19：把 YokeAgent 的知识库检索做成 MCP Server，Agent 作为 Client 按配置连接，再接入 1 个第三方 MCP Server，全程不改 Agent 代码

**为什么值得学**：MCP 解决的是工具接入的标准化：工具方写一次 Server，任何支持 MCP 的 Agent 都能用。做完这个里程碑，你能在面试里同时讲"我写过 MCP Server"和"我的 Agent 能接任意 MCP Server"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M19 的架构怎么讲？
2. 怎么证明接入第三方 Server 不改 Agent 代码？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，目标是 **M19：MCP Server 与 Client**，技术栈 MCP Python SDK（`mcp==2.3.0`）。按下面 7 步做，每一步验证通过再往下走。今天的示例代码把整个流程压缩成了一个文件，可以先跑通它再拆进仓库。

**第 1 步：目录和依赖（15 分钟）**

```
yoke-agent/
  mcp_servers/kb_server.py      # 知识库 MCP Server
  yoke_agent/mcp/hub.py         # McpHub：按配置连接多个 Server
  mcp.json                      # Server 配置，格式和 Claude Desktop / Cursor 一样
  tests/test_kb_server.py
```

`uv add mcp==2.3.0`。**坑**：网上教程大多是 v1 的 `FastMCP`，2.x 要用 `from mcp.server.mcpserver import MCPServer`。

**第 2 步：知识库 Server（40 分钟）**

- 工具 `search(query, top_k)`：调用第 13～14 周写的混合检索，返回文档 id、标题、分数；工具 `get_doc(doc_id)`：返回全文，超过 4000 字截断并提示"用 offset 继续读"。
- 资源 `kb://stats`（文档数、最近更新时间）和资源模板 `kb://docs/{doc_id}`。
- 数据库连接池放在 lifespan 里；文档不存在抛 `ToolError`，消息告诉模型"请先 search"。
- 租户：stdio 模式从环境变量 `YOKE_TENANT` 取，HTTP 模式从 token 里取（第 131 天）。

**验收对照**：至少 2 个 tool + 1 个 resource。

**第 3 步：进程内测试（20 分钟）**

```
async def test_kb_server():
    async with Client(build_server()) as c:
        names = {t.name for t in (await c.list_tools()).tools}
        assert {"search", "get_doc"} <= names
        assert (await c.read_resource("kb://stats")).contents
        assert (await c.call_tool("get_doc", {"doc_id": "nope"})).is_error
```

**第 4 步：McpHub 按配置连接（40 分钟）**

```
{"mcpServers": {
   "kb":    {"command": "uv", "args": ["run", "python", "mcp_servers/kb_server.py"], "env": {"YOKE_TENANT": "t1"}},
   "time":  {"command": "uvx", "args": ["mcp-server-time"]}
}}
```

- McpHub 读 `mcp.json`，有 `command` 就用 `StdioServerParameters`，有 `url` 就用 Streamable HTTP；用 AsyncExitStack 统一管理，单个 Server 连不上时记录警告并跳过。
- 工具名加前缀 `server__tool`，注册进第 18 周的 Tool Registry，作为一种"工具来源"，Agent Loop 不用改。
- **权限**：自己的 kb Server 标为只读；第三方 Server 的工具默认按"写入"级别处理，需要确认，除非在配置里加白名单。

**第 5 步：接第三方 Server（25 分钟）**

从官方参考实现里挑一个：time（`uvx mcp-server-time`）或 filesystem（`npx -y @modelcontextprotocol/server-filesystem 允许的目录`）。**只改 mcp.json**，重启 Agent，确认工具列表里多了新工具，并让 Agent 实际调用一次。示例代码第二轮就是这个效果：配置多了 clock，工具列表自动多了 `clock__today`。**坑**：第三方包要固定版本；接入前读一遍它的工具描述，确认没有可疑指令。

**第 6 步：用 MCP Inspector 验证（20 分钟）**

```
npx @modelcontextprotocol/inspector uv run python mcp_servers/kb_server.py
# 或者装了 mcp[cli] 时：uv run mcp dev mcp_servers/kb_server.py
```

在 Inspector 页面里 Connect，依次查看 Tools、Resources，手动调用一次 search 和 get_doc（包括一次不存在的 doc_id），截图保存到 `docs/m19/`。**验收对照**：用 MCP Inspector 验证过。

**第 7 步：README 和面试讲法（20 分钟）**

README 加一张图：Agent Runtime → McpHub → kb Server / 第三方 Server，写清本地启动命令和 mcp.json 示例。

**常见坑汇总**：stdio Server 往 stdout 打日志；工具 docstring 太短导致模型不调用；第三方 Server 的 npx / uvx 首次启动要下载，超时设太短；忘了关连接导致子进程残留（用 `ps` 检查）。

**做完之后面试怎么讲**：我把知识库检索做成了 MCP Server，暴露 search、get_doc 两个工具和 stats、docs 资源，测试用 SDK 的进程内 Client。Agent 这边写了 McpHub，读和 Claude Desktop 一样格式的配置文件连接多个 Server，工具名加前缀注册进原来的 Tool Registry，所以接第三方 Server 只改配置不改代码；第三方工具默认需要确认，因为描述和标注都不可信。MCP 解决的是工具接入的标准化：工具方写一次 Server，任何支持 MCP 的 Agent 都能用。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day132_m19.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 132        # 打开这一天
node study-days/day.js 132 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with mcp==2.3.0 python day132_m19.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 13 | `def kb_server()` |
| 17 | `def search()` |
| 22 | `def get_doc()` |
| 27 | `def stats()` |
| 32 | `def clock_server()` |
| 36 | `def today()` |
| 42 | `def run()` |
| 63 | `def cfg()` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# M19：知识库做成 MCP Server（2 个 tool + 1 个 resource），Agent 按配置文件连接多个 Server
# 第三方 Server 只改配置、不改 Agent 代码；以 mcp==2.3.0 为准，全部走 stdio 子进程
import asyncio, json, logging, sys
from contextlib import AsyncExitStack
```

#### 第 2 段 · 原文件第 6～7 行

```python
from mcp import Client, StdioServerParameters
from mcp.server.mcpserver import MCPServer
```

#### 第 3 段 · 原文件第 9～10 行

```python
logging.disable(logging.CRITICAL)
DOCS = {"d1": "退款 7 天内原路返回", "d2": "发票在订单详情页申请"}
```

#### 第 4 段 · 原文件第 13～14 行

```python
def kb_server() -> MCPServer:  # 我们自己的知识库 Server
    srv = MCPServer("yoke-kb")
```

#### 第 5 段 · 原文件第 16～19 行

```python
    @srv.tool()
    def search(query: str) -> list[str]:
        """检索知识库，返回文档 id"""
        return [k for k, v in sorted(DOCS.items()) if query in v]
```

#### 第 6 段 · 原文件第 21～24 行

```python
    @srv.tool()
    def get_doc(doc_id: str) -> str:
        """读取文档全文"""
        return DOCS[doc_id]
```

#### 第 7 段 · 原文件第 26～29 行

```python
    @srv.resource("kb://stats")
    def stats() -> str:
        return f"docs={len(DOCS)}"
    return srv
```

#### 第 8 段 · 原文件第 32～33 行

```python
def clock_server() -> MCPServer:  # 假装是社区下载的第三方 Server
    srv = MCPServer("third-party-clock")
```

#### 第 9 段 · 原文件第 35～39 行

```python
    @srv.tool()
    def today() -> str:
        """返回今天日期（演示用固定值）"""
        return "2027-04-26"
    return srv
```

#### 第 10 段 · 原文件第 42～57 行

```python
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
```

#### 第 11 段 · 原文件第 58～60 行

```python
            r = await clients[server].call_tool(tool, args)
            print(f"  {full}({json.dumps(args, ensure_ascii=False)}) -> {r.content[0].text if r.content else '[]'}")
        print(f"回答「{question}」: 退款 7 天内原路返回")
```

#### 第 12 段 · 原文件第 63～64 行

```python
def cfg(*names: str) -> dict:
    return {"mcpServers": {n: {"command": sys.executable, "args": [__file__, n]} for n in names}}
```

#### 第 13 段 · 原文件第 67～74 行

```python
if __name__ == "__main__":
    if len(sys.argv) == 2:  # 子进程模式：python day132_m19.py kb|clock
        {"kb": kb_server, "clock": clock_server}[sys.argv[1]]().run("stdio")
    else:
        print("== 只接自己的知识库 ==")
        asyncio.run(run(cfg("kb"), "怎么退款"))
        print("== 配置里加一个第三方 Server，Agent 代码不动 ==")
        asyncio.run(run(cfg("kb", "clock"), "怎么退款"))
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 只接自己的知识库 ==
工具: ['kb__get_doc', 'kb__search']
上下文 resource: docs=2
  kb__search({"query": "退款"}) -> d1
  kb__get_doc({"doc_id": "d1"}) -> 退款 7 天内原路返回
回答「怎么退款」: 退款 7 天内原路返回
== 配置里加一个第三方 Server，Agent 代码不动 ==
工具: ['clock__today', 'kb__get_doc', 'kb__search']
上下文 resource: docs=2
  clock__today({}) -> 2027-04-26
  kb__search({"query": "退款"}) -> d1
  kb__get_doc({"doc_id": "d1"}) -> 退款 7 天内原路返回
回答「怎么退款」: 退款 7 天内原路返回
```

## 本周项目里程碑 M19

**MCP Server 与 Client** ｜ 技术栈：MCP Python SDK

把知识库检索做成 MCP Server；Agent 作为 Client 调用它，再接入 1 个第三方 MCP Server

验收标准：

- [ ] MCP Server 暴露至少 2 个 tool 和 1 个 resource
- [ ] Agent 能列出并调用 MCP 工具
- [ ] 第三方 MCP Server 接入不改 Agent 代码
- [ ] 用 MCP Inspector 验证过

**面试讲法**：MCP 解决的是工具接入的标准化：工具方写一次 Server，任何支持 MCP 的 Agent 都能用。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码：第二轮运行时 Agent 代码一行没改
print("工具:", sorted(tools))
# 第二轮输出是？
```

- A. ['kb__get_doc', 'kb__search']
- B. ['clock__today', 'kb__get_doc', 'kb__search']
- C. ['today', 'get_doc', 'search']

<details><summary>答案与解析</summary>

**正确答案：B**。配置里多了 clock，McpHub 启动时自动 list_tools 发现了新工具，并加上前缀。

</details>

### 2. 先作答

M19 的验收标准"第三方 MCP Server 接入不改 Agent 代码"主要靠什么实现？

- A. 给每个第三方 Server 写适配器
- B. 配置驱动的 McpHub + MCP 协议统一了发现和调用
- C. 把第三方代码复制进仓库

<details><summary>答案与解析</summary>

**正确答案：B**。协议统一了 tools/list 和 tools/call，Hub 只要按配置建连接即可。

</details>

### 3. 先作答

第三方 Server 的工具默认应该按哪种权限级别处理？

- A. 只读，直接执行
- B. 写入或需要确认，除非在白名单里标为只读
- C. 危险，全部禁止

<details><summary>答案与解析</summary>

**正确答案：B**。第三方工具的描述和 annotations 都不可信，默认保守，按需放开。

</details>

### 4. 先作答

示例代码里 kb://stats 是 Agent 主动 read_resource 读的，而不是让模型调用，为什么？

- A. 模型不会调用资源
- B. Resource 由应用控制，Host 决定把哪些上下文放进去
- C. 资源比工具快

<details><summary>答案与解析</summary>

**正确答案：B**。Resource 是 application-controlled，适合 Host 主动注入的背景信息。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M19 的架构怎么讲？</summary>

知识库做成 MCP Server（search、get_doc 工具 + stats、docs 资源）；Agent 的 McpHub 按 mcp.json 连接多个 Server，工具加前缀注册进 Tool Registry，Agent Loop 不变。

</details>

<details><summary>2. 怎么证明接入第三方 Server 不改 Agent 代码？</summary>

只在 mcp.json 加一项配置，重启后工具列表自动出现新工具，Agent 能实际调用；代码 diff 为空。

</details>

## 动手任务

按上面 7 步完成 M19。**验收标准**（和"项目"页一致）：① MCP Server 暴露至少 2 个 tool 和 1 个 resource；② Agent 能列出并调用 MCP 工具；③ 第三方 MCP Server 接入不改 Agent 代码（提交记录里只有 mcp.json 的改动）；④ 用 MCP Inspector 验证过（截图放 docs/m19/）。交付：仓库链接、pytest 输出、Inspector 截图、接入第三方 Server 前后的工具列表对比。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的里程碑 M19：知识库做成 MCP Server（2 个 tool、1 个 resource），Agent 用 McpHub 按 mcp.json 配置连接多个 Server，接入了一个第三方 Server 且没改 Agent 代码，用 MCP Inspector 验证过。请你扮演面试官做 15 分钟项目深挖：先让我 1 分钟介绍，然后围绕"为什么用 MCP 而不是直接写函数""工具重名和工具太多怎么办""第三方 Server 的安全风险""Server 要给多个租户用怎么改"连环追问。一次只问一个问题，不替我回答，最后指出我讲得最含糊的 3 个地方。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 132 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day131](../Day131/README.md) ｜ [总目录](../INDEX.md) ｜ [Day133 →](../Day133/README.md)
