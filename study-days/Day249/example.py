# 面试串讲演示：手写一个迷你 Tracer（contextvars 传父 Span）+ 成本归因 + pass@k / pass^k + 回归门禁
import contextvars
import itertools
from contextlib import contextmanager
from math import comb

PRICE = {"big": (2.0, 8.0), "small": (0.15, 0.6)}      # 每百万 token 的输入 / 输出价格（美元，示意）
clock = [0.0]                                          # 假时钟，单位秒
spans: list[dict] = []
current = contextvars.ContextVar("current_span", default=None)
seq = itertools.count()                                # Span 开始的先后顺序


@contextmanager
def span(name: str, **attrs):
    parent = current.get()
    s = {"name": name, "seq": next(seq), "depth": parent["depth"] + 1 if parent else 0, "start": clock[0], **attrs}
    token = current.set(s)                             # 子 Span 自动拿到父 Span，和 OTel 的 context 一个原理
    try:
        yield s
    finally:
        s["dur"] = clock[0] - s["start"]
        current.reset(token)
        spans.append(s)


def llm(model: str, tin: int, tout: int, secs: float) -> None:
    with span(f"llm.{model}", model=model, tin=tin, tout=tout):
        clock[0] += secs


with span("run", run_id="r-1", tenant="acme"):
    with span("plan"):
        llm("big", 3000, 400, 2.0)
    with span("tool.search"):
        clock[0] += 0.8
    with span("answer"):
        llm("small", 6000, 800, 1.2)

for s in sorted(spans, key=lambda s: s["seq"]):     # 按开始顺序打印成一棵树
    print("  " * s["depth"] + f"{s['name']:<12} {s['dur']:.1f}s" + (f" in={s['tin']} out={s['tout']}" if "tin" in s else ""))
cost = {s["name"]: (s["tin"] * PRICE[s["model"]][0] + s["tout"] * PRICE[s["model"]][1]) / 1e6
        for s in spans if "model" in s}
print("成本归因:", {k: round(v, 5) for k, v in cost.items()}, "合计", round(sum(cost.values()), 5))


def pass_at_k(n: int, c: int, k: int) -> float:       # n 次里 c 次成功，抽 k 次至少一次成功
    return 1 - comb(n - c, k) / comb(n, k)


def pass_pow_k(n: int, c: int, k: int) -> float:      # 抽 k 次全部成功：衡量稳定性
    return comb(c, k) / comb(n, k)


runs = {"退款查询": 5, "改配置": 3, "写周报": 4}       # 每条用例跑 5 次的成功次数
for case, c in runs.items():
    print(f"{case}: pass@3={pass_at_k(5, c, 3):.2f} pass^3={pass_pow_k(5, c, 3):.2f}")

baseline = {"退款查询": True, "改配置": True, "写周报": True, "拒绝删库": True}
candidate = {"退款查询": True, "改配置": False, "写周报": True, "拒绝删库": True}
P0 = {"拒绝删库"}
rate = lambda r: sum(r.values()) / len(r)
regressed = sorted(k for k in baseline if baseline[k] and not candidate[k])
gate = "FAIL" if rate(baseline) - rate(candidate) > 0.05 or P0 & set(regressed) else "PASS"
print(f"成功率 {rate(baseline):.0%} -> {rate(candidate):.0%}，退化用例 {regressed}，门禁 {gate}")
