# Day 013 · 项目 M2：领域模型：Agent、Task、Run、Step

> 第 2 周 · Python 进阶语法 ｜ 阶段 P1 · Python 后端基本盘
> 日期：2026-12-26（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M2：用 dataclass 定义 Agent / Task / Run / Step 四个领域模型，用生成器模拟一次运行逐步产出事件，并写测试覆盖步数上限

**为什么值得学**：这四个模型是 YokeAgent 的核心，后面的数据库表、Trace、回放、前端事件流都围绕它们展开；面试讲项目时，"一次 Run 由多个 Step 组成"是讲清 Agent 平台的起点

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. YokeAgent 的四个核心模型和关系？
2. 执行器为什么写成生成器？
3. 怎么防止 Agent 死循环？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，把本周的 dataclass、魔术方法、生成器、异常用到 YokeAgent 里。验收标准：

| 验收标准 | 怎么自查 |
| --- | --- |
| 4 个模型有类型注解和合理默认值 | 只传必填字段就能创建对象；可变默认值全部用 default_factory |
| 生成器按顺序产出 start → step × N → end 事件 | 测试断言事件类型列表 |
| 测试覆盖：步数超过上限时停止 | pytest 参数化几种计划长度，超过上限的状态是 stopped |
| 模型可以转成 dict 打印 | `asdict(run)` 能 `json.dumps` |

#### 第 1 步：先画模型关系（20 分钟）

| 模型 | 是什么 | 关键字段 | 可变吗 |
| --- | --- | --- | --- |
| Agent | 一个智能体的配置（用哪个模型、能用哪些工具、最多几步） | name, model, tools, max_steps | 不可变，`frozen=True` |
| Task | 用户交给它的一件事 | id, prompt, plan | 可变 |
| Run | Agent 执行某个 Task 的一次运行，同一个 Task 可以跑多次 | id, agent, task, status, steps | 可变，状态会流转 |
| Step | Run 里的一步（一次思考或一次工具调用） | index, action, output | 可变 |

关系：**Agent + Task → Run（1 对多）→ Step（1 对多）**。先在 README 或 docs 里画出来，再写代码。现在 Task 里的 `plan` 是"模拟模型想做的动作"，第 17 周接入真实模型后由 LLM 每一步决定。

#### 第 2 步：写模型（40 分钟）

新建 `src/yoke_agent/models.py`，只放模型，不 import 项目里的其他模块（它是最底层，谁都能用它）：

- 状态用 `StrEnum`（3.11+）：`RunStatus.SUCCEEDED == "succeeded"` 为 True，转 JSON 直接是字符串。状态先定 4 个：pending → running → succeeded / stopped，第 8 周再加 failed 和重试。
- Agent 用 `@dataclass(frozen=True)`，tools 用 `tuple[str, ...]` 而不是 list，这样整个对象真正不可变、可哈希。
- `steps: list[Step] = field(default_factory=list)`，**坑**：写成 `= []` 定义类时就会报错（第 8 天）。
- 字段顺序：没默认值的在前，有默认值的在后。

#### 第 3 步：写生成器执行器（40 分钟）

新建 `src/yoke_agent/runtime/executor.py`，实现 `execute(run) -> Iterator[dict]`（完整代码见下方，演示时把两部分放在一个文件里）：

- 进入时把状态改成 running，yield start 事件；每执行一步 yield 一个 step 事件；结束时改状态并 yield end 事件。
- **步数上限**：第 i 步超过 `agent.max_steps` 时，状态改成 stopped，yield 带 `reason: "max_steps"` 的 end 事件后 `return`。这是 Agent 平台防止死循环烧钱的第一道闸。
- 事件是普通 dict（`{"type": "step", **asdict(step)}`），状态用 `.value` 放字符串，方便直接 json.dumps 推给前端。
- **坑**：生成器是惰性的，只调用 `execute(run)` 不遍历，什么都不会发生，run.status 还是 pending。测试里要 `list(execute(run))` 把它跑完。

#### 第 4 步：写测试（40 分钟）

```
import json
from dataclasses import asdict

import pytest

from yoke_agent.models import Agent, Run, RunStatus, Task
from yoke_agent.runtime.executor import execute

def make_run(plan: list[str], max_steps: int = 3) -> Run:
    return Run("r1", Agent("tester", max_steps=max_steps), Task("t1", "demo", plan))

def test_events_in_order() -> None:
    run = make_run(["search", "read"])
    assert [e["type"] for e in execute(run)] == ["start", "step", "step", "end"]
    assert run.status == RunStatus.SUCCEEDED

@pytest.mark.parametrize("plan_len", [3, 4, 10])
def test_stop_when_exceed_max_steps(plan_len: int) -> None:
    run = make_run(["search"] * plan_len, max_steps=3)
    events = list(execute(run))
    assert len(run.steps) == 3
    if plan_len > 3:
        assert run.status == RunStatus.STOPPED
        assert events[-1]["reason"] == "max_steps"

def test_run_to_dict_is_json_serializable() -> None:
    run = make_run(["search"])
    list(execute(run))
    assert json.loads(json.dumps(asdict(run)))["status"] == "succeeded"
```

- 边界值一定要测：**正好等于上限**（3 步、上限 3）应该成功，超过 1 步就停止。
- `@pytest.mark.parametrize` 一个测试跑多组数据，第 3 周细讲，今天照着用。
- 跑 `uv run pytest -q` 和 `uv run ruff check .`，都要通过。

#### 第 5 步：转 dict 和打印（20 分钟）

- `asdict(run)` 会递归把 Agent、Task、Step 都转成 dict，tuple 保留为 tuple，`json.dumps` 时变成数组。
- 中文要正常显示：`json.dumps(data, ensure_ascii=False, indent=2)`。
- 可选：给 Run 写一个 `__repr__`，只显示 id、状态和步数，避免日志里打出整个对象。

#### 第 6 步（可选）：接到 CLI 上（20 分钟）

在 cli.py 加一个 `yoke demo --steps 5 --max-steps 3` 子命令，遍历 `execute(run)` 逐行打印事件。这样就能在终端里"看到"一次 Agent 运行，演示时很直观。

#### 第 7 步：提交（10 分钟）

```
git add -A
git commit -m "feat: 新增 Agent/Task/Run/Step 领域模型与生成器执行器"
git push
```

README 的目录说明里补上 models.py 和 runtime/executor.py 各负责什么。

**面试这样讲：**平台的核心对象从第二周就定下来了：Agent 是不可变的配置，Task 是要做的事，一次 Run 是某个 Agent 执行某个 Task，由多个 Step 组成。执行器写成生成器，逐步产出 start、step、end 事件，调用方可以边执行边存库或推给前端；超过最大步数就停止并标记原因，防止死循环。后面的持久化、Trace、回放都是围绕 Run 和 Step 这两张表展开的。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `models.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 13        # 打开这一天
node study-days/day.js 13 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python models.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class RunStatus` |
| 15 | `class Agent` |
| 23 | `class Task` |
| 30 | `class Step` |
| 37 | `class Run` |
| 45 | `def execute()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 演示用单文件：仓库里拆成 models.py（4 个模型）和 runtime/executor.py（execute）
from collections.abc import Iterator
from dataclasses import asdict, dataclass, field
from enum import StrEnum
```

#### 第 2 段 · 原文件第 7～11 行

```python
class RunStatus(StrEnum):  # StrEnum 的成员就是字符串，转 JSON 很方便
    PENDING = "pending"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    STOPPED = "stopped"  # 步数超过上限被强制停止
```

#### 第 3 段 · 原文件第 14～19 行

```python
@dataclass(frozen=True)
class Agent:  # 配置类对象，创建后不改
    name: str
    model: str = "deepseek-chat"
    tools: tuple[str, ...] = ()
    max_steps: int = 5
```

#### 第 4 段 · 原文件第 22～26 行

```python
@dataclass
class Task:
    id: str
    prompt: str
    plan: list[str] = field(default_factory=list)  # 模拟"模型想做的动作"
```

#### 第 5 段 · 原文件第 29～33 行

```python
@dataclass
class Step:
    index: int
    action: str
    output: str = ""
```

#### 第 6 段 · 原文件第 36～42 行

```python
@dataclass
class Run:
    id: str
    agent: Agent
    task: Task
    status: RunStatus = RunStatus.PENDING
    steps: list[Step] = field(default_factory=list)
```

#### 第 7 段 · 原文件第 45～58 行

```python
def execute(run: Run) -> Iterator[dict[str, object]]:
    """逐步产出事件：start -> step x N -> end；超过 max_steps 就停"""
    run.status = RunStatus.RUNNING
    yield {"type": "start", "run_id": run.id, "agent": run.agent.name}
    for i, action in enumerate(run.task.plan, start=1):
        if i > run.agent.max_steps:
            run.status = RunStatus.STOPPED
            yield {"type": "end", "status": run.status.value, "reason": "max_steps"}
            return
        step = Step(i, action, output=f"{action} done")
        run.steps.append(step)
        yield {"type": "step", **asdict(step)}
    run.status = RunStatus.SUCCEEDED
    yield {"type": "end", "status": run.status.value, "steps": len(run.steps)}
```

#### 第 8 段 · 原文件第 61～65 行

```python
if __name__ == "__main__":
    agent = Agent("researcher", tools=("search", "read"), max_steps=2)
    ok = Run("r1", agent, Task("t1", "查 uv 资料", ["search", "read"]))
    for event in execute(ok):
        print(event)
```

#### 第 9 段 · 原文件第 67～69 行

```python
    too_long = Run("r2", agent, Task("t2", "无限循环", ["search"] * 5))
    events = list(execute(too_long))
    print(events[-1], len(too_long.steps))
```

#### 第 10 段 · 原文件第 71～74 行

```python
    # 测试：步数超过上限时停止（正式版写进 tests/test_models.py）
    assert too_long.status == RunStatus.STOPPED and len(too_long.steps) == 2
    assert [e["type"] for e in events] == ["start", "step", "step", "end"]
    print(asdict(ok)["agent"], ok.status == "succeeded")
```

### 参考输出（你的程序最后应该打印出这些）

```text
{'type': 'start', 'run_id': 'r1', 'agent': 'researcher'}
{'type': 'step', 'index': 1, 'action': 'search', 'output': 'search done'}
{'type': 'step', 'index': 2, 'action': 'read', 'output': 'read done'}
{'type': 'end', 'status': 'succeeded', 'steps': 2}
{'type': 'end', 'status': 'stopped', 'reason': 'max_steps'} 2
{'name': 'researcher', 'model': 'deepseek-chat', 'tools': ('search', 'read'), 'max_steps': 2} True
```

## 本周项目里程碑 M2

**领域模型：Agent、Task、Run、Step** ｜ 技术栈：dataclass + 生成器

用 dataclass 定义 Agent / Task / Run / Step，用生成器模拟一次运行逐步产出事件

验收标准：

- [ ] 4 个模型有类型注解和合理默认值
- [ ] 生成器按顺序产出 start → step × N → end 事件
- [ ] 测试覆盖：步数超过上限时停止
- [ ] 模型可以转成 dict 打印

**面试讲法**：平台的核心对象从第二周就定下来了：一次 Run 由多个 Step 组成，后面的持久化、Trace、回放都围绕这个模型展开。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
run = make_run(["search"] * 5, max_steps=3)
events = execute(run)
print(run.status)

只调用 execute 不遍历，状态是？
```

- A. running
- B. pending
- C. stopped

<details><summary>答案与解析</summary>

**正确答案：B**。生成器是惰性的，调用时函数体一行都没执行，要 list(execute(run)) 或 for 遍历才会推进。

</details>

### 2. 先作答

为什么 Agent 用 frozen=True，tools 用 tuple 而不是 list？

- A. tuple 比 list 快
- B. Agent 是配置，创建后不该被改；tuple 让整个对象真正不可变且可哈希
- C. dataclass 不支持 list 字段

<details><summary>答案与解析</summary>

**正确答案：B**。frozen 只阻止给字段重新赋值，如果 tools 是 list，仍然能 append 进去。

</details>

### 3. 先作答

max_steps=3，plan 正好有 3 步，最终状态应该是？

- A. stopped
- B. succeeded
- C. running

<details><summary>答案与解析</summary>

**正确答案：B**。只有第 4 步才超过上限。边界值必须写进测试。

</details>

### 4. 先作答

RunStatus 继承 StrEnum，print(RunStatus.STOPPED == "stopped") 输出？

- A. True
- B. False
- C. TypeError

<details><summary>答案与解析</summary>

**正确答案：A**。StrEnum 的成员本身就是 str，可以直接和字符串比较、直接 json.dumps。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. YokeAgent 的四个核心模型和关系？</summary>

Agent（不可变配置）+ Task（要做的事）→ Run（一次执行，1 对多）→ Step（每一步，1 对多）。

</details>

<details><summary>2. 执行器为什么写成生成器？</summary>

逐步产出事件，调用方可以边执行边存库、推前端，也能随时停止；后面换成 async 生成器就是 SSE 流式接口。

</details>

<details><summary>3. 怎么防止 Agent 死循环？</summary>

每一步检查是否超过 max_steps，超过就把状态改成 stopped、带上原因结束；测试要覆盖正好等于和超过上限两种边界。

</details>

## 动手任务

按上面的步骤完成 M2（约 3 小时）。交付物：① `src/yoke_agent/models.py`：Agent / Task / Run / Step + RunStatus，全部有类型注解和默认值；② `src/yoke_agent/runtime/executor.py`：生成器 `execute(run)`，按 start → step × N → end 产出事件，超过 max_steps 停止；③ `tests/test_executor.py`：覆盖事件顺序、步数上限（含边界）、asdict 可序列化；④ `uv run pytest -q` 和 `uv run ruff check .` 全部通过并 push。完成后到"项目"页填 M2 的仓库链接，逐条勾选验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M2：用 dataclass 定义了 Agent / Task / Run / Step，用生成器 execute(run) 逐步产出事件，超过 max_steps 停止。下面是我的 models.py、executor.py 和测试（粘贴）。请按资深后端的标准 Review：模型字段是否够后面持久化和 Trace 用、状态流转是否完整、生成器有没有隐藏问题、测试漏了哪些边界。只指出问题和理由，不要直接给代码。最后用面试官口吻追问我一个"为什么 Run 和 Step 要分开建模"的问题。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 13 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day012](../Day012/README.md) ｜ [总目录](../INDEX.md) ｜ [Day014 →](../Day014/README.md)
