# Day 243 · Git 分支隔离与 worktree

> 第 35 周 · Coding Agent 原理 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-08-13（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 git worktree 给每个 Agent 任务开独立分支和目录，在 Python 里用 subprocess 安全地调 git，并能列出 diff、丢弃失败任务、说清为什么同一分支不能开两个 worktree

**为什么值得学**：M35 的验收第一条就是"每个任务一个独立分支和 worktree"；面试官会问"Agent 改坏了怎么办""多个 Agent 同时改一个仓库怎么办"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 为什么 Agent 任务用 git worktree？
2. Python 里调 git 要注意什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| git worktree | 同一个仓库同时检出多个工作目录，每个目录对应一个分支，共享同一份 .git 对象库 |
| 分支隔离 | Agent 只在自己的分支上提交，主干 main 不受影响，最后通过 PR / 合并进入主干 |
| porcelain 输出 | git 给脚本用的稳定格式（`--porcelain`），字段固定，适合程序解析 |
| GIT_CONFIG_GLOBAL | 环境变量，指定全局配置文件；设成空设备就不读用户的 ~/.gitconfig |
| prune | 清理已经被删掉目录的 worktree 记录 |

**结论**：每个 Agent 任务 = **一个新分支 + 一个 worktree 目录**。好处有三个：① 多个 Agent 并行互不干扰，不用每个任务都 clone 一份仓库；② 主干永远干净，改坏了直接删掉 worktree 和分支；③ 所有改动都在分支上，`git diff main..agent/task-1` 就能完整审查。

**1. 为什么不用 clone 或 stash**

| 方案 | 问题 |
| --- | --- |
| 直接在用户的工作目录改 | 和人的改动混在一起，改坏了难撤回；两个 Agent 同时改会互相覆盖 |
| 每个任务 git clone 一份 | 大仓库每次 clone 慢、占磁盘；对象库不共享 |
| git stash / checkout 切换 | 同一时间只能有一个分支在工作，不能并行 |
| **git worktree** | 共享对象库，创建快；每个目录独立，可以并行；天然按分支隔离 |

**2. 常用命令**

```
git worktree add -b agent/task-1 ../wt-task-1 main   # 基于 main 新建分支并检出到新目录
git worktree list --porcelain                         # 列出所有 worktree（给程序解析）
git worktree remove ../wt-task-2                      # 删除；有未提交改动会拒绝
git worktree remove --force ../wt-task-2              # 确认丢弃时强制删除
git branch -D agent/task-2                            # 删掉失败任务的分支
git worktree prune                                    # 目录被手动删了，清理残留记录
```

**3. 今天代码演示的几件事**

- 两个 worktree 各改各的：main 的 status 是空，task-1 是 `M app.py`，task-2 是 `?? notes.md`。
- **同一个分支不能被两个 worktree 同时检出**，git 会报 "already used by worktree"。这正好保证了一个任务只有一个执行者，相当于免费的互斥锁。
- 有未提交改动的 worktree，`remove` 会拒绝，要 `--force`。Agent 平台里"丢弃任务"是用户明确确认后的操作，所以平台代码才用 `--force`。
- 最后 main 上的 app.py 仍然是 `TIMEOUT = 30`，改动只在 `agent/task-1` 分支上。

**4. 在 Python 里调 git 的规范**

- **参数用列表，不拼字符串，不用 shell=True**：分支名来自用户输入时，拼字符串会被注入（`task-1; rm -rf ~`）。分支名还要按 `^[a-z0-9/_-]+$` 校验。
- **不读用户的全局配置**：用户的 ~/.gitconfig 可能开了提交签名、配了 hooks、改了默认分支名，Agent 跑起来会卡在输密码或行为不一致。今天用 `GIT_CONFIG_GLOBAL=/dev/null` 和 `GIT_CONFIG_NOSYSTEM=1`，提交者用环境变量指定为 yoke-agent。
- **固定语言**：`LC_ALL=C` 让 git 输出英文，解析错误信息时不会因为系统语言变了而失效。
- **不打印不稳定的内容**：commit hash、时间、绝对路径每次都变。今天 diff 跳过了带 hash 的 index 行，worktree 列表只数个数。
- 能用 porcelain 或 `--format` 的地方都用，别去解析给人看的输出。

**5. 生命周期设计**：任务创建 → `worktree add`（分支名 `agent/`）→ Agent 执行，每个有意义的步骤提交一次（方便回滚到中间状态）→ 完成后推送分支、创建 PR，人审查合并 → 清理 worktree。失败或取消：保留分支一段时间方便排查，定时任务清理超过 7 天的 worktree 和分支。磁盘上 worktree 放在专门的目录（比如 `/var/yoke/worktrees/`），不要放在用户仓库里面。

**6. worktree 不是沙箱**：worktree 只隔离了"改哪个目录、哪个分支"，Agent 跑的测试仍然能读整台机器、能联网。所以 M35 还要求"运行测试在沙箱里"：把 worktree 目录挂进 Docker 容器执行（第 29 周），网络关掉，资源限制好。

**前端类比**：worktree 像 **Vercel 的 Preview Deployment**：每个 PR 一个独立的预览环境，互不影响，合并前随便折腾，主站不受影响。

**在 YokeAgent 里**：YokeDev 的每个 Run 创建时分配 `agent/run-` 分支和 worktree，路径记在 Run 表里；Run 结束后在详情页展示 `git diff main...agent/run-`，用户点"创建 PR"才推送。

**面试这样答：**Agent 改代码我用 git worktree 做隔离：每个任务基于 main 新建 agent/任务号 分支，并检出到独立目录。worktree 共享对象库，比 clone 快，多个任务能并行；同一分支不能被两个 worktree 检出，天然保证一个任务一个执行者；改坏了直接删 worktree 和分支，主干不受影响；所有改动用 git diff 审查，合并走 PR 由人确认。调 git 时参数用列表不用 shell，不读用户全局配置，输出固定英文、用 porcelain 格式解析。worktree 只隔离文件，执行测试还要放进 Docker 沙箱。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day243_worktree.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 243        # 打开这一天
node study-days/day.js 243 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day243_worktree.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 12 | `def git()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# 每个 Agent 任务一个分支 + 一个 worktree：互不干扰，主干永远干净，改动随时能 diff、能丢弃
import os
import subprocess
import tempfile
from pathlib import Path
```

#### 第 2 段 · 原文件第 7～9 行

```python
ENV = {**os.environ, "LC_ALL": "C", "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1",
       "GIT_AUTHOR_NAME": "yoke-agent", "GIT_AUTHOR_EMAIL": "agent@yoke.dev",
       "GIT_COMMITTER_NAME": "yoke-agent", "GIT_COMMITTER_EMAIL": "agent@yoke.dev"}
```

#### 第 3 段 · 原文件第 12～14 行

```python
def git(cwd: Path, *args: str, check: bool = True) -> subprocess.CompletedProcess:
    # 不读用户全局配置（签名、hooks 都可能让 Agent 卡住），输出统一英文方便解析
    return subprocess.run(["git", *args], cwd=cwd, env=ENV, capture_output=True, text=True, check=check)
```

#### 第 4 段 · 原文件第 17～24 行

```python
with tempfile.TemporaryDirectory() as d:
    base = Path(d)
    repo = base / "repo"
    repo.mkdir()
    git(repo, "init", "-q", "-b", "main")
    (repo / "app.py").write_text("TIMEOUT = 30\n")
    git(repo, "add", ".")
    git(repo, "commit", "-q", "-m", "init")
```

#### 第 5 段 · 原文件第 26～28 行

```python
    for task in ["task-1", "task-2"]:          # 1. 每个任务：新分支 + 独立目录
        git(repo, "worktree", "add", "-q", "-b", f"agent/{task}", str(base / f"wt-{task}"), "main")
    wt1, wt2 = base / "wt-task-1", base / "wt-task-2"
```

#### 第 6 段 · 原文件第 30～34 行

```python
    (wt1 / "app.py").write_text("TIMEOUT = 60\n")          # 2. 两个 Agent 各改各的
    (wt2 / "notes.md").write_text("draft\n")
    print("main   status:", repr(git(repo, "status", "--short").stdout))
    print("task-1 status:", repr(git(wt1, "status", "--short").stdout))
    print("task-2 status:", repr(git(wt2, "status", "--short").stdout))
```

#### 第 7 段 · 原文件第 36～38 行

```python
    print("task-1 diff:")                                  # 3. 所有改动都能列 diff 给人审查
    print(git(wt1, "diff").stdout.split("\n", 2)[2].rstrip())
    git(wt1, "commit", "-q", "-am", "agent: timeout 60")
```

#### 第 8 段 · 原文件第 40～41 行

```python
    r = git(repo, "worktree", "add", str(base / "wt-dup"), "agent/task-1", check=False)
    print("同一分支再开 worktree:", "拒绝" if r.returncode else "成功", "| already used" if "already used" in r.stderr else "")
```

#### 第 9 段 · 原文件第 43～46 行

```python
    r = git(repo, "worktree", "remove", str(wt2), check=False)   # 4. 丢弃失败的任务
    print("删除有改动的 worktree:", "拒绝" if r.returncode else "成功")
    git(repo, "worktree", "remove", "--force", str(wt2))
    git(repo, "branch", "-D", "-q", "agent/task-2")
```

#### 第 10 段 · 原文件第 48～53 行

```python
    lines = git(repo, "worktree", "list", "--porcelain").stdout.splitlines()
    print("worktree 数:", sum(l.startswith("worktree ") for l in lines))
    print("分支:", git(repo, "branch", "--format=%(refname:short)").stdout.split())
    print("main..task-1 提交:", git(repo, "log", "--format=%s", "main..agent/task-1").stdout.strip())
    print(git(repo, "diff", "--stat", "main", "agent/task-1").stdout.rstrip())
    print("main 上的 app.py:", (repo / "app.py").read_text().strip())
```

### 参考输出（你的程序最后应该打印出这些）

```text
main   status: ''
task-1 status: ' M app.py\n'
task-2 status: '?? notes.md\n'
task-1 diff:
--- a/app.py
+++ b/app.py
@@ -1 +1 @@
-TIMEOUT = 30
+TIMEOUT = 60
同一分支再开 worktree: 拒绝 | already used
删除有改动的 worktree: 拒绝
worktree 数: 2
分支: ['agent/task-1', 'main']
main..task-1 提交: agent: timeout 60
 app.py | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
main 上的 app.py: TIMEOUT = 30
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，task-2 的 status 是？

- A. ' M notes.md\n'
- B. '?? notes.md\n'
- C. ''

<details><summary>答案与解析</summary>

**正确答案：B**。notes.md 是新文件，没有 add，所以是未跟踪 ??。

</details>

### 2. 先作答

# 对已经被 wt-task-1 检出的 agent/task-1 再 worktree add 一次，结果是？

- A. 成功，两个目录共享改动
- B. 拒绝，stderr 里有 already used
- C. 自动新建 agent/task-1-2 分支

<details><summary>答案与解析</summary>

**正确答案：B**。同一分支只能被一个 worktree 检出，这保证一个任务只有一个执行者。

</details>

### 3. 先作答

# 最后一行：main 上的 app.py 是？

- A. TIMEOUT = 60
- B. TIMEOUT = 30
- C. 文件不存在

<details><summary>答案与解析</summary>

**正确答案：B**。改动提交在 agent/task-1 分支上，main 工作目录不受影响。

</details>

### 4. 先作答

为什么 subprocess 调 git 时设置 GIT_CONFIG_GLOBAL=/dev/null？

- A. 让 git 跑得更快
- B. 不读用户全局配置，避免提交签名、hooks 等让 Agent 卡住或行为不一致
- C. git 要求必须设置

<details><summary>答案与解析</summary>

**正确答案：B**。用户的 ~/.gitconfig 可能开了 GPG 签名、改了默认分支，Agent 环境要可控、可复现。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么 Agent 任务用 git worktree？</summary>

一个任务一个分支 + 目录：共享对象库比 clone 快、能并行；同一分支不能被两个 worktree 检出，天然互斥；改坏了删掉即可，改动用 diff 审查。

</details>

<details><summary>2. Python 里调 git 要注意什么？</summary>

参数用列表不用 shell=True，分支名做校验；不读用户全局配置；LC_ALL=C 固定输出语言；用 porcelain / --format 解析，不依赖 hash、时间、路径。

</details>

## 动手任务

在今天的代码上：① 写一个 `create_task(repo, task_id)`，用正则校验 task_id 只能是小写字母、数字和横线，非法时抛 ValueError（用 `"1; rm -rf ~"` 测试）；② 写 `cleanup(repo, task_id, force)`：force 为 False 且有改动时返回"有未提交改动"；③ 用 `git worktree list --porcelain` 解析出每个 worktree 的分支名（`branch refs/heads/...` 那一行）并打印。交付：代码 + 输出，不打印 hash 和路径。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了用 git worktree 给 Coding Agent 做分支隔离，并用 Python subprocess 演示了创建、并行修改、diff、丢弃（粘贴代码）。请你扮演面试官追问：为什么不用 clone 或 Docker 镜像快照、多个 Agent 改了同一个文件最后怎么合并、worktree 积累太多怎么清理、worktree 和沙箱分别隔离了什么。一次一个问题，等我回答后再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 243 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day242](../Day242/README.md) ｜ [总目录](../INDEX.md) ｜ [Day244 →](../Day244/README.md)
