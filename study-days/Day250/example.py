# 场景题演示：线上"Token 成本暴涨"排查。拿一次 Run 的步骤日志，自动找出死循环、上下文膨胀和最贵的一步
from collections import Counter

# 一次线上 Run 的步骤日志（真实数据来自 Trace / 执行日志表）
STEPS = [
    {"n": 1, "tool": "search_docs", "args": "退款政策", "prompt": 1200, "out": 150, "result_chars": 3000},
    {"n": 2, "tool": "read_page", "args": "doc-17", "prompt": 2100, "out": 120, "result_chars": 42000},
    {"n": 3, "tool": "search_docs", "args": "退款 时效", "prompt": 12600, "out": 130, "result_chars": 2800},
    {"n": 4, "tool": "search_docs", "args": "退款 时效", "prompt": 13400, "out": 130, "result_chars": 2800},
    {"n": 5, "tool": "search_docs", "args": "退款 时效", "prompt": 14200, "out": 130, "result_chars": 2800},
    {"n": 6, "tool": "search_docs", "args": "退款 时效", "prompt": 15000, "out": 130, "result_chars": 2800},
]
PRICE_IN, PRICE_OUT = 2.0, 8.0          # 每百万 token 美元（示意）
CHARS_PER_TOKEN = 4                     # 粗估：真实项目用 tokenizer 计数


def diagnose(steps: list[dict]) -> list[str]:
    findings = []
    calls = Counter((s["tool"], s["args"]) for s in steps)
    for (tool, args), cnt in sorted(calls.items()):
        if cnt >= 3:                    # 同一工具同样参数 ≥ 3 次：典型死循环
            findings.append(f"死循环：{tool}({args!r}) 重复 {cnt} 次 → 加重复调用检测，第 2 次直接返回缓存并提示模型换思路")
    big = max(steps, key=lambda s: s["result_chars"])
    est = big["result_chars"] // CHARS_PER_TOKEN
    if est > 5000:                      # 单个工具结果过大，之后每一步都要重复付费
        later = sum(1 for s in steps if s["n"] > big["n"])
        findings.append(f"上下文膨胀：第 {big['n']} 步 {big['tool']} 返回约 {est} token，后面 {later} 步每步都重复带上"
                        f" → 工具结果截断 / 摘要，原文放外部存储按需取")
    growth = [b["prompt"] - a["prompt"] for a, b in zip(steps, steps[1:])]
    findings.append(f"每步 prompt 增量：{growth}")
    return findings


cost = [(s["prompt"] * PRICE_IN + s["out"] * PRICE_OUT) / 1e6 for s in STEPS]
total = sum(cost)
print(f"本次 Run 共 {len(STEPS)} 步，成本 {total:.4f} 美元")
top = max(range(len(cost)), key=lambda i: cost[i])
print(f"最贵的一步：第 {STEPS[top]['n']} 步 {cost[top]:.4f} 美元（占 {cost[top] / total:.0%}）")
for f in diagnose(STEPS):
    print("-", f)

# 修复后：重复调用第 2 次起走缓存并终止循环，大结果截断到 2000 字符
fixed_prompt = [1200, 2100, 3200, 4000]
fixed = sum((p * PRICE_IN + 130 * PRICE_OUT) / 1e6 for p in fixed_prompt)
print(f"修复后预估：{len(fixed_prompt)} 步，{fixed:.4f} 美元，下降 {1 - fixed / total:.0%}")
