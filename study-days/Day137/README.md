# Day 137 · Reducer 与状态合并

> 第 20 周 · LangGraph（上） ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-29（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 LangGraph 的状态合并规则：默认覆盖、用 Annotated 指定 reducer，会用 operator.add、add_messages 和自定义 reducer，能写并行分支再汇合

**为什么值得学**：并行检索、多 Agent 写同一份结果、消息历史累积，都靠 reducer；"同一步两个节点写同一个字段会怎样"是 LangGraph 面试的经典追问

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 同一个超级步里两个节点写同一个字段会怎样？
2. add_messages 有哪三种行为？
3. 自定义 reducer 要注意什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Reducer 合并函数 | (旧值, 新值) → 合并后的值，决定多次写入同一个字段时怎么合并 |
| Annotated | Python 的类型标注语法，`Annotated[list[str], operator.add]` 把 reducer 挂到字段上 |
| add_messages | 消息列表专用 reducer：新 id 追加、同 id 替换、RemoveMessage 删除 |
| fan-out / fan-in | 一个节点同时触发多个节点（分叉），多个节点都完成后再进入下一个（汇合） |
| InvalidUpdateError | 没有 reducer 的字段在同一个超级步被写了多次时抛出的错误 |
| Overwrite | 绕过 reducer、直接覆盖字段的包装，用来清空累积的列表 |

**结论**：没写 reducer 的字段**后写覆盖**，而且同一个超级步里只能被写一次，两个并行节点都写就抛 `InvalidUpdateError`；想累积或合并，就用 `Annotated[类型, reducer]` 声明合并方式。前端类比：Redux 里每个 slice 有自己的 reducer；或者 React 的 `setState(prev => [...prev, item])`，用函数式更新避免覆盖别人的修改。

**1. 三种常用 reducer**

| 写法 | 效果 | 适合 |
| --- | --- | --- |
| 不写（默认） | 新值覆盖旧值；同一步多次写入报错 | question、status、cursor 这类单值 |
| `Annotated[list, operator.add]` | 列表拼接：旧 + 新 | 检索结果、执行轨迹 trace |
| `Annotated[list, add_messages]` | 按消息 id 追加、替换、删除 | 对话历史，LangGraph 内置的 MessagesState 就是这个 |
| 自定义函数 | 任意 (旧, 新) → 值 | 字典合并、去重、取最大值、只保留最近 N 条 |

**2. 并行分支和汇合**

```
g.add_edge(START, "search_kb")                       # START 同时连两个节点 = 分叉
g.add_edge(START, "search_web")
g.add_edge(["search_kb", "search_web"], "summarize") # 两个都完成才进入 summarize = 汇合
```

- 两个检索节点在**同一个超级步**里运行，它们对 `hits` 和 `cost` 的写入在这一步结束时按 reducer 合并。今天的输出是 `['cache:旧结果', 'kb:退款规则', 'web:消费者权益法']`：初始输入的值也参与合并，排在最前。
- 同一步内多个写入按任务的固定顺序合并，所以多次运行结果一样，测试可以稳定断言。但不要让业务依赖"谁先谁后"，reducer 最好与顺序无关（比如合并后再排序）。
- 汇合要用 `add_edge([a, b], c)` 这种列表写法。如果写成两条单独的边 a→c、b→c，c 的触发时机会不同，在分支长度不一样时容易出现 c 执行两次。

**3. add_messages 的细节**

- 新消息 id 不存在就追加；id 已存在就**替换**（今天代码把 a1 的"找到 2 条"替换成"找到 3 条"）；传 `RemoveMessage(id=...)` 就删除。
- 没有 id 的消息会被自动分配一个 uuid，所以打印消息时不要打印 id（每次都不一样）。今天的代码手动指定了 id，输出才稳定。
- 删除和替换是做"上下文裁剪"的基础：第 16 周学的消息裁剪、摘要压缩，在 LangGraph 里就是一个节点返回 RemoveMessage 加一条摘要消息。

**4. 自定义 reducer 的规则**

- 签名是 `(old, new) -> merged`，必须是**纯函数**，不要原地修改 old，返回新对象。
- 初始输入也会经过 reducer。今天代码里初始 `cost={"llm": 1}` 和两个节点的结果合并成 `{'llm': 1, 'kb': 3, 'web': 8}`。
- 累积型字段会越来越长（比如 trace），要有清理手段：1.3.2 提供 `langgraph.types.Overwrite`，节点返回 `{"hits": Overwrite([])}` 可以绕过 reducer 直接重置；也可以写一个只保留最近 N 条的 reducer。

**5. 在 YokeAgent 里**：RunState 的 `trace` 和 `messages` 用 reducer 累积，`status`、`cursor` 用默认覆盖；并行调用多个只读工具时，结果写进带 reducer 的 `observations` 字段，再由汇合节点统一交给模型。

**面试这样答：**LangGraph 的每个状态字段都有合并规则：默认后写覆盖，而且同一个超级步只允许写一次，两个并行节点写同一个普通字段会抛 InvalidUpdateError。需要累积时用 Annotated 给字段挂 reducer，比如 operator.add 拼接列表、add_messages 管理消息历史，它按消息 id 追加、替换或删除；也可以自定义纯函数做字典合并、去重。并行分支是从一个节点连出多条边，汇合用 add_edge 传节点列表，同一步的写入按固定顺序合并，结果可复现。累积字段要有清理手段，比如返回 Overwrite 或写限长的 reducer。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day137_reducer.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 137        # 打开这一天
node study-days/day.js 137 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 --with langchain-core==1.9.4 python day137_reducer.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `def merge_dict()` |
| 14 | `class State` |
| 21 | `def search_kb()` |
| 25 | `def search_web()` |
| 29 | `def summarize()` |
| 54 | `class Bad` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Reducer：多个节点写同一个字段时怎么合并（以 langgraph==1.3.2 + langchain-core==1.9.4 为准）
import operator
from typing import Annotated, TypedDict
```

#### 第 2 段 · 原文件第 5～7 行

```python
from langchain_core.messages import AIMessage, HumanMessage, RemoveMessage
from langgraph.errors import InvalidUpdateError
from langgraph.graph import END, START, StateGraph, add_messages
```

#### 第 3 段 · 原文件第 10～11 行

```python
def merge_dict(old: dict, new: dict) -> dict:  # 自定义 reducer：(旧值, 新值) -> 合并后的值
    return {**old, **new}
```

#### 第 4 段 · 原文件第 14～18 行

```python
class State(TypedDict):
    query: str  # 没写 reducer：后写覆盖前写，同一步两个节点都写会报错
    hits: Annotated[list[str], operator.add]  # 列表拼接
    cost: Annotated[dict[str, int], merge_dict]  # 字典合并
    messages: Annotated[list, add_messages]  # 消息专用：追加、按 id 替换、删除
```

#### 第 5 段 · 原文件第 21～22 行

```python
def search_kb(s: State) -> dict:
    return {"hits": ["kb:退款规则"], "cost": {"kb": 3}}
```

#### 第 6 段 · 原文件第 25～26 行

```python
def search_web(s: State) -> dict:
    return {"hits": ["web:消费者权益法"], "cost": {"web": 8}}
```

#### 第 7 段 · 原文件第 29～30 行

```python
def summarize(s: State) -> dict:
    return {"messages": [AIMessage(content=f"找到 {len(s['hits'])} 条", id="a1")]}
```

#### 第 8 段 · 原文件第 33～45 行

```python
g = StateGraph(State)
g.add_node("search_kb", search_kb)
g.add_node("search_web", search_web)
g.add_node("summarize", summarize)
g.add_edge(START, "search_kb")  # START 同时连两个节点 = 并行分支（fan-out）
g.add_edge(START, "search_web")
g.add_edge(["search_kb", "search_web"], "summarize")  # 两个都完成再汇合（fan-in）
g.add_edge("summarize", END)
out = g.compile().invoke({"query": "退款", "hits": ["cache:旧结果"], "cost": {"llm": 1},
                          "messages": [HumanMessage(content="怎么退款", id="h1")]})
print("hits:", out["hits"])
print("cost:", out["cost"])
print("messages:", [(m.id, m.content) for m in out["messages"]])
```

#### 第 9 段 · 原文件第 47～50 行

```python
# add_messages 的三种行为：新 id 追加，同 id 替换，RemoveMessage 删除
old = [HumanMessage(content="怎么退款", id="h1"), AIMessage(content="找到 2 条", id="a1")]
print("同 id 替换:", [m.content for m in add_messages(old, [AIMessage(content="找到 3 条", id="a1")])])
print("删除 h1  :", [m.id for m in add_messages(old, [RemoveMessage(id="h1")])])
```

#### 第 10 段 · 原文件第 53～55 行

```python
# 反例：没有 reducer 的字段在同一步被两个并行节点写入
class Bad(TypedDict):
    query: str
```

#### 第 11 段 · 原文件第 58～66 行

```python
bad = StateGraph(Bad)
bad.add_node("a", lambda s: {"query": "A 改写"})
bad.add_node("b", lambda s: {"query": "B 改写"})
bad.add_edge(START, "a")
bad.add_edge(START, "b")
try:
    bad.compile().invoke({"query": "退款"})
except InvalidUpdateError as e:
    print("InvalidUpdateError:", str(e).splitlines()[0])
```

### 参考输出（你的程序最后应该打印出这些）

```text
hits: ['cache:旧结果', 'kb:退款规则', 'web:消费者权益法']
cost: {'llm': 1, 'kb': 3, 'web': 8}
messages: [('h1', '怎么退款'), ('a1', '找到 3 条')]
同 id 替换: ['怎么退款', '找到 3 条']
删除 h1  : ['a1']
InvalidUpdateError: At key 'query': Can receive only one value per step. Use an Annotated key to handle multiple values.
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码：hits 用 operator.add，初始值 ["cache:旧结果"]
# search_kb 和 search_web 并行写 hits
print(out["hits"])
```

- A. ['kb:退款规则', 'web:消费者权益法']
- B. ['cache:旧结果', 'kb:退款规则', 'web:消费者权益法']
- C. ['web:消费者权益法']

<details><summary>答案与解析</summary>

**正确答案：B**。初始输入也经过 reducer，两个并行节点的结果在这一步结束时拼接到后面。

</details>

### 2. 看代码，猜输出

```python
class Bad(TypedDict):
    query: str        # 没有 reducer
# 节点 a、b 并行，都返回 {"query": ...}
```

- A. 后执行的那个覆盖
- B. 抛 InvalidUpdateError：Can receive only one value per step
- C. 两个值拼成列表

<details><summary>答案与解析</summary>

**正确答案：B**。默认通道同一步只能接收一个值，并行写入要声明 reducer。

</details>

### 3. 看代码，猜输出

```python
old = [Human(id="h1"), AI("找到 2 条", id="a1")]
add_messages(old, [AI("找到 3 条", id="a1")])
# 结果的 content 列表是？
```

- A. ['怎么退款', '找到 2 条', '找到 3 条']
- B. ['怎么退款', '找到 3 条']
- C. ['找到 3 条']

<details><summary>答案与解析</summary>

**正确答案：B**。同 id 的消息被替换而不是追加。

</details>

### 4. 先作答

自定义 reducer merge_dict(old, new)，初始 cost={"llm": 1}，两个节点分别返回 {"kb": 3}、{"web": 8}，最终 cost 是？

- A. {'kb': 3, 'web': 8}
- B. {'llm': 1, 'kb': 3, 'web': 8}
- C. {'web': 8}

<details><summary>答案与解析</summary>

**正确答案：B**。初始值参与合并，两个节点的结果依次合并进去。

</details>

### 5. 先作答

trace 用 operator.add 累积，某个节点想把它清空，在 1.3.2 里怎么写？

- A. return {"trace": []}
- B. return {"trace": Overwrite([])}
- C. del s["trace"]

<details><summary>答案与解析</summary>

**正确答案：B**。返回空列表会被 operator.add 拼接，等于没变；Overwrite 绕过 reducer 直接覆盖。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 同一个超级步里两个节点写同一个字段会怎样？</summary>

没有 reducer 的字段抛 InvalidUpdateError；有 reducer 的字段按 reducer 合并，顺序固定、结果可复现。

</details>

<details><summary>2. add_messages 有哪三种行为？</summary>

新 id 追加，同 id 替换，RemoveMessage 删除；没 id 的消息会自动分配 uuid。

</details>

<details><summary>3. 自定义 reducer 要注意什么？</summary>

签名 (旧, 新) → 合并值，必须是纯函数、不原地修改；初始输入也会经过它；累积字段要有 Overwrite 或限长等清理手段。

</details>

## 动手任务

写一个"三路检索"图：`search_kb`、`search_web`、`search_faq` 并行，结果写进 `hits`，然后汇合到 `rerank`。要求：① 自定义 reducer `dedupe_add`，合并时按文档 id 去重并保持首次出现的顺序（让两路返回同一篇文档来验证）；② `rerank` 只保留前 2 条，用 `Overwrite` 写回 hits；③ 用 `add_messages` 维护一条 AI 消息，rerank 后用同一个 id 更新它的内容。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 LangGraph 的 reducer：默认覆盖、InvalidUpdateError、operator.add、add_messages、自定义 reducer、Overwrite、并行分支与汇合。请你扮演面试官，从"同一步两个节点写同一个字段会怎样"开始，一路追问到"消息历史太长怎么用 reducer 裁剪""reducer 为什么要是纯函数""并行结果顺序能不能依赖"。每次只问一个问题，我答完你点评并追问更深一层，不要直接讲答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 137 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day136](../Day136/README.md) ｜ [总目录](../INDEX.md) ｜ [Day138 →](../Day138/README.md)
