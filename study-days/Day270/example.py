# Saga 编排模拟：每一步都有补偿动作，失败时按相反顺序补偿；补偿要幂等、可重试
from collections.abc import Callable
from dataclasses import dataclass

state = {"quota": 1000, "sandboxes": set(), "deployed": []}  # 三个"服务"各自的数据
log: list[str] = []  # Saga 日志：生产里落库，崩溃后靠它继续补偿
flaky = {"release_sandbox": 1}  # 让"释放沙箱"第一次失败，演示补偿重试

@dataclass
class Step:
    name: str
    action: Callable[[str], None]
    compensate: Callable[[str], None]

def freeze_quota(run: str) -> None:
    state["quota"] -= 200

def unfreeze_quota(run: str) -> None:
    if f"comp_freeze_quota:{run}" in log:  # 幂等：已经补偿过就不再加一次
        return
    state["quota"] += 200

def create_sandbox(run: str) -> None:
    state["sandboxes"].add(run)

def release_sandbox(run: str) -> None:
    if flaky["release_sandbox"] > 0:
        flaky["release_sandbox"] -= 1
        raise TimeoutError("sandbox 服务超时")
    state["sandboxes"].discard(run)  # discard 本身幂等

def deploy(run: str) -> None:
    if run == "run-2":
        raise RuntimeError("部署失败：镜像拉取超时")
    state["deployed"].append(run)

def undo_deploy(run: str) -> None:
    pass  # 最后一步失败时它本身没生效，不用撤

STEPS = [Step("freeze_quota", freeze_quota, unfreeze_quota),
         Step("create_sandbox", create_sandbox, release_sandbox),
         Step("deploy", deploy, undo_deploy)]

def run_saga(run: str) -> str:
    done: list[Step] = []
    for step in STEPS:
        try:
            step.action(run)
            log.append(f"{step.name}:{run}")
            done.append(step)
        except Exception as e:
            print(f"  {step.name} 失败: {e}，开始补偿")
            for s in reversed(done):  # 相反顺序补偿
                for attempt in range(1, 4):  # 补偿不能放弃，只能重试（生产里还要告警转人工）
                    try:
                        s.compensate(run)
                        log.append(f"comp_{s.name}:{run}")
                        print(f"  补偿 {s.name} 成功（第 {attempt} 次）")
                        break
                    except TimeoutError as ce:
                        print(f"  补偿 {s.name} 第 {attempt} 次失败: {ce}")
            return "compensated"
    return "succeeded"

for run_id in ["run-1", "run-2"]:
    print(f"{run_id}:")
    print("  结果:", run_saga(run_id))
    print(f"  配额={state['quota']} 沙箱={sorted(state['sandboxes'])} 已部署={state['deployed']}")
unfreeze_quota("run-2")  # 模拟补偿消息被重复投递
print("重复补偿后配额:", state["quota"])
print("Saga 日志:", log)
