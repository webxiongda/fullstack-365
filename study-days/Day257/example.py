# 多租户 RAG 的关键：检索前先按 tenant_id + 权限过滤（pre-filter），缓存 key 也要带租户
import json
import math
import sqlite3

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


def cos(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))


def rank(rows: list[tuple], q: list[float], k: int) -> list[tuple]:
    scored = [(round(cos(json.loads(vec), q), 3), tenant, acl, title) for tenant, acl, title, vec in rows]
    return sorted(scored, key=lambda x: (-x[0], x[3]))[:k]


def post_filter(q: list[float], tenant: str, groups: set[str], k: int = 3) -> list[str]:
    # 错误做法：先在全库取 top-k，再过滤租户（真实的 ANN 索引就是这样先召回再过滤）
    hits = rank(db.execute("SELECT tenant, acl, title, vec FROM chunks").fetchall(), q, k)
    return [title for _, t, acl, title in hits if t == tenant and acl in groups]


def pre_filter(q: list[float], tenant: str, groups: set[str], k: int = 3) -> list[str]:
    # 正确做法：WHERE 条件先把范围缩到本租户、本人有权限的块，再算相似度
    marks = ",".join("?" * len(groups))
    rows = db.execute(f"SELECT tenant, acl, title, vec FROM chunks WHERE tenant = ? AND acl IN ({marks})",
                      (tenant, *sorted(groups))).fetchall()
    return [f"{title}({score})" for score, _, _, title in rank(rows, q, k)]


query = [0.95, 0.20, 0.0]                      # "报销怎么走流程"
sales = {"all", "sales"}                        # Acme 销售部员工能看的范围
print("后过滤 top3 :", post_filter(query, "acme", sales))
print("先过滤 top3 :", pre_filter(query, "acme", sales))
print("财务部同学  :", pre_filter(query, "acme", {"all", "finance"}))

cache: dict[tuple, str] = {}


def cached_answer(tenant: str, acl_ver: int, question: str, answer: str) -> str:
    key = (tenant, acl_ver, question)           # 只用 question 做 key，会把别家的答案返回给你
    return cache.setdefault(key, answer)


cached_answer("globex", 1, "报销怎么走流程", "按 Globex 流程提交")
print("Acme 命中缓存:", cached_answer("acme", 1, "报销怎么走流程", "按 Acme 流程 v2 提交"))
