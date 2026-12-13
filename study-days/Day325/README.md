# Day 325 · 薄弱点补强（三）

> 第 47 周 · 投递与面试（二） ｜ 阶段 P6 · 投递与面试
> 日期：2027-11-03（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：按"薄弱点 → 补强方法 → 检验题"补齐一个示例短板：asyncio 的超时、取消和 TaskGroup，能讲清用户点"停止"后正在跑的工具调用怎么停下、资源怎么释放

**为什么值得学**："用户点停止后后端怎么办""一个并行工具报错其他的怎么办"是 Agent 开发岗的高频追问；前端同学熟悉 AbortController，但 Python 的取消是协作式的，吞掉 CancelledError 会让停止按钮失效

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 补强一个薄弱点的 4 步？
2. asyncio 取消的三条规则？
3. 用户点停止后端怎么做？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 薄弱点 | 面试里被问倒、或者自己讲不清的具体知识点，要细到"哪个问题的哪一层" |
| 协作式取消 | 取消不会强行打断代码，而是在下一个 await 处抛出 CancelledError，代码要配合往外抛 |
| asyncio.timeout | Python 3.11+ 的超时上下文，到时间就取消里面的任务并抛 TimeoutError |
| TaskGroup | Python 3.11+ 的结构化并发：组里一个任务失败，其他任务自动取消，异常打包成 ExceptionGroup |
| except* | 专门用来捕获 ExceptionGroup 里某一类异常的语法 |

**结论**：补强薄弱点不是"再看一遍"，而是走完 4 步：**写清症状 → 补原理 → 写 demo 并改进项目 → 用检验题闭卷过关**。今天用一个示例短板走一遍完整流程，第 326 天再走一个，以后你按同样格式处理自己的错题。

#### 1. 薄弱点卡（示例）

| 项 | 内容 |
| --- | --- |
| 来源 | 模拟面试 / 真实面试的追问："用户点停止，后端正在跑的 3 个并行工具调用怎么停？" |
| 当时的回答 | "前端断开 SSE，后端检测到就停了" |
| 差在哪 | 断开连接不等于任务停止；没讲取消怎么传到工具、资源在哪释放、取消后状态怎么记 |
| 对应课程 | 第 25 天（超时、取消与 TaskGroup）、第 193 天（优先级、取消与超时传播） |
| 补强目标 | 能画出取消的传播路径，能写出不吞取消的工具包装函数 |

#### 2. 补原理：对照 JS 理解

| 场景 | JS / Node | Python asyncio |
| --- | --- | --- |
| 发出取消 | `controller.abort()` | `task.cancel()` |
| 被取消方怎么知道 | 监听 `signal`，fetch 抛 AbortError | 在下一个 await 处抛 `CancelledError` |
| 超时 | `AbortSignal.timeout(ms)` | `async with asyncio.timeout(s)` |
| 一个失败全部停 | Promise.all 只是拒绝，其他请求还在跑 | TaskGroup 会真的取消兄弟任务 |
| 清理 | `finally` | `finally`（取消时也会执行） |

三条必须记住的规则：

- **捕获 CancelledError 之后必须重新 raise**。它在 3.8 以后继承 BaseException，就是为了不被 `except Exception` 误吞。今天代码第 4 段演示了吞掉的后果：`cancelled = False`，上层以为任务正常结束。
- **资源释放放 finally**：HTTP 连接、沙箱容器、文件锁，不管成功、失败、取消都要释放。
- **取消要传到最底层**：工具里如果调用了同步阻塞代码（例如 `time.sleep`、同步 requests），取消要等它返回才生效，所以工具层要全异步，或者放线程池并设超时。

#### 3. 落到 YokeAgent：停止一个 run 的完整路径

```
前端点"停止" ──▶ POST /runs/{id}/cancel（不是靠断开 SSE）
      │ 写状态 cancelling，发取消信号（Redis pub/sub 或任务表标记）
      ▼
Worker 收到 ──▶ run_task.cancel()
      │ TaskGroup 里正在跑的工具一起被取消
      ▼
每个工具 finally：释放连接 / 销毁沙箱
      ▼
Run 状态写成 cancelled，Checkpoint 保留（可以"继续"）
      ▼
SSE 推送 run.cancelled 事件，前端更新按钮状态
```

注意区分三种结束：**timeout**（单个工具超时，Agent 可以继续下一步或换工具）、**failed**（工具报错且无法恢复）、**cancelled**（用户主动停止）。三种状态在 Trace 和前端上展示都不一样。

#### 4. 检验题（闭卷，答对 3 题才算补完）

| 题目 | 标准答案 |
| --- | --- |
| 为什么 CancelledError 不继承 Exception？ | 避免被 `except Exception` 误吞，保证取消能传上去 |
| TaskGroup 和 gather 的区别？ | gather 默认一个失败不会取消其他任务；TaskGroup 一个失败就取消兄弟任务并抛 ExceptionGroup |
| 工具里有同步阻塞调用，取消会怎样？ | 要等阻塞调用返回才能在下一个 await 生效；改成异步库或 `asyncio.to_thread` 加超时 |
| 前端断开 SSE，后端任务要不要停？ | 不一定，看产品语义；长任务通常继续跑、支持重连补发，停止必须走显式的 cancel 接口 |

**面试这样答：**（题目：用户点停止，正在并行执行的工具调用怎么处理？）停止走显式的 cancel 接口，不靠断开 SSE。Worker 收到后取消 run 对应的 Task，因为工具是放在 TaskGroup 里并行跑的，取消会传到每个工具，在它们下一个 await 处抛 CancelledError；工具包装层在 finally 里释放连接和沙箱，捕获取消后一定重新抛出，不然上层会以为它正常完成。最后把 run 标成 cancelled、保留 Checkpoint，并推送事件给前端。超时、失败、取消是三种不同状态，分开记录。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day325_cancel.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 325        # 打开这一天
node study-days/day.js 325 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day325_cancel.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `def tool()` |
| 21 | `def bad_tool()` |
| 29 | `def main()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 薄弱点补强：用户点"停止"、工具超时、一个工具报错时，asyncio 怎么把取消传下去
import asyncio
```

#### 第 2 段 · 原文件第 4 行

```python
log: list[str] = []
```

#### 第 3 段 · 原文件第 7～18 行

```python
async def tool(name: str, seconds: float, fail: bool = False) -> str:
    try:
        await asyncio.sleep(seconds)  # 模拟调用外部 API
        if fail:
            raise ValueError(f"{name} 参数错误")
        log.append(f"{name} 完成")
        return name
    except asyncio.CancelledError:
        log.append(f"{name} 被取消")
        raise  # 必须重新抛出，否则上层以为它正常结束
    finally:
        log.append(f"{name} 释放连接")  # 不管成功、失败、取消都会执行
```

#### 第 4 段 · 原文件第 21～26 行

```python
async def bad_tool() -> str:
    try:
        await asyncio.sleep(1)
    except asyncio.CancelledError:
        return "吞掉了取消"  # 反例：取消信号到这里就断了
    return "正常结束"
```

#### 第 5 段 · 原文件第 29～36 行

```python
async def main() -> None:
    print("== 1. 单个工具超时 ==")
    try:
        async with asyncio.timeout(0.05):
            await tool("search", 0.5)
    except TimeoutError:
        print("search 超时，标记 timeout，Agent 继续下一步")
    print(log); log.clear()
```

#### 第 6 段 · 原文件第 38～46 行

```python
    print("== 2. TaskGroup：一个失败，兄弟任务一起取消 ==")
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(tool("read_file", 0.01))
            tg.create_task(tool("run_tests", 0.5))
            tg.create_task(tool("lint", 0.03, fail=True))
    except* ValueError as eg:
        print("捕获：", [str(e) for e in eg.exceptions])
    print(log); log.clear()
```

#### 第 7 段 · 原文件第 48～56 行

```python
    print("== 3. 用户点停止：取消整个 run ==")
    run = asyncio.create_task(tool("deploy", 0.5))
    await asyncio.sleep(0.02)
    run.cancel()
    try:
        await run
    except asyncio.CancelledError:
        print("run 状态：cancelled =", run.cancelled())
    print(log); log.clear()
```

#### 第 8 段 · 原文件第 58～62 行

```python
    print("== 4. 反例：吞掉 CancelledError ==")
    t = asyncio.create_task(bad_tool())
    await asyncio.sleep(0.02)
    t.cancel()
    print("结果：", await t, "| cancelled =", t.cancelled())
```

#### 第 9 段 · 原文件第 65 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 1. 单个工具超时 ==
search 超时，标记 timeout，Agent 继续下一步
['search 被取消', 'search 释放连接']
== 2. TaskGroup：一个失败，兄弟任务一起取消 ==
捕获： ['lint 参数错误']
['read_file 完成', 'read_file 释放连接', 'lint 释放连接', 'run_tests 被取消', 'run_tests 释放连接']
== 3. 用户点停止：取消整个 run ==
run 状态：cancelled = True
['deploy 被取消', 'deploy 释放连接']
== 4. 反例：吞掉 CancelledError ==
结果： 吞掉了取消 | cancelled = False
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# 第 2 段 TaskGroup 里，run_tests 最后的状态是？
```

- A. 完成
- B. 被取消
- C. 超时
- D. 参数错误

<details><summary>答案与解析</summary>

**正确答案：B**。lint 在 0.03 秒报错，TaskGroup 立即取消还在跑的 run_tests，日志里是"run_tests 被取消"和"run_tests 释放连接"。

</details>

### 2. 先作答

# 第 4 段反例的输出是？

- A. 结果： 正常结束 | cancelled = False
- B. 结果： 吞掉了取消 | cancelled = False
- C. 结果： 吞掉了取消 | cancelled = True
- D. 抛出 CancelledError

<details><summary>答案与解析</summary>

**正确答案：B**。协程捕获 CancelledError 后 return，Task 被当成正常完成，cancelled() 是 False，停止按钮就失效了。

</details>

### 3. 先作答

下面哪种写法会让"停止"失效？

- A. except asyncio.CancelledError: log(); raise
- B. finally: await close()
- C. except asyncio.CancelledError: return None
- D. async with asyncio.timeout(5): ...

<details><summary>答案与解析</summary>

**正确答案：C**。捕获取消后不重新抛出，取消信号就断在这一层。

</details>

### 4. 先作答

和 asyncio.gather 相比，TaskGroup 在一个任务失败时会？

- A. 什么都不做
- B. 取消组内其他任务，并抛出 ExceptionGroup
- C. 自动重试失败任务
- D. 只记录日志

<details><summary>答案与解析</summary>

**正确答案：B**。TaskGroup 是结构化并发，失败会取消兄弟任务；gather 默认不会。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 补强一个薄弱点的 4 步？</summary>

写清症状和来源 → 补原理（对照已会的知识）→ 写 demo 并改进项目 → 闭卷检验题过关。

</details>

<details><summary>2. asyncio 取消的三条规则？</summary>

捕获 CancelledError 后必须 raise；资源在 finally 释放；工具层要全异步，阻塞调用会延迟取消生效。

</details>

<details><summary>3. 用户点停止后端怎么做？</summary>

显式 cancel 接口 → 取消 run 的 Task，TaskGroup 传到工具 → finally 释放资源 → 状态写 cancelled、保留 Checkpoint → 推事件。

</details>

## 动手任务

① 从你的"求职"页记录或第 310～311 天的面试复盘里，挑一个真实被问倒的点，按"薄弱点卡"表格填写（没有就用今天的示例）；② 跑今天的代码，再自己加第 5 段：用 `asyncio.to_thread(time.sleep, 1)` 模拟同步阻塞工具，观察取消要多久才生效，把结论写进卡片；③ 闭卷做 4 道检验题，答错的标红，3 天后再做一次。交付：一张填好的薄弱点卡 + 加了第 5 段的代码和输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我正在补强一个薄弱点：asyncio 的超时、取消和 TaskGroup（具体场景：用户点停止后 Agent 后端怎么停下并行的工具调用）。请你当考官，不要讲解知识，只做三件事：① 先问我 4 个由浅入深的问题，一次一个；② 我答完每题后，只告诉我"对 / 不完整 / 错"，不完整时给一个提示词让我再想；③ 最后让我写一段 10 行以内的工具包装函数，检查我是否在 finally 里释放资源、是否重新抛出了 CancelledError。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 325 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day324](../Day324/README.md) ｜ [总目录](../INDEX.md) ｜ [Day326 →](../Day326/README.md)
