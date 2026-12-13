# Day 337 · 面试复盘（五）

> 第 49 周 · 投递与面试（三） ｜ 阶段 P6 · 投递与面试
> 日期：2027-11-15（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能按"标准答案 + 3 层追问"答完一场 Agent 架构面的 6 道高频题，并用假模型代码说清 Agent 死循环的 4 种停法

**为什么值得学**：Agent 架构面是武汉 Agent 开发 / 平台岗二面最常见的一轮，题目集中在 Loop、工具、MCP、Checkpoint、多 Agent、上下文，每题都会追到实现细节和失败场景，答不到第 3 层就会被判"只会调框架"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Agent 死循环怎么停？
2. 工具调用失败怎么分类处理？
3. 多 Agent 什么时候用？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 示例面经 | 按常见题型整理的一场模拟面试记录，不对应任何一家公司的真实题目 |
| 追问链 | 面试官顺着你的回答一层层往下问：怎么做 → 为什么 → 出问题 / 量大了怎么办 |
| 停止条件 | Agent Loop 什么时候必须停：完成、步数上限、预算、重复调用、没有进展 |
| 工具指纹 | 工具名 + 排序后的参数拼成一个 key，用来发现"同一个调用反复出现" |
| Checkpoint | 每一步执行完把状态存下来，崩溃或审批后能从这里接着跑 |
| Handoff | 一个 Agent 把任务交给另一个 Agent，连同必要的上下文 |

**结论**：Agent 架构面问的不是"你用过什么框架"，而是**"Agent 出问题时你的系统怎么兜住"**。下面是一场 60 分钟二面的示例面经（综合整理，不对应某家公司），每题给标准答案和追问链。复盘时每题按两项打分：主干答没答全、扛住了几层追问。

**Q1：Agent 一直调工具停不下来，怎么办？**（今天的代码）

标准答案：在 Loop 外层放 **4 类停止条件**，不靠 Prompt 让模型自觉停。① 步数上限 max_steps；② token / 费用预算，每步先记账再判断；③ 重复调用检测，工具名 + 排序后的参数做指纹，同一指纹超过 2 次就停；④ 无进展检测，连续几步状态没有变化。停下后 Run 进入 `paused` 或 `needs_human`，保留 Checkpoint，用户可以补信息后继续，而不是直接 failed。

追问链：① **参数每次都不一样（今天的"乱逛"），指纹拦不住？** → 靠步数上限兜底，再加无进展检测：工具返回内容的哈希连续 3 次相同、或者结构化 state 里"已知事实"没增加就停。② **max_steps 设多少？** → 用评测集统计每类任务成功 Run 的步数 P95，再乘 1.5，按 Agent 配置，不写死全局常量。③ **停下来用户看到什么？** → 已完成的步骤、停止原因、"补充信息后继续"按钮，继续时从 Checkpoint 恢复，不从头跑。

**Q2：工具调用失败怎么处理？**

标准答案：先**分类**再处理。参数错误：把结构化错误（哪个字段、期望什么）返回给模型自修，计入重试次数；临时错误（超时、429、5xx）：平台层指数退避重试，不进模型上下文；权限或业务拒绝：不重试，告诉模型"无权限"让它换路；有副作用的工具带幂等键 `run_id:step_id`。

追问链：① **超时了，但对方其实执行成功了？** → 幂等键保证重试不重复生效；不支持幂等的接口，重试前先调查询接口对账。② **第三方完全不支持幂等？** → 自己建去重表，"先记录意图再调用"，结果不确定时转人工确认，不自动重试。③ **大量重试会不会把下游打挂？** → 退避加随机抖动、每个工具单独熔断、整体重试预算。

**Q3：MCP 和 Function Calling 是什么关系？**

标准答案：Function Calling 是**模型 API 层**的约定，模型输出"我要调哪个函数、参数是什么"；MCP 是**应用和工具服务之间**的协议，解决工具怎么被发现（`tools/list`）、怎么被调用（`tools/call`），还有 resources、prompts，传输用 stdio 或 Streamable HTTP。两者配合：MCP 拿到工具列表 → 转成模型的 tools 参数 → 模型发出 tool_call → 平台通过 MCP 执行。

追问链：① **为什么要 MCP？** → 一个工具服务写一次，多个 Agent、多个客户端复用，工具和平台解耦。② **MCP Server 不可信怎么办？** → 只接白名单 Server；工具描述本身也是不可信输入（可能藏注入），进 Prompt 前做审查；调用按租户鉴权、高危工具要审批。③ **远程 MCP 怎么鉴权？** → 规范里的授权基于 OAuth 2.1，平台侧再按租户映射权限，Token 不进模型上下文。

**Q4：断点续跑怎么做？（LangGraph 方向）**

标准答案：每个 super-step 结束时 checkpointer 按 `thread_id` 保存 state；人工审批用 `interrupt()` 暂停，审批后用 `Command(resume=...)` 恢复；进程崩溃后用同一个 thread_id 重新 invoke 就从最近的 Checkpoint 接着跑。

追问链：① **恢复后节点会重复执行吗？** → 会，被中断的那个节点从头重跑，所以 interrupt 之前不要放副作用，副作用工具要幂等。② **Checkpoint 存哪？** → 生产用 PostgreSQL checkpointer；大文件、长工具结果放对象存储，state 里只存引用。③ **图结构改版了，老 Run 怎么办？** → Run 记录图版本号，老 Run 用老版本跑完，或者写 state 迁移函数，不能直接用新图加载老 Checkpoint。

**Q5：什么时候用多 Agent？**

标准答案：默认单 Agent + 好的工具。只有当任务能拆成**职责清楚、上下文可以隔离**的子任务（比如检索、编码、审查）时才拆。常见两种：Supervisor 统一分派和汇总；Handoff 由当前 Agent 把任务交给下一个。代价是成本、延迟、错误层层累积。

追问链：① **Agent 之间传什么？** → 结构化结果和引用，不传整段对话历史。② **怎么评测？** → 端到端任务成功率为主，子 Agent 各自有单项评测。③ **两个 Agent 互相踢皮球？** → 委派深度上限 + 同一子任务重复委派检测，和 Q1 的指纹思路一样。

**Q6：上下文越来越长怎么办？**

标准答案：分层处理。工具大结果截断或外置成引用；对话历史超过窗口约 70% 时做摘要压缩；任务目标、已完成步骤、关键事实放在**结构化 state** 里，永远不压缩；长期记忆存向量库，按需检索。

追问链：① **摘要丢了关键信息？** → 关键事实不靠摘要保存，摘要只压闲聊和中间推理。② **多租户记忆串了？** → 检索强制带 tenant_id、user_id 过滤，在数据层做，不在 Prompt 里说。③ **怎么证明压缩没变差？** → 长对话评测集，压缩前后对比任务成功率和 token。

**复盘打分表**（每题各打一次）

| 分数 | 主干 | 追问 |
| --- | --- | --- |
| 3 | 结论 + 机制 + 在 YokeAgent 里怎么做 | 扛住 3 层，能举失败场景 |
| 2 | 机制对，没联系项目 | 扛住 2 层 |
| 1 | 只说出名词 | 第 1 层就卡住 |

**面试这样答：**（Q1）我不靠 Prompt 让模型自己停，而是在 Loop 外层放 4 类停止条件：步数上限、token 和费用预算、重复调用检测（工具名加排序后的参数做指纹，同一指纹超过 2 次就停）、无进展检测。停下后 Run 进入可恢复状态，保留 Checkpoint，用户补充信息后接着跑。上限不写死，按评测集里成功 Run 的步数 P95 乘 1.5 配置到每个 Agent。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day337_agent_stop.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 337        # 打开这一天
node study-days/day.js 337 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day337_agent_stop.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class Budget` |
| 12 | `class RunState` |
| 18 | `def fake_llm()` |
| 22 | `def run_agent()` |
| 41 | `def finish()` |
| 44 | `def call()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 面试复盘（五）：用假模型复现"Agent 死循环怎么办"的标准答案——四类停止条件
import json
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 5～9 行

```python
@dataclass
class Budget:
    max_steps: int = 6  # 最多几轮模型调用
    max_tokens: int = 3000  # 单个 Run 的 token 预算
    max_repeat: int = 2  # 同一个工具 + 同样参数最多调用几次
```

#### 第 3 段 · 原文件第 11～16 行

```python
@dataclass
class RunState:
    steps: int = 0
    tokens: int = 0
    seen: dict[str, int] = field(default_factory=dict)
    log: list[str] = field(default_factory=list)
```

#### 第 4 段 · 原文件第 18～20 行

```python
def fake_llm(script: list[dict], step: int) -> dict:
    # 假模型：按剧本返回固定回复，剧本放完就一直重复最后一条
    return script[min(step, len(script) - 1)]
```

#### 第 5 段 · 原文件第 22～37 行

```python
def run_agent(name: str, script: list[dict], budget: Budget) -> str:
    st = RunState()
    while True:
        if st.steps >= budget.max_steps:
            return finish(name, st, "max_steps")
        reply = fake_llm(script, st.steps)
        st.steps += 1
        st.tokens += reply["tokens"]
        if st.tokens > budget.max_tokens:  # 先记账再判断，超了立刻停
            return finish(name, st, "budget")
        if reply["type"] == "final":
            st.log.append("final")
            return finish(name, st, "done")
        key = reply["tool"] + json.dumps(reply["args"], sort_keys=True)  # 参数排序后做指纹
        st.seen[key] = st.seen.get(key, 0) + 1
        if st.seen[key] > budget.max_repeat:
```

#### 第 6 段 · 原文件第 38～39 行

```python
            return finish(name, st, "repeat")
        st.log.append(f"{reply['tool']}({reply['args']['q']})")
```

#### 第 7 段 · 原文件第 41～42 行

```python
def finish(name: str, st: RunState, reason: str) -> str:
    return f"[{name}] steps={st.steps} tokens={st.tokens} stop={reason} | " + " -> ".join(st.log)
```

#### 第 8 段 · 原文件第 44～45 行

```python
def call(q: str, tokens: int = 400) -> dict:
    return {"type": "tool", "tool": "search", "args": {"q": q}, "tokens": tokens}
```

#### 第 9 段 · 原文件第 47～50 行

```python
normal = [call("退款政策"), call("订单 1001"), {"type": "final", "tokens": 300}]
loop = [call("订单 1001")]  # 模型卡住，一直查同一个订单
wander = [call(f"第{i}页") for i in range(10)]  # 每次参数不同，指纹拦不住
fat = [call("全文", 1200), call("附件", 1200), call("日志", 1200)]  # 每步返回很大
```

#### 第 10 段 · 原文件第 52～53 行

```python
for name, script in [("正常", normal), ("重复调用", loop), ("乱逛", wander), ("超预算", fat)]:
    print(run_agent(name, script, Budget()))
```

### 参考输出（你的程序最后应该打印出这些）

```text
[正常] steps=3 tokens=1100 stop=done | search(退款政策) -> search(订单 1001) -> final
[重复调用] steps=3 tokens=1200 stop=repeat | search(订单 1001) -> search(订单 1001)
[乱逛] steps=6 tokens=2400 stop=max_steps | search(第0页) -> search(第1页) -> search(第2页) -> search(第3页) -> search(第4页) -> search(第5页)
[超预算] steps=3 tokens=3600 stop=budget | search(全文) -> search(附件)
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# "乱逛"剧本每次参数都不同，最后是被哪个条件停下的？
```

- A. repeat
- B. budget
- C. max_steps
- D. done

<details><summary>答案与解析</summary>

**正确答案：C**。参数不同，指纹每次都是新的，重复检测拦不住；跑满 6 步后被 max_steps 停下，这正是追问①的场景。

</details>

### 2. 看代码，猜输出

```python
# "超预算"剧本：每步 1200 token，预算 3000
# 为什么日志里只有 2 次 search，steps 却是 3？
```

- A. 第 3 次调用被重复检测拦下
- B. 第 3 次回复先记账，超预算后立刻停，没有执行工具
- C. 代码有 bug，少记了一次

<details><summary>答案与解析</summary>

**正确答案：B**。第 3 次模型回复让 tokens 变成 3600，先记账再判断，超了就停，工具没执行，所以日志只有 2 条。

</details>

### 3. 先作答

MCP 和 Function Calling 的关系，哪个说法对？

- A. MCP 是 Function Calling 的新名字
- B. Function Calling 是模型 API 层的约定，MCP 是应用和工具服务之间的协议，两者配合
- C. 用了 MCP 就不需要模型支持工具调用

<details><summary>答案与解析</summary>

**正确答案：B**。MCP 负责工具的发现和执行，模型仍然通过 tool_call 表达"要调哪个工具"。

</details>

### 4. 先作答

LangGraph 里节点在 interrupt() 处暂停，审批后 Command(resume=...) 恢复，这个节点会怎样？

- A. 从 interrupt 那一行接着往下执行
- B. 整个节点从头重跑，interrupt 返回 resume 的值
- C. 跳过这个节点

<details><summary>答案与解析</summary>

**正确答案：B**。被中断的节点会重新执行，所以 interrupt 之前不能放有副作用的操作。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 死循环怎么停？</summary>

外层 4 类停止条件：步数上限、token / 费用预算、重复调用指纹、无进展检测；停下进入可恢复状态，上限按评测集步数 P95 × 1.5 配置。

</details>

<details><summary>2. 工具调用失败怎么分类处理？</summary>

参数错误回给模型自修；临时错误平台层退避重试不进上下文；权限 / 业务拒绝不重试；副作用工具带 run_id:step_id 幂等键。

</details>

<details><summary>3. 多 Agent 什么时候用？</summary>

默认单 Agent + 好工具；子任务职责清楚、上下文可隔离时才拆；之间传结构化结果和引用，加委派深度上限。

</details>

## 动手任务

运行今天的代码，然后：① 给 `run_agent` 加第 5 种停止条件"无进展"：连续 3 步工具返回的内容相同就以 `stop=no_progress` 停下（给假模型的回复加一个 `result` 字段来模拟），新增一个剧本验证它生效；② 从 Q1～Q6 里挑 3 题，不看答案自己录音回答，再对照标准答案和打分表给自己打分；③ 把打分低于 2 的题写进"面试"页的复盘记录。交付：改好的代码 + 新剧本的输出 + 3 题的自评分。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位武汉大厂 Agent 平台团队的二面面试官，方向是 Agent 架构。请从 Agent Loop 停止条件、工具失败处理、MCP、Checkpoint 断点续跑、多 Agent、上下文管理里挑 4 题问我，每题顺着我的回答追问 3 层（怎么做、为什么、失败或量大了怎么办）。一次只问一个问题，不要提示答案；每题结束后按"主干 0～3 分、追问 0～3 分"打分并指出我漏掉的关键点，最后告诉我哪一题最需要重练。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 337 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day336](../Day336/README.md) ｜ [总目录](../INDEX.md) ｜ [Day338 →](../Day338/README.md)
