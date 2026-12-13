# M35 最小闭环：4 个工具（读文件、搜代码、打补丁、跑测试）全部绑定在任务自己的 git worktree 里
import difflib
import os
import re
import resource
import subprocess
import sys
import tempfile
from pathlib import Path

ENV = {"PATH": os.environ["PATH"], "LC_ALL": "C", "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1",
       "GIT_AUTHOR_NAME": "yoke", "GIT_AUTHOR_EMAIL": "a@yoke.dev", "GIT_COMMITTER_NAME": "yoke", "GIT_COMMITTER_EMAIL": "a@yoke.dev"}
CALC = "def total(prices, discount):\n    return int(sum(prices) * discount)\n"
TEST = "import unittest\nfrom calc import total\n\nclass T(unittest.TestCase):\n    def test_it(self):\n        self.assertEqual(total([100], 0.2), 80)\n"


def sh(cwd: Path, *cmd: str, stdin: str | None = None) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, cwd=cwd, env=ENV, input=stdin, capture_output=True, text=True, timeout=30)


class CodingTools:
    def __init__(self, wt: Path) -> None:
        self.wt = wt.resolve()

    def _safe(self, rel: str) -> Path:     # 所有路径必须落在 worktree 里
        p = (self.wt / rel).resolve()
        if not p.is_relative_to(self.wt):
            raise PermissionError(f"越界路径 {rel}")
        return p

    def read_file(self, rel: str) -> str:
        return self._safe(rel).read_text()

    def search_code(self, q: str) -> list[str]:      # 生产用 rg --json，这里用 git grep 演示
        return sh(self.wt, "git", "grep", "-n", q).stdout.splitlines()

    def apply_patch(self, patch: str) -> str:
        chk = sh(self.wt, "git", "apply", "--check", "-", stdin=patch)
        if chk.returncode:                           # 失败时给出冲突位置，让模型重新读文件再改
            return "冲突: " + "; ".join(re.findall(r"patch failed: (\S+)", chk.stderr))
        sh(self.wt, "git", "apply", "-", stdin=patch)
        return "ok"

    def run_tests(self) -> str:
        r = subprocess.run([sys.executable, "-B", "-E", "-s", "-m", "unittest"], cwd=self.wt, env={"PATH": ENV["PATH"]},
                           capture_output=True, text=True, timeout=60,   # 子进程最多 10 秒 CPU（生产换 Docker 沙箱）
                           preexec_fn=lambda: resource.setrlimit(resource.RLIMIT_CPU, (10, 10)))
        return "passed" if r.returncode == 0 else "failed: " + ",".join(re.findall(r"^FAIL: (\w+)", r.stderr, re.M))

    def diff(self) -> str:
        return sh(self.wt, "git", "diff", "--stat").stdout.rstrip()


def make_patch(old: str, new: str, name: str) -> str:   # 假模型输出的补丁（unified diff）
    return "".join(difflib.unified_diff(old.splitlines(True), new.splitlines(True), f"a/{name}", f"b/{name}"))


with tempfile.TemporaryDirectory() as d:
    repo = Path(d) / "repo"
    repo.mkdir()
    sh(repo, "git", "init", "-q", "-b", "main")
    (repo / "calc.py").write_text(CALC)
    (repo / "test_calc.py").write_text(TEST)
    sh(repo, "git", "add", ".")
    sh(repo, "git", "commit", "-q", "-m", "init")
    sh(repo, "git", "worktree", "add", "-q", "-b", "agent/task-42", str(Path(d) / "wt-42"), "main")
    t = CodingTools(Path(d) / "wt-42")
    print("search:", t.search_code("def total"))
    try:
        t.read_file("../repo/calc.py")
    except PermissionError as e:
        print("read:", e)
    print("测试(修改前):", t.run_tests())
    stale = make_patch(CALC.replace("discount)", "rate)"), "x\n", "calc.py")   # 基于过期内容生成的补丁
    print("patch#1:", t.apply_patch(stale))
    good = make_patch(t.read_file("calc.py"), CALC.replace("* discount", "* (1 - discount)"), "calc.py")
    print("patch#2:", t.apply_patch(good))
    print("测试(修改后):", t.run_tests())
    print(t.diff())
    print("main 未受影响:", (repo / "calc.py").read_text() == CALC)
