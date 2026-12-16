# Day 180 · 真实业务 AI 微创新验收

> 第 26 周 · AI 全栈整合上线 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-18（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 1 分钟、3 分钟两个版本讲清 YokeAgent的架构，并扛住"全链路、流式、RAG、网关、上下文、安全、时延"七条追问链

**为什么值得学**：阶段二要交付的不只是代码，还有"能讲清楚"。下周开始投 AI 应用研发岗，面试官问的就是这些，答案要和你真实做过的东西一一对得上

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 用 30 秒讲一个问题从输入框到答案的全链路
2. 回答技术题的结构？
3. 项目 1 分钟介绍必须包含什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 电梯演讲 | 1 分钟讲清"做了什么、架构怎么分层、一个亮点、一个数据" |
| 追问链 | 面试官顺着你的回答一层层往下问，直到你答不上来，准备时要预判下一问 |
| 全链路 Trace | 一次请求经过的每一层和耗时，用来讲"一个问题从输入框到答案经历了什么" |
| 取舍 | 每个设计都说出"选了什么、放弃了什么、为什么"，这是区分初级和高级的关键 |

**结论**：串讲的骨架是**一次请求的全链路**。先讲清楚这条线，每个节点都能展开成一道题：鉴权限流、会话上下文、RAG（改写、混合检索、重排）、模型网关、流式输出、落库和用量。今天的代码把这条线打成了一棵 Trace 树，首 token 前最大的三段是网关 prefill（59%）、查询改写（25%）、重排（8%），这就是你回答"时延怎么优化"时的数据依据。

#### 题 1：介绍一下你的项目（1 分钟版）

**标准答案**："YokeAgent 是一个多租户的企业YokeAgent，也是我后面做 Agent 平台的底座。前端 React，后端 FastAPI + PostgreSQL（pgvector）+ Redis + arq，部署在阿里云 ECS。核心链路是：文档上传后异步解析切片向量化；提问时做查询改写、BM25 加向量混合检索、RRF 融合和重排，再经过自己写的模型网关调用大模型，以 SSE 流式返回并带引用。我建了 50 条评测集，召回率@5 从 X 提到 Y，首 token P95 是 Z 秒。"

**追问链**：为什么自己写网关不用现成的 → 评测集怎么建的、X 提到 Y 改了什么 → 多租户怎么隔离 → 最难的一个问题是什么。

#### 题 2：一个问题从输入框到答案经历了什么

**标准答案**：按今天代码的 Trace 讲：Nginx → uvicorn → JWT 鉴权取租户 → Redis 令牌桶限流 → 读会话历史并按轮裁剪 + 摘要 → 查询改写 → BM25 和 pgvector 并行检索 → RRF 融合、重排取 Top 5 → Context Builder 拼 prompt（资料打标签）→ 模型网关（重试、Fallback、用量）→ SSE 流式返回 meta / delta / citations / done → finally 里落库消息、引用和用量。

**追问链**：哪一步最慢 → 怎么知道的（Trace 和埋点）→ 改写那 180ms 能省吗（简单问题跳过、并行）→ 流式过程中用户关了页面会怎样（finally 标记 stopped、关闭上游）。

#### 题 3：流式输出怎么实现，遇到过什么坑

**标准答案**：后端 StreamingResponse + 带类型的事件协议，流前错误返回状态码、流中错误发 error 事件；前端 fetch + ReadableStream，自己维护 buffer 按空行切事件，TextDecoder stream 模式防中文乱码，rAF 合并渲染。坑：Nginx 缓冲导致一次性输出（关 proxy_buffering）、60 秒断开（调 proxy_read_timeout + 心跳）、未闭合代码块闪烁。

**追问链**：为什么不用 WebSocket（单向推送 SSE 足够，走 HTTP 鉴权和代理更简单；需要双向实时交互时再上 WebSocket，第 38 周）→ 断线重连怎么补发 → 停止生成后服务端还在计费吗。

#### 题 4：RAG 效果怎么评估、怎么优化

**标准答案**：先建评测集（真实问题 + 标注的相关片段 + 参考答案），检索看命中率@k 和 MRR，生成用 LLM-as-Judge 看忠实度和答案相关性。每次改切片、检索、Prompt 都重跑对比。优化顺序：切片（父子块）→ 混合检索 → 重排 → 查询改写 → Prompt 要求引用和"不知道"。

**追问链**：LLM-as-Judge 靠得住吗（和人工标注对齐抽检、固定 judge 模型和 Prompt）→ 答非所问怎么排查（先看召回了什么，再看上下文，再看生成）→ 什么时候需要 GraphRAG。

#### 题 5：模型网关做了什么

**标准答案**：统一 OpenAI 兼容协议适配多家厂商；超时、指数退避重试、Fallback 和按任务路由；Prompt 缓存和语义缓存；按租户的用量统计、配额和令牌桶限流；错误分类和统一错误结构。

**追问链**：重试会不会把上游打挂（重试预算 + 抖动 + 熔断）→ 语义缓存的阈值怎么定、会不会答错 → 流式请求中途失败能 Fallback 吗（已经输出了内容就不能无缝切换，只能保留部分 + 让用户重试）。

#### 题 6：多轮对话的上下文怎么管

**标准答案**：第 161 天的"一条线"：摘要 + 最近 N 轮 + 按意图挂的工具 + 去重打标签的检索资料 + 问题，分预算按优先级砍，稳定前缀命中缓存。

**追问链**：摘要失真怎么办 → 上下文超长报错怎么兜底 → 怎么知道上下文组装得好不好（Trace 记录实际发出的上下文 + 评测集回归）。

#### 题 7：怎么防提示注入

**标准答案**：三道闸门：输入检测 + 标签隔离，工具权限分级 + 写操作人工确认 + 参数白名单，输出过滤 canary、个人信息和外链图片；有注入回归用例集。

**追问链**：检测器漏了怎么办（工具闸门兜底）→ 多租户下怎么防 A 租户的文档影响 B 租户（检索带租户过滤，根本进不了上下文）→ Agent 能执行代码时怎么办（沙箱，第 36 周）。

#### 答题结构

| 步骤 | 说什么 | 时长 |
| --- | --- | --- |
| 结论 | 一句话回答问题 | 5 秒 |
| 做法 | 2～3 个关键点，按链路顺序 | 30 秒 |
| 取舍 | 为什么这样做、放弃了什么 | 15 秒 |
| 数据或坑 | 一个数字或一个真实踩过的坑 | 10 秒 |

**在 YokeAgent 里**：把这 7 道题的答案写进 `docs/interview.md`，每个答案里的数字都要能在 README 或 Trace 截图里找到出处。明天 M26 上线后，把 X、Y、Z 换成真实数据。

**面试这样答：**（题 2 的 30 秒版）一个问题进来先过 Nginx 和鉴权限流，然后读会话历史做裁剪和摘要，查询改写后 BM25 和向量并行检索，RRF 融合再重排取 Top 5，拼成带标签的上下文交给模型网关，网关负责重试、Fallback 和用量，结果以 SSE 流式返回并带引用，最后在 finally 里落库。首 token 前最大的开销是模型 prefill 和查询改写，所以我对简单问题跳过改写、控制检索资料长度，并让稳定前缀命中缓存。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day110_request_trace.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 180        # 打开这一天
node study-days/day.js 180 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day110_request_trace.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `class FakeClock` |
| 6 | `def __init__()` |
| 9 | `def sleep()` |
| 19 | `def span()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 面试串讲用：一次知识库问答请求的全链路 Trace（假时钟），看清首 token 之前时间花在哪
from contextlib import contextmanager
```

#### 第 2 段 · 原文件第 5～7 行

```python
class FakeClock:
    def __init__(self) -> None:
        self.ms = 0
```

#### 第 3 段 · 原文件第 9～10 行

```python
    def sleep(self, ms: int) -> None:
        self.ms += ms
```

#### 第 4 段 · 原文件第 13～15 行

```python
clock = FakeClock()
spans: list[dict] = []
stack: list[int] = []
```

#### 第 5 段 · 原文件第 18～29 行

```python
@contextmanager
def span(name: str, cost: int = 0):
    """简化版 OpenTelemetry span：记录开始、结束和父子关系"""
    spans.append({"name": name, "depth": len(stack), "start": clock.ms})
    idx = len(spans) - 1
    stack.append(idx)
    clock.sleep(cost)  # 自身耗时（假的，按经验值设定）
    try:
        yield
    finally:
        stack.pop()
        spans[idx]["end"] = clock.ms
```

#### 第 6 段 · 原文件第 32～47 行

```python
first_token_at = None
with span("POST /api/chat/stream"):
    with span("nginx -> uvicorn", 2):
        pass
    with span("auth: 校验 JWT + 租户", 1):
        pass
    with span("rate_limit: Redis 令牌桶", 2):
        pass
    with span("session: 读历史 + 裁剪", 6):
        pass
    with span("rag"):
        with span("query_rewrite: 小模型改写", 180):
            pass
        with span("retrieve: BM25 + pgvector 并行", 35):
            pass
        with span("rerank: Top20 -> Top5", 60):
```

#### 第 7 段 · 原文件第 48～57 行

```python
            pass
    with span("context.build: 拼 Prompt", 3):
        pass
    with span("gateway: 主模型 prefill", 420):
        pass
    first_token_at = clock.ms  # 第一个 delta 发给前端
    with span("stream: 180 个 delta", 180 * 25):
        pass
    with span("persist: 消息 + 引用 + 用量", 8):
        pass
```

#### 第 8 段 · 原文件第 59～67 行

```python
for s in spans:
    print(f"{'  ' * s['depth']}{s['name']}  {s['end'] - s['start']}ms")
total = spans[0]["end"] - spans[0]["start"]
print(f"TTFT = {first_token_at}ms，总耗时 = {total}ms")
before = [s for s in spans if s["depth"] >= 1 and s["end"] <= first_token_at and s["name"] != "rag"]
top = sorted(before, key=lambda s: s["start"] - s["end"])[:3]  # 首 token 之前最耗时的 3 段
for s in top:
    cost = s["end"] - s["start"]
    print(f"  首 token 前大头：{s['name'].split(':')[0]} {cost}ms，占 TTFT {cost * 100 // first_token_at}%")
```

### 参考输出（你的程序最后应该打印出这些）

```text
POST /api/chat/stream  5217ms
  nginx -> uvicorn  2ms
  auth: 校验 JWT + 租户  1ms
  rate_limit: Redis 令牌桶  2ms
  session: 读历史 + 裁剪  6ms
  rag  275ms
    query_rewrite: 小模型改写  180ms
    retrieve: BM25 + pgvector 并行  35ms
    rerank: Top20 -> Top5  60ms
  context.build: 拼 Prompt  3ms
  gateway: 主模型 prefill  420ms
  stream: 180 个 delta  4500ms
  persist: 消息 + 引用 + 用量  8ms
TTFT = 709ms，总耗时 = 5217ms
  首 token 前大头：gateway 420ms，占 TTFT 59%
  首 token 前大头：query_rewrite 180ms，占 TTFT 25%
  首 token 前大头：rerank 60ms，占 TTFT 8%
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print(f"TTFT = {first_token_at}ms，总耗时 = {total}ms")
```

- A. TTFT = 420ms，总耗时 = 4500ms
- B. TTFT = 5217ms，总耗时 = 5217ms
- C. TTFT = 709ms，总耗时 = 5217ms

<details><summary>答案与解析</summary>

**正确答案：C**。首 token 之前所有 span 加起来 709ms（含 rag 的 275ms 和 prefill 420ms），之后 180 个 delta 4500ms，再加落库 8ms。

</details>

### 2. 先作答

按今天的 Trace，想把 TTFT 降下来，除了模型本身，最值得先动的是？

- A. 查询改写（180ms，占 25%）：简单问题跳过或换更快的小模型
- B. 落库（8ms）
- C. JWT 校验（1ms）

<details><summary>答案与解析</summary>

**正确答案：A**。落库在首 token 之后，不影响 TTFT；JWT 只有 1ms。优化要找占比大的段。

</details>

### 3. 先作答

面试官问"为什么用 SSE 不用 WebSocket"，最好的回答是？

- A. WebSocket 已经过时了
- B. 对话是服务端单向推送，SSE 基于普通 HTTP，鉴权、代理、负载均衡都更简单；需要双向实时交互时才用 WebSocket
- C. SSE 更快

<details><summary>答案与解析</summary>

**正确答案：B**。回答要讲清场景和取舍，而不是绝对的好坏。

</details>

### 4. 先作答

流式输出到一半主模型挂了，网关能无缝切到备用模型继续输出吗？

- A. 能，只要两个模型是同一家的
- B. 能，Fallback 会自动接上
- C. 一般不能：已输出的内容和新模型接不上，只能保留部分内容并让用户重试或继续生成

<details><summary>答案与解析</summary>

**正确答案：C**。Fallback 适用于还没开始输出的阶段；流开始后的失败按第 106、108 天的方式处理。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 用 30 秒讲一个问题从输入框到答案的全链路</summary>

Nginx → 鉴权限流 → 会话裁剪和摘要 → 查询改写 → BM25 + 向量并行检索 → RRF + 重排 → Context Builder → 模型网关 → SSE 流式返回带引用 → finally 落库和用量。

</details>

<details><summary>2. 回答技术题的结构？</summary>

一句话结论 → 2～3 个关键做法 → 取舍 → 一个数据或一个真实踩过的坑。

</details>

<details><summary>3. 项目 1 分钟介绍必须包含什么？</summary>

做了什么、架构分层、一个亮点（如评测驱动优化）、一个数据（命中率、TTFT），而且数据能在 README 里找到出处。

</details>

## 动手任务

① 运行今天的代码，把 span 的耗时改成你在自己项目里实测的值（没有就先估），重新算出"首 token 前大头"；② 在 `yoke-agent/docs/interview.md` 写下 7 道题的答案，每道不超过 150 字，结构按"结论 → 做法 → 取舍 → 数据 / 坑"；③ 用手机录一遍题 1 和题 2，控制在 1 分钟和 2 分钟以内。交付：interview.md + 两段录音的时长截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我准备投 AI 应用研发岗，做了一个 React + FastAPI + pgvector 的企业YokeAgent（流式输出、RAG 混合检索和重排、模型网关、多轮对话管理、提示注入防御、评测集）。请你扮演一面技术面试官，先让我做 1 分钟项目介绍，然后从我的介绍里挑一个点开始连环追问，每条追问链问到我答不上来为止，再换下一个点。一次只问一个问题，不要替我回答。结束后列出我答得最弱的 3 个点和对应的补强建议。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 180 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day179](../Day179/README.md) ｜ [总目录](../INDEX.md) ｜ [Day181 →](../Day181/README.md)
