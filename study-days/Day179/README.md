# Day 179 · 首 Token 时延与吞吐

> 第 26 周 · AI 全栈整合上线 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-17（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 TTFT、TPOT、端到端时延和吞吐的定义与组成，用可注入时钟埋点算出 P50 / P95，并讲出降低首 token 时延和提升吞吐的取舍

**为什么值得学**：M26 要求把首 Token 时延写进 README；"你的系统时延多少、怎么优化的"是 AI 应用面试必问题，只会说"开了流式"不够，要能拆出每一段花在哪

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. TTFT 由哪几段组成？
2. 降低 TTFT 的手段？
3. 并发和吞吐怎么取舍？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| TTFT | Time To First Token：从发出请求到收到第一个 token 的时间，决定用户"等多久才看到字" |
| TPOT / ITL | Time Per Output Token：之后每个 token 的平均间隔，决定"字出得快不快" |
| 端到端时延 | 从请求到最后一个 token 的总时间 ≈ TTFT + TPOT × (输出 token 数 − 1) |
| 吞吐 | 单位时间整个服务生成的 token 数（tokens/s），或每秒处理的请求数 |
| prefill / decode | 模型先一次性"读完"整个 prompt（prefill，影响 TTFT），再逐个生成 token（decode，影响 TPOT） |
| P50 / P95 | 把所有请求的耗时排序，第 50% 和第 95% 位置的值；P95 代表"大多数用户的最差体验" |

**结论**：用户感受到的速度 = **TTFT（多久出第一个字）+ TPOT（字出得多快）**。TTFT 由网络、排队、RAG 前置步骤、prefill 组成，prompt 越长越慢；TPOT 由模型和服务端负载决定。**并发越高，总吞吐越高，但单个用户的 TPOT 越慢**，这是自建推理服务最核心的取舍。指标一律看 P50 / P95，不看平均值。

**1. 一次请求的时间线**

```
点击发送
 │ 网络 + 网关 + 鉴权限流          几十 ms
 │ 查询改写（小模型）              100～300 ms   ← 可以跳过或并行
 │ 检索 + 重排                     50～200 ms
 │ 排队（服务端并发满了）           0 ～ 很久     ← 自建服务的大头
 │ prefill（读完整个 prompt）      和 prompt 长度成正比
 ▼ 第一个 token  ─────────── TTFT
 │ decode × N                       每个 token 20～60 ms
 ▼ 最后一个 token ────────── 端到端时延
```

今天代码第 1 部分：同样输出 200 个 token，prompt 从 2000 增加到 8000，TTFT 从 280ms 涨到 880ms，TPOT 不变。不开流式时用户要等到 5255ms 才看到字，开了流式只等 280ms，这就是流式输出最大的价值。

**2. 并发和吞吐的取舍（今天代码第 2 部分）**

| 并发槽位 | TTFT P50 | TTFT P95 | TPOT | 总吞吐 |
| --- | --- | --- | --- | --- |
| 1 | 13060ms | 30100ms | 20ms | 46 tok/s |
| 4 | 280ms | 6928ms | 32ms | 120 tok/s |
| 8 | 280ms | 280ms | 48ms | 162 tok/s |

8 个请求同时到达：槽位少时后面的请求要排队，TTFT 很难看；槽位多时大家都不排队，总吞吐也更高，但每个用户的字出得慢一些（48ms 一个 token，约 20 tok/s，仍然比人阅读快）。vLLM 这类推理框架的 continuous batching 就是在这条曲线上找平衡点。**这是一个简化模型**，真实情况下 prefill 也会互相抢算力，但趋势一致。用云厂商 API 时你控制不了批大小，能控制的是自己的并发和限流（第 131 天）。

**3. 降低 TTFT 的手段（按性价比排序）**

1. **流式输出**：成本为零，体感提升最大。
2. **首 token 前先给反馈**：发 status 事件（"正在检索"），感知时延比真实时延更重要。
3. **缩短 prompt**：检索资料只放 Top 5、历史做摘要（第 100～101 天），prefill 直接变快。
4. **命中 Prompt 缓存**：稳定前缀放前面（第 157 天），缓存命中时厂商的 prefill 更快、更便宜。
5. **RAG 前置步骤并行或跳过**：BM25 和向量检索并行（第 137 天）；简单问题跳过查询改写；重排只对 Top 20 做。
6. **连接复用**：全局共用一个 `httpx.AsyncClient`，省掉每次的 TCP + TLS 握手（第 208 天）。
7. **选更快的模型 / 就近的地域**：对时延敏感的步骤（改写、分类）用小模型，第 129 天的模型路由。

**4. 怎么测**

- **服务端埋点**：收到请求记一个时间，发出第一个 delta 再记一个，差值就是服务端 TTFT；同时记录 prompt_tokens、completion_tokens、模型名，写进第 131 天的用量表。今天的 `measure` 就是这个逻辑，时钟可注入，所以能写成确定的单元测试。线上用 `time.perf_counter()`，不要用 `time.time()`（系统时间可能被校准跳变）。
- **前端埋点**：`performance.now()` 记录点击发送到第一个 delta 渲染上屏的时间，这才是用户真实感受到的 TTFT。
- **压测**：用 Locust 或 k6 模拟 10 / 50 / 100 并发，画出"并发数 - TTFT P95 - 吞吐"曲线，找到 P95 开始陡增的拐点，限流阈值就设在拐点之前。
- **看分位数**：今天代码第 3 部分，20 个请求里 2 个很慢，平均值 920ms 看起来还行，但 P95 是 4000ms，意味着每 20 个用户就有 1 个等了 4 秒。

**在 YokeAgent 里**：README 里写一张表：TTFT P50 / P95、TPOT、单次问答平均 token 和成本，标明测试条件（模型、prompt 长度、并发数）。第 39 周会做 Agent 的时延拆解，Agent 一次任务有十几次模型调用，每次省 200ms 加起来很可观。

**面试这样答：**我把时延拆成 TTFT 和 TPOT。TTFT 由网关、RAG 前置步骤、排队和 prefill 组成，prompt 越长越慢；TPOT 由模型和负载决定。我的优化顺序是：流式输出加首 token 前的状态提示，缩短 prompt（Top 5 检索、历史摘要），稳定前缀命中 Prompt 缓存，检索并行、简单问题跳过改写，复用 HTTP 连接。指标看 P50 和 P95，服务端和前端都埋点。并发上要权衡：并发越高吞吐越高，但单用户 TPOT 变慢，我用压测找到 P95 的拐点来定限流阈值。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day109_ttft_throughput.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 179        # 打开这一天
node study-days/day.js 179 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day109_ttft_throughput.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `class FakeClock` |
| 8 | `def __init__()` |
| 11 | `def now()` |
| 14 | `def sleep()` |
| 18 | `def fake_stream()` |
| 26 | `def measure()` |
| 37 | `def p()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 首 Token 时延（TTFT）与吞吐：用可注入的假时钟埋点，再用简化模型看并发怎么影响两者
import math
```

#### 第 2 段 · 原文件第 5～6 行

```python
class FakeClock:
    """线上用 time.perf_counter()，测试和演示注入假时钟，结果每次都一样"""
```

#### 第 3 段 · 原文件第 8～9 行

```python
    def __init__(self) -> None:
        self.ms = 0
```

#### 第 4 段 · 原文件第 11～12 行

```python
    def now(self) -> int:
        return self.ms
```

#### 第 5 段 · 原文件第 14～15 行

```python
    def sleep(self, ms: int) -> None:
        self.ms += ms
```

#### 第 6 段 · 原文件第 18～23 行

```python
def fake_stream(clock: FakeClock, prompt_tokens: int, out_tokens: int, tpot: int):
    clock.sleep(80 + prompt_tokens // 10)  # 网关 + 网络 80ms，prefill 和 prompt 长度成正比
    yield "tok"
    for _ in range(out_tokens - 1):
        clock.sleep(tpot)  # decode：每个 token 的生成间隔
        yield "tok"
```

#### 第 7 段 · 原文件第 26～34 行

```python
def measure(clock: FakeClock, stream) -> dict:
    """埋点逻辑：从发出请求到第一个 delta 是 TTFT，之后的平均间隔是 TPOT"""
    start, first, n = clock.now(), None, 0
    for _ in stream:
        n += 1
        if first is None:
            first = clock.now() - start
    total = clock.now() - start
    return {"ttft_ms": first, "tpot_ms": round((total - first) / (n - 1), 1), "total_ms": total, "tokens": n}
```

#### 第 8 段 · 原文件第 37～39 行

```python
def p(values: list[int], q: float) -> int:  # 最近秩法求分位数：P50 / P95
    s = sorted(values)
    return s[math.ceil(q * len(s)) - 1]
```

#### 第 9 段 · 原文件第 42～46 行

```python
print("== 1. 埋点：prompt 长度对首 token 的影响（输出 200 token）")
for prompt in (2000, 8000):
    clock = FakeClock()
    print(f"  prompt {prompt}:", measure(clock, fake_stream(clock, prompt, 200, tpot=25)))
print("  不开流式：用户要等 total_ms 才看到第一个字；开流式只等 ttft_ms")
```

#### 第 10 段 · 原文件第 48～56 行

```python
print("== 2. 8 个请求同时到达，服务端并发槽位不同（prompt 2000，输出 200）")
PREFILL, OUT, REQS = 280, 200, 8
for slots in (1, 2, 4, 8):
    tpot = 20 + 4 * (slots - 1)  # 批越大，单个用户每个 token 越慢，但总吞吐更高
    wave = PREFILL + (OUT - 1) * tpot  # 一批请求从开始到结束的时间
    ttfts = [(i // slots) * wave + PREFILL for i in range(REQS)]  # 排在后面批次的要先排队
    makespan = math.ceil(REQS / slots) * wave
    print(f"  槽位 {slots}: TTFT P50={p(ttfts, 0.5)}ms P95={p(ttfts, 0.95)}ms "
          f"TPOT={tpot}ms 单用户 {1000 // tpot} tok/s 总吞吐 {REQS * OUT * 1000 // makespan} tok/s")
```

#### 第 11 段 · 原文件第 58～60 行

```python
print("== 3. 平均值会骗人")
ttfts = [300] * 18 + [4000, 9000]
print(f"  平均 {sum(ttfts) // len(ttfts)}ms，P50 {p(ttfts, 0.5)}ms，P95 {p(ttfts, 0.95)}ms，最慢 {max(ttfts)}ms")
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 1. 埋点：prompt 长度对首 token 的影响（输出 200 token）
  prompt 2000: {'ttft_ms': 280, 'tpot_ms': 25.0, 'total_ms': 5255, 'tokens': 200}
  prompt 8000: {'ttft_ms': 880, 'tpot_ms': 25.0, 'total_ms': 5855, 'tokens': 200}
  不开流式：用户要等 total_ms 才看到第一个字；开流式只等 ttft_ms
== 2. 8 个请求同时到达，服务端并发槽位不同（prompt 2000，输出 200）
  槽位 1: TTFT P50=13060ms P95=30100ms TPOT=20ms 单用户 50 tok/s 总吞吐 46 tok/s
  槽位 2: TTFT P50=5336ms P95=15448ms TPOT=24ms 单用户 41 tok/s 总吞吐 79 tok/s
  槽位 4: TTFT P50=280ms P95=6928ms TPOT=32ms 单用户 31 tok/s 总吞吐 120 tok/s
  槽位 8: TTFT P50=280ms P95=280ms TPOT=48ms 单用户 20 tok/s 总吞吐 162 tok/s
== 3. 平均值会骗人
  平均 920ms，P50 300ms，P95 4000ms，最慢 9000ms
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
clock = FakeClock()
print(measure(clock, fake_stream(clock, 8000, 200, tpot=25))["ttft_ms"])
```

- A. 280
- B. 880
- C. 5855

<details><summary>答案与解析</summary>

**正确答案：B**。80ms 固定开销 + 8000 // 10 = 800ms 的 prefill，共 880ms；5855 是端到端时延。

</details>

### 2. 看代码，猜输出

```python
# 8 个请求，并发槽位 4
# TTFT P95 是多少？
```

- A. 13060ms
- B. 280ms
- C. 6928ms

<details><summary>答案与解析</summary>

**正确答案：C**。第二批 4 个请求要等第一批跑完（280 + 199 × 32 = 6648ms）再 prefill 280ms，P95 落在第二批上：6928ms。

</details>

### 3. 看代码，猜输出

```python
ttfts = [300] * 18 + [4000, 9000]
# 平均值、P50、P95 分别是？
```

- A. 920ms、300ms、4000ms
- B. 300ms、300ms、300ms
- C. 920ms、920ms、9000ms

<details><summary>答案与解析</summary>

**正确答案：A**。平均值被两个慢请求拉高但仍"看起来还行"，P95 才暴露出每 20 个用户就有一个要等 4 秒。

</details>

### 4. 先作答

下面哪个优化对 TTFT 没有帮助？

- A. 稳定前缀命中 Prompt 缓存
- B. 把 max_tokens 从 1000 调到 2000
- C. 检索结果从 Top 20 减到 Top 5

<details><summary>答案与解析</summary>

**正确答案：B**。max_tokens 只限制输出长度，影响的是端到端时延的上限，不影响第一个 token 什么时候出来。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. TTFT 由哪几段组成？</summary>

网络 + 网关鉴权限流 + RAG 前置步骤（改写、检索、重排）+ 排队 + prefill；prompt 越长 prefill 越慢。

</details>

<details><summary>2. 降低 TTFT 的手段？</summary>

流式 + 首 token 前状态提示；缩短 prompt；稳定前缀命中缓存；检索并行、跳过不必要的改写；复用连接；时延敏感步骤用小模型。

</details>

<details><summary>3. 并发和吞吐怎么取舍？</summary>

并发越高总吞吐越高、排队越少，但单用户 TPOT 变慢；压测画出 P95 曲线，限流阈值设在拐点之前。

</details>

## 动手任务

在今天的代码上：① 给 `fake_stream` 加一个 `cached_prefix` 参数，命中缓存的那部分 prompt 的 prefill 只算 1/10 的时间，打印 prompt 8000、缓存命中 6000 时的 TTFT；② 第 2 部分加上槽位 16，观察总吞吐还涨不涨、TPOT 变成多少；③ 写 3 行结论：你会把 YokeAgent 的并发上限设在哪，为什么。交付：代码 + 输出 + 结论。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了首 Token 时延与吞吐：TTFT、TPOT、prefill / decode、P50 / P95、并发与吞吐的取舍、降低 TTFT 的手段。请你扮演面试官，先问我"你的知识库问答 TTFT 是多少、怎么测的"，然后根据我的回答追问每一段时间花在哪、怎么优化、并发上来以后怎么办。一次只问一个问题，等我回答后再点评，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 179 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day178](../Day178/README.md) ｜ [总目录](../INDEX.md) ｜ [Day180 →](../Day180/README.md)
