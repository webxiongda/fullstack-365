# Day 128 · Tools、Resources 与 Prompts

> 第 19 周 · MCP ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-20（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能区分 MCP 的三种服务端能力 Tools、Resources、Prompts，说清它们分别由谁控制、什么时候用，并能用 SDK 声明和调用

**为什么值得学**："Resource 和 Tool 有什么区别"是 MCP 高频题；YokeAgent 的知识库 Server 里，检索做成 Tool、文档内容做成 Resource、常用分析模板做成 Prompt，选错了要么浪费 token，要么模型根本用不上

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Tool、Resource、Prompt 分别由谁控制？
2. Tool annotations 能当安全保证吗？
3. 文档内容为什么既做 Resource 又做 Tool？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Tool 工具 | 能执行动作的函数，由**模型**决定要不要调用 |
| Resource 资源 | 用 URI 标识的只读数据，由**应用（Host）**决定要不要读进上下文 |
| Resource Template 资源模板 | 带参数的 URI，比如 `kb://docs/{doc_id}`，一个模板对应一类资源 |
| Prompt 提示词模板 | Server 预制的带参数的消息模板，由**用户**主动选择，常做成斜杠命令 |
| Tool Annotations 工具标注 | 描述工具行为的提示：是否只读、是否危险、是否幂等、是否访问外部世界 |

**结论**：三种能力按"**谁决定用**"来区分：Tool 由模型决定（model-controlled），Resource 由应用决定（application-controlled），Prompt 由用户决定（user-controlled）。前端类比：Tool 像 POST 接口（有动作、可能有副作用），Resource 像 GET 一个 URL（定位数据、只读），Prompt 像编辑器里的代码片段（用户主动插入）。

**1. 三种能力对比**

|  | Tool | Resource | Prompt |
| --- | --- | --- | --- |
| 谁控制 | 模型 | Host 应用（或用户在界面上选） | 用户 |
| 协议方法 | tools/list、tools/call | resources/list、resources/templates/list、resources/read | prompts/list、prompts/get |
| 怎么标识 | 名字 + inputSchema | URI + mimeType | 名字 + 参数列表 |
| 返回 | content 数组、structuredContent、isError | contents 数组（文本或 base64 二进制） | messages 数组（role + content） |
| YokeAgent 例子 | search_docs、delete_doc | kb://stats、kb://docs/d1 | /summarize 总结一篇文档 |

**2. Tools：给模型的动作**

- `inputSchema` 是 JSON Schema，SDK 从函数的类型注解自动生成，和第 18 周 @tool 装饰器做的事一样。
- 从 2025-06-18 版规范起，工具可以声明 `outputSchema`，结果里带 `structuredContent`，方便程序直接用。今天代码里 `search_docs` 返回 list，SDK 把它包成 `{'result': ['d1']}`。
- **annotations** 有四个提示：`readOnlyHint`、`destructiveHint`、`idempotentHint`、`openWorldHint`。Host 可以据此决定要不要弹人工确认，正好接上第 18 周的工具权限分级。但规范明确说它们只是**提示**，来自不可信 Server 的标注不能当安全保证：一个恶意 Server 完全可以把删库工具标成只读。

**3. Resources：给应用的上下文**

- 用 URI 定位：`kb://docs/d1`、`file:///repo/README.md`。固定 URI 出现在 `resources/list`；带参数的模板出现在 `resources/templates/list`（URI 模板语法来自 RFC 6570）。
- 返回文本或二进制（base64）。今天代码里 `stats()` 返回 dict，SDK 把它序列化成 JSON 文本，客户端读到的是字符串，要自己 `json.loads`。
- 典型用法：用户在输入框里 @ 了一份文档，Host 读取这个 Resource，把内容放进上下文，模型不用自己调工具去拿。Server 声明了 subscribe 能力时，Client 还能订阅资源变化。

**4. Prompts：给用户的快捷方式**

- 带参数的消息模板，`prompts/get` 返回一组 messages。Host 通常把它做成斜杠命令或菜单。
- 价值在于**把领域最佳提示词放在 Server 端维护**：知识库团队调好了"总结 + 标注引用"的提示词，所有接入的 Host 都能直接用。

**5. 怎么选**

```
模型要根据对话自己决定做不做？         → Tool
只读、可能很大、由界面或规则决定放不放？   → Resource
固定流程，用户主动触发？                 → Prompt
```

**常见坑**：把"读文档全文"只做成 Resource。很多 Host 只把 Tools 交给模型，对 Resources 的支持有限（有的只能让用户手动选），模型就拿不到内容。所以 YokeAgent 的知识库 Server 同时提供 `get_doc` 工具和 `kb://docs/{doc_id}` 资源：模型按需调工具，界面用资源做 @ 引用。

**6. Client 侧也有能力**

| 能力 | 方向 | 用途 |
| --- | --- | --- |
| sampling | Server → Host | Server 借用 Host 的模型生成内容，Server 自己不用配 API Key |
| roots | Host → Server | 告诉 Server 允许访问哪些目录 |
| elicitation | Server → 用户 | 执行中向用户追问缺少的信息（比如确认要删哪个分支） |

**面试这样答：**MCP Server 有三种能力，按谁决定使用来分：Tool 由模型决定调用，有 inputSchema，适合有动作或需要计算的操作；Resource 用 URI 标识、只读，由 Host 决定什么时候读进上下文，适合文档、配置这类数据；Prompt 是用户主动选的提示词模板，常做成斜杠命令。工具还能带 readOnly、destructive 等 annotations，Host 可以据此决定是否人工确认，但它们只是提示，不可信 Server 的标注不能当安全保证。实际项目里文档内容我会同时做成 Tool 和 Resource，因为很多 Host 只把 Tool 交给模型。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day128_primitives.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 128        # 打开这一天
node study-days/day.js 128 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with mcp==2.3.0 python day128_primitives.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 16 | `def search_docs()` |
| 22 | `def delete_doc()` |
| 30 | `def stats()` |
| 35 | `def read_doc()` |
| 41 | `def summarize()` |
| 46 | `def main()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# MCP 三种能力：Tools（模型决定调）、Resources（应用决定读）、Prompts（用户决定用）
# 以 mcp==2.3.0 为准：Client(server) 直接在进程内连接，适合演示和写测试
import asyncio
import json
```

#### 第 2 段 · 原文件第 6～8 行

```python
from mcp import Client
from mcp.server.mcpserver import MCPServer
from mcp.types import ToolAnnotations
```

#### 第 3 段 · 原文件第 10～11 行

```python
server = MCPServer("yoke-kb")
DOCS = {"d1": "MCP 用 JSON-RPC 2.0 通信", "d2": "Resource 是只读的上下文数据"}
```

#### 第 4 段 · 原文件第 14～18 行

```python
# Tool：有副作用或需要计算的动作，模型在 Agent Loop 里自己决定调不调
@server.tool(annotations=ToolAnnotations(read_only_hint=True))
def search_docs(query: str) -> list[str]:
    """按关键词检索知识库，返回文档 id"""
    return [k for k, v in sorted(DOCS.items()) if query in v]
```

#### 第 5 段 · 原文件第 21～25 行

```python
@server.tool(annotations=ToolAnnotations(destructive_hint=True))
def delete_doc(doc_id: str) -> str:
    """删除一篇文档（危险操作）"""
    DOCS.pop(doc_id, None)
    return f"deleted {doc_id}"
```

#### 第 6 段 · 原文件第 28～31 行

```python
# Resource：用 URI 标识的只读数据，由 Host 决定什么时候读、放进上下文
@server.resource("kb://stats", mime_type="application/json")
def stats() -> dict[str, int]:
    return {"docs": len(DOCS)}
```

#### 第 7 段 · 原文件第 34～36 行

```python
@server.resource("kb://docs/{doc_id}")  # 带参数的 URI 是资源模板
def read_doc(doc_id: str) -> str:
    return DOCS.get(doc_id, "not found")
```

#### 第 8 段 · 原文件第 39～43 行

```python
# Prompt：预制的提示词模板，通常做成斜杠命令给用户点
@server.prompt()
def summarize(doc_id: str) -> str:
    """总结一篇文档"""
    return f"请用 3 句话总结文档 {doc_id}，并标出引用。"
```

#### 第 9 段 · 原文件第 46～56 行

```python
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
```

#### 第 10 段 · 原文件第 58～66 行

```python
        print("---- 使用 ----")
        hit = await c.call_tool("search_docs", {"query": "JSON-RPC"})
        print("call_tool   ->", hit.structured_content)
        doc = await c.read_resource("kb://docs/d1")
        print("read d1     ->", doc.contents[0].text)
        st = await c.read_resource("kb://stats")
        print("read stats  ->", json.loads(st.contents[0].text))  # dict 会被序列化成 JSON 文本
        p = await c.get_prompt("summarize", {"doc_id": "d2"})
        print("get_prompt  ->", p.messages[0].role, p.messages[0].content.text)
```

#### 第 11 段 · 原文件第 69 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
tool  search_docs  只读=True 危险=None
tool  delete_doc   只读=None 危险=True
res   kb://stats  (application/json)
tmpl  kb://docs/{doc_id}
prompt summarize 参数=['doc_id']
---- 使用 ----
call_tool   -> {'result': ['d1']}
read d1     -> MCP 用 JSON-RPC 2.0 通信
read stats  -> {'docs': 2}
get_prompt  -> user 请用 3 句话总结文档 d2，并标出引用。
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码
hit = await c.call_tool("search_docs", {"query": "JSON-RPC"})
print(hit.structured_content)
```

- A. ['d1']
- B. {'result': ['d1']}
- C. 'd1'

<details><summary>答案与解析</summary>

**正确答案：B**。返回值是 list 时，SDK 把它包在 result 键里作为 structuredContent。

</details>

### 2. 看代码，猜输出

```python
@server.resource("kb://docs/{doc_id}")
# 这个资源出现在哪个列表里？
```

- A. list_resources()
- B. list_resource_templates()
- C. list_tools()

<details><summary>答案与解析</summary>

**正确答案：B**。URI 带参数就是资源模板，输出里它在 tmpl 那一行，而 kb://stats 在 res 那一行。

</details>

### 3. 先作答

stats() 返回 {"docs": 2}，客户端 read_resource 后 contents[0].text 的类型是？

- A. dict
- B. JSON 字符串
- C. bytes

<details><summary>答案与解析</summary>

**正确答案：B**。Resource 内容只有文本和二进制两种，dict 被序列化成 JSON 文本，所以代码里要 json.loads。

</details>

### 4. 先作答

一个第三方 Server 把 delete_repo 工具标成 read_only_hint=True，Host 应该？

- A. 相信标注，直接执行
- B. 只把标注当提示，按自己的权限策略决定是否人工确认
- C. 标注一定是对的，因为 SDK 校验过

<details><summary>答案与解析</summary>

**正确答案：B**。规范明确 annotations 只是提示，不可信 Server 的标注不能用来做安全决策。

</details>

### 5. 先作答

用户在输入框里 @ 了一份合同，Host 想把合同内容放进上下文，最合适的是？

- A. Tool
- B. Resource
- C. Prompt

<details><summary>答案与解析</summary>

**正确答案：B**。由应用决定读取、只读的数据，正是 Resource 的用途。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Tool、Resource、Prompt 分别由谁控制？</summary>

Tool 由模型决定调用；Resource 由 Host 应用决定读取、放进上下文；Prompt 由用户主动选择，常做成斜杠命令。

</details>

<details><summary>2. Tool annotations 能当安全保证吗？</summary>

不能。readOnlyHint、destructiveHint 等只是提示，来自不可信 Server 时，Host 要按自己的权限策略决定是否确认。

</details>

<details><summary>3. 文档内容为什么既做 Resource 又做 Tool？</summary>

Resource 方便 Host 主动注入上下文（@ 引用），Tool 让模型能按需读取；很多 Host 只把 Tool 交给模型。

</details>

## 动手任务

给今天的 Server 加三样东西：① 资源模板 `kb://docs/{doc_id}/meta`，返回 `{"chars": 字数}`；② Prompt `compare(doc_a, doc_b)`，返回"对比两篇文档异同"的提示词；③ 一个标了 `idempotent_hint=True` 的工具 `tag_doc(doc_id, tag)`。用 Client 列出三类能力并各调用一次。交付：代码 + 输出 + 每个能力一句话说明"为什么做成这一类"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在设计一个知识库 MCP Server，需要决定哪些功能做成 Tool、哪些做成 Resource、哪些做成 Prompt。请你给我 6 个具体功能（比如"按关键词检索""读取某篇文档""生成周报模板""删除文档"等），每次给一个，让我说出该做成哪种能力和理由。你只点评我的理由是否站得住，指出我漏掉的考虑（比如 Host 支持情况、token 成本、安全），不要先告诉我答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 128 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day127](../Day127/README.md) ｜ [总目录](../INDEX.md) ｜ [Day129 →](../Day129/README.md)
