# Agent 时延拆解：假时钟 + 假模型跑 20 次任务，按环节汇总耗时，算 P50 / P95，找出最该优化的地方
import math
from collections import defaultdict


class FakeClock:
    def __init__(self) -> None:
        self.now = 0                                   # 毫秒，只有调用 advance 才会走

    def advance(self, ms: int) -> None:
        self.now += ms


clock = FakeClock()
spans: list[tuple[int, str, int]] = []               # (run_id, 环节, 耗时 ms)


def span(run: int, kind: str, ms: int) -> None:
    start = clock.now
    clock.advance(ms)
    spans.append((run, kind, clock.now - start))


def fake_llm(run: int, kind: str, in_tokens: int, out_tokens: int) -> None:
    ttft = 300 + in_tokens // 20                       # 首 token：随输入变长而变慢（prefill）
    decode = out_tokens * 1000 // 50                   # 生成：50 token/s，输出越长越慢
    span(run, kind + ".ttft", ttft)
    span(run, kind + ".decode", decode)


for run in range(20):
    span(run, "queue", 50 if run % 5 else 400)         # 每 5 个任务有 1 个排队久
    span(run, "retrieval", 120)
    fake_llm(run, "llm_plan", in_tokens=3000, out_tokens=60)
    for i in range(3):                                 # 三个工具串行调用
        ms = 200 + (run * 37 + i * 53) % 150
        if run in (7, 13) and i == 1:
            ms += 2000                                 # 两次工具超时后重试，制造长尾
        span(run, "tool", ms)
    fake_llm(run, "llm_answer", in_tokens=5000, out_tokens=400)

per_run: dict[int, int] = defaultdict(int)
per_kind: dict[str, int] = defaultdict(int)
for run, kind, ms in spans:
    per_run[run] += ms
    per_kind[kind] += ms


def pct(values: list[int], p: float) -> int:
    s = sorted(values)
    return s[math.ceil(p * len(s)) - 1]                # nearest-rank 法，结果一定是真实出现过的值


totals = list(per_run.values())
print(f"总耗时 P50={pct(totals, 0.5)}ms  P95={pct(totals, 0.95)}ms  最大={max(totals)}ms")
all_ms = sum(per_kind.values())
for kind, ms in sorted(per_kind.items(), key=lambda kv: -kv[1]):
    print(f"  {kind:<18} 平均 {ms // 20:>5}ms  占比 {ms / all_ms:5.1%}")
# 长尾分析：最慢的任务比中位数任务多出来的时间花在哪
order = sorted(per_run, key=lambda r: (per_run[r], r))
slow, mid = order[-1], order[len(order) // 2 - 1]        # mid 就是 P50 那个任务
diff: dict[str, int] = defaultdict(int)
for run, kind, ms in spans:
    diff[kind] += ms if run == slow else -ms if run == mid else 0
print(f"最慢 run{slow} 比中位 run{mid} 多 {per_run[slow] - per_run[mid]}ms，主要来自:", max(diff.items(), key=lambda kv: kv[1]))
# 用户感知：流式输出时，用户等到 llm_answer 的首 token 就能看到字
first = [sum(ms for r, k, ms in spans if r == run and not k.startswith("llm_answer.decode")) for run in range(20)]
print(f"用户看到第一个字 P50={pct(first, 0.5)}ms  P95={pct(first, 0.95)}ms")
print("假时钟总共走了", clock.now, "ms")
