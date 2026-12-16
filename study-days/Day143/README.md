# Day 143 · 元数据过滤与多租户知识库

> 第 21 周 · RAG 工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-12（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用元数据过滤做多租户知识库隔离，说清先过滤再检索和先检索再过滤的区别，以及 pgvector 里怎么做

**为什么值得学**：企业知识库最怕串数据：A 公司的员工问出 B 公司的制度就是事故；YokeAgent 是多租户平台，检索层必须和第 226 天的 API 层一样做隔离

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 多租户知识库为什么要先过滤再检索？
2. pgvector HNSW 加过滤条件有什么坑，怎么解决？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 元数据 metadata | 切片附带的标签：租户、知识库、部门、文档类型、更新时间、可见角色 |
| pre-filter 前置过滤 | 先按条件圈出候选，再在候选里算相似度 |
| post-filter 后置过滤 | 先在全库取 top k，再把不满足条件的扔掉 |
| ACL 访问控制列表 | 每份文档记录"哪些角色 / 部门能看" |
| 分区 / 独立索引 | 大租户单独一张表或一个 collection，物理隔离 |

**结论**：多租户检索要**先过滤再算相似度**，并且租户条件**只能来自 token，不能来自请求参数**。后置过滤有两个问题：一是结果条数不够（top 3 被别家占了 2 个位置，过滤后只剩 1 条），二是一旦忘了过滤就直接串数据。

**1. 看今天代码的输出**

- 全库相似度 top 3 是 `a1、g3、a2`：g3 是 globex 的，a2 是 admin 才能看的。
- post-filter 过滤后只剩 `['a1']`，用户本来能看到的 a3 根本没进 top 3。
- pre-filter 先圈出 acme + member 可见的 a1、a3，再排序，结果是 `['a1', 'a3']`。
- 没有租户上下文直接抛错。**宁可报错，也不能默认查全库**。

**2. 过滤条件分两类**

| 类型 | 例子 | 谁来决定 |
| --- | --- | --- |
| 安全过滤（必加） | tenant_id、可见角色、部门 ACL | 服务端从 JWT 取，用户改不了 |
| 业务过滤（可选） | 知识库 id、文档类型、更新时间晚于某天、语言 | 前端筛选项，或者让 LLM 从问题里抽取（self-query） |

两类在代码里要分开：安全条件写死在检索函数内部（今天代码的 `must`），业务条件作为参数合并进去，**业务条件不能覆盖安全条件**。

**3. pgvector 里怎么写**

```
SELECT id, content, embedding <=> :qvec AS dist
FROM chunks
WHERE tenant_id = :tid                       -- 来自 JWT
  AND kb_id = ANY(:kb_ids)
  AND allow_roles @> ARRAY[:role]::text[]    -- 数组包含
ORDER BY embedding <=> :qvec
LIMIT 5;

CREATE INDEX ON chunks (tenant_id, kb_id);   -- 先用 B-tree 缩小范围
SET hnsw.iterative_scan = relaxed_order;      -- pgvector 0.8+：过滤后不够数会继续往下扫
```

这里有个坑：HNSW 索引扫描先按向量取出 `ef_search`（默认 40）个候选，再应用 WHERE。过滤条件很严格时（比如某个小租户只有 50 条数据），候选里可能一条都不满足，**结果变少甚至为空**，本质上就是后置过滤的问题。解决办法：pgvector 0.8 起打开 `iterative_scan`；或者调大 `hnsw.ef_search`；或者给大租户建**分区表 / 部分索引**；小租户数据少，直接走精确扫描也很快。

**4. 多租户隔离的三种粒度**

| 方案 | 隔离强度 | 成本 | 适合 |
| --- | --- | --- | --- |
| 共享表 + tenant_id 过滤 | 逻辑隔离 | 最低 | 中小租户，YokeAgent 默认 |
| 按租户分区 / 独立 collection | 中 | 中 | 数据量大的租户，检索性能更稳 |
| 独立数据库 / 独立部署 | 物理隔离 | 最高 | 金融、政府客户合同要求 |

共享表方案再加一层 PostgreSQL **RLS（行级安全）**兜底（第 226 天讲过）：即使代码漏写了 tenant_id 条件，数据库也只返回当前租户的数据。

**5. 容易漏的地方**

- **缓存**：语义缓存的 key 必须带 tenant_id，否则 A 公司问过的答案会被 B 公司命中（第 19 周的语义缓存）。
- **BM25 / 全文检索**那一路也要加同样的过滤，不要只记得向量那一路。
- **删除和权限变更**：文档删了或可见范围改了，切片的元数据要同步更新，不然还能被检索到。
- **Rerank 和日志**：日志里会打印检索到的片段，日志平台的权限也要控制。

**在 YokeAgent 里**：`KnowledgeRepo` 和第 230 天的 `AgentRepo` 一样，依赖注入时绑定 token 里的 tenant_id 和 role，检索函数内部强制加安全过滤，路由层拿不到"查全库"的入口。

**面试这样答：**多租户 RAG 我在检索层做强制隔离：tenant_id 和角色只从 JWT 取，检索函数内部写死安全过滤，业务筛选作为额外条件合并且不能覆盖它。用先过滤再算相似度，避免后置过滤导致结果不足或串数据。pgvector 的 HNSW 是先取候选再过滤，过滤严格时结果会变少，我会打开 0.8 版本的 iterative_scan 或调大 ef_search，大租户单独分区。另外语义缓存 key、BM25 那一路、日志都要带租户，数据库再用 RLS 兜底。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day87_metadata_filter.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 143        # 打开这一天
node study-days/day.js 143 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day87_metadata_filter.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `def embed()` |
| 13 | `def cos()` |
| 17 | `class Chunk` |
| 32 | `def match()` |
| 40 | `def search()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 元数据过滤与多租户知识库：先过滤再算相似度（pre-filter），对比先检索再过滤（post-filter）
import hashlib, math
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 5～11 行

```python
def embed(text: str, dim: int = 32) -> list[float]:
    # 假 Embedding：字符二元组哈希到固定维度再归一化，结果确定，不调模型
    v = [0.0] * dim
    for a, b in zip(text, text[1:]):
        v[int(hashlib.md5((a + b).encode()).hexdigest(), 16) % dim] += 1
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]
```

#### 第 3 段 · 原文件第 13～14 行

```python
def cos(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))
```

#### 第 4 段 · 原文件第 16～20 行

```python
@dataclass
class Chunk:
    id: str
    text: str
    meta: dict = field(default_factory=dict)   # tenant_id / kb_id / dept / allow_roles / updated
```

#### 第 5 段 · 原文件第 22～30 行

```python
DB = [
    Chunk("g1", "globex 报销规则：住宿每晚上限 800 元", {"tenant_id": "globex", "dept": "财务", "allow_roles": ["member", "admin"]}),
    Chunk("g2", "globex 报销规则：机票必须经济舱", {"tenant_id": "globex", "dept": "财务", "allow_roles": ["member", "admin"]}),
    Chunk("g3", "globex 报销规则：餐补每天 100 元", {"tenant_id": "globex", "dept": "财务", "allow_roles": ["member", "admin"]}),
    Chunk("a1", "acme 报销规则：住宿每晚上限 500 元", {"tenant_id": "acme", "dept": "财务", "allow_roles": ["member", "admin"]}),
    Chunk("a2", "acme 高管薪酬与报销规则", {"tenant_id": "acme", "dept": "人事", "allow_roles": ["admin"]}),
    Chunk("a3", "acme 请假流程：提前一天在系统提交", {"tenant_id": "acme", "dept": "人事", "allow_roles": ["member", "admin"]}),
]
VECS = {c.id: embed(c.text) for c in DB}
```

#### 第 6 段 · 原文件第 32～38 行

```python
def match(meta: dict, where: dict) -> bool:
    for k, v in where.items():
        val = meta.get(k)
        ok = v in val if isinstance(val, list) else val == v   # 列表字段按"包含"判断，类似 Postgres 的 @>
        if not ok:
            return False
    return True
```

#### 第 7 段 · 原文件第 40～49 行

```python
def search(query: str, user: dict, k: int = 3, where: dict | None = None, pre: bool = True) -> list[str]:
    if not user.get("tid"):
        raise PermissionError("没有租户上下文，拒绝检索")      # 宁可报错也不能查全库
    must = {"tenant_id": user["tid"], "allow_roles": user["role"], **(where or {})}
    q = embed(query)
    if pre:   # 先过滤再排序：结果一定是 k 条（只要候选够）
        pool = [c for c in DB if match(c.meta, must)]
        return [c.id for c in sorted(pool, key=lambda c: -cos(q, VECS[c.id]))[:k]]
    top = sorted(DB, key=lambda c: -cos(q, VECS[c.id]))[:k]    # 先取全库 top k 再过滤：被别家占了位置
    return [c.id for c in top if match(c.meta, must)]
```

#### 第 8 段 · 原文件第 51～60 行

```python
alice = {"tid": "acme", "role": "member"}
print("全库相似度 top3:", [c.id for c in sorted(DB, key=lambda c: -cos(embed("报销规则 住宿"), VECS[c.id]))[:3]])
print("post-filter:", search("报销规则 住宿", alice, pre=False))
print("pre-filter :", search("报销规则 住宿", alice))
print("加 dept=人事:", search("报销规则", alice, where={"dept": "人事"}))
print("admin 查人事:", search("报销规则", {"tid": "acme", "role": "admin"}, where={"dept": "人事"}))
try:
    search("报销规则", {"role": "member"})
except PermissionError as e:
    print("无租户:", e)
```

### 参考输出（你的程序最后应该打印出这些）

```text
全库相似度 top3: ['a1', 'g3', 'a2']
post-filter: ['a1']
pre-filter : ['a1', 'a3']
加 dept=人事: ['a3']
admin 查人事: ['a2', 'a3']
无租户: 没有租户上下文，拒绝检索
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码：alice 属于 acme，role=member
print(search("报销规则 住宿", alice, pre=False))
```

- A. ['a1', 'a3']
- B. ['a1']
- C. ['a1', 'g3', 'a2']

<details><summary>答案与解析</summary>

**正确答案：B**。全库 top 3 是 a1、g3、a2，过滤掉 globex 的 g3 和 admin 才能看的 a2，只剩 a1。这就是后置过滤结果不够数的问题。

</details>

### 2. 先作答

检索接口的 tenant_id 应该从哪里来？

- A. 请求体里的 tenant_id 字段
- B. URL 查询参数
- C. 服务端校验过的 JWT

<details><summary>答案与解析</summary>

**正确答案：C**。请求参数用户可以随便改，只有签过名的 token 里的租户才可信。

</details>

### 3. 先作答

pgvector 用 HNSW 索引 + WHERE tenant_id = 'small'，这个租户只有 30 条数据，常见现象是？

- A. 一定返回 LIMIT 条
- B. 可能返回很少甚至 0 条，因为先取候选再过滤
- C. 直接报错

<details><summary>答案与解析</summary>

**正确答案：B**。HNSW 先按向量取 ef_search 个候选再过滤，小租户的数据可能根本不在候选里；用 iterative_scan、调大 ef_search 或分区解决。

</details>

### 4. 先作答

语义缓存的 key 只用了问题的向量，没带 tenant_id，会出什么事？

- A. 没影响，问题一样答案就一样
- B. A 公司的答案可能被 B 公司命中，串数据
- C. 缓存命中率下降

<details><summary>答案与解析</summary>

**正确答案：B**。不同租户的制度不同，同样的问题答案也不同，缓存层同样要做租户隔离。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 多租户知识库为什么要先过滤再检索？</summary>

后置过滤会让 top k 被别家数据占位导致结果不足，而且一旦漏写过滤就直接串数据；前置过滤保证候选全是有权限的数据。

</details>

<details><summary>2. pgvector HNSW 加过滤条件有什么坑，怎么解决？</summary>

HNSW 先取 ef_search 个候选再过滤，条件严格时结果变少；开 0.8 版本的 iterative_scan、调大 ef_search、按租户分区或部分索引。

</details>

## 动手任务

在今天的代码上：① 给每个 Chunk 加 `updated`（如 `"2026-12-01"`），实现业务过滤 `where={"updated_after": "2026-11-01"}`；② 写一个测试：用户传 `where={"tenant_id": "globex"}` 时，结果里**仍然只有 acme 的数据**（安全条件不能被覆盖，提示：调整 `must` 的合并顺序）。交付：代码 + 输出，输出能证明第 ② 点。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了多租户知识库的元数据过滤，写了 pre-filter 和 post-filter 的对比（粘贴代码）。请你扮演安全审计员，找出我这段检索代码里可能导致越权或串数据的地方，每次只指出一个问题并让我自己说怎么修，等我回答后再给下一个，不要直接给修复代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 143 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day142](../Day142/README.md) ｜ [总目录](../INDEX.md) ｜ [Day144 →](../Day144/README.md)
