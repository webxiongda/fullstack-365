# BM25 关键词检索：手写公式 + 用 rank-bm25 验证；中文先切词（这里用字符二元组）
import math
import re
from rank_bm25 import BM25Okapi

DOCS = [
    "错误码 ERR-4031 表示 API Key 已过期，请在控制台重新生成",
    "退款申请提交后，一般 1～3 个工作日到账，原路退回",
    "API Key 是调用接口的凭证，不要写进前端代码",
    "订单超过 7 天未支付会自动关闭，关闭后无法退款",
    "如何重置密码：在登录页点击忘记密码，按提示操作",
]


def tokenize(text: str) -> list[str]:
    # 英文 / 数字 / 错误码按整词保留，中文按字符二元组切（真实项目用 jieba 或 PG 的 zhparser）
    tokens = [w.lower() for w in re.findall(r"[A-Za-z0-9][A-Za-z0-9\-]*", text)]
    for seg in re.findall(r"[\u4e00-\u9fff]+", text):
        tokens += [seg[i:i + 2] for i in range(len(seg) - 1)] or [seg]
    return tokens


corpus = [tokenize(d) for d in DOCS]
N, avgdl = len(corpus), sum(map(len, corpus)) / len(corpus)


def bm25(query: list[str], doc: list[str], k1: float = 1.5, b: float = 0.75) -> float:
    score = 0.0
    for t in set(query):
        n = sum(t in d for d in corpus)        # 包含这个词的文档数
        if n == 0:
            continue
        idf = math.log((N - n + 0.5) / (n + 0.5) + 1)  # 越稀有的词越值钱（这是 Lucene 的 +1 版本，不会为负）
        tf = doc.count(t)                      # 词频：出现越多越相关，但有上限（k1 控制饱和）
        score += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * len(doc) / avgdl))  # b 控制长文档惩罚
    return score


print("分词示例:", tokenize("ERR-4031 怎么处理"))
for q in ["ERR-4031 怎么处理", "退款多久到账", "API Key 能放前端吗"]:
    qt = tokenize(q)
    scores = [bm25(qt, d) for d in corpus]
    best = max(range(N), key=lambda i: scores[i])
    print(f"{q} -> 文档{best}  分数 {[round(s, 2) for s in scores]}")

# rank-bm25 的 BM25Okapi：idf 用 log((N-n+0.5)/(n+0.5))，出现在一半以上文档的词 idf 为负，会被抬到 epsilon * 平均 idf
lib = BM25Okapi(corpus, k1=1.5, b=0.75)
qt = tokenize("API Key 能放前端吗")
print("rank-bm25 分数:", [round(float(s), 2) for s in lib.get_scores(qt)])
print("rank-bm25 top1:", lib.get_top_n(qt, DOCS, n=1)[0])
print("同义词查不到:", [round(bm25(tokenize("怎么把钱要回来"), d), 2) for d in corpus])
