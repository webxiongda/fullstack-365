# 统一模型网关的请求主链路：租户配额预检 → 按别名路由 → 熔断 + Fallback → 统一响应 + 计费
from dataclasses import dataclass, field

ROUTES = {"chat-default": ["openai:gpt-4o-mini", "deepseek:deepseek-chat"]}   # 业务只认别名
PRICE = {"openai": 0.15, "deepseek": 0.10}                 # 每 1K token 的价格（假数据，单位分）
FAIL_AT = {"openai": {2, 3, 4}}                             # 假厂商：openai 第 2～4 次调用超时


@dataclass
class Breaker:
    fails: int = 0
    open_until: int = -1                                    # -1 表示从没跳过闸

    def state(self, now: int) -> str:
        if now < self.open_until:
            return "open"
        return "half_open" if self.open_until >= 0 else "closed"

    def record(self, ok: bool, now: int) -> None:
        if ok:                                              # 成功一次就恢复 closed
            self.fails, self.open_until = 0, -1
            return
        self.fails += 1
        if self.state(now) == "half_open" or self.fails >= 2:   # 连续失败 2 次 / 试探失败 → 跳闸 10 秒
            self.open_until, self.fails = now + 10, 0


@dataclass
class Gateway:
    tpm: dict[str, int]                                     # 每个租户每分钟 token 上限
    used: dict[tuple[str, int], int] = field(default_factory=dict)
    breakers: dict[str, Breaker] = field(default_factory=dict)
    calls: dict[str, int] = field(default_factory=dict)
    bill: dict[str, float] = field(default_factory=dict)

    def provider_call(self, provider: str) -> bool:
        self.calls[provider] = self.calls.get(provider, 0) + 1
        return self.calls[provider] not in FAIL_AT.get(provider, set())

    def chat(self, now: int, tenant: str, alias: str, tokens: int) -> str:
        minute = (tenant, now // 60)
        if self.used.get(minute, 0) + tokens > self.tpm[tenant]:
            return "429 租户配额不足（没打到厂商）"
        tried = []
        for target in ROUTES[alias]:
            provider, model = target.split(":")
            br = self.breakers.setdefault(provider, Breaker())
            state = br.state(now)
            if state == "open":
                tried.append(f"{provider}熔断中")
                continue
            ok = self.provider_call(provider)
            br.record(ok, now)
            if ok:
                self.used[minute] = self.used.get(minute, 0) + tokens
                self.bill[tenant] = self.bill.get(tenant, 0) + tokens / 1000 * PRICE[provider]
                return f"200 {model}" + (f"（{'，'.join(tried)}）" if tried else "")
            tried.append(f"{provider}{'试探' if state == 'half_open' else ''}超时")
        return "503 所有厂商不可用：" + "，".join(tried)


gw = Gateway(tpm={"acme": 20_000, "globex": 5_000})
REQUESTS = [(0, "acme", 3000), (1, "acme", 3000), (2, "acme", 3000), (3, "globex", 3000),
            (4, "globex", 3000), (5, "acme", 3000), (16, "acme", 3000), (61, "globex", 3000)]
for now, tenant, tokens in REQUESTS:
    print(f"t={now:>2}s {tenant:<6} -> {gw.chat(now, tenant, 'chat-default', tokens)}")
print("openai 熔断器:", gw.breakers["openai"].state(61), "| 厂商调用次数:", dict(sorted(gw.calls.items())))
print("租户账单(分):", {k: round(v, 2) for k, v in sorted(gw.bill.items())})
