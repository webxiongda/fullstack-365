# Day 209 · 项目 M30：全链路 Trace

> 第 30 周 · 可观测性 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-07-10（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M30：给 YokeAgent 的每次 Run 生成一条完整 Trace：每次模型调用记 token 和费用，工具调用记输入和错误，Run 和 Trace 能互相跳转，敏感字段导出前脱敏，并在 Langfuse 里看到调用树

**为什么值得学**：Agent 出问题时要能回答"它为什么这么做"，所以每一步的输入输出和决策都要可追踪；M30 做完，面试讲可观测性时就能打开真实的调用树当证据

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M30 的 Trace 结构？
2. Run 和 Trace 怎么互相跳转？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M30：全链路 Trace**，技术栈 **OpenTelemetry + Langfuse**（opentelemetry-sdk 1.46.1，langfuse 5.3.0）。验收标准（和"项目"页一致）：① Langfuse 里能看到一次 Run 的完整调用树；② Trace 和 Run ID 能互相跳转；③ 失败的 Step 能看到输入和错误；④ 敏感字段脱敏。下面 7 步按顺序做。

**第 1 步：初始化（20 分钟）**：在 Runtime 启动时创建一次 TracerProvider，`service.name=yoke-agent`，加 `BatchSpanProcessor(OTLPSpanExporter())` 指向 Langfuse 的 OTLP 端点（第 205 天方式二），或者直接用 Langfuse SDK。端点和密钥从环境变量读。测试环境注入 `InMemorySpanExporter`。**坑**：Celery / arq Worker 每个进程都要初始化，进程退出前 `shutdown()`。

**第 2 步：Run = 根 span（20 分钟）**

```
with tracer.start_as_current_span("agent.run", attributes={
        "yoke.run.id": run.id, "yoke.agent": run.agent, "yoke.tenant": run.tenant,
        "user.id": run.user_id, "session.id": run.thread_id}) as root:
    run.trace_id = format(root.get_span_context().trace_id, "032x")
    repo.save(run)                     # runs 表新增 trace_id 列
    ...
```

异步执行时，API 层创建 Run 的那个 span 的 traceparent 要随任务消息传给 Worker（第 204 天），这样"POST /runs 请求"和"Worker 执行"在同一条 Trace 上。

**第 3 步：模型调用 = generation（30 分钟）**：在模型网关（第 28 周）的统一调用函数里开 span，记 `gen_ai.request.model`、`gen_ai.usage.input_tokens / output_tokens`、按第 206 天的价格表算出的 `yoke.cost_usd`。根 span 结束前写入整个 Run 的总 token 和总费用。**坑**：流式调用要在流结束后再写 usage；重试的每一次都单独一个 span。

**第 4 步：工具调用 = tool span（30 分钟）**：在第 18 周的 `Registry.call` 里统一开 span，记工具名、脱敏后的参数、结果摘要。失败时 `record_exception` + `set_status(ERROR)`，这样第 ③ 条验收"失败的 Step 能看到输入和错误"自然满足。MCP 工具调用通过 traceparent 让 MCP Server 那边也接上。

**第 5 步：脱敏（25 分钟）**：写一个 `mask()`，所有写进 span 属性的 input / output 都过它：已知敏感字段名（api_key、password、phone、id_card）整体替换成 ***，自由文本里的 sk-、ghp_、手机号用正则替换，再加上第 201 天 Broker 的真值精确替换。用 Langfuse SDK 时把它传给 `Langfuse(mask=...)`。写一个测试：把所有导出的 span 属性拼成字符串，断言里面**搜不到**测试用的明文密钥和手机号。

**第 6 步：双向跳转（25 分钟）**

- **Run → Trace**：前端 Run 详情页加一个"在 Langfuse 打开"按钮，链接用 runs 表里的 trace_id 拼出来（Langfuse SDK 有 `get_trace_url(trace_id=...)`）。
- **Trace → Run**：根 span 属性里有 `yoke.run.id`，Langfuse 里能看到，也能按它搜索；再在 metadata 里放一个 YokeAgent 后台的 Run 详情链接。
- 另一种做法：用 `Langfuse.create_trace_id(seed=run_id)` 从 run_id 确定性地算出 trace_id，两边不用存映射也能互查。

**第 7 步：验收和演示（30 分钟）**：用假模型跑一个"搜索 → 抓取失败 → 总结"的 Run，在 Langfuse 里截图调用树；写 pytest 用 InMemorySpanExporter 断言：所有 span 同一个 trace_id、根 span 有 run.id 和总费用、失败的工具 span 是 ERROR 且有 exception 事件和输入、导出内容不含明文敏感信息。README 写埋点设计和截图。

下面的代码是 M30 的**最小可运行版本**（不联网，用内存导出器代替 Langfuse）：一次 Run 4 个子 span，打印 token、费用、失败工具的输入和错误，再检查 Run 和 Trace 能互查、导出数据不含明文密钥和手机号。

**常见坑汇总**：Worker 没 flush 丢数据；异步任务没传 traceparent，API 和 Worker 断成两条 Trace；span 名字带变量导致聚合失败；mask 漏了 dict 嵌套和错误信息；只给根 span 设 user.id；把完整提示词无采样全量上报导致存储成本暴涨。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day209_m30_trace.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 209        # 打开这一天
node study-days/day.js 209 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with opentelemetry-sdk==1.46.1 python day209_m30_trace.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 19 | `def mask()` |
| 24 | `def llm_step()` |
| 33 | `def tool_step()` |
| 41 | `def run()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# M30 最小闭环：一次 Run = 一条 Trace。模型调用记 token 和费用，工具失败记输入和错误，敏感字段导出前脱敏
import json
import re
```

#### 第 2 段 · 原文件第 5～8 行

```python
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.trace import Status, StatusCode
```

#### 第 3 段 · 原文件第 10～16 行

```python
exporter = InMemorySpanExporter()
provider = TracerProvider()
provider.add_span_processor(SimpleSpanProcessor(exporter))
tracer = provider.get_tracer("yoke.runtime")
PRICE = {"fake-4o": (2.5, 10.0)}                  # 示例价：美元 / 百万 token（输入, 输出）
SENSITIVE_KEYS = {"api_key", "password", "phone"}
RUN_INDEX: dict[str, str] = {}                     # run_id -> trace_id，真实项目存在 runs 表的 trace_id 列
```

#### 第 4 段 · 原文件第 19～21 行

```python
def mask(obj: dict) -> str:
    safe = {k: ("***" if k in SENSITIVE_KEYS else v) for k, v in obj.items()}
    return re.sub(r"sk-[\w-]{6,}", "sk-***", json.dumps(safe, ensure_ascii=False))
```

#### 第 5 段 · 原文件第 24～30 行

```python
def llm_step(name: str, prompt: dict, tin: int, tout: int, totals: dict) -> None:
    with tracer.start_as_current_span(name) as span:
        cost = round((tin * PRICE["fake-4o"][0] + tout * PRICE["fake-4o"][1]) / 1e6, 6)
        span.set_attributes({"gen_ai.request.model": "fake-4o", "gen_ai.usage.input_tokens": tin,
                             "gen_ai.usage.output_tokens": tout, "yoke.cost_usd": cost, "yoke.input": mask(prompt)})
        totals["tokens"] += tin + tout
        totals["cost"] += cost
```

#### 第 6 段 · 原文件第 33～38 行

```python
def tool_step(name: str, args: dict, fail: str | None = None) -> None:
    with tracer.start_as_current_span(f"tool.{name}") as span:
        span.set_attribute("yoke.input", mask(args))   # 失败排查最需要的就是"当时传了什么"
        if fail:
            span.record_exception(RuntimeError(fail))
            span.set_status(Status(StatusCode.ERROR, fail))
```

#### 第 7 段 · 原文件第 41～49 行

```python
def run(run_id: str) -> None:
    totals = {"tokens": 0, "cost": 0.0}
    with tracer.start_as_current_span("agent.run", attributes={"yoke.run.id": run_id}) as root:
        RUN_INDEX[run_id] = format(root.get_span_context().trace_id, "032x")
        llm_step("llm.plan", {"q": "查武汉 Agent 岗位", "api_key": "sk-live-123456"}, 900, 120, totals)
        tool_step("search_jobs", {"city": "武汉", "phone": "13812345678"})
        tool_step("fetch_jd", {"url": "https://site-a.example/jd"}, fail="403 Forbidden")
        llm_step("llm.answer", {"q": "总结 JD"}, 1500, 300, totals)
        root.set_attributes({"yoke.total_tokens": totals["tokens"], "yoke.total_cost_usd": round(totals["cost"], 6)})
```

#### 第 8 段 · 原文件第 52～63 行

```python
run("run-42")
spans = exporter.get_finished_spans()
root = next(s for s in spans if s.parent is None)
print(f"{root.name} run.id={root.attributes['yoke.run.id']} tokens={root.attributes['yoke.total_tokens']} "
      f"cost=${root.attributes['yoke.total_cost_usd']}")
for s in spans[:-1]:                               # 子 span 按结束顺序排列，就是执行顺序
    a = s.attributes
    parts = [f"  {s.name:<17}", "OK" if s.status.is_ok else f"ERROR({s.status.description})"]
    if "yoke.cost_usd" in a:
        parts.append(f"tokens={a['gen_ai.usage.input_tokens']}+{a['gen_ai.usage.output_tokens']} cost=${a['yoke.cost_usd']}")
    parts += [f"event:{e.name}" for e in s.events] + [f"input={a['yoke.input']}"]
    print(" ".join(parts))
```

#### 第 9 段 · 原文件第 65～69 行

```python
trace_id = RUN_INDEX["run-42"]
print("Run -> Trace -> Run 能互查:", {format(s.context.trace_id, "032x") for s in spans} == {trace_id}
      and root.attributes["yoke.run.id"] == "run-42")
dump = json.dumps([dict(s.attributes) for s in spans], ensure_ascii=False)
print("导出数据含明文密钥或手机号:", bool(re.search(r"sk-live|13812345678", dump)))
```

### 参考输出（你的程序最后应该打印出这些）

```text
agent.run run.id=run-42 tokens=2820 cost=$0.0102
  llm.plan          OK tokens=900+120 cost=$0.00345 input={"q": "查武汉 Agent 岗位", "api_key": "***"}
  tool.search_jobs  OK input={"city": "武汉", "phone": "***"}
  tool.fetch_jd     ERROR(403 Forbidden) event:exception input={"url": "https://site-a.example/jd"}
  llm.answer        OK tokens=1500+300 cost=$0.00675 input={"q": "总结 JD"}
Run -> Trace -> Run 能互查: True
导出数据含明文密钥或手机号: False
```

## 本周项目里程碑 M30

**全链路 Trace** ｜ 技术栈：OpenTelemetry + Langfuse

每次 Run 生成一条完整 Trace：每次模型调用、工具调用、耗时、token、费用

验收标准：

- [ ] Langfuse 里能看到一次 Run 的完整调用树
- [ ] Trace 和 Run ID 能互相跳转
- [ ] 失败的 Step 能看到输入和错误
- [ ] 敏感字段脱敏

**面试讲法**：Agent 出问题时要能回答"它为什么这么做"，所以每一步的输入输出和决策都要可追踪。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，整个 Run 的总费用是？

- A. $0.00345
- B. $0.0102
- C. $0.00675

<details><summary>答案与解析</summary>

**正确答案：B**。llm.plan $0.00345 + llm.answer $0.00675 = $0.0102，在根 span 结束前写进 yoke.total_cost_usd。

</details>

### 2. 先作答

# tool.search_jobs 记录的 input 是？

- A. {"city": "武汉", "phone": "13812345678"}
- B. {"city": "武汉", "phone": "***"}
- C. 没有记录 input

<details><summary>答案与解析</summary>

**正确答案：B**。phone 在 SENSITIVE_KEYS 里，mask 整体替换成 ***。最后一行"导出数据含明文密钥或手机号: False"就是验收测试。

</details>

### 3. 先作答

API 收到 POST /runs 后把任务丢进队列，Worker 执行。Langfuse 里看到两条互不相关的 Trace。原因？

- A. Langfuse 不支持异步
- B. 任务消息里没带 traceparent，Worker 开了新的根 span
- C. trace_id 太长

<details><summary>答案与解析</summary>

**正确答案：B**。API 端 inject 进消息，Worker 端 extract 作为父上下文，两段才能接到同一条 Trace。

</details>

### 4. 先作答

不在数据库存 trace_id，也能从 run_id 找到 Langfuse 里的 Trace 的办法是？

- A. 按时间范围搜索
- B. 用 Langfuse.create_trace_id(seed=run_id) 确定性地生成 trace_id
- C. 把 run_id 当 span 名字

<details><summary>答案与解析</summary>

**正确答案：B**。同一个 seed 总是生成同一个 trace_id，两边都能算出来。不过存一列 trace_id 更直观，两种都可以。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M30 的 Trace 结构？</summary>

一个 Run 一条 Trace：根 span agent.run 带 run.id、租户、用户、总 token 和总费用；模型调用是 generation，记模型、usage、费用；工具调用记脱敏输入，失败记 exception 事件和 ERROR 状态。

</details>

<details><summary>2. Run 和 Trace 怎么互相跳转？</summary>

runs 表存 trace_id，前端拼 Langfuse 链接；根 span 带 yoke.run.id 和后台链接；或用 create_trace_id(seed=run_id) 确定性生成。

</details>

## 动手任务

项目日（约 3 小时）：① 按第 1～4 步给 Runtime、模型网关、工具注册表加埋点；② 写 `mask()` 和"导出内容不含明文敏感信息"的测试；③ runs 表加 trace_id 列，前端 Run 详情页加"在 Langfuse 打开"按钮；④ 自托管或用云 Langfuse，跑一次带失败工具的 Run 并截图调用树（没条件就用 ConsoleSpanExporter 输出代替并说明）；⑤ 写 4 个 pytest 断言（同一 trace_id、根 span 汇总、失败 span 有输入和错误、无明文敏感信息）。交付：PR + 截图 + 测试输出。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在做 YokeAgent 的 M30 全链路 Trace：埋点位置、span 属性设计、脱敏函数、Run 和 Trace 的关联方式如下（粘贴）。请你扮演 code review 的资深工程师，一次只问一个问题：异步队列和 MCP 调用的上下文怎么传、流式调用的 usage 怎么记、重试怎么体现在树上、mask 会不会漏、采样后报错的 Run 会不会丢、上报失败会不会影响主流程。等我回答后指出问题，不要直接给修改后的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 209 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day208](../Day208/README.md) ｜ [总目录](../INDEX.md) ｜ [Day210 →](../Day210/README.md)
