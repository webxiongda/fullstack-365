# 系统设计第一步：把澄清出来的需求变成数字，再由数字推出设计决策（数字驱动选型）
from dataclasses import dataclass

SECONDS_PER_DAY = 86_400


@dataclass(frozen=True)
class Requirement:
    name: str
    dau: int                 # 日活用户
    runs_per_user: float     # 每人每天发起几次 Agent 任务
    avg_run_seconds: int     # 一次任务平均跑多久
    steps_per_run: int       # 一次任务平均几次模型调用
    tokens_per_step: int     # 每次模型调用的平均 token（输入 + 输出）
    need_approval: bool      # 是否有人工审批
    peak_ratio: float = 3.0  # 峰值 / 均值，经验值 2～5


def estimate(r: Requirement) -> dict[str, float]:
    runs_day = r.dau * r.runs_per_user
    avg_qps = runs_day / SECONDS_PER_DAY
    peak_qps = avg_qps * r.peak_ratio
    # 利特尔法则：同时在跑的任务数 = 到达速率 × 平均停留时间
    concurrent = peak_qps * r.avg_run_seconds
    model_rpm = peak_qps * r.steps_per_run * 60
    tokens_day = runs_day * r.steps_per_run * r.tokens_per_step
    return {"runs_day": runs_day, "peak_qps": peak_qps, "concurrent": concurrent,
            "model_rpm": model_rpm, "tokens_day": tokens_day}


def decide(r: Requirement, e: dict[str, float]) -> list[str]:
    out: list[str] = []
    if r.avg_run_seconds > 30:
        out.append("任务超过 30 秒：提交接口立即返回 run_id，异步执行 + SSE 推进度")
    if e["concurrent"] > 100:
        out.append(f"峰值同时在跑约 {e['concurrent']:.0f} 个：任务队列 + Worker 池，按租户公平调度")
    if e["model_rpm"] > 1000:
        out.append(f"模型调用峰值约 {e['model_rpm']:.0f} 次/分：模型网关统一限流，多 Key / 多厂商分摊")
    if r.need_approval:
        out.append("有人工审批：每步写 Checkpoint，等待审批时释放 Worker")
    if not out:
        out.append("量很小：单体 FastAPI + 后台任务即可，先别上队列")
    return out


CASES = [
    Requirement("内部工具（200 人）", 200, 3, 20, 3, 2_000, False),
    Requirement("企业 Agent 平台", 50_000, 4, 120, 8, 3_000, True),
]
for r in CASES:
    e = estimate(r)
    print(f"== {r.name}")
    print(f"  每天 {e['runs_day']:,.0f} 次任务，峰值 {e['peak_qps']:.2f} 次/秒")
    print(f"  同时在跑 {e['concurrent']:.1f} 个，模型峰值 {e['model_rpm']:.0f} 次/分")
    print(f"  每天 {e['tokens_day'] / 1e6:,.1f} M token")
    for i, d in enumerate(decide(r, e), 1):
        print(f"  决策 {i}: {d}")
