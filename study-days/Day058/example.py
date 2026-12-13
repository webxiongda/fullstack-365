# 采样参数：temperature / top_k / top_p 是怎么改变"下一个 token"的
import math

# 模型对"YokeAgent 是一个___"的下一个词打出的原始分数（logits），数字是虚构的
LOGITS = {"平台": 4.0, "框架": 3.2, "工具": 2.5, "项目": 1.5, "香蕉": -1.0}


def softmax(logits: dict[str, float], temperature: float) -> dict[str, float]:
    # 先除以温度再做 softmax：温度低 → 差距放大，温度高 → 差距缩小
    scaled = {k: v / temperature for k, v in logits.items()}
    m = max(scaled.values())  # 减去最大值，防止 exp 溢出
    exps = {k: math.exp(v - m) for k, v in scaled.items()}
    total = sum(exps.values())
    return {k: v / total for k, v in exps.items()}


def top_k(probs: dict[str, float], k: int) -> dict[str, float]:
    kept = dict(sorted(probs.items(), key=lambda kv: -kv[1])[:k])
    s = sum(kept.values())
    return {t: p / s for t, p in kept.items()}  # 留下的重新归一化


def top_p(probs: dict[str, float], p: float) -> dict[str, float]:
    kept, acc = {}, 0.0
    for tok, pr in sorted(probs.items(), key=lambda kv: -kv[1]):
        kept[tok] = pr
        acc += pr
        if acc >= p:  # 累计概率够 p 就停，后面的长尾全部丢掉
            break
    s = sum(kept.values())
    return {t: v / s for t, v in kept.items()}


def show(name: str, probs: dict[str, float]) -> None:
    print(f"{name:<16}", "  ".join(f"{t}={p:.2f}" for t, p in probs.items()))


for t in (0.2, 1.0, 2.0):
    show(f"temperature={t}", softmax(LOGITS, t))
base = softmax(LOGITS, 1.0)
show("top_k=2", top_k(base, 2))
show("top_p=0.9", top_p(base, 0.9))


def sample(probs: dict[str, float], u: float) -> str:
    # 按累计概率区间取词；u 是 0～1 之间的"骰子点数"
    acc = 0.0
    for tok, pr in probs.items():
        acc += pr
        if u < acc:
            return tok
    return tok


# 用 100 个均匀分布的固定点数代替随机数，输出可复现：看每个词大约被选中几次
for t in (0.2, 1.0, 2.0):
    probs = softmax(LOGITS, t)
    picks = [sample(probs, (i + 0.5) / 100) for i in range(100)]
    print(f"T={t} 100 次采样:", {tok: picks.count(tok) for tok in LOGITS if picks.count(tok)})

# temperature=0 时各家 API 都退化成贪心：永远取概率最大的那个
print("贪心解码:", max(LOGITS, key=LOGITS.__getitem__))
