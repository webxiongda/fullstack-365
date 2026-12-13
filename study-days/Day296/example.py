# RAG 闭卷自测：余弦相似度、前置 vs 后置租户过滤、RRF 融合、Recall@k 与 MRR（手写小向量，不联网）
import math

DOCS = {  # id: (租户, 手写 3 维向量, 文本)
    "a1": ("A", [0.9, 0.1, 0.0], "退款规则：7 天无理由"),
    "a2": ("A", [0.7, 0.3, 0.1], "退款到账 1～3 个工作日"),
    "b1": ("B", [0.95, 0.05, 0.0], "B 公司退款政策"),
    "b2": ("B", [0.92, 0.08, 0.0], "B 公司退款流程"),
    "b3": ("B", [0.91, 0.09, 0.0], "B 公司退款 FAQ"),
    "a3": ("A", [0.1, 0.9, 0.2], "错误码 E1024：签名过期"),
}


def cos(u: list[float], v: list[float]) -> float:
    dot = sum(x * y for x, y in zip(u, v))
    return dot / (math.sqrt(sum(x * x for x in u)) * math.sqrt(sum(y * y for y in v)))


q = [1.0, 0.1, 0.0]                          # "怎么退款" 的假向量
ranked = sorted(DOCS, key=lambda d: -cos(q, DOCS[d][1]))
print("Q1 向量检索 top3（不分租户）:", ranked[:3])
post = [d for d in ranked[:3] if DOCS[d][0] == "A"]          # 先取 top3 再过滤
pre = [d for d in ranked if DOCS[d][0] == "A"][:3]           # 先过滤再取 top3
print("Q2 租户 A 后置过滤:", post, "← 被 B 的数据占位，结果不够")
print("   租户 A 前置过滤:", pre)

# BM25 只认字面：查"E1024"时向量排不上来，关键词一路排第一
vector_list = ["a1", "a2", "a3"]
bm25_list = ["a3", "a2"]


def rrf(lists: list[list[str]], k: int = 60) -> list[tuple[str, float]]:
    score: dict[str, float] = {}
    for lst in lists:
        for rank, doc in enumerate(lst, start=1):
            score[doc] = score.get(doc, 0.0) + 1 / (k + rank)   # 只看名次，不看原始分数
    return sorted(score.items(), key=lambda x: (-x[1], x[0]))


print("Q3 RRF 融合（k=60）:")
for doc, s in rrf([vector_list, bm25_list]):
    print(f"  {doc} {s:.5f}")

# 评测集：问题 → 应命中的片段；系统返回的排序结果
EVAL = [
    ({"a1"}, ["a1", "a2", "a3"]),
    ({"a3"}, ["a1", "a2", "a3"]),
    ({"a2", "a1"}, ["a2", "a3", "a1"]),
    ({"a4"}, ["a1", "a2", "a3"]),             # 应命中的片段没被召回
]


def recall_at_k(gold: set[str], got: list[str], k: int) -> float:
    return len(gold & set(got[:k])) / len(gold)


def rr(gold: set[str], got: list[str]) -> float:
    for i, doc in enumerate(got, start=1):
        if doc in gold:
            return 1 / i                    # 第一个正确结果的名次倒数
    return 0.0


for k in (1, 3):
    avg = sum(recall_at_k(g, r, k) for g, r in EVAL) / len(EVAL)
    print(f"Q4 Recall@{k} = {avg:.3f}")
print(f"   MRR = {sum(rr(g, r) for g, r in EVAL) / len(EVAL):.3f}")
