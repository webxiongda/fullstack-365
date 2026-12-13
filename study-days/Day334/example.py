# 给开源 Agent 项目提 PR 前的自检：维护者最常因为这些原因让你改了再来
import re

COMMITS = [
    "fix(tools): retry on transient timeout in tool executor\n\nSigned-off-by: polarBear <polarbear@example.com>",
    "update test",
]
CHANGED = {"src/agentkit/tools/executor.py": 38, "tests/test_executor.py": 52, ".env.local": 2}  # 文件 -> 改动行数
PR_BODY = """## What
工具执行器遇到临时超时时按指数退避重试，最多 3 次。
## Why
Fixes #1287，复现步骤见 issue。
## How to test
uv run pytest tests/test_executor.py -q
"""
CC = re.compile(r"^(feat|fix|docs|refactor|test|chore|perf)(\([\w-]+\))?!?: .{10,72}$")
SECRET_FILE = re.compile(r"(^|/)\.env(\.|$)|\.pem$|id_rsa")


def check() -> list[tuple[bool, str]]:
    r: list[tuple[bool, str]] = []
    for c in COMMITS:
        title = c.splitlines()[0]
        r.append((bool(CC.match(title)), f"提交标题符合 Conventional Commits：{title!r}"))
        r.append(("Signed-off-by:" in c, f"有 DCO 签名（git commit -s）：{title!r}"))
    src = [f for f in CHANGED if f.startswith("src/")]
    tests = [f for f in CHANGED if f.startswith("tests/")]
    r.append((not src or bool(tests), f"改了源码就要带测试：src {len(src)} 个，tests {len(tests)} 个"))
    total = sum(CHANGED.values())
    r.append((total <= 400, f"改动 {total} 行（建议 ≤ 400，大改先开 issue 讨论）"))
    leaked = sorted(f for f in CHANGED if SECRET_FILE.search(f))
    r.append((not leaked, f"没有提交密钥 / 本地配置文件：{leaked or '无'}"))
    r.append((bool(re.search(r"(Fixes|Closes) #\d+", PR_BODY)), "PR 描述关联了 issue（Fixes #编号）"))
    for sec in ("## What", "## Why", "## How to test"):
        r.append((sec in PR_BODY, f"PR 描述有 {sec} 段"))
    return r


results = check()
for ok, msg in results:
    print(("✅ " if ok else "❌ ") + msg)
bad = sum(not ok for ok, _ in results)
print(f"共 {len(results)} 项，{bad} 项不通过" + ("，先修好再提 PR" if bad else "，可以提 PR"))
