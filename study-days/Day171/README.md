# Day 171 · LangGraph 与自研 Runtime 怎么选

> 第 25 周 · Agent SDK 与生态 ｜ 阶段 P3 · Agent 核心
> 日期：2027-06-02（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用一张判断表在自研 Runtime、LangGraph、OpenAI Agents SDK 之间做选型，并用同一个"审批后退款"任务说清：暂停 / 恢复这件事，自研要自己写多少，LangGraph 送了什么

**为什么值得学**："你为什么用 LangGraph / 为什么自研"几乎是 Agent 岗项目深挖的必问题，答"大家都用"会直接扣分；M25 的选型文档要基于今天的判断维度

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Agent 框架选型问自己哪四个问题？
2. YokeAgent 为什么是"外层自研 + 内层 LangGraph"？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 自研 Runtime | 自己写 Agent Loop、状态存储、恢复、审批，第 17～18 周你已经写过一版 |
| 框架锁定 | 业务代码和框架 API 绑得太死，以后想换框架或框架大改版时代价很高 |
| 持久化执行 | Durable Execution：每一步的状态都落库，进程挂了能从断点接着跑 |
| ADR | Architecture Decision Record，架构决策记录：一页纸写清背景、选项、决定、理由、后果 |

**结论**：没有"最好的框架"，只有"在你的约束下代价最小的选择"。经验判断：**短对话、转交类**用 OpenAI Agents SDK 最快；**长任务、要审批、要断点恢复、流程有分支循环**用 LangGraph；**需要和公司现有调度 / 存储 / 权限体系深度整合，或者团队要对每一行行为负责**时自研。很多公司最后是**混合**：外层自研平台（租户、配额、审计），内层用 LangGraph 跑单个 Agent 的图。

**1. 今天代码说明了什么**

同一个任务"查订单 → 审批 → 退款"。自研版里，暂停前要**自己序列化状态**（`STORE["r1"] = {"step": 1, "log": [...]}`），恢复时要**自己写恢复入口**、自己防重复点击、字段改名还要写迁移。LangGraph 版里，`interrupt()` 一调，状态自动进 checkpointer，`Command(resume=True)` 恢复，顺带送了 5 个历史快照，可以回放和分叉（第 21 周）。两边结果一样，差别在于**这些机制谁来维护**。

**2. 判断表（M25 选型文档直接用）**

| 维度 | 自研 Runtime | LangGraph | OpenAI Agents SDK |
| --- | --- | --- | --- |
| 上手速度 | 慢，什么都要写 | 中，要理解 State / Reducer / 图 | 快，几十行能跑 |
| 暂停 / 恢复 / 审批 | 自己写 | 现成：Checkpoint + interrupt | 没有内置持久化 |
| 复杂流程（分支、循环、并行） | 自己写调度 | 强：条件边、Send、子图 | 弱，主要靠 Handoff |
| 可控性 / 可读性 | 最高，每行都是自己的 | 中，要读框架源码 | 中，循环在库里 |
| 模型厂商 | 随便接 | 随便接 | 可接，非 OpenAI 走 Chat Completions |
| 框架升级风险 | 无 | 有，1.x 后相对稳定 | 有，版本迭代很快 |
| 和公司已有系统整合 | 最好 | 要写适配（checkpointer 换成公司的库） | 要写适配 |

**3. 选型的四个问题（按顺序问自己）**

1. **任务会不会跨越"等人"**？要审批、要等用户补充信息、可能跑几小时 → 需要持久化执行，排除"什么都不存"的方案。
2. **流程是不是一张图**？有循环（反思重试）、并行（扇出）、子流程 → LangGraph 的强项。
3. **团队能不能扛住框架升级**？Agent 框架一年大改几次很常见，用了就要有人跟版本，业务逻辑和框架之间留一层自己的接口。
4. **平台层的东西框架管不管**？多租户、配额、计费、审计、调度，这些框架基本都不管，**一定是自研**。

**4. 降低锁定的写法**：工具定义、提示词、业务状态用自己的类型（Pydantic 模型），框架只负责"编排"；节点函数是纯函数 `state → update`，不在里面直接调框架私有 API。这样换框架时只改编排层。前端类比：业务逻辑写在 hooks / service 里，不要散在 Redux 的 action 里，换 Zustand 时才不痛。

```
# 业务只依赖自己的接口
class AgentEngine(Protocol):
    async def start(self, run_id: str, task: str) -> RunStatus: ...
    async def resume(self, run_id: str, decision: dict) -> RunStatus: ...

class LangGraphEngine:   # 今天用 LangGraph 实现
    ...
class OwnEngine:         # 将来需要时换回自研
    ...
```

**5. 常见坑**

- 只比较"写 Hello World 要几行"。真正的成本在**恢复、审批、观测、升级**，要用同一组真实任务对比（M25）。
- 为了"可控"什么都自研，结果半年都在写框架，业务没进展。先用框架跑通，确认瓶颈后再替换局部。
- 以为用了 LangGraph 就有持久化执行。InMemorySaver 进程一重启就没了，生产要用 Postgres / SQLite checkpointer。

**在 YokeAgent 里**：外层平台（租户、Run 表、配额、审计、调度）自研，单个 Agent 的执行图用 LangGraph，并在中间加一层 `AgentEngine` 接口；OpenAI Agents SDK 只在 M25 里作为对照组。

**面试这样答：**我按四个问题选：任务是否要跨越等人、流程是不是带分支循环的图、团队能否承担框架升级、平台层能力框架管不管。YokeAgent 的任务要审批、要断点恢复，所以单个 Agent 的执行用 LangGraph，Checkpoint 和 interrupt 是现成的；多租户、配额、审计这些平台能力框架不管，是自研的；中间我加了一层自己的 Engine 接口，避免被框架锁死。这个结论是我用同一组 10 个任务对比三种实现得出的。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day171_runtime_choice.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 171        # 打开这一天
node study-days/day.js 171 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 python day171_runtime_choice.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `def own_run()` |
| 28 | `def own_resume()` |
| 34 | `class S` |
| 38 | `def query()` |
| 42 | `def approve()` |
| 47 | `def refund()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 同一个"查订单 -> 审批 -> 退款"任务，自研 Runtime 和 LangGraph 各写一遍，看暂停 / 恢复要自己做多少事
import json
from typing import TypedDict
```

#### 第 2 段 · 原文件第 5～7 行

```python
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt
```

#### 第 3 段 · 原文件第 9～11 行

```python
TOOLS = {"query": lambda a: f"订单 {a} 已支付 199 元", "refund": lambda a: f"订单 {a} 已退款"}
PLAN = [("query", "1024"), ("refund", "1024")]  # 假模型给出的两步，refund 是危险工具
STORE: dict[str, str] = {}  # 自研版的"数据库"
```

#### 第 4 段 · 原文件第 14～25 行

```python
# ---------- 方案 A：自研 Runtime，暂停 / 恢复全靠自己 ----------
def own_run(run_id: str, state: dict, approved: bool | None = None) -> dict:
    while state["step"] < len(PLAN):
        tool, arg = PLAN[state["step"]]
        if tool == "refund" and approved is None:
            STORE[run_id] = json.dumps(state, ensure_ascii=False)  # 自己序列化，字段改名就要写迁移
            return {"status": "waiting_approval", "tool": tool}
        if tool == "refund" and not approved:
            return {"status": "rejected", "log": state["log"]}
        state["log"].append(TOOLS[tool](arg))
        state["step"] += 1
    return {"status": "done", "log": state["log"]}
```

#### 第 5 段 · 原文件第 28～30 行

```python
def own_resume(run_id: str, approved: bool) -> dict:
    state = json.loads(STORE.pop(run_id))  # 自己写恢复入口，还要防重复点击
    return own_run(run_id, state, approved)
```

#### 第 6 段 · 原文件第 33～35 行

```python
# ---------- 方案 B：LangGraph，Checkpoint + interrupt 现成 ----------
class S(TypedDict):
    log: list[str]
```

#### 第 7 段 · 原文件第 38～39 行

```python
def query(s: S) -> dict:
    return {"log": s["log"] + [TOOLS["query"]("1024")]}
```

#### 第 8 段 · 原文件第 42～44 行

```python
def approve(s: S) -> Command:
    ok = interrupt({"tool": "refund"})  # 状态自动存进 checkpointer，进程重启也能接着跑
    return Command(goto="refund" if ok else END)
```

#### 第 9 段 · 原文件第 47～48 行

```python
def refund(s: S) -> dict:
    return {"log": s["log"] + [TOOLS["refund"]("1024")]}
```

#### 第 10 段 · 原文件第 51～58 行

```python
g = StateGraph(S)
g.add_node("query", query)
g.add_node("approve", approve, destinations=("refund", END))
g.add_node("refund", refund)
g.add_edge(START, "query")
g.add_edge("query", "approve")
g.add_edge("refund", END)
app = g.compile(checkpointer=InMemorySaver())
```

#### 第 11 段 · 原文件第 60～62 行

```python
print("A 自研 第一次:", own_run("r1", {"step": 0, "log": []}))
print("A 自研 存下的状态:", STORE["r1"])
print("A 自研 恢复后:", own_resume("r1", True))
```

#### 第 12 段 · 原文件第 64～68 行

```python
cfg = {"configurable": {"thread_id": "r1"}}
first = app.invoke({"log": []}, cfg)
print("B LangGraph 第一次:", first["__interrupt__"][0].value, "next =", app.get_state(cfg).next)
print("B LangGraph 恢复后:", app.invoke(Command(resume=True), cfg)["log"])
print("B LangGraph 历史快照数:", len(list(app.get_state_history(cfg))))
```

### 参考输出（你的程序最后应该打印出这些）

```text
A 自研 第一次: {'status': 'waiting_approval', 'tool': 'refund'}
A 自研 存下的状态: {"step": 1, "log": ["订单 1024 已支付 199 元"]}
A 自研 恢复后: {'status': 'done', 'log': ['订单 1024 已支付 199 元', '订单 1024 已退款']}
B LangGraph 第一次: {'tool': 'refund'} next = ('approve',)
B LangGraph 恢复后: ['订单 1024 已支付 199 元', '订单 1024 已退款']
B LangGraph 历史快照数: 5
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码里，LangGraph 版一共留下了几个历史快照？

- A. 2
- B. 3
- C. 5
- D. 0

<details><summary>答案与解析</summary>

**正确答案：C**。实际运行输出"历史快照数: 5"，这些快照可以用来回放和分叉。

</details>

### 2. 先作答

"多租户配额、计费、审计"在三种方案里通常怎么解决？

- A. LangGraph 内置
- B. Agents SDK 内置
- C. 自研平台层
- D. 交给模型判断

<details><summary>答案与解析</summary>

**正确答案：C**。Agent 框架只管编排，平台层能力基本都要自研。

</details>

### 3. 先作答

用了 LangGraph + InMemorySaver，服务重启后等待审批的任务会怎样？

- A. 自动恢复
- B. 状态丢失
- C. 自动转人工
- D. 框架会写入磁盘

<details><summary>答案与解析</summary>

**正确答案：B**。InMemorySaver 只在内存里，生产要用 SQLite / Postgres checkpointer。

</details>

### 4. 先作答

下面哪种做法最能降低框架锁定？

- A. 节点里直接调用框架私有 API
- B. 业务依赖自己定义的 Engine 接口，框架只做编排实现
- C. 把提示词写进框架配置文件
- D. 全部改用自研

<details><summary>答案与解析</summary>

**正确答案：B**。业务依赖抽象，框架只是一个实现，换框架只改编排层。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 框架选型问自己哪四个问题？</summary>

要不要跨越等人（持久化）；流程是不是带分支循环的图；团队扛不扛得住框架升级；平台层能力框架管不管。

</details>

<details><summary>2. YokeAgent 为什么是"外层自研 + 内层 LangGraph"？</summary>

审批和断点恢复用 LangGraph 的 Checkpoint / interrupt 现成能力；租户、配额、审计框架不管，必须自研；中间加 Engine 接口防锁定。

</details>

## 动手任务

在 `yoke-agent/docs/adr/` 写一份 **ADR 草稿**（M25 会补数据）：背景（YokeAgent 要支持审批和断点恢复）、三个选项、用今天的判断表逐项打分、暂定结论、后果（要承担什么风险）。另外在代码里定义 `AgentEngine` Protocol（start / resume / cancel 三个方法）。交付：ADR 草稿 + Protocol 代码。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在给 YokeAgent（企业级多 Agent 执行平台）做框架选型：自研 Runtime、LangGraph、OpenAI Agents SDK。我会贴出我的 ADR 草稿。请你扮演一位挑剔的架构评审：针对我的每一条理由追问"有数据吗、反例是什么、换个约束结论会不会变"，指出我漏掉的维度。不要替我下结论，最后让我用 30 秒复述选型理由，再点评。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 171 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day170](../Day170/README.md) ｜ [总目录](../INDEX.md) ｜ [Day172 →](../Day172/README.md)
