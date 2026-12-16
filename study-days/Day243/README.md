# Day 243 · 时间旅行与状态回放

> 第 35 周 · LangGraph 生产化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-20（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 get_state_history 翻出一个任务的所有 Checkpoint，从过去某一步回放，或用 update_state 改状态分叉重跑，并说清原历史为什么还在

**为什么值得学**：Agent 出错时最难的是复现；时间旅行让你回到出错前一步改一个值再跑，是调试、人工纠错和回归测试的利器，面试官常拿它考你对 Checkpoint 的理解深度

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
- `node study-days/day.js 243`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 243 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 243 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 243 天：时间旅行与状态回放」，阶段目标：能用 get_state_history 翻出一个任务的所有 Checkpoint，从过去某一步回放，或用 update_state 改状态分叉重跑，并说清原历史为什么还在。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. LangGraph 的回放和分叉怎么做？
2. 时间旅行之后原来的历史还在吗？
3. 生产里用时间旅行要注意什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 时间旅行 | 回到某个历史 Checkpoint，从那里重新执行 |
| get_state_history | 按新到旧列出一个 thread 的所有快照，支持 `limit`、`before`、`filter` |
| 回放 replay | `invoke(None, 历史快照的 config)`：从那一步往后重新执行，之前的不动 |
| 分叉 fork | `update_state(历史 config, 新值)` 生成一张改过的新快照，再从它继续，形成一条新分支 |
| as_node | `update_state` 的参数：假装这次修改是某个节点做的，决定接下来跑哪个节点 |
| source | 快照 metadata 里的来源：input、loop（正常执行）、update（人工修改）、fork（回放时复制） |

**结论**：Checkpoint 是一条链表，每张快照都有自己的 config（里面带 checkpoint_id）。拿着某张历史快照的 config 调 `invoke(None, ...)` 就是回放；先 `update_state` 改值再 invoke 就是分叉。两种操作都只**追加**新快照，不删除旧的，`get_state(cfg)` 永远返回最新的那张。以 langgraph==1.3.2 为准。

**1. 今天代码的历史长什么样**

```
step= 2 next=()          query='langgraph 0.2 checkpoint'   ← 第一次跑完
step= 1 next=('search',) query='langgraph 0.2 checkpoint'   ← plan 刚跑完：回到这里
step= 0 next=('plan',)   query=''
step=-1 next=('__start__',) query=None
```

找"出错前一步"的方法：用 `next` 判断，`next == ("search",)` 就是 plan 已完成、search 还没跑的那一刻。

**2. 回放和分叉的区别**

|  | 回放 | 分叉 |
| --- | --- | --- |
| 写法 | `app.invoke(None, before.config)` | `new_cfg = app.update_state(before.config, {...})` `app.invoke(None, new_cfg)` |
| 状态 | 和当时一模一样 | 改过的值 |
| 今天的结果 | search 重跑（2 次），plan 不重跑 | search 用新 query 再跑（3 次） |
| 用途 | 复现问题、模型输出不稳定时看看换一次结果 | 人工纠正模型的错误决定、试"如果当时这样会怎样" |

历史条数从 4 变成 8，新增的 4 张是：回放时先复制一张 `fork`、跑出一张 `loop`；分叉时 `update` 一张、再跑出一张 `loop`。旧的 4 张原封不动，所以审计时能看到"模型最初决定了什么、人改成了什么"。

**3. 用 checkpoint_id 精确定位**

```
# 前端的"执行回放"页面会传一个具体的快照 id 回来
cfg = {"configurable": {"thread_id": "debug-7", "checkpoint_id": "从历史里拿到的 id"}}
app.get_state(cfg)              # 查看那一刻的状态
app.invoke(None, cfg)           # 从那一刻回放
# 分页翻历史：每页 20 张，before 传上一页最后一张的 config
app.get_state_history(cfg, limit=20, before=last_cfg)
```

**4. as_node：改完之后从哪里继续**

`update_state(cfg, values)` 不写 as_node 时，LangGraph 按"最后一个更新状态的节点"决定后续；写 `as_node="plan"` 表示"就当是 plan 节点产出了这个值"，接下来按图的边走到 search。人工改完想跳过某个节点、或者想让某个节点重跑时，就靠它控制。

**5. 坑**

- **回放会重新执行副作用**：回放到工具调用之前，工具会再调一次。生产里回放调试要在沙箱或只读模式下做，或者确保工具幂等。
- **回放不保证结果一样**：真实模型有随机性，回放 LLM 节点可能得到不同输出。要严格复现，就分叉并把模型输出直接写进状态。
- **历史无限增长**：每次回放、分叉都追加快照，调试多了很快膨胀，要有保留策略。
- 用 step 号找快照不可靠（分叉后会出现多个 step=2），用 next、source 或 checkpoint_id 定位。

**前端类比**：Redux DevTools 的时间旅行 + git 的分支。回放像 `git checkout 某个 commit` 再执行一遍，分叉像在那个 commit 上改一行再 commit，原来的分支还在。

**在 YokeAgent 里**：执行详情页列出一个 run 的所有步骤，运维人员可以选中某一步"从这里重跑"或"改参数后重跑"；线上出错的 run，把它的历史状态导出来，变成回归测试用例（第 37 周）。

**面试这样答：**LangGraph 的每张 Checkpoint 都有自己的 checkpoint_id，用 get_state_history 能按新到旧拿到一个 thread 的全部快照。拿某张历史快照的 config 调 invoke(None) 就是回放，之前的节点不重跑；先 update_state 改值再 invoke 就是分叉，可以用 as_node 控制从哪里继续。两种操作都只追加新快照，原历史保留，便于审计。我用它调试 Agent：回到出错前一步改掉错误的工具参数重跑；要注意回放会重新执行副作用，真实模型回放结果也不一定一样。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day145_time_travel.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 243        # 打开这一天
node study-days/day.js 243 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 --with langgraph-checkpoint-sqlite==3.2.0 python day145_time_travel.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 11 | `class State` |
| 20 | `def plan()` |
| 25 | `def search()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# 时间旅行：翻 checkpoint 历史 → 回到某一步 → 改状态分叉重跑（原历史保留）
import sqlite3
import tempfile
from pathlib import Path
from typing import TypedDict
```

#### 第 2 段 · 原文件第 7～8 行

```python
from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import END, START, StateGraph
```

#### 第 3 段 · 原文件第 11～14 行

```python
class State(TypedDict):
    question: str
    query: str
    answer: str
```

#### 第 4 段 · 原文件第 17 行

```python
RUNS = {"plan": 0, "search": 0}
```

#### 第 5 段 · 原文件第 20～22 行

```python
def plan(s: State) -> dict:
    RUNS["plan"] += 1
    return {"query": "langgraph 0.2 checkpoint"}  # 假模型：生成了一个过时的查询词
```

#### 第 6 段 · 原文件第 25～27 行

```python
def search(s: State) -> dict:
    RUNS["search"] += 1
    return {"answer": f"按「{s['query']}」检索到的结论"}
```

#### 第 7 段 · 原文件第 30～35 行

```python
g = StateGraph(State)
g.add_node("plan", plan)
g.add_node("search", search)
g.add_edge(START, "plan")
g.add_edge("plan", "search")
g.add_edge("search", END)
```

#### 第 8 段 · 原文件第 37～40 行

```python
conn = sqlite3.connect(Path(tempfile.mkdtemp()) / "tt.sqlite", check_same_thread=False)
app = g.compile(checkpointer=SqliteSaver(conn))
cfg = {"configurable": {"thread_id": "debug-7"}}
print("第一次:", app.invoke({"question": "怎么持久化", "query": "", "answer": ""}, cfg)["answer"])
```

#### 第 9 段 · 原文件第 42～45 行

```python
print("--- 历史（新 → 旧）---")
history = list(app.get_state_history(cfg))
for snap in history:
    print(f"step={snap.metadata['step']:>2} next={snap.next} query={snap.values.get('query')!r}")
```

#### 第 10 段 · 原文件第 47～48 行

```python
# 找到"plan 刚跑完、search 还没跑"的那一刻
before_search = next(s for s in history if s.next == ("search",))
```

#### 第 11 段 · 原文件第 50～52 行

```python
# 1) 回放：从这个 checkpoint 继续，plan 不会重跑，search 会重跑
app.invoke(None, before_search.config)
print("回放后执行次数:", RUNS)
```

#### 第 12 段 · 原文件第 54～62 行

```python
# 2) 分叉：改掉错误的 query，生成一个新 checkpoint，再从它继续
fork_cfg = app.update_state(before_search.config, {"query": "langgraph 1.3 checkpoint"})
print("分叉后:", app.invoke(None, fork_cfg)["answer"])
print("分叉后执行次数:", RUNS)
print("当前最新状态:", app.get_state(cfg).values["answer"])
after = list(app.get_state_history(cfg))
print("历史条数:", len(history), "->", len(after))
print("新增的 (step, source)，新 → 旧:", [(s.metadata["step"], s.metadata["source"]) for s in after[:4]])
conn.close()
```

### 参考输出（你的程序最后应该打印出这些）

```text
第一次: 按「langgraph 0.2 checkpoint」检索到的结论
--- 历史（新 → 旧）---
step= 2 next=() query='langgraph 0.2 checkpoint'
step= 1 next=('search',) query='langgraph 0.2 checkpoint'
step= 0 next=('plan',) query=''
step=-1 next=('__start__',) query=None
回放后执行次数: {'plan': 1, 'search': 2}
分叉后: 按「langgraph 1.3 checkpoint」检索到的结论
分叉后执行次数: {'plan': 1, 'search': 3}
当前最新状态: 按「langgraph 1.3 checkpoint」检索到的结论
历史条数: 4 -> 8
新增的 (step, source)，新 → 旧: [(3, 'loop'), (2, 'update'), (3, 'loop'), (2, 'fork')]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码：回放 before_search 之后
print("回放后执行次数:", RUNS)
```

- A. {'plan': 2, 'search': 2}
- B. {'plan': 1, 'search': 2}
- C. {'plan': 1, 'search': 1}

<details><summary>答案与解析</summary>

**正确答案：B**。回放点在 plan 完成之后，所以 plan 不重跑，只有 search 再跑一次。

</details>

### 2. 看代码，猜输出

```python
# 分叉之后
print("历史条数:", len(history), "->", len(after))
```

- A. 4 -&gt; 4
- B. 4 -&gt; 6
- C. 4 -&gt; 8

<details><summary>答案与解析</summary>

**正确答案：C**。回放新增 fork + loop 两张，分叉新增 update + loop 两张，旧的 4 张都保留，共 8 张。

</details>

### 3. 先作答

分叉重跑之后，app.get_state({"configurable": {"thread_id": "debug-7"}}) 返回哪一张？

- A. 第一次运行的最终快照
- B. 最新的那张，也就是分叉分支的结果
- C. 报错，因为有两个分支

<details><summary>答案与解析</summary>

**正确答案：B**。只带 thread_id 时总是返回最新快照；今天输出的"当前最新状态"是 1.3 的检索结论。

</details>

### 4. 先作答

为什么不建议用 metadata["step"] 来定位"出错前一步"？

- A. step 是随机数
- B. 分叉后同一个 thread 里会出现多张同 step 的快照
- C. step 只在 SQLite 里有

<details><summary>答案与解析</summary>

**正确答案：B**。今天输出里分叉后出现了两个 step=2 和两个 step=3，要用 next、source 或 checkpoint_id 定位。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. LangGraph 的回放和分叉怎么做？</summary>

回放：拿历史快照的 config 调 invoke(None)；分叉：update_state(历史 config, 新值) 得到新 config，再 invoke(None, 新 config)。

</details>

<details><summary>2. 时间旅行之后原来的历史还在吗？</summary>

在。回放和分叉只追加新快照（source 为 fork / update / loop），get_state 返回最新的，旧快照可以用来审计。

</details>

<details><summary>3. 生产里用时间旅行要注意什么？</summary>

回放会重新执行副作用，要幂等或在沙箱里做；真实模型回放结果不一定一样；历史会膨胀，要有保留策略。

</details>

## 动手任务

在今天代码基础上：① 写一个 `find(history, next_node)` 函数，按 next 找到第一张匹配的快照，代替代码里的 `next(...)`；② 分叉时分别试 `as_node="plan"` 和不写 as_node，打印两种情况下 `update_state` 后的 `get_state(new_cfg).next`，写下区别；③ 打印分叉后完整历史的 `(step, source, next)` 列表，在纸上画出两条分支的树状图。交付：代码 + 输出截图 + 树状图照片。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 LangGraph 的时间旅行：get_state_history、回放、update_state 分叉（代码在下面）。请你出 3 个调试场景题让我用时间旅行解决（例如"模型第 3 步选错了工具""工具返回了脏数据""想对比两个 prompt 版本"），每次只出一题，等我说出具体操作步骤后再点评有没有副作用风险，不要直接给出操作步骤。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 243 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day242](../Day242/README.md) ｜ [总目录](../INDEX.md) ｜ [Day244 →](../Day244/README.md)
