# Day 254 · Langfuse 接入

> 第 37 周 · 可观测性与评测 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-31（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 Langfuse 的数据模型（trace、observation、generation、session、user、score），会用 Langfuse SDK 或纯 OTLP 两种方式接入，并在数据离开进程前做脱敏

**为什么值得学**：Langfuse 是开源、可自托管的 LLM 可观测性平台，国内团队用得多；M37 要求在 Langfuse 里看到完整调用树，面试也常问"你们怎么看每次模型调用的输入输出和花费"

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
- `node study-days/day.js 254`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 254 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 254 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 254 天：Langfuse 接入」，阶段目标：能说清 Langfuse 的数据模型（trace、observation、generation、session、user、score），会用 Langfuse SDK 或纯 OTLP 两种方式接入，并在数据离开进程前做脱敏。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Langfuse 和 OpenTelemetry 是什么关系？
2. Langfuse 接入要注意什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Langfuse | 开源的 LLM 应用可观测性平台：看调用树、每次模型调用的输入输出、token、费用，还能做评分、数据集和提示词管理。可自托管 |
| Observation | Langfuse 里 trace 下面的每个节点，对应 OTel 的 span。类型有 span、generation、event，新版还有 agent、tool、retriever 等 |
| Generation | 一次模型调用，专门记录模型名、参数、输入输出、usage 和 cost |
| Session / User | 把多条 trace 归到同一个会话、同一个用户下，方便按用户查问题、看多轮对话 |
| Score | 给 trace 或 observation 打分：用户点赞点踩、LLM-as-Judge 评分、规则检查结果 |
| OTLP | OpenTelemetry 的标准上报协议。Langfuse 提供 OTLP 接收端点，任何 OTel 埋点都能直接发过去 |

**结论**：新版 Langfuse 的 Python SDK 本身就是建在 OpenTelemetry 上的，Langfuse 服务端本质是一个"懂 LLM 的 OTLP 后端"。所以接入就是两条路：**用 Langfuse SDK**（写法更顺手，自动算 generation），或者**继续用昨天的 OTel 代码，只把导出器指向 Langfuse**（不绑定厂商）。不管哪条路，属性按约定起名，脱敏在**数据离开进程之前**做。下面的 SDK 写法以 langfuse 5.3.0 为准（本机配合内存导出器跑通过 API，课程代码不联网所以不直接用它）。

**1. 方式一：Langfuse SDK**

```
import re
from langfuse import Langfuse, observe, propagate_attributes

def mask(data, **kwargs):                 # 所有 input / output 发送前都会经过它
    if isinstance(data, str):
        return re.sub(r"sk-[\w-]{6,}", "sk-***", data)
    if isinstance(data, dict):
        return {k: mask(v) for k, v in data.items()}
    if isinstance(data, list):
        return [mask(v) for v in data]
    return data

# 密钥从环境变量读：LANGFUSE_PUBLIC_KEY / LANGFUSE_SECRET_KEY / LANGFUSE_BASE_URL
langfuse = Langfuse(mask=mask)

@observe(as_type="tool")                  # 装饰器：函数参数和返回值自动记成 input / output
def search_jobs(city: str) -> list[str]: ...

with propagate_attributes(user_id="u-polarbear", session_id="s-0712"):   # 下面所有节点都带上
    with langfuse.start_as_current_observation(name="agent.run", as_type="agent",
                                               input={"q": question}) as run:
        with langfuse.start_as_current_observation(name="llm.plan", as_type="generation",
                                                   model="gpt-4o-mini") as gen:
            resp = call_llm(...)
            gen.update(output=resp.text,
                       usage_details={"input": resp.usage.prompt_tokens,
                                      "output": resp.usage.completion_tokens})
        search_jobs("大厂")
        run.update(output=answer, metadata={"run_id": run_id})
langfuse.flush()                          # 脚本、Worker 退出前必须 flush
```

这里的 `@observe` 和前端的高阶函数包一层埋点是一个思路。`propagate_attributes` 的作用和今天代码里的 `PropagateAttrs` 一样：user_id / session_id 要打到每一个节点上，Langfuse 才能按用户筛选。

**2. 方式二：纯 OpenTelemetry + OTLP**

```
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://<你的 Langfuse 域名>/api/public/otel/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS=Authorization=Basic <base64(public_key:secret_key)>
```

昨天的 TracerProvider 加一个 `BatchSpanProcessor(OTLPSpanExporter())` 就行（端点和认证以 Langfuse 文档为准）。Langfuse 会按属性把 span 映射成不同类型的 observation：有 `gen_ai.request.model` 的识别为 generation，`langfuse.observation.type` 可以显式指定，`user.id`、`session.id` 归到用户和会话。今天的代码就是用一个自写的导出器**模拟这套映射规则**，让你看清"打什么属性 → 在 Langfuse 里变成什么"。

**3. 今天代码的输出怎么读**

| span | 映射成 | 原因 |
| --- | --- | --- |
| llm.plan | generation | 有 gen_ai.request.model，usage 从 gen_ai.usage.* 取 |
| search_jobs | tool，level=ERROR | 显式指定类型；状态 ERROR 映射成错误级别 |
| agent.run | agent | 显式指定；根 span 最后结束所以最后导出 |

三行都带 user 和 session，是 SpanProcessor 的 `on_start` 统一打上的；手机号和 `sk-live-abc123` 在导出前已经被 mask 掉。

**4. 自托管还是云服务**：Langfuse 可以用 Docker Compose 或 Helm 自托管，依赖 PostgreSQL、ClickHouse（存 trace 数据）、Redis 和 S3 兼容存储（MinIO）。**数据不出公司**是国内企业选它的主要原因，客户的提示词和业务数据不能发到海外 SaaS。开发阶段用云服务最快。

**5. 在 YokeAgent 里怎么用**：Runtime 启动时初始化一次 Langfuse 客户端（单例）；每个 Run 一条 trace，metadata 里放 run_id，trace_id 写回 runs 表（第 258 天做双向跳转）；用户在前端点踩时调 `create_score` 记到对应 trace 上，后面做评测数据集（第 37 周）。

**6. 常见坑**

- Worker 或脚本退出前没 `flush()`，最后一批数据丢了。
- 只在根节点设了 user_id，子节点没有，按用户筛选时只能看到根节点。
- mask 只处理字符串，input 是 dict 时原样发出去了（上面的 mask 递归处理了 dict 和 list）。
- 流式响应只记了第一个 chunk，usage 为空。要在流结束后再 `update(usage_details=...)`。
- 本机有代理环境变量时 SDK 的 httpx 客户端会走代理，自托管内网地址要配 NO_PROXY。

**面试这样答：**我们用 Langfuse 做 LLM 可观测性，主要看重开源可自托管，数据不出公司。新版 SDK 建在 OpenTelemetry 上，所以我们的埋点是 OTel 写法，Langfuse 只是 OTLP 后端之一：模型调用按 GenAI 语义约定记模型名和 usage，会被识别成 generation 自动算费用；user_id、session_id 用 propagate_attributes 打到每个节点上；输入输出在导出前统一经过 mask 函数脱敏。每个 Run 一条 trace，run_id 和 trace_id 双向关联，用户反馈记成 score，后面用来建评测集。Worker 退出前一定 flush。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day205_langfuse_mapping.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 254        # 打开这一天
node study-days/day.js 254 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with opentelemetry-sdk==1.46.1 python day205_langfuse_mapping.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `class PropagateAttrs` |
| 16 | `def on_start()` |
| 20 | `def mask()` |
| 24 | `class LangfuseLikeExporter` |
| 25 | `def __init__()` |
| 28 | `def export()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# Langfuse 接入原理：Langfuse 本质是一个 OTLP 后端。按它的属性约定打 span，导出时它映射成 trace / generation / tool
# 不联网：用一个"模拟 Langfuse 映射规则"的导出器代替 OTLPSpanExporter
import contextvars
import json
import re
```

#### 第 2 段 · 原文件第 7～9 行

```python
from opentelemetry.sdk.trace import SpanProcessor, TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor, SpanExporter, SpanExportResult
from opentelemetry.trace import Status, StatusCode
```

#### 第 3 段 · 原文件第 11 行

```python
TRACE_ATTRS: contextvars.ContextVar[dict] = contextvars.ContextVar("trace_attrs", default={})
```

#### 第 4 段 · 原文件第 14～17 行

```python
class PropagateAttrs(SpanProcessor):
    # 对应 Langfuse SDK 的 propagate_attributes：user / session 要打到每个 span 上才能按用户筛选
    def on_start(self, span, parent_context=None) -> None:
        span.set_attributes(TRACE_ATTRS.get())
```

#### 第 5 段 · 原文件第 20～21 行

```python
def mask(text: str) -> str:  # 对应 Langfuse(mask=...)：数据离开进程之前脱敏
    return re.sub(r"1[3-9]\d{9}", "1**********", re.sub(r"sk-[\w-]{6,}", "sk-***", text))
```

#### 第 6 段 · 原文件第 24～26 行

```python
class LangfuseLikeExporter(SpanExporter):
    def __init__(self) -> None:
        self.rows: list[str] = []
```

#### 第 7 段 · 原文件第 28～38 行

```python
    def export(self, spans) -> SpanExportResult:
        for s in spans:
            a = dict(s.attributes)
            # 映射规则：显式 langfuse.observation.type 优先，其次有模型名就算 generation，否则 span
            kind = a.get("langfuse.observation.type") or ("generation" if "gen_ai.request.model" in a else "span")
            level = "ERROR" if s.status.status_code is StatusCode.ERROR else "DEFAULT"
            usage = {k.split(".")[-1]: v for k, v in a.items() if k.startswith("gen_ai.usage.")}
            io = mask(a.get("langfuse.observation.input", ""))
            self.rows.append(f"{kind:<10} {s.name:<16} {level:<7} user={a.get('user.id')} "
                             f"session={a.get('session.id')} usage={usage or '-'} input={io or '-'}")
        return SpanExportResult.SUCCESS
```

#### 第 8 段 · 原文件第 41～45 行

```python
exporter = LangfuseLikeExporter()
provider = TracerProvider()
provider.add_span_processor(PropagateAttrs())
provider.add_span_processor(SimpleSpanProcessor(exporter))
tracer = provider.get_tracer("yoke.runtime")
```

#### 第 9 段 · 原文件第 47～56 行

```python
TRACE_ATTRS.set({"user.id": "u-polarbear", "session.id": "s-0712"})
with tracer.start_as_current_span("agent.run", attributes={"langfuse.observation.type": "agent"}):
    question = "我的手机号 13812345678，帮我查武汉 Agent 岗位"
    with tracer.start_as_current_span("llm.plan") as span:
        span.set_attributes({"gen_ai.request.model": "fake-4o", "gen_ai.usage.input_tokens": 812,
                             "gen_ai.usage.output_tokens": 64,
                             "langfuse.observation.input": json.dumps({"q": question}, ensure_ascii=False)})
    with tracer.start_as_current_span("search_jobs", attributes={"langfuse.observation.type": "tool"}) as span:
        span.set_attribute("langfuse.observation.input", '{"city": "武汉", "api_key": "sk-live-abc123"}')
        span.set_status(Status(StatusCode.ERROR, "429 Too Many Requests"))
```

#### 第 10 段 · 原文件第 58 行

```python
print("\n".join(exporter.rows))   # 子 span 先结束，所以根 span 最后导出
```

### 参考输出（你的程序最后应该打印出这些）

```text
generation llm.plan         DEFAULT user=u-polarbear session=s-0712 usage={'input_tokens': 812, 'output_tokens': 64} input={"q": "我的手机号 1**********，帮我查武汉 Agent 岗位"}
tool       search_jobs      ERROR   user=u-polarbear session=s-0712 usage=- input={"city": "武汉", "api_key": "sk-***"}
agent      agent.run        DEFAULT user=u-polarbear session=s-0712 usage=- input=-
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，llm.plan 被映射成什么类型？为什么？

- A. span，因为没有显式指定
- B. generation，因为有 gen_ai.request.model 属性
- C. agent，因为它在 agent.run 下面

<details><summary>答案与解析</summary>

**正确答案：B**。映射规则：显式 langfuse.observation.type 优先，其次有模型名就算 generation，否则是普通 span。

</details>

### 2. 先作答

# search_jobs 那一行的 input 是？

- A. {"city": "武汉", "api_key": "sk-live-abc123"}
- B. {"city": "武汉", "api_key": "sk-***"}
- C. -

<details><summary>答案与解析</summary>

**正确答案：B**。mask 在导出前把 sk- 开头的密钥替换掉了，数据离开进程前就已经脱敏。

</details>

### 3. 先作答

# 为什么 agent.run 是最后一行？

- A. 因为它最重要
- B. 因为根 span 最后结束，SimpleSpanProcessor 按结束顺序导出
- C. 因为导出器做了排序

<details><summary>答案与解析</summary>

**正确答案：B**。和昨天一样，子 span 先结束先导出。Langfuse 服务端会按 parent 重新组装成树。

</details>

### 4. 先作答

用 Langfuse SDK 的 Celery Worker 处理完任务就退出了，Langfuse 里经常缺最后几条数据。最可能的原因？

- A. Langfuse 服务端丢数据
- B. 数据在后台批量发送，进程退出前没有调用 flush()
- C. trace_id 冲突

<details><summary>答案与解析</summary>

**正确答案：B**。SDK 底层是 BatchSpanProcessor，短命进程退出前要 flush 或 shutdown。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Langfuse 和 OpenTelemetry 是什么关系？</summary>

新版 Langfuse SDK 建在 OTel 上，服务端提供 OTLP 端点；可以用 Langfuse SDK 埋点，也可以用纯 OTel 埋点只把导出器指向 Langfuse。

</details>

<details><summary>2. Langfuse 接入要注意什么？</summary>

user_id / session_id 传播到每个节点；generation 记模型和 usage；导出前用 mask 递归脱敏；短命进程退出前 flush；自托管保证数据不出公司。

</details>

## 动手任务

运行今天的代码，然后：① 给 `LangfuseLikeExporter` 加一条规则：有 `gen_ai.operation.name == "embeddings"` 的映射成 embedding；② 把 `mask` 改成递归处理 dict / list 的版本（参考 theory），并加一个嵌套 dict 里带密钥的用例；③ 如果你愿意，用 Docker Compose 自托管一个 Langfuse（或注册云服务），把方式一的代码改成用你的假模型跑一次，截图调用树；没条件就写清楚做了 ①②。交付：代码 + 输出（+ 截图）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Langfuse 接入，理解是"Langfuse 是懂 LLM 的 OTLP 后端"，写了一个模拟它映射规则的导出器（粘贴代码）。请你扮演 YokeAgent 的技术负责人，问我接入方案的取舍：用 Langfuse SDK 还是纯 OTel、自托管还是云服务、哪些字段要脱敏、user / session 怎么传、用户反馈怎么回写、流式调用的 usage 怎么记。一次只问一个问题，等我回答后点评，不要直接替我做决定。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 254 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day253](../Day253/README.md) ｜ [总目录](../INDEX.md) ｜ [Day255 →](../Day255/README.md)
