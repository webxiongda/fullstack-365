# AI 客服的分流漏斗：规则兜底 → FAQ 缓存 → RAG 机器人（看置信度）→ 转人工（按优先级排队）
import heapq

FAQ = {"怎么开发票": "订单详情页 → 申请开票", "几点发货": "下午 4 点前下单当天发"}
HUMAN_WORDS = ("人工", "投诉", "律师")


def fake_classify(text: str) -> tuple[str, float]:
    # 假的意图模型：真实项目是小模型或 LLM 结构化输出，返回意图和置信度
    rules = [("退款", "refund", 0.92), ("物流", "logistics", 0.88), ("优惠", "promo", 0.81),
             ("尺码", "size", 0.64)]
    for word, intent, conf in rules:
        if word in text:
            return intent, conf
    return "chitchat", 0.30


def route(text: str, amount: int = 0) -> tuple[str, str]:
    if any(w in text for w in HUMAN_WORDS):
        return "human", "用户要求人工 / 投诉"                  # 第 1 层：规则，永远最先判断
    if text in FAQ:
        return "faq", FAQ[text]                                   # 第 2 层：高频问题直接命中，不调大模型
    intent, conf = fake_classify(text)
    if intent == "refund" and amount > 500:
        return "human", f"退款 {amount} 元超过机器人权限"          # 涉及钱：机器人只处理小额
    if intent == "chitchat":
        return "bot", "寒暄模板回复，不检索"
    if conf < 0.7:
        return "human", f"{intent} 置信度 {conf} 太低"
    return "bot", f"RAG 回答（{intent}，{conf}）"


MSGS = [("怎么开发票", 0, False), ("我的物流到哪了", 0, False), ("退款 99 元的订单", 99, False),
        ("退款 1299 元", 1299, True), ("这件尺码偏大吗", 0, False), ("几点发货", 0, False),
        ("我要投诉快递员", 0, True), ("有什么优惠券", 0, False), ("你好呀", 0, False)]
stats: dict[str, int] = {"faq": 0, "bot": 0, "human": 0}
human_queue: list[tuple[int, int, str]] = []
for i, (text, amount, vip) in enumerate(MSGS):
    path, why = route(text, amount)
    stats[path] += 1
    print(f"{text} -> {path}：{why}")
    if path == "human":
        prio = 0 if "投诉" in why or vip else 1                    # 投诉和 VIP 先接
        heapq.heappush(human_queue, (prio, i, text))
print("人工接待顺序:", [heapq.heappop(human_queue)[2] for _ in range(len(human_queue))])
total = len(MSGS)
print("分流占比:", {k: f"{v / total:.0%}" for k, v in stats.items()})

# 坐席估算：每天 10 万会话，高峰小时占 12%，人工每单平均 6 分钟，坐席利用率 80%
daily, peak_share, aht_min, occupancy = 100_000, 0.12, 6, 0.8
for human_rate in (1.0, stats["human"] / total):
    peak_sessions = daily * peak_share * human_rate
    seats = peak_sessions * aht_min / 60 / occupancy
    print(f"人工占比 {human_rate:.0%}：高峰每小时 {peak_sessions:,.0f} 单，需要坐席 {seats:,.0f} 人")
