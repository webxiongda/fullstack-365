# Day 028 · 复盘日：并发与 asyncio（闭卷 + 模拟面试）

> 第 4 周 · 并发与 asyncio ｜ 阶段 P1 · Python 后端基本盘
> 日期：2027-01-10（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 4 周（并发与 asyncio）：能画出事件循环、讲清 gather / TaskGroup / 取消的行为差异，答对执行顺序题

**为什么值得学**：asyncio 是 Python 后端和 Agent Runtime 面试的重灾区，题目常以"猜输出 + 追问原理"出现；复盘日用自测和模拟面试检验能不能讲出来

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 用一句话讲清 asyncio 的取消
2. gather 和 TaskGroup 的异常行为差异？
3. 本周最容易错的 3 个点？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（约 2 小时）**，**不要先翻笔记**，按顺序做：

1. **10 分钟**：白纸闭卷画出事件循环一轮的 3 步，写出：GIL 影响什么、协程和 JS async 的区别、gather 和 TaskGroup 的异常行为、取消怎么传播、Semaphore 限什么。
2. **15 分钟**：做下面的周测（多数是"猜输出"），再到"复习"页把本周卡片过一遍。
3. **15 分钟**：对照第 22～26 天的内容，找出漏掉的和错的。
4. **30 分钟**：到"面试"页做一轮 **Python 后端**模拟面试，开场说"请重点问 GIL 和 asyncio，包括取消和超时"。想提前练项目表达，可以再做一轮 **项目深挖**，讲 M4 执行器。
5. **10 分钟**：检查 M4 验收标准，把错题记进错题本，规划下周（FastAPI）。

#### 本周知识地图（白纸回忆时对照）

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 22 | GIL 只让一个线程执行字节码；IO 释放 GIL；CPU 用进程；GIL 不保证线程安全 | 以为多线程能加速计算；多进程忘了 __main__ 保护 |
| 23 | 协程调用不执行；事件循环三步；call_soon / call_later；阻塞调用卡死循环 | 把 JS"调用即执行"的直觉带到 Python；协程里用 time.sleep / requests |
| 24 | create_task 才并发；gather 结果按传参顺序；return_exceptions；as_completed；保存 Task 引用 | 连续 await 以为是并发；以为 gather 失败会取消其他任务 |
| 25 | cancel 在 await 点抛 CancelledError；finally 释放；timeout = cancel + TimeoutError；TaskGroup 全部取消；shield | 吞掉 CancelledError；except BaseException |
| 26 | Semaphore 限同时数量不限速率；AsyncClient 复用、超时、raise_for_status；MockTransport | 每次新建 AsyncClient；以为 500 会自动抛异常 |
| 27 | M4：Semaphore + timeout + 任务内捕获 + 整体取消 | 超时写在 sem 外面；用 TaskGroup 导致一错全停 |

#### 本周主线：一张表选对并发工具

| 场景 | 工具 | 一句话理由 |
| --- | --- | --- |
| CPU 密集（解析、计算） | ProcessPoolExecutor | 绕开 GIL，用多核 |
| 必须调用同步阻塞库 | asyncio.to_thread / 线程池 | 不卡事件循环 |
| 多个独立 IO，要全部结果 | gather(return_exceptions=True) | 失败也拿到其他结果 |
| 多个任务互相依赖 | TaskGroup | 一个失败全部取消，不留残留 |
| 限制同时请求数 | Semaphore | 防止打爆上游和连接池 |
| 给操作限时 / 支持停止 | asyncio.timeout / task.cancel | 协作式取消，finally 清理 |

#### 怎么判断自己真的掌握了

- 周测 6 题对 5 题以上，错的题能用"就绪队列 / await 点 / CancelledError 传播"解释原因。
- 能不看笔记讲清：①GIL 是什么、影响什么 ②Python 协程和 JS async 的区别 ③asyncio 的取消是怎么实现的。
- 能对着 M4 的代码讲 2 分钟设计取舍（为什么不用 TaskGroup、超时为什么写在 sem 里面）。

#### 模拟面试建议

去"面试"页选 **Python 后端**。asyncio 的题面试官很喜欢先让你猜输出再追问原理，答的时候按"**结论 → 机制 → 项目里怎么用**"三段走，例如"gather 失败不会取消其他任务 → 因为它只是汇总结果 → 所以 YokeAgent 的执行器在任务内部捕获异常"。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
async def f():
    print("B")

async def main():
    t = asyncio.create_task(f())
    print("A")
    await t

asyncio.run(main())
```

- A. B A
- B. A B
- C. 只打印 A

<details><summary>答案与解析</summary>

**正确答案：B**。create_task 只是排队，当前协程 await 让出时 f 才执行，所以先 A 后 B。

</details>

### 2. 看代码，猜输出

```python
print(await asyncio.gather(f(1, 0.2), f(2, 0.1)))
# f(n, s) 等待 s 秒后返回 n
```

- A. [1, 2]
- B. [2, 1]
- C. {2, 1}

<details><summary>答案与解析</summary>

**正确答案：A**。gather 结果顺序等于传参顺序。

</details>

### 3. 先作答

下面哪个场景用多线程基本不能加速？

- A. 并发请求 20 个网页
- B. 4 个线程做纯 Python 数值计算
- C. 同时读 10 个文件

<details><summary>答案与解析</summary>

**正确答案：B**。GIL 让同一时刻只有一个线程执行字节码，CPU 密集要用多进程。

</details>

### 4. 先作答

except Exception 能捕获 asyncio.CancelledError 吗？

- A. 能
- B. 不能，它继承自 BaseException

<details><summary>答案与解析</summary>

**正确答案：B**。实际验证：issubclass(asyncio.CancelledError, Exception) 为 False。

</details>

### 5. 看代码，猜输出

```python
async with asyncio.timeout(0.1):
    await asyncio.sleep(1)

# 块外面捕获到的是？
```

- A. asyncio.CancelledError
- B. TimeoutError
- C. 不抛异常

<details><summary>答案与解析</summary>

**正确答案：B**。timeout 内部用 cancel 实现，离开块时把 CancelledError 转成内置的 TimeoutError。

</details>

### 6. 看代码，猜输出

```python
sem = asyncio.Semaphore(2)
# 6 个任务，每个持有许可证 0.1 秒，gather 一起跑，总耗时约？
```

- A. 0.1 秒
- B. 0.3 秒
- C. 0.6 秒

<details><summary>答案与解析</summary>

**正确答案：B**。每批 2 个，共 3 批，约 0.3 秒。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 用一句话讲清 asyncio 的取消</summary>

cancel() 在下一个 await 点抛 CancelledError 并沿调用链传播，finally 都会执行；协作式，捕获后必须重新抛出。

</details>

<details><summary>2. gather 和 TaskGroup 的异常行为差异？</summary>

gather 抛出第一个异常但其他任务继续；TaskGroup 一个失败取消其余任务并抛 ExceptionGroup。

</details>

<details><summary>3. 本周最容易错的 3 个点？</summary>

连续 await 不是并发、gather 失败不会取消其他任务、吞掉 CancelledError。（写出你自己的版本）

</details>

## 动手任务

在仓库里写 `notes/week04-review.md`：① 按知识地图逐行打勾；② 周测错题和原因；③ 画一张事件循环图（Mermaid 或手绘拍照），标出就绪队列、定时器、IO 等待；④ 用 200 字写"M4 执行器的设计取舍"；⑤ 下周 FastAPI 的目标。push 到 GitHub。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一名大厂 Python 后端 / AI 平台方向的面试官，我是 7 年前端经验、正在转 AI Agent 开发的候选人。请围绕"GIL、asyncio 事件循环、gather 与 TaskGroup、超时与取消、Semaphore 与 httpx"对我进行模拟面试：先出 2 道猜输出顺序的题，再问 5 道原理题，每题根据我的回答追问一层（例如"那在 Agent 平台里用户点停止时，取消是怎么一路传到 HTTP 请求的"）。一次只问一个问题，不要提前给答案；最后按"准确性、深度、表达结构"打分，指出我最该补的 2 个点。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day027](../Day027/README.md) ｜ [总目录](../INDEX.md) ｜ [Day029 →](../Day029/README.md)
