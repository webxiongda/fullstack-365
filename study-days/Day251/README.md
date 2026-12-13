# Day 251 · 项目 M36：Agent 平台 v3 + 压测

> 第 36 周 · Agent 工程化面试串讲 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-08-21（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M36：给 YokeAgent 做压测：模型换成模拟真实时延的 mock，压 100 个并发任务，报告吞吐、P95、错误率，找到至少 1 个瓶颈并优化，给出优化前后的数据对比

**为什么值得学**：压测报告是"做过生产系统"最硬的证据；面试讲法是"压测时把模型换成 mock，测的是平台本身的调度和存储能力，瓶颈最后定位在数据库连接池"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M36 压测报告包含哪些内容？
2. M36 找到的瓶颈和解决办法？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M36：Agent 平台 v3 + 压测**，技术栈 **locust**。交付物：压测 100 个并发任务（模型用 mock），写压测报告：瓶颈、改进、数据。验收标准（和"项目"页一致）：① mock 模型服务模拟真实时延；② 报告包含吞吐、P95、错误率；③ 找出至少 1 个瓶颈并优化；④ 优化前后数据对比。下面 7 步按顺序做。

**第 1 步：mock 模型服务（30 分钟）**：写一个 OpenAI 兼容的假服务（第 9 周写过 SSE 假服务），时延按真实分布：大部分 0.6～1.5 秒，5% 长尾 4 秒，可选按比例返回 429。模型网关加配置 `LLM_BASE_URL` 指向它。**关键点**：时延分布要接近线上（用 M30 的 Trace 数据算），否则压出来的结论没意义；mock 服务自己不能成为瓶颈，单独压一下确认它扛得住。

**第 2 步：定义场景和指标（15 分钟）**

| 项 | 定义 |
| --- | --- |
| 场景 | 100 个任务在 5 秒内均匀提交，每个任务 3 步（模型调用 + 写步骤记录） |
| 吞吐 | 成功任务数 ÷ 压测总时长（个 / 秒） |
| 时延 | 任务端到端：Run 的 created_at 到 finished_at，看 P50 / P95 |
| 错误率 | 失败任务 ÷ 总任务，失败要按原因分组 |

**坑**：locust 默认统计的是每个 HTTP 请求的时延，`POST /runs` 只是入队，几十毫秒就返回；任务端到端时延要从 Run 表算，或者在脚本里轮询到完成。

**第 3 步：locust 脚本（30 分钟）**（以你安装的 locust 版本文档为准）：

```
from locust import HttpUser, task, between

class RunUser(HttpUser):
    wait_time = between(0.5, 1.5)

    @task
    def create_and_wait(self):
        r = self.client.post("/runs", json={"agent": "demo", "input": "压测任务"}, name="POST /runs")
        run_id = r.json()["run_id"]
        for _ in range(60):                       # 最多轮询 60 次
            with self.client.get(f"/runs/{run_id}", name="GET /runs/:id", catch_response=True) as resp:
                status = resp.json()["status"]
                if status in ("succeeded", "failed"):
                    if status == "failed":
                        resp.failure("run failed")
                    return
            self.wait()

# locust -f locustfile.py --headless -u 100 -r 20 -t 3m --host http://127.0.0.1:8000 --csv out/v1
```

`-u 100` 是 100 个并发用户，`-r 20` 每秒启动 20 个，`--csv` 导出结果。

**第 4 步：先跑基线，同时看内部指标（30 分钟）**：只看 locust 的数字找不到瓶颈，同时记录：队列长度、Worker 忙碌数、数据库连接池（SQLAlchemy 的 `engine.pool.status()` 能看到已签出的连接数）、模型网关的令牌桶等待时间、PostgreSQL 的活跃连接数。哪个资源先到 100%，哪个就是瓶颈。

**第 5 步：定位瓶颈（30 分钟）**：本项目的典型发现是**连接池**：v1 的 Worker 在任务开始时打开一个数据库会话，一直到任务结束才关闭，模型调用的几秒钟里连接也被占着。连接池 10 个，同时只能跑 10 个任务，其他任务拿连接超时，日志里是 SQLAlchemy 的 `QueuePool limit ... reached, connection timed out`。

**第 6 步：优化并复测（30 分钟）**：改成**只在写库时拿连接**：每一步用一个短事务 `async with session_factory() as s, s.begin():`，写完立即归还，模型调用期间不持有连接。对照实验也要做：只把连接池调大到 30，错误率下降但仍然有 22%，而且 PostgreSQL 的 max_connections 是有限的，多个 Worker 进程一乘就超了，这不是根治。

**第 7 步：写压测报告（15 分钟）**：模板如下，放进 `docs/loadtest/m36.md`：

```
1. 环境：机器配置、Worker 数、连接池大小、mock 时延分布
2. 场景：100 个任务 5 秒内提交，每任务 3 步
3. 结果表：版本 | 成功 | 错误率 | 吞吐 | P50 | P95
4. 瓶颈分析：现象（连接超时）→ 证据（连接池签出 10/10，Worker 空等）→ 根因（会话贯穿整个任务）
5. 优化：短事务，模型调用期间不持有连接
6. 对比：优化前后数据 + 说明
7. 局限：mock 不能反映真实模型的限流；单机压测；下一步
```

下面的代码是这个实验的**原理模拟**：用 asyncio + 虚拟时钟模拟 100 个任务、mock 模型时延和连接池，结果完全确定：v1（连接贯穿任务，池 10）成功 26 个、错误率 74%；只把池加到 30，错误率 22%；v2（只在写库时拿连接，池 10）100 个全部成功，吞吐 9.1 个 / 秒，P95 6.56 秒。注意 v1 的 P50 / P95 只统计了成功的任务，失败的任务被排除在外，所以对比时延时要同时看错误率。真实项目的数字以你自己压出来的为准。

**常见坑汇总**：只看 locust 的 HTTP 时延，没看任务端到端时延；mock 时延是常数，压不出长尾；压测机和被测服务在同一台机器上互相抢 CPU；没有预热就开始统计；只调大连接池"解决"了问题，没找根因；报告只有数字没有结论。

**面试这样答：**我给 YokeAgent 做过一次压测：把模型换成按线上时延分布返回的 mock 服务，这样测的是平台自己的调度和存储能力。100 个任务 5 秒内提交，看任务端到端的吞吐、P95 和错误率，同时盯队列长度、Worker 忙碌数和连接池。结果错误率很高，连接池一直是满的，根因是数据库会话贯穿整个任务，模型调用的几秒钟里也占着连接。只调大连接池错误率还有两成，而且受数据库连接数上限约束；改成每步短事务、只在写库时拿连接后，同样 10 个连接，100 个任务全部成功。报告里我也写了局限：单机、mock 模型，下一步在预发环境回放真实流量。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day251_m36_loadtest.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 251        # 打开这一天
node study-days/day.js 251 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day251_m36_loadtest.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class VirtualClockLoop` |
| 7 | `def __init__()` |
| 11 | `class Sel` |
| 12 | `def select()` |
| 18 | `def time()` |
| 22 | `def model_latency()` |
| 27 | `def run_task()` |
| 33 | `def db_write()` |
| 57 | `def p()` |
| 62 | `def bench()` |
| 73 | `def main()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# M36 压测最小闭环：100 个并发任务 + mock 模型（模拟真实时延）+ 数据库连接池，虚拟时钟算吞吐 / P95 / 错误率
import asyncio
import selectors
```

#### 第 2 段 · 原文件第 6～9 行

```python
class VirtualClockLoop(asyncio.SelectorEventLoop):
    def __init__(self) -> None:          # 假时钟：sleep 多久时间就跳多久，压测几秒钟的"虚拟时间"瞬间跑完
        self.now = 0.0
        loop = self
```

#### 第 3 段 · 原文件第 11～16 行

```python
        class Sel(selectors.SelectSelector):
            def select(self, timeout=None):
                if timeout and timeout > 0:
                    loop.now += timeout
                return []
        super().__init__(Sel())
```

#### 第 4 段 · 原文件第 18～19 行

```python
    def time(self) -> float:
        return self.now
```

#### 第 5 段 · 原文件第 22～24 行

```python
def model_latency(task: int, step: int) -> float:
    x = (task * 37 + step * 11) % 100              # 确定的"伪随机"：95% 落在 0.6～1.5s，5% 长尾 4s
    return 4.0 if x >= 95 else 0.6 + (x % 10) / 10
```

#### 第 6 段 · 原文件第 27～31 行

```python
async def run_task(i: int, pool: asyncio.Semaphore, hold_whole_task: bool) -> float | None:
    loop = asyncio.get_running_loop()
    start = loop.time()
    await asyncio.sleep(i * 0.05)                   # 5 秒内均匀到达 100 个任务
    arrive = loop.time()
```

#### 第 7 段 · 原文件第 33～39 行

```python
    async def db_write(secs: float) -> None:
        async with asyncio.timeout(3):              # 拿连接最多等 3 秒，超时算错误（像 QueuePool timeout）
            await pool.acquire()
        try:
            await asyncio.sleep(secs)
        finally:
            pool.release()
```

#### 第 8 段 · 原文件第 41～54 行

```python
    try:
        if hold_whole_task:                         # v1 的 bug：整个任务占着一个连接，模型调用期间也不放
            async with asyncio.timeout(3):
                await pool.acquire()
        try:
            for step in range(3):
                await asyncio.sleep(model_latency(i, step))           # mock 模型
                await asyncio.sleep(0.02) if hold_whole_task else await db_write(0.02)   # 写步骤记录
        finally:
            if hold_whole_task:
                pool.release()
    except TimeoutError:
        return None
    return loop.time() - arrive
```

#### 第 9 段 · 原文件第 57～59 行

```python
def p(values: list[float], q: float) -> float:      # nearest-rank 分位数
    s = sorted(values)
    return s[max(0, int(round(q * len(s))) - 1)]
```

#### 第 10 段 · 原文件第 62～70 行

```python
async def bench(name: str, hold: bool, pool_size: int) -> None:
    loop = asyncio.get_running_loop()
    t0 = loop.time()
    pool = asyncio.Semaphore(pool_size)
    res = await asyncio.gather(*(run_task(i, pool, hold) for i in range(100)))
    ok = [r for r in res if r is not None]
    span = loop.time() - t0
    print(f"{name} | 成功 {len(ok)} | 错误率 {1 - len(ok) / len(res):.0%} | 吞吐 {len(ok) / span:.1f}/s"
          f" | P50 {p(ok, 0.5):.2f}s | P95 {p(ok, 0.95):.2f}s")
```

#### 第 11 段 · 原文件第 73～76 行

```python
async def main() -> None:
    await bench("v1 连接占满整个任务", hold=True, pool_size=10)
    await bench("v1 连接池加到 30", hold=True, pool_size=30)
    await bench("v2 只在写库时拿连接", hold=False, pool_size=10)
```

#### 第 12 段 · 原文件第 79 行

```python
asyncio.run(main(), loop_factory=VirtualClockLoop)
```

### 参考输出（你的程序最后应该打印出这些）

```text
v1 连接占满整个任务 | 成功 26 | 错误率 74% | 吞吐 1.9/s | P50 6.03s | P95 9.32s
v1 连接池加到 30 | 成功 78 | 错误率 22% | 吞吐 5.8/s | P50 5.17s | P95 8.57s
v2 只在写库时拿连接 | 成功 100 | 错误率 0% | 吞吐 9.1/s | P50 3.36s | P95 6.56s
```

## 本周项目里程碑 M36

**Agent 平台 v3 + 压测** ｜ 技术栈：locust

压测 100 个并发任务（模型用 mock），写压测报告：瓶颈、改进、数据

验收标准：

- [ ] mock 模型服务模拟真实时延
- [ ] 报告包含吞吐、P95、错误率
- [ ] 找出至少 1 个瓶颈并优化
- [ ] 优化前后数据对比

**面试讲法**：压测时把模型换成 mock，测的是平台本身的调度和存储能力，瓶颈最后定位在数据库连接池。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，v2 的错误率和吞吐是？

- A. 错误率 22%，吞吐 5.8/s
- B. 错误率 0%，吞吐 9.1/s
- C. 错误率 74%，吞吐 1.9/s

<details><summary>答案与解析</summary>

**正确答案：B**。v2 只在写库时拿连接，每次只占 0.02 秒，10 个连接足够，100 个任务全部成功。

</details>

### 2. 先作答

# 为什么只把连接池从 10 调到 30，错误率仍有 22%？

- A. 连接池参数没有生效
- B. 每个任务仍然在整个执行期间占着一个连接，并发任务超过 30 个时还是要等，超过 3 秒就超时
- C. mock 模型变慢了

<details><summary>答案与解析</summary>

**正确答案：B**。根因是连接持有时间太长，调大池子只是推迟问题，而且受数据库 max_connections 限制。

</details>

### 3. 先作答

locust 报告里 POST /runs 的 P95 是 50ms，能说明任务 P95 是 50ms 吗？

- A. 能
- B. 不能，POST /runs 只是入队，任务端到端时延要从 Run 表的创建到完成时间算
- C. 能，只要没有报错

<details><summary>答案与解析</summary>

**正确答案：B**。异步任务的接口时延和任务时延是两回事，报告里要用端到端时延。

</details>

### 4. 先作答

压测时模型为什么要换成 mock？

- A. 真实模型太便宜
- B. 测的是平台本身的调度和存储能力，mock 时延可控、不花钱、不受厂商限流影响
- C. locust 不支持真实模型

<details><summary>答案与解析</summary>

**正确答案：B**。这是 M36 的面试讲法：把模型的不确定性去掉，才能看清平台自己的瓶颈。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M36 压测报告包含哪些内容？</summary>

环境、场景、结果表（成功、错误率、吞吐、P50、P95）、瓶颈分析（现象 → 证据 → 根因）、优化、前后对比、局限。

</details>

<details><summary>2. M36 找到的瓶颈和解决办法？</summary>

数据库会话贯穿整个任务，模型调用期间也占着连接，连接池耗尽导致超时；改成每步短事务、只在写库时拿连接，而不是单纯调大连接池。

</details>

## 动手任务

按上面 7 步完成 M36，提交到 YokeAgent 仓库，把压测报告放在 `docs/loadtest/m36.md`，README 里加一节"压测结果"放对比表和一句话结论。**验收标准**（和"项目"页一致）：① mock 模型服务模拟真实时延；② 报告包含吞吐、P95、错误率；③ 找出至少 1 个瓶颈并优化；④ 优化前后数据对比。附上 locust 的 csv 文件和连接池监控截图。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M36：用 mock 模型压了 100 个并发任务，发现数据库会话贯穿整个任务导致连接池耗尽，改成短事务后错误率从 74% 降到 0（粘贴压测报告和对比表）。请你像资深面试官做项目深挖：质疑我的 mock 时延分布是否可信、指标口径对不对（成功任务的 P95 有没有幸存者偏差）、为什么不直接调大连接池、单机压测的结论能不能推到生产。一次一个问题，只指出问题，不要替我给出结论。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 251 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day250](../Day250/README.md) ｜ [总目录](../INDEX.md) ｜ [Day252 →](../Day252/README.md)
