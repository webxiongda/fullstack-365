# 错题本清零：按"关键词覆盖"给闭卷答案打分，答对升盒、答错回到 1 号盒，并排出下次复习日期（Leitner 盒子法）
from dataclasses import dataclass
from datetime import date, timedelta

INTERVAL = {1: 1, 2: 3, 3: 7, 4: 14}          # 盒子号 → 隔几天再复习；第 4 盒再答对算"清零"
TODAY = date(2027, 10, 8)                     # 固定日期，保证输出确定


@dataclass
class Card:
    q: str
    must: list[str]                           # 标准答案里必须出现的关键点
    box: int = 1


BOOK = [
    Card("幂等键怎么生成？", ["run_id", "step", "重试时不变"], box=3),
    Card("pass@k 和 pass^k 的区别？", ["至少一次", "全部成功", "稳定性"], box=2),
    Card("RRF 分数能当拒答阈值吗？", ["只排序", "Rerank 分数", "评测集"], box=1),
    Card("interrupt 恢复后什么会重复执行？", ["节点从头重跑", "副作用", "幂等"], box=4),
    Card("为什么不能只靠 Prompt 防注入？", ["指令和数据都是 token", "权限", "审批"], box=2),
]

# 今天闭卷的答案（示例）：用自己的话说，不要求逐字
ANSWERS = {
    "幂等键怎么生成？": "用 run_id 加 step 序号拼起来，重试时不变，下游按键去重",
    "pass@k 和 pass^k 的区别？": "pass@k 是 k 次里至少一次成功，pass^k 是 k 次全部成功",
    "RRF 分数能当拒答阈值吗？": "不能，RRF 只排序，阈值要用 Rerank 分数并在评测集上定",
    "interrupt 恢复后什么会重复执行？": "恢复时节点从头重跑，interrupt 之前的副作用会再执行，要幂等",
    "为什么不能只靠 Prompt 防注入？": "因为模型会听话",
}


def grade(card: Card, answer: str) -> tuple[float, list[str]]:
    missed = [k for k in card.must if k not in answer]
    return 1 - len(missed) / len(card.must), missed


cleared, plan = [], []
for card in BOOK:
    score, missed = grade(card, ANSWERS[card.q])
    passed = score >= 2 / 3                   # 3 个关键点至少说中 2 个
    old = card.box
    if passed and card.box == 4:
        cleared.append(card.q)
        print(f"✅ {card.q} 得分 {score:.2f}，第 4 盒答对 → 清零")
        continue
    card.box = min(card.box + 1, 4) if passed else 1
    nxt = TODAY + timedelta(days=INTERVAL[card.box])
    mark = "✅" if passed else "❌"
    tip = f"，漏了 {missed}" if missed else ""
    print(f"{mark} {card.q} 得分 {score:.2f}{tip}：{old} 盒 → {card.box} 盒，下次 {nxt}")
    plan.append((nxt, card.q))

print(f"今天清零 {len(cleared)} 道，剩余 {len(plan)} 道")
for d, q in sorted(plan):
    print(" ", d, q)
