# Day 131 · 用量统计、配额与限流

> 第 19 周 · 模型网关 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-30（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能为模型调用记录用量和费用，按用户做每日 token 配额（先预扣后结算），按用户做请求速率限流

**为什么值得学**：没有用量统计和配额，一个死循环的 Agent 一晚上就能烧掉一个月预算；这也是 M19 的验收项和面试"成本控制"题的基础

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 配额为什么要先预扣后结算？
2. 一次 LLM 调用的费用怎么算？
3. 模型网关的限流要分哪几层？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 用量记录 Usage Ledger | 每次调用一行：谁、哪个模型、输入输出各多少 token、花了多少钱 |
| 配额 Quota | 一段时间内允许用的总量，比如每个用户每天 10 万 token |
| 限流 Rate Limit | 单位时间内允许的请求次数，比如每分钟 10 次；管"速度"，配额管"总量" |
| 预扣 / 结算 | 调用前按最坏情况先扣住额度，拿到真实用量后多退少补 |
| RPM / TPM | 每分钟请求数 / 每分钟 token 数，厂商对你的 API Key 也是按这两个限流 |
| Decimal | 精确十进制小数，算钱不用 float |

**结论**：限流管"速度"（令牌桶，每用户每分钟多少次），配额管"总量"（每天多少 token），账本管"事后对账"（每次调用一行）。配额要**调用前按 max_tokens 预扣**，否则并发请求会一起把额度打穿。

**1. 怎么算钱**

```
费用 = 输入 token × 输入单价 + 输出 token × 输出单价   （单价通常按"每百万 token"标）
有前缀缓存时：输入 = 未命中部分 × 原价 + 命中部分 × 折扣价
```

- 输出通常比输入贵好几倍，所以 `max_tokens` 和"让模型少说废话"对成本影响很大。
- token 数以厂商返回的 `usage` 为准，不要自己估算后记账；自己估算（tiktoken 或厂商的 tokenizer）只用于调用前的预扣和路由（第 124 天）。
- 金额用 `Decimal`，数据库用 `NUMERIC(12, 6)`；价格表放配置并带生效时间，涨价降价时历史账单不变。

**2. 配额为什么要预扣**

假设用户剩 1000 token，同时发来 5 个请求，每个"检查时"都看到剩 1000，都放行，实际用掉 5000。今天代码的做法：`reserve` 按 `prompt + max_tokens` 先扣住，`settle` 拿到真实 usage 后退回预扣、记实际用量。代码里 u1 第 5 次请求需要预扣 4800，只剩 3900，直接 429，哪怕它实际可能只输出 100 个 token。这是"宁可保守"的取舍。

线上用 Redis 实现：`INCRBY quota:u1:20261212 4800` 后判断是否超限，超了就 `DECRBY` 回滚，或者用 Lua 脚本把"检查 + 扣减"做成原子操作（第 229 天）。key 带日期，TTL 设两天。

**3. 限流用令牌桶**

- 桶容量 = 允许的突发次数，补充速率 = 平均速度。今天的代码每个用户一个桶：容量 3、每 6 秒补 1 个，所以 t=0 连续两次和 t=1 一次都放行，t=2 被拒。
- 维度要分层：**用户**（防单人刷）、**租户**（按套餐）、**全局对上游**（不能超过厂商给你 API Key 的 RPM / TPM，否则全站一起被 429）。
- 超限返回 `429` + `Retry-After`，错误体里区分 `rate_limited`（等一会儿就好）和 `quota_exceeded`（今天用完了），前端展示的文案不同。

**4. 账本和看板**

```
CREATE TABLE llm_usage (
  id BIGSERIAL PRIMARY KEY, tenant_id TEXT, user_id TEXT, run_id TEXT,  -- run_id 关联到 Agent 的一次执行
  model TEXT, prompt_tokens INT, cached_tokens INT, completion_tokens INT,
  cost NUMERIC(12, 6), latency_ms INT, status TEXT, created_at TIMESTAMPTZ DEFAULT now());
CREATE INDEX ON llm_usage (tenant_id, created_at);
```

账本写入不要阻塞主流程：先放进内存队列或 Redis Stream，后台批量落库。看板按租户、用户、模型、Agent 聚合（第 32 周的 GROUP BY 和窗口函数）。前端类比：埋点 SDK 先缓存再批量上报。

**5. 预算告警和熔断**：每个 Run 也要有 token 预算（第 202 天），超了就停；租户日消耗到 80% 发告警，100% 拒绝。第 39 周的"成本预算与熔断"会在这个基础上做。

**在 YokeAgent 里**：每次模型调用都带 `run_id` 写账本，任务详情页能看到"这次执行花了多少钱"；配额按租户套餐配置，Agent 死循环时最多烧掉当天配额。

**面试这样答：**我把成本控制分三层。限流管速度，用令牌桶按用户、租户和全局对上游分别限，超了返回 429 加 Retry-After；配额管总量，按用户每日 token 计，调用前按输入加 max_tokens 预扣，拿到真实 usage 再结算，Redis 里用 Lua 保证检查和扣减原子，避免并发打穿；账本每次调用记一行，包含模型、输入、缓存命中、输出 token 和用 Decimal 算的费用，关联 run_id，异步批量落库，用来做看板和对账。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day75_quota.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 131        # 打开这一天
node study-days/day.js 131 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day75_quota.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `def cost()` |
| 15 | `class TokenBucket` |
| 20 | `def allow()` |
| 31 | `class Quota` |
| 32 | `def __init__()` |
| 35 | `def reserve()` |
| 41 | `def settle()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 用量统计 + 每日 token 配额（先预扣、后结算）+ 令牌桶限流（每分钟请求数）
from collections import defaultdict
from dataclasses import dataclass
from decimal import Decimal
```

#### 第 2 段 · 原文件第 6 行

```python
PRICE = {"small": (Decimal("1"), Decimal("4")), "large": (Decimal("10"), Decimal("40"))}  # 示例价：元 / 百万 token（输入, 输出）
```

#### 第 3 段 · 原文件第 9～11 行

```python
def cost(model: str, prompt: int, completion: int) -> Decimal:
    pin, pout = PRICE[model]
    return ((pin * prompt + pout * completion) / 1_000_000).quantize(Decimal("0.000001"))
```

#### 第 4 段 · 原文件第 14～28 行

```python
@dataclass
class TokenBucket:
    rate: float        # 每秒补多少个令牌
    capacity: float    # 桶容量 = 允许的突发量
    tokens: float = -1
    last: float = 0.0
    def allow(self, now: float) -> bool:
        if self.tokens < 0:
            self.tokens = self.capacity
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)  # 按流逝时间补令牌
        self.last = now
        if self.tokens >= 1:
            self.tokens -= 1
            return True
        return False
```

#### 第 5 段 · 原文件第 31～44 行

```python
class Quota:
    def __init__(self, daily_limit: int):
        self.limit, self.used, self.reserved = daily_limit, defaultdict(int), defaultdict(int)
        self.ledger: list[tuple] = []
    def reserve(self, user: str, prompt: int, max_tokens: int) -> bool:
        need = prompt + max_tokens  # 调用前按最坏情况预扣，防止并发请求一起把配额打穿
        if self.used[user] + self.reserved[user] + need > self.limit:
            return False
        self.reserved[user] += need
        return True
    def settle(self, user: str, model: str, prompt: int, max_tokens: int, completion: int) -> None:
        self.reserved[user] -= prompt + max_tokens  # 拿到真实 usage 后退回预扣、记实际
        self.used[user] += prompt + completion
        self.ledger.append((user, model, prompt, completion, cost(model, prompt, completion)))
```

#### 第 6 段 · 原文件第 47～60 行

```python
quota = Quota(daily_limit=10_000)
buckets: dict[str, TokenBucket] = {}  # 每个用户一个桶：每分钟 10 次，允许突发 3 次
calls = [(0, "u1", "small", 1200, 1000, 300), (0, "u1", "large", 3000, 2000, 900), (1, "u1", "large", 500, 4000, 200),
         (2, "u1", "small", 800, 500, 100), (20, "u1", "small", 800, 4000, 100), (20, "u2", "small", 9000, 2000, 0), (21, "u2", "small", 2000, 500, 400)]
for now, user, model, prompt, max_tokens, real_out in calls:
    if not buckets.setdefault(user, TokenBucket(rate=1 / 6, capacity=3)).allow(now):
        print(f"t={now} {user} 429 请求太频繁")
        continue
    if not quota.reserve(user, prompt, max_tokens):
        left = quota.limit - quota.used[user] - quota.reserved[user]
        print(f"t={now} {user} 429 配额不足：需要 {prompt + max_tokens}，剩余 {left}")
        continue
    quota.settle(user, model, prompt, max_tokens, real_out)
    print(f"t={now} {user} {model} ok，已用 {quota.used[user]}")
```

#### 第 7 段 · 原文件第 62～67 行

```python
report: dict[str, list] = defaultdict(lambda: [0, Decimal("0")])
for user, model, p, c, money in quota.ledger:
    report[f"{user}/{model}"][0] += p + c
    report[f"{user}/{model}"][1] += money
for k in sorted(report):
    print(f"账单 {k}: {report[k][0]} tokens, ¥{report[k][1]}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
t=0 u1 small ok，已用 1500
t=0 u1 large ok，已用 5400
t=1 u1 large ok，已用 6100
t=2 u1 429 请求太频繁
t=20 u1 429 配额不足：需要 4800，剩余 3900
t=20 u2 429 配额不足：需要 11000，剩余 10000
t=21 u2 small ok，已用 2400
账单 u1/large: 4600 tokens, ¥0.079000
账单 u1/small: 1500 tokens, ¥0.002400
账单 u2/small: 2400 tokens, ¥0.003600
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 每日配额 10000，u1 已用 6100、无预扣
quota.reserve("u1", prompt=800, max_tokens=4000)
```

- A. True，因为实际只会用 900
- B. False，预扣需要 4800，只剩 3900
- C. True，因为 6100 + 800 &lt; 10000

<details><summary>答案与解析</summary>

**正确答案：B**。预扣按 prompt + max_tokens 的最坏情况算，4800 &gt; 3900，拒绝。

</details>

### 2. 先作答

print(cost("large", 3000, 900))   # large 单价：输入 10、输出 40（元 / 百万 token）

- A. 0.039000
- B. 0.066000
- C. 0.030000

<details><summary>答案与解析</summary>

**正确答案：B**。3000 × 10 / 1e6 + 900 × 40 / 1e6 = 0.03 + 0.036 = 0.066。

</details>

### 3. 先作答

限流和配额的区别？

- A. 是一回事
- B. 限流管单位时间内的请求速度，配额管一段时间内的总用量
- C. 限流管 token，配额管请求次数

<details><summary>答案与解析</summary>

**正确答案：B**。令牌桶限每分钟多少次；配额限每天多少 token。两个都要有。

</details>

### 4. 先作答

为什么记账要用厂商返回的 usage，而不是自己用 tokenizer 估算？

- A. 自己估算更准
- B. 厂商按 usage 收费，自己估算会有误差（缓存命中、系统注入的 token）
- C. usage 不准

<details><summary>答案与解析</summary>

**正确答案：B**。对账以厂商为准；自己估算只用于调用前的预扣和路由。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 配额为什么要先预扣后结算？</summary>

并发请求在检查时都看到有余额，会一起打穿；调用前按 prompt + max_tokens 预扣，拿到真实 usage 后退回差额。Redis 里用 Lua 让检查和扣减原子。

</details>

<details><summary>2. 一次 LLM 调用的费用怎么算？</summary>

输入 token × 输入单价 + 输出 token × 输出单价，前缀缓存命中部分按折扣价；用 Decimal，价格表带生效时间。

</details>

<details><summary>3. 模型网关的限流要分哪几层？</summary>

用户、租户（套餐）、全局对上游（不超过厂商给的 RPM / TPM）；超限返回 429 + Retry-After，区分 rate_limited 和 quota_exceeded。

</details>

## 动手任务

在今天代码上：① 给账本加 `cached_tokens` 字段，命中部分按输入单价的 10% 计费（示例比例），新增一个用例 prompt=3000、cached=2000 并打印费用；② 加一个**租户级**令牌桶（acme 租户每分钟 20 次），用户桶和租户桶都通过才放行；③ 每日用量到配额的 80% 时打印一次"告警"。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我实现了模型调用的用量账本、每日 token 配额（预扣 + 结算）和令牌桶限流（粘贴代码）。请你扮演面试官，给我一个场景："某个租户的 Agent 进入死循环，一小时调用了 3000 次大模型"，问我现有设计会在哪一层拦住它、用户会看到什么、账单会是多少。根据我的回答追问 Redis 原子性和多实例部署的问题。一次一个问题，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 131 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day130](../Day130/README.md) ｜ [总目录](../INDEX.md) ｜ [Day132 →](../Day132/README.md)
