# 场景题：线上 Token 成本一周涨了好几倍。先按维度归因找到"谁在烧钱"，再复现单次 Run 的成本结构，最后逐项修复
PRICE_IN, PRICE_CACHED, PRICE_OUT = 2.0, 0.5, 8.0  # 每百万 token 的价格（美元，示意）

# 1. 定位：按租户 × Agent 汇总用量日志（示例数据：上周日均 vs 本周日均，单位千 token）
USAGE = [("t1", "客服", 900, 950), ("t1", "周报", 300, 310), ("t2", "运维", 400, 5200), ("t3", "客服", 600, 640)]
print("== 按租户 × Agent 的输入 token 日均变化 ==")
for t, agent, last, now in sorted(USAGE, key=lambda u: -(u[3] - u[2])):
    print(f"{t}/{agent}：{last}k → {now}k（{now / last:.1f} 倍）")


def run_cost(steps: int, tool_tokens: int, cache_ok: bool, out_per_step: int = 200) -> tuple[int, float]:
    """一次 Agent Run：每一步都把 system + 全部历史重新发给模型，历史每步增加一次工具结果"""
    system, history, cost, total_in = 2000, 500, 0.0, 0
    for _ in range(steps):
        cached = system if cache_ok else 0          # 前缀稳定时 system 部分命中缓存
        fresh = system + history - cached
        cost += (fresh * PRICE_IN + cached * PRICE_CACHED + out_per_step * PRICE_OUT) / 1e6
        total_in += system + history
        history += out_per_step + tool_tokens       # 下一步的历史 = 这一步的输出 + 工具结果
    return total_in, cost


# 2. 复现：t2/运维 的 Trace 显示三件事同时发生
#    ① 工具 query_logs 返回整段日志（4000 token）  ② 工具报错后模型反复重试，一次 Run 跑到 30 步
#    ③ 有人在 system prompt 开头加了当前时间，前缀每次都变，缓存全部失效
cases = [
    ("上周正常", dict(steps=6, tool_tokens=500, cache_ok=True)),
    ("本周异常", dict(steps=30, tool_tokens=4000, cache_ok=False)),
    ("修复①工具结果截到 800", dict(steps=30, tool_tokens=800, cache_ok=False)),
    ("再修复②重复调用 3 次就停", dict(steps=8, tool_tokens=800, cache_ok=False)),
    ("再修复③时间移到末尾", dict(steps=8, tool_tokens=800, cache_ok=True)),
]
print("== 单次 Run 成本 ==")
base = run_cost(**cases[0][1])[1]
for name, kw in cases:
    tin, cost = run_cost(**kw)
    print(f"{name}：输入 {tin:,} token，{cost:.4f} 美元，是正常的 {cost / base:.1f} 倍")

# 3. 预防：每个 Run 的预算熔断，超过就停下并告警，而不是等月底看账单
BUDGET = 0.10
spent, step = 0.0, 0
system, history = 2000, 500
while True:
    step += 1
    spent += ((system + history) * PRICE_IN + 200 * PRICE_OUT) / 1e6
    history += 200 + 4000
    if spent > BUDGET:
        print(f"预算熔断：第 {step} 步累计 {spent:.4f} 美元 > 预算 {BUDGET:.2f} 美元，Run 暂停并通知租户管理员")
        break
