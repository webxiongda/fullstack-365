# M38 YokeDev：Coding Agent 写代码 → Testing Agent 在隔离进程里跑测试 → 失败交给 Fix Agent，最多 N 轮
import difflib
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import TypedDict

from langgraph.graph import END, START, StateGraph

TESTS = '''from slug import slugify
def test_lower(): assert slugify("Hello World") == "hello-world", slugify("Hello World")
def test_punct(): assert slugify("Hi, Agent!") == "hi-agent", slugify("Hi, Agent!")
def test_spaces(): assert slugify("  a   b ") == "a-b", slugify("  a   b ")
'''
RUNNER = '''import test_slug
names = sorted(n for n in dir(test_slug) if n.startswith("test_"))
fails = []
for n in names:
    try: getattr(test_slug, n)()
    except AssertionError as e: fails.append(f"FAIL {n}: got {e}")
print(*fails, f"{len(names) - len(fails)} passed, {len(fails)} failed", sep="\\n")
'''
V1 = 'def slugify(title: str) -> str:\n    return title.replace(" ", "-")\n'
V2 = 'def slugify(title: str) -> str:\n    return "-".join(title.lower().split())\n'
V3 = 'import re\n\ndef slugify(title: str) -> str:\n    return "-".join(re.findall(r"[a-z0-9]+", title.lower()))\n'


class State(TypedDict, total=False):
    max_rounds: int
    code: str            # 当前版本的代码
    round: int           # 已经跑了几轮测试
    failures: str        # 测试输出，Fix Agent 只能看到这个
    passed: bool
    log: list[str]       # 每轮修复的记录


def coder(s: State) -> dict:
    print(f"== 最多 {s['max_rounds']} 轮，Coding Agent 写出第 1 版")    # 真实项目：读 M37 的方案生成代码
    return {"code": V1, "round": 0, "log": []}


def tester(s: State) -> dict:
    with tempfile.TemporaryDirectory() as d:                 # 沙箱替身：独立目录 + 子进程 + 超时
        for name, text in [("slug.py", s["code"]), ("test_slug.py", TESTS), ("run.py", RUNNER)]:
            Path(d, name).write_text(text)
        r = subprocess.run([sys.executable, "run.py"], cwd=d, capture_output=True, text=True,
                           timeout=10, env={"PYTHONDONTWRITEBYTECODE": "1"})
    out, rnd = r.stdout.strip(), s["round"] + 1
    print(f"第 {rnd} 轮测试: {out.splitlines()[-1]}")
    return {"round": rnd, "failures": out, "passed": " 0 failed" in out}


def fixer(s: State) -> dict:
    # 假的 Fix Agent：只看失败输出决定怎么改（真实项目把失败输出 + 相关代码交给模型，输出 patch）
    new = V2 if "test_lower" in s["failures"] else V3 if "test_punct" in s["failures"] else s["code"]
    diff = [l for l in difflib.unified_diff(s["code"].splitlines(), new.splitlines(), lineterm="")
            if l[:1] in "+-" and l[:3] not in ("+++", "---")]
    print(f"   Fix Agent 只看到 {[l for l in s['failures'].splitlines() if l.startswith('FAIL')]}\n   diff: {diff}")
    return {"code": new, "log": s["log"] + [f"round{s['round']}: {len(diff)} 行变更"]}


def route(s: State) -> str:
    return END if s["passed"] or s["round"] >= s["max_rounds"] else "fixer"   # 全绿或超过轮数都停


g = StateGraph(State)
for name, fn in [("coder", coder), ("tester", tester), ("fixer", fixer)]:
    g.add_node(name, fn)
g.add_edge(START, "coder")
g.add_edge("coder", "tester")
g.add_conditional_edges("tester", route, ["fixer", END])
g.add_edge("fixer", "tester")
app = g.compile()

for n in (3, 2):
    out = app.invoke({"max_rounds": n})
    reason = "测试全绿" if out["passed"] else "超过轮数，停止。失败原因: " + out["failures"].splitlines()[0]
    print(f"结果: {reason}；修复记录 {out['log']}")
