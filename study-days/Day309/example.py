# 投递看板：按渠道算漏斗转化率，找出该跟进的投递，再按公司档位排出接下来几周的投递节奏
from dataclasses import dataclass

STAGES = ["投递", "回复", "一面", "二面", "offer"]


@dataclass(frozen=True)
class App:
    company: str
    tier: str     # A 首选 / B 次选 / C 练手
    channel: str  # 内推 / Boss / 官网
    stage: str    # 目前走到的最远阶段
    days: int     # 投出去几天了


# 示例数据：第 45 周第 1 天的看板（公司名用代号，换成你自己的真实记录）
APPS = [
    App("创业甲", "C", "Boss", "二面", 12), App("创业乙", "C", "Boss", "一面", 10),
    App("创业丙", "C", "Boss", "投递", 9), App("创业丁", "C", "Boss", "投递", 8),
    App("中厂甲", "B", "内推", "一面", 7), App("中厂乙", "B", "内推", "回复", 5),
    App("中厂丙", "B", "官网", "投递", 9), App("中厂丁", "B", "Boss", "回复", 4),
    App("大厂甲", "A", "内推", "回复", 3), App("大厂乙", "A", "官网", "投递", 6),
]


def reached(app: App, stage: str) -> bool:
    return STAGES.index(app.stage) >= STAGES.index(stage)


def funnel(apps: list[App]) -> str:
    counts = [sum(reached(a, s) for a in apps) for s in STAGES[:4]]
    rate = counts[1] / counts[0]  # 回复率 = 有回复的 / 投出去的
    return " → ".join(f"{s}{c}" for s, c in zip(STAGES, counts)) + f"，回复率 {rate:.0%}"


print("== 按渠道的漏斗 ==")
for ch in ["内推", "Boss", "官网"]:
    print(f"{ch}：{funnel([a for a in APPS if a.channel == ch])}")
print(f"合计：{funnel(APPS)}")

# 投出去超过 7 天还没回复的：换渠道再投一次（找内推）或者在 Boss 上追问一句
print("== 该跟进的 ==")
for a in sorted(APPS, key=lambda a: -a.days):
    if a.stage == "投递" and a.days > 7:
        tip = "找内推重投" if a.channel != "内推" else "私信内推人问进度"
        print(f"{a.company}（{a.tier} 档，{a.channel}，{a.days} 天无回复）→ {tip}")

# 投递节奏：先 C 档练手拿反馈，再 B 档，A 档等改完两轮简历和题库再投
PLAN = {"C": (1, 6), "B": (2, 6), "A": (3, 4)}  # 档位 → (从第几周开始, 每周投几家)
POOL = {"C": 14, "B": 10, "A": 6}                # 每个档位还没投的公司数
print("== 接下来 4 周的投递节奏 ==")
left = dict(POOL)
for week in range(1, 5):
    row = []
    for tier, (start, per_week) in PLAN.items():
        n = min(per_week, left[tier]) if week >= start else 0
        left[tier] -= n
        row.append(f"{tier} 档 {n} 家")
    print(f"第 {44 + week} 周：" + "，".join(row) + f"，合计 {sum(int(r.split()[2]) for r in row)} 家")
print("4 周后剩余：", left)
