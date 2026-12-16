# Token 计数与成本：调用前估算、调用后按 usage 精确记账、多轮 Agent 的成本为什么涨得快
from decimal import ROUND_HALF_UP, Decimal

# 每百万 token 的价格（元），数字是虚构的，真实价格以厂商官网为准
PRICES = {
    "big-model": {"input": Decimal("4.00"), "cached": Decimal("1.00"), "output": Decimal("16.00")},
    "mini-model": {"input": Decimal("0.30"), "cached": Decimal("0.075"), "output": Decimal("1.20")},
}
M = Decimal(1_000_000)


def cost(model: str, prompt: int, completion: int, cached: int = 0) -> Decimal:
    p = PRICES[model]
    # 命中缓存的输入按缓存价算，其余输入按原价，输出单独算（输出通常贵好几倍）
    yuan = ((prompt - cached) * p["input"] + cached * p["cached"] + completion * p["output"]) / M
    return yuan.quantize(Decimal("0.000001"), rounding=ROUND_HALF_UP)  # 钱用 Decimal，别用 float


def estimate(text: str) -> int:
    # 调用前的粗估：中文约 1 字 1 token，英文约 4 个字符 1 token；精确值以 API 返回的 usage 为准
    cjk = sum(1 for ch in text if "\u4e00" <= ch <= "\u9fff")
    return cjk + (len(text) - cjk + 3) // 4


def estimate_messages(messages: list[dict]) -> int:
    return sum(estimate(m["content"]) + 4 for m in messages) + 3  # 每条消息有几个格式 token 的开销


msgs = [{"role": "system", "content": "你是 YokeAgent 的周报助手"},
        {"role": "user", "content": "根据下面的提交记录写周报：feat: add redis cache; fix: jwt exp"}]
print("调用前估算输入 token:", estimate_messages(msgs))

# 调用后按 API 返回的 usage 记账（prompt_tokens_details.cached_tokens 是缓存命中的部分）
usages = [("big-model", 1200, 300, 0), ("big-model", 1500, 200, 1024), ("mini-model", 1500, 200, 0)]
for model, p, c, cached in usages:
    print(f"{model:<10} 输入 {p}（缓存 {cached}）输出 {c} -> {cost(model, p, c, cached)} 元")

# Agent 每一轮都要把完整历史重新发一遍：每轮新增 500 token，输入 token 是累加的
history, total_prompt = 800, 0
for step in range(1, 6):
    total_prompt += history
    print(f"第 {step} 轮 发送 {history} token，累计输入 {total_prompt}")
    history += 500
print("5 轮累计成本:", cost("big-model", total_prompt, 5 * 200), "元")

DAILY_BUDGET = Decimal("0.05")  # 每个用户每天的额度


def check_budget(spent: Decimal, model: str, est_prompt: int, max_output: int) -> str:
    worst = cost(model, est_prompt, max_output)  # 按最坏情况（输出打满 max_tokens）预扣
    return "放行" if spent + worst <= DAILY_BUDGET else f"拒绝：预计 {worst} 元，今天已用 {spent} 元"


print(check_budget(Decimal("0.01"), "big-model", 2000, 1000))
print(check_budget(Decimal("0.04"), "big-model", 2000, 1000))
print(check_budget(Decimal("0.04"), "mini-model", 2000, 1000))
