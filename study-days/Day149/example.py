# 检索指标手算：Hit@k、Recall@k、MRR、nDCG@k；用固定的小评测集对比两种检索
import math

# 每题的 gold 片段（无答案题不参与检索指标，单独统计拒答率）
GOLD = {"q1": {"c1"}, "q2": {"c2"}, "q3": {"c1", "c3"}, "q4": {"c4"}, "q5": {"c5"}}
# 两种检索器对每道题返回的排序结果（真实项目里是跑出来的，这里固定下来方便核对）
RUNS = {
    "纯向量": {"q1": ["c1", "c2", "c3"], "q2": ["c1", "c3", "c2"], "q3": ["c1", "c2", "c4"],
             "q4": ["c2", "c3", "c1"], "q5": ["c9", "c5", "c1"]},
    "混合+RRF": {"q1": ["c1", "c3", "c2"], "q2": ["c2", "c1", "c3"], "q3": ["c3", "c1", "c2"],
               "q4": ["c2", "c4", "c1"], "q5": ["c5", "c9", "c2"]},
}

def hit_at_k(ranked: list[str], gold: set[str], k: int) -> float:
    return 1.0 if set(ranked[:k]) & gold else 0.0        # top k 里至少命中一个

def recall_at_k(ranked: list[str], gold: set[str], k: int) -> float:
    return len(set(ranked[:k]) & gold) / len(gold)       # 应命中的片段找回了几成

def reciprocal_rank(ranked: list[str], gold: set[str]) -> float:
    for i, c in enumerate(ranked, 1):
        if c in gold:
            return 1 / i                                   # 第一个命中排第几，取倒数
    return 0.0

def ndcg_at_k(ranked: list[str], gold: set[str], k: int) -> float:
    dcg = sum(1 / math.log2(i + 1) for i, c in enumerate(ranked[:k], 1) if c in gold)
    ideal = sum(1 / math.log2(i + 1) for i in range(1, min(len(gold), k) + 1))
    return dcg / ideal

def evaluate(run: dict[str, list[str]], k: int) -> dict[str, float]:
    n = len(GOLD)
    return {f"Hit@{k}": sum(hit_at_k(run[q], g, k) for q, g in GOLD.items()) / n,
            f"Recall@{k}": sum(recall_at_k(run[q], g, k) for q, g in GOLD.items()) / n,
            "MRR": sum(reciprocal_rank(run[q], g) for q, g in GOLD.items()) / n,
            f"nDCG@{k}": sum(ndcg_at_k(run[q], g, k) for q, g in GOLD.items()) / n}

print("q3 纯向量逐题:", "Hit@1", hit_at_k(RUNS["纯向量"]["q3"], GOLD["q3"], 1),
      "Recall@3", recall_at_k(RUNS["纯向量"]["q3"], GOLD["q3"], 3), "RR", reciprocal_rank(RUNS["纯向量"]["q3"], GOLD["q3"]))
print("q2 纯向量 RR:", round(reciprocal_rank(RUNS["纯向量"]["q2"], GOLD["q2"]), 4))
for k in (1, 3):
    for name, run in RUNS.items():
        print(f"k={k} {name}", {m: round(v, 4) for m, v in evaluate(run, k).items()})
bad = [q for q in GOLD if reciprocal_rank(RUNS["纯向量"][q], GOLD[q]) < 1]
print("纯向量第一名没命中的题:", bad)
