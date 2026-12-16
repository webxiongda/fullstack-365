# Day 187 · 模块、包与 import 机制

> 第 27 周 · Python 速通（对照 TS） ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-06-25（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把代码拆成包和模块，说清 import 的执行与缓存机制、相对导入、循环导入和 python -m 的用法

**为什么值得学**：YokeAgent 会按 api / services / tools / runtime 分包，import 出问题是 Python 新人最常见的报错；"循环导入怎么解决"在面试里常被问到

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：python，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `uv --version`，没有就 `brew install uv`
- 第三方库由 `check` 按固定版本自动安装，不用手动 pip
- 在仓库根目录运行命令

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 187`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 187 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 187 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `ModuleNotFoundError` | 用 `uv run` 或课程的 `check` 运行；不要用系统 python3 |
| `IndentationError` | 统一 4 个空格，不要 Tab 和空格混用 |
| `SyntaxError: invalid character` | 检查中文引号、全角空格、全角冒号 |
| `AttributeError` | 先 `print(type(x))` 看对象类型，再核对库版本和 API |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 187 天：模块、包与 import 机制」，阶段目标：能把代码拆成包和模块，说清 import 的执行与缓存机制、相对导入、循环导入和 python -m 的用法。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. import 一个模块时发生了什么？
2. 循环导入怎么解决？
3. 什么时候要用 python -m？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 模块 module | 一个 .py 文件就是一个模块，相当于一个 ES 模块文件 |
| 包 package | 带 __init__.py 的目录，相当于带 index.ts 的文件夹 |
| __init__.py | import 包时执行的文件，常用来"重新导出"，类似 index.ts 桶文件 |
| sys.modules | 已加载模块的缓存 dict，相当于 Node 的 require.cache |
| sys.path | Python 找模块的目录列表，类似 Node 的模块解析路径 |
| 相对导入 | from . import x / from ..config import Y，只能在包内使用 |
| python -m | 把模块当脚本运行：python -m yoke.cli，能正确识别包结构 |

**结论**：import 做三件事：**找到文件 → 第一次执行它的顶层代码 → 把模块对象存进 sys.modules**。之后再 import 直接拿缓存，这点和 ES Module 一样；不一样的是 `from x import y` 拿到的是**当时的值**，不是 ESM 那种实时绑定。

#### 1. 包的目录结构（src 布局）

```
yoke-agent/
├── pyproject.toml
└── src/yoke_agent/          # 导入名：yoke_agent
    ├── __init__.py          # import yoke_agent 时执行
    ├── cli.py               # yoke_agent.cli
    ├── config.py
    └── tools/
        ├── __init__.py      # from .search import search  （桶文件）
        └── search.py        # yoke_agent.tools.search
```

- uv sync 会把项目本身以"可编辑模式"装进 .venv，所以在任何地方都能 `import yoke_agent`，改代码不用重装。
- 没有 __init__.py 的目录也能被导入（命名空间包），但普通项目一律写上，避免奇怪的查找行为。

#### 2. import 的几种写法

| Python | ES Module | 说明 |
| --- | --- | --- |
| `import json` | `import * as json from 'json'` | 用的时候写 `json.dumps` |
| `from json import dumps` | `import { dumps } from 'json'` | 直接拿名字 |
| `from json import dumps as to_json` | `import { dumps as toJson }` | 起别名 |
| `from .search import search` | `import { search } from './search'` | 相对导入，只能在包内 |
| `__all__ = ["search"]` | `export { search }` | 只影响 `from x import *` |

Python 没有 export 关键字，**模块里所有顶层名字默认都能被导入**。下划线开头（`_helper`）是"内部使用"的约定，`import *` 不会导入它，但写明名字还是能导入。

#### 3. 执行与缓存

- 模块的顶层代码只在**第一次** import 时执行一次，之后从 sys.modules 拿。所以模块级变量天然是单例，配置对象、数据库连接池常放在模块顶层。
- import 包里的子模块时，会从外到内依次执行：`from yoke.tools import search` 先执行 `yoke/__init__.py`，再执行 `yoke/tools/__init__.py`。
- **不是实时绑定**：`from config import MAX` 是把 MAX 当时指向的值绑定到当前模块，之后 `config.MAX = 10` 不会影响你手里的 MAX。想看到最新值就 `import config` 后用 `config.MAX`。写测试 mock 时也是这个原因：要 patch "使用方模块里的名字"，而不是定义的地方。

#### 4. 三个最常见的 import 报错

| 报错 | 原因 | 解决 |
| --- | --- | --- |
| `attempted relative import with no known parent package` | 用 `python yoke/tools/search.py` 直接运行包内文件，它的 __name__ 是 __main__，不知道自己在哪个包里 | 在项目根用 `python -m yoke.tools.search`，或者走 `[project.scripts]` 入口 |
| `cannot import name 'A' from partially initialized module 'a'` | **循环导入**：a 导入 b，b 又从 a 导入名字，此时 a 还没执行完 | 把公共部分抽到第三个模块；或者改成 `import a` 在用到时再取 `a.A`；或者把 import 挪到函数里 |
| 标准库功能"消失"了 | 自己的文件叫 `json.py` / `random.py`，脚本目录在 sys.path 最前面，挡住了标准库 | 别用标准库名字给文件命名 |

#### 5. sys.path：Python 去哪找模块

顺序大致是：**被运行脚本所在目录**（用 -m 时是当前目录）→ 环境变量 PYTHONPATH → 标准库 → .venv 的 site-packages。和 Node 不同，它不会顺着目录往上找。遇到"明明装了却找不到"，先打印 `sys.executable` 看用的是哪个解释器，再看 `sys.path`。

#### 在 YokeAgent 里用在哪

项目按层分包：`yoke_agent/api`（路由）、`services`（业务）、`tools`（工具）、`runtime`（Agent 循环）。依赖方向只能自上而下，tools 不能反过来 import api，这样从结构上避免循环导入。tools 包的 __init__.py 统一导出所有工具，注册表只 import 这一处。

**面试这样答：**import 时 Python 按 sys.path 找到模块，第一次导入执行顶层代码并缓存到 sys.modules，之后重复导入直接用缓存。包是带 __init__.py 的目录，包内用相对导入，运行包内模块要用 python -m。from x import y 绑定的是当时的对象，不是实时绑定。循环导入的根本解法是调整依赖方向、抽公共模块，临时办法是延迟到函数内导入。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day05_modules.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 187        # 打开这一天
node study-days/day.js 187 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day05_modules.py
```

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
# 第 5 天：模块、包与 import 机制
# 为了单文件可运行，先在临时目录里生成一个小包，再 import 它
import importlib
import sys
import tempfile
from pathlib import Path
```

#### 第 2 段 · 原文件第 8～19 行

```python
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
```

#### 第 3 段 · 原文件第 21～27 行

```python
with tempfile.TemporaryDirectory() as root:
    for rel, text in FILES.items():
        path = Path(root, rel)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
    sys.path.insert(0, root)  # 相当于把目录加进模块搜索路径
    sys.dont_write_bytecode = True
```

#### 第 4 段 · 原文件第 29～30 行

```python
    print("--- 第一次 import ---")
    from yoke.tools import search  # 会依次执行 yoke、yoke.tools、search、config
```

#### 第 5 段 · 原文件第 32 行

```python
    print(search("uv"))
```

#### 第 6 段 · 原文件第 34～35 行

```python
    print("--- 第二次 import ---")
    import yoke.tools.search  # 已在 sys.modules 缓存里，不会再执行
```

#### 第 7 段 · 原文件第 37 行

```python
    print("yoke.tools.search" in sys.modules, yoke.VERSION)
```

#### 第 8 段 · 原文件第 39～42 行

```python
    # from 包 import * 只导入 __all__ 里列出的名字
    ns: dict[str, object] = {}
    exec("from yoke.tools import *", ns)
    print(sorted(k for k in ns if not k.startswith("__")))
```

#### 第 9 段 · 原文件第 44～46 行

```python
    # 两种 import 方式拿到的是同一个对象
    mod = importlib.import_module("yoke.config")
    print(mod is sys.modules["yoke.config"], mod.MAX_RESULTS)
```

#### 第 10 段 · 原文件第 48～50 行

```python
    # 直接运行的文件 __name__ 是 "__main__"
    print("当前文件 __name__ =", __name__)
    sys.path.remove(root)
```

### 参考输出（你的程序最后应该打印出这些）

```text
--- 第一次 import ---
执行 yoke/__init__.py
执行 search.py，__name__ = yoke.tools.search
执行 config.py
搜索 uv，最多 3 条
--- 第二次 import ---
True 0.1.0
['search']
True 3
当前文件 __name__ = __main__
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# config.py
MAX = 3

# main.py
from config import MAX
import config
config.MAX = 10
print(MAX, config.MAX)
```

- A. 10 10
- B. 3 10
- C. 3 3

<details><summary>答案与解析</summary>

**正确答案：B**。from import 把当时的值绑定到 main 的 MAX 上，后续改 config.MAX 不影响它。和 ESM 的实时绑定不同。

</details>

### 2. 先作答

search.py 里有 from ..config import X，在项目根直接运行 python yoke/tools/search.py，结果？

- A. 正常运行
- B. ImportError: attempted relative import with no known parent package
- C. ModuleNotFoundError: yoke

<details><summary>答案与解析</summary>

**正确答案：B**。直接运行时文件是 __main__，没有父包信息；要用 python -m yoke.tools.search。

</details>

### 3. 先作答

项目根目录有个自己写的 json.py（只有一行 print），另一个脚本里 import json 后调用 json.dumps，会怎样？

- A. 正常调用标准库
- B. 导入的是你的 json.py，dumps 不存在报 AttributeError
- C. 报循环导入

<details><summary>答案与解析</summary>

**正确答案：B**。脚本所在目录排在 sys.path 最前面，同名文件挡住了标准库。

</details>

### 4. 先作答

两个文件都写了 import yoke，yoke/__init__.py 里的 print 会执行几次？

- A. 0 次
- B. 1 次
- C. 2 次

<details><summary>答案与解析</summary>

**正确答案：B**。第一次导入后模块缓存在 sys.modules，再导入直接复用，不会重复执行顶层代码。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. import 一个模块时发生了什么？</summary>

按 sys.path 找文件 → 第一次执行顶层代码 → 模块对象缓存到 sys.modules；之后再导入直接拿缓存。

</details>

<details><summary>2. 循环导入怎么解决？</summary>

根本上调整依赖方向或抽出公共模块；临时可以改成 import 模块再用属性访问，或把 import 挪到函数内部。

</details>

<details><summary>3. 什么时候要用 python -m？</summary>

运行包内带相对导入的模块时；-m 会按包路径导入，__package__ 正确，相对导入才能工作。

</details>

## 动手任务

在第 183 天的 `hello-py` 项目里：① 建 `src/hello_py/tools/` 包，放 `search.py` 和 `read.py` 两个模块，各写一个函数；② 在 `tools/__init__.py` 统一导出，并写 `__all__`；③ 在 `src/hello_py/__init__.py` 的 main 里 `from .tools import search, read` 调用它们，`uv run hello-py` 跑通；④ 故意制造一次循环导入，把报错原文贴进笔记，再用"抽公共模块"的办法修好。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Python 的模块、包和 import。请你出 3 个"排查 import 报错"的场景题（给出目录结构、运行命令和报错信息），让我判断原因并说出修复方法。一次一题，我答完你点评，答错只给方向提示。最后让我用 1 分钟讲清"Python import 和 ES Module 的区别"，并指出我漏掉的点。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 187 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day186](../Day186/README.md) ｜ [总目录](../INDEX.md) ｜ [Day188 →](../Day188/README.md)
