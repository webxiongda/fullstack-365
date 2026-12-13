# M12 最小闭环：切片入库 → 向量召回 + 全文召回（SQLite FTS5 代替 PG 全文检索）→ RRF 融合 → 对比三种 top 5
import hashlib, sqlite3
import numpy as np

CHUNKS = [  # (id, 租户, 内容)
    (1, "acme", "ERR-4031 表示 API Key 已过期，请到控制台重新生成"), (2, "acme", "退款申请通过后，1～3 个工作日原路退回"),
    (3, "acme", "订单 7 天未支付自动关闭，关闭后不能退款"), (4, "acme", "钱包余额可以提现到银行卡，手续费 0.1%"),
    (5, "acme", "API Key 只能放在服务端环境变量里"), (6, "acme", "ERR-4032 表示 API Key 权限不足"),
    (7, "acme", "常见报错排查：先看错误码，再看请求日志"), (8, "globex", "退款规则：globex 用户 24 小时内到账"),
]
CONCEPTS = {"退款": 0, "退回": 0, "退钱": 0, "钱退": 0, "到账": 1, "工作日": 1, "多久": 1,
            "报错": 2, "错误": 2, "ERR": 2, "Key": 3, "密钥": 3, "凭证": 3}  # 假模型"懂"的同义概念


def embed(text: str, dim: int = 32) -> np.ndarray:
    # 假 Embedding：同义词映射到同一个概念维度（模拟语义），再加少量字符二元组哈希（模拟字面）
    v = np.zeros(dim)
    for word, c in CONCEPTS.items():
        v[c] += 3.0 * (word in text)
    for i in range(len(text) - 1):
        v[4 + int(hashlib.md5(text[i:i + 2].encode()).hexdigest(), 16) % (dim - 4)] += 0.3
    return v / (np.linalg.norm(v) or 1)


db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE chunks(id INTEGER PRIMARY KEY, tenant TEXT, content TEXT, embedding BLOB)")
db.execute("CREATE VIRTUAL TABLE chunks_fts USING fts5(content, content='chunks', content_rowid='id', tokenize='trigram')")
for cid, tenant, text in CHUNKS:
    db.execute("INSERT INTO chunks VALUES (?, ?, ?, ?)", (cid, tenant, text, embed(text).astype(np.float32).tobytes()))
db.execute("INSERT INTO chunks_fts(chunks_fts) VALUES ('rebuild')")  # 外部内容表：从 chunks 重建全文索引


def vector_search(q: str, tenant: str, k: int = 5) -> list[int]:
    # 先按租户过滤再算相似度；pgvector 里是 WHERE tenant_id = $1 ORDER BY embedding <=> $2 LIMIT k
    rows = db.execute("SELECT id, embedding FROM chunks WHERE tenant = ?", (tenant,)).fetchall()
    qv = embed(q)
    scored = sorted(((float(np.frombuffer(e, dtype=np.float32) @ qv), i) for i, e in rows), reverse=True)
    return [i for s, i in scored[:k] if s > 0.2]


def keyword_search(q: str, tenant: str, k: int = 5) -> list[int]:
    # trigram 分词：把查询切成 3 字片段用 OR 连起来；bm25() 越小越相关
    grams = {q[i:i + 3] for i in range(len(q) - 2) if " " not in q[i:i + 3]}
    if not grams:
        return []
    match = " OR ".join(f'"{g}"' for g in sorted(grams))
    sql = ("SELECT c.id FROM chunks_fts f JOIN chunks c ON c.id = f.rowid "
           "WHERE chunks_fts MATCH ? AND c.tenant = ? ORDER BY bm25(chunks_fts), c.id LIMIT ?")
    return [r[0] for r in db.execute(sql, (match, tenant, k))]


def rrf(*lists: list[int], k: int = 60) -> list[int]:
    score: dict[int, float] = {}
    for ids in lists:
        for rank, i in enumerate(ids, 1):
            score[i] = score.get(i, 0) + 1 / (k + rank)
    return sorted(score, key=lambda i: (-score[i], i))[:5]


for q in ["ERR-4031 报错", "钱多久能退回来", "API Key 放哪里"]:
    v, kw = vector_search(q, "acme"), keyword_search(q, "acme")
    print(f"【{q}】 向量 {v} | 关键词 {kw} | 混合 {rrf(v, kw)}")
print("globex 查退款:", rrf(vector_search("退款多久到账", "globex"), keyword_search("退款多久到账", "globex")))
