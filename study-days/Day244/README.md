# Day 244 · 项目 M35：Coding Agent 工具集

> 第 35 周 · Coding Agent 原理 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-08-14（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M35：给 YokeAgent 做 Coding Agent 工具集：读文件、搜索代码、打补丁、跑测试 4 个工具，每个任务在独立的 git 分支和 worktree 里执行，patch 失败给出冲突位置，测试在沙箱里跑，所有改动能列出 diff

**为什么值得学**：这是 YokeDev 的地基：后面的需求、编码、测试、修复、Review 全都建立在这 4 个工具上；面试讲"AI 研发 Agent"时，隔离和可审查是最有说服力的设计点

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M35 的 4 个工具和各自的保护？
2. 怎么保证 Agent 改坏了不影响主干？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M35：Coding Agent 工具集**，技术栈 **Git + ripgrep + Docker**。交付物：读文件、搜索代码、改文件（patch）、运行测试 4 个工具，在独立的 git worktree 里执行。验收标准（和"项目"页一致）：① 每个任务一个独立分支和 worktree；② 改文件用 patch，失败时能给出冲突位置；③ 运行测试在沙箱里；④ 所有文件改动可以列出 diff。下面 7 步按顺序做。

**第 1 步：Workspace 管理（30 分钟）**：写 `WorkspaceManager`，负责 `create(run_id)` 和 `cleanup(run_id, force)`。

```
def create(self, run_id: str) -> Path:
    if not re.fullmatch(r"[a-z0-9-]{1,40}", run_id):
        raise ValueError("非法 run_id")
    wt = self.root / f"wt-{run_id}"
    git(self.repo, "worktree", "add", "-b", f"agent/{run_id}", str(wt), self.base_ref)
    return wt
```

关键点：worktree 统一放在平台目录下，不放在仓库里；分支名 `agent/`；路径写进 Run 表。**坑**：git 命令一律列表传参、不读用户全局配置（第 243 天）。

**第 2 步：read_file 和路径保护（20 分钟）**：所有路径先 `resolve()`，再用 `is_relative_to(worktree)` 判断，防止 `../` 和软链接逃出去；支持 `start_line / end_line`，默认最多返回 300 行，超过时提示"共 N 行，请分段读"；`.env`、私钥这类文件直接拒绝。

**第 3 步：search_code（20 分钟）**：生产用 ripgrep：

```
rg --json -n --max-count 20 -g '!node_modules' -- "PATTERN" .
```

解析 `type == "match"` 的记录，返回"文件:行号:内容"，总条数封顶 50、单行截断 200 字符。注意 `--` 放在 pattern 前面，防止模型给的 pattern 以 `-` 开头被当成参数。今天的示例代码用 `git grep -n` 演示（只搜被跟踪的文件，效果类似）。

**第 4 步：apply_patch（30 分钟）**：模型输出 unified diff，工具先 `git apply --check -`（从标准输入读补丁），失败时从 stderr 解析 `patch failed: 文件:行号` 返回"冲突: calc.py:1"，成功再真正 `git apply`。同时保留第 241 天的 `edit`（search/replace）作为小改动的工具。**坑**：模型生成的补丁常常缺最后的换行或行号不准，可以先试 `git apply --recount`，仍失败再报冲突。

**第 5 步：run_tests 放进沙箱（40 分钟）**：示例代码里是"最小隔离"：子进程只给 PATH 环境变量（不继承 API Key）、CPU 时间限制 10 秒、超时 60 秒、工作目录固定在 worktree。生产用 Docker（第 29 周）：

```
docker run --rm --network none --cpus 1 --memory 1g --pids-limit 256 \
  --read-only --tmpfs /tmp -v "$WT":/work -w /work \
  yoke/py312-test:1 python -m pytest -q -x
```

只挂当前 worktree，网络关掉，镜像里预装依赖（测试时不联网装包）。结果只回通过数、失败用例名和第一条断言（第 242 天）。

**第 6 步：diff 和改动清单（20 分钟）**：`diff()` 返回 `git diff --stat` 和完整 `git diff`；Run 结束时用 `git diff main...agent/`（三个点：相对分叉点）生成最终改动，写进 Run 表给前端渲染。新文件要先 `git add -N`（意图添加）才会出现在 diff 里，这是最容易漏的坑。

**第 7 步：注册工具并写测试（20 分钟）**：4 个工具注册到 Tool Registry（第 18 周），读工具标 read、改文件标 write、跑测试标 exec；测试覆盖：越界路径被拒、过期补丁返回冲突位置、正确补丁后测试通过、main 不受影响、两个 run 的 worktree 互不影响。

下面的代码是这套工具的**最小可运行版本**：建仓库 → 开 `agent/task-42` worktree → 搜索 → 越界读取被拒 → 修改前测试失败 → 过期补丁冲突在 `calc.py:1` → 正确补丁 → 测试通过 → 列出 diff → 确认 main 没变。

**常见坑汇总**：在用户仓库根目录里建 worktree 导致被 rg 搜到；新文件不 `add -N` 就看不到 diff；沙箱继承了宿主机环境变量把 API Key 带进去；测试时联网装依赖导致又慢又不确定；补丁失败后模型反复用同一个过期补丁重试（要在观察里写"请先重新 read_file"）。

**面试这样答：**YokeDev 的地基是 4 个工具：读文件、搜代码、打补丁、跑测试，全部绑定在任务自己的 git worktree 上，每个任务一个 agent/任务号 分支，隔离的分支保证 Agent 改坏了也不影响主干。读文件先 resolve 路径，越界就拒绝；补丁先 git apply --check，失败时返回冲突的文件和行号，让模型重读再改；测试在无网络、有资源限制的沙箱里跑，只回失败用例和第一条断言；最后所有改动用 git diff 列出来，人审查后再合并。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day244_m35_tools.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 244        # 打开这一天
node study-days/day.js 244 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day244_m35_tools.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 17 | `def sh()` |
| 21 | `class CodingTools` |
| 22 | `def __init__()` |
| 25 | `def _safe()` |
| 31 | `def read_file()` |
| 34 | `def search_code()` |
| 37 | `def apply_patch()` |
| 44 | `def run_tests()` |
| 50 | `def diff()` |
| 54 | `def make_patch()` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～9 行

```python
# M35 最小闭环：4 个工具（读文件、搜代码、打补丁、跑测试）全部绑定在任务自己的 git worktree 里
import difflib
import os
import re
import resource
import subprocess
import sys
import tempfile
from pathlib import Path
```

#### 第 2 段 · 原文件第 11～14 行

```python
ENV = {"PATH": os.environ["PATH"], "LC_ALL": "C", "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1",
       "GIT_AUTHOR_NAME": "yoke", "GIT_AUTHOR_EMAIL": "a@yoke.dev", "GIT_COMMITTER_NAME": "yoke", "GIT_COMMITTER_EMAIL": "a@yoke.dev"}
CALC = "def total(prices, discount):\n    return int(sum(prices) * discount)\n"
TEST = "import unittest\nfrom calc import total\n\nclass T(unittest.TestCase):\n    def test_it(self):\n        self.assertEqual(total([100], 0.2), 80)\n"
```

#### 第 3 段 · 原文件第 17～18 行

```python
def sh(cwd: Path, *cmd: str, stdin: str | None = None) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, cwd=cwd, env=ENV, input=stdin, capture_output=True, text=True, timeout=30)
```

#### 第 4 段 · 原文件第 21～23 行

```python
class CodingTools:
    def __init__(self, wt: Path) -> None:
        self.wt = wt.resolve()
```

#### 第 5 段 · 原文件第 25～29 行

```python
    def _safe(self, rel: str) -> Path:     # 所有路径必须落在 worktree 里
        p = (self.wt / rel).resolve()
        if not p.is_relative_to(self.wt):
            raise PermissionError(f"越界路径 {rel}")
        return p
```

#### 第 6 段 · 原文件第 31～32 行

```python
    def read_file(self, rel: str) -> str:
        return self._safe(rel).read_text()
```

#### 第 7 段 · 原文件第 34～35 行

```python
    def search_code(self, q: str) -> list[str]:      # 生产用 rg --json，这里用 git grep 演示
        return sh(self.wt, "git", "grep", "-n", q).stdout.splitlines()
```

#### 第 8 段 · 原文件第 37～42 行

```python
    def apply_patch(self, patch: str) -> str:
        chk = sh(self.wt, "git", "apply", "--check", "-", stdin=patch)
        if chk.returncode:                           # 失败时给出冲突位置，让模型重新读文件再改
            return "冲突: " + "; ".join(re.findall(r"patch failed: (\S+)", chk.stderr))
        sh(self.wt, "git", "apply", "-", stdin=patch)
        return "ok"
```

#### 第 9 段 · 原文件第 44～48 行

```python
    def run_tests(self) -> str:
        r = subprocess.run([sys.executable, "-B", "-E", "-s", "-m", "unittest"], cwd=self.wt, env={"PATH": ENV["PATH"]},
                           capture_output=True, text=True, timeout=60,   # 子进程最多 10 秒 CPU（生产换 Docker 沙箱）
                           preexec_fn=lambda: resource.setrlimit(resource.RLIMIT_CPU, (10, 10)))
        return "passed" if r.returncode == 0 else "failed: " + ",".join(re.findall(r"^FAIL: (\w+)", r.stderr, re.M))
```

#### 第 10 段 · 原文件第 50～51 行

```python
    def diff(self) -> str:
        return sh(self.wt, "git", "diff", "--stat").stdout.rstrip()
```

#### 第 11 段 · 原文件第 54～55 行

```python
def make_patch(old: str, new: str, name: str) -> str:   # 假模型输出的补丁（unified diff）
    return "".join(difflib.unified_diff(old.splitlines(True), new.splitlines(True), f"a/{name}", f"b/{name}"))
```

#### 第 12 段 · 原文件第 58～73 行

```python
with tempfile.TemporaryDirectory() as d:
    repo = Path(d) / "repo"
    repo.mkdir()
    sh(repo, "git", "init", "-q", "-b", "main")
    (repo / "calc.py").write_text(CALC)
    (repo / "test_calc.py").write_text(TEST)
    sh(repo, "git", "add", ".")
    sh(repo, "git", "commit", "-q", "-m", "init")
    sh(repo, "git", "worktree", "add", "-q", "-b", "agent/task-42", str(Path(d) / "wt-42"), "main")
    t = CodingTools(Path(d) / "wt-42")
    print("search:", t.search_code("def total"))
    try:
        t.read_file("../repo/calc.py")
    except PermissionError as e:
        print("read:", e)
    print("测试(修改前):", t.run_tests())
```

#### 第 13 段 · 原文件第 74～80 行

```python
    stale = make_patch(CALC.replace("discount)", "rate)"), "x\n", "calc.py")   # 基于过期内容生成的补丁
    print("patch#1:", t.apply_patch(stale))
    good = make_patch(t.read_file("calc.py"), CALC.replace("* discount", "* (1 - discount)"), "calc.py")
    print("patch#2:", t.apply_patch(good))
    print("测试(修改后):", t.run_tests())
    print(t.diff())
    print("main 未受影响:", (repo / "calc.py").read_text() == CALC)
```

### 参考输出（你的程序最后应该打印出这些）

```text
search: ['calc.py:1:def total(prices, discount):']
read: 越界路径 ../repo/calc.py
测试(修改前): failed: test_it
patch#1: 冲突: calc.py:1
patch#2: ok
测试(修改后): passed
 calc.py | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
main 未受影响: True
```

## 本周项目里程碑 M35

**Coding Agent 工具集** ｜ 技术栈：Git + ripgrep + Docker

读文件、搜索代码、改文件（patch）、运行测试 4 个工具，在独立的 git worktree 里执行

验收标准：

- [ ] 每个任务一个独立分支和 worktree
- [ ] 改文件用 patch，失败时能给出冲突位置
- [ ] 运行测试在沙箱里
- [ ] 所有文件改动可以列出 diff

**面试讲法**：这是 YokeDev 的地基：隔离的分支保证 Agent 改坏了也不影响主干，所有改动都能 diff 审查。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，过期补丁 patch#1 的结果是？

- A. ok
- B. 冲突: calc.py:1
- C. 冲突: calc.py:2

<details><summary>答案与解析</summary>

**正确答案：B**。git apply --check 报 patch failed: calc.py:1，工具从 stderr 解析出文件和行号回给模型。

</details>

### 2. 先作答

# t.read_file('../repo/calc.py') 的结果？

- A. 读到 main 上的 calc.py
- B. 越界路径 ../repo/calc.py（PermissionError）
- C. FileNotFoundError

<details><summary>答案与解析</summary>

**正确答案：B**。resolve 之后不在 worktree 下，_safe 直接拒绝，Agent 碰不到 main 的工作目录。

</details>

### 3. 先作答

run_tests 子进程只传了 PATH 环境变量，目的是？

- A. 让测试更快
- B. 不把宿主机的 API Key 等环境变量带进测试进程
- C. Python 要求必须这样

<details><summary>答案与解析</summary>

**正确答案：B**。被测代码是 Agent 写的，不能信任，最小权限原则：不给不需要的环境变量；生产再放进 --network none 的容器。

</details>

### 4. 先作答

Agent 新建了一个文件 utils.py 但没提交，git diff 里看不到它，怎么办？

- A. 用 git diff --cached
- B. 先 git add -N utils.py（意图添加），再 git diff
- C. 只能 commit 之后才能看到

<details><summary>答案与解析</summary>

**正确答案：B**。未跟踪文件不出现在 git diff 里，add -N 让它以空内容进入索引，diff 就能显示全部新增内容。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M35 的 4 个工具和各自的保护？</summary>

read_file（路径 resolve 后必须在 worktree 内、分段读）、search_code（rg --json，条数和行长封顶）、apply_patch（git apply --check，失败报 文件:行号）、run_tests（沙箱、无网络、资源限制、只回关键结果）。

</details>

<details><summary>2. 怎么保证 Agent 改坏了不影响主干？</summary>

每个任务独立分支 agent/&lt;run_id&gt; + worktree，所有工具绑定这个目录；改动用 git diff main...分支 审查，合并走 PR 由人确认，失败直接删 worktree 和分支。

</details>

## 动手任务

按上面 7 步完成 M35，提交到 YokeAgent 仓库，并在 README 加一节"YokeDev 工具集"：4 个工具的参数、返回格式、安全限制，以及一段完整的 Run 示例（搜索 → 补丁冲突 → 重读 → 补丁成功 → 测试通过 → diff）。**验收标准**（和"项目"页一致）：① 每个任务一个独立分支和 worktree；② 改文件用 patch，失败时能给出冲突位置；③ 运行测试在沙箱里；④ 所有文件改动可以列出 diff。跑一遍 `uv run pytest -q` 截图。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M35：Coding Agent 工具集（read_file、search_code、apply_patch、run_tests），每个任务在独立的 git worktree 里，测试跑在沙箱里（粘贴工具代码和一次 Run 的日志）。请你像资深面试官做项目深挖：质疑我的路径保护有没有绕过方式、沙箱隔离是否足够、补丁冲突后模型会不会死循环、多个 Run 并发时磁盘和清理怎么办。一次一个问题，只指出问题，不要替我给出方案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 244 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day243](../Day243/README.md) ｜ [总目录](../INDEX.md) ｜ [Day245 →](../Day245/README.md)
