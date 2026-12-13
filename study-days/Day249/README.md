# Day 249 · 可观测与评测高频题

> 第 36 周 · Agent 工程化面试串讲 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-08-19（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 30 秒答清可观测与评测的 10 道高频题（Trace 设计、上下文传播、Langfuse、成本看板、告警、Agent 评测难点、pass@k / pass^k、轨迹评测、回归门禁），并读懂一段手写 Tracer + 评测门禁的输出

**为什么值得学**："Agent 出了问题你怎么知道、怎么定位、怎么证明改好了"是区分 Demo 和生产系统的问题；M30 的 Trace 和 M31 的评测流水线就是你的答案

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 一次 Agent Run 的 Trace 怎么设计？
2. pass@k 和 pass^k？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Trace / Span | 一次 Run 是一条 Trace，里面每次模型调用、工具调用是一个 Span，Span 之间有父子关系、有开始时间和耗时 |
| 上下文传播 | 让子 Span 自动知道父 Span 是谁。进程内用 contextvars，跨进程把 traceparent 放进请求头或队列消息里 |
| pass@k | 同一个用例跑 k 次，至少成功一次的概率，衡量"能不能做到" |
| pass^k | 同一个用例跑 k 次，每次都成功的概率，衡量"稳不稳定" |
| 回归门禁 | CI 里跑固定评测集，和基线比，成功率下降超过阈值或关键用例退化就让 PR 失败 |

**结论**：可观测回答"**它刚才做了什么、为什么、花了多少**"，评测回答"**它整体做得好不好、这次改动有没有变差**"。两者共用一套数据：Trace 里的每一步既用来排查单个问题，也是轨迹评测的输入。面试时把 M30（Trace）和 M31（评测流水线）连在一起讲。

**今天代码的输出**：手写的 Tracer 用 contextvars 记录当前 Span，嵌套的 `with span(...)` 自动形成 run → plan → llm.big 的树；按价格表算出大模型 0.0092 美元、小模型 0.00138 美元，成本主要在 plan 这一步。评测部分：同一个"改配置"用例 5 次成功 3 次，pass@3 是 1.00（几乎总能做到一次），pass^3 只有 0.10（连续 3 次都成功的概率很低）；候选版本退化了"改配置"，成功率从 100% 降到 75%，超过 5% 的阈值，门禁 FAIL。

#### 高频题

**Q1. Trace、Log、Metric 有什么区别？**

**30 秒答：**Metric 是聚合数字，比如成功率、P95、每分钟 token，用来看趋势和告警；Log 是离散的事件记录，用来看细节；Trace 把一次请求经过的所有步骤按父子关系串起来，有耗时和属性，用来定位"慢在哪、错在哪"。Agent 里最有用的是 Trace，因为一次 Run 有几十步，要看清每一步的输入输出和决策。

- 追问：三者怎么关联？→ 都带 trace_id 和 run_id，从告警的指标点进 Trace，从 Span 跳到对应日志。

**Q2. 一次 Agent Run 的 Trace 怎么设计？**

**30 秒答：**根 Span 是 run，带 run_id、租户、Agent 配置版本；下面每个步骤一个 Span；步骤里的模型调用 Span 记模型名、输入输出 token、费用、首 token 时间，工具调用 Span 记工具名、参数摘要、结果状态。OpenTelemetry 有面向生成式 AI 的语义约定，属性名尽量按它来（以当前规范为准）。

- 追问：Prompt 和回答原文存不存？→ 存，但要脱敏，敏感租户可以关闭，大内容只存引用，按租户设保存期限。

**Q3. 任务从 API 进程到 Worker 进程，Trace 怎么串起来？**

**30 秒答：**进程内用 contextvars 自动传父 Span，今天代码就是这个原理。跨进程时，API 创建任务时把 W3C 的 traceparent 写进队列消息，Worker 取出任务后用它恢复上下文，再创建子 Span，这样一条 Trace 能跨 API、队列、Worker、模型网关。

- 追问：asyncio 的 gather 会不会串乱？→ 不会，每个 Task 创建时会复制当前 context，各自的子 Span 挂在正确的父 Span 下。

**Q4. Langfuse 和 OpenTelemetry 怎么选？**

**30 秒答：**OpenTelemetry 是通用标准，适合和后端其他服务统一观测；Langfuse 是面向 LLM 应用的平台，在 Trace 之外还有 Prompt 管理、评分、数据集和评测。M30 的做法是代码里用 OpenTelemetry 打点，导出到 Langfuse 看 LLM 相关的视图，指标同时进 Prometheus 做告警（以你使用的 Langfuse 版本文档为准）。

**Q5. Token 和成本看板怎么做？**

**30 秒答：**每次模型调用从响应的 usage 取输入和输出 token，流式响应在最后一个分块里取；按价格表算费用，价格表要带生效时间，因为厂商会调价；写进 Span 属性和一张调用明细表，按租户、Agent、模型、天聚合。看板上看单任务平均成本、最贵的 Agent、成本突增的租户。

- 追问：缓存命中的 token 怎么算？→ 厂商对缓存的输入 token 单独计价，usage 里会单独给出，要分开记，不然成本算高了。

**Q6. 告警怎么设才不会太吵？**

**30 秒答：**按用户能感知的指标告警：任务成功率、P95 时延、错误率、单任务成本、429 比例，而不是 CPU 这类间接指标。阈值按 SLO 设，用错误预算消耗速度来告警，短时间抖动不告；每条告警要有处理手册，指明先看哪个看板。

**Q7. 为什么 Agent 难评测？**

**30 秒答：**四个原因：答案多样，同一个任务有多种正确输出，不能字符串比较；路径不唯一，工具调用顺序可以不同；结果不稳定，同一个用例多跑几次结果不同；有副作用，要在隔离环境里跑。所以评测要按结果和轨迹分别打分，每个用例跑多次，用 mock 或沙箱隔离副作用。

**Q8. pass@k 和 pass^k 有什么区别？什么时候看哪个？**

**30 秒答：**pass@k 是跑 k 次至少成功一次的概率，pass^k 是 k 次全部成功的概率。研发辅助这类人会挑结果的场景看 pass@k；面向客户自动执行的场景要看 pass^k，因为用户每次都要成功。今天的"改配置"5 次成功 3 次，pass@3 是 1.00，pass^3 只有 0.10，说明它"会做但不稳"。

- 追问：pass^k 低怎么办？→ 降低随机性（温度、结构化输出），加验证和重试，或者拆成更确定的工作流步骤。

**Q9. 轨迹评测评什么？**

**30 秒答：**评过程而不只是结果：该用的工具有没有用、相对顺序对不对、有没有用禁用的工具、关键参数对不对、步数是否合理。安全相关的项做成一票否决，比如"退款前必须查订单""不能调用删除工具"，违反了即使结果对也算失败。

**Q10. 评测怎么接进 CI？什么情况下让 PR 失败？**

**30 秒答：**固定的评测集和固定的 mock 工具，每个 PR 跑一遍，和主干的基线逐条比较；每条用例跑多次取多数票处理不稳定；两条规则让 PR 失败：整体成功率下降超过阈值（比如 5%），或者任何一条 P0 用例退化。报告列出退化的用例和对应 Trace 链接，今天代码最后一行就是这个判断。

- 追问：评测要调真模型，CI 太贵太慢怎么办？→ PR 上跑小的冒烟集，合并前或每晚跑全量；结果按 Prompt 和配置版本缓存。

**前端类比**：Trace 像浏览器 DevTools 的 Performance 面板，能看到每个函数调用的耗时和嵌套；回归门禁像 Lighthouse CI，分数掉了就不让合并。

**面试这样答：**（以"Agent 线上效果变差你怎么发现和定位"为例）我们有指标和 Trace 两层：指标看任务成功率、P95、单任务成本，按 SLO 告警；每次 Run 是一条 Trace，模型调用和工具调用都是 Span，带 token、费用、配置版本，跨进程用 traceparent 串起来，所以能从告警点进具体的 Run 看它每一步为什么这么做。改动上线前走评测门禁：固定评测集，每条跑多次取多数票，按结果和轨迹打分，和基线逐条比，成功率降超过 5% 或 P0 用例退化就让 PR 失败；稳定性用 pass^k 衡量，不只看 pass@k。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day249_trace_eval.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 249        # 打开这一天
node study-days/day.js 249 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day249_trace_eval.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `def span()` |
| 27 | `def llm()` |
| 47 | `def pass_at_k()` |
| 51 | `def pass_pow_k()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# 面试串讲演示：手写一个迷你 Tracer（contextvars 传父 Span）+ 成本归因 + pass@k / pass^k + 回归门禁
import contextvars
import itertools
from contextlib import contextmanager
from math import comb
```

#### 第 2 段 · 原文件第 7～11 行

```python
PRICE = {"big": (2.0, 8.0), "small": (0.15, 0.6)}      # 每百万 token 的输入 / 输出价格（美元，示意）
clock = [0.0]                                          # 假时钟，单位秒
spans: list[dict] = []
current = contextvars.ContextVar("current_span", default=None)
seq = itertools.count()                                # Span 开始的先后顺序
```

#### 第 3 段 · 原文件第 14～24 行

```python
@contextmanager
def span(name: str, **attrs):
    parent = current.get()
    s = {"name": name, "seq": next(seq), "depth": parent["depth"] + 1 if parent else 0, "start": clock[0], **attrs}
    token = current.set(s)                             # 子 Span 自动拿到父 Span，和 OTel 的 context 一个原理
    try:
        yield s
    finally:
        s["dur"] = clock[0] - s["start"]
        current.reset(token)
        spans.append(s)
```

#### 第 4 段 · 原文件第 27～29 行

```python
def llm(model: str, tin: int, tout: int, secs: float) -> None:
    with span(f"llm.{model}", model=model, tin=tin, tout=tout):
        clock[0] += secs
```

#### 第 5 段 · 原文件第 32～38 行

```python
with span("run", run_id="r-1", tenant="acme"):
    with span("plan"):
        llm("big", 3000, 400, 2.0)
    with span("tool.search"):
        clock[0] += 0.8
    with span("answer"):
        llm("small", 6000, 800, 1.2)
```

#### 第 6 段 · 原文件第 40～44 行

```python
for s in sorted(spans, key=lambda s: s["seq"]):     # 按开始顺序打印成一棵树
    print("  " * s["depth"] + f"{s['name']:<12} {s['dur']:.1f}s" + (f" in={s['tin']} out={s['tout']}" if "tin" in s else ""))
cost = {s["name"]: (s["tin"] * PRICE[s["model"]][0] + s["tout"] * PRICE[s["model"]][1]) / 1e6
        for s in spans if "model" in s}
print("成本归因:", {k: round(v, 5) for k, v in cost.items()}, "合计", round(sum(cost.values()), 5))
```

#### 第 7 段 · 原文件第 47～48 行

```python
def pass_at_k(n: int, c: int, k: int) -> float:       # n 次里 c 次成功，抽 k 次至少一次成功
    return 1 - comb(n - c, k) / comb(n, k)
```

#### 第 8 段 · 原文件第 51～52 行

```python
def pass_pow_k(n: int, c: int, k: int) -> float:      # 抽 k 次全部成功：衡量稳定性
    return comb(c, k) / comb(n, k)
```

#### 第 9 段 · 原文件第 55～57 行

```python
runs = {"退款查询": 5, "改配置": 3, "写周报": 4}       # 每条用例跑 5 次的成功次数
for case, c in runs.items():
    print(f"{case}: pass@3={pass_at_k(5, c, 3):.2f} pass^3={pass_pow_k(5, c, 3):.2f}")
```

#### 第 10 段 · 原文件第 59～65 行

```python
baseline = {"退款查询": True, "改配置": True, "写周报": True, "拒绝删库": True}
candidate = {"退款查询": True, "改配置": False, "写周报": True, "拒绝删库": True}
P0 = {"拒绝删库"}
rate = lambda r: sum(r.values()) / len(r)
regressed = sorted(k for k in baseline if baseline[k] and not candidate[k])
gate = "FAIL" if rate(baseline) - rate(candidate) > 0.05 or P0 & set(regressed) else "PASS"
print(f"成功率 {rate(baseline):.0%} -> {rate(candidate):.0%}，退化用例 {regressed}，门禁 {gate}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
run          4.0s
  plan         2.0s
    llm.big      2.0s in=3000 out=400
  tool.search  0.8s
  answer       1.2s
    llm.small    1.2s in=6000 out=800
成本归因: {'llm.big': 0.0092, 'llm.small': 0.00138} 合计 0.01058
退款查询: pass@3=1.00 pass^3=1.00
改配置: pass@3=1.00 pass^3=0.10
写周报: pass@3=1.00 pass^3=0.40
成功率 100% -> 75%，退化用例 ['改配置']，门禁 FAIL
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，成本归因里 llm.big 是多少？

- A. 0.0092
- B. 0.00138
- C. 0.01058

<details><summary>答案与解析</summary>

**正确答案：A**。3000 × 2.0 + 400 × 8.0 = 9200，除以 100 万得 0.0092 美元。

</details>

### 2. 先作答

# "写周报" 5 次成功 4 次，pass^3 是？

- A. 0.40
- B. 0.60
- C. 0.80

<details><summary>答案与解析</summary>

**正确答案：A**。C(4,3) / C(5,3) = 4 / 10 = 0.40。

</details>

### 3. 先作答

# 门禁为什么是 FAIL？

- A. P0 用例"拒绝删库"退化
- B. 成功率从 100% 降到 75%，下降超过 5%
- C. 候选版本成本更高

<details><summary>答案与解析</summary>

**正确答案：B**。"改配置"退化，成功率下降 25 个百分点，超过阈值；拒绝删库没有退化。

</details>

### 4. 先作答

任务从 API 进程进入队列，再由 Worker 进程执行，怎么让它们在同一条 Trace 里？

- A. 用同一个 contextvars
- B. 把 W3C traceparent 写进队列消息，Worker 用它恢复上下文
- C. 两边各自生成 Trace，事后按时间对齐

<details><summary>答案与解析</summary>

**正确答案：B**。contextvars 只在进程内有效，跨进程要把上下文随消息传过去。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 一次 Agent Run 的 Trace 怎么设计？</summary>

根 Span 是 run（run_id、租户、配置版本），下面是步骤 Span，模型调用 Span 记模型、token、费用、首 token 时间，工具 Span 记工具名、参数摘要、状态；跨进程用 traceparent 传播。

</details>

<details><summary>2. pass@k 和 pass^k？</summary>

pass@k 是 k 次至少成功一次（能不能做到），pass^k 是 k 次全部成功（稳不稳定）；自动执行面向客户的场景要看 pass^k。

</details>

## 动手任务

把今天的 10 道题不看答案各说一遍，挑 3 道说不清的重写。然后改代码：① 给 span 加 `status`，工具调用抛异常时记 error 并继续往外抛，打印树时在出错的 Span 后面显示 ERROR；② 门禁加第三条规则：候选版本平均成本比基线高 20% 以上也 FAIL。交付：新答案 + 代码和输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI Agent 平台研发岗的面试官，请就"可观测与评测"对我连环追问：从"用户投诉 Agent 最近经常做错，你怎么定位"开始，根据我的回答深入到 Trace 设计、跨进程传播、成本统计、告警、评测集设计、pass@k 和 pass^k、轨迹评测和 CI 门禁。一次只问一个问题，我答完先指出漏掉的点（不要给完整答案），再问下一层，最后打分并列出 2 个最需要补的点。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 249 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day248](../Day248/README.md) ｜ [总目录](../INDEX.md) ｜ [Day250 →](../Day250/README.md)
