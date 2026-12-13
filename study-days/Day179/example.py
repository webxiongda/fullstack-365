# Memory 与 RAG 结合的高频点：混合检索 + RRF 融合、记忆按 key 更新解决冲突、按预算拼上下文、用户删除记忆
import math

DOCS = {
    "d1": "退款规则：未发货订单可全额退款",
    "d2": "发票规则：订单完成后 30 天内可开发票",
    "d3": "退货流程：已发货订单需先寄回商品",
    "d4": "会员规则：年费会员享受免运费",
}
# 假 Embedding：手写的 3 维向量，维度大致代表 [退款退货, 发票, 会员]
VEC = {"d1": [0.9, 0.1, 0.0], "d2": [0.1, 0.9, 0.1], "d3": [0.8, 0.0, 0.2], "d4": [0.0, 0.1, 0.9]}


def cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))


def keyword_rank(query: str) -> list[str]:  # 关键词检索：命中的二字词越多越靠前（BM25 的极简版）
    grams = {query[i:i + 2] for i in range(len(query) - 1)}
    score = {d: sum(g in t for g in grams) for d, t in DOCS.items()}
    return [d for d in sorted(score, key=lambda d: (-score[d], d)) if score[d] > 0]


def vector_rank(qvec: list[float]) -> list[str]:
    return sorted(DOCS, key=lambda d: (-cosine(qvec, VEC[d]), d))[:3]


def rrf(*ranks: list[str], k: int = 60) -> list[tuple[str, float]]:  # 只看名次不看分数，两路分数量纲不同也能合
    score: dict[str, float] = {}
    for rank in ranks:
        for i, d in enumerate(rank):
            score[d] = score.get(d, 0) + 1 / (k + i + 1)
    return sorted(((d, round(s, 4)) for d, s in score.items()), key=lambda x: (-x[1], x[0]))


class MemoryStore:  # 长期记忆：同一个 key 新值覆盖旧值，旧值进历史，避免"住武汉"和"住北京"同时存在
    def __init__(self) -> None:
        self.facts: dict[str, str] = {}
        self.history: list[tuple[str, str]] = []

    def upsert(self, key: str, value: str) -> None:
        if key in self.facts and self.facts[key] != value:
            self.history.append((key, self.facts[key]))
        self.facts[key] = value

    def forget(self, key: str) -> None:  # 用户说"忘掉"，事实和历史都删
        self.facts.pop(key, None)
        self.history = [h for h in self.history if h[0] != key]


def build_context(mem: MemoryStore, hits: list[tuple[str, float]], budget: int) -> str:
    parts = [f"[记忆] {k}={v}" for k, v in sorted(mem.facts.items())] + [f"[{d}] {DOCS[d]}" for d, _ in hits]
    out, used = [], 0
    for p in parts:  # 记忆优先，文档按融合名次往后排，超预算就停
        if used + len(p) > budget:
            break
        out.append(p)
        used += len(p)
    return "\n".join(out)


q = "未发货订单怎么退款"
kw, vec = keyword_rank(q), vector_rank([1.0, 0.0, 0.1])
print("关键词:", kw, "向量:", vec)
fused = rrf(kw, vec)
print("RRF:", fused)
mem = MemoryStore()
mem.upsert("城市", "北京")
mem.upsert("城市", "武汉")
mem.upsert("会员", "年费会员")
print("记忆:", mem.facts, "历史:", mem.history)
print(build_context(mem, fused, budget=60))
mem.forget("城市")
print("删除后:", mem.facts, "历史:", mem.history)
