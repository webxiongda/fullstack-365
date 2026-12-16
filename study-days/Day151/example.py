# RAG 失败排查：按链路从前往后逐段检查，第一个断掉的环节就是根因
from collections import Counter
from dataclasses import dataclass

RAW_DOCS = {"refund.pdf": "VIP 用户 30 天内可退款。到账时间见下表：| 渠道 | 天数 | | 微信 | 1 | | 银行卡 | 5 |",
            "invoice.md": "电子发票付款后 24 小时开出。"}
CHUNKS = {"c1": "VIP 用户 30 天内可退款。", "c2": "到账时间见下表：",          # 表格解析时丢了
          "c3": "电子发票付款后 24 小时开出。"}

@dataclass
class Trace:              # 一次问答的完整链路记录，线上要落日志 / Trace 才能这样排查
    qid: str
    key_fact: str         # 标准答案里的关键事实
    gold: str | None      # 标注的应命中片段
    recall_top50: list[str]
    rerank_top5: list[str]
    in_prompt: list[str]  # 按 token 预算裁剪后真正进 prompt 的片段
    answer: str

def diagnose(t: Trace) -> str:
    if not any(t.key_fact in d for d in RAW_DOCS.values()):
        if t.answer == "不知道":
            return "✅ 正确拒答：知识库本来就没有"
        return "① 知识缺失还编了答案：补文档 + 加拒答约束"
    if not any(t.key_fact in c for c in CHUNKS.values()):
        return "② 解析/切片丢失：原文有、切片没有，查解析器和切片"
    if t.gold not in t.recall_top50:
        return "③ 召回失败：查 Embedding、查询改写、加关键词召回"
    if t.gold not in t.rerank_top5:
        return "④ 排序失败：查 Rerank 模型和 top k"
    if t.gold not in t.in_prompt:
        return "⑤ 上下文被裁掉：查 token 预算和片段排序"
    if t.key_fact not in t.answer:
        return "⑥ 生成问题：资料给了但没用上或答错，查 Prompt 和模型"
    return "✅ 正常"

traces = [
    Trace("q1", "30 天", "c1", ["c1", "c3"], ["c1"], ["c1"], "VIP 30 天内可退款[1]"),
    Trace("q2", "银行卡 | 5", "c2", ["c2"], ["c2"], ["c2"], "不知道"),
    Trace("q3", "客服电话", None, ["c1"], ["c1"], ["c1"], "VIP 客服电话 400-800-1234"),
    Trace("q4", "24 小时", "c3", ["c1", "c2"], ["c1"], ["c1"], "不知道"),
    Trace("q5", "24 小时", "c3", ["c1", "c2", "c3"], ["c1", "c2"], ["c1"], "不知道"),
    Trace("q6", "24 小时", "c3", ["c3", "c1"], ["c1", "c3"], ["c1"], "不知道"),
    Trace("q7", "30 天", "c1", ["c1"], ["c1"], ["c1"], "VIP 7 天内可退款[1]"),
    Trace("q8", "年会地点", None, ["c3"], ["c3"], ["c3"], "不知道"),
]
results = {t.qid: diagnose(t) for t in traces}
for qid, r in results.items():
    print(qid, r)
stage = Counter(r.split("：")[0] for r in results.values())
print("按环节统计:", dict(sorted(stage.items())))
