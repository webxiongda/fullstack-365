# Day 187 · 事件溯源与执行日志

> 第 27 周 · 持久化执行 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-06-18（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用"只追加事件 + 纯函数折叠"实现事件溯源：算出当前状态、回到任意时刻、用快照加速、从同一份事件生成不同的读模型

**为什么值得学**：Agent 的执行过程本身就是一串事件（调模型、调工具、审批），把它们完整记下来，审计、回放调试、前端时间线、token 账单都能从中算出来；M27 要求"每次状态变化写事件日志"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 事件溯源和 Redux 的对应关系？
2. 事件多了查询慢怎么办？
3. Agent 平台一般怎么落地事件溯源？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 事件溯源 Event Sourcing | 不存"现在是什么样"，只存"发生过什么"；现在的样子由事件从头算出来 |
| 事件 | 已经发生的事实，用过去式命名：RunCreated、StepCompleted，写进去就不改 |
| 折叠 fold | 从空状态开始，把事件一条条喂给 `apply(state, event)`，得到当前状态 |
| 快照 Snapshot | 某个 seq 时的状态存一份，下次从快照往后折叠，不用从第一条开始 |
| 投影 / 读模型 | 从事件流算出来、专门给某个查询用的表，比如"每个工具花了多少 token" |

**结论**：事件溯源就是 **Redux 搬到了后端数据库**：事件是 action，`apply` 是 reducer，当前状态 = `events.reduce(apply, {})`。今天代码里 7 条事件折叠出 `status=succeeded、steps=3、tokens=2500`；只折叠到 seq=3 就回到了"刚写完草稿"那一刻；快照和全量重放结果一致。好处是审计、回放、多种报表都免费得到；代价是查询要靠投影、事件格式要长期兼容。大多数 Agent 平台用的是折中方案：**状态表 + 同事务追加的事件日志表**。

**1. 两种存法对比**

|  | 状态存储（UPDATE） | 事件存储（只 INSERT） |
| --- | --- | --- |
| 表里是什么 | runs 一行，status 被反复覆盖 | events 很多行，每次变化追加一行 |
| "为什么变成 failed" | 不知道，旧值没了 | 按 seq 看事件就知道 |
| 回到某个时刻 | 做不到 | 折叠到那个 seq 即可 |
| 查询当前状态 | 直接查，快 | 要折叠或查投影 |
| 新加一种报表 | 可能要改写入逻辑 | 写一个新投影，把历史事件重放一遍 |

**2. 几条规则**

- **事件不可改**：写错了也不 UPDATE，而是追加一条更正事件（如 `TokensAdjusted`）。和会计记账一样，不涂改只冲正。
- **apply 必须是纯函数**：不能在里面发请求、读时间。否则重放结果会变，这和昨天 Temporal 的确定性要求一样。
- **乐观并发**：`(run_id, seq)` 做主键，追加时声明"我看到的最后一条是 expected_seq"。两个 Worker 都想写 seq=7，后到的触发唯一约束冲突，必须重新读取再决定。今天代码就是这样拦住重复追加的。

**3. 快照**：一个 Run 有几千条事件时，每次查询都从头折叠很慢。每 N 条存一个快照，读取时"快照 + 之后的事件"。快照只是缓存，可以随时删掉再从事件重建，所以一定要有"快照结果 = 全量重放结果"的测试（今天代码打印了 True）。

**4. 投影（读模型）**：同一份事件可以算出很多张表：前端的执行时间线、按工具统计 token、按租户算账单、失败原因排行。代码最后的 `usage` 就是一个投影。投影可以异步更新（最终一致），算错了删掉重算即可。

**5. 事件表怎么设计**（PostgreSQL 参考，未运行）：

```
CREATE TABLE run_events (
  run_id   uuid NOT NULL,
  seq      int  NOT NULL,
  type     text NOT NULL,          -- RunCreated / ModelCalled / ToolCalled / ApprovalGranted ...
  data     jsonb NOT NULL,         -- 事件内容，带 schema 版本号 v
  actor    text NOT NULL,          -- worker-a / api / user:42
  trace_id text,                   -- 和第 30 周的 Trace 串起来
  at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (run_id, seq)
);
```

事件格式会演进：给 `data` 加版本号，读取时把旧版本转换成新版本（叫 upcaster），而不是改历史数据。

**6. 和 Agent 的关系**

- 第 145 天 LangGraph 的时间旅行、昨天 Temporal 的 Event History，本质都是事件溯源；
- Agent 执行日志按事件记：模型调用（模型、token、耗时）、工具调用（参数、结果摘要、幂等键）、状态转换、审批，前端时间线直接订阅事件流（SSE）；
- 出了线上问题，拿事件流在本地**回放**，配合假模型就能复现（第 30 周的执行回放、第 31 周的回归测试都会用到）。

**7. 什么时候不要做纯事件溯源**：查询复杂、团队不熟悉、事件格式变化频繁时，完整 ES 会拖慢开发。推荐的折中：`runs` 表照常存当前状态，状态变化时**同一个事务**里往 `run_events` 追加一条，既能直接查当前状态，又有完整历史。要把事件推给前端或消息队列时，用这张表做 Outbox，后台进程按 seq 读出来再发送，避免"数据库写成功了、消息没发出去"。

**面试这样答：**事件溯源是只追加不可变的事件，当前状态由一个纯函数把事件从头折叠出来，相当于后端版的 Redux。它天然支持审计、回到任意时刻、用同一份事件生成多个读模型；事件多了用快照加速，快照只是缓存可以重建；并发追加靠 run_id 加 seq 的唯一约束做乐观并发。代价是查询要靠投影、事件格式要做版本兼容。在 Agent 平台里我用折中方案：状态表存当前状态，同事务追加事件日志，事件同时用于前端时间线、token 统计和故障回放。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day187_event_sourcing.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 187        # 打开这一天
node study-days/day.js 187 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day187_event_sourcing.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `def append()` |
| 23 | `def apply()` |
| 40 | `def load()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 事件溯源：只追加事件，当前状态 = 把事件从头"折叠"一遍；还能回到任意时刻、按事件重建读模型
import json
import sqlite3
```

#### 第 2 段 · 原文件第 5～12 行

```python
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE events (
  run_id TEXT NOT NULL, seq INTEGER NOT NULL, type TEXT NOT NULL, data TEXT NOT NULL,
  PRIMARY KEY (run_id, seq)            -- (run_id, seq) 唯一：并发追加时第二个写入者会冲突
);
CREATE TABLE snapshots (run_id TEXT PRIMARY KEY, seq INTEGER, state TEXT);
""")
```

#### 第 3 段 · 原文件第 15～20 行

```python
def append(run_id: str, expected_seq: int, type_: str, **data) -> int:
    seq = expected_seq + 1               # 乐观并发：调用方声明"我看到的最后一条是 expected_seq"
    db.execute("INSERT INTO events VALUES (?, ?, ?, ?)",
               (run_id, seq, type_, json.dumps(data, ensure_ascii=False)))
    db.commit()
    return seq
```

#### 第 4 段 · 原文件第 23～37 行

```python
def apply(state: dict, type_: str, data: dict) -> dict:
    # 纯函数：旧状态 + 事件 -> 新状态（和 Redux reducer 一个意思）
    match type_:
        case "RunCreated":
            return {"status": "pending", "goal": data["goal"], "steps": 0, "tokens": 0}
        case "StepCompleted":
            return {**state, "status": "running", "steps": state["steps"] + 1,
                    "tokens": state["tokens"] + data["tokens"]}
        case "ApprovalRequested":
            return {**state, "status": "waiting"}
        case "ApprovalGranted":
            return {**state, "status": "running", "approver": data["by"]}
        case "RunSucceeded":
            return {**state, "status": "succeeded"}
    return state
```

#### 第 5 段 · 原文件第 40～49 行

```python
def load(run_id: str, upto: int | None = None, use_snapshot: bool = True) -> tuple[dict, int]:
    state, seq = {}, 0
    snap = db.execute("SELECT seq, state FROM snapshots WHERE run_id = ?", (run_id,)).fetchone()
    if use_snapshot and snap and (upto is None or snap[0] <= upto):
        seq, state = snap[0], json.loads(snap[1])   # 从快照开始，只折叠快照之后的事件
    rows = db.execute("SELECT seq, type, data FROM events WHERE run_id = ? AND seq > ? AND seq <= ? ORDER BY seq",
                      (run_id, seq, upto if upto is not None else 1 << 62))
    for seq, type_, data in rows:
        state = apply(state, type_, json.loads(data))
    return state, seq
```

#### 第 6 段 · 原文件第 52～60 行

```python
s = append("r1", 0, "RunCreated", goal="写周报")
s = append("r1", s, "StepCompleted", tool="search", tokens=800)
s = append("r1", s, "StepCompleted", tool="write", tokens=1500)
s = append("r1", s, "ApprovalRequested", action="send_email")
state, last = load("r1")
db.execute("INSERT INTO snapshots VALUES ('r1', ?, ?)", (last, json.dumps(state, ensure_ascii=False)))
s = append("r1", s, "ApprovalGranted", by="polarBear")
s = append("r1", s, "StepCompleted", tool="send_email", tokens=200)
s = append("r1", s, "RunSucceeded")
```

#### 第 7 段 · 原文件第 62～64 行

```python
print("当前状态:", load("r1"))
print("回到 seq=3:", load("r1", upto=3))
print("快照与全量重放一致:", load("r1") == load("r1", use_snapshot=False))
```

#### 第 8 段 · 原文件第 66～69 行

```python
try:                                      # 另一个 Worker 也以为最后一条是 seq=6，想追加
    append("r1", 6, "StepCompleted", tool="dup", tokens=1)
except sqlite3.IntegrityError:
    print("并发追加冲突：seq=7 已存在，需要重新读取再决定")
```

#### 第 9 段 · 原文件第 71～76 行

```python
# 读模型（投影）：从同一份事件流算出"每个工具花了多少 token"，加新报表不用改写入逻辑
usage: dict[str, int] = {}
for (data,) in db.execute("SELECT data FROM events WHERE type = 'StepCompleted' ORDER BY seq"):
    d = json.loads(data)
    usage[d["tool"]] = usage.get(d["tool"], 0) + d["tokens"]
print("按工具的 token 投影:", usage)
```

### 参考输出（你的程序最后应该打印出这些）

```text
当前状态: ({'status': 'succeeded', 'goal': '写周报', 'steps': 3, 'tokens': 2500, 'approver': 'polarBear'}, 7)
回到 seq=3: ({'status': 'running', 'goal': '写周报', 'steps': 2, 'tokens': 2300}, 3)
快照与全量重放一致: True
并发追加冲突：seq=7 已存在，需要重新读取再决定
按工具的 token 投影: {'search': 800, 'write': 1500, 'send_email': 200}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print("当前状态:", load("r1"))
# tokens 是多少？
```

- A. 2300
- B. 2500
- C. 2700

<details><summary>答案与解析</summary>

**正确答案：B**。三次 StepCompleted 分别是 800、1500、200，合计 2500；seq 返回 7。

</details>

### 2. 先作答

# load("r1", upto=3) 得到的 status 是？

- A. pending
- B. running
- C. waiting

<details><summary>答案与解析</summary>

**正确答案：B**。前 3 条是 RunCreated、两次 StepCompleted，第 4 条 ApprovalRequested 才变成 waiting，所以 seq=3 时是 running。

</details>

### 3. 看代码，猜输出

```python
# 另一个 Worker 以为最后一条是 seq=6，调用 append("r1", 6, ...)
# 会发生什么？
```

- A. 写入 seq=7，覆盖旧事件
- B. 主键 (run_id, seq) 冲突，抛 IntegrityError，需要重新读取
- C. 自动改成 seq=8 写入

<details><summary>答案与解析</summary>

**正确答案：B**。seq=7 已经存在，唯一约束拦住了这次追加，这就是事件溯源的乐观并发控制。

</details>

### 4. 先作答

关于快照，下面哪个说法对？

- A. 快照是唯一的真实数据，事件可以删
- B. 快照只是缓存，可以删掉再从事件重建
- C. 有了快照就不需要 apply 函数

<details><summary>答案与解析</summary>

**正确答案：B**。事件才是事实来源，快照只是加速读取，所以要测试"快照结果 = 全量重放结果"。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 事件溯源和 Redux 的对应关系？</summary>

事件 = action，apply = reducer，当前状态 = 把事件从头 reduce 一遍；事件不可改，只能追加更正事件。

</details>

<details><summary>2. 事件多了查询慢怎么办？</summary>

定期存快照，读取时从快照往后折叠；快照只是缓存，可以从事件重建，要测试两者一致。

</details>

<details><summary>3. Agent 平台一般怎么落地事件溯源？</summary>

折中方案：状态表存当前状态，同一事务追加事件日志；事件用于审计、时间线、token 投影和故障回放。

</details>

## 动手任务

在今天代码基础上：① 新增一个 `TokensAdjusted` 事件（data 里带 `delta`，可以是负数），追加一条 `delta=-300`，验证当前状态的 tokens 变成 2200，而原来的 StepCompleted 事件没有被修改；② 再写一个投影：统计每个 `status` 持续了多少条事件（例如 running 出现在几条事件之后），打印成 dict。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了事件溯源，用 sqlite 写了"只追加事件、折叠出当前状态、快照、投影"的例子（粘贴）。请你扮演资深后端面试官，问我：事件溯源和普通状态表的取舍、快照怎么保证正确、事件格式变了怎么办、Agent 执行日志为什么适合用事件、什么时候不该用。每次一个问题，听完回答再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 187 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day186](../Day186/README.md) ｜ [总目录](../INDEX.md) ｜ [Day188 →](../Day188/README.md)
