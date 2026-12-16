# 元数据过滤与多租户知识库：先过滤再算相似度（pre-filter），对比先检索再过滤（post-filter）
import hashlib, math
from dataclasses import dataclass, field

def embed(text: str, dim: int = 32) -> list[float]:
    # 假 Embedding：字符二元组哈希到固定维度再归一化，结果确定，不调模型
    v = [0.0] * dim
    for a, b in zip(text, text[1:]):
        v[int(hashlib.md5((a + b).encode()).hexdigest(), 16) % dim] += 1
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]

def cos(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))

@dataclass
class Chunk:
    id: str
    text: str
    meta: dict = field(default_factory=dict)   # tenant_id / kb_id / dept / allow_roles / updated

DB = [
    Chunk("g1", "globex 报销规则：住宿每晚上限 800 元", {"tenant_id": "globex", "dept": "财务", "allow_roles": ["member", "admin"]}),
    Chunk("g2", "globex 报销规则：机票必须经济舱", {"tenant_id": "globex", "dept": "财务", "allow_roles": ["member", "admin"]}),
    Chunk("g3", "globex 报销规则：餐补每天 100 元", {"tenant_id": "globex", "dept": "财务", "allow_roles": ["member", "admin"]}),
    Chunk("a1", "acme 报销规则：住宿每晚上限 500 元", {"tenant_id": "acme", "dept": "财务", "allow_roles": ["member", "admin"]}),
    Chunk("a2", "acme 高管薪酬与报销规则", {"tenant_id": "acme", "dept": "人事", "allow_roles": ["admin"]}),
    Chunk("a3", "acme 请假流程：提前一天在系统提交", {"tenant_id": "acme", "dept": "人事", "allow_roles": ["member", "admin"]}),
]
VECS = {c.id: embed(c.text) for c in DB}

def match(meta: dict, where: dict) -> bool:
    for k, v in where.items():
        val = meta.get(k)
        ok = v in val if isinstance(val, list) else val == v   # 列表字段按"包含"判断，类似 Postgres 的 @>
        if not ok:
            return False
    return True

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
