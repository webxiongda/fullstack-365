# Evaluator：不信 Agent 自己说"完成了"，按 结构 → 规则 → 评分 三层检查，不过就给出可执行的原因
from jsonschema import Draft202012Validator

SCHEMA = {
    "type": "object",
    "required": ["summary", "skills", "citations", "status"],
    "properties": {
        "summary": {"type": "string", "minLength": 10},
        "skills": {"type": "array", "items": {"type": "string"}, "minItems": 3},
        "citations": {"type": "array", "items": {"type": "string"}, "minItems": 1},
        "status": {"enum": ["done", "partial"]},
    },
}
SOURCES = {"jd_01", "jd_02", "jd_03"}   # 这次任务真实检索到的文档 id
validator = Draft202012Validator(SCHEMA)


def fake_judge(summary: str) -> int:
    # 假的 LLM-as-Judge：按评分标准打 1～5 分（真实项目用另一个模型 + 固定 rubric）
    return 4 if "LangGraph" in summary else 2


def evaluate(out: dict) -> tuple[bool, list[str]]:
    # 第 1 层：结构，便宜、确定，先跑
    errs = [f"结构 {e.json_path}: {e.message}" for e in sorted(validator.iter_errors(out), key=str)]
    if errs:
        return False, errs
    # 第 2 层：业务规则，同样确定
    fake = sorted(set(out["citations"]) - SOURCES)
    if fake:
        errs.append(f"规则: 引用了不存在的来源 {fake}")
    if out["status"] != "done":
        errs.append("规则: Agent 自己标记为 partial")
    # 第 3 层：语义质量，贵且有波动，放最后
    score = fake_judge(out["summary"])
    if score < 3:
        errs.append(f"评分: {score}/5，低于阈值 3，摘要没有提到核心框架")
    return not errs, errs


CANDIDATES = {
    "A 缺字段": {"summary": "要求 Python 和 RAG", "skills": ["Python"], "status": "done"},
    "B 编造引用": {"summary": "要求 Python、LangGraph、RAG 和 MCP", "skills": ["Python", "LangGraph", "RAG"],
                 "citations": ["jd_01", "jd_99"], "status": "done"},
    "C 空洞": {"summary": "要求候选人有扎实的工程能力和沟通能力", "skills": ["Python", "SQL", "沟通"],
             "citations": ["jd_02"], "status": "done"},
    "D 合格": {"summary": "要求 Python、LangGraph、RAG，半数提到 MCP", "skills": ["Python", "LangGraph", "RAG"],
             "citations": ["jd_01", "jd_03"], "status": "done"},
}
for name, out in CANDIDATES.items():
    ok, reasons = evaluate(out)
    print(f"{name}: {'通过' if ok else '不通过'}")
    for r in reasons:
        print("   -", r)
