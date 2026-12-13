# Day 191 · 并发控制与公平调度

> 第 28 周 · 并发与调度 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-06-22（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能实现按租户轮转的公平调度和每租户并发上限，用数据说明 FIFO 为什么会饿死小租户，并说清加权公平和"按成本公平"的做法

**为什么值得学**：多租户平台最怕一个大客户一次提交几百个任务，把所有 Worker 占满，其他客户全在排队；M28 第一条验收就是"一个租户提交 100 个任务不会饿死其他租户"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 为什么全局 Semaphore 不够？
2. 公平调度怎么做？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 并发上限 | 同一时刻最多跑多少个任务，可以有全局、每租户、每用户多层 |
| 饥饿 Starvation | 某些任务一直轮不到执行，等待时间不受控制 |
| 轮转 Round Robin | 每个租户一条子队列，轮流从每个租户取一个任务 |
| 加权公平 | 付费高的租户每轮多取几个，比例按权重分配 |
| 工作保持 Work-conserving | 有空闲资源时不让它闲着，允许某个租户临时超额使用 |

**结论**：第 26 天的 Semaphore 只管"总共跑几个"，不管"给谁跑"。全局 FIFO 下，A 先提交 12 个、B 后提交 3 个，B 要等 A 全部跑完，平均 5.0 秒才完成；改成**按租户轮转**后，B 平均 1.7 秒就完成了，A 的总完成时间只从 4 秒变成 5 秒。公平调度的本质是：**先在租户之间分配，再在租户内部排队**。

**1. 今天代码的三组数据**

| 策略 | A 最后完成 | B 的完成时间 | 说明 |
| --- | --- | --- | --- |
| 全局 FIFO | 4s | [5, 5, 5]，平均 5.0s | B 被饿着，等 A 的 12 个全跑完 |
| 轮转，每租户上限 99 | 5s | [1, 2, 2]，平均 1.7s | B 一提交就能分到 Worker |
| 轮转，每租户上限 2 | 7s | [1, 2, 2]，平均 1.7s | B 跑完后只剩 A，但 A 最多占 2 个 Worker，第 3 个 Worker 闲着 |

第三行说明了一个取舍：**硬性的每租户上限会浪费资源**。改进做法是"工作保持"：有其他租户排队时严格按上限，没人排队时允许超额借用，有人来了再让出来（新任务不再分给超额租户，已经在跑的跑完为止）。

**2. 代码怎么实现的**

- 每个租户一个 `deque`，放在 `OrderedDict` 里，取完一个就 `move_to_end`，下次轮到下一个租户；
- 取任务时跳过"已经达到每租户上限"的租户；
- 没有可取的任务时，Worker 在 `asyncio.Condition` 上等待；任务完成时 `notify_all` 唤醒，因为名额空出来了。这和 JS 里"等一个事件再继续"的写法类似。

**3. 公平按什么算**

| 维度 | 问题 | 做法 |
| --- | --- | --- |
| 按任务个数 | A 的任务都很大（每个 10 万 token），B 的很小，个数公平不等于资源公平 | 按**成本**记账：每个租户累计消耗（token 或执行秒数），下一个给累计消耗最少的租户（类似 Deficit Round Robin） |
| 按付费等级 | 企业版和免费版应该不一样 | 加权：企业版权重 4，免费版权重 1，每轮按权重取 |
| 多层 | 一个租户里也有一个用户狂提交 | 全局 → 租户 → 用户 → 单个 Run 内的工具并发，每层都有上限 |

**4. 分布式下怎么做**：Worker 在多台机器上时，轮转状态要放到共享存储里。

- **Redis**：每个租户一个 list `q:{tenant}`；再维护一个"活跃租户"list，`LMOVE tenants tenants LEFT RIGHT` 原子地把队首租户挪到队尾并返回它，就完成了一次轮转；每租户并发计数用 `INCR / DECR`（配合过期时间防止 Worker 崩溃后计数泄漏）。
- **PostgreSQL**：用窗口函数给每个租户的任务编号 `row_number() OVER (PARTITION BY tenant_id ORDER BY created_at)`，按编号从小到大领取，相当于每个租户的第 1 个任务排在所有人的第 2 个任务前面。

**5. 前端类比**：React 的调度器给更新分优先级，用户输入不会被一个长列表渲染饿死；浏览器的 HTTP/2 多路复用让一个连接上的多个请求交替传输，大文件下载不会卡住小接口。都是"别让一个大活霸占资源"。

**在 YokeAgent 里**：每个 Run 带 `tenant_id`；调度器先按租户轮转（带权重），再在租户内按优先级（第 193 天）取；每租户并发上限写在租户配置里（第 33 周的多租户配置），有空闲时允许借用。

**面试这样答：**全局信号量只能限制总并发，不保证公平，FIFO 下大租户一次提交上百个任务会饿死小租户。我的做法是每个租户一条子队列，调度器按租户轮转取任务，并给每个租户设并发上限；为了不浪费资源，没有其他租户排队时允许超额借用。公平的维度最好按成本而不是个数，按租户累计 token 或执行时间，优先给消耗少的；付费等级用权重区分。分布式下用 Redis 的 LMOVE 做租户轮转、INCR 做并发计数，或者用 PostgreSQL 窗口函数按租户内序号领取。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day191_fair_scheduler.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 191        # 打开这一天
node study-days/day.js 191 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day191_fair_scheduler.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class FakeTimeLoop` |
| 9 | `def __init__()` |
| 12 | `def select()` |
| 17 | `def time()` |
| 20 | `class FairQueue` |
| 22 | `def __init__()` |
| 29 | `def put()` |
| 33 | `def _pick()` |
| 42 | `def get()` |
| 49 | `def done()` |
| 55 | `def simulate()` |
| 62 | `def worker()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 公平调度：大租户一次提交 12 个任务，小租户 3 个。FIFO 会让小租户干等，按租户轮转 + 每租户并发上限就不会
import asyncio
import selectors
from collections import OrderedDict, deque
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

#### 第 3 段 · 原文件第 20～27 行

```python
class FairQueue:
    """每个租户一条子队列，轮流取；fair=False 时退化成一条全局 FIFO"""
    def __init__(self, fair: bool, per_tenant_limit: int) -> None:
        self.fair, self.limit = fair, per_tenant_limit
        self.queues: OrderedDict[str, deque[str]] = OrderedDict()
        self.fifo: deque[tuple[str, str]] = deque()
        self.running: dict[str, int] = {}             # 每个租户正在跑几个
        self.cond = asyncio.Condition()
```

#### 第 4 段 · 原文件第 29～31 行

```python
    def put(self, tenant: str, job: str) -> None:   # 同一个线程里同步调用，不需要加锁
        self.queues.setdefault(tenant, deque()).append(job)
        self.fifo.append((tenant, job))
```

#### 第 5 段 · 原文件第 33～40 行

```python
    def _pick(self) -> tuple[str, str] | None:
        if not self.fair:
            return self.fifo.popleft() if self.fifo else None
        for tenant in list(self.queues):            # 按轮转顺序找第一个"有活且没超并发上限"的租户
            if self.queues[tenant] and self.running.get(tenant, 0) < self.limit:
                self.queues.move_to_end(tenant)     # 取完挪到队尾，下次轮到别人
                return tenant, self.queues[tenant].popleft()
        return None
```

#### 第 6 段 · 原文件第 42～47 行

```python
    async def get(self) -> tuple[str, str]:
        async with self.cond:
            while (item := self._pick()) is None:
                await self.cond.wait()                  # 没有可取的任务就睡，等 done() 唤醒
            self.running[item[0]] = self.running.get(item[0], 0) + 1
            return item
```

#### 第 7 段 · 原文件第 49～52 行

```python
    async def done(self, tenant: str) -> None:
        async with self.cond:
            self.running[tenant] -= 1
            self.cond.notify_all()                  # 名额空出来了，唤醒等待的 Worker
```

#### 第 8 段 · 原文件第 55～60 行

```python
async def simulate(fair: bool, limit: int) -> None:
    loop, q = asyncio.get_running_loop(), FairQueue(fair, per_tenant_limit=limit)
    finish: dict[str, list[float]] = {}
    for tenant, n in [("tenant-A", 12), ("tenant-B", 3)]:   # A 先一口气提交 12 个，B 后提交 3 个
        for i in range(n):
            q.put(tenant, f"{tenant[-1]}{i}")
```

#### 第 9 段 · 原文件第 62～67 行

```python
    async def worker() -> None:
        while True:
            tenant, job = await q.get()
            await asyncio.sleep(1)                  # 每个任务 1 秒
            finish.setdefault(tenant, []).append(loop.time())
            await q.done(tenant)
```

#### 第 10 段 · 原文件第 69～76 行

```python
    workers = [asyncio.create_task(worker()) for _ in range(3)]  # 全局并发上限 = 3 个 Worker
    while sum(map(len, finish.values())) < 15:
        await asyncio.sleep(0.5)
    for w in workers:
        w.cancel()
    a, b = finish["tenant-A"], finish["tenant-B"]
    name = f"轮转，每租户上限 {limit}" if fair else "全局 FIFO"
    print(f"{name}: A 最后完成 {max(a):.0f}s | B 完成于 {b} 平均 {sum(b) / 3:.1f}s")
```

#### 第 11 段 · 原文件第 79～80 行

```python
for fair, limit in [(False, 99), (True, 99), (True, 2)]:
    asyncio.run(simulate(fair, limit), loop_factory=FakeTimeLoop)
```

### 参考输出（你的程序最后应该打印出这些）

```text
全局 FIFO: A 最后完成 4s | B 完成于 [5.0, 5.0, 5.0] 平均 5.0s
轮转，每租户上限 99: A 最后完成 5s | B 完成于 [1.0, 2.0, 2.0] 平均 1.7s
轮转，每租户上限 2: A 最后完成 7s | B 完成于 [1.0, 2.0, 2.0] 平均 1.7s
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，全局 FIFO 时 B 的平均完成时间？

- A. 1.7s
- B. 5.0s
- C. 4.0s

<details><summary>答案与解析</summary>

**正确答案：B**。A 的 12 个任务先占满 3 个 Worker 跑 4 轮，B 的 3 个在第 5 秒才一起完成。

</details>

### 2. 先作答

# 轮转 + 每租户上限 2 时，A 最后完成为什么从 5s 变成 7s？

- A. B 的任务变慢了
- B. B 跑完后只剩 A，A 最多占 2 个 Worker，第 3 个 Worker 空闲
- C. 轮转算法本身有开销

<details><summary>答案与解析</summary>

**正确答案：B**。硬上限在没人竞争时也生效，浪费了资源；改进是工作保持，没人排队时允许借用。

</details>

### 3. 先作答

A 的任务每个消耗 10 万 token，B 的每个 1 千 token，按"任务个数"轮转会怎样？

- A. 完全公平
- B. 个数相同但 A 实际占用的资源多得多，应该按成本记账
- C. B 会被饿死

<details><summary>答案与解析</summary>

**正确答案：B**。个数公平不等于资源公平，按累计 token 或执行时间分配更合理（类似 Deficit Round Robin）。

</details>

### 4. 先作答

Redis 里用哪个命令一步完成"取出队首租户并挪到队尾"？

- A. LPOP
- B. LMOVE tenants tenants LEFT RIGHT
- C. SADD

<details><summary>答案与解析</summary>

**正确答案：B**。LMOVE 对同一个 list 操作就是原子轮转，返回被挪动的那个租户。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么全局 Semaphore 不够？</summary>

它只限制总并发，不管分给谁；FIFO 下大租户一次提交很多任务，小租户要等它全部跑完，出现饥饿。

</details>

<details><summary>2. 公平调度怎么做？</summary>

每个租户一条子队列，按租户轮转（可加权），每租户设并发上限；没人竞争时允许借用；公平最好按 token 或执行时间等成本计算。

</details>

## 动手任务

在今天代码基础上：① 给租户加权重 `{"tenant-A": 1, "tenant-B": 2}`，每轮从 B 取 2 个、从 A 取 1 个，打印 B 的完成时间；② 实现"工作保持"：只有当其他租户有排队任务时，才对 A 执行每租户上限 2，否则不限。验证上限 2 时 A 的最后完成时间回到 5s。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了多租户公平调度，写了全局 FIFO 和按租户轮转的对比（粘贴代码和输出）。请你扮演多租户 SaaS 平台的架构师问我：为什么 FIFO 会饿死小租户、每租户上限的副作用、按个数公平和按成本公平的区别、分布式下怎么实现轮转、Worker 崩溃后并发计数怎么不泄漏。每次一个问题，等我回答后再追问，不要直接告诉我答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 191 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day190](../Day190/README.md) ｜ [总目录](../INDEX.md) ｜ [Day192 →](../Day192/README.md)
