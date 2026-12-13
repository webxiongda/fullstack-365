# 年总包计算器：税前总包、五险一金、个税、到手现金、公积金双边（所有参数都是示例，以当年政策为准）
from dataclasses import dataclass

ANNUAL = [(36000, 0.03, 0), (144000, 0.10, 2520), (300000, 0.20, 16920), (420000, 0.25, 31920),
          (660000, 0.30, 52920), (960000, 0.35, 85920), (float("inf"), 0.45, 181920)]  # 综合所得年度税率表
BONUS = [(3000, 0.03, 0), (12000, 0.10, 210), (25000, 0.20, 1410), (35000, 0.25, 2660),
         (55000, 0.30, 4410), (80000, 0.35, 7160), (float("inf"), 0.45, 15160)]  # 年终奖单独计税：按 /12 后查月度表
SOCIAL_RATE = 0.103  # 示例：个人养老 8% + 医疗 2% + 失业 0.3%
BASE_CAP = 24000  # 示例：缴费基数上限，真实数字以武汉当年公布为准

@dataclass
class Offer:
    name: str
    monthly: float  # 月 base
    bonus_months: float  # 年终几个月（"15 薪"通常是 12 + 3）
    perf: float = 1.0  # 绩效系数
    stock_total: float = 0  # 股票授予总价值（按授予价）
    vest_years: int = 4
    sign_on: float = 0  # 签字费，只有第一年有
    fund_rate: float = 0.12  # 公积金比例，个人和公司各交这么多
    base_ratio: float = 1.0  # 社保按月 base 的多少比例交（有的公司按最低基数交）

def tax(amount: float, table: list[tuple[float, float, float]]) -> float:
    for top, rate, quick in table:
        if amount <= top:
            return max(amount * rate - quick, 0)
    return 0

def bonus_tax(bonus: float) -> float:
    # 全年一次性奖金单独计税：用 奖金/12 找税率，但税额 = 奖金全额 × 税率 - 速算扣除数（只减一次）
    for top, rate, quick in BONUS:
        if bonus / 12 <= top:
            return max(bonus * rate - quick, 0)
    return 0

def calc(o: Offer) -> dict[str, float]:
    base = min(o.monthly * o.base_ratio, BASE_CAP)
    personal = base * (SOCIAL_RATE + o.fund_rate) * 12  # 个人交的社保 + 公积金
    fund_both = base * o.fund_rate * 2 * 12  # 公积金账户一年进账（个人 + 公司）
    salary = o.monthly * 12 + o.sign_on  # 签字费按并入工资处理
    taxable = max(salary - personal - 60000, 0)  # 每年 6 万减除费用，专项附加扣除这里按 0
    bonus = o.monthly * o.bonus_months * o.perf
    t = tax(taxable, ANNUAL) + bonus_tax(bonus)
    cash_pre = salary + bonus
    stock = o.stock_total / o.vest_years if o.stock_total else 0
    return {"税前现金": cash_pre, "股票/年": stock, "税前总包": cash_pre + stock, "个人五险一金": personal,
            "个税": t, "到手现金": cash_pre - personal - t, "公积金双边": fund_both}

offers = [
    Offer("现在(示例)", 17700, 1, fund_rate=0.08),
    Offer("Offer A(示例)", 30000, 3),
    Offer("Offer B(示例)", 28000, 4, perf=0.8, stock_total=200000, sign_on=30000),
    Offer("Offer C(示例)", 33000, 1, fund_rate=0.05, base_ratio=0.3),
]
rows = {o.name: calc(o) for o in offers}
keys = list(next(iter(rows.values())))
print("| 项目(元/年) | " + " | ".join(rows) + " |")
print("|---" * (len(rows) + 1) + "|")
for k in keys:
    print(f"| {k} | " + " | ".join(f"{r[k]:,.0f}" for r in rows.values()) + " |")
now = rows["现在(示例)"]["税前总包"]
for name, r in list(rows.items())[1:]:
    print(f"{name} 税前总包涨幅 {r['税前总包'] / now - 1:.0%}，到手现金 + 公积金 {r['到手现金'] + r['公积金双边']:,.0f}")
print(f"年终奖临界点: 36000 元交税 {bonus_tax(36000):,.1f}，36001 元交税 {bonus_tax(36001):,.1f}")
