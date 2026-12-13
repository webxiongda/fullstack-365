# Day 239 · Coding Agent 架构：读、改、跑、验

> 第 35 周 · Coding Agent 原理 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-08-09（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能画出 Coding Agent 的"读 → 改 → 跑 → 验"主循环，说清每类工具该返回什么，并用假模型跑通一次"搜索定位 → 精确替换 → 跑测试 → 全绿结束"

**为什么值得学**：AI 研发 Agent 是小米、金山办公这类公司 Agent 岗最常被拿来深挖的场景；第 37 周开始做的 YokeDev 就是这个循环，今天先把骨架讲清楚

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Coding Agent 的四个阶段和对应工具？
2. 设计 Coding Agent 工具的三条原则？
3. 为什么模型说"完成"不能直接结束？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Coding Agent | 能自己读代码、改代码、跑命令、看结果再决定下一步的 Agent，比如 Claude Code、Codex CLI、Aider、OpenHands |
| ACI（Agent-Computer Interface） | 专门给 Agent 设计的工具接口。SWE-agent 论文提出的说法：工具的输入输出要按模型的习惯设计，而不是照搬人用的命令行 |
| Observation 观察 | 工具执行后回给模型的结果，比如搜索命中的"文件:行号:内容"、测试的通过数 |
| 验收器 Verifier | 判断"改对了没有"的客观信号：测试、类型检查、lint、构建。Coding Agent 比聊天助手可靠，靠的就是它 |
| 精确替换 edit | 给出旧片段和新片段，旧片段在文件里必须**恰好出现一次**才替换 |

**结论**：Coding Agent = 第 17 周的 Agent Loop + 一组面向代码仓库的工具 + 以测试为准的验收。它和"聊天里给你一段代码"的区别是：**它能运行代码并看到结果**，改错了会从测试失败里得到反馈再改。所以设计 Coding Agent，重点不在 Prompt 写得多漂亮，而在**工具返回什么、验收信号是否可靠、改坏了能不能撤回**。

**1. 四个阶段，每个阶段的工具**

| 阶段 | 典型工具 | 返回给模型什么 | 本周哪天细讲 |
| --- | --- | --- | --- |
| 读：定位 | search（ripgrep）、read_file（带行号、分段）、repo_map | "文件:行号:内容"，最多几十条；大文件只给一段 | 第 240 天 |
| 改：编辑 | edit（search/replace）、apply_patch（unified diff）、write_file | 成功 / 失败原因（匹配 0 次、多次、冲突在第几行） | 第 241 天 |
| 跑：执行 | run_tests、run_lint、typecheck、受限的 shell | 通过数、失败用例名、第一条断言信息，**不回原始长日志** | 第 242 天 |
| 验：判断 | 测试全绿 + diff 审查 + 人工确认 | 是否结束、是否交给人 | 第 242、243 天 |

**2. 主循环长什么样**

```
history = [system_prompt, user_task]
for step in range(MAX_STEPS):                 # 步数上限，防死循环
    action = llm(history, tools)              # 模型决定调哪个工具
    if action.name == "finish":
        if not verify():                      # 模型说完成不算，测试说了算
            history.append("测试未通过，不能结束"); continue
        break
    obs = run_tool(action)                    # 在隔离的 worktree 里执行
    history.append(compress(obs))             # 观察要压缩：只留关键信息
else:
    hand_over_to_human()
```

今天的代码就是这个循环的最小版本：假模型按"search → read_file → edit → run_tests"的剧本出动作，看到 `failed=0` 就 finish。修改前测试是 `ran=2 failed=2`（200 × 0.2 = 40 不等于 160，50 × 0 = 0 不等于 50），一次 edit 把 `* discount` 改成 `* (1 - discount)` 后全绿。

**3. 工具设计比 Prompt 更重要（ACI 的几条经验）**

- **输出要短且可定位**：search 返回"文件:行号:内容"，不要返回整个文件；read_file 支持起止行，大文件分段读。
- **失败要可行动**：edit 失败时说清"old 出现 0 次 / 3 次"，模型才知道是该重新读文件还是该扩大上下文。
- **测试结果要结构化**：只回 ran / failed / 失败用例名 / 第一条断言；原始日志存起来供人看。今天的 `run_tests` 故意不回耗时这类每次都变的内容。
- **一个工具做一件事**：给一个万能 bash 很省事，但模型容易写出 `sed -i` 改坏文件、或者 `cat` 一个 2 万行的日志把上下文塞满。常用操作做成专用工具，bash 只作兜底并加白名单。

**4. 开源 Coding Agent 的做法（以各项目当前文档为准）**：Aider 用 Repo Map 给模型看仓库结构，编辑用 search/replace 块或 diff；SWE-agent 提出 ACI，给模型做了带窗口的文件查看和编辑命令；OpenHands 把执行放进 Docker 沙箱；Claude Code、Codex CLI 都提供读文件、搜索、编辑、执行命令几类工具，编辑分别以字符串替换和 patch 为主。共同点：**读得少而准、改得小而可校验、跑在隔离环境、以测试为准**。

**5. 验收：为什么"模型说完成"不算**：模型会过早宣布成功，也会为了让测试通过去改测试。所以：① finish 前程序自己再跑一遍测试；② 测试文件对 Agent 只读（第 242 天）；③ 没有测试的需求，先让 Agent 写一个能复现问题的失败测试，再修；④ 最终 diff 交给人 Review，合并和 push 永远需要人确认。

**6. 常见坑**：把整个仓库塞进上下文；edit 的旧片段太短匹配到多处；测试日志原样回传撑爆上下文；循环里没有"连续 N 步没有进展就停"的检测；直接在用户的工作目录里改，改坏了没法撤回（第 243 天用 worktree 解决）。

**前端类比**：这个循环很像你开着 **Vite + Vitest watch** 写代码：改一行 → 测试自动重跑 → 看红绿 → 再改。区别是改代码的人换成了模型，所以测试必须更可靠、反馈必须更短。

**在 YokeAgent 里**：YokeDev 是跑在 YokeAgent Runtime 上的一个 Agent 配置，四类工具注册进第 18 周的 Tool Registry；每次工具调用是一个 Step，Trace 里能看到"搜了什么、改了哪、测试从 2 个失败变成 0 个"。

**面试这样答：**Coding Agent 本质是一个 Agent 循环加上面向代码库的工具：读（搜索、按行读文件、Repo Map）、改（精确替换或 patch）、跑（测试、lint、类型检查）、验（以测试结果为准）。我设计时重点放在工具接口上：输出短而可定位，失败信息可行动，测试只回失败用例和第一条断言。模型说完成不算，程序会再跑一遍测试；测试文件对 Agent 只读防止作弊；所有改动在独立的 git worktree 里，最后以 diff 交给人审查，合并需要人确认。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day239_coding_loop.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 239        # 打开这一天
node study-days/day.js 239 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day239_coding_loop.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `def run_tests()` |
| 23 | `def tool()` |
| 42 | `def fake_llm()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
# Coding Agent 主循环：读（search / read）→ 改（edit）→ 跑（run_tests）→ 验（看测试结果决定是否结束）
import re
import subprocess
import sys
import tempfile
from pathlib import Path
```

#### 第 2 段 · 原文件第 8～11 行

```python
CALC = "def total(prices: list[int], discount: float) -> int:\n    return int(sum(prices) * discount)\n"
TEST = ("import unittest\nfrom calc import total\n\nclass T(unittest.TestCase):\n"
        "    def test_discount(self):\n        self.assertEqual(total([100, 100], 0.2), 160)\n"
        "    def test_no_discount(self):\n        self.assertEqual(total([50], 0), 50)\n")
```

#### 第 3 段 · 原文件第 14～20 行

```python
def run_tests(root: Path) -> str:
    # 真实项目要放进沙箱（第 29 周），这里只做超时 + 固定工作目录
    r = subprocess.run([sys.executable, "-B", "-m", "unittest", "-q"], cwd=root,
                       capture_output=True, text=True, timeout=30)
    ran = re.search(r"Ran (\d+) test", r.stderr).group(1)
    bad = re.search(r"failures=(\d+)", r.stderr)
    return f"ran={ran} failed={bad.group(1) if bad else 0}"      # 不把耗时等不稳定内容回给模型
```

#### 第 4 段 · 原文件第 23～38 行

```python
def tool(root: Path, name: str, args: dict) -> str:
    if name == "search":       # 简化版 grep：返回 文件:行号:内容
        hits = [f"{p.name}:{i}:{line.strip()}" for p in sorted(root.glob("*.py"))
                for i, line in enumerate(p.read_text().splitlines(), 1) if args["q"] in line]
        return "\n".join(hits)
    if name == "read_file":
        return (root / args["path"]).read_text()
    if name == "edit":         # 精确替换，old 必须唯一出现，防止改错地方
        p = root / args["path"]
        text = p.read_text()
        if text.count(args["old"]) != 1:
            return f"edit 失败：old 出现 {text.count(args['old'])} 次"
        p.write_text(text.replace(args["old"], args["new"]))
        return "edit ok"
    if name == "run_tests":
        return run_tests(root)
```

#### 第 5 段 · 原文件第 39 行

```python
    return f"未知工具 {name}"
```

#### 第 6 段 · 原文件第 42～50 行

```python
def fake_llm(history: list[tuple[str, str]]) -> tuple[str, dict]:
    # 假模型：按"读 → 改 → 跑 → 验"的固定剧本出动作；真实模型会看 history 决定
    script = [("search", {"q": "def total"}), ("read_file", {"path": "calc.py"}),
              ("edit", {"path": "calc.py", "old": "* discount)", "new": "* (1 - discount))"}),
              ("run_tests", {})]
    step = len(history)
    if step > 0 and history[-1][1].endswith("failed=0"):
        return "finish", {"summary": "折扣应乘 (1 - discount)，测试全部通过"}
    return script[step] if step < len(script) else ("finish", {"summary": "放弃"})
```

#### 第 7 段 · 原文件第 53～68 行

```python
with tempfile.TemporaryDirectory() as d:
    root = Path(d)
    (root / "calc.py").write_text(CALC)
    (root / "test_calc.py").write_text(TEST)
    print("修改前:", run_tests(root))
    history: list[tuple[str, str]] = []
    for _ in range(8):                                  # 步数上限
        name, args = fake_llm(history)
        if name == "finish":
            print("finish:", args["summary"])
            break
        obs = tool(root, name, args)
        history.append((name, obs))
        print(f"[{len(history)}] {name} -> {obs.splitlines()[0]}")
    print("验证:", run_tests(root))
    print("最终代码:", (root / "calc.py").read_text().splitlines()[1].strip())
```

### 参考输出（你的程序最后应该打印出这些）

```text
修改前: ran=2 failed=2
[1] search -> calc.py:1:def total(prices: list[int], discount: float) -> int:
[2] read_file -> def total(prices: list[int], discount: float) -> int:
[3] edit -> edit ok
[4] run_tests -> ran=2 failed=0
finish: 折扣应乘 (1 - discount)，测试全部通过
验证: ran=2 failed=0
最终代码: return int(sum(prices) * (1 - discount))
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，第一行输出是？
print("修改前:", run_tests(root))
```

- A. 修改前: ran=2 failed=0
- B. 修改前: ran=2 failed=1
- C. 修改前: ran=2 failed=2

<details><summary>答案与解析</summary>

**正确答案：C**。两个用例都失败：total([100, 100], 0.2) 算出 40 不是 160；total([50], 0) 算出 0 不是 50。

</details>

### 2. 先作答

edit 工具要求 old 在文件里"恰好出现一次"，主要是为了？

- A. 让替换更快
- B. 避免改错地方：出现多次时不知道该改哪一处，出现 0 次说明模型看的内容已经过期
- C. 方便统计改了几行

<details><summary>答案与解析</summary>

**正确答案：B**。匹配多处就拒绝并告诉模型出现了几次，让它带上更多上下文；0 次说明要重新读文件。

</details>

### 3. 先作答

为什么 run_tests 只返回 ran / failed，不把 unittest 的 stderr 原样回给模型？

- A. stderr 里没有有用信息
- B. 原始日志又长又带耗时等每次都变的内容，会挤占上下文；结构化的关键信息更利于模型判断
- C. Python 不允许读取 stderr

<details><summary>答案与解析</summary>

**正确答案：B**。原始日志存起来给人看，回给模型的是压缩后的观察：通过数、失败用例、第一条断言。

</details>

### 4. 先作答

假模型在什么条件下调用 finish？

- A. 走完 4 步剧本就 finish
- B. 上一步观察以 failed=0 结尾时
- C. 步数到 8 时

<details><summary>答案与解析</summary>

**正确答案：B**。fake_llm 检查 history[-1] 的观察是否以 failed=0 结尾，真实项目里 finish 之后程序还会再验证一遍。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Coding Agent 的四个阶段和对应工具？</summary>

读（search、按行 read_file、Repo Map）→ 改（search/replace 或 patch）→ 跑（测试、lint、类型检查）→ 验（测试全绿 + diff 审查 + 人确认）。

</details>

<details><summary>2. 设计 Coding Agent 工具的三条原则？</summary>

输出短而可定位（文件:行号），失败信息可行动（匹配几次、冲突在哪行），测试结果结构化（失败用例 + 第一条断言），原始日志另存。

</details>

<details><summary>3. 为什么模型说"完成"不能直接结束？</summary>

模型会过早宣布成功或改测试作弊，所以 finish 前程序再跑测试，测试文件只读，最终 diff 交给人审查。

</details>

## 动手任务

在今天的代码上：① 新增工具 `run_lint`，用 `python -m py_compile calc.py` 检查语法，返回 ok 或第一行错误；② 把假模型第 3 步的 `old` 改成 `"discount"`（会匹配多次），观察 edit 返回的失败原因，再让假模型第 4 步用更长的 old 重试成功；③ 加"连续 3 步观察完全相同就停止"的检测。交付：代码 + 运行输出，输出里能看到一次 edit 失败和一次成功。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Coding Agent 的"读 → 改 → 跑 → 验"主循环，并用假模型写了一个最小版本（粘贴代码）。请你扮演 AI 研发平台的面试官，依次追问：工具的返回值应该怎么设计、为什么不只给模型一个 bash、模型说完成了你怎么验证、改坏了怎么撤回。一次一个问题，等我回答后指出漏掉的点，不要直接给出完整答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 239 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day238](../Day238/README.md) ｜ [总目录](../INDEX.md) ｜ [Day240 →](../Day240/README.md)
