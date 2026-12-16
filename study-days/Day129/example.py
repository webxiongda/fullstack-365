# 模型路由 + Fallback 链 + 熔断器：选对模型，挂了自动换，连续失败就先别打它
from dataclasses import dataclass, field

MODELS = {  # 名称: (上下文窗口, 每百万输入 token 的示例价格)
    "small": (32_000, 1), "large": (128_000, 10), "long": (1_000_000, 15),
}


def route(task: str, prompt_tokens: int) -> list[str]:
    # 规则路由：简单任务用便宜模型，窗口不够的直接跳过，返回按优先级排的候选链
    prefer = {"classify": ["small", "large"], "code": ["large", "long"], "chat": ["large", "small"]}[task]
    chain = [m for m in prefer + ["long"] if MODELS[m][0] >= prompt_tokens * 1.2]  # 留 20% 给输出
    return list(dict.fromkeys(chain))  # 去重且保持顺序


@dataclass
class Breaker:
    """熔断器：closed 正常 → 连续失败 3 次 open（30s 内直接跳过）→ 到点 half_open 放一个探测请求"""
    fails: int = 0
    opened_at: float | None = None
    def state(self, now: float) -> str:
        if self.opened_at is None:
            return "closed"
        return "half_open" if now - self.opened_at >= 30 else "open"
    def record(self, ok: bool, now: float) -> None:
        if ok:
            self.fails, self.opened_at = 0, None
        else:
            self.fails += 1
            if self.fails >= 3 or self.opened_at is not None:  # half_open 探测失败立刻再打开
                self.opened_at = now


@dataclass
class Gateway:
    health: dict[str, bool]                      # 假上游：True 正常，False 返回 503
    breakers: dict[str, Breaker] = field(default_factory=lambda: {m: Breaker() for m in MODELS})
    def chat(self, task: str, tokens: int, now: float) -> str:
        tried = []
        for m in route(task, tokens):
            st = self.breakers[m].state(now)
            if st == "open":
                tried.append(f"{m}(熔断跳过)")
                continue
            ok = self.health[m]
            self.breakers[m].record(ok, now)
            if ok:
                return " → ".join(tried + [f"{m}({st} 成功)"])
            tried.append(f"{m}(503)")
        return " → ".join(tried + ["全部失败，返回降级提示"])


print("classify 2k:", route("classify", 2_000))
print("code 200k:", route("code", 200_000))
print("chat 900k:", route("chat", 900_000))
gw = Gateway(health={"small": True, "large": False, "long": True})
for t in [0, 1, 2, 3, 10]:
    print(f"t={t:>2}s", gw.chat("chat", 5_000, now=t))
gw.health["large"] = True  # 上游恢复
print("t=33s", gw.chat("chat", 5_000, now=33), "| large 状态:", gw.breakers["large"].state(33))
print("t=34s", gw.chat("chat", 5_000, now=34), "| large 状态:", gw.breakers["large"].state(34))
