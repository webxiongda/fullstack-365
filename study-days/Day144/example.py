# 查询改写（指代消解 + 多查询扩展）+ 多路召回（BM25 + 向量）+ RRF 融合
import hashlib, json, math
from collections import Counter

DOCS = {
    "d1": "YokePro 会员退款政策：购买后 30 天内可全额退款",
    "d2": "普通版退款政策：购买后 7 天内可无理由退款",
    "d3": "YokePro 会员价格：每月 99 元，年付 899 元",
    "d4": "退款到账时间：原路退回，3 到 5 个工作日到账",
    "d5": "发票开具：在订单页申请电子发票",
}

def grams(t: str) -> list[str]:
    t = t.lower().replace(" ", "")
    return [t[i:i + 2] for i in range(len(t) - 1)]   # 中文按字二元组切词，演示够用；生产用 jieba / 分词器

class BM25:
    def __init__(self, docs: dict[str, str], k1: float = 1.5, b: float = 0.75):
        self.tf = {d: Counter(grams(t)) for d, t in docs.items()}
        self.avg = sum(sum(c.values()) for c in self.tf.values()) / len(docs)
        df = Counter(g for c in self.tf.values() for g in c)
        self.idf = {g: math.log(1 + (len(docs) - n + 0.5) / (n + 0.5)) for g, n in df.items()}
        self.k1, self.b = k1, b
    def search(self, q: str, k: int = 3) -> list[str]:
        def score(d: str) -> float:
            c, L = self.tf[d], sum(self.tf[d].values())
            return sum(self.idf.get(g, 0) * c[g] * (self.k1 + 1) / (c[g] + self.k1 * (1 - self.b + self.b * L / self.avg)) for g in grams(q))
        return sorted((d for d in self.tf if score(d) > 0), key=lambda d: (-score(d), d))[:k]

def embed(t: str, dim: int = 64) -> list[float]:
    v = [0.0] * dim
    for g in grams(t):
        v[int(hashlib.md5(g.encode()).hexdigest(), 16) % dim] += 1
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]

def vector_search(q: str, k: int = 3) -> list[str]:
    qv = embed(q)
    sim = {d: sum(a * b for a, b in zip(qv, embed(t))) for d, t in DOCS.items()}
    return sorted(sim, key=lambda d: (-sim[d], d))[:k]

def fake_llm_rewrite(history: list[str], question: str) -> str:
    # 假模型：真实项目里是一次 LLM 调用，要求返回 JSON；这里按脚本返回固定结果
    return json.dumps({"standalone": "YokePro 会员能退款吗，退款多久到账",
                       "queries": ["YokePro 会员退款政策", "退款到账时间"]}, ensure_ascii=False)

def rrf(rankings: list[list[str]], k: int = 60) -> list[tuple[str, float]]:
    score: Counter = Counter()
    for r in rankings:
        for rank, d in enumerate(r, 1):
            score[d] += 1 / (k + rank)      # 只看名次不看原始分数，不同量纲的召回可以直接合并
    return sorted(score.items(), key=lambda x: (-x[1], x[0]))

bm25 = BM25(DOCS)
history = ["用户：YokePro 会员多少钱？", "助手：每月 99 元。"]
question = "那它能退吗，多久到账？"
print("原问题 BM25:", bm25.search(question), "向量:", vector_search(question))
plan = json.loads(fake_llm_rewrite(history, question))
queries = [plan["standalone"], *plan["queries"]]
rankings = []
for q in queries:
    b, v = bm25.search(q, k=2), vector_search(q, k=2)
    rankings += [b, v]
    print(f"{q} -> BM25 {b} 向量 {v}")
print("RRF 融合 top3:", [(d, round(s, 4)) for d, s in rrf(rankings)[:3]])
