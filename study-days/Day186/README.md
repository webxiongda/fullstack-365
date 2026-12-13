# Day 186 · Temporal：Workflow 与 Activity

> 第 27 周 · 持久化执行 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-06-17（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清 Temporal 的 Workflow / Activity 分工和"重放 + 历史"的恢复原理，知道 Workflow 为什么必须确定，以及 Agent 的模型调用该放在哪

**为什么值得学**：Temporal 是持久化执行的事实标准，很多 Agent 平台用它或参考它的模型；面试问"你自研的状态机和 Temporal 比怎么样"时，你得说清它的原理和代价

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Temporal 的 Workflow 和 Activity 分别负责什么？
2. Temporal 怎么恢复一个崩溃的 Workflow？
3. 为什么 Workflow 代码不能随便改顺序？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Workflow | 编排逻辑：先做什么、再做什么、等什么。必须是确定的代码，可以被反复重放 |
| Activity | 真正干活的函数：调模型、发请求、写数据库。可以有 IO 和副作用，由框架负责超时和重试 |
| Event History | Temporal Server 为每个 Workflow 存的事件流：开始了哪个 Activity、结果是什么、收到了什么信号 |
| Replay 重放 | Worker 恢复时从头执行一遍 Workflow 代码，遇到历史里已有结果的 Activity 直接返回结果，不再执行 |
| Task Queue / Worker | Worker 进程从任务队列里拉活；Workflow 和 Activity 都跑在你自己的 Worker 里，Server 只存状态和派活 |

**结论**：Temporal 把前三天手写的东西（每步落库、断点续跑、重试、定时器、恢复）做成了平台能力。你写的 Workflow 看起来就是一个普通的 async 函数，但它每次 `await` 一个 Activity，结果都会记进 Server 的 History；Worker 崩溃后，另一个 Worker 拉到这份 History，**从头重放** Workflow 代码，已完成的 Activity 直接拿历史结果，一直"快进"到上次断掉的地方继续执行。今天的代码就是用 Python 生成器模拟这个过程：重放时 search 和 write 都没有再执行，三个 Activity 各只执行了 1 次。

**1. Workflow 为什么必须确定**：重放靠的是"同样的代码 + 同样的历史 → 走到同样的位置"。如果 Workflow 里用了随机数、当前时间、直接发请求，重放时就会走出和历史不一样的分支。Temporal 发现命令和历史对不上，就报 **NonDeterminismError**（今天代码最后一段：把 search 和 write 的顺序改了，重放旧历史时直接报错）。规则：

- Workflow 里不能用 `random`、`datetime.now()`、`uuid4()`、网络和文件 IO、线程；要用 `workflow.now()`、`workflow.random()`、`workflow.uuid4()`，它们的值会进历史；
- 所有 IO 都放进 Activity；
- 改了 Workflow 代码而线上还有没跑完的旧 Workflow 时，用 `workflow.patched("xxx")` 做版本分支，新旧历史各走各的。Python SDK 还有沙箱，会拦住部分不确定的调用。

**2. 前端类比（非常像）**：**React Hooks 的调用顺序规则**。React 每次重渲染都从头执行组件函数，第 n 个 `useState` 对应第 n 个存储的状态，所以 Hooks 不能写在 if 里，否则顺序一变就对不上。Workflow 也是"每次恢复都从头执行函数"，第 n 个 Activity 对应历史里的第 n 个结果，所以 Activity 的调用顺序不能随便变。

**3. Activity 的能力**

- **超时**：`start_to_close_timeout`（单次执行最长多久）是必填的，另有 `schedule_to_close_timeout`（含排队和所有重试的总时长）；
- **重试**：`RetryPolicy(maximum_attempts=..., backoff_coefficient=...)`，默认会无限重试，记得设上限和不可重试的错误类型；
- **心跳**：长 Activity 定期 `activity.heartbeat(进度)`，配合 `heartbeat_timeout`，Worker 挂了能很快发现，重试时还能拿到上次的进度；
- Activity 是**至少一次**：执行成功但结果没上报就崩溃，会再执行一次。所以昨天的幂等键在 Temporal 里照样要做，键可以用 Workflow ID + Activity ID。

**4. 其他常用能力**：`workflow.sleep` / 定时器是持久化的，睡 3 天也不占 Worker；**Signal** 从外部给 Workflow 发事件（人工审批通过）；**Query** 查询 Workflow 当前状态；子 Workflow；History 太长时用 **Continue-As-New** 开一段新历史。

**5. 真实 temporalio 写法**（以 temporalio Python SDK 1.x 为准，**未在本机运行**，需要 Temporal Server，本地可以用 `temporal server start-dev` 起开发服务）：

```
from datetime import timedelta
from temporalio import activity, workflow
from temporalio.client import Client
from temporalio.common import RetryPolicy
from temporalio.worker import Worker

@activity.defn
async def call_llm(prompt: str) -> str:           # 模型调用：不确定 + IO，必须是 Activity
    ...

@activity.defn
async def send_email(draft: str) -> str:          # 副作用：内部带幂等键
    ...

@workflow.defn
class ReportWorkflow:
    def __init__(self) -> None:
        self.approved = False

    @workflow.signal
    def approve(self) -> None:                    # 人工审批：外部发 Signal
        self.approved = True

    @workflow.run
    async def run(self, topic: str) -> str:
        opts = dict(start_to_close_timeout=timedelta(seconds=60),
                    retry_policy=RetryPolicy(maximum_attempts=3))
        draft = await workflow.execute_activity(call_llm, topic, **opts)
        await workflow.wait_condition(lambda: self.approved, timeout=timedelta(days=1))
        return await workflow.execute_activity(send_email, draft, **opts)

async def main() -> None:
    client = await Client.connect("localhost:7233")
    worker = Worker(client, task_queue="yoke-agent",
                    workflows=[ReportWorkflow], activities=[call_llm, send_email])
    # 实际部署时 worker.run() 常驻；这里只示意如何启动和发信号
    handle = await client.start_workflow(ReportWorkflow.run, "持久化执行",
                                         id="run-123", task_queue="yoke-agent")
    await handle.signal(ReportWorkflow.approve)
```

**6. Agent 放进 Temporal 的方式**：Agent Loop 本身写成 Workflow，每一轮"调模型"是一个 Activity，模型返回的 tool_calls 进了历史；Workflow 根据它决定调哪个工具 Activity。重放时模型不会被重新调用，决策和上次一模一样，这正好解决了昨天说的"模型输出要落库"。Temporal 官方也提供了和 OpenAI Agents SDK 的集成模块，细节以官方文档为准。

**7. 怎么选**

| 方案 | 适合 | 代价 |
| --- | --- | --- |
| 自研：PostgreSQL 状态机 + 租约（M27） | 步骤简单、团队小、想完全掌控 | 定时器、重试、版本化都要自己写 |
| LangGraph Checkpoint | 图结构的 Agent，已经在用 LangGraph | 只管状态，不管 Worker 调度和租约 |
| Temporal | 长时间、多步骤、要可靠重试和人工等待的流程 | 多一套服务要运维；确定性约束有学习成本；History 有大小限制 |
| Celery / arq（第 50 天） | 一次性的后台任务 | 没有"多步流程的持久化状态" |

**面试这样答：**Temporal 把流程分成 Workflow 和 Activity：Workflow 只做编排，必须确定；Activity 做 IO 和副作用，有超时、重试和心跳。每个 Activity 的结果记在 Server 的 Event History 里，Worker 崩溃后别的 Worker 从头重放 Workflow 代码，已完成的 Activity 直接返回历史结果，快进到断点继续，所以代码顺序不能随便改，改了要用 patched 做版本化。Agent 里我会把模型调用和工具都放 Activity，Loop 放 Workflow，模型输出进历史，重放时决策不变；副作用 Activity 是至少一次，仍然要幂等键。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day186_temporal_replay.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 186        # 打开这一天
node study-days/day.js 186 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day186_temporal_replay.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class Call` |
| 12 | `class NonDeterminismError` |
| 17 | `def activity()` |
| 18 | `def run()` |
| 31 | `def report_workflow()` |
| 39 | `def run_workflow()` |
| 71 | `def changed_workflow()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 用纯 Python 模拟 Temporal 的核心原理：Workflow 代码可重放，Activity 结果记进 History，重放时直接取结果
from dataclasses import dataclass
from typing import Callable, Generator
```

#### 第 2 段 · 原文件第 6～9 行

```python
@dataclass(frozen=True)
class Call:                      # Workflow 发出的"请帮我执行 Activity"的命令
    activity: str
    arg: str
```

#### 第 3 段 · 原文件第 12 行

```python
class NonDeterminismError(Exception): ...
```

#### 第 4 段 · 原文件第 14 行

```python
executed: list[str] = []         # 统计 Activity 真正执行了几次
```

#### 第 5 段 · 原文件第 17～21 行

```python
def activity(name: str, fn: Callable[[str], str]) -> Callable[[str], str]:
    def run(arg: str) -> str:
        executed.append(name)          # Activity：真正干活、可以有 IO 和副作用
        return fn(arg)
    return run
```

#### 第 6 段 · 原文件第 24～28 行

```python
ACTIVITIES: dict[str, Callable[[str], str]] = {
    "search": activity("search", lambda q: f"3 篇关于{q}的资料"),
    "write": activity("write", lambda m: f"草稿（基于{m}）"),
    "send": activity("send", lambda d: "邮件已发"),
}
```

#### 第 7 段 · 原文件第 31～36 行

```python
def report_workflow(topic: str) -> Generator[Call, str, str]:
    # Workflow：只编排、不做 IO，必须确定（不能用随机数、当前时间、直接发请求）
    material = yield Call("search", topic)
    draft = yield Call("write", material)
    status = yield Call("send", draft)
    return f"完成：{status}"
```

#### 第 8 段 · 原文件第 39～54 行

```python
def run_workflow(wf, arg: str, history: list[tuple[Call, str]], crash_at: int | None = None) -> str:
    gen, result, i = wf(arg), None, 0
    while True:
        try:
            call = gen.send(result) if i else next(gen)
        except StopIteration as stop:
            return stop.value
        if i < len(history):                     # 重放：历史里有，直接拿结果
            old_call, result = history[i]
            if old_call != call:
                raise NonDeterminismError(f"第 {i} 步历史是 {old_call}，代码现在发出 {call}")
            print(f"  重放 {call.activity} -> {result}")
        else:
            if i == crash_at:
                raise RuntimeError(f"Worker 在执行 {call.activity} 前崩溃")
            result = ACTIVITIES[call.activity](call.arg)
```

#### 第 9 段 · 原文件第 55～57 行

```python
            history.append((call, result))       # 先记进 History，才算这一步完成
            print(f"  执行 {call.activity} -> {result}")
        i += 1
```

#### 第 10 段 · 原文件第 60～68 行

```python
history: list[tuple[Call, str]] = []             # 真实 Temporal 里 History 存在服务端
print("第 1 次运行：")
try:
    run_workflow(report_workflow, "断点续跑", history, crash_at=2)
except RuntimeError as e:
    print(" ", e)
print("换一个 Worker 重放：")
print(" ", run_workflow(report_workflow, "断点续跑", history))
print("Activity 实际执行次数:", {k: executed.count(k) for k in ACTIVITIES})
```

#### 第 11 段 · 原文件第 71～73 行

```python
def changed_workflow(topic: str) -> Generator[Call, str, str]:
    draft = yield Call("write", topic)           # 有人改了代码：先 write 再 search，和历史对不上
    return (yield Call("search", draft))
```

#### 第 12 段 · 原文件第 76～80 行

```python
print("改了代码后重放旧历史：")
try:
    run_workflow(changed_workflow, "断点续跑", history)
except NonDeterminismError as e:
    print("  NonDeterminismError:", e)
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 次运行：
  执行 search -> 3 篇关于断点续跑的资料
  执行 write -> 草稿（基于3 篇关于断点续跑的资料）
  Worker 在执行 send 前崩溃
换一个 Worker 重放：
  重放 search -> 3 篇关于断点续跑的资料
  重放 write -> 草稿（基于3 篇关于断点续跑的资料）
  执行 send -> 邮件已发
  完成：邮件已发
Activity 实际执行次数: {'search': 1, 'write': 1, 'send': 1}
改了代码后重放旧历史：
  NonDeterminismError: 第 0 步历史是 Call(activity='search', arg='断点续跑')，代码现在发出 Call(activity='write', arg='断点续跑')
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，最后 Activity 实际执行次数是？

- A. {'search': 2, 'write': 2, 'send': 1}
- B. {'search': 1, 'write': 1, 'send': 1}
- C. {'search': 1, 'write': 1, 'send': 0}

<details><summary>答案与解析</summary>

**正确答案：B**。第 2 次运行时 search、write 走"重放"分支，直接用 history 里的结果，只有 send 是真正执行。

</details>

### 2. 先作答

# changed_workflow 把 write 放到了 search 前面，重放旧历史时？

- A. 正常执行，顺序无所谓
- B. 抛出 NonDeterminismError：第 0 步历史是 search，代码现在发出 write
- C. 跳过不一致的步骤继续

<details><summary>答案与解析</summary>

**正确答案：B**。重放按位置匹配历史，第 0 步对不上就报错，这和 React Hooks 不能放在 if 里是同一个道理。

</details>

### 3. 先作答

下面哪个可以直接写在 Temporal Workflow 函数里？

- A. datetime.now()
- B. httpx.get(url)
- C. workflow.now()

<details><summary>答案与解析</summary>

**正确答案：C**。workflow.now() 的值会记进历史，重放时一致；系统时间和网络请求都不确定，要放进 Activity。

</details>

### 4. 先作答

Agent 的"调用大模型"在 Temporal 里放哪？

- A. Workflow 里直接调
- B. Activity 里，结果进 History，重放时不再调用
- C. 放在 Signal 里

<details><summary>答案与解析</summary>

**正确答案：B**。模型调用是 IO 且结果不确定，必须是 Activity；结果记入历史，重放时决策和上次一致。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Temporal 的 Workflow 和 Activity 分别负责什么？</summary>

Workflow 只做编排，必须确定，可被重放；Activity 做 IO 和副作用，有超时、重试、心跳，结果记入 Event History。

</details>

<details><summary>2. Temporal 怎么恢复一个崩溃的 Workflow？</summary>

新 Worker 拉取 Event History，从头重放 Workflow 代码，已完成的 Activity 直接返回历史结果，快进到断点继续执行。

</details>

<details><summary>3. 为什么 Workflow 代码不能随便改顺序？</summary>

重放按顺序匹配历史，顺序变了会 NonDeterminismError；改代码要用 workflow.patched 做版本分支。

</details>

## 动手任务

在今天代码基础上：① 给 `run_workflow` 加一个 Activity 重试：`send` 前两次抛 `RuntimeError`，最多重试 3 次，重试过程不写进 History，只有成功结果才写；② 在 Workflow 里加一个"等待审批"步骤：`yield Call("wait_signal", "approve")`，用一个外部变量模拟 Signal，第一次运行时没有审批就停下，审批后再重放继续。交付：代码 + 输出，并写一句话说明"为什么重试次数不该进 Workflow 的分支判断"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Temporal 的 Workflow / Activity 和重放原理，并用 Python 生成器模拟了"Activity 结果进历史、重放时跳过"（粘贴代码）。请你扮演 Agent 平台架构师追问我：Workflow 为什么必须确定、改了 Workflow 代码怎么兼容线上旧流程、Activity 是不是恰好一次、Agent 的模型调用和工具放哪、什么情况下我不该引入 Temporal。每次只问一个，等我答完再追问，不要直接讲答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 186 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day185](../Day185/README.md) ｜ [总目录](../INDEX.md) ｜ [Day187 →](../Day187/README.md)
