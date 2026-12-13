# Day 113 · Agent 和普通 LLM 调用的区别

> 第 17 周 · Agent 入门 ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-05（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清普通 LLM 调用、写死流程的 Workflow 和 Agent 的区别，并用一个假模型把三种做法跑一遍

**为什么值得学**："你理解的 Agent 是什么"几乎是 Agent 岗的第一道面试题；从这周起 YokeAgent 要从"问答应用"升级成"会自己做事的执行平台"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Agent 和普通 LLM 调用的本质区别？
2. Agent 由哪几部分组成？
3. 什么时候不用 Agent？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Agent 智能体 | 让模型在一个循环里自己决定"下一步调哪个工具、什么时候结束"的程序 |
| Tool Calling 工具调用 | 模型不直接回答，而是返回"我要调 get_weather，参数是 city=武汉"，由你的代码去执行（第 10 周学过） |
| Workflow 工作流 | 步骤由开发者写死，模型只是其中的一个或几个节点，比如"先检索再总结" |
| 控制流 | "下一步做什么"由谁决定。写死在代码里是 Workflow，交给模型决定是 Agent |
| Agent Runtime | 跑 Agent 循环的那层基础设施：调模型、执行工具、记录步骤、决定何时停止 |
| 停止条件 | 循环什么时候结束：模型给出最终回答、步数用完、预算用完、超时、检测到死循环 |

**结论**：区别不在于"用没用工具"，而在于**控制流在谁手里**。普通调用是一次函数调用；Workflow 是开发者把步骤写死；Agent 是把"下一步做什么"交给模型，程序只负责执行和兜底。

**1. 三种做法放在一起看（今天的代码就是这三段）**

|  | 普通调用 | Workflow | Agent |
| --- | --- | --- | --- |
| 模型调用次数 | 固定 1 次 | 固定 N 次（代码里写死） | 不固定，模型决定 |
| 能拿到外部数据吗 | 不能，只能凭训练数据猜 | 能，但只能走预设的路 | 能，路线自己选 |
| 可预测性 | 最高 | 高，好测试 | 低，同一问题可能走不同路线 |
| 成本和时延 | 最低 | 可预估 | 上不封顶，必须设上限 |
| 典型场景 | 翻译、改写、分类 | RAG 问答、固定审批流 | 排查故障、写代码、跨系统办事 |

代码第 2 段的问题在于：开发者提前决定了"先查天气"。如果用户问的是"团建要不要改期"，真正该先查的是**日程**，Workflow 想不到；第 3 段 Agent 自己先查日程、再查天气，步数也是它决定的。

**2. Agent 的四个组成部分**

- **模型**：负责"想"，决定下一步。
- **工具**：负责"做"，查数据库、调 API、读文件。工具的说明书（JSON Schema）写得好不好，直接决定模型会不会用。
- **上下文 / 记忆**：messages 列表，装着用户问题、每一步的工具调用和结果。模型每次都靠它知道"做到哪了"。
- **循环和停止条件**：Runtime 的核心。模型可能永远不停、可能反复调同一个工具，所以工程上的重点是**什么时候让它停**。

**3. 用前端的话理解**：普通调用像一次 `fetch`；Workflow 像写死的 `await a(); await b();` 链；Agent 像一个 `while` 循环，每一轮服务端告诉你"下一步调哪个接口"，你照做并把结果带回去，直到服务端说"结束"。你写的那层循环就是 Runtime。

**4. 什么时候不该用 Agent**：步骤固定、能写成流程图的需求（比如"上传文档 → 切片 → 入库"），用 Workflow 更便宜、更稳、更好测。Anthropic 的 Building effective agents 一文也是这个建议：先用最简单的方案，只有步骤真的无法预先确定时才上 Agent。面试里能主动说出这一点，比只会夸 Agent 加分。

**5. Agent 带来的新问题（这两周要解决的）**

- 不停：模型一直调工具不交卷，要有**步数上限、token 预算、总超时**（第 116 天）。
- 乱调：调不存在的工具、参数写错、同一调用反复来，要**把错误回传**并做**死循环检测**（第 117 天）。
- 乱做：删库、退款这类操作不能由模型说了算，要**工具分级 + 人工确认**（第 123 天）。

**在 YokeAgent 里**：第 16 周上线的知识库问答是 Workflow（检索 → 拼提示词 → 生成）。从 M17 开始，YokeAgent 有了 run / step 的概念：一次任务是一个 run，模型的每次决定和工具调用是一个 step，全部写进数据库，前端可以回放 Agent 每一步做了什么。

**面试这样答：**我区分 Agent 和普通调用的标准是控制流在谁手里。普通调用是一问一答；Workflow 是开发者把步骤写死，模型只做其中一环；Agent 是模型在循环里根据工具结果决定下一步调什么、什么时候结束。它适合步数事先不确定的任务，代价是不可预测、成本上不封顶，所以 Runtime 必须有步数、预算、超时和死循环检测。步骤能画成固定流程图的需求，我会优先用 Workflow。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day113_llm_vs_agent.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 113        # 打开这一天
node study-days/day.js 113 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day113_llm_vs_agent.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 4 | `def call()` |
| 8 | `class FakeLLM` |
| 10 | `def __init__()` |
| 12 | `def chat()` |
| 23 | `# 1.` |
| 27 | `# 2.` |
| 37 | `# 3.` |
| 38 | `def run_agent()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 同一个需求，三种做法：普通 LLM 调用 / 写死流程的工具调用 / Agent 循环
import json
```

#### 第 2 段 · 原文件第 4～6 行

```python
def call(i: int, name: str, args: dict) -> dict:  # 构造 OpenAI 格式的 tool_call
    return {"id": f"call_{i}", "type": "function",
            "function": {"name": name, "arguments": json.dumps(args, ensure_ascii=False)}}
```

#### 第 3 段 · 原文件第 8～15 行

```python
class FakeLLM:
    """按脚本依次返回固定回复，代替真实大模型（不联网、输出确定）"""
    def __init__(self, script: list[dict]):
        self.script, self.calls = script, 0
    def chat(self, messages: list[dict]) -> dict:
        reply = self.script[self.calls]
        self.calls += 1
        return {"role": "assistant", "content": reply.get("content"), "tool_calls": reply.get("tool_calls")}
```

#### 第 4 段 · 原文件第 17～21 行

```python
TOOLS = {
    "get_weather": lambda city: {"city": city, "weather": "小雨", "temp": 12},
    "list_events": lambda date: [{"time": "15:00", "title": "户外团建"}],
}
QUESTION = "明天下午的户外团建要不要改期？"
```

#### 第 5 段 · 原文件第 23～25 行

```python
# 1. 普通 LLM 调用：一问一答，模型拿不到真实数据，只能凭感觉回答
llm = FakeLLM([{"content": "建议看看天气预报再决定。"}])
print("[普通调用]", llm.chat([{"role": "user", "content": QUESTION}])["content"], "| 调用次数", llm.calls)
```

#### 第 6 段 · 原文件第 27～35 行

```python
# 2. 写死流程：开发者决定"先查天气，再总结"，步数固定为 2
llm = FakeLLM([{"tool_calls": [call(1, "get_weather", {"city": "武汉"})]},
               {"content": "明天小雨 12 度，建议改期。"}])
msgs = [{"role": "user", "content": QUESTION}]
first = llm.chat(msgs)
tc = first["tool_calls"][0]
result = TOOLS[tc["function"]["name"]](**json.loads(tc["function"]["arguments"]))
msgs += [first, {"role": "tool", "tool_call_id": tc["id"], "content": json.dumps(result, ensure_ascii=False)}]
print("[写死流程]", llm.chat(msgs)["content"], "| 调用次数", llm.calls)
```

#### 第 7 段 · 原文件第 37～50 行

```python
# 3. Agent：循环由模型决定下一步，直到它不再调用工具（这里模型自己决定先查日程、再查天气）
def run_agent(llm: FakeLLM, question: str, max_steps: int = 5) -> str:
    msgs = [{"role": "user", "content": question}]
    for step in range(1, max_steps + 1):
        reply = llm.chat(msgs)
        msgs.append(reply)
        if not reply["tool_calls"]:  # 没有工具调用 = 模型认为可以交卷了
            return reply["content"]
        for tc in reply["tool_calls"]:
            name, args = tc["function"]["name"], json.loads(tc["function"]["arguments"])
            out = TOOLS[name](**args)
            print(f"  第 {step} 步 -> {name}({args}) = {out}")
            msgs.append({"role": "tool", "tool_call_id": tc["id"], "content": json.dumps(out, ensure_ascii=False)})
    return "达到步数上限"
```

#### 第 8 段 · 原文件第 52～57 行

```python
llm = FakeLLM([{"tool_calls": [call(1, "list_events", {"date": "明天"})]},
               {"tool_calls": [call(2, "get_weather", {"city": "武汉"})]},
               {"content": "明天 15:00 有户外团建，但武汉小雨 12 度，建议改到室内或改期。"}])
print("[Agent]")
answer = run_agent(llm, QUESTION)
print("[Agent]", answer, "| 调用次数", llm.calls)
```

### 参考输出（你的程序最后应该打印出这些）

```text
[普通调用] 建议看看天气预报再决定。 | 调用次数 1
[写死流程] 明天小雨 12 度，建议改期。 | 调用次数 2
[Agent]
  第 1 步 -> list_events({'date': '明天'}) = [{'time': '15:00', 'title': '户外团建'}]
  第 2 步 -> get_weather({'city': '武汉'}) = {'city': '武汉', 'weather': '小雨', 'temp': 12}
[Agent] 明天 15:00 有户外团建，但武汉小雨 12 度，建议改到室内或改期。 | 调用次数 3
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，第 3 段 Agent 跑完后
print(llm.calls)
```

- A. 1
- B. 2
- C. 3

<details><summary>答案与解析</summary>

**正确答案：C**。模型先要 list_events，再要 get_weather，第 3 次给出最终回答，一共调用 3 次。

</details>

### 2. 先作答

下面哪个描述最能区分 Agent 和 Workflow？

- A. Agent 用了工具调用，Workflow 没用
- B. 下一步做什么由模型决定还是由代码写死
- C. Agent 用的模型更大

<details><summary>答案与解析</summary>

**正确答案：B**。Workflow 也可以调工具，区别在控制流：Agent 把"下一步"交给模型。

</details>

### 3. 先作答

需求：用户上传 PDF 后，切片、向量化、入库，完成后发通知。用什么实现最合适？

- A. Agent，让模型决定先做什么
- B. Workflow / 异步任务，步骤写死
- C. 普通单次 LLM 调用

<details><summary>答案与解析</summary>

**正确答案：B**。步骤固定且可预知，用流程或任务队列更便宜、更稳、更好测，不需要模型做决定。

</details>

### 4. 先作答

Agent 循环里，模型返回的消息没有 tool_calls，意味着？

- A. 出错了，需要重试
- B. 模型认为可以给出最终回答，循环结束
- C. 需要再调用一次模型确认

<details><summary>答案与解析</summary>

**正确答案：B**。最小 Agent 循环的正常结束条件就是"这一轮没有工具调用"。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 和普通 LLM 调用的本质区别？</summary>

控制流在谁手里：普通调用一问一答，Workflow 由代码写死步骤，Agent 由模型在循环里决定下一步和何时结束。

</details>

<details><summary>2. Agent 由哪几部分组成？</summary>

模型（决策）、工具（执行）、上下文 / 记忆（状态）、循环和停止条件（Runtime）。

</details>

<details><summary>3. 什么时候不用 Agent？</summary>

步骤固定、能画成流程图的需求用 Workflow，更便宜、稳定、好测；只有步数事先无法确定时才上 Agent。

</details>

## 动手任务

在 `yoke-agent/playground/day113/` 运行今天的代码，然后：① 给 `TOOLS` 加一个 `book_room(date)`（预订室内会议室）；② 改第 3 段的 FakeLLM 脚本，让 Agent 在查完天气后调用 `book_room`，最后回答"已改到室内"；③ 在 README 里用 3 句话写出"这个需求为什么用 Workflow 写会很别扭"。交付：代码 + 运行输出 + 3 句话。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Agent、Workflow 和普通 LLM 调用的区别，下面是我的理解（粘贴你的 3 句话总结）。请你扮演 Agent 岗面试官：先问我"你怎么定义 Agent"，再给我 3 个具体需求让我判断该用 Workflow 还是 Agent 并说理由。一次只问一个，等我回答后再点评哪里说得不准，不要直接给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 113 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day112](../Day112/README.md) ｜ [总目录](../INDEX.md) ｜ [Day114 →](../Day114/README.md)
