# Day 083 · 项目 M12：向量检索服务

> 第 12 周 · Embedding 与向量检索 ｜ 阶段 P2 · LLM 应用 × AI 全栈成型
> 日期：2027-03-06（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M12：给 YokeAgent 做向量检索服务：文档向量化入库，建 HNSW 索引，实现关键词 + 向量的混合检索

**为什么值得学**：这是下周知识库 RAG 的地基；能拿出"同一个问题三种检索的 top 5 对比"，面试时就能用数据说明为什么要做混合检索

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M12 检索服务的链路？
2. 怎么证明混合检索比单一检索好？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M12：向量检索服务**。技术栈：PostgreSQL + pgvector + 全文检索 + RRF。下面 7 步按顺序做，每步都能单独提交一次。

**第 1 步：起带 pgvector 的数据库（15 分钟）**：docker compose 里把镜像换成 `pgvector/pgvector:pg17`（已经装好扩展），Alembic 迁移里执行 `CREATE EXTENSION IF NOT EXISTS vector`。**坑**：扩展要在每个数据库里各执行一次，测试库也要。

**第 2 步：建表（25 分钟）**

```
CREATE TABLE kb_chunks (
  id BIGSERIAL PRIMARY KEY, tenant_id TEXT NOT NULL, kb_id BIGINT NOT NULL, doc_id BIGINT NOT NULL,
  seq INT NOT NULL, content TEXT NOT NULL, embedding vector(1024) NOT NULL, embedding_model TEXT NOT NULL,
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('simple', content)) STORED);
CREATE INDEX ON kb_chunks USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX ON kb_chunks USING gin (tsv);
CREATE INDEX ON kb_chunks (tenant_id, kb_id);
```

SQLAlchemy 里用 `pgvector.sqlalchemy.Vector(1024)` 列类型。维度以你选的 Embedding 模型为准，表里记录 `embedding_model`，换模型时能找出要重算的行。中文全文检索建议装 zhparser，装不了就先用 `simple` 配置加 pg_trgm 兜底。

**第 3 步：向量化入库（30 分钟）**：写 `ingest(tenant_id, kb_id, doc_id, chunks: list[str])`：Embedding 调用走 M11 网关，**批量**调用（一次 32～64 条），归一化后写库。开发时用假 Embedding（下面代码里的同义词概念 + 字符哈希），保证测试不依赖外部服务。

**第 4 步：两路召回（30 分钟）**

- 向量：`WHERE tenant_id = $1 AND kb_id = $2 ORDER BY embedding  $3 LIMIT 20`，会话里设 `hnsw.ef_search = 100` 和 `hnsw.iterative_scan = relaxed_order`。
- 关键词：`tsv @@ websearch_to_tsquery(...)` 加同样的租户条件，按 `ts_rank_cd` 取 20 条。
- 两路用 `asyncio.gather` 并发执行（每路用自己的数据库会话，第 39 天说过会话不能跨协程共享）。

**第 5 步：RRF 融合（20 分钟）**：照第 81 天的写法，k=60，返回结果带上每条来自哪一路、各自第几名，方便调试。

**第 6 步：对比报告（30 分钟）**：验收要求"同一个问题能对比三种检索的 top 5"。做一个调试接口 `GET /kb/{kb_id}/search/compare?q=...`，返回 `{vector: [...], keyword: [...], hybrid: [...]}`；准备 5 个问题（包括错误码类、换说法类、普通问题），把结果贴进 README。下面代码的输出就是这份报告的雏形：

- "ERR-4031 报错"：向量第一名是泛泛的"常见报错排查"，关键词精确命中 ERR-4031，混合后精确答案排第一。
- "钱多久能退回来"：关键词一条都没有，向量靠同义概念找到退款文档，混合结果保留了向量的发现。
- globex 租户只能查到自己的文档。

**第 7 步：测试和索引验证（30 分钟）**：① 跨租户查询不返回别家数据；② `EXPLAIN` 确认向量查询用到了 HNSW 索引（看到 `Index Scan using ..._embedding_idx`）；③ 在 1 万条假数据上，对比"建索引"和"暴力扫描"（`SET enable_indexscan = off`）的 top 10 重合率，记录 ef_search = 40 / 100 时的召回。

下面的代码用 SQLite 的 FTS5（trigram 分词）代替 PostgreSQL 全文检索、numpy 暴力扫描代替 HNSW，把"入库 → 两路召回 → RRF → 对比"的闭环先跑通，再换成上面的 pgvector 实现。

**常见坑汇总**：索引的 ops 和查询运算符不一致导致没走索引；忘了 LIMIT 导致不走索引；向量没归一化却用了点积；两路召回的过滤条件不一致；Embedding 一条一条调用，入库慢几十倍；中文用 `simple` 配置整句变成一个词，关键词召回全空。

**面试这样答：**纯向量检索对专有名词和编号不敏感，所以我在 pgvector 里同时存向量和 tsvector：向量走 HNSW 索引，关键词走 GIN 倒排索引，两路都带租户和知识库过滤，各取 20 条并发召回，再用 RRF 按名次融合，避免两种分数量纲不同。我做了一个对比接口，同一个问题能看到三种检索的 top 5：错误码类问题靠关键词，换说法的问题靠向量，混合检索两类都能找到；并用 EXPLAIN 确认走了索引，用暴力扫描对比测了不同 ef_search 的召回。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day83_m12_hybrid.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 83        # 打开这一天
node study-days/day.js 83 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with numpy==2.5.5 python day83_m12_hybrid.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `def embed()` |
| 33 | `def vector_search()` |
| 41 | `def keyword_search()` |
| 52 | `def rrf()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# M12 最小闭环：切片入库 → 向量召回 + 全文召回（SQLite FTS5 代替 PG 全文检索）→ RRF 融合 → 对比三种 top 5
import hashlib, sqlite3
import numpy as np
```

#### 第 2 段 · 原文件第 5～12 行

```python
CHUNKS = [  # (id, 租户, 内容)
    (1, "acme", "ERR-4031 表示 API Key 已过期，请到控制台重新生成"), (2, "acme", "退款申请通过后，1～3 个工作日原路退回"),
    (3, "acme", "订单 7 天未支付自动关闭，关闭后不能退款"), (4, "acme", "钱包余额可以提现到银行卡，手续费 0.1%"),
    (5, "acme", "API Key 只能放在服务端环境变量里"), (6, "acme", "ERR-4032 表示 API Key 权限不足"),
    (7, "acme", "常见报错排查：先看错误码，再看请求日志"), (8, "globex", "退款规则：globex 用户 24 小时内到账"),
]
CONCEPTS = {"退款": 0, "退回": 0, "退钱": 0, "钱退": 0, "到账": 1, "工作日": 1, "多久": 1,
            "报错": 2, "错误": 2, "ERR": 2, "Key": 3, "密钥": 3, "凭证": 3}  # 假模型"懂"的同义概念
```

#### 第 3 段 · 原文件第 15～22 行

```python
def embed(text: str, dim: int = 32) -> np.ndarray:
    # 假 Embedding：同义词映射到同一个概念维度（模拟语义），再加少量字符二元组哈希（模拟字面）
    v = np.zeros(dim)
    for word, c in CONCEPTS.items():
        v[c] += 3.0 * (word in text)
    for i in range(len(text) - 1):
        v[4 + int(hashlib.md5(text[i:i + 2].encode()).hexdigest(), 16) % (dim - 4)] += 0.3
    return v / (np.linalg.norm(v) or 1)
```

#### 第 4 段 · 原文件第 25～30 行

```python
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE chunks(id INTEGER PRIMARY KEY, tenant TEXT, content TEXT, embedding BLOB)")
db.execute("CREATE VIRTUAL TABLE chunks_fts USING fts5(content, content='chunks', content_rowid='id', tokenize='trigram')")
for cid, tenant, text in CHUNKS:
    db.execute("INSERT INTO chunks VALUES (?, ?, ?, ?)", (cid, tenant, text, embed(text).astype(np.float32).tobytes()))
db.execute("INSERT INTO chunks_fts(chunks_fts) VALUES ('rebuild')")  # 外部内容表：从 chunks 重建全文索引
```

#### 第 5 段 · 原文件第 33～38 行

```python
def vector_search(q: str, tenant: str, k: int = 5) -> list[int]:
    # 先按租户过滤再算相似度；pgvector 里是 WHERE tenant_id = $1 ORDER BY embedding <=> $2 LIMIT k
    rows = db.execute("SELECT id, embedding FROM chunks WHERE tenant = ?", (tenant,)).fetchall()
    qv = embed(q)
    scored = sorted(((float(np.frombuffer(e, dtype=np.float32) @ qv), i) for i, e in rows), reverse=True)
    return [i for s, i in scored[:k] if s > 0.2]
```

#### 第 6 段 · 原文件第 41～49 行

```python
def keyword_search(q: str, tenant: str, k: int = 5) -> list[int]:
    # trigram 分词：把查询切成 3 字片段用 OR 连起来；bm25() 越小越相关
    grams = {q[i:i + 3] for i in range(len(q) - 2) if " " not in q[i:i + 3]}
    if not grams:
        return []
    match = " OR ".join(f'"{g}"' for g in sorted(grams))
    sql = ("SELECT c.id FROM chunks_fts f JOIN chunks c ON c.id = f.rowid "
           "WHERE chunks_fts MATCH ? AND c.tenant = ? ORDER BY bm25(chunks_fts), c.id LIMIT ?")
    return [r[0] for r in db.execute(sql, (match, tenant, k))]
```

#### 第 7 段 · 原文件第 52～57 行

```python
def rrf(*lists: list[int], k: int = 60) -> list[int]:
    score: dict[int, float] = {}
    for ids in lists:
        for rank, i in enumerate(ids, 1):
            score[i] = score.get(i, 0) + 1 / (k + rank)
    return sorted(score, key=lambda i: (-score[i], i))[:5]
```

#### 第 8 段 · 原文件第 60～63 行

```python
for q in ["ERR-4031 报错", "钱多久能退回来", "API Key 放哪里"]:
    v, kw = vector_search(q, "acme"), keyword_search(q, "acme")
    print(f"【{q}】 向量 {v} | 关键词 {kw} | 混合 {rrf(v, kw)}")
print("globex 查退款:", rrf(vector_search("退款多久到账", "globex"), keyword_search("退款多久到账", "globex")))
```

### 参考输出（你的程序最后应该打印出这些）

```text
【ERR-4031 报错】 向量 [7, 6, 1] | 关键词 [1, 6] | 混合 [1, 6, 7]
【钱多久能退回来】 向量 [2, 3] | 关键词 [] | 混合 [2, 3]
【API Key 放哪里】 向量 [5, 6, 1] | 关键词 [5, 6, 1] | 混合 [5, 6, 1]
globex 查退款: [8]
```

## 本周项目里程碑 M12

**向量检索服务** ｜ 技术栈：pgvector

文档向量化入库，建 HNSW 索引，实现关键词 + 向量的混合检索

验收标准：

- [ ] pgvector 存向量并建 HNSW 索引
- [ ] PostgreSQL 全文检索做关键词召回
- [ ] RRF 融合两路结果
- [ ] 同一个问题能对比三种检索的 top 5

**面试讲法**：纯向量检索对专有名词和编号不敏感，所以加关键词召回，用 RRF 融合，避免两种分数量纲不同。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码
print(vector_search("ERR-4031 报错", "acme")[0], keyword_search("ERR-4031 报错", "acme")[0])
```

- A. 1 1
- B. 7 1
- C. 7 7

<details><summary>答案与解析</summary>

**正确答案：B**。向量把"常见报错排查"（7）排第一，因为它和"报错"概念最像；关键词精确命中 ERR-4031 的文档 1。混合后 1 排第一。

</details>

### 2. 看代码，猜输出

```python
# "钱多久能退回来" 关键词召回返回 []，向量召回返回 [2, 3]
print(rrf([2, 3], []))
```

- A. []
- B. [2, 3]
- C. [3, 2]

<details><summary>答案与解析</summary>

**正确答案：B**。RRF 只累加出现过的名次，一路为空时结果就是另一路的顺序。

</details>

### 3. 先作答

在 pgvector 上建了 HNSW 索引，怎么确认查询真的用到了它？

- A. 看查询变快了
- B. EXPLAIN 看执行计划里有没有 Index Scan using ...embedding 索引
- C. 看表的大小

<details><summary>答案与解析</summary>

**正确答案：B**。变快可能是缓存的原因；执行计划才是证据。还要确认 ORDER BY 用的运算符和索引的 ops 一致并带了 LIMIT。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M12 检索服务的链路？</summary>

文档切片 → 批量 Embedding（走网关）→ 写 pgvector（HNSW）+ tsvector（GIN）→ 查询时向量和关键词各取 20 条并发召回 → RRF 融合 → 返回带来源和名次的结果。

</details>

<details><summary>2. 怎么证明混合检索比单一检索好？</summary>

准备错误码类、换说法类、普通问题，对比三种检索的 top 5；错误码靠关键词、换说法靠向量，混合检索两类都能找到。

</details>

## 动手任务

按上面 7 步完成 M12，提交到 YokeAgent 仓库，README 加一节"向量检索服务"，贴上 5 个问题的三种检索对比表和 ef_search 召回数据。**验收标准**（和"项目"页一致）：① pgvector 存向量并建 HNSW 索引；② PostgreSQL 全文检索做关键词召回；③ RRF 融合两路结果；④ 同一个问题能对比三种检索的 top 5。跑一遍 `uv run pytest -q` 截图。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M12 向量检索服务：pgvector + HNSW、PostgreSQL 全文检索、RRF 混合检索，还有三种检索的对比报告（粘贴建表 SQL、检索代码和对比表）。请按大厂 Code Review 的标准列出问题和风险等级，重点看索引是否真的被用到、多租户过滤、两路召回的一致性和入库性能。只说问题和原因，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 83 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day082](../Day082/README.md) ｜ [总目录](../INDEX.md) ｜ [Day084 →](../Day084/README.md)
