# Day 178 · LangGraph 与状态管理高频题

> 第 26 周 · Agent 核心面试串讲 ｜ 阶段 P3 · Agent 核心
> 日期：2027-06-09（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能答出 LangGraph 与状态管理的 9 道高频题：为什么用、State 与 reducer、条件边与循环上限、Checkpoint、interrupt 恢复、thread_id 隔离、时间旅行与分叉、super-step 并行、流式输出，并用 langgraph 1.3.2 的代码现场演示

**为什么值得学**：JD 里写 LangGraph 的岗位，面试一定追问"Checkpoint 怎么存、interrupt 恢复时发生了什么"，答不出就暴露只跑过 Demo；这些正是 YokeAgent M20 / M21 的核心

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. interrupt 恢复时要注意什么？
2. Checkpoint 什么时候存、按什么隔离？
3. 并行节点同时写没有 reducer 的字段会怎样？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| reducer | 字段的合并规则：多个更新怎么合成一个值；没写就是"后写覆盖" |
| super-step | 图的一"拍"：这一拍里能跑的节点并行跑完，统一合并更新，再存一次快照 |
| Checkpoint 快照 | 每一拍结束后保存的状态 + 下一步要跑谁，按 thread_id 分开存 |
| interrupt | 节点里调用它就暂停整张图，等外部用 Command(resume=...) 送回值 |
| 时间旅行 / 分叉 | 回到某个旧快照查看或改值重跑，原来的历史保留 |

**结论**：LangGraph 的题几乎都围着**状态**转：状态怎么定义和合并（reducer）、什么时候存（每个 super-step）、按什么隔离（thread_id）、怎么暂停和恢复（interrupt）、怎么回到过去（历史快照）。以下以 **langgraph 1.3.2** 为准。

**Q1. 为什么用 LangGraph？和 LangChain 什么关系？**

30 秒答：LangGraph 把 Agent 建成**状态图**：节点是函数，边决定流转，所有节点读写同一份 State。它的价值不在"画图"，而在运行时能力：**循环和分支、Checkpoint 持久化、interrupt 人工介入、时间旅行、流式输出**。LangChain 是模型、检索这类组件库，LangGraph 是更底层的编排运行时，不用 LangChain 也能用。我在 M25 对比过，选它是因为审批和断点恢复现成。

**Q2. State 和 reducer 是怎么工作的？**

30 秒答：State 用 TypedDict 或 Pydantic 定义，节点**只返回要改的字段**。没写 reducer 的字段后写覆盖前写；写了 `Annotated[list, operator.add]` 的字段把各次返回追加起来；消息列表用 `add_messages`，按消息 id 追加或替换。像 Redux：节点是 action，reducer 决定怎么合进 store。今天代码里 logs 一路追加，draft 被覆盖成 v2。

追问链：两个并行节点同时写一个没 reducer 的字段会怎样？→ 1.3.2 抛 `InvalidUpdateError`："Can receive only one value per step"，要么加 reducer，要么改成不同字段。

**Q3. 条件边和循环怎么写？怎么防无限循环？**

30 秒答：`add_conditional_edges(源节点, 路由函数, 可能的目标)`，路由函数读 State 返回下一个节点名，返回自己上游就形成循环。退出靠两层：State 里自己记次数（今天的 tries ≥ 2 就去 review），外加 `recursion_limit`，超了抛 `GraphRecursionError`。注意 1.3.2 的默认上限是 10007（老版本是 25），生产上要按业务显式传一个小值。

**Q4. Checkpoint 的原理？**

30 秒答：编译时传 checkpointer，**每个 super-step 结束**保存一份快照：State 的值、下一步要跑的节点、元数据和父快照指针，按 `thread_id` 分开。恢复就是用同一个 thread_id 再调用。InMemorySaver 只用于测试，进程退出就没了；生产用 SqliteSaver / PostgresSaver。今天代码一个完整流程产生了 7 个快照。

追问链：Checkpoint 和长期记忆有什么区别？→ Checkpoint 是一次会话（thread）内的执行状态；跨会话的用户事实放 Store 或自己的记忆服务。→ 快照太多怎么办？→ 按 thread 保留最近 N 个或按时间清理，审计需要的另存。

**Q5. interrupt 恢复时到底发生了什么？**

30 秒答：节点里调用 `interrupt(值)`，图暂停，状态写进 Checkpoint，调用方在返回结果的 `__interrupt__` 里看到这个值。人审批后用 `Command(resume=结果)` 恢复，**这个节点会从头重新执行**，第二次走到 interrupt 时直接返回 resume 的值。所以 interrupt 之前不能放有副作用的代码（比如扣款），要么挪到 interrupt 之后或单独节点，要么做幂等。

追问链：一个节点里有两个 interrupt 呢？→ 按出现顺序匹配 resume 值，所以顺序不能随条件变化。

**Q6. thread_id 怎么用？多租户要注意什么？**

30 秒答：同一张图，不同 thread_id 的状态完全独立，今天代码里 A 暂停时 B 还是空的。多租户下 thread_id 由服务端生成并带租户前缀，**每次读写都校验这个 thread 属于当前租户和用户**，否则别人改个 id 就能读到你的会话。

**Q7. 时间旅行和分叉怎么用？**

30 秒答：`get_state_history` 列出这个 thread 的所有快照（最新在前）；拿某个旧快照的 config 调 `update_state` 改值，会生成一个**新分支**，原来的历史不变；再 `invoke(None, 新config)` 从那里继续跑。用途：调试"第 3 步改一下会怎样"、实现"从这一步重新生成"。今天代码分叉后快照从 7 个变成 11 个，原来那条线的"人工审核：通过"还在。

**Q8. 并行节点和 super-step？**

30 秒答：LangGraph 用的是 Pregel / BSP 模型：同一个 super-step 里所有可运行节点并行执行，全部结束后统一用 reducer 合并，再存快照。动态扇出用 `Send` 做 map-reduce。如果某个节点失败，同一步里**已成功节点的写入会作为 pending writes 保存**，恢复时不再重跑它们。

**Q9. 怎么做流式输出给前端？**

30 秒答：`stream` 的 stream_mode 常用三种：**updates**（每个节点跑完推它的更新，适合展示"正在调用工具"）、**values**（每步推完整 State）、**messages**（推模型逐 token 输出）；1.3.2 还有 custom、tasks、checkpoints、debug 等。后端转成 SSE，前端按事件类型渲染步骤条和打字机效果。

**今天的代码演示什么**：write → check 的循环（tries 到 2 才去 review），logs 用 reducer 追加、draft 被覆盖；review 里 interrupt 暂停，A 线程暂停时 B 线程是空的；resume 后完成；最后从 tries=1 的旧快照分叉改 draft，原历史保留。

**面试这样答：**LangGraph 把 Agent 建成状态图，我用它主要是为了运行时能力。状态靠 reducer 合并，每个 super-step 结束按 thread_id 存 Checkpoint；人工审批用 interrupt 暂停，Command(resume) 恢复时节点会重跑，所以副作用放在 interrupt 之后并做幂等。生产用 Postgres checkpointer，thread_id 带租户前缀并校验归属，recursion_limit 显式设小值，调试用历史快照分叉重跑。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day178_langgraph_points.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 178        # 打开这一天
node study-days/day.js 178 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 python day178_langgraph_points.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `class State` |
| 16 | `def write()` |
| 21 | `def check()` |
| 25 | `def route()` |
| 29 | `def review()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# LangGraph 高频题一次演示：reducer、条件边循环、thread_id 隔离、interrupt 恢复、历史快照与分叉（langgraph==1.3.2）
import operator
from typing import Annotated, TypedDict
```

#### 第 2 段 · 原文件第 5～7 行

```python
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt
```

#### 第 3 段 · 原文件第 10～13 行

```python
class State(TypedDict):
    logs: Annotated[list[str], operator.add]  # 有 reducer：各节点返回的列表会追加
    draft: str                                # 没有 reducer：后写覆盖前写
    tries: int
```

#### 第 4 段 · 原文件第 16～18 行

```python
def write(s: State) -> dict:
    n = s["tries"] + 1
    return {"draft": f"v{n}", "tries": n, "logs": [f"write v{n}"]}
```

#### 第 5 段 · 原文件第 21～22 行

```python
def check(s: State) -> dict:
    return {"logs": [f"check {s['draft']}"]}
```

#### 第 6 段 · 原文件第 25～26 行

```python
def route(s: State) -> str:  # 条件边：没通过就回到 write，最多 3 次
    return "review" if s["tries"] >= 2 else "write"
```

#### 第 7 段 · 原文件第 29～31 行

```python
def review(s: State) -> dict:
    verdict = interrupt({"draft": s["draft"]})  # 暂停等人；恢复时本节点从头重跑
    return {"logs": [f"人工审核：{verdict}"]}
```

#### 第 8 段 · 原文件第 34～42 行

```python
g = StateGraph(State)
g.add_node("write", write)
g.add_node("check", check)
g.add_node("review", review)
g.add_edge(START, "write")
g.add_edge("write", "check")
g.add_conditional_edges("check", route, ["write", "review"])
g.add_edge("review", END)
app = g.compile(checkpointer=InMemorySaver())
```

#### 第 9 段 · 原文件第 44～51 行

```python
a, b = {"configurable": {"thread_id": "A"}}, {"configurable": {"thread_id": "B"}}
init = {"logs": [], "draft": "", "tries": 0}
out = app.invoke(init, a)
print("A 暂停在:", app.get_state(a).next, "等待审核:", out["__interrupt__"][0].value)
print("B 还没开始:", app.get_state(b).values)
done = app.invoke(Command(resume="通过"), a)
print("A 完成 logs:", done["logs"])
print("A draft（被覆盖）:", done["draft"], "tries:", done["tries"])
```

#### 第 10 段 · 原文件第 53～62 行

```python
history = list(app.get_state_history(a))  # 最新在前
print("A 快照数:", len(history))
final_cfg = history[0].config  # 记住原来那条线的最终快照
target = next(h for h in history if h.next == ("check",) and h.values["tries"] == 1)
fork = app.update_state(target.config, {"draft": "v1-人工改"})  # 从旧快照分叉，不影响原历史
forked = app.invoke(None, fork)
print("分叉后 A 最新暂停在:", app.get_state(a).next, "draft:", forked["draft"])
print("分叉 logs:", forked["logs"])
print("原来那条线的结果还在:", app.get_state(final_cfg).values["logs"][-1])
print("A 快照数（分叉后）:", len(list(app.get_state_history(a))))
```

### 参考输出（你的程序最后应该打印出这些）

```text
A 暂停在: ('review',) 等待审核: {'draft': 'v2'}
B 还没开始: {}
A 完成 logs: ['write v1', 'check v1', 'write v2', 'check v2', '人工审核：通过']
A draft（被覆盖）: v2 tries: 2
A 快照数: 7
分叉后 A 最新暂停在: ('review',) draft: v2
分叉 logs: ['write v1', 'check v1-人工改', 'write v2', 'check v2']
原来那条线的结果还在: 人工审核：通过
A 快照数（分叉后）: 11
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码里 interrupt 恢复后，review 节点是从哪里开始执行的？

- A. 从 interrupt 那一行的下一行
- B. 从 review 节点的第一行重新执行
- C. 从 write 节点重新开始
- D. 不执行，直接结束

<details><summary>答案与解析</summary>

**正确答案：B**。恢复时节点从头重跑，第二次执行到 interrupt 时直接返回 resume 的值。所以 interrupt 前的副作用会重复。

</details>

### 2. 先作答

今天代码最后 draft 是 v2、logs 有 5 条，原因是？

- A. draft 和 logs 都有 reducer
- B. draft 没有 reducer 被覆盖，logs 用 operator.add 追加
- C. logs 被截断了
- D. draft 只写了一次

<details><summary>答案与解析</summary>

**正确答案：B**。没有 reducer 的字段后写覆盖前写；Annotated[list, operator.add] 的字段把每次返回的列表追加。

</details>

### 3. 先作答

用 update_state 从旧快照分叉并继续跑之后，原来那条线的结果？

- A. 被新分支覆盖
- B. 被删除
- C. 仍然保留，可以通过原 config 读到
- D. 变成 interrupt 状态

<details><summary>答案与解析</summary>

**正确答案：C**。分叉生成新快照，原历史不变，今天代码输出"原来那条线的结果还在: 人工审核：通过"。

</details>

### 4. 先作答

langgraph 1.3.2 不传 recursion_limit 时默认上限是？

- A. 25
- B. 100
- C. 10007
- D. 没有上限

<details><summary>答案与解析</summary>

**正确答案：C**。1.3.2 源码 _config.py 里 DEFAULT_RECURSION_LIMIT 默认 10007（可用环境变量改），老版本是 25，所以生产要显式传。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. interrupt 恢复时要注意什么？</summary>

用 Command(resume) 恢复时节点从头重跑，interrupt 之前的副作用会重复执行，要挪到之后或单独节点，并做幂等。

</details>

<details><summary>2. Checkpoint 什么时候存、按什么隔离？</summary>

每个 super-step 结束存一次，包含 State 值、下一步节点和父快照，按 thread_id 隔离；生产用 Postgres checkpointer。

</details>

<details><summary>3. 并行节点同时写没有 reducer 的字段会怎样？</summary>

抛 InvalidUpdateError（每步只能收一个值），要加 reducer 或拆成不同字段。

</details>

## 动手任务

20 分钟：① 录音答 Q4、Q5、Q7，每题不超过 40 秒；② 改今天的代码，在 review 节点 interrupt 之前加一行 `print("发通知")`，运行后数一数打印了几次，用一句话解释原因，再把它挪到 interrupt 之后对比；③ 在 `yoke-agent/docs/interview/langgraph.md` 写 9 题的自己版本答案，并附上 YokeAgent 里 thread_id 的生成和校验规则。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是熟悉 LangGraph 源码的面试官，考我"LangGraph 与状态管理"。按这个顺序连环问：State 和 reducer → 并行节点写同一字段 → Checkpoint 存什么、什么时候存 → interrupt 恢复时节点怎么执行 → 由此带来的副作用问题怎么解决 → thread_id 多租户隔离 → 时间旅行分叉的用途 → 生产环境 checkpointer 选型。规则：一次只问一个；我答错或含糊时，不要直接纠正，给我一个能运行的小实验思路让我自己验证（比如"在 interrupt 前加一行 print，看会打印几次"）；最后给我一份 3 条的改进清单。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 178 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day177](../Day177/README.md) ｜ [总目录](../INDEX.md) ｜ [Day179 →](../Day179/README.md)
