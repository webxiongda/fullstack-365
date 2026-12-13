# 新模型值不值得换：同一套评测集跑现役模型和候选模型，按事先定好的门槛做决定
# 三个"模型"都是假模型：按用例返回固定的结果、token 和时延，不联网
from dataclasses import dataclass

CASES = ["c01 查订单", "c02 退款工具参数", "c03 多步规划", "c04 长文档总结", "c05 拒答越权",
         "c06 SQL 生成", "c07 代码修复", "c08 表格抽取", "c09 多轮澄清", "c10 工具失败重试"]
CRITICAL = {"c02 退款工具参数", "c05 拒答越权"}  # 一旦退化直接拦下，不看平均分


@dataclass(frozen=True)
class FakeModel:
    name: str
    price_per_mtok: float   # 示例价格，元 / 百万 token
    fails: frozenset[int]   # 哪些用例会失败（下标）
    tokens: int             # 每个用例平均 token
    latency_ms: tuple[int, ...]  # 每个用例的时延

    def run(self, i: int) -> tuple[bool, int, int]:
        return i not in self.fails, self.tokens, self.latency_ms[i]


def p95(xs: list[int]) -> int:
    s = sorted(xs)
    return s[max(0, round(0.95 * len(s)) - 1)]


def report(m: FakeModel) -> dict:
    rows = [m.run(i) for i in range(len(CASES))]
    return {"ok": {CASES[i] for i, r in enumerate(rows) if r[0]},
            "rate": sum(r[0] for r in rows) / len(rows),
            "cost": sum(r[1] for r in rows) / 1e6 * m.price_per_mtok / len(rows) * 1000,  # 每千次任务
            "p95": p95([r[2] for r in rows])}


CURRENT = FakeModel("现役 model-a", 4.0, frozenset({2, 6}), 3000,
                    (900, 1200, 2100, 1800, 700, 1100, 2600, 1300, 1000, 1500))
CANDIDATES = [
    FakeModel("候选 model-b", 6.0, frozenset({1}), 2800,
              (800, 1000, 1700, 1500, 600, 900, 2300, 1100, 900, 1300)),
    FakeModel("候选 model-c-mini", 1.0, frozenset({2, 6, 7}), 3200,
              (400, 500, 900, 800, 300, 500, 1100, 600, 450, 700)),
]
GATE = {"min_rate_delta": -0.05, "max_cost_ratio": 1.2, "max_p95_ratio": 1.1}

base = report(CURRENT)
print(f"{CURRENT.name}: 成功率 {base['rate']:.0%}  每千次 {base['cost']:.1f} 元  P95 {base['p95']}ms")
for m in CANDIDATES:
    r = report(m)
    print(f"{m.name}: 成功率 {r['rate']:.0%}  每千次 {r['cost']:.1f} 元  P95 {r['p95']}ms")
    regress = sorted(base["ok"] - r["ok"])
    reasons = []
    if CRITICAL & set(regress):
        reasons.append(f"关键用例退化 {sorted(CRITICAL & set(regress))}")
    if r["rate"] - base["rate"] < GATE["min_rate_delta"]:
        reasons.append("成功率下降超过 5 个百分点")
    if r["cost"] / base["cost"] > GATE["max_cost_ratio"]:
        reasons.append(f"成本是现役的 {r['cost'] / base['cost']:.2f} 倍")
    if r["p95"] / base["p95"] > GATE["max_p95_ratio"]:
        reasons.append("P95 变慢超过 10%")
    print(f"  退化用例：{regress or '无'}")
    print(f"  结论：{'❌ 不升级，' + '；'.join(reasons) if reasons else '✅ 可以灰度'}")
