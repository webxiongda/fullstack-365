# 容量估算与瓶颈分析：算出每一层的处理上限和利用率，利用率最高的就是瓶颈；扩它，瓶颈会转移
from dataclasses import dataclass


@dataclass(frozen=True)
class Stage:
    name: str
    slots: float          # 并行度：实例数 × 每实例并发 / 连接池大小 / 每秒配额
    hold_seconds: float   # 一个任务占用一个槽位多久（配额类：一个任务要消耗几份配额）

    def capacity(self) -> float:
        return self.slots / self.hold_seconds      # 每秒最多处理多少个任务


def build(workers: int, model_rps: int) -> list[Stage]:
    return [
        Stage("API 网关(4 实例×100 并发)", 4 * 100, 0.05),
        Stage(f"Worker 池({workers} 协程)", workers, 60),           # 一个任务平均跑 60 秒
        Stage(f"模型配额({model_rps} 次/秒)", model_rps, 8),       # 每个任务消耗 8 次调用
        Stage("PostgreSQL 连接池(20)", 20, 30 * 0.005),            # 30 条 SQL × 5ms
    ]


def analyze(arrival: float, stages: list[Stage]) -> None:
    worst = max(stages, key=lambda s: arrival / s.capacity())
    for s in stages:
        rho = arrival / s.capacity()
        flag = "  ← 瓶颈" if s is worst else ("  ⚠ 超过 70%" if rho > 0.7 else "")
        print(f"   {s.name} | 上限 {s.capacity():.2f} 个/秒 | 利用率 {rho:.1%}{flag}")
    print(f"   => 系统上限 {worst.capacity():.2f} 个/秒，是峰值的 {worst.capacity() / arrival:.2f} 倍")


ARRIVAL = 5.0                                         # 来自第 253 天的估算：峰值约 5～7 个/秒
print(f"峰值到达 {ARRIVAL} 个任务/秒，现状：")
analyze(ARRIVAL, build(workers=200, model_rps=50))
print("把 Worker 池扩到 500：")
analyze(ARRIVAL, build(workers=500, model_rps=50))
print("再把模型配额加到 80 次/秒（多 Key / 第二家厂商）：")
analyze(ARRIVAL, build(workers=500, model_rps=80))

print("为什么利用率要留余量：排队等待 ≈ 服务时间 × ρ / (1 - ρ)")
for rho in (0.5, 0.7, 0.8, 0.9, 0.95, 0.99):
    print(f"   ρ={rho:<4} 等待是服务时间的 {rho / (1 - rho):>5.1f} 倍")
