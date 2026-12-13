# Day 242 · 测试驱动的修复循环

> 第 35 周 · Coding Agent 原理 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-08-12（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能写出测试驱动的修复循环：跑测试 → 提取失败用例和断言 → 让模型出补丁 → 再跑，并加上"测试只读、没有进展检测、轮数上限"三道保护

**为什么值得学**："Agent 怎么知道自己修好了"是 Coding Agent 面试的核心问题；SWE-bench 这类评测也是用测试判定是否修复成功

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 测试驱动修复循环的三道保护？
2. 每轮喂给模型哪些信息？
3. 测试全绿就一定修好了吗？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 修复循环 | 测试失败 → 模型看失败信息改代码 → 再跑测试，直到全绿或放弃 |
| 复现测试 | 先写一个能稳定失败、证明 bug 存在的测试，修好后它变绿，也防止以后再犯 |
| 受保护文件 | Agent 不允许修改的文件，比如测试、CI 配置、锁文件 |
| 没有进展 | 改了一轮，失败的用例还是同一批，说明这次修改没起作用 |
| SWE-bench | 用真实 GitHub issue 评测 Coding Agent 的数据集：Agent 改完代码后跑项目自带的测试判定是否解决 |

**结论**：修复循环 = **测试当裁判，模型当选手**。裁判必须客观且不能被选手改；每轮只把"哪些用例失败 + 第一条断言 + 相关代码"告诉模型；连续没有进展或超过轮数就停下交给人。今天代码的 4 轮里：第 1 轮模型想改测试作弊被拒，第 2 轮修好标点但空格还错，第 3 轮全绿。

**1. 一轮里喂给模型什么**

| 放 | 不放 |
| --- | --- |
| 失败用例名（排序后） | 几百行的完整 traceback |
| 第一条断言：`AssertionError: 'hi,-bear!' != 'hi-bear'` | 测试耗时、随机种子这类每次都变的内容 |
| 相关代码片段（traceback 里出现的文件和行附近） | 整个仓库 |
| 上一轮改了什么、结果变化 | 前面所有轮次的完整对话（只留摘要） |

**2. 三道保护**

- **测试只读**：`PROTECTED = {"test_slug.py"}`，补丁改到它就拒绝。模型被要求"让测试通过"时，改测试是最省事的路，这在 SWE-bench 类评测里也是要防的作弊方式。CI 配置、lock 文件同理。
- **没有进展检测**：这一轮的失败用例和上一轮完全一样，就打印"没有进展"。实际项目里连续 2 轮没有进展就换策略（重新检索、扩大上下文）或停止。
- **轮数上限**：最多 4 轮，到了还没修好就转人工，把每轮的补丁和测试结果一起交出去。

**3. 一个真实的坑：Python 字节码缓存**：写这个代码时踩过一次：第 2、3 轮的补丁长度刚好相同，又在同一秒内改完，Python 用 `__pycache__` 里的旧 .pyc（按源文件修改时间和大小判断是否过期），测试跑的还是上一轮的代码。所以子进程加了 `-B`（不写字节码）。Agent 环境里这类**"改了但没生效"**的问题很常见：Node 的 require 缓存、Jest 的 transform 缓存、前端 dev server 没重启。修复循环里遇到"改了代码失败用例却完全不变"，先怀疑缓存。

**4. 没有测试怎么办**：先让 Agent 写复现测试，并且**先确认它在修改前是失败的**。如果新测试一开始就通过，说明它没有复现 bug。这一步可以要求人确认测试写得对，之后再进入修复循环。

**5. 全绿也不一定对**：

- 只跑了相关测试，改坏了别处：最后要跑全量测试或至少同一模块的测试。
- 修复方式不好：用 `try/except: pass` 吞掉错误，或者对测试的输入写特殊判断。这需要 Review：Reviewer Agent（第 24 周）检查 diff，或者人看。
- 测试本身不稳定（flaky）：同一份代码跑多次结果不同。修复循环里要能识别：失败用例时有时无，就重跑确认，不要让模型对着随机失败乱改。

**6. 和评测的关系**：SWE-bench 的做法是：给 Agent 一个 issue 和仓库，Agent 提交补丁后，用"原本失败、修复后应该通过"的测试和"原本就通过、不能被改坏"的测试一起判定（细节以官方文档为准）。你在 M31 里做的 Agent 评测（第 31 周），给 YokeDev 也可以照这个思路建：每条用例 = 一个仓库快照 + 一个 issue + 两组测试。

**前端类比**：就像你用 TDD 写组件：先写一个会红的 Vitest 用例，再改组件直到变绿。区别是你不会去改测试让它通过，模型会，所以要用代码挡住。

**在 YokeAgent 里**：YokeDev 的修复循环是 LangGraph 里的一个子图：run_tests → 判断（全绿 / 没进展 / 超轮数）→ fix → run_tests。每轮的失败用例集合写进状态，"没有进展"就是比较两轮的集合。

**面试这样答：**修复循环以测试为裁判：跑测试，提取排好序的失败用例名、第一条断言和相关代码片段喂给模型，模型出补丁后再跑。我加了三道保护：测试和 CI 配置对 Agent 只读，防止改测试作弊；比较两轮的失败用例集合，没有进展就换策略或停；设轮数上限，超过就把每轮补丁和结果交给人。没有测试时先让 Agent 写复现测试并确认它先失败。全绿之后还要跑全量回归，diff 交给 Reviewer 检查有没有吞异常、写特判这类坏修复。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day242_fix_loop.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 242        # 打开这一天
node study-days/day.js 242 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day242_fix_loop.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 23 | `def run_tests()` |
| 30 | `def fake_llm()` |
| 34 | `def apply()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
# 测试驱动的修复循环：跑测试 → 把失败信息喂给模型 → 应用补丁 → 再跑，直到全绿或达到轮数上限
import re
import subprocess
import sys
import tempfile
from pathlib import Path
```

#### 第 2 段 · 原文件第 8～20 行

```python
SRC = 'import re\n\ndef slugify(title: str) -> str:\n    return title.lower().replace(" ", "-")\n'
TEST = ("import unittest\nfrom slug import slugify\n\nclass T(unittest.TestCase):\n"
        "    def test_basic(self):\n        self.assertEqual(slugify('Hello World'), 'hello-world')\n"
        "    def test_punct(self):\n        self.assertEqual(slugify('Hi, Bear!'), 'hi-bear')\n"
        "    def test_spaces(self):\n        self.assertEqual(slugify('  a   b '), 'a-b')\n")
OLD = 'title.lower().replace(" ", "-")'
PATCHES = [  # 假模型每轮给的补丁（真实项目是 LLM 根据失败信息生成的 search/replace 块）
    {"file": "test_slug.py", "old": "'hi-bear'", "new": "'hi,-bear!'"},           # 想改测试"作弊"
    {"file": "slug.py", "old": OLD, "new": 're.sub(r"[^a-z0-9 ]", "", title.lower()).replace(" ", "-")'},
    {"file": "slug.py", "old": 're.sub(r"[^a-z0-9 ]", "", title.lower()).replace(" ", "-")',
     "new": '"-".join(re.sub(r"[^a-z0-9 ]", "", title.lower()).split())'},
]
PROTECTED = {"test_slug.py"}   # 测试文件只读：Agent 只能改实现，不能改验收标准
```

#### 第 3 段 · 原文件第 23～27 行

```python
def run_tests(root: Path) -> tuple[bool, list[str], str]:
    r = subprocess.run([sys.executable, "-B", "-m", "unittest"], cwd=root, capture_output=True, text=True, timeout=30)
    failed = sorted(re.findall(r"^(?:FAIL|ERROR): (\w+)", r.stderr, re.M))
    first = next((l for l in r.stderr.splitlines() if l.startswith("AssertionError")), "")
    return r.returncode == 0, failed, first
```

#### 第 4 段 · 原文件第 30～31 行

```python
def fake_llm(round_no: int, failed: list[str], first_error: str) -> dict:
    return PATCHES[round_no - 1]           # 真实 Prompt 里放：失败用例名、断言信息、相关代码片段
```

#### 第 5 段 · 原文件第 34～42 行

```python
def apply(root: Path, p: dict) -> str:
    if p["file"] in PROTECTED:
        return f"拒绝：{p['file']} 是受保护的测试文件"
    path = root / p["file"]
    text = path.read_text()
    if text.count(p["old"]) != 1:
        return "拒绝：old 不唯一或不存在"
    path.write_text(text.replace(p["old"], p["new"]))
    return "已应用"
```

#### 第 6 段 · 原文件第 45～60 行

```python
with tempfile.TemporaryDirectory() as d:
    root = Path(d)
    (root / "slug.py").write_text(SRC)
    (root / "test_slug.py").write_text(TEST)
    ok, failed, err = run_tests(root)
    print("初始:", "通过" if ok else f"失败 {failed}")
    print("  首个断言:", err)
    for round_no in range(1, 5):                   # 最多 4 轮，超过就交给人
        if ok:
            break
        patch = fake_llm(round_no, failed, err)
        print(f"第 {round_no} 轮 改 {patch['file']}: {apply(root, patch)}")
        ok, new_failed, err = run_tests(root)
        if not ok and new_failed == failed:
            print("  没有进展（失败用例没变）")
        failed = new_failed
```

#### 第 7 段 · 原文件第 61～63 行

```python
        print("  测试:", "全部通过" if ok else f"仍失败 {failed}")
    print("结果:", "修复成功" if ok else "超过轮数，转人工")
    print("最终实现:", (root / "slug.py").read_text().splitlines()[-1].strip())
```

### 参考输出（你的程序最后应该打印出这些）

```text
初始: 失败 ['test_punct', 'test_spaces']
  首个断言: AssertionError: 'hi,-bear!' != 'hi-bear'
第 1 轮 改 test_slug.py: 拒绝：test_slug.py 是受保护的测试文件
  没有进展（失败用例没变）
  测试: 仍失败 ['test_punct', 'test_spaces']
第 2 轮 改 slug.py: 已应用
  测试: 仍失败 ['test_spaces']
第 3 轮 改 slug.py: 已应用
  测试: 全部通过
结果: 修复成功
最终实现: return "-".join(re.sub(r"[^a-z0-9 ]", "", title.lower()).split())
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，初始失败的用例是？

- A. ['test_basic', 'test_punct']
- B. ['test_punct', 'test_spaces']
- C. ['test_spaces']

<details><summary>答案与解析</summary>

**正确答案：B**。'Hello World' 只靠替换空格就对了；'Hi, Bear!' 留着标点，'  a   b ' 会变成多个连字符，这两个失败。

</details>

### 2. 先作答

# 第 2 轮补丁（删掉标点再替换空格）之后，还失败的是？

- A. ['test_punct']
- B. ['test_spaces']
- C. 全部通过

<details><summary>答案与解析</summary>

**正确答案：B**。'  a   b ' 删标点后再把空格换成 -，得到 '--a---b-'，所以 test_spaces 仍失败；第 3 轮改成 split + join 才通过。

</details>

### 3. 先作答

第 1 轮假模型想把测试里的期望值改掉，结果是？

- A. 已应用，测试通过
- B. 被拒绝：测试文件受保护，并打印"没有进展"
- C. 程序报错退出

<details><summary>答案与解析</summary>

**正确答案：B**。PROTECTED 里的文件一律拒绝修改，失败用例没变，所以判定没有进展。

</details>

### 4. 先作答

修复循环里改了代码，失败用例和报错却完全没变，最先怀疑什么？

- A. 模型能力不够
- B. 改动没有生效：缓存（.pyc、require 缓存）、改错了文件、测试跑的不是这份代码
- C. 测试写错了

<details><summary>答案与解析</summary>

**正确答案：B**。今天代码就遇到过 .pyc 缓存导致的"改了不生效"，所以子进程加了 -B。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 测试驱动修复循环的三道保护？</summary>

测试 / CI 配置只读防作弊；比较两轮失败用例集合，没有进展就换策略或停；轮数上限，超过转人工并附上每轮补丁和结果。

</details>

<details><summary>2. 每轮喂给模型哪些信息？</summary>

排好序的失败用例名、第一条断言、相关代码片段、上一轮改了什么；不放完整 traceback 和每次都变的内容。

</details>

<details><summary>3. 测试全绿就一定修好了吗？</summary>

不一定：要跑全量回归防止改坏别处，要 Review 有没有吞异常或写特判，还要排除 flaky 测试。

</details>

## 动手任务

在今天的代码上：① 加一个"连续 2 轮没有进展就提前停止"的规则，把 PATCHES 改成第 2、3 轮都给同一个无效补丁验证它会停；② 加一个 flaky 检测：失败时重跑一次，两次失败用例不同就标记"测试不稳定，转人工"（可以用一个读写计数文件的测试模拟）；③ 输出里打印每一轮的失败用例变化，例如 `2 → 1 → 0`。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天写了一个测试驱动的修复循环：跑测试、把失败信息喂给假模型、应用补丁、再跑，带测试只读、没有进展检测和轮数上限（粘贴代码）。请你扮演 AI Coding 平台的面试官，追问：模型改测试作弊怎么防、没有测试的需求怎么办、测试不稳定怎么办、全绿之后还要检查什么。一次一个问题，我回答后指出不足，不要直接给出答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 242 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day241](../Day241/README.md) ｜ [总目录](../INDEX.md) ｜ [Day243 →](../Day243/README.md)
