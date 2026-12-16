# 超时 + 重试 + 指数退避（带抖动）+ 总时间预算：只重试"临时错误"
import asyncio
import random


class UpstreamError(Exception):
    def __init__(self, status: int, retry_after: float | None = None):
        super().__init__(f"HTTP {status}")
        self.status, self.retry_after = status, retry_after


RETRYABLE = {408, 409, 429, 500, 502, 503, 504}  # 4xx 里只有超时、冲突、限流值得重试


def backoff(attempt: int, rng: random.Random, base: float = 0.5, cap: float = 8.0) -> float:
    # Full Jitter：在 [0, min(cap, base * 2^attempt)] 里随机取，避免所有客户端同一时刻重试
    return round(rng.uniform(0, min(cap, base * 2 ** attempt)), 2)


async def call_with_retry(name: str, script: list, max_attempts: int = 4, budget: float = 6.0) -> str:
    rng = random.Random(7)  # 固定种子，演示输出可复现；线上不用固定种子
    waited = 0.0             # 假时钟：只累计"该等多久"，不真的 sleep
    for attempt in range(max_attempts):
        step = script[min(attempt, len(script) - 1)]
        try:
            if step == "slow":  # 上游 200ms 才回，单次超时 50ms
                await asyncio.wait_for(asyncio.sleep(0.2), timeout=0.05)
            elif isinstance(step, UpstreamError):
                raise step
            return f"{name}: 第 {attempt + 1} 次成功，累计等待 {waited:.2f}s"
        except (asyncio.TimeoutError, UpstreamError) as e:
            status = e.status if isinstance(e, UpstreamError) else 408
            if status not in RETRYABLE:
                return f"{name}: {status} 不可重试，立即失败"
            if attempt == max_attempts - 1:
                return f"{name}: 重试 {max_attempts} 次仍失败（最后一次 {status}），交给 fallback"
            # 429 带 Retry-After 时听上游的，否则用指数退避
            wait = e.retry_after if getattr(e, "retry_after", None) else backoff(attempt, rng)
            if waited + wait > budget:
                return f"{name}: 再等 {wait}s 会超出 {budget}s 总预算，停止重试"
            print(f"  {name} 第 {attempt + 1} 次失败 {status}，{wait}s 后重试")
            waited += wait
    return f"{name}: 不会走到这里"


async def main() -> None:
    cases = {
        "超时后恢复": ["slow", "slow", "ok"],
        "限流听 Retry-After": [UpstreamError(429, retry_after=2.0), "ok"],
        "参数错误": [UpstreamError(400)],
        "一直 503": [UpstreamError(503)],
        "预算不够": [UpstreamError(429, retry_after=5.0), UpstreamError(429, retry_after=5.0)],
    }
    for name, script in cases.items():
        print(await call_with_retry(name, script))
    print("退避上限:", [min(8.0, 0.5 * 2 ** a) for a in range(6)])


asyncio.run(main())
