# 混合检索：向量 + BM25 两路召回，用 RRF 按"名次"融合，避开分数量纲不同的问题

# 查询："ERR-4031 报错怎么解决"。两路各返回 top 5（文档 id, 分数），分数来自各自的算法
vector_hits = [("d7", 0.83), ("d2", 0.81), ("d9", 0.80), ("d4", 0.78), ("d1", 0.77)]  # 余弦，挤在 0.7～0.9
bm25_hits = [("d1", 12.4), ("d3", 6.1), ("d7", 5.9), ("d8", 2.2), ("d5", 1.0)]       # BM25，没有上限

TITLES = {"d1": "ERR-4031：API Key 过期的处理办法", "d7": "常见报错排查指南", "d2": "接口报错怎么联系客服",
          "d3": "ERR-4031 与 ERR-4032 的区别", "d9": "报错日志在哪里看"}


def rrf(*rankings: list[tuple[str, float]], k: int = 60) -> list[tuple[str, float]]:
    # RRF：每一路里排第 r 名（从 1 开始）贡献 1 / (k + r)，只看名次不看分数
    fused: dict[str, float] = {}
    for hits in rankings:
        for rank, (doc, _score) in enumerate(hits, start=1):
            fused[doc] = fused.get(doc, 0.0) + 1 / (k + rank)
    return sorted(fused.items(), key=lambda x: (-x[1], x[0]))


def weighted_raw(alpha: float = 0.5) -> list[tuple[str, float]]:
    # 直接按原始分数加权：BM25 的数值大，向量那一路几乎没有发言权
    s: dict[str, float] = {}
    for d, v in vector_hits:
        s[d] = s.get(d, 0) + alpha * v
    for d, v in bm25_hits:
        s[d] = s.get(d, 0) + (1 - alpha) * v
    return sorted(s.items(), key=lambda x: (-x[1], x[0]))


def minmax(hits: list[tuple[str, float]]) -> dict[str, float]:
    lo, hi = min(v for _, v in hits), max(v for _, v in hits)
    return {d: (v - lo) / (hi - lo) for d, v in hits}


def weighted_norm(alpha: float = 0.5) -> list[tuple[str, float]]:
    # 归一化后再加权：能用，但每次查询的 min / max 都不同，一个离群高分会把别人全压扁
    s: dict[str, float] = {}
    for hits, w in [(vector_hits, alpha), (bm25_hits, 1 - alpha)]:
        for d, v in minmax(hits).items():
            s[d] = s.get(d, 0) + w * v
    return sorted(s.items(), key=lambda x: (-x[1], x[0]))


fmt = lambda res: [(d, round(v, 4)) for d, v in res[:4]]
print("原始分数加权:", fmt(weighted_raw()))
print("min-max 后加权:", fmt(weighted_norm()))
print("RRF k=60:", fmt(rrf(vector_hits, bm25_hits)))
top = rrf(vector_hits, bm25_hits)[:3]
for d, _ in top:
    print(" ", d, TITLES.get(d, "-"))
# d1 在向量里第 5、BM25 里第 1；d7 两路都靠前（第 1、第 3）
print("d1 =", round(1 / 65 + 1 / 61, 4), "| d7 =", round(1 / 61 + 1 / 63, 4))
print("k=1 时:", fmt(rrf(vector_hits, bm25_hits, k=1)))
