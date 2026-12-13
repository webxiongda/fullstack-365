# Day 173 · 读源码：开源 Coding Agent 的主循环

> 第 25 周 · Agent SDK 与生态 ｜ 阶段 P3 · Agent 核心
> 日期：2027-06-04（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说出开源 Coding Agent（mini-swe-agent、Codex CLI、OpenCode、Claude Code 一类）主循环的共同骨架，并写出"复现 → 读代码 → 编辑 → 验证 → 提交"的最小循环

**为什么值得学**：YokeDev（第 37 周起）就是一个 Coding Agent，读懂开源实现能少走很多弯路；面试官常问"你读过哪些 Agent 的源码、学到了什么"，能讲出具体设计取舍很加分

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 开源 Coding Agent 主循环的共同骨架？
2. 读 Agent 源码学到的一个设计取舍？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Coding Agent | 能读写代码、跑命令、跑测试来完成编程任务的 Agent，比如 Claude Code、Codex CLI、OpenCode、Aider |
| Observation 观察 | 动作执行后的结果（命令输出、文件内容、报错），回填给模型做下一步判断 |
| str_replace 编辑 | 编辑文件的一种方式：给出"旧字符串 → 新字符串"，旧字符串必须在文件里恰好出现一次 |
| 上下文压缩 | 对话太长时把早期内容总结成一段摘要，腾出窗口（第 22 周 Memory 讲过） |
| SWE-bench | 用真实 GitHub issue 评测 Coding Agent 能否修好 bug 的基准 |

**结论**：读了一圈开源 Coding Agent 会发现，**主循环都很短**，就是你第 17 周写的 Agent Loop：模型出一个动作 → 执行 → 观察回填 → 直到模型说"提交"或超限。真正的差别在循环外面：**工具怎么设计、输出怎么截断、编辑怎么做才可靠、权限和沙箱怎么管、上下文满了怎么办**。今天的代码是按这些项目的共同结构写的最小版本。

说明：今天不联网，下面对各项目的描述基于它们公开的代码和文档（2025 年的版本），细节以你实际 clone 的版本为准。读源码时建议从 `agent.py` / `loop` / `session` 这类文件名找入口，先找 `while` 循环。

**1. 几个项目的设计取舍**

| 项目 | 主循环特点 | 值得学的点 |
| --- | --- | --- |
| mini-swe-agent | 约百行；**只有一个 bash 工具**，动作从回复的代码块里解析；模型输出约定的结束标记就提交 | 极简也能在 SWE-bench 上跑出不错的分数，说明"工具少而通用"可行；每一步都是独立的 subprocess，方便放进沙箱 |
| Codex CLI | Rust 实现；工具调用走 function calling；shell 命令按审批模式决定要不要问用户 | 审批模式分级（只读 / 自动改文件 / 完全自动）；用 patch 格式改文件；系统级沙箱 |
| Claude Code / OpenCode | while 循环直到模型不再调工具；内置 Read / Edit / Bash / Grep 等工具；可派子 Agent | str_replace 式编辑；上下文接近上限时自动压缩；TODO 列表让模型自己跟踪进度；Hook 和权限规则 |
| Aider | 以"编辑格式"为核心：让模型输出 search / replace 块或 diff | 仓库地图（repo map）：把代码库的符号摘要放进上下文，而不是全文 |

**2. 共同骨架（今天代码对应的部分）**

```
messages = [system, user_task]
for step in range(max_steps):          # 1. 步数上限（有的还有成本上限）
    action = llm(messages)             # 2. 模型出动作
    if action is submit: return        # 3. 显式的提交动作，而不是"没调工具就算完"
    obs = execute(action)              # 4. 执行：沙箱 + 权限 + 超时
    obs = truncate(obs)                # 5. 截断：只留尾部 / 关键行
    messages += [action, obs]          # 6. 回填；太长时压缩
return "超限，交给人"
```

**3. 今天输出里的四个细节**

- **先复现再改**：第 1 步跑测试拿到 `AssertionError: add(2, 3) 得到 -1`。好的 Coding Agent 提示词都会要求"先复现"，和第 4 周学的调试方法一样。
- **编辑失败也是观察**：第 4 步重复编辑，`'a - b' 出现 0 次`，返回错误而不是抛异常，模型看到后会重新读文件。要求"恰好 1 次"是为了避免改错位置（出现 2 次时你不知道模型想改哪个）。
- **输出截断**：`run` 只回填最后一行。真实项目里测试输出可能几千行，全塞进去会撑爆上下文，常见做法是保留头尾各 N 行。
- **验证后才提交**：第 5 步测试通过，第 6 步才 submit。可以在 Runtime 层强制"提交前必须有一次测试通过的观察"，不完全相信模型。

代码细节：子进程用 `python -B` 不写 .pyc 缓存。因为 `a - b` 改成 `a + b` 文件大小不变，如果在同一秒内改完，Python 可能误用旧缓存，这是写 Coding Agent 时真实会遇到的坑。

**4. 读源码的方法（今天的作业会用到）**

1. 先跑起来，开最详细的日志，看一次任务里模型收到了什么、回了什么。
2. 找主循环：搜 `while`、`max_steps`、`step_limit`、`tool_calls`。
3. 画出"一轮"的时序：组装 messages → 调模型 → 解析 → 权限检查 → 执行 → 截断 → 回填。
4. 重点看三处：**工具定义（描述怎么写）、编辑工具的实现、超限 / 出错时怎么收尾**。
5. 记下"我会怎么改"，这就是面试里"读源码学到了什么"的素材。

**在 YokeAgent 里**：第 37 周开始的 YokeDev 直接用这个骨架：工具只给 read / edit / run_tests / submit 四个，run 走沙箱，编辑用 str_replace，Runtime 层强制"提交前测试必须通过"。

**面试这样答：**我读过 mini-swe-agent 和 Claude Code / Codex CLI 一类的实现，主循环都很短：模型出动作、执行、截断输出后回填，直到显式提交或超过步数。差别在循环外：mini-swe-agent 只给一个 bash 工具，证明工具少而通用也能做好；Claude Code 用 str_replace 式编辑，要求旧字符串唯一出现，避免改错位置，上下文满了会压缩；Codex CLI 按审批模式分级管理命令执行。我自己的版本里加了一条：提交前必须有一次测试通过的观察，不完全相信模型说的完成。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day173_coding_loop.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 173        # 打开这一天
node study-days/day.js 173 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day173_coding_loop.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 21 | `def execute()` |
| 39 | `def agent_loop()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# 仿照开源 Coding Agent（mini-swe-agent / Codex CLI 一类）的主循环：模型出动作 -> 执行 -> 观察回填 -> 直到提交或超限
import subprocess
import sys
import tempfile
from pathlib import Path
```

#### 第 2 段 · 原文件第 7～8 行

```python
BUGGY = "def add(a, b):\n    return a - b\n"
TEST = "from calc import add\nassert add(2, 3) == 5, f'add(2, 3) 得到 {add(2, 3)}'\nprint('测试通过')\n"
```

#### 第 3 段 · 原文件第 10～18 行

```python
# 假模型：根据已经拿到的观察条数决定下一步动作（真实场景是 LLM 读完整个 messages 再决定）
SCRIPT = [
    {"tool": "run", "cmd": "python test_calc.py"},          # 先复现问题
    {"tool": "read", "path": "calc.py"},                    # 读代码找原因
    {"tool": "edit", "path": "calc.py", "old": "a - b", "new": "a + b"},
    {"tool": "edit", "path": "calc.py", "old": "a - b", "new": "a + b"},  # 重复编辑：old 已不存在
    {"tool": "run", "cmd": "python test_calc.py"},          # 改完再验证
    {"tool": "submit", "summary": "add 里把减号改成加号，测试通过"},
]
```

#### 第 4 段 · 原文件第 21～36 行

```python
def execute(action: dict, cwd: Path) -> str:
    if action["tool"] == "run":  # 真实 Agent 这里要过沙箱和命令白名单（第 29 周）
        args = [sys.executable, "-B"] + action["cmd"].split()[1:]
        p = subprocess.run(args, cwd=cwd, capture_output=True, text=True, timeout=10)
        tail = (p.stdout + p.stderr).strip().splitlines()[-1]  # 只回填最后一行，防止输出撑爆上下文
        return f"exit={p.returncode} {tail}"
    if action["tool"] == "read":
        return (cwd / action["path"]).read_text()
    if action["tool"] == "edit":  # str_replace 式编辑：old 必须唯一出现，否则报错让模型重试
        f = cwd / action["path"]
        text = f.read_text()
        if text.count(action["old"]) != 1:
            return f"编辑失败：'{action['old']}' 出现 {text.count(action['old'])} 次，必须恰好 1 次"
        f.write_text(text.replace(action["old"], action["new"]))
        return "编辑成功"
    return f"未知工具 {action['tool']}"
```

#### 第 5 段 · 原文件第 39～50 行

```python
def agent_loop(task: str, cwd: Path, max_steps: int = 8) -> str:
    messages = [{"role": "system", "content": "你是编码 Agent"}, {"role": "user", "content": task}]
    for step in range(1, max_steps + 1):
        observations = sum(m["role"] == "tool" for m in messages)
        action = SCRIPT[observations]
        messages.append({"role": "assistant", "content": str(action)})
        if action["tool"] == "submit":
            return f"第 {step} 步提交：{action['summary']}（共 {len(messages)} 条消息）"
        obs = execute(action, cwd)
        print(f"step {step} {action['tool']:<6} -> {obs.strip().splitlines()[-1]}")
        messages.append({"role": "tool", "content": obs})
    return "超过步数上限，停止并交给人"
```

#### 第 6 段 · 原文件第 53～57 行

```python
with tempfile.TemporaryDirectory() as tmp:
    repo = Path(tmp)
    (repo / "calc.py").write_text(BUGGY)
    (repo / "test_calc.py").write_text(TEST)
    print(agent_loop("修复 test_calc.py 失败的测试", repo))
```

### 参考输出（你的程序最后应该打印出这些）

```text
step 1 run    -> exit=1 AssertionError: add(2, 3) 得到 -1
step 2 read   ->     return a - b
step 3 edit   -> 编辑成功
step 4 edit   -> 编辑失败：'a - b' 出现 0 次，必须恰好 1 次
step 5 run    -> exit=0 测试通过
第 6 步提交：add 里把减号改成加号，测试通过（共 13 条消息）
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码第 4 步重复执行同一个 edit，结果是？

- A. 再次编辑成功
- B. 编辑失败：'a - b' 出现 0 次
- C. 程序抛异常退出
- D. 自动跳过

<details><summary>答案与解析</summary>

**正确答案：B**。第 3 步已经改掉了 a - b，再找就是 0 次；错误作为观察回填，循环继续。

</details>

### 2. 先作答

str_replace 编辑为什么要求旧字符串"恰好出现 1 次"？

- A. 为了性能
- B. 出现多次时不知道该改哪一处，容易改错位置
- C. Python 的 replace 只能替换一次
- D. 为了兼容 Windows 换行

<details><summary>答案与解析</summary>

**正确答案：B**。唯一性保证编辑落在模型想改的位置，否则让模型补充更多上下文。

</details>

### 3. 先作答

mini-swe-agent 一类极简 Coding Agent 只给模型什么工具？

- A. 读 / 写 / 搜索三个
- B. 只有一个 bash
- C. 20 个专用工具
- D. 不给工具

<details><summary>答案与解析</summary>

**正确答案：B**。一个通用的 bash 工具，每步一个独立 subprocess，便于放进沙箱。

</details>

### 4. 先作答

测试输出有 5000 行，回填给模型时最常见的做法是？

- A. 全部回填
- B. 截断，保留头尾或关键行，并标注原始长度
- C. 直接丢弃
- D. 让模型自己去读日志文件

<details><summary>答案与解析</summary>

**正确答案：B**。截断防止撑爆上下文；标注被截断，模型需要时可以再查。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 开源 Coding Agent 主循环的共同骨架？</summary>

组装 messages → 模型出动作 → 显式 submit 就结束 → 执行（沙箱、权限、超时）→ 截断输出 → 回填，太长就压缩；超过步数 / 成本交给人。

</details>

<details><summary>2. 读 Agent 源码学到的一个设计取舍？</summary>

例如：str_replace 编辑要求旧字符串唯一，避免改错位置；或 mini-swe-agent 只用一个 bash 工具，工具少而通用也能做好。

</details>

## 动手任务

选一个开源 Coding Agent（推荐 mini-swe-agent，代码最短），clone 下来找到主循环，在 `yoke-agent/docs/reading/coding-agent.md` 写读书笔记：① 主循环所在文件和行号；② 画出一轮的时序（6 步以内）；③ 它的结束条件和上限有哪些；④ 两处"我会怎么改"。再给今天的代码加一个规则：没有出现过 `exit=0` 的观察就提交时，拒绝并回填"请先让测试通过"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天读了开源 Coding Agent 的主循环（mini-swe-agent、Claude Code、Codex CLI 一类），自己写了一个"复现 → 读 → 编辑 → 验证 → 提交"的最小循环。我会贴出我的读书笔记。请你像面试官一样追问：主循环在哪、结束条件是什么、编辑工具为什么这样设计、输出怎么截断、权限怎么管。每次只问一个，答得空泛时让我举源码里的具体例子，不要替我回答。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 173 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day172](../Day172/README.md) ｜ [总目录](../INDEX.md) ｜ [Day174 →](../Day174/README.md)
