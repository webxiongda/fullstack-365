# Day 137 · 混合检索与 RRF 融合

> 第 20 周 · Embedding 与向量检索 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-06（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 RRF 把向量检索和关键词检索的结果融合起来，说清为什么不能直接把两种分数相加

**为什么值得学**：混合检索是生产级 RAG 的标配，也是 M20 的验收项；面试官常问"两路分数量纲不同怎么融合"，RRF 是最稳的标准答案

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么混合检索不直接把两种分数相加？
2. RRF 怎么算？k 有什么作用？
3. 混合检索的工程注意点？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 混合检索 Hybrid Search | 同一个问题同时走向量和关键词两路召回，再合并成一个排序 |
| 多路召回 | 不止两路也行：向量、BM25、标题匹配、FAQ 库，各取 top N 再融合 |
| RRF | Reciprocal Rank Fusion 倒数排名融合：每一路排第 r 名，贡献 1/(k+r) 分，只看名次 |
| k 常数 | RRF 里的平滑参数，论文里用 60；越大，名次之间的差距越小 |
| min-max 归一化 | 把分数线性缩放到 0～1：(x - 最小) / (最大 - 最小) |
| 量纲 | 分数的单位和范围；余弦在 -1～1，BM25 没有上限，两者不能直接比 |

**结论**：两路检索的分数不在一个尺度上，直接加权会被数值大的一路完全主导。RRF 只看名次：两路都靠前的文档得分最高，不用调权重，不用归一化，是混合检索的默认选择。

**1. 为什么不能直接相加**（今天代码的三种做法）

| 做法 | 结果 | 问题 |
| --- | --- | --- |
| 原始分数 0.5 / 0.5 加权 | d1 6.585、d7 3.365、d3 3.05、d8 1.1 | BM25 分数是十几，余弦不到 1，向量那一路几乎没有发言权；只出现在 BM25 第 4 名的 d8 都排进了前 4 |
| min-max 归一化后加权 | d7 0.71、d1 0.5 | 能用，但每次查询的最大最小值都不同；d1 在向量里是最后一名，被归一化成 0，等于向量那一路的信息全丢了 |
| RRF k=60 | d7 0.0323、d1 0.0318 | 两路都出现的文档自然靠前，不用调参 |

**2. RRF 公式**

```
RRF(d) = Σ  1 / (k + rank_i(d))       rank 从 1 开始，没出现在某一路就不加
         i
d7：向量第 1、BM25 第 3 → 1/61 + 1/63 = 0.0323
d1：向量第 5、BM25 第 1 → 1/65 + 1/61 = 0.0318
```

- **k 的作用**：k=60 时第 1 名（1/61）和第 5 名（1/65）只差一点，所以"两路都出现"比"某一路第 1"更重要。k=1 时第 1 名得 0.5、第 2 名 0.33，名次差距被放大，更像"谁第 1 听谁的"。一般用 60，不用调。
- **并列**：今天代码里 d2（向量第 2）和 d3（BM25 第 2）都是 1/62，按 id 排序保证结果稳定。
- **加权 RRF**：如果评测发现某一路更可靠，可以给每路乘一个权重 wᵢ / (k + r)，但先用不加权的版本建立基线。

**3. 在 PostgreSQL 里一条 SQL 做混合检索**

```
WITH vec AS (
  SELECT id, row_number() OVER (ORDER BY embedding <=> $1) AS r
  FROM chunks WHERE tenant_id = $3 ORDER BY embedding <=> $1 LIMIT 20
), kw AS (
  SELECT id, row_number() OVER (ORDER BY ts_rank_cd(tsv, q) DESC) AS r
  FROM chunks, websearch_to_tsquery('simple', $2) q
  WHERE tsv @@ q AND tenant_id = $3 ORDER BY ts_rank_cd(tsv, q) DESC LIMIT 20
)
SELECT id, COALESCE(1.0 / (60 + vec.r), 0) + COALESCE(1.0 / (60 + kw.r), 0) AS rrf
FROM vec FULL OUTER JOIN kw USING (id)
ORDER BY rrf DESC LIMIT 5;
```

第 32 周学的窗口函数 `row_number()` 在这里派上用场。也可以在 Python 里分别查两路再融合，好处是两路可以并发（`asyncio.gather`），还能接入不在 PG 里的召回源。Elasticsearch / OpenSearch、Milvus、Weaviate 都内置了 RRF。

**4. 工程要点**

- 每一路取多少：通常各取 20～50 条，融合后取前 20 交给 Rerank（明天），再取前 5 交给大模型。
- 两路的过滤条件必须一致（租户、知识库、权限），否则一路过滤了一路没过滤，会把别人的文档融合进来。
- 记录每个结果来自哪一路、各自的名次，评测时才能分析是哪一路漏了。
- RRF 的分数只能用来排序，不能当"相关度"做阈值判断。阈值要用 Rerank 的分数。

**在 YokeAgent 里**：知识库检索服务对外只有一个 `search(query, tenant, kb)`，内部并发跑向量和关键词两路，RRF 融合，返回结果里带 `sources: ["vector#1", "bm25#3"]` 方便调试。

**面试这样答：**向量检索的余弦分数挤在零点几，BM25 分数没有上限，直接加权会被 BM25 主导；min-max 归一化依赖每次查询的最大最小值，很不稳定。所以我用 RRF：每一路排第 r 名贡献 1/(60+r)，只看名次不看分数，两路都靠前的文档自然排前面，不需要调权重。实现上两路各取 20 条，可以在 PostgreSQL 里用两个 CTE 加 row_number 和 FULL OUTER JOIN 一条 SQL 完成，也可以 Python 里并发查再融合。注意两路的租户过滤要一致，RRF 分数只用来排序，阈值判断交给后面的 Rerank。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day81_rrf.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 137        # 打开这一天
node study-days/day.js 137 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day81_rrf.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 11 | `def rrf()` |
| 20 | `def weighted_raw()` |
| 30 | `def minmax()` |
| 35 | `def weighted_norm()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```python
# 混合检索：向量 + BM25 两路召回，用 RRF 按"名次"融合，避开分数量纲不同的问题
```

#### 第 2 段 · 原文件第 3～5 行

```python
# 查询："ERR-4031 报错怎么解决"。两路各返回 top 5（文档 id, 分数），分数来自各自的算法
vector_hits = [("d7", 0.83), ("d2", 0.81), ("d9", 0.80), ("d4", 0.78), ("d1", 0.77)]  # 余弦，挤在 0.7～0.9
bm25_hits = [("d1", 12.4), ("d3", 6.1), ("d7", 5.9), ("d8", 2.2), ("d5", 1.0)]       # BM25，没有上限
```

#### 第 3 段 · 原文件第 7～8 行

```python
TITLES = {"d1": "ERR-4031：API Key 过期的处理办法", "d7": "常见报错排查指南", "d2": "接口报错怎么联系客服",
          "d3": "ERR-4031 与 ERR-4032 的区别", "d9": "报错日志在哪里看"}
```

#### 第 4 段 · 原文件第 11～17 行

```python
def rrf(*rankings: list[tuple[str, float]], k: int = 60) -> list[tuple[str, float]]:
    # RRF：每一路里排第 r 名（从 1 开始）贡献 1 / (k + r)，只看名次不看分数
    fused: dict[str, float] = {}
    for hits in rankings:
        for rank, (doc, _score) in enumerate(hits, start=1):
            fused[doc] = fused.get(doc, 0.0) + 1 / (k + rank)
    return sorted(fused.items(), key=lambda x: (-x[1], x[0]))
```

#### 第 5 段 · 原文件第 20～27 行

```python
def weighted_raw(alpha: float = 0.5) -> list[tuple[str, float]]:
    # 直接按原始分数加权：BM25 的数值大，向量那一路几乎没有发言权
    s: dict[str, float] = {}
    for d, v in vector_hits:
        s[d] = s.get(d, 0) + alpha * v
    for d, v in bm25_hits:
        s[d] = s.get(d, 0) + (1 - alpha) * v
    return sorted(s.items(), key=lambda x: (-x[1], x[0]))
```

#### 第 6 段 · 原文件第 30～32 行

```python
def minmax(hits: list[tuple[str, float]]) -> dict[str, float]:
    lo, hi = min(v for _, v in hits), max(v for _, v in hits)
    return {d: (v - lo) / (hi - lo) for d, v in hits}
```

#### 第 7 段 · 原文件第 35～41 行

```python
def weighted_norm(alpha: float = 0.5) -> list[tuple[str, float]]:
    # 归一化后再加权：能用，但每次查询的 min / max 都不同，一个离群高分会把别人全压扁
    s: dict[str, float] = {}
    for hits, w in [(vector_hits, alpha), (bm25_hits, 1 - alpha)]:
        for d, v in minmax(hits).items():
            s[d] = s.get(d, 0) + w * v
    return sorted(s.items(), key=lambda x: (-x[1], x[0]))
```

#### 第 8 段 · 原文件第 44～53 行

```python
fmt = lambda res: [(d, round(v, 4)) for d, v in res[:4]]
print("原始分数加权:", fmt(weighted_raw()))
print("min-max 后加权:", fmt(weighted_norm()))
print("RRF k=60:", fmt(rrf(vector_hits, bm25_hits)))
top = rrf(vector_hits, bm25_hits)[:3]
for d, _ in top:
    print(" ", d, TITLES.get(d, "-"))
# d1 在向量里第 5、BM25 里第 1；d7 两路都靠前（第 1、第 3）
print("d1 =", round(1 / 65 + 1 / 61, 4), "| d7 =", round(1 / 61 + 1 / 63, 4))
print("k=1 时:", fmt(rrf(vector_hits, bm25_hits, k=1)))
```

### 参考输出（你的程序最后应该打印出这些）

```text
原始分数加权: [('d1', 6.585), ('d7', 3.365), ('d3', 3.05), ('d8', 1.1)]
min-max 后加权: [('d7', 0.7149), ('d1', 0.5), ('d2', 0.3333), ('d9', 0.25)]
RRF k=60: [('d7', 0.0323), ('d1', 0.0318), ('d2', 0.0161), ('d3', 0.0161)]
  d7 常见报错排查指南
  d1 ERR-4031：API Key 过期的处理办法
  d2 接口报错怎么联系客服
d1 = 0.0318 | d7 = 0.0323
k=1 时: [('d7', 0.75), ('d1', 0.6667), ('d2', 0.3333), ('d3', 0.3333)]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# d7：向量第 1、BM25 第 3；d1：向量第 5、BM25 第 1；k=60
print(fmt(rrf(vector_hits, bm25_hits))[:2])
```

- A. [('d1', 0.0318), ('d7', 0.0323)]
- B. [('d7', 0.0323), ('d1', 0.0318)]
- C. [('d1', 6.585), ('d7', 3.365)]

<details><summary>答案与解析</summary>

**正确答案：B**。d7 = 1/61 + 1/63 = 0.0323，d1 = 1/65 + 1/61 = 0.0318，d7 略高。

</details>

### 2. 先作答

原始分数直接 0.5 / 0.5 加权时，为什么 d8（只在 BM25 排第 4）能排进前 4？

- A. d8 和问题最相关
- B. BM25 分数数值大，0.5 × 2.2 = 1.1 已经超过向量那一路能贡献的上限（不到 0.5）
- C. 随机的

<details><summary>答案与解析</summary>

**正确答案：B**。量纲不同，数值大的一路主导结果；这就是要用 RRF 或归一化的原因。

</details>

### 3. 先作答

RRF 的 k 从 60 改成 1，会怎样？

- A. 没有变化
- B. 名次之间的差距被放大，更接近"哪一路排第 1 就听谁的"
- C. 所有文档得分相同

<details><summary>答案与解析</summary>

**正确答案：B**。k=1 时第 1 名 0.5、第 2 名 0.33，差距很大；k=60 时差距很小，更看重两路是否都出现。

</details>

### 4. 先作答

混合检索的结果能不能用 RRF 分数 &lt; 0.02 判断"没找到相关内容"？

- A. 能
- B. 不能，RRF 分数只反映名次，不反映相关度；阈值要用 Rerank 的分数
- C. 只有 k=60 时能

<details><summary>答案与解析</summary>

**正确答案：B**。不管文档多不相关，总有第 1 名，RRF 分数都差不多。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么混合检索不直接把两种分数相加？</summary>

量纲不同：余弦挤在 0～1，BM25 没有上限，直接加权被 BM25 主导；min-max 依赖每次查询的极值，不稳定。

</details>

<details><summary>2. RRF 怎么算？k 有什么作用？</summary>

每一路排第 r 名贡献 1/(k+r)，对所有路求和；k 常用 60，越大名次差距越小，更看重是否多路都出现。

</details>

<details><summary>3. 混合检索的工程注意点？</summary>

两路各取 20～50 条并发查询；过滤条件必须一致；记录结果来源和名次；RRF 分数只排序不做阈值。

</details>

## 动手任务

在今天代码上：① 写一个 `weighted_rrf(rankings, weights, k=60)`，给 BM25 一路权重 2.0，看 d1 和 d7 的顺序是否改变；② 加第三路召回"标题匹配"：`[("d3", 1.0), ("d1", 0.9)]`，三路一起 RRF，打印 top 4；③ 用一句话说明：什么情况下你会给某一路加权，依据是什么（提示：评测集）。交付：代码 + 输出 + 结论。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了混合检索和 RRF，下面是我的代码和三种融合方式的对比输出（粘贴）。请你扮演 RAG 方向的面试官：先让我解释为什么原始分数加权不行；再追问"RRF 的 k 怎么选""三路召回怎么融合""融合后为什么还要 Rerank"。一次一个问题，等我回答后再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 137 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day136](../Day136/README.md) ｜ [总目录](../INDEX.md) ｜ [Day138 →](../Day138/README.md)
