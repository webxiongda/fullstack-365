# 薄弱点补强：Recall@k、MRR、命中率怎么算，RRF 融合为什么能互补
# 检索结果是手写的固定排名（代替真实 BM25 和向量检索），保证输出确定

GOLD: dict[str, set[str]] = {           # 每个问题的标准答案文档
    "q1 退款流程": {"d3"},
    "q2 Agent 最大步数配置": {"d7", "d8"},
    "q3 错误码 E1024": {"d5"},
    "q4 怎么申请沙箱权限": {"d2"},
}
BM25: dict[str, list[str]] = {          # 关键词检索：精确词（错误码）很强
    "q1 退款流程": ["d1", "d3", "d9"],
    "q2 Agent 最大步数配置": ["d8", "d4", "d1"],
    "q3 错误码 E1024": ["d5", "d6", "d1"],
    "q4 怎么申请沙箱权限": ["d6", "d4", "d9"],
}
VECTOR: dict[str, list[str]] = {        # 向量检索：同义改写（申请 / 开通）很强
    "q1 退款流程": ["d3", "d1", "d4"],
    "q2 Agent 最大步数配置": ["d7", "d9", "d8"],
    "q3 错误码 E1024": ["d6", "d9", "d4"],
    "q4 怎么申请沙箱权限": ["d2", "d6", "d1"],
}


def rrf(*rankings: list[str], k: int = 60) -> list[str]:
    score: dict[str, float] = {}
    for ranking in rankings:
        for rank, doc in enumerate(ranking, start=1):
            score[doc] = score.get(doc, 0.0) + 1 / (k + rank)  # 只看名次，不看原始分数
    return sorted(score, key=lambda d: (-score[d], d))


def evaluate(name: str, runs: dict[str, list[str]], k: int = 3) -> None:
    recall = mrr = hit = 0.0
    for q, gold in GOLD.items():
        top = runs[q][:k]
        found = gold & set(top)
        recall += len(found) / len(gold)                     # 标准答案找回了几成
        hit += 1.0 if found else 0.0                          # 至少命中一个
        first = next((i for i, d in enumerate(top, 1) if d in gold), None)
        mrr += 1 / first if first else 0.0                    # 第一个正确答案排第几
    n = len(GOLD)
    print(f"[{name}] Recall@{k}={recall / n:.3f}  MRR={mrr / n:.3f}  Hit@{k}={hit / n:.2f}")


FUSED = {q: rrf(BM25[q], VECTOR[q]) for q in GOLD}
evaluate("BM25", BM25)
evaluate("向量", VECTOR)
evaluate("RRF", FUSED)
print("q2 融合后前 3：", FUSED["q2 Agent 最大步数配置"][:3])
print("q3 融合后前 3：", FUSED["q3 错误码 E1024"][:3])
