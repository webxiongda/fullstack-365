# Day 207 · 日志、指标与告警

> 第 30 周 · 可观测性 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-07-08（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能分清日志、指标、Trace 各自回答什么问题，写出带 run_id 的结构化日志，用 OpenTelemetry Metrics 记录计数器和延迟直方图，并设计"持续 N 个窗口才触发"的告警规则

**为什么值得学**：Trace 只能看单次 Run，线上"今天错误率是不是涨了、p95 延迟多少、半夜要不要叫人"要靠指标和告警；面试问"你们的 Agent 平台怎么监控"，能讲清低基数标签和告警防抖的人才像值过班

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 日志、指标、Trace 分别回答什么？
2. 指标标签为什么要低基数？
3. 告警怎么防抖？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 结构化日志 | 每行日志是一个 JSON 对象，字段固定（level、msg、run_id、trace_id），能按字段查询和聚合 |
| Counter / Histogram / Gauge | 计数器只增不减（调用次数）；直方图记录分布（延迟落在哪个区间）；仪表记录当前值（队列长度） |
| 基数 Cardinality | 一个指标的标签组合有多少种。标签里放 user_id、run_id 会产生几百万条时间序列，把监控系统撑爆 |
| p95 | 95% 的请求都比它快。比平均值更能反映"慢的那批用户"的体验 |
| for 持续时间 | Prometheus 告警规则里的字段：条件要连续满足这么久才真正触发，防止抖动误报 |
| SLO / 错误预算 | 服务目标，比如"99% 的 Run 成功"；剩下的 1% 就是允许失败的额度，用得太快就告警 |

**结论**：三种信号各管一件事。**指标**告诉你"有没有出问题、多严重"（便宜，能长期保存，适合告警）；**Trace** 告诉你"问题出在哪一步"；**日志**给出"当时的具体细节"。三者用 **trace_id / run_id** 串起来：告警 → 看指标面板定位时间段和工具 → 找到报错的 Run 打开 Trace → 在 Trace 里点到对应日志。

**1. 结构化日志**

```
{"level": "ERROR", "msg": "tool failed", "run_id": "run-42", "tool": "search", "error": "429"}
```

- msg 写固定文案，变量全放字段里。这样能按 msg 聚合出"tool failed 今天出现了多少次"。
- 每行都带 run_id 和 trace_id。OTel 有日志自动关联（opentelemetry-instrumentation-logging），会把当前 span 的 trace_id 注入日志记录；也可以像今天代码一样手动放进 ctx。
- 级别要克制：ERROR 是需要人看的，模型返回格式错了但重试成功只是 WARNING。
- 提示词和模型输出这种大文本不进日志，放 Trace（有脱敏、有采样）；日志只记摘要。

前端类比：这和前端埋点 SDK 一样，事件名固定、参数放 properties，才能在分析平台里按事件聚合。

**2. 指标：Agent 平台该有哪些**

| 指标 | 类型 | 标签（低基数） |
| --- | --- | --- |
| yoke.run.total | Counter | agent、status（succeeded / failed / timeout） |
| yoke.tool.calls | Counter | tool、status |
| yoke.llm.latency | Histogram（ms） | model |
| yoke.llm.tokens | Counter | model、type（input / cached / output） |
| yoke.queue.depth | Gauge | queue |

这套思路叫 **RED**：Rate 请求量、Errors 错误、Duration 耗时。**标签只放取值有限的字段**，tenant 如果有几千个也要慎重，按套餐等级聚合更安全；具体某个租户、某个 Run 的情况去 Trace 和日志里查。

**3. 直方图和 p95**：今天代码给延迟设了 [100, 500, 1000, 3000] 毫秒的桶，10 次调用分别落在 5 个桶里。直方图只存"每个桶有几个"，所以 p95 只能估出"落在大于 3000ms 那个桶"，**不是精确值**。Prometheus 的 `histogram_quantile` 会在桶内做线性插值，桶边界要按你关心的阈值来设：如果 SLO 是"3 秒内"，就一定要有 3000 这个边界。OTel 里用 `View` + `ExplicitBucketHistogramAggregation` 自定义边界，以 opentelemetry-sdk 1.46.1 为准。

**4. 告警规则要防抖**

```
- alert: ToolErrorRateHigh
  expr: sum(rate(yoke_tool_calls_total{status="error"}[5m])) by (tool)
        / sum(rate(yoke_tool_calls_total[5m])) by (tool) > 0.10
  for: 10m
  labels: {severity: page}
  annotations: {summary: "工具 {{ $labels.tool }} 错误率超过 10%"}
```

`for: 10m` 的意思是条件要连续满足 10 分钟。今天代码的 `evaluate` 就是它的原理：第 2 个窗口 25% 只到 PENDING，下一个窗口回落就清零；第 4～6 个窗口连续 3 次超标才 FIRING。没有这一步，一次偶发的 429 就会半夜把人叫醒，告警多了大家就不看了。

**5. 什么值得告警**

- **症状优先**：用户能感知到的（Run 失败率、p95 延迟、队列积压）才 page 人；CPU 高这种原因类的放面板。
- **错误预算消耗速度**：SLO 99% 成功率，如果 1 小时内用掉了一个月错误预算的 2%，说明照这个速度两天就用完，要立即处理（多窗口燃烧率告警）。
- **Agent 特有的**：单 Run 平均模型调用次数突然上涨（原地打转）、成本小时环比翻倍（第 206 天）、注入检测命中次数突增（第 198 天，可能有人在攻击）。

**6. 常见坑**

- 标签里放 run_id、user_id、完整 URL，时间序列爆炸。
- 只看平均延迟，慢请求被平均掉了。
- 日志 msg 里拼变量，没法聚合；日志里打印完整提示词和密钥。
- 告警没有 for、没有分级，每天几十条，最后被静音。
- 告警消息里没有链接，值班的人不知道该看哪个面板。告警里要带面板链接和处理手册。

**面试这样答：**我把信号分三类：指标用来发现问题和告警，Trace 定位到哪一步，日志看细节，三者用 trace_id 和 run_id 串起来。日志是结构化 JSON，msg 固定、变量放字段、每行带 run_id。指标按 RED 方法记 Run 数、工具调用、模型延迟直方图和 token，标签只放低基数字段，具体 Run 去 Trace 里查；直方图的桶边界按 SLO 阈值设。告警优先告用户能感知的症状，规则带 for 持续时间防抖，配合错误预算燃烧率；Agent 特有的还会监控每 Run 调用次数、小时成本和注入检测命中数。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day207_logs_metrics_alerts.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 207        # 打开这一天
node study-days/day.js 207 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with opentelemetry-sdk==1.46.1 python day207_logs_metrics_alerts.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 11 | `class JsonFormatter` |
| 12 | `def format()` |
| 47 | `def p95_upper()` |
| 59 | `def evaluate()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 日志、指标、告警：结构化日志带 run_id；指标用 OpenTelemetry Metrics 记录；告警规则带"持续 N 个窗口"才触发
import json
import logging
import sys
```

#### 第 2 段 · 原文件第 6～8 行

```python
from opentelemetry.sdk.metrics import Histogram, MeterProvider
from opentelemetry.sdk.metrics.export import InMemoryMetricReader
from opentelemetry.sdk.metrics.view import ExplicitBucketHistogramAggregation, View
```

#### 第 3 段 · 原文件第 11～14 行

```python
class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:   # 一行一个 JSON，方便 Loki / ELK 按字段查
        return json.dumps({"level": record.levelname, "msg": record.getMessage(),
                           **getattr(record, "ctx", {})}, ensure_ascii=False)
```

#### 第 4 段 · 原文件第 17～21 行

```python
handler = logging.StreamHandler(sys.stdout)
handler.setFormatter(JsonFormatter())
log = logging.getLogger("yoke")
log.addHandler(handler)
log.setLevel(logging.INFO)
```

#### 第 5 段 · 原文件第 23～29 行

```python
reader = InMemoryMetricReader()
bounds = [100, 500, 1000, 3000]   # 延迟桶边界（毫秒）
provider = MeterProvider(metric_readers=[reader], views=[
    View(instrument_type=Histogram, aggregation=ExplicitBucketHistogramAggregation(boundaries=bounds))])
meter = provider.get_meter("yoke.runtime")
tool_calls = meter.create_counter("yoke.tool.calls")
llm_latency = meter.create_histogram("yoke.llm.latency", unit="ms")
```

#### 第 6 段 · 原文件第 31～37 行

```python
TOOL_RESULTS = [("search", "ok")] * 6 + [("search", "error")] * 2 + [("fetch", "ok")] * 2   # 标签只放低基数字段
for tool, status in TOOL_RESULTS:
    tool_calls.add(1, {"tool": tool, "status": status})
for ms in [80, 120, 300, 450, 700, 900, 1200, 2500, 4200, 6100]:
    llm_latency.record(ms, {"model": "fake-4o"})
log.error("tool failed", extra={"ctx": {"run_id": "run-42", "tool": "search", "error": "429"}})
log.warning("llm slow", extra={"ctx": {"run_id": "run-42", "latency_ms": 6100}})
```

#### 第 7 段 · 原文件第 39～44 行

```python
metrics = {m.name: m.data.data_points for rm in reader.get_metrics_data().resource_metrics
           for sm in rm.scope_metrics for m in sm.metrics}
calls = {(p.attributes["tool"], p.attributes["status"]): p.value for p in metrics["yoke.tool.calls"]}
print("工具调用:", dict(sorted(calls.items())))
hist = metrics["yoke.llm.latency"][0]
print("延迟桶:", list(zip([f"<={b}" for b in bounds] + [">3000"], hist.bucket_counts)), "count", hist.count)
```

#### 第 8 段 · 原文件第 47～52 行

```python
def p95_upper(bucket_counts, bounds) -> str:   # 直方图只能估出"p95 落在哪个桶"，不是精确值
    need, acc = 0.95 * sum(bucket_counts), 0
    for i, c in enumerate(bucket_counts):
        acc += c
        if acc >= need:
            return f"<={bounds[i]}ms" if i < len(bounds) else f">{bounds[-1]}ms"
```

#### 第 9 段 · 原文件第 55～56 行

```python
err_rate = calls[("search", "error")] / (calls[("search", "error")] + calls[("search", "ok")])
print(f"search 错误率 {err_rate:.0%}，LLM p95 {p95_upper(hist.bucket_counts, bounds)}")
```

#### 第 10 段 · 原文件第 59～64 行

```python
def evaluate(windows: list[float], threshold: float, for_n: int) -> list[str]:
    states, streak = [], 0                          # 连续 for_n 个窗口超阈值才 FIRING，防止抖动误报
    for v in windows:
        streak = streak + 1 if v > threshold else 0
        states.append("FIRING" if streak >= for_n else ("PENDING" if streak else "OK"))
    return states
```

#### 第 11 段 · 原文件第 67 行

```python
print("错误率告警（>10% 持续 3 个窗口）:", evaluate([0.02, 0.25, 0.04, 0.15, 0.18, err_rate, 0.03], 0.10, 3))
```

### 参考输出（你的程序最后应该打印出这些）

```text
{"level": "ERROR", "msg": "tool failed", "run_id": "run-42", "tool": "search", "error": "429"}
{"level": "WARNING", "msg": "llm slow", "run_id": "run-42", "latency_ms": 6100}
工具调用: {('fetch', 'ok'): 2, ('search', 'error'): 2, ('search', 'ok'): 6}
延迟桶: [('<=100', 1), ('<=500', 3), ('<=1000', 2), ('<=3000', 2), ('>3000', 2)] count 10
search 错误率 25%，LLM p95 >3000ms
错误率告警（>10% 持续 3 个窗口）: ['OK', 'PENDING', 'OK', 'PENDING', 'PENDING', 'FIRING', 'OK']
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，延迟直方图 "&lt;=500" 这个桶里有几次调用？

- A. 2
- B. 3
- C. 4

<details><summary>答案与解析</summary>

**正确答案：B**。120、300、450 三次落在 (100, 500] 区间；80 在 &lt;=100 桶里。

</details>

### 2. 先作答

# 告警序列 [0.02, 0.25, 0.04, 0.15, 0.18, 0.25, 0.03]，阈值 10%，持续 3 个窗口。第一次 FIRING 是第几个窗口？

- A. 第 2 个
- B. 第 5 个
- C. 第 6 个

<details><summary>答案与解析</summary>

**正确答案：C**。第 4、5、6 个窗口连续超标，第 6 个达到 3 次才 FIRING；第 2 个只超了一次，是 PENDING。

</details>

### 3. 先作答

给 yoke.llm.latency 加一个 run_id 标签方便排查，问题是？

- A. 没有问题
- B. 每个 Run 一条时间序列，基数爆炸；单个 Run 的情况应该去 Trace 查
- C. 会让延迟变高

<details><summary>答案与解析</summary>

**正确答案：B**。指标标签只放低基数字段（model、tool、status）。

</details>

### 4. 先作答

# 今天代码估出的 LLM p95 是 "&gt;3000ms"。真实 p95 是多少？

- A. 正好 3000ms
- B. 不知道精确值，只知道大于 3000ms
- C. 6100ms

<details><summary>答案与解析</summary>

**正确答案：B**。直方图只存每个桶的计数，丢掉了具体值。想精确判断某个阈值，就要在那个阈值设桶边界。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 日志、指标、Trace 分别回答什么？</summary>

指标：有没有出问题、多严重（告警用）；Trace：出在哪一步；日志：当时的具体细节。三者用 trace_id / run_id 关联。

</details>

<details><summary>2. 指标标签为什么要低基数？</summary>

每种标签组合是一条时间序列，放 run_id、user_id 会产生海量序列撑爆监控系统；具体个体去 Trace 和日志里查。

</details>

<details><summary>3. 告警怎么防抖？</summary>

规则加 for 持续时间，连续满足才触发；只对用户能感知的症状 page，用错误预算燃烧率做分级。

</details>

## 动手任务

运行今天的代码，然后：① 加一个 `yoke.run.total` 计数器，按 status 记录 succeeded 8 次、failed 2 次，算出成功率；② 给 JSON 日志加 `trace_id` 字段：在一个 OTel span 里打日志，从 `trace.get_current_span().get_span_context()` 取出来（只打印"有没有"，不打印具体值）；③ 把直方图边界改成 [500, 1000, 2000, 5000]，重新估 p95，说明为什么结果变了；④ 写一条 Prometheus 告警规则：单 Run 平均模型调用次数 1 小时内超过 15 次持续 15 分钟。交付：代码 + 输出 + 规则 YAML。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了日志、指标和告警，给 YokeAgent 设计了指标清单和告警规则（粘贴）。请你扮演 SRE 负责人做评审，一次问一个问题：哪些指标的标签基数有风险、桶边界是否匹配 SLO、哪些告警会半夜误报、告警触发后值班的人第一步看什么、Agent 原地打转能不能被指标发现。等我回答后再点评和追问，不要直接给出修改后的规则。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 207 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day206](../Day206/README.md) ｜ [总目录](../INDEX.md) ｜ [Day208 →](../Day208/README.md)
