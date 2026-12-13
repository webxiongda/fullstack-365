# 引用来源与答案溯源：编号喂片段 → 模型按 [n] 引用 → 程序校验引用 → 生成前端可点的来源列表
import re
from dataclasses import dataclass

@dataclass
class Hit:
    chunk_id: str
    source: str
    loc: str
    text: str
    score: float

def build_prompt(question: str, hits: list[Hit]) -> str:
    ctx = "\n".join(f"[{i}] {h.text}" for i, h in enumerate(hits, 1))
    return ("只根据<资料>回答，每句话末尾用 [编号] 标注来源；资料里没有就回答\"不知道\"。\n"
            f"<资料>\n{ctx}\n</资料>\n问题：{question}")

def fake_llm(prompt: str) -> str:
    # 假模型：第二句故意编了一个资料里没有的数字，第三句故意引用不存在的 [5]
    return "VIP 用户 30 天内可以退款[1]。退款 3 个工作日到账[2]。退款不收手续费[5]。"

def check(answer: str, hits: list[Hit]) -> list[dict]:
    report = []
    for sent in [s for s in re.split(r"(?<=[。！？])", answer) if s.strip()]:
        ids = [int(x) for x in re.findall(r"\[(\d+)\]", sent)]
        claim = re.sub(r"\[\d+\]", "", sent)
        if not ids:
            report.append({"句子": claim, "结论": "无引用"})
            continue
        if any(i < 1 or i > len(hits) for i in ids):
            report.append({"句子": claim, "结论": f"引用越界 {ids}"})
            continue
        cited = "".join(hits[i - 1].text for i in ids)
        # 便宜的硬校验：句子里的数字必须在被引用的原文里出现；语义层面的支持度交给第 94 天的 Judge
        bad_nums = [n for n in re.findall(r"\d+", claim) if n not in re.findall(r"\d+", cited)]
        report.append({"句子": claim, "结论": f"数字不符 {bad_nums}" if bad_nums else "通过", "引用": ids})
    return report

def answer(question: str, hits: list[Hit], min_score: float = 0.5) -> dict:
    hits = [h for h in hits if h.score >= min_score]
    if not hits:   # 检索不到可信片段就不调模型，直接说不知道，省钱也防幻觉
        return {"answer": "不知道：知识库里没有找到相关内容。", "sources": []}
    raw = fake_llm(build_prompt(question, hits))
    report = check(raw, hits)
    kept = "".join(r["句子"].rstrip("。") + "".join(f"[{i}]" for i in r["引用"]) + "。" for r in report if r["结论"] == "通过")
    used = sorted({i for r in report if r["结论"] == "通过" for i in r["引用"]})
    return {"answer": kept, "report": report,
            "sources": [{"n": i, "doc": hits[i - 1].source, "loc": hits[i - 1].loc, "chunk": hits[i - 1].chunk_id} for i in used]}

hits = [Hit("c7", "退款政策.pdf", "p2", "VIP 用户 30 天内可退款。", 0.82),
        Hit("c9", "退款政策.pdf", "p3", "退款原路退回，5 个工作日内到账。", 0.71),
        Hit("c2", "发票.md", "开票 > 电子发票", "电子发票付款后开出。", 0.31)]
print(build_prompt("VIP 怎么退款？", [h for h in hits if h.score >= 0.5]).splitlines()[1:4])
res = answer("VIP 怎么退款？", hits)
for r in res["report"]:
    print(r["结论"], "|", r["句子"])
print("最终回答:", res["answer"])
print("来源:", res["sources"])
print(answer("公司年会在哪办？", [Hit("c2", "发票.md", "开票", "电子发票付款后开出。", 0.12)]))
