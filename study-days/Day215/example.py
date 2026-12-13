# 在线 A/B：用固定的线上数据算显著性、置信区间、样本比例检查（SRM）、护栏指标和所需样本量
from math import ceil, sqrt
from statistics import NormalDist

N = NormalDist()
# 线上一周的数据（固定值）：成功 = 用户点了"已解决"且没有转人工
A = {"name": "A 现网 prompt-v3", "n": 1200, "ok": 816, "cost": 0.210, "p95_s": 18.0}
B = {"name": "B 新版 prompt-v4", "n": 1180, "ok": 850, "cost": 0.226, "p95_s": 24.5}

def two_prop_z(a: dict, b: dict) -> tuple[float, float, float, float]:
    p1, p2 = a["ok"] / a["n"], b["ok"] / b["n"]
    pool = (a["ok"] + b["ok"]) / (a["n"] + b["n"])                  # H0 下两组成功率相同
    z = (p2 - p1) / sqrt(pool * (1 - pool) * (1 / a["n"] + 1 / b["n"]))
    p_value = 2 * (1 - N.cdf(abs(z)))                                # 双侧检验
    se = sqrt(p1 * (1 - p1) / a["n"] + p2 * (1 - p2) / b["n"])       # 差值的标准误（不合并）
    return p2 - p1, z, p_value, se

def srm_p(a: dict, b: dict) -> float:
    # 样本比例检查：设计是 50/50 分流，实际差太多说明分流或埋点有 bug，结果不可信
    exp = (a["n"] + b["n"]) / 2
    chi2 = ((a["n"] - exp) ** 2 + (b["n"] - exp) ** 2) / exp
    return 2 * (1 - N.cdf(sqrt(chi2)))                               # 自由度 1 的卡方 = z 的平方

def sample_size(p1: float, lift: float, alpha: float = 0.05, power: float = 0.8) -> int:
    p2, za, zb = p1 + lift, N.inv_cdf(1 - alpha / 2), N.inv_cdf(power)
    var = p1 * (1 - p1) + p2 * (1 - p2)
    return ceil((za + zb) ** 2 * var / lift ** 2)                    # 每组需要的样本数

diff, z, p, se = two_prop_z(A, B)
print(f"{A['name']}: {A['ok'] / A['n']:.1%}   {B['name']}: {B['ok'] / B['n']:.1%}")
print(f"差值 {diff:+.2%}  z={z:.2f}  p={p:.4f}  95% 区间 [{diff - 1.96 * se:+.2%}, {diff + 1.96 * se:+.2%}]")
print(f"SRM 检查 p={srm_p(A, B):.3f} ->", "分流正常" if srm_p(A, B) > 0.01 else "分流异常，结果作废")
guards = {"单任务成本": (A["cost"], B["cost"], 0.10), "P95 时延": (A["p95_s"], B["p95_s"], 0.20)}
for k, (va, vb, limit) in guards.items():
    change = vb / va - 1
    print(f"护栏 {k}: {va} -> {vb} ({change:+.1%}) 上限 +{limit:.0%}", "✅" if change <= limit else "❌")
print("每组至少需要样本（检测 +4 个百分点）:", sample_size(0.68, 0.04))
print("每组至少需要样本（检测 +1 个百分点）:", sample_size(0.68, 0.01))
