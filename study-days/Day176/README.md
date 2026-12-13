# Day 176 · Agent 基础高频题

> 第 26 周 · Agent 核心面试串讲 ｜ 阶段 P3 · Agent 核心
> 日期：2027-06-07（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 30 秒答出 Agent 基础的 10 道高频题（Agent 定义、Loop、Function Calling、并行调用、错误回填、防死循环、上下文膨胀、三种范式、评估、单 / 多 Agent），并扛住 2～3 层追问

**为什么值得学**：一面几乎必从"什么是 Agent、Agent Loop 怎么写"开始，答得含糊后面就没机会讲项目；这些题的答案全都能落到你写过的 YokeAgent Runtime 上，是你和只会调框架的人拉开差距的地方

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Agent Loop 的停止条件有哪些？
2. 工具报错时 Runtime 怎么处理？
3. Handoff 和 Agent-as-tool 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 30 秒答案 | 先结论、再机制、最后一句"我在项目里怎么做的"，控制在 120 字左右 |
| 追问链 | 面试官顺着你的回答往下挖的 2～3 个问题，提前准备好就不会被问穿 |
| Observation 观察 | 工具执行后回填给模型的结果，包括报错 |
| stop_reason | Run 为什么停：答完、步数到顶、预算用完、超时、被取消 |
| pass^k | 同一任务跑 k 次全部成功的比例，衡量稳定性，比单次成功率更严格 |

**结论**：基础题考的是"你是不是真写过 Loop"。每道题都按 **结论 → 机制 → 我的项目** 三段答。下面 10 道题是社招 Agent 岗一面出现频率最高的，追问链后面的短句就是追问的参考答案。

**Q1. 什么是 Agent？和 Workflow 有什么区别？**

30 秒答：Agent = 大模型 + 工具 + 循环 + 状态，**由模型决定下一步做什么**，直到它判断任务完成。Workflow 是代码把路径写死，模型只在固定节点里干活。Workflow 可预测、便宜、好测；Agent 灵活但不稳定。YokeAgent 里审批、通知这类固定流程走 Workflow，排查问题、多步查询走 Agent。

追问链：什么场景不该用 Agent？→ 路径固定、要求强一致或低延迟（比如支付回调），用 Workflow。→ 怎么把 Agent 的不确定性收住？→ 步数 / 预算上限、工具白名单、危险操作审批、结构化输出。

**Q2. 讲一下 Agent Loop。**

30 秒答：把"消息历史 + 工具清单"发给模型 → 模型返回最终文本或 tool_calls → 有 tool_calls 就执行，把结果以 tool 消息回填（带 tool_call_id）→ 再调模型，循环到拿到最终回答或触发停止条件。这就是 ReAct（思考、行动、观察）在 Function Calling 时代的写法。我在 M17 用 80 行写过，每一步都落 Step 表。

追问链：停止条件有哪些？→ 模型给出最终文本、显式调用 finish / submit 工具、max_steps、token 预算、总超时、用户取消。→ tool_call_id 有什么用？→ 把调用和结果一一对上，并行调用时必须有。

**Q3. Function Calling 的原理是什么？**

30 秒答：模型**不执行任何东西**，它只输出一段结构化的"我想调哪个函数、参数是什么"，由我们的程序执行。工具的 JSON Schema 随请求发给模型，会占输入 token；模型靠微调学会在合适时输出这种格式。

追问链：tool_choice 有哪些取值？→ auto（模型决定）、required（必须调一个）、指定某个函数、none。→ 参数格式不对怎么办？→ 开 strict 结构化输出保证符合 Schema，程序侧再用 Pydantic 校验。

**Q4. 并行工具调用怎么处理？**

30 秒答：模型一轮可以返回多个互不依赖的 tool_calls，比如同时查武汉和北京天气。执行时用 asyncio.gather 并发跑，**每个调用都要回填一条带对应 tool_call_id 的 tool 消息**，漏一条下次请求会直接报错。

追问链：其中一个失败呢？→ 其他照常回填，失败的那条回填错误信息，让模型决定重试还是换路。→ 有依赖的调用呢？→ 模型会分到下一轮，Runtime 不用管。

**Q5. 模型调了不存在的工具、或者参数 JSON 不合法，怎么办？**

30 秒答：**不抛异常结束 Run**，而是把错误当成观察结果回填："没有工具 search，可用的是 calc、weather"。模型看到后通常下一轮就能改对。同时给连续错误计数，超过阈值就停，防止一直错。今天代码第 2、3 轮就是这个过程，第 4 轮模型自己改对了。

追问链：错误信息怎么写？→ 说清错在哪、正确的应该是什么，别只回一句 error。→ 这类错误多说明什么？→ 工具描述或 Schema 写得不好，回头改描述比加重试有效。

**Q6. 怎么防止 Agent 死循环？**

30 秒答：四道闸：**max_steps**、**token 预算**、**总超时**，加上**重复调用检测**（同名同参数连续 3 次就停）。停下时返回已有的部分结果和 stop_reason，而不是直接报 500。今天代码里同一个"死循环"剧本，一次被步数上限拦下，一次被 token 预算拦下。

追问链：max_steps 设多少？→ 按任务类型统计历史成功 Run 的 P95 步数，再留余量，不同类型的 Agent 配不同值。→ 被截断的任务用户怎么办？→ 状态已落库，展示部分结果，允许"继续执行"。

**Q7. 上下文越来越长怎么办？**

30 秒答：每一轮都要把**全部历史重新发一遍**，第 k 轮发 k 段，n 轮累计 token 大约随 n² 增长。办法：工具结果截断或存成 artifact 只放引用；旧轮次做摘要；系统提示词和工具定义放在最前面且保持不变，命中厂商的 prompt cache。

追问链：为什么 prompt cache 要求前缀不变？→ 缓存按前缀匹配，前面改一个字后面全失效。→ 摘要会丢信息吗？→ 会，所以关键事实（订单号、用户要求）单独抽出来放进状态，不靠摘要。

**Q8. ReAct、Plan-and-Execute、Reflection 有什么区别？**

30 秒答：ReAct 走一步看一步，灵活，长任务容易跑偏；Plan-and-Execute 先出完整计划再执行，计划能展示、能审批，失败时带原因重规划；Reflection 让模型检查自己的结果再修改，质量更高但多花 token。YokeAgent 简单任务用 ReAct，复杂任务（M23）用计划 + 重规划。

追问链：计划错了怎么办？→ 执行失败时把失败原因和已完成步骤交给规划器重出计划，限制重规划次数。

**Q9. 怎么评估一个 Agent 好不好？**

30 秒答：建一个任务集，每个任务写**程序能检查的判定**（调了哪些工具、回答里包含什么），看成功率、平均步数、token 和成本；稳定性看 pass^k。既看最终结果，也看轨迹（有没有多余步骤、有没有调危险工具）。改提示词或换模型前后跑一遍做回归。

追问链：用 LLM 当裁判靠谱吗？→ 有偏好位置、偏长答案等偏差，要用人工标注的小集合校准，能用规则判的不用 LLM。

**Q10. 单 Agent 还是多 Agent？**

30 秒答：**先单 Agent + 好工具**。只有在需要上下文隔离（子任务信息太多）、并行、或权限隔离时才拆多 Agent。代价是 token 翻倍、调试变难、交接时信息丢失。

追问链：Handoff 和 Agent-as-tool 有什么区别？→ Handoff 把控制权整个交出去（第 169 天）；Agent-as-tool 是主 Agent 把子 Agent 当工具调用，拿回结果后自己继续，控制权不变。

**今天的代码演示什么**：一个纯 Python 的 Agent Loop，用假模型剧本演示 Q4～Q7：一轮两个并行调用、幻觉工具和坏 JSON 被回填后自我修正、步数上限和 token 预算两种停法，以及"每轮重发全部历史"让 token 越滚越大。

**面试这样答：**Agent 就是模型 + 工具 + 循环 + 状态，由模型决定下一步。我的 Runtime 主循环是：发历史和工具清单，模型返回 tool_calls 就执行并按 tool_call_id 回填，直到最终回答。工具报错不终止，而是回填给模型自我修正；用步数、token、超时和重复调用检测四道闸防死循环，停下时返回部分结果和 stop_reason，每一步都落库可回放。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day176_agent_basics.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 176        # 打开这一天
node study-days/day.js 176 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day176_agent_basics.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `def call()` |
| 24 | `def fake_llm()` |
| 28 | `def run_tool()` |
| 38 | `def agent()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 面试高频点一次演示：Agent Loop、并行工具调用、错误回填给模型、步数上限、token 预算
import json
```

#### 第 2 段 · 原文件第 4～5 行

```python
TEMPS = {"武汉": 12, "北京": -3}
TOOLS = {"weather": lambda city: f"{city} {TEMPS[city]}℃", "calc": lambda expr: str(sum(map(int, expr.split("+"))))}
```

#### 第 3 段 · 原文件第 8～9 行

```python
def call(cid: str, name: str, args: str) -> dict:
    return {"id": cid, "name": name, "arguments": args}
```

#### 第 4 段 · 原文件第 12～21 行

```python
SCRIPTS = {
    "正常": [
        [call("c1", "weather", '{"city": "武汉"}'), call("c2", "weather", '{"city": "北京"}')],  # 一轮并行两个调用
        [call("c3", "search", '{"q": "x"}')],          # 幻觉出不存在的工具
        [call("c4", "calc", '{"expr": "12+3"')],       # JSON 少了右括号
        [call("c5", "calc", '{"expr": "12+3"}')],      # 看到错误后自己改对
        "武汉 12℃，北京 -3℃，武汉高 15℃",
    ],
    "死循环": [[call(f"d{i}", "weather", '{"city": "武汉"}')] for i in range(20)],
}
```

#### 第 5 段 · 原文件第 24～25 行

```python
def fake_llm(script: list, turn: int):
    return script[turn]
```

#### 第 6 段 · 原文件第 28～35 行

```python
def run_tool(tc: dict) -> str:
    if tc["name"] not in TOOLS:  # 不抛异常让循环崩掉，而是把错误当观察结果还给模型
        return f"错误：没有工具 {tc['name']}，可用的是 {sorted(TOOLS)}"
    try:
        args = json.loads(tc["arguments"])
    except json.JSONDecodeError as e:
        return f"错误：参数不是合法 JSON（{e.msg}），请重新生成"
    return TOOLS[tc["name"]](*args.values())
```

#### 第 7 段 · 原文件第 38～53 行

```python
def agent(name: str, max_steps: int = 6, token_budget: int = 2000) -> None:
    messages: list[dict] = [{"role": "user", "content": "武汉和北京天气差多少"}]
    used = 0
    for step in range(max_steps):
        reply = fake_llm(SCRIPTS[name], step)
        used += 100 + 20 * len(messages)  # 粗略模拟：每轮都要把全部历史再发一次
        if isinstance(reply, str):
            print(f"[{name}] 第 {step + 1} 轮结束：{reply}（约 {used} token）")
            return
        if used > token_budget:
            print(f"[{name}] 第 {step + 1} 轮超出 token 预算 {token_budget}，停止")
            return
        messages.append({"role": "assistant", "tool_calls": reply})
        for tc in reply:  # 同一轮的多个调用互不依赖，真实实现用 asyncio.gather 并行
            out = run_tool(tc)
            messages.append({"role": "tool", "tool_call_id": tc["id"], "content": out})
```

#### 第 8 段 · 原文件第 54～55 行

```python
            print(f"[{name}] 第 {step + 1} 轮 {tc['name']} -> {out}")
    print(f"[{name}] 达到步数上限 {max_steps}，停止并返回部分结果")
```

#### 第 9 段 · 原文件第 58～60 行

```python
agent("正常")
agent("死循环", max_steps=3)
agent("死循环", max_steps=10, token_budget=500)
```

### 参考输出（你的程序最后应该打印出这些）

```text
[正常] 第 1 轮 weather -> 武汉 12℃
[正常] 第 1 轮 weather -> 北京 -3℃
[正常] 第 2 轮 search -> 错误：没有工具 search，可用的是 ['calc', 'weather']
[正常] 第 3 轮 calc -> 错误：参数不是合法 JSON（Expecting ',' delimiter），请重新生成
[正常] 第 4 轮 calc -> 15
[正常] 第 5 轮结束：武汉 12℃，北京 -3℃，武汉高 15℃（约 1080 token）
[死循环] 第 1 轮 weather -> 武汉 12℃
[死循环] 第 2 轮 weather -> 武汉 12℃
[死循环] 第 3 轮 weather -> 武汉 12℃
[死循环] 达到步数上限 3，停止并返回部分结果
[死循环] 第 1 轮 weather -> 武汉 12℃
[死循环] 第 2 轮 weather -> 武汉 12℃
[死循环] 第 3 轮 weather -> 武汉 12℃
[死循环] 第 4 轮超出 token 预算 500，停止
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码最后一次调用 agent("死循环", max_steps=10, token_budget=500)，在第几轮停下？

- A. 第 3 轮，达到步数上限
- B. 第 4 轮，超出 token 预算
- C. 第 10 轮，达到步数上限
- D. 不会停

<details><summary>答案与解析</summary>

**正确答案：B**。每轮 used += 100 + 20 × 消息数：120、280、480、720，第 4 轮 720 &gt; 500 停下。实际运行输出就是"第 4 轮超出 token 预算 500，停止"。

</details>

### 2. 先作答

模型一轮返回了 2 个 tool_calls，下一次请求模型之前，消息里至少要补几条 tool 消息？

- A. 0 条，等全部做完再说
- B. 1 条，合并两次结果
- C. 2 条，每个 tool_call_id 一条
- D. 看模型心情

<details><summary>答案与解析</summary>

**正确答案：C**。每个调用都要有一条对应 tool_call_id 的结果，漏了 OpenAI 等接口会直接报错。

</details>

### 3. 先作答

模型调用了一个不存在的工具 search，Runtime 最合适的做法是？

- A. 抛异常，Run 失败
- B. 静默忽略，继续下一轮
- C. 把"没有这个工具、可用的是哪些"作为观察结果回填
- D. 自动换成名字最像的工具执行

<details><summary>答案与解析</summary>

**正确答案：C**。错误也是观察结果，模型看到后能自我修正；自动替换可能执行错误的操作。

</details>

### 4. 先作答

每轮都把全部历史发给模型，跑 n 轮的累计输入 token 大致怎么增长？

- A. 和 n 无关
- B. 随 n 线性增长
- C. 随 n² 增长
- D. 随 2 的 n 次方增长

<details><summary>答案与解析</summary>

**正确答案：C**。第 k 轮发 k 段历史，总和约 n²/2，所以长任务要截断、摘要、用 prompt cache。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent Loop 的停止条件有哪些？</summary>

模型给出最终回答 / 调用 finish 工具、max_steps、token 预算、总超时、重复调用检测、用户取消；停下时返回部分结果和 stop_reason。

</details>

<details><summary>2. 工具报错时 Runtime 怎么处理？</summary>

不终止 Run，把错在哪、正确应该怎样作为观察结果回填，让模型自我修正，并对连续错误计数设上限。

</details>

<details><summary>3. Handoff 和 Agent-as-tool 的区别？</summary>

Handoff 把控制权交给另一个 Agent；Agent-as-tool 是主 Agent 调子 Agent 拿结果，控制权留在主 Agent。

</details>

## 动手任务

20 分钟：① 合上资料，对着手机录音把 Q1、Q2、Q6 各答一遍，每题不超过 40 秒；② 回放录音，标出"嗯、然后、就是"超过 3 次的题，重答一遍；③ 改今天的代码：加一个"同名同参数连续 3 次就停"的重复调用检测，让"死循环"剧本在第 3 轮以 loop_detected 停下。交付：`yoke-agent/docs/interview/agent-basics.md`（10 题各写一版自己的 30 秒答案）+ 改好的代码。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI Agent 开发岗的一面面试官。请从下面 10 个题目里随机挑 5 个问我：什么是 Agent 及和 Workflow 的区别、Agent Loop、Function Calling 原理、并行工具调用、工具报错处理、防死循环、上下文膨胀、ReAct / Plan-and-Execute / Reflection、Agent 评估、单 / 多 Agent。规则：一次只问一题，等我回答后顺着我的回答追问 2 层；不要直接给标准答案，只指出我答案里缺了什么关键点（比如没提 tool_call_id、没提 stop_reason），并给一个提示让我再答一次。5 题结束后按"结论清晰度、机制准确度、项目结合度"三项各打 10 分。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 176 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day175](../Day175/README.md) ｜ [总目录](../INDEX.md) ｜ [Day177 →](../Day177/README.md)
