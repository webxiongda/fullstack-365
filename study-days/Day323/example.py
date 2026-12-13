# 系统设计面的"容量估算"小工具：把面试官给的业务量换成机器、配额和钱
from dataclasses import dataclass


@dataclass(frozen=True)
class Load:
    tasks_per_day: int      # 每天提交的 Agent 任务数
    peak_ratio: float       # 高峰时段流量是平均值的几倍
    steps_per_task: int     # 每个任务平均几步（每步一次模型调用）
    llm_latency_s: float    # 每次模型调用平均耗时（秒）
    tool_latency_s: float   # 每步工具执行平均耗时（秒）
    tokens_per_step: int    # 每步输入 + 输出 token
    price_per_mtok: float   # 每百万 token 价格（元，示例值）
    trace_kb_per_step: int  # 每步 Trace 和日志大小（KB）


def estimate(load: Load, worker_slots: int) -> dict[str, str]:
    avg_tps = load.tasks_per_day / 86400                      # 平均每秒新任务
    peak_tps = avg_tps * load.peak_ratio
    task_seconds = load.steps_per_task * (load.llm_latency_s + load.tool_latency_s)
    in_flight = peak_tps * task_seconds                       # Little 定律：L = λ × W
    llm_qps = peak_tps * load.steps_per_task
    tpm = llm_qps * 60 * load.tokens_per_step                 # 模型厂商按每分钟 token 限流
    daily_tokens = load.tasks_per_day * load.steps_per_task * load.tokens_per_step
    cost = daily_tokens / 1_000_000 * load.price_per_mtok
    trace_gb = load.tasks_per_day * load.steps_per_task * load.trace_kb_per_step / 1024 / 1024
    workers = -(-in_flight // worker_slots)                   # 向上取整
    return {
        "高峰新任务/秒": f"{peak_tps:.2f}",
        "单任务耗时(秒)": f"{task_seconds:.0f}",
        "高峰同时在跑": f"{in_flight:.0f}",
        "高峰模型 QPS": f"{llm_qps:.1f}",
        "高峰 TPM": f"{tpm / 10000:.0f} 万",
        "每天 token": f"{daily_tokens / 1e8:.2f} 亿",
        "每天模型费用": f"{cost:,.0f} 元",
        "每天 Trace": f"{trace_gb:.1f} GB",
        f"Worker 数(每台 {worker_slots} 槽)": f"{workers:.0f}",
    }


base = Load(tasks_per_day=200_000, peak_ratio=3.0, steps_per_task=8,
            llm_latency_s=4.0, tool_latency_s=1.0, tokens_per_step=3000,
            price_per_mtok=4.0, trace_kb_per_step=20)
print("== 基线：每天 20 万任务 ==")
for k, v in estimate(base, worker_slots=50).items():
    print(f"{k}：{v}")

# 面试官追问：步数翻倍会怎样？只改一个参数重新算
double = Load(**{**base.__dict__, "steps_per_task": 16})
print("== 追问：每个任务 16 步 ==")
r1, r2 = estimate(base, 50), estimate(double, 50)
for k in ("高峰同时在跑", "高峰 TPM", "每天模型费用"):
    print(f"{k}：{r1[k]} -> {r2[k]}")
