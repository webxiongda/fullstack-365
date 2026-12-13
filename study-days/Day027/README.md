# Day 027 · 项目 M4：异步执行器原型

> 第 4 周 · 并发与 asyncio ｜ 阶段 P1 · Python 后端基本盘
> 日期：2027-01-09（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M4：用 asyncio 写出 YokeAgent 的异步执行器原型，支持并发上限、单任务超时、异常隔离和整体取消

**为什么值得学**：这是后面 Worker 和 Agent Runtime 的雏形；面试讲项目时，"取消是协作式的、资源在 finally 里释放、一个任务失败不影响其他任务"能直接体现异步编程功底

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M4 执行器的四个能力分别怎么实现？
2. 为什么执行器不用 TaskGroup？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，在 YokeAgent 仓库里完成里程碑 **M4：异步执行器原型**，只用标准库 asyncio。验收标准：**10 个任务、并发上限 3，日志能看出同时最多 3 个在跑**；**超时的任务标记 timeout，不影响其他任务**；**一个任务抛异常时其他任务正常结束**；**有测试覆盖超时和异常**。

**第 1 步：定义结果模型（15 分钟）**。`TaskResult(task_id, status, detail)`，`status` 用 `Literal["succeeded", "failed", "timeout", "cancelled"]`。用第 2 周的 dataclass 就够，不需要 Pydantic（内部对象，不是外部输入）。这 4 个状态后面会扩展成第 27 周的任务状态机。

**第 2 步：并发上限（20 分钟）**。`Executor` 持有 `max_concurrency`，在 `run_all` 里创建 `Semaphore`，每个任务 `async with sem`。进入后 `running += 1` 并记录峰值 `peak`，在 finally 里 `running -= 1`。坑：计数要写在 `async with sem` **里面**，写在外面统计的是"已创建"而不是"正在跑"。

**第 3 步：单任务超时（20 分钟）**。每个任务包 `async with asyncio.timeout(task_timeout)`，捕获 `TimeoutError` 返回 `status="timeout"`。注意超时要包在 `async with sem` 里面，否则排队等许可证的时间也算进超时。

**第 4 步：异常隔离（20 分钟）**。这里**不能用 TaskGroup**：TaskGroup 一个失败会取消全部，正好违反"其他任务正常结束"。做法是在每个任务内部捕获业务异常，转成 `status="failed"` 返回，外面用 gather 收集；或者 `gather(..., return_exceptions=True)` 再统一转换。坑：`except Exception` 可以写，但**绝不能写 `except BaseException`**，那样会吞掉 CancelledError。

**第 5 步：整体取消（30 分钟）**。用户点"停止"时，调用方 cancel 掉 `run_all` 所在的 Task。gather 被取消时会把子任务一起取消；示例里还显式 cancel 一遍并 `await gather(..., return_exceptions=True)` 等它们清理完再 `raise`，保证函数返回时没有"漏在外面"的任务。验证方式：取消后 `running` 必须是 0。

**第 6 步：日志（20 分钟）**。每次任务开始记录 `start t3 running=3`，结束记录状态。正式代码用 `logging`，格式里带 `task_id`；验收时从日志里能看到 running 从未超过 3。示例代码为了输出稳定只记录了 start。

**第 7 步：测试（40 分钟）**。不装额外插件，测试函数里直接 `asyncio.run()`；任务耗时用 0.01～0.1 秒，整套测试 1 秒内跑完。

```
def test_peak_concurrency() -> None:
    ex = Executor(max_concurrency=3)
    asyncio.run(ex.run_all([(0.02, False)] * 10))
    assert ex.peak == 3 and ex.running == 0

def test_timeout_isolated() -> None:
    ex = Executor(task_timeout=0.05)
    results = asyncio.run(ex.run_all([(0.2, False), (0.01, False)]))
    assert [r.status for r in results] == ["timeout", "succeeded"]

def test_exception_isolated() -> None:
    results = asyncio.run(Executor().run_all([(0.01, True), (0.01, False)]))
    assert [r.status for r in results] == ["failed", "succeeded"]
```

还要加一个"整体取消后 running == 0"的测试。用 pytest-asyncio 也可以（`@pytest.mark.asyncio`），二选一，团队统一即可。

**第 8 步：接入命令行并收尾（15 分钟）**。加一个 `yoke run-demo` 命令运行 10 个模拟任务并打印汇总；ruff、mypy、pytest 全绿后 push。README 写一段"执行器设计"：为什么用 Semaphore、为什么不用 TaskGroup、取消怎么保证资源释放。

**面试这样讲**：执行器是后面 Worker 的雏形。并发上限用 Semaphore，单任务超时用 asyncio.timeout 且只计算真正执行的时间；业务异常在任务内部转成 failed 状态，所以一个任务失败不影响其他任务，这也是我没有用 TaskGroup 的原因。asyncio 的取消是协作式的，整体取消时我会取消所有子任务并等待它们在 finally 里释放资源，测试里断言取消后正在运行的任务数为 0。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day27_executor.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 27        # 打开这一天
node study-days/day.js 27 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day27_executor.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `class TaskResult` |
| 17 | `class Executor` |
| 24 | `def _run_one()` |
| 42 | `def run_all()` |
| 59 | `def main()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
"""M4：异步执行器原型——并发上限、单任务超时、异常隔离、整体取消。"""
import asyncio
from dataclasses import dataclass, field
from typing import Literal
```

#### 第 2 段 · 原文件第 6 行

```python
Status = Literal["succeeded", "failed", "timeout", "cancelled"]
```

#### 第 3 段 · 原文件第 9～13 行

```python
@dataclass
class TaskResult:
    task_id: int
    status: Status
    detail: str = ""
```

#### 第 4 段 · 原文件第 16～22 行

```python
@dataclass
class Executor:
    max_concurrency: int = 3
    task_timeout: float = 0.3
    running: int = 0
    peak: int = 0
    log: list[str] = field(default_factory=list)
```

#### 第 5 段 · 原文件第 24～39 行

```python
    async def _run_one(self, task_id: int, sec: float, fail: bool, sem: asyncio.Semaphore) -> TaskResult:
        async with sem:
            self.running += 1
            self.peak = max(self.peak, self.running)
            self.log.append(f"start t{task_id} running={self.running}")
            try:
                async with asyncio.timeout(self.task_timeout):
                    await asyncio.sleep(sec)  # 模拟一次模型调用 / 工具执行
                    if fail:
                        raise ValueError("工具参数错误")
                return TaskResult(task_id, "succeeded")
            except TimeoutError:
                return TaskResult(task_id, "timeout", f">{self.task_timeout}s")
            except ValueError as e:  # 只吞业务异常；CancelledError 继续往上抛
                return TaskResult(task_id, "failed", str(e))
            finally:
```

#### 第 6 段 · 原文件第 40 行

```python
                self.running -= 1  # 无论成功、失败、超时、取消都要释放
```

#### 第 7 段 · 原文件第 42～52 行

```python
    async def run_all(self, jobs: list[tuple[float, bool]]) -> list[TaskResult]:
        """jobs: 每个任务的 (耗时秒数, 是否抛异常)。"""
        sem = asyncio.Semaphore(self.max_concurrency)
        tasks = [asyncio.create_task(self._run_one(i, s, f, sem)) for i, (s, f) in enumerate(jobs)]
        try:
            return await asyncio.gather(*tasks)
        except asyncio.CancelledError:  # 整体取消：把还没结束的任务都取消掉，等它们清理完
            for t in tasks:
                t.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)
            raise
```

#### 第 8 段 · 原文件第 55～56 行

```python
JOBS = [(0.05, False), (0.13, True), (0.5, False), (0.07, False), (0.11, False),
        (0.05, False), (0.09, False), (0.6, False), (0.03, False), (0.08, False)]
```

#### 第 9 段 · 原文件第 59～66 行

```python
async def main() -> None:
    ex = Executor()
    results = await ex.run_all(JOBS)
    print(" | ".join(ex.log))
    for r in results:
        print(f"t{r.task_id}: {r.status} {r.detail}".rstrip())
    print("最大并发:", ex.peak, "| 结束后 running:", ex.running)
    assert ex.peak == 3 and [r.status for r in results].count("timeout") == 2
```

#### 第 10 段 · 原文件第 68～76 行

```python
    # 整体取消：0.1 秒后用户点了"停止"
    ex2 = Executor()
    job = asyncio.create_task(ex2.run_all([(1.0, False)] * 5))
    await asyncio.sleep(0.1)
    job.cancel()
    try:
        await job
    except asyncio.CancelledError:
        print("整体取消完成，running =", ex2.running)
```

#### 第 11 段 · 原文件第 79 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
start t0 running=1 | start t1 running=2 | start t2 running=3 | start t3 running=3 | start t4 running=3 | start t5 running=3 | start t6 running=3 | start t7 running=3 | start t8 running=3 | start t9 running=3
t0: succeeded
t1: failed 工具参数错误
t2: timeout >0.3s
t3: succeeded
t4: succeeded
t5: succeeded
t6: succeeded
t7: timeout >0.3s
t8: succeeded
t9: succeeded
最大并发: 3 | 结束后 running: 0
整体取消完成，running = 0
```

## 本周项目里程碑 M4

**异步执行器原型** ｜ 技术栈：asyncio

用 asyncio 并发执行多个模拟任务，支持单任务超时、整体取消、并发上限

验收标准：

- [ ] 10 个任务、并发上限 3，日志能看出同时最多 3 个在跑
- [ ] 超时的任务标记 timeout，不影响其他任务
- [ ] 一个任务抛异常时其他任务正常结束
- [ ] 有测试覆盖超时和异常

**面试讲法**：这是后面 Worker 的雏形。难点是取消和超时：asyncio 的取消是协作式的，要确保资源在 finally 里释放。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
执行器要求"一个任务抛异常时其他任务正常结束"，
用 TaskGroup 管理这 10 个任务行不行？
```

- A. 行，TaskGroup 更现代
- B. 不行，TaskGroup 一个失败会取消其余任务
- C. 行，只要加 except*

<details><summary>答案与解析</summary>

**正确答案：B**。TaskGroup 的语义是"一个失败全部取消"。异常隔离要在任务内部捕获，或用 gather(return_exceptions=True)。

</details>

### 2. 看代码，猜输出

```python
async with sem:
    async with asyncio.timeout(0.3):
        await work()

# 为什么 timeout 要写在 sem 里面？
```

- A. 写在外面会报错
- B. 写在外面时，排队等许可证的时间也会算进超时
- C. 没有区别

<details><summary>答案与解析</summary>

**正确答案：B**。超时应该只限制真正执行的时间，否则排在后面的任务还没开始就超时了。

</details>

### 3. 看代码，猜输出

```python
在执行器的单个任务里写 except BaseException: 返回 failed，
会有什么问题？
```

- A. 没问题，更全面
- B. CancelledError 也被吞掉，整体取消失效
- C. 只会影响超时

<details><summary>答案与解析</summary>

**正确答案：B**。CancelledError 继承 BaseException，被吞掉后任务"正常返回"，用户点停止也停不下来。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M4 执行器的四个能力分别怎么实现？</summary>

并发上限 Semaphore；单任务超时 asyncio.timeout（写在 sem 里面）；异常隔离在任务内捕获转 failed；整体取消 cancel 子任务并 await 它们清理完。

</details>

<details><summary>2. 为什么执行器不用 TaskGroup？</summary>

TaskGroup 一个任务失败会取消全部，而验收要求一个任务失败不影响其他任务。

</details>

## 动手任务

在 YokeAgent 仓库完成 M4：① `src/yoke/executor.py` 实现 `Executor`（并发上限、单任务超时、异常隔离、整体取消）；② `tests/test_executor.py` 至少 4 个测试：峰值并发、超时隔离、异常隔离、整体取消后 running 为 0；③ `yoke run-demo` 跑 10 个任务，日志里能看出同时最多 3 个；④ README 写执行器设计说明，push。最后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M4 异步执行器（下面贴代码和测试）。请你按大厂 Code Review 标准审查：并发计数是否准确、超时的范围对不对、有没有吞掉 CancelledError、整体取消后是否还有残留任务、测试是否可能不稳定（依赖时间）。只指出问题和原因，并追问"如果任务数是 1 万个你会怎么改"，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 27 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day026](../Day026/README.md) ｜ [总目录](../INDEX.md) ｜ [Day028 →](../Day028/README.md)
