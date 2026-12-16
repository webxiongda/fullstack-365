# Day 261 · Agent 事件协议设计

> 第 38 周 · 实时通信与 Generative UI ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-09-07（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计一套 Agent 执行事件协议：统一信封（版本、run_id、seq、step_id、type）+ 按 type 区分的载荷，用 Pydantic 判别联合校验，并说清版本兼容和序号的规则

**为什么值得学**：事件协议是 Agent 后端和前端之间的"合同"，面试官会追问"字段怎么设计、加新类型老前端会不会崩、怎么知道丢了事件"；M38 的断线补发、可视化、审批都建立在它上面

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
- `node study-days/day.js 261`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 261 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 261 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 261 天：Agent 事件协议设计」，阶段目标：能设计一套 Agent 执行事件协议：统一信封（版本、run_id、seq、step_id、type）+ 按 type 区分的载荷，用 Pydantic 判别联合校验，并说清版本兼容和序号的规则。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Agent 事件信封里有哪些字段，各自干什么？
2. 事件协议的兼容规则？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 事件信封（Envelope） | 每条事件都有的公共字段：版本、run_id、seq、step_id、type，像快递单的统一面单 |
| 判别联合（Discriminated Union） | 用一个字段（这里是 type）决定剩下的字段长什么样。TS 里的 `type A = {type:"x"} \| {type:"y"}` 就是它 |
| seq | 同一个 Run 内严格递增的序号，由服务端写入事件日志时分配，用来排序、去重、发现丢失 |
| 增量事件（delta） | 只发"新增的那一点"，比如 LLM 新吐出的两个字，前端自己拼 |
| 向前兼容 | 老版本前端遇到新版本服务端多出来的类型或字段，能跳过而不是崩溃 |
| TypeAdapter | Pydantic 2 里给"不是 BaseModel 的类型"（比如联合类型）做校验和生成 JSON Schema 的工具 |

**结论**：事件协议 = **统一信封 + 按 type 区分的载荷**。信封里最关键的是 **seq**：前端靠它排序、去重、发现丢失，断线时靠它续传。协议要能**加类型、加字段而不升版本**，老前端遇到不认识的类型就跳过；只有删字段、改字段含义才升 `v`。

**1. YokeAgent 的事件清单**

| type | 什么时候发 | 关键载荷 |
| --- | --- | --- |
| run.started | Run 开始 | task、agent 名称 |
| step.started / step.finished | 一个步骤（一次思考或一次工具调用）开始 / 结束 | step_id、name；finished 带 status 和完整输出摘要 |
| llm.delta | 模型每吐出一段文字 | text（只有增量） |
| tool.called / tool.result | 调用工具 / 工具返回 | tool、args；result 太大时只发摘要 + 详情链接 |
| approval.requested / approval.resolved | 需要人工审批 / 审批完成 | approval_id、risk、action；resolved 带结果和审批人 |
| run.finished | Run 结束 | status：succeeded / failed / cancelled，失败带错误码 |

**2. 设计规则**

- **seq 由服务端分配，不用时间戳**：时间戳会重复、多台机器时钟不一致，没法判断"中间有没有漏"。seq 是写入事件日志（数据库表或 Redis Stream）时生成的，`(run_id, seq)` 唯一。
- **增量 + 定期完整值**：`llm.delta` 只发增量，省带宽；但 `step.finished` 里再带一次完整输出。这样前端就算漏了几个 delta，步骤结束时也能纠正。前端类比：WebSocket 协同里的 op + 定期快照。
- **type 用"名词.动词"**：`tool.called`、`approval.resolved`，按前缀就能分组订阅、分组展示。
- **step_id 建立层级**：delta、tool 事件都挂在某个 step 下，前端才能把它们放进同一个可展开的卡片里。多 Agent 时再加 `agent_id`、`parent_step_id`。
- **大载荷不进事件**：工具返回 2MB 的 JSON 时，事件里只放摘要和 `/runs/r1/steps/s2/output` 链接，用户点开再拉。
- **脱敏**：事件会被存储、回放、推给多个页面，密钥、手机号在服务端出口就要打码。

**3. 服务端：Pydantic 判别联合（以 pydantic 2.14.4 为准）**

今天的代码用 `Annotated[Union[...], Field(discriminator="type")]` 定义事件，`TypeAdapter(Event).validate_json(raw)` 按 type 直接选中对应的模型校验，报错信息也会精确到 `('approval.requested', 'risk')`。`adapter.json_schema()` 能导出 JSON Schema，再用 `json-schema-to-typescript` 生成前端类型，前后端共用一个定义。**服务端出口必须校验**，别让一条坏事件推到所有前端。

**4. 前端：TS 类型（参考）**

```
type Envelope = { v: 1; run_id: string; seq: number; step_id?: string }
type AgentEvent = Envelope & (
  | { type: 'run.started'; task: string }
  | { type: 'llm.delta'; text: string }
  | { type: 'tool.called'; tool: string; args: Record<string, unknown> }
  | { type: 'approval.requested'; approval_id: string; risk: 'low' | 'high' }
  | { type: 'run.finished'; status: 'succeeded' | 'failed' | 'cancelled' }
)
// switch (ev.type) 里 TS 会自动收窄类型，default 分支什么都不做 = 跳过未知类型
```

**5. 读懂今天的输出**

- `seq=5 跳过未知类型 step.usage`：服务端新版本加了类型，老前端跳过，不崩。所以前端判断要先看 type 在不在已知列表里，**别对未知类型抛异常**。
- `序号跳跃 5 -> 7`：seq=6 丢了。前端发现后应该带 `Last-Event-ID=5` 重连补发（第 262 天）。
- `seq=8 校验失败 ... literal_error`：risk 传了 `urgent`，不在允许值里。这是服务端的 bug，前端跳过这条并上报监控。

**面试这样答：**我的事件协议分两层：统一信封有版本号、run_id、seq、step_id 和 type，载荷按 type 区分，服务端用 Pydantic 判别联合在出口校验，再导出 JSON Schema 生成前端 TS 类型。seq 是写事件日志时分配的、同一个 Run 内严格递增，前端用它排序、去重、发现丢失，断线时用它续传。兼容规则是加类型、加字段不升版本，前端跳过未知类型；删字段、改含义才升版本。LLM 输出发增量，步骤结束时再带一次完整值，漏了 delta 也能纠正。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day219_event_protocol.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 261        # 打开这一天
node study-days/day.js 261 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with pydantic==2.14.4 python day219_event_protocol.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class Base` |
| 13 | `class RunStarted` |
| 17 | `class StepStarted` |
| 21 | `class LlmDelta` |
| 25 | `class ToolCalled` |
| 30 | `class ApprovalRequested` |
| 35 | `class RunFinished` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Agent 事件协议：统一信封 + 按 type 区分的 payload（Pydantic 判别联合），校验、序号检查、未知类型兼容
import json
from typing import Annotated, Literal, Union
```

#### 第 2 段 · 原文件第 5 行

```python
from pydantic import BaseModel, Field, TypeAdapter, ValidationError
```

#### 第 3 段 · 原文件第 7～11 行

```python
class Base(BaseModel):
    v: Literal[1] = 1            # 协议版本，破坏性变更才升级
    run_id: str
    seq: int = Field(ge=1)       # 同一个 Run 内严格递增，断线补发靠它
    step_id: str | None = None
```

#### 第 4 段 · 原文件第 13～15 行

```python
class RunStarted(Base):
    type: Literal["run.started"]
    task: str
```

#### 第 5 段 · 原文件第 17～19 行

```python
class StepStarted(Base):
    type: Literal["step.started"]
    name: str
```

#### 第 6 段 · 原文件第 21～23 行

```python
class LlmDelta(Base):
    type: Literal["llm.delta"]
    text: str                    # 只发增量，前端自己拼
```

#### 第 7 段 · 原文件第 25～28 行

```python
class ToolCalled(Base):
    type: Literal["tool.called"]
    tool: str
    args: dict
```

#### 第 8 段 · 原文件第 30～33 行

```python
class ApprovalRequested(Base):
    type: Literal["approval.requested"]
    approval_id: str
    risk: Literal["low", "high"]
```

#### 第 9 段 · 原文件第 35～37 行

```python
class RunFinished(Base):
    type: Literal["run.finished"]
    status: Literal["succeeded", "failed", "cancelled"]
```

#### 第 10 段 · 原文件第 39～42 行

```python
Event = Annotated[Union[RunStarted, StepStarted, LlmDelta, ToolCalled, ApprovalRequested, RunFinished],
                  Field(discriminator="type")]
adapter = TypeAdapter(Event)
KNOWN = {"run.started", "step.started", "llm.delta", "tool.called", "approval.requested", "run.finished"}
```

#### 第 11 段 · 原文件第 44～53 行

```python
WIRE = [
    {"run_id": "r1", "seq": 1, "type": "run.started", "task": "退掉订单 42"},
    {"run_id": "r1", "seq": 2, "type": "step.started", "step_id": "s1", "name": "思考"},
    {"run_id": "r1", "seq": 3, "type": "llm.delta", "step_id": "s1", "text": "先查"},
    {"run_id": "r1", "seq": 4, "type": "llm.delta", "step_id": "s1", "text": "订单"},
    {"run_id": "r1", "seq": 5, "type": "step.usage", "step_id": "s1", "tokens": 88},   # 新版服务端加的类型
    {"run_id": "r1", "seq": 7, "type": "tool.called", "step_id": "s2", "tool": "refund", "args": {"id": 42}},
    {"run_id": "r1", "seq": 8, "type": "approval.requested", "step_id": "s2", "approval_id": "a1", "risk": "urgent"},
    {"run_id": "r1", "seq": 9, "type": "run.finished", "status": "succeeded"},
]
```

#### 第 12 段 · 原文件第 55～70 行

```python
last_seq, text = 0, ""
for raw in map(json.dumps, WIRE):                      # 模拟从 SSE 的 data 里拿到的字符串
    msg = json.loads(raw)
    if msg["seq"] != last_seq + 1:
        print(f"⚠ 序号跳跃 {last_seq} -> {msg['seq']}，需要按 Last-Event-ID 补发")
    last_seq = msg["seq"]
    if msg["type"] not in KNOWN:                       # 向前兼容：老前端遇到新类型跳过，不崩
        print(f"seq={msg['seq']} 跳过未知类型 {msg['type']}")
        continue
    try:
        ev = adapter.validate_json(raw)
    except ValidationError as e:
        err = e.errors()[0]
        print(f"seq={msg['seq']} 校验失败 {err['loc']} {err['type']}")
        continue
    if isinstance(ev, LlmDelta):
```

#### 第 13 段 · 原文件第 71～74 行

```python
        text += ev.text
    print(f"seq={ev.seq} {type(ev).__name__} ok")
print("拼好的文本:", text)
print("JSON Schema 里的类型:", sorted(adapter.json_schema()["discriminator"]["mapping"]))
```

### 参考输出（你的程序最后应该打印出这些）

```text
seq=1 RunStarted ok
seq=2 StepStarted ok
seq=3 LlmDelta ok
seq=4 LlmDelta ok
seq=5 跳过未知类型 step.usage
⚠ 序号跳跃 5 -> 7，需要按 Last-Event-ID 补发
seq=7 ToolCalled ok
seq=8 校验失败 ('approval.requested', 'risk') literal_error
seq=9 RunFinished ok
拼好的文本: 先查订单
JSON Schema 里的类型: ['approval.requested', 'llm.delta', 'run.finished', 'run.started', 'step.started', 'tool.called']
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，seq=8 那条为什么校验失败？

- A. seq 不连续
- B. risk 的值 'urgent' 不在 Literal['low', 'high'] 里
- C. approval_id 缺失
- D. type 是未知类型

<details><summary>答案与解析</summary>

**正确答案：B**。错误位置是 ('approval.requested', 'risk')，类型 literal_error。

</details>

### 2. 先作答

为什么用服务端分配的 seq，而不是事件的时间戳来排序和续传？

- A. 时间戳太长
- B. 时间戳会重复、多机时钟不一致，没法判断中间漏没漏
- C. JSON 不支持时间
- D. 浏览器不支持

<details><summary>答案与解析</summary>

**正确答案：B**。seq 连续递增，跳号就说明丢了，这是时间戳给不了的。

</details>

### 3. 先作答

服务端新增了事件类型 step.usage，老版本前端最好怎么处理？

- A. 抛异常，提示用户刷新
- B. 跳过它，继续处理后面的事件
- C. 断开 SSE 重连
- D. 把整个 Run 标记为失败

<details><summary>答案与解析</summary>

**正确答案：B**。加类型属于兼容变更，老前端忽略未知类型即可，今天输出里 seq=5 就是这样。

</details>

### 4. 先作答

为什么 llm.delta 只发增量，step.finished 里还要再带一次完整输出？

- A. 重复发更保险，没有别的原因
- B. 前端漏掉几个 delta 时，步骤结束能用完整值纠正，刷新页面也能直接用
- C. 为了让 seq 变大
- D. 浏览器要求

<details><summary>答案与解析</summary>

**正确答案：B**。增量省带宽，完整值保证最终一致。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 事件信封里有哪些字段，各自干什么？</summary>

v 协议版本；run_id 属于哪个 Run；seq 排序、去重、续传；step_id 挂到哪个步骤；type 决定载荷结构。

</details>

<details><summary>2. 事件协议的兼容规则？</summary>

加类型、加可选字段不升版本，前端跳过未知类型；删字段、改字段含义才升 v，并让新旧版本共存一段时间。

</details>

## 动手任务

给今天的协议补两个事件类型：`tool.result`（带 `summary` 和 `detail_url`）和 `step.finished`（带 `status` 和完整 `output`），在 WIRE 里各加一条并让校验通过。然后把 `adapter.json_schema()` 打印出来存成 `events.schema.json`，手写（或用 json-schema-to-typescript 生成）对应的 TS 类型。交付：代码 + schema 文件 + TS 类型。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我给 Agent 执行过程设计了一套事件协议（下面粘贴 Pydantic 定义和事件清单）。请你扮演前端负责人来挑刺：从断线补发、前端渲染、版本升级、多 Agent 嵌套、大载荷、敏感数据这几个角度，每次提一个"这个协议在某场景下会出问题"的质疑，让我自己想怎么改。不要直接给出改好的协议。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 261 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day260](../Day260/README.md) ｜ [总目录](../INDEX.md) ｜ [Day262 →](../Day262/README.md)
