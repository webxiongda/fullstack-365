# 首 Token 时延（TTFT）与吞吐：用可注入的假时钟埋点，再用简化模型看并发怎么影响两者
import math


class FakeClock:
    """线上用 time.perf_counter()，测试和演示注入假时钟，结果每次都一样"""

    def __init__(self) -> None:
        self.ms = 0

    def now(self) -> int:
        return self.ms

    def sleep(self, ms: int) -> None:
        self.ms += ms


def fake_stream(clock: FakeClock, prompt_tokens: int, out_tokens: int, tpot: int):
    clock.sleep(80 + prompt_tokens // 10)  # 网关 + 网络 80ms，prefill 和 prompt 长度成正比
    yield "tok"
    for _ in range(out_tokens - 1):
        clock.sleep(tpot)  # decode：每个 token 的生成间隔
        yield "tok"


def measure(clock: FakeClock, stream) -> dict:
    """埋点逻辑：从发出请求到第一个 delta 是 TTFT，之后的平均间隔是 TPOT"""
    start, first, n = clock.now(), None, 0
    for _ in stream:
        n += 1
        if first is None:
            first = clock.now() - start
    total = clock.now() - start
    return {"ttft_ms": first, "tpot_ms": round((total - first) / (n - 1), 1), "total_ms": total, "tokens": n}


def p(values: list[int], q: float) -> int:  # 最近秩法求分位数：P50 / P95
    s = sorted(values)
    return s[math.ceil(q * len(s)) - 1]


print("== 1. 埋点：prompt 长度对首 token 的影响（输出 200 token）")
for prompt in (2000, 8000):
    clock = FakeClock()
    print(f"  prompt {prompt}:", measure(clock, fake_stream(clock, prompt, 200, tpot=25)))
print("  不开流式：用户要等 total_ms 才看到第一个字；开流式只等 ttft_ms")

print("== 2. 8 个请求同时到达，服务端并发槽位不同（prompt 2000，输出 200）")
PREFILL, OUT, REQS = 280, 200, 8
for slots in (1, 2, 4, 8):
    tpot = 20 + 4 * (slots - 1)  # 批越大，单个用户每个 token 越慢，但总吞吐更高
    wave = PREFILL + (OUT - 1) * tpot  # 一批请求从开始到结束的时间
    ttfts = [(i // slots) * wave + PREFILL for i in range(REQS)]  # 排在后面批次的要先排队
    makespan = math.ceil(REQS / slots) * wave
    print(f"  槽位 {slots}: TTFT P50={p(ttfts, 0.5)}ms P95={p(ttfts, 0.95)}ms "
          f"TPOT={tpot}ms 单用户 {1000 // tpot} tok/s 总吞吐 {REQS * OUT * 1000 // makespan} tok/s")

print("== 3. 平均值会骗人")
ttfts = [300] * 18 + [4000, 9000]
print(f"  平均 {sum(ttfts) // len(ttfts)}ms，P50 {p(ttfts, 0.5)}ms，P95 {p(ttfts, 0.95)}ms，最慢 {max(ttfts)}ms")
