# Day 006 · 项目 M1：YokeAgent 仓库初始化

> 第 1 周 · Python 速通（对照 TS） ｜ 阶段 P1 · Python 后端基本盘
> 日期：2026-12-19（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M1：用 uv 初始化 YokeAgent 仓库，分好目录层，做出能运行的 yoke hello 命令，接上 ruff 和 pytest

**为什么值得学**：YokeAgent 是贯穿 52 周的主线项目，今天的骨架决定后面每周往哪加代码；面试时"项目从第一天就工程化"是区分练手项目和真项目的细节

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. YokeAgent 的目录怎么分层？依赖方向？
2. 命令行入口是怎么注册的？
3. 怎么证明"uv sync 之后一条命令就能运行"？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，不学新语法，把第 1～5 天的内容落到 YokeAgent 仓库里。做完要满足 4 条验收标准：

| 验收标准 | 怎么自查 |
| --- | --- |
| uv sync 之后一条命令就能运行 | 新开终端，`git clone` → `uv sync` → `uv run yoke hello` |
| ruff 和 pytest 能跑，至少 1 个测试通过 | `uv run ruff check .` 无报错，`uv run pytest -q` 显示 1 passed |
| README 写清项目目标、本地运行步骤和目录说明 | 让一个没看过的人照着 README 能跑起来 |
| .gitignore 排除 .venv、.env | `git status` 里看不到这两个 |

#### 第 1 步：初始化项目（15 分钟）

```
uv init --package yoke-agent --python 3.12
cd yoke-agent
```

- 生成的文件：`pyproject.toml`、`.python-version`（内容 3.12）、`README.md`、`.gitignore`、`src/yoke_agent/__init__.py`，还会顺手 `git init`。
- **坑**：不加 `--package` 生成的是"应用"模式，只有一个 main.py，没有 src 布局，也不能配置命令入口。
- 包名 `yoke-agent`（发布名，用 -），导入名 `yoke_agent`（模块名，用 _），这两个不一样是正常的。

#### 第 2 步：分好目录层（20 分钟）

```
src/yoke_agent/
├── __init__.py
├── cli.py          # 命令行入口（今天写）
├── api/            # 第 5 周：FastAPI 路由
├── services/       # 业务逻辑
├── runtime/        # Agent 执行循环（第 17 周起的核心）
└── tools/          # 工具实现
tests/
└── test_cli.py
```

- 每个子目录都放一个 `__init__.py`，第一行写一句 docstring 说明这一层负责什么，例如 `"""业务逻辑层：不依赖 HTTP，可以被 API 和 CLI 共用"""`。
- 依赖方向定死：**cli / api → services → runtime → tools**，下层不能 import 上层，第 5 天讲的循环导入就从结构上杜绝了。
- **坑**：不要提前写一堆空类和空接口，目录先有、代码按周填，避免过度设计。

#### 第 3 步：写 CLI 入口（30 分钟）

把下面的 `cli.py` 放进 `src/yoke_agent/`，然后改 pyproject.toml：

```
[project.scripts]
yoke = "yoke_agent.cli:main"     # 原来是 yoke-agent = "yoke_agent:main"，改掉
```

```
uv sync
uv run yoke hello                  # hello, YokeAgent
uv run yoke hello --name polarBear # hello, polarBear
```

- `main(argv=None)` 接收参数列表而不是直接读 `sys.argv`，测试时可以直接 `main(["hello"])`，不用起子进程。
- 入口函数返回 int，uv 生成的 `.venv/bin/yoke` 会执行 `sys.exit(main())`，返回值就是进程退出码，CI 和 shell 脚本靠它判断成败。
- 用标准库 argparse 就够，第 3 周以后想换 typer 再换。

#### 第 4 步：接上 ruff 和 pytest（30 分钟）

```
uv add --dev ruff pytest
```

在 pyproject.toml 末尾加配置（相当于 eslint / vitest 配置写进 package.json）：

```
[tool.ruff]
line-length = 120
target-version = "py312"

[tool.ruff.lint]
select = ["E", "F", "I", "B", "UP"]   # 基础错误、import 排序、常见 bug、新语法

[tool.pytest.ini_options]
testpaths = ["tests"]
```

写第一个测试 `tests/test_cli.py`：

```
from yoke_agent.cli import main

def test_hello(capsys) -> None:
    assert main(["hello", "--name", "bear"]) == 0
    assert capsys.readouterr().out == "hello, bear\n"
```

- `capsys` 是 pytest 内置的 fixture，能捕获 print 的输出，第 3 周细讲。
- 跑 `uv run pytest -q` 应该看到 `1 passed`；`uv run ruff check .` 应该是 `All checks passed!`，有问题先 `uv run ruff check --fix .`。
- **坑**：测试里 `from yoke_agent.cli import main` 能成功，是因为 uv sync 把项目以可编辑模式装进了 .venv。如果用系统的 pytest 跑，会报 ModuleNotFoundError，永远用 `uv run pytest`。

#### 第 5 步：补齐 .gitignore 和 .env.example（10 分钟）

uv 生成的 .gitignore 已经有 `.venv` 和 `__pycache__/`，再加上 `.env`、`.pytest_cache/`、`.ruff_cache/`。新建 `.env.example` 只写变量名（如 `LLM_API_KEY=`），真实 Key 只放 .env，**永远不进 Git**。

#### 第 6 步：写 README（30 分钟）

- **项目目标**：一句话说清 YokeAgent 是什么（企业级多 Agent 执行平台），再写本阶段目标（第 1～8 周做后端骨架）。
- **本地运行**：装 uv → `uv sync` → `uv run yoke hello` → `uv run pytest`，每条都是能复制粘贴的命令。
- **目录说明**：把第 2 步的目录树贴上，每层一句话说明职责和依赖方向。

#### 第 7 步：提交并自查（20 分钟）

```
git add -A
git commit -m "feat: 初始化 YokeAgent 项目骨架与 yoke hello 命令"
git push -u origin main
# 自查：换个目录重新 clone，从零跑一遍
git clone <仓库地址> /tmp/yoke-check && cd /tmp/yoke-check
uv sync && uv run yoke hello && uv run pytest -q
```

uv.lock 一定要提交。自查这一步不能省，它是验收标准第 1 条的唯一证明。

**面试这样讲：**我从第一周就把学习内容落到同一个仓库，用 uv 管理 Python 版本和依赖，相当于前端的 pnpm + nvm；项目是 src 布局，按 cli / api / services / runtime / tools 分层，依赖只能自上而下，避免循环导入；CLI 入口通过 project.scripts 注册，main 接收参数列表方便测试，ruff 和 pytest 从第一天就接上。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `cli.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 6        # 打开这一天
node study-days/day.js 6 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python cli.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `def build_parser()` |
| 15 | `def main()` |

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# src/yoke_agent/cli.py：YokeAgent 的命令行入口
# pyproject.toml 里配置 [project.scripts] yoke = "yoke_agent.cli:main"
# uv sync 之后就能在终端敲 uv run yoke hello
import argparse
```

#### 第 2 段 · 原文件第 7～12 行

```python
def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="yoke", description="YokeAgent 命令行")
    sub = parser.add_subparsers(dest="command", required=True)
    hello = sub.add_parser("hello", help="打个招呼，确认安装成功")
    hello.add_argument("--name", default="YokeAgent")
    return parser
```

#### 第 3 段 · 原文件第 15～20 行

```python
def main(argv: list[str] | None = None) -> int:
    # argv 为 None 时 argparse 读 sys.argv[1:]；测试时直接传列表
    args = build_parser().parse_args(argv)
    if args.command == "hello":
        print(f"hello, {args.name}")
    return 0  # 返回值就是进程退出码，0 表示成功
```

#### 第 4 段 · 原文件第 23～26 行

```python
if __name__ == "__main__":
    # 本地演示：模拟两次命令行调用（真实使用走 uv run yoke hello）
    main(["hello"])
    main(["hello", "--name", "polarBear"])
```

### 参考输出（你的程序最后应该打印出这些）

```text
hello, YokeAgent
hello, polarBear
```

## 本周项目里程碑 M1

**YokeAgent 仓库初始化** ｜ 技术栈：Python 3.12 + uv

用 uv 建好项目，目录分层清楚，有一个能运行的命令行入口 yoke hello

验收标准：

- [ ] uv sync 之后一条命令就能运行
- [ ] ruff 和 pytest 能跑，至少 1 个测试通过
- [ ] README 写清项目目标、本地运行步骤和目录说明
- [ ] .gitignore 排除 .venv、.env

**面试讲法**：我从第一周就把学习内容落到同一个仓库里，用 uv 管理依赖和 Python 版本，相当于前端的 pnpm + nvm。

## 自测题（先作答，再点开答案）

### 1. 先作答

pyproject.toml 里 yoke = "yoke_agent.cli:main" 是什么意思？

- A. 运行 yoke 命令时执行 yoke_agent/cli.py 里的 main 函数
- B. 把 yoke_agent 打包成 cli.main 文件
- C. 定义一个叫 yoke 的依赖

<details><summary>答案与解析</summary>

**正确答案：A**。格式是 "模块路径:函数名"，uv sync 后会在 .venv/bin 生成 yoke 命令，相当于 package.json 的 bin。

</details>

### 2. 先作答

为什么 main 写成 main(argv: list[str] | None = None)，而不是直接读 sys.argv？

- A. argparse 要求必须这么写
- B. 测试时可以直接传参数列表调用，不用起子进程
- C. 为了让命令运行更快

<details><summary>答案与解析</summary>

**正确答案：B**。argv 为 None 时 argparse 自己读 sys.argv[1:]，测试时传列表即可，易测性高。

</details>

### 3. 先作答

用系统自带的 pytest 跑测试，报 ModuleNotFoundError: No module named 'yoke_agent'，原因？

- A. 测试文件名写错了
- B. 系统 Python 的环境里没装 yoke_agent，应该用 uv run pytest
- C. src 布局不支持测试

<details><summary>答案与解析</summary>

**正确答案：B**。uv sync 只把项目装进了项目自己的 .venv，换解释器就找不到。

</details>

### 4. 先作答

下面哪个文件不应该提交到 Git？

- A. uv.lock
- B. .python-version
- C. .env
- D. .env.example

<details><summary>答案与解析</summary>

**正确答案：C**。.env 放真实密钥，必须进 .gitignore；.env.example 只有变量名，可以提交。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. YokeAgent 的目录怎么分层？依赖方向？</summary>

src 布局，cli / api → services → runtime → tools，下层不能 import 上层，从结构上避免循环导入。

</details>

<details><summary>2. 命令行入口是怎么注册的？</summary>

pyproject.toml 的 [project.scripts] 写 yoke = "yoke_agent.cli:main"，uv sync 后生成 .venv/bin/yoke，执行 sys.exit(main())。

</details>

<details><summary>3. 怎么证明"uv sync 之后一条命令就能运行"？</summary>

换目录重新 clone，从零执行 uv sync、uv run yoke hello、uv run pytest，全部成功才算。

</details>

## 动手任务

按上面 7 步完成 YokeAgent 仓库初始化（约 3 小时）。交付物：① GitHub 仓库 `yoke-agent`，包含 src 布局、分层目录、`yoke hello` 命令；② `uv run pytest -q` 至少 1 个测试通过，`uv run ruff check .` 无报错；③ README 有项目目标、本地运行步骤、目录说明；④ .gitignore 排除 .venv 和 .env。全部完成后到"项目"页填 M1 的仓库链接，逐条勾选验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚完成 YokeAgent 项目的初始化（Python 3.12 + uv，src 布局，argparse CLI，ruff + pytest）。下面是我的目录树、pyproject.toml 和 README（粘贴）。请你按资深 Python 工程师做 Code Review 的标准，指出：目录分层是否合理、依赖方向有没有隐患、pyproject 配置缺了什么、README 能不能让新人跑起来。只指出问题和原因，不要直接给我改好的文件。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 6 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day005](../Day005/README.md) ｜ [总目录](../INDEX.md) ｜ [Day007 →](../Day007/README.md)
