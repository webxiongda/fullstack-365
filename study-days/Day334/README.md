# Day 334 · 给开源 Agent 项目提一个 PR

> 第 48 周 · 前沿跟进 ｜ 阶段 P6 · 投递与面试
> 日期：2027-11-12（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：走通给开源 Agent 项目提 PR 的完整流程：选 issue、读贡献指南、fork 和同步上游、先写复现测试、按规范提交、写好 PR 描述、处理 Review，并用自检脚本在提交前拦住常见问题

**为什么值得学**：一个被合并的开源 PR 是简历上最硬的证据之一：说明你能读懂别人的大型代码库、按别人的规范协作；面试官也常问"你读过哪个 Agent 框架的源码"，有 PR 就有话讲

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 第一个开源 PR 怎么选？
2. PR 被拒最常见的原因？
3. PR 描述写什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| fork / upstream | fork 是你账号下的副本；upstream 指原仓库，你从它同步最新代码 |
| CONTRIBUTING.md | 项目的贡献指南：怎么搭环境、跑测试、提交格式、是否要签 CLA / DCO |
| DCO / CLA | DCO 是在提交里加 Signed-off-by 声明代码来源合法；CLA 是签一份贡献者协议 |
| Conventional Commits | `fix(scope): 说明` 这种提交标题格式，很多项目用它生成 Changelog |
| good first issue | 维护者标出来、适合新贡献者的问题 |

**结论**：第一个 PR 的目标是**"被合并"**，不是"做大"。选一个小而明确的 issue（文档错误、边界 bug、缺测试），先在 issue 里说明方案再动手，**严格照 CONTRIBUTING.md 来**，PR 小、有测试、描述清楚。被拒最常见的原因不是代码写得差，而是没先沟通、改动太大、不符合项目规范。

#### 1. 选项目和 issue（第 1 天）

- 优先选你**用过、读过源码**的项目：本课程用到的 LangGraph、OpenAI Agents SDK、MCP Python SDK，或第 173 天读过的开源 Coding Agent。
- 筛 issue：标签 good first issue / help wanted / bug；最近有维护者回复；没有人已经认领；能在本地复现。
- 先在 issue 下留言：**说清你复现的结果和打算怎么改**，问维护者是否接受。等到回复再写代码，能避免白干。

```
我在 [版本 / 提交号] 上复现了这个问题，步骤：……
原因看起来是 [文件:函数] 里 ……
我打算 ……，并补一个测试覆盖这个场景。这个方向可以吗？可以的话我来提 PR。
```

#### 2. 搭环境和分支（第 2 天）

```
gh repo fork org/agentkit --clone          # 或网页上 fork 后 git clone
cd agentkit
git remote add upstream https://github.com/org/agentkit.git
git fetch upstream && git switch -c fix/1287-retry-timeout upstream/main
# 按 CONTRIBUTING.md 装环境、跑全量测试，确认改之前是绿的
uv sync && uv run pytest -q
```

**坑**：在自己 fork 的 main 上直接改；不看贡献指南就用自己的格式化工具，把整个文件格式都改了。

#### 3. 先写复现测试，再改代码

测试先红、改完变绿，PR 里写"新增测试在修改前失败"。只改和 issue 相关的代码，不顺手重构、不改无关文件的格式。

#### 4. 提交和 PR 描述

```
git add -p                                  # 逐块确认，只加相关改动
git commit -s -m "fix(tools): retry on transient timeout in tool executor"   # -s 生成 DCO 签名
git push origin fix/1287-retry-timeout
gh pr create --fill                         # 或网页创建，按项目的 PR 模板填写
```

PR 描述三段：**What**（改了什么）、**Why**（关联 issue，Fixes #编号）、**How to test**（一条命令能验证）。如果项目有 PR 模板，严格按模板填。使用了 AI 辅助写代码的，**按项目的 AI 贡献政策**处理（有的要求声明），每一行你都要能解释。

#### 5. 处理 Review

- 每条评论都回复：改了就写"已改，见某提交"，不同意就礼貌说明理由并给出依据。
- 按项目习惯追加提交或整理提交历史；需要同步上游时 `git fetch upstream && git rebase upstream/main`，推自己分支用 `--force-with-lease`。
- CI 红了先自己看日志修，不要等维护者来提醒。一两周没人回复，可以礼貌地 ping 一次。

#### 6. 今天的代码：提 PR 前自检

示例里有 3 项不通过：第二个提交 "update test" 标题不规范、没有 DCO 签名，还误加了 `.env.local`。修法：`git rebase -i` 合并或改写那条提交并加 `-s`，`git rm --cached .env.local` 并加进 `.gitignore`。

#### 7. 面试怎么讲

按 STAR 讲，重点放在**读代码定位问题**和**按别人的规范协作**：issue 是什么、你怎么复现和定位到哪个函数、方案和维护者怎么沟通的、Review 里改了什么、最后合并了没有。没合并也能讲，讲你从 Review 里学到了什么。

**面试这样答：**（题目：你参与过开源吗？）我给一个开源 Agent 框架提过一个修复：工具执行器遇到临时超时会直接失败。我先在 issue 里贴了复现步骤和定位到的函数，说明打算加有上限的指数退避重试，维护者同意后才动手；先写了一个修改前会失败的测试，再改实现，提交按项目要求用 Conventional Commits 加 DCO 签名。Review 里维护者让我把重试次数做成可配置，我改完后合并了。这个过程让我熟悉了它的执行器设计，YokeAgent 的重试策略也参考了它。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day334_pr_check.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 334        # 打开这一天
node study-days/day.js 334 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day334_pr_check.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 20 | `def check()` |

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 给开源 Agent 项目提 PR 前的自检：维护者最常因为这些原因让你改了再来
import re
```

#### 第 2 段 · 原文件第 4～17 行

```python
COMMITS = [
    "fix(tools): retry on transient timeout in tool executor\n\nSigned-off-by: polarBear <polarbear@example.com>",
    "update test",
]
CHANGED = {"src/agentkit/tools/executor.py": 38, "tests/test_executor.py": 52, ".env.local": 2}  # 文件 -> 改动行数
PR_BODY = """## What
工具执行器遇到临时超时时按指数退避重试，最多 3 次。
## Why
Fixes #1287，复现步骤见 issue。
## How to test
uv run pytest tests/test_executor.py -q
"""
CC = re.compile(r"^(feat|fix|docs|refactor|test|chore|perf)(\([\w-]+\))?!?: .{10,72}$")
SECRET_FILE = re.compile(r"(^|/)\.env(\.|$)|\.pem$|id_rsa")
```

#### 第 3 段 · 原文件第 20～35 行

```python
def check() -> list[tuple[bool, str]]:
    r: list[tuple[bool, str]] = []
    for c in COMMITS:
        title = c.splitlines()[0]
        r.append((bool(CC.match(title)), f"提交标题符合 Conventional Commits：{title!r}"))
        r.append(("Signed-off-by:" in c, f"有 DCO 签名（git commit -s）：{title!r}"))
    src = [f for f in CHANGED if f.startswith("src/")]
    tests = [f for f in CHANGED if f.startswith("tests/")]
    r.append((not src or bool(tests), f"改了源码就要带测试：src {len(src)} 个，tests {len(tests)} 个"))
    total = sum(CHANGED.values())
    r.append((total <= 400, f"改动 {total} 行（建议 ≤ 400，大改先开 issue 讨论）"))
    leaked = sorted(f for f in CHANGED if SECRET_FILE.search(f))
    r.append((not leaked, f"没有提交密钥 / 本地配置文件：{leaked or '无'}"))
    r.append((bool(re.search(r"(Fixes|Closes) #\d+", PR_BODY)), "PR 描述关联了 issue（Fixes #编号）"))
    for sec in ("## What", "## Why", "## How to test"):
        r.append((sec in PR_BODY, f"PR 描述有 {sec} 段"))
```

#### 第 4 段 · 原文件第 36 行

```python
    return r
```

#### 第 5 段 · 原文件第 39～43 行

```python
results = check()
for ok, msg in results:
    print(("✅ " if ok else "❌ ") + msg)
bad = sum(not ok for ok, _ in results)
print(f"共 {len(results)} 项，{bad} 项不通过" + ("，先修好再提 PR" if bad else "，可以提 PR"))
```

### 参考输出（你的程序最后应该打印出这些）

```text
✅ 提交标题符合 Conventional Commits：'fix(tools): retry on transient timeout in tool executor'
✅ 有 DCO 签名（git commit -s）：'fix(tools): retry on transient timeout in tool executor'
❌ 提交标题符合 Conventional Commits：'update test'
❌ 有 DCO 签名（git commit -s）：'update test'
✅ 改了源码就要带测试：src 1 个，tests 1 个
✅ 改动 92 行（建议 ≤ 400，大改先开 issue 讨论）
❌ 没有提交密钥 / 本地配置文件：['.env.local']
✅ PR 描述关联了 issue（Fixes #编号）
✅ PR 描述有 ## What 段
✅ PR 描述有 ## Why 段
✅ PR 描述有 ## How to test 段
共 11 项，3 项不通过，先修好再提 PR
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# 自检一共几项不通过？
```

- A. 1 项
- B. 2 项
- C. 3 项
- D. 0 项

<details><summary>答案与解析</summary>

**正确答案：C**。"update test" 标题不规范、缺 DCO 签名，加上误提交了 .env.local，共 3 项。

</details>

### 2. 先作答

找到一个想修的 issue，第一步应该？

- A. 直接写代码提 PR
- B. 在 issue 下说明复现结果和方案，等维护者回复
- C. 先重构相关模块
- D. 私信维护者催合并

<details><summary>答案与解析</summary>

**正确答案：B**。先沟通方向，避免方案不被接受白干，也避免和别人重复。

</details>

### 3. 先作答

"git commit -s" 的作用是？

- A. 静默提交
- B. 在提交信息末尾加 Signed-off-by，满足 DCO
- C. 跳过 hook
- D. 压缩提交

<details><summary>答案与解析</summary>

**正确答案：B**。-s / --signoff 会追加 Signed-off-by: 姓名 &lt;邮箱&gt;。

</details>

### 4. 先作答

同步上游后需要推送你自己的 PR 分支，更安全的写法是？

- A. git push --force
- B. git push --force-with-lease
- C. 删掉分支重建 PR
- D. git push upstream main

<details><summary>答案与解析</summary>

**正确答案：B**。--force-with-lease 在远端被别人更新过时会拒绝覆盖，比 --force 安全；也绝不要直接推上游 main。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 第一个开源 PR 怎么选？</summary>

选用过、读过源码的项目里小而明确的 issue（good first issue / bug），先在 issue 里说明复现和方案，得到回复再写代码。

</details>

<details><summary>2. PR 被拒最常见的原因？</summary>

没先沟通、改动太大或夹带无关修改、不符合 CONTRIBUTING.md（提交格式、DCO / CLA、测试）。

</details>

<details><summary>3. PR 描述写什么？</summary>

What 改了什么、Why 关联 issue（Fixes #编号）、How to test 一条命令能验证；有模板就按模板。

</details>

## 动手任务

① 在 LangGraph、OpenAI Agents SDK、MCP Python SDK 或你读过的开源 Coding Agent 里，找 2 个符合条件的 issue（有维护者回复、没人认领、能复现），记下链接；② 按今天的步骤 fork、建分支、跑通全量测试，选其中一个在本地复现并写下定位到的文件和函数；③ 按模板在 issue 下写好留言草稿（发不发由你决定）；④ 把今天的自检脚本改成读取 `git log` 和 `git diff --stat` 的真实输出。交付：issue 链接、复现记录、留言草稿、自检脚本改造版。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我准备给一个开源 Agent 框架提第一个 PR（粘贴 issue 内容和我的复现记录）。请你扮演这个项目的维护者：先看我写的 issue 留言草稿（粘贴），指出维护者读完会有什么疑问；然后看我的改动思路，问我 3 个维护者 Review 时会问的问题（比如兼容性、测试覆盖、是否影响其他调用方），一次一个，不要直接告诉我怎么改。最后告诉我这个 PR 被合并的可能性和最大的阻碍。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 334 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day333](../Day333/README.md) ｜ [总目录](../INDEX.md) ｜ [Day335 →](../Day335/README.md)
