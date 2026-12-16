# Day 165 · 工具调用节点与子图

> 第 24 周 · LangGraph 可控工作流 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-03（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 ToolNode + tools_condition 搭出"模型 → 工具 → 模型"的工具调用循环，看懂 AIMessage.tool_calls 和 ToolMessage 的结构，正确配置工具错误处理

**为什么值得学**：工具调用节点就是 LangGraph 版的 Agent Loop 核心；面试会问"工具报错时图会怎样""怎么在工具节点里加权限检查"，M24 也要用它重写 Runtime

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：python，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `uv --version`，没有就 `brew install uv`
- 第三方库由 `check` 按固定版本自动安装，不用手动 pip
- 在仓库根目录运行命令

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 165`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 165 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 165 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `ModuleNotFoundError` | 用 `uv run` 或课程的 `check` 运行；不要用系统 python3 |
| `IndentationError` | 统一 4 个空格，不要 Tab 和空格混用 |
| `SyntaxError: invalid character` | 检查中文引号、全角空格、全角冒号 |
| `AttributeError` | 先 `print(type(x))` 看对象类型，再核对库版本和 API |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 165 天：工具调用节点与子图」，阶段目标：能用 ToolNode + tools_condition 搭出"模型 → 工具 → 模型"的工具调用循环，看懂 AIMessage.tool_calls 和 ToolMessage 的结构，正确配置工具错误处理。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. LangGraph 的工具调用循环怎么搭？
2. ToolNode 默认怎么处理工具异常？
3. 什么时候不用 ToolNode，自己写工具节点？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| AIMessage.tool_calls | 模型想调用的工具列表，每项有 name、args、id |
| ToolMessage | 工具执行结果，用 tool_call_id 对应到某次调用，status 是 success 或 error |
| ToolNode | LangGraph 预置节点：读最后一条 AIMessage 的 tool_calls，执行对应工具，返回 ToolMessage |
| tools_condition | 预置路由函数：最后一条消息有 tool_calls 就去 tools 节点，否则结束 |
| @tool | langchain-core 的装饰器，从类型注解和 docstring 生成工具 Schema |
| handle_tool_errors | ToolNode 的参数，决定哪些异常被转成错误消息回给模型 |

**结论**：工具调用循环在图里只有两个节点、三条边：`model` 产出带 tool_calls 的 AIMessage → `tools_condition` 判断要不要调工具 → `ToolNode` 执行并返回 ToolMessage → 回到 `model`。这就是第 17 周手写的 Agent Loop，只是循环和消息拼接交给了框架。以 **langgraph==1.3.2 + langchain-core==1.9.4** 为准。

**1. 图的结构**

```
g = StateGraph(MessagesState)              # 内置状态：messages 字段带 add_messages reducer
g.add_node("model", fake_model)
g.add_node("tools", ToolNode(TOOLS, handle_tool_errors=on_tool_error))
g.add_edge(START, "model")
g.add_conditional_edges("model", tools_condition)   # 有 tool_calls → "tools"，否则 → END
g.add_edge("tools", "model")               # 工具结果回到模型
```

今天的 `fake_model` 是确定的假模型：按已有 ToolMessage 的数量走剧本，但返回的 AIMessage 结构和真实模型一模一样。接真实模型时换成 `llm.bind_tools(TOOLS).invoke(s["messages"])`，其余代码不变。

**2. 消息结构**

| 消息 | 关键字段 | 对应 OpenAI 格式 |
| --- | --- | --- |
| AIMessage | content、tool_calls=[{name, args, id, type}] | assistant 消息的 tool_calls（arguments 是 JSON 字符串，这里 args 已解析成 dict） |
| ToolMessage | content、tool_call_id、status | role=tool 的消息 |

每个 tool_call 的 id 必须有对应的 ToolMessage，否则下一次调用真实模型会报错（第 18 周讲过）。ToolNode 会保证这一点，包括工具报错时也会返回一条 status=error 的 ToolMessage。

**3. 并行工具调用**

一条 AIMessage 里有多个 tool_calls 时（第 18 周的并行工具调用），ToolNode 并发执行它们（同步工具在线程池里跑），返回结果的顺序和调用顺序一致。今天的第 1 轮同时查 A100 和 A999，输出里 c1、c2 按顺序返回。

**4. 错误处理：最容易踩的坑**

| handle_tool_errors | 行为 |
| --- | --- |
| 默认值 | **只兜住参数不合法**（模型传错参数），转成错误消息；工具**执行时**抛出的业务异常会**重新抛出**，整张图中断 |
| True | 所有异常都转成错误消息 |
| 字符串 | 所有异常都返回这段固定文本 |
| 函数 `def f(e: ValueError) -> str` | 按参数的类型注解只处理这类异常，返回值作为错误消息 |
| False | 不处理，全部抛出 |

今天的代码最初没配这个参数，A999 不存在时 `ValueError` 直接让整张图崩了；配上 `on_tool_error` 后变成 `status=error` 的 ToolMessage，模型看到后只给 A100 退款，并告诉用户核对单号。这和第 18 周"错误回传给模型，而不是让 Agent 崩溃"是同一个原则。建议：预期内的业务异常定义成专门的类型交给 handler；真正的 bug 让它抛出去，被监控发现。

**5. 什么时候自己写工具节点**

- ToolNode 适合"拿到就执行"的工具。YokeAgent 需要在执行前做**权限分级和人工确认**（第 18 周）、调 MCP 工具（第 130 天）、记审计日志、裁剪超长结果，这时自己写一个节点更清楚：读最后一条 AIMessage 的 tool_calls，逐个检查权限、执行、包成 ToolMessage 返回。
- MCP 工具也可以先转换成 LangChain 工具再交给 ToolNode，社区有 langchain-mcp-adapters 这类包；但自己写节点能把 Host 侧的权限控制放在一处。
- 以 1.3.2 为准，`langgraph.prebuilt.create_react_agent` 已标记弃用（源码提示迁移到 `langchain.agents.create_agent`）。理解今天这两个节点的结构，比记住某个封装函数更重要。

**面试这样答：**LangGraph 里的工具循环是两个节点：模型节点返回带 tool_calls 的 AIMessage，tools_condition 判断有调用就去 ToolNode，ToolNode 按调用执行工具、返回带 tool_call_id 的 ToolMessage，再回到模型，直到模型不再调工具。多个 tool_calls 会并发执行，结果按调用顺序返回。要注意 ToolNode 默认只把参数错误转成消息，业务异常会抛出让图中断，所以我会给预期内的异常配 handle_tool_errors，转成 status=error 的消息让模型自己处理。需要权限确认、审计、MCP 路由时，我自己写工具节点，把这些检查集中在一处。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day138_toolnode.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 165        # 打开这一天
node study-days/day.js 165 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 --with langchain-core==1.9.4 python day138_toolnode.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 11 | `def get_order()` |
| 19 | `def refund()` |
| 27 | `def on_tool_error()` |
| 31 | `def fake_model()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# 工具调用节点：假模型节点产出 tool_calls -> ToolNode 执行 -> 结果回到模型（langgraph==1.3.2 + langchain-core==1.9.4）
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from langchain_core.tools import tool
from langgraph.graph import START, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition
```

#### 第 2 段 · 原文件第 7 行

```python
ORDERS = {"A100": "已发货", "A200": "待付款"}
```

#### 第 3 段 · 原文件第 10～15 行

```python
@tool
def get_order(order_id: str) -> str:
    """查询订单状态"""
    if order_id not in ORDERS:
        raise ValueError(f"订单 {order_id} 不存在")
    return f"{order_id} {ORDERS[order_id]}"
```

#### 第 4 段 · 原文件第 18～21 行

```python
@tool
def refund(order_id: str, amount: int) -> str:
    """发起退款，amount 单位是分"""
    return f"{order_id} 退款 {amount / 100:.2f} 元已受理"
```

#### 第 5 段 · 原文件第 24 行

```python
TOOLS = [get_order, refund]
```

#### 第 6 段 · 原文件第 27～28 行

```python
def on_tool_error(e: ValueError) -> str:  # 默认只兜住"参数不合法"；业务异常要自己声明，否则整张图崩掉
    return f"工具报错：{e}。请换个参数或告诉用户。"
```

#### 第 7 段 · 原文件第 31～41 行

```python
def fake_model(s: MessagesState) -> dict:
    """假模型：看最后几条 ToolMessage 决定下一步，结构和真实模型返回的 AIMessage 一样"""
    results = [m for m in s["messages"] if isinstance(m, ToolMessage)]
    if not results:  # 第 1 轮：一次返回两个工具调用（并行工具调用）
        calls = [{"name": "get_order", "args": {"order_id": "A100"}, "id": "c1"},
                 {"name": "get_order", "args": {"order_id": "A999"}, "id": "c2"}]
        return {"messages": [AIMessage(content="", tool_calls=calls)]}
    if len(results) == 2:  # 第 2 轮：看到 A999 报错，只给 A100 退款
        return {"messages": [AIMessage(content="", tool_calls=[
            {"name": "refund", "args": {"order_id": "A100", "amount": 2990}, "id": "c3"}])]}
    return {"messages": [AIMessage(content="A100 已退款 29.90 元；A999 查无此单，请核对单号。")]}
```

#### 第 8 段 · 原文件第 44～50 行

```python
g = StateGraph(MessagesState)
g.add_node("model", fake_model)
g.add_node("tools", ToolNode(TOOLS, handle_tool_errors=on_tool_error))  # 执行 tool_calls，结果包成 ToolMessage
g.add_edge(START, "model")
g.add_conditional_edges("model", tools_condition)  # 有 tool_calls 去 tools，否则结束
g.add_edge("tools", "model")  # 工具结果回到模型：这就是 Agent Loop
app = g.compile()
```

#### 第 9 段 · 原文件第 52～61 行

```python
print("工具 Schema:", get_order.name, get_order.args)
for chunk in app.stream({"messages": [HumanMessage(content="A100 和 A999 帮我退款")]}, stream_mode="updates"):
    for node, update in chunk.items():
        for m in update["messages"]:
            if isinstance(m, AIMessage) and m.tool_calls:
                print(f"[{node}] 调用", [(c["name"], c["args"]) for c in m.tool_calls])
            elif isinstance(m, ToolMessage):
                print(f"[{node}] {m.tool_call_id} status={m.status} -> {m.content}")
            else:
                print(f"[{node}] 回答: {m.content}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
工具 Schema: get_order {'order_id': {'title': 'Order Id', 'type': 'string'}}
[model] 调用 [('get_order', {'order_id': 'A100'}), ('get_order', {'order_id': 'A999'})]
[tools] c1 status=success -> A100 已发货
[tools] c2 status=error -> 工具报错：订单 A999 不存在。请换个参数或告诉用户。
[model] 调用 [('refund', {'order_id': 'A100', 'amount': 2990})]
[tools] c3 status=success -> A100 退款 29.90 元已受理
[model] 回答: A100 已退款 29.90 元；A999 查无此单，请核对单号。
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码：一条 AIMessage 里有 c1 查 A100、c2 查 A999
# 配了 on_tool_error(e: ValueError)，c2 的输出是？
```

- A. 整张图抛 ValueError 中断
- B. c2 status=error -&gt; 工具报错：订单 A999 不存在。请换个参数或告诉用户。
- C. c2 被跳过，没有 ToolMessage

<details><summary>答案与解析</summary>

**正确答案：B**。handler 按 ValueError 类型捕获，把返回值作为 status=error 的 ToolMessage 回给模型。

</details>

### 2. 先作答

ToolNode(TOOLS) 不配 handle_tool_errors，工具执行时抛出 ValueError，会怎样？

- A. 自动转成错误 ToolMessage
- B. 异常重新抛出，整张图中断
- C. 静默忽略

<details><summary>答案与解析</summary>

**正确答案：B**。以 1.3.2 为准，默认只处理参数不合法的调用错误，执行时的业务异常会抛出。

</details>

### 3. 先作答

tools_condition 在最后一条 AIMessage 没有 tool_calls 时返回？

- A. "tools"
- B. END（结束）
- C. "model"

<details><summary>答案与解析</summary>

**正确答案：B**。没有工具要调用就说明模型给出了最终回答，图结束。

</details>

### 4. 先作答

模型一次返回 3 个 tool_calls，ToolNode 返回的 ToolMessage 顺序是？

- A. 按完成先后
- B. 和 tool_calls 的顺序一致
- C. 随机

<details><summary>答案与解析</summary>

**正确答案：B**。ToolNode 并发执行但按调用顺序收集结果，每条用 tool_call_id 对应。

</details>

### 5. 先作答

YokeAgent 需要在执行危险工具前暂停等用户确认，最合适的做法是？

- A. 直接用 ToolNode
- B. 自己写工具节点，执行前按权限分级检查，危险工具先转去确认流程
- C. 在工具函数里 input() 等用户输入

<details><summary>答案与解析</summary>

**正确答案：B**。权限检查属于 Host 侧逻辑，集中写在自定义工具节点里；下周会用 interrupt 实现真正的暂停。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. LangGraph 的工具调用循环怎么搭？</summary>

model 节点返回带 tool_calls 的 AIMessage → tools_condition 判断 → ToolNode 执行并返回 ToolMessage → 回到 model，直到没有 tool_calls。

</details>

<details><summary>2. ToolNode 默认怎么处理工具异常？</summary>

只把参数不合法转成错误消息，执行时的业务异常会抛出让图中断；预期内的异常要用 handle_tool_errors 转成 status=error 的 ToolMessage。

</details>

<details><summary>3. 什么时候不用 ToolNode，自己写工具节点？</summary>

需要权限分级和人工确认、审计、MCP 路由、结果裁剪时，自己读 tool_calls 逐个检查执行，逻辑集中在一处。

</details>

## 动手任务

把今天的 `ToolNode` 换成**自己写的工具节点** `guarded_tools`：读最后一条 AIMessage 的 tool_calls，`refund` 视为危险工具，金额超过 10000 分时不执行，返回一条 status=error 的 ToolMessage："金额过大，需要人工确认"；其他工具正常执行，异常转成错误消息。然后改假模型剧本，让它申请一笔 20000 分的退款，验证被拦截。交付：代码 + 输出 + 一句话说明自定义节点比 ToolNode 多做了什么。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我用 LangGraph 的 ToolNode 和 tools_condition 搭了工具调用循环，了解 AIMessage.tool_calls、ToolMessage、并行调用和 handle_tool_errors。请你扮演面试官，围绕"工具节点"连续追问：tool_call_id 对不上会怎样、默认错误处理有什么坑、并行工具里一个超时怎么办、权限确认放在哪、MCP 工具怎么接进来。每次只问一个问题，我答完你再点评，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 165 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day164](../Day164/README.md) ｜ [总目录](../INDEX.md) ｜ [Day166 →](../Day166/README.md)
