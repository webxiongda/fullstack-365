# M34 最小闭环：同一批 20 个任务，跑"优化前 / 优化后"，用假时钟 + 假模型给出 P95 时延和单任务成本的对比
import math

PRICE = {"large": (2.0, 0.5, 8.0), "small": (0.3, 0.075, 1.2)}   # 元 / 百万 token：输入、缓存命中输入、输出
SPEED = {"large": (300, 20, 50), "small": (150, 40, 150)}       # 首 token 基础 ms、每多少输入 token 加 1ms、输出 token/s
TOOL_MS = {"search_kb": 600, "get_order": 300, "get_user": 200}
STABLE = 2000                                                   # system + 工具定义，稳定前缀
TASKS = [("simple" if i % 5 < 3 else "complex", f"q{i % 6}") for i in range(19)] + [("runaway", "q9")]


def llm(model: str, in_tok: int, out_tok: int, cached: int) -> tuple[int, float]:
    base, per, tps = SPEED[model]
    p_in, p_cached, p_out = PRICE[model]
    ms = base + in_tok // per + out_tok * 1000 // tps
    fen = ((in_tok - cached) * p_in + cached * p_cached + out_tok * p_out) / 1e6 * 100
    return ms, fen


def run_task(kind: str, query: str, optimized: bool, cache: dict, notes: list) -> tuple[int, float]:
    ms, fen, ctx = 0, 0.0, STABLE + 500
    steps = {"simple": 2, "complex": 3, "runaway": 12}[kind]   # runaway：模型一直不肯结束
    for step in range(steps):
        model = "small" if optimized and kind == "simple" else "large"     # 优化 1：简单任务走小模型
        cached = STABLE if optimized else 0                     # 优化 2：稳定前缀在前，命中 Prompt 缓存
        out = 150 if optimized else 300                         # 优化 3：提示词要求简洁 + max_tokens
        t, c = llm(model, ctx, out, cached)
        if optimized and fen + c > 3.0:                         # 优化 5：单任务预算 3 分，调用前预估，超了就停
            notes.append(f"{kind}/{query} 第 {step + 1} 步预估超预算（已花 {fen:.2f} 分），停止并通知")
            break
        ms, fen = ms + t, fen + c
        tools = [("search_kb", f"{query}/s{step}"), ("get_order", f"{query}/s{step}"), ("get_user", "me")]
        lat = []
        for name, arg in tools:
            hit = optimized and (name, arg) in cache            # 优化 4：只读工具结果缓存
            cache[(name, arg)] = cache.get((name, arg), 0) + 1
            lat.append(5 if hit else TOOL_MS[name])
        ms += max(lat) if optimized else sum(lat)               # 优化 6：互不依赖的工具并行
        ctx += 800
    return ms, fen


def pct(values: list[int], p: float) -> int:
    s = sorted(values)
    return s[math.ceil(p * len(s)) - 1]


report = {}
for optimized in [False, True]:
    cache: dict = {}
    notes: list[str] = []
    rows = [run_task(k, q, optimized, cache, notes) for k, q in TASKS]
    lat = [r[0] for r in rows]
    report[optimized] = (pct(lat, 0.5), pct(lat, 0.95), sum(r[1] for r in rows) / len(rows), max(r[1] for r in rows))
    label = "优化后" if optimized else "优化前"
    print(f"{label}: P50 {report[optimized][0]}ms  P95 {report[optimized][1]}ms  "
          f"单任务平均 {report[optimized][2]:.2f} 分  最贵任务 {report[optimized][3]:.2f} 分")
    for n in notes:
        print("   ", n)
    if optimized:
        calls = sum(cache.values())
        print(f"    工具调用 {calls} 次，缓存命中 {calls - len(cache)} 次；小模型任务 {sum(k == 'simple' for k, _ in TASKS)}/20")

before, after = report[False], report[True]
print(f"P50 降低 {1 - after[0] / before[0]:.0%}，P95 降低 {1 - after[1] / before[1]:.0%}，"
      f"单任务平均成本降低 {1 - after[2] / before[2]:.0%}")
