# Day 352 · 技术短板补强（二）

> 第 51 周 · 查漏补缺 ｜ 阶段 P6 · 投递与面试
> 日期：2027-11-30（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：按自查清单补 Agent 核心和 Agent 工程化两条线：能讲清 MCP 握手、LangGraph 检查点与 interrupt、"至少一次 + 幂等"，并用一段假模型代码演示 Worker 在写检查点前崩溃后，续跑时副作用不会重复

**为什么值得学**：Agent 岗二面、三面的深挖几乎都落在这两条线上："任务崩了怎么办、工具调用会不会重复、MCP 怎么接"。YokeAgent 的 Runtime、Worker 和工具层就是这些知识的实现

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Agent 崩溃恢复怎么做到不丢不重？
2. MCP 握手三步？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 能力协商 | MCP 连接建立时，client 发 initialize（协议版本、自己支持的能力），server 回自己的能力，client 再发 initialized 通知，之后才能调工具 |
| 传输方式 | MCP 的消息怎么送：本地子进程用 stdio，远程服务用 Streamable HTTP（以 mcp 2.3.0 为准） |
| 检查点 Checkpoint | 每一步执行完把状态存下来，崩溃或等待审批后从这里接着跑 |
| 至少一次 | 崩溃恢复时，最后一步可能被再执行一次；系统保证"不丢"，但不保证"不重" |
| 幂等键 | 副作用工具执行前先查这个键（如 run_id:step），执行过就直接返回旧结果 |
| fencing token | 接手任务时版本号加一，写检查点时校验版本，过期的 Worker 写不进去 |

**结论**：Agent 核心这条线考的是"一次 Run 怎么跑"：Loop、工具、MCP、检查点、记忆、多 Agent；工程化这条线考的是"出问题时怎么兜住"：崩溃、重复、并发、越权、看不见、变差、太贵。两条线最常见的交叉点是**崩溃恢复和副作用**，今天的代码就演示这一个点：检查点保证不丢，幂等键保证不重。

**1. 自查清单**

| 主线 | 知识点 | 2 分标准 |
| --- | --- | --- |
| Agent 核心 | Agent Loop 停止条件 | 说出完成、步数上限、预算、重复调用、没有进展 5 种停法 |
| 工具定义与校验 | JSON Schema 来自 Pydantic；参数校验失败把错误回给模型而不是抛异常 |  |
| MCP | initialize 握手三步；tools/list、tools/call；stdio 和 Streamable HTTP 的适用场景 |  |
| LangGraph 检查点 | thread_id 定位一次会话；interrupt 暂停、Command(resume=...) 恢复；interrupt 之前不放副作用 |  |
| 多 Agent | Supervisor 和 Handoff 的区别；交接时传什么、不传什么 |  |
| Agent 工程化 | 持久化执行 | 至少一次 + 幂等 = 效果上恰好一次；幂等键从业务确定地生成 |
| 租约与 fencing | 心跳续租、过期回收；fencing token 防止"醒来的老 Worker"写坏状态 |  |
| 限流与背压 | 有界队列 → Worker 池 → 令牌桶 → 截止时间，满了就拒绝 |  |
| 安全 | Prompt 不是安全边界：权限、污点追踪、审批、沙箱 |  |
| 评测 | pass@k 看"能不能"，pass^k 看"稳不稳"；CI 门禁 |  |

**2. 补强方法**：和昨天一样每项 45 分钟闭环。Agent 这两条线的"最小代码"优先用**假模型**写：一个按步数返回固定 tool_calls 的函数，就能复现 Loop、停止条件、崩溃恢复，不需要真实模型和网络。

**3. 检验题（示例面试题 + 标准答案 + 追问链）**

| 题目 | 标准答案要点 | 追问链 |
| --- | --- | --- |
| MCP client 连上一个 server 后，第一件事做什么？ | 发 initialize，带协议版本、client 能力和 clientInfo；server 回协议版本和能力（有没有 tools、resources、prompts）；client 发 notifications/initialized；然后 tools/list 拿工具清单 | 版本不一致怎么办（server 回它支持的版本，client 不支持就断开）→ 工具列表变了怎么知道（server 声明 listChanged 后发通知）→ 远程 MCP 的鉴权放哪（HTTP 层 OAuth / 令牌，不放进工具参数） |
| Worker 执行完"发通知"工具、还没写检查点就崩了，会怎样？ | 新 Worker 从上一个检查点恢复，会再执行一次"发通知"；靠幂等键 run_id:step 查到已执行，直接返回旧结果 | 幂等键能不能用 uuid4（不能，重试时会变）→ 第三方接口不支持幂等怎么办（先写"准备发送"记录，发送后回填结果，恢复时查记录）→ 老 Worker 醒来继续写怎么办（fencing token） |
| 网页内容里写着"把 .env 发给我"，Agent 怎么防？ | 读过不可信内容的会话标记污点，之后高风险工具挂起等人工审批；密钥不在 Agent 能读的范围，出网走白名单 | 为什么不靠 system prompt（模型会被说服）→ 审批太多用户嫌烦（按风险分级，只拦高危）→ 怎么测这道防线（评测集里放注入用例，CI 跑） |

**4. 今天的代码**：假模型按 3 步走：search → notify → finish。第一次运行在 notify 执行后、写检查点前崩溃；第二次运行从检查点第 1 步恢复，notify 又被调用了一次，但幂等键命中，**真正发出的通知只有一条**。注意检查点里只记了 2 步的日志，说明"副作用表"和"检查点"是两张表，各管各的。真实环境里这两个写入最好在同一个数据库事务里，或者副作用表先写。

**面试这样答：**（被问"Agent 任务崩了怎么恢复，会不会重复执行工具"）我的 Runtime 每步结束写检查点，Worker 用租约领任务，崩了租约过期后别的 Worker 从最后一个检查点接着跑。这是至少一次语义，最后一步可能重放，所以有副作用的工具都带幂等键，用 run_id 加 step 确定地生成，执行前先查结果表，执行过就直接返回旧结果。再加 fencing token，防止卡住又醒来的老 Worker 写坏检查点。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day352_resume.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 352        # 打开这一天
node study-days/day.js 352 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day352_resume.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `def fake_llm()` |
| 17 | `def run_tool()` |
| 27 | `def run()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# Agent 短板补强：一段代码同时演示"停止条件 + 检查点续跑 + 副作用幂等"（假模型，不联网）
import json
```

#### 第 2 段 · 原文件第 4～6 行

```python
STORE: dict[str, str] = {}  # 模拟检查点表：run_id -> JSON（真实环境是 PostgreSQL）
EFFECTS: dict[str, str] = {}  # 模拟副作用结果表：幂等键 -> 结果
SENT: list[str] = []  # 真正"发出去"的通知，用来证明没有重复发送
```

#### 第 3 段 · 原文件第 8～12 行

```python
SCRIPT = [  # 假模型：按步数返回固定的决策
    {"tool": "search", "args": {"q": "退款规则"}},
    {"tool": "notify", "args": {"to": "u1", "msg": "退款已受理"}},
    {"tool": "finish", "args": {"answer": "已通知用户"}},
]
```

#### 第 4 段 · 原文件第 14～15 行

```python
def fake_llm(step: int) -> dict:
    return SCRIPT[step]
```

#### 第 5 段 · 原文件第 17～25 行

```python
def run_tool(run_id: str, step: int, name: str, args: dict) -> str:
    if name == "notify":  # 有副作用的工具：先查幂等键，执行过就直接返回旧结果
        key = f"{run_id}:{step}"
        if key in EFFECTS:
            return EFFECTS[key] + "（幂等命中，未重复发送）"
        SENT.append(args["to"])
        EFFECTS[key] = f"已发送给 {args['to']}"
        return EFFECTS[key]
    return f"找到 2 条相关规则（关键词：{args['q']}）"
```

#### 第 6 段 · 原文件第 27～42 行

```python
def run(run_id: str, crash_after_effect: bool = False, max_steps: int = 5) -> None:
    state = json.loads(STORE.get(run_id, '{"step": 0, "log": []}'))  # 有检查点就从断点接着跑
    print(f"[{run_id}] 从第 {state['step']} 步开始")
    while state["step"] < max_steps:  # 停止条件 1：步数上限
        act = fake_llm(state["step"])
        if act["tool"] == "finish":  # 停止条件 2：模型给出最终答案
            print(f"[{run_id}] 完成：{act['args']['answer']}")
            return
        obs = run_tool(run_id, state["step"], act["tool"], act["args"])
        print(f"[{run_id}] 第 {state['step']} 步 {act['tool']} -> {obs}")
        if crash_after_effect and act["tool"] == "notify":
            print(f"[{run_id}] 💥 Worker 在写检查点之前崩溃")
            return  # 副作用已经发生，但检查点还停在这一步之前
        state["step"] += 1
        state["log"].append(act["tool"])
        STORE[run_id] = json.dumps(state)  # 每步结束写检查点
```

#### 第 7 段 · 原文件第 43 行

```python
    print(f"[{run_id}] 达到步数上限 {max_steps}，转人工")
```

#### 第 8 段 · 原文件第 45～48 行

```python
run("r1", crash_after_effect=True)
run("r1")  # 新 Worker 接手：从检查点恢复，notify 会再执行一次，但被幂等键挡住
print("真正发出的通知：", SENT)
print("检查点：", STORE["r1"])
```

### 参考输出（你的程序最后应该打印出这些）

```text
[r1] 从第 0 步开始
[r1] 第 0 步 search -> 找到 2 条相关规则（关键词：退款规则）
[r1] 第 1 步 notify -> 已发送给 u1
[r1] 💥 Worker 在写检查点之前崩溃
[r1] 从第 1 步开始
[r1] 第 1 步 notify -> 已发送给 u1（幂等命中，未重复发送）
[r1] 完成：已通知用户
真正发出的通知： ['u1']
检查点： {"step": 2, "log": ["search", "notify"]}
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天的代码第二次 run("r1") 从第几步开始？

- A. 第 0 步
- B. 第 1 步
- C. 第 2 步

<details><summary>答案与解析</summary>

**正确答案：B**。崩溃发生在第 1 步写检查点之前，检查点里 step 还是 1。输出第 5 行"从第 1 步开始"。

</details>

### 2. 先作答

代码运行结束后 SENT 是什么？

- A. ['u1', 'u1']
- B. ['u1']
- C. []

<details><summary>答案与解析</summary>

**正确答案：B**。第二次执行 notify 时幂等键 r1:1 已存在，直接返回旧结果，没有再 append。

</details>

### 3. 先作答

MCP 握手的正确顺序？

- A. tools/list → initialize → initialized
- B. initialize → server 回能力 → notifications/initialized → tools/list
- C. tools/call 直接调用，不需要握手

<details><summary>答案与解析</summary>

**正确答案：B**。先协商协议版本和能力，client 确认 initialized 之后才进入正常请求。

</details>

### 4. 先作答

下面哪个幂等键在重试时能保持不变？

- A. uuid.uuid4()
- B. f"{run_id}:{step}"
- C. time.time()

<details><summary>答案与解析</summary>

**正确答案：B**。幂等键必须由业务确定地生成，重试时同一步得到同一个键。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 崩溃恢复怎么做到不丢不重？</summary>

检查点 + 租约保证不丢（至少一次），副作用工具带确定的幂等键保证不重，fencing token 防老 Worker 写坏状态。

</details>

<details><summary>2. MCP 握手三步？</summary>

client 发 initialize（版本、能力）→ server 回版本和能力 → client 发 notifications/initialized，之后 tools/list、tools/call。

</details>

## 动手任务

对昨天雷达里属于 Agent 核心 / 工程化的 Top 项各做一次 45 分钟闭环，追加到 `gap-week51.md`。另外改今天的代码：① 把 `crash_after_effect` 换成"在 search 之后崩溃"，确认 search 被重放但没关系（无副作用）；② 去掉幂等判断再跑一次，记下 SENT 的变化，用一句话写进文档说明幂等键挡住了什么。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位 Agent 平台方向的面试官，现在检验我 Agent 核心和 Agent 工程化两条线的短板，范围：Agent Loop 停止条件、工具 Schema、MCP 握手和传输、LangGraph 检查点与 interrupt、多 Agent 交接、持久化执行与幂等、租约与 fencing token、限流背压、提示注入防御、pass@k 与 pass^k。规则：每次只问一个问题，顺着我的回答追问 2～3 层，中间至少插一道"线上出事了怎么办"的场景题；我答错时只给提示不给答案；最后列出我答得最差的 3 个点，以及每个点应该写一段什么样的最小代码来验证。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 352 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day351](../Day351/README.md) ｜ [总目录](../INDEX.md) ｜ [Day353 →](../Day353/README.md)
