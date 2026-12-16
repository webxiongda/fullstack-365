# Day 207 · 超时、取消与 TaskGroup

> 第 30 周 · 并发与 asyncio ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-15（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会给协程加超时、手动取消任务并在 finally 里释放资源，用 TaskGroup 实现"一个失败全部取消"

**为什么值得学**：Agent 调用模型和工具必须有超时，用户点"停止"必须能真正停下来；"asyncio 的取消是怎么实现的"是区分会用和懂原理的题，也是 M30 的核心验收项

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
- `node study-days/day.js 207`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 207 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 207 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 207 天：超时、取消与 TaskGroup」，阶段目标：会给协程加超时、手动取消任务并在 finally 里释放资源，用 TaskGroup 实现"一个失败全部取消"。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. asyncio 的取消是怎么实现的？
2. 捕获 CancelledError 的正确姿势？
3. TaskGroup 和 gather 怎么选？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 超时 timeout | 超过时间就放弃，`async with asyncio.timeout(秒)`（3.11+） |
| 取消 cancel | `task.cancel()` 请求取消，任务在下一个 await 点收到 CancelledError |
| CancelledError | 取消时抛进协程的异常，继承自 BaseException，`except Exception` 抓不到它 |
| 协作式取消 | 只能在 await 处被取消；没有 await 的死循环取消不了 |
| TaskGroup | 3.11 新增的"任务组"：组内任何一个失败，其余全部取消，异常打包成 ExceptionGroup |
| ExceptionGroup / except* | 一次装多个异常的容器，用 `except* 类型` 按类型分别处理 |
| shield | 保护一个任务不被外层的取消波及，用于"必须做完"的操作 |

**结论**：asyncio 的超时和取消是**同一个机制**——往协程里"扔"一个 `CancelledError`，它在下一个 await 处冒出来，沿着调用链一路向上，经过的 `finally` 都会执行。超时只是"到点自动 cancel，再把 CancelledError 换成 TimeoutError"。

**1. 和 AbortController 对照**

|  | JavaScript | asyncio |
| --- | --- | --- |
| 发起取消 | `controller.abort()` | `task.cancel()` |
| 怎么传下去 | **手动**把 signal 传给每个 fetch / 子函数 | **自动**：沿着 await 链传播到最里层正在等的那个操作 |
| 超时 | `AbortSignal.timeout(100)` | `async with asyncio.timeout(0.1):` |
| 被取消方看到 | `AbortError` | `CancelledError`（超时块外面看到 `TimeoutError`） |
| 清理 | `finally` / 监听 abort 事件 | `finally` / `async with` |

JS 忘记传 signal，请求就停不下来；Python 不用传，但要求你**不能把 CancelledError 吞掉**。

**2. 三种写法**（示例第 1～3 段）

- `async with asyncio.timeout(0.1):` 推荐写法，可以包住多行代码；超时抛内置的 `TimeoutError`（3.11 起 `asyncio.TimeoutError is TimeoutError` 为 True）。
- `await asyncio.wait_for(coro, timeout=0.1)`：老写法，只能包一个可等待对象，老代码里很常见。
- `task.cancel()`：手动取消。注意它只是**请求**，返回后任务还没结束，要 `await task` 等它清理完（会抛 CancelledError）。

三段示例里被取消的协程都打印了"收到取消，清理中"和"finally 释放资源"：**资源释放一定写在 finally 或 async with 里**，这是 M30 的验收重点。

**3. 吞掉 CancelledError 的后果**

```
async def bad():
    try:
        await asyncio.sleep(1)
    except asyncio.CancelledError:
        return "吞掉了"      # 错误示范

t = asyncio.create_task(bad()); await asyncio.sleep(0); t.cancel()
print(await t, t.cancelled())  # 实际输出：吞掉了 False
```

调用方以为任务被取消了，实际上它"正常返回"了；更糟的是 `asyncio.timeout`、TaskGroup 都依赖 CancelledError 正常传播，吞掉后超时会失效。规则：**捕获 CancelledError 只做清理，然后 `raise`**。好消息是它继承自 BaseException，`except Exception` 不会误吞（实际验证：`except Exception` 抓不到，CancelledError 会穿透）。

**4. 协作式的含义**：取消只能在 await 处生效。一个协程在做纯计算的 `for` 循环且没有 await，cancel 了也停不下来，超时也不会触发。长计算里定期 `await asyncio.sleep(0)` 给取消一个机会，或者干脆放到进程池。

**5. TaskGroup：结构化并发**（示例第 4、5 段）

- `async with asyncio.TaskGroup() as tg:` 里用 `tg.create_task` 创建任务，离开 with 块时**保证所有任务都结束了**，不会有任务"漏在外面"。
- 任何一个任务抛异常（B 参数错误），其余任务（A、C）被取消，它们的 finally 都执行，最后抛出 `ExceptionGroup`，用 `except* ValueError` 处理。
- 和 gather 对比：gather 一个失败其他继续跑；TaskGroup 一个失败全部取消。**任务之间互相依赖、一个失败其他就没意义时用 TaskGroup；任务互相独立、要尽量多拿结果时用 gather(return_exceptions=True)**。

**6. shield：有些事不能做一半**：示例第 6 段，外层 0.05 秒超时了，但被 `shield` 保护的 save 任务继续跑完。适合"写执行记录""提交事务"这类做一半会留下脏数据的操作。注意 shield 保护的是里面那个任务，外层还是会收到 TimeoutError。

**在 YokeAgent 里**：每次模型调用和工具执行都包 `asyncio.timeout`；用户点"停止"时 cancel 整个 Run 的 Task，取消会一路传到正在等的 httpx 请求，连接被关闭；finally 里把 Run 状态写成 cancelled（用 shield 保证写完）。

**面试这样答：**asyncio 的取消是协作式的：task.cancel() 会在协程下一个 await 点抛出 CancelledError，沿调用链向上传播，途经的 finally 都会执行，所以资源释放要写在 finally 或 async with 里。超时用 asyncio.timeout，本质是到点 cancel 再转换成 TimeoutError。CancelledError 继承 BaseException，捕获后只能做清理并重新抛出，吞掉会让超时和 TaskGroup 失效。TaskGroup 提供结构化并发，一个任务失败会取消其余任务并抛 ExceptionGroup；必须完成的写库操作用 shield 保护。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day25_cancel.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 207        # 打开这一天
node study-days/day.js 207 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day25_cancel.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `def run_step()` |
| 19 | `def main()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
"""超时、取消与 TaskGroup：对照 AbortController / AbortSignal.timeout。"""
import asyncio
```

#### 第 2 段 · 原文件第 5～16 行

```python
async def run_step(name: str, sec: float, fail: bool = False, log: list[str] | None = None) -> str:
    say = log.append if log is not None else print  # 传了 log 就先记下来，不直接打印
    try:
        await asyncio.sleep(sec)
        if fail:
            raise ValueError(f"{name} 参数错误")
        return f"{name}:ok"
    except asyncio.CancelledError:
        say(f"  {name} 收到取消，清理中")
        raise  # 一定要重新抛出，否则调用方以为任务正常结束
    finally:
        say(f"  {name} finally 释放资源")
```

#### 第 3 段 · 原文件第 19～25 行

```python
async def main() -> None:
    # 1. asyncio.timeout（3.11+）：到点取消里面的代码，再抛 TimeoutError
    try:
        async with asyncio.timeout(0.1):
            await run_step("llm", 1.0)
    except TimeoutError:
        print("1. 超时 → TimeoutError")
```

#### 第 4 段 · 原文件第 27～31 行

```python
    # 2. wait_for：给单个协程加超时，老写法，效果相同
    try:
        await asyncio.wait_for(run_step("tool", 1.0), timeout=0.1)
    except TimeoutError:
        print("2. wait_for 超时")
```

#### 第 5 段 · 原文件第 33～40 行

```python
    # 3. 手动取消：task.cancel() 只是"请求"取消，任务在下一个 await 点收到 CancelledError
    task = asyncio.create_task(run_step("job", 1.0))
    await asyncio.sleep(0.05)
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        print("3. 任务已取消:", task.cancelled())
```

#### 第 6 段 · 原文件第 42～53 行

```python
    # 4. TaskGroup：一个失败，同组其他任务全部取消，异常打包成 ExceptionGroup
    #    A、C 谁先收到取消不固定（TaskGroup 内部用 set 存任务），所以先记下来再排序打印
    log: list[str] = []
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(run_step("A", 0.3, log=log))
            tg.create_task(run_step("B", 0.1, fail=True, log=log))
            tg.create_task(run_step("C", 0.3, log=log))
    except* ValueError as eg:
        errors = [str(e) for e in eg.exceptions]
    print("\n".join(sorted(log, key=lambda line: line.split()[0])))  # 按任务名排，同一任务内保持先后
    print("4. TaskGroup 失败:", errors)
```

#### 第 7 段 · 原文件第 55～59 行

```python
    # 5. 全部成功时，TaskGroup 结束 = 所有任务都完成
    async with asyncio.TaskGroup() as tg:
        t1 = tg.create_task(run_step("X", 0.05))
        t2 = tg.create_task(run_step("Y", 0.1))
    print("5. 全部完成:", t1.result(), t2.result())
```

#### 第 8 段 · 原文件第 61～68 行

```python
    # 6. shield：外层超时了，里面关键的写库操作继续跑完
    inner = asyncio.create_task(run_step("save", 0.2))
    try:
        async with asyncio.timeout(0.05):
            await asyncio.shield(inner)
    except TimeoutError:
        print("6. 外层超时，save 还在跑:", not inner.done())
    print("   save 结果:", await inner)
```

#### 第 9 段 · 原文件第 71 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
  llm 收到取消，清理中
  llm finally 释放资源
1. 超时 → TimeoutError
  tool 收到取消，清理中
  tool finally 释放资源
2. wait_for 超时
  job 收到取消，清理中
  job finally 释放资源
3. 任务已取消: True
  A 收到取消，清理中
  A finally 释放资源
  B finally 释放资源
  C 收到取消，清理中
  C finally 释放资源
4. TaskGroup 失败: ['B 参数错误']
  X finally 释放资源
  Y finally 释放资源
5. 全部完成: X:ok Y:ok
6. 外层超时，save 还在跑: True
  save finally 释放资源
   save 结果: save:ok
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
async def job():
    try:
        await asyncio.sleep(1)
    finally:
        print("cleanup")

t = asyncio.create_task(job())
t.cancel()          # 创建后立刻取消，中间没有 await
try:
    await t
except asyncio.CancelledError:
    print("cancelled")
```

- A. cleanup cancelled
- B. cancelled
- C. cleanup

<details><summary>答案与解析</summary>

**正确答案：B**。任务还没开始执行就被取消了，try 块根本没进去，finally 也不会执行，实际只输出 cancelled。如果 cancel 前先 await asyncio.sleep(0)，输出才是 cleanup、cancelled。

</details>

### 2. 看代码，猜输出

```python
try:
    await asyncio.sleep(1)
except Exception:
    print("抓到了")

# 这个协程被 cancel 时会打印"抓到了"吗？
```

- A. 会
- B. 不会，CancelledError 继承自 BaseException
- C. 取决于 Python 版本

<details><summary>答案与解析</summary>

**正确答案：B**。3.8 起 CancelledError 继承 BaseException，except Exception 抓不到，取消能正常传播。

</details>

### 3. 先作答

TaskGroup 里 3 个任务，其中 1 个抛 ValueError，另外 2 个会怎样？

- A. 继续运行到结束
- B. 被取消，最后抛 ExceptionGroup
- C. 被忽略，TaskGroup 正常结束

<details><summary>答案与解析</summary>

**正确答案：B**。示例第 4 段：B 失败后 A、C 都收到取消并执行 finally，用 except* ValueError 处理。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. asyncio 的取消是怎么实现的？</summary>

cancel() 在下一个 await 点向协程抛 CancelledError，沿调用链传播，finally 都会执行；协作式，没有 await 的代码取消不了。

</details>

<details><summary>2. 捕获 CancelledError 的正确姿势？</summary>

只做清理，然后 raise 重新抛出；吞掉会让调用方、timeout、TaskGroup 都判断错误。

</details>

<details><summary>3. TaskGroup 和 gather 怎么选？</summary>

任务互相依赖、一个失败其他无意义用 TaskGroup（全部取消）；互相独立、尽量多拿结果用 gather(return_exceptions=True)。

</details>

## 动手任务

写 `day25.py`：模拟用户在 Agent 运行中点"停止"。① `run_agent()` 循环 10 步，每步 `await asyncio.sleep(0.05)` 并打印步数，finally 打印"写入状态 cancelled"；② 主函数 0.12 秒后 cancel 它；③ 再给单步加 `asyncio.timeout(0.03)`，观察每步都超时的效果；④ 把 finally 里的写状态改成 `await asyncio.shield(save_status())`。交付：代码 + 输出，并说明 finally 为什么一定会执行。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 asyncio 的超时、取消、TaskGroup 和 shield。请你给我 3 段有问题的代码（例如吞掉 CancelledError、取消后没有 await task、在没有 await 的循环里等待超时、该用 TaskGroup 却用了 gather），一次一段，让我找出问题并说明后果。我答完你点评并追问"在 Agent 平台里这会造成什么线上问题"，不要直接告诉我答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 207 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day206](../Day206/README.md) ｜ [总目录](../INDEX.md) ｜ [Day208 →](../Day208/README.md)
