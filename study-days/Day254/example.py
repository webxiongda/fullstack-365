# 企业级 Agent 平台的骨架：控制面收任务（幂等）→ 队列 → 数据面 Worker 执行 → 状态机 + 事件日志
from collections import deque
from dataclasses import dataclass, field

# 合法的状态流转，其他一律拒绝（状态机是平台的"宪法"）
TRANSITIONS = {
    "pending": {"running", "cancelled"},
    "running": {"waiting", "succeeded", "failed", "cancelled"},
    "waiting": {"running", "cancelled"},
}


@dataclass
class Run:
    run_id: str
    tenant: str
    steps: list[str]
    status: str = "pending"
    cursor: int = 0                      # 执行到第几步
    events: list[str] = field(default_factory=list)


class Platform:
    def __init__(self) -> None:
        self.runs: dict[str, Run] = {}
        self.idem: dict[tuple[str, str], str] = {}   # (租户, 幂等键) -> run_id
        self.queue: deque[str] = deque()

    def submit(self, tenant: str, idem_key: str, steps: list[str]) -> str:
        if (tenant, idem_key) in self.idem:          # 前端重复点击 / 网关重试：返回同一个 run
            return self.idem[(tenant, idem_key)]
        run_id = f"run-{len(self.runs) + 1}"
        self.runs[run_id] = Run(run_id, tenant, steps)
        self.idem[(tenant, idem_key)] = run_id
        self.queue.append(run_id)
        return run_id

    def move(self, run: Run, to: str) -> None:
        if to not in TRANSITIONS.get(run.status, set()):
            raise ValueError(f"{run.run_id}: 非法流转 {run.status} -> {to}")
        run.events.append(f"{run.status}->{to}")
        run.status = to

    def work_once(self) -> None:
        # 数据面：Worker 从队列取任务，逐步执行；遇到 approve 步骤进入 waiting，交出 Worker
        run = self.runs[self.queue.popleft()]
        self.move(run, "running")
        while run.cursor < len(run.steps):
            step = run.steps[run.cursor]
            if step == "approve":               # 等人审批：不占着 Worker
                self.move(run, "waiting")
                return
            run.events.append(f"step:{step}")
            run.cursor += 1
        self.move(run, "succeeded")

    def approve(self, run_id: str) -> None:
        run = self.runs[run_id]
        run.events.append("approved")
        run.cursor += 1                      # 审批步骤本身算完成
        self.queue.append(run_id)            # 重新入队，任何 Worker 都能接着跑


p = Platform()
a = p.submit("acme", "req-1", ["plan", "search", "approve", "send_mail"])
b = p.submit("acme", "req-1", ["plan", "search", "approve", "send_mail"])
c = p.submit("globex", "req-9", ["plan", "summarize"])
print("重复提交返回同一个 run:", a == b, "| 队列:", list(p.queue))
p.work_once()
p.work_once()
print(a, p.runs[a].status, "|", c, p.runs[c].status)
p.approve(a)
p.work_once()
print(a, p.runs[a].status, p.runs[a].events)
try:
    p.move(p.runs[c], "running")
except ValueError as e:
    print("拒绝:", e)
