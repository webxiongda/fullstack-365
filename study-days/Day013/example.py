# 演示用单文件：仓库里拆成 models.py（4 个模型）和 runtime/executor.py（execute）
from collections.abc import Iterator
from dataclasses import asdict, dataclass, field
from enum import StrEnum


class RunStatus(StrEnum):  # StrEnum 的成员就是字符串，转 JSON 很方便
    PENDING = "pending"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    STOPPED = "stopped"  # 步数超过上限被强制停止


@dataclass(frozen=True)
class Agent:  # 配置类对象，创建后不改
    name: str
    model: str = "deepseek-chat"
    tools: tuple[str, ...] = ()
    max_steps: int = 5


@dataclass
class Task:
    id: str
    prompt: str
    plan: list[str] = field(default_factory=list)  # 模拟"模型想做的动作"


@dataclass
class Step:
    index: int
    action: str
    output: str = ""


@dataclass
class Run:
    id: str
    agent: Agent
    task: Task
    status: RunStatus = RunStatus.PENDING
    steps: list[Step] = field(default_factory=list)


def execute(run: Run) -> Iterator[dict[str, object]]:
    """逐步产出事件：start -> step x N -> end；超过 max_steps 就停"""
    run.status = RunStatus.RUNNING
    yield {"type": "start", "run_id": run.id, "agent": run.agent.name}
    for i, action in enumerate(run.task.plan, start=1):
        if i > run.agent.max_steps:
            run.status = RunStatus.STOPPED
            yield {"type": "end", "status": run.status.value, "reason": "max_steps"}
            return
        step = Step(i, action, output=f"{action} done")
        run.steps.append(step)
        yield {"type": "step", **asdict(step)}
    run.status = RunStatus.SUCCEEDED
    yield {"type": "end", "status": run.status.value, "steps": len(run.steps)}


if __name__ == "__main__":
    agent = Agent("researcher", tools=("search", "read"), max_steps=2)
    ok = Run("r1", agent, Task("t1", "查 uv 资料", ["search", "read"]))
    for event in execute(ok):
        print(event)

    too_long = Run("r2", agent, Task("t2", "无限循环", ["search"] * 5))
    events = list(execute(too_long))
    print(events[-1], len(too_long.steps))

    # 测试：步数超过上限时停止（正式版写进 tests/test_models.py）
    assert too_long.status == RunStatus.STOPPED and len(too_long.steps) == 2
    assert [e["type"] for e in events] == ["start", "step", "step", "end"]
    print(asdict(ok)["agent"], ok.status == "succeeded")
