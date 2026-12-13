# 系统设计限时演练：题 1 的容量估算 + 评分表打分（所有数字均为示例假设）
import math

# ---- 题 1：多租户 Agent 执行平台，每天 20 万个 Run，峰值是平均的 3 倍 ----
RUNS_PER_DAY = 200_000  # 示例：每天提交的 Run 数
AVG_RUN_SECONDS = 90  # 一个 Run 平均跑多久（大部分时间在等模型）
STEPS_PER_RUN = 8  # 平均几步（每步一次模型调用 + 可能的工具调用）
TOKENS_PER_STEP = 3_000  # 每步输入 + 输出 token
PRICE_PER_M_TOKENS = 4.0  # 示例：每百万 token 4 元
PEAK_FACTOR = 3  # 峰值是平均的几倍
RUNS_PER_WORKER = 50  # 一个异步 Worker 进程能同时挂多少个 Run（I/O 密集）

avg_concurrency = RUNS_PER_DAY * AVG_RUN_SECONDS / 86_400  # 利特尔定律：L = λ × W
peak_concurrency = avg_concurrency * PEAK_FACTOR
workers = math.ceil(peak_concurrency / RUNS_PER_WORKER * 1.3)  # 留 30% 余量
llm_qps_peak = peak_concurrency * STEPS_PER_RUN / AVG_RUN_SECONDS
step_writes_peak = llm_qps_peak * 2  # 每步写开始、结束两次检查点
daily_cost = RUNS_PER_DAY * STEPS_PER_RUN * TOKENS_PER_STEP / 1_000_000 * PRICE_PER_M_TOKENS

print(f"平均并发 Run: {avg_concurrency:.0f}，峰值: {peak_concurrency:.0f}")
print(f"Worker 进程: {workers} 个（每个挂 {RUNS_PER_WORKER} 个 Run，含 30% 余量）")
print(f"峰值模型调用: {llm_qps_peak:.1f} 次/秒，检查点写入: {step_writes_peak:.1f} 次/秒")
print(f"每天模型费用: {daily_cost:,.0f} 元，单个 Run: {daily_cost / RUNS_PER_DAY:.3f} 元")

# ---- 评分表：每项 0～3 分，按权重折算成 100 分 ----
RUBRIC = [  # (评分项, 权重)
    ("需求澄清与范围", 15), ("容量估算", 10), ("整体架构", 20), ("数据模型与状态机", 15),
    ("关键难点深挖", 20), ("扩展性与取舍", 10), ("时间控制与表达", 10),
]

def grade(scores: dict[str, int]) -> tuple[float, list[str]]:
    total = sum(w * scores[k] / 3 for k, w in RUBRIC)
    weak = [k for k, _ in RUBRIC if scores[k] <= 1]  # 1 分及以下就是下次重点练的
    return total, weak

attempts = {
    "第 1 次": {"需求澄清与范围": 1, "容量估算": 0, "整体架构": 3, "数据模型与状态机": 2,
              "关键难点深挖": 1, "扩展性与取舍": 1, "时间控制与表达": 1},
    "第 2 次": {"需求澄清与范围": 3, "容量估算": 2, "整体架构": 3, "数据模型与状态机": 3,
              "关键难点深挖": 2, "扩展性与取舍": 2, "时间控制与表达": 2},
}
for name, s in attempts.items():
    total, weak = grade(s)
    level = "通过" if total >= 70 else "待加强"
    print(f"{name}: {total:.1f} 分（{level}），薄弱项: {weak or '无'}")
