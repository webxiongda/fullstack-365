# Day 128 · 超时、重试与指数退避

> 第 19 周 · 模型网关 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-27（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能给模型调用加上单次超时、指数退避重试和总时间预算，并说清哪些错误该重试、哪些不该

**为什么值得学**：大模型接口超时、429、5xx 是日常；重试写错要么白白失败，要么把上游打爆。YokeAgent 的每次模型调用和工具调用都要走这套策略

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 哪些模型调用错误该重试？
2. 指数退避为什么要加抖动？
3. 重试有哪些副作用要防？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 超时 timeout | 等多久没结果就放弃；要分连接超时、读超时和整体超时 |
| 指数退避 | 每次重试前等的时间翻倍：0.5s、1s、2s、4s……给上游喘息时间 |
| 抖动 Jitter | 在等待时间上加随机数，避免一大批客户端在同一时刻一起重试 |
| Retry-After | 上游在 429 / 503 响应头里告诉你"多少秒后再来"，有就听它的 |
| 可重试错误 | 临时性的失败：超时、429、5xx；参数错、鉴权错重试多少次都没用 |
| 重试预算 | 整次调用最多花多少时间 / 重试多少次，超过就放弃，交给 Fallback |

**结论**：只重试临时错误；等待时间用"指数退避 + 抖动 + 上限"；有 Retry-After 就听它的；整体有时间预算，超出就停下交给 Fallback。重试的代价是延迟和费用，不是免费的。

**1. 超时要分层设**

- **连接超时**（几秒）：连不上就快速失败。**读超时**：两次收到数据之间最长等多久。流式接口要特别注意，首 token 可能要等十几秒，读超时设太短会误杀。
- **整体超时**：一次调用（含所有重试）最多花多久，用 `asyncio.timeout()` 包住整个过程（第 207 天）。
- httpx 写法：`httpx.Timeout(60, connect=5)`；openai SDK 有 `timeout` 和 `max_retries` 参数，自己的网关做重试时把 SDK 的 `max_retries` 设成 0，否则两层重试会相乘。

**2. 哪些错误该重试**

| 错误 | 重试？ | 原因 |
| --- | --- | --- |
| 超时 / 连接断开 | ✅ | 网络抖动或上游忙 |
| 429 限流 | ✅ 听 Retry-After | 过一会儿就有额度 |
| 500 / 502 / 503 / 504 | ✅ | 上游临时故障 |
| 400 参数错 / 413 上下文太长 | ❌ | 请求本身有问题，要改请求（比如先压缩上下文） |
| 401 / 403 | ❌ | 密钥或权限问题，重试只会刷错误日志 |
| 内容审核拦截 | ❌ | 换个说法或提示用户，不是重试能解决的 |

**3. 退避公式**

```
等待 = random(0, min(上限, 基数 × 2^第几次))   # Full Jitter，AWS 架构博客推荐的写法
基数 0.5s、上限 8s：0.5 → 1 → 2 → 4 → 8 → 8
```

为什么要抖动：上游一次故障，成千上万的客户端同时失败；如果都精确等 1 秒再重试，就会在 1 秒后同时打过去，形成"重试风暴"。加了随机数，重试被摊平到一段时间里。前端类比：WebSocket 断线重连也要加随机延迟，否则服务器一重启就被所有客户端同时重连打挂。

**4. 重试的副作用**

- **流式已经开始输出**：前端已经显示了半句话，再重试就会重复。规则是"首个 token 出来之前可以重试，之后不重试"，失败就告诉用户中断了。
- **工具调用有副作用**：发邮件、扣款这类工具不能随便重试，必须带幂等键（第 233 天）。模型调用本身没有副作用，可以重试，但每次都花钱。
- **重试放大**：网关重试 3 次、SDK 重试 2 次、Agent 层再重试 2 次，最坏就是 12 倍流量。只在一层做重试，其他层设 0。

**5. 用库还是手写**：Python 里常用 `tenacity`（装饰器 `@retry(wait=wait_random_exponential(max=8), stop=stop_after_attempt(4))`）。网关里建议自己写一个 30 行的版本，原因是要和 Retry-After、总预算、Trace 记录结合，今天的代码就是这个结构。测试时注入假的 sleep 和固定随机种子，输出才可复现。

**在 YokeAgent 里**：网关层统一做重试，每次失败都记一条 Span（第 37 周的 Trace 会用到）；第 202 天 M29 配置里的最大步数和预算再兜住整个任务。

**面试这样答：**我只重试临时错误：超时、429 和 5xx，400、401、内容拦截直接失败。等待时间用指数退避加 Full Jitter，基数 0.5 秒、上限 8 秒，避免重试风暴；429 带 Retry-After 时按上游给的时间等。整次调用有总时间预算，再等就超预算时停止重试，交给 Fallback 换模型。还要注意三点：流式输出开始后不重试；只在网关一层重试，SDK 的 max_retries 设 0，避免重试次数相乘；有副作用的工具必须带幂等键才能重试。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day72_retry.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 128        # 打开这一天
node study-days/day.js 128 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day72_retry.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class UpstreamError` |
| 7 | `def __init__()` |
| 15 | `def backoff()` |
| 20 | `def call_with_retry()` |
| 46 | `def main()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 超时 + 重试 + 指数退避（带抖动）+ 总时间预算：只重试"临时错误"
import asyncio
import random
```

#### 第 2 段 · 原文件第 6～9 行

```python
class UpstreamError(Exception):
    def __init__(self, status: int, retry_after: float | None = None):
        super().__init__(f"HTTP {status}")
        self.status, self.retry_after = status, retry_after
```

#### 第 3 段 · 原文件第 12 行

```python
RETRYABLE = {408, 409, 429, 500, 502, 503, 504}  # 4xx 里只有超时、冲突、限流值得重试
```

#### 第 4 段 · 原文件第 15～17 行

```python
def backoff(attempt: int, rng: random.Random, base: float = 0.5, cap: float = 8.0) -> float:
    # Full Jitter：在 [0, min(cap, base * 2^attempt)] 里随机取，避免所有客户端同一时刻重试
    return round(rng.uniform(0, min(cap, base * 2 ** attempt)), 2)
```

#### 第 5 段 · 原文件第 20～35 行

```python
async def call_with_retry(name: str, script: list, max_attempts: int = 4, budget: float = 6.0) -> str:
    rng = random.Random(7)  # 固定种子，演示输出可复现；线上不用固定种子
    waited = 0.0             # 假时钟：只累计"该等多久"，不真的 sleep
    for attempt in range(max_attempts):
        step = script[min(attempt, len(script) - 1)]
        try:
            if step == "slow":  # 上游 200ms 才回，单次超时 50ms
                await asyncio.wait_for(asyncio.sleep(0.2), timeout=0.05)
            elif isinstance(step, UpstreamError):
                raise step
            return f"{name}: 第 {attempt + 1} 次成功，累计等待 {waited:.2f}s"
        except (asyncio.TimeoutError, UpstreamError) as e:
            status = e.status if isinstance(e, UpstreamError) else 408
            if status not in RETRYABLE:
                return f"{name}: {status} 不可重试，立即失败"
            if attempt == max_attempts - 1:
```

#### 第 6 段 · 原文件第 36～43 行

```python
                return f"{name}: 重试 {max_attempts} 次仍失败（最后一次 {status}），交给 fallback"
            # 429 带 Retry-After 时听上游的，否则用指数退避
            wait = e.retry_after if getattr(e, "retry_after", None) else backoff(attempt, rng)
            if waited + wait > budget:
                return f"{name}: 再等 {wait}s 会超出 {budget}s 总预算，停止重试"
            print(f"  {name} 第 {attempt + 1} 次失败 {status}，{wait}s 后重试")
            waited += wait
    return f"{name}: 不会走到这里"
```

#### 第 7 段 · 原文件第 46～56 行

```python
async def main() -> None:
    cases = {
        "超时后恢复": ["slow", "slow", "ok"],
        "限流听 Retry-After": [UpstreamError(429, retry_after=2.0), "ok"],
        "参数错误": [UpstreamError(400)],
        "一直 503": [UpstreamError(503)],
        "预算不够": [UpstreamError(429, retry_after=5.0), UpstreamError(429, retry_after=5.0)],
    }
    for name, script in cases.items():
        print(await call_with_retry(name, script))
    print("退避上限:", [min(8.0, 0.5 * 2 ** a) for a in range(6)])
```

#### 第 8 段 · 原文件第 59 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
  超时后恢复 第 1 次失败 408，0.16s 后重试
  超时后恢复 第 2 次失败 408，0.15s 后重试
超时后恢复: 第 3 次成功，累计等待 0.31s
  限流听 Retry-After 第 1 次失败 429，2.0s 后重试
限流听 Retry-After: 第 2 次成功，累计等待 2.00s
参数错误: 400 不可重试，立即失败
  一直 503 第 1 次失败 503，0.16s 后重试
  一直 503 第 2 次失败 503，0.15s 后重试
  一直 503 第 3 次失败 503，1.3s 后重试
一直 503: 重试 4 次仍失败（最后一次 503），交给 fallback
  预算不够 第 1 次失败 429，5.0s 后重试
预算不够: 再等 5.0s 会超出 6.0s 总预算，停止重试
退避上限: [0.5, 1.0, 2.0, 4.0, 8.0, 8.0]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码：脚本是 [UpstreamError(400)]
print(await call_with_retry("参数错误", [UpstreamError(400)]))
```

- A. 参数错误: 重试 4 次仍失败（最后一次 400），交给 fallback
- B. 参数错误: 400 不可重试，立即失败
- C. 参数错误: 第 1 次成功，累计等待 0.00s

<details><summary>答案与解析</summary>

**正确答案：B**。400 不在 RETRYABLE 里，请求本身有问题，重试没有意义，立即返回。

</details>

### 2. 先作答

print([min(8.0, 0.5 * 2 ** a) for a in range(6)])

- A. [0.5, 1.0, 2.0, 4.0, 8.0, 16.0]
- B. [0.5, 1.0, 2.0, 4.0, 8.0, 8.0]
- C. [1, 2, 4, 8, 16, 32]

<details><summary>答案与解析</summary>

**正确答案：B**。指数增长到上限 8 秒后就不再增长；真正的等待时间在 0 到这个值之间随机取。

</details>

### 3. 先作答

网关自己实现了 3 次重试，同时 openai SDK 默认 max_retries=2，最坏一次请求会打到上游几次？

- A. 3 次
- B. 5 次
- C. 最多 12 次（网关 4 次尝试 × SDK 每次 3 次尝试）

<details><summary>答案与解析</summary>

**正确答案：C**。两层重试会相乘。只在一层做重试，另一层 max_retries 设 0。

</details>

### 4. 先作答

流式输出已经推给前端半句话，这时上游连接断了，应该？

- A. 自动重试，从头再生成一遍接着推
- B. 不再重试，告诉前端中断了，由用户决定是否重新生成
- C. 静默忽略

<details><summary>答案与解析</summary>

**正确答案：B**。首 token 之后重试会让前端出现重复内容；只在首 token 之前重试。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 哪些模型调用错误该重试？</summary>

超时、连接断开、429、5xx 重试；400、401/403、上下文超长、内容拦截不重试。

</details>

<details><summary>2. 指数退避为什么要加抖动？</summary>

没有抖动时大量客户端会在同一时刻一起重试，形成重试风暴；Full Jitter 在 0 到退避上限之间随机取，把重试摊开。

</details>

<details><summary>3. 重试有哪些副作用要防？</summary>

流式开始后不重试；多层重试会相乘，只在一层做；有副作用的工具重试要带幂等键；每次重试都花钱和时间，要有总预算。

</details>

## 动手任务

在今天代码的基础上：① 给 `call_with_retry` 加一个 `started_streaming` 参数，为 True 时任何错误都不重试，返回"流式已开始，不重试"；② 把"预算不够"的判断改成同时限制**最多重试次数**和**总等待秒数**，两个都写成参数；③ 新增一个用例：`[UpstreamError(503), UpstreamError(401)]`，确认第二次 401 时立即停止。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我写了一个模型调用的重试函数，支持超时、指数退避加抖动、Retry-After 和总预算（粘贴代码）。请你当 Code Reviewer 和面试官：先找出代码里可能导致重试风暴或重复扣费的地方，只指出问题不给改法；再问我"流式输出过程中断了怎么办""多层重试怎么避免相乘"。一次一个问题，等我回答后再追问。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 128 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day127](../Day127/README.md) ｜ [总目录](../INDEX.md) ｜ [Day129 →](../Day129/README.md)
