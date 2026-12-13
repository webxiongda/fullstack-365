# Day 164 · Planner / Executor / Reviewer

> 第 24 周 · Multi-Agent 模式 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-26（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 LangGraph 的 Send 写出 Planner / Executor / Reviewer：规划拆子任务、并行执行、Reviewer 按清单审核，只把没过的打回重做

**为什么值得学**：这是 Coding Agent 和 YokeDev 的标准分工（架构师 / 开发 / Code Review）；并行执行 + 定向返工能同时提升速度和质量，面试问"多 Agent 怎么分工"时最好讲

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Planner / Executor / Reviewer 怎么协作？
2. Send 是什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Planner / Executor / Reviewer | 三个角色：一个拆任务，几个干活，一个审核并给修改意见 |
| Send | LangGraph 的扇出工具：`Send("节点名", 输入)`，一次返回多个就会并行跑多个实例 |
| Map-Reduce | 先把任务分发给多个执行者（map），再把结果合并（reduce） |
| 检查清单 checklist | Reviewer 审核用的固定条目，比如"接口文档必须写错误码" |
| 定向返工 | 只把没通过的子任务带着意见退回，已通过的不重做 |

**结论**：Planner 把目标拆成互不依赖的子任务，用 **Send 并行派给多个 Executor**；所有 Executor 完成后 Reviewer 逐个审核，**只把没通过的带着意见打回**，最多几轮。Reviewer 的价值来自**独立**：新的上下文、明确的检查清单，最好再换一个模型。

**1. 三个角色的分工**

| 角色 | 输入 | 输出 | 模型选择 |
| --- | --- | --- | --- |
| Planner | 用户目标 | 子任务列表（可以带依赖，第 156 天） | 强模型，调用次数少 |
| Executor | 一个子任务 + 可能的修改意见 | 这个子任务的产出 | 可以用便宜模型，并行多个 |
| Reviewer | 全部产出 + 检查清单 | 每个子任务 ok 或修改意见 | 和 Executor 不同的模型或提示词 |

**2. Send 的用法（langgraph 1.3.2）**

```
def fan_out(s: State) -> list[Send]:
    return [Send("executor", {"subtask": t, "comment": ""}) for t in s["subtasks"]]

g.add_conditional_edges("planner", fan_out, ["executor"])
g.add_edge("executor", "reviewer")      # 同一步里所有 executor 都完成后，reviewer 才执行
```

- Send 的第二个参数是**这个分支自己的输入**，可以和全局 State 结构不同。executor 函数收到的就是这个 dict。
- 多个 executor 在同一个超步（super-step）里并行执行，都写 `results`，所以 `results` 必须有 reducer（今天用 dict 合并）。没有 reducer 会报 `InvalidUpdateError`，第 165 天专门讲。
- **并行分支的完成顺序不固定**。今天代码在打印前把同一批结果排序；真实项目里不要依赖分支完成顺序写逻辑。

**3. Reviewer 怎么审**：用检查清单而不是"你觉得怎么样"。今天的清单只有一条"接口文档必须有错误码说明"，真实的 YokeDev 清单会包括：测试是否通过、是否改了不该改的文件、是否有硬编码的密钥、diff 是否超过 300 行。能用工具检查的（跑测试、ruff、grep 密钥）交给工具，模型只审剩下的语义问题。

**4. 定向返工**：`after_review` 只为没通过的子任务生成 `Send`，并把修改意见放进 `comment`。今天的运行结果：第 1 轮 3 个子任务并行执行，Reviewer 只打回"写接口文档"，第 2 轮只执行 1 个，然后全部通过。返工轮数要有上限（代码里 `round > 3` 就停）。

**5. Reviewer 和 Evaluator 的区别**：Reviewer 是**过程中**的同行评审，对象是每个子任务，结论是"改哪里"；Evaluator 在**最后**判断整个目标是否达成（第 158 天）。两者可以叠加：Reviewer 都通过后，再由 Evaluator 做一次端到端验收。

**6. 常见坑**

- Reviewer 和 Executor 用同一段上下文，Reviewer 会顺着 Executor 的思路走，审不出问题。
- Reviewer 意见太笼统（"质量不高"），Executor 不知道改什么。
- 打回时重做全部子任务，浪费钱还可能把好的改坏。
- 子任务之间其实有依赖却并行执行，产出对不上。先用第 156 天的 DAG 检查。

**前端类比**：就是你们团队的**开发流程**：技术负责人拆需求，几个人并行开发，Code Review 只打回有问题的 PR，通过的直接合。`Promise.all` 并行跑，失败的单独重试。

**在 YokeDev 里**：Planner 产出修改计划，Executor 在各自的 git worktree 里改代码（第 35 周），Reviewer 跑测试 + 看 diff 给意见，全部通过后合并，再由 Evaluator 跑完整测试集验收。

**面试这样答：**我把复杂任务分成三个角色：Planner 拆成互不依赖的子任务，用 LangGraph 的 Send 并行派给多个 Executor，结果用 reducer 合并；Reviewer 拿检查清单逐个审，能用工具检查的交给工具，只把没通过的子任务带着具体意见打回，最多 3 轮。Reviewer 用独立的上下文和不同的模型，避免顺着 Executor 的思路走。它和最后的 Evaluator 分工不同，一个管过程质量，一个管目标是否达成。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day164_planner_executor_reviewer.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 164        # 打开这一天
node study-days/day.js 164 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 python day164_planner_executor_reviewer.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `def merge()` |
| 12 | `class State` |
| 20 | `def fake_executor_llm()` |
| 26 | `def planner()` |
| 30 | `def fan_out()` |
| 35 | `def executor()` |
| 39 | `def reviewer()` |
| 47 | `def after_review()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# Planner / Executor / Reviewer：规划拆子任务 → Send 并行派给多个 Executor → Reviewer 逐个审，不过的带意见打回重做
from typing import Annotated, TypedDict
```

#### 第 2 段 · 原文件第 4～5 行

```python
from langgraph.graph import END, START, StateGraph
from langgraph.types import Send
```

#### 第 3 段 · 原文件第 8～9 行

```python
def merge(a: dict, b: dict) -> dict:
    return {**a, **b}   # 并行分支各写各的 key，reducer 合并，不会互相覆盖
```

#### 第 4 段 · 原文件第 12～17 行

```python
class State(TypedDict):
    goal: str
    subtasks: list[str]
    results: Annotated[dict[str, str], merge]
    reviews: Annotated[dict[str, str], merge]   # 子任务 -> "ok" 或修改意见
    round: int
```

#### 第 5 段 · 原文件第 20～23 行

```python
def fake_executor_llm(subtask: str, comment: str) -> str:
    if subtask == "写接口文档" and not comment:
        return "文档：POST /runs"                      # 第一次漏了错误码
    return f"{subtask}：完成" + ("（已补充 401/429 错误码）" if comment else "")
```

#### 第 6 段 · 原文件第 26～27 行

```python
def planner(s: State) -> dict:
    return {"subtasks": ["写数据表", "写接口文档", "写单元测试"], "round": 1}
```

#### 第 7 段 · 原文件第 30～32 行

```python
def fan_out(s: State) -> list[Send]:
    # Send(节点名, 这个分支自己的输入)：每个子任务一个 Executor 实例，同一步并行执行
    return [Send("executor", {"subtask": t, "comment": ""}) for t in s["subtasks"]]
```

#### 第 8 段 · 原文件第 35～36 行

```python
def executor(job: dict) -> dict:
    return {"results": {job["subtask"]: fake_executor_llm(job["subtask"], job["comment"])}}
```

#### 第 9 段 · 原文件第 39～44 行

```python
def reviewer(s: State) -> dict:
    reviews = {}
    for t, r in s["results"].items():
        # Reviewer 用的是检查清单，不是"再生成一遍"
        reviews[t] = "缺少错误码说明" if t == "写接口文档" and "错误码" not in r else "ok"
    return {"reviews": reviews, "round": s["round"] + 1}
```

#### 第 10 段 · 原文件第 47～51 行

```python
def after_review(s: State):
    todo = [t for t in s["subtasks"] if s["reviews"][t] != "ok"]
    if not todo or s["round"] > 3:
        return END
    return [Send("executor", {"subtask": t, "comment": s["reviews"][t]}) for t in todo]   # 只重做没过的
```

#### 第 11 段 · 原文件第 54～62 行

```python
g = StateGraph(State)
g.add_node("planner", planner)
g.add_node("executor", executor)
g.add_node("reviewer", reviewer)
g.add_edge(START, "planner")
g.add_conditional_edges("planner", fan_out, ["executor"])
g.add_edge("executor", "reviewer")
g.add_conditional_edges("reviewer", after_review, ["executor", END])
app = g.compile()
```

#### 第 12 段 · 原文件第 64～77 行

```python
batch: list[str] = []   # 并行分支完成顺序不固定，先攒起来排序再打印
for chunk in app.stream({"goal": "做一个 Run 查询接口", "subtasks": [], "results": {}, "reviews": {}, "round": 0},
                        stream_mode="updates"):
    for node, upd in chunk.items():
        if node == "executor":
            batch += upd["results"].values()
            continue
        if batch:
            print(f"executor x{len(batch)}:", sorted(batch))
            batch = []
        if node == "reviewer":
            print("reviewer:", {k: upd["reviews"][k] for k in sorted(upd["reviews"])})
        else:
            print(node, upd)
```

### 参考输出（你的程序最后应该打印出这些）

```text
planner {'subtasks': ['写数据表', '写接口文档', '写单元测试'], 'round': 1}
executor x3: ['写单元测试：完成', '写数据表：完成', '文档：POST /runs']
reviewer: {'写单元测试': 'ok', '写接口文档': '缺少错误码说明', '写数据表': 'ok'}
executor x1: ['写接口文档：完成（已补充 401/429 错误码）']
reviewer: {'写单元测试': 'ok', '写接口文档': 'ok', '写数据表': 'ok'}
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，executor 一共执行了几次？

- A. 3 次
- B. 4 次
- C. 6 次

<details><summary>答案与解析</summary>

**正确答案：B**。第 1 轮 3 个子任务并行执行，Reviewer 只打回"写接口文档"，第 2 轮只执行 1 次，共 4 次。

</details>

### 2. 看代码，猜输出

```python
# 第 1 轮打印的是
executor x3: [...]   # 为什么代码要先 sorted 再打印？
```

- A. 让输出好看
- B. 并行分支的完成顺序不固定，排序后输出才确定
- C. LangGraph 要求排序

<details><summary>答案与解析</summary>

**正确答案：B**。同一个超步里的多个 Send 分支并行执行，谁先完成不确定。

</details>

### 3. 先作答

如果 State 里的 results 去掉 Annotated[..., merge]，改成普通的 dict[str, str]，会怎样？

- A. 后完成的覆盖先完成的，只剩一个结果
- B. 运行时报 InvalidUpdateError：同一步收到多个值
- C. 没有影响

<details><summary>答案与解析</summary>

**正确答案：B**。LangGraph 不允许同一个超步里多个节点写同一个没有 reducer 的 key，会直接报错，而不是悄悄覆盖。

</details>

### 4. 先作答

Reviewer 最好用什么上下文？

- A. 和 Executor 共享完整对话
- B. 独立的上下文 + 检查清单，最好换一个模型
- C. 不需要上下文，只看文件名

<details><summary>答案与解析</summary>

**正确答案：B**。共享上下文会让 Reviewer 顺着 Executor 的思路走，审不出问题。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Planner / Executor / Reviewer 怎么协作？</summary>

Planner 拆子任务 → Send 并行派给多个 Executor，结果用 reducer 合并 → Reviewer 按清单逐个审 → 只把没过的带意见打回，有轮数上限。

</details>

<details><summary>2. Send 是什么？</summary>

LangGraph 的扇出：条件边返回多个 Send(节点名, 分支输入)，同一步并行跑多个节点实例；它们写同一个 key 时必须有 reducer。

</details>

## 动手任务

在今天代码基础上：① 加第 4 个子任务"写迁移脚本"，让 Reviewer 的清单要求它"必须包含 downgrade"，假 Executor 第一次漏掉；② 确认第 2 轮只重做没通过的 2 个子任务；③ 把返工上限改成 2 轮，并构造一个永远不通过的子任务，确认会停下并打印"超过返工上限：xxx"。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天用 LangGraph 的 Send 写了 Planner / Executor / Reviewer：并行执行子任务，Reviewer 只把没过的打回。代码如下（粘贴）。请你当 YokeDev 这种 AI 研发 Agent 项目的面试官，追问：Reviewer 为什么要独立、检查清单里放什么、并行写共享状态会出什么问题、Reviewer 和最终验收有什么区别。一次只问一个，听完我的回答再点评，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 164 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day163](../Day163/README.md) ｜ [总目录](../INDEX.md) ｜ [Day165 →](../Day165/README.md)
