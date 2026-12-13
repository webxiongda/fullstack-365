# Day 129 · 用 Python SDK 写 MCP Server

> 第 19 周 · MCP ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-21（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 mcp 2.3.0 的 MCPServer 写出带 lifespan、Context、Pydantic 结构化输出和错误处理的知识库 Server，并用进程内 Client 测试

**为什么值得学**：把知识库做成 MCP Server 是 M19 的核心交付；面试官会追问"工具报错怎么返回给模型""Server 里怎么拿数据库连接""你怎么测 MCP Server"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. MCP Server 里怎么拿数据库连接？
2. MCP 工具的错误怎么分类返回？
3. 怎么测 MCP Server？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| MCPServer | SDK 2.x 的高层 Server 类（v1 叫 FastMCP），用装饰器注册工具、资源和提示词 |
| lifespan | Server 启动和关闭时执行的异步上下文，用来建、关数据库连接 |
| Context | 工具函数里按类型注解注入的请求上下文：拿 lifespan 资源、发进度、发日志 |
| structured output 结构化输出 | 工具返回 Pydantic 模型等类型时，SDK 生成 outputSchema，结果放进 structuredContent |
| ToolError | "预期内的工具失败"，消息会原样返回给模型 |
| 进程内 Client | `Client(server)` 直接连 Server 对象，不起子进程、不走网络，用来写测试 |

**结论**：写 MCP Server 和写 FastAPI 几乎一样：装饰器注册、类型注解生成 Schema、lifespan 管资源、依赖靠参数注入（这里是 Context）。测试方式也一样：FastAPI 用 TestClient，MCP 用 `Client(server)` 在进程内直接连。下面以 **mcp==2.3.0** 为准。

**1. 和 v1 的区别（网上教程大多是 v1）**

|  | v1 | 2.3.0 |
| --- | --- | --- |
| 导入 | `from mcp.server.fastmcp import FastMCP` | `from mcp.server.mcpserver import MCPServer`（旧路径会报 ModuleNotFoundError 并提示改名） |
| 客户端 | ClientSession + 传输层手动组合 | `mcp.Client`：传 Server 对象（进程内）、StdioServerParameters（子进程）、URL 字符串（Streamable HTTP）都行 |
| 协议版本 | 只有 initialize 握手 | 默认 auto：先探测 2026-07-28 的 server/discover，不支持再走握手 |

**2. 最小骨架**

```
server = MCPServer("yoke-kb", instructions="先 search 再 get", lifespan=lifespan)

@server.tool()                      # 注意要加括号，写成 @server.tool 会报 TypeError
async def search(query: str, ctx: Context, top_k: int = Field(default=2, ge=1, le=5)) -> list[Hit]:
    """按关键词检索知识库"""       # docstring 变成 description，模型靠它选工具
    ...

if __name__ == "__main__":
    server.run("stdio")             # 或 "streamable-http"
```

**3. 类型注解变成 Schema**

- 参数的类型注解和 pydantic 的 `Field(ge=1, le=5)` 都进入 inputSchema，今天输出里 `top_k` 的 schema 是 `{'default': 2, 'maximum': 5, 'minimum': 1, ...}`。
- `ctx: Context` 这种参数按类型注入，**不会**出现在 Schema 里，模型看不到。
- 返回值注解生成 outputSchema。返回 list、int 这类非对象类型时，SDK 包成 `{"result": ...}`；返回 Pydantic 模型列表时，每个模型被转成 dict。
- 参数校验失败由 SDK 自动处理：返回 `isError: true` 和 pydantic 的错误详情，工具函数根本不会执行。

**4. lifespan 和 Context**

- `lifespan` 里 yield 的对象，在工具里用 `ctx.request_context.lifespan_context` 拿到，对照 FastAPI 的 lifespan + `app.state`。真实项目里这里放数据库连接池、向量库客户端、httpx.AsyncClient。
- `await ctx.report_progress(i, total)` 发进度通知，客户端 `call_tool(..., progress_callback=...)` 接收，适合长时间的检索或解析任务。
- `await ctx.info(...)` 发日志通知。注意 2026-07-28 版协议下，客户端要设置 `log_level` 才会收到日志（以 2.3.0 源码为准）。

**5. 错误怎么返回（今天代码三种都演示了）**

| 情况 | 模型看到什么 | 什么时候用 |
| --- | --- | --- |
| 参数校验失败 | isError: true + 具体哪个字段、什么规则 | SDK 自动处理 |
| `raise ToolError("...")` | isError: true + 你的消息（前面带 "Error executing tool 工具名:"） | 预期内的失败：文档不存在、权限不够。消息要告诉模型下一步怎么做 |
| 其他未预期异常 | isError: true，但只有 "Error executing tool 工具名"，原始异常不外传 | bug、数据库挂了。服务端记录 traceback，防止把内部信息泄露给模型和用户 |
| 抛 MCPError | JSON-RPC error（协议层） | 很少用，比如请求本身不合法 |

**6. 工具描述怎么写**

- 动词开头，写清**什么时候用**和**不该什么时候用**，参数写单位和格式：比如"按关键词检索知识库，返回文档 id；需要全文时再调 get_doc"。
- 一个 Server 的工具控制在十个以内，太多会让模型选错，也占上下文（第 18 周的上下文预算）。`instructions` 写整个 Server 的使用顺序。

**7. 常见坑**

- **stdio Server 的 stdout 只能写协议消息**。2.3.0 的 stdio_server 启动后会把进程原本的 stdout 改指向 stderr，所以工具里的 print 不会破坏协议；但 v1 和其他语言的 SDK 不一定这样做，规范要求日志写 stderr，养成用 logging 的习惯。今天的代码用进程内 Client，lifespan 里的 print 没问题。
- 工具里有网络或数据库 IO 时用 `async def`，不要在 async 工具里调同步阻塞函数（第 4 周学过）。
- 工具名在一个 Server 内必须唯一，重复注册默认只会警告，后注册的不生效（以 warn_on_duplicate_tools 为准）。

**面试这样答：**我用官方 Python SDK 的 MCPServer 写 Server，写法和 FastAPI 很像：装饰器注册工具，类型注解和 pydantic Field 自动生成 inputSchema，返回 Pydantic 模型时生成 outputSchema 和 structuredContent；数据库连接放在 lifespan 里，工具通过 Context 拿到，Context 不会暴露给模型。错误分三类：参数校验失败 SDK 自动返回 isError；预期内的失败我抛 ToolError，消息写清楚模型下一步该怎么做；未预期异常只返回通用信息，服务端记录堆栈。测试用 Client(server) 在进程内连接，不起子进程，像 FastAPI 的 TestClient。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day129_mcp_server.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 129        # 打开这一天
node study-days/day.js 129 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with mcp==2.3.0 python day129_mcp_server.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 18 | `class KB` |
| 23 | `def lifespan()` |
| 32 | `class Hit` |
| 38 | `def search()` |
| 52 | `def get_doc()` |
| 60 | `def on_progress()` |
| 64 | `def main()` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
# 用 mcp==2.3.0 的 MCPServer（v1 叫 FastMCP）写一个知识库 Server：lifespan、Context、结构化输出、错误
import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 8 行

```python
from pydantic import BaseModel, Field
```

#### 第 3 段 · 原文件第 10～12 行

```python
from mcp import Client
from mcp.server.mcpserver import Context, MCPServer
from mcp.server.mcpserver.exceptions import ToolError
```

#### 第 4 段 · 原文件第 14 行

```python
logging.disable(logging.CRITICAL)  # 关掉 SDK 日志，只看业务输出
```

#### 第 5 段 · 原文件第 17～19 行

```python
@dataclass
class KB:  # 假的知识库连接，真实项目里是数据库连接池 / 向量库客户端
    docs: dict[str, str]
```

#### 第 6 段 · 原文件第 22～26 行

```python
@asynccontextmanager
async def lifespan(_: MCPServer) -> AsyncIterator[KB]:
    print("[server] 打开知识库连接")  # 对照 FastAPI 的 lifespan：启动时建连接
    yield KB({"d1": "MCP 用 JSON-RPC 通信", "d2": "MCP 支持 stdio 和 HTTP", "d3": "LangGraph 是状态图"})
    print("[server] 关闭知识库连接")
```

#### 第 7 段 · 原文件第 29 行

```python
server = MCPServer("yoke-kb", instructions="YokeAgent 知识库，先 search 再 get", lifespan=lifespan)
```

#### 第 8 段 · 原文件第 32～34 行

```python
class Hit(BaseModel):  # 返回 Pydantic 模型 -> 自动生成 outputSchema + structuredContent
    doc_id: str
    score: float
```

#### 第 9 段 · 原文件第 37～48 行

```python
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
```

#### 第 10 段 · 原文件第 51～57 行

```python
@server.tool()
def get_doc(doc_id: str, ctx: Context) -> str:
    """读取文档全文"""
    kb: KB = ctx.request_context.lifespan_context
    if doc_id not in kb.docs:
        raise ToolError(f"文档 {doc_id} 不存在，请先调用 search")  # 预期内的错误：原文回给模型
    return kb.docs[doc_id]
```

#### 第 11 段 · 原文件第 60～61 行

```python
async def on_progress(progress: float, total: float | None, message: str | None) -> None:
    print(f"  进度 {progress:.0f}/{total:.0f}")
```

#### 第 12 段 · 原文件第 64～74 行

```python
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
```

#### 第 13 段 · 原文件第 77 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
[server] 打开知识库连接
instructions: YokeAgent 知识库，先 search 再 get
top_k schema: {'default': 2, 'maximum': 5, 'minimum': 1, 'title': 'Top K', 'type': 'integer'}
  进度 1/3
  进度 2/3
  进度 3/3
search -> {'result': [{'doc_id': 'd1', 'score': 1.0}, {'doc_id': 'd2', 'score': 0.5}]}
get_doc d9 -> is_error = True | Error executing tool get_doc: 文档 d9 不存在，请先调用 search
top_k=9 -> is_error = True | Input should be less than or equal to 5 [type=less_than_equal, input_value=9, input_type=int]
[server] 关闭知识库连接
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码
r = await c.call_tool("get_doc", {"doc_id": "d9"})
print(r.is_error, r.content[0].text)
```

- A. 抛出 ToolError 异常到客户端
- B. True Error executing tool get_doc: 文档 d9 不存在，请先调用 search
- C. False 空字符串

<details><summary>答案与解析</summary>

**正确答案：B**。ToolError 被 SDK 转成 isError: true 的结果，消息原样返回给模型，前面带上工具名。

</details>

### 2. 看代码，猜输出

```python
# top_k: int = Field(default=2, ge=1, le=5)
r = await c.call_tool("search", {"query": "MCP", "top_k": 9})
```

- A. 自动截成 5 再执行
- B. is_error=True，提示 Input should be less than or equal to 5，工具函数不会执行
- C. 正常返回全部 3 篇

<details><summary>答案与解析</summary>

**正确答案：B**。参数先按 inputSchema 校验，失败直接返回错误详情，模型可以据此改参数。

</details>

### 3. 看代码，猜输出

```python
# search 返回 list[Hit]
print(r.structured_content)
```

- A. [{'doc_id': 'd1', 'score': 1.0}, {'doc_id': 'd2', 'score': 0.5}]
- B. {'result': [{'doc_id': 'd1', 'score': 1.0}, {'doc_id': 'd2', 'score': 0.5}]}
- C. None

<details><summary>答案与解析</summary>

**正确答案：B**。返回值不是对象类型时，SDK 包一层 result；d3 不含 MCP 和"通信"，得分 0 被过滤。

</details>

### 4. 先作答

工具签名里的 ctx: Context 参数会出现在 inputSchema 里吗？

- A. 会，类型是 object
- B. 不会，按类型注解注入，模型看不到
- C. 会，但标记为可选

<details><summary>答案与解析</summary>

**正确答案：B**。Context 是框架注入的，和 FastAPI 里的 Request 参数一样，不属于接口参数。

</details>

### 5. 先作答

工具里访问数据库抛了 KeyError("secret_table")，模型看到的错误文本是？

- A. 完整的 KeyError 和堆栈
- B. 只有 Error executing tool 工具名，原始异常不外传
- C. JSON-RPC error -32603

<details><summary>答案与解析</summary>

**正确答案：B**。未预期异常被当成崩溃，只返回通用信息，避免泄露内部细节；服务端日志里有 traceback。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. MCP Server 里怎么拿数据库连接？</summary>

在 lifespan 里创建并 yield，工具通过 ctx.request_context.lifespan_context 拿到；Context 参数按类型注入，不进 Schema。

</details>

<details><summary>2. MCP 工具的错误怎么分类返回？</summary>

参数校验失败 SDK 自动返回 isError；预期失败抛 ToolError，消息原样给模型；未预期异常只回通用信息，服务端记堆栈；协议错误才用 MCPError。

</details>

<details><summary>3. 怎么测 MCP Server？</summary>

用 Client(server) 在进程内连接，直接 list_tools、call_tool 断言结果，不起子进程不走网络，类似 FastAPI 的 TestClient。

</details>

## 动手任务

在今天代码的基础上：① 加一个资源 `kb://docs/{doc_id}`，文档不存在时抛 `ResourceError`（从 `mcp.server.mcpserver.exceptions` 导入），看客户端拿到什么；② 给 `search` 加一个 `tenant: str` 参数，只返回该租户的文档（KB 里的 docs 改成按租户分组）；③ 用 pytest 写 3 个用例：正常检索、文档不存在返回 is_error、top_k 越界返回 is_error（提示：`@pytest.mark.anyio` 或在测试里 `asyncio.run`）。交付：代码 + pytest 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我用 mcp 2.3.0 的 MCPServer 写了一个知识库 Server（lifespan 管连接、Context 发进度、Pydantic 结构化输出、ToolError 处理预期错误）。请你扮演代码评审，我会贴代码，你按"工具描述是否让模型选得准、错误信息是否告诉模型下一步、是否泄露内部信息、有没有阻塞调用、测试是否覆盖错误路径"逐项提问，每次只问一个问题。不要直接帮我改代码，先让我自己说出问题在哪。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 129 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day128](../Day128/README.md) ｜ [总目录](../INDEX.md) ｜ [Day130 →](../Day130/README.md)
