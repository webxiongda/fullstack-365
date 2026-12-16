# Day 205 · asyncio 事件循环：对照 JS Event Loop

> 第 30 周 · 并发与 asyncio ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-13（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能对照 JS Event Loop 讲清 asyncio 事件循环怎么调度协程，并准确预测 await、create_task、call_soon 的执行顺序

**为什么值得学**：asyncio 是 FastAPI 和 Agent Runtime 的地基，"Python 协程和 JS async 有什么区别"是前端转后端必被追问的题；不懂调度就会写出卡住整个服务的代码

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
- `node study-days/day.js 205`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 205 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 205 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 205 天：asyncio 事件循环：对照 JS Event Loop」，阶段目标：能对照 JS Event Loop 讲清 asyncio 事件循环怎么调度协程，并准确预测 await、create_task、call_soon 的执行顺序。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Python 协程和 JS async 函数最大的区别？
2. 事件循环一轮做什么？
3. 协程里不得不调用同步阻塞函数怎么办？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 事件循环 event loop | 一个死循环：取出准备好的任务执行，遇到 await 就切到别的任务，和 Node 的事件循环是同一个思路 |
| 协程 coroutine | `async def` 函数调用后返回的对象，**此时一行都没执行**，要被 await 或包成 Task 才会运行 |
| Task | 被事件循环调度的协程，`asyncio.create_task(coro)` 创建，对照"已经开始跑的 Promise" |
| await | 等待一个可等待对象；等的过程中把控制权还给事件循环 |
| 就绪队列 | 循环里"下一轮要执行的回调"列表，`call_soon` 往里加，先进先出 |
| 定时器 | `call_later(秒, fn)` 到点后放进就绪队列，对照 setTimeout |

**结论**：asyncio 和 Node 一样是**单线程 + 事件循环 + 协作式切换**：只有在 `await` 处才会切换，所以任何一个协程里写了阻塞代码，整个循环都会停摆。最大的不同是：**JS 调用 async 函数会立刻同步执行到第一个 await；Python 调用 async 函数只得到一个协程对象，什么都不执行**。

**1. 和 JS 对照**

|  | JavaScript | Python asyncio |
| --- | --- | --- |
| 调用 async 函数 | 立刻执行到第一个 await，返回 Promise | 返回协程对象，**函数体不执行** |
| 让它开始跑 | 调用即开始 | `await coro`（当场执行）或 `create_task(coro)`（排队执行） |
| 事件循环 | Node / 浏览器自带，一直存在 | `asyncio.run(main())` 创建，跑完 main 就关闭 |
| 队列 | 微任务（Promise）优先于宏任务（setTimeout） | 就绪队列 FIFO + 定时器堆 + IO 多路复用，没有微任务优先级 |
| 让出一次 | `await Promise.resolve()` | `await asyncio.sleep(0)` |
| 定时 | `setTimeout(fn, 10)` | `loop.call_later(0.01, fn)` 或 `await asyncio.sleep(0.01)` |
| 忘了 await | Promise 照样在跑，只是没人接结果 | 协程根本没运行，退出时报 `RuntimeWarning: coroutine ... was never awaited` |

同一段代码两边输出不同（都是实际运行结果）：

```
# Python：输出 A B C                // JS：输出 B A C
async def f():                      async function f() { console.log("B") }
    print("B")                      const c = f()      // 这里已经打印 B
async def main():                   console.log("A")
    c = f()        # 只拿到协程     await c
    print("A")                      console.log("C")
    await c        # 这时才打印 B
    print("C")
```

**2. 事件循环每一轮做什么**（简化版，记住这 3 步就够了）

1. 把就绪队列里**当前已有的**回调按顺序全部执行一遍（Task 的每一步也是一个回调）。
2. 算出离最近一个定时器还有多久，用 select / epoll / kqueue 等 IO 事件，最多等这么久。
3. 把到点的定时器和 IO 就绪的回调放进就绪队列，回到第 1 步。

对照示例第 3 段：`call_soon` 的回调在"下一轮"就跑；两个 `call_later` 按到期时间先后执行，和注册顺序无关；当前协程的同步代码永远先跑完。`create_task` 内部也是用 call_soon 安排第一步，所以先 call_soon 的回调先执行，再轮到新 Task（周测里有这道题）。

**3. await 协程 vs create_task**

- `await coro`：在当前 Task 里**直接执行**这个协程，像调用普通函数，不会并发。
- `create_task(coro)`：交给事件循环排队，**当前协程下次 await 让出时**它才开始。示例第 2 段：创建后打印"还没开始"，`sleep(0)` 让出一次后 B 才执行到第一个 await。
- 想并发就要先 create_task（或用 gather），第 206 天详细讲。

**4. 最致命的错：在协程里阻塞**

- `time.sleep`、`requests.get`、同步数据库驱动、大循环计算都会**占住唯一的线程**，期间所有协程都停摆。示例第 5 段：ticker 只需等 10ms，但 `time.sleep(0.05)` 期间它完全没机会运行。
- 在 FastAPI 里这意味着：一个请求里写了 `time.sleep(5)`，这 5 秒内所有用户的请求都卡住。
- 解决：换异步库（httpx、asyncpg、aiosqlite），或者 `await asyncio.to_thread(同步函数, 参数)`。调试时可以开 `asyncio.run(main(), debug=True)`，执行超过 100ms 的回调会被记录成警告。

**5. 其他要知道的**：一个线程同一时刻只能有一个运行中的事件循环，已经在循环里（比如 Jupyter、FastAPI 的处理函数）就不能再调 `asyncio.run`，直接 await；`uvloop` 是基于 libuv（Node 用的同一个库）的高性能事件循环实现，uvicorn 装了它会自动使用。

**在 YokeAgent 里**：Agent Runtime 在一个事件循环里同时跑很多个 Run，每个 Run 在等模型、等工具时让出；所以工具实现里禁止同步阻塞调用，code review 的必查项。

**面试这样答：**asyncio 和 Node 一样是单线程事件循环加协作式调度，只有在 await 处让出控制权。区别是 JS 调用 async 函数会立刻执行到第一个 await，而 Python 调用 async 函数只返回协程对象，必须 await 或者用 create_task 交给事件循环才会运行。事件循环每轮先执行就绪队列里的回调，再根据最近的定时器去等待 IO 事件，然后把就绪的回调放回队列。因为是单线程，协程里任何阻塞调用都会卡住所有任务，所以要用异步库，或者用 to_thread 把同步调用放到线程池。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day23_event_loop.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 205        # 打开这一天
node study-days/day.js 205 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day23_event_loop.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `def greet()` |
| 13 | `def main()` |
| 41 | `def wait()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
"""asyncio 事件循环：对照 JS Event Loop 看执行顺序。"""
import asyncio
import time
```

#### 第 2 段 · 原文件第 6～10 行

```python
async def greet(name: str) -> str:
    print(f"   {name}: 函数体开始执行")
    await asyncio.sleep(0)  # 主动让出控制权，对照 await Promise.resolve()
    print(f"   {name}: await 之后继续")
    return f"hi {name}"
```

#### 第 3 段 · 原文件第 13～14 行

```python
async def main() -> None:
    loop = asyncio.get_running_loop()
```

#### 第 4 段 · 原文件第 16～20 行

```python
    # 1. 调用 async 函数只得到协程对象，函数体一行都没执行（JS 会同步执行到第一个 await）
    print("1. 调用 greet() 不会执行")
    coro = greet("A")
    print("   拿到:", type(coro).__name__)
    print("   await 之后才执行:", await coro)
```

#### 第 5 段 · 原文件第 22～28 行

```python
    # 2. create_task 把协程排进循环，当前协程让出时才轮到它
    print("2. create_task")
    task = asyncio.create_task(greet("B"))
    print("   任务已创建，还没开始")
    await asyncio.sleep(0)
    print("   主协程让出一次后，B 跑到了第一个 await")
    print("   结果:", await task)
```

#### 第 6 段 · 原文件第 30～36 行

```python
    # 3. call_soon / call_later 对照 queueMicrotask / setTimeout
    print("3. 回调顺序")
    loop.call_later(0.02, print, "   call_later 20ms")
    loop.call_later(0.01, print, "   call_later 10ms")
    loop.call_soon(print, "   call_soon（下一轮就跑）")
    print("   同步代码先跑完")
    await asyncio.sleep(0.05)
```

#### 第 7 段 · 原文件第 38～39 行

```python
    # 4. 并发等待：两个 sleep 是同时等的
    print("4. 两个协程同时等待")
```

#### 第 8 段 · 原文件第 41～44 行

```python
    async def wait(name: str, sec: float) -> str:
        await asyncio.sleep(sec)
        print(f"   {name} 醒了")
        return name
```

#### 第 9 段 · 原文件第 46～48 行

```python
    start = time.perf_counter()
    print("   结果:", await asyncio.gather(wait("慢", 0.2), wait("快", 0.1)))
    print("   总耗时接近 0.2 秒而不是 0.3 秒:", time.perf_counter() - start < 0.28)
```

#### 第 10 段 · 原文件第 50～55 行

```python
    # 5. 在协程里写 time.sleep 会卡住整个循环，别的协程全部停摆
    print("5. 阻塞调用")
    ticker = asyncio.create_task(wait("ticker", 0.01))
    time.sleep(0.05)  # 错误示范：阻塞 50ms，ticker 到点了也跑不了
    print("   time.sleep 结束时 ticker 完成了吗:", ticker.done())
    await ticker
```

#### 第 11 段 · 原文件第 58 行

```python
asyncio.run(main())  # 创建事件循环、跑完 main、关闭循环，对照 Node 进程自带的循环
```

### 参考输出（你的程序最后应该打印出这些）

```text
1. 调用 greet() 不会执行
   拿到: coroutine
   A: 函数体开始执行
   A: await 之后继续
   await 之后才执行: hi A
2. create_task
   任务已创建，还没开始
   B: 函数体开始执行
   主协程让出一次后，B 跑到了第一个 await
   B: await 之后继续
   结果: hi B
3. 回调顺序
   同步代码先跑完
   call_soon（下一轮就跑）
   call_later 10ms
   call_later 20ms
4. 两个协程同时等待
   快 醒了
   慢 醒了
   结果: ['慢', '快']
   总耗时接近 0.2 秒而不是 0.3 秒: True
5. 阻塞调用
   time.sleep 结束时 ticker 完成了吗: False
   ticker 醒了
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
async def f():
    print("B")

async def main():
    c = f()
    print("A")
    await c
    print("C")

asyncio.run(main())
```

- A. B A C
- B. A B C
- C. A C B

<details><summary>答案与解析</summary>

**正确答案：B**。Python 调用 async 函数只得到协程对象，await 时才执行。同样的 JS 代码输出 B A C。

</details>

### 2. 看代码，猜输出

```python
async def t(): print("task")

async def main():
    asyncio.get_running_loop().call_soon(print, "soon")
    asyncio.create_task(t())
    print("sync")
    await asyncio.sleep(0)

asyncio.run(main())
```

- A. sync soon task
- B. sync task soon
- C. soon task sync

<details><summary>答案与解析</summary>

**正确答案：A**。同步代码先跑完；create_task 内部也是 call_soon 排队，FIFO，所以先注册的 soon 先执行。实际运行输出就是 sync、soon、task。

</details>

### 3. 先作答

协程里写 time.sleep(2)，同一事件循环里的其他协程会怎样？

- A. 照常运行
- B. 全部停 2 秒
- C. 自动切到线程池

<details><summary>答案与解析</summary>

**正确答案：B**。单线程事件循环，阻塞调用占住了唯一的线程。要用 await asyncio.sleep 或 to_thread。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Python 协程和 JS async 函数最大的区别？</summary>

JS 调用即执行到第一个 await；Python 调用只返回协程对象，要 await 或 create_task 才会运行。

</details>

<details><summary>2. 事件循环一轮做什么？</summary>

执行就绪队列里的回调 → 按最近的定时器等待 IO → 把到点的定时器和就绪的 IO 回调放回队列。

</details>

<details><summary>3. 协程里不得不调用同步阻塞函数怎么办？</summary>

await asyncio.to_thread(fn, 参数) 放到线程池；CPU 重活用 run_in_executor 配进程池。

</details>

## 动手任务

写 `day23.py`，**先在纸上预测输出再运行**：① 用 `call_soon`、`call_later(0.01)`、`create_task`、普通 print 混合 4 种调度，打印顺序；② 写两个协程，一个每 0.05 秒打印一次心跳、共 3 次，另一个分别用 `time.sleep(0.2)` 和 `await asyncio.to_thread(time.sleep, 0.2)`，观察心跳是否被卡住。交付：预测 vs 实际输出的对比。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天对照 JS Event Loop 学了 asyncio 事件循环。请你出 3 道"预测输出顺序"的题（混合 create_task、call_soon、call_later、await asyncio.sleep(0)），难度递增，一次一道。我回答后你告诉我对错，并让我用"就绪队列 / 定时器"的语言解释原因；我解释不清时给提示，不要直接讲答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 205 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day204](../Day204/README.md) ｜ [总目录](../INDEX.md) ｜ [Day206 →](../Day206/README.md)
