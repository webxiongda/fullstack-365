# Day 179 · Memory 与 RAG 结合高频题

> 第 26 周 · Agent 核心面试串讲 ｜ 阶段 P3 · Agent 核心
> 日期：2027-06-10（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能答出 Memory 与 RAG 结合的 9 道高频题：记忆分类、短期记忆压缩、记忆写入、冲突处理、记忆和知识库一起检索、混合检索与 RRF、上下文预算、隐私删除、评估，并用一段纯 Python 代码演示

**为什么值得学**："Agent 怎么记住用户""记忆和 RAG 有什么区别"是 Agent 岗二面的高频题，也最容易答成"存向量库"一句话；这些题对应 YokeAgent 的 M15 知识库和 M22 记忆服务

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 长期记忆和 RAG 知识库的区别？
2. RRF 怎么算、为什么用它？
3. 用户要求忘掉某条记忆要删哪些地方？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 短期记忆 | 当前会话里的消息和状态，靠窗口 + 摘要控制长度 |
| 长期记忆 | 跨会话保留的东西：语义（事实偏好）、情景（过去的经历）、程序（做事规则） |
| RRF | 倒数排名融合：每路检索按名次给 1/(k+名次) 分再相加，只看名次不看原始分 |
| 上下文预算 | 一次请求里给记忆、文档、历史各分多少 token，超了按优先级截 |
| 被遗忘权 | 用户要求删除时，所有副本（事实、历史、向量、缓存、摘要）都要删干净 |

**结论**：记忆和 RAG 用的是同一套检索技术，区别在**数据的生命周期**：知识库是公共的、人维护、只读；记忆是个人的、Agent 自己写、会过时、要能删。答题时把"写入、更新、检索、遗忘、隔离"五个环节讲全，就和只会说"存向量库"的人拉开了。

**Q1. Agent 的记忆分几类？**

30 秒答：**短期记忆**是当前会话的上下文，在 LangGraph 里就是 Checkpoint 里的消息；**长期记忆**跨会话保存，分三种：语义记忆（"用户住武汉、是年费会员"）、情景记忆（"上次这类工单是重启解决的"）、程序记忆（"这个用户要求回答带表格"这类规则，可以沉淀进提示词）。YokeAgent 的 M22 记忆服务存的主要是语义和情景两类。

追问链：长期记忆和 RAG 知识库什么区别？→ 知识库公共、人维护、只读；记忆按用户隔离、Agent 自己写、会冲突和过时，所以多了更新和遗忘。

**Q2. 会话太长，短期记忆怎么处理？**

30 秒答：**最近 N 轮原样保留 + 更早的做摘要**，系统提示词和关键事实（订单号、用户的明确要求）单独放进状态不参与裁剪。裁剪时 tool_call 和对应的 tool 结果要**成对删除**，只删一半接口会报错。工具结果在进入历史前就先截断或存成引用。

**Q3. 长期记忆什么时候写、写什么？**

30 秒答：三个时机：用户明确说"记住"时立即写；每轮对话后**异步**用小模型抽取，不阻塞回复；会话结束时批量整理。写的是结构化事实（key、value、来源消息、置信度、时间），不写一次性信息（"帮我查下今天的单"）和敏感信息（身份证、密码）。

**Q4. 记忆冲突怎么办？比如先说住北京后来说住武汉。**

30 秒答：能结构化的按 key 更新：**新值覆盖当前值，旧值带时间进历史**，检索只返回当前值，所以不会出现"住北京"和"住武汉"同时被召回。不好结构化的，先检索出相似的旧记忆，让模型判断 ADD / UPDATE / DELETE / NOOP（Mem0 的思路）。今天代码里城市从北京改成武汉，北京进了历史。

**Q5. 记忆和知识库怎么一起用？**

30 秒答：一次请求**并行查两路**：记忆服务按 (租户, 用户) 查个人事实，知识库做混合检索。拼上下文时记忆放前面（短、对个性化影响大），文档按融合后的名次往后排，超出预算就停。今天代码预算 60 字，两条记忆 + d1 放进去了，d3 因为超预算被截掉。

**Q6. 为什么要混合检索？RRF 怎么算？**

30 秒答：向量检索擅长语义相近（"退钱"能找到"退款"），关键词检索擅长精确词（订单号、错误码、型号），两路互补。两路分数量纲不同，不能直接相加，用 RRF：每个文档在每路的得分是 1/(k+名次)，k 一般取 60，各路相加。今天 d1 关键词第 1、向量第 2，d3 正好相反，两者都是 1/61+1/62≈0.0325，并列；名次相同时按 id 排，保证结果稳定。融合之后再交给 Rerank 模型精排。

**Q7. 上下文预算怎么分？**

30 秒答：先扣掉固定部分（系统提示词、工具定义、输出预留），剩下的按配额分给记忆、检索文档、对话历史，比如 10% / 50% / 40%。每一块内部按优先级截。长上下文有 lost in the middle 问题，最关键的内容放开头或结尾。

**Q8. 用户说"忘掉我的地址"，怎么做？隐私怎么保证？**

30 秒答：删除要覆盖**所有副本**：事实表、历史版本、向量索引、缓存、以及会话摘要里提到的内容，删除后写审计记录。隔离靠检索时**程序强制加 tenant_id + user_id 过滤**，不能靠提示词让模型"别说"。敏感字段不入记忆或加密存储。今天代码 forget 之后城市的当前值和历史都没了。

**Q9. 怎么评估记忆和 RAG？**

30 秒答：检索看 recall@k、MRR；生成看忠实度（回答有没有超出检索内容）；记忆单独看写入准确率、冲突是否正确更新、过时记忆被用到的比例、删除后是否还能被召回。都做成离线任务集，改切片策略或换 Embedding 模型前后跑回归。

**今天的代码演示什么**：关键词（二字词命中，BM25 的极简版）和向量（手写 3 维假向量）两路检索 → RRF 融合 → 记忆按 key 更新解决冲突 → 记忆优先按预算拼上下文 → 用户要求删除后事实和历史都清空。真实项目里关键词用 Postgres 全文检索或 rank-bm25，向量用 pgvector。

**面试这样答：**记忆和 RAG 检索技术一样，区别在生命周期：知识库公共只读，记忆按用户隔离、Agent 自己写、会冲突要能删。我的做法是：异步抽取结构化事实，按 key 更新、旧值进历史；请求时并行查记忆和知识库，知识库用 BM25 + 向量再 RRF 融合，记忆优先按预算拼进上下文；检索强制带租户和用户过滤，删除覆盖事实、历史、向量和缓存所有副本。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day179_memory_rag.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 179        # 打开这一天
node study-days/day.js 179 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day179_memory_rag.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `def cosine()` |
| 19 | `def keyword_rank()` |
| 25 | `def vector_rank()` |
| 29 | `def rrf()` |
| 37 | `class MemoryStore` |
| 38 | `def __init__()` |
| 42 | `def upsert()` |
| 47 | `def forget()` |
| 52 | `def build_context()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# Memory 与 RAG 结合的高频点：混合检索 + RRF 融合、记忆按 key 更新解决冲突、按预算拼上下文、用户删除记忆
import math
```

#### 第 2 段 · 原文件第 4～11 行

```python
DOCS = {
    "d1": "退款规则：未发货订单可全额退款",
    "d2": "发票规则：订单完成后 30 天内可开发票",
    "d3": "退货流程：已发货订单需先寄回商品",
    "d4": "会员规则：年费会员享受免运费",
}
# 假 Embedding：手写的 3 维向量，维度大致代表 [退款退货, 发票, 会员]
VEC = {"d1": [0.9, 0.1, 0.0], "d2": [0.1, 0.9, 0.1], "d3": [0.8, 0.0, 0.2], "d4": [0.0, 0.1, 0.9]}
```

#### 第 3 段 · 原文件第 14～16 行

```python
def cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))
```

#### 第 4 段 · 原文件第 19～22 行

```python
def keyword_rank(query: str) -> list[str]:  # 关键词检索：命中的二字词越多越靠前（BM25 的极简版）
    grams = {query[i:i + 2] for i in range(len(query) - 1)}
    score = {d: sum(g in t for g in grams) for d, t in DOCS.items()}
    return [d for d in sorted(score, key=lambda d: (-score[d], d)) if score[d] > 0]
```

#### 第 5 段 · 原文件第 25～26 行

```python
def vector_rank(qvec: list[float]) -> list[str]:
    return sorted(DOCS, key=lambda d: (-cosine(qvec, VEC[d]), d))[:3]
```

#### 第 6 段 · 原文件第 29～34 行

```python
def rrf(*ranks: list[str], k: int = 60) -> list[tuple[str, float]]:  # 只看名次不看分数，两路分数量纲不同也能合
    score: dict[str, float] = {}
    for rank in ranks:
        for i, d in enumerate(rank):
            score[d] = score.get(d, 0) + 1 / (k + i + 1)
    return sorted(((d, round(s, 4)) for d, s in score.items()), key=lambda x: (-x[1], x[0]))
```

#### 第 7 段 · 原文件第 37～40 行

```python
class MemoryStore:  # 长期记忆：同一个 key 新值覆盖旧值，旧值进历史，避免"住武汉"和"住北京"同时存在
    def __init__(self) -> None:
        self.facts: dict[str, str] = {}
        self.history: list[tuple[str, str]] = []
```

#### 第 8 段 · 原文件第 42～45 行

```python
    def upsert(self, key: str, value: str) -> None:
        if key in self.facts and self.facts[key] != value:
            self.history.append((key, self.facts[key]))
        self.facts[key] = value
```

#### 第 9 段 · 原文件第 47～49 行

```python
    def forget(self, key: str) -> None:  # 用户说"忘掉"，事实和历史都删
        self.facts.pop(key, None)
        self.history = [h for h in self.history if h[0] != key]
```

#### 第 10 段 · 原文件第 52～60 行

```python
def build_context(mem: MemoryStore, hits: list[tuple[str, float]], budget: int) -> str:
    parts = [f"[记忆] {k}={v}" for k, v in sorted(mem.facts.items())] + [f"[{d}] {DOCS[d]}" for d, _ in hits]
    out, used = [], 0
    for p in parts:  # 记忆优先，文档按融合名次往后排，超预算就停
        if used + len(p) > budget:
            break
        out.append(p)
        used += len(p)
    return "\n".join(out)
```

#### 第 11 段 · 原文件第 63～75 行

```python
q = "未发货订单怎么退款"
kw, vec = keyword_rank(q), vector_rank([1.0, 0.0, 0.1])
print("关键词:", kw, "向量:", vec)
fused = rrf(kw, vec)
print("RRF:", fused)
mem = MemoryStore()
mem.upsert("城市", "北京")
mem.upsert("城市", "武汉")
mem.upsert("会员", "年费会员")
print("记忆:", mem.facts, "历史:", mem.history)
print(build_context(mem, fused, budget=60))
mem.forget("城市")
print("删除后:", mem.facts, "历史:", mem.history)
```

### 参考输出（你的程序最后应该打印出这些）

```text
关键词: ['d1', 'd3', 'd2'] 向量: ['d3', 'd1', 'd2']
RRF: [('d1', 0.0325), ('d3', 0.0325), ('d2', 0.0317)]
记忆: {'城市': '武汉', '会员': '年费会员'} 历史: [('城市', '北京')]
[记忆] 会员=年费会员
[记忆] 城市=武汉
[d1] 退款规则：未发货订单可全额退款
删除后: {'会员': '年费会员'} 历史: []
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码里 d1 和 d3 的 RRF 分数都是 0.0325，原因是？

- A. 两篇文档内容一样
- B. d1 关键词第 1、向量第 2，d3 正好相反，1/61+1/62 相同
- C. 向量分数相同
- D. RRF 只看关键词

<details><summary>答案与解析</summary>

**正确答案：B**。RRF 只看名次，两者名次对称所以同分；排序再按 id 打破平局，结果稳定。

</details>

### 2. 先作答

build_context 预算 60 字，为什么 d3 没进上下文？

- A. d3 没被检索到
- B. 记忆和 d1 已用 42 字，再加 d3 的 21 字就是 63，超了
- C. d3 是向量结果被过滤
- D. d3 被删除了

<details><summary>答案与解析</summary>

**正确答案：B**。两条记忆 12 + 10 字，d1 20 字，共 42；d3 21 字，42 + 21 &gt; 60，所以停下。

</details>

### 3. 先作答

用户先说住北京、后说住武汉，今天的 MemoryStore 检索时返回？

- A. 北京和武汉都返回
- B. 只返回武汉，北京在历史里
- C. 只返回北京
- D. 报错冲突

<details><summary>答案与解析</summary>

**正确答案：B**。同一个 key 新值覆盖当前值，旧值进 history，检索只用 facts。

</details>

### 4. 先作答

多租户下防止召回别人的记忆，最可靠的做法是？

- A. 系统提示词里写"不要泄露别人的信息"
- B. 检索时程序强制加 tenant_id + user_id 过滤
- C. 让模型自己判断
- D. 向量维度设大一点

<details><summary>答案与解析</summary>

**正确答案：B**。隔离必须是程序层的硬过滤，提示词只能降低概率。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 长期记忆和 RAG 知识库的区别？</summary>

检索技术相同；知识库公共、人维护、只读；记忆按用户隔离、Agent 自己写，会冲突过时，要有更新和删除。

</details>

<details><summary>2. RRF 怎么算、为什么用它？</summary>

每路按名次给 1/(k+名次)（k 常取 60）再相加；只看名次，解决两路分数量纲不同不能直接相加的问题。

</details>

<details><summary>3. 用户要求忘掉某条记忆要删哪些地方？</summary>

事实表、历史版本、向量索引、缓存、会话摘要里的副本，并写审计记录。

</details>

## 动手任务

20 分钟：① 录音答 Q1、Q4、Q6，每题不超过 40 秒；② 改今天的代码：给 MemoryStore 每条事实加 updated_at（用一个递增的整数模拟时间），build_context 里只取最近更新的 1 条记忆，看输出怎么变；③ 在 `yoke-agent/docs/interview/memory-rag.md` 写 9 题的自己版本答案，Q5 附上 YokeAgent 一次请求里记忆 / 文档 / 历史的 token 配额表。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI Agent 岗的二面面试官，考"Memory 与 RAG 结合"。先问我"你的 Agent 怎么记住用户"，然后顺着我的回答依次追问：写入时机和写什么 → 冲突怎么处理 → 和知识库怎么一起检索 → 混合检索和 RRF → 上下文预算怎么分 → 用户要求删除时删哪些地方 → 怎么评估。规则：一次只问一个；如果我只说"存向量库"这类笼统答案，追问"具体存什么字段、什么时候更新"，不要替我回答；最后告诉我哪个环节（写入 / 更新 / 检索 / 遗忘 / 隔离）讲得最弱。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 179 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day178](../Day178/README.md) ｜ [总目录](../INDEX.md) ｜ [Day180 →](../Day180/README.md)
