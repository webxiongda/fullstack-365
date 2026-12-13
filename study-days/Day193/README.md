# Day 193 · 优先级、取消与超时传播

> 第 28 周 · 并发与调度 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-06-24（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用优先级队列区分在线和批量任务，让取消信号从 Run 一直传到正在执行的工具，并用"截止时间"而不是"每步超时"控制整个 Run 的时长

**为什么值得学**：用户点"停止"后 Agent 还在后台跑代码、发请求，是很常见的线上事故；M28 验收要求"取消任务后正在执行的工具也会收到取消"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. asyncio 的取消是怎么传播的？
2. 为什么用截止时间而不是每步超时？
3. 跨进程怎么取消一个正在跑的 Run？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 优先级队列 | 出队时先取优先级最高的，同优先级再按先来后到 |
| 老化 Aging | 等得越久优先级越高，防止低优先级任务永远轮不到 |
| 取消传播 | 取消一个 Run 时，它正在 await 的每一层（步骤、工具、子进程）都收到取消 |
| 协作式取消 | 取消不是强行杀死，而是在下一个 await 处抛出 CancelledError，由代码自己清理后退出 |
| 截止时间 Deadline | 一个绝对时间点，整个 Run 里所有步骤共享，下游只能用剩下的时间 |

**结论**：三件事。**优先级**：用户在线等的对话排在批量任务前面，用 `(优先级, 序号, 任务)` 入队。**取消**：asyncio 的取消会沿着 await 链一层层往下传，工具在 `except CancelledError` 里清理后**必须重新抛出**，吞掉它就会出现"Run 已取消，工具还说成功了"。**超时**：用整个 Run 共享的截止时间（`asyncio.timeout_at`），每进入一步先算剩余预算再传给下游，而不是每步各给 30 秒。

**1. 优先级队列**

- 元组第二位放递增的 `seq`：同优先级按提交顺序出队；而且元组比较到第二位就分出大小，不会去比较任务对象本身（任务是 dict 时直接比较会 `TypeError`）。今天代码的出队顺序：用户在线对话 → 定时报表 → 批量摘要-1 → 批量摘要-2。
- 只靠优先级会饿死低优先级任务，两种解法：**老化**（每等 N 秒优先级提升一级）；或者更常用的**分池**：在线任务和批量任务用不同的 Worker 池，批量池满了也不影响在线。

**2. 取消怎么一路传下去**

- `task.cancel()` 不会立即停止，而是让任务在**当前挂起的那个 await** 处抛出 `CancelledError`。异常沿调用栈往上走，经过的每一层都有机会在 `except / finally` 里清理。
- 工具里如果起了子进程（跑代码、跑测试），收到取消时要 `proc.kill()` 并 `await proc.wait()`，否则子进程会变成孤儿继续跑。
- 清理完**一定要 raise**。代码第 4 段是错误示范：工具吞掉了取消并返回"假装没事"，结果 Run 正常返回，上层完全不知道发生过取消。
- 取消后写状态（把 Run 改成 cancelled）这种收尾动作，可以用 `asyncio.shield` 保护，避免收尾本身又被取消打断。
- **跨进程取消**：API 和 Worker 不在一个进程里。API 把 `cancel_requested=true` 写进数据库并发一条通知（Redis Pub/Sub 或 PG 的 LISTEN/NOTIFY）；Worker 收到后对本地的 Task 调 `cancel()`；即使通知丢了，Worker 心跳续约时也会读到这个标记（M27 的心跳顺便承担这个职责）。

**3. 截止时间而不是每步超时**

| 做法 | 问题 |
| --- | --- |
| 每步各自 `timeout(30)` | 10 步就可能跑 300 秒，用户设的"最多 1 分钟"根本控制不住 |
| 整个 Run 一个 `timeout_at(deadline)` | 所有步骤共享同一个截止时间，到点不管在哪一步都停下 |

代码第 3 段：Run 只给 5 秒，search 用了 2 秒，进入 run_code 时剩余预算 3.0 秒，到 t=8 时 run_code 收到取消，抛出 `TimeoutError`，Run 记为 failed(timeout)。剩余预算还要**传给下游**：调模型时设成 httpx 的超时，调其他服务时放进请求头（gRPC 的 deadline 就是这么传的），下游发现预算不够可以直接拒绝，不做无用功。

**4. 前端类比**：完全对应 **AbortController**。一个 `signal` 传给 fetch、传给子组件，用户离开页面时 `abort()`，所有在途请求一起取消；`AbortSignal.timeout(5000)` 就是截止时间；`AbortSignal.any([a, b])` 把"用户取消"和"超时"合成一个信号。React 里在 `useEffect` 清理函数里调用 `abort()`，就是"取消后要清理"。区别是 Python 的取消是自动沿 await 链传播的，JS 要手动把 signal 一层层传下去。

**在 YokeAgent 里**：Run 创建时根据租户配置和用户选择算出 `deadline`；Runtime 在 `timeout_at(deadline)` 里执行整个 Agent Loop；每次调模型和工具都传入剩余预算；停止按钮走"写 cancel_requested + 通知 Worker"的路径；工具基类统一处理 `CancelledError`：杀子进程、删临时文件、重新抛出。

**面试这样答：**优先级用 (优先级, 序号, 任务) 入队，序号保证同级先来先得，并用老化或分池防止低优先级饿死，在线和批量任务我分成两个 Worker 池。取消方面，asyncio 的取消会在当前 await 处抛 CancelledError 并沿调用链传播，工具要在 except 里杀掉子进程、清理文件后重新抛出，吞掉取消会让上层误以为成功；跨进程时 API 写取消标记并发通知，Worker 收到后取消本地任务，心跳时也会兜底检查。超时用整个 Run 共享的截止时间，每一步拿剩余预算，并把预算传给下游。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day193_priority_cancel.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 193        # 打开这一天
node study-days/day.js 193 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day193_priority_cancel.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class FakeTimeLoop` |
| 8 | `def __init__()` |
| 11 | `def select()` |
| 16 | `def time()` |
| 19 | `def t()` |
| 23 | `def tool()` |
| 34 | `def agent_run()` |
| 42 | `def main()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 优先级队列 + 取消传播 + 截止时间传播：取消 Run 时正在跑的工具也要收到，子调用只能用剩余时间
import asyncio
import selectors
```

#### 第 2 段 · 原文件第 6～16 行

```python
class FakeTimeLoop(asyncio.SelectorEventLoop):
    """假时钟：没事可做时直接把时间拨到下一个定时器，顺序完全确定"""
    def __init__(self) -> None:
        self.now, sel = 0.0, selectors.DefaultSelector()
        real = sel.select
        def select(timeout=None):
            self.now += timeout or 0
            return real(0)
        sel.select = select
        super().__init__(sel)
    def time(self) -> float: return self.now
```

#### 第 3 段 · 原文件第 19～20 行

```python
def t() -> str:
    return f"t={asyncio.get_running_loop().time():.1f}"
```

#### 第 4 段 · 原文件第 23～31 行

```python
async def tool(name: str, cost: float, swallow: bool = False) -> str:
    try:
        await asyncio.sleep(cost)
        return f"{name} ok"
    except asyncio.CancelledError:
        print(f"  {t()} {name} 收到取消，删除临时文件、关闭子进程")
        if swallow:
            return f"{name} 假装没事"          # 错误示范：吞掉取消，上层以为任务还在正常跑
        raise                                   # 正确：清理完继续往上抛
```

#### 第 5 段 · 原文件第 34～39 行

```python
async def agent_run(deadline: float, swallow: bool = False) -> str:
    async with asyncio.timeout_at(deadline):    # 整个 Run 的截止时间，里面的每一步共享
        await tool("search", 2)
        left = deadline - asyncio.get_running_loop().time()
        print(f"  {t()} 进入 run_code，剩余预算 {left:.1f}s（传给下游当超时）")
        return await tool("run_code", 4, swallow)
```

#### 第 6 段 · 原文件第 42～47 行

```python
async def main() -> None:
    # 1. 优先级：数字越小越先出队；同优先级按提交顺序（seq）
    q: asyncio.PriorityQueue[tuple[int, int, str]] = asyncio.PriorityQueue()
    for seq, (prio, name) in enumerate([(5, "批量摘要-1"), (5, "批量摘要-2"), (1, "用户在线对话"), (3, "定时报表")]):
        q.put_nowait((prio, seq, name))
    print("出队顺序:", [q.get_nowait()[2] for _ in range(q.qsize())])
```

#### 第 7 段 · 原文件第 49～56 行

```python
    loop = asyncio.get_running_loop()
    print("2. 用户点了停止（t=3 取消）：")
    run = asyncio.create_task(agent_run(deadline=100))
    loop.call_at(3, run.cancel)
    try:
        await run
    except asyncio.CancelledError:
        print(f"  {t()} Run 状态 -> cancelled")
```

#### 第 8 段 · 原文件第 58～62 行

```python
    print("3. 截止时间 t=8（Run 从 t=3 开始，只给 5 秒）：")
    try:
        await agent_run(deadline=loop.time() + 5)
    except TimeoutError:
        print(f"  {t()} 超时，Run 状态 -> failed(timeout)，没有等到 run_code 的 4 秒跑完")
```

#### 第 9 段 · 原文件第 64～68 行

```python
    print("4. 工具吞掉取消：")
    run = asyncio.create_task(agent_run(deadline=100, swallow=True))
    loop.call_at(loop.time() + 3, run.cancel)
    result = await run
    print(f"  {t()} 本该被取消的 Run 正常返回了：{result!r}")
```

#### 第 10 段 · 原文件第 71 行

```python
asyncio.run(main(), loop_factory=FakeTimeLoop)
```

### 参考输出（你的程序最后应该打印出这些）

```text
出队顺序: ['用户在线对话', '定时报表', '批量摘要-1', '批量摘要-2']
2. 用户点了停止（t=3 取消）：
  t=2.0 进入 run_code，剩余预算 98.0s（传给下游当超时）
  t=3.0 run_code 收到取消，删除临时文件、关闭子进程
  t=3.0 Run 状态 -> cancelled
3. 截止时间 t=8（Run 从 t=3 开始，只给 5 秒）：
  t=5.0 进入 run_code，剩余预算 3.0s（传给下游当超时）
  t=8.0 run_code 收到取消，删除临时文件、关闭子进程
  t=8.0 超时，Run 状态 -> failed(timeout)，没有等到 run_code 的 4 秒跑完
4. 工具吞掉取消：
  t=10.0 进入 run_code，剩余预算 90.0s（传给下游当超时）
  t=11.0 run_code 收到取消，删除临时文件、关闭子进程
  t=11.0 本该被取消的 Run 正常返回了：'run_code 假装没事'
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，优先级队列的出队顺序？

- A. ['批量摘要-1', '批量摘要-2', '用户在线对话', '定时报表']
- B. ['用户在线对话', '定时报表', '批量摘要-1', '批量摘要-2']
- C. ['用户在线对话', '定时报表', '批量摘要-2', '批量摘要-1']

<details><summary>答案与解析</summary>

**正确答案：B**。数字越小越先出：1 → 3 → 5；两个优先级 5 的按 seq 先后，批量摘要-1 在前。

</details>

### 2. 先作答

# 第 3 段：deadline = t=3 + 5，search 用了 2 秒，进入 run_code 时剩余预算？

- A. 5.0s
- B. 3.0s
- C. 4.0s

<details><summary>答案与解析</summary>

**正确答案：B**。search 在 t=5 结束，截止时间是 t=8，剩 3.0 秒；run_code 需要 4 秒，所以在 t=8 被取消并抛 TimeoutError。

</details>

### 3. 先作答

# 第 4 段：工具吞掉了 CancelledError 并 return，结果？

- A. Run 被正确标记为 cancelled
- B. Run 正常返回 'run_code 假装没事'，上层不知道发生过取消
- C. 程序崩溃

<details><summary>答案与解析</summary>

**正确答案：B**。吞掉取消等于把取消信号截断了，清理之后必须重新 raise。

</details>

### 4. 先作答

用户设"整个任务最多 60 秒"，下面哪种做法能真正保证？

- A. 每个步骤 timeout(60)
- B. 整个 Run 用 timeout_at(开始时间 + 60)，每步传入剩余预算
- C. 每个步骤 timeout(6)

<details><summary>答案与解析</summary>

**正确答案：B**。每步超时会累加；共享截止时间才能控制总时长，每步固定 6 秒又会误杀本来能完成的慢步骤。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. asyncio 的取消是怎么传播的？</summary>

task.cancel() 让任务在当前 await 处抛 CancelledError，沿调用链向上传，每层可在 except / finally 清理；清理后必须重新抛出。

</details>

<details><summary>2. 为什么用截止时间而不是每步超时？</summary>

每步超时会累加，控制不住总时长；整个 Run 共享一个 deadline，每步拿剩余预算并传给下游，到点就停。

</details>

<details><summary>3. 跨进程怎么取消一个正在跑的 Run？</summary>

API 写 cancel_requested 并发通知，Worker 收到后取消本地 Task；通知丢了心跳时也会读到标记兜底。

</details>

## 动手任务

在今天代码基础上：① 把 `tool("run_code")` 改成真正起一个子进程：`asyncio.create_subprocess_exec(sys.executable, "-c", "import time; time.sleep(30)")`，在 `except CancelledError` 里 `proc.kill()` 并 `await proc.wait()`，打印子进程的 `returncode`（注意：真实子进程不能用假时钟，这一步用真实事件循环，只打印 returncode 是否为负数，不打印时间）；② 给 Run 的收尾动作"写 cancelled 状态"加 `asyncio.shield`。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了优先级队列、取消传播和截止时间，写了用户点停止、Run 超时、工具吞掉取消三个场景（粘贴代码和输出）。请你扮演 Agent Runtime 的面试官问我：CancelledError 是怎么传播的、为什么不能吞、子进程怎么清理、跨进程怎么取消、为什么用 deadline 而不是每步 timeout、低优先级任务会不会饿死。每次一个问题，听完回答再追问，不要直接告诉我答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 193 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day192](../Day192/README.md) ｜ [总目录](../INDEX.md) ｜ [Day194 →](../Day194/README.md)
