# Day 167 · 项目 M24：Multi-Agent 协作

> 第 24 周 · Multi-Agent 模式 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-29（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M24：给 YokeAgent 加上 Research / Coding / Analysis 三个子 Agent + Supervisor，用共享状态传结果，按 Agent 记录 token，并和单 Agent 方案对比成功率和成本

**为什么值得学**：多 Agent 是 Agent 岗位 JD 的高频关键词，但面试官更看重你有没有做过对比实验；"多 Agent 不一定更好，成本更高时要有成功率提升来证明"这句话今天要变成有数据的结论

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M24 怎么证明多 Agent 有价值？
2. M24 里子 Agent 怎么传递结果？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M24：Multi-Agent 协作**，技术栈 **LangGraph Supervisor**（用 1.3.2 的 Command 自己实现，不依赖额外的包）。验收标准（和"项目"页一致）：① Supervisor 根据任务把工作分给合适的子 Agent；② 子 Agent 之间通过共享状态传递结果；③ 记录每个 Agent 的 token 消耗；④ 和单 Agent 方案比较成功率和成本。下面 7 步按顺序做。

**第 1 步：定义三个子 Agent（25 分钟）**

| 子 Agent | 工具 | 输出写到 |
| --- | --- | --- |
| research | search、fetch（M13 的 RAG 检索也可以挂上） | `artifacts["research"]` |
| coding | run_python（先用受限的本地执行，第 29 周换沙箱） | `artifacts["coding"]` |
| analysis | 不挂工具，只读共享状态写结论 | `artifacts["analysis"]` |

每个子 Agent 是一份 Agent 配置（提示词、工具、模型、步数上限），复用 M3 的配置 Schema。**坑**：别把所有工具都给每个子 Agent，否则拆分就失去意义。

**第 2 步：设计共享状态（25 分钟）**

```
class State(TypedDict):
    needs: list[str]                               # 任务需要的能力（主管判断）
    artifacts: Annotated[dict[str, str], merge]    # 共享状态：按 Agent 名分格
    tokens: Annotated[dict[str, int], add_tokens]  # 每个 Agent 的 token，累加
    route: list[str]                               # 调度路径，只有主管写
```

**关键点**：按第 165 天的规则，可能被多个节点写的 key 都配 reducer；`tokens` 的 reducer 是"按 key 相加"，同一个 Agent 被调用两次会累加。

**第 3 步：Supervisor 节点（30 分钟）**：用结构化输出让模型返回 `{"next": "...", "reason": "..."}`，输入只给任务和 `artifacts` 的摘要。用 `Command(goto=..., update=...)` 路由，加 `MAX_TURNS` 上限和重复派单检测（第 162 天）。练习阶段用今天代码里"按 needs 顺序派"的假主管，测试稳定后再接真实模型。

**第 4 步：子 Agent 节点（30 分钟）**：每个子 Agent 内部可以是一个小的 ReAct 循环（第 19 周），对外只做一件事：读共享状态里需要的部分、产出写进自己那格、返回 `Command(goto="supervisor")`。coding 读 research 的结果，analysis 读 coding 的结果，这就是"通过共享状态传递结果"。

**第 5 步：token 记账（20 分钟）**：每次模型调用后从响应的 `usage` 里取 `prompt_tokens + completion_tokens`，写进 `tokens[agent_name]`；主管自己的调用也要记。Run 结束后把明细存进数据库，前端 Run 详情页显示一个按 Agent 分组的条形图。**坑**：流式响应要在最后一个 chunk 里拿 usage（第 9 周），别漏记。

**第 6 步：单 Agent 基线（30 分钟）**：同样的工具全部挂在一个 Agent 上，同样的任务跑一遍。至少准备 10 个任务的小评测集，覆盖"只需要 1 种能力"和"需要 3 种能力"两类；每个任务写清验收标准，用 M23 的 Evaluator 判断成功与否。

**第 7 步：对比实验和结论（20 分钟）**：输出一张表：方案、成功数、平均 token、平均耗时。今天代码的结果是：单 Agent 成功 3/4、平均 3325 token；多 Agent 成功 4/4、平均 3600 token。也就是多花约 8% 的 token，换来了复杂任务的成功。而只需要一种能力的"查资料"任务，多 Agent 反而贵 50%（1800 对 1200），这类任务应该直接走单 Agent。把这个结论写进 README。

下面的代码是对比实验的**最小可运行版本**：4 个任务分别跑多 Agent 和单 Agent 基线，打印调度路径、按 Agent 的 token 明细和汇总。数字来自假模型，只说明实验怎么做；你自己的结论要用真实模型和评测集跑出来。

**常见坑汇总**：子 Agent 写同一个没有 reducer 的 key 报 `InvalidUpdateError`；主管拿到完整对话导致上下文爆炸；只记子 Agent 的 token 漏了主管；对比实验两边用的工具或模型不一样，结论不成立；只跑 1～2 个任务就下结论。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day167_m24_multi_agent.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 167        # 打开这一天
node study-days/day.js 167 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 python day167_m24_multi_agent.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `def merge()` |
| 14 | `def add_tokens()` |
| 18 | `class State` |
| 25 | `def supervisor()` |
| 32 | `def worker()` |
| 33 | `def run()` |
| 48 | `def single_agent()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# M24 最小闭环：Supervisor 调度 Research / Coding / Analysis，共享状态传结果，按 Agent 记 token，再和单 Agent 对比
from typing import Annotated, Literal, TypedDict
```

#### 第 2 段 · 原文件第 4～5 行

```python
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command
```

#### 第 3 段 · 原文件第 7 行

```python
COST = {"supervisor": 300, "research": 1200, "coding": 1800, "analysis": 900}   # 假模型每次调用的 token
```

#### 第 4 段 · 原文件第 10～11 行

```python
def merge(a: dict, b: dict) -> dict:
    return {**a, **b}
```

#### 第 5 段 · 原文件第 14～15 行

```python
def add_tokens(a: dict, b: dict) -> dict:
    return {k: a.get(k, 0) + b.get(k, 0) for k in sorted(a.keys() | b.keys())}
```

#### 第 6 段 · 原文件第 18～22 行

```python
class State(TypedDict):
    needs: list[str]                                  # 任务需要哪些能力（真实项目由 Supervisor 的 LLM 判断）
    artifacts: Annotated[dict[str, str], merge]       # 共享状态：子 Agent 的产出
    tokens: Annotated[dict[str, int], add_tokens]     # 每个 Agent 的 token 消耗
    route: list[str]
```

#### 第 7 段 · 原文件第 25～29 行

```python
def supervisor(s: State) -> Command[Literal["research", "coding", "analysis", "__end__"]]:
    todo = [n for n in s["needs"] if n not in s["artifacts"]]
    nxt = todo[0] if todo else END
    return Command(goto=nxt, update={"tokens": {"supervisor": COST["supervisor"]},
                                     "route": s["route"] + [nxt if todo else "END"]})
```

#### 第 8 段 · 原文件第 32～36 行

```python
def worker(name: str, make):
    def run(s: State) -> Command[Literal["supervisor"]]:
        return Command(goto="supervisor", update={"artifacts": {name: make(s["artifacts"])},
                                                  "tokens": {name: COST[name]}})
    return run
```

#### 第 9 段 · 原文件第 39～45 行

```python
g = StateGraph(State)
g.add_node("supervisor", supervisor)
g.add_node("research", worker("research", lambda a: "3 篇资料"))
g.add_node("coding", worker("coding", lambda a: f"脚本（基于{a.get('research', '需求')}）"))
g.add_node("analysis", worker("analysis", lambda a: f"结论（基于{a.get('coding', '资料')}）"))
g.add_edge(START, "supervisor")
app = g.compile()
```

#### 第 10 段 · 原文件第 48～51 行

```python
def single_agent(needs: list[str]) -> tuple[bool, int]:
    # 单 Agent 基线：一个上下文干完所有事，每多一步要多带 500 token 历史；假设 3 种能力同时要时会漏步骤
    tokens = sum(COST[n] + 500 * i for i, n in enumerate(needs))
    return len(needs) < 3, tokens
```

#### 第 11 段 · 原文件第 54～67 行

```python
TASKS = {"查资料": ["research"], "查资料+写脚本": ["research", "coding"],
         "写脚本+分析": ["coding", "analysis"], "调研→实现→分析": ["research", "coding", "analysis"]}
stats = {"multi": [0, 0], "single": [0, 0]}   # [成功数, 总 token]
for task, needs in TASKS.items():
    out = app.invoke({"needs": needs, "artifacts": {}, "tokens": {}, "route": []})
    ok = all(n in out["artifacts"] for n in needs)
    total = sum(out["tokens"].values())
    s_ok, s_tokens = single_agent(needs)
    stats["multi"][0] += ok
    stats["multi"][1] += total
    stats["single"][0] += s_ok
    stats["single"][1] += s_tokens
    print(f"{task}: {' -> '.join(out['route'])}")
    print(f"   token 明细 {out['tokens']}，多 Agent {total} vs 单 Agent {s_tokens}（{'成功' if s_ok else '漏步骤'}）")
```

#### 第 12 段 · 原文件第 69～71 行

```python
n = len(TASKS)
for k, label in [("single", "单 Agent"), ("multi", "多 Agent")]:
    print(f"{label}: 成功 {stats[k][0]}/{n}，平均 {stats[k][1] // n} token")
```

### 参考输出（你的程序最后应该打印出这些）

```text
查资料: research -> END
   token 明细 {'research': 1200, 'supervisor': 600}，多 Agent 1800 vs 单 Agent 1200（成功）
查资料+写脚本: research -> coding -> END
   token 明细 {'coding': 1800, 'research': 1200, 'supervisor': 900}，多 Agent 3900 vs 单 Agent 3500（成功）
写脚本+分析: coding -> analysis -> END
   token 明细 {'analysis': 900, 'coding': 1800, 'supervisor': 900}，多 Agent 3600 vs 单 Agent 3200（成功）
调研→实现→分析: research -> coding -> analysis -> END
   token 明细 {'analysis': 900, 'coding': 1800, 'research': 1200, 'supervisor': 1200}，多 Agent 5100 vs 单 Agent 5400（漏步骤）
单 Agent: 成功 3/4，平均 3325 token
多 Agent: 成功 4/4，平均 3600 token
```

## 本周项目里程碑 M24

**Multi-Agent 协作** ｜ 技术栈：LangGraph Supervisor

Research / Coding / Analysis 三个子 Agent + Supervisor，演示一个需要多方协作的任务

验收标准：

- [ ] Supervisor 根据任务把工作分给合适的子 Agent
- [ ] 子 Agent 之间通过共享状态传递结果
- [ ] 记录每个 Agent 的 token 消耗
- [ ] 和单 Agent 方案比较成功率和成本

**面试讲法**：我做了单 Agent 和多 Agent 的对比实验，多 Agent 不一定更好，成本更高时要有成功率提升来证明。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，"调研→实现→分析"这个任务里 supervisor 记了多少 token？

- A. 900
- B. 1200
- C. 300

<details><summary>答案与解析</summary>

**正确答案：B**。主管被调用 4 次（派 3 次 + 宣布结束 1 次），每次 300，共 1200。

</details>

### 2. 看代码，猜输出

```python
# 汇总的最后一行
print(f"{label}: 成功 ..., 平均 ... token")   # 多 Agent
```

- A. 多 Agent: 成功 4/4，平均 3600 token
- B. 多 Agent: 成功 3/4，平均 3325 token
- C. 多 Agent: 成功 4/4，平均 3325 token

<details><summary>答案与解析</summary>

**正确答案：A**。多 Agent 4 个任务都成功，token 1800+3900+3600+5100=14400，平均 3600。

</details>

### 3. 先作答

"查资料"这种只需要一种能力的任务，为什么多 Agent 反而更贵？

- A. research 的 token 更多
- B. 多了两次主管调用（派活 + 结束），单 Agent 不需要
- C. LangGraph 有额外开销

<details><summary>答案与解析</summary>

**正确答案：B**。多 Agent 1800 = research 1200 + 主管 2 × 300；单 Agent 只要 1200。简单任务应该直接走单 Agent。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M24 怎么证明多 Agent 有价值？</summary>

同一个评测集上跑单 Agent 基线和多 Agent，按 Agent 记 token，用 Evaluator 判断成功；对比成功率和平均成本，复杂任务多 Agent 成功率更高才值得，简单任务直接走单 Agent。

</details>

<details><summary>2. M24 里子 Agent 怎么传递结果？</summary>

通过共享状态：artifacts 按 Agent 名分格、用 dict 合并的 reducer，后面的 Agent 读前面 Agent 的产出；主管只看摘要决定下一步。

</details>

## 动手任务

按上面 7 步完成 M24，提交到 YokeAgent 仓库，并在 README 加一节"Multi-Agent 协作与对比实验"，放上对比表和结论。**验收标准**（和"项目"页一致）：① Supervisor 根据任务把工作分给合适的子 Agent；② 子 Agent 之间通过共享状态传递结果；③ 记录每个 Agent 的 token 消耗；④ 和单 Agent 方案比较成功率和成本。跑一遍 `uv run pytest -q` 截图。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M24：LangGraph Supervisor + Research / Coding / Analysis 三个子 Agent，按 Agent 记 token，并和单 Agent 做了对比实验。下面是我的图定义、State、对比实验结果表（粘贴）。请你像资深面试官做项目深挖：质疑我的实验设计是否公平、样本量够不够、结论是否站得住，以及"为什么不直接用一个更强的模型"。一次一个问题，只指出问题，不要替我给出结论。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 167 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day166](../Day166/README.md) ｜ [总目录](../INDEX.md) ｜ [Day168 →](../Day168/README.md)
