# Day 162 · Supervisor 模式

> 第 24 周 · Multi-Agent 模式 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-24（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 LangGraph 的 Command 写出 Supervisor 模式：主管决定下一步派给谁，子 Agent 干完交回主管，并给调度加上限

**为什么值得学**：Supervisor 是最常见、最好控制的多 Agent 架构，面试问多 Agent 基本从它开始；M24 的 Research / Coding / Analysis 协作就是这个结构

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Supervisor 模式是什么，优缺点？
2. Supervisor 要加哪些保护？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Supervisor 主管 | 一个专门负责调度的 Agent：看当前进度，决定下一步交给哪个子 Agent，或者宣布结束 |
| Worker 子 Agent | 只负责一类活的 Agent，有自己的提示词和工具，比如 researcher 只能搜索、coder 只能写代码 |
| Command | LangGraph 节点的一种返回值：同时写明"更新哪些状态"和"下一步去哪个节点" |
| 中心化调度 | 所有决策都经过主管，子 Agent 之间不直接对话 |
| 层级 Supervisor | 主管下面再挂主管，例如"研发主管"管 coder 和 tester，"总主管"管研发主管和调研主管 |

**结论**：Supervisor 模式就是**一个调度员 + 几个专员**。专员干完活一律交回调度员，调度员看结果再派下一个，直到说 FINISH。它的好处是**控制流集中、好观测、好加限制**；代价是每一步都要多一次主管的模型调用，主管也可能成为瓶颈或犯糊涂，所以必须有**调度次数上限**。

**1. 为什么要拆成多个 Agent**：一个 Agent 挂 30 个工具、提示词写满各种规则，模型选错工具的概率会明显上升，上下文也会很快塞满。拆成几个专员后，每个专员只有 3～5 个工具和一段聚焦的提示词，可以单独测试、单独换模型（调研用便宜模型，写代码用强模型）。

**2. 用 Command 实现路由（langgraph 1.3.2）**

```
from langgraph.types import Command

def supervisor(s: State) -> Command[Literal["researcher", "coder", "writer", "__end__"]]:
    nxt = llm_decide(s)                       # 结构化输出 {"next": "coder", "reason": "..."}
    return Command(goto=END if nxt == "FINISH" else nxt,
                   update={"turns": s["turns"] + 1})

def coder(s: State) -> Command[Literal["supervisor"]]:
    return Command(goto="supervisor", update={"results": {...}})
```

- 返回值类型注解 `Command[Literal[...]]` 告诉 LangGraph 这个节点可能去哪些节点，用来画图和校验；运行时真正的去向由 `goto` 决定。
- 用 Command 就**不需要**再写 `add_conditional_edges`，今天的代码只有一条 `START → supervisor` 的边。
- 和第 20 周的条件边比：条件边是"节点算完，由外部函数决定去哪"；Command 是"节点自己说去哪"，适合主管这种本身就是在做决策的节点。

**3. 主管的提示词怎么写**

```
你是任务主管，手下有：
- researcher：搜索和阅读资料，不能写代码
- coder：写和运行 Python 代码
- writer：整理成文档
当前任务：{task}
已有结果：{results 的摘要}
只输出 JSON：{"next": "researcher|coder|writer|FINISH", "reason": "..."}
```

关键点：给主管看的是**结果摘要**，不是子 Agent 的完整对话记录，否则主管的上下文会和单 Agent 一样爆掉。

**4. 必须加的保护**

- **调度次数上限**：今天代码里 `MAX_TURNS = 6`，模拟主管犯糊涂一直派 researcher，到上限后强制结束（6 次派活 + 1 次强制结束，turns 为 7）。
- **重复派同一个人**：连续 3 次派同一个子 Agent 且结果没变化，判定卡住。
- **子 Agent 自己的步数上限**：每个子 Agent 内部也是一个 Agent 循环，第 17 周的步数、预算、超时同样要加。
- **结束要经过 Evaluator**：主管说 FINISH 不等于完成，接上第 158 天的验收。

**5. 另一种写法：子 Agent 当工具**：主管是一个普通的工具调用 Agent，每个子 Agent 包装成一个工具（`call_researcher(query)`），调用完结果作为工具返回值回到主管。OpenAI Agents SDK 的 `agent.as_tool()` 就是这种（第 25 周）。LangGraph 也有现成的 `langgraph-supervisor` 包，但它不在我们固定的依赖里，本课不使用，用之前要以你安装的版本文档为准。

**前端类比**：Supervisor 像 **Redux 里的中心 store + reducer**：所有动作都经过同一个地方，好调试、好回放；子 Agent 像各个 feature 模块，只处理自己那一块。

**在 YokeAgent 里**：每个子 Agent 是一份 Agent 配置（第 3 周的 Schema），Supervisor 也是一份配置，多了 `workers` 列表和 `max_turns`；Trace 里每次调度是一个 Span，能看到"主管为什么派给他"。

**面试这样答：**Supervisor 模式由一个主管 Agent 负责调度，几个子 Agent 各自负责一类工作、只挂少量工具。子 Agent 干完都把控制权交回主管，主管根据结果摘要决定下一步或者结束。我用 LangGraph 的 Command 实现，节点返回 goto 和状态更新，不用写条件边。它的好处是控制流集中、好观测、好加限制，缺点是每步多一次主管调用、主管可能成为瓶颈，所以我加了调度次数上限、重复派单检测，结束前还要经过 Evaluator。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day162_supervisor.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 162        # 打开这一天
node study-days/day.js 162 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 python day162_supervisor.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 12 | `class State` |
| 20 | `def fake_supervisor_llm()` |
| 31 | `def supervisor()` |
| 39 | `def make_worker()` |
| 40 | `def worker()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Supervisor 模式：一个"主管"决定下一步派给谁，子 Agent 干完活一律交回主管，主管说 FINISH 才结束
import operator
from typing import Annotated, Literal, TypedDict
```

#### 第 2 段 · 原文件第 5～6 行

```python
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command
```

#### 第 3 段 · 原文件第 8～9 行

```python
WORKERS = ["researcher", "coder", "writer"]
MAX_TURNS = 6   # 主管最多调度 6 次，防止来回踢皮球
```

#### 第 4 段 · 原文件第 12～17 行

```python
class State(TypedDict):
    task: str
    results: dict[str, str]                       # 各子 Agent 的产出，主管靠它判断进度
    trace: Annotated[list[str], operator.add]
    turns: int
    buggy: bool                                   # 模拟"主管模型犯糊涂，一直派同一个人"
```

#### 第 5 段 · 原文件第 20～28 行

```python
def fake_supervisor_llm(task: str, results: dict[str, str], buggy: bool) -> str:
    # 假模型：真实项目让 LLM 用结构化输出返回 {"next": "...", "reason": "..."}
    if buggy or "researcher" not in results:
        return "researcher"
    if "coder" not in results:
        return "coder"
    if "writer" not in results:
        return "writer"
    return "FINISH"
```

#### 第 6 段 · 原文件第 31～36 行

```python
def supervisor(s: State) -> Command[Literal["researcher", "coder", "writer", "__end__"]]:
    nxt = fake_supervisor_llm(s["task"], s["results"], s["buggy"])
    if s["turns"] >= MAX_TURNS:
        nxt = "FINISH（超过调度上限，强制结束）"
    goto = END if nxt.startswith("FINISH") else nxt
    return Command(goto=goto, update={"turns": s["turns"] + 1, "trace": [f"supervisor -> {nxt}"]})
```

#### 第 7 段 · 原文件第 39～45 行

```python
def make_worker(name: str, produce):
    def worker(s: State) -> Command[Literal["supervisor"]]:
        out = produce(s["results"])
        # 子 Agent 只写自己那一格结果，再把控制权交回主管
        return Command(goto="supervisor",
                       update={"results": {**s["results"], name: out}, "trace": [f"  {name}: {out}"]})
    return worker
```

#### 第 8 段 · 原文件第 48～54 行

```python
g = StateGraph(State)
g.add_node("supervisor", supervisor)
g.add_node("researcher", make_worker("researcher", lambda r: "竞品都支持断点续跑"))
g.add_node("coder", make_worker("coder", lambda r: f"写了 checkpoint 原型（依据：{r['researcher']}）"))
g.add_node("writer", make_worker("writer", lambda r: "方案文档 3 页"))
g.add_edge(START, "supervisor")
app = g.compile()
```

#### 第 9 段 · 原文件第 56～61 行

```python
start = {"task": "调研并实现断点续跑", "results": {}, "trace": [], "turns": 0, "buggy": False}
final = app.invoke(start)
print("\n".join(final["trace"]))
print("调度次数:", final["turns"], "产出:", sorted(final["results"]))
stuck = app.invoke({**start, "buggy": True})
print("主管犯糊涂时:", stuck["trace"][-1], "调度次数:", stuck["turns"])
```

### 参考输出（你的程序最后应该打印出这些）

```text
supervisor -> researcher
  researcher: 竞品都支持断点续跑
supervisor -> coder
  coder: 写了 checkpoint 原型（依据：竞品都支持断点续跑）
supervisor -> writer
  writer: 方案文档 3 页
supervisor -> FINISH
调度次数: 4 产出: ['coder', 'researcher', 'writer']
主管犯糊涂时: supervisor -> FINISH（超过调度上限，强制结束） 调度次数: 7
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码（正常情况）
print("调度次数:", final["turns"], ...)
```

- A. 调度次数: 3
- B. 调度次数: 4
- C. 调度次数: 6

<details><summary>答案与解析</summary>

**正确答案：B**。派给 researcher、coder、writer 各 1 次，再加 1 次宣布 FINISH，supervisor 共执行 4 次。

</details>

### 2. 看代码，猜输出

```python
# buggy=True 时，假主管一直返回 "researcher"
print(stuck["turns"])
```

- A. 6
- B. 7
- C. 程序报 GraphRecursionError

<details><summary>答案与解析</summary>

**正确答案：B**。前 6 次都派给 researcher，第 7 次进入 supervisor 时 turns 已经是 6，触发上限强制结束，turns 变成 7。

</details>

### 3. 先作答

用 Command(goto=...) 路由时，还需要 add_conditional_edges 吗？

- A. 需要，否则不会跳转
- B. 不需要，节点返回的 goto 决定下一步；返回类型注解用于画图和校验
- C. 需要，Command 只能更新状态

<details><summary>答案与解析</summary>

**正确答案：B**。Command 同时携带 update 和 goto，今天的代码只有一条 START → supervisor 的边。

</details>

### 4. 先作答

给主管的提示词里，子 Agent 的结果应该怎么放？

- A. 放每个子 Agent 的完整对话记录
- B. 放结果摘要
- C. 什么都不放，主管只看任务

<details><summary>答案与解析</summary>

**正确答案：B**。完整记录会让主管上下文爆掉，等于又变回单 Agent；摘要足够它做调度决策。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Supervisor 模式是什么，优缺点？</summary>

一个主管调度多个专职子 Agent，子 Agent 干完交回主管，主管决定下一步或结束。优点是控制集中、好观测、好加限制；缺点是每步多一次主管调用、主管可能成为瓶颈。

</details>

<details><summary>2. Supervisor 要加哪些保护？</summary>

调度次数上限、重复派单检测、子 Agent 内部步数和预算上限、主管只看结果摘要、FINISH 后再过 Evaluator。

</details>

## 动手任务

在今天代码基础上：① 加一个 `tester` 子 Agent，主管在 coder 之后派给它；② 让 tester 第一次返回"测试失败"，主管看到后再派回 coder 修一次；③ 加"连续 2 次派给同一个子 Agent 且结果相同就判定卡住"的检测，打印卡住原因。交付：代码 + 运行输出，输出里能看到 coder 被派了 2 次。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天用 LangGraph 1.3.2 的 Command 写了一个 Supervisor 多 Agent（主管 + researcher / coder / writer），代码如下（粘贴）。请你扮演 Agent 平台架构师，追问我：为什么要拆成多个 Agent、主管看什么信息做决策、主管犯糊涂怎么办、和"子 Agent 当工具"的写法比有什么区别。一次一个问题，等我回答后指出不足，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 162 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day161](../Day161/README.md) ｜ [总目录](../INDEX.md) ｜ [Day163 →](../Day163/README.md)
