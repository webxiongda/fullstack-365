# Day 289 · asyncio 与并发闭卷

> 第 42 周 · Python 八股二轮 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-28（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：闭卷答清 asyncio 与并发的 10 道高频题（GIL、线程 / 进程 / 协程选型、事件循环、协程与 Task、gather 与 TaskGroup、取消、超时、Semaphore、阻塞调用、contextvars），并能用代码说明 3 个最容易答错的点

**为什么值得学**：Agent 平台的 Worker、并行工具调用、流式输出全是 asyncio；面试官最爱问"gather 里一个失败了会怎样""async 里调了同步库会怎样"，答错就说明没在生产里写过

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. gather 和 TaskGroup 的区别？
2. async 函数里调用同步阻塞代码会怎样？
3. 取消为什么不能吞 CancelledError？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天怎么用**：先闭卷，每题 30 秒录音，再对照；错的写进错题本，标上第 4 周或第 28 周。运行代码前先写下 3 道题的预测。

**今天代码演示了什么**：Q1 调用协程函数但不 await，函数体根本没执行，只得到一个 coroutine 对象；Q2 async 函数里用 `time.sleep`，三块工作连在一起，心跳插不进来，换成 `await asyncio.sleep(0)` 后交替执行；Q3 gather 里一个任务抛异常，异常传给调用方，但另一个任务**没有被取消**，照样跑完；TaskGroup 会取消其余任务并抛出 ExceptionGroup。

#### 高频题

**Q1. GIL 是什么？对多线程有什么影响？**

**30 秒答：**GIL 是 CPython 的全局解释器锁，同一时刻只有一个线程执行 Python 字节码。所以 CPU 密集的代码多线程不会变快；IO 密集的场景线程在等待 IO 时会释放 GIL，多线程仍然有效。CPU 密集用多进程，或者用释放 GIL 的 C 扩展（numpy）。3.13 起有实验性的无 GIL 构建（free-threaded），3.14 起是官方支持的可选构建，但不是默认。

- 追问：有 GIL 为什么还需要线程锁？→ GIL 只保证单条字节码原子，`count += 1` 是多条字节码，线程切换会丢更新。
- 追问：对照 Node？→ Node 的 JS 也是单线程，CPU 密集要用 worker_threads，思路一样。

**Q2. 线程、进程、协程怎么选？**

**30 秒答：**IO 密集且并发量大（成百上千个 HTTP 请求、模型调用）用协程，一个线程跑成千上万个，切换成本低；要调用只有同步接口的库用线程池；CPU 密集（解析大文件、算 embedding）用进程池。Agent Worker 是典型的 IO 密集，用 asyncio。

- 追问：协程的缺点？→ 一处阻塞全部卡住，整条调用链都要是异步的（传染性）。
- 追问：多进程之间怎么传数据？→ 参数和结果要 pickle 序列化，大对象开销大，可以用共享内存或者只传文件路径。

**Q3. asyncio 的事件循环和 JS 的 Event Loop 有什么异同？**

**30 秒答：**相同：单线程，遇到 IO 挂起，由循环在就绪时恢复；await 相当于 JS 的 await。不同：JS 的循环是运行时自带、一直在跑的，Promise 创建就开始执行；Python 要 asyncio.run 显式启动循环，协程对象不被 await 或包成 Task 就不会执行（今天代码 Q1）。另外 JS 有微任务队列的优先级，asyncio 只有一个就绪队列加定时器堆。

- 追问：asyncio.sleep(0) 有什么用？→ 主动让出一次控制权，让其他就绪任务先跑，类似 JS 里 await 一个已完成的 Promise。
- 追问：同步代码里能调 asyncio.run 吗？→ 能，但已经在事件循环里时不能再调，会报 RuntimeError。

**Q4. 协程、Task、Future 有什么区别？**

**30 秒答：**协程是 async def 函数调用返回的对象，本身不运行；Task 是把协程交给事件循环调度的包装，create_task 之后就开始并发执行；Future 是更底层的"未来的结果"，Task 是 Future 的子类。`await coro` 是顺序执行，`create_task` 才是并发。

- 追问：create_task 之后不保存返回值会怎样？→ 事件循环只持有 Task 的弱引用，可能被垃圾回收，任务中途消失；要存进一个集合，完成后再移除，或者用 TaskGroup。
- 追问：对照 JS？→ JS 的 Promise 一创建就执行，相当于 Python 自动 create_task。

**Q5. gather 和 TaskGroup 有什么区别？**

**30 秒答：**gather 默认在第一个异常时把异常抛给调用方，但其余任务不会被取消，继续在后台跑（今天代码 Q3）；传 return_exceptions=True 则把异常当结果返回。TaskGroup（3.11+）是结构化并发：任一任务失败，其余任务全部取消，等它们都结束后抛出 ExceptionGroup，用 except* 处理。需要"一个失败全部停"用 TaskGroup，需要"尽量多拿结果"用 gather + return_exceptions。

- 追问：并行调 3 个工具，一个失败了 Agent 该怎么办？→ 通常用 return_exceptions=True，把失败的工具结果作为错误信息交给模型决定下一步，不要整个 Run 失败。
- 追问：对照 JS？→ gather 像 Promise.all（但 JS 也不会取消其余的），return_exceptions 像 Promise.allSettled。

**Q6. asyncio 的取消是怎么工作的？**

**30 秒答：**task.cancel() 会在任务下一个 await 点抛出 CancelledError，是协作式的：任务正在跑同步代码时取消不了。CancelledError 继承自 BaseException，捕获后做完清理必须重新 raise，吞掉它会让取消失效、TaskGroup 和超时都出问题。需要保护某段操作不被取消用 asyncio.shield。

- 追问：取消时怎么保证资源释放？→ 用 try/finally 或 async with，关闭连接、释放租约、写"已取消"状态。
- 追问：用户在前端点"停止"，后端怎么传递？→ 取消信号沿调用链传播：Run 的 Task 被 cancel，正在 await 的模型请求也被取消，httpx 会关闭连接（第 28 周）。

**Q7. 超时怎么做？wait_for 和 asyncio.timeout 有什么区别？**

**30 秒答：**3.11 起推荐 `async with asyncio.timeout(10):`，可以包住一段代码，超时后取消里面的任务并抛 TimeoutError；wait_for 包一个协程，效果类似。关键是给每一层都设超时：单次模型调用、单个工具、整个 Run 的截止时间，内层的超时要比外层短。

- 追问：超时之后重试要注意什么？→ 指数退避加抖动，限制总次数；有副作用的操作要带幂等键。
- 追问：httpx 的超时和 asyncio 超时用哪个？→ 两个都要：httpx 的 connect / read 超时控制单次请求，asyncio.timeout 控制整段业务逻辑。

**Q8. 怎么限制并发数？**

**30 秒答：**用 asyncio.Semaphore：`async with sem:` 包住真正的请求，同时最多 N 个；或者用固定数量的 Worker 从 asyncio.Queue 取任务。Semaphore 限制的是"同时进行的数量"，不是"每秒多少个"，后者要用令牌桶。

- 追问：Semaphore 和令牌桶的区别？→ 前者控制并发，后者控制速率；模型 API 的 RPM 限额要用令牌桶，连接数上限用 Semaphore，通常两个一起用。
- 追问：对照 JS？→ 像 p-limit。

**Q9. 在 async 函数里调用了同步阻塞的代码会怎样？怎么处理？**

**30 秒答：**整个事件循环被卡住，所有其他协程都停下来等（今天代码 Q2）。常见的有 time.sleep、requests、同步数据库驱动、大 JSON 解析。处理：换异步库（httpx、asyncpg）；没有异步版本的用 `await asyncio.to_thread(fn)` 放进线程池；CPU 密集的用 run_in_executor 配进程池。

- 追问：怎么发现哪里阻塞了？→ 开 asyncio 的 debug 模式，超过 100ms 的回调会打印警告；线上看事件循环延迟指标。
- 追问：FastAPI 里写 def 和 async def 有什么区别？→ def 路由会被放进线程池执行，async def 直接在事件循环里跑，所以 async def 里不能有阻塞调用（第 290 天）。

**Q10. 异步代码里怎么传递 trace_id 这类请求级上下文？**

**30 秒答：**用 contextvars.ContextVar。每个 Task 创建时会拷贝当前上下文，所以在请求入口 set 的值，在这个请求派生出的所有协程里都能 get 到，不同请求之间互不影响。全局变量和 threading.local 在协程里都不行，因为一个线程上跑着很多请求。

- 追问：对照 Node？→ AsyncLocalStorage。
- 追问：OpenTelemetry 怎么传 Span？→ 也是基于 contextvars，所以跨 create_task 能自动带上父 Span；跨进程、跨队列要手动注入 traceparent。

**前端类比**：gather 是不会取消其余任务的 Promise.all，TaskGroup 像 AbortController 连着一组 fetch，一个失败全部 abort；time.sleep 就像在浏览器主线程里写了一个死循环。

**面试这样答：**（以"Agent 并行调用多个工具怎么写"为例）工具调用是 IO 密集，我用 asyncio。每个工具调用包成 Task 并发执行，外面用 Semaphore 限制同时调用数，每个调用用 asyncio.timeout 设超时。并行工具一个失败不应该让整个 Run 失败，所以用 gather 加 return_exceptions，把错误当成结果交给模型；如果是"必须全部成功"的场景就用 TaskGroup，一个失败自动取消其余的。要注意 gather 默认不会取消其余任务，CancelledError 捕获后必须重新抛出，工具里不能有同步阻塞调用，没有异步版本的库用 to_thread。trace_id 用 contextvars 传。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day289_async_closed_book.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 289        # 打开这一天
node study-days/day.js 289 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day289_async_closed_book.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `def send_email()` |
| 12 | `def heartbeat()` |
| 18 | `def blocking_job()` |
| 24 | `def polite_job()` |
| 30 | `def fail_fast()` |
| 35 | `def slow_job()` |
| 44 | `def main()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 闭卷自测：asyncio 最容易答错的 3 个点，先自己写下答案再运行对照
import asyncio
import time
```

#### 第 2 段 · 原文件第 5 行

```python
events: list[str] = []
```

#### 第 3 段 · 原文件第 8～9 行

```python
async def send_email(to: str) -> None:
    events.append(f"发邮件给 {to}")
```

#### 第 4 段 · 原文件第 12～15 行

```python
async def heartbeat() -> None:
    for i in range(3):
        events.append(f"心跳{i}")
        await asyncio.sleep(0)           # 让出控制权，给别的协程机会
```

#### 第 5 段 · 原文件第 18～21 行

```python
async def blocking_job() -> None:
    for i in range(3):
        time.sleep(0.01)                 # 同步阻塞：整个事件循环停住，心跳插不进来
        events.append(f"块{i}")
```

#### 第 6 段 · 原文件第 24～27 行

```python
async def polite_job() -> None:
    for i in range(3):
        events.append(f"块{i}")
        await asyncio.sleep(0)           # 有 await 才是让出点
```

#### 第 7 段 · 原文件第 30～32 行

```python
async def fail_fast() -> None:
    await asyncio.sleep(0.01)
    raise ValueError("工具调用失败")
```

#### 第 8 段 · 原文件第 35～41 行

```python
async def slow_job() -> None:
    try:
        await asyncio.sleep(0.05)
        events.append("慢任务照样跑完了")
    except asyncio.CancelledError:
        events.append("慢任务被取消")
        raise
```

#### 第 9 段 · 原文件第 44～48 行

```python
async def main() -> None:
    # Q1 调用协程函数但不 await
    coro = send_email("a@yoke.dev")
    print("Q1 send_email(...) 不 await，邮件发了吗？", events or "没发，只得到一个", type(coro).__name__, "对象")
    coro.close()                         # 演示用：关掉它，避免 never awaited 警告
```

#### 第 10 段 · 原文件第 50～56 行

```python
    # Q2 async 函数里用 time.sleep
    events.clear()
    await asyncio.gather(heartbeat(), blocking_job())
    print("Q2 time.sleep 版本顺序:", events)
    events.clear()
    await asyncio.gather(heartbeat(), polite_job())
    print("   await 让出版本顺序:", events)
```

#### 第 11 段 · 原文件第 58～73 行

```python
    # Q3 gather 里一个任务抛异常，另一个会怎样？
    events.clear()
    try:
        await asyncio.gather(fail_fast(), slow_job())
    except ValueError as e:
        print("Q3 gather 抛出:", e)
    await asyncio.sleep(0.1)
    print("   gather 抛异常之后:", events, "（兄弟任务没有被取消）")
    events.clear()
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(fail_fast())
            tg.create_task(slow_job())
    except* ValueError as eg:
        print("   TaskGroup 抛出:", type(eg).__name__, [str(e) for e in eg.exceptions])
    print("   TaskGroup 之后:", events, "（其余任务自动取消）")
```

#### 第 12 段 · 原文件第 76 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
Q1 send_email(...) 不 await，邮件发了吗？ 没发，只得到一个 coroutine 对象
Q2 time.sleep 版本顺序: ['心跳0', '块0', '块1', '块2', '心跳1', '心跳2']
   await 让出版本顺序: ['心跳0', '块0', '心跳1', '块1', '心跳2', '块2']
Q3 gather 抛出: 工具调用失败
   gather 抛异常之后: ['慢任务照样跑完了'] （兄弟任务没有被取消）
   TaskGroup 抛出: ExceptionGroup ['工具调用失败']
   TaskGroup 之后: ['慢任务被取消'] （其余任务自动取消）
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，send_email("a@yoke.dev") 不 await，events 里有"发邮件"吗？

- A. 有，协程创建时就执行了
- B. 没有，只得到一个 coroutine 对象
- C. 会抛出 RuntimeError

<details><summary>答案与解析</summary>

**正确答案：B**。协程函数调用不执行函数体，要 await 或 create_task。这点和 JS 的 Promise 不同。

</details>

### 2. 先作答

# 今天代码里 gather(fail_fast(), slow_job()) 抛异常后，slow_job 怎样了？

- A. 被自动取消
- B. 照样跑完了
- C. 抛出 CancelledError 给调用方

<details><summary>答案与解析</summary>

**正确答案：B**。gather 不会取消其余任务；TaskGroup 才会，输出"慢任务被取消"。

</details>

### 3. 看代码，猜输出

```python
async def handler():
    try:
        await asyncio.sleep(10)
    except asyncio.CancelledError:
        log("cancelled")
# 这段代码的问题？
```

- A. 没有问题
- B. 捕获后没有重新 raise，取消被吞掉，超时和 TaskGroup 都会失效
- C. CancelledError 不能被捕获

<details><summary>答案与解析</summary>

**正确答案：B**。清理完必须 raise，让取消继续传播。

</details>

### 4. 先作答

要求"同时最多 5 个模型请求，并且每分钟不超过 60 次"，需要？

- A. 只用 Semaphore(5)
- B. Semaphore(5) 控制并发 + 令牌桶控制速率
- C. 只用 asyncio.timeout

<details><summary>答案与解析</summary>

**正确答案：B**。Semaphore 管同时多少个，令牌桶管每秒多少个。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. gather 和 TaskGroup 的区别？</summary>

gather 第一个异常抛给调用方但不取消其余任务，return_exceptions=True 把异常当结果；TaskGroup 一个失败取消其余，结束后抛 ExceptionGroup。

</details>

<details><summary>2. async 函数里调用同步阻塞代码会怎样？</summary>

整个事件循环卡住，所有协程都等；换异步库，或用 asyncio.to_thread / 进程池。

</details>

<details><summary>3. 取消为什么不能吞 CancelledError？</summary>

取消是协作式的，靠 CancelledError 沿调用链传播；吞掉后任务继续跑，超时和 TaskGroup 都失效。清理后要重新 raise。

</details>

## 动手任务

20 分钟闭卷：① 不看资料写出 10 道题的关键词并自评打分；② 运行代码前写下 3 道题的预测；③ 改代码：把 Q3 的 gather 改成 `return_exceptions=True`，预测并验证返回值；④ 低于 2 分的题写进错题本。交付：评分表、修改后的输出、错题本更新。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI Agent 平台公司的 Python 后端面试官，对我做 asyncio 与并发的闭卷快问快答。范围：GIL 与 free-threaded、线程 / 进程 / 协程选型、事件循环和 JS 的对比、协程 / Task / Future、gather 与 TaskGroup、取消与 CancelledError、超时、Semaphore 与令牌桶、阻塞调用、contextvars。规则：一次一题，30 秒内回答，答完追问一层（尽量结合"Agent 并行调用工具"的场景）；我答错时只给提示让我再答，不直接给答案；最后出一道"看代码说输出"的题，再给总分和错题列表。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 289 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day288](../Day288/README.md) ｜ [总目录](../INDEX.md) ｜ [Day290 →](../Day290/README.md)
