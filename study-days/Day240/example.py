# Repo Map：用 ast 抽出每个文件的类 / 函数签名，统计"谁被引用得多"，按问题挑最相关的文件塞进上下文
import ast
import tempfile
from collections import Counter
from pathlib import Path

REPO = {
    "yoke/store.py": "class RunStore:\n    def save(self, run_id: str, state: dict) -> None:\n"
                     "        '''保存运行状态'''\n    def load(self, run_id: str) -> dict:\n        return {}\n",
    "yoke/tools.py": "def run_tool(name: str, args: dict, timeout: float = 30) -> str:\n"
                     "    '''执行工具，超时抛错'''\n    return ''\n",
    "yoke/runner.py": "from yoke.store import RunStore\nfrom yoke.tools import run_tool\n\n"
                      "class Runner:\n    def __init__(self) -> None:\n        self.store = RunStore()\n"
                      "    def step(self, run_id: str) -> None:\n        state = self.store.load(run_id)\n"
                      "        run_tool('search', state)\n        self.store.save(run_id, state)\n",
    "yoke/api.py": "from yoke.runner import Runner\n\ndef resume(run_id: str) -> None:\n"
                   "    Runner().step(run_id)\n",
}


def sig(f: ast.FunctionDef) -> str:
    ret = f" -> {ast.unparse(f.returns)}" if f.returns else ""
    doc = ast.get_docstring(f)
    return f"def {f.name}({ast.unparse(f.args)}){ret}" + (f"  # {doc}" if doc else "")


def outline(tree: ast.Module) -> list[str]:
    # 只留"签名 + 文档首行"，函数体全部丢掉：上下文能省一大半
    out = []
    for node in tree.body:
        if isinstance(node, ast.ClassDef):
            out.append(f"class {node.name}:")
            out += ["    " + sig(f) for f in node.body if isinstance(f, ast.FunctionDef)]
        elif isinstance(node, ast.FunctionDef):
            out.append(sig(node))
    return out


def used_names(tree: ast.Module) -> set[str]:
    names = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)}
    return names | {n.attr for n in ast.walk(tree) if isinstance(n, ast.Attribute)}


with tempfile.TemporaryDirectory() as d:
    root = Path(d)
    for rel, src in REPO.items():
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        (root / rel).write_text(src)
    trees = {p.relative_to(root).as_posix(): ast.parse(p.read_text()) for p in sorted(root.rglob("*.py"))}

defines = {}                                           # 符号 -> 定义它的文件
for rel, t in trees.items():
    for n in ast.walk(t):
        if isinstance(n, (ast.ClassDef, ast.FunctionDef)) and not n.name.startswith("_"):
            defines.setdefault(n.name, rel)
refs = Counter()                                       # 文件被其他文件引用的次数
for rel, t in trees.items():
    for name in used_names(t):
        if name in defines and defines[name] != rel:
            refs[defines[name]] += 1
print("引用次数:", sorted(refs.items(), key=lambda kv: (-kv[1], kv[0])))

query = "断点续跑时 load 状态失败"
keywords = ["load", "resume", "state"]                 # 真实项目由模型或分词从 query 里抽
score = {rel: refs[rel] + 2 * sum(k in "\n".join(outline(t)) for k in keywords) for rel, t in trees.items()}
ranked = sorted(score, key=lambda r: (-score[r], r))
print("相关度:", [(r, score[r]) for r in ranked])
print(f"--- Repo Map（问题：{query}，只放前 2 个文件）---")
for rel in ranked[:2]:
    print(rel)
    for line in outline(trees[rel]):
        print("  " + line)
