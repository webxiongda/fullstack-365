# Day 192 · 模型 API 限流与令牌桶

> 第 28 周 · 并发与调度 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-06-23（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能实现令牌桶（惰性补充、突发容量），用"请求数桶 + Token 桶"两个桶给模型调用限流，超速时排队等待而不是报错，并知道分布式下怎么做

**为什么值得学**：模型服务商同时限制每分钟请求数和每分钟 token 数，并发一上来就是一片 429；M28 验收要求"模型调用超过速率时排队而不是报错"，限流算法也是后端面试高频题

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 令牌桶怎么实现？
2. 模型调用怎么限流？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| RPM / TPM | 每分钟请求数 / 每分钟 token 数，模型服务商的两种限额，哪个先到就被限 |
| 令牌桶 | 桶里按固定速度补令牌，最多存 capacity 个；每次请求拿走若干个，不够就等 |
| 突发容量 | 桶满时可以一下子用掉 capacity 个，允许短时间的突发 |
| 429 + Retry-After | 服务端说"你太快了，过 N 秒再来" |
| 预扣 + 退还 | 调用前按最大可能的 token 扣，调用后按实际用量把多扣的还回去 |

**结论**：在客户端先限流，比等服务端回 429 再重试好得多：不浪费请求、延迟可预测。令牌桶用两个数就能实现：当前令牌数和上次补充时间，**用的时候才按经过的时间补**（惰性补充），不需要定时器。模型调用要同时过**请求数桶**和 **Token 桶**，Token 按"prompt + max_tokens"预扣，调用后按实际用量退还。今天代码里 7 个请求全部完成，0 个报错，超速的都在排队。

**1. 几种限流算法对比**

| 算法 | 做法 | 特点 |
| --- | --- | --- |
| 固定窗口 | 每分钟一个计数器，到 60 就拒绝 | 最简单；窗口边界会出现 2 倍突发（59 秒 60 个 + 61 秒 60 个） |
| 滑动窗口 | 统计"过去 60 秒"内的请求数 | 准确，存储成本高（要存时间戳） |
| 漏桶 | 请求进桶，以固定速度流出 | 输出绝对平滑，不允许突发 |
| 令牌桶 | 按速度补令牌，有令牌就放行 | 允许突发（桶容量），长期平均不超速；最适合模型 API |

**2. 惰性补充公式**：`tokens = min(capacity, tokens + (now - last) * rate)`。不够时算出还差多少：`(cost - tokens) / rate` 秒，睡到那时再补一次。代码里用了一把 `asyncio.Lock`，让请求**按先来后到**拿令牌：如果不排队，一个要 2500 token 的大请求可能一直被小请求插队，永远凑不够。

**3. 读今天的输出**

- q1～q3 在 t=0 立即开始：请求桶容量 3，Token 桶容量 4000，正好够 500 + 500 + 2500 = 3500；
- q4 等到 2.2s：请求桶要等 1 秒补出 1 个；Token 桶剩 500，加上 q1～q3 退还的 900，再加 1 秒补的 500，共 1900，还差 600，再等 1.2 秒；
- q6 预估 3000 token，等到 8.2s 才凑够；实际只用了 1000，退还 2000，后面的 q7 很快就能开始；
- 单次 5000 超过桶容量 4000，永远拿不到，直接报错，不要让它无限等。

**4. 和服务端限额配合**

- 客户端的速率设得比服务商限额略低（比如 90%），留余量给其他进程和估算误差；
- 仍然要处理 429：读 `Retry-After` 头，指数退避加抖动后重试；
- OpenAI 等服务商在响应头里返回剩余额度（`x-ratelimit-remaining-requests`、`x-ratelimit-remaining-tokens`），可以用来动态校准本地的桶；
- Token 估算：prompt 用 tokenizer 计数（第 10 周的 Token 计数），加上 `max_tokens` 作为输出上限。

**5. 分布式令牌桶**：多个 Worker 进程共享同一个模型 API key，桶必须放在 Redis 里，用 Lua 脚本保证"补充 + 判断 + 扣减"是原子的（参考写法，**未运行**，需要 Redis）：

```
-- KEYS[1] = 桶 key；ARGV = rate, capacity, now_ms, cost
local rate, cap, now, cost = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3]), tonumber(ARGV[4])
local b = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(b[1]) or cap
local ts = tonumber(b[2]) or now
tokens = math.min(cap, tokens + (now - ts) / 1000 * rate)
if tokens < cost then
  redis.call('HSET', KEYS[1], 'tokens', tokens, 'ts', now)
  return math.ceil((cost - tokens) / rate * 1000)   -- 返回还要等多少毫秒，调用方 sleep 后再试
end
redis.call('HSET', KEYS[1], 'tokens', tokens - cost, 'ts', now)
redis.call('PEXPIRE', KEYS[1], 120000)
return 0
```

`now_ms` 最好用 Redis 的 `TIME` 命令取，避免各台机器时钟不一致。第 47 天讲过 Redis 限流，今天是把它换成令牌桶并用到模型调用上。

**6. 多层限流**：按模型 key 一层（服务商限额）、按租户一层（套餐额度，和昨天的公平调度配合）、按单个 Run 一层（防止一个失控的 Agent 循环烧光额度，第 34 周的成本预算会再讲）。

**7. 前端类比**：lodash 的 `throttle` 是"固定间隔最多执行一次"，接近漏桶；令牌桶更宽松，允许先连发几次再限速。前端对搜索框做节流，也是为了别把后端打出 429。

**面试这样答：**模型服务商同时限 RPM 和 TPM，我在客户端用两个令牌桶：请求数桶和 Token 桶，令牌按经过的时间惰性补充，桶容量就是允许的突发量。调用前按 prompt 加 max_tokens 预扣 token，调用后按实际用量退还；拿不到令牌就算出还差多久，排队等待而不是报错，并用锁保证先来先得，防止大请求被饿死。速率设成限额的九成左右，仍然处理 429 和 Retry-After。多个 Worker 共享 key 时，桶放在 Redis 里用 Lua 脚本原子执行。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day192_token_bucket.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 192        # 打开这一天
node study-days/day.js 192 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day192_token_bucket.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class FakeTimeLoop` |
| 8 | `def __init__()` |
| 11 | `def select()` |
| 16 | `def time()` |
| 19 | `class TokenBucket` |
| 20 | `def __init__()` |
| 26 | `def _refill()` |
| 31 | `def acquire()` |
| 41 | `def refund()` |
| 45 | `def main()` |
| 51 | `def call_llm()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 模型 API 限流：请求数桶（RPM）+ Token 桶（TPM）双桶，超速时排队等待而不是报错
import asyncio
import selectors
```

#### 第 2 段 · 原文件第 6～16 行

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

#### 第 3 段 · 原文件第 19～24 行

```python
class TokenBucket:
    def __init__(self, rate: float, capacity: float) -> None:
        self.rate, self.capacity = rate, capacity   # 每秒补充 rate 个，最多存 capacity 个（允许的突发量）
        self.tokens = capacity
        self.last = asyncio.get_running_loop().time()
        self.lock = asyncio.Lock()                  # 排队取令牌：先来先得，大请求不会被小请求一直插队
```

#### 第 4 段 · 原文件第 26～29 行

```python
    def _refill(self) -> None:
        now = asyncio.get_running_loop().time()
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)  # 惰性补充：用时才算
        self.last = now
```

#### 第 5 段 · 原文件第 31～39 行

```python
    async def acquire(self, cost: float) -> None:
        if cost > self.capacity:
            raise ValueError(f"单次请求 {cost} 超过桶容量 {self.capacity}，永远拿不到")
        async with self.lock:
            self._refill()
            while self.tokens < cost:
                await asyncio.sleep((cost - self.tokens) / self.rate)   # 算出还差多久，睡到那时
                self._refill()
            self.tokens -= cost
```

#### 第 6 段 · 原文件第 41～42 行

```python
    def refund(self, n: float) -> None:
        self.tokens = min(self.capacity, self.tokens + n)   # 预估多扣了，按实际用量退回
```

#### 第 7 段 · 原文件第 45～49 行

```python
async def main() -> None:
    loop = asyncio.get_running_loop()
    rpm = TokenBucket(rate=1, capacity=3)          # 每秒 1 个请求，可突发 3 个
    tpm = TokenBucket(rate=500, capacity=4000)     # 每秒 500 token，可突发 4000
    starts: list[str] = []
```

#### 第 8 段 · 原文件第 51～56 行

```python
    async def call_llm(name: str, est_tokens: int, real_tokens: int) -> None:
        await rpm.acquire(1)
        await tpm.acquire(est_tokens)              # 按预估 token（prompt + max_tokens）先扣
        starts.append(f"{name}@{loop.time():.1f}s")
        await asyncio.sleep(0.2)                   # 假模型调用
        tpm.refund(est_tokens - real_tokens)
```

#### 第 9 段 · 原文件第 58～66 行

```python
    reqs = [("q1", 500, 300), ("q2", 500, 300), ("q3", 2500, 2000), ("q4", 2500, 2000),
            ("q5", 500, 500), ("q6", 3000, 1000), ("q7", 500, 400)]
    await asyncio.gather(*(call_llm(*r) for r in reqs))
    print("开始时间:", ", ".join(starts))
    print(f"全部完成 t={loop.time():.1f}s，0 个请求报错（超速的都在排队）")
    try:
        await tpm.acquire(5000)
    except ValueError as e:
        print("拒绝:", e)
```

#### 第 10 段 · 原文件第 69 行

```python
asyncio.run(main(), loop_factory=FakeTimeLoop)
```

### 参考输出（你的程序最后应该打印出这些）

```text
开始时间: q1@0.0s, q2@0.0s, q3@0.0s, q4@2.2s, q5@3.2s, q6@8.2s, q7@9.2s
全部完成 t=9.4s，0 个请求报错（超速的都在排队）
拒绝: 单次请求 5000 超过桶容量 4000，永远拿不到
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，q4 什么时候开始？

- A. q4@1.0s
- B. q4@2.2s
- C. q4@0.0s

<details><summary>答案与解析</summary>

**正确答案：B**。请求桶要等到 1s；那时 Token 桶有 500 + 退还 900 + 补充 500 = 1900，还差 600，按每秒 500 再等 1.2s，所以是 2.2s。

</details>

### 2. 先作答

# 为什么 q1、q2、q3 都在 t=0 立即开始？

- A. 因为它们 token 少
- B. 请求桶容量 3、Token 桶容量 4000，桶是满的，允许突发
- C. 因为没有加锁

<details><summary>答案与解析</summary>

**正确答案：B**。令牌桶的容量就是突发量，前 3 个请求共 3500 token，都在容量之内。

</details>

### 3. 先作答

# tpm.acquire(5000) 的结果？

- A. 等 2 秒后成功
- B. 抛 ValueError：单次请求 5000 超过桶容量 4000，永远拿不到
- C. 立即成功

<details><summary>答案与解析</summary>

**正确答案：B**。桶最多只能存 4000，等多久都凑不够 5000，必须提前拒绝，否则会无限等待。

</details>

### 4. 先作答

为什么 Token 要"先预扣、后退还"？

- A. 服务商要求这样
- B. 调用前不知道输出多少 token，按 prompt + max_tokens 先扣保证不超速，调用后按实际用量退回多扣的
- C. 为了让请求变慢

<details><summary>答案与解析</summary>

**正确答案：B**。只按 prompt 扣会低估，输出一长就超过 TPM；预扣上限再退还，既安全又不浪费额度。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 令牌桶怎么实现？</summary>

记当前令牌数和上次时间，用时按 (now - last) × rate 惰性补充，上限为容量；不够就算出还差多久，等待后再补。

</details>

<details><summary>2. 模型调用怎么限流？</summary>

请求数桶 + Token 桶双桶，Token 按 prompt + max_tokens 预扣、调用后退还；超速排队不报错；速率设成限额九成，仍处理 429；分布式用 Redis + Lua。

</details>

## 动手任务

在今天代码基础上：① 加一个"按租户"的第三个桶：`tenant-A` 每秒 1 个请求，`tenant-B` 每秒 2 个，请求要同时过模型桶和自己租户的桶；② 用固定列表给 7 个请求指定租户（例如 A、B 交替），打印每个请求的开始时间，验证 A 的请求间隔不小于 1 秒。交付：代码 + 输出 + 一句话说明三层桶的获取顺序为什么要固定（提示：死锁和饥饿）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了令牌桶限流，写了模型调用的请求数桶 + Token 桶，超速排队不报错（粘贴代码和输出）。请你扮演面试官考我：令牌桶和漏桶、滑动窗口的区别，为什么要预扣再退还，为什么要加锁排队，分布式下怎么做原子扣减，客户端限流和服务端 429 怎么配合。每次只问一个问题，听完回答再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 192 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day191](../Day191/README.md) ｜ [总目录](../INDEX.md) ｜ [Day193 →](../Day193/README.md)
