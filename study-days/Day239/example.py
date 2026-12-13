# Coding Agent 主循环：读（search / read）→ 改（edit）→ 跑（run_tests）→ 验（看测试结果决定是否结束）
import re
import subprocess
import sys
import tempfile
from pathlib import Path

CALC = "def total(prices: list[int], discount: float) -> int:\n    return int(sum(prices) * discount)\n"
TEST = ("import unittest\nfrom calc import total\n\nclass T(unittest.TestCase):\n"
        "    def test_discount(self):\n        self.assertEqual(total([100, 100], 0.2), 160)\n"
        "    def test_no_discount(self):\n        self.assertEqual(total([50], 0), 50)\n")


def run_tests(root: Path) -> str:
    # 真实项目要放进沙箱（第 29 周），这里只做超时 + 固定工作目录
    r = subprocess.run([sys.executable, "-B", "-m", "unittest", "-q"], cwd=root,
                       capture_output=True, text=True, timeout=30)
    ran = re.search(r"Ran (\d+) test", r.stderr).group(1)
    bad = re.search(r"failures=(\d+)", r.stderr)
    return f"ran={ran} failed={bad.group(1) if bad else 0}"      # 不把耗时等不稳定内容回给模型


def tool(root: Path, name: str, args: dict) -> str:
    if name == "search":       # 简化版 grep：返回 文件:行号:内容
        hits = [f"{p.name}:{i}:{line.strip()}" for p in sorted(root.glob("*.py"))
                for i, line in enumerate(p.read_text().splitlines(), 1) if args["q"] in line]
        return "\n".join(hits)
    if name == "read_file":
        return (root / args["path"]).read_text()
    if name == "edit":         # 精确替换，old 必须唯一出现，防止改错地方
        p = root / args["path"]
        text = p.read_text()
        if text.count(args["old"]) != 1:
            return f"edit 失败：old 出现 {text.count(args['old'])} 次"
        p.write_text(text.replace(args["old"], args["new"]))
        return "edit ok"
    if name == "run_tests":
        return run_tests(root)
    return f"未知工具 {name}"


def fake_llm(history: list[tuple[str, str]]) -> tuple[str, dict]:
    # 假模型：按"读 → 改 → 跑 → 验"的固定剧本出动作；真实模型会看 history 决定
    script = [("search", {"q": "def total"}), ("read_file", {"path": "calc.py"}),
              ("edit", {"path": "calc.py", "old": "* discount)", "new": "* (1 - discount))"}),
              ("run_tests", {})]
    step = len(history)
    if step > 0 and history[-1][1].endswith("failed=0"):
        return "finish", {"summary": "折扣应乘 (1 - discount)，测试全部通过"}
    return script[step] if step < len(script) else ("finish", {"summary": "放弃"})


with tempfile.TemporaryDirectory() as d:
    root = Path(d)
    (root / "calc.py").write_text(CALC)
    (root / "test_calc.py").write_text(TEST)
    print("修改前:", run_tests(root))
    history: list[tuple[str, str]] = []
    for _ in range(8):                                  # 步数上限
        name, args = fake_llm(history)
        if name == "finish":
            print("finish:", args["summary"])
            break
        obs = tool(root, name, args)
        history.append((name, obs))
        print(f"[{len(history)}] {name} -> {obs.splitlines()[0]}")
    print("验证:", run_tests(root))
    print("最终代码:", (root / "calc.py").read_text().splitlines()[1].strip())
