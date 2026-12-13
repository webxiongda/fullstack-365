# Embedding 与相似度：余弦、点积、欧氏距离的关系，以及矩阵一次算完 top-k
import hashlib
import numpy as np

# 手写 4 维"语义向量"：[宠物, 金钱, 情绪积极, 时间]（真实模型是 768～3072 维，每一维没有人能读懂的含义）
WORDS = {
    "猫": [0.9, 0.0, 0.3, 0.0], "狗": [0.8, 0.1, 0.4, 0.0], "退款": [0.0, 0.9, -0.5, 0.2],
    "退钱": [0.0, 0.85, -0.6, 0.1], "到账时间": [0.0, 0.6, 0.0, 0.8],
}
V = {k: np.array(v) for k, v in WORDS.items()}


def cosine(a: np.ndarray, b: np.ndarray) -> float:
    return float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))


for a, b in [("猫", "狗"), ("退款", "退钱"), ("猫", "退款")]:
    print(f"{a}-{b}: cos={cosine(V[a], V[b]):.3f} dot={V[a] @ V[b]:.3f} L2={np.linalg.norm(V[a] - V[b]):.3f}")

# 点积受长度影响：把"狗"放大 10 倍，方向没变，余弦不变，点积暴涨
big = V["狗"] * 10
print(f"放大后 cos={cosine(V['猫'], big):.3f} dot={V['猫'] @ big:.3f}")

# 归一化之后：点积 == 余弦，且 L2² == 2 - 2cos，三种度量排序一致
unit = {k: v / np.linalg.norm(v) for k, v in V.items()}
c = float(unit["退款"] @ unit["退钱"])
l2sq = float(np.sum((unit["退款"] - unit["退钱"]) ** 2))
print(f"归一化后 dot={c:.3f} L2²={l2sq:.3f} 2-2cos={2 - 2 * c:.3f}")

# 批量检索：文档矩阵 (N, d) 乘查询向量 (d,) 一次得到 N 个分数，argsort 取 top-k
names = list(unit)
M = np.stack([unit[n] for n in names])
q = unit["退钱"]
scores = M @ q
top = np.argsort(-scores)[:3]
print("查『退钱』top3:", [(names[i], round(float(scores[i]), 3)) for i in top])


def fake_embed(text: str, dim: int = 32) -> np.ndarray:
    # 假 Embedding：字符二元组哈希。只认字面重合，不懂"退款"和"退钱"是一个意思
    v = np.zeros(dim)
    for i in range(len(text) - 1):
        v[int(hashlib.md5(text[i:i + 2].encode()).hexdigest(), 16) % dim] += 1
    return v / (np.linalg.norm(v) or 1)


for a, b in [("怎么申请退款", "如何申请退款"), ("怎么申请退款", "钱能退回来吗")]:
    print(f"字面哈希 {a} vs {b}: {float(fake_embed(a) @ fake_embed(b)):.3f}")
