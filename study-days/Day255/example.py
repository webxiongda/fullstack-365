# Token 与成本看板：从 generation 记录里算钱，按租户 / 模型汇总，算缓存省了多少，检查预算
from collections import defaultdict
from decimal import ROUND_HALF_UP, Decimal

# 示例价格（美元 / 百万 token），真实价格以厂商官网为准，存配置表，按生效日期取
PRICES = {
    "big-4o": {"input": Decimal("2.50"), "cached": Decimal("1.25"), "output": Decimal("10.00")},
    "mini": {"input": Decimal("0.15"), "cached": Decimal("0.075"), "output": Decimal("0.60")},
}
BUDGET = {"t-acme": Decimal("0.05"), "t-wuhan": Decimal("0.015")}  # 每个租户本周期预算（美元）

# 每条记录 = 一个 generation span 的 usage（tenant, run, model, 输入, 其中命中缓存, 输出）
CALLS = [
    ("t-acme", "run-1", "big-4o", 12000, 8000, 800), ("t-acme", "run-1", "mini", 3000, 0, 200),
    ("t-acme", "run-2", "big-4o", 9000, 0, 1500), ("t-wuhan", "run-3", "mini", 40000, 30000, 2000),
    ("t-wuhan", "run-4", "big-4o", 2000, 0, 300), ("t-acme", "run-5", "mini", 5000, 4000, 100),
]
M = Decimal(1_000_000)


def cost(model: str, inp: int, cached: int, out: int) -> Decimal:
    p = PRICES[model]
    return ((inp - cached) * p["input"] + cached * p["cached"] + out * p["output"]) / M


def usd(x: Decimal) -> str:
    return "$" + str(x.quantize(Decimal("0.00001"), rounding=ROUND_HALF_UP))


by_tenant: dict[str, Decimal] = defaultdict(Decimal)
by_model: dict[str, Decimal] = defaultdict(Decimal)
by_run: dict[str, Decimal] = defaultdict(Decimal)
saved = Decimal(0)
tokens = 0
for tenant, run, model, inp, cached, out in CALLS:
    c = cost(model, inp, cached, out)
    by_tenant[tenant] += c
    by_model[model] += c
    by_run[run] += c
    saved += cached * (PRICES[model]["input"] - PRICES[model]["cached"]) / M
    tokens += inp + out

total = sum(by_tenant.values())
print(f"总 token {tokens}，总成本 {usd(total)}，缓存省下 {usd(saved)}")
print("== 按模型")
for model, c in sorted(by_model.items(), key=lambda kv: -kv[1]):
    share = int(c / total * 100)
    print(f"{model:<7} {usd(c):>9} {'█' * (share // 5):<20} {share}%")
print("== 最贵的 2 次 Run")
for run, c in sorted(by_run.items(), key=lambda kv: -kv[1])[:2]:
    print(run, usd(c))
print("== 预算检查")
for tenant, c in sorted(by_tenant.items()):
    ratio = c / BUDGET[tenant]
    state = "超预算，熔断新任务" if ratio >= 1 else ("告警：超过 80%" if ratio >= Decimal("0.8") else "正常")
    print(f"{tenant:<8} 已用 {usd(c)} / {usd(BUDGET[tenant])} ({int(ratio * 100)}%) -> {state}")
