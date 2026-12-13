# Agent 短板补强：一段代码同时演示"停止条件 + 检查点续跑 + 副作用幂等"（假模型，不联网）
import json

STORE: dict[str, str] = {}  # 模拟检查点表：run_id -> JSON（真实环境是 PostgreSQL）
EFFECTS: dict[str, str] = {}  # 模拟副作用结果表：幂等键 -> 结果
SENT: list[str] = []  # 真正"发出去"的通知，用来证明没有重复发送

SCRIPT = [  # 假模型：按步数返回固定的决策
    {"tool": "search", "args": {"q": "退款规则"}},
    {"tool": "notify", "args": {"to": "u1", "msg": "退款已受理"}},
    {"tool": "finish", "args": {"answer": "已通知用户"}},
]

def fake_llm(step: int) -> dict:
    return SCRIPT[step]

def run_tool(run_id: str, step: int, name: str, args: dict) -> str:
    if name == "notify":  # 有副作用的工具：先查幂等键，执行过就直接返回旧结果
        key = f"{run_id}:{step}"
        if key in EFFECTS:
            return EFFECTS[key] + "（幂等命中，未重复发送）"
        SENT.append(args["to"])
        EFFECTS[key] = f"已发送给 {args['to']}"
        return EFFECTS[key]
    return f"找到 2 条相关规则（关键词：{args['q']}）"

def run(run_id: str, crash_after_effect: bool = False, max_steps: int = 5) -> None:
    state = json.loads(STORE.get(run_id, '{"step": 0, "log": []}'))  # 有检查点就从断点接着跑
    print(f"[{run_id}] 从第 {state['step']} 步开始")
    while state["step"] < max_steps:  # 停止条件 1：步数上限
        act = fake_llm(state["step"])
        if act["tool"] == "finish":  # 停止条件 2：模型给出最终答案
            print(f"[{run_id}] 完成：{act['args']['answer']}")
            return
        obs = run_tool(run_id, state["step"], act["tool"], act["args"])
        print(f"[{run_id}] 第 {state['step']} 步 {act['tool']} -> {obs}")
        if crash_after_effect and act["tool"] == "notify":
            print(f"[{run_id}] 💥 Worker 在写检查点之前崩溃")
            return  # 副作用已经发生，但检查点还停在这一步之前
        state["step"] += 1
        state["log"].append(act["tool"])
        STORE[run_id] = json.dumps(state)  # 每步结束写检查点
    print(f"[{run_id}] 达到步数上限 {max_steps}，转人工")

run("r1", crash_after_effect=True)
run("r1")  # 新 Worker 接手：从检查点恢复，notify 会再执行一次，但被幂等键挡住
print("真正发出的通知：", SENT)
print("检查点：", STORE["r1"])
