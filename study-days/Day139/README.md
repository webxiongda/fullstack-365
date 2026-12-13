# Day 139 · 项目 M20：用 LangGraph 重写 Runtime

> 第 20 周 · LangGraph（上） ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-01（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M20：用 LangGraph 的 StateGraph 重写第 17 周手写的 Agent Runtime，图里有 plan、act、observe 三类节点，用条件边控制循环和结束，原有测试全部通过

**为什么值得学**：先手写再换框架，面试时才能说清 LangGraph 帮你省了什么（状态管理、流式事件、下周的持久化），又带来了什么约束；M20 也是第 21 周 Checkpoint 和暂停恢复的基础

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M20 的图怎么设计？
2. LangGraph 版相比手写版省了什么、多了什么约束？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，目标是 **M20：用 LangGraph 重写 Runtime**，技术栈 `langgraph==1.3.2`。今天的示例代码是一个能跑的最小版本：plan 出计划，act 执行工具，observe 看结果，条件边决定继续、完成还是超步数停止。按下面 7 步把它落进仓库。

**第 1 步：先固定测试（20 分钟）**

把 M17 / M18 的测试整理成"行为测试"：只断言输入和最终结果（status、steps、调用了哪些工具），不断言内部实现。这样换成 LangGraph 后测试一行不改，**测试全绿**就是重写成功的证据。**坑**：原来的测试如果 mock 了循环内部的函数，要先改成通过公开接口测试。

**第 2 步：设计 RunState（20 分钟）**

```
class RunState(TypedDict):
    goal: str
    plan: list[tuple[str, str]]          # 待执行的 (工具, 参数)
    cursor: int                          # 执行到第几步（覆盖）
    steps: int                           # 总步数，防死循环（覆盖）
    max_steps: int
    last: dict                           # 最近一次工具结果
    trace: Annotated[list[str], operator.add]   # 执行轨迹（reducer 累积）
    status: str                          # running / succeeded / stopped / failed
```

对照 M2 的领域模型：RunState 对应一次 Run，trace 的每一项对应一个 Step。**坑**：不要把数据库连接、模型客户端放进 State，下周存 checkpoint 时无法序列化。

**第 3 步：plan 节点（20 分钟）**

调模型生成计划（结构化输出，第 10 周），写进 `plan`。测试时用假模型返回固定计划，示例代码里按目标关键词出计划。

**第 4 步：act 节点（30 分钟）**

- 取 `plan[cursor]`，交给第 18 周的 Tool Registry 执行（包括 M19 接入的 MCP 工具），沿用原来的超时、权限分级、结果裁剪。
- 工具异常在节点里捕获，写成 `{"ok": False, "out": "..."}`，交给 observe 决定怎么办，**不要让异常把整张图打断**。

**第 5 步：observe 节点 + 条件边（30 分钟）**

```
def route(s) -> Literal["act", "finish", "stop"]:
    if s["cursor"] >= len(s["plan"]):  return "finish"     # 计划做完
    if s["steps"] >= s["max_steps"]:   return "stop"       # 超过步数上限
    return "act"                                           # 继续
g.add_conditional_edges("observe", route, ["act", "finish", "stop"])
```

成功就前进 cursor，失败停在原地重试。finish 和 stop 是两个单独的结束节点，分别写 status，方便统计成功率。**验收对照**：图里有 plan、act、observe 三类节点，用条件边控制循环和结束。

**第 6 步：三层防死循环 + 事件流（30 分钟）**

- 业务条件（计划做完）→ 状态计数（max_steps，走 stop 节点）→ `recursion_limit` 兜底（按 max_steps × 3 + 5 估算，1.3.2 默认是 10007，必须自己设）。
- 把 `runtime.stream(..., stream_mode="updates")` 的每个 chunk 转成第 32 周要做的事件格式，先接到 M8 的 SSE 接口上，前端能实时看到 plan / act / observe。

**第 7 步：跑测试，写对比文档（30 分钟）**

跑原有测试，全部通过后写 `docs/m20-compare.md`，一页即可：

| 维度 | 手写版（M17） | LangGraph 版（M20） |
| --- | --- | --- |
| 代码量 | 填实际行数 | 填实际行数 |
| 流程是否一眼看清 | 在 while 和 if 里 | 集中在 add_edge，能生成图 |
| 逐步事件 | 手动 yield | stream 自带 |
| 暂停恢复 | 要自己设计 | 下周加 checkpointer 即可 |
| 约束和成本 | 完全自由 | 状态必须可序列化；要理解超级步和 reducer；框架版本升级有风险 |
| 调试 | 直接打断点 | 要看 updates 和图结构 |

**常见坑汇总**：路由函数里改状态；trace 没加 reducer 被覆盖成只有最后一条；工具异常没捕获导致图中断；忘了设 recursion_limit；State 里放了不可序列化的对象。

**做完之后面试怎么讲**：我先手写了 Agent Runtime，再用 LangGraph 重写，所以能说清它帮我省了什么。图里是 plan、act、observe 三类节点，observe 之后用条件边决定继续、完成还是超步停止；轨迹用 reducer 累积，单值字段直接覆盖。重写前我把测试改成只测行为，重写后原有测试全部通过。LangGraph 省掉的是状态管理、逐步事件和下周要做的持久化；带来的约束是状态必须可序列化，要理解超级步和 reducer，调试方式也变了。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day139_m20_runtime.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 139        # 打开这一天
node study-days/day.js 139 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 python day139_m20_runtime.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `def flaky()` |
| 16 | `class RunState` |
| 27 | `def plan()` |
| 32 | `def act()` |
| 41 | `def observe()` |
| 46 | `def route()` |
| 65 | `def run()` |
| 70 | `def test_runtime()` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# M20：用 LangGraph 重写第 17 周的手写 Agent Runtime：plan -> act -> observe 循环（langgraph==1.3.2）
import operator
from typing import Annotated, Literal, TypedDict
```

#### 第 2 段 · 原文件第 5 行

```python
from langgraph.graph import END, START, StateGraph
```

#### 第 3 段 · 原文件第 8～9 行

```python
def flaky(q: str) -> str:  # 模拟一个永远超时的工具
    raise TimeoutError("超时")
```

#### 第 4 段 · 原文件第 12～13 行

```python
# 沿用第 18 周 Tool Registry 的思路：名字 -> 函数
TOOLS = {"search": lambda q: f"找到 3 篇关于{q}的文档", "flaky": flaky, "write": lambda q: f"已写入报告《{q}》"}
```

#### 第 5 段 · 原文件第 16～24 行

```python
class RunState(TypedDict):
    goal: str
    plan: list[tuple[str, str]]  # 待执行的 (工具, 参数)
    cursor: int  # 执行到第几步
    steps: int  # 总步数，防死循环
    max_steps: int
    last: dict  # 最近一次工具结果
    trace: Annotated[list[str], operator.add]  # 执行轨迹，reducer 追加
    status: str
```

#### 第 6 段 · 原文件第 27～29 行

```python
def plan(s: RunState) -> dict:  # 假模型：按目标关键词出计划
    p = [("search", "MCP"), ("write", "MCP 周报")] if "周报" in s["goal"] else [("flaky", s["goal"])]
    return {"plan": p, "cursor": 0, "steps": 0, "trace": [f"plan {[t for t, _ in p]}"]}
```

#### 第 7 段 · 原文件第 32～38 行

```python
def act(s: RunState) -> dict:
    tool, arg = s["plan"][s["cursor"]]
    try:
        last = {"ok": True, "out": TOOLS[tool](arg)}
    except Exception as e:  # 工具错误不让整张图崩，交给 observe 决定怎么办
        last = {"ok": False, "out": f"{type(e).__name__}: {e}"}
    return {"last": last, "steps": s["steps"] + 1, "trace": [f"act {tool} -> {last['out']}"]}
```

#### 第 8 段 · 原文件第 41～43 行

```python
def observe(s: RunState) -> dict:
    cursor = s["cursor"] + 1 if s["last"]["ok"] else s["cursor"]  # 失败就停在原地重试
    return {"cursor": cursor, "trace": [f"observe cursor={cursor}"]}
```

#### 第 9 段 · 原文件第 46～47 行

```python
def route(s: RunState) -> Literal["act", "finish", "stop"]:  # 条件边：计划做完 / 超步数 / 继续
    return "finish" if s["cursor"] >= len(s["plan"]) else "stop" if s["steps"] >= s["max_steps"] else "act"
```

#### 第 10 段 · 原文件第 50～62 行

```python
g = StateGraph(RunState)
g.add_node("plan", plan)
g.add_node("act", act)
g.add_node("observe", observe)
g.add_node("finish", lambda s: {"status": "succeeded", "trace": ["finish"]})
g.add_node("stop", lambda s: {"status": "stopped", "trace": [f"stop: 超过 max_steps={s['max_steps']}"]})
g.add_edge(START, "plan")
g.add_edge("plan", "act")
g.add_edge("act", "observe")
g.add_conditional_edges("observe", route, ["act", "finish", "stop"])
for end_node in ("finish", "stop"):
    g.add_edge(end_node, END)
runtime = g.compile()
```

#### 第 11 段 · 原文件第 65～66 行

```python
def run(goal: str, max_steps: int = 5) -> RunState:
    return runtime.invoke({"goal": goal, "max_steps": max_steps, "trace": [], "status": "running"})
```

#### 第 12 段 · 原文件第 69～73 行

```python
# 原来手写版的测试，换成 LangGraph 后原样跑（真实项目放 tests/ 用 pytest）
def test_runtime() -> None:
    ok, stuck = run("写一份 MCP 周报"), run("调用不稳定的接口", max_steps=3)
    assert ok["status"] == "succeeded" and ok["steps"] == 2, ok
    assert stuck["status"] == "stopped" and stuck["steps"] == 3, stuck
```

#### 第 13 段 · 原文件第 76～79 行

```python
for goal, limit in [("写一份 MCP 周报", 5), ("调用不稳定的接口", 3)]:
    print(f"== {goal} ==", *run(goal, limit)["trace"], sep="\n")
test_runtime()
print("PASSED test_runtime")
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 写一份 MCP 周报 ==
plan ['search', 'write']
act search -> 找到 3 篇关于MCP的文档
observe cursor=1
act write -> 已写入报告《MCP 周报》
observe cursor=2
finish
== 调用不稳定的接口 ==
plan ['flaky']
act flaky -> TimeoutError: 超时
observe cursor=0
act flaky -> TimeoutError: 超时
observe cursor=0
act flaky -> TimeoutError: 超时
observe cursor=0
stop: 超过 max_steps=3
PASSED test_runtime
```

## 本周项目里程碑 M20

**用 LangGraph 重写 Runtime** ｜ 技术栈：LangGraph

用 StateGraph 重写手写版 Agent，对比两者的代码量和可控性

验收标准：

- [ ] 图里至少有 plan、act、observe 三类节点
- [ ] 用条件边控制循环和结束
- [ ] 原有测试全部通过
- [ ] 写一页对比：手写版和 LangGraph 版各自的优缺点

**面试讲法**：我先手写再换框架，所以能说清 LangGraph 帮我省了什么（状态管理、持久化），又带来了什么约束。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码：目标"调用不稳定的接口"，max_steps=3
# flaky 工具永远超时，最后一行 trace 是？
```

- A. finish
- B. stop: 超过 max_steps=3
- C. GraphRecursionError

<details><summary>答案与解析</summary>

**正确答案：B**。每次失败 cursor 不动、steps 加 1，第 3 次后 steps=3 达到上限，路由去 stop 节点，优雅结束。

</details>

### 2. 先作答

为什么 trace 字段要用 Annotated[list[str], operator.add]？

- A. 让列表自动排序
- B. 每个节点只返回自己的一条记录，reducer 负责追加，不会互相覆盖
- C. LangGraph 要求所有列表都加 reducer

<details><summary>答案与解析</summary>

**正确答案：B**。没有 reducer 时每个节点的返回会覆盖 trace，最后只剩一条。

</details>

### 3. 先作答

act 节点里工具抛了 TimeoutError，示例代码怎么处理？

- A. 让异常抛出，图中断
- B. 捕获后写进 last={"ok": False, ...}，由 observe 和条件边决定重试或停止
- C. 直接把 status 改成 failed 并结束

<details><summary>答案与解析</summary>

**正确答案：B**。工具失败是正常业务情况，交给图的流转规则处理，而不是让整张图崩溃。

</details>

### 4. 先作答

重写 Runtime 前，为什么要先把测试改成"只测行为"？

- A. 让测试跑得更快
- B. 换实现后测试不用改，测试全绿才能证明行为一致
- C. LangGraph 不支持 mock

<details><summary>答案与解析</summary>

**正确答案：B**。测试绑定内部实现时，换实现就得改测试，也就证明不了重写是对的。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M20 的图怎么设计？</summary>

plan → act → observe，observe 之后条件边：计划做完去 finish，超过 max_steps 去 stop，否则回到 act；trace 用 reducer 累积，cursor、steps、status 覆盖。

</details>

<details><summary>2. LangGraph 版相比手写版省了什么、多了什么约束？</summary>

省了状态管理、逐步事件、持久化接入；约束是状态必须可序列化、要理解超级步和 reducer、调试方式变化、依赖框架版本。

</details>

## 动手任务

按上面 7 步完成 M20。**验收标准**（和"项目"页一致）：① 图里至少有 plan、act、observe 三类节点；② 用条件边控制循环和结束；③ 原有测试全部通过（贴 pytest 输出）；④ 写一页对比：手写版和 LangGraph 版各自的优缺点（docs/m20-compare.md，代码量填实际数字）。额外加分：把 stream 的 updates 接到 SSE 接口，录一段前端实时显示步骤的 GIF。交付：仓库链接、pytest 输出、对比文档。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了里程碑 M20：用 LangGraph 的 StateGraph 重写了自己手写的 Agent Runtime（plan、act、observe 节点，条件边控制循环和结束，trace 用 reducer，原有测试全部通过），并写了手写版和 LangGraph 版的对比。请你扮演面试官做 15 分钟项目深挖：先让我讲为什么要先手写再换框架，然后追问状态设计、防死循环、工具失败处理、换框架带来的约束、下周怎么加持久化。一次只问一个问题，不替我回答，最后指出我最站不住的一个论点。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 139 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day138](../Day138/README.md) ｜ [总目录](../INDEX.md) ｜ [Day140 →](../Day140/README.md)
