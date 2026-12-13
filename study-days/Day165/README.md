# Day 165 · Agent 间通信与共享状态

> 第 24 周 · Multi-Agent 模式 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-27（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清多 Agent 之间的三种通信方式，会用 reducer 和命名空间设计共享状态，知道并行写冲突在 LangGraph 里和跨进程时分别怎么处理

**为什么值得学**：M24 的验收标准写着"子 Agent 之间通过共享状态传递结果"；共享状态设计不好，要么互相覆盖，要么上下文爆炸，这是多 Agent 面试的高频追问

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 多 Agent 之间有哪些通信方式？
2. 共享状态怎么设计才不打架？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 黑板 Blackboard | 所有 Agent 共用的一块状态，谁都可以读，按规则写 |
| 消息传递 | Agent 之间互相发消息（邮箱 / 队列），不共享状态 |
| Channel 通道 | LangGraph 里 State 的每个 key 就是一个通道，节点通过它读写数据 |
| InvalidUpdateError | 同一步里多个节点写了同一个没有 reducer 的 key，LangGraph 抛的错 |
| 命名空间 | 每个 Agent 只写属于自己的那格，比如 `artifacts["coder"]` |
| 乐观锁 | 写之前比对版本号，版本变了说明别人改过，拒绝写入，让你重新读再合并 |

**结论**：多 Agent 通信有三种：**共享状态（黑板）**、**消息传递**、**调用返回**（子 Agent 当工具）。同一个 LangGraph 图里最常用共享状态，规则只有一条：**可能被并行写的 key 必须有 reducer，各自的产物写进自己的命名空间**。跨进程共享（Redis / PostgreSQL）没有 reducer 帮你，要用版本号做乐观锁。

**1. 三种通信方式**

| 方式 | 怎么做 | 优点 | 缺点 |
| --- | --- | --- | --- |
| 共享状态（黑板） | 大家读写同一个 State | 简单，汇合节点一次读全 | 容易互相覆盖、上下文膨胀 |
| 消息传递 | A 往 B 的邮箱发消息 | 解耦，可以跨进程、跨服务 | 要处理顺序、丢失、重复 |
| 调用返回 | 主 Agent 调子 Agent，拿返回值 | 边界最清楚，子 Agent 上下文完全隔离 | 只能一问一答 |

跨服务、跨团队的 Agent 通信会用到 A2A 这类协议（第 25 周），本质上是标准化的消息传递。

**2. LangGraph 里的并行写冲突（今天代码第 1 部分）**：researcher 和 coder 在同一步并行执行，都写 `notes` 这个普通字段。LangGraph 不会悄悄选一个，而是直接抛错：

```
InvalidUpdateError - At key 'notes': Can receive only one value per step.
Use an Annotated key to handle multiple values.
```

这是好事：如果它悄悄用后写的覆盖先写的，你会得到一个"有时候丢数据"的随机 bug。前端类比：React 里两个 setState 同时基于旧值计算，后一个覆盖前一个，所以要用函数式更新 `setX(prev => ...)`，reducer 起的就是这个作用。

**3. 正确的 State 设计（今天代码第 2 部分）**

- `channel: Annotated[list[str], operator.add]`：公共频道，大家都能追加消息。
- `artifacts: Annotated[dict[str, str], merge]`：产物按 Agent 名分格，各写各的。
- `report: str`：只有 analyst 一个节点写，不需要 reducer。
- 汇合：`g.add_edge(["researcher", "coder"], "analyst")`，两个都完成才执行 analyst，它一次读到整块黑板。

**4. 共享什么，不共享什么**：共享**结论和产物**（摘要、文件路径、结构化数据），不共享**过程**（每个子 Agent 的完整对话、工具原始输出）。子 Agent 的过程放在它自己的子图状态里（第 21 周子图可以有独立的 State），只把输出映射回父图。否则汇合节点的上下文会和单 Agent 一样大，多 Agent 的意义就没了。

**5. 跨进程的黑板（今天代码第 3 部分）**：多个 Worker 进程共享 Redis 或数据库里的一份状态时，典型 bug 是"A 和 B 都读到版本 1，各改各的，后写的覆盖先写的"。用版本号做乐观锁：

```
UPDATE run_state SET value = :new, version = version + 1
WHERE run_id = :id AND version = :read_version;     -- 影响行数为 0 说明被别人改过
```

冲突后重新读取、合并、再写。另一种思路是**只追加事件**（每个 Agent 只往事件表里 INSERT），状态由事件推导出来，天然没有覆盖问题，第 27 周的事件溯源就是这个。

**在 YokeAgent 里**：一次多 Agent Run 的共享状态 = 公共频道（追加）+ 按 Agent 分格的产物 + 只由 Supervisor 写的控制字段；状态通过 Checkpoint 落到 PostgreSQL；跨 Worker 的写入用版本号乐观锁。

**面试这样答：**多 Agent 通信有共享状态、消息传递、调用返回三种。同一个 LangGraph 图里我用共享状态，可能被并行写的 key 都配 reducer，比如公共频道用列表追加、产物用按 Agent 名分格的字典合并，单一写入者的字段才用普通类型；LangGraph 遇到并行写同一个无 reducer 的 key 会直接抛 InvalidUpdateError。共享的只是结论和产物，子 Agent 的过程留在自己的子图里。跨进程共享时用版本号做乐观锁，或者改成只追加的事件表。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day165_shared_state.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 165        # 打开这一天
node study-days/day.js 165 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 python day165_shared_state.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `def build()` |
| 22 | `# 1.` |
| 23 | `class Bad` |
| 34 | `# 2.` |
| 35 | `def merge()` |
| 39 | `class Good` |
| 45 | `def analyst()` |
| 62 | `# 3.` |
| 66 | `def write()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Agent 间通信：共享状态（黑板）怎么写才不打架——LangGraph 并行写同一个 key 会直接报错，要用 reducer / 命名空间
import operator
from typing import Annotated, TypedDict
```

#### 第 2 段 · 原文件第 5～6 行

```python
from langgraph.errors import InvalidUpdateError
from langgraph.graph import END, START, StateGraph
```

#### 第 3 段 · 原文件第 9～19 行

```python
def build(state_cls: type, researcher, coder, analyst=None):
    g = StateGraph(state_cls)
    g.add_node("researcher", researcher)
    g.add_node("coder", coder)
    g.add_edge(START, "researcher")
    g.add_edge(START, "coder")            # 两个子 Agent 同一步并行
    if analyst:
        g.add_node("analyst", analyst)
        g.add_edge(["researcher", "coder"], "analyst")   # 两个都完成才执行（汇合）
        g.add_edge("analyst", END)
    return g.compile()
```

#### 第 4 段 · 原文件第 22～24 行

```python
# 1. 错误写法：共享一个普通字段，两个 Agent 同一步都写 → 后写的覆盖谁？LangGraph 直接拒绝
class Bad(TypedDict):
    notes: str
```

#### 第 5 段 · 原文件第 27～31 行

```python
bad = build(Bad, lambda s: {"notes": "竞品支持断点续跑"}, lambda s: {"notes": "原型已跑通"})
try:
    bad.invoke({"notes": ""})
except InvalidUpdateError as e:
    print("错误写法:", type(e).__name__, "-", str(e).splitlines()[0])
```

#### 第 6 段 · 原文件第 34～36 行

```python
# 2. 正确写法：公共频道用 reducer 追加；各自产物写进自己的命名空间
def merge(a: dict, b: dict) -> dict:
    return {**a, **b}
```

#### 第 7 段 · 原文件第 39～42 行

```python
class Good(TypedDict):
    channel: Annotated[list[str], operator.add]    # 公共频道：大家都能追加的消息
    artifacts: Annotated[dict[str, str], merge]    # 产物：key = Agent 名，只写自己那格
    report: str                                    # 只有 analyst 写，不需要 reducer
```

#### 第 8 段 · 原文件第 45～47 行

```python
def analyst(s: Good) -> dict:
    # 汇合节点读"黑板"上的全部内容，而不是去问每个 Agent
    return {"report": f"综合 {len(s['channel'])} 条消息、{len(s['artifacts'])} 份产物 -> 建议上线"}
```

#### 第 9 段 · 原文件第 50～59 行

```python
good = build(
    Good,
    lambda s: {"channel": ["researcher: 竞品支持断点续跑"], "artifacts": {"researcher": "调研.md"}},
    lambda s: {"channel": ["coder: 原型已跑通"], "artifacts": {"coder": "checkpoint.py"}},
    analyst,
)
out = good.invoke({"channel": [], "artifacts": {}, "report": ""})
print("频道:", sorted(out["channel"]))
print("产物:", dict(sorted(out["artifacts"].items())))
print("报告:", out["report"])
```

#### 第 10 段 · 原文件第 62～63 行

```python
# 3. 跨进程的黑板（Redis / PostgreSQL）没有 reducer，用版本号做乐观锁，防止"读旧值再覆盖"
board = {"value": "v1", "version": 1}
```

#### 第 11 段 · 原文件第 66～70 行

```python
def write(new: str, read_version: int) -> str:
    if board["version"] != read_version:
        return f"冲突：你读到的是版本 {read_version}，当前是 {board['version']}，请重新读取后合并"
    board.update(value=new, version=read_version + 1)
    return f"写入成功，版本 -> {board['version']}"
```

#### 第 12 段 · 原文件第 73～74 行

```python
print("A 写:", write("A 的结论", read_version=1))
print("B 写:", write("B 的结论", read_version=1))   # B 也是基于版本 1 改的
```

### 参考输出（你的程序最后应该打印出这些）

```text
错误写法: InvalidUpdateError - At key 'notes': Can receive only one value per step. Use an Annotated key to handle multiple values.
频道: ['coder: 原型已跑通', 'researcher: 竞品支持断点续跑']
产物: {'coder': 'checkpoint.py', 'researcher': '调研.md'}
报告: 综合 2 条消息、2 份产物 -> 建议上线
A 写: 写入成功，版本 -> 2
B 写: 冲突：你读到的是版本 1，当前是 2，请重新读取后合并
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码第 1 部分：researcher 和 coder 并行写同一个普通字段 notes
bad.invoke({"notes": ""})
```

- A. 返回后写的那个值
- B. 返回先写的那个值
- C. 抛 InvalidUpdateError

<details><summary>答案与解析</summary>

**正确答案：C**。实际输出：InvalidUpdateError - At key 'notes': Can receive only one value per step.

</details>

### 2. 看代码，猜输出

```python
# 今天代码第 2 部分
print("频道:", sorted(out["channel"]))
```

- A. 频道: ['researcher: 竞品支持断点续跑']
- B. 频道: ['coder: 原型已跑通', 'researcher: 竞品支持断点续跑']
- C. 频道: []

<details><summary>答案与解析</summary>

**正确答案：B**。channel 用 operator.add 合并两个分支的追加，排序后 c 在 r 前面。

</details>

### 3. 看代码，猜输出

```python
# 第 3 部分：A、B 都基于版本 1 写
print("B 写:", write("B 的结论", read_version=1))
```

- A. B 写: 写入成功，版本 -&gt; 3
- B. B 写: 冲突：你读到的是版本 1，当前是 2，请重新读取后合并
- C. B 写: 写入成功，版本 -&gt; 2

<details><summary>答案与解析</summary>

**正确答案：B**。A 已经把版本改成 2，B 拿着旧版本 1 写入被拒绝，这就是乐观锁。

</details>

### 4. 先作答

Good 里的 report 字段为什么不需要 reducer？

- A. 因为它是字符串
- B. 只有 analyst 一个节点写它，不会在同一步被多个节点写
- C. LangGraph 会自动处理

<details><summary>答案与解析</summary>

**正确答案：B**。是否需要 reducer 取决于会不会被并行写，和类型无关。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 多 Agent 之间有哪些通信方式？</summary>

共享状态（黑板）、消息传递（邮箱 / 队列 / A2A）、调用返回（子 Agent 当工具）；同图内常用共享状态，跨服务用消息传递。

</details>

<details><summary>2. 共享状态怎么设计才不打架？</summary>

可能并行写的 key 配 reducer（列表追加、按 Agent 名分格的字典合并），单一写入者才用普通字段；只共享结论和产物，过程留在子图；跨进程用版本号乐观锁或只追加事件。

</details>

## 动手任务

在今天代码基础上：① 给 Good 加一个 `errors: Annotated[list[str], operator.add]`，让 coder 往里写一条错误，analyst 看到错误时报告改为"建议暂缓上线"；② 把 `artifacts` 的 merge 改成"同一个 key 被写两次就抛异常"，构造一个两个分支都写 `artifacts["shared"]` 的例子验证它能发现越界写；③ 第 3 部分加一个 `retry_write`：冲突时重新读取最新值，把两边结论拼起来再写。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了多 Agent 的通信和共享状态：LangGraph 的 reducer、InvalidUpdateError、命名空间、跨进程乐观锁。代码如下（粘贴）。请你扮演 Agent 平台研发面试官，先问我三种通信方式怎么选，再追问：共享状态会不会让上下文爆炸、两个 Worker 进程同时改一份状态怎么办、为什么 LangGraph 选择报错而不是覆盖。一次一个问题，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 165 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day164](../Day164/README.md) ｜ [总目录](../INDEX.md) ｜ [Day166 →](../Day166/README.md)
