# Day 233 · 任务重试、幂等与死信

> 第 34 周 · 异步任务与部署 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-10（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计任务的重试策略（指数退避 + 抖动 + 上限），用幂等键防重复执行，失败超过上限进死信

**为什么值得学**：消息队列只能保证"至少投递一次"，不做幂等就会重复扣费、重复发邮件；M34 的验收标准就是"失败按指数退避重试 3 次，超过进入死信"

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
- `node study-days/day.js 233`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 233 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 233 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 233 天：任务重试、幂等与死信」，阶段目标：能设计任务的重试策略（指数退避 + 抖动 + 上限），用幂等键防重复执行，失败超过上限进死信。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 重试策略怎么设计？
2. 消费端幂等最稳的做法？
3. 死信队列的作用？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 指数退避 | 每次重试的等待时间翻倍：2s、4s、8s……给下游恢复的时间 |
| 抖动 jitter | 在等待时间上加随机数，避免一大批失败任务在同一时刻一起重试 |
| 幂等 | 同一个操作执行 1 次和执行 N 次，结果一样 |
| 幂等键 | 标识"同一次业务操作"的唯一 key，比如 Idempotency-Key 请求头、订单号 |
| 死信队列 DLQ | 重试多次仍失败的任务放进去，不再自动重试，等人工排查后重放 |
| 至少一次 at-least-once | 消息不会丢，但可能重复到达；大多数队列默认是这个语义 |

**结论**：重试解决"临时失败"，幂等解决"重复执行"，死信兜住"永久失败"。三者缺一不可：只重试不幂等会重复扣钱；只幂等不重试会丢任务；只重试没上限会让坏任务无限循环占满 Worker。

**1. 哪些错误该重试**

| 错误 | 重试吗 | 原因 |
| --- | --- | --- |
| 超时、连接断开、HTTP 502 / 503 / 504 | 重试 | 临时故障，过一会儿可能就好了 |
| HTTP 429 限流 | 重试，按 Retry-After 等 | 上游让你慢一点 |
| HTTP 400 / 401 / 403 / 422、参数校验失败 | 不重试，直接失败 | 重试一万次结果都一样 |
| 代码 bug（KeyError 等） | 不重试，进死信 | 要改代码 |

**2. 退避公式**：`delay = min(上限, 基数 × 2^(第几次 - 1))`，再加抖动。AWS 推荐的 full jitter 是 `random.uniform(0, delay)`。今天代码为了输出确定没加抖动，真实项目一定要加。重试**不要在 Worker 里 sleep**，而是带延迟重新投递（arq 的 `Retry(defer=...)`、Celery 的 `countdown`），Worker 可以先去做别的任务，今天的代码用延迟队列 + 假时钟模拟了这一点。

**3. 幂等的三个层面**

- **接口层**：客户端提交时带 `Idempotency-Key` 请求头（前端生成 UUID，重复点击、网络重发都带同一个），服务端用唯一索引或 `SET key NX EX 86400` 记录，重复请求直接返回第一次的结果。前端类比：按钮防抖只是体验，后端幂等才是保证。
- **投递层**：arq 的 `_job_id` 相同时不会重复入队。
- **消费层**：Worker 执行前检查"这件事是不是已经做过"。最稳的做法是把**业务结果和幂等记录在同一个数据库事务里写**，例如 `INSERT INTO processed(key) ...` 碰到唯一约束冲突就说明做过了。今天代码里 charge 任务"执行完但 ack 前崩溃"被重新投递，就是靠这一步只扣了一次钱。

```
-- 消费端幂等：同一事务里写结果和幂等键
BEGIN;
INSERT INTO processed_keys(key) VALUES ('pay-1');   -- 重复时唯一约束报错 → 回滚 → 直接 ack
UPDATE wallets SET balance = balance - 100 WHERE user_id = 'u1';
COMMIT;
```

**4. 死信之后做什么**：记录任务参数、错误、重试次数、最后一次的堆栈；发告警；提供"重放"按钮（修复后重新投递），重放时依然走幂等检查。YokeAgent 里死信就是一张 `dead_letters` 表，加一个管理接口查看和重放。

**5. 框架写法**

```
# arq：抛 Retry 表示"稍后重试"，job_try 从 1 开始
from arq import Retry
async def call_llm(ctx: dict, task_id: str) -> None:
    try:
        await llm.chat(...)
    except httpx.TransportError as e:
        if ctx["job_try"] > 3:
            await move_to_dead_letter(task_id, str(e))
            return
        raise Retry(defer=2 ** ctx["job_try"])        # 2、4、8 秒

# Celery：声明式重试
@app.task(bind=True, autoretry_for=(httpx.TransportError,), retry_backoff=2,
          retry_backoff_max=60, retry_jitter=True, max_retries=3, acks_late=True)
def call_llm_task(self, task_id: str) -> None: ...
```

**在 YokeAgent 里**：调大模型、调工具都会遇到临时失败。第 19 周的模型网关、第 27 周的断点续跑都会复用今天的重试、幂等和死信设计，Agent 的每一步（Step）也会有自己的幂等键，防止重放时重复调用有副作用的工具。

**面试这样答：**消息队列一般是至少一次投递，所以我把重试、幂等、死信一起设计。重试只针对超时、5xx、429 这类临时错误，用指数退避加抖动，并通过延迟重新投递而不是在 Worker 里 sleep；超过 3 次进死信表并告警，支持修复后重放。幂等分三层：接口用 Idempotency-Key 去重，投递用 job_id 去重，消费端把业务结果和幂等记录放在同一个事务里，靠唯一约束保证同一件事只做一次。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day51_retry_dlq.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 233        # 打开这一天
node study-days/day.js 233 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day51_retry_dlq.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 17 | `def submit()` |
| 24 | `def run()` |
| 30 | `def worker()` |
| 65 | `def main()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 重试 + 指数退避 + 幂等 + 死信：asyncio.Queue 当 Broker，假时钟代替真实等待
import asyncio
import heapq
import itertools
```

#### 第 2 段 · 原文件第 6～14 行

```python
MAX_RETRIES, BASE, CAP = 3, 2, 30  # 最多重试 3 次；退避 2s、4s、8s…，封顶 30s
now = 0                              # 假时钟（秒）
done_keys: set[str] = set()          # 幂等表：真实项目用唯一索引或 Redis SET NX
dead_letters: list[dict] = []        # 死信队列：人工排查 / 修复后重放
side_effects: list[str] = []         # 真正产生的副作用（扣费、发邮件……）
fail_plan = {"call_llm": 2, "bad_pdf": 99}  # 前 N 次执行会失败
crash_once = {"charge"}              # 执行成功但 ack 前 Worker 崩了 → 消息会被重新投递
delayed: list[tuple[int, int, dict]] = []  # 延迟队列 (到期时间, 序号, 任务)，对应 arq 的 _defer_by
seq = itertools.count()                    # 到期时间相同时按入队顺序出队
```

#### 第 3 段 · 原文件第 17～21 行

```python
def submit(q: asyncio.Queue, name: str, key: str) -> str:
    if key in done_keys:
        return f"{key} 已处理过，直接返回"     # 接口层幂等：重复提交不再入队
    q.put_nowait({"name": name, "key": key, "attempt": 1})
    return f"{key} 已入队"
```

#### 第 4 段 · 原文件第 24～27 行

```python
def run(task: dict) -> None:
    if fail_plan.get(task["name"], 0) >= task["attempt"]:
        raise RuntimeError("上游 503")
    side_effects.append(task["key"])
```

#### 第 5 段 · 原文件第 30～45 行

```python
async def worker(q: asyncio.Queue) -> None:
    global now
    while not q.empty() or delayed:
        if q.empty():                          # 没有就绪任务：时钟跳到最近一个重试的到期时间
            now = delayed[0][0]
            while delayed and delayed[0][0] <= now:
                q.put_nowait(heapq.heappop(delayed)[2])
        task = q.get_nowait()
        tag = f"t={now:>2}s {task['name']}#{task['attempt']}"
        if task["key"] in done_keys:           # 消费端幂等：重复投递的消息直接丢弃
            print(tag, "重复消息，跳过")
            continue
        try:
            run(task)
        except RuntimeError as e:
            if task["attempt"] > MAX_RETRIES:
```

#### 第 6 段 · 原文件第 46～61 行

```python
                dead_letters.append(task | {"error": str(e)})
                print(tag, "失败，超过重试次数 → 死信")
                continue
            delay = min(CAP, BASE * 2 ** (task["attempt"] - 1))
            print(tag, f"失败：{e}，{delay}s 后重试")
            retry = task | {"attempt": task["attempt"] + 1}
            heapq.heappush(delayed, (now + delay, next(seq), retry))
            continue
        if task["name"] in crash_once:
            crash_once.discard(task["name"])
            print(tag, "执行完但 ack 前崩溃 → 消息重新投递")
            done_keys.add(task["key"])         # 业务结果和幂等键在同一个事务里写入
            q.put_nowait(task)
            continue
        done_keys.add(task["key"])
        print(tag, "成功")
```

#### 第 7 段 · 原文件第 62 行

```python
        await asyncio.sleep(0)
```

#### 第 8 段 · 原文件第 65～72 行

```python
async def main() -> None:
    q: asyncio.Queue[dict] = asyncio.Queue()
    for name, key in [("send_email", "mail-1"), ("call_llm", "llm-1"), ("charge", "pay-1"), ("bad_pdf", "pdf-1")]:
        print("提交:", submit(q, name, key))
    await worker(q)
    print("提交:", submit(q, "send_email", "mail-1"))
    print("副作用:", side_effects)
    print("死信:", [(d["key"], d["attempt"], d["error"]) for d in dead_letters])
```

#### 第 9 段 · 原文件第 75 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
提交: mail-1 已入队
提交: llm-1 已入队
提交: pay-1 已入队
提交: pdf-1 已入队
t= 0s send_email#1 成功
t= 0s call_llm#1 失败：上游 503，2s 后重试
t= 0s charge#1 执行完但 ack 前崩溃 → 消息重新投递
t= 0s bad_pdf#1 失败：上游 503，2s 后重试
t= 0s charge#1 重复消息，跳过
t= 2s call_llm#2 失败：上游 503，4s 后重试
t= 2s bad_pdf#2 失败：上游 503，4s 后重试
t= 6s call_llm#3 成功
t= 6s bad_pdf#3 失败：上游 503，8s 后重试
t=14s bad_pdf#4 失败，超过重试次数 → 死信
提交: mail-1 已处理过，直接返回
副作用: ['mail-1', 'pay-1', 'llm-1']
死信: [('pdf-1', 4, '上游 503')]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
MAX_RETRIES, BASE, CAP = 3, 2, 30
# 第 1、2、3 次失败后分别等多久再重试？
delay = min(CAP, BASE * 2 ** (attempt - 1))
```

- A. 2s、2s、2s
- B. 2s、4s、8s
- C. 1s、2s、4s

<details><summary>答案与解析</summary>

**正确答案：B**。attempt=1 时 2×2^0=2，attempt=2 时 4，attempt=3 时 8，都没超过上限 30。

</details>

### 2. 看代码，猜输出

```python
# charge 执行完、ack 前 Worker 崩溃，消息被重新投递
print("副作用:", side_effects)
```

- A. ['mail-1', 'pay-1', 'pay-1', 'llm-1']
- B. ['mail-1', 'pay-1', 'llm-1']
- C. ['mail-1', 'llm-1']

<details><summary>答案与解析</summary>

**正确答案：B**。第一次执行已经产生了副作用并写入幂等键，重新投递时消费端发现 pay-1 已处理，直接跳过，所以只扣一次。

</details>

### 3. 先作答

调用上游返回 HTTP 422（参数校验失败），任务应该？

- A. 指数退避重试 3 次
- B. 直接标记失败 / 进死信，不重试
- C. 无限重试直到成功

<details><summary>答案与解析</summary>

**正确答案：B**。422 是请求本身有问题，重试多少次结果都一样，浪费资源。

</details>

### 4. 先作答

1000 个任务因为上游故障同时失败，都按 2s、4s、8s 重试，会出现什么问题？怎么解决？

- A. 没问题
- B. 它们会在同一时刻一起重试，再次压垮上游，要加随机抖动
- C. 应该立刻重试

<details><summary>答案与解析</summary>

**正确答案：B**。没有抖动时重试会形成同步的"脉冲"，加 jitter 把重试时间打散。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 重试策略怎么设计？</summary>

只重试临时错误（超时、5xx、429）；指数退避加抖动、设上限；通过延迟重新投递而不是 sleep；超过次数进死信。

</details>

<details><summary>2. 消费端幂等最稳的做法？</summary>

业务结果和幂等记录在同一个数据库事务里写，用唯一约束判断是否处理过，重复消息直接 ack。

</details>

<details><summary>3. 死信队列的作用？</summary>

收集重试多次仍失败的任务，停止自动重试，记录参数和错误并告警，修复后可以重放。

</details>

## 动手任务

改今天的代码：① 给退避加上 full jitter（用 `random.Random(7)` 保证输出可复现），打印每次的实际等待时间；② 区分错误类型：抛 `ValueError` 的任务不重试直接进死信，抛 `RuntimeError` 的才重试；③ 写一个 `replay(dead_letter)` 函数，把死信重新投递一次，并验证重放已成功的任务会被幂等跳过。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在设计 Agent 平台的任务重试和幂等方案。请你出一个场景："Agent 执行到第 5 步调用了发邮件工具，然后 Worker 被 OOM 杀掉，任务被重新投递"。让我说明怎么保证邮件只发一次、Agent 从哪一步继续、哪些错误不该重试。一次只问一个问题，根据我的回答追问漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 233 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day232](../Day232/README.md) ｜ [总目录](../INDEX.md) ｜ [Day234 →](../Day234/README.md)
