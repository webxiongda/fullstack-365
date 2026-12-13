# Day 195 · 项目 M28：调度与限流

> 第 28 周 · 并发与调度 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-06-26（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M28：给 YokeAgent 加上 Worker 池、按租户公平调度、模型 API 令牌桶限流和取消信号传播，并用确定的并发测试证明四条验收标准

**为什么值得学**：这是 YokeAgent 能接多租户流量的前提；面试讲法：多租户平台最怕一个大客户占满资源，所以按租户轮转调度，模型调用统一走令牌桶，取消信号一路传到工具

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M28 的四条验收标准？
2. M28 里 Redis 和 PostgreSQL 怎么分工？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M28：调度与限流**，技术栈 **Redis + asyncio**。交付：Worker 池、按租户公平调度、模型 API 令牌桶限流、取消信号传播。验收标准（和"项目"页一致）：① 一个租户提交 100 个任务不会饿死其他租户；② 模型调用超过速率时排队而不是报错；③ 取消任务后正在执行的工具也会收到取消；④ 有并发测试证明。下面 7 步按顺序做。

**第 1 步：拆模块（15 分钟）**：`scheduler/` 下四个文件：`queue.py`（按租户的就绪队列）、`pool.py`（Worker 池和优雅停机）、`limiter.py`（令牌桶）、`cancel.py`（取消通知）。都依赖抽象接口，测试时换成内存实现 + 假时钟，线上用 Redis 实现。

**第 2 步：按租户的就绪队列（30 分钟）**：M27 的 Run 表仍然是真实数据来源，Redis 只放"可以执行的 run_id"：

```
LPUSH q:{tenant_id} run_id                      # 入队：租户自己的队列
SADD  tenants:known tenant_id                   # 有任务的租户
# 出队：轮转一次租户，再从它的队列取
LMOVE tenants:ring tenants:ring LEFT RIGHT      # 返回本轮的租户，并挪到队尾
RPOP  q:{tenant_id}
```

**关键点**：取到 run_id 后仍要走 M27 的领取 SQL（带租约和 version），Redis 丢了数据也只是"暂时没人领"，不会丢任务；再加一个定时补偿任务，把 pending 但不在 Redis 里的 Run 重新入队。**坑**：空队列的租户要从环里移除，否则每轮都白跑一圈。

**第 3 步：每租户并发上限（20 分钟）**：领取前 `INCR running:{tenant}`，超过上限就 `DECR` 并跳过这个租户；任务结束时 `DECR`。**坑**：Worker 崩溃会让计数永远不减。改用有序集合 `ZADD running:{tenant} 租约到期时间 run_id`，统计时先 `ZREMRANGEBYSCORE` 清掉过期的，计数和租约就对齐了。

**第 4 步：模型调用令牌桶（30 分钟）**：把第 192 天的 Lua 脚本放进 `limiter.py`，所有模型调用都经过模型网关（第 11 周），网关里统一 `await limiter.acquire(model, est_tokens)`。拿不到就 sleep 脚本返回的毫秒数再试，**不抛 429 给上层**；服务商真的回了 429，读 `Retry-After` 后重试，并把本地桶的令牌清零。

**第 5 步：取消信号（30 分钟）**

```
POST /runs/{id}/cancel
  -> UPDATE runs SET cancel_requested = true WHERE id = $1 AND status IN ('pending','running','waiting')
  -> PUBLISH cancel run_id
Worker：订阅 cancel 频道，running_tasks[run_id].cancel()
        心跳续约时顺便读 cancel_requested，兜底丢失的通知
```

工具基类统一处理 `CancelledError`：杀子进程、删临时文件、重新抛出；Runtime 最外层捕获后把 Run 改成 cancelled（用 `asyncio.shield` 保护这次写库）。**坑**：Worker 循环里直接 `await task`，子任务被取消时 Worker 自己也会跟着抛 CancelledError 退出。今天代码用 `asyncio.wait([task])` 等待，再用 `task.cancelled()` 判断结果，Worker 不受影响。

**第 6 步：并发测试（40 分钟）**：用今天代码里的 `FakeTimeLoop`（或 pytest fixture 包装它）写 4 个测试，输出和机器负载无关：

- A 提交 100 个、B 提交 3 个，断言 B 的最后完成时间小于 2 秒（FIFO 要等到 A 跑完）；
- 104 次模型调用，限速 4 次/秒，断言报错数 = 0，且总耗时不少于"调用数 / 速率"；
- 在 t=1 取消 C-long，断言状态是 cancelled，工具收到取消 1 次；
- Redis 部分用 fakeredis 或 docker compose 起的真实 Redis 跑集成测试（这部分标注"需要 Redis"）。

**第 7 步：指标（15 分钟）**：暴露分租户的队列深度、排队等待时间、令牌桶等待时间、取消次数，下下周（第 30 周）接 OpenTelemetry 和告警。

下面的代码是整个闭环的**最小可运行版本**（纯 asyncio + 假时钟）：4 个 Worker、A 租户 100 个任务、B 租户 3 个、C 租户 1 个要跑 10 秒的长任务；B 的 3 个任务在 1.2 秒内全部完成；104 次模型调用 0 报错；C-long 在 t=1 被取消，工具收到取消 1 次；其余 103 个任务成功。代码里的 `assert` 就是第 6 步测试的雏形。

**常见坑汇总**：Redis 当成唯一数据来源，丢了就丢任务；并发计数在 Worker 崩溃时泄漏；限流抛 429 给上层导致 Agent 失败；取消只改了数据库状态，工具还在跑；Worker 直接 await 被取消的子任务把自己也带走了；测试用真实 sleep，机器一忙就随机失败。

**面试这样答：**多租户平台最怕一个大客户占满资源，所以我在 Redis 里给每个租户一条就绪队列，用 LMOVE 做租户轮转，再加每租户并发上限，PostgreSQL 的 Run 表仍是真实来源，Redis 丢了能补偿。所有模型调用统一走模型网关里的令牌桶，超速就排队等待，不把 429 抛给 Agent。取消时 API 写标记并通知 Worker，Worker 取消本地任务，CancelledError 一路传到工具，工具杀子进程后重新抛出。这些都用假时钟写了并发测试，证明小租户不被饿死、限流零报错、取消能到达工具。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day195_m28_scheduler.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 195        # 打开这一天
node study-days/day.js 195 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day195_m28_scheduler.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class FakeTimeLoop` |
| 9 | `def __init__()` |
| 12 | `def select()` |
| 17 | `def time()` |
| 20 | `class Bucket` |
| 21 | `def __init__()` |
| 24 | `def acquire()` |
| 35 | `def main()` |
| 42 | `def pick()` |
| 50 | `def run_job()` |
| 61 | `def worker()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# M28 最小闭环：Worker 池 + 按租户轮转调度 + 模型调用令牌桶 + 取消信号传到工具，最后用断言当并发测试
import asyncio
import selectors
from collections import deque
```

#### 第 2 段 · 原文件第 7～17 行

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

#### 第 3 段 · 原文件第 20～22 行

```python
class Bucket:                                    # 令牌桶（第 192 天），排队等而不是报错
    def __init__(self, rate: float, cap: float) -> None:
        self.rate, self.cap, self.tokens, self.last, self.lock = rate, cap, cap, 0.0, asyncio.Lock()
```

#### 第 4 段 · 原文件第 24～32 行

```python
    async def acquire(self) -> None:
        async with self.lock:
            while True:
                now = asyncio.get_running_loop().time()
                self.tokens, self.last = min(self.cap, self.tokens + (now - self.last) * self.rate), now
                if self.tokens >= 1 - 1e-9:          # 留一点浮点误差余量
                    self.tokens -= 1
                    return
                await asyncio.sleep((1 - self.tokens) / self.rate)
```

#### 第 5 段 · 原文件第 35～40 行

```python
async def main() -> None:
    loop = asyncio.get_running_loop()
    queues = {"A": deque(f"A{i}" for i in range(100)), "B": deque(f"B{i}" for i in range(3)), "C": deque(["C-long"])}
    order = deque(queues)                        # 轮转顺序：A → B → C → A ...
    bucket, status, done_at, running = Bucket(rate=4, cap=4), {}, {}, {}
    stats = {"llm_calls": 0, "llm_errors": 0, "tool_cancelled": 0}
```

#### 第 6 段 · 原文件第 42～48 行

```python
    def pick() -> str | None:
        for _ in range(len(order)):
            tenant = order[0]
            order.rotate(-1)                     # 不管取没取到，都轮到下一个租户
            if queues[tenant]:
                return queues[tenant].popleft()
        return None
```

#### 第 7 段 · 原文件第 50～59 行

```python
    async def run_job(job: str) -> None:
        await bucket.acquire()                   # 所有模型调用统一过令牌桶
        stats["llm_calls"] += 1
        await asyncio.sleep(0.2)                 # 假模型
        try:
            await asyncio.sleep(10 if job == "C-long" else 0.3)   # 工具执行
        except asyncio.CancelledError:
            stats["tool_cancelled"] += 1         # 工具层收到取消：杀子进程、清理临时文件
            raise
        done_at[job] = loop.time()
```

#### 第 8 段 · 原文件第 61～65 行

```python
    async def worker() -> None:
        while (job := pick()) is not None:
            task = running[job] = asyncio.create_task(run_job(job))
            await asyncio.wait([task])           # 用 wait 不用 await：子任务被取消时 Worker 自己不跟着退出
            status[job] = "cancelled" if task.cancelled() else "succeeded"
```

#### 第 9 段 · 原文件第 67～68 行

```python
    loop.call_at(1.0, lambda: running["C-long"].cancel())   # 用户在 t=1 点了"停止"
    await asyncio.gather(*(worker() for _ in range(4)))
```

#### 第 10 段 · 原文件第 70～77 行

```python
    b_last = max(done_at[f"B{i}"] for i in range(3))
    assert b_last < 2, "小租户被饿死了"
    assert stats["llm_errors"] == 0 and stats["llm_calls"] == 104
    assert status["C-long"] == "cancelled" and stats["tool_cancelled"] == 1
    print(f"[测试1] A 提交 100 个，B 的 3 个任务最晚 t={b_last:.1f}s 完成（FIFO 要等到 A 跑完）")
    print(f"[测试2] 模型调用 {stats['llm_calls']} 次，报错 {stats['llm_errors']} 次，超速时按 4 次/秒排队")
    print(f"[测试3] C-long 状态 {status['C-long']}，工具收到取消 {stats['tool_cancelled']} 次")
    print(f"全部结束 t={loop.time():.1f}s，成功 {sum(v == 'succeeded' for v in status.values())} 个")
```

#### 第 11 段 · 原文件第 80 行

```python
asyncio.run(main(), loop_factory=FakeTimeLoop)
```

### 参考输出（你的程序最后应该打印出这些）

```text
[测试1] A 提交 100 个，B 的 3 个任务最晚 t=1.2s 完成（FIFO 要等到 A 跑完）
[测试2] 模型调用 104 次，报错 0 次，超速时按 4 次/秒排队
[测试3] C-long 状态 cancelled，工具收到取消 1 次
全部结束 t=25.5s，成功 103 个
```

## 本周项目里程碑 M28

**调度与限流** ｜ 技术栈：Redis + asyncio

Worker 池、按租户公平调度、模型 API 令牌桶限流、取消信号传播

验收标准：

- [ ] 一个租户提交 100 个任务不会饿死其他租户
- [ ] 模型调用超过速率时排队而不是报错
- [ ] 取消任务后正在执行的工具也会收到取消
- [ ] 有并发测试证明

**面试讲法**：多租户平台最怕一个大客户占满资源，所以按租户轮转调度，模型调用统一走令牌桶。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，[测试1] B 的 3 个任务最晚什么时候完成？

- A. t=25.5s
- B. t=1.2s
- C. t=0.5s

<details><summary>答案与解析</summary>

**正确答案：B**。按租户轮转，B 每轮都能分到 Worker，3 个任务在 1.2 秒内完成；FIFO 下要等 A 的 100 个跑完。

</details>

### 2. 先作答

# 为什么模型调用一共 104 次？

- A. A 100 + B 3 + C-long 1，每个任务调用一次模型
- B. 有 4 次重试
- C. 令牌桶多算了

<details><summary>答案与解析</summary>

**正确答案：A**。C-long 在调用模型之后、工具执行期间被取消，所以它的模型调用也算在内。

</details>

### 3. 先作答

Worker 里为什么用 await asyncio.wait([task]) 而不是 await task？

- A. wait 更快
- B. 子任务被取消时 await task 会把 CancelledError 抛到 Worker，Worker 跟着退出；wait 只等它结束，不传播异常
- C. 两者完全一样

<details><summary>答案与解析</summary>

**正确答案：B**。用 wait 等待，再用 task.cancelled() 判断状态，Worker 能继续处理下一个任务。

</details>

### 4. 先作答

Redis 里的就绪队列数据丢了，会丢任务吗？

- A. 会，任务永远丢失
- B. 不会，Run 表才是真实来源，补偿任务会把 pending 但不在队列里的 Run 重新入队
- C. 会，除非开了 AOF

<details><summary>答案与解析</summary>

**正确答案：B**。Redis 只做调度加速，状态和租约仍在 PostgreSQL（M27），丢了最多是暂时没人领。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M28 的四条验收标准？</summary>

一个租户提交 100 个任务不会饿死其他租户；模型调用超速时排队不报错；取消后正在执行的工具也收到取消；有并发测试证明。

</details>

<details><summary>2. M28 里 Redis 和 PostgreSQL 怎么分工？</summary>

PostgreSQL 的 Run 表是真实来源，负责状态机和租约；Redis 放按租户的就绪队列、并发计数和令牌桶，丢了能从 Run 表补偿。

</details>

## 动手任务

按上面 7 步完成 M28，提交到 YokeAgent 仓库，并在 README 加一节"调度与限流"，画出 API → 租户队列 → Worker 池 → 令牌桶 → 模型 / 工具，以及取消信号的路径。**验收标准**（和"项目"页一致）：① 一个租户提交 100 个任务不会饿死其他租户；② 模型调用超过速率时排队而不是报错；③ 取消任务后正在执行的工具也会收到取消；④ 有并发测试证明。跑一遍 `uv run pytest -q`，并发测试全部通过后截图。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M28：按租户轮转的 Redis 就绪队列、每租户并发上限、Lua 令牌桶、取消通知和假时钟并发测试。下面是调度循环、限流器、取消处理和测试代码（粘贴）。请按大厂 Code Review 的标准指出问题：Redis 丢数据时会怎样、并发计数会不会泄漏、限流失败是否抛到了 Agent、取消有没有真正传到工具、测试是否依赖真实时间。只列问题和原因，让我自己改，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 195 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day194](../Day194/README.md) ｜ [总目录](../INDEX.md) ｜ [Day196 →](../Day196/README.md)
