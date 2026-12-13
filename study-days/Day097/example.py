# M14 评测报告最小版：同一评测集，对比"固定长度"和"按句切"两种切片的 recall@5、MRR、忠实度
import re

DOC = ("退款政策：普通用户购买后 7 天内可以无理由退款。VIP 用户购买后 30 天内可以退款。"
       "退款原路退回，银行卡 5 个工作日到账，微信 1 个工作日到账。"
       "发票说明：电子发票在付款后 24 小时内开出。纸质发票需要联系财务，邮寄需要 3 天。"
       "账号安全：密码连续输错 5 次，账号锁定 15 分钟。修改手机号需要人工审核 2 个工作日。"
       "会员权益：VIP 每月赠送 2 张免运费券。VIP 专属客服工作时间是 9 点到 21 点。")
# 评测集：问题 + 标准答案里的关键事实；"应命中的片段" = 包含关键事实的切片（两种切法 id 不同，所以按内容判定）
EVAL = [("VIP 多久内能退款", "30 天"), ("普通用户退款期限", "7 天"), ("银行卡退款几天到账", "银行卡 5 个工作日"),
        ("电子发票多久开出", "24 小时"), ("纸质发票邮寄要多久", "3 天"), ("密码输错几次会锁定", "5 次"),
        ("账号锁定多久", "15 分钟"), ("改手机号要多久", "2 个工作日"), ("VIP 送几张免运费券", "2 张"),
        ("VIP 客服几点下班", "21 点")]

def fixed(text: str, size: int = 16) -> list[str]:
    return [text[i:i + size] for i in range(0, len(text), size)]

def by_sentence(text: str) -> list[str]:
    return [s for s in re.split(r"(?<=。)", text) if s]

def grams(s: str) -> set[str]:
    s = s.replace(" ", "")
    return {s[i:i + 2] for i in range(len(s) - 1)}

def retrieve(q: str, chunks: list[str], k: int = 5) -> list[str]:
    score = {i: len(grams(q) & grams(c)) for i, c in enumerate(chunks)}
    return [chunks[i] for i in sorted(score, key=lambda i: (-score[i], i))[:k]]

def fake_generate(ctx: list[str], fact: str) -> str:
    # 假模型：关键事实在前 3 个片段里就照抄；不在就"凭感觉"编一个，模拟幻觉
    return f"答案是{fact}" if any(fact in c for c in ctx[:3]) else "答案大概是 10 天"

def judge_faithful(answer: str, ctx: list[str]) -> bool:
    # 规则版评审（代替 LLM-as-Judge）：答案里的每个数字都要在上下文里出现过
    return all(n in "".join(ctx[:3]) for n in re.findall(r"\d+", answer))

def evaluate(chunks: list[str]) -> dict[str, float]:
    recall = mrr = faithful = 0.0
    for q, fact in EVAL:
        top = retrieve(q, chunks)
        ranks = [i for i, c in enumerate(top, 1) if fact in c]
        recall += 1 if ranks else 0            # 每题只有一个关键事实，recall@5 等于 hit@5
        mrr += 1 / ranks[0] if ranks else 0
        faithful += judge_faithful(fake_generate(top, fact), top)
    n = len(EVAL)
    return {"recall@5": recall / n, "MRR": mrr / n, "忠实度": faithful / n}

rows = {"固定 16 字": fixed(DOC), "按句切": by_sentence(DOC)}
print(f"评测集 {len(EVAL)} 题")
print("| 策略 | 切片数 | recall@5 | MRR | 忠实度 |")
print("|---|---|---|---|---|")
for name, chunks in rows.items():
    m = evaluate(chunks)
    print(f"| {name} | {len(chunks)} | {m['recall@5']:.2f} | {m['MRR']:.3f} | {m['忠实度']:.2f} |")
lost = [f for _, f in EVAL if not any(f in c for c in rows["固定 16 字"])]
print("固定切法里被切断的关键事实:", lost)
