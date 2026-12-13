# 项目深挖面最爱问的窗口：工具执行完、Checkpoint 还没写，进程就崩了
from dataclasses import dataclass, field


class Crash(Exception):
    pass


@dataclass
class World:
    """外部世界：真的会产生副作用的系统，例如发邮件、扣配额"""
    emails: list[str] = field(default_factory=list)
    seen_keys: dict[str, str] = field(default_factory=dict)  # 幂等键 -> 第一次的结果

    def send_email(self, to: str, key: str | None) -> str:
        if key is not None and key in self.seen_keys:
            return self.seen_keys[key] + "（幂等命中，未重发）"
        self.emails.append(to)
        result = f"sent#{len(self.emails)}"
        if key is not None:
            self.seen_keys[key] = result
        return result


STEPS = [("plan", ""), ("send_email", "ops@yoke.dev"), ("summarize", "")]


def run(run_id: str, ckpt: dict[str, int], world: World, use_key: bool, crash_at: int | None) -> None:
    start = ckpt.get(run_id, 0)  # 从最后一个已提交的 Checkpoint 继续
    for i in range(start, len(STEPS)):
        name, arg = STEPS[i]
        if name == "send_email":
            key = f"{run_id}:{i}:send_email" if use_key else None  # 键由 run + 步骤决定，不能随机
            print(f"  step {i} {name} -> {world.send_email(arg, key)}")
        else:
            print(f"  step {i} {name} -> ok")
        if crash_at == i:
            raise Crash(f"在 step {i} 之后、写 Checkpoint 之前崩溃")
        ckpt[run_id] = i + 1  # 副作用成功后才推进 Checkpoint


for use_key in (False, True):
    print(f"== 幂等键：{'开' if use_key else '关'} ==")
    ckpt: dict[str, int] = {}
    world = World()
    try:
        run("run-7", ckpt, world, use_key, crash_at=1)
    except Crash as e:
        print(f"  💥 {e}，Checkpoint 记录下次从 step {ckpt['run-7']} 开始")
    print("  -- Worker 重启，从 Checkpoint 恢复 --")
    run("run-7", ckpt, world, use_key, crash_at=None)
    print(f"  邮件实际发出 {len(world.emails)} 封")
