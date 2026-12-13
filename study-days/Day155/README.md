# Day 155 · Plan-and-Execute

> 第 23 周 · 规划与反思 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-17（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 LangGraph 写出 Plan-and-Execute：先出整份计划、逐步执行、某步失败时带着原因重规划，并说清它和 ReAct 的区别

**为什么值得学**：ReAct 走一步看一步，长任务容易跑偏、难以审批；YokeAgent 的复杂任务（M23）先出计划再执行，计划能展示给用户、能人工审批、能回放

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Plan-and-Execute 和 ReAct 的区别？
2. 重规划时必须交给 Planner 什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Plan-and-Execute | 先让模型一次性列出完整步骤清单，再按清单一步步执行，出问题再改清单 |
| Planner 规划器 | 只负责"拆步骤"的那次 LLM 调用，输出结构化的计划（JSON 数组） |
| Executor 执行器 | 拿到一步就去调工具或子 Agent，可以用便宜的小模型，甚至不用模型 |
| Replan 重规划 | 执行中发现计划行不通（工具报错、结果不对），把失败原因和已完成的结果交回 Planner 重新出计划 |
| ReWOO / LLMCompiler | Plan-and-Execute 的两个变种：前者把计划里的变量引用提前写好、只调一次规划；后者把计划做成 DAG 并行执行（明天讲） |

**结论**：ReAct 是"每一步都问模型下一步干嘛"，Plan-and-Execute 是"先让模型把整件事想清楚，写成清单，再照着做"。好处是**计划可见、可审批、调用次数少、执行可以换便宜模型**；代价是**计划一旦错了要有重规划兜底**，否则会一条道走到黑。

**1. 和 ReAct 对比（第 17 周学过 ReAct）**

|  | ReAct | Plan-and-Execute |
| --- | --- | --- |
| 什么时候做决策 | 每一步都决策一次 | 开头规划一次，出错时再规划 |
| 大模型调用次数 | 步数 N 次，每次都带全部历史 | 规划 1～2 次 + 执行（可不用大模型） |
| 用户能不能提前看到要干什么 | 不能，只能边跑边看 | 能，计划可以先给用户确认 |
| 遇到意外 | 天然灵活，下一步就能调整 | 要靠重规划，设计不好会僵化 |
| 适合 | 短任务、探索型任务（排查问题、问答） | 步骤多、需要审批或展示进度的任务（调研报告、批量操作） |

前端类比：ReAct 像用户每点一下按钮，页面才决定下一个弹窗；Plan-and-Execute 像**表单向导**，一开始就把"共 4 步"显示在顶部进度条上。

**2. 状态怎么设计（今天代码的 State）**

- `plan`：还没执行的步骤。Executor 每做完一步就把它从头部去掉。
- `done`：已完成步骤的结果，用 `Annotated[list, operator.add]` 这个 reducer 追加（第 20 周学过 Reducer），重规划时不会丢。
- `feedback`：上一次失败的原因。它是重规划的关键输入，没有它 Planner 只会给出同样的计划。
- `replans`：规划次数，用来设上限，防止"失败 → 重规划 → 又失败"无限循环。

**3. 图的结构**：`START → planner → executor`，executor 后面接条件边 `route`：有 feedback 就回 planner（不超过 3 次），计划还没执行完就回 executor 自己，否则结束。这是第 20 周"条件边与循环"的直接应用，API 以 **langgraph 1.3.2** 为准。

```
def route(s: State) -> str:
    if s["feedback"]:
        return "planner" if s["replans"] < 3 else END   # 重规划有上限
    return "executor" if s["plan"] else END
g.add_conditional_edges("executor", route, ["planner", "executor", END])
```

**4. 计划必须是结构化输出**：Planner 的提示词要求输出 JSON 数组，每一步写明用哪个工具、参数是什么，并用 Pydantic 校验（第 10 周 Structured Output）。校验失败也算一次失败，把校验错误当 feedback 交回去。真实提示词大概长这样：

```
你是任务规划器。可用工具：search(query)、fetch(site)、summarize(topic)。
把用户任务拆成不超过 6 步，只输出 JSON：[{"tool": "...", "arg": "..."}]
已完成的步骤：{done}
上次失败的原因：{feedback}（如果有，新计划必须避开它，不要重复已完成的步骤）
```

**5. 什么时候重规划**：有两种流派。一种是**只在失败时**重规划（今天的代码），省钱；另一种是**每执行完一步都问一次**"计划还要不要改"（LangChain 官方的 plan-and-execute 教程就是这样），更灵活但调用次数接近 ReAct。YokeAgent 用前者，再加一个"关键步骤完成后检查一次"的折中。

**6. 常见坑**

- 重规划时没把 `done` 交给 Planner，新计划把已经做过的步骤又做一遍（比如重复发邮件）。今天第 2 版计划里没有 search，就是因为 Planner 知道它做过了。
- 计划里出现不存在的工具名，执行时才发现。规划后立刻用工具白名单校验。
- 计划粒度不对：太粗（"完成调研"）执行器不知道怎么做；太细（20 步）规划本身就容易错。经验值 3～8 步。
- 没有重规划上限。今天的代码限制 3 次，超过就结束，M23 里改成转人工。

**在 YokeAgent 里**：计划存成一次 Run 下的多个 Step（M2 的领域模型），前端先展示计划，危险步骤前用第 21 周的 `interrupt` 等用户确认，执行过程按步推送进度。

**面试这样答：**Plan-and-Execute 把规划和执行拆开：Planner 一次输出结构化的步骤清单，Executor 逐步执行，某一步失败时把失败原因和已完成结果交回 Planner 重规划，并设重规划上限。和 ReAct 比，它的计划可展示、可审批，大模型调用次数少，执行器还能换便宜模型；缺点是计划错了要靠重规划兜底。我在 LangGraph 里用 planner、executor 两个节点加一条条件边实现，state 里记录 plan、done、feedback 和重规划次数。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day155_plan_execute.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 155        # 打开这一天
node study-days/day.js 155 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 python day155_plan_execute.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `def fake_planner()` |
| 16 | `def run_tool()` |
| 24 | `class State` |
| 32 | `def planner()` |
| 38 | `def executor()` |
| 49 | `def route()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# Plan-and-Execute：先让"规划模型"出整份计划，再逐步执行；某步失败就带着原因重规划
import json
import operator
from typing import Annotated, TypedDict
```

#### 第 2 段 · 原文件第 6 行

```python
from langgraph.graph import END, START, StateGraph
```

#### 第 3 段 · 原文件第 9～13 行

```python
def fake_planner(task: str, feedback: str) -> str:
    # 假模型：第一次给 3 步计划；收到失败原因后换备用数据源（真实项目这里调 LLM）
    if not feedback:
        return json.dumps(["search:武汉 Agent 岗位", "fetch:site_a", "summarize:技能要求"])
    return json.dumps(["fetch:site_b", "summarize:技能要求"])
```

#### 第 4 段 · 原文件第 16～21 行

```python
def run_tool(step: str) -> str:
    name, arg = step.split(":", 1)
    if step == "fetch:site_a":
        raise RuntimeError("403 被反爬拦截")
    return {"search": f"找到 12 条「{arg}」", "fetch": f"{arg} 抓到 12 份 JD",
            "summarize": "Python、LangGraph、RAG 出现最多"}[name]
```

#### 第 5 段 · 原文件第 24～29 行

```python
class State(TypedDict):
    task: str
    plan: list[str]                            # 还没执行的步骤
    done: Annotated[list[str], operator.add]   # 已完成步骤的结果，reducer 追加
    feedback: str                              # 上一次失败原因，给重规划用
    replans: int
```

#### 第 6 段 · 原文件第 32～35 行

```python
def planner(s: State) -> dict:
    plan = json.loads(fake_planner(s["task"], s["feedback"]))
    print(f"[planner] 第 {s['replans'] + 1} 版计划: {plan}")
    return {"plan": plan, "replans": s["replans"] + 1, "feedback": ""}
```

#### 第 7 段 · 原文件第 38～46 行

```python
def executor(s: State) -> dict:
    step, rest = s["plan"][0], s["plan"][1:]
    try:
        result = run_tool(step)
    except RuntimeError as e:
        print(f"[executor] {step} 失败: {e}")
        return {"plan": [], "feedback": f"{step} 失败：{e}"}
    print(f"[executor] {step} -> {result}")
    return {"plan": rest, "done": [f"{step} => {result}"]}
```

#### 第 8 段 · 原文件第 49～52 行

```python
def route(s: State) -> str:
    if s["feedback"]:
        return "planner" if s["replans"] < 3 else END   # 重规划有上限，防止无限循环
    return "executor" if s["plan"] else END
```

#### 第 9 段 · 原文件第 55～61 行

```python
g = StateGraph(State)
g.add_node("planner", planner)
g.add_node("executor", executor)
g.add_edge(START, "planner")
g.add_edge("planner", "executor")
g.add_conditional_edges("executor", route, ["planner", "executor", END])
app = g.compile()
```

#### 第 10 段 · 原文件第 63～68 行

```python
final = app.invoke({"task": "调研武汉 Agent 岗位技能要求", "plan": [], "done": [],
                    "feedback": "", "replans": 0})
print("规划次数:", final["replans"])
print("完成步骤:", len(final["done"]))
for line in final["done"]:
    print(" -", line)
```

### 参考输出（你的程序最后应该打印出这些）

```text
[planner] 第 1 版计划: ['search:武汉 Agent 岗位', 'fetch:site_a', 'summarize:技能要求']
[executor] search:武汉 Agent 岗位 -> 找到 12 条「武汉 Agent 岗位」
[executor] fetch:site_a 失败: 403 被反爬拦截
[planner] 第 2 版计划: ['fetch:site_b', 'summarize:技能要求']
[executor] fetch:site_b -> site_b 抓到 12 份 JD
[executor] summarize:技能要求 -> Python、LangGraph、RAG 出现最多
规划次数: 2
完成步骤: 3
 - search:武汉 Agent 岗位 => 找到 12 条「武汉 Agent 岗位」
 - fetch:site_b => site_b 抓到 12 份 JD
 - summarize:技能要求 => Python、LangGraph、RAG 出现最多
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print("规划次数:", final["replans"])
```

- A. 规划次数: 1
- B. 规划次数: 2
- C. 规划次数: 3

<details><summary>答案与解析</summary>

**正确答案：B**。第 1 版计划在 fetch:site_a 失败，带着原因重规划一次，第 2 版全部成功，共规划 2 次。

</details>

### 2. 看代码，猜输出

```python
# 运行今天的代码
print("完成步骤:", len(final["done"]))
```

- A. 完成步骤: 3
- B. 完成步骤: 4
- C. 完成步骤: 5

<details><summary>答案与解析</summary>

**正确答案：A**。失败的 fetch:site_a 没有写进 done；search、fetch:site_b、summarize 三步成功。done 用 operator.add 追加，重规划时不会被清空。

</details>

### 3. 先作答

如果 route 里去掉 replans &lt; 3 的判断，而 site_b 也一直 403，会怎样？

- A. LangGraph 自动停止并返回最后结果
- B. 一直重规划，直到触发 LangGraph 的 recursion_limit 报错
- C. 程序正常结束，done 为空

<details><summary>答案与解析</summary>

**正确答案：B**。图会在 planner 和 executor 之间无限循环，直到超过默认的递归步数上限抛 GraphRecursionError。业务上必须自己设上限。

</details>

### 4. 先作答

和 ReAct 相比，Plan-and-Execute 最主要的好处是？

- A. 遇到意外时更灵活
- B. 计划可以提前展示和审批，大模型调用次数更少
- C. 不需要工具调用

<details><summary>答案与解析</summary>

**正确答案：B**。灵活是 ReAct 的长处；Plan-and-Execute 的价值在于计划可见、可审批，执行阶段可以不用大模型。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Plan-and-Execute 和 ReAct 的区别？</summary>

ReAct 每一步都让模型决定下一步；Plan-and-Execute 先输出完整计划再逐步执行，失败时带原因重规划。前者灵活，后者计划可见、可审批、调用少。

</details>

<details><summary>2. 重规划时必须交给 Planner 什么？</summary>

失败原因（feedback）和已完成步骤的结果（done），否则会给出同样的计划，或者重复执行做过的步骤；还要有重规划次数上限。

</details>

## 动手任务

运行今天的代码，然后：① 把 `fetch:site_b` 也改成抛 403，观察规划次数到 3 次后停止；② 新增一个 `human` 节点，超过上限时进入它并打印"转人工：最后失败原因 xxx"；③ 让 `fake_planner` 接收 `done` 参数，并在打印计划时显示"已完成 N 步"。交付：代码 + 两次运行输出（正常 / 转人工）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天用 LangGraph 1.3.2 写了一个 Plan-and-Execute 的 Agent（planner、executor 两个节点 + 条件边），代码如下（粘贴）。请你扮演 Agent 架构面试官，先问我它和 ReAct 的区别，再追问：计划错了怎么办、重规划会不会重复执行副作用、计划多细合适。一次只问一个问题，等我回答后点评并指出漏洞，不要直接给出标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 155 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day154](../Day154/README.md) ｜ [总目录](../INDEX.md) ｜ [Day156 →](../Day156/README.md)
