# Day 144 · 查询改写与多路召回

> 第 21 周 · RAG 工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-13（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用查询改写（指代消解、多查询、HyDE）和多路召回（BM25 + 向量）提高召回，并用 RRF 合并结果

**为什么值得学**：用户的问题经常是"那它呢"这种口语，直接拿去检索什么都找不到；改写 + 多路召回是线上 RAG 提升召回最直接的手段，也是面试 RAG 优化的高频题

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 为什么要做查询改写？常见方式有哪些？
2. 为什么用 RRF 合并多路召回？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 查询改写 query rewrite | 检索前让 LLM 把用户原话改成更适合检索的问题 |
| 指代消解 | 结合对话历史，把"它""那个"换成具体的东西 |
| Multi-Query 多查询 | 把一个问题改写成几个不同说法或子问题，分别检索 |
| HyDE | 先让模型写一段"假设答案"，用这段假答案去做向量检索 |
| 多路召回 | 同时用向量、BM25、标题匹配等多种方式召回，再合并 |
| RRF | 按名次融合多路结果：每路的得分是 1 / (k + 名次)，加起来排序 |

**结论**：召回差的第一原因往往不是向量模型不好，而是**问题本身不适合检索**。先改写，再多路召回，最后用 RRF 合并、Rerank 精排（第 20 周）。改写是一次额外的 LLM 调用，要用小模型、要设超时，失败时退回原问题。

**1. 看今天代码**：对话历史里在聊 YokePro 会员，用户问"那它能退吗，多久到账？"

- 原问题直接检索，BM25 只找到 `d4`（到账时间），**完全没找到** YokePro 的退款政策 d1，因为原话里根本没有"YokePro"。
- 改写后的独立问题"YokePro 会员能退款吗，退款多久到账"两路都把 d1 排第一。
- 再加两个子查询分别检索，6 个排名列表用 RRF 合并，最终 top 3 是 d1、d3、d4。d3（价格）是噪音，这正是下一步要用 Rerank 去掉的。

**2. 常用的改写方式**

| 方式 | 解决什么 | 代价 |
| --- | --- | --- |
| 指代消解 / 独立问题 | 多轮对话里的"它、那个、刚才说的" | 一次小模型调用，多轮对话场景必做 |
| Multi-Query | 用户说法和文档说法不一致（"买错了能退吗" vs "无理由退款"） | 检索次数乘以 N |
| 问题分解 | 一个问题问了两件事（能不能退 + 多久到账） | 同上，适合复合问题 |
| HyDE | 问题很短、和文档的语言风格差很远 | 要生成一段文字，慢；假答案编错了会带偏检索 |
| Step-back | 问题太具体，先问一个更抽象的问题拿背景 | 多一轮检索 |

**3. 改写 Prompt 要点**：要求返回 JSON（第 18 周的结构化输出），字段固定为 `standalone` 和 `queries`；明确"不要回答问题，只改写"；"不要编造历史里没有的实体"；限制最多 3 个子查询。

```
REWRITE_PROMPT = """根据对话历史，把用户最后一个问题改写成可以独立检索的问题。
只改写，不回答。不要加入历史里没有出现的产品名或数字。
输出 JSON：{"standalone": "...", "queries": ["最多 3 个子问题"]}"""
```

**4. 为什么要多路召回**：向量检索擅长语义相近（"买错了"≈"无理由退款"），但对**专有名词、型号、编号、错误码**不敏感；BM25 正好相反。两路互补，再用 RRF 合并。RRF 只看名次不看分数，所以向量的余弦值（0～1）和 BM25 分数（可能是 12.7）不用归一化就能合并，k 一般取 60。

前端类比：多路召回像搜索框同时查"本地缓存 + 服务端模糊搜索 + 标签匹配"，最后合并去重展示。

**5. 工程上的取舍**

- **时延**：改写串行在检索前，会增加一次模型调用的时间。用小模型，设 1～2 秒超时，超时就用原问题。多个子查询的检索用 `asyncio.gather` 并发（第 30 周）。
- **什么时候不改写**：单轮、问题已经很完整时可以跳过，用规则判断（有没有代词、长度够不够）。
- **可观测**：把原问题、改写结果、每一路召回的结果都记进 Trace，排查"为什么没找到"时第一个看改写对不对。
- **评测**：改写有没有用不靠感觉，用第 149 天的 recall@5 对比开关改写前后的数字。

**在 YokeAgent 里**：知识库问答的检索链是 `rewrite → gather(bm25, vector) × 每个查询 → RRF → rerank → top 5`，改写失败自动降级为原问题直接检索。

**面试这样答：**用户的原话经常不适合检索，尤其是多轮里的代词，所以我先用小模型做查询改写：结合历史生成独立问题，必要时拆成不超过 3 个子查询，输出固定 JSON，超时就退回原问题。然后每个查询并发走向量和 BM25 两路召回，向量管语义，BM25 管专有名词和编号，用 RRF 按名次融合，不需要处理分数量纲，最后 Rerank 取前 5。改写前后的效果用评测集的 recall@5 来验证。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day88_rewrite_multi_recall.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 144        # 打开这一天
node study-days/day.js 144 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day88_rewrite_multi_recall.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 13 | `def grams()` |
| 17 | `class BM25` |
| 18 | `def __init__()` |
| 24 | `def search()` |
| 25 | `def score()` |
| 30 | `def embed()` |
| 37 | `def vector_search()` |
| 42 | `def fake_llm_rewrite()` |
| 47 | `def rrf()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 查询改写（指代消解 + 多查询扩展）+ 多路召回（BM25 + 向量）+ RRF 融合
import hashlib, json, math
from collections import Counter
```

#### 第 2 段 · 原文件第 5～11 行

```python
DOCS = {
    "d1": "YokePro 会员退款政策：购买后 30 天内可全额退款",
    "d2": "普通版退款政策：购买后 7 天内可无理由退款",
    "d3": "YokePro 会员价格：每月 99 元，年付 899 元",
    "d4": "退款到账时间：原路退回，3 到 5 个工作日到账",
    "d5": "发票开具：在订单页申请电子发票",
}
```

#### 第 3 段 · 原文件第 13～15 行

```python
def grams(t: str) -> list[str]:
    t = t.lower().replace(" ", "")
    return [t[i:i + 2] for i in range(len(t) - 1)]   # 中文按字二元组切词，演示够用；生产用 jieba / 分词器
```

#### 第 4 段 · 原文件第 17～28 行

```python
class BM25:
    def __init__(self, docs: dict[str, str], k1: float = 1.5, b: float = 0.75):
        self.tf = {d: Counter(grams(t)) for d, t in docs.items()}
        self.avg = sum(sum(c.values()) for c in self.tf.values()) / len(docs)
        df = Counter(g for c in self.tf.values() for g in c)
        self.idf = {g: math.log(1 + (len(docs) - n + 0.5) / (n + 0.5)) for g, n in df.items()}
        self.k1, self.b = k1, b
    def search(self, q: str, k: int = 3) -> list[str]:
        def score(d: str) -> float:
            c, L = self.tf[d], sum(self.tf[d].values())
            return sum(self.idf.get(g, 0) * c[g] * (self.k1 + 1) / (c[g] + self.k1 * (1 - self.b + self.b * L / self.avg)) for g in grams(q))
        return sorted((d for d in self.tf if score(d) > 0), key=lambda d: (-score(d), d))[:k]
```

#### 第 5 段 · 原文件第 30～35 行

```python
def embed(t: str, dim: int = 64) -> list[float]:
    v = [0.0] * dim
    for g in grams(t):
        v[int(hashlib.md5(g.encode()).hexdigest(), 16) % dim] += 1
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]
```

#### 第 6 段 · 原文件第 37～40 行

```python
def vector_search(q: str, k: int = 3) -> list[str]:
    qv = embed(q)
    sim = {d: sum(a * b for a, b in zip(qv, embed(t))) for d, t in DOCS.items()}
    return sorted(sim, key=lambda d: (-sim[d], d))[:k]
```

#### 第 7 段 · 原文件第 42～45 行

```python
def fake_llm_rewrite(history: list[str], question: str) -> str:
    # 假模型：真实项目里是一次 LLM 调用，要求返回 JSON；这里按脚本返回固定结果
    return json.dumps({"standalone": "YokePro 会员能退款吗，退款多久到账",
                       "queries": ["YokePro 会员退款政策", "退款到账时间"]}, ensure_ascii=False)
```

#### 第 8 段 · 原文件第 47～52 行

```python
def rrf(rankings: list[list[str]], k: int = 60) -> list[tuple[str, float]]:
    score: Counter = Counter()
    for r in rankings:
        for rank, d in enumerate(r, 1):
            score[d] += 1 / (k + rank)      # 只看名次不看原始分数，不同量纲的召回可以直接合并
    return sorted(score.items(), key=lambda x: (-x[1], x[0]))
```

#### 第 9 段 · 原文件第 54～65 行

```python
bm25 = BM25(DOCS)
history = ["用户：YokePro 会员多少钱？", "助手：每月 99 元。"]
question = "那它能退吗，多久到账？"
print("原问题 BM25:", bm25.search(question), "向量:", vector_search(question))
plan = json.loads(fake_llm_rewrite(history, question))
queries = [plan["standalone"], *plan["queries"]]
rankings = []
for q in queries:
    b, v = bm25.search(q, k=2), vector_search(q, k=2)
    rankings += [b, v]
    print(f"{q} -> BM25 {b} 向量 {v}")
print("RRF 融合 top3:", [(d, round(s, 4)) for d, s in rrf(rankings)[:3]])
```

### 参考输出（你的程序最后应该打印出这些）

```text
原问题 BM25: ['d4'] 向量: ['d4', 'd3', 'd2']
YokePro 会员能退款吗，退款多久到账 -> BM25 ['d1', 'd3'] 向量 ['d1', 'd3']
YokePro 会员退款政策 -> BM25 ['d1', 'd3'] 向量 ['d1', 'd3']
退款到账时间 -> BM25 ['d4', 'd2'] 向量 ['d4', 'd2']
RRF 融合 top3: [('d1', 0.0656), ('d3', 0.0645), ('d4', 0.0328)]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码：原问题直接检索
print(bm25.search("那它能退吗，多久到账？"))
```

- A. ['d1', 'd4']
- B. ['d4']
- C. []

<details><summary>答案与解析</summary>

**正确答案：B**。原问题里只有"到账"能和 d4 的字二元组对上，"它"指的 YokePro 没出现，所以找不到 d1。

</details>

### 2. 先作答

rrf([["a", "b"], ["b", "c"]], k=60) 的第一名是？

- A. a
- B. b
- C. c

<details><summary>答案与解析</summary>

**正确答案：B**。b 在两路都出现：1/62 + 1/61 ≈ 0.0325；a 只有 1/61 ≈ 0.0164。两路都靠前的胜出。

</details>

### 3. 先作答

用户问"错误码 E1024 是什么意思"，哪一路召回更靠谱？

- A. 纯向量检索
- B. BM25 / 关键词检索
- C. 两路一样

<details><summary>答案与解析</summary>

**正确答案：B**。错误码、型号、编号这类精确字符串，向量检索不敏感，关键词检索能精确命中。

</details>

### 4. 先作答

HyDE 的主要风险是？

- A. 检索速度变快
- B. 假设答案如果编错了，会把检索带偏到错误的文档
- C. 不能用于中文

<details><summary>答案与解析</summary>

**正确答案：B**。HyDE 用模型生成的假答案去检索，假答案方向错了，召回也跟着错，而且多了一次生成的时延。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么要做查询改写？常见方式有哪些？</summary>

原问题常有代词、口语、复合问题，不适合检索；常见方式是生成独立问题、Multi-Query、问题分解、HyDE、Step-back。

</details>

<details><summary>2. 为什么用 RRF 合并多路召回？</summary>

不同召回的分数量纲不同（余弦 vs BM25），RRF 只按名次算 1/(k+rank) 求和，不用归一化，简单稳定。

</details>

## 动手任务

在今天的代码上：① 写一个规则函数 `need_rewrite(question)`：包含"它 / 这个 / 那个 / 刚才"或者长度小于 6 个字时返回 True，否则跳过改写直接检索；② 把 `fake_llm_rewrite` 改成第一次调用抛 `TimeoutError`，实现"超时降级为原问题"并打印一行 `改写超时，使用原问题`。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了查询改写和多路召回（BM25 + 向量 + RRF），代码如下（粘贴）。请你给我 4 个真实用户问题（包含多轮代词、错误码、复合问题、问法和文档用词完全不同的情况），每次只给一个，让我说用哪种改写、走哪几路召回、为什么；我答完后你点评并追问时延或成本，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 144 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day143](../Day143/README.md) ｜ [总目录](../INDEX.md) ｜ [Day145 →](../Day145/README.md)
