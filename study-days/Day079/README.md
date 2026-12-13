# Day 079 · pgvector：存储与 HNSW / IVFFlat 索引

> 第 12 周 · Embedding 与向量检索 ｜ 阶段 P2 · LLM 应用 × AI 全栈成型
> 日期：2027-03-02（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清 pgvector 怎么存向量，HNSW 和 IVFFlat 两种索引的原理、参数和取舍，会写建表、建索引和检索 SQL

**为什么值得学**：向量一多暴力扫描就扛不住，近似索引是向量检索的核心；M12 要在 pgvector 上建 HNSW，面试必问"HNSW 和 IVFFlat 怎么选、参数怎么调"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. HNSW 和 IVFFlat 的原理和取舍？
2. HNSW 的三个参数分别影响什么？
3. 向量检索加租户过滤有什么坑？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| pgvector | PostgreSQL 的向量扩展，加了 vector 类型、距离运算符和向量索引，向量和业务数据放在一个库里 |
| ANN 近似最近邻 | 不保证找到最准的前 k 个，但快几十上百倍；用召回率衡量"找对了多少" |
| recall@k | 近似结果的前 k 个里，有多少个在真实的前 k 个里 |
| IVFFlat | 先把向量聚类成 lists 个桶，查询时只扫离问题最近的 probes 个桶 |
| HNSW | 把向量连成多层"近邻图"，查询时从入口沿着边往更近的点走 |
| ef_search | HNSW 查询时候选队列的大小，越大越准越慢 |

**结论**：数据量小（几万条）直接暴力扫描；再大就建索引。**默认选 HNSW**：召回高、查询快、可以边写边建，代价是建索引慢、占内存多。IVFFlat 建得快、省内存，但要先有数据才能建，数据分布变了要重建。

**1. pgvector 基本用法**（以 pgvector 0.8 为准）

```
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE chunks (
  id BIGSERIAL PRIMARY KEY, tenant_id TEXT NOT NULL, doc_id BIGINT, content TEXT,
  embedding vector(1024), embedding_model TEXT);
-- HNSW 索引：余弦距离用 vector_cosine_ops（点积 vector_ip_ops，欧氏 vector_l2_ops）
CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
SET hnsw.ef_search = 100;          -- 默认 40，按会话 / 事务调整
SELECT id, content, embedding <=> $1 AS distance
FROM chunks WHERE tenant_id = $2
ORDER BY embedding <=> $1 LIMIT 5;   -- ORDER BY 距离 + LIMIT 才会走向量索引

-- IVFFlat：要先有数据再建；lists 约为 行数/1000（100 万行以内）
CREATE INDEX ON chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
SET ivfflat.probes = 10;           -- 常用 sqrt(lists) 起步
```

Python 端用 `pgvector` 包注册类型（`from pgvector.psycopg import register_vector`，SQLAlchemy 有 `pgvector.sqlalchemy.Vector` 列类型）。索引的距离类型必须和查询运算符一致，用 `vector_cosine_ops` 建的索引，查询却写 ``，就不会走索引。

**2. IVFFlat 原理**（今天代码的前半段）

- 建索引：用 k-means 把所有向量分到 lists 个桶里，每个桶有一个中心点。
- 查询：先算问题和所有中心点的距离，挑最近的 probes 个桶，只在这些桶里暴力比较。
- 今天的结果：30 个桶、probes=1 只扫了 105 个向量（3.5%），召回 0.84；probes=3 扫 301 个，召回 1.00。答案落在桶的边界附近时，只扫一个桶就会漏，这就是 probes 要大于 1 的原因。
- 弱点：中心点是建索引时算的，之后插入大量分布不同的数据，桶会越来越不均匀，需要 `REINDEX`。

**3. HNSW 原理**（今天代码的后半段，简化成了单层图）

- 建索引：每插入一个点，就连到已有点里离它最近的 M 个，边是双向的。早插入的点会连到很远的点，自然形成"高速路"。
- 真实 HNSW 有多层：上层点少、边跨度大，像高速公路；最底层包含所有点，像小区道路。查询从顶层入口开始贪心走到最近点，再下一层继续，最后在底层用大小为 ef_search 的候选队列细搜。
- 今天的结果：ef_search=10 时平均只算了 173 次距离（全量是 3000 次），召回 0.94；ef_search=100 算 269 次，召回 1.00。**ef_search 是查询时的旋钮**，不用重建索引就能用速度换精度。
- 参数：`m`（每个点连几条边，默认 16）越大召回越高、越占内存；`ef_construction`（建索引时的候选队列，默认 64）越大图质量越好、建得越慢。

**4. 怎么选**

|  | 暴力扫描 | IVFFlat | HNSW |
| --- | --- | --- | --- |
| 召回 | 100% | 看 probes | 通常更高，看 ef_search |
| 查询速度 | 随数据线性变慢 | 快 | 最快 |
| 建索引 | 不用建 | 快，但要先有数据 | 慢，内存占用大 |
| 持续写入 | 没问题 | 分布变了要重建 | 可以边写边建 |
| 适合 | 几万条以内、按租户过滤后很少 | 数据量大、更新少、内存紧 | 大多数在线检索场景 |

**5. 过滤的坑（多租户必遇）**：HNSW 先按向量找 ef_search 个候选，再用 `WHERE tenant_id` 过滤。如果这个租户的数据只占 1%，过滤完可能一条都不剩。解决办法：pgvector 0.8 的迭代扫描 `SET hnsw.iterative_scan = relaxed_order`（不够就继续往下找）；大租户单独建分区或部分索引；小租户数据量少，直接按 tenant_id 走 B-tree 再暴力算。

**在 YokeAgent 里**：知识库表 `chunks` 建 HNSW 索引，查询带 `tenant_id` 和 `kb_id` 过滤，打开迭代扫描；M12 里要同时对比暴力扫描和索引的召回率，证明索引参数是调过的。

**面试这样答：**pgvector 让向量和业务数据放在同一个 PostgreSQL 里，可以和租户、权限条件一起查。近似索引有两种：IVFFlat 用 k-means 分桶，查询只扫最近的 probes 个桶，建得快、省内存，但要先有数据，分布变了要重建；HNSW 是多层近邻图，查询从上层贪心往下走，底层用 ef_search 大小的候选队列细搜，召回和速度都更好，代价是建索引慢、占内存。我默认用 HNSW，m=16、ef_construction=64，按评测把 ef_search 从 40 调到 100 左右。多租户过滤时要注意先找候选再过滤导致结果变少，用 0.8 的迭代扫描或者按租户分区解决。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day79_ann.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 79        # 打开这一天
node study-days/day.js 79 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with numpy==2.5.5 python day79_ann.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `def recall()` |
| 46 | `def search()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 向量索引原理：暴力扫描 vs IVFFlat（先聚类再只搜几个桶）vs HNSW 简化版（在近邻图上贪心走）
import numpy as np
```

#### 第 2 段 · 原文件第 4～11 行

```python
rng = np.random.default_rng(0)  # 固定种子，数据可复现
centers = rng.normal(size=(20, 16))
X = centers[rng.integers(0, 20, 3000)] + rng.normal(scale=0.6, size=(3000, 16))  # 3000 个 16 维向量，成簇分布
X /= np.linalg.norm(X, axis=1, keepdims=True)
Q = X[rng.choice(3000, 50, replace=False)] + rng.normal(scale=0.05, size=(50, 16))
Q /= np.linalg.norm(Q, axis=1, keepdims=True)
K = 10
truth = [set(np.argsort(-(X @ q))[:K]) for q in Q]  # 暴力扫描 = 标准答案（pgvector 不建索引时就是这样）
```

#### 第 3 段 · 原文件第 14～15 行

```python
def recall(found: list[set]) -> float:
    return float(np.mean([len(f & t) / K for f, t in zip(found, truth)]))
```

#### 第 4 段 · 原文件第 18～33 行

```python
# ---- IVFFlat：k-means 分 lists 个桶，查询时只扫最近的 probes 个桶 ----
lists = 30
cent = X[rng.choice(3000, lists, replace=False)].copy()
for _ in range(10):  # 简化版 k-means，跑 10 轮
    assign = np.argmax(X @ cent.T, axis=1)
    for c in range(lists):
        if np.any(assign == c):
            v = X[assign == c].mean(axis=0)
            cent[c] = v / np.linalg.norm(v)
buckets = [np.where(assign == c)[0] for c in range(lists)]
for probes in [1, 3, 8]:
    found, scanned = [], 0
    for q in Q:
        ids = np.concatenate([buckets[c] for c in np.argsort(-(cent @ q))[:probes]])
        scanned += len(ids)
        found.append(set(ids[np.argsort(-(X[ids] @ q))[:K]]))
```

#### 第 5 段 · 原文件第 34 行

```python
    print(f"IVFFlat probes={probes}: recall@10={recall(found):.2f} 平均扫描 {scanned // len(Q)} / 3000 个向量")
```

#### 第 6 段 · 原文件第 36～43 行

```python
# ---- HNSW 简化版（单层 NSW）：按顺序插入，每个新点连向"已插入点"里最近的 M 个（双向边）----
# 早插入的点会连到很远的点，天然形成"高速路"；真实 HNSW 再加多层 + 启发式选边 + 度数上限
M = 8
graph: list[list[int]] = [[] for _ in range(3000)]
for i in range(1, 3000):
    for j in np.argsort(-(X[:i] @ X[i]))[:M]:
        graph[i].append(int(j))
        graph[int(j)].append(i)
```

#### 第 7 段 · 原文件第 46～61 行

```python
def search(q: np.ndarray, ef: int, entry: int = 0) -> tuple[set, int]:
    seen = {entry}
    cand = {entry: float(X[entry] @ q)}  # 待扩展的点
    best = dict(cand)                     # 目前最好的 ef 个点
    while cand:
        cur = max(cand, key=cand.get)
        score = cand.pop(cur)
        if len(best) >= ef and score < min(best.values()):
            break  # 候选里最好的都不如结果里最差的，停止
        for nb in graph[cur]:
            if nb in seen:
                continue
            seen.add(nb)
            s = float(X[nb] @ q)
            if len(best) < ef or s > min(best.values()):
                cand[nb] = best[nb] = s
```

#### 第 8 段 · 原文件第 62～64 行

```python
                if len(best) > ef:
                    best.pop(min(best, key=best.get))
    return set(sorted(best, key=best.get, reverse=True)[:K]), len(seen)
```

#### 第 9 段 · 原文件第 67～70 行

```python
for ef in [10, 40, 100]:
    res = [search(q, ef) for q in Q]
    print(f"HNSW ef_search={ef}: recall@10={recall([r[0] for r in res]):.2f} "
          f"平均计算 {sum(r[1] for r in res) // len(Q)} 次距离")
```

### 参考输出（你的程序最后应该打印出这些）

```text
IVFFlat probes=1: recall@10=0.84 平均扫描 105 / 3000 个向量
IVFFlat probes=3: recall@10=1.00 平均扫描 301 / 3000 个向量
IVFFlat probes=8: recall@10=1.00 平均扫描 793 / 3000 个向量
HNSW ef_search=10: recall@10=0.94 平均计算 173 次距离
HNSW ef_search=40: recall@10=0.96 平均计算 230 次距离
HNSW ef_search=100: recall@10=1.00 平均计算 269 次距离
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码：IVFFlat 30 个桶
# probes=1: recall 0.84，扫描 105 个；probes=3 时？
```

- A. recall 0.84，扫描 105 个
- B. recall 1.00，平均扫描 301 个
- C. recall 0.50，扫描 3000 个

<details><summary>答案与解析</summary>

**正确答案：B**。多扫两个桶，边界附近的近邻也被找回来了，代价是扫描量变成约 3 倍。

</details>

### 2. 先作答

线上发现 HNSW 召回不够，想在不重建索引的情况下提升，调哪个参数？

- A. m
- B. ef_construction
- C. hnsw.ef_search

<details><summary>答案与解析</summary>

**正确答案：C**。m 和 ef_construction 是建索引时的参数，改了要重建；ef_search 是查询时参数，SET 一下就生效。

</details>

### 3. 看代码，猜输出

```python
CREATE INDEX ... USING hnsw (embedding vector_cosine_ops);
SELECT ... ORDER BY embedding <-> $1 LIMIT 5;
这条查询会走 HNSW 索引吗？
```

- A. 会
- B. 不会，索引是余弦距离，查询用的是欧氏距离运算符
- C. 会，但结果是错的

<details><summary>答案与解析</summary>

**正确答案：B**。索引的 ops 要和运算符对应：vector_cosine_ops 对应 &lt;=&gt;，vector_l2_ops 对应 &lt;-&gt;。

</details>

### 4. 先作答

IVFFlat 和 HNSW 相比，下面哪个说法正确？

- A. IVFFlat 可以在空表上先建好
- B. IVFFlat 建索引更快、更省内存，但数据分布变化后需要重建
- C. HNSW 建索引比 IVFFlat 快

<details><summary>答案与解析</summary>

**正确答案：B**。IVFFlat 的中心点依赖已有数据；HNSW 建得慢、占内存，但支持持续写入。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. HNSW 和 IVFFlat 的原理和取舍？</summary>

IVFFlat：k-means 分桶，查询只扫最近的 probes 个桶，建得快省内存，但要先有数据、分布变了要重建；HNSW：多层近邻图贪心搜索，召回和速度更好，建得慢占内存，可边写边建。

</details>

<details><summary>2. HNSW 的三个参数分别影响什么？</summary>

m 每个点的边数，影响召回和内存；ef_construction 建索引时的候选数，影响图质量和建索引时间；ef_search 查询时的候选数，查询时调节速度和召回。

</details>

<details><summary>3. 向量检索加租户过滤有什么坑？</summary>

HNSW 先找 ef_search 个候选再过滤，小租户可能过滤后结果不够；用 pgvector 0.8 的 iterative_scan、按租户分区或部分索引，小租户直接暴力扫描。

</details>

## 动手任务

在今天代码上做两组实验并画成表：① IVFFlat 固定 probes=2，把 lists 改成 10 / 30 / 100，记录召回和平均扫描数；② HNSW 把 M 改成 4 / 8 / 16（ef_search 固定 40），记录召回和平均计算次数。最后写两句话：如果你的知识库有 50 万条、每天新增 1 万条，你选哪种索引、参数从多少开始调。交付：代码 + 两张表 + 结论。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我用 numpy 模拟了 IVFFlat 和简化版 HNSW，下面是我的实验表（粘贴）。请你扮演数据库方向的面试官：先让我解释为什么 probes 和 ef_search 能用速度换召回；再给我一个场景"一个 SaaS 有 500 个租户共用一张 chunks 表，某小租户总是搜不到东西"，让我排查原因。一次只问一个问题，等我回答后追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 79 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day078](../Day078/README.md) ｜ [总目录](../INDEX.md) ｜ [Day080 →](../Day080/README.md)
