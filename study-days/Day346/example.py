# 谈薪话术：先算清开价 / 目标 / 底线三个数，再决定 HR 每次报价怎么回（所有数字都是示例）
CURRENT_TOTAL = 230_100  # 现在的税前年包（第 345 天算出来的示例）
MARKET_MONTHLY = (30_000, 40_000)  # 示例：目标岗位月 base 区间，自己从 JD 和朋友处收集
MONTHS = 15  # 示例：12 + 3 个月年终

low_total = MARKET_MONTHLY[0] * MONTHS
high_total = MARKET_MONTHLY[1] * MONTHS
floor = max(round(CURRENT_TOTAL * 1.3), low_total)  # 底线：低于它就不换工作
target = (low_total + high_total) // 2  # 目标：区间中位
ask = min(round(target * 1.1), high_total)  # 开价：比目标高约 10%，给对方还价空间

def to_monthly(total: float) -> str:
    return f"{total / MONTHS / 1000:.1f}K×{MONTHS}"

print(f"底线 {floor:,}（{to_monthly(floor)}）｜目标 {target:,}（{to_monthly(target)}）｜开价 {ask:,}（{to_monthly(ask)}）")

def respond(offer_total: int, sign_on: int = 0) -> str:
    first_year = offer_total + sign_on  # 签字费只算第一年
    if offer_total >= target:
        return "接受，顺带确认职级、年终发放规则和调薪周期"
    if first_year >= target:
        return f"可以接受：第一年达到目标，但第二年起少 {target - offer_total:,}，签字费必须写进 Offer"
    if offer_total >= floor:
        gap = target - offer_total
        return f"还价：差目标 {gap:,}，请求 base 上调到 {to_monthly(target)}，或用签字费 {gap:,} 补齐"
    return f"婉拒但留口子：低于底线 {floor - offer_total:,}，说明期望区间，问能否走更高职级"

hr_rounds = [  # (HR 的说法, 年包, 签字费)
    ("第 1 次报价：28K×15", 28_000 * 15, 0),
    ("第 2 次报价：32K×15", 32_000 * 15, 0),
    ("第 3 次报价：33K×15 + 签字费 3 万", 33_000 * 15, 30_000),
    ("另一家：36K×15", 36_000 * 15, 0),
]
for say, total, sign_on in hr_rounds:
    print(f"- {say} = {total:,} → {respond(total, sign_on)}")

cap = round(CURRENT_TOTAL * 1.3)  # HR 常说"涨幅最多 30%"
print(f"HR 说涨幅上限 30%：只能给到 {cap:,}（{to_monthly(cap)}），比市场区间下限少 {low_total - cap:,}")
print("回应要点：按岗位市场价定薪，不按上家定薪；给出区间和依据，把话题从涨幅拉回岗位价值")
