# 用纯 Python 模拟 Temporal 的核心原理：Workflow 代码可重放，Activity 结果记进 History，重放时直接取结果
from dataclasses import dataclass
from typing import Callable, Generator


@dataclass(frozen=True)
class Call:                      # Workflow 发出的"请帮我执行 Activity"的命令
    activity: str
    arg: str


class NonDeterminismError(Exception): ...

executed: list[str] = []         # 统计 Activity 真正执行了几次


def activity(name: str, fn: Callable[[str], str]) -> Callable[[str], str]:
    def run(arg: str) -> str:
        executed.append(name)          # Activity：真正干活、可以有 IO 和副作用
        return fn(arg)
    return run


ACTIVITIES: dict[str, Callable[[str], str]] = {
    "search": activity("search", lambda q: f"3 篇关于{q}的资料"),
    "write": activity("write", lambda m: f"草稿（基于{m}）"),
    "send": activity("send", lambda d: "邮件已发"),
}


def report_workflow(topic: str) -> Generator[Call, str, str]:
    # Workflow：只编排、不做 IO，必须确定（不能用随机数、当前时间、直接发请求）
    material = yield Call("search", topic)
    draft = yield Call("write", material)
    status = yield Call("send", draft)
    return f"完成：{status}"


def run_workflow(wf, arg: str, history: list[tuple[Call, str]], crash_at: int | None = None) -> str:
    gen, result, i = wf(arg), None, 0
    while True:
        try:
            call = gen.send(result) if i else next(gen)
        except StopIteration as stop:
            return stop.value
        if i < len(history):                     # 重放：历史里有，直接拿结果
            old_call, result = history[i]
            if old_call != call:
                raise NonDeterminismError(f"第 {i} 步历史是 {old_call}，代码现在发出 {call}")
            print(f"  重放 {call.activity} -> {result}")
        else:
            if i == crash_at:
                raise RuntimeError(f"Worker 在执行 {call.activity} 前崩溃")
            result = ACTIVITIES[call.activity](call.arg)
            history.append((call, result))       # 先记进 History，才算这一步完成
            print(f"  执行 {call.activity} -> {result}")
        i += 1


history: list[tuple[Call, str]] = []             # 真实 Temporal 里 History 存在服务端
print("第 1 次运行：")
try:
    run_workflow(report_workflow, "断点续跑", history, crash_at=2)
except RuntimeError as e:
    print(" ", e)
print("换一个 Worker 重放：")
print(" ", run_workflow(report_workflow, "断点续跑", history))
print("Activity 实际执行次数:", {k: executed.count(k) for k in ACTIVITIES})


def changed_workflow(topic: str) -> Generator[Call, str, str]:
    draft = yield Call("write", topic)           # 有人改了代码：先 write 再 search，和历史对不上
    return (yield Call("search", draft))


print("改了代码后重放旧历史：")
try:
    run_workflow(changed_workflow, "断点续跑", history)
except NonDeterminismError as e:
    print("  NonDeterminismError:", e)
