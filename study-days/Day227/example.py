# 模型升级回归：同一个评测集跑新旧两个模型，逐条对比，平均分涨了也可能不能上线
import json

# 评测集：每条有 id、是否关键（P0）、验收函数
CASES = [
    ("refund_tool", True), ("order_query", True), ("json_format", True), ("faq_return", False),
    ("faq_invoice", False), ("chitchat", False), ("multi_step", False), ("ambiguous", False),
]


def old_model(case: str) -> dict:
    # 假模型：旧快照 model-a-2026-01，两个难题做不好
    bad = {"multi_step", "ambiguous"}
    return {"ok_text": case not in bad, "json": '{"intent": "x"}', "tool": "refund" if case == "refund_tool" else None,
            "out_tokens": 120}


def new_model(case: str) -> dict:
    # 假模型：新快照 model-a-2026-06，难题变好了，但 JSON 外面多包了一层 markdown，回答也更啰嗦
    json_text = '```json\n{"intent": "x"}\n```' if case == "json_format" else '{"intent": "x"}'
    return {"ok_text": case != "ambiguous", "json": json_text, "tool": "refund" if case == "refund_tool" else None,
            "out_tokens": 165}


def judge(case: str, out: dict) -> bool:
    if case == "json_format":
        try:
            json.loads(out["json"])                 # 下游直接 json.loads，格式变了就是线上事故
        except json.JSONDecodeError:
            return False
    if case == "refund_tool" and out["tool"] != "refund":
        return False
    return out["ok_text"]


def run(model) -> dict[str, tuple[bool, int]]:
    return {c: (judge(c, o := model(c)), o["out_tokens"]) for c, _ in CASES}


old, new = run(old_model), run(new_model)
rate = lambda r: sum(ok for ok, _ in r.values()) / len(r)
tokens = lambda r: sum(t for _, t in r.values()) / len(r)
print(f"旧模型 成功率 {rate(old):.1%}  平均输出 {tokens(old):.0f} token")
print(f"新模型 成功率 {rate(new):.1%}  平均输出 {tokens(new):.0f} token")

for c, p0 in CASES:
    if old[c][0] != new[c][0]:
        flip = "变好" if new[c][0] else "退化"
        print(f"  {c:<12} {flip}{'（P0 关键用例）' if p0 else ''}")

# 上线门禁：三条都满足才能放量
p0_regress = [c for c, p0 in CASES if p0 and old[c][0] and not new[c][0]]
cost_up = tokens(new) / tokens(old) - 1
checks = {"成功率不下降超过 2 个点": rate(new) >= rate(old) - 0.02,
          "P0 用例零退化": not p0_regress,
          "输出 token 涨幅不超过 20%": cost_up <= 0.20}
for name, ok in checks.items():
    print(("✅ " if ok else "❌ ") + name)
print("结论:", "允许灰度" if all(checks.values()) else f"阻止上线，P0 退化 {p0_regress}，token 涨幅 {cost_up:.1%}")
