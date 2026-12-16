# Day 162 · 为什么需要状态图

> 第 24 周 · LangGraph 可控工作流 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-31（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清手写 Agent Loop 在流程变复杂后有哪些痛点，状态图（共享状态 + 节点 + 边）怎么解决，以及 LangGraph 在技术栈里的位置

**为什么值得学**："为什么用 LangGraph，和自己写 while 循环有什么区别"是 Agent 面试必问题；YokeAgent 这两周要把 Runtime 换成 LangGraph，下周的暂停恢复、人工审批都建立在状态图之上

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
- `node study-days/day.js 162`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 162 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 162 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 162 天：为什么需要状态图」，阶段目标：能说清手写 Agent Loop 在流程变复杂后有哪些痛点，状态图（共享状态 + 节点 + 边）怎么解决，以及 LangGraph 在技术栈里的位置。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么用状态图，而不是手写 while 循环？
2. LangGraph 是怎么执行的？
3. 什么时候不该用 LangGraph？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 状态图 State Graph | 用"节点 + 边"描述流程，所有节点读写同一份共享状态 |
| 节点 Node | 一个普通函数：读当前状态，返回要修改的字段 |
| 边 Edge | 节点之间的连线，决定下一步执行谁；条件边根据状态选择去向 |
| State 状态 | 整张图共享的一份数据，像前端的全局 store |
| 超级步 super-step | LangGraph 的执行单位：一轮里运行所有被触发的节点，结束时统一合并它们的更新 |
| Checkpoint 检查点 | 每个超级步结束后保存的状态快照，用来暂停、恢复、回放（第 24 周） |

**结论**：流程简单时，手写 while 循环最清楚。一旦有分支、重试、人工审批、暂停恢复、并行，控制流就散落在 if / else 和各种标志位里，难测、难观测、难恢复。状态图把"**做什么**"（节点函数）和"**下一步去哪**"（边）分开，状态集中放在一个 State 里，调度、流式输出、持久化交给框架。前端类比：手写循环像用一堆 useState 加 if 管理多步表单；状态图像 XState 状态机，或者 Redux 的"单一 store + 纯函数更新"。

**1. 手写循环的痛点（第 17 周写过的 Agent Loop 都会遇到）**

| 新需求 | 手写循环 | 状态图 |
| --- | --- | --- |
| 金额大于 1000 要人工审核 | 在循环里再嵌一层 if，改动核心循环 | 加一个 review 节点 + 一条条件边 |
| 进程崩溃后从第 5 步继续 | 自己设计怎么序列化所有局部变量 | 每个超级步自动存 checkpoint（第 24 周） |
| 前端实时显示执行到哪一步 | 到处手动 yield 事件 | `stream(stream_mode="updates")` 自带 |
| 两路检索并行再合并 | 自己 gather，自己合并结果 | 两条边 + reducer（第 137 天） |
| 给产品画流程图 | 手画，代码改了图没改 | `get_graph()` 从代码生成 |

今天的代码用同一个"退款"流程写了两遍，结果完全一样。区别在于：图版本的流转规则全部集中在 `add_edge` / `add_conditional_edges` 几行里，还能直接画出结构、逐步观察每个节点改了哪些字段。

**2. LangGraph 是什么**

- LangChain 团队开源的底层编排库，专门用来写**有状态、多步骤、可能循环**的 LLM 应用。它不绑定模型，节点里调 OpenAI、调 MCP 工具、跑普通 Python 都行。本周所有代码的节点都是确定的假逻辑。
- 执行模型参考了 Google 的 Pregel：按**超级步**推进。每一步运行所有被触发的节点，节点返回的更新在这一步结束时统一合并进 State，再根据边决定下一步触发哪些节点。这也是它能做并行、能在每一步存 checkpoint 的原因。
- 版本：本周以 **langgraph==1.3.2** 为准。1.x 是稳定版，API 和网上很多 0.x 教程有出入，比如 `langgraph.prebuilt.create_react_agent` 在 1.x 已标记弃用，源码提示迁移到 `langchain.agents.create_agent`。写代码前先在本机试，不要凭记忆。

**3. 什么时候不用状态图**

- 一次模型调用 + 固定后处理：普通函数就够了。
- 线性的三四步、不需要暂停恢复：普通函数顺序调用，更好读。
- 团队没人熟悉 LangGraph、流程又很稳定：引入框架的学习成本可能大于收益。第 24 周会专门讲"Workflow 还是 Agent"。

**4. 三种方案怎么选**

|  | 手写 Runtime | LangGraph | Temporal 这类工作流引擎 |
| --- | --- | --- | --- |
| 上手 | 最快，完全可控 | 中等，要理解状态和 reducer | 较重，要部署服务 |
| 分支 / 循环 | if / while 手写 | 条件边 | 代码里写，引擎负责重放 |
| 暂停恢复 | 自己实现 | checkpoint + interrupt | 原生支持，最可靠 |
| 适合 | 流程简单、要极致控制 | Agent 的推理循环、人机协作 | 跨天的长任务、强可靠性（第 27 周） |

YokeAgent 的路线：第 17～18 周先手写，弄懂原理；第 20～21 周换 LangGraph，拿到状态管理和持久化；第 27 周再讨论长任务要不要交给工作流引擎。面试时能说清"每一步为什么换"，比用了什么框架更重要。

**面试这样答：**手写 Agent Loop 在流程简单时最直接，但加上分支、重试、人工审批、暂停恢复和并行之后，控制流会散落在 if 和标志位里，难测试也难恢复。状态图把节点要做的事和流转规则分开：状态集中在一个 State 里，节点只返回要改的字段，边决定下一步。LangGraph 按超级步执行，每一步合并节点的更新，所以天然支持并行、逐步流式输出，以及每一步存 checkpoint 做暂停恢复。我的做法是先手写弄懂原理，再换 LangGraph，流程很简单的地方仍然用普通函数。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day134_why_graph.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 162        # 打开这一天
node study-days/day.js 162 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 python day134_why_graph.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class State` |
| 14 | `def hand_written()` |
| 30 | `def classify()` |
| 34 | `def review()` |
| 38 | `def refund()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 同一个"退款 Agent"流程：手写 while 循环 vs LangGraph 状态图（以 langgraph==1.3.2 为准）
from typing import TypedDict
```

#### 第 2 段 · 原文件第 4 行

```python
from langgraph.graph import END, START, StateGraph
```

#### 第 3 段 · 原文件第 7～10 行

```python
class State(TypedDict):
    amount: int
    tries: int
    trace: list[str]
```

#### 第 4 段 · 原文件第 13～26 行

```python
# ---------- 写法 1：手写循环，流程藏在 if / while 里 ----------
def hand_written(amount: int) -> list[str]:
    s: State = {"amount": amount, "tries": 0, "trace": []}
    step = "classify"
    while step != "done":
        s["trace"].append(step)
        if step == "classify":
            step = "review" if s["amount"] > 1000 else "refund"
        elif step == "review":
            step = "refund"
        elif step == "refund":
            s["tries"] += 1
            step = "refund" if s["tries"] < 2 else "done"  # 第 1 次假装失败，重试
    return s["trace"]
```

#### 第 5 段 · 原文件第 29～31 行

```python
# ---------- 写法 2：状态图，节点只管干活，流转写在边上 ----------
def classify(s: State) -> dict:
    return {"trace": s["trace"] + ["classify"]}
```

#### 第 6 段 · 原文件第 34～35 行

```python
def review(s: State) -> dict:
    return {"trace": s["trace"] + ["review"]}
```

#### 第 7 段 · 原文件第 38～39 行

```python
def refund(s: State) -> dict:
    return {"tries": s["tries"] + 1, "trace": s["trace"] + ["refund"]}
```

#### 第 8 段 · 原文件第 42～50 行

```python
g = StateGraph(State)
g.add_node("classify", classify)
g.add_node("review", review)
g.add_node("refund", refund)
g.add_edge(START, "classify")
g.add_conditional_edges("classify", lambda s: "review" if s["amount"] > 1000 else "refund", ["review", "refund"])
g.add_edge("review", "refund")
g.add_conditional_edges("refund", lambda s: "refund" if s["tries"] < 2 else END, ["refund", END])
app = g.compile()
```

#### 第 9 段 · 原文件第 52～55 行

```python
for amount in (300, 5000):
    print(f"金额 {amount}")
    print("  手写:", hand_written(amount))
    print("  图  :", app.invoke({"amount": amount, "tries": 0, "trace": []})["trace"])
```

#### 第 10 段 · 原文件第 57～60 行

```python
print("图的结构（Mermaid 边，实线=固定边，虚线=条件边）:")
for line in app.get_graph().draw_mermaid().splitlines():
    if "-->" in line or "-.->" in line:
        print("  " + line.strip())
```

#### 第 11 段 · 原文件第 62～65 行

```python
print("图能逐步观察每个节点的输出（stream_mode='updates'）:")
for chunk in app.stream({"amount": 5000, "tries": 0, "trace": []}, stream_mode="updates"):
    for node, update in chunk.items():
        print(f"  {node:<8} 更新了 {sorted(update)}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
金额 300
  手写: ['classify', 'refund', 'refund']
  图  : ['classify', 'refund', 'refund']
金额 5000
  手写: ['classify', 'review', 'refund', 'refund']
  图  : ['classify', 'review', 'refund', 'refund']
图的结构（Mermaid 边，实线=固定边，虚线=条件边）:
  __start__ --> classify;
  classify -.-> refund;
  classify -.-> review;
  refund -.-> __end__;
  review --> refund;
  refund -.-> refund;
图能逐步观察每个节点的输出（stream_mode='updates'）:
  classify 更新了 ['trace']
  review   更新了 ['trace']
  refund   更新了 ['trace', 'tries']
  refund   更新了 ['trace', 'tries']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码
print(app.invoke({"amount": 300, "tries": 0, "trace": []})["trace"])
```

- A. ['classify', 'refund']
- B. ['classify', 'refund', 'refund']
- C. ['classify', 'review', 'refund', 'refund']

<details><summary>答案与解析</summary>

**正确答案：B**。300 不超过 1000，跳过 review；refund 第一次后 tries=1 小于 2，再执行一次，tries=2 后结束。

</details>

### 2. 看代码，猜输出

```python
# 打印出的 Mermaid 边里
classify -.-> review;
review --> refund;
# "-.->" 表示什么？
```

- A. 并行边
- B. 条件边：根据状态可能走、也可能不走
- C. 错误边

<details><summary>答案与解析</summary>

**正确答案：B**。实线是 add_edge 的固定边，虚线是 add_conditional_edges 的可能去向。

</details>

### 3. 先作答

app.stream(..., stream_mode="updates") 每次产出的是什么？

- A. 每一步之后的完整状态
- B. {节点名: 这个节点返回的更新}
- C. 模型输出的每个 token

<details><summary>答案与解析</summary>

**正确答案：B**。updates 只给增量，适合推给前端显示进度；values 才是每步的完整状态。

</details>

### 4. 先作答

下面哪种场景最不需要引入 LangGraph？

- A. 有人工审批、需要暂停后第二天继续的 Agent
- B. 调一次模型把文章翻译成英文再存库
- C. 两路检索并行、失败要重试的 RAG Agent

<details><summary>答案与解析</summary>

**正确答案：B**。一次调用 + 固定后处理用普通函数就够了，引入框架只增加复杂度。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么用状态图，而不是手写 while 循环？</summary>

分支、重试、审批、暂停恢复、并行多了以后，手写控制流散在 if 和标志位里；状态图把节点和边分开，状态集中，框架负责调度、流式输出和 checkpoint。

</details>

<details><summary>2. LangGraph 是怎么执行的？</summary>

按超级步推进：一步内运行所有被触发的节点，结束时把它们的更新合并进 State，再按边决定下一步触发谁。

</details>

<details><summary>3. 什么时候不该用 LangGraph？</summary>

一次调用加固定后处理、线性几步、不需要暂停恢复时，普通函数更简单。

</details>

## 动手任务

给今天的退款流程加一个需求：**金额超过 10000 直接拒绝**，不审核也不退款。分别改手写版和图版本，然后回答：① 两个版本各改了几行、改在哪里；② 图版本打印出的 Mermaid 边多了哪几条；③ 如果再加"审核要等人点确认，可能第二天才点"，手写版要怎么改（只写思路）。交付：代码 + 输出 + 三个问题的回答。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我准备把自己手写的 Agent Loop（while 循环 + 步数上限 + 工具调用）换成 LangGraph。请你扮演一位怀疑"引入框架是否值得"的技术负责人，连续问我 4 个问题，逼我说清：手写版现在具体哪里难维护、LangGraph 能解决哪些、会带来什么新的约束和学习成本、哪些部分我仍然不打算用框架。每次只问一个问题，我回答后你反驳或追问，不要替我总结。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 162 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day161](../Day161/README.md) ｜ [总目录](../INDEX.md) ｜ [Day163 →](../Day163/README.md)
