# Day 242 · 流式事件输出

> 第 35 周 · LangGraph 生产化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-19（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 stream_mode 组合同时拿到节点完成事件、自定义进度和模型 token，并知道怎么把它们转成 SSE 推给前端

**为什么值得学**：Agent 一跑几十秒，前端不能干等；"正在检索 2/3 → 逐字输出答案 → 工具结果"这种体验全靠流式事件，也是第 38 周 Agent 事件协议的基础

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
- `node study-days/day.js 242`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 242 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 242 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 242 天：流式事件输出」，阶段目标：能用 stream_mode 组合同时拿到节点完成事件、自定义进度和模型 token，并知道怎么把它们转成 SSE 推给前端。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. LangGraph 常用的 stream_mode 有哪些？
2. 怎么只把最终回答的 token 推给前端？
3. 流式推给前端要注意什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| stream_mode | 告诉 `stream()` 要哪类事件，可以传一个字符串，也可以传列表同时要多类 |
| updates | 每个节点跑完，吐出它返回的那部分状态更新 |
| values | 每一步结束，吐出完整的 State |
| messages | 节点里调用 LangChain 聊天模型时，逐个吐出 token 块和元数据 |
| custom | 节点里用 `get_stream_writer()` 自己写的任意事件，比如进度 |
| version="v2" | 1.x 新增的统一输出格式：每个事件是 `{"type", "ns", "data"}` 字典 |

**结论**：`app.stream(inputs, stream_mode=["updates", "custom", "messages"], version="v2")` 一次运行就能拿到三种事件：节点完成、自定义进度、模型 token。前端按 `type` 分别渲染：进度条、逐字答案、步骤列表。以 langgraph==1.3.2 为准，假模型用 langchain-core 自带的 `GenericFakeChatModel`。

**1. 全部 stream_mode（1.3.2 共 8 种）**

| 模式 | 吐什么 | 前端拿来做什么 |
| --- | --- | --- |
| updates | `{节点名: 更新}` | 步骤时间线："检索完成""生成完成" |
| values | 每步后的完整 State | 调试、状态面板（数据量大，生产少用） |
| messages | `(消息块, 元数据)` | 打字机效果逐字输出 |
| custom | 你写的任意数据 | 进度条、"正在调用 GitHub API"提示 |
| tasks / checkpoints / debug / tools | 任务开始结束、快照、调试信息、工具事件 | 执行回放、监控（第 37 周） |

**2. 今天代码的几个要点**

- **节点里用的是 `llm.invoke` 而不是 `llm.stream`**，messages 模式照样拿到了 7 个 token 块。LangGraph 通过回调拦截模型输出，所以节点代码不用为了流式改写。
- 元数据里的 `langgraph_node` 告诉你 token 来自哪个节点。图里有多个模型调用时（比如规划节点和回答节点），前端只展示回答节点的 token，规划节点的内部思考不往外推。
- custom 事件在 retrieve 节点**还没结束**时就到了，所以"检索 1/3"出现在 `updates retrieve 完成` 之前。
- 事件条数 `{'custom': 3, 'messages': 7, 'updates': 2}`：updates 是每个节点一条，messages 取决于模型切了多少块。

**3. v1 和 v2 两种格式**

```
# 默认 version="v1"：单个模式直接给 data，多个模式给 (模式, data) 元组
for mode, data in app.stream(x, stream_mode=["updates", "values"]): ...
# version="v2"：永远是字典，子图事件的 ns 也在里面，好写统一的分发逻辑
for part in app.stream(x, stream_mode=["updates", "custom"], version="v2"):
    part["type"], part["ns"], part["data"]
```

**4. 接到 FastAPI 的 SSE（参考，第 195 天学过 SSE 协议）**

```
async def event_gen(run_id: str, body: Ask):
    cfg = {"configurable": {"thread_id": run_id}}
    async for part in app.astream(body.model_dump(), cfg, stream_mode=["updates", "custom", "messages"], version="v2"):
        if part["type"] == "messages":
            chunk, meta = part["data"]
            if meta["langgraph_node"] != "generate":
                continue                       # 只推最终回答的 token
            data = {"delta": chunk.content}
        else:
            data = part["data"]
        yield f"event: {part['type']}\ndata: {json.dumps(data, ensure_ascii=False, default=str)}\n\n"

@router.post("/runs/{run_id}/stream")
async def stream(run_id: str, body: Ask):
    return StreamingResponse(event_gen(run_id, body), media_type="text/event-stream")
```

**5. 生产里的坑**

- **updates 里可能有大对象**：检索节点返回 20 篇文档全文，直接推给前端又慢又泄露内容。推之前做裁剪，只推标题和数量。
- **不要把工具原始参数和内部 prompt 推出去**：可能包含密钥、其他用户数据。
- **客户端断开**：用户关掉页面，服务端要感知断开并决定是取消任务还是转后台继续跑（有 Checkpoint 时可以转后台，用户回来再看结果）。
- **断线重连**：SSE 断了重连会丢事件，需要事件编号和补发，第 38 周专门讲。
- 老教程里的 `astream_events` 也能用，但事件种类多、过滤麻烦，新项目优先用 stream_mode 组合。

**前端类比**：stream_mode 像订阅不同的 EventSource 事件名，`addEventListener("custom")` 和 `addEventListener("messages")` 分别处理；messages 的 token 拼接就是你写过的打字机效果。

**在 YokeAgent 里**：执行页左边是步骤时间线（updates），中间是逐字回答（messages，只取 generate 节点），顶部是进度条（custom）；所有事件统一转成 `event: 类型` + `data: JSON` 的 SSE 帧。

**面试这样答：**LangGraph 的 stream 支持多种 stream_mode 组合：updates 给每个节点的增量更新，messages 拦截节点里的模型调用逐 token 输出，custom 让节点通过 get_stream_writer 写进度，values 给完整状态。我在 YokeAgent 里同时订阅 updates、custom、messages，用 v2 格式统一按 type 分发，转成 SSE 推给前端：时间线、进度条和打字机效果分开渲染。messages 用元数据里的节点名过滤，只推最终回答；推之前裁剪大对象、过滤敏感参数，断线重连靠事件编号补发。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day144_stream_events.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 242        # 打开这一天
node study-days/day.js 242 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 --with langgraph-checkpoint-sqlite==3.2.0 --with langchain-core==1.9.4 python day144_stream_events.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `class State` |
| 20 | `def retrieve()` |
| 29 | `def generate()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 流式事件：同一次运行同时拿 updates（节点完成）、custom（进度）、messages（模型 token）
import json
from typing import TypedDict
```

#### 第 2 段 · 原文件第 5～8 行

```python
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage
from langgraph.config import get_stream_writer
from langgraph.graph import END, START, StateGraph
```

#### 第 3 段 · 原文件第 10～11 行

```python
# 假模型：固定回复，stream 时按空格切成多个 token 块
llm = GenericFakeChatModel(messages=iter([AIMessage(content="断点 续跑 靠 Checkpoint")]))
```

#### 第 4 段 · 原文件第 14～17 行

```python
class State(TypedDict):
    question: str
    docs: list[str]
    answer: str
```

#### 第 5 段 · 原文件第 20～26 行

```python
def retrieve(state: State) -> dict:
    writer = get_stream_writer()  # 自定义事件通道，前端可以画进度条
    docs = []
    for i in range(1, 4):
        docs.append(f"doc{i}")
        writer({"progress": f"检索 {i}/3"})
    return {"docs": docs}
```

#### 第 6 段 · 原文件第 29～31 行

```python
def generate(state: State) -> dict:
    msg = llm.invoke(f"根据 {state['docs']} 回答 {state['question']}")
    return {"answer": msg.content}
```

#### 第 7 段 · 原文件第 34～40 行

```python
g = StateGraph(State)
g.add_node("retrieve", retrieve)
g.add_node("generate", generate)
g.add_edge(START, "retrieve")
g.add_edge("retrieve", "generate")
g.add_edge("generate", END)
app = g.compile()
```

#### 第 8 段 · 原文件第 42～56 行

```python
tokens: list[str] = []
counts: dict[str, int] = {}
for part in app.stream({"question": "怎么续跑", "docs": [], "answer": ""},
                       stream_mode=["updates", "custom", "messages"], version="v2"):
    kind, data = part["type"], part["data"]
    counts[kind] = counts.get(kind, 0) + 1
    if kind == "custom":
        print("[custom ]", data["progress"])
    elif kind == "messages":
        chunk, meta = data  # (消息块, 元数据)
        tokens.append(chunk.content)
        print("[token  ]", repr(chunk.content), "来自节点", meta["langgraph_node"])
    elif kind == "updates":
        node, update = next(iter(data.items()))
        print("[updates]", node, "完成 ->", update)
```

#### 第 9 段 · 原文件第 58～61 行

```python
print("前端拼出来的答案:", "".join(tokens))
print("各类事件条数:", dict(sorted(counts.items())))
# 转成 SSE 推给前端：event 用 type，data 用 JSON
print("SSE 示例:", repr(f"event: updates\ndata: {json.dumps({'answer': '...'})}\n\n"))
```

### 参考输出（你的程序最后应该打印出这些）

```text
[custom ] 检索 1/3
[custom ] 检索 2/3
[custom ] 检索 3/3
[updates] retrieve 完成 -> {'docs': ['doc1', 'doc2', 'doc3']}
[token  ] '断点' 来自节点 generate
[token  ] ' ' 来自节点 generate
[token  ] '续跑' 来自节点 generate
[token  ] ' ' 来自节点 generate
[token  ] '靠' 来自节点 generate
[token  ] ' ' 来自节点 generate
[token  ] 'Checkpoint' 来自节点 generate
[updates] generate 完成 -> {'answer': '断点 续跑 靠 Checkpoint'}
前端拼出来的答案: 断点 续跑 靠 Checkpoint
各类事件条数: {'custom': 3, 'messages': 7, 'updates': 2}
SSE 示例: 'event: updates\ndata: {"answer": "..."}\n\n'
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print("各类事件条数:", dict(sorted(counts.items())))
```

- A. {'custom': 3, 'messages': 7, 'updates': 2}
- B. {'custom': 3, 'messages': 1, 'updates': 2}
- C. {'custom': 1, 'messages': 7, 'updates': 3}

<details><summary>答案与解析</summary>

**正确答案：A**。retrieve 写了 3 次进度；假模型把"断点 续跑 靠 Checkpoint"按空格切成 7 块；两个节点各一条 updates。

</details>

### 2. 先作答

generate 节点里写的是 llm.invoke(...)，不是 llm.stream(...)。stream_mode 包含 "messages" 时能拿到逐 token 事件吗？

- A. 不能，必须改成 llm.stream
- B. 能，LangGraph 通过回调拦截模型输出
- C. 只能拿到最后一整条消息

<details><summary>答案与解析</summary>

**正确答案：B**。今天代码的输出证明了这一点：invoke 也产生了 7 个 token 事件。

</details>

### 3. 先作答

为什么输出里 "[custom ] 检索 1/3" 出现在 "[updates] retrieve 完成" 之前？

- A. custom 事件在节点执行过程中实时发出，updates 要等节点返回
- B. 事件是随机顺序
- C. custom 优先级更高，会插队

<details><summary>答案与解析</summary>

**正确答案：A**。writer() 调用时事件就发出去了，节点 return 之后才有 updates。

</details>

### 4. 先作答

stream_mode=["updates", "values"]，不写 version（默认 v1），每个事件是什么形状？

- A. {"type": ..., "data": ...} 字典
- B. (模式名, 数据) 元组
- C. 只有数据，分不清来自哪种模式

<details><summary>答案与解析</summary>

**正确答案：B**。v1 下多模式返回 (mode, data) 元组；v2 统一返回带 type / ns / data 的字典。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. LangGraph 常用的 stream_mode 有哪些？</summary>

updates（节点增量）、values（完整状态）、messages（模型 token）、custom（get_stream_writer 自定义事件），还有 tasks、checkpoints、debug、tools。

</details>

<details><summary>2. 怎么只把最终回答的 token 推给前端？</summary>

用 messages 模式，读元数据里的 langgraph_node，只转发回答节点的 token，规划等内部节点的输出不推。

</details>

<details><summary>3. 流式推给前端要注意什么？</summary>

裁剪大对象、过滤密钥和内部 prompt、处理客户端断开（取消或转后台）、事件编号支持断线补发。

</details>

## 动手任务

在今天代码基础上：① 加一个 `plan` 节点也调用假模型（另一个 `GenericFakeChatModel`），然后在循环里用 `langgraph_node` 过滤，只打印 generate 节点的 token；② 把每个事件转换成 SSE 帧字符串（`event: 类型` + `data: JSON` + 空行）收集进列表，打印前 3 帧；③ 写一句话说明 updates 和 values 的区别，并打印 values 模式下最后一个事件。交付：代码 + 输出截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 LangGraph 的流式事件：updates、custom、messages 组合订阅，用 v2 格式分发（代码在下面）。请你扮演前端 + 后端都懂的面试官，问我：怎么设计给前端的事件协议、怎么只推最终回答、用户刷新页面后怎么接上之前的进度。一次只问一个问题，听完我的回答再追问细节，不要直接告诉我答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 242 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day241](../Day241/README.md) ｜ [总目录](../INDEX.md) ｜ [Day243 →](../Day243/README.md)
