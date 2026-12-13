# 场景题：同一个工单分类 Agent，有时返回合法 JSON，有时带代码块、缺字段、甚至一段解释。复现 → 定位 → 修复
import json
from collections import defaultdict

# 假模型：按调用次数轮流返回几种"线上真实见过"的输出，温度越高花样越多（输出确定，方便复现）
VARIANTS = {
    "high": ['{"category": "退款", "priority": "P1"}', '```json\n{"category": "退款", "priority": "P1"}\n```',
             '{"category": "退款"}', '这是一个退款问题，优先级较高。', '{"category": "refund", "priority": "P1"}'],
    "low": ['{"category": "退款", "priority": "P1"}', '```json\n{"category": "退款", "priority": "P1"}\n```',
            '{"category": "退款"}'],
}
calls = defaultdict(int)


def fake_llm(prompt: str, temp: str, feedback: str = "") -> str:
    if feedback:                     # 带上校验错误重试时，假模型按要求改正
        return '{"category": "退款", "priority": "P1"}'
    i = calls[temp]
    calls[temp] += 1
    return VARIANTS[temp][i % len(VARIANTS[temp])]


CATS, PRIS = {"退款", "物流", "账号"}, {"P0", "P1", "P2"}


def validate(text: str, lenient: bool) -> tuple[dict | None, str]:
    if lenient:                      # 宽松解析：去掉 Markdown 代码块
        text = text.strip().removeprefix("```json").removesuffix("```").strip()
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return None, "不是 JSON"
    if data.get("category") not in CATS:
        return None, f"category 必须是 {sorted(CATS)} 之一"
    if data.get("priority") not in PRIS:
        return None, "缺少 priority 或取值不对"
    return data, "ok"


def run(temp: str, lenient: bool, retry: bool) -> bool:
    data, err = validate(fake_llm("工单：我要退款", temp), lenient)
    if data is None and retry:      # 把错误原因回传给模型重试一次，最多一次
        data, err = validate(fake_llm("工单：我要退款", temp, feedback=err), lenient)
    return data is not None


# 1. 复现 + 定位：同一输入跑 10 次，按失败原因分类（线上就是按 Trace 里的原始输出分类）
print("== 复现：temperature=0.8，原样 json.loads ==")
reasons = defaultdict(int)
for _ in range(10):
    reasons[validate(fake_llm("工单：我要退款", "high"), lenient=False)[1]] += 1
for r, n in sorted(reasons.items(), key=lambda kv: (-kv[1], kv[0])):
    print(f"{r}：{n} 次")

# 2. 修复：一层层加，每加一层都重新跑 10 次看效果
print("== 修复：逐层加 ==")
for name, temp, lenient, retry in [("原样", "high", False, False), ("+ 降温度", "low", False, False),
                                   ("+ 宽松解析", "low", True, False), ("+ 校验失败带错误重试", "low", True, True)]:
    calls.clear()
    ok = sum(run(temp, lenient, retry) for _ in range(10))
    print(f"{name}：{ok}/10")

# 3. 预防：同一用例连跑 k 次全部成功才算稳定（pass^k），放进回归门禁
calls.clear()
k_ok = all(run("low", True, True) for _ in range(5))
print(f"回归门禁 pass^5：{'PASS' if k_ok else 'FAIL'}")
