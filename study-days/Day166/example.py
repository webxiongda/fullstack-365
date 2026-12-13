# 多 Agent 的账：成功率会连乘、token 会翻倍，所以要算清楚"多花的钱换来了多少成功率"
PRICE_PER_1K = 0.002   # 假设每 1K token 0.002 元（只为演示量级）


def chain_success(p: float, n: int, retries: int = 0) -> float:
    # 每一步成功率 p，允许重试 retries 次；n 步串行，必须全部成功
    step = 1 - (1 - p) ** (retries + 1)
    return step ** n


print("1) 串行链路的成功率（每步 95%）")
for n in (1, 3, 5, 10):
    print(f"   {n:>2} 步: 不重试 {chain_success(0.95, n):.1%}，每步可重试 1 次 {chain_success(0.95, n, 1):.1%}")


def single_agent_tokens(turns: int, sys: int = 1500, per_turn: int = 600) -> int:
    # 单 Agent：一个上下文越滚越长，每轮输入 = 系统提示 + 之前所有轮
    return sum(sys + per_turn * i for i in range(1, turns + 1))


def multi_agent_tokens(workers: int, turns_each: int, sys: int = 1500, per_turn: int = 600,
                       handoff: int = 800) -> int:
    # Supervisor 每次调度都读一遍汇总；每个子 Agent 有自己的系统提示，还要收一份交接上下文
    sup = sum(sys + handoff * i for i in range(1, workers + 2))
    each = sum(sys + handoff + per_turn * i for i in range(1, turns_each + 1))
    return sup + workers * each


single = single_agent_tokens(turns=9)
multi = multi_agent_tokens(workers=3, turns_each=3)
print("2) 同一个任务的 token")
print(f"   单 Agent 9 轮: {single} token，约 {single / 1000 * PRICE_PER_1K:.3f} 元")
print(f"   Supervisor + 3 个子 Agent 各 3 轮: {multi} token，约 {multi / 1000 * PRICE_PER_1K:.3f} 元")
print(f"   多 Agent / 单 Agent = {multi / single:.2f} 倍")

print("3) 值不值：每个任务成功的业务价值 5 元（成功率是评测集上的假设值）")
for name, succ, tokens in [("单 Agent", 0.70, single), ("多 Agent", 0.82, multi)]:
    cost = tokens / 1000 * PRICE_PER_1K
    print(f"   {name}: 成功率 {succ:.0%}，单次成本 {cost:.3f} 元，期望收益 {succ * 5 - cost:.3f} 元")


class Budget:
    # 稳定性兜底：一次 Run 的 token 预算 + 子 Agent 调用次数上限，超了就熔断
    def __init__(self, max_tokens: int, max_calls: int) -> None:
        self.max_tokens, self.max_calls, self.tokens, self.calls = max_tokens, max_calls, 0, 0

    def charge(self, agent: str, tokens: int) -> str:
        if self.calls + 1 > self.max_calls or self.tokens + tokens > self.max_tokens:
            return f"熔断：{agent} 想再用 {tokens}，已用 {self.tokens}/{self.max_tokens}，调用 {self.calls}/{self.max_calls}"
        self.tokens, self.calls = self.tokens + tokens, self.calls + 1
        return f"{agent} 扣 {tokens}，累计 {self.tokens}"


print("4) 预算熔断")
b = Budget(max_tokens=12000, max_calls=4)
for agent, t in [("supervisor", 2300), ("researcher", 4200), ("coder", 4500), ("reviewer", 3000)]:
    print("  ", b.charge(agent, t))
