# 第 5 天：模块、包与 import 机制
# 为了单文件可运行，先在临时目录里生成一个小包，再 import 它
import importlib
import sys
import tempfile
from pathlib import Path

FILES = {
    "yoke/__init__.py": 'print("执行 yoke/__init__.py")\nVERSION = "0.1.0"\n',
    "yoke/tools/__init__.py": "from .search import search\n__all__ = ['search']\n",
    "yoke/tools/search.py": (
        'print("执行 search.py，__name__ =", __name__)\n'
        "from ..config import MAX_RESULTS\n"
        "def search(q: str) -> str:\n"
        "    return f'搜索 {q}，最多 {MAX_RESULTS} 条'\n"
        "def _helper() -> None: ...\n"
    ),
    "yoke/config.py": 'print("执行 config.py")\nMAX_RESULTS = 3\n',
}

with tempfile.TemporaryDirectory() as root:
    for rel, text in FILES.items():
        path = Path(root, rel)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
    sys.path.insert(0, root)  # 相当于把目录加进模块搜索路径
    sys.dont_write_bytecode = True

    print("--- 第一次 import ---")
    from yoke.tools import search  # 会依次执行 yoke、yoke.tools、search、config

    print(search("uv"))

    print("--- 第二次 import ---")
    import yoke.tools.search  # 已在 sys.modules 缓存里，不会再执行

    print("yoke.tools.search" in sys.modules, yoke.VERSION)

    # from 包 import * 只导入 __all__ 里列出的名字
    ns: dict[str, object] = {}
    exec("from yoke.tools import *", ns)
    print(sorted(k for k in ns if not k.startswith("__")))

    # 两种 import 方式拿到的是同一个对象
    mod = importlib.import_module("yoke.config")
    print(mod is sys.modules["yoke.config"], mod.MAX_RESULTS)

    # 直接运行的文件 __name__ 是 "__main__"
    print("当前文件 __name__ =", __name__)
    sys.path.remove(root)
