# Day 163 · StateGraph：State、Node 与 Edge

> 第 24 周 · LangGraph 可控工作流 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-01（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 StateGraph 定义 State、Node、Edge，理解"节点只返回要改的字段"的更新规则，会用 invoke / stream 运行，知道输入输出 Schema 和 compile 检查

**为什么值得学**：StateGraph 是 LangGraph 一切功能的基础，状态怎么更新答不清，后面的 reducer、checkpoint 都会乱；YokeAgent 的 RunState 就是用它定义的

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：python，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `uv --version`，没有就 `brew install uv`
- 第三方库由 `check` 按固定版本自动安装，不用手动 pip
- 在仓库根目录运行命令

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 163`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 163 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 163 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `ModuleNotFoundError` | 用 `uv run` 或课程的 `check` 运行；不要用系统 python3 |
| `IndentationError` | 统一 4 个空格，不要 Tab 和空格混用 |
| `SyntaxError: invalid character` | 检查中文引号、全角空格、全角冒号 |
| `AttributeError` | 先 `print(type(x))` 看对象类型，再核对库版本和 API |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 163 天：StateGraph：State、Node 与 Edge」，阶段目标：能用 StateGraph 定义 State、Node、Edge，理解"节点只返回要改的字段"的更新规则，会用 invoke / stream 运行，知道输入输出 Schema 和 compile 检查。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. LangGraph 节点怎么更新状态？
2. stream_mode 的 values 和 updates 有什么区别？
3. input_schema / output_schema 有什么用？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| State Schema | 用 TypedDict（或 dataclass、Pydantic 模型）声明状态有哪些字段 |
| 部分更新 | 节点返回一个 dict，只包含要改的字段，没返回的字段保持原值 |
| START / END | 两个特殊节点：图的入口和出口 |
| compile 编译 | 检查图的结构并生成可运行的对象，有 invoke、stream 等方法 |
| input_schema / output_schema | 限制调用方能传入哪些字段、能看到哪些字段 |
| stream_mode | 流式输出的粒度：values 完整状态、updates 增量、messages 模型 token 等 |

**结论**：写 LangGraph 就三步：定义 State，注册节点函数，用边把节点连起来，然后 `compile()`。关键规则只有一条：**节点读整份状态，返回要改的字段；框架负责把返回值合并回状态**。前端类比：Redux 的 reducer 返回新状态，而不是直接改 store；不同的是 LangGraph 的节点只返回变化的部分。

**1. 定义 State**

- 推荐 `TypedDict`：轻量，节点里按 dict 读写。也可以用 `dataclass` 或 Pydantic `BaseModel`，Pydantic 会在**输入时**做运行时校验（传错类型会抛 ValidationError），代价是慢一点。
- 字段要设计成"整个流程都需要共享的数据"，比如问题、意图、答案、步数。单个节点内部的临时变量不要放进来。

**2. 节点：读状态，返回更新**

```
def classify(s: State) -> dict:
    intent = "refund" if "退款" in s["question"] else "chat"
    return {"intent": intent, "steps": s.get("steps", 0) + 1}   # 只返回要改的字段
```

- 没写 reducer 的字段（明天讲 reducer），返回值**直接覆盖**旧值。
- **原地修改不生效**：`s["answer"] = "..."` 之后不 return，修改会丢失。今天代码的"原地修改"那一行，answer 仍然是"原值"。
- 返回 State 里没有的键，以 1.3.2 为准会被直接忽略、不报错，所以拼错字段名很难发现。用类型检查器（第 29 周的 pyright）或单测来防。
- 节点可以是 `async def`，配合 `ainvoke` / `astream` 使用，里面调用 httpx、MCP Client 都没问题。

**3. 边和编译**

- `add_edge(START, "classify")` 指定入口，`add_edge("answer", END)` 指定出口。纯线性的流程可以用 `add_sequence` 一次连好。
- `compile()` 会检查结构：边指向不存在的节点直接抛 `ValueError`（今天代码故意拼错了 clasify）。早报错比运行到一半报错好。
- 编译结果是一个 Runnable：`invoke` 跑完返回最终状态，`stream` 逐步产出，还有 `ainvoke`、`astream`、`batch`。

**4. stream_mode 选哪个**

| 模式 | 每次产出 | 用在哪 |
| --- | --- | --- |
| values | 每一步之后的完整状态 | 调试、看全貌 |
| updates | {节点名: 该节点返回的更新} | 推给前端显示进度（YokeAgent 的 SSE 事件） |
| messages | 节点里模型调用产生的 token | 打字机效果 |
| custom | 节点里自己写出的任意数据 | 自定义进度事件 |

1.3.2 的 StreamMode 还有 checkpoints、tasks、debug、tools，可以传列表同时订阅多种。

**5. 输入输出 Schema**

`StateGraph(State, input_schema=Input, output_schema=Output)`：内部状态有 4 个字段，调用方只需要传 question，只能拿到 answer。今天代码的"对外接口"一行只打印了 `{'answer': ...}`。这和后端接口区分请求模型、响应模型是一个道理（第 31 周的 AgentIn / AgentOut），内部字段不暴露给外部。

**6. 常见坑**

- 节点里原地改 list 再返回同一个对象，在并行或 checkpoint 场景下可能出现难排查的问题。保持第 27 周说的"不可变数据"习惯：返回新 list。
- 忘了 `compile()` 就调用 invoke：StateGraph 本身只是"图纸"，没有 invoke 方法。
- State 里放了不能序列化的对象（数据库连接、客户端实例）：下周加 checkpoint 时会失败。这类依赖放在节点外面，用闭包或 config 传入。

**面试这样答：**StateGraph 由三部分组成：State 用 TypedDict 声明整张图共享的字段；节点是普通函数，读整份状态，只返回要修改的字段；边决定执行顺序，START 和 END 是入口出口。compile 时检查结构，生成可以 invoke 和 stream 的对象。没有 reducer 的字段按覆盖处理，原地修改状态不会生效。对外可以用 input_schema 和 output_schema 隐藏内部字段；给前端推进度我用 stream_mode="updates"，每次拿到某个节点的增量更新。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day135_stategraph.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 163        # 打开这一天
node study-days/day.js 163 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 python day135_stategraph.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class State` |
| 14 | `class Input` |
| 18 | `class Output` |
| 22 | `def classify()` |
| 27 | `def answer()` |
| 32 | `def build()` |
| 52 | `def bad_node()` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# StateGraph 三件套：State（共享状态）、Node（函数，返回要改的字段）、Edge（下一步去哪），以 langgraph==1.3.2 为准
from typing import TypedDict
```

#### 第 2 段 · 原文件第 4 行

```python
from langgraph.graph import END, START, StateGraph
```

#### 第 3 段 · 原文件第 7～11 行

```python
class State(TypedDict):  # 整张图共享的一份状态，像一个全局 store
    question: str
    intent: str
    answer: str
    steps: int
```

#### 第 4 段 · 原文件第 14～15 行

```python
class Input(TypedDict):  # 调用方只需要传 question
    question: str
```

#### 第 5 段 · 原文件第 18～19 行

```python
class Output(TypedDict):  # 调用方只看到 answer
    answer: str
```

#### 第 6 段 · 原文件第 22～24 行

```python
def classify(s: State) -> dict:
    intent = "refund" if "退款" in s["question"] else "chat"
    return {"intent": intent, "steps": s.get("steps", 0) + 1}  # 只返回要改的字段，其余保持不变
```

#### 第 7 段 · 原文件第 27～29 行

```python
def answer(s: State) -> dict:
    text = "退款 7 天内原路返回" if s["intent"] == "refund" else "你好，我是 YokeAgent"
    return {"answer": text, "steps": s["steps"] + 1}
```

#### 第 8 段 · 原文件第 32～39 行

```python
def build(with_schema: bool = False) -> StateGraph:
    g = StateGraph(State, input_schema=Input, output_schema=Output) if with_schema else StateGraph(State)
    g.add_node("classify", classify)  # 节点 = 名字 + 普通函数
    g.add_node("answer", answer)
    g.add_edge(START, "classify")  # 边 = 固定的下一步
    g.add_edge("classify", "answer")
    g.add_edge("answer", END)
    return g
```

#### 第 9 段 · 原文件第 42～44 行

```python
app = build().compile()  # compile 时检查结构：节点是否存在、有没有走不到的点
print("完整状态:", app.invoke({"question": "我要退款"}))
print("对外接口:", build(with_schema=True).compile().invoke({"question": "在吗"}))
```

#### 第 10 段 · 原文件第 46～48 行

```python
print("逐步更新:")
for chunk in app.stream({"question": "我要退款"}, stream_mode="updates"):
    print("  ", chunk)
```

#### 第 11 段 · 原文件第 51～54 行

```python
# 坑 1：原地修改 state 不会生效，只有 return 的字段才会写回
def bad_node(s: State) -> dict:
    s["answer"] = "我是原地改的"
    return {"steps": 1}
```

#### 第 12 段 · 原文件第 57～61 行

```python
g = StateGraph(State)
g.add_node("bad", bad_node)
g.add_edge(START, "bad")
g.add_edge("bad", END)
print("原地修改:", g.compile().invoke({"question": "q", "answer": "原值"}))
```

#### 第 13 段 · 原文件第 63～70 行

```python
# 坑 2：边指向不存在的节点，compile 时就报错
g = StateGraph(State)
g.add_node("classify", classify)
g.add_edge(START, "clasify")  # 拼错
try:
    g.compile()
except ValueError as e:
    print("compile 报错:", e)
```

### 参考输出（你的程序最后应该打印出这些）

```text
完整状态: {'question': '我要退款', 'intent': 'refund', 'answer': '退款 7 天内原路返回', 'steps': 2}
对外接口: {'answer': '你好，我是 YokeAgent'}
逐步更新:
   {'classify': {'intent': 'refund', 'steps': 1}}
   {'answer': {'answer': '退款 7 天内原路返回', 'steps': 2}}
原地修改: {'question': 'q', 'answer': '原值', 'steps': 1}
compile 报错: Found edge ending at unknown node `clasify`
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码
for chunk in app.stream({"question": "我要退款"}, stream_mode="updates"):
    print(chunk)
# 第一行输出是？
```

- A. {'classify': {'intent': 'refund', 'steps': 1}}
- B. {'question': '我要退款', 'intent': 'refund', 'steps': 1}
- C. {'intent': 'refund'}

<details><summary>答案与解析</summary>

**正确答案：A**。updates 模式按 {节点名: 返回的更新} 产出，只含节点返回的字段。

</details>

### 2. 看代码，猜输出

```python
def bad_node(s):
    s["answer"] = "我是原地改的"
    return {"steps": 1}
# 初始 answer 是 "原值"，结束后 answer 是？
```

- A. 我是原地改的
- B. 原值
- C. KeyError

<details><summary>答案与解析</summary>

**正确答案：B**。只有 return 的字段会写回状态，原地修改被丢弃，输出是 {..., "answer": "原值", "steps": 1}。

</details>

### 3. 看代码，猜输出

```python
# StateGraph(State, input_schema=Input, output_schema=Output)
# Output 只有 answer 字段，invoke 返回？
```

- A. 完整的 4 个字段
- B. {'answer': '你好，我是 YokeAgent'}
- C. None

<details><summary>答案与解析</summary>

**正确答案：B**。output_schema 决定调用方能看到的字段，内部的 intent、steps 被隐藏。

</details>

### 4. 看代码，猜输出

```python
g.add_edge(START, "clasify")   # 拼错了
g.compile()
```

- A. 正常编译，运行时才报错
- B. compile 时抛 ValueError: Found edge ending at unknown node
- C. 自动纠正成 classify

<details><summary>答案与解析</summary>

**正确答案：B**。compile 会检查边两端的节点是否存在，问题在启动时就暴露。

</details>

### 5. 先作答

节点返回了 {"anwser": "..."}（字段名拼错），在 langgraph 1.3.2 里会怎样？

- A. 抛 InvalidUpdateError
- B. 被忽略，不报错，answer 没有更新
- C. 自动新增一个 anwser 字段

<details><summary>答案与解析</summary>

**正确答案：B**。State 里不存在的键会被忽略，所以这类错误要靠类型检查和测试发现。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. LangGraph 节点怎么更新状态？</summary>

读整份状态，返回只包含要改字段的 dict；没有 reducer 的字段直接覆盖，原地修改不会生效。

</details>

<details><summary>2. stream_mode 的 values 和 updates 有什么区别？</summary>

values 每步给完整状态，适合调试；updates 只给 {节点名: 增量}，适合推给前端显示进度。

</details>

<details><summary>3. input_schema / output_schema 有什么用？</summary>

限制调用方能传入和看到的字段，内部状态不暴露，类似接口的请求模型和响应模型。

</details>

## 动手任务

用 StateGraph 写一个"问答前置检查"图：State 有 `question`、`lang`、`blocked`、`answer` 四个字段；节点 ① `detect_lang`：含中文就是 zh 否则 en；② `safety`：含"密码"就 blocked=True；③ `reply`：按 lang 和 blocked 生成回答。要求：用 input_schema 只接收 question、output_schema 只返回 answer；用 `stream_mode="updates"` 打印每一步；故意写一个原地修改的节点，验证它不生效。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学了 LangGraph 的 StateGraph（State、节点返回部分更新、边、compile、stream_mode、输入输出 Schema）。请你出 5 道"看代码说输出"的题，每题给一小段 StateGraph 代码，重点考：没返回的字段保持原值、原地修改不生效、拼错字段名被忽略、output_schema 过滤字段、updates 和 values 的区别。一次给一道，我答完你再告诉我对错和原因，不要一次给出所有答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 163 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day162](../Day162/README.md) ｜ [总目录](../INDEX.md) ｜ [Day164 →](../Day164/README.md)
