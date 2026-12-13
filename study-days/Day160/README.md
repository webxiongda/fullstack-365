# Day 160 · 项目 M23：Planner + Evaluator

> 第 23 周 · 规划与反思 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-22（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M23：给 YokeAgent 加上 Planner + Evaluator：复杂任务先出结构化计划，逐步执行并记录，Evaluator 不通过就带着原因重规划，超过次数转人工

**为什么值得学**：这是 YokeAgent 从"能跑"到"结果可验证"的一步；面试讲法就是"不是模型说完成就完成，要有检查标准，检查不过就带着原因重来"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M23 的闭环是什么？
2. Evaluator 在 M23 里为什么重要？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M23：Planner + Evaluator**，技术栈 **LangGraph**（以 1.3.2 为准）+ Pydantic。验收标准（和"项目"页一致）：① 计划以结构化 JSON 输出并校验；② 每一步的结果都有记录；③ Evaluator 不通过时带着原因重规划；④ 超过重试次数时转人工。下面 7 步按顺序做，每步都能单独提交。

**第 1 步：定义计划的 Schema（20 分钟）**

```
class Step(BaseModel):
    action: Literal["search", "calc", "write"]   # 只允许注册过的工具，来自第 18 周的 Tool Registry
    arg: str

class Plan(BaseModel):
    steps: list[Step] = Field(min_length=1, max_length=5)
```

**关键点**：`action` 用 `Literal` 或从 Tool Registry 动态生成枚举，模型编出不存在的工具时直接校验失败。**坑**：`max_length` 一定要设，模型偶尔会给出 20 步的计划。

**第 2 步：设计 State（20 分钟）**

```
class S(TypedDict):
    task: str
    plan: list[dict]
    records: Annotated[list[str], operator.add]   # 每一步的执行记录，只追加
    feedback: str                                 # Evaluator 或校验给出的失败原因
    attempts: int                                 # 规划次数
    verdict: str                                  # 通过 / 转人工
```

**坑**：`records` 必须用 reducer 追加，否则每次重规划都会覆盖掉上一轮的记录，排查时就看不到"第 1 版计划为什么失败"。

**第 3 步：Planner 节点（30 分钟）**：把任务、上一轮的 `feedback`、已有的 `records` 拼进提示词，用结构化输出拿到 JSON，再 `Plan.model_validate_json`。校验失败**也算一次规划**，把 `e.errors()[0]` 的 `loc` 和 `type` 写进 feedback。练习阶段先用今天代码里的假模型，接真实模型时只换这一个函数。

**第 4 步：Executor 节点（30 分钟）**：逐步执行计划，每一步写一条记录："第几版计划、哪个工具、参数、结果摘要、耗时"。真实项目里每一步落一条 Step 记录到数据库（M2 的领域模型），并复用第 18 周的工具超时和错误回传。

**第 5 步：Evaluator 节点（30 分钟）**：按第 158 天的分层思路写验收：先看计划本身是否合法，再按任务的验收标准检查（例如"算平均值的任务必须有 calc 步骤"、"结论必须有数据来源"）。**关键点**：不通过时 feedback 要写成能照着改的话，比如"任务要求计算平均值，计划里没有 calc 步骤"。

**第 6 步：连线和重试上限（20 分钟）**

```
g.add_edge(START, "planner")
g.add_edge("planner", "executor")
g.add_edge("executor", "evaluator")
g.add_conditional_edges("evaluator", route, ["planner", "human", END])

def route(s: S) -> str:
    if s["verdict"]:
        return END
    return "human" if s["attempts"] >= MAX_ATTEMPTS else "planner"
```

**坑**：上限判断放在 Evaluator 之后，而不是 Planner 里，否则最后一次规划的结果没人验收。`human` 节点在真实项目里用第 21 周的 `interrupt` 暂停，等人处理后恢复。

**第 7 步：接入 API 和测试（30 分钟）**

- `POST /runs` 支持 `mode="plan"`，返回 run_id；`GET /runs/{id}` 返回计划、每一步记录、Evaluator 结论。
- 测试至少覆盖 4 条路径：一次通过、校验失败后重规划通过、Evaluator 不通过后重规划通过、超过次数转人工。假模型按脚本返回，保证测试确定。
- Run 状态：Evaluator 通过才是 `succeeded`，转人工是 `waiting_human`。

下面的代码是整个闭环的**最小可运行版本**：第一个任务演示"非法计划 → 漏步骤 → 通过"，第二个任务演示"3 次都没通过 → 转人工"。先跑通它，再搬进你的分层结构里。

**常见坑汇总**：重规划时没把失败原因给 Planner，结果每次都一样；计划没限制长度；records 被覆盖；Evaluator 和 Planner 用同一段提示词，等于自己验收自己；没有上限导致 `GraphRecursionError`；转人工时没有带上最后的失败原因，人工接手还得从头看。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day160_m23_planner_evaluator.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 160        # 打开这一天
node study-days/day.js 160 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 --with pydantic==2.14.4 python day160_m23_planner_evaluator.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 11 | `class Step` |
| 15 | `class Plan` |
| 18 | `def plan_json()` |
| 27 | `class S` |
| 35 | `def planner()` |
| 45 | `def executor()` |
| 48 | `def evaluator()` |
| 58 | `def route()` |

### 分段参考（共 14 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# M23 最小闭环：Planner 出结构化计划 → 校验 → Executor 逐步执行并记录 → Evaluator 验收 → 不过带原因重规划，超限转人工
import json
import operator
from typing import Annotated, Literal, TypedDict
```

#### 第 2 段 · 原文件第 6～7 行

```python
from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field, ValidationError
```

#### 第 3 段 · 原文件第 9 行

```python
MAX_ATTEMPTS = 3
```

#### 第 4 段 · 原文件第 11～13 行

```python
class Step(BaseModel):
    action: Literal["search", "calc", "write"]
    arg: str
```

#### 第 5 段 · 原文件第 15～16 行

```python
class Plan(BaseModel):
    steps: list[Step] = Field(min_length=1, max_length=5)
```

#### 第 6 段 · 原文件第 18～19 行

```python
def plan_json(*steps: str) -> str:
    return json.dumps({"steps": [dict(zip(["action", "arg"], s.split(":"))) for s in steps]})
```

#### 第 7 段 · 原文件第 21～25 行

```python
SCRIPTS = {  # 假模型：按"第几次规划"返回固定输出，第 1 次故意给出非法 action
    "算 3 家公司平均薪资": [plan_json("browse:薪资"), plan_json("search:薪资", "write:报告"),
                     plan_json("search:薪资", "calc:平均", "write:报告")],
    "预测明年股价": [plan_json("search:股价", "write:预测")] * 3,
}
```

#### 第 8 段 · 原文件第 27～33 行

```python
class S(TypedDict):
    task: str
    plan: list[dict]
    records: Annotated[list[str], operator.add]   # 每一步的执行记录，验收和排查都靠它
    feedback: str
    attempts: int
    verdict: str
```

#### 第 9 段 · 原文件第 35～43 行

```python
def planner(s: S) -> dict:
    n = s["attempts"] + 1
    note = [f"规划#{n} 收到反馈: {s['feedback']}"] if s["feedback"] else []
    try:  # 真实项目把 feedback 拼进提示词，这里假模型按次数取脚本
        plan = Plan.model_validate_json(SCRIPTS[s["task"]][s["attempts"]])
    except ValidationError as e:
        err = e.errors()[0]
        return {"plan": [], "attempts": n, "records": note, "feedback": f"计划不合法 {err['loc']} {err['type']}"}
    return {"plan": [st.model_dump() for st in plan.steps], "attempts": n, "records": note, "feedback": ""}
```

#### 第 10 段 · 原文件第 45～46 行

```python
def executor(s: S) -> dict:
    return {"records": [f"  执行#{s['attempts']} {st['action']}({st['arg']}) ok" for st in s["plan"]]}
```

#### 第 11 段 · 原文件第 48～56 行

```python
def evaluator(s: S) -> dict:
    if s["feedback"]:
        return {}                                        # 计划本身不合法，直接带原因重规划
    done = {st["action"] for st in s["plan"]}
    if s["task"].startswith("算") and "calc" not in done:
        return {"feedback": "任务要求计算平均值，计划里没有 calc 步骤"}
    if "预测" in s["task"]:
        return {"feedback": "结论没有可验证的数据来源"}
    return {"verdict": "通过"}
```

#### 第 12 段 · 原文件第 58～61 行

```python
def route(s: S) -> str:
    if s["verdict"]:
        return END
    return "human" if s["attempts"] >= MAX_ATTEMPTS else "planner"
```

#### 第 13 段 · 原文件第 63～72 行

```python
g = StateGraph(S)
for name, fn in [("planner", planner), ("executor", executor), ("evaluator", evaluator),
                 ("human", lambda s: {"verdict": f"转人工，最后原因: {s['feedback']}"})]:
    g.add_node(name, fn)
g.add_edge(START, "planner")
g.add_edge("planner", "executor")
g.add_edge("executor", "evaluator")
g.add_conditional_edges("evaluator", route, ["planner", "human", END])
g.add_edge("human", END)
app = g.compile()
```

#### 第 14 段 · 原文件第 74～77 行

```python
for task in SCRIPTS:
    out = app.invoke({"task": task, "plan": [], "records": [], "feedback": "", "attempts": 0, "verdict": ""})
    print(f"== {task}: {out['verdict']}（规划 {out['attempts']} 次）")
    print("\n".join(out["records"]))
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 算 3 家公司平均薪资: 通过（规划 3 次）
规划#2 收到反馈: 计划不合法 ('steps', 0, 'action') literal_error
  执行#2 search(薪资) ok
  执行#2 write(报告) ok
规划#3 收到反馈: 任务要求计算平均值，计划里没有 calc 步骤
  执行#3 search(薪资) ok
  执行#3 calc(平均) ok
  执行#3 write(报告) ok
== 预测明年股价: 转人工，最后原因: 结论没有可验证的数据来源（规划 3 次）
  执行#1 search(股价) ok
  执行#1 write(预测) ok
规划#2 收到反馈: 结论没有可验证的数据来源
  执行#2 search(股价) ok
  执行#2 write(预测) ok
规划#3 收到反馈: 结论没有可验证的数据来源
  执行#3 search(股价) ok
  执行#3 write(预测) ok
```

## 本周项目里程碑 M23

**Planner + Evaluator** ｜ 技术栈：LangGraph

复杂任务先规划成步骤，逐步执行，Evaluator 判断是否完成，不通过就重新规划（最多 N 次）

验收标准：

- [ ] 计划以结构化 JSON 输出并校验
- [ ] 每一步的结果都有记录
- [ ] Evaluator 不通过时带着原因重规划
- [ ] 超过重试次数时转人工

**面试讲法**：Evaluator 让结果可验证：不是模型说完成就完成，要有检查标准，检查不过就带着原因重来。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，第一个任务的第 1 版计划为什么没有执行记录？

- A. Executor 出错了
- B. action 是 browse，Pydantic 校验失败（literal_error），plan 为空，直接带原因重规划
- C. Evaluator 拦截了

<details><summary>答案与解析</summary>

**正确答案：B**。browse 不在 Literal['search','calc','write'] 里，校验失败返回空计划，Executor 没有可执行的步骤。

</details>

### 2. 先作答

"预测明年股价"规划了几次，最后结论是？

- A. 规划 3 次，转人工
- B. 规划 1 次，通过
- C. 规划 4 次，转人工

<details><summary>答案与解析</summary>

**正确答案：A**。MAX_ATTEMPTS = 3，每次 Evaluator 都判"没有可验证的数据来源"，第 3 次后 route 返回 human。

</details>

### 3. 先作答

为什么 records 要用 Annotated[list[str], operator.add]？

- A. 让列表自动排序
- B. 每个节点返回的记录追加进去，重规划也不会覆盖之前的记录
- C. LangGraph 要求所有 list 都这样写

<details><summary>答案与解析</summary>

**正确答案：B**。没有 reducer 时，后一次返回的 records 会覆盖前一次，排查时看不到早期失败。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M23 的闭环是什么？</summary>

Planner 输出结构化计划并用 Pydantic 校验 → Executor 逐步执行并记录 → Evaluator 按验收标准检查 → 不过带原因重规划，超过次数转人工。

</details>

<details><summary>2. Evaluator 在 M23 里为什么重要？</summary>

让结果可验证：不是模型说完成就完成，要有检查标准，检查不过就带着具体原因重来。

</details>

## 动手任务

按上面 7 步完成 M23，提交到 YokeAgent 仓库，并在 README 加一节"Planner + Evaluator"画出图的结构。**验收标准**（和"项目"页一致）：① 计划以结构化 JSON 输出并校验；② 每一步的结果都有记录；③ Evaluator 不通过时带着原因重规划；④ 超过重试次数时转人工。跑一遍 `uv run pytest -q`，4 条路径的测试都通过后截图。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M23：LangGraph 实现的 Planner + Executor + Evaluator，带重规划上限和转人工。下面是我的图定义、State 和 Evaluator 代码（粘贴）。请按大厂 Code Review 的标准指出问题：状态设计、上限判断的位置、Evaluator 是否独立、失败原因是否可执行、测试是否覆盖所有路径。只列问题和原因，让我自己改，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 160 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day159](../Day159/README.md) ｜ [总目录](../INDEX.md) ｜ [Day161 →](../Day161/README.md)
