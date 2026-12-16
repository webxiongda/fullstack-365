# Day 201 · ruff、pre-commit 与项目规范

> 第 29 周 · 类型系统与工程化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-09（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 ruff 做 lint 和格式化，用 pre-commit 在提交前自动检查，把 pyproject.toml 配成团队规范

**为什么值得学**：工程规范是高级岗的基本要求；YokeAgent 的 CI（第 34 周）会跑 ruff + pytest + mypy，本地先用 pre-commit 拦住，不把问题带到 CI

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
- `node study-days/day.js 201`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 201 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 201 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 201 天：ruff、pre-commit 与项目规范」，阶段目标：用 ruff 做 lint 和格式化，用 pre-commit 在提交前自动检查，把 pyproject.toml 配成团队规范。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. ruff 替代了哪些工具？
2. pre-commit 的作用和局限？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| lint | 检查代码里的可疑写法（未使用的变量、== None），对照 ESLint |
| formatter | 只管排版（引号、空格、换行），不改逻辑，对照 Prettier |
| ruff | Astral 公司用 Rust 写的 Python lint + 格式化工具，和 uv 是同一家 |
| 规则码 | 每条规则的编号，如 F401（未使用的 import）、B006（可变默认参数），字母是规则集 |
| safe / unsafe fix | 能自动修的问题分两种：安全的直接改；可能改变行为的要加 `--unsafe-fixes` |
| pre-commit | 一个管理 Git 钩子的工具，`git commit` 时对暂存的文件跑检查，对照 husky + lint-staged |
| pyproject.toml | Python 项目的统一配置文件，对照 package.json + 各种 rc 文件 |

**结论**：**ruff 一个工具替代了 flake8、isort、black、pyupgrade** 等一堆工具，速度快一两个数量级。`ruff check` 管 lint，`ruff format` 管格式；pre-commit 在提交前自动跑它们；配置统一写在 pyproject.toml。

**1. 工具对照**

| 职责 | 前端 | Python 老方案 | 现在 |
| --- | --- | --- | --- |
| 包管理 / 虚拟环境 | pnpm + nvm | pip + venv + pyenv | uv |
| lint | ESLint | flake8 + 插件 | `ruff check` |
| import 排序 | eslint-plugin-import | isort | ruff 的 I 规则 |
| 格式化 | Prettier | black | `ruff format` |
| 语法升级 | - | pyupgrade | ruff 的 UP 规则 |
| 类型检查 | tsc | mypy / pyright | mypy / pyright |
| 提交前检查 | husky + lint-staged | pre-commit | pre-commit（或 Rust 写的 prek） |

**2. 读懂示例输出**：每行是 `文件:行:列: 规则码 [*] 说明`，带 `[*]` 的能被 `--fix` 自动修。

- `F401` 未使用的 import、`I001` import 没排序、`UP006/UP035/UP045` 老写法 `List`、`Optional`：都是安全修复，`--fix` 直接改掉。
- `B006` 可变默认参数（第 186 天讲的坑）、`F841` 未使用的变量、`E711` `== None`：修复可能改变行为，属于 unsafe，ruff 只提示不改，需要人判断。
- `ruff format` 把 `cache[n]=os.getenv( n,'' )` 排成 `cache[n] = os.getenv(n, "")`，只动排版。

**3. 推荐配置**（写进 pyproject.toml）

```
[tool.ruff]
line-length = 100
target-version = "py312"

[tool.ruff.lint]
# E/F 基础错误，I import 排序，B 常见 bug，UP 新语法，SIM 简化写法
select = ["E", "F", "I", "B", "UP", "SIM"]
ignore = ["E501"]          # 行长交给 formatter

[tool.ruff.lint.per-file-ignores]
"tests/**" = ["B011"]      # 测试里允许 assert False

[tool.ruff.format]
quote-style = "double"
```

建议显式写 `select`，不要依赖默认规则集。规则太多一次开不完时，先开 E/F/I，再逐步加。

**4. pre-commit：提交前自动检查**

```
# .pre-commit-config.yaml
repos:
  - repo: https://github.com/astral-sh/ruff-pre-commit
    rev: v0.17.7                  # 和项目里 ruff 版本保持一致
    hooks:
      - id: ruff-check
        args: [--fix]             # 先 lint 并自动修
      - id: ruff-format           # 再格式化
  - repo: https://github.com/pre-commit/pre-commit-hooks
    rev: v6.0.0
    hooks:
      - id: trailing-whitespace
      - id: check-added-large-files
      - id: detect-private-key    # 防止私钥进 Git
```

```
uv add --dev pre-commit ruff
uv run pre-commit install          # 装到 .git/hooks/pre-commit
uv run pre-commit run --all-files  # 第一次对全仓库跑一遍
```

- 只检查**暂存区的文件**（和 lint-staged 一样），钩子改了文件时这次提交会失败，`git add` 后再提交一次即可。
- **本地钩子能被 `git commit --no-verify` 跳过**，所以 CI 里必须再跑一遍 `ruff check`、`ruff format --check`、`mypy`、`pytest`，CI 才是最后防线。
- mypy 不建议放 pre-commit（它需要项目依赖，环境对不上容易误报），放 CI 或 `uv run` 的本地脚本里。

**5. 项目规范清单**（YokeAgent 照这个来）

| 项 | 约定 |
| --- | --- |
| 目录 | `src/yoke/` 放代码，`tests/` 放测试，src 布局避免误导入 |
| 依赖 | `uv add` 管理，提交 `uv.lock`，开发依赖用 `--dev` |
| 命名 | 模块和函数 snake_case，类 PascalCase，常量 UPPER_CASE |
| 检查 | ruff check + ruff format --check + mypy --strict + pytest，全绿才能合并 |
| 密钥 | 只放 `.env`（加入 .gitignore），提交 `.env.example` |

**面试这样答：**我们项目用 ruff 统一做 lint 和格式化，它替代了 flake8、isort、black、pyupgrade，速度很快，配置都在 pyproject.toml 里，显式选择 E、F、I、B、UP 等规则集。能安全修复的问题用 --fix 自动改，可能改变行为的 unsafe 修复由人判断。提交前用 pre-commit 对暂存文件跑 ruff，但本地钩子可以被 --no-verify 跳过，所以 CI 里会再跑一遍 ruff、mypy 和 pytest，CI 是最后的防线。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day19_ruff.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 201        # 打开这一天
node study-days/day.js 201 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with ruff==0.17.7 python day19_ruff.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 22 | `def load()` |
| 32 | `def ruff()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
"""ruff：一个工具同时做 lint（对照 ESLint）和格式化（对照 Prettier）。
脚本在临时目录里造一个"脏"文件，依次跑 check → check --fix → format，打印结果。"""
import subprocess
import sys
import tempfile
from pathlib import Path
```

#### 第 2 段 · 原文件第 8～11 行

```python
PYPROJECT = """
[tool.ruff]
line-length = 100
target-version = "py312"
```

#### 第 3 段 · 原文件第 13～15 行

```python
[tool.ruff.lint]
select = ["E", "F", "I", "B", "UP"]  # 规则集：pycodestyle、pyflakes、isort、bugbear、pyupgrade
"""
```

#### 第 4 段 · 原文件第 17～19 行

```python
BAD = '''import sys
import os
from typing import List, Optional
```

#### 第 5 段 · 原文件第 22～29 行

```python
def load(names: List[str], cache: dict = {}) -> Optional[str]:
    unused = 1
    for n in names:
        if n == None:
            continue
        cache[n]=os.getenv( n,'' )
    return cache.get(names[0])
'''
```

#### 第 6 段 · 原文件第 32～34 行

```python
def ruff(*args: str, cwd: Path) -> str:
    r = subprocess.run([sys.executable, "-m", "ruff", *args], cwd=cwd, capture_output=True, text=True)
    return (r.stdout + r.stderr).strip()
```

#### 第 7 段 · 原文件第 37～40 行

```python
with tempfile.TemporaryDirectory() as d:
    root = Path(d)
    (root / "pyproject.toml").write_text(PYPROJECT)
    (root / "bad.py").write_text(BAD)
```

#### 第 8 段 · 原文件第 42～43 行

```python
    print("== ruff check ==")
    print(ruff("check", "--no-cache", "--output-format", "concise", "bad.py", cwd=root))
```

#### 第 9 段 · 原文件第 45～46 行

```python
    print("== ruff check --fix ==")
    print(ruff("check", "--no-cache", "--fix", "--output-format", "concise", "bad.py", cwd=root))
```

#### 第 10 段 · 原文件第 48～51 行

```python
    print("== ruff format ==")
    print(ruff("format", "--no-cache", "bad.py", cwd=root))
    print("== 修复后的文件 ==")
    print((root / "bad.py").read_text().rstrip())
```

### 参考输出（你的程序最后应该打印出这些）

```text
== ruff check ==
bad.py:1:1: I001 [*] Import block is un-sorted or un-formatted
bad.py:1:8: F401 [*] `sys` imported but unused
bad.py:3:1: UP035 `typing.List` is deprecated, use `list` instead
bad.py:6:17: UP006 [*] Use `list` instead of `List` for type annotation
bad.py:6:42: B006 Do not use mutable data structures for parameter defaults
bad.py:6:49: UP045 [*] Use `X | None` for type annotations
bad.py:7:5: F841 Local variable `unused` is assigned to but never used
bad.py:9:17: E711 Comparison to `None` should be `cond is None`
Found 8 errors.
[*] 4 fixable with `--fix` (3 unsafe fixes available with `--fix --unsafe-fixes`).
== ruff check --fix ==
bad.py:4:42: B006 Do not use mutable data structures for parameter defaults
bad.py:5:5: F841 Local variable `unused` is assigned to but never used
bad.py:7:17: E711 Comparison to `None` should be `cond is None`
Found 8 errors (5 fixed, 3 remaining).
3 unsafe fixes available with `--fix --unsafe-fixes`.
== ruff format ==
1 file reformatted
== 修复后的文件 ==
import os


def load(names: list[str], cache: dict = {}) -> str | None:
    unused = 1
    for n in names:
        if n == None:
            continue
        cache[n] = os.getenv(n, "")
    return cache.get(names[0])
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
def load(cache: dict = {}): ...

# ruff check --fix 会自动修掉 B006 吗？
```

- A. 会，直接改成 None
- B. 不会，属于 unsafe fix，只提示不改
- C. ruff 不检查这个

<details><summary>答案与解析</summary>

**正确答案：B**。示例实际输出：--fix 后 B006 仍在 remaining 里，提示 "unsafe fixes available with --fix --unsafe-fixes"。

</details>

### 2. 先作答

ruff check 和 ruff format 的分工是？

- A. 完全一样
- B. check 找可疑写法（对照 ESLint），format 只管排版（对照 Prettier）
- C. format 会删除未使用的 import

<details><summary>答案与解析</summary>

**正确答案：B**。删 import 是 check --fix 做的（F401），format 只改空格、引号、换行。

</details>

### 3. 先作答

团队配了 pre-commit，CI 里还需要跑 ruff 吗？

- A. 不需要，本地已经拦住了
- B. 需要，本地钩子可以被 --no-verify 跳过，也可能没安装
- C. 只在 main 分支需要

<details><summary>答案与解析</summary>

**正确答案：B**。pre-commit 是第一道关，CI 才是最后防线。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. ruff 替代了哪些工具？</summary>

flake8（lint）、isort（import 排序）、black（格式化）、pyupgrade（语法升级）等，配置统一在 pyproject.toml。

</details>

<details><summary>2. pre-commit 的作用和局限？</summary>

git commit 时对暂存文件自动跑检查，对照 husky + lint-staged；可以被 --no-verify 跳过，所以 CI 必须再跑一遍。

</details>

## 动手任务

在你的 YokeAgent 仓库里：① pyproject.toml 加上 ruff 配置（select E/F/I/B/UP）；② 加 `.pre-commit-config.yaml`（ruff-check --fix + ruff-format）；③ `uv run pre-commit install` 后故意写一个有 F401 和 B006 的文件提交，观察被拦下；④ 修好后提交成功。交付：被拦下时的终端输出 + 最终的两个配置文件。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在给 Python 项目搭工程规范（uv、ruff、pre-commit、mypy、pytest）。我会贴出我的 pyproject.toml 和 .pre-commit-config.yaml，请你像技术负责人一样审查：规则选得是否合理、有没有遗漏的检查、本地和 CI 的分工对不对、有没有安全隐患（如密钥）。只指出问题和理由，问我打算怎么改，不要直接给完整配置。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 201 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day200](../Day200/README.md) ｜ [总目录](../INDEX.md) ｜ [Day202 →](../Day202/README.md)
