# Day 210 · 复盘日：并发与 asyncio（闭卷 + 模拟面试）

> 第 30 周 · 并发与 asyncio ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-18（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 30 周「并发与 asyncio」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. GIL 是什么？影响了什么？
2. 线程、进程、asyncio 怎么选？
3. 为什么多进程代码要写 if __name__ == "__main__"？
4. Python 协程和 JS async 函数最大的区别？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 30 周「并发与 asyncio」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. GIL、多线程与多进程
2. asyncio 事件循环：对照 JS Event Loop
3. async / await、Task 与 gather
4. 超时、取消与 TaskGroup
5. Semaphore 并发上限与 httpx 异步请求

#### 闭卷三问（先作答，再看回忆卡）

1. GIL 是什么？影响了什么？
2. 线程、进程、asyncio 怎么选？
3. 为什么多进程代码要写 if __name__ == "__main__"？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「FastAPI 入门」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「并发与 asyncio」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
4 个线程同时跑纯 Python 的 CPU 计算（没有 IO），
在默认的 CPython 3.12 上大约比单线程快多少？
```

- A. 约 4 倍
- B. 基本没有加速，甚至更慢
- C. 约 2 倍

<details><summary>答案与解析</summary>

**正确答案：B**。GIL 让同一时刻只有一个线程执行字节码，CPU 密集要用多进程。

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

### 4. 看代码，猜输出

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

### 5. 看代码，猜输出

```python
r = await client.get("/x")   # 上游返回 500
print(r.status_code, r.is_success)
```

- A. 抛出 HTTPStatusError
- B. 500 False
- C. 500 True

<details><summary>答案与解析</summary>

**正确答案：B**。httpx 默认不会因为状态码抛异常，和 fetch 一样，要调用 r.raise_for_status()。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. GIL 是什么？影响了什么？</summary>

CPython 的全局解释器锁，同一时刻只有一个线程执行字节码；CPU 密集用多线程没加速，IO 时会释放 GIL 所以 IO 密集仍有效。

</details>

<details><summary>2. 线程、进程、asyncio 怎么选？</summary>

CPU 密集用多进程；IO 密集且依赖同步库用线程池；海量 IO 并发用 asyncio。

</details>

<details><summary>3. 为什么多进程代码要写 if __name__ == "__main__"？</summary>

macOS / Windows 用 spawn 启动子进程会重新导入主模块，不加保护会重复创建进程。

</details>

<details><summary>4. Python 协程和 JS async 函数最大的区别？</summary>

JS 调用即执行到第一个 await；Python 调用只返回协程对象，要 await 或 create_task 才会运行。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M30 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 30 周「并发与 asyncio」，范围是：GIL、多线程与多进程；asyncio 事件循环：对照 JS Event Loop；async / await、Task 与 gather；超时、取消与 TaskGroup；Semaphore 并发上限与 httpx 异步请求。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day209](../Day209/README.md) ｜ [总目录](../INDEX.md) ｜ [Day211 →](../Day211/README.md)
