# Day 183 · uv、虚拟环境与第一个 Python 项目

> 第 27 周 · Python 速通（对照 TS） ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-06-21（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：装好 uv 和 Python 3.12，建出第一个 Python 项目，说清 uv / .venv / pyproject.toml 分别对应前端的什么

**为什么值得学**：YokeAgent 整个后端都跑在 uv 管理的项目里；面试问"Python 依赖怎么管、虚拟环境是什么"，答得出 uv 和锁文件就说明你真写过 Python 项目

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
- `node study-days/day.js 183`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 183 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 183 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 183 天：uv、虚拟环境与第一个 Python 项目」，阶段目标：装好 uv 和 Python 3.12，建出第一个 Python 项目，说清 uv / .venv / pyproject.toml 分别对应前端的什么。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. uv、.venv、pyproject.toml 分别对应前端的什么？
2. 装了包却报 ModuleNotFoundError，最常见原因？
3. .venv 和 node_modules 最大的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| uv | Rust 写的 Python 包管理器，一个工具干完 pip + venv + pyenv + pipx 的活，约等于 pnpm + nvm 合体 |
| 解释器 interpreter | 真正执行 .py 文件的程序（python3.12），相当于 node 可执行文件 |
| 虚拟环境 .venv | 项目私有的一份 Python + 依赖目录，相当于 node_modules，但里面还带着解释器 |
| site-packages | .venv 里真正放第三方包的目录，import 时从这里找 |
| pyproject.toml | 项目配置文件，相当于 package.json，格式是 TOML 不是 JSON |
| uv.lock | 锁定每个依赖的精确版本，相当于 pnpm-lock.yaml，要提交 Git |
| PyPI | Python 官方包仓库，相当于 npm registry |

**结论**：Python 项目的三件套是 **uv（工具）+ .venv（依赖装在哪）+ pyproject.toml（依赖写在哪）**。前端怎么用 pnpm，这里就怎么用 uv。

#### 1. 工具对照：uv 一个顶前端好几个

| 要做的事 | 前端 | Python（uv） |
| --- | --- | --- |
| 装运行时版本 | `nvm install 24` | `uv python install 3.12` |
| 锁定项目用哪个版本 | `.nvmrc` | `uv python pin 3.12` → 生成 `.python-version` |
| 新建项目 | `pnpm init` | `uv init --package yoke-agent` |
| 加依赖 | `pnpm add httpx` | `uv add httpx` |
| 加开发依赖 | `pnpm add -D vitest` | `uv add --dev pytest` |
| 按锁文件安装 | `pnpm install --frozen-lockfile` | `uv sync --locked` |
| 在项目环境里跑命令 | `pnpm exec vitest` | `uv run pytest` |
| 临时跑一个工具不安装 | `npx` / `pnpm dlx` | `uvx ruff check` |

注意一个差别：**uv（截至 0.13 版）没有 npm scripts 那样的任务表**，pyproject.toml 里没有 "scripts": {"dev": ...}。日常直接敲 `uv run pytest`，命令多了再加 Makefile 或 justfile。

#### 2. .venv 和 node_modules：像，但有三处关键不同

- **找包的方式不同**：Node 从当前文件往上逐级找 node_modules，天然"就近"。Python 没有这个机制，它只看**当前运行的是哪个解释器**，再去这个解释器的 site-packages 找。所以用错解释器（系统自带的 python3）就会 `ModuleNotFoundError`，哪怕 .venv 里明明装了。
- **.venv 里带着解释器**：`.venv/bin/python` 是指向 uv 管理的 3.12 的链接，`pyvenv.cfg` 记录它来自哪。以前要 `source .venv/bin/activate` 把它放进 PATH；用 uv 就不用激活，`uv run` 自动用项目的 .venv。
- **同一个包只能装一个版本**：node_modules 可以嵌套，A 依赖 lodash@3、B 依赖 lodash@4 能共存。Python 一个环境里每个包只能有一个版本，冲突了就装不上。这也是 Python 的依赖解析比 npm 严格的原因。

.venv 里有绝对路径，换台机器就不能用，所以**不提交 Git**，靠 `uv.lock` 在任何机器上 `uv sync` 重建，和 node_modules 一样。

#### 3. pyproject.toml 对照 package.json

```
[project]                          # ≈ package.json 顶层
name = "yoke-agent"                # name（包名用 -，导入名用 _：yoke_agent）
version = "0.1.0"                  # version
requires-python = ">=3.12"        # engines.node
dependencies = ["httpx>=0.29"]    # dependencies（数组，不是对象）

[project.scripts]                  # bin
yoke = "yoke_agent.cli:main"       # 命令名 = "模块路径:函数名"

[dependency-groups]                # devDependencies
dev = ["pytest>=9.2", "ruff>=0.17"]

[tool.ruff]                        # ≈ 写在 package.json 里的 eslintConfig
line-length = 120

[build-system]                     # 怎么打包成 wheel，前端没有直接对应
requires = ["uv_build>=0.13.0,<0.14.0"]
build-backend = "uv_build"
```

- 版本写法不一样：Python 没有 `^`，用 `>=0.29`（下限）、`~=0.29.0`（≈ ~0.29.0，即 >=0.29.0,<0.30）、`==0.29.0`（精确）。
- `uv init --package` 会生成 **src 布局**：代码放在 `src/yoke_agent/`，好处是测试时只能 import 安装后的包，不会误用当前目录的同名文件。

#### 4. 第一个脚本的两个习惯

- Python 不用编译，`python hello.py` 直接执行。会顺手生成 `__pycache__/*.pyc` 缓存，加进 .gitignore（uv init 已经帮你加了）。
- 文件末尾写 `if __name__ == "__main__": main()`：直接运行时 `__name__` 是 `"__main__"`，被别人 import 时是模块名，main 不会执行。等价于 Node 的 `require.main === module`。

#### 在 YokeAgent 里用在哪

第 188 天的项目日就是用 `uv init --package` 建 YokeAgent 仓库；第 34 周的 Dockerfile 里用 `uv sync --locked` 安装依赖，CI 也一样，保证线上和本地版本完全一致。

**面试这样答：**我用 uv 管理 Python 项目，它同时负责 Python 版本、虚拟环境和依赖，类似 pnpm 加 nvm。依赖写在 pyproject.toml，精确版本锁在 uv.lock 并提交 Git；.venv 是项目私有环境，不提交。和 node_modules 最大的区别是一个环境里每个包只能有一个版本，而且 Python 按"当前解释器"找包，所以命令统一用 uv run 执行，避免用错解释器。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day01_hello.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 183        # 打开这一天
node study-days/day.js 183 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day01_hello.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 34 | `def summarize()` |
| 46 | `def main()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 第 1 天：第一个 Python 脚本，顺便读懂 pyproject.toml
import json
import sys
import tomllib  # 3.11+ 标准库自带，只能读不能写
```

#### 第 2 段 · 原文件第 6～12 行

```python
# 一份最小的 pyproject.toml（相当于 package.json）
PYPROJECT = """
[project]
name = "yoke-agent"
version = "0.1.0"
requires-python = ">=3.12"
dependencies = ["httpx>=0.29"]
```

#### 第 3 段 · 原文件第 14～15 行

```python
[project.scripts]
yoke = "yoke_agent.cli:main"
```

#### 第 4 段 · 原文件第 17～19 行

```python
[dependency-groups]
dev = ["pytest>=9.2", "ruff>=0.17"]
"""
```

#### 第 5 段 · 原文件第 21～31 行

```python
# 同样的信息，用 package.json 的写法表达
PACKAGE_JSON = """
{
  "name": "yoke-agent",
  "version": "0.1.0",
  "engines": {"node": ">=24"},
  "dependencies": {"httpx": "^0.29"},
  "bin": {"yoke": "./dist/cli.js"},
  "devDependencies": {"pytest": "^9.2", "ruff": "^0.17"}
}
"""
```

#### 第 6 段 · 原文件第 34～43 行

```python
def summarize(py: dict, pkg: dict) -> list[str]:
    """把两份配置的同一个概念摆在一起对照"""
    project = py["project"]
    return [
        f"名字      {project['name']:<20} | {pkg['name']}",
        f"运行时    {project['requires-python']:<20} | node {pkg['engines']['node']}",
        f"依赖      {project['dependencies'][0]:<20} | httpx {pkg['dependencies']['httpx']}",
        f"命令入口  {project['scripts']['yoke']:<20} | {pkg['bin']['yoke']}",
        f"开发依赖  {len(py['dependency-groups']['dev'])} 个{'':<17}| {len(pkg['devDependencies'])} 个",
    ]
```

#### 第 7 段 · 原文件第 46～52 行

```python
def main() -> None:
    print("Python 版本够新吗？", sys.version_info >= (3, 12))
    py = tomllib.loads(PYPROJECT)  # TOML 字符串 -> dict
    pkg = json.loads(PACKAGE_JSON)  # JSON 字符串 -> dict
    print("两边解析出来都是：", type(py).__name__, type(pkg).__name__)
    for line in summarize(py, pkg):
        print(line)
```

#### 第 8 段 · 原文件第 55～57 行

```python
# 只有直接运行这个文件时才执行 main()，被 import 时不执行
if __name__ == "__main__":
    main()
```

### 参考输出（你的程序最后应该打印出这些）

```text
Python 版本够新吗？ True
两边解析出来都是： dict dict
名字      yoke-agent           | yoke-agent
运行时    >=3.12               | node >=24
依赖      httpx>=0.29          | httpx ^0.29
命令入口  yoke_agent.cli:main  | ./dist/cli.js
开发依赖  2 个                 | 2 个
```

## 自测题（先作答，再点开答案）

### 1. 先作答

刚 git clone 一个 uv 项目（有 pyproject.toml 和 uv.lock），第一条命令应该敲什么？

- A. pip install -r requirements.txt
- B. uv sync
- C. uv init
- D. source .venv/bin/activate

<details><summary>答案与解析</summary>

**正确答案：B**。uv sync 按 uv.lock 创建 .venv 并装好依赖，相当于 pnpm install。uv init 是新建项目；.venv 还不存在，没东西可激活。

</details>

### 2. 先作答

项目 A 的依赖要 pydantic 1.x，依赖 B 要 pydantic 2.x，在同一个 .venv 里会怎样？

- A. 像 node_modules 一样嵌套共存
- B. 解析失败，装不上，必须统一版本
- C. 自动装两个，按 import 顺序选

<details><summary>答案与解析</summary>

**正确答案：B**。Python 一个环境里每个包只能有一个版本，uv 解析依赖时会直接报冲突。

</details>

### 3. 看代码，猜输出

```python
# a.py
print(__name__)

# b.py
import a

运行 python b.py，输出？
```

- A. __main__
- B. a
- C. b

<details><summary>答案与解析</summary>

**正确答案：B**。被 import 的模块 __name__ 是模块名 a；只有直接运行的文件才是 __main__。

</details>

### 4. 先作答

.venv 和 uv.lock 哪个要提交到 Git？

- A. 都提交
- B. 只提交 uv.lock
- C. 只提交 .venv
- D. 都不提交

<details><summary>答案与解析</summary>

**正确答案：B**。.venv 里有绝对路径，换机器不能用；uv.lock 记录精确版本，用来在任何机器重建环境。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. uv、.venv、pyproject.toml 分别对应前端的什么？</summary>

uv ≈ pnpm + nvm；.venv ≈ node_modules（但带解释器）；pyproject.toml ≈ package.json，uv.lock ≈ pnpm-lock.yaml。

</details>

<details><summary>2. 装了包却报 ModuleNotFoundError，最常见原因？</summary>

用错了解释器（比如系统 python3），没用项目 .venv 里的。用 uv run 执行就不会错。

</details>

<details><summary>3. .venv 和 node_modules 最大的区别？</summary>

Python 按当前解释器的 site-packages 找包，不会逐级向上找；一个环境里每个包只能有一个版本。

</details>

## 动手任务

① 装 uv（`brew install uv`），执行 `uv python install 3.12`。② `uv init --package hello-py`，进目录后 `uv add httpx`，打开 pyproject.toml 和 uv.lock 看看多了什么，`ls .venv/bin` 找到 python。③ 把今天的 `day01_hello.py` 放进去，用 `uv run python day01_hello.py` 跑通。④ 在 README 里写一张 5 行的表：uv 命令 ↔ pnpm 命令。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是 8 年前端，今天第一次用 uv 建 Python 项目。请你扮演面试官，一次只问一个问题，考我 uv、虚拟环境、pyproject.toml、uv.lock 的理解（可以让我和 pnpm / node_modules 对比）。我回答后你点评哪里说错或说得不完整，给一点提示让我再答一次，不要直接给标准答案。答完 4 题后总结我的薄弱点。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 183 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day182](../Day182/README.md) ｜ [总目录](../INDEX.md) ｜ [Day184 →](../Day184/README.md)
