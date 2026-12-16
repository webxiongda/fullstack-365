# Day 232 · 任务队列：Celery 与 arq 选型

> 第 34 周 · 异步任务与部署 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-09（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清为什么要用任务队列，看懂 Broker / Worker / 结果后端的分工，并在 Celery 和 arq 之间做出有理由的选择

**为什么值得学**：Agent 一次运行动辄几十秒到几分钟，不能放在 HTTP 请求里同步跑；"API 只投递、Worker 执行"是 YokeAgent 的核心架构，也是面试必问的选型题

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
- `node study-days/day.js 232`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 232 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 232 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 232 天：任务队列：Celery 与 arq 选型」，阶段目标：能说清为什么要用任务队列，看懂 Broker / Worker / 结果后端的分工，并在 Celery 和 arq 之间做出有理由的选择。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么要用任务队列？
2. Celery 和 arq 怎么选？
3. Celery 的 acks_late 是干什么的？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 任务队列 | 把"要做的事"先存起来，由后台进程慢慢做，接口立刻返回 |
| Broker 消息中间人 | 存放待执行任务的地方，常用 Redis 或 RabbitMQ |
| Worker | 常驻的后台进程，从 Broker 取任务执行，可以开多个横向扩展 |
| Result Backend 结果后端 | 存任务状态和结果的地方，前端靠它查进度 |
| ack 确认 | Worker 告诉 Broker"这条处理完了，可以删了"；没 ack 的消息会被重新投递 |
| prefetch 预取 | Worker 一次从 Broker 拿几条，拿多了会让长任务排在一个 Worker 上干等 |

**结论**：任务队列把"接收请求"和"执行任务"拆开：API 只负责**落库 + 投递 + 返回 task_id**，执行交给 Worker。这样长任务不阻塞请求、Worker 可以单独扩容、失败可以重试。前端类比：就像把重计算丢给 Web Worker，主线程立刻响应，结果通过 postMessage 回来，只不过这里的"消息通道"是 Redis。

**1. 什么时候必须上队列**

- 耗时超过 1～2 秒：调大模型、解析 PDF、跑一次 Agent、生成报告。
- 可以失败重试的：发邮件、调第三方 Webhook。
- 要削峰的：瞬间来了 1000 个任务，Worker 按自己的能力慢慢消化。
- 定时任务：每天凌晨清理过期数据（Celery beat / arq cron）。

**2. 一个任务的完整链路**

```
POST /tasks  →  INSERT tasks(status='pending')  →  投递 task_id 到 Broker  →  返回 202 {task_id}
Worker:  从 Broker 取 task_id → UPDATE status='running' → 执行 → status='succeeded' / 'failed' → ack
前端:    轮询 GET /tasks/{id}，或者订阅 SSE / WebSocket 推送（第 38 周）
```

- **队列里只放 id**，任务详情放数据库。消息越小越好，而且数据库是唯一可信的状态来源。
- 先落库再投递：投递失败时数据库里有一条 pending 记录，可以用定时任务补投。反过来先投递再落库，Worker 可能取到任务却查不到记录。
- 接口返回 **202 Accepted**，表示"收到了，在处理"，比 200 更准确。

**3. 选型对比**

|  | Celery | arq | taskiq / Dramatiq |
| --- | --- | --- | --- |
| 编程模型 | 同步为主，async 支持弱 | 原生 asyncio | taskiq 原生 async；Dramatiq 同步 |
| Broker | RabbitMQ、Redis、SQS 等 | 只支持 Redis | 多种 |
| 功能 | 最全：重试、定时、任务编排（chain / group / chord）、监控 Flower | 精简：重试、延迟、定时、job_id 去重 | 介于两者之间 |
| 上手成本 | 配置项多，坑也多 | 一个文件就能跑 | 中等 |
| 维护状态 | 社区大，长期维护 | 官方仓库标注为**只做维护**（maintenance only） | 活跃 |

**YokeAgent 的选择**：代码全是 async（FastAPI + SQLAlchemy async + httpx），M34 用 **arq**，API 最简单、和 asyncio 一致，学习成本最低；但它只做维护，所以把队列调用封装在 `TaskQueue` 接口后面，以后换 taskiq 或 Celery 只改一个文件。第 27 周做长任务持久化执行时，再对比 Temporal 这类工作流引擎。面试时说清"为什么选、有什么风险、怎么留退路"，比选哪个更重要。

**4. arq 写法**

```
# yoke/worker.py
from arq.connections import RedisSettings

async def run_agent(ctx: dict, task_id: str) -> str:
    db = ctx["db"]                       # on_startup 里创建的连接池
    ...                                  # 状态改 running → 执行 → 改 succeeded
    return "ok"

async def startup(ctx: dict) -> None:
    ctx["db"] = await create_db_pool()

class WorkerSettings:
    functions = [run_agent]
    on_startup = startup
    redis_settings = RedisSettings(host="redis")
    max_jobs = 10          # 单个 Worker 同时跑的任务数
    job_timeout = 600      # 单个任务最长 10 分钟

# API 里投递：_job_id 相同的任务不会重复入队
pool = await create_pool(RedisSettings(host="redis"))
await pool.enqueue_job("run_agent", task_id, _job_id=f"task:{task_id}")
# 启动 Worker：arq yoke.worker.WorkerSettings
```

**5. Celery 写法（对照着看）**

```
app = Celery("yoke", broker="redis://redis:6379/0", backend="redis://redis:6379/1")
app.conf.update(task_acks_late=True, worker_prefetch_multiplier=1)   # 执行完才 ack，一次只取一条

@app.task(bind=True, max_retries=3)
def parse_pdf(self, file_id: str) -> None: ...

parse_pdf.delay("f1")
# 启动：celery -A yoke.celery_app worker -l info --concurrency 4
```

**几个高频坑**：① Celery 默认"取到就 ack"，Worker 崩了任务就丢了，要开 `acks_late`；② 预取太多导致长任务堆在一个 Worker 上，长任务设 prefetch=1；③ Redis 做 Broker 时，未 ack 的消息超过 `visibility_timeout` 会被重新投递，任务比它长就会被执行两次，所以**任务必须幂等**（明天讲）。

**面试这样答：**耗时任务我不放在请求里同步执行，而是 API 先落库再投递 task_id，返回 202，Worker 从 Broker 取任务执行并更新状态，前端轮询或订阅推送。选型上 Celery 功能最全、生态大但偏同步、配置复杂；arq 原生 asyncio、只依赖 Redis、非常轻，适合全 async 的 FastAPI 项目，缺点是只做维护。YokeAgent 用 arq，并把队列封装在接口后面方便替换。另外要注意 ack 时机和可见性超时，消息至少投递一次，所以任务必须幂等。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day50_task_queue.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 232        # 打开这一天
node study-days/day.js 232 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day50_task_queue.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class Task` |
| 20 | `def submit()` |
| 28 | `def worker()` |
| 39 | `def main()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 用 asyncio.Queue 模拟"API 投递 → Broker → Worker 执行 → 结果后端"，看清任务队列的分工
import asyncio
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 6～14 行

```python
@dataclass
class Task:
    id: str
    name: str
    cost: float  # 模拟执行耗时（秒）
    status: str = "pending"
    result: str | None = None
    worker: str | None = None
    log: list[str] = field(default_factory=list)
```

#### 第 3 段 · 原文件第 17 行

```python
RESULTS: dict[str, Task] = {}  # 结果后端：真实项目里是 Redis / PostgreSQL
```

#### 第 4 段 · 原文件第 20～25 行

```python
def submit(broker: asyncio.Queue, name: str, cost: float) -> dict:
    """API 层只做两件事：落库（这里是 RESULTS）+ 投递，然后立刻返回 task_id"""
    task = Task(id=f"t{len(RESULTS) + 1}", name=name, cost=cost)
    RESULTS[task.id] = task
    broker.put_nowait(task.id)  # 队列里只放 id，任务详情从结果后端读
    return {"task_id": task.id, "status": task.status}
```

#### 第 5 段 · 原文件第 28～36 行

```python
async def worker(name: str, broker: asyncio.Queue, done_order: list[str]) -> None:
    while True:
        task_id = await broker.get()
        task = RESULTS[task_id]
        task.status, task.worker = "running", name
        await asyncio.sleep(task.cost)  # 真实场景：调大模型、解析文档、跑 Agent
        task.status, task.result = "succeeded", f"{task.name} 完成"
        done_order.append(task_id)
        broker.task_done()  # 相当于 ack：告诉 Broker 这条处理完了
```

#### 第 6 段 · 原文件第 39～45 行

```python
async def main() -> None:
    broker: asyncio.Queue[str] = asyncio.Queue()
    print("API 返回:", submit(broker, "解析 PDF", 0.06))
    print("API 返回:", submit(broker, "生成周报", 0.02))
    print("API 返回:", submit(broker, "跑 Agent", 0.10))
    print("API 返回:", submit(broker, "发通知", 0.02))
    print("投递后队列长度:", broker.qsize(), "t1 状态:", RESULTS["t1"].status)
```

#### 第 7 段 · 原文件第 47～52 行

```python
    done_order: list[str] = []
    workers = [asyncio.create_task(worker(f"w{i}", broker, done_order)) for i in (1, 2)]
    await broker.join()  # 等队列里所有任务都 task_done
    for w in workers:
        w.cancel()  # Worker 是常驻循环，结束演示时取消
    await asyncio.gather(*workers, return_exceptions=True)
```

#### 第 8 段 · 原文件第 54～56 行

```python
    print("完成顺序:", done_order)
    for t in RESULTS.values():
        print(f"{t.id} {t.name} {t.status} by {t.worker}")
```

#### 第 9 段 · 原文件第 59 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
API 返回: {'task_id': 't1', 'status': 'pending'}
API 返回: {'task_id': 't2', 'status': 'pending'}
API 返回: {'task_id': 't3', 'status': 'pending'}
API 返回: {'task_id': 't4', 'status': 'pending'}
投递后队列长度: 4 t1 状态: pending
完成顺序: ['t2', 't1', 't4', 't3']
t1 解析 PDF succeeded by w1
t2 生成周报 succeeded by w2
t3 跑 Agent succeeded by w2
t4 发通知 succeeded by w1
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print(submit(broker, "解析 PDF", 0.06))
print(RESULTS["t1"].status)   # Worker 还没启动
```

- A. running
- B. pending
- C. succeeded

<details><summary>答案与解析</summary>

**正确答案：B**。API 只落库和投递，立刻返回；Worker 还没取走任务，状态是 pending。

</details>

### 2. 看代码，猜输出

```python
# 2 个 Worker，任务耗时：t1=0.06 t2=0.02 t3=0.10 t4=0.02
print("完成顺序:", done_order)
```

- A. ['t1', 't2', 't3', 't4']
- B. ['t2', 't1', 't4', 't3']
- C. ['t2', 't4', 't1', 't3']

<details><summary>答案与解析</summary>

**正确答案：B**。w1 拿 t1、w2 拿 t2；w2 在 0.02 做完 t2 后拿 t3（到 0.12 结束）；w1 在 0.06 做完 t1 后拿 t4（到 0.08 结束）。

</details>

### 3. 先作答

项目全部是 async 代码（FastAPI + SQLAlchemy async），只想要重试和延迟任务，又想少写配置，优先考虑？

- A. Celery
- B. arq 或 taskiq
- C. 自己用 threading 写

<details><summary>答案与解析</summary>

**正确答案：B**。arq / taskiq 原生 asyncio，配置少；Celery 功能全但偏同步、配置多。

</details>

### 4. 先作答

为什么投递到队列里的通常只是 task_id？

- A. Redis 存不下 JSON
- B. 消息越小越好，任务详情和状态以数据库为准
- C. 为了加密

<details><summary>答案与解析</summary>

**正确答案：B**。数据库是唯一可信的状态来源；消息只带 id，重投、补投时也不会出现两份数据不一致。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么要用任务队列？</summary>

把接收请求和执行任务解耦：接口不被长任务阻塞、Worker 可单独扩容、失败可重试、能削峰和做定时任务。

</details>

<details><summary>2. Celery 和 arq 怎么选？</summary>

Celery 功能最全、Broker 多、生态大，但偏同步、配置复杂；arq 原生 asyncio、只依赖 Redis、轻量，但只做维护。全 async 小团队选 arq 并封装接口留退路。

</details>

<details><summary>3. Celery 的 acks_late 是干什么的？</summary>

任务执行完才 ack；默认取到就 ack，Worker 崩溃会丢任务。开了 acks_late 后可能重复执行，所以任务要幂等。

</details>

## 动手任务

改今天的代码：① 加一个 `max_concurrency` 参数，启动 3 个 Worker，投递 6 个任务，打印每个任务被哪个 Worker 执行；② 加 `GET` 风格的查询函数 `query(task_id)` 返回状态和结果；③ 让"跑 Agent"任务在执行中抛异常，Worker 把状态记为 `failed` 并记录错误，且其他任务不受影响（提示：try / except 包住执行，别忘了 `task_done`）。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在给一个全 async 的 FastAPI 项目选任务队列，候选是 Celery、arq、taskiq。请你扮演技术负责人，先问我 3 个能决定选型的问题（比如任务时长、是否需要编排、团队熟悉度），根据我的回答再追问风险和退路。不要直接告诉我选哪个，让我自己得出结论后你再点评。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 232 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day231](../Day231/README.md) ｜ [总目录](../INDEX.md) ｜ [Day233 →](../Day233/README.md)
