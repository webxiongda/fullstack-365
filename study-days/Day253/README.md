# Day 253 · Trace、Span 与 OpenTelemetry

> 第 37 周 · 可观测性与评测 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-30（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清 Trace、Span、父子关系、Span 类型、属性、事件、状态和上下文传播，并用 OpenTelemetry SDK 1.46.1 给一次 Agent Run 记录出完整的调用树

**为什么值得学**：Agent 一次 Run 里有十几次模型和工具调用，出了问题不看调用树根本不知道慢在哪、错在哪；"你怎么排查 Agent 问题"是平台岗必问题，OpenTelemetry 是行业标准答案，也是下周 Langfuse 的底座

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
- `node study-days/day.js 253`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 253 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 253 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 253 天：Trace、Span 与 OpenTelemetry」，阶段目标：能讲清 Trace、Span、父子关系、Span 类型、属性、事件、状态和上下文传播，并用 OpenTelemetry SDK 1.46.1 给一次 Agent Run 记录出完整的调用树。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Trace 和 Span 是什么关系？
2. 跨服务和异步任务怎么接上同一条 Trace？
3. Simple 和 Batch 两种 SpanProcessor 怎么选？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Trace 链路 | 一次完整请求（一次 Agent Run）从头到尾经过的所有步骤，用一个 32 位十六进制的 trace_id 串起来 |
| Span | 链路里的一个步骤：一次模型调用、一次工具调用。有名字、开始结束时间、父 span、属性、事件、状态 |
| SpanKind | 这个 span 的角色：INTERNAL 内部步骤、CLIENT 发出请求、SERVER 接收请求、PRODUCER / CONSUMER 消息队列 |
| Attributes / Events / Status | 属性是键值对（模型名、token 数）；事件是 span 里某个时刻发生的事（异常）；状态是 UNSET / OK / ERROR |
| 上下文传播 Propagation | 跨进程时把 trace_id 和父 span_id 放进请求头（W3C traceparent），对方取出来接到同一条链上 |
| Provider / Processor / Exporter | Provider 造 tracer；Processor 决定 span 结束后怎么处理（立刻还是攒批）；Exporter 决定发到哪（内存、控制台、OTLP） |
| 采样 Sampling | 不是每条 Trace 都保存。头部采样在开始时决定，尾部采样等整条结束后按"有没有报错、慢不慢"决定 |

**结论**：可观测性要回答的是"这次 Run 到底发生了什么"。日志是一行行孤立的文字，Trace 是**一棵树**：根是 agent.run，下面挂着每次模型调用和工具调用，跨服务的调用也能接在同一棵树上。OpenTelemetry（OTel）是厂商中立的标准，代码只写一次，后端想换 Jaeger、Tempo、Langfuse 都只改导出器。以 opentelemetry-sdk 1.46.1 为准。

**1. 前端类比**：Chrome DevTools 的 Performance 面板就是一个 Trace 查看器：每个色块是一个 span，上下嵌套表示调用关系，宽度是耗时。React Profiler、Sentry 的 Performance 也是同一个模型。OTel 在 Python 里用 `contextvars` 记住"当前 span"，相当于 Node 里的 `AsyncLocalStorage`，所以 `with tracer.start_as_current_span(...)` 嵌套时会自动成为父子关系，不需要手动传 parent。

**2. 三个组件怎么搭（今天代码前 6 行）**

```
provider = TracerProvider(resource=Resource.create({"service.name": "yoke-agent"}))
provider.add_span_processor(SimpleSpanProcessor(InMemorySpanExporter()))   # 测试用
# 生产：
# from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
# provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(endpoint=".../v1/traces")))
tracer = provider.get_tracer("yoke.runtime")
```

- **SimpleSpanProcessor**：span 一结束就同步导出，适合测试，输出顺序确定。
- **BatchSpanProcessor**：攒一批在后台线程发送，生产用，不阻塞业务。短命进程（脚本、Serverless）退出前要调 `provider.shutdown()` 或 `force_flush()`，否则最后一批会丢。
- **InMemorySpanExporter**：span 存在内存里，测试里断言"有没有记录 token、错误有没有标出来"，是可观测性代码的单元测试方式。

**3. 今天代码的调用树**

```
agent.run [INTERNAL]  run.id=run-42
  llm.chat [CLIENT]  gen_ai.request.model / gen_ai.usage.input_tokens
  tool.search_jobs [CLIENT]
    mcp.search_jobs [SERVER]    ← 另一个服务，靠 traceparent 接上来
  tool.fetch_jd  ERROR  event:exception
```

5 个 span 属于同一条 Trace。注意导出顺序是**结束顺序**：子 span 先结束先导出，根 span 最后，所以打印树时要先按 parent 分组再从根往下走。

**4. 跨服务传播：traceparent**

```
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
             版本-trace_id(32位)-父 span_id(16位)-flags(01=已采样)
```

今天代码里 `propagator.inject(headers)` 把当前上下文写进请求头，模拟的 MCP 工具服务用 `propagator.extract(headers)` 取出来作为父上下文，于是 mcp.search_jobs 成了 tool.search_jobs 的子节点。真实项目里 httpx、FastAPI 有现成的自动埋点包（opentelemetry-instrumentation-httpx / -fastapi），会自动做这件事。异步任务也一样：第 28 周把 Run 丢进队列时，要把 traceparent 一起放进任务消息里，Worker 取出来接上。

**5. 属性怎么起名：GenAI 语义约定**

| 属性 | 含义 |
| --- | --- |
| gen_ai.operation.name | chat / embeddings / execute_tool |
| gen_ai.request.model / gen_ai.response.model | 请求的模型和实际响应的模型 |
| gen_ai.usage.input_tokens / output_tokens | 输入、输出 token 数 |

OTel 为大模型调用定义了一组语义约定（还在演进中，属性名以官方文档当前版本为准）。按约定起名，Langfuse 这类后端才能自动识别出"这是一次模型调用"并算钱。业务字段用自己的前缀，比如 `yoke.run.id`、`yoke.tenant`。

**6. 状态和异常**：状态默认 UNSET，只有出错才设 ERROR，不需要手动给每个成功的 span 设 OK。异常用 `span.record_exception(e)` 记成一个名为 exception 的事件（带异常类型、消息、堆栈），再 `set_status(ERROR, 描述)`。如果异常一路抛出 with 块，`start_as_current_span` 默认会自动做这两件事；今天代码是捕获了异常继续跑，所以手动记录。

**7. 采样**：Agent 一次 Run 的 span 不多但内容大（提示词、输出），全量存储很贵。常用 `ParentBased(TraceIdRatioBased(0.1))` 保留 10%，但**报错和慢的 Run 要全留**，这需要尾部采样（在 OTel Collector 里配 tail_sampling）。开发和测试环境全量。

**8. 常见坑**

- 在线程池或 `asyncio.create_task` 里丢了上下文，子 span 变成新的根。asyncio 的 task 会复制 contextvars，线程池不会，要用 `contextvars.copy_context().run`。
- span 名字带变量（`fetch https://a.com/1`），导致后端按名字聚合时有几万种名字。名字用固定值，变量放属性里。
- 把完整提示词塞进属性又不脱敏，Trace 后端变成新的泄露点（第 250 天）。
- Batch 处理器在脚本结束时没 flush，最后几条 span 丢了，误以为埋点没生效。

**面试这样答：**我用 OpenTelemetry 做 Agent 的链路追踪：一次 Run 是一条 Trace，根 span 是 agent.run，每次模型调用和工具调用是子 span，模型 span 按 GenAI 语义约定记模型名和 token，工具失败用 record_exception 加 ERROR 状态。上下文在进程内靠 contextvars 自动传递，跨服务用 W3C traceparent 请求头，异步队列把 traceparent 放进消息。生产用 BatchSpanProcessor 加 OTLP 导出，短命进程退出前 flush；采样上普通 Run 按比例，报错和慢的 Run 用尾部采样全留。测试里用 InMemorySpanExporter 断言 span 树。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day204_otel_spans.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 253        # 打开这一天
node study-days/day.js 253 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with opentelemetry-sdk==1.46.1 python day204_otel_spans.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 16 | `def tool_server()` |
| 48 | `def show()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～7 行

```python
# Trace / Span 入门：用 OpenTelemetry SDK 记录一次 Agent Run，导出到内存，再按父子关系打印调用树
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.trace import SpanKind, Status, StatusCode
from opentelemetry.trace.propagation.tracecontext import TraceContextTextMapPropagator
```

#### 第 2 段 · 原文件第 9～13 行

```python
exporter = InMemorySpanExporter()                     # 测试用：span 结束后存进内存，生产换成 OTLP 导出器
provider = TracerProvider(resource=Resource.create({"service.name": "yoke-agent"}))
provider.add_span_processor(SimpleSpanProcessor(exporter))
tracer = provider.get_tracer("yoke.runtime")
propagator = TraceContextTextMapPropagator()
```

#### 第 3 段 · 原文件第 16～21 行

```python
def tool_server(headers: dict[str, str], query: str) -> str:
    # 模拟另一个服务（MCP 工具服务）：从请求头里取出 traceparent，接到同一条 Trace 上
    ctx = propagator.extract(headers)
    with tracer.start_as_current_span("mcp.search_jobs", context=ctx, kind=SpanKind.SERVER) as span:
        span.set_attribute("tool.query", query)
        return "12 条"
```

#### 第 4 段 · 原文件第 24～39 行

```python
with tracer.start_as_current_span("agent.run", attributes={"run.id": "run-42", "agent": "job-scout"}):
    with tracer.start_as_current_span("llm.chat", kind=SpanKind.CLIENT) as span:
        span.set_attributes({"gen_ai.request.model": "fake-4o", "gen_ai.usage.input_tokens": 820})
    with tracer.start_as_current_span("tool.search_jobs", kind=SpanKind.CLIENT):
        headers: dict[str, str] = {}
        propagator.inject(headers)                    # 把当前 Trace 上下文写进 HTTP 头
        version, trace_id, parent_id, flags = headers["traceparent"].split("-")
        print("traceparent 各段长度:", [len(version), len(trace_id), len(parent_id), len(flags)],
              "| 已采样:", bool(int(flags, 16) & 1))
        tool_server(headers, "武汉 Agent")
    with tracer.start_as_current_span("tool.fetch_jd") as span:
        try:
            raise TimeoutError("site_a 5s 无响应")
        except TimeoutError as e:
            span.record_exception(e)                  # 异常记成 span 上的 event
            span.set_status(Status(StatusCode.ERROR, str(e)))
```

#### 第 5 段 · 原文件第 41～45 行

```python
spans = exporter.get_finished_spans()                 # 按"结束顺序"排列：子 span 先结束
print("span 数:", len(spans), "| 同一条 Trace:", len({s.context.trace_id for s in spans}) == 1)
children: dict[int | None, list] = {}
for s in spans:
    children.setdefault(s.parent.span_id if s.parent else None, []).append(s)
```

#### 第 6 段 · 原文件第 48～56 行

```python
def show(span, depth: int = 0) -> None:
    parts = [span.name, f"[{span.kind.name}]", span.status.status_code.name]
    if span.status.description:
        parts.append(f"({span.status.description})")
    parts += [f"{k}={v}" for k, v in span.attributes.items()]
    parts += [f"event:{e.name}" for e in span.events]
    print("  " * depth + " ".join(parts))
    for c in children.get(span.context.span_id, []):
        show(c, depth + 1)
```

#### 第 7 段 · 原文件第 59 行

```python
show(children[None][0])
```

### 参考输出（你的程序最后应该打印出这些）

```text
traceparent 各段长度: [2, 32, 16, 2] | 已采样: True
span 数: 5 | 同一条 Trace: True
agent.run [INTERNAL] UNSET run.id=run-42 agent=job-scout
  llm.chat [CLIENT] UNSET gen_ai.request.model=fake-4o gen_ai.usage.input_tokens=820
  tool.search_jobs [CLIENT] UNSET
    mcp.search_jobs [SERVER] UNSET tool.query=武汉 Agent
  tool.fetch_jd [INTERNAL] ERROR (site_a 5s 无响应) event:exception
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，mcp.search_jobs 在树里的父节点是？

- A. agent.run
- B. tool.search_jobs
- C. 它自己是根

<details><summary>答案与解析</summary>

**正确答案：B**。tool.search_jobs 把当前上下文 inject 进 headers，tool_server 用 extract 取出来作为父上下文，所以挂在 tool.search_jobs 下面，而且 trace_id 相同。

</details>

### 2. 先作答

# get_finished_spans() 返回的第一个 span 是哪个？

- A. agent.run
- B. llm.chat
- C. tool.fetch_jd

<details><summary>答案与解析</summary>

**正确答案：B**。列表按结束顺序排列，llm.chat 最先结束；agent.run 最后结束，排在最后。所以打印树要先按 parent 分组。

</details>

### 3. 先作答

# 输出里 llm.chat 的状态是 UNSET 而不是 OK，说明？

- A. 埋点出错了
- B. 正常：默认就是 UNSET，只有出错才需要设 ERROR
- C. 模型调用失败了

<details><summary>答案与解析</summary>

**正确答案：B**。OTel 约定成功时一般不设状态，后端把 UNSET 当作非错误处理。

</details>

### 4. 先作答

traceparent 是 00-&lt;32 位&gt;-&lt;16 位&gt;-01，最后的 01 表示？

- A. 版本号
- B. 已采样
- C. 父 span 的序号

<details><summary>答案与解析</summary>

**正确答案：B**。flags 的最低位是 sampled 标志。今天代码输出"已采样: True"就是从这里解析出来的。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Trace 和 Span 是什么关系？</summary>

Trace 是一次完整请求，用 trace_id 串起来；Span 是其中一个步骤，带父 span_id，组成一棵调用树，属性、事件、状态都挂在 span 上。

</details>

<details><summary>2. 跨服务和异步任务怎么接上同一条 Trace？</summary>

进程内靠 contextvars 自动传递；跨服务用 W3C traceparent 请求头 inject / extract；异步队列把 traceparent 放进任务消息，Worker 取出来作为父上下文。

</details>

<details><summary>3. Simple 和 Batch 两种 SpanProcessor 怎么选？</summary>

Simple 同步导出、顺序确定，用于测试；Batch 后台攒批发送，用于生产，短命进程退出前要 flush 或 shutdown。

</details>

## 动手任务

运行今天的代码，然后：① 给 llm.chat 补上 `gen_ai.operation.name` 和 `gen_ai.usage.output_tokens`；② 新增一个 `tool.calc`，在 with 块里直接 `raise ValueError` 不捕获（外层用 try 包住），观察 start_as_current_span 自动记录的事件和状态；③ 用 `concurrent.futures.ThreadPoolExecutor` 在线程里开一个 span，确认它变成了新的根，再用 `contextvars.copy_context().run` 修好；④ 用 `ConsoleSpanExporter` 替换内存导出器看一次原始 JSON。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天用 OpenTelemetry SDK 给一个 Agent Run 记录了调用树（粘贴代码和输出）。请你扮演可观测性方向的面试官，围绕"一次 Agent Run 怎么做链路追踪"连环追问：span 怎么切分、属性怎么命名、跨服务和异步队列怎么传上下文、线程池为什么会丢上下文、采样怎么设计才不会丢掉报错的 Run。一次只问一个问题，等我回答后点评，不要直接给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 253 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day252](../Day252/README.md) ｜ [总目录](../INDEX.md) ｜ [Day254 →](../Day254/README.md)
