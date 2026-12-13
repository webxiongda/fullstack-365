# Day 257 · 设计多租户 RAG 知识库

> 第 37 周 · 系统设计（上） ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-08-27（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计一个多租户 RAG 知识库：说清租户隔离的三种级别怎么选、检索为什么必须先过滤、文档级权限怎么做、缓存和异步解析怎么带上租户

**为什么值得学**：企业客户问的第一个问题永远是"我的数据会不会被别人看到"；RAG 的数据泄露往往不是被攻破，而是检索先召回再过滤、缓存 key 没带租户这种设计疏忽，面试官很爱考

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 多租户 RAG 为什么必须先过滤再检索？
2. 多租户隔离有哪三种级别？
3. 除了检索，还有哪些地方要带租户？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 多租户 | 一套系统服务多家公司，每家叫一个租户，数据互相看不见 |
| 先过滤 pre-filter | 先按 tenant_id、权限把候选范围缩小，再在范围内算相似度 |
| 后过滤 post-filter | 先在全库取 top-k 最相似的，再把不属于你的去掉，结果可能所剩无几 |
| ACL | 访问控制列表：这个文档哪些部门 / 哪些人能看 |
| 行级安全 RLS | PostgreSQL 的功能：在数据库层自动给每条 SQL 加上"只能看自己租户"的条件 |

**结论**：多租户 RAG 的核心是**隔离要贯穿每一层**：存储（tenant_id + RLS 或独立库）、检索（**先过滤再算相似度**）、文档权限（ACL 跟着切片走）、缓存（key 带租户和权限版本）、异步任务和日志（都带 tenant_id）。今天代码里后过滤给 Acme 返回了空列表，而只用问题做缓存 key 就会把别家的答案返回给你。

**1. 需求澄清**

- 多少租户、每个租户多少文档？长尾分布：大部分租户几百份，头部几个租户几十万份。
- 隔离要求：普通 SaaS 共享存储就行，还是有金融、政企客户要求物理隔离、私有化？
- 文档级权限：同一个租户内，HR 的文档销售能不能搜到？权限变更后多久生效？
- 文档格式和更新频率：PDF、Word、网页；每天新增多少；删除后要多快在检索里消失。

**2. 容量估算**：1000 个租户，平均 2000 份文档、每份切 50 块，共 1 亿块。向量 1024 维 float32 = 4KB，1 亿块约 **400GB 向量**，加 HNSW 索引约 1.5 倍；原文和元数据另算。检索 QPS：日活 10 万、每人 10 次问答，峰值约 35 QPS，单个向量库集群能扛；真正贵的是 Embedding 和解析：每天新增 10 万份文档 × 50 块 = 500 万次 Embedding，要异步批量处理。

**3. 隔离级别怎么选**

| 方案 | 做法 | 优点 | 缺点 | 适合 |
| --- | --- | --- | --- | --- |
| 共享表 | 所有租户一张表，tenant_id 列 + RLS | 成本最低，运维简单 | 一条 SQL 漏条件就泄露；大租户拖慢小租户 | 中小租户（默认） |
| 独立 schema / 集合 | 每个租户一个 schema 或向量集合 | 隔离更清楚，可单独删除和迁移 | 租户多了元数据和连接管理麻烦 | 大租户 |
| 独立库 / 私有化 | 每个租户单独部署 | 物理隔离，满足合规 | 成本高，升级要逐个做 | 金融、政企 |

面试里推荐答**"混合"**：默认共享表，大客户或有合规要求的升级到独立集合或独立部署，路由层根据租户配置决定去哪查。

**4. 数据模型**

```
documents(id, tenant_id, title, acl text[], status, version, deleted_at)
chunks(id, tenant_id, doc_id, acl text[], content, embedding vector(1024))
-- pgvector 先过滤的写法（以 pgvector 0.8 的迭代扫描为准）
SET hnsw.iterative_scan = relaxed_order;
SELECT id, content FROM chunks
WHERE tenant_id = :tenant AND acl && :user_groups
ORDER BY embedding <=> :q LIMIT 5;
ALTER TABLE chunks ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON chunks
  USING (tenant_id = current_setting('app.tenant_id'));
```

ACL 要**冗余到每个切片上**，检索时直接过滤，不要检索完再回查文档表；文档权限变了要同步更新它的所有切片。

**5. 关键流程**

1. **上传**：文件进对象存储（路径带 tenant_id）→ 写 documents（status=parsing）→ 发异步任务。
2. **解析和 Embedding**：Worker 解析、切片、批量 Embedding，写 chunks；任务消息里带 tenant_id，Worker 设置数据库会话的 `app.tenant_id`，RLS 兜底。
3. **检索**：从 JWT 拿租户和用户组 → 先过滤后检索（向量 + BM25 混合，第 12 周）→ Rerank → 带引用生成。
4. **删除**：软删文档并立刻在检索条件里排除，后台异步物理删除切片和向量。

**为什么后过滤会出事**：今天的代码里 Globex 有 4 篇和"报销"极其相似的文档，全库 top-3 全是 Globex 的，过滤掉后 Acme 得到 **空列表**；改成先过滤，Acme 拿到"报销流程 v2"和"发票要求"。真实的 HNSW 索引也有同样的问题：带 WHERE 条件时，索引先找出 ef_search 个近邻再过滤，选择性高的租户可能一条都剩不下，所以要开迭代扫描、提高 ef_search，或者大租户用独立分区 / 集合。同一份代码里，销售看不到"差旅报销标准"（只给财务），财务能看到，这就是 ACL 跟着切片走。

**6. 扩展与故障**

- **缓存**：语义缓存的 key 必须是 (tenant_id, 权限版本, 问题)。今天代码只要去掉 key 里的 tenant，Acme 就会拿到"按 Globex 流程提交"。
- **大租户拖慢小租户**：按租户分区，大租户独立集合；解析队列按租户公平调度（第 255 天）。
- **Embedding 模型升级**：新旧向量不能混算，按租户逐个重建索引，双写期间检索走旧索引。
- **Prompt 注入**：文档内容是数据不是指令，检索结果放进固定分隔符里，并做间接注入检测（第 29 周）。

**7. 面试官追问**

- "RLS 会影响性能吗？"→ 本质就是多一个 WHERE，tenant_id 建在复合索引最前面影响很小；它的价值是**代码漏写条件时兜底**。
- "用户被移出部门，多久看不到 HR 文档？"→ 权限在检索时实时读用户组，切片 ACL 变更走异步任务但要有 SLA；缓存靠权限版本号失效。
- "向量库选 pgvector 还是 Milvus？"→ 几千万块以内、需要和业务数据一起做事务和权限过滤，用 pgvector；上亿规模、检索 QPS 很高再考虑专用向量库。

**面试这样答：**多租户 RAG 我会让隔离贯穿每一层：默认共享表加 tenant_id 和行级安全，大客户或合规客户升级到独立集合或独立部署；检索时必须先按租户和用户组过滤再算相似度，因为后过滤在全库取 top-k，小租户可能一条都剩不下，pgvector 要开迭代扫描；文档 ACL 冗余到每个切片上；上传、解析、Embedding 的异步任务都带 tenant_id，数据库会话设置租户让 RLS 兜底；语义缓存的 key 带租户和权限版本，避免把别家的答案返回出去。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day257_tenant_rag.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 257        # 打开这一天
node study-days/day.js 257 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day257_tenant_rag.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 22 | `def cos()` |
| 27 | `def rank()` |
| 32 | `def post_filter()` |
| 38 | `def pre_filter()` |
| 55 | `def cached_answer()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 多租户 RAG 的关键：检索前先按 tenant_id + 权限过滤（pre-filter），缓存 key 也要带租户
import json
import math
import sqlite3
```

#### 第 2 段 · 原文件第 6～19 行

```python
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE chunks(id INTEGER PRIMARY KEY, tenant TEXT, acl TEXT, title TEXT, vec TEXT)")
DOCS = [  # 手写的 3 维假向量，第 1 维越大越像"报销"
    ("globex", "all", "Globex 报销流程", [0.99, 0.10, 0.0]),
    ("globex", "all", "Globex 报销系统操作", [0.97, 0.15, 0.0]),
    ("globex", "all", "Globex 报销常见问题", [0.96, 0.20, 0.0]),
    ("globex", "all", "Globex 报销审批人", [0.95, 0.25, 0.0]),
    ("acme", "all", "Acme 报销流程 v2", [0.90, 0.30, 0.1]),
    ("acme", "finance", "Acme 差旅报销标准", [0.88, 0.30, 0.2]),
    ("acme", "hr", "Acme 薪资调整方案", [0.30, 0.90, 0.1]),
    ("acme", "all", "Acme 发票要求", [0.80, 0.40, 0.2]),
]
db.executemany("INSERT INTO chunks(tenant, acl, title, vec) VALUES (?, ?, ?, ?)",
               [(t, a, title, json.dumps(v)) for t, a, title, v in DOCS])
```

#### 第 3 段 · 原文件第 22～24 行

```python
def cos(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))
```

#### 第 4 段 · 原文件第 27～29 行

```python
def rank(rows: list[tuple], q: list[float], k: int) -> list[tuple]:
    scored = [(round(cos(json.loads(vec), q), 3), tenant, acl, title) for tenant, acl, title, vec in rows]
    return sorted(scored, key=lambda x: (-x[0], x[3]))[:k]
```

#### 第 5 段 · 原文件第 32～35 行

```python
def post_filter(q: list[float], tenant: str, groups: set[str], k: int = 3) -> list[str]:
    # 错误做法：先在全库取 top-k，再过滤租户（真实的 ANN 索引就是这样先召回再过滤）
    hits = rank(db.execute("SELECT tenant, acl, title, vec FROM chunks").fetchall(), q, k)
    return [title for _, t, acl, title in hits if t == tenant and acl in groups]
```

#### 第 6 段 · 原文件第 38～43 行

```python
def pre_filter(q: list[float], tenant: str, groups: set[str], k: int = 3) -> list[str]:
    # 正确做法：WHERE 条件先把范围缩到本租户、本人有权限的块，再算相似度
    marks = ",".join("?" * len(groups))
    rows = db.execute(f"SELECT tenant, acl, title, vec FROM chunks WHERE tenant = ? AND acl IN ({marks})",
                      (tenant, *sorted(groups))).fetchall()
    return [f"{title}({score})" for score, _, _, title in rank(rows, q, k)]
```

#### 第 7 段 · 原文件第 46～50 行

```python
query = [0.95, 0.20, 0.0]                      # "报销怎么走流程"
sales = {"all", "sales"}                        # Acme 销售部员工能看的范围
print("后过滤 top3 :", post_filter(query, "acme", sales))
print("先过滤 top3 :", pre_filter(query, "acme", sales))
print("财务部同学  :", pre_filter(query, "acme", {"all", "finance"}))
```

#### 第 8 段 · 原文件第 52 行

```python
cache: dict[tuple, str] = {}
```

#### 第 9 段 · 原文件第 55～57 行

```python
def cached_answer(tenant: str, acl_ver: int, question: str, answer: str) -> str:
    key = (tenant, acl_ver, question)           # 只用 question 做 key，会把别家的答案返回给你
    return cache.setdefault(key, answer)
```

#### 第 10 段 · 原文件第 60～61 行

```python
cached_answer("globex", 1, "报销怎么走流程", "按 Globex 流程提交")
print("Acme 命中缓存:", cached_answer("acme", 1, "报销怎么走流程", "按 Acme 流程 v2 提交"))
```

### 参考输出（你的程序最后应该打印出这些）

```text
后过滤 top3 : []
先过滤 top3 : ['Acme 报销流程 v2(0.988)', 'Acme 发票要求(0.944)']
财务部同学  : ['Acme 报销流程 v2(0.988)', 'Acme 差旅报销标准(0.97)', 'Acme 发票要求(0.944)']
Acme 命中缓存: 按 Acme 流程 v2 提交
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，post_filter 给 Acme 销售返回什么？

- A. ['Acme 报销流程 v2']
- B. []
- C. ['Globex 报销流程']

<details><summary>答案与解析</summary>

**正确答案：B**。全库 top-3 全是 Globex 的文档，过滤掉不属于 Acme 的之后什么都不剩。

</details>

### 2. 先作答

# pre_filter 给财务部同学返回几条结果？

- A. 2 条
- B. 3 条
- C. 4 条

<details><summary>答案与解析</summary>

**正确答案：B**。财务部的权限是 all + finance，能看到报销流程 v2、差旅报销标准、发票要求 3 条；薪资调整是 hr 的，看不到。

</details>

### 3. 先作答

# 如果把 cached_answer 的 key 改成只有 question，最后一行打印什么？

- A. Acme 命中缓存: 按 Acme 流程 v2 提交
- B. Acme 命中缓存: 按 Globex 流程提交
- C. 抛出 KeyError

<details><summary>答案与解析</summary>

**正确答案：B**。setdefault 发现 key 已存在，返回 Globex 存进去的答案，这就是缓存造成的跨租户泄露。

</details>

### 4. 先作答

银行客户要求"数据不能和其他客户放在同一个数据库"，应该用哪种隔离？

- A. 共享表 + tenant_id
- B. 共享表 + RLS
- C. 独立库或私有化部署

<details><summary>答案与解析</summary>

**正确答案：C**。合规要求物理隔离时，共享表方案无论加多少条件都不满足要求。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 多租户 RAG 为什么必须先过滤再检索？</summary>

后过滤是在全库取 top-k 再去掉别人的，小租户可能一条不剩，还容易出错泄露；先按 tenant_id 和 ACL 缩小范围再算相似度，pgvector 要配合迭代扫描或分区。

</details>

<details><summary>2. 多租户隔离有哪三种级别？</summary>

共享表 + tenant_id + RLS（默认，成本低）、独立 schema / 集合（大租户）、独立库或私有化（合规客户）；面试推荐混合方案，由路由层按租户配置决定。

</details>

<details><summary>3. 除了检索，还有哪些地方要带租户？</summary>

对象存储路径、异步任务消息、数据库会话（RLS）、语义缓存 key（再加权限版本）、日志和 Trace、配额和限流。

</details>

## 动手任务

1. 给今天的代码加一个"大租户独立表"：如果租户在 `BIG_TENANTS` 里，就去 `chunks_` 表查，否则查共享表，打印两种租户各自的检索结果。
2. 给 cached_answer 加上"权限版本"：模拟销售被加进 finance 组后 acl_ver 从 1 变成 2，证明旧缓存不再命中。
3. 写一段 PostgreSQL RLS 的建表和策略 SQL（参考上面的 pre），说明应用层怎么设置 `app.tenant_id`。

交付：修改后的代码输出、RLS SQL。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在练系统设计题"设计一个多租户 RAG 知识库"，下面是我的隔离方案、数据模型和检索流程（粘贴）。请你扮演一个很在意数据安全的面试官，逐层找我的泄露风险：存储、检索过滤、文档权限、缓存、异步任务、日志、Prompt 注入。每次只问一个"这里会不会泄露"的问题，让我说出防护手段；最后列出我没想到的风险点，不要直接给修改后的方案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 257 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day256](../Day256/README.md) ｜ [总目录](../INDEX.md) ｜ [Day258 →](../Day258/README.md)
