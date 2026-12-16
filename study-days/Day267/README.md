# Day 267 · Agent 时延拆解

> 第 39 周 · 性能与成本优化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-09-13（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把一次 Agent 任务的耗时拆到排队、检索、每次大模型调用（首 token / 生成）和每次工具调用，用 P50 / P95 而不是平均值说话，并找出该先优化哪一段

**为什么值得学**："你的 Agent 为什么慢、你怎么定位、优化了多少"是 Agent 平台岗必问的性能题；M39 要求给出优化前后的 P95，第一步就是今天的时延拆解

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
- `node study-days/day.js 267`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 267 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 267 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 267 天：Agent 时延拆解」，阶段目标：能把一次 Agent 任务的耗时拆到排队、检索、每次大模型调用（首 token / 生成）和每次工具调用，用 P50 / P95 而不是平均值说话，并找出该先优化哪一段。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Agent 时延怎么拆解？
2. 为什么看 P95 不看平均值？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 时延拆解 | 把一次任务的总耗时按环节分开记账，看时间到底花在哪 |
| TTFT | Time To First Token，发出请求到收到第一个 token 的时间，主要花在读输入（prefill） |
| decode / TPOT | 生成阶段，每个输出 token 都要算一遍，输出越长越慢；TPOT 是平均每个输出 token 的耗时 |
| P50 / P95 | 把所有任务耗时排序，第 50% / 第 95% 位置的值；P95 代表"最慢那 5% 用户"的体验 |
| 长尾 | 大部分任务都快，少数任务特别慢（重试、排队、超时），平均值看不出来 |
| Span | Trace 里的一段计时，有开始、结束和属性（第 37 周学过） |

**结论**：Agent 慢，十有八九慢在**大模型生成（decode）**，其次是**串行的工具调用**，长尾通常来自**工具超时重试和排队**。优化前一定先拆解、看 P95，再按"占比最大的先改"排顺序，不要凭感觉去优化检索这种只占 1% 的环节。

**1. 一次任务的时间由哪些部分组成**

```
总耗时 = 排队 + 检索 + Σ(每次 LLM 调用：TTFT + 输出 token 数 ÷ 生成速度) + Σ(每次工具调用) + 框架开销
```

大模型调用分两段：**TTFT** 随输入变长而变长（几千 token 的上下文要先全部读一遍），**decode** 和输出 token 数成正比。今天的假模型按"50 token/s"生成，400 个 token 的回答就要 8 秒，所以 `llm_answer.decode` 平均 8000ms，占了 69.7%。真实模型的速度差别很大，但"输出 token 是最贵的时间"这个规律基本成立。

**2. 为什么必须看 P95**：今天 20 个任务里，第 7、13 号任务的第二个工具超时重试多花了 2 秒。平均值会把这 2 秒摊薄，P95 才能把它暴露出来。代码用 nearest-rank 法求分位数：排序后取第 `ceil(p × n)` 个，20 个样本的 P95 就是第 19 个，结果一定是真实出现过的值。注意**样本太少时 P95 很不稳**，20 个样本的 P95 只由最慢的两三个决定，线上要按天、按 Agent 聚合足够多的样本。

**3. 长尾怎么查**：把最慢的任务和中位数任务按环节相减，差值最大的环节就是长尾来源。今天的结果是"run13 比 run1 多 1982ms，几乎全在 tool"，对应的优化是给工具设合理超时、只对幂等工具重试、慢工具单独限流，而不是去换模型。

**4. 用户感知的时延不等于总时延**：流式输出时，用户看到第一个字就觉得"有反应了"。今天"看到第一个字"的 P50 是 3240ms，总耗时 P50 是 11240ms。所以产品上的第一优先级往往是**尽早流式输出**（规划阶段就推送"正在查询订单…"这类步骤事件，M38 做过），其次才是缩短总时长。

**5. 数据从哪来**：线上不用假时钟，而是用 OpenTelemetry 的 Span（第 37 周）。每次 LLM 调用的 Span 记录 `gen_ai.usage.input_tokens`、`output_tokens`、模型名和 TTFT；工具 Span 记录工具名、是否重试。按 Span 名聚合就能得到今天代码里的那张占比表。今天用假时钟，是为了让每次运行的数字完全一样，方便对比优化前后。

**6. 优化方向和对应的课**：

| 占比大的环节 | 优化手段 | 哪天讲 |
| --- | --- | --- |
| decode（输出太长） | 限制 max_tokens、提示词要求简洁、中间步骤用结构化短输出 | 第 272 天 |
| 多次串行 LLM 调用 | 合并步骤、减少轮数、简单步骤用更快的小模型 | 第 270 天 |
| 串行工具 | 并行调用、推测执行 | 第 268 天 |
| TTFT（输入太长） | 上下文压缩、前缀缓存 | 第 269 天 |
| 长尾 | 超时 + 幂等重试、限流、对冲请求 | 第 271 天 |

**7. 前端类比**：这就是 Chrome DevTools 的 Network 瀑布图和 Web Vitals。TTFT 对应 TTFB，"用户看到第一个字"对应 FCP，Web Vitals 也是看 P75 而不是平均值。前端优化"先看瀑布图找最长的那根条"的习惯，在这里完全通用。

**在 YokeAgent 里**：Run 详情页画一张瀑布图（每个 Span 一根条），后台仪表盘按 Agent 展示总耗时 P50 / P95 和各环节占比；M39 的"优化前数据"就是用这套统计在固定的 20 个评测任务上跑出来的。

**面试这样答：**我先用 Trace 把一次任务拆成排队、检索、每次模型调用的首 token 和生成、每次工具调用，按环节聚合，看 P50 和 P95，不看平均值。我们的数据里生成阶段占了将近 70%，长尾主要来自工具超时重试。所以优化顺序是：先流式输出改善体感，再限制输出长度、减少模型调用轮数，工具改并行并加超时，最后才是缓存和小模型。每一步都在同一批评测任务上对比前后的 P95。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day232_latency_breakdown.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 267        # 打开这一天
node study-days/day.js 267 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day232_latency_breakdown.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class FakeClock` |
| 7 | `def __init__()` |
| 10 | `def advance()` |
| 18 | `def span()` |
| 24 | `def fake_llm()` |
| 49 | `def pct()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Agent 时延拆解：假时钟 + 假模型跑 20 次任务，按环节汇总耗时，算 P50 / P95，找出最该优化的地方
import math
from collections import defaultdict
```

#### 第 2 段 · 原文件第 6～8 行

```python
class FakeClock:
    def __init__(self) -> None:
        self.now = 0                                   # 毫秒，只有调用 advance 才会走
```

#### 第 3 段 · 原文件第 10～11 行

```python
    def advance(self, ms: int) -> None:
        self.now += ms
```

#### 第 4 段 · 原文件第 14～15 行

```python
clock = FakeClock()
spans: list[tuple[int, str, int]] = []               # (run_id, 环节, 耗时 ms)
```

#### 第 5 段 · 原文件第 18～21 行

```python
def span(run: int, kind: str, ms: int) -> None:
    start = clock.now
    clock.advance(ms)
    spans.append((run, kind, clock.now - start))
```

#### 第 6 段 · 原文件第 24～28 行

```python
def fake_llm(run: int, kind: str, in_tokens: int, out_tokens: int) -> None:
    ttft = 300 + in_tokens // 20                       # 首 token：随输入变长而变慢（prefill）
    decode = out_tokens * 1000 // 50                   # 生成：50 token/s，输出越长越慢
    span(run, kind + ".ttft", ttft)
    span(run, kind + ".decode", decode)
```

#### 第 7 段 · 原文件第 31～40 行

```python
for run in range(20):
    span(run, "queue", 50 if run % 5 else 400)         # 每 5 个任务有 1 个排队久
    span(run, "retrieval", 120)
    fake_llm(run, "llm_plan", in_tokens=3000, out_tokens=60)
    for i in range(3):                                 # 三个工具串行调用
        ms = 200 + (run * 37 + i * 53) % 150
        if run in (7, 13) and i == 1:
            ms += 2000                                 # 两次工具超时后重试，制造长尾
        span(run, "tool", ms)
    fake_llm(run, "llm_answer", in_tokens=5000, out_tokens=400)
```

#### 第 8 段 · 原文件第 42～46 行

```python
per_run: dict[int, int] = defaultdict(int)
per_kind: dict[str, int] = defaultdict(int)
for run, kind, ms in spans:
    per_run[run] += ms
    per_kind[kind] += ms
```

#### 第 9 段 · 原文件第 49～51 行

```python
def pct(values: list[int], p: float) -> int:
    s = sorted(values)
    return s[math.ceil(p * len(s)) - 1]                # nearest-rank 法，结果一定是真实出现过的值
```

#### 第 10 段 · 原文件第 54～69 行

```python
totals = list(per_run.values())
print(f"总耗时 P50={pct(totals, 0.5)}ms  P95={pct(totals, 0.95)}ms  最大={max(totals)}ms")
all_ms = sum(per_kind.values())
for kind, ms in sorted(per_kind.items(), key=lambda kv: -kv[1]):
    print(f"  {kind:<18} 平均 {ms // 20:>5}ms  占比 {ms / all_ms:5.1%}")
# 长尾分析：最慢的任务比中位数任务多出来的时间花在哪
order = sorted(per_run, key=lambda r: (per_run[r], r))
slow, mid = order[-1], order[len(order) // 2 - 1]        # mid 就是 P50 那个任务
diff: dict[str, int] = defaultdict(int)
for run, kind, ms in spans:
    diff[kind] += ms if run == slow else -ms if run == mid else 0
print(f"最慢 run{slow} 比中位 run{mid} 多 {per_run[slow] - per_run[mid]}ms，主要来自:", max(diff.items(), key=lambda kv: kv[1]))
# 用户感知：流式输出时，用户等到 llm_answer 的首 token 就能看到字
first = [sum(ms for r, k, ms in spans if r == run and not k.startswith("llm_answer.decode")) for run in range(20)]
print(f"用户看到第一个字 P50={pct(first, 0.5)}ms  P95={pct(first, 0.95)}ms")
print("假时钟总共走了", clock.now, "ms")
```

### 参考输出（你的程序最后应该打印出这些）

```text
总耗时 P50=11240ms  P95=13156ms  最大=13222ms
  llm_answer.decode  平均  8000ms  占比 69.7%
  llm_plan.decode    平均  1200ms  占比 10.5%
  tool               平均  1031ms  占比  9.0%
  llm_answer.ttft    平均   550ms  占比  4.8%
  llm_plan.ttft      平均   450ms  占比  3.9%
  queue              平均   120ms  占比  1.0%
  retrieval          平均   120ms  占比  1.0%
最慢 run13 比中位 run1 多 1982ms，主要来自: ('tool', 1982)
用户看到第一个字 P50=3240ms  P95=5156ms
假时钟总共走了 229420 ms
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，占比最大的环节是？

- A. tool（9.0%）
- B. llm_answer.decode（69.7%）
- C. llm_plan.ttft（3.9%）

<details><summary>答案与解析</summary>

**正确答案：B**。回答阶段要生成 400 个 token，按 50 token/s 要 8000ms，占了 69.7%。

</details>

### 2. 看代码，猜输出

```python
# 20 个任务的总耗时排序后，nearest-rank 法的 P95 取的是第几个？
s[math.ceil(0.95 * 20) - 1]
```

- A. 第 19 个
- B. 第 20 个
- C. 第 18 个

<details><summary>答案与解析</summary>

**正确答案：A**。ceil(19.0) = 19，下标 18，也就是排序后的第 19 个值。

</details>

### 3. 先作答

# 输出里"最慢 run13 比中位 run1 多 1982ms，主要来自"哪个环节？

- A. llm_answer.decode
- B. queue
- C. tool

<details><summary>答案与解析</summary>

**正确答案：C**。run13 的第二个工具超时重试多了 2000ms，长尾来自工具，不是模型。

</details>

### 4. 先作答

流式输出时，今天代码里"用户看到第一个字"的 P50 是多少？

- A. 11240ms
- B. 3240ms
- C. 550ms

<details><summary>答案与解析</summary>

**正确答案：B**。去掉回答阶段的 decode 时间后，P50 是 3240ms，远小于总耗时 P50 11240ms。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 时延怎么拆解？</summary>

按 Trace Span 拆成排队、检索、每次 LLM 的 TTFT 和 decode、每次工具调用，按环节聚合，看 P50 / P95 和占比，最慢任务和中位任务按环节相减找长尾来源。

</details>

<details><summary>2. 为什么看 P95 不看平均值？</summary>

平均值会把少数超时重试的长尾摊薄，P95 才反映最慢那批用户的体验；但样本要足够多，否则 P95 不稳。

</details>

## 动手任务

在今天代码上做两处改动并对比输出：① 把 `llm_answer` 的 `out_tokens` 从 400 降到 200，记下总耗时 P50 / P95 的变化；② 把三个工具改成"按最慢的那个算"（模拟并行），再记一次。交付：一张三行的表（原始 / 缩短输出 / 再加并行）列出 P50、P95、用户看到第一个字的 P50，并写一句结论：哪项优化对 P95 帮助最大、为什么。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Agent 时延拆解：用 Span 把一次任务拆成排队、检索、LLM 的 TTFT 和 decode、工具调用，看 P50 / P95 和各环节占比（代码和输出粘贴在下面）。请你扮演性能优化方向的面试官，问我：TTFT 和 decode 分别受什么影响、为什么 P95 样本少时不可信、用户感知时延和总时延有什么区别、长尾怎么定位。一次一个问题，我答完后指出我说错或说漏的地方，给提示但不要直接给完整答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 267 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day266](../Day266/README.md) ｜ [总目录](../INDEX.md) ｜ [Day268 →](../Day268/README.md)
