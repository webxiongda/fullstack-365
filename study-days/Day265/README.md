# Day 265 · 项目 M38：YokeDev：编码与测试循环

> 第 38 周 · 系统设计（下） ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-04（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M38：给 YokeDev 加上编码与测试循环：Coding Agent 写代码 → Testing Agent 在沙箱里跑测试 → 失败只把测试输出交给 Fix Agent → 最多 N 轮，每轮记录 diff，超过轮数停止并给出失败原因

**为什么值得学**："Agent 说已修复，你怎么知道真修好了"是 Coding Agent 面试的必问题；用测试作为客观完成标准、Fix Agent 只看失败输出、轮数有上限，这三点今天要变成能演示的代码

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M38 的循环怎么设计？
2. 为什么 Fix Agent 只看失败输出？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M38：YokeDev 编码与测试循环**，技术栈 **Coding Agent + Docker**（编排用 LangGraph 1.3.2，沙箱用 M29 的 Docker 沙箱）。交付物：Coding Agent 写代码，Testing Agent 跑测试，失败交给 Fix Agent，最多 N 轮。验收标准（和"项目"页一致）：① 测试在沙箱里运行；② 每轮修复都有记录和 diff；③ 超过轮数时停止并给出失败原因；④ 一个示例需求能在 3 轮内测试全绿。

**第 1 步：从 M37 的方案生成测试（30 分钟）**

M37 的 `features[].acceptance` 是结构化的验收标准，先让 Testing Agent 把它们翻译成 pytest 用例（"邮箱唯一"→ 重复创建返回 409）。**测试先于代码生成并冻结**：后面 Coding / Fix Agent 只能改业务代码，不能改测试文件，否则模型会"把测试改成能过"。实现上，沙箱里测试目录只读挂载（M29）。

**第 2 步：Coding Agent 写第一版（30 分钟）**

输入：M37 的技术方案 + 仓库 Repo Map + 测试文件；输出：patch（第 35 周的 diff / patch 策略）。在独立的 git worktree 里应用 patch（M35）。**坑**：让模型输出整个文件，大文件容易被截断或误删无关代码，优先用"搜索 / 替换块"格式。

**第 3 步：Testing Agent 在沙箱里跑测试（30 分钟）**

```
docker run --rm --network none --memory 512m --cpus 1   -v $PWD/worktree:/app:rw -v $PWD/tests:/app/tests:ro   yoke-sandbox:py312 timeout 120 pytest -q --tb=short
```

Testing Agent 其实**不需要模型**：跑命令、解析退出码和失败用例就行。今天的代码用"独立临时目录 + 子进程 + 超时 + 干净的环境变量"当沙箱的替身，正式版换成上面的 Docker 命令。**坑**：测试输出可能很长，只保留失败用例的名字、断言信息和最后 50 行，避免撑爆 Fix Agent 的上下文（第 18 周的工具结果裁剪）。

**第 4 步：Fix Agent 只看失败输出（30 分钟）**

Fix Agent 的输入只有三样：**失败的测试输出**、相关的代码文件、上一轮的 diff。它看不到"我觉得已经修好了"这类模型自己的话。今天的代码里，第 1 轮它看到 3 个失败（大小写、标点、空格），第 2 轮只看到标点那 1 个。**坑**：把整个对话历史都给 Fix Agent，它会被前几轮的错误思路带偏；每轮只给最新状态。

**第 5 步：循环和停止条件（20 分钟）**

```
def route(s: State) -> str:
    return END if s["passed"] or s["round"] >= s["max_rounds"] else "fixer"
g.add_conditional_edges("tester", route, ["fixer", END])
g.add_edge("fixer", "tester")
```

停止条件有三个：测试全绿；超过最大轮数；同一个失败连续出现两轮（说明在原地打转，可选）。超过轮数时，输出**失败原因**（还没过的用例和断言信息）和每轮的 diff，交给人处理，Run 状态改成 failed 或 waiting（转人工）。

**第 6 步：每轮记录 diff（20 分钟）**

每轮修复后用 `git diff`（今天的代码用 `difflib.unified_diff`）记录变更，存到 `coding_step` 表（第 262 天的数据模型），前端 M32 的执行时间线上每一轮显示"失败用例 → diff → 新的测试结果"。这既是给人看的审计记录，也是 M39 Review Agent 的输入。

**第 7 步：跑通示例需求（20 分钟）**

用 M37 生成的"用户管理 CRUD"方案跑一遍，目标 3 轮内全绿。今天的代码用一个更小的 `slugify` 需求演示：最多 3 轮时第 3 轮测试全绿；把上限改成 2 轮，就在第 2 轮停下，失败原因是 `test_punct`。

**常见坑汇总**：测试没冻结，模型改测试；测试输出不裁剪；Fix Agent 看到整个历史；没有轮数上限；沙箱有网络，模型生成的代码去访问外网；diff 只存在内存里，崩溃后查不到修过什么。

**面试这样答：**我用测试作为客观的完成标准：测试从上一阶段的验收标准生成并冻结，只读挂进沙箱；Coding Agent 写第一版，Testing Agent 在无网络、限资源的 Docker 沙箱里跑 pytest，失败时只把失败用例和断言信息交给 Fix Agent，不给它对话历史，避免模型自己说"已修复"。循环最多 N 轮，每轮的 diff 和测试结果都入库；超过轮数就停止，输出还没通过的用例和每轮修改，转给人处理。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day265_m38_code_test_fix.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 265        # 打开这一天
node study-days/day.js 265 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 python day265_m38_code_test_fix.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 12 | `def test_lower()` |
| 13 | `def test_punct()` |
| 14 | `def test_spaces()` |
| 29 | `class State` |
| 38 | `def coder()` |
| 43 | `def tester()` |
| 54 | `def fixer()` |
| 63 | `def route()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～7 行

```python
# M38 YokeDev：Coding Agent 写代码 → Testing Agent 在隔离进程里跑测试 → 失败交给 Fix Agent，最多 N 轮
import difflib
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import TypedDict
```

#### 第 2 段 · 原文件第 9 行

```python
from langgraph.graph import END, START, StateGraph
```

#### 第 3 段 · 原文件第 11～26 行

```python
TESTS = '''from slug import slugify
def test_lower(): assert slugify("Hello World") == "hello-world", slugify("Hello World")
def test_punct(): assert slugify("Hi, Agent!") == "hi-agent", slugify("Hi, Agent!")
def test_spaces(): assert slugify("  a   b ") == "a-b", slugify("  a   b ")
'''
RUNNER = '''import test_slug
names = sorted(n for n in dir(test_slug) if n.startswith("test_"))
fails = []
for n in names:
    try: getattr(test_slug, n)()
    except AssertionError as e: fails.append(f"FAIL {n}: got {e}")
print(*fails, f"{len(names) - len(fails)} passed, {len(fails)} failed", sep="\\n")
'''
V1 = 'def slugify(title: str) -> str:\n    return title.replace(" ", "-")\n'
V2 = 'def slugify(title: str) -> str:\n    return "-".join(title.lower().split())\n'
V3 = 'import re\n\ndef slugify(title: str) -> str:\n    return "-".join(re.findall(r"[a-z0-9]+", title.lower()))\n'
```

#### 第 4 段 · 原文件第 29～35 行

```python
class State(TypedDict, total=False):
    max_rounds: int
    code: str            # 当前版本的代码
    round: int           # 已经跑了几轮测试
    failures: str        # 测试输出，Fix Agent 只能看到这个
    passed: bool
    log: list[str]       # 每轮修复的记录
```

#### 第 5 段 · 原文件第 38～40 行

```python
def coder(s: State) -> dict:
    print(f"== 最多 {s['max_rounds']} 轮，Coding Agent 写出第 1 版")    # 真实项目：读 M37 的方案生成代码
    return {"code": V1, "round": 0, "log": []}
```

#### 第 6 段 · 原文件第 43～51 行

```python
def tester(s: State) -> dict:
    with tempfile.TemporaryDirectory() as d:                 # 沙箱替身：独立目录 + 子进程 + 超时
        for name, text in [("slug.py", s["code"]), ("test_slug.py", TESTS), ("run.py", RUNNER)]:
            Path(d, name).write_text(text)
        r = subprocess.run([sys.executable, "run.py"], cwd=d, capture_output=True, text=True,
                           timeout=10, env={"PYTHONDONTWRITEBYTECODE": "1"})
    out, rnd = r.stdout.strip(), s["round"] + 1
    print(f"第 {rnd} 轮测试: {out.splitlines()[-1]}")
    return {"round": rnd, "failures": out, "passed": " 0 failed" in out}
```

#### 第 7 段 · 原文件第 54～60 行

```python
def fixer(s: State) -> dict:
    # 假的 Fix Agent：只看失败输出决定怎么改（真实项目把失败输出 + 相关代码交给模型，输出 patch）
    new = V2 if "test_lower" in s["failures"] else V3 if "test_punct" in s["failures"] else s["code"]
    diff = [l for l in difflib.unified_diff(s["code"].splitlines(), new.splitlines(), lineterm="")
            if l[:1] in "+-" and l[:3] not in ("+++", "---")]
    print(f"   Fix Agent 只看到 {[l for l in s['failures'].splitlines() if l.startswith('FAIL')]}\n   diff: {diff}")
    return {"code": new, "log": s["log"] + [f"round{s['round']}: {len(diff)} 行变更"]}
```

#### 第 8 段 · 原文件第 63～64 行

```python
def route(s: State) -> str:
    return END if s["passed"] or s["round"] >= s["max_rounds"] else "fixer"   # 全绿或超过轮数都停
```

#### 第 9 段 · 原文件第 67～74 行

```python
g = StateGraph(State)
for name, fn in [("coder", coder), ("tester", tester), ("fixer", fixer)]:
    g.add_node(name, fn)
g.add_edge(START, "coder")
g.add_edge("coder", "tester")
g.add_conditional_edges("tester", route, ["fixer", END])
g.add_edge("fixer", "tester")
app = g.compile()
```

#### 第 10 段 · 原文件第 76～79 行

```python
for n in (3, 2):
    out = app.invoke({"max_rounds": n})
    reason = "测试全绿" if out["passed"] else "超过轮数，停止。失败原因: " + out["failures"].splitlines()[0]
    print(f"结果: {reason}；修复记录 {out['log']}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 最多 3 轮，Coding Agent 写出第 1 版
第 1 轮测试: 0 passed, 3 failed
   Fix Agent 只看到 ['FAIL test_lower: got Hello-World', 'FAIL test_punct: got Hi,-Agent!', 'FAIL test_spaces: got --a---b-']
   diff: ['-    return title.replace(" ", "-")', '+    return "-".join(title.lower().split())']
第 2 轮测试: 2 passed, 1 failed
   Fix Agent 只看到 ['FAIL test_punct: got hi,-agent!']
   diff: ['+import re', '+', '-    return "-".join(title.lower().split())', '+    return "-".join(re.findall(r"[a-z0-9]+", title.lower()))']
第 3 轮测试: 3 passed, 0 failed
结果: 测试全绿；修复记录 ['round1: 2 行变更', 'round2: 4 行变更']
== 最多 2 轮，Coding Agent 写出第 1 版
第 1 轮测试: 0 passed, 3 failed
   Fix Agent 只看到 ['FAIL test_lower: got Hello-World', 'FAIL test_punct: got Hi,-Agent!', 'FAIL test_spaces: got --a---b-']
   diff: ['-    return title.replace(" ", "-")', '+    return "-".join(title.lower().split())']
第 2 轮测试: 2 passed, 1 failed
结果: 超过轮数，停止。失败原因: FAIL test_punct: got hi,-agent!；修复记录 ['round1: 2 行变更']
```

## 本周项目里程碑 M38

**YokeDev：编码与测试循环** ｜ 技术栈：Coding Agent + Docker

Coding Agent 写代码，Testing Agent 跑测试，失败交给 Fix Agent，最多 N 轮

验收标准：

- [ ] 测试在沙箱里运行
- [ ] 每轮修复都有记录和 diff
- [ ] 超过轮数时停止并给出失败原因
- [ ] 一个示例需求能在 3 轮内测试全绿

**面试讲法**：用测试作为客观的完成标准，Fix Agent 只看失败的测试输出，避免模型自己说"已修复"。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码（最多 3 轮），第 2 轮测试的结果是？

- A. 0 passed, 3 failed
- B. 2 passed, 1 failed
- C. 3 passed, 0 failed

<details><summary>答案与解析</summary>

**正确答案：B**。第 1 轮修复把代码改成 lower + split，大小写和空格的测试过了，标点那个还没过。

</details>

### 2. 先作答

# 最多 2 轮时，最后打印的失败原因是？

- A. FAIL test_lower: got Hello-World
- B. FAIL test_punct: got hi,-agent!
- C. FAIL test_spaces: got --a---b-

<details><summary>答案与解析</summary>

**正确答案：B**。第 2 轮测试后已达到上限，不再修复，剩下的失败只有 test_punct。

</details>

### 3. 先作答

为什么测试文件要在 Coding / Fix Agent 开始前生成并只读挂载？

- A. 只读更快
- B. 防止模型通过修改测试让它"通过"，测试必须是客观的完成标准
- C. pytest 要求只读

<details><summary>答案与解析</summary>

**正确答案：B**。M38 的核心：用测试作为客观完成标准，避免模型自己说"已修复"，也避免它改测试。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M38 的循环怎么设计？</summary>

coder 写第一版 → tester 在沙箱里跑冻结的测试 → 没过且未超轮数就交给 fixer → fixer 只看失败输出生成 patch → 回到 tester；全绿或超过 N 轮停止，超轮数时输出失败用例和每轮 diff。

</details>

<details><summary>2. 为什么 Fix Agent 只看失败输出？</summary>

测试输出是客观信号；不给它对话历史和"我觉得修好了"之类的话，避免被前几轮错误思路带偏，也让上下文保持小而准。

</details>

## 动手任务

按上面 7 步完成 M38，提交到 YokeAgent 仓库的 `yokedev/` 目录。要求：

1. Testing Agent 用 M29 的 Docker 沙箱跑测试：`--network none`、内存和 CPU 限制、超时，测试目录只读挂载。
2. 每轮的失败用例、diff、测试结果写入数据库，前端时间线能看到。
3. 用 M37 生成的"用户管理 CRUD"方案跑通，3 轮内全绿；再故意把最大轮数设成 1，截图失败原因的输出。
4. README 加一节"编码与测试循环"，画出 coder → tester → fixer 的循环和停止条件。

**验收标准**（和"项目"页一致）：① 测试在沙箱里运行；② 每轮修复都有记录和 diff；③ 超过轮数时停止并给出失败原因；④ 一个示例需求能在 3 轮内测试全绿。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeDev 的 M38：coder → tester（Docker 沙箱跑冻结的 pytest）→ fixer（只看失败输出）的循环，最多 N 轮，每轮记录 diff。下面是我的图定义、沙箱命令和一次运行的轮次记录（粘贴）。请你像资深面试官做项目深挖：追问"模型会不会改测试""测试本身写错了怎么办""Fix Agent 原地打转怎么发现""沙箱逃逸和网络""N 怎么定、成本多少"。一次一个问题，只指出我回答的漏洞，不替我回答。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 265 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day264](../Day264/README.md) ｜ [总目录](../INDEX.md) ｜ [Day266 →](../Day266/README.md)
