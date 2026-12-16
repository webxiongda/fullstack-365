"""ruff：一个工具同时做 lint（对照 ESLint）和格式化（对照 Prettier）。
脚本在临时目录里造一个"脏"文件，依次跑 check → check --fix → format，打印结果。"""
import subprocess
import sys
import tempfile
from pathlib import Path

PYPROJECT = """
[tool.ruff]
line-length = 100
target-version = "py312"

[tool.ruff.lint]
select = ["E", "F", "I", "B", "UP"]  # 规则集：pycodestyle、pyflakes、isort、bugbear、pyupgrade
"""

BAD = '''import sys
import os
from typing import List, Optional


def load(names: List[str], cache: dict = {}) -> Optional[str]:
    unused = 1
    for n in names:
        if n == None:
            continue
        cache[n]=os.getenv( n,'' )
    return cache.get(names[0])
'''


def ruff(*args: str, cwd: Path) -> str:
    r = subprocess.run([sys.executable, "-m", "ruff", *args], cwd=cwd, capture_output=True, text=True)
    return (r.stdout + r.stderr).strip()


with tempfile.TemporaryDirectory() as d:
    root = Path(d)
    (root / "pyproject.toml").write_text(PYPROJECT)
    (root / "bad.py").write_text(BAD)

    print("== ruff check ==")
    print(ruff("check", "--no-cache", "--output-format", "concise", "bad.py", cwd=root))

    print("== ruff check --fix ==")
    print(ruff("check", "--no-cache", "--fix", "--output-format", "concise", "bad.py", cwd=root))

    print("== ruff format ==")
    print(ruff("format", "--no-cache", "bad.py", cwd=root))
    print("== 修复后的文件 ==")
    print((root / "bad.py").read_text().rstrip())
