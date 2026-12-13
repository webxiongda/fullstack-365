# LLM 原理闭卷自测：采样参数、自回归生成与 finish_reason、带缓存的费用计算（假模型，不联网）
import math
from decimal import Decimal


def softmax(logits: dict[str, float], temperature: float) -> dict[str, float]:
    # temperature 先缩放 logits 再归一化：越低分布越尖，越高越平
    scaled = {t: v / temperature for t, v in logits.items()}
    m = max(scaled.values())
    exp = {t: math.exp(v - m) for t, v in scaled.items()}
    total = sum(exp.values())
    return {t: exp[t] / total for t in logits}


def top_p(probs: dict[str, float], p: float) -> list[str]:
    # 按概率从高到低累加，累计到 p 就截断，长尾候选直接丢掉
    kept, acc = [], 0.0
    for tok, pr in sorted(probs.items(), key=lambda x: -x[1]):
        kept.append(tok)
        acc += pr
        if acc >= p:
            break
    return kept


LOGITS = {"武汉": 2.0, "北京": 1.0, "上海": 0.5, "火星": -1.0}
print("Q1 temperature 怎么影响分布？")
for t in (0.5, 1.0, 2.0):
    probs = softmax(LOGITS, t)
    print(f"  T={t}: " + " ".join(f"{k}={v:.2f}" for k, v in probs.items()))
print("  top_p=0.9 (T=1.0) 保留:", top_p(softmax(LOGITS, 1.0), 0.9))

# 假模型：一张"下一个 token"表，贪心解码（相当于 temperature=0）
NEXT = {"<s>": "YokeAgent", "YokeAgent": "是", "是": "多", "多": "Agent", "Agent": "平台", "平台": "<eos>"}


def generate(max_tokens: int) -> tuple[str, str]:
    out, cur = [], "<s>"
    while len(out) < max_tokens:
        cur = NEXT[cur]                      # 每次只预测一个 token，接到末尾再预测下一个
        if cur == "<eos>":
            return "".join(out), "stop"
        out.append(cur)
    return "".join(out), "length"            # 被 max_tokens 截断


print("Q2 自回归生成与 finish_reason")
for mt in (10, 3):
    text, reason = generate(mt)
    print(f"  max_tokens={mt}: {text!r} finish_reason={reason}")

# 价格单位：元 / 百万 token（示例价格，真实以厂商价格表为准）
PRICE = {"input": Decimal("2"), "cached": Decimal("0.5"), "output": Decimal("8")}


def cost(prompt: int, cached: int, completion: int) -> Decimal:
    fee = (prompt - cached) * PRICE["input"] + cached * PRICE["cached"] + completion * PRICE["output"]
    return (fee / Decimal(1_000_000)).quantize(Decimal("0.000001"))


print("Q3 一次调用多少钱？（用 usage 和 Decimal 算）")
print("  无缓存   :", cost(12000, 0, 800), "元")
print("  命中 10k :", cost(12000, 10000, 800), "元")
# Agent 每轮重发完整历史：输入 token 随轮数累加
history, total_in = 2000, 0
for _ in range(5):
    total_in += history
    history += 1500                          # 每轮新增模型回复 + 工具结果
print("  5 轮 Agent 累计输入 token:", total_in)
