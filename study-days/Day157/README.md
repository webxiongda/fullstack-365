# Day 157 · Reflection 与自我修正

> 第 23 周 · 规划与反思 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-19（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能写出"生成 → 外部检查 → 反思 → 重写"的 Reflection 循环，说清为什么要用外部信号、什么时候停

**为什么值得学**：模型第一次给的结果经常不对，自我修正是 Coding Agent、写作 Agent 提升成功率最便宜的办法；YokeDev 的"测试驱动修复循环"就是今天这个循环

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Reflection 为什么要依赖外部信号？
2. Reflection 循环的停止条件？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Reflection 反思 | 让 Agent 回头看自己的结果，找出问题，再改一版 |
| Self-Refine | 同一个模型"写 → 自己点评 → 自己改"，不借助任何外部工具 |
| Reflexion | 把失败经验写成一段文字"反思"，存进记忆，下一次尝试时带上 |
| 外部信号 | 不是模型自己说的反馈：测试结果、编译报错、Schema 校验、搜索到的事实 |
| 回归 | 改了一版之后，以前通过的检查反而挂了 |

**结论**：Reflection 有用的前提是**有可靠的外部信号**。只让模型自己"检查一下"，它经常觉得自己没问题（今天代码里 3 轮自评都是"看起来没问题"）；把测试失败的具体信息交给它，它才知道改哪里。所以工程上的 Reflection = **生成 → 跑检查 → 把失败压缩成反思 → 带着反思重写**，并且有轮数上限。

**1. 三种常见做法**

| 做法 | 反馈从哪来 | 效果 |
| --- | --- | --- |
| Self-Refine 自我点评 | 同一个模型自己挑毛病 | 改文风、改格式有用；推理题、事实题经常越改越错 |
| Critic 带工具的检查 | 跑测试、执行代码、查资料验证事实 | 最可靠，Coding Agent 的主力 |
| Reflexion 反思记忆 | 把每次失败总结成一句话，下次尝试带上 | 多次尝试同类任务时提升明显，反思也可以存进长期记忆（第 22 周） |

有一篇常被引用的论文《Large Language Models Cannot Self-Correct Reasoning Yet》（Huang 等，ICLR 2024）的结论是：**没有外部反馈时**，让模型自己纠正推理错误，效果并不稳定，有时反而把对的改错。面试时说出这一点，能体现你不是只会堆提示词。

**2. 今天代码的循环**

1. `fake_generate(reflections)`：假模型根据已有的反思条数给出不同版本（真实项目把反思拼进提示词）。
2. `run_tests`：用 3 个测试用例检查，返回具体的失败信息："输入什么、得到什么、期望什么"。
3. `reflect`：把失败信息压缩成一句"哪里错 + 下次怎么改"。反思写得越具体，下一轮越容易改对。
4. 通过就停；3 轮还没通过就转人工，并附上全部反思，方便人接手。

**3. 停止条件（缺一不可）**

- **通过**：全部检查通过。
- **轮数上限**：一般 2～4 轮。每多一轮就多一次大模型调用，收益递减。
- **没有进步**：连续两轮失败数没减少，或者出现了**回归**（以前通过的测试挂了），继续改大概率是在原地打转，直接停下换策略。

**4. 反思写什么**：不要把整段报错原样塞回去（浪费 token，还会淹没重点），也不要只写"有错误请修改"。好的反思像代码评审意见：

```
失败：slugify('A&B Test!') 得到 'a&b-test!'，期望 'a-b-test'
反思：标点没过滤，应该只保留字母、数字和中文，其余字符都当分隔符
```

**5. 在 LangGraph 里**：`generate → check`，check 后面接条件边：通过去 END，没通过且轮数没到上限去 `reflect → generate`，超限去 human。反思列表用 `operator.add` reducer 追加。和第 155 天的重规划是同一个形状，区别是重规划改的是**计划**，Reflection 改的是**产出**。

**6. 前端类比**：这就是你熟悉的 **TDD 红绿循环**，或者 `tsc` 报错后照着错误信息改代码再编译。你不会只盯着代码"感觉"它对不对，而是看编译器和测试说什么。

**在 YokeAgent / YokeDev 里**：YokeDev 改完代码会跑 `pytest` 和 `ruff`，把失败用例和报错摘要作为反思交回模型，最多 3 轮；反思同时写进 Trace，方便事后看 Agent 卡在哪。

**面试这样答：**Reflection 是让 Agent 检查自己的结果再修正。我的做法是用外部信号驱动：生成之后跑测试、Schema 校验或事实核查，把具体失败压缩成一句反思，带着反思重新生成。因为没有外部反馈时，模型自我纠正并不可靠，有研究表明它甚至会把对的改错。循环要有三个停止条件：全部通过、达到轮数上限、连续没有进步或出现回归，超限就转人工并附上反思记录。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day157_reflection.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 157        # 打开这一天
node study-days/day.js 157 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day157_reflection.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `def fake_generate()` |
| 14 | `def run_tests()` |
| 25 | `def reflect()` |
| 32 | `def self_critique()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～7 行

```python
# Reflection：生成 → 用外部信号（跑测试）找错 → 把错误写成反思 → 带着反思重写，最多 3 轮
DRAFTS = {  # 假模型：看到不同的反思，给出不同版本的代码（真实项目这里调 LLM）
    0: "def slugify(s):\n    return s.lower().replace(' ', '-')",
    1: "def slugify(s):\n    return '-'.join(s.lower().split())",
    2: "def slugify(s):\n    import re\n    return '-'.join(re.findall(r'\\w+', s.lower()))",
}
TESTS = [("Hello World", "hello-world"), ("  多个   空格 ", "多个-空格"), ("A&B Test!", "a-b-test")]
```

#### 第 2 段 · 原文件第 10～11 行

```python
def fake_generate(reflections: list[str]) -> str:
    return DRAFTS[min(len(reflections), 2)]
```

#### 第 3 段 · 原文件第 14～22 行

```python
def run_tests(code: str) -> list[str]:
    scope: dict = {}
    exec(code, scope)  # 演示用；真实项目要放进沙箱执行（第 29 周）
    fails = []
    for given, want in TESTS:
        got = scope["slugify"](given)
        if got != want:
            fails.append(f"slugify({given!r}) 得到 {got!r}，期望 {want!r}")
    return fails
```

#### 第 4 段 · 原文件第 25～29 行

```python
def reflect(fails: list[str]) -> str:
    # 反思 = 把"哪里错了 + 下次怎么改"压缩成一句话，写进下一轮的提示词
    if any("空格" in f for f in fails):
        return "连续空格和首尾空格没处理，应该先按空白切分再拼接"
    return "标点没过滤，应该只保留字母、数字和中文，其余字符都当分隔符"
```

#### 第 5 段 · 原文件第 32～33 行

```python
def self_critique(code: str) -> str:
    return "代码简洁，看起来没问题"   # 没有外部信号的"自我检查"，模型往往自我感觉良好
```

#### 第 6 段 · 原文件第 36～49 行

```python
reflections: list[str] = []
for round_no in range(1, 4):
    code = fake_generate(reflections)
    fails = run_tests(code)
    print(f"第 {round_no} 轮：失败 {len(fails)}/{len(TESTS)}，自评：{self_critique(code)}")
    if not fails:
        print("通过，停止迭代")
        break
    for f in fails:
        print("  ✗", f)
    reflections.append(reflect(fails))
    print("  反思:", reflections[-1])
else:
    print("3 轮仍未通过，转人工，附上全部反思")
```

#### 第 7 段 · 原文件第 51 行

```python
print("反思记录:", len(reflections), "条")
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 轮：失败 2/3，自评：代码简洁，看起来没问题
  ✗ slugify('  多个   空格 ') 得到 '--多个---空格-'，期望 '多个-空格'
  ✗ slugify('A&B Test!') 得到 'a&b-test!'，期望 'a-b-test'
  反思: 连续空格和首尾空格没处理，应该先按空白切分再拼接
第 2 轮：失败 1/3，自评：代码简洁，看起来没问题
  ✗ slugify('A&B Test!') 得到 'a&b-test!'，期望 'a-b-test'
  反思: 标点没过滤，应该只保留字母、数字和中文，其余字符都当分隔符
第 3 轮：失败 0/3，自评：代码简洁，看起来没问题
通过，停止迭代
反思记录: 2 条
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print("反思记录:", len(reflections), "条")
```

- A. 反思记录: 1 条
- B. 反思记录: 2 条
- C. 反思记录: 3 条

<details><summary>答案与解析</summary>

**正确答案：B**。第 1、2 轮失败各产生 1 条反思，第 3 轮全部通过后 break，不再写反思。

</details>

### 2. 看代码，猜输出

```python
import re
print('-'.join(re.findall(r'\w+', 'A&B Test!'.lower())))
```

- A. a&b-test!
- B. a-b-test
- C. ab-test

<details><summary>答案与解析</summary>

**正确答案：B**。\w 匹配字母、数字、下划线（Python 3 默认也包括中文），& 空格 ! 都被当成分隔符，得到 a、b、test。

</details>

### 3. 先作答

今天代码里 self_critique 每一轮都返回"代码简洁，看起来没问题"，这说明了什么？

- A. 代码确实没问题
- B. 没有外部信号的自我检查不可靠，要靠测试结果驱动修正
- C. self_critique 应该多调用几次

<details><summary>答案与解析</summary>

**正确答案：B**。第 1、2 轮明明有测试失败，自评却说没问题。工程上 Reflection 要用测试、校验等外部信号。

</details>

### 4. 先作答

第 2 轮失败 1 个，第 3 轮改完失败 2 个（以前通过的也挂了），最合理的做法？

- A. 继续第 4 轮
- B. 判定出现回归，停止循环，转人工或换策略
- C. 回退到第 1 轮重新开始

<details><summary>答案与解析</summary>

**正确答案：B**。失败数变多说明出现回归，继续改大概率在原地打转，应该停下。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Reflection 为什么要依赖外部信号？</summary>

没有外部反馈时模型的自我纠正不可靠，常常自我感觉良好甚至改错；测试、编译、校验、事实核查给出的具体失败才能指导修改。

</details>

<details><summary>2. Reflection 循环的停止条件？</summary>

全部检查通过；达到轮数上限（2～4 轮）；连续没有进步或出现回归。超限转人工并附上全部反思。

</details>

## 动手任务

在今天代码基础上：① 加一个"回归检测"：记录上一轮的失败数，如果这一轮失败数没有减少就打印"没有进步，停止"并退出循环；② 构造一个新的 DRAFTS 版本让第 3 轮出现回归，验证检测生效；③ 把每一轮的 `(轮次, 失败数, 反思)` 存进一个列表，最后打印成表格。交付：代码 + 两种情况（正常通过 / 回归停止）的运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天写了一个 Reflection 循环：生成代码 → 跑测试 → 把失败写成反思 → 重写，最多 3 轮。代码如下（粘贴）。请你当 Coding Agent 方向的面试官，追问我：为什么不让模型自己检查、反思应该写什么、怎么判断该停了、反思要不要存进长期记忆。一次一个问题，等我回答后再点评，不要直接给出答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 157 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day156](../Day156/README.md) ｜ [总目录](../INDEX.md) ｜ [Day158 →](../Day158/README.md)
