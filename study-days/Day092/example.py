# 评测集怎么建：从切片生成候选题 → 人工标注 gold → 自动体检（缺字段、gold 不存在、重复、分布）→ 稳定切分 dev / test
import hashlib, json
from collections import Counter
from dataclasses import asdict, dataclass

CHUNKS = {"c1": "VIP 用户 30 天内可退款", "c2": "普通用户 7 天内可无理由退款", "c3": "退款原路退回，5 个工作日到账",
          "c4": "电子发票付款后 24 小时开出", "c5": "密码输错 5 次锁定 15 分钟"}

@dataclass
class Case:
    id: str
    question: str
    answer: str                # 标准答案（给忠实度 / 正确性打分用）
    gold: list[str]            # 应该命中的片段 id（给 recall / MRR 用）
    kind: str                  # 单跳 / 多跳 / 口语改写 / 无答案
    source: str = "人工"        # 人工 / 线上日志 / LLM 生成后人工审

def fake_llm_generate(chunk_id: str, text: str) -> dict:
    # 假模型：真实项目里让 LLM 针对每个切片出一道题，再由人审核；这里按脚本返回
    return {"question": f"{text.split('，')[0]}是真的吗？", "answer": text, "gold": [chunk_id]}

cases = [
    Case("q1", "VIP 多久内能退款？", "30 天内", ["c1"], "单跳"),
    Case("q2", "我是普通会员，买错了还能退吗", "7 天内可无理由退款", ["c2"], "口语改写", "线上日志"),
    Case("q3", "VIP 退款后多久到账？", "30 天内可退，5 个工作日到账", ["c1", "c3"], "多跳"),
    Case("q4", "公司年会在哪里举办？", "不知道", [], "无答案"),
    Case("q5", "发票多久开出？", "24 小时内", ["c4"], "单跳"),
    Case("q6", "发票多久开出？", "24 小时内", ["c4"], "单跳"),            # 故意重复
    Case("q7", "账号被锁怎么办？", "15 分钟后自动解锁", ["c9"], "单跳"),    # 故意写错 gold
]
gen = fake_llm_generate("c5", CHUNKS["c5"])
cases.append(Case("q8", gen["question"], gen["answer"], gen["gold"], "单跳", "LLM 生成后人工审"))

def lint(cases: list[Case]) -> list[str]:
    problems, seen = [], {}
    for c in cases:
        if any(g not in CHUNKS for g in c.gold):
            problems.append(f"{c.id}: gold 片段不存在 {c.gold}")
        if c.kind != "无答案" and not c.gold:
            problems.append(f"{c.id}: 有答案的题必须标 gold")
        key = c.question.strip().rstrip("？?")
        if key in seen:
            problems.append(f"{c.id}: 和 {seen[key]} 重复")
        seen.setdefault(key, c.id)
    return problems

def split(case_id: str) -> str:
    # 用稳定哈希切分，换机器、换顺序结果都一样；不要用 random 或内置 hash()
    return "test" if int(hashlib.sha1(case_id.encode()).hexdigest(), 16) % 10 < 3 else "dev"

print("LLM 生成的题:", gen["question"], "（照抄原文，要人工改写成用户口吻）")
for p in lint(cases):
    print("体检:", p)
clean = [c for c in cases if c.id not in {"q6", "q7"}]
print("题型分布:", dict(sorted(Counter(c.kind for c in clean).items())))
print("来源分布:", dict(sorted(Counter(c.source for c in clean).items())))
print("切分:", {c.id: split(c.id) for c in clean})
print("一行 JSONL:", json.dumps(asdict(clean[2]), ensure_ascii=False))
