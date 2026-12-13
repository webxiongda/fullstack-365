# 仿照开源 Coding Agent（mini-swe-agent / Codex CLI 一类）的主循环：模型出动作 -> 执行 -> 观察回填 -> 直到提交或超限
import subprocess
import sys
import tempfile
from pathlib import Path

BUGGY = "def add(a, b):\n    return a - b\n"
TEST = "from calc import add\nassert add(2, 3) == 5, f'add(2, 3) 得到 {add(2, 3)}'\nprint('测试通过')\n"

# 假模型：根据已经拿到的观察条数决定下一步动作（真实场景是 LLM 读完整个 messages 再决定）
SCRIPT = [
    {"tool": "run", "cmd": "python test_calc.py"},          # 先复现问题
    {"tool": "read", "path": "calc.py"},                    # 读代码找原因
    {"tool": "edit", "path": "calc.py", "old": "a - b", "new": "a + b"},
    {"tool": "edit", "path": "calc.py", "old": "a - b", "new": "a + b"},  # 重复编辑：old 已不存在
    {"tool": "run", "cmd": "python test_calc.py"},          # 改完再验证
    {"tool": "submit", "summary": "add 里把减号改成加号，测试通过"},
]


def execute(action: dict, cwd: Path) -> str:
    if action["tool"] == "run":  # 真实 Agent 这里要过沙箱和命令白名单（第 29 周）
        args = [sys.executable, "-B"] + action["cmd"].split()[1:]
        p = subprocess.run(args, cwd=cwd, capture_output=True, text=True, timeout=10)
        tail = (p.stdout + p.stderr).strip().splitlines()[-1]  # 只回填最后一行，防止输出撑爆上下文
        return f"exit={p.returncode} {tail}"
    if action["tool"] == "read":
        return (cwd / action["path"]).read_text()
    if action["tool"] == "edit":  # str_replace 式编辑：old 必须唯一出现，否则报错让模型重试
        f = cwd / action["path"]
        text = f.read_text()
        if text.count(action["old"]) != 1:
            return f"编辑失败：'{action['old']}' 出现 {text.count(action['old'])} 次，必须恰好 1 次"
        f.write_text(text.replace(action["old"], action["new"]))
        return "编辑成功"
    return f"未知工具 {action['tool']}"


def agent_loop(task: str, cwd: Path, max_steps: int = 8) -> str:
    messages = [{"role": "system", "content": "你是编码 Agent"}, {"role": "user", "content": task}]
    for step in range(1, max_steps + 1):
        observations = sum(m["role"] == "tool" for m in messages)
        action = SCRIPT[observations]
        messages.append({"role": "assistant", "content": str(action)})
        if action["tool"] == "submit":
            return f"第 {step} 步提交：{action['summary']}（共 {len(messages)} 条消息）"
        obs = execute(action, cwd)
        print(f"step {step} {action['tool']:<6} -> {obs.strip().splitlines()[-1]}")
        messages.append({"role": "tool", "content": obs})
    return "超过步数上限，停止并交给人"


with tempfile.TemporaryDirectory() as tmp:
    repo = Path(tmp)
    (repo / "calc.py").write_text(BUGGY)
    (repo / "test_calc.py").write_text(TEST)
    print(agent_loop("修复 test_calc.py 失败的测试", repo))
