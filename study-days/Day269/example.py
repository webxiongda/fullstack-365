# 上下文压缩与缓存命中：模拟厂商的前缀缓存（Prefix Caching），比较三种 Prompt 排法的命中率和费用
PRICE_IN, PRICE_CACHED, PRICE_OUT = 2.0, 0.5, 8.0       # 元 / 百万 token（假价格，只看相对大小）
MIN_PREFIX, BLOCK = 1024, 128                         # 前缀至少 1024 token 才缓存，按 128 token 一块命中


class FakeProvider:
    def __init__(self) -> None:
        self.cache: list[list[str]] = []                # 之前请求过的 prompt（真实厂商几分钟后过期）

    def call(self, tokens: list[str]) -> tuple[int, int]:
        best = 0
        for old in self.cache:
            n = 0
            while n < min(len(old), len(tokens)) and old[n] == tokens[n]:
                n += 1                                # 只认"从头开始完全一样"的部分
            best = max(best, n)
        hit = best // BLOCK * BLOCK if best >= MIN_PREFIX else 0
        self.cache.append(tokens)
        return hit, len(tokens)


def seg(name: str, n: int) -> list[str]:
    return [f"{name}{i}" for i in range(n)]           # 用"名字+序号"代表一段 token


def build(layout: str, step: int, history: list[str]) -> list[str]:
    system, tools = seg("sys", 1200), seg("tool", 800)
    now = seg(f"time{step}-", 20)                     # 每次都不一样的动态内容，比如当前时间、请求 ID
    if layout == "动态信息放最前":
        return now + system + tools + history
    return system + tools + history + now             # 稳定的放前面，变化的放最后


def run(layout: str, compress_at: int | None = None) -> None:
    p, history, hit_sum, in_sum = FakeProvider(), [], 0, 0
    for step in range(8):
        if compress_at is not None and step == compress_at:
            history = seg("summary", 300)             # 把前面的历史压成 300 token 摘要（会让缓存断一次）
        hit, total = p.call(build(layout, step, history))
        hit_sum, in_sum = hit_sum + hit, in_sum + total
        history = history + seg(f"turn{step}-", 600)  # 每步追加 600 token：工具结果 + 模型回复
    cost = ((in_sum - hit_sum) * PRICE_IN + hit_sum * PRICE_CACHED + 8 * 200 * PRICE_OUT) / 1e6
    print(f"{layout + ('+第5步压缩' if compress_at else ''):<16} 输入 {in_sum:>6} token  "
          f"命中 {hit_sum / in_sum:5.1%}  每千次任务 {cost * 1000:.2f} 元")


run("动态信息放最前")
run("稳定前缀在前")
run("稳定前缀在前", compress_at=5)

# 工具结果缓存：同样的只读工具 + 同样的参数，直接复用（key 要带租户和工具版本）
tool_cache: dict[tuple, str] = {}
hits = 0
for args in ["退货政策", "发票", "退货政策", "退货政策", "运费"]:
    key = ("acme", "search_kb@v2", args)
    if key in tool_cache:
        hits += 1
    tool_cache.setdefault(key, f"结果:{args}")
print(f"工具缓存 5 次调用命中 {hits} 次")
