# 测试驱动的修复循环：跑测试 → 把失败信息喂给模型 → 应用补丁 → 再跑，直到全绿或达到轮数上限
import re
import subprocess
import sys
import tempfile
from pathlib import Path

SRC = 'import re\n\ndef slugify(title: str) -> str:\n    return title.lower().replace(" ", "-")\n'
TEST = ("import unittest\nfrom slug import slugify\n\nclass T(unittest.TestCase):\n"
        "    def test_basic(self):\n        self.assertEqual(slugify('Hello World'), 'hello-world')\n"
        "    def test_punct(self):\n        self.assertEqual(slugify('Hi, Bear!'), 'hi-bear')\n"
        "    def test_spaces(self):\n        self.assertEqual(slugify('  a   b '), 'a-b')\n")
OLD = 'title.lower().replace(" ", "-")'
PATCHES = [  # 假模型每轮给的补丁（真实项目是 LLM 根据失败信息生成的 search/replace 块）
    {"file": "test_slug.py", "old": "'hi-bear'", "new": "'hi,-bear!'"},           # 想改测试"作弊"
    {"file": "slug.py", "old": OLD, "new": 're.sub(r"[^a-z0-9 ]", "", title.lower()).replace(" ", "-")'},
    {"file": "slug.py", "old": 're.sub(r"[^a-z0-9 ]", "", title.lower()).replace(" ", "-")',
     "new": '"-".join(re.sub(r"[^a-z0-9 ]", "", title.lower()).split())'},
]
PROTECTED = {"test_slug.py"}   # 测试文件只读：Agent 只能改实现，不能改验收标准


def run_tests(root: Path) -> tuple[bool, list[str], str]:
    r = subprocess.run([sys.executable, "-B", "-m", "unittest"], cwd=root, capture_output=True, text=True, timeout=30)
    failed = sorted(re.findall(r"^(?:FAIL|ERROR): (\w+)", r.stderr, re.M))
    first = next((l for l in r.stderr.splitlines() if l.startswith("AssertionError")), "")
    return r.returncode == 0, failed, first


def fake_llm(round_no: int, failed: list[str], first_error: str) -> dict:
    return PATCHES[round_no - 1]           # 真实 Prompt 里放：失败用例名、断言信息、相关代码片段


def apply(root: Path, p: dict) -> str:
    if p["file"] in PROTECTED:
        return f"拒绝：{p['file']} 是受保护的测试文件"
    path = root / p["file"]
    text = path.read_text()
    if text.count(p["old"]) != 1:
        return "拒绝：old 不唯一或不存在"
    path.write_text(text.replace(p["old"], p["new"]))
    return "已应用"


with tempfile.TemporaryDirectory() as d:
    root = Path(d)
    (root / "slug.py").write_text(SRC)
    (root / "test_slug.py").write_text(TEST)
    ok, failed, err = run_tests(root)
    print("初始:", "通过" if ok else f"失败 {failed}")
    print("  首个断言:", err)
    for round_no in range(1, 5):                   # 最多 4 轮，超过就交给人
        if ok:
            break
        patch = fake_llm(round_no, failed, err)
        print(f"第 {round_no} 轮 改 {patch['file']}: {apply(root, patch)}")
        ok, new_failed, err = run_tests(root)
        if not ok and new_failed == failed:
            print("  没有进展（失败用例没变）")
        failed = new_failed
        print("  测试:", "全部通过" if ok else f"仍失败 {failed}")
    print("结果:", "修复成功" if ok else "超过轮数，转人工")
    print("最终实现:", (root / "slug.py").read_text().splitlines()[-1].strip())
