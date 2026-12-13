# Day 114 · ReAct：推理与行动循环

> 第 17 周 · Agent 入门 ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-06（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清 ReAct 的 Thought → Action → Observation 循环，手写一个文本版 ReAct 解析器，并说出它和原生 Function Calling 的关系

**为什么值得学**：ReAct 是几乎所有 Agent 框架的思想源头，面试常问"ReAct 是什么、和 CoT 有什么区别、现在还用文本格式吗"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. ReAct 是什么？
2. 文本版 ReAct 的 stop 序列有什么用？
3. 现在还用文本格式的 ReAct 吗？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| ReAct | Reasoning + Acting：让模型"想一步、做一步、看结果"，交替进行，2022 年 Yao 等人的论文提出 |
| Thought | 模型写下的思考：现在知道什么、还缺什么、下一步干嘛 |
| Action / Action Input | 模型决定调用的工具名和参数 |
| Observation | 程序执行工具后得到的结果，拼回提示词让模型继续 |
| scratchpad 草稿区 | 前面所有轮次的 Thought / Action / Observation 累积成的文本，每轮都带给模型 |
| stop sequence | 调用 API 时传的 stop 参数，模型生成到这个字符串就停 |
| CoT 思维链 | 只让模型一步步推理，不调用任何工具 |

**结论**：ReAct = **想（Thought）→ 做（Action）→ 看（Observation）**，循环到模型输出 Final Answer。它最早是用纯文本格式实现的，现在主流模型都有原生的 tool_calls，但"思考、行动、观察"这个循环结构没变，所有 Agent Runtime 都是它的变体。

**1. 为什么要"想"和"做"交替**

| 做法 | 做什么 | 问题 |
| --- | --- | --- |
| 只想（CoT） | 一口气推理出答案 | 没有外部数据，事实容易编，算错了也不知道 |
| 只做（Act-only） | 直接连续调工具 | 不写思考，容易漫无目的地调用，出错后不会调整计划 |
| ReAct | 每一步先写思考，再行动，再根据结果修正 | 步数多、token 多，但准确率和可解释性明显更好 |

**2. 文本版 ReAct 是怎么跑起来的（今天的代码）**

1. 系统提示词规定输出格式：Thought / Action / Action Input，或者 Thought / Final Answer。
2. 调用模型时传 `stop=["\nObservation:"]`（代码里的写法），模型写完 Action Input 就停。
3. 程序用正则把工具名和参数解析出来，执行工具，把结果写成 `Observation: ...` 追加到草稿区。
4. 带着更长的草稿区再调一次模型，直到出现 Final Answer。

**3. stop 参数为什么关键**：代码第 2 轮，假模型"自作主张"写了一行 `Observation: 30000`，这是它编的结果。如果不截断，程序会把 30000 当成真实观察，后面全错。有了 stop，这行被切掉，程序真正执行 calc 得到 35988。**工具结果只能由程序写，不能由模型写**，这是 ReAct 的安全底线。

**4. 文本版的坑**

- **格式不稳**：模型可能写成 "Action：search"（中文冒号）、参数不是合法 JSON、一次写两个 Action。解析失败时要把"格式错误"作为 Observation 回传，让模型改，不要直接抛异常。
- **上下文越滚越长**：草稿区每轮都在变长，第 124 天会讲怎么裁剪。
- **思考内容泄露**：Thought 里可能有内部推理、甚至提示词内容，不要原样展示给终端用户。

**5. 现在怎么做：原生 Function Calling**

```
{"role": "assistant", "content": "需要先查付费租户数",          ← 相当于 Thought（可能为空）
 "tool_calls": [{"id": "call_1", "type": "function",
   "function": {"name": "search", "arguments": "{\"query\": \"付费租户数\"}"}}]}   ← Action
{"role": "tool", "tool_call_id": "call_1", "content": "付费租户 12 个"}               ← Observation
```

模型经过专门训练，直接输出结构化的 tool_calls，不用正则解析，还支持一轮并行调用多个工具。推理模型（如 o 系列、DeepSeek-R1 一类）的"思考"放在单独的推理字段里，甚至不返回给你。所以面试时要说清：**文本格式已经过时，ReAct 的循环结构仍是主流**。没有原生工具调用能力的小模型或本地模型，才需要文本版兜底。

**前端类比**：文本版 ReAct 像从 HTML 里用正则抠数据，原生 tool_calls 像后端直接给你 JSON 接口。

**在 YokeAgent 里**：用原生 tool_calls，但每个 step 仍按 ReAct 三段存：`thought`（assistant 的 content）、`action`（工具名 + 参数）、`observation`（工具结果）。前端的执行时间线就按这三段渲染，排查问题时一眼能看出模型是"想错了"还是"工具返回错了"。

**面试这样答：**ReAct 是让模型交替进行推理和行动：先写思考，再调用工具，程序执行后把结果作为观察喂回去，循环到给出最终答案。相比只推理的 CoT，它能拿到外部事实并根据结果修正计划。早期用文本格式加 stop 序列实现，stop 是为了防止模型自己编造观察结果；现在主流用原生 tool_calls，结构化输出、支持并行调用，但"思考、行动、观察"的循环结构没变，我在 YokeAgent 里也按这三段记录每一步。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day114_react.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 114        # 打开这一天
node study-days/day.js 114 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day114_react.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 21 | `def fake_llm()` |
| 33 | `def react()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# ReAct（文本版）：模型输出 Thought / Action / Action Input，程序解析后执行工具，把 Observation 拼回去
import json
import re
```

#### 第 2 段 · 原文件第 5～13 行

```python
PROMPT = """回答问题，可用工具：search(query)、calc(expr)。
严格按格式输出：
Thought: 你的思考
Action: 工具名
Action Input: JSON 参数
（程序会把工具结果以 Observation: 追加给你）
得到答案后输出：
Thought: ...
Final Answer: 最终答案"""
```

#### 第 3 段 · 原文件第 15～19 行

```python
SCRIPT = [  # FakeLLM 每一轮的原始文本输出
    'Thought: 需要先知道 YokeAgent 有几个付费租户\nAction: search\nAction Input: {"query": "付费租户数"}',
    'Thought: 有 12 个租户，每个月费 2999 元，算一下月收入\nAction: calc\nAction Input: {"expr": "12 * 2999"}\nObservation: 30000',
    "Thought: 已经算出来了\nFinal Answer: 月收入 35988 元",
]
```

#### 第 4 段 · 原文件第 21～25 行

```python
def fake_llm(prompt: str, turn: int, stop: list[str]) -> str:
    text = SCRIPT[turn]
    for s in stop:  # 模拟 API 的 stop 参数：遇到 "Observation:" 就截断，防止模型自己编工具结果
        text = text.split(s)[0]
    return text.rstrip()
```

#### 第 5 段 · 原文件第 27～31 行

```python
TOOLS = {
    "search": lambda query: "付费租户 12 个，月费 2999 元/租户",
    "calc": lambda expr: str(eval(expr, {"__builtins__": {}})),  # 演示用，生产环境禁止 eval
}
ACTION_RE = re.compile(r"Action:\s*(\w+)\s*\nAction Input:\s*(\{.*\})", re.S)
```

#### 第 6 段 · 原文件第 33～47 行

```python
def react(question: str, max_turns: int = 5) -> str:
    scratchpad = ""  # 每一轮的 Thought / Action / Observation 都累积在这里
    for turn in range(max_turns):
        out = fake_llm(f"{PROMPT}\nQuestion: {question}\n{scratchpad}", turn, stop=["\nObservation:"])
        print(f"--- 第 {turn + 1} 轮模型输出 ---\n{out}")
        if "Final Answer:" in out:
            return out.split("Final Answer:")[1].strip()
        m = ACTION_RE.search(out)
        if not m:  # 格式不对也要回传给模型，而不是直接崩
            obs = "格式错误：缺少 Action / Action Input"
        else:
            obs = TOOLS[m.group(1)](**json.loads(m.group(2)))
        print(f"Observation: {obs}")
        scratchpad += f"{out}\nObservation: {obs}\n"
    return "超过最大轮数"
```

#### 第 7 段 · 原文件第 49 行

```python
print("答案:", react("YokeAgent 现在一个月收入多少？"))
```

### 参考输出（你的程序最后应该打印出这些）

```text
--- 第 1 轮模型输出 ---
Thought: 需要先知道 YokeAgent 有几个付费租户
Action: search
Action Input: {"query": "付费租户数"}
Observation: 付费租户 12 个，月费 2999 元/租户
--- 第 2 轮模型输出 ---
Thought: 有 12 个租户，每个月费 2999 元，算一下月收入
Action: calc
Action Input: {"expr": "12 * 2999"}
Observation: 35988
--- 第 3 轮模型输出 ---
Thought: 已经算出来了
Final Answer: 月收入 35988 元
答案: 月收入 35988 元
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，第 2 轮模型原始文本里写了 "Observation: 30000"
# 程序打印出来的第 2 个 Observation 是？
```

- A. 30000
- B. 35988
- C. 格式错误：缺少 Action / Action Input

<details><summary>答案与解析</summary>

**正确答案：B**。stop 参数把模型自己编的 Observation 截掉了，程序真正执行 calc("12 * 2999") 得到 35988。

</details>

### 2. 先作答

文本版 ReAct 调模型时传 stop=["\nObservation:"]，主要目的是？

- A. 减少输出 token 省钱
- B. 防止模型自己编造工具结果
- C. 让模型输出更快

<details><summary>答案与解析</summary>

**正确答案：B**。工具结果只能由程序执行后写入，模型写的 Observation 是幻觉。

</details>

### 3. 先作答

ReAct 和 CoT（思维链）最大的区别？

- A. ReAct 不需要推理
- B. ReAct 在推理之间插入真实的工具调用和观察
- C. CoT 只能用于数学题

<details><summary>答案与解析</summary>

**正确答案：B**。CoT 只想不做，ReAct 想和做交替，能用外部事实修正推理。

</details>

### 4. 先作答

2026 年做一个生产级 Agent，工具调用一般怎么实现？

- A. 让模型输出 Thought/Action 文本再用正则解析
- B. 用模型原生的 tool_calls 结构化输出
- C. 让模型直接返回 Python 代码再 eval

<details><summary>答案与解析</summary>

**正确答案：B**。原生工具调用是结构化 JSON，模型专门训练过，稳定且支持并行调用；文本版只给不支持工具调用的模型兜底。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. ReAct 是什么？</summary>

推理和行动交替：Thought 写思考 → Action 调工具 → Observation 拿结果，循环到 Final Answer。

</details>

<details><summary>2. 文本版 ReAct 的 stop 序列有什么用？</summary>

让模型写完 Action 就停，防止它自己编造 Observation；工具结果只能由程序写入。

</details>

<details><summary>3. 现在还用文本格式的 ReAct 吗？</summary>

主流用原生 tool_calls，结构化、可并行；但思考 → 行动 → 观察的循环结构仍是所有 Agent Runtime 的基础。

</details>

## 动手任务

运行今天的代码，然后：① 把 SCRIPT 第 1 轮的 `Action: search` 改成 `Action：search`（中文冒号），观察程序怎么处理；② 让解析器兼容中英文冒号；③ 加一个保护：如果模型在一轮里写了两个 Action，只执行第一个，并在 Observation 里提醒"一次只能调用一个工具"。交付：改后的代码和 3 种情况的运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天手写了一个文本版 ReAct 解析器（粘贴代码）。请你扮演面试官，围绕 ReAct 连环追问：它和 CoT、Act-only 的区别；stop 序列的作用；文本版和原生 Function Calling 各自的问题。一次只问一个问题，我回答后先指出不准确的地方再追问，不要直接给我答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 114 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day113](../Day113/README.md) ｜ [总目录](../INDEX.md) ｜ [Day115 →](../Day115/README.md)
