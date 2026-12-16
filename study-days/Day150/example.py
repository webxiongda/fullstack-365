# LLM-as-Judge：忠实度（答案里的每条结论是否被资料支持）+ 答案相关性（答案是否在回答这个问题）
import hashlib, json, math, re
from collections import Counter

CONTEXT = "[1] VIP 用户 30 天内可退款。[2] 退款原路退回，5 个工作日内到账。"
QUESTION = "VIP 退款多久到账？"
ANSWER = "VIP 用户 30 天内可以退款。退款 5 个工作日内到账。退款会额外赠送优惠券。"

JUDGE_PROMPT = """你是严格的评审。只根据<资料>判断<结论>是否被支持，不要用你自己的知识。
输出 JSON：{{"verdict": "supported" 或 "unsupported", "reason": "一句话"}}
<资料>{context}</资料>
<结论>{claim}</结论>"""

# 假评审模型：按调用顺序返回脚本化输出，其中故意混入带 markdown 围栏的、格式坏掉的输出
SCRIPT = iter([
    '{"verdict": "supported", "reason": "[1] 写了 30 天"}',
    '```json\n{"verdict": "supported", "reason": "[2] 写了 5 个工作日"}\n```',
    '好的，我认为这条不被支持',                               # 第一次格式坏了，要重试
    '{"verdict": "unsupported", "reason": "资料没提优惠券"}',
])
def fake_judge(prompt: str) -> str:
    return next(SCRIPT)

def parse_verdict(raw: str) -> dict:
    raw = re.sub(r"^```(json)?|```$", "", raw.strip(), flags=re.M).strip()
    data = json.loads(raw)
    if data.get("verdict") not in {"supported", "unsupported"}:
        raise ValueError("verdict 取值非法")
    return data

def judge_claim(claim: str, retries: int = 2) -> dict:
    for attempt in range(1, retries + 1):
        try:
            return parse_verdict(fake_judge(JUDGE_PROMPT.format(context=CONTEXT, claim=claim))) | {"attempt": attempt}
        except (json.JSONDecodeError, ValueError):
            continue
    return {"verdict": "unsupported", "reason": "评审输出无法解析", "attempt": retries}   # 解析失败按不通过算，宁严勿松

def embed(t: str, dim: int = 64) -> list[float]:
    v = [0.0] * dim
    for i in range(len(t) - 1):
        v[int(hashlib.md5(t[i:i + 2].encode()).hexdigest(), 16) % dim] += 1
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]

def answer_relevancy(question: str, generated: list[str]) -> float:
    # 思路同 Ragas：让模型根据答案反推几个问题，和原问题越像，说明答案越切题
    q = embed(question)
    return sum(sum(a * b for a, b in zip(q, embed(g))) for g in generated) / len(generated)

claims = [s for s in re.split(r"(?<=。)", ANSWER) if s]
results = [judge_claim(c) for c in claims]
for c, r in zip(claims, results):
    print(r["verdict"], f"(第 {r['attempt']} 次)", c, "|", r["reason"])
supported = sum(r["verdict"] == "supported" for r in results)
print(f"忠实度 = {supported}/{len(claims)} = {supported / len(claims):.2f}")

# 假模型根据两个不同答案反推出的问题（真实项目里同样是一次 LLM 调用）
on_topic = ["VIP 退款多久能到账？", "VIP 的退款几天到账？", "退款到账要多久？"]
off_topic = ["VIP 有什么权益？", "优惠券怎么用？", "怎么开发票？"]
print("相关性（切题答案）:", round(answer_relevancy(QUESTION, on_topic), 3))
print("相关性（跑题答案）:", round(answer_relevancy(QUESTION, off_topic), 3))

votes = Counter(["supported", "unsupported", "supported"])   # 同一条结论评 3 次取多数，降低评审的随机性
print("3 次投票:", dict(sorted(votes.items())), "->", votes.most_common(1)[0][0])
