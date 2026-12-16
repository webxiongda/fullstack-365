# Day 240 · Human-in-the-loop：interrupt 与恢复

> 第 35 周 · LangGraph 生产化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-17（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 interrupt 在危险工具执行前暂停图，等人审批后用 Command(resume=...) 走通"批准 / 拒绝"两条路径，并知道恢复时节点会从头重跑

**为什么值得学**：企业 Agent 一定有删库、退款、发外部邮件这类不能让模型自己拍板的操作；Human-in-the-loop 是 YokeAgent 工具权限分级（第 18 周）真正落地的地方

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
- `node study-days/day.js 240`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 240 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 240 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 240 天：Human-in-the-loop：interrupt 与恢复」，阶段目标：能用 interrupt 在危险工具执行前暂停图，等人审批后用 Command(resume=...) 走通"批准 / 拒绝"两条路径，并知道恢复时节点会从头重跑。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. interrupt 和 Command(resume) 是怎么配合的？
2. Human-in-the-loop 最容易踩的坑？
3. interrupt() 和 interrupt_before 怎么选？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Human-in-the-loop | 人参与到 Agent 循环里：关键步骤停下来让人确认、修改或拒绝 |
| interrupt(value) | 在节点里调用，图停在这里并把 value 抛给调用方（审批卡片要展示的内容） |
| Command(resume=x) | 恢复图的输入：带着人给的答复 x 重新 invoke，节点里的 interrupt() 返回 x |
| Command(goto, update) | 节点的返回值，同时"改状态 + 指定下一个节点"，用来按审批结果分流 |
| 静态断点 | compile 时写 `interrupt_before=["tool"]`，每次跑到这个节点前都停，适合调试 |
| __interrupt__ | invoke 的返回值里多出来的 key，里面是 Interrupt 对象列表，`.value` 就是你抛出的内容 |

**结论**：`interrupt()` 让图在节点内部暂停，状态存进 Checkpoint，调用方拿到 `__interrupt__`；之后哪怕过了一天、进程重启过，只要用同一个 thread_id 调 `invoke(Command(resume=答复))`，图就从这个节点**从头**重新执行，这一次 `interrupt()` 直接返回答复，继续往下走。以 langgraph==1.3.2 为准。

**1. 一次审批的完整时序**

```
invoke(输入, thread=t-yes)
  llm 节点：假模型决定调 drop_table
  approve 节点：interrupt({...})  → 图暂停，Checkpoint 记下 next=('approve',)
  返回 {"__interrupt__": [Interrupt(value={...})]}   ← 前端把它渲染成审批卡片

……人点了"批准"（可能是第二天，进程已经重启）……

invoke(Command(resume={"approved": True}), thread=t-yes)
  approve 节点从第一行重新执行，interrupt() 这次直接返回 {"approved": True}
  return Command(goto="run_tool") → run_tool 执行 → 结束
```

**2. 最重要的坑：恢复时节点从头重跑**

今天代码里 `approve 节点进入次数: 4`：两个 thread，每个都是"暂停进入一次 + 恢复再进入一次"。所以 interrupt **之前**的代码会执行两遍。规则：

- interrupt 前面不要放副作用（写库、发消息、计费），要做就拆成独立节点放在审批节点之后。
- 一个节点里有多个 interrupt 时，恢复值按**调用顺序**匹配，所以不要用 if 让 interrupt 的个数和顺序在两次执行间变化。
- 不要用 `except Exception` 包住 interrupt：它是靠抛 `GraphInterrupt`（Exception 的子类）实现的，被你吞掉图就不会暂停。
- interrupt 的 value 和 resume 的值都要能 JSON 序列化，因为要存进 Checkpoint、传给前端。
- 必须配 checkpointer。不配的话 invoke 也会返回 `__interrupt__`，但状态没地方存，之后无法恢复。

**3. 三种审批动作**

| 动作 | resume 值 | 节点里怎么处理 |
| --- | --- | --- |
| 批准 | `{"approved": True}` | `Command(goto="run_tool")` |
| 拒绝 | `{"approved": False, "reason": "..."}` | 把原因写进状态或回传给模型，让它换方案；今天代码直接结束 |
| 改参数后批准 | `{"approved": True, "args": {...}}` | `Command(goto="run_tool", update={"args": 新参数})` |

**4. 动态 interrupt 和静态断点**

|  | interrupt() | interrupt_before / after |
| --- | --- | --- |
| 写在哪 | 节点代码里，可以按条件触发（只有危险工具才停） | compile 参数，到这个节点一律停 |
| 能带数据给人看吗 | 能，value 任意 JSON | 不能，只能自己去读 State |
| 适合 | 生产里的人工审批 | 调试、单步执行 |

**5. 接到 API 上（参考）**

```
@router.post("/runs/{run_id}/approval")
async def decide(run_id: str, body: Decision, user = Depends(require_perm("run:approve"))):
    cfg = {"configurable": {"thread_id": run_id}}
    snap = await app.aget_state(cfg)
    if not snap.interrupts:
        raise HTTPException(409, "这个任务当前没有待审批的操作")   # 防重复点击
    await app.ainvoke(Command(resume=body.model_dump()), cfg)   # 真实项目丢给 Worker 执行
```

注意 409：用户连点两次"批准"，第二次时任务已经不在审批状态了，要拒绝，不能再 resume 一次。

**前端类比**：像 `await` 一个永远不会自己 resolve 的 Promise，resolve 函数被存进了数据库，审批人点按钮时才调用它；区别是 LangGraph 恢复时会把整个节点函数重跑一遍。

**在 YokeAgent 里**：Tool Registry 里标记为"危险"的工具，执行前统一经过 approve 节点；前端的待审批列表就是查所有 `interrupts` 不为空的 run。

**面试这样答：**我在危险工具执行前放一个审批节点，节点里调用 interrupt 把工具名和参数抛给前端，图暂停并把状态存进 Checkpoint。审批人操作后，后端用同一个 thread_id 调 invoke(Command(resume=决定))，节点从头重新执行，这次 interrupt 直接返回决定，再用 Command(goto=...) 分流到执行或结束。要注意三点：恢复时节点会重跑，所以 interrupt 前不能有副作用；不能用 except Exception 吞掉中断；接口要校验当前确实处于待审批状态，防止重复审批。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day142_interrupt_approval.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 240        # 打开这一天
node study-days/day.js 240 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 --with langgraph-checkpoint-sqlite==3.2.0 python day142_interrupt_approval.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 12 | `class State` |
| 21 | `def fake_llm()` |
| 26 | `def approve()` |
| 34 | `def run_tool()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# Human-in-the-loop：危险工具执行前 interrupt 暂停，人审批后用 Command(resume=...) 恢复
import sqlite3
import tempfile
from pathlib import Path
from typing import TypedDict
```

#### 第 2 段 · 原文件第 7～9 行

```python
from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt
```

#### 第 3 段 · 原文件第 12～15 行

```python
class State(TypedDict):
    tool: str
    args: dict
    result: str
```

#### 第 4 段 · 原文件第 18 行

```python
ENTER = {"approve": 0}  # 记录审批节点被进入了几次
```

#### 第 5 段 · 原文件第 21～23 行

```python
def fake_llm(state: State) -> dict:
    # 假模型：固定决定调用危险工具 drop_table
    return {"tool": "drop_table", "args": {"table": "orders_2023"}}
```

#### 第 6 段 · 原文件第 26～31 行

```python
def approve(state: State) -> Command:
    ENTER["approve"] += 1  # 注意：恢复时这个节点会从头再跑一遍
    decision = interrupt({"question": "允许执行危险工具吗？", "tool": state["tool"], "args": state["args"]})
    if decision["approved"]:
        return Command(goto="run_tool")
    return Command(goto=END, update={"result": f"已拒绝：{decision['reason']}"})
```

#### 第 7 段 · 原文件第 34～35 行

```python
def run_tool(state: State) -> dict:
    return {"result": f"已执行 {state['tool']}({state['args']['table']})"}
```

#### 第 8 段 · 原文件第 38～44 行

```python
g = StateGraph(State)
g.add_node("llm", fake_llm)
g.add_node("approve", approve, destinations=("run_tool", END))
g.add_node("run_tool", run_tool)
g.add_edge(START, "llm")
g.add_edge("llm", "approve")
g.add_edge("run_tool", END)
```

#### 第 9 段 · 原文件第 46～48 行

```python
db = Path(tempfile.mkdtemp()) / "hitl.sqlite"
conn = sqlite3.connect(db, check_same_thread=False)
app = g.compile(checkpointer=SqliteSaver(conn))
```

#### 第 10 段 · 原文件第 50～54 行

```python
for tid in ["t-yes", "t-no"]:
    out = app.invoke({"tool": "", "args": {}, "result": ""}, {"configurable": {"thread_id": tid}})
    intr = out["__interrupt__"][0]
    print(tid, "暂停，等待审批:", intr.value["tool"], intr.value["args"])
    print(tid, "next =", app.get_state({"configurable": {"thread_id": tid}}).next)
```

#### 第 11 段 · 原文件第 56～63 行

```python
# 审批人第二天才点按钮：重新编译图（模拟重启），同一个 thread_id 恢复
app2 = g.compile(checkpointer=SqliteSaver(conn))
yes = app2.invoke(Command(resume={"approved": True}), {"configurable": {"thread_id": "t-yes"}})
no = app2.invoke(Command(resume={"approved": False, "reason": "生产表不能删"}), {"configurable": {"thread_id": "t-no"}})
print("t-yes 结果:", yes["result"])
print("t-no 结果:", no["result"])
print("approve 节点进入次数:", ENTER["approve"])
conn.close()
```

### 参考输出（你的程序最后应该打印出这些）

```text
t-yes 暂停，等待审批: drop_table {'table': 'orders_2023'}
t-yes next = ('approve',)
t-no 暂停，等待审批: drop_table {'table': 'orders_2023'}
t-no next = ('approve',)
t-yes 结果: 已执行 drop_table(orders_2023)
t-no 结果: 已拒绝：生产表不能删
approve 节点进入次数: 4
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print("approve 节点进入次数:", ENTER["approve"])
```

- A. 2
- B. 4
- C. 6

<details><summary>答案与解析</summary>

**正确答案：B**。两个 thread，每个都在暂停时进入一次、恢复时从头再进入一次，共 4 次。

</details>

### 2. 看代码，猜输出

```python
# t-yes 暂停后
app.get_state({"configurable": {"thread_id": "t-yes"}}).next
```

- A. ()
- B. ('run_tool',)
- C. ('approve',)

<details><summary>答案与解析</summary>

**正确答案：C**。图停在 approve 节点里面，这个节点还没完成，所以 next 仍然是 approve，恢复时从它开始。

</details>

### 3. 看代码，猜输出

```python
def approve(state):
    try:
        ok = interrupt({"tool": "drop_table"})
    except Exception:
        ok = False
    ...
# 这样写会怎样？
```

- A. 和不写 try 一样，正常暂停
- B. 图不会暂停，ok 直接变成 False
- C. 编译时报错

<details><summary>答案与解析</summary>

**正确答案：B**。interrupt 通过抛 GraphInterrupt 实现，它是 Exception 的子类，被 except 吞掉后图就不会暂停。

</details>

### 4. 先作答

下面哪段代码放在 interrupt() 之前最危险？

- A. 读取 state["tool"] 拼审批文案
- B. 调用支付接口预扣款
- C. 计算参数的哈希用于展示

<details><summary>答案与解析</summary>

**正确答案：B**。恢复时节点从头重跑，interrupt 前的扣款会执行两次；只读操作重跑没有问题。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. interrupt 和 Command(resume) 是怎么配合的？</summary>

interrupt(value) 让图在节点里暂停并把 value 交给调用方，状态存进 Checkpoint；用同一个 thread_id 调 invoke(Command(resume=x))，节点从头重跑，interrupt 这次直接返回 x。

</details>

<details><summary>2. Human-in-the-loop 最容易踩的坑？</summary>

恢复时节点从头重跑，interrupt 前的副作用会执行两次；except Exception 会吞掉中断；没配 checkpointer 无法恢复；接口不校验状态会被重复审批。

</details>

<details><summary>3. interrupt() 和 interrupt_before 怎么选？</summary>

interrupt() 写在节点里、可按条件触发、能带数据给审批人，用于生产审批；interrupt_before 是编译参数、到节点一律停，用于调试。

</details>

## 动手任务

在今天代码基础上：① 增加"改参数后批准"：resume 值为 `{"approved": True, "args": {"table": "orders_2023_bak"}}` 时，用 `Command(goto=..., update=...)` 把新参数写进状态再执行；② 在 approve 节点里 interrupt 之前加一行 `print("发送审批通知")`，跑一遍数一数打印了几次，再把通知挪到一个独立的 `notify` 节点里，确认只打印一次；③ 写一个 `pending(app, thread_ids)` 函数，返回所有待审批的 thread 和工具名。交付：代码 + 输出截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 LangGraph 的 Human-in-the-loop：用 interrupt 暂停、Command(resume=...) 恢复，代码在下面。请你当 Code Reviewer，专门找我这段代码在生产环境会出的问题（重复执行、重复审批、审批超时、多个 interrupt 顺序等）。每次只指出一个问题并问我打算怎么改，等我回答后再点评，不要直接给出修改后的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 240 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day239](../Day239/README.md) ｜ [总目录](../INDEX.md) ｜ [Day241 →](../Day241/README.md)
