# Day 206 · async / await、Task 与 gather

> 第 30 周 · 并发与 asyncio ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-14（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 create_task 和 gather 让多个协程并发执行，分清 gather / return_exceptions / as_completed 的结果和异常行为

**为什么值得学**：Agent 一步里经常要并行调用多个工具、并行检索多个知识库；"Python 里怎么实现 Promise.all / allSettled"是前端转 Python 的高频追问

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
- `node study-days/day.js 206`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 206 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 206 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 206 天：async / await、Task 与 gather」，阶段目标：会用 create_task 和 gather 让多个协程并发执行，分清 gather / return_exceptions / as_completed 的结果和异常行为。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Promise.all / allSettled 在 asyncio 里怎么写？
2. gather 一个任务失败，其他任务会被取消吗？
3. 为什么 create_task 的返回值要保存？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 并发 concurrency | 多个任务交替推进，总耗时接近最慢的那个；单线程也能做到 |
| gather | 同时等待多个协程 / Task，按传入顺序返回结果，对照 Promise.all |
| return_exceptions | gather 的参数，为 True 时异常当作结果返回，对照 Promise.allSettled |
| as_completed | 按完成先后逐个拿结果，谁先完成先处理谁 |
| Future | "将来会有结果"的占位对象，Task 是它的子类，平时很少直接用 |
| 强引用 | 变量或容器指向对象；事件循环对 Task 只保存弱引用，没人引用的 Task 可能被垃圾回收 |

**结论**：**想并发，就要让多个任务同时处在"已开始"状态**——要么先 `create_task` 再 await，要么交给 `gather`。连续写 `await a(); await b()` 是顺序执行，总时间相加。

**1. 顺序 vs 并发**（示例第 1、2 段）

```
# 顺序：约 0.1 + 0.1 秒            // JS 等价写法
a = await call_tool("search", 0.1)   const a = await callTool("search")
b = await call_tool("db", 0.1)       const b = await callTool("db")

# 并发：约 0.12 秒（最慢那个）
t1 = asyncio.create_task(call_tool("search", 0.1))   // const p1 = callTool("search")
t2 = asyncio.create_task(call_tool("db", 0.12))      // const p2 = callTool("db")
r1, r2 = await t1, await t2                          // const [r1, r2] = [await p1, await p2]
```

JS 里调用 async 函数就已经开始执行，所以"先拿 Promise 再 await"自然就是并发；Python 的协程不会自己开始，必须 create_task，这是最容易写错的地方。

**2. 和 Promise 组合方法对照**

| 需求 | JavaScript | asyncio | 异常时 |
| --- | --- | --- | --- |
| 全部完成，按顺序要结果 | `Promise.all` | `gather(*coros)` | 第一个异常立刻抛给你，**其他任务继续跑，不会被取消** |
| 全部完成，失败也要结果 | `Promise.allSettled` | `gather(..., return_exceptions=True)` | 异常对象出现在结果列表里 |
| 谁先完成先处理 | 循环里 `Promise.race` | `for f in as_completed(aws): await f` | 在 await f 处抛出 |
| 只要第一个结果 | `Promise.race` | `asyncio.wait(tasks, return_when=FIRST_COMPLETED)` | 剩下的要自己 cancel |
| 一个失败全部取消 | 需要手写 AbortController | `asyncio.TaskGroup`（第 207 天） | 其他任务被取消，抛 ExceptionGroup |

- **结果顺序 = 传参顺序**：示例第 3 段完成顺序是 fast、mid、slow，但 gather 返回 `['slow:ok', 'fast:ok', 'mid:ok']`。
- **gather 抛异常后其他任务还在跑**：示例第 4 段 bad 先失败，gather 抛出 `bad 挂了`，之后仍然看到"完成 ok"。如果这些任务有副作用（写库、扣费），要么用 TaskGroup，要么自己 cancel。
- gather 本身被取消时，会把还没完成的子任务一起取消。

**3. Task 的生命周期**

- `task.done()`、`task.result()`、`task.exception()`、`task.cancel()`：JS 的 Promise 拿不到状态，Task 可以。
- **一定要保存 Task 的引用**：事件循环只保存弱引用，像 `asyncio.create_task(send_log())` 这样"发出去不管"，任务可能执行到一半被垃圾回收（官方文档明确提醒）。后台任务放进一个 set，完成时用 `add_done_callback(tasks.discard)` 移除。
- Task 里的异常如果从来没人取，退出时会打印 `Task exception was never retrieved`，相当于 JS 的 unhandled rejection。

```
background: set[asyncio.Task[None]] = set()

def fire_and_forget(coro) -> None:
    task = asyncio.create_task(coro)
    background.add(task)                       # 保住强引用
    task.add_done_callback(background.discard) # 完成后移除
```

**4. 并发不等于越多越好**：一次 gather 1000 个大模型请求会被上游限流（429）、打满连接池。限制并发上限用 Semaphore，第 208 天讲。

**在 YokeAgent 里**：模型一次返回多个工具调用时，用 gather 并行执行，结果按 tool_call 的顺序回填给模型（gather 保证顺序正好需要）；单个工具失败不能让整步失败，所以用 `return_exceptions=True`，把错误作为工具结果回传给模型。

**面试这样答：**协程本身不会自动开始，要并发就得先用 create_task 把它们交给事件循环，或者直接用 gather。gather 相当于 Promise.all，结果按传入顺序返回；默认遇到第一个异常就抛出，但其他任务不会被取消，加上 return_exceptions=True 就是 allSettled 的效果。需要按完成顺序处理用 as_completed，需要"一个失败全部取消"用 TaskGroup。另外 create_task 返回的 Task 要保存引用，因为事件循环只持有弱引用。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day24_gather.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 206        # 打开这一天
node study-days/day.js 206 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day24_gather.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `def call_tool()` |
| 14 | `def main()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
"""async / await、Task 与 gather：对照 Promise.all / Promise.allSettled。"""
import asyncio
import time
```

#### 第 2 段 · 原文件第 6～11 行

```python
async def call_tool(name: str, sec: float, fail: bool = False) -> str:
    await asyncio.sleep(sec)  # 模拟调用外部工具
    if fail:
        raise RuntimeError(f"{name} 挂了")
    print(f"  完成 {name}")
    return f"{name}:ok"
```

#### 第 3 段 · 原文件第 14～19 行

```python
async def main() -> None:
    # 1. 顺序 await：一个等完再开始下一个，总时间相加（对照 for 循环里逐个 await）
    start = time.perf_counter()
    a = await call_tool("search", 0.1)
    b = await call_tool("db", 0.1)
    print("顺序:", [a, b], "超过 0.18 秒:", time.perf_counter() - start > 0.18)
```

#### 第 4 段 · 原文件第 21～25 行

```python
    # 2. 先 create_task 再 await：两个任务同时跑
    start = time.perf_counter()
    t1 = asyncio.create_task(call_tool("search", 0.1))
    t2 = asyncio.create_task(call_tool("db", 0.12))
    print("并发:", [await t1, await t2], "小于 0.2 秒:", time.perf_counter() - start < 0.2)
```

#### 第 5 段 · 原文件第 27～28 行

```python
    # 3. gather：结果顺序 = 传参顺序，不是完成顺序（同 Promise.all）
    print("gather:", await asyncio.gather(call_tool("slow", 0.3), call_tool("fast", 0.1), call_tool("mid", 0.2)))
```

#### 第 6 段 · 原文件第 30～35 行

```python
    # 4. 有一个失败：默认把第一个异常抛给你，但其他任务不会被取消（和 Promise.all 一样不会停）
    try:
        await asyncio.gather(call_tool("ok", 0.2), call_tool("bad", 0.1, fail=True))
    except RuntimeError as e:
        print("gather 抛出:", e)
    await asyncio.sleep(0.15)  # 等一下，会看到 ok 仍然完成了
```

#### 第 7 段 · 原文件第 37～41 行

```python
    # 5. return_exceptions=True：异常当结果返回（对照 Promise.allSettled）
    results = await asyncio.gather(
        call_tool("a", 0.1), call_tool("b", 0.05, fail=True), return_exceptions=True
    )
    print("allSettled 风格:", [r if isinstance(r, str) else f"错误({r})" for r in results])
```

#### 第 8 段 · 原文件第 43～47 行

```python
    # 6. as_completed：谁先完成先处理谁（对照 Promise.race 循环）
    done_order = []
    for fut in asyncio.as_completed([call_tool("x", 0.2), call_tool("y", 0.1)]):
        done_order.append(await fut)
    print("完成顺序:", done_order)
```

#### 第 9 段 · 原文件第 49～53 行

```python
    # 7. Task 对象：可以查状态、取结果、取消（对照 Promise 拿不到状态）
    task = asyncio.create_task(call_tool("bg", 0.05))
    print("Task 状态:", task.done())
    await task
    print("Task 状态:", task.done(), task.result())
```

#### 第 10 段 · 原文件第 56 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
  完成 search
  完成 db
顺序: ['search:ok', 'db:ok'] 超过 0.18 秒: True
  完成 search
  完成 db
并发: ['search:ok', 'db:ok'] 小于 0.2 秒: True
  完成 fast
  完成 mid
  完成 slow
gather: ['slow:ok', 'fast:ok', 'mid:ok']
gather 抛出: bad 挂了
  完成 ok
  完成 a
allSettled 风格: ['a:ok', '错误(b 挂了)']
  完成 y
  完成 x
完成顺序: ['y:ok', 'x:ok']
Task 状态: False
  完成 bg
Task 状态: True bg:ok
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
async def f(n, s):
    await asyncio.sleep(s)
    return n

print(await asyncio.gather(f(1, .2), f(2, .1)))
```

- A. [2, 1]
- B. [1, 2]
- C. 顺序不确定

<details><summary>答案与解析</summary>

**正确答案：B**。gather 的结果顺序等于传参顺序，和谁先完成无关，同 Promise.all。

</details>

### 2. 看代码，猜输出

```python
a = await tool_a()  # 0.1 秒
b = await tool_b()  # 0.1 秒
c = await tool_c()  # 0.1 秒
# 总耗时约？
```

- A. 0.1 秒
- B. 0.3 秒
- C. 取决于 CPU 核数

<details><summary>答案与解析</summary>

**正确答案：B**。连续 await 是顺序执行。要并发用 gather(tool_a(), tool_b(), tool_c())，约 0.1 秒。

</details>

### 3. 看代码，猜输出

```python
await asyncio.gather(ok_task(), bad_task())
# bad_task 先抛异常，ok_task 会怎样？
```

- A. 被自动取消
- B. 继续运行直到完成
- C. 一起抛异常

<details><summary>答案与解析</summary>

**正确答案：B**。示例第 4 段实际输出：gather 抛出 "bad 挂了" 之后仍然打印了"完成 ok"。要联动取消用 TaskGroup。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Promise.all / allSettled 在 asyncio 里怎么写？</summary>

gather(*coros) 对应 all，结果按传参顺序；gather(..., return_exceptions=True) 对应 allSettled。

</details>

<details><summary>2. gather 一个任务失败，其他任务会被取消吗？</summary>

不会，异常立刻抛给调用方，其他任务继续跑；要联动取消用 TaskGroup 或手动 cancel。

</details>

<details><summary>3. 为什么 create_task 的返回值要保存？</summary>

事件循环只持有 Task 的弱引用，没人引用的后台任务可能被垃圾回收。

</details>

## 动手任务

写 `day24.py`：模拟一次 Agent 步骤里的 3 个工具调用（search 0.3 秒、db 0.1 秒、weather 0.2 秒且会抛异常）。分别用 ① 顺序 await ② gather ③ gather + return_exceptions ④ as_completed 实现，打印每种写法的结果列表和"是否小于 0.35 秒"。交付：代码 + 输出，并用一句话写出哪种最适合"把工具结果按顺序回填给模型"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 asyncio 的 create_task、gather 和 as_completed。我会把一段 Promise.all / Promise.allSettled / Promise.race 的 JS 代码翻译成 Python，请你检查：是不是真的并发了、异常行为和 JS 是否一致、有没有忘记保存 Task 引用。只指出问题和原因，并追问我"如果其中一个任务卡住了怎么办"，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 206 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day205](../Day205/README.md) ｜ [总目录](../INDEX.md) ｜ [Day207 →](../Day207/README.md)
