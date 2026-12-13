# Day 190 · 任务队列与 Worker 池

> 第 28 周 · 并发与调度 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-06-21（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 asyncio.Queue 写出 Worker 池：多个 Worker 抢同一个队列、失败重新入队、超过次数进死信、处理完再 ack、最后优雅停机，并能估算需要多少并发

**为什么值得学**：M27 解决了"任务不丢"，这周解决"任务怎么高效地被执行"；Worker 池是所有 Agent 平台的执行底座，面试常问"Worker 数量怎么定、任务处理到一半进程被杀怎么办"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Worker 池保证可靠的关键做法？
2. Worker 数量怎么估？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 生产者 / 消费者 | API 往队列里放任务（生产），Worker 从队列里取任务执行（消费），两边速度可以不一样 |
| Worker 池 | 固定数量的 Worker 一起消费同一个队列，数量就是并发上限 |
| ack 确认 | Worker 告诉队列"这个任务我处理完了"，之后才真正删除；没 ack 的任务会被重新投递 |
| 死信队列 DLQ | 重试多次还失败的任务单独放一个队列，等人工排查，不再无限重试 |
| 优雅停机 | 收到停止信号后不再领新任务，把手上的做完（或交还）再退出 |

**结论**：Worker 池 = 一个队列 + N 个循环取任务的 Worker。关键不在"怎么取"，而在四件事：**处理完才 ack**（崩溃了任务还在）、**失败有次数上限**（超过进死信）、**停机前把手上的活处理干净**、**Worker 数量按"到达率 × 平均耗时"算**。今天代码里 6 个任务总工作量 13 秒，1 个 Worker 要 13 秒，3 个 Worker 只要 5 秒；F 连续失败 3 次进了死信。

**1. 代码里的几个细节**

- `await q.get()`：队列空时 Worker 挂起，不占 CPU，和 JS 里 `await` 一个还没 resolve 的 Promise 一样。
- `q.task_done()` 放在 `finally`：每个 `get` 都要配一个 `task_done`，否则 `q.join()` 永远不返回。重新入队的任务会再 `put` 一次，计数自然 +1。
- `q.join()` 之后再 `cancel` Worker：先等所有任务（包括重新入队的）处理完，再关掉 Worker，这就是最简单的优雅停机。
- **假时钟**：`FakeTimeLoop` 让 `asyncio.sleep(10)` 瞬间完成、时间直接快进，所以输出和机器快慢无关。本周所有代码都用它，测试并发逻辑时也推荐这样做。

**2. 进程内队列和跨进程队列**

| 方案 | 适合 | "处理到一半崩溃"怎么办 |
| --- | --- | --- |
| `asyncio.Queue` | 单进程内，比如一个 Run 内部并行调工具 | 进程没了队列也没了，要靠外面的持久化 |
| PostgreSQL + SKIP LOCKED（M27） | 任务量中等、已经有 PG、要和状态机放一起 | 租约过期后被重新领取 |
| Redis Streams | 吞吐高、要消费组 | `XREADGROUP` 取出的消息在 Pending 列表里，处理完 `XACK`；挂掉的用 `XAUTOCLAIM` 认领超时消息 |
| Celery / arq（第 50 天） | 通用后台任务 | 开启"处理完再 ack"（Celery 的 `acks_late`） |

YokeAgent 的做法：Run 级别的调度用 PostgreSQL（和状态机、租约一起，M27），单个 Run 内部的并行工具调用用 asyncio。

**3. Worker 数量怎么定**：用**利特尔法则**：需要的并发数 ≈ 到达率 × 平均处理时间。每秒来 2 个 Run、每个平均 30 秒，就需要约 60 个并发。Agent 任务大部分时间在等模型和工具（IO 密集），一个进程里用协程跑几十上百个没问题；CPU 密集的工具（解析大文件、跑代码）放到进程池或沙箱里。并发上限最终还受**模型 API 的速率限制**约束（第 192 天），所以不是越多越好。

**4. 重试和死信**：今天代码重试时直接放回队尾，真实项目要加**指数退避 + 随机抖动**（1s、2s、4s ……再加一点随机），避免下游刚恢复就被重试流量打垮。区分错误类型：429 / 502 / 超时可以重试；参数错误、权限不足重试多少次都没用，直接失败。进死信时记录最后一次错误和全部尝试记录，方便排查。

**5. 优雅停机**：K8s 滚动发布时先发 SIGTERM，等 `terminationGracePeriodSeconds`（默认 30 秒）后再 SIGKILL。Worker 收到 SIGTERM 后：① 停止领取新任务；② 等手上的任务在宽限期内完成；③ 做不完的主动释放租约（把 Run 退回 pending），而不是等 30 秒租约自然过期。Agent 任务可能很长，所以"每步检查点"比"等它做完"更重要。

**6. 前端类比**：浏览器对同一个域名最多同时开 6 个 HTTP/1.1 连接，多出来的请求排队，这就是一个大小为 6 的 Worker 池。前端常用的 `p-limit` / `p-queue` 控制并发上传，原理和今天的代码一样。

**面试这样答：**Worker 池就是多个 Worker 消费同一个队列，并发数按利特尔法则估算：到达率乘平均耗时，同时受模型 API 限速约束。可靠性上我坚持处理完再 ack，崩溃时任务会重新投递；失败按错误类型区分，可重试的用指数退避加抖动，超过次数进死信并保留错误记录。停机时先停止领取，宽限期内做完手上的任务，做不完的主动释放租约。跨进程调度我用 PostgreSQL SKIP LOCKED 和状态机放在一起，单个 Run 内部的并行用 asyncio。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day190_worker_pool.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 190        # 打开这一天
node study-days/day.js 190 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day190_worker_pool.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class FakeTimeLoop` |
| 9 | `def __init__()` |
| 12 | `def select()` |
| 18 | `def time()` |
| 23 | `class Job` |
| 33 | `def worker()` |
| 58 | `def run_pool()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 任务队列 + Worker 池：N 个 Worker 抢同一个队列，失败重新入队，超过次数进死信，最后优雅停机
import asyncio
import selectors
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 7～16 行

```python
class FakeTimeLoop(asyncio.SelectorEventLoop):
    """假时钟：没事可做时直接把时间拨到下一个定时器，sleep(10) 瞬间完成，顺序完全确定"""
    def __init__(self) -> None:
        self.now, sel = 0.0, selectors.DefaultSelector()
        real = sel.select
        def select(timeout=None):
            self.now += timeout or 0          # 不真等，直接快进
            return real(0)
        sel.select = select
        super().__init__(sel)
```

#### 第 3 段 · 原文件第 18～19 行

```python
    def time(self) -> float:
        return self.now
```

#### 第 4 段 · 原文件第 22～27 行

```python
@dataclass
class Job:
    name: str
    cost: float          # 执行需要的秒数（假时钟）
    fail_times: int = 0  # 前几次执行会失败（模拟模型接口 502）
    attempts: int = 0
```

#### 第 5 段 · 原文件第 30 行

```python
MAX_ATTEMPTS = 3
```

#### 第 6 段 · 原文件第 33～48 行

```python
async def worker(wid: str, q: asyncio.Queue[Job], done: list[str], dead: list[str], verbose: bool) -> None:
    loop = asyncio.get_running_loop()
    while True:
        job = await q.get()                   # 队列空时挂起等待，不占 CPU
        job.attempts += 1
        try:
            await asyncio.sleep(job.cost)
            if job.attempts <= job.fail_times:
                raise RuntimeError("502")
            done.append(job.name)
            if verbose:
                print(f"  t={loop.time():4.1f} {wid} 完成 {job.name}（第 {job.attempts} 次）")
        except RuntimeError:
            if job.attempts < MAX_ATTEMPTS:
                q.put_nowait(job)             # 重新入队，排到队尾
                if verbose:
```

#### 第 7 段 · 原文件第 49～55 行

```python
                    print(f"  t={loop.time():4.1f} {wid} {job.name} 失败，重新入队")
            else:
                dead.append(job.name)         # 进死信队列，等人工处理
                if verbose:
                    print(f"  t={loop.time():4.1f} {wid} {job.name} 失败 {job.attempts} 次，进死信")
        finally:
            q.task_done()                     # 每个 get 都要配一个 task_done，否则 join 永远不返回
```

#### 第 8 段 · 原文件第 58～71 行

```python
async def run_pool(n_workers: int, verbose: bool) -> None:
    jobs = [Job("A", 2), Job("B", 1), Job("C", 3), Job("D", 1, fail_times=1), Job("E", 2), Job("F", 1, fail_times=9)]
    q: asyncio.Queue[Job] = asyncio.Queue()
    for j in jobs:
        q.put_nowait(j)
    done: list[str] = []
    dead: list[str] = []
    workers = [asyncio.create_task(worker(f"w{i}", q, done, dead, verbose)) for i in range(1, n_workers + 1)]
    await q.join()                            # 等所有任务（包括重新入队的）都处理完
    for w in workers:
        w.cancel()                            # 优雅停机：队列清空后再取消 Worker
    await asyncio.gather(*workers, return_exceptions=True)
    loop = asyncio.get_running_loop()
    print(f"{n_workers} 个 Worker：总耗时 {loop.time():.1f}s，完成 {sorted(done)}，死信 {dead}")
```

#### 第 9 段 · 原文件第 74～75 行

```python
asyncio.run(run_pool(1, verbose=False), loop_factory=FakeTimeLoop)
asyncio.run(run_pool(3, verbose=True), loop_factory=FakeTimeLoop)
```

### 参考输出（你的程序最后应该打印出这些）

```text
1 个 Worker：总耗时 13.0s，完成 ['A', 'B', 'C', 'D', 'E']，死信 ['F']
  t= 1.0 w2 完成 B（第 1 次）
  t= 2.0 w1 完成 A（第 1 次）
  t= 2.0 w2 D 失败，重新入队
  t= 3.0 w3 完成 C（第 1 次）
  t= 3.0 w2 F 失败，重新入队
  t= 4.0 w1 完成 E（第 1 次）
  t= 4.0 w3 完成 D（第 2 次）
  t= 4.0 w2 F 失败，重新入队
  t= 5.0 w2 F 失败 3 次，进死信
3 个 Worker：总耗时 5.0s，完成 ['A', 'B', 'C', 'D', 'E']，死信 ['F']
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，1 个 Worker 的总耗时是？

- A. 10.0s
- B. 13.0s
- C. 5.0s

<details><summary>答案与解析</summary>

**正确答案：B**。A2 + B1 + C3 + D1×2（失败 1 次）+ E2 + F1×3 = 13 秒，串行执行就是工作量之和。

</details>

### 2. 先作答

# 3 个 Worker 时，F 的结局是？

- A. 第 3 次成功
- B. 失败 3 次进死信
- C. 一直重试直到成功

<details><summary>答案与解析</summary>

**正确答案：B**。F 的 fail_times=9，MAX_ATTEMPTS=3，第 3 次失败后进 dead 列表。

</details>

### 3. 先作答

如果把 finally 里的 q.task_done() 删掉，会怎样？

- A. 没有影响
- B. q.join() 永远不返回，程序卡住
- C. Worker 会自动退出

<details><summary>答案与解析</summary>

**正确答案：B**。join 要等未完成计数归零，每个 get 都必须配一个 task_done。

</details>

### 4. 先作答

每秒来 2 个 Run，每个平均执行 30 秒，大约需要多少并发？

- A. 15
- B. 60
- C. 2

<details><summary>答案与解析</summary>

**正确答案：B**。利特尔法则：并发数 ≈ 到达率 × 平均处理时间 = 2 × 30 = 60。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Worker 池保证可靠的关键做法？</summary>

处理完再 ack，崩溃时任务重新投递；失败分类，可重试的指数退避加抖动，超过次数进死信；停机先停止领取再处理完或释放手上任务。

</details>

<details><summary>2. Worker 数量怎么估？</summary>

利特尔法则：并发数 ≈ 到达率 × 平均处理时间；IO 密集用协程，CPU 密集用进程，同时受模型 API 速率限制约束。

</details>

## 动手任务

在今天代码基础上：① 重试时不再立即放回队尾，而是等待 `2 ** (attempts - 1)` 秒后再放回（用 `asyncio.create_task` 包一个"先 sleep 再 put"的协程，注意 `task_done` 的计数）；② 区分错误：再加一个任务 G，抛 `ValueError("参数错误")`，它不重试直接进死信。打印 3 个 Worker 的总耗时和死信列表。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了任务队列和 Worker 池，用 asyncio.Queue 和假时钟写了重试、死信和优雅停机（粘贴代码）。请你扮演后端面试官考我：ack 的时机、哪些错误该重试、Worker 数量怎么估、K8s 滚动发布时正在执行的 Agent 任务怎么办、进程内队列和 Redis Streams 的区别。每次只问一个问题，听完回答再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 190 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day189](../Day189/README.md) ｜ [总目录](../INDEX.md) ｜ [Day191 →](../Day191/README.md)
