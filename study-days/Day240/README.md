# Day 240 · 代码检索：AST、ripgrep 与 Repo Map

> 第 35 周 · Coding Agent 原理 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-08-10（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 ast 模块从 Python 文件里抽出类和函数签名、统计跨文件引用，按问题给文件排序生成 Repo Map，并说清 ripgrep、AST、向量检索各适合找什么

**为什么值得学**：Coding Agent 第一步就是"在几百个文件里找到该改的那几行"，找不准后面全白费；面试常问"大仓库怎么放进上下文"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 代码检索的三层分别用什么？
2. Repo Map 是什么，怎么排序？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| ripgrep（rg） | 极快的文本搜索命令，默认跳过 .gitignore 里的文件，支持 `--json` 输出，Coding Agent 的标配搜索工具 |
| AST 抽象语法树 | 把源码解析成一棵结构树：哪里是类、哪里是函数、参数是什么。Python 自带 `ast` 模块 |
| Repo Map | 整个仓库的"目录 + 签名摘要"：每个文件有哪些类、函数和签名，不含函数体，用很少的 token 让模型知道代码长什么样 |
| 符号 symbol | 代码里有名字的东西：类、函数、方法、变量 |
| tree-sitter | 支持几十种语言的增量语法解析器，Aider 等工具用它给多语言仓库做 Repo Map |

**结论**：找代码分三层：**知道名字用 ripgrep**（最快、最准），**想知道结构和调用关系用 AST**，**只知道意思不知道名字**（"处理断点续跑的地方"）才用向量检索或先让模型读 Repo Map 猜文件。实际 Coding Agent 的套路是：**Repo Map 给全局视野 → 模型猜关键词 → rg 精确定位 → 按行读片段**。

**1. ripgrep：Agent 用得最多的工具**

```
rg -n "def resume" --type py                 # 文件:行号:内容
rg -n -C 2 "RunStore" src/                     # 带前后 2 行上下文
rg --json "TODO" | head                        # 机器可读，Agent 工具里解析这个
rg -l "load\(" -g '!tests/*'                  # 只列文件名，排除 tests
```

给 Agent 包成工具时：结果条数设上限（比如 50 条），超过时告诉模型"共 312 条，只显示前 50，请缩小关键词"；每行截断到 200 字符，防止压缩过的 JS 一行几万字。今天的代码没有调用 rg（避免依赖本机安装），第 244 天用 `git grep` 演示同样的效果。

**2. AST：拿到结构而不是文本**

- `ast.parse(src)` 得到模块树，`tree.body` 是顶层语句；`ast.ClassDef`、`ast.FunctionDef` 就是类和函数（异步函数是 `ast.AsyncFunctionDef`，今天的示例没处理，作业里补上）。
- `ast.unparse(f.args)` 把参数节点还原成源码文本，得到 `self, run_id: str` 这样的签名；`ast.get_docstring(f)` 取文档字符串。
- `ast.walk(tree)` 遍历所有节点，收集 `ast.Name`（直接用名字）和 `ast.Attribute`（`self.store.load` 里的 load）就能粗略知道"这个文件用到了哪些符号"。

**3. Repo Map 怎么排序**：仓库太大时 Map 也放不下，要挑最相关的文件。今天代码的打分是 **被引用次数 + 2 × 命中关键词数**：

| 文件 | 被引用 | 命中关键词 | 得分 |
| --- | --- | --- | --- |
| yoke/store.py | 3（RunStore、save、load 被 runner 用到） | load、state | 3 + 4 = 7 |
| yoke/api.py | 0 | resume | 0 + 2 = 2 |
| yoke/runner.py | 2（Runner、step 被 api 用到） | 无 | 2 + 0 = 2 |
| yoke/tools.py | 1 | 无 | 1 |

得分相同时按文件名排序，保证输出稳定。Aider 的做法更完整：用 tree-sitter 抽定义和引用，建文件之间的引用图，跑类似 PageRank 的排序，再按 token 预算裁剪（以 Aider 当前文档为准）。思路一样：**被很多地方用到的核心文件、和问题相关的文件优先**。

**4. 三种检索怎么选**

| 方式 | 擅长 | 短板 |
| --- | --- | --- |
| ripgrep 文本搜索 | 知道函数名、报错信息、配置键 | 不懂同义词和结构；名字起得乱就找不到 |
| AST / 符号索引 | "谁调用了 load"、签名、继承关系 | 每种语言要单独解析；动态调用（getattr）看不到 |
| 向量检索 | 只知道意思："重试逻辑在哪" | 要建索引、代码改了要更新；对精确名字反而不如 rg |

面试时可以说：代码检索我**优先用 rg 和符号索引**，向量检索只做补充。原因是代码有精确的名字，报错堆栈里直接带文件和行号，文本搜索的准确率很高；向量索引还要处理"代码一改索引就过期"的问题。

**5. 常见坑**：rg 没排除 `node_modules`、构建产物（它默认读 .gitignore，但没提交 .gitignore 的仓库要自己加 `-g`）；Repo Map 里放了函数体，token 翻几倍；只按关键词排序，漏掉被大量引用的核心文件；AST 解析遇到语法错误直接崩，要 try 住并退回文本搜索。

**前端类比**：Repo Map 很像 **.d.ts 声明文件**：只有类型和签名，没有实现，TS 靠它就知道一个库怎么用；AST 就是你用过的 Babel / ESLint 插件里那棵树，`ast.walk` 相当于 `traverse`。

**在 YokeAgent 里**：YokeDev 的 `repo_map` 工具在任务开始时生成一次并缓存（按 commit 做 key），模型第一轮只拿到 Map 和用户问题；之后用 `search_code` 精确定位、`read_file` 按行读，整个过程的上下文控制在几千 token 以内。

**面试这样答：**大仓库不能整个塞进上下文，我分三层检索：先给模型一份 Repo Map，用 AST 抽出每个文件的类和函数签名，不含函数体，按被引用次数和与问题的相关度排序，按 token 预算裁剪；模型据此猜出关键词，再用 ripgrep 精确定位到文件和行号；最后按行读片段。向量检索只在"只知道意思不知道名字"时补充，因为代码有精确名字，文本搜索更准，向量索引还有随代码变化过期的问题。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day240_repo_map.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 240        # 打开这一天
node study-days/day.js 240 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day240_repo_map.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 21 | `def sig()` |
| 27 | `def outline()` |
| 39 | `def used_names()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# Repo Map：用 ast 抽出每个文件的类 / 函数签名，统计"谁被引用得多"，按问题挑最相关的文件塞进上下文
import ast
import tempfile
from collections import Counter
from pathlib import Path
```

#### 第 2 段 · 原文件第 7～18 行

```python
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
```

#### 第 3 段 · 原文件第 21～24 行

```python
def sig(f: ast.FunctionDef) -> str:
    ret = f" -> {ast.unparse(f.returns)}" if f.returns else ""
    doc = ast.get_docstring(f)
    return f"def {f.name}({ast.unparse(f.args)}){ret}" + (f"  # {doc}" if doc else "")
```

#### 第 4 段 · 原文件第 27～36 行

```python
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
```

#### 第 5 段 · 原文件第 39～41 行

```python
def used_names(tree: ast.Module) -> set[str]:
    names = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)}
    return names | {n.attr for n in ast.walk(tree) if isinstance(n, ast.Attribute)}
```

#### 第 6 段 · 原文件第 44～49 行

```python
with tempfile.TemporaryDirectory() as d:
    root = Path(d)
    for rel, src in REPO.items():
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        (root / rel).write_text(src)
    trees = {p.relative_to(root).as_posix(): ast.parse(p.read_text()) for p in sorted(root.rglob("*.py"))}
```

#### 第 7 段 · 原文件第 51～61 行

```python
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
```

#### 第 8 段 · 原文件第 63～72 行

```python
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
```

### 参考输出（你的程序最后应该打印出这些）

```text
引用次数: [('yoke/store.py', 3), ('yoke/runner.py', 2), ('yoke/tools.py', 1)]
相关度: [('yoke/store.py', 7), ('yoke/api.py', 2), ('yoke/runner.py', 2), ('yoke/tools.py', 1)]
--- Repo Map（问题：断点续跑时 load 状态失败，只放前 2 个文件）---
yoke/store.py
  class RunStore:
      def save(self, run_id: str, state: dict) -> None  # 保存运行状态
      def load(self, run_id: str) -> dict
yoke/api.py
  def resume(run_id: str) -> None
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print("引用次数:", ...)  # yoke/store.py 被引用几次？
```

- A. 1
- B. 2
- C. 3

<details><summary>答案与解析</summary>

**正确答案：C**。runner.py 用到了 RunStore、load、save 三个 store.py 里定义的符号，所以是 3。

</details>

### 2. 先作答

# 输出的 Repo Map 里，为什么 yoke/api.py 排在 yoke/runner.py 前面？

- A. api.py 得分更高
- B. 两者都是 2 分，同分时按文件名排序
- C. api.py 被引用更多

<details><summary>答案与解析</summary>

**正确答案：B**。api.py 命中 resume 得 2 分，runner.py 被引用 2 次也是 2 分；排序 key 是 (-得分, 文件名)，a 在 r 前面。

</details>

### 3. 先作答

用户说"报错 KeyError: run_id 出现在 store.py 第 42 行"，Agent 第一步最合适的是？

- A. 对整个仓库做向量检索
- B. 直接按文件和行号读那一段，再用 rg 搜 run_id 的其他用法
- C. 把整个仓库读进上下文

<details><summary>答案与解析</summary>

**正确答案：B**。有精确位置和名字时，按行读 + 文本搜索最准最省，向量检索在这里没有优势。

</details>

### 4. 先作答

Repo Map 里为什么只放签名不放函数体？

- A. 函数体是机密
- B. 签名就能让模型判断该看哪个文件，函数体会让 token 成倍增加，需要时再按行读
- C. ast 拿不到函数体

<details><summary>答案与解析</summary>

**正确答案：B**。Map 的作用是全局视野，细节按需读取，和 .d.ts 只放声明是一个道理。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 代码检索的三层分别用什么？</summary>

知道名字用 ripgrep；要结构和调用关系用 AST / 符号索引；只知道意思才用向量检索。实际流程是 Repo Map → 猜关键词 → rg 定位 → 按行读。

</details>

<details><summary>2. Repo Map 是什么，怎么排序？</summary>

每个文件的类、函数签名摘要，不含函数体；按被引用次数（核心文件）和与问题的相关度打分，按 token 预算裁剪。

</details>

## 动手任务

改今天的代码：① `outline` 支持 `ast.AsyncFunctionDef`，在 REPO 里加一个 `async def stream(run_id: str)` 验证能显示；② 加一个 `find_callers(symbol)`，返回所有用到该符号的"文件:行号"（用 `node.lineno`）；③ 给 Repo Map 加 token 预算：每行按"字符数 ÷ 4"估算，超过 60 token 就停止输出并打印"已省略 N 个文件"。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Coding Agent 的代码检索：ripgrep、Python ast 抽签名、按引用次数和关键词给文件排序生成 Repo Map（粘贴代码和输出）。请你扮演面试官追问：一个 5000 个文件的 monorepo 怎么给模型提供上下文、Repo Map 什么时候需要重新生成、动态调用 AST 看不到怎么办、什么时候值得上向量检索。一次一个问题，只指出问题和给提示，不要替我回答。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 240 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day239](../Day239/README.md) ｜ [总目录](../INDEX.md) ｜ [Day241 →](../Day241/README.md)
