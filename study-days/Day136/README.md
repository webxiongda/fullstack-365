# Day 136 · 关键词检索：BM25 与全文检索

> 第 20 周 · Embedding 与向量检索 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-05（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能写出 BM25 的公式并解释 idf、词频饱和、长度惩罚，知道中文全文检索要先分词，以及 PostgreSQL 全文检索和 BM25 的区别

**为什么值得学**：向量检索对错误码、型号、人名这类要"字面精确"的查询很弱，BM25 是补上这块的标准方案；M20 的混合检索需要它，面试也常让你手推 BM25

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. BM25 由哪几部分组成？
2. 为什么向量检索之外还需要 BM25？
3. 中文全文检索怎么做？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| BM25 | 经典的关键词相关度打分公式，Elasticsearch / Lucene 的默认算法 |
| TF 词频 | 词在这篇文档里出现了几次，越多越相关，但有上限 |
| IDF 逆文档频率 | 这个词在多少篇文档里出现过；越少见越值钱，"的""是"几乎不值钱 |
| k1 / b | k1 控制词频多快饱和（常用 1.2～2.0），b 控制长文档惩罚力度（常用 0.75） |
| 分词 Tokenize | 把句子切成词；英文按空格，中文要用分词器（jieba、zhparser）或按字切 n-gram |
| 倒排索引 | "词 → 包含它的文档列表"的索引，全文检索靠它快速找到候选 |

**结论**：BM25 = Σ（每个查询词的 IDF × 饱和后的词频，再按文档长度修正）。它只认"字"不认"意思"，所以对错误码、产品型号、人名特别准，对同义词和换说法完全无能为力，正好和向量检索互补。

**1. 公式拆开看**

```
score(D, Q) = Σ IDF(t) × tf × (k1 + 1) / (tf + k1 × (1 - b + b × |D| / avgdl))
              t∈Q
IDF(t) = ln(1 + (N - n + 0.5) / (n + 0.5))     N 总文档数，n 含有 t 的文档数（Lucene 的写法）
```

- **IDF**：今天的例子里 "err-4031" 只出现在 1 篇文档里，IDF 高，一个词就把文档 0 顶到第一。
- **词频饱和**：tf 从 1 到 2 分数涨得多，从 10 到 20 几乎不涨。不像早期 TF-IDF 那样，把一个词重复 100 遍就能刷到第一。
- **长度惩罚**：|D| / avgdl 越大（文档比平均长），分数被压得越多，因为长文档天然更容易包含任何词。b=0 不惩罚，b=1 完全按长度归一化。

**2. 实现细节会影响分数**：今天的代码里，手写版和 `rank-bm25`（以 0.2.2 为准）给出的分数不一样（3.22 和 1.82），排序却一致。原因是 rank-bm25 的 BM25Okapi 用 `ln((N-n+0.5)/(n+0.5))`，出现在一半以上文档里的词 IDF 会变负，库会把它抬到 `epsilon × 平均 IDF`；Lucene 加了 1，永远不为负。所以 **BM25 分数只能在同一个索引内部比较**，不能和向量分数、也不能跨实现直接比较，这就是明天要用 RRF 的原因。

**3. 中文要先分词**

- 英文按空格切就差不多了；中文没有空格，"退款多久到账"要切成"退款 / 多久 / 到账"。
- 做法一：分词器（jieba、PostgreSQL 的 zhparser / pg_jieba 扩展），切得准，但专有名词要加自定义词典。
- 做法二：按字切 n-gram（今天代码用的二元组，或 pg_trgm / SQLite FTS5 的 trigram），不需要词典，召回高，但索引更大、会有误匹配。
- 错误码、版本号（ERR-4031、v2.1）要整体保留，别被切碎，今天代码的正则就是先把英文数字串整体拿出来。

**4. PostgreSQL 全文检索不是 BM25**

```
ALTER TABLE chunks ADD COLUMN tsv tsvector
  GENERATED ALWAYS AS (to_tsvector('simple', content)) STORED;   -- 中文换成 zhparser 的配置
CREATE INDEX ON chunks USING gin (tsv);
SELECT id, ts_rank_cd(tsv, q) AS score
FROM chunks, websearch_to_tsquery('simple', 'ERR-4031 处理') q
WHERE tsv @@ q AND tenant_id = $1 ORDER BY score DESC LIMIT 20;
```

PG 自带的 `ts_rank` / `ts_rank_cd` 主要看词频和词距，**没有 IDF**，排序质量不如 BM25，但"能不能匹配上"这一步（GIN 倒排索引）很快。需要真正的 BM25 可以用 ParadeDB 的 pg_search 扩展，或者单独上 Elasticsearch / OpenSearch。YokeAgent 初期知识库不大，用 PG 全文检索召回候选、靠后面的 RRF 和 Rerank 排序就够了。

**5. BM25 的盲区**：今天代码最后一行，"怎么把钱要回来"和所有文档的分数都是 0，因为没有一个词重合。用户换个说法就搜不到，这是关键词检索的天花板，要靠向量检索补。前端类比：BM25 像 `includes` 加权打分，Embedding 像"懂你意思的搜索"。

**在 YokeAgent 里**：知识库切片同时写 tsvector 列，查询时关键词召回 top 20、向量召回 top 20，第 137 天用 RRF 融合；错误码、工单号、函数名这类查询主要靠这一路。

**面试这样答：**BM25 对每个查询词算 IDF 乘以饱和后的词频，再按文档长度修正：IDF 让稀有词更值钱，k1 让词频增长到一定程度后饱和，防止堆关键词刷分，b 惩罚比平均长度长的文档。它只做字面匹配，所以对错误码、型号、人名很准，对同义词无能为力，正好和向量检索互补。中文要先分词，可以用 jieba / zhparser 或 n-gram。PostgreSQL 自带的 ts_rank 没有 IDF，不是 BM25，要 BM25 可以用 pg_search 或 Elasticsearch。不同实现的 BM25 分数不能直接比较，所以混合检索用 RRF 按名次融合。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day80_bm25.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 136        # 打开这一天
node study-days/day.js 136 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with rank-bm25==0.2.2 python day80_bm25.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `def tokenize()` |
| 27 | `def bm25()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# BM25 关键词检索：手写公式 + 用 rank-bm25 验证；中文先切词（这里用字符二元组）
import math
import re
from rank_bm25 import BM25Okapi
```

#### 第 2 段 · 原文件第 6～12 行

```python
DOCS = [
    "错误码 ERR-4031 表示 API Key 已过期，请在控制台重新生成",
    "退款申请提交后，一般 1～3 个工作日到账，原路退回",
    "API Key 是调用接口的凭证，不要写进前端代码",
    "订单超过 7 天未支付会自动关闭，关闭后无法退款",
    "如何重置密码：在登录页点击忘记密码，按提示操作",
]
```

#### 第 3 段 · 原文件第 15～20 行

```python
def tokenize(text: str) -> list[str]:
    # 英文 / 数字 / 错误码按整词保留，中文按字符二元组切（真实项目用 jieba 或 PG 的 zhparser）
    tokens = [w.lower() for w in re.findall(r"[A-Za-z0-9][A-Za-z0-9\-]*", text)]
    for seg in re.findall(r"[\u4e00-\u9fff]+", text):
        tokens += [seg[i:i + 2] for i in range(len(seg) - 1)] or [seg]
    return tokens
```

#### 第 4 段 · 原文件第 23～24 行

```python
corpus = [tokenize(d) for d in DOCS]
N, avgdl = len(corpus), sum(map(len, corpus)) / len(corpus)
```

#### 第 5 段 · 原文件第 27～36 行

```python
def bm25(query: list[str], doc: list[str], k1: float = 1.5, b: float = 0.75) -> float:
    score = 0.0
    for t in set(query):
        n = sum(t in d for d in corpus)        # 包含这个词的文档数
        if n == 0:
            continue
        idf = math.log((N - n + 0.5) / (n + 0.5) + 1)  # 越稀有的词越值钱（这是 Lucene 的 +1 版本，不会为负）
        tf = doc.count(t)                      # 词频：出现越多越相关，但有上限（k1 控制饱和）
        score += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * len(doc) / avgdl))  # b 控制长文档惩罚
    return score
```

#### 第 6 段 · 原文件第 39～44 行

```python
print("分词示例:", tokenize("ERR-4031 怎么处理"))
for q in ["ERR-4031 怎么处理", "退款多久到账", "API Key 能放前端吗"]:
    qt = tokenize(q)
    scores = [bm25(qt, d) for d in corpus]
    best = max(range(N), key=lambda i: scores[i])
    print(f"{q} -> 文档{best}  分数 {[round(s, 2) for s in scores]}")
```

#### 第 7 段 · 原文件第 46～51 行

```python
# rank-bm25 的 BM25Okapi：idf 用 log((N-n+0.5)/(n+0.5))，出现在一半以上文档的词 idf 为负，会被抬到 epsilon * 平均 idf
lib = BM25Okapi(corpus, k1=1.5, b=0.75)
qt = tokenize("API Key 能放前端吗")
print("rank-bm25 分数:", [round(float(s), 2) for s in lib.get_scores(qt)])
print("rank-bm25 top1:", lib.get_top_n(qt, DOCS, n=1)[0])
print("同义词查不到:", [round(bm25(tokenize("怎么把钱要回来"), d), 2) for d in corpus])
```

### 参考输出（你的程序最后应该打印出这些）

```text
分词示例: ['err-4031', '怎么', '么处', '处理']
ERR-4031 怎么处理 -> 文档0  分数 [1.42, 0.0, 0.0, 0.0, 0.0]
退款多久到账 -> 文档1  分数 [0.0, 2.26, 0.0, 0.85, 0.0]
API Key 能放前端吗 -> 文档2  分数 [1.8, 0.0, 3.22, 0.0, 0.0]
rank-bm25 分数: [0.69, 0.0, 1.82, 0.0, 0.0]
rank-bm25 top1: API Key 是调用接口的凭证，不要写进前端代码
同义词查不到: [0.0, 0.0, 0.0, 0.0, 0.0]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

print(tokenize("ERR-4031 怎么处理"))

- A. ['ERR-4031', '怎么处理']
- B. ['err-4031', '怎么', '么处', '处理']
- C. ['err', '4031', '怎么', '处理']

<details><summary>答案与解析</summary>

**正确答案：B**。英文数字串整体保留并转小写，中文按字符二元组切。

</details>

### 2. 看代码，猜输出

```python
# 查询 "怎么把钱要回来"，文档里有"退款申请提交后，一般 1～3 个工作日到账"
print([round(bm25(tokenize("怎么把钱要回来"), d), 2) for d in corpus])
```

- A. [0.0, 1.36, 0.0, 0.0, 0.0]
- B. [0.0, 0.0, 0.0, 0.0, 0.0]
- C. 报错

<details><summary>答案与解析</summary>

**正确答案：B**。没有一个二元组和任何文档重合，BM25 全是 0。换说法就搜不到，这是关键词检索的盲区。

</details>

### 3. 先作答

BM25 公式里参数 b 设为 0 会怎样？

- A. 不考虑文档长度，长短文档一视同仁
- B. 词频不再饱和
- C. IDF 失效

<details><summary>答案与解析</summary>

**正确答案：A**。b 控制长度惩罚，b=0 时 |D|/avgdl 那一项不起作用。

</details>

### 4. 先作答

PostgreSQL 的 ts_rank 和 BM25 最大的区别？

- A. ts_rank 更准
- B. ts_rank 没有 IDF，不区分稀有词和常见词
- C. ts_rank 不支持中文

<details><summary>答案与解析</summary>

**正确答案：B**。ts_rank 主要看词频和位置；BM25 的核心之一是 IDF。中文支持取决于分词配置。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. BM25 由哪几部分组成？</summary>

IDF（稀有词更值钱）× 饱和词频（k1 控制）× 长度修正（b 控制，长文档惩罚）；对所有查询词求和。

</details>

<details><summary>2. 为什么向量检索之外还需要 BM25？</summary>

向量对错误码、型号、人名这类字面精确匹配不敏感；BM25 只认字，这类查询很准，两者互补。

</details>

<details><summary>3. 中文全文检索怎么做？</summary>

先分词：jieba / zhparser / pg_jieba，或按字切 n-gram（pg_trgm、FTS5 trigram）；错误码、版本号要整体保留。

</details>

## 动手任务

在今天代码上：① 把手写 `bm25` 的 IDF 改成和 rank-bm25 一样的写法（不加 1，负数抬到 0.25 × 平均 IDF），确认分数和库输出一致（保留两位小数）；② 往 DOCS 里加一篇把"API Key"重复 10 遍的长文档，观察它的排名，用一句话解释 k1 和 b 在这里起了什么作用；③ 把 k1 改成 0.5 和 3.0 各跑一次，对比"API Key 能放前端吗"的分数。交付：代码 + 输出 + 解释。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天手写了 BM25，并和 rank-bm25 对比了分数（粘贴代码和输出）。请你扮演搜索方向的面试官：先让我在白板上写出 BM25 公式并解释每个参数，再问我"为什么手写版和库的分数不同但排序一致""中文检索要注意什么"。一次一个问题，我答错时给提示让我再想，不要直接说答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 136 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day135](../Day135/README.md) ｜ [总目录](../INDEX.md) ｜ [Day137 →](../Day137/README.md)
