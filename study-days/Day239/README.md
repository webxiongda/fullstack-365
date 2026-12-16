# Day 239 · Checkpoint 与持久化

> 第 35 周 · LangGraph 生产化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-16（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 SqliteSaver 给 LangGraph 图加上 Checkpoint，模拟进程崩溃后用同一个 thread_id 从断点续跑，并说清每一步存了什么

**为什么值得学**：Agent 任务动辄跑几分钟到几小时，进程重启、发版、OOM 都会打断它；Checkpoint 是"可暂停、可恢复"的地基，也是 LangGraph 面试必问的第一题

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
- `node study-days/day.js 239`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 239 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 239 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 239 天：Checkpoint 与持久化」，阶段目标：能用 SqliteSaver 给 LangGraph 图加上 Checkpoint，模拟进程崩溃后用同一个 thread_id 从断点续跑，并说清每一步存了什么。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. LangGraph 的 Checkpoint 什么时候存、存了什么？
2. 进程崩溃后怎么恢复？哪些节点会重跑？
3. thread_id 怎么设计？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Checkpoint | 图每跑完一步，把整个 State 拍一张快照存起来，下次可以从这张快照接着跑 |
| Checkpointer / Saver | 负责把快照写到哪里的组件：InMemorySaver（内存）、SqliteSaver（文件）、PostgresSaver（生产） |
| thread_id | 一条执行线的编号，同一个 thread_id 的快照串成一条历史。YokeAgent 里就是 run_id |
| super-step | 图执行的一"拍"：这一拍里能并行跑的节点都跑完，才算一步，每一步结束存一次 Checkpoint |
| StateSnapshot | `get_state()` 返回的快照对象：values（状态）、next（下一个要跑的节点）、metadata（step、source）等 |
| durability | 落盘时机：sync（每步写完才继续）、async（边跑边写，默认）、exit（只在结束时写） |

**结论**：编译图时传 `checkpointer`，调用时在 config 里带 `thread_id`，LangGraph 就会在**每个 super-step 结束后**把 State 存一份。进程挂了，换一个进程、重新编译同一张图、连同一个库，用 `invoke(None, 同一个 thread_id)` 就能从最后一个快照继续。**已经完成的节点不会重跑，正在跑、没跑完的节点会重跑**，所以有副作用的节点必须幂等。以 langgraph==1.3.2 + langgraph-checkpoint-sqlite==3.2.0 为准。

**1. 一次运行会存哪几张快照**

```
step=-1  source=input   刚收到输入，next=('__start__',)
step=0   source=loop    输入写进 State，next=('search',)
step=1   source=loop    search 跑完，next=('write',)      ← 崩溃后从这里恢复
step=2   source=loop    write 跑完，next=()               ← 结束
```

今天代码打印的 `[2, 1, 0, -1]` 就是这四张，`list()` 返回的顺序是新到旧。每张快照里除了 values，还有 `parent_config`（上一张是谁，串成链表）和 pending writes（同一步里已经成功的并行节点的写入，恢复时这些节点不用重跑）。

**2. 今天代码做了什么**

1. 第一个"进程"：`search` 成功，`write` 抛异常模拟被 kill。此时库里已经有 step=1 的快照。
2. 关掉连接，相当于进程退出，内存里的图对象全丢了。
3. 第二个"进程"：重新 `sqlite3.connect` + 重新 `compile`，`get_state` 读到 search 的日志和 `next=('write',)`。
4. `invoke(None, cfg)`：输入传 `None` 表示"不给新输入，接着跑"。结果 search 只执行了 1 次，write 执行了 2 次（第一次崩了）。

**3. durability：什么时候真正落盘**

| 模式 | 行为 | 适合 |
| --- | --- | --- |
| sync | 每一步写完 Checkpoint 才开始下一步 | 支付、退款这类最怕丢进度的任务 |
| async（默认） | 下一步开始执行的同时后台写上一步 | 大多数场景，性能和可靠性折中 |
| exit | 只在图结束或中断时写 | 短任务、追求速度，中途崩溃会丢全部进度 |

用法：`app.invoke(inputs, cfg, durability="sync")`。

**4. Saver 怎么选**

| Saver | 包 | 用途 |
| --- | --- | --- |
| InMemorySaver | langgraph 自带 | 单测、Notebook，进程一退就没了 |
| SqliteSaver / AsyncSqliteSaver | langgraph-checkpoint-sqlite | 本地开发、单机小工具 |
| PostgresSaver / AsyncPostgresSaver | langgraph-checkpoint-postgres | 生产，多 Worker 共享，YokeAgent 用这个 |

```
# 生产写法参考（PostgreSQL，API 以官方文档为准）
from langgraph.checkpoint.postgres import PostgresSaver

with PostgresSaver.from_conn_string(DB_URI) as saver:
    saver.setup()                       # 第一次运行建表，相当于迁移
    app = graph.compile(checkpointer=saver)
    app.invoke(inputs, {"configurable": {"thread_id": run_id}})

# SQLite 也有同样的上下文管理器写法
with SqliteSaver.from_conn_string("yoke.sqlite") as saver: ...
```

**5. 常见坑**

- **thread_id 用错粒度**：用 user_id 当 thread_id，一个用户的所有任务挤在一条历史里互相覆盖。应该一个任务（run）一个 thread_id。
- **State 里放了不能序列化的东西**：数据库连接、函数、文件句柄放进 State，存 Checkpoint 时直接报错。State 只放纯数据，连接放闭包或依赖里（今天的 `build(conn)` 就是这样）。
- **以为恢复后什么都不会重跑**：崩溃时正在跑的节点会从头再跑一遍，发邮件、扣款这种操作要带幂等键（第 34 周学过），第 167 天项目里会做。
- **Checkpoint 越积越多**：每步一张全量快照，长任务很快几千条。要定期清理已完成任务（`delete_thread`），或只保留最近 N 张。

**前端类比**：像在线文档的"自动保存草稿"，每次输入停下来就存一份，浏览器崩了重新打开还在；thread_id 就是文档 id。

**在 YokeAgent 里**：每个 Agent 任务一个 run_id 当 thread_id，Checkpoint 存 PostgreSQL；Worker 重启时扫描状态是"运行中"的 run，挨个 `invoke(None, ...)` 续跑。

**面试这样答：**LangGraph 的 Checkpointer 在每个 super-step 结束后把整个 State 连同下一步要跑的节点存成快照，按 thread_id 串成历史。进程崩溃后，重新编译同一张图、连同一个存储，用同一个 thread_id 调 invoke(None) 就从最后一个快照继续，已完成的节点不重跑，没跑完的节点会重跑，所以有副作用的节点要幂等。生产用 PostgresSaver，默认 async 落盘，关键任务用 sync；thread_id 按任务粒度设计，State 只放可序列化数据，并定期清理已完成任务的快照。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day141_checkpoint_sqlite.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 239        # 打开这一天
node study-days/day.js 239 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 --with langgraph-checkpoint-sqlite==3.2.0 python day141_checkpoint_sqlite.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 12 | `class State` |
| 21 | `def search()` |
| 26 | `def write()` |
| 33 | `def build()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
# Checkpoint 落盘到 SQLite：第一次运行在第 2 步"崩溃"，换一个连接（模拟重启）用同一个 thread_id 续跑
import operator
import sqlite3
import tempfile
from pathlib import Path
from typing import Annotated, TypedDict
```

#### 第 2 段 · 原文件第 8～9 行

```python
from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import END, START, StateGraph
```

#### 第 3 段 · 原文件第 12～14 行

```python
class State(TypedDict):
    task: str
    logs: Annotated[list[str], operator.add]  # reducer：每个节点返回的日志追加进来
```

#### 第 4 段 · 原文件第 17～18 行

```python
CALLS: dict[str, int] = {"search": 0, "write": 0}  # 统计每个节点真实执行了几次
CRASH = {"on": True}  # 第一次运行时让 write 节点模拟进程崩溃
```

#### 第 5 段 · 原文件第 21～23 行

```python
def search(state: State) -> dict:
    CALLS["search"] += 1
    return {"logs": [f"search: 查到 3 篇关于 {state['task']} 的资料"]}
```

#### 第 6 段 · 原文件第 26～30 行

```python
def write(state: State) -> dict:
    CALLS["write"] += 1
    if CRASH["on"]:
        raise RuntimeError("进程被 kill（模拟）")
    return {"logs": ["write: 报告已生成"]}
```

#### 第 7 段 · 原文件第 33～40 行

```python
def build(conn: sqlite3.Connection):
    g = StateGraph(State)
    g.add_node("search", search)
    g.add_node("write", write)
    g.add_edge(START, "search")
    g.add_edge("search", "write")
    g.add_edge("write", END)
    return g.compile(checkpointer=SqliteSaver(conn))
```

#### 第 8 段 · 原文件第 43～44 行

```python
db = Path(tempfile.mkdtemp()) / "yoke_ckpt.sqlite"
cfg = {"configurable": {"thread_id": "task-42"}}
```

#### 第 9 段 · 原文件第 46～52 行

```python
# ---- 第一次"进程"：跑到 write 时崩溃 ----
conn1 = sqlite3.connect(db, check_same_thread=False)
try:
    build(conn1).invoke({"task": "LangGraph", "logs": []}, cfg)
except RuntimeError as e:
    print("第一次运行失败:", e)
conn1.close()  # 进程退出，内存里的图对象全部丢掉
```

#### 第 10 段 · 原文件第 54～66 行

```python
# ---- 第二次"进程"：重新连库、重新编译图 ----
CRASH["on"] = False
conn2 = sqlite3.connect(db, check_same_thread=False)
app = build(conn2)
snap = app.get_state(cfg)
print("重启后读到的进度:", snap.values["logs"])
print("下一个要跑的节点:", snap.next)
result = app.invoke(None, cfg)  # 传 None = 不给新输入，从断点继续
print("最终日志:", result["logs"])
print("节点执行次数:", CALLS)
steps = [c.metadata["step"] for c in app.checkpointer.list(cfg)]
print("task-42 的 checkpoint 步号（新→旧）:", steps)
conn2.close()
```

### 参考输出（你的程序最后应该打印出这些）

```text
第一次运行失败: 进程被 kill（模拟）
重启后读到的进度: ['search: 查到 3 篇关于 LangGraph 的资料']
下一个要跑的节点: ('write',)
最终日志: ['search: 查到 3 篇关于 LangGraph 的资料', 'write: 报告已生成']
节点执行次数: {'search': 1, 'write': 2}
task-42 的 checkpoint 步号（新→旧）: [2, 1, 0, -1]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print("节点执行次数:", CALLS)
```

- A. {'search': 1, 'write': 1}
- B. {'search': 2, 'write': 2}
- C. {'search': 1, 'write': 2}

<details><summary>答案与解析</summary>

**正确答案：C**。search 在崩溃前已经完成并存了 Checkpoint，恢复时不重跑；write 第一次崩了，恢复后从头再跑一次，所以是 2 次。

</details>

### 2. 先作答

app.invoke(None, {"configurable": {"thread_id": "task-42"}}) 里的 None 是什么意思？

- A. 清空这个 thread 的状态重新开始
- B. 不给新输入，从这个 thread 最后一个 Checkpoint 接着跑
- C. 只读取状态，不执行任何节点

<details><summary>答案与解析</summary>

**正确答案：B**。输入为 None 时 LangGraph 从已有快照的 next 继续执行；只读状态要用 get_state。

</details>

### 3. 先作答

用 durability="exit" 跑一个 10 步的任务，第 7 步时进程被 kill，重启后会怎样？

- A. 从第 7 步继续
- B. 从第 6 步继续
- C. 没有可用的进度，只能从头跑

<details><summary>答案与解析</summary>

**正确答案：C**。exit 模式只在图结束或中断时写 Checkpoint，中途崩溃前什么都没写下来。

</details>

### 4. 看代码，猜输出

```python
# 今天代码最后一行
print(steps)  # [2, 1, 0, -1]
# step=-1 那张快照代表什么？
```

- A. 刚收到输入、还没写进 State 的时刻
- B. write 节点崩溃的时刻
- C. 图结束的时刻

<details><summary>答案与解析</summary>

**正确答案：A**。step=-1 的 source 是 input，表示收到输入；0 是输入写进 State，之后每个节点跑完加 1。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. LangGraph 的 Checkpoint 什么时候存、存了什么？</summary>

每个 super-step 结束后存一次，内容是完整 State、下一步要跑的节点 next、metadata（step、source）和父快照引用，按 thread_id 串成历史。

</details>

<details><summary>2. 进程崩溃后怎么恢复？哪些节点会重跑？</summary>

重新编译图、连同一个存储，用同一个 thread_id 调 invoke(None)；已完成的节点不重跑，崩溃时正在跑的节点会重跑，所以副作用要幂等。

</details>

<details><summary>3. thread_id 怎么设计？</summary>

按任务粒度，一个 run 一个 thread_id，不要用 user_id；YokeAgent 里直接用 run_id。

</details>

## 动手任务

在 `yoke-agent/playground/day141/` 跑通今天的代码，然后：① 在 `search` 和 `write` 之间加一个 `review` 节点，让崩溃发生在 review 里，验证 search 只跑 1 次；② 给 `invoke` 加 `durability="exit"` 再跑一遍，观察重启后 `get_state` 读到了什么，用一句话写下结论；③ 用 `sqlite3` 命令行打开库文件执行 `.tables`，记下 SqliteSaver 建了哪几张表。交付：代码 + 三段输出截图 + 一句话结论。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 LangGraph 的 Checkpoint：用 SqliteSaver 落盘，模拟进程崩溃后用同一个 thread_id 续跑（代码粘贴在下面）。请你扮演 Agent 平台方向的面试官，围绕"崩溃恢复"连环追问：哪些节点会重跑、durability 三种模式怎么选、thread_id 怎么设计、多个 Worker 同时恢复同一个任务怎么办。一次只问一个问题，等我回答后指出漏洞再追问，不要直接给出答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 239 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day238](../Day238/README.md) ｜ [总目录](../INDEX.md) ｜ [Day240 →](../Day240/README.md)
