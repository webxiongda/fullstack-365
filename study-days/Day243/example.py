# 每个 Agent 任务一个分支 + 一个 worktree：互不干扰，主干永远干净，改动随时能 diff、能丢弃
import os
import subprocess
import tempfile
from pathlib import Path

ENV = {**os.environ, "LC_ALL": "C", "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1",
       "GIT_AUTHOR_NAME": "yoke-agent", "GIT_AUTHOR_EMAIL": "agent@yoke.dev",
       "GIT_COMMITTER_NAME": "yoke-agent", "GIT_COMMITTER_EMAIL": "agent@yoke.dev"}


def git(cwd: Path, *args: str, check: bool = True) -> subprocess.CompletedProcess:
    # 不读用户全局配置（签名、hooks 都可能让 Agent 卡住），输出统一英文方便解析
    return subprocess.run(["git", *args], cwd=cwd, env=ENV, capture_output=True, text=True, check=check)


with tempfile.TemporaryDirectory() as d:
    base = Path(d)
    repo = base / "repo"
    repo.mkdir()
    git(repo, "init", "-q", "-b", "main")
    (repo / "app.py").write_text("TIMEOUT = 30\n")
    git(repo, "add", ".")
    git(repo, "commit", "-q", "-m", "init")

    for task in ["task-1", "task-2"]:          # 1. 每个任务：新分支 + 独立目录
        git(repo, "worktree", "add", "-q", "-b", f"agent/{task}", str(base / f"wt-{task}"), "main")
    wt1, wt2 = base / "wt-task-1", base / "wt-task-2"

    (wt1 / "app.py").write_text("TIMEOUT = 60\n")          # 2. 两个 Agent 各改各的
    (wt2 / "notes.md").write_text("draft\n")
    print("main   status:", repr(git(repo, "status", "--short").stdout))
    print("task-1 status:", repr(git(wt1, "status", "--short").stdout))
    print("task-2 status:", repr(git(wt2, "status", "--short").stdout))

    print("task-1 diff:")                                  # 3. 所有改动都能列 diff 给人审查
    print(git(wt1, "diff").stdout.split("\n", 2)[2].rstrip())
    git(wt1, "commit", "-q", "-am", "agent: timeout 60")

    r = git(repo, "worktree", "add", str(base / "wt-dup"), "agent/task-1", check=False)
    print("同一分支再开 worktree:", "拒绝" if r.returncode else "成功", "| already used" if "already used" in r.stderr else "")

    r = git(repo, "worktree", "remove", str(wt2), check=False)   # 4. 丢弃失败的任务
    print("删除有改动的 worktree:", "拒绝" if r.returncode else "成功")
    git(repo, "worktree", "remove", "--force", str(wt2))
    git(repo, "branch", "-D", "-q", "agent/task-2")

    lines = git(repo, "worktree", "list", "--porcelain").stdout.splitlines()
    print("worktree 数:", sum(l.startswith("worktree ") for l in lines))
    print("分支:", git(repo, "branch", "--format=%(refname:short)").stdout.split())
    print("main..task-1 提交:", git(repo, "log", "--format=%s", "main..agent/task-1").stdout.strip())
    print(git(repo, "diff", "--stat", "main", "agent/task-1").stdout.rstrip())
    print("main 上的 app.py:", (repo / "app.py").read_text().strip())
