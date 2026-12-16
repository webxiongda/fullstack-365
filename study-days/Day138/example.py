# Rerank：召回 top-N（快但粗）→ 交叉编码器逐对打分（慢但准）→ 取 top-k，低于阈值就承认"不知道"
import re

QUERY = "API Key 过期了怎么办"
RECALLED = [  # 混合检索 RRF 后的前 6 名（召回阶段的顺序）
    ("d7", "常见报错排查指南：先看错误码，再看日志"),
    ("d2", "API Key 是调用接口的凭证，不要泄露"),
    ("d9", "Key 的权限范围可以在控制台修改"),
    ("d1", "ERR-4031 表示 API Key 已过期，请在控制台重新生成新的 Key"),
    ("d4", "账号过期后数据会保留 30 天"),
    ("d6", "API Key 过期前 7 天会发邮件提醒"),
]
RELEVANT = {"d1", "d6"}  # 人工标注：真正回答了问题的文档


def terms(text: str) -> set[str]:
    words = {w.lower() for w in re.findall(r"[A-Za-z0-9\-]+", text)}
    for seg in re.findall(r"[\u4e00-\u9fff]+", text):
        words |= {seg[i:i + 2] for i in range(len(seg) - 1)}
    return words


def fake_cross_encoder(query: str, doc: str) -> float:
    """假的交叉编码器：真实模型（如 bge-reranker）把 query 和 doc 拼在一起过一遍 Transformer 输出 0～1 分。
    这里用规则模拟它"同时看两边"的能力：覆盖率 + 关键短语是否连在一起 + 是否给出了动作"""
    q, d = terms(query), terms(doc)
    coverage = len(q & d) / len(q)
    if coverage < 0.3:  # 话题都对不上，后面的加分不算
        return round(coverage * 0.5, 2)
    phrase = 0.3 if re.search(r"api key (已)?过期", doc.lower()) else 0.0
    action = 0.2 if re.search(r"重新生成|更换|续期", doc) else 0.0
    return round(min(1.0, coverage * 0.5 + phrase + action), 2)


def precision_at(ids: list[str], k: int) -> float:
    return len(set(ids[:k]) & RELEVANT) / k


before = [d for d, _ in RECALLED]
scored = sorted(((fake_cross_encoder(QUERY, t), d) for d, t in RECALLED), key=lambda x: (-x[0], x[1]))
after = [d for _, d in scored]
print("召回顺序:", before, "P@2 =", precision_at(before, 2))
print("重排打分:", [(d, s) for s, d in scored])
print("重排顺序:", after, "P@2 =", precision_at(after, 2))

THRESHOLD = 0.5  # 最高分都低于阈值：不把无关片段塞给大模型，直接回答"没找到"
for q in [QUERY, "发票怎么开"]:
    ranked = sorted(((fake_cross_encoder(q, t), d) for d, t in RECALLED), reverse=True)
    ctx = [d for s, d in ranked[:3] if s >= THRESHOLD]
    print(f"{q}: 最高分 {ranked[0][0]} ->", f"送给模型 {ctx}" if ctx else "回答：知识库里没有找到相关内容")
