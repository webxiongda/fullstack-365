# Day 120 · Tool Registry 设计

> 第 18 周 · 工具系统 ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-12（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用装饰器 + 类型注解实现 Tool Registry：注册时自动生成给模型看的 JSON Schema，同时记录权限等级等元数据

**为什么值得学**：M18 的第一条验收就是"@tool 装饰器从类型注解生成 JSON Schema"；OpenAI Agents SDK、LangChain、MCP SDK 的 @tool 都是这个原理，面试常让你讲"Schema 是怎么来的"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Tool Registry 的 Schema 是怎么生成的？
2. 为什么不手写工具 Schema？
3. 工具描述怎么写？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Tool Registry 工具注册表 | 一个 dict：工具名 → 实现函数 + 参数 Schema + 元数据（权限、超时……），整个平台只认它 |
| 装饰器 | 接收函数、返回函数的高阶函数，写在 def 上面的 @xxx（第 2 周学过） |
| JSON Schema | 描述 JSON 长什么样的标准格式，模型靠它知道工具要传哪些参数 |
| Annotated + Field | 在类型注解上附加说明和约束，比如 Annotated[int, Field(ge=1, description="返回条数")] |
| create_model | Pydantic 的函数，运行时动态造一个 BaseModel 类 |
| 元数据 | 工具的"附加属性"：权限等级、超时、是否幂等、属于哪个分组 |

**结论**：Tool Registry 让**函数签名成为唯一真相**：写一个带类型注解的函数，装饰器自动生成 Schema、记录元数据、挂进注册表。不手写 Schema，就不会出现"函数改了参数，Schema 忘了改"。以 pydantic 2.14.4 为准。

**1. 手写 Schema 的问题**

```
TOOLS = {"search_docs": search_docs}
SCHEMAS = [{"name": "search_docs", "parameters": {...手写 20 行...}}]   # 和函数签名是两份东西
```

函数加了个参数，Schema 没改，模型永远不会传它；Schema 写了 required，函数却有默认值，模型被迫每次都传。两份东西必然会漂移，就像前端手写 TS 类型去对接口，接口一改就对不上，所以大家才用 OpenAPI 生成类型。

**2. 装饰器里做了什么（今天的代码）**

1. `get_type_hints(fn, include_extras=True)` 拿到每个参数的类型。不加 include_extras，Annotated 里的 Field 描述会被丢掉。
2. `inspect.signature(fn)` 拿到默认值：没默认值的是必填（Pydantic 里用 `...` 表示），有默认值的进 default。
3. `create_model(name, **fields)` 动态造出参数模型。它一身两用：`model_json_schema()` 生成 Schema，`model_validate_json()` 校验模型传来的参数（明天讲）。
4. docstring 作为工具描述，和元数据一起存进注册表；**返回原函数**，不影响直接调用和单元测试。

**3. 类型注解到 Schema 的对应关系**

| Python 写法 | 生成的 Schema |
| --- | --- |
| query: str | "type": "string"，进 required |
| top_k: int = 5 | "type": "integer", "default": 5，不进 required |
| Annotated[int, Field(ge=1, le=20)] | "minimum": 1, "maximum": 20 |
| Literal["废弃", "误建", "合规"] | "enum": [...]，模型只能从里面选 |
| list[str] / 嵌套 BaseModel | "type": "array" / 进 $defs 引用 |

生成后删掉 `title`：模型用不上，还白花 token。能用 Literal 就别用 str，枚举是减少参数错误最便宜的办法。

**4. 工具描述怎么写，模型才会用对**

- 名字用动词 + 名词：`search_docs`、`create_ticket`，只用字母、数字、下划线、短横线。
- 描述写清**做什么、什么时候用、什么时候别用**，比如"检索当前租户知识库；问公司制度时使用，问实时数据时不要用"。
- 每个参数写含义和单位，危险工具在描述里写明"不可恢复"。
- 工具描述和 Schema 本身都占上下文。20 个工具可能就是几千 token，所以每个 Agent 只挂它需要的工具。

**5. Registry 还要管的事**：重名直接报错（今天代码最后一行），否则后注册的会悄悄覆盖前面的；按 Agent 配置过滤可见工具；元数据里放 level（read / write / danger，第 123 天用）、timeout（第 122 天用）、idempotent。

**6. 框架里是一样的思路**：OpenAI Agents SDK 的 `@function_tool`、LangChain 的 `@tool`、MCP Python SDK 的 `@mcp.tool()`（下周学）都是"装饰器 + 类型注解 + docstring → Schema"。自己写过一遍，换哪个框架都能看懂它在干什么。前端类比：zod 定义 schema，再用 zod-to-json-schema 导出，类型和校验是同一份。

**在 YokeAgent 里**：`yoke/tools/registry.py` 提供全局 `registry`，各业务模块用 `@registry.tool(level=...)` 注册；Agent 配置里写工具名列表，Runner 启动时用 `registry.openai_tools(names)` 拿到这个 Agent 能看到的 Schema。

**面试这样答：**我的 Tool Registry 用装饰器注册工具：装饰器读取函数签名和类型注解，用 Pydantic 的 create_model 动态生成参数模型，模型的 JSON Schema 发给大模型，同一个模型也用来校验参数，docstring 作为工具描述。这样函数签名就是唯一真相，不会出现 Schema 和实现漂移。注册表同时存权限等级、超时、是否幂等这些元数据，重名直接报错，每个 Agent 只暴露配置里的工具，控制上下文长度和误用概率。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day120_registry.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 120        # 打开这一天
node study-days/day.js 120 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with pydantic==2.14.4 python day120_registry.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class ToolSpec` |
| 14 | `class ToolRegistry` |
| 15 | `def __init__()` |
| 17 | `def tool()` |
| 18 | `def deco()` |
| 30 | `def openai_tools()` |
| 39 | `def get()` |
| 45 | `def search_docs()` |
| 51 | `def delete_agent()` |
| 61 | `def another()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# Tool Registry：@registry.tool 装饰器注册工具，从类型注解 + docstring 自动生成 OpenAI tools 的 JSON Schema
import inspect
import json
from typing import Annotated, Callable, Literal, get_type_hints
from pydantic import BaseModel, Field, create_model
```

#### 第 2 段 · 原文件第 7～12 行

```python
class ToolSpec(BaseModel):
    name: str
    description: str
    level: Literal["read", "write", "danger"]
    args_model: type[BaseModel]
    fn: Callable
```

#### 第 3 段 · 原文件第 14～29 行

```python
class ToolRegistry:
    def __init__(self):
        self._tools: dict[str, ToolSpec] = {}
    def tool(self, level: Literal["read", "write", "danger"] = "read", name: str | None = None):
        def deco(fn: Callable) -> Callable:
            tool_name = name or fn.__name__
            if tool_name in self._tools:  # 重名直接报错，避免后注册的悄悄覆盖前面的
                raise ValueError(f"工具重名：{tool_name}")
            hints = get_type_hints(fn, include_extras=True)  # include_extras 才能保留 Annotated 里的描述
            fields = {p.name: (hints[p.name], ... if p.default is p.empty else p.default)
                      for p in inspect.signature(fn).parameters.values()}
            model = create_model(f"{tool_name}_args", **fields)  # 参数模型：既生成 Schema，又负责校验
            doc = inspect.getdoc(fn) or ""
            self._tools[tool_name] = ToolSpec(name=tool_name, description=doc, level=level, args_model=model, fn=fn)
            return fn  # 原函数不变，照样能直接调用和单测
        return deco
```

#### 第 4 段 · 原文件第 30～40 行

```python
    def openai_tools(self) -> list[dict]:
        out = []
        for t in self._tools.values():
            schema = t.args_model.model_json_schema()
            schema.pop("title", None)
            for prop in schema.get("properties", {}).values():
                prop.pop("title", None)  # title 对模型没用，删掉省 token
            out.append({"type": "function", "function": {"name": t.name, "description": t.description, "parameters": schema}})
        return out
    def get(self, name: str) -> ToolSpec | None:
        return self._tools.get(name)
```

#### 第 5 段 · 原文件第 42 行

```python
registry = ToolRegistry()
```

#### 第 6 段 · 原文件第 44～48 行

```python
@registry.tool()
def search_docs(query: Annotated[str, Field(description="检索关键词")],
                top_k: Annotated[int, Field(ge=1, le=20, description="返回条数")] = 5) -> list[str]:
    """在租户知识库里检索文档片段"""
    return [f"{query} 片段 {i}" for i in range(top_k)]
```

#### 第 7 段 · 原文件第 50～53 行

```python
@registry.tool(level="danger")
def delete_agent(agent_id: str, reason: Literal["废弃", "误建", "合规"]) -> str:
    """删除一个 Agent 及其全部运行记录，不可恢复"""
    return f"已删除 {agent_id}"
```

#### 第 8 段 · 原文件第 55～65 行

```python
for spec in registry.openai_tools():  # 这就是发给模型的 tools 参数
    print(json.dumps(spec["function"], ensure_ascii=False))
print("等级:", {n: registry.get(n).level for n in ["search_docs", "delete_agent"]})
print("原函数还能直接调:", search_docs("退款", top_k=2))
try:
    @registry.tool(name="search_docs")
    def another(q: str) -> str:
        """重复注册"""
        return q
except ValueError as e:
    print(e)
```

### 参考输出（你的程序最后应该打印出这些）

```text
{"name": "search_docs", "description": "在租户知识库里检索文档片段", "parameters": {"properties": {"query": {"description": "检索关键词", "type": "string"}, "top_k": {"default": 5, "description": "返回条数", "maximum": 20, "minimum": 1, "type": "integer"}}, "required": ["query"], "type": "object"}}
{"name": "delete_agent", "description": "删除一个 Agent 及其全部运行记录，不可恢复", "parameters": {"properties": {"agent_id": {"type": "string"}, "reason": {"enum": ["废弃", "误建", "合规"], "type": "string"}}, "required": ["agent_id", "reason"], "type": "object"}}
等级: {'search_docs': 'read', 'delete_agent': 'danger'}
原函数还能直接调: ['退款 片段 0', '退款 片段 1']
工具重名：search_docs
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# search_docs 的 Schema 里 "required" 是？
```

- A. ["query", "top_k"]
- B. ["query"]
- C. []

<details><summary>答案与解析</summary>

**正确答案：B**。top_k 有默认值 5，不是必填，所以只有 query 进 required。

</details>

### 2. 先作答

reason: Literal["废弃", "误建", "合规"] 生成的 Schema 是？

- A. "type": "string"，不限制取值
- B. "enum": ["废弃", "误建", "合规"], "type": "string"
- C. "type": "literal"

<details><summary>答案与解析</summary>

**正确答案：B**。Literal 会变成 enum，模型只能从中选一个，这是减少参数错误的好办法。

</details>

### 3. 先作答

get_type_hints(fn) 不传 include_extras=True 会怎样？

- A. 报错
- B. Annotated 被剥掉，Field 里的描述和约束丢失
- C. 没有任何区别

<details><summary>答案与解析</summary>

**正确答案：B**。默认会把 Annotated[int, Field(...)] 还原成 int，生成的 Schema 里就没有 description 和 minimum / maximum 了。

</details>

### 4. 看代码，猜输出

```python
# 今天代码最后：用 name="search_docs" 再注册一个工具
# 输出是？
```

- A. 静默覆盖旧工具
- B. 工具重名：search_docs
- C. 自动改名为 search_docs_2

<details><summary>答案与解析</summary>

**正确答案：B**。注册表里重名直接抛 ValueError，避免后注册的工具悄悄覆盖前面的。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Tool Registry 的 Schema 是怎么生成的？</summary>

装饰器读取签名和类型注解（include_extras 保留 Annotated），用 Pydantic create_model 造参数模型，model_json_schema() 导出，docstring 作描述。

</details>

<details><summary>2. 为什么不手写工具 Schema？</summary>

手写的 Schema 和函数签名是两份东西，一定会漂移；从类型注解生成，签名就是唯一真相，同一个模型还能做参数校验。

</details>

<details><summary>3. 工具描述怎么写？</summary>

动词 + 名词命名；写清做什么、什么时候用和不用；参数写含义和单位；多用枚举；每个 Agent 只挂需要的工具。

</details>

## 动手任务

运行今天的代码，然后：① 给 `tool()` 加 `timeout: float = 10.0` 和 `idempotent: bool = True` 两个元数据；② 实现 `openai_tools(names: list[str] | None = None)`，只导出指定的工具，传了不存在的名字要报错；③ 注册一个参数是嵌套模型的工具 `create_ticket(ticket: TicketIn)`，打印它的 Schema，观察 `$defs`。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天用装饰器 + Pydantic 实现了 Tool Registry，从类型注解自动生成 JSON Schema（粘贴代码）。请你扮演面试官：先让我讲清楚 Schema 是怎么从函数签名生成的，再追问"手写 Schema 有什么问题""工具很多时怎么办""工具描述怎么写"。一次只问一个问题，等我回答后指出漏掉的点，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 120 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day119](../Day119/README.md) ｜ [总目录](../INDEX.md) ｜ [Day121 →](../Day121/README.md)
