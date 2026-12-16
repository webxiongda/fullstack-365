# 面试串讲用：一次知识库问答请求的全链路 Trace（假时钟），看清首 token 之前时间花在哪
from contextlib import contextmanager


class FakeClock:
    def __init__(self) -> None:
        self.ms = 0

    def sleep(self, ms: int) -> None:
        self.ms += ms


clock = FakeClock()
spans: list[dict] = []
stack: list[int] = []


@contextmanager
def span(name: str, cost: int = 0):
    """简化版 OpenTelemetry span：记录开始、结束和父子关系"""
    spans.append({"name": name, "depth": len(stack), "start": clock.ms})
    idx = len(spans) - 1
    stack.append(idx)
    clock.sleep(cost)  # 自身耗时（假的，按经验值设定）
    try:
        yield
    finally:
        stack.pop()
        spans[idx]["end"] = clock.ms


first_token_at = None
with span("POST /api/chat/stream"):
    with span("nginx -> uvicorn", 2):
        pass
    with span("auth: 校验 JWT + 租户", 1):
        pass
    with span("rate_limit: Redis 令牌桶", 2):
        pass
    with span("session: 读历史 + 裁剪", 6):
        pass
    with span("rag"):
        with span("query_rewrite: 小模型改写", 180):
            pass
        with span("retrieve: BM25 + pgvector 并行", 35):
            pass
        with span("rerank: Top20 -> Top5", 60):
            pass
    with span("context.build: 拼 Prompt", 3):
        pass
    with span("gateway: 主模型 prefill", 420):
        pass
    first_token_at = clock.ms  # 第一个 delta 发给前端
    with span("stream: 180 个 delta", 180 * 25):
        pass
    with span("persist: 消息 + 引用 + 用量", 8):
        pass

for s in spans:
    print(f"{'  ' * s['depth']}{s['name']}  {s['end'] - s['start']}ms")
total = spans[0]["end"] - spans[0]["start"]
print(f"TTFT = {first_token_at}ms，总耗时 = {total}ms")
before = [s for s in spans if s["depth"] >= 1 and s["end"] <= first_token_at and s["name"] != "rag"]
top = sorted(before, key=lambda s: s["start"] - s["end"])[:3]  # 首 token 之前最耗时的 3 段
for s in top:
    cost = s["end"] - s["start"]
    print(f"  首 token 前大头：{s['name'].split(':')[0]} {cost}ms，占 TTFT {cost * 100 // first_token_at}%")
