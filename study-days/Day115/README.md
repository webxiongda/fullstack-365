# Day 115 · 手写 Agent Loop（上）：最小循环

> 第 17 周 · Agent 入门 ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-07（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：不用任何框架，手写一个能处理多轮、并行工具调用的最小 Agent Loop，消息格式和 OpenAI 接口一致

**为什么值得学**："手写一个 Agent 主循环"是 Agent 岗的高频手撕题；M17 的 Runtime 就是在今天这 20 行循环上加停止条件和持久化

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 最小 Agent Loop 怎么写？
2. 回填工具结果有哪几条硬规则？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| messages | 对话历史列表，每条有 role：system / user / assistant / tool。模型没有记忆，每次都要把整个列表发过去 |
| tools 参数 | 调用模型时附带的工具说明书列表（名字、描述、参数 JSON Schema） |
| tool_calls | assistant 消息里的字段，一个数组，每项包含 id、工具名、arguments |
| arguments | 工具参数，注意是 **JSON 字符串**，不是对象，要自己 json.loads |
| tool 消息 | role 为 tool 的消息，带 tool_call_id，告诉模型"这是哪一次调用的结果" |
| 并行工具调用 | 模型在一轮里返回多个 tool_calls，程序全部执行完再一起回填 |
| finish_reason | 模型这一轮为什么停：stop 是正常回答完，tool_calls 是要调工具，length 是被 max_tokens 截断 |

**结论**：最小 Agent Loop 只有一句话：**调模型 → 有 tool_calls 就逐个执行并回填 tool 消息 → 再调模型，直到这一轮没有 tool_calls**。难点不在循环本身，在于消息格式的几条硬规则。

**1. 主循环骨架**

```
while True:
    reply = llm.chat(messages, tools)
    messages.append(reply)                      # ① 先追加 assistant 消息
    if not reply.tool_calls:
        return reply.content                    # ② 没有工具调用 = 最终回答
    for call in reply.tool_calls:               # ③ 一轮可能有多个调用
        result = TOOLS[call.name](**json.loads(call.arguments))
        messages.append({"role": "tool", "tool_call_id": call.id, "content": str(result)})
```

**2. 消息格式的四条硬规则（违反了真实 API 会直接报 400）**

- **顺序**：带 tool_calls 的 assistant 消息必须先进列表，紧跟着它的才是 tool 消息。
- **一一对应**：assistant 里有几个 tool_call id，后面就要有几条 tool 消息，id 一个都不能少。工具执行失败也要回一条（内容写错误信息），不能跳过。
- **content 是字符串**：工具返回 dict 时要 json.dumps，中文加 `ensure_ascii=False`，否则变成一串 \u 转义，既难读又多花 token。
- **arguments 要解析**：它是模型生成的字符串，可能不是合法 JSON，第 117 天专门处理。

**3. 看懂代码最后一行输出 [2, 4, 7]**：这是每次调用模型时 messages 的长度。第 1 次只有 system + user；第 2 次多了 assistant + 1 条 tool；第 3 次又多了 assistant + 2 条 tool（并行调用）。说明两件事：

- 大模型 API 是**无状态**的，历史每轮全量重发，像前端每次请求都带上完整的 Redux state。
- 总 token 消耗随步数近似**平方增长**：第 n 步要发前面所有内容。这就是为什么后面要做预算和裁剪，也是为什么 Prompt 缓存（第 11 周学过）对 Agent 特别省钱：前缀不变的部分可以命中缓存。

**4. 并行工具调用怎么执行**：模型一轮返回多个调用，说明它认为这些调用互不依赖。今天的代码顺序执行；工程上可以用 `asyncio.gather` 并发执行，但回填顺序要和 tool_calls 的顺序保持一致，方便日志和回放。**有副作用的写操作**不要并发，避免互相影响。

**5. 真实 SDK 的写法（参考，YokeAgent 的模型网关已经封装过一层）**

```
resp = client.chat.completions.create(model=MODEL, messages=messages, tools=SCHEMAS)
msg = resp.choices[0].message
messages.append(msg.model_dump(exclude_none=True))     # SDK 返回的是对象，存之前转 dict
if resp.choices[0].finish_reason == "length":           # 被截断：tool_calls 可能不完整，不能执行
    ...
```

**6. 今天故意没做的事**：循环是 `while True`，没有步数上限、预算和超时，模型不停就永远不停；工具名不存在会 KeyError 崩掉。这些是明天和后天的内容。

**在 YokeAgent 里**：这段循环就是 `AgentRunner.run()` 的核心。模型调用走第 11 周的模型网关，工具从第 18 周的 Tool Registry 里取，每轮的 assistant 和 tool 消息会写进 steps 表，前端靠 tool_call_id 把"调用"和"结果"画在同一张卡片上。

**面试这样答：**Agent 主循环是：带着 messages 和 tools 调模型，把 assistant 消息追加进历史；如果有 tool_calls，就逐个解析 arguments、执行工具，用 tool_call_id 把结果作为 tool 消息回填，再调模型；没有 tool_calls 就返回最终回答。要注意 assistant 消息必须先于 tool 消息、每个调用 id 都要有结果、内容是字符串。因为 API 无状态，历史每轮全量重发，token 随步数近似平方增长，所以生产环境一定要加步数、预算、超时和上下文裁剪。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day115_agent_loop.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 115        # 打开这一天
node study-days/day.js 115 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day115_agent_loop.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `def tc()` |
| 8 | `class FakeLLM` |
| 10 | `def __init__()` |
| 12 | `def chat()` |
| 18 | `def get_order()` |
| 20 | `def track()` |
| 25 | `def run()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 手写 Agent Loop（上）：最小循环 = 调模型 → 有 tool_calls 就执行 → 结果回填 → 再调模型
import json
from typing import Callable
```

#### 第 2 段 · 原文件第 5～6 行

```python
def tc(i: int, name: str, **args) -> dict:
    return {"id": f"call_{i}", "type": "function", "function": {"name": name, "arguments": json.dumps(args)}}
```

#### 第 3 段 · 原文件第 8～15 行

```python
class FakeLLM:
    """脚本化假模型：第 n 次调用返回 script[n]，并记录每次收到了几条消息"""
    def __init__(self, script: list[dict]):
        self.script, self.seen = script, []
    def chat(self, messages: list[dict], tools: list[dict]) -> dict:
        self.seen.append(len(messages))
        r = self.script[len(self.seen) - 1]
        return {"role": "assistant", "content": r.get("content"), "tool_calls": r.get("tool_calls", [])}
```

#### 第 4 段 · 原文件第 17～23 行

```python
# 工具实现 + 给模型看的说明书（JSON Schema），明天开始自动生成
def get_order(order_id: str) -> dict:
    return {"order_id": order_id, "status": "已发货", "carrier": "顺丰"}
def track(carrier: str, order_id: str) -> dict:
    return {"location": "武汉转运中心", "eta": "明天"}
TOOLS: dict[str, Callable] = {"get_order": get_order, "track": track}
SCHEMAS = [{"type": "function", "function": {"name": n, "parameters": {"type": "object"}}} for n in TOOLS]
```

#### 第 5 段 · 原文件第 25～36 行

```python
def run(llm: FakeLLM, user: str) -> list[dict]:
    messages = [{"role": "system", "content": "你是电商客服 Agent"}, {"role": "user", "content": user}]
    while True:  # 今天先不设上限，明天补上步数、预算和超时
        reply = llm.chat(messages, SCHEMAS)
        messages.append(reply)  # 先追加 assistant 消息，再追加对应的 tool 消息，顺序不能反
        if not reply["tool_calls"]:
            return messages
        for call in reply["tool_calls"]:  # 一轮可能有多个调用（并行工具调用）
            fn = TOOLS[call["function"]["name"]]
            result = fn(**json.loads(call["function"]["arguments"]))
            messages.append({"role": "tool", "tool_call_id": call["id"],  # 用 id 对上是哪一次调用
                             "content": json.dumps(result, ensure_ascii=False)})
```

#### 第 6 段 · 原文件第 38～48 行

```python
llm = FakeLLM([
    {"tool_calls": [tc(1, "get_order", order_id="A1001")]},
    {"tool_calls": [tc(2, "track", carrier="顺丰", order_id="A1001"), tc(3, "get_order", order_id="A1002")]},
    {"content": "A1001 已到武汉转运中心，预计明天送达；A1002 也已发货。"},
])
history = run(llm, "我的 A1001 和 A1002 到哪了？")
for m in history:
    calls = [f'{c["function"]["name"]}#{c["id"]}' for c in m.get("tool_calls") or []]
    body = m.get("content") if not calls else "调用 " + ", ".join(calls)
    print(f'{m["role"]:9} {m.get("tool_call_id", ""):7} {body}')
print("模型调用次数:", len(llm.seen), "| 每次输入的消息条数:", llm.seen)
```

### 参考输出（你的程序最后应该打印出这些）

```text
system            你是电商客服 Agent
user              我的 A1001 和 A1002 到哪了？
assistant         调用 get_order#call_1
tool      call_1  {"order_id": "A1001", "status": "已发货", "carrier": "顺丰"}
assistant         调用 track#call_2, get_order#call_3
tool      call_2  {"location": "武汉转运中心", "eta": "明天"}
tool      call_3  {"order_id": "A1002", "status": "已发货", "carrier": "顺丰"}
assistant         A1001 已到武汉转运中心，预计明天送达；A1002 也已发货。
模型调用次数: 3 | 每次输入的消息条数: [2, 4, 7]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print(llm.seen)
```

- A. [2, 3, 4]
- B. [2, 4, 7]
- C. [2, 4, 6]

<details><summary>答案与解析</summary>

**正确答案：B**。第 2 次调用前多了 assistant + 1 条 tool；第 3 次前又多了 assistant + 2 条 tool（并行调用），所以是 2、4、7。

</details>

### 2. 先作答

assistant 消息里有 2 个 tool_calls，其中一个工具执行抛异常了，正确做法？

- A. 只回填成功的那条 tool 消息
- B. 两条都回填，失败的那条 content 写错误信息
- C. 整个 run 直接报错退出

<details><summary>答案与解析</summary>

**正确答案：B**。每个 tool_call id 都必须有对应的 tool 消息，否则真实 API 会报 400；错误信息本身也是模型修正的依据。

</details>

### 3. 先作答

call["function"]["arguments"] 的类型是？

- A. dict
- B. str（JSON 字符串）
- C. list

<details><summary>答案与解析</summary>

**正确答案：B**。arguments 是模型生成的 JSON 字符串，要 json.loads，而且可能不合法，要做容错。

</details>

### 4. 先作答

为什么 Agent 跑 10 步的 token 消耗远大于"单步消耗 × 10"？

- A. 模型每步都变慢
- B. API 无状态，每步都要重发前面全部历史
- C. 工具结果会被重复执行

<details><summary>答案与解析</summary>

**正确答案：B**。第 n 步要发前 n-1 步的所有消息，总量近似平方增长，所以要做预算和裁剪。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 最小 Agent Loop 怎么写？</summary>

调模型 → 追加 assistant 消息 → 有 tool_calls 就执行并按 tool_call_id 回填 tool 消息 → 再调模型；没有 tool_calls 时返回回答。

</details>

<details><summary>2. 回填工具结果有哪几条硬规则？</summary>

assistant 消息在前；每个 tool_call id 都有一条 tool 消息（失败也要回）；content 是字符串；arguments 要解析且可能不合法。

</details>

## 动手任务

运行今天的代码，然后：① 把工具改成 `async def`，同一轮的多个 tool_calls 用 `asyncio.gather` 并发执行，回填顺序保持和 tool_calls 一致；② 给每条 tool 消息额外记一个 `step` 序号，最后打印成一张"第几步 / 调了什么 / 结果"的表；③ 回答：如果 track 依赖 get_order 的结果，模型还会把它们放在同一轮吗？交付：代码、输出和一句话回答。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天不用框架手写了一个最小 Agent Loop（粘贴代码）。请你扮演面试官做一道"手撕 Agent 主循环"：先让我口述主循环的每一步，再追问消息顺序、tool_call_id、并行调用、token 增长这 4 个点。我说错时只告诉我哪里错、为什么，不要直接给出正确代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 115 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day114](../Day114/README.md) ｜ [总目录](../INDEX.md) ｜ [Day116 →](../Day116/README.md)
