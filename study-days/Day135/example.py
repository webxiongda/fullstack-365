# 向量索引原理：暴力扫描 vs IVFFlat（先聚类再只搜几个桶）vs HNSW 简化版（在近邻图上贪心走）
import numpy as np

rng = np.random.default_rng(0)  # 固定种子，数据可复现
centers = rng.normal(size=(20, 16))
X = centers[rng.integers(0, 20, 3000)] + rng.normal(scale=0.6, size=(3000, 16))  # 3000 个 16 维向量，成簇分布
X /= np.linalg.norm(X, axis=1, keepdims=True)
Q = X[rng.choice(3000, 50, replace=False)] + rng.normal(scale=0.05, size=(50, 16))
Q /= np.linalg.norm(Q, axis=1, keepdims=True)
K = 10
truth = [set(np.argsort(-(X @ q))[:K]) for q in Q]  # 暴力扫描 = 标准答案（pgvector 不建索引时就是这样）


def recall(found: list[set]) -> float:
    return float(np.mean([len(f & t) / K for f, t in zip(found, truth)]))


# ---- IVFFlat：k-means 分 lists 个桶，查询时只扫最近的 probes 个桶 ----
lists = 30
cent = X[rng.choice(3000, lists, replace=False)].copy()
for _ in range(10):  # 简化版 k-means，跑 10 轮
    assign = np.argmax(X @ cent.T, axis=1)
    for c in range(lists):
        if np.any(assign == c):
            v = X[assign == c].mean(axis=0)
            cent[c] = v / np.linalg.norm(v)
buckets = [np.where(assign == c)[0] for c in range(lists)]
for probes in [1, 3, 8]:
    found, scanned = [], 0
    for q in Q:
        ids = np.concatenate([buckets[c] for c in np.argsort(-(cent @ q))[:probes]])
        scanned += len(ids)
        found.append(set(ids[np.argsort(-(X[ids] @ q))[:K]]))
    print(f"IVFFlat probes={probes}: recall@10={recall(found):.2f} 平均扫描 {scanned // len(Q)} / 3000 个向量")

# ---- HNSW 简化版（单层 NSW）：按顺序插入，每个新点连向"已插入点"里最近的 M 个（双向边）----
# 早插入的点会连到很远的点，天然形成"高速路"；真实 HNSW 再加多层 + 启发式选边 + 度数上限
M = 8
graph: list[list[int]] = [[] for _ in range(3000)]
for i in range(1, 3000):
    for j in np.argsort(-(X[:i] @ X[i]))[:M]:
        graph[i].append(int(j))
        graph[int(j)].append(i)


def search(q: np.ndarray, ef: int, entry: int = 0) -> tuple[set, int]:
    seen = {entry}
    cand = {entry: float(X[entry] @ q)}  # 待扩展的点
    best = dict(cand)                     # 目前最好的 ef 个点
    while cand:
        cur = max(cand, key=cand.get)
        score = cand.pop(cur)
        if len(best) >= ef and score < min(best.values()):
            break  # 候选里最好的都不如结果里最差的，停止
        for nb in graph[cur]:
            if nb in seen:
                continue
            seen.add(nb)
            s = float(X[nb] @ q)
            if len(best) < ef or s > min(best.values()):
                cand[nb] = best[nb] = s
                if len(best) > ef:
                    best.pop(min(best, key=best.get))
    return set(sorted(best, key=best.get, reverse=True)[:K]), len(seen)


for ef in [10, 40, 100]:
    res = [search(q, ef) for q in Q]
    print(f"HNSW ef_search={ef}: recall@10={recall([r[0] for r in res]):.2f} "
          f"平均计算 {sum(r[1] for r in res) // len(Q)} 次距离")
