# 小模型路由：全用大模型 / 全用小模型 / 规则路由 / 级联（小模型先做，校验不过再升级），比较成功率和成本
PRICE = {"small": 0.3, "large": 4.0}                   # 每次调用的假价格（分）
LATENCY = {"small": 400, "large": 1800}                # 每次调用的假耗时（ms）

# 评测任务：(名字, 类型, 难度 1～3)。真实项目里类型由意图分类给出，难度是评测集标注，线上看不到
TASKS = [("问营业时间", "faq", 1), ("问退货政策", "faq", 1), ("提取订单号", "extract", 1), ("提取地址", "extract", 2),
         ("闲聊问候", "chitchat", 1), ("总结工单", "summary", 2), ("多步退款", "agent", 3), ("对比套餐", "reason", 3),
         ("改写邮件", "summary", 1), ("排查报错", "agent", 3)]


def fake_model(model: str, difficulty: int) -> dict:
    # 假模型：小模型只能稳定做难度 1；大模型都能做。输出带 JSON 是否合法，用来做确定性校验
    ok = difficulty <= (3 if model == "large" else 1)
    return {"ok": ok, "valid_json": ok or model == "large"}


def by_rule(kind: str) -> str:
    return "small" if kind in {"faq", "extract", "chitchat"} else "large"   # 简单类型走小模型


def solve(strategy: str, kind: str, difficulty: int) -> tuple[bool, float, int, list[str]]:
    if strategy == "cascade":
        first = fake_model("small", difficulty)
        if first["valid_json"]:                    # 校验通过（Schema / 规则 / 打分）就直接用
            return first["ok"], PRICE["small"], LATENCY["small"], ["small"]
        second = fake_model("large", difficulty)   # 校验失败：升级到大模型重做
        return second["ok"], PRICE["small"] + PRICE["large"], LATENCY["small"] + LATENCY["large"], ["small", "large"]
    model = {"all_large": "large", "all_small": "small"}.get(strategy) or by_rule(kind)
    return fake_model(model, difficulty)["ok"], PRICE[model], LATENCY[model], [model]


print(f"{'策略':<10}{'成功':>6}{'总成本(分)':>12}{'平均时延':>10}{'小模型占比':>10}")
for strategy in ["all_large", "all_small", "rule", "cascade"]:
    rows = [solve(strategy, kind, d) for _, kind, d in TASKS]
    ok = sum(r[0] for r in rows)
    cost = sum(r[1] for r in rows)
    lat = sum(r[2] for r in rows) // len(rows)
    small_only = sum(r[3] == ["small"] for r in rows)
    print(f"{strategy:<12}{ok:>4}/10{cost:>12.1f}{lat:>10}ms{small_only:>10}/10")

wrong = [name for name, kind, d in TASKS if by_rule(kind) == "small" and not fake_model("small", d)["ok"]]
print("规则路由翻车的任务:", wrong, "→ 类型简单不等于题目简单，需要校验兜底")
