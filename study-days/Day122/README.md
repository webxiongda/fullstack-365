# Day 122 · 工具执行超时与重试

> 第 18 周 · 工具系统 ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-14（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：给工具执行加上超时和重试：只对临时错误做指数退避，参数错误不重试，写操作靠幂等键防止重复执行

**为什么值得学**：M18 验收要求"工具执行有超时，超时结果回传给模型"；"超时后能不能重试""怎么防止重复下单"是后端和 Agent 面试都爱问的可靠性问题

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 工具失败了，哪些该重试？
2. 写操作超时了能重试吗？
3. 为什么重试要加抖动、只在一层做？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| asyncio.wait_for | 给一个协程设超时，到点没完成就取消它并抛 TimeoutError |
| 可重试错误 | 临时性的：超时、429 限流、503、连接被重置。再试一次可能就好了 |
| 不可重试错误 | 参数错、没权限、业务规则不允许。重试多少次结果都一样 |
| 指数退避 | 每次重试前等待的时间翻倍：0.5 秒、1 秒、2 秒……给下游喘息时间 |
| 抖动 jitter | 在退避时间上加随机量，避免大量请求同时重试把下游再次打挂 |
| 幂等 / 幂等键 | 同一个操作做一次和做多次效果相同；幂等键是下游用来识别"这是同一次请求"的唯一 id |

**结论**：工具调用要有**超时**，失败后**先分类再决定重不重试**：临时错误退避重试，参数和业务错误直接回传；**写操作超时 = 结果未知**，只有带幂等键才能安全重试。这些原则第 11 周在模型网关里用过，今天用到工具上。

**1. 超时：每个工具单独设**

- 超时时间放在 Registry 元数据里：检索 5 秒、导出报表 60 秒、跑测试 10 分钟，不要全局一个值。
- 单个工具的超时不能超过 run 的剩余时间（第 116 天），取两者的最小值。
- 超时后回传给模型的内容要有建议："export_report 超过 60 秒未返回，请缩小时间范围或改用异步导出"。

**2. 一个大坑：线程里的同步函数取消不掉**

```
await asyncio.wait_for(asyncio.to_thread(slow_sync_fn), timeout=5)
# 5 秒后你这边抛了 TimeoutError，但线程里的 slow_sync_fn 还在继续跑，没人能停掉它
```

wait_for 只能取消协程，取消不了线程。同步的阻塞代码要么改成 async，要么放进子进程、超时后 kill（第 29 周的沙箱就是这么做的）。这一点面试能说出来很加分。

**3. 先分类，再决定**

| 错误 | Runtime 自动重试？ | 回传给模型？ |
| --- | --- | --- |
| 超时（只读工具） | 是，退避 1～2 次 | 重试仍失败时回传 |
| 429 / 503 / 连接重置 | 是，有 Retry-After 就按它等 | 重试仍失败时回传 |
| 参数错误、校验失败 | 否 | 立即回传，让模型改 |
| 没权限、业务规则拒绝 | 否 | 立即回传，模型应换方案或告诉用户 |
| 超时（写操作，无幂等键） | **否** | 回传"结果未知"，必要时转人工核对 |

**4. 写操作超时为什么不能盲目重试**：看今天代码的 create_order：下游其实已经下单成功（ORDERS 里有了 O-001），只是响应慢，我们这边超时了。这时如果直接重试，就会下两单。解决方法是**幂等键**：调用方生成一个确定的 key（`run_id + step + 调用序号`），下游按 key 去重，第二次调用直接返回第一次的结果。key 必须是**确定的**，不能每次重试都生成新的随机数，否则进程崩溃重启后重试，key 对不上，照样重复。

**5. 退避的细节**

- 公式：`min(上限, 基数 × 2^(n-1)) + 随机抖动`。今天代码用假 sleep 只记录不真等，所以输出是确定的 [0.5, 1.0]。
- 所有重试的总耗时也要算进 run 的总超时，重试不能把 deadline 撑破。
- **别层层叠加**：工具内部重试 3 次 × Runtime 重试 3 次 × 模型自己再调 3 次 = 最坏 27 次。约定只在一层做自动重试（通常是 Runtime），其他层只回传。

**6. 两种"重试"要分清**：Runtime 自动重试对模型透明，用于临时故障；把错误回传给模型，是让模型**换个做法**（换参数、换工具、问用户）。临时故障别浪费模型的一轮，确定性错误别让 Runtime 白试。

**在 YokeAgent 里**：`@registry.tool(timeout=..., idempotent=...)` 声明策略；执行器统一调 `call_with_policy`；写工具自动从 ctx 取 `run_id` 和 step 生成幂等键传给下游；每次重试都写一行 step，便于在时间线上看到"第 1 次 503，第 2 次成功"。

**面试这样答：**每个工具在注册时声明自己的超时，执行时取它和 run 剩余时间的较小值，用 asyncio.wait_for 控制，超时结果带建议回传给模型。失败先分类：超时、429、5xx 这类临时错误由 Runtime 指数退避加抖动重试一两次；参数、权限、业务错误不重试，直接回传让模型换做法。写操作超时意味着结果未知，只有带确定性幂等键（run_id 加 step）时才重试，下游按 key 去重，避免重复下单。另外重试只在一层做，避免层层叠加放大请求量。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day122_timeout_retry.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 122        # 打开这一天
node study-days/day.js 122 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day122_timeout_retry.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 4 | `class TransientError` |
| 8 | `def fake_sleep()` |
| 11 | `def call_with_policy()` |
| 25 | `def flaky_search()` |
| 31 | `def slow_report()` |
| 35 | `def bad_query()` |
| 40 | `def create_order()` |
| 49 | `def main()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 工具执行超时与重试：asyncio.wait_for 做超时，只对"可重试错误"做指数退避，写操作靠幂等键防重复
import asyncio
```

#### 第 2 段 · 原文件第 4～5 行

```python
class TransientError(Exception):  # 临时错误：网络抖动、429、503，可以重试
    pass
```

#### 第 3 段 · 原文件第 7～9 行

```python
BACKOFF_LOG: list[float] = []
async def fake_sleep(seconds: float) -> None:  # 退避等待用假 sleep：只记录不真等，输出确定
    BACKOFF_LOG.append(seconds)
```

#### 第 4 段 · 原文件第 11～22 行

```python
async def call_with_policy(fn, args: dict, *, timeout: float, retries: int, idempotent: bool) -> str:
    for attempt in range(1, retries + 2):
        try:
            return await asyncio.wait_for(fn(**args), timeout=timeout)  # 超时会取消工具协程
        except (TransientError, TimeoutError) as e:
            kind = "超时" if isinstance(e, TimeoutError) else f"临时错误 {e}"
            if not idempotent or attempt > retries:  # 非幂等的写操作不能盲目重试
                return f"工具失败：{kind}（第 {attempt} 次尝试），请换个方式或告诉用户稍后再试"
            await fake_sleep(0.5 * 2 ** (attempt - 1))  # 0.5s、1s、2s……生产环境再加随机抖动
        except ValueError as e:  # 参数类错误重试也没用，直接回传给模型
            return f"工具失败：参数错误 {e}，不会重试"
    raise AssertionError("unreachable")
```

#### 第 5 段 · 原文件第 24～29 行

```python
FLAKY_CALLS = {"n": 0}
async def flaky_search(q: str) -> str:
    FLAKY_CALLS["n"] += 1
    if FLAKY_CALLS["n"] <= 2:
        raise TransientError("503")
    return f"搜到 {q} 的 4 条结果"
```

#### 第 6 段 · 原文件第 31～33 行

```python
async def slow_report(month: str) -> str:
    await asyncio.sleep(10)  # 远大于超时时间，保证每次都超时
    return "不会返回"
```

#### 第 7 段 · 原文件第 35～36 行

```python
async def bad_query(sql: str) -> str:
    raise ValueError("只允许 SELECT")
```

#### 第 8 段 · 原文件第 38～47 行

```python
ORDERS: dict[str, str] = {}  # 模拟下游订单服务，按幂等键去重
SLOW_ONCE = {"pending": True}
async def create_order(sku: str, idem_key: str) -> str:
    if idem_key in ORDERS:
        return f"订单已存在 {ORDERS[idem_key]}（幂等命中，没有重复下单）"
    ORDERS[idem_key] = f"O-{len(ORDERS) + 1:03d}"
    if SLOW_ONCE["pending"]:  # 第一次：下游其实已经下单成功，但响应慢导致我们这边超时
        SLOW_ONCE["pending"] = False
        await asyncio.sleep(10)
    return f"下单成功 {ORDERS[idem_key]}"
```

#### 第 9 段 · 原文件第 49～59 行

```python
async def main() -> None:
    print(await call_with_policy(flaky_search, {"q": "退款"}, timeout=0.5, retries=3, idempotent=True))
    print("退避间隔:", BACKOFF_LOG)
    BACKOFF_LOG.clear()
    print(await call_with_policy(slow_report, {"month": "11"}, timeout=0.05, retries=2, idempotent=True))
    print("退避间隔:", BACKOFF_LOG)
    print(await call_with_policy(bad_query, {"sql": "DROP TABLE"}, timeout=0.5, retries=3, idempotent=True))
    print(await call_with_policy(create_order, {"sku": "S1", "idem_key": "run42-step3"}, timeout=0.05, retries=0, idempotent=False))
    # Agent 下一轮决定重试：带同一个幂等键（run_id + step），下游不会重复下单
    print(await call_with_policy(create_order, {"sku": "S1", "idem_key": "run42-step3"}, timeout=0.05, retries=0, idempotent=False))
    print("订单表:", ORDERS)
```

#### 第 10 段 · 原文件第 61 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
搜到 退款 的 4 条结果
退避间隔: [0.5, 1.0]
工具失败：超时（第 3 次尝试），请换个方式或告诉用户稍后再试
退避间隔: [0.5, 1.0]
工具失败：参数错误 只允许 SELECT，不会重试
工具失败：超时（第 1 次尝试），请换个方式或告诉用户稍后再试
订单已存在 O-001（幂等命中，没有重复下单）
订单表: {'run42-step3': 'O-001'}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，flaky_search 前 2 次抛 503，第 3 次成功
# 打印的退避间隔是？
```

- A. [0.5, 1.0]
- B. [0.5, 1.0, 2.0]
- C. [1.0, 1.0]

<details><summary>答案与解析</summary>

**正确答案：A**。失败 2 次就退避 2 次：0.5 × 2^0、0.5 × 2^1；第 3 次成功，不再等待。

</details>

### 2. 看代码，猜输出

```python
# slow_report 每次都超时，retries=2
# 返回的信息里是"第几次尝试"？
```

- A. 第 1 次
- B. 第 2 次
- C. 第 3 次

<details><summary>答案与解析</summary>

**正确答案：C**。retries=2 表示最多重试 2 次，加上首次一共 3 次尝试，第 3 次仍超时后回传失败。

</details>

### 3. 看代码，猜输出

```python
# 第一次 create_order 超时，但下游其实已下单 O-001
# Agent 用同一个 idem_key 再调一次，ORDERS 里有几单？
```

- A. 1 单
- B. 2 单
- C. 0 单

<details><summary>答案与解析</summary>

**正确答案：A**。下游按幂等键去重，第二次直接返回"订单已存在 O-001"，没有重复下单。

</details>

### 4. 先作答

await asyncio.wait_for(asyncio.to_thread(blocking_fn), timeout=5) 超时后会怎样？

- A. 线程里的 blocking_fn 也被立即终止
- B. 调用方收到 TimeoutError，但线程里的函数还在继续运行
- C. 程序死锁

<details><summary>答案与解析</summary>

**正确答案：B**。wait_for 只能取消协程，取消不了线程；需要硬超时就放进子进程并 kill。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 工具失败了，哪些该重试？</summary>

超时、429、5xx 等临时错误由 Runtime 退避重试；参数、权限、业务错误不重试，直接回传让模型换做法。

</details>

<details><summary>2. 写操作超时了能重试吗？</summary>

超时等于结果未知，只有带确定性幂等键（run_id + step）且下游按 key 去重时才能重试，否则可能重复执行。

</details>

<details><summary>3. 为什么重试要加抖动、只在一层做？</summary>

抖动避免大量请求同时重试打挂下游；多层各自重试会相乘放大（3×3×3=27 次）。

</details>

## 动手任务

运行今天的代码，然后：① 给 `call_with_policy` 加 `deadline` 参数，累计退避时间超过 deadline 就提前放弃；② 用 `random.Random(42)` 给退避加抖动（只打印四舍五入到 2 位的值，保证输出可复现）；③ 写一个 `RateLimited(retry_after=3)` 异常，命中时按 retry_after 等待而不是指数退避。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天给 Agent 的工具执行加了超时、分类重试和幂等键（粘贴代码）。请你扮演后端可靠性方向的面试官：从"工具超时了怎么办"开始，连环追问到写操作的重复执行、幂等键怎么生成、多层重试的放大问题。一次只问一个问题，我回答后再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 122 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day121](../Day121/README.md) ｜ [总目录](../INDEX.md) ｜ [Day123 →](../Day123/README.md)
