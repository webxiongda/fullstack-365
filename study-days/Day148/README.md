# Day 148 · 短期记忆：会话状态

> 第 22 周 · Agent Memory ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-10（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能写一个按会话隔离的短期记忆：token 预算内从新往旧装消息、tool 调用和结果成对保留、挤出去的消息滚动成摘要

**为什么值得学**：上下文窗口有限又按 token 收费，Agent 一跑几十轮工具调用就会撑爆；短期记忆管理是所有 Agent 的基本功，YokeAgent 每个 run 都要用

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Agent 的短期记忆怎么管理？
2. trim_messages 和 RemoveMessage 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 短期记忆 | 只在当前会话（thread）里有效的记忆：最近的消息、工具结果、当前任务的中间状态 |
| 上下文窗口 | 模型一次能读的 token 上限，超了直接报错，接近上限时效果也会变差 |
| 消息裁剪 trim | 只把最近、最重要的一部分消息发给模型 |
| 滚动摘要 | 被挤出窗口的旧消息压缩成一段摘要，放在 system 消息里，信息不至于完全丢掉 |
| tool 消息配对 | assistant 的 tool_calls 和对应的 tool 结果必须一起出现，拆开会被模型 API 拒绝 |
| thread 级状态 | LangGraph 里短期记忆就是 thread 的 State + Checkpoint，换个 thread_id 就是新会话 |

**结论**：短期记忆 = **按会话隔离**的消息列表 + **预算内的裁剪** + **被裁掉部分的摘要**。发给模型的永远是"system + 摘要 + 最近能装下的消息"，而且 tool 调用和结果要成对进出。第 15 周你在普通对话里学过裁剪和摘要，今天把它放进 Agent：Agent 的消息里工具结果占大头，配对和预算更关键。

**1. 今天代码的装载规则**

1. 预算 60 个"token"（假 tokenizer：一个字符算 1 个）。system 提示永远保留，先扣掉它的长度。
2. 从**最新**一条往前装，装不下就停。这样保证最近的上下文一定在。
3. 遇到 tool 消息，把它前面的 assistant(tool_call) 拉进同一组，**要么一起装、要么一起丢**。
4. 没装进去的旧消息交给假模型压缩成摘要，并从窗口里真正移除，摘要作为第二条 system 消息放在最前面。

输出里"我叫熊，在做 YokeAgent 平台"被挤出窗口，摘要里留下了"我叫熊，在做"；tool 调用和"晴 3 度"成对保留。s2 是另一个会话，完全看不到 s1 的内容。

**2. 四种策略怎么选**

| 策略 | 做法 | 优点 | 缺点 |
| --- | --- | --- | --- |
| 滑动窗口 | 只留最近 N 条 | 最简单 | 一条工具结果可能就几千 token，条数控制不住成本 |
| token 预算 | 从新往旧装到预算为止 | 成本可控 | 早期的关键信息（用户名字、任务目标）会丢 |
| 摘要 | 旧消息压缩成摘要 | 保留要点 | 多一次模型调用，摘要可能丢细节或产生幻觉 |
| 混合（推荐） | 预算 + 滚动摘要 + 任务目标固定在 system | 兼顾成本和连贯 | 实现复杂一点 |

**3. 在 LangGraph 里怎么做（参考，以 1.3.2 为准）**

```
from langchain_core.messages import RemoveMessage, trim_messages
from langgraph.graph import MessagesState     # 自带 messages 字段和 add_messages reducer

def call_model(state: MessagesState) -> dict:
    # 只影响"这一次发给模型的内容"，State 里的消息不变
    window = trim_messages(state["messages"], max_tokens=4000, token_counter="approximate",
                           strategy="last", include_system=True, start_on="human")
    return {"messages": [llm.invoke(window)]}

def summarize(state: MessagesState) -> dict:
    # 真正删除旧消息：返回 RemoveMessage，add_messages 会按 id 把它们删掉
    old = state["messages"][:-6]
    return {"summary": make_summary(old), "messages": [RemoveMessage(id=m.id) for m in old]}
```

短期记忆就是 thread 的 State，配上第 141 天的 checkpointer 就自动持久化了，进程重启后会话还在。

**4. 坑**

- **tool 配对被拆开**：只保留了 tool 结果，丢了发起它的 assistant 消息，OpenAI 兼容接口会直接返回 400。今天代码按组处理就是为了这个。
- **摘要也占预算**：摘要越滚越长，最后自己撑爆窗口。摘要要有长度上限，超过就再压缩一次。（今天代码为了简短没有把摘要长度算进本轮预算，项目里要算。）
- **裁剪和删除混为一谈**：trim 只影响这次请求，State 不变；RemoveMessage 才是真删。审计要求保留完整对话时，只 trim 不删，完整记录另存一份。
- **大工具结果**：一次检索返回 2 万字，裁剪前先按第 18 周学的"工具结果裁剪"截断。
- **任务目标被挤掉**：长任务做到后面忘了最初要干什么。把任务目标固定放在 system 消息里，不参与裁剪。

**前端类比**：像长列表的虚拟滚动，只渲染可视区域附近的几十行（窗口），上面滚走的部分用一个"已折叠 300 条"的占位（摘要）；不同会话就像不同的路由页面，各自一份 state。

**在 YokeAgent 里**：每个 run 是一个 thread，消息存在 Checkpoint 里；调用模型前按模型的上下文上限预留 30% 给输出，剩下的按"system + 任务目标 + 摘要 + 最近消息"装载。

**面试这样答：**短期记忆就是当前会话的上下文，在 LangGraph 里是 thread 级的 State 加 Checkpoint。上下文有限，我用 token 预算从新往旧装消息，system 和任务目标固定保留，被挤出去的旧消息滚动成摘要放在 system 里。Agent 场景要特别注意 tool_calls 和 tool 结果成对保留，否则接口直接报错；摘要本身也要限长；trim 只影响这次请求，真正删除用 RemoveMessage，需要审计时完整对话另存。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day148_session_memory.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 148        # 打开这一天
node study-days/day.js 148 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day148_session_memory.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `def count_tokens()` |
| 9 | `def fake_summarize()` |
| 16 | `class Session` |
| 22 | `class SessionMemory` |
| 23 | `def __init__()` |
| 27 | `def append()` |
| 30 | `def context()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 短期记忆：按 session 隔离的消息列表 + token 预算裁剪 + 被裁掉的部分滚动成摘要
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 5～6 行

```python
def count_tokens(text: str) -> int:
    return len(text)  # 假 tokenizer：一个字符算 1 个 token，真实项目用 tiktoken
```

#### 第 3 段 · 原文件第 9～12 行

```python
def fake_summarize(old_summary: str, msgs: list[dict]) -> str:
    # 假模型：只保留每条用户消息的前 6 个字，模拟"压缩"
    facts = [m["content"][:6] for m in msgs if m["role"] == "user"]
    return "；".join(filter(None, [old_summary, *facts]))
```

#### 第 4 段 · 原文件第 15～19 行

```python
@dataclass
class Session:
    system: str
    messages: list[dict] = field(default_factory=list)
    summary: str = ""
```

#### 第 5 段 · 原文件第 22～25 行

```python
class SessionMemory:
    def __init__(self, budget: int) -> None:
        self.budget = budget
        self.sessions: dict[str, Session] = {}
```

#### 第 6 段 · 原文件第 27～28 行

```python
    def append(self, sid: str, msg: dict) -> None:
        self.sessions.setdefault(sid, Session(system="你是 YokeAgent 助手")).messages.append(msg)
```

#### 第 7 段 · 原文件第 30～45 行

```python
    def context(self, sid: str) -> list[dict]:
        s = self.sessions[sid]
        # 从最新往前装，装不下就停；tool 结果必须和发起它的 assistant 消息一起保留或一起丢
        kept: list[dict] = []
        used = count_tokens(s.system) + count_tokens(s.summary)
        i = len(s.messages) - 1
        while i >= 0:
            group = [s.messages[i]]
            if s.messages[i]["role"] == "tool":
                i -= 1
                group.insert(0, s.messages[i])  # 把 assistant(tool_calls) 拉进同一组
            cost = sum(count_tokens(m["content"]) for m in group)
            if used + cost > self.budget:
                break
            kept = group + kept
            used += cost
```

#### 第 8 段 · 原文件第 46～54 行

```python
            i -= 1
        evicted = s.messages[: i + 1]
        if evicted:  # 被挤出去的消息并进摘要，原文从窗口里移除
            s.summary = fake_summarize(s.summary, evicted)
            s.messages = s.messages[i + 1 :]
        head = [{"role": "system", "content": s.system}]
        if s.summary:
            head.append({"role": "system", "content": f"之前对话摘要：{s.summary}"})
        return head + kept
```

#### 第 9 段 · 原文件第 57～64 行

```python
mem = SessionMemory(budget=60)
mem.append("s1", {"role": "user", "content": "我叫熊，在做 YokeAgent 平台"})
mem.append("s1", {"role": "assistant", "content": "好的，记住了"})
mem.append("s1", {"role": "user", "content": "查一下北京天气"})
mem.append("s1", {"role": "assistant", "content": "[tool_call get_weather]"})
mem.append("s1", {"role": "tool", "content": "晴 3 度"})
mem.append("s1", {"role": "user", "content": "那明天呢"})
mem.append("s2", {"role": "user", "content": "另一个会话"})
```

#### 第 10 段 · 原文件第 66～69 行

```python
for m in mem.context("s1"):
    print(f"{m['role']:>9} | {m['content']}")
print("s1 窗口剩余消息数:", len(mem.sessions["s1"].messages))
print("s2 看不到 s1:", [m["content"] for m in mem.context("s2")])
```

### 参考输出（你的程序最后应该打印出这些）

```text
   system | 你是 YokeAgent 助手
   system | 之前对话摘要：我叫熊，在做
assistant | 好的，记住了
     user | 查一下北京天气
assistant | [tool_call get_weather]
     tool | 晴 3 度
     user | 那明天呢
s1 窗口剩余消息数: 5
s2 看不到 s1: ['你是 YokeAgent 助手', '另一个会话']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print("s1 窗口剩余消息数:", len(mem.sessions["s1"].messages))
```

- A. 6
- B. 5
- C. 4

<details><summary>答案与解析</summary>

**正确答案：B**。6 条里最早的"我叫熊……"装不下被并进摘要并移除，剩 5 条。

</details>

### 2. 先作答

裁剪时只保留了 tool 消息"晴 3 度"，丢掉了它前面的 assistant(tool_calls) 消息，发给 OpenAI 兼容接口会怎样？

- A. 正常回答
- B. 接口报错，tool 消息找不到对应的 tool_call
- C. 模型自动补全 tool_call

<details><summary>答案与解析</summary>

**正确答案：B**。tool 消息必须紧跟发起它的 assistant tool_calls，配对被拆开接口会返回 400。

</details>

### 3. 先作答

LangGraph 里调用 trim_messages(state["messages"], ...) 之后，State 里的消息会变少吗？

- A. 会，trim 会删除旧消息
- B. 不会，trim 只返回一个新列表用于这次请求，删除要返回 RemoveMessage
- C. 会，但重启后恢复

<details><summary>答案与解析</summary>

**正确答案：B**。trim 是纯函数；真正从 State 删除需要返回 RemoveMessage，由 add_messages reducer 处理。

</details>

### 4. 先作答

只用"保留最近 10 条消息"做短期记忆，在 Agent 场景里最大的问题是？

- A. 条数控制不住 token，一条工具结果就可能几千 token
- B. 模型不认识 10 条以上的消息
- C. Python 列表最多存 10 条

<details><summary>答案与解析</summary>

**正确答案：A**。工具结果长短差别很大，按条数控制不住成本和窗口，要按 token 预算。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 的短期记忆怎么管理？</summary>

按会话隔离；token 预算内从新往旧装消息，system 和任务目标固定保留；挤出去的消息滚动成摘要；tool 调用和结果成对保留。

</details>

<details><summary>2. trim_messages 和 RemoveMessage 的区别？</summary>

trim_messages 只决定这次发给模型的内容，不改 State；RemoveMessage 由 add_messages reducer 按 id 真正删除消息。

</details>

## 动手任务

在今天代码基础上：① 把摘要的长度也算进预算（先估算摘要长度再装消息），预算改成 50 再跑一遍，看看哪条消息被挤掉；② 给摘要加上限 20 个字，超过时只保留最后 20 个字，打印两轮压缩后的摘要；③ 加一个 `pin(sid, text)` 方法，固定的"任务目标"永远放在 system 后面、不参与裁剪。交付：代码 + 输出截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天写了一个 Agent 的短期记忆：按会话隔离、token 预算裁剪、tool 消息成对保留、滚动摘要（代码在下面）。请你当面试官，给我 3 个刁钻场景（例如"一条工具结果就超过预算""摘要里出现了幻觉""用户在第 50 轮问第 1 轮说过的话"），每次只给一个，让我说怎么处理，再追问我方案的代价，不要直接给出答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 148 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day147](../Day147/README.md) ｜ [总目录](../INDEX.md) ｜ [Day149 →](../Day149/README.md)
