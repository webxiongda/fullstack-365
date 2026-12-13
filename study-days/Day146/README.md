# Day 146 · 项目 M21：可暂停、可恢复的 Agent

> 第 21 周 · LangGraph（下） ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-08（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M21：把 YokeAgent Runtime 升级成可暂停、可恢复的 Agent——Checkpoint 存 PostgreSQL，危险操作前 interrupt 等人工审批，进程重启后任务能继续且不重复执行工具

**为什么值得学**："任务执行到一半崩溃怎么办""危险操作怎么让人确认"是 Agent 平台面试的必考场景题；M21 做完，你能用真实代码和一次 kill -9 演示回答它们

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M21 怎么保证恢复后不重复执行工具？
2. M21 的审批链路？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M21：可暂停、可恢复的 Agent**。技术栈：LangGraph Checkpoint + PostgreSQL。下面 7 步按顺序做，每步都能单独提交。先跑通下面的最小可运行版本（SQLite 代替 PostgreSQL），理解"审批 → 崩溃 → 重启 → 幂等"整条链路，再搬进项目。

**第 1 步：接入 PostgresSaver（25 分钟）**

```
uv add langgraph==1.3.2 langgraph-checkpoint-postgres "psycopg[binary,pool]"

# app/runtime/checkpoint.py（API 以官方文档为准）
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver

async def make_saver(db_url: str) -> AsyncPostgresSaver:
    cm = AsyncPostgresSaver.from_conn_string(db_url)
    saver = await cm.__aenter__()      # 放进 FastAPI lifespan，关闭时 __aexit__
    await saver.setup()                # 建 checkpoint 相关表，只需执行一次
    return saver
```

**坑**：自己创建 psycopg 连接给 Saver 用时，要按文档开 `autocommit=True`、`row_factory=dict_row`，否则建表或读取会出错。Checkpoint 表和业务表放同一个库没问题，但不要用 Alembic 去管它们的结构。

**第 2 步：run 表和 thread_id（20 分钟）**

```
runs(id PK, tenant_id, agent_id, status CHECK (status IN ('queued','running','waiting_approval','done','failed','rejected')),
     created_by, created_at, updated_at)
-- thread_id 直接用 runs.id；所有查询带 tenant_id（第 7 周的 repository 层）
```

业务状态（status）存在 runs 表，方便列表页查询和统计；图的内部状态存在 Checkpoint 里。两者在每个关键节点后同步更新。

**第 3 步：危险工具前加审批节点（30 分钟）**

- 第 18 周的 Tool Registry 里每个工具有 `danger` 等级。act 节点发现要调危险工具时，路由到 `approve` 节点，而不是直接执行。
- approve 节点里 `interrupt({"tool", "args", "reason"})`，同时把 runs.status 改成 `waiting_approval`（改状态放在**单独的前置节点**里，不要放在 interrupt 前面，避免恢复时重复执行）。
- 恢复后用 `Command(goto=...)` 分流：批准 → 执行工具；拒绝 → 把拒绝原因作为 tool 结果回填给模型，让它换方案或结束。

**第 4 步：工具幂等（30 分钟）**

```
tool_effects(idem_key TEXT PRIMARY KEY, run_id, tool, result JSONB, created_at)
-- idem_key = f"{run_id}:{tool_call_id}"，执行前先查，有就直接返回旧结果
-- 写入用 INSERT ... ON CONFLICT (idem_key) DO NOTHING，和第 8 周的幂等键一样
```

这一步解决"恢复后已执行的工具不会重复执行"：节点在工具执行成功之后、Checkpoint 落盘之前崩溃，恢复时节点会重跑，但幂等表挡住了第二次真实调用。下面的代码里 A100 就是这种情况。

**第 5 步：审批和恢复 API（30 分钟）**

- `GET /approvals`：查本租户 status=waiting_approval 的 run，再用 `aget_state` 取出 `interrupts[0].value` 展示工具名和参数。
- `POST /runs/{id}/approval`，body 是 `{"approved": bool, "reason": str}`：先校验当前确实在等审批（否则 409），再把恢复任务投给 Worker 执行 `Command(resume=body)`。
- Worker 启动时扫描 status=running 的 run，逐个 `ainvoke(None, cfg)` 续跑。多个 Worker 时用第 7 周的 Redis 锁（key 为 run_id）保证同一个 run 只被一个 Worker 恢复。

**第 6 步：前端待审批列表（30 分钟）**：React 页面轮询（或 SSE）`GET /approvals`，每行显示 Agent 名、工具、参数、发起时间，两个按钮"批准""拒绝（必填原因）"。按钮点击后立刻禁用，防止重复提交；后端返回 409 时提示"已被处理"。

**第 7 步：验收测试（25 分钟）**

- **kill 测试**：启动一个多步任务，第 2 步执行中 `kill -9` Worker，重启后任务从最后一个 Checkpoint 继续并完成。
- **两条审批路径**：批准后工具执行、状态 done；拒绝后工具没执行、状态 rejected、模型收到拒绝原因。
- **不重复执行**：在工具执行后、节点返回前注入一次崩溃，恢复后 tool_effects 里只有一条记录。

**常见坑汇总**：interrupt 前写库导致重复；except Exception 吞掉中断；审批接口不校验状态被重复 resume；幂等键用了随机 uuid（每次重跑都不一样，等于没用）；State 里放了数据库连接无法序列化；多个 Worker 同时恢复同一个 run。

**面试这样答：**长任务一定会遇到崩溃和等待人工。我用 LangGraph 的 PostgresSaver 让每一步的状态落盘，危险工具执行前用 interrupt 暂停、把工具和参数推到前端待审批列表，审批后用 Command(resume) 从断点继续。Checkpoint 只保证已完成的节点不重跑，崩溃时正在执行的节点还会重跑，所以工具用 run_id 加 tool_call_id 做幂等键，恢复时不会重复下单或重复发消息。我用 kill -9 Worker 的测试验证过这条链路。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day146_m21_resumable.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 146        # 打开这一天
node study-days/day.js 146 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 --with langgraph-checkpoint-sqlite==3.2.0 python day146_m21_resumable.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 12 | `class State` |
| 21 | `def refund_tool()` |
| 32 | `def build()` |
| 33 | `def approve()` |
| 37 | `def refund()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# M21 最小闭环：Checkpoint 落盘 + 危险操作前 interrupt 审批 + 工具幂等，进程崩溃重启后不重复退款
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
    order_id: str
    amount: int
    status: str
```

#### 第 4 段 · 原文件第 18～19 行

```python
DB = Path(tempfile.mkdtemp()) / "yoke.sqlite"
CRASH_AFTER_REFUND = {"on": True}
```

#### 第 5 段 · 原文件第 21～29 行

```python
def refund_tool(conn: sqlite3.Connection, key: str, amount: int) -> str:
    # 幂等：同一个 key 只真正执行一次，重复调用直接返回第一次的结果
    conn.execute("CREATE TABLE IF NOT EXISTS effects(key TEXT PRIMARY KEY, result TEXT)")
    row = conn.execute("SELECT result FROM effects WHERE key=?", (key,)).fetchone()
    if row:
        return row[0] + "（幂等命中，未重复执行）"
    conn.execute("INSERT INTO effects VALUES(?, ?)", (key, f"已退款 {amount} 元"))
    conn.commit()
    return f"已退款 {amount} 元"
```

#### 第 6 段 · 原文件第 32～35 行

```python
def build(conn: sqlite3.Connection):
    def approve(s: State) -> Command:
        ok = interrupt({"action": "refund", "order_id": s["order_id"], "amount": s["amount"]})
        return Command(goto="refund" if ok else END, update={"status": "审批通过" if ok else "审批拒绝"})
```

#### 第 7 段 · 原文件第 37～41 行

```python
    def refund(s: State) -> dict:
        result = refund_tool(conn, f"refund:{s['order_id']}", s["amount"])  # 幂等键 = 动作 + 业务 id
        if CRASH_AFTER_REFUND["on"]:
            raise SystemExit("退款成功后、checkpoint 落盘前进程崩溃")
        return {"status": result}
```

#### 第 8 段 · 原文件第 43～48 行

```python
    g = StateGraph(State)
    g.add_node("approve", approve, destinations=("refund", END))
    g.add_node("refund", refund)
    g.add_edge(START, "approve")
    g.add_edge("refund", END)
    return g.compile(checkpointer=SqliteSaver(conn))
```

#### 第 9 段 · 原文件第 51 行

```python
cfg = lambda tid: {"configurable": {"thread_id": tid}}  # noqa: E731
```

#### 第 10 段 · 原文件第 53～58 行

```python
# 进程 1：两个任务都停在审批
c1 = sqlite3.connect(DB, check_same_thread=False)
app = build(c1)
for oid, amt in [("A100", 99), ("B200", 5000)]:
    app.invoke({"order_id": oid, "amount": amt, "status": "待审批"}, cfg(f"task-{oid}"))
c1.close()
```

#### 第 11 段 · 原文件第 60～71 行

```python
# 进程 2：前端的"待审批列表"直接从 checkpoint 里查
c2 = sqlite3.connect(DB, check_same_thread=False)
app = build(c2)
threads = sorted({c.config["configurable"]["thread_id"] for c in app.checkpointer.list(None)})
pending = [t for t in threads if app.get_state(cfg(t)).interrupts]
print("待审批:", [(t, app.get_state(cfg(t)).interrupts[0].value["amount"]) for t in pending])
print("B200 拒绝 ->", app.invoke(Command(resume=False), cfg("task-B200"))["status"])
try:
    app.invoke(Command(resume=True), cfg("task-A100"))
except SystemExit as e:
    print("A100 批准后崩溃:", e)
c2.close()
```

#### 第 12 段 · 原文件第 73～80 行

```python
# 进程 3：重启续跑，refund 节点会重跑，但幂等键挡住了第二次退款
CRASH_AFTER_REFUND["on"] = False
c3 = sqlite3.connect(DB, check_same_thread=False)
app = build(c3)
print("重启后 next:", app.get_state(cfg("task-A100")).next)
print("A100 续跑 ->", app.invoke(None, cfg("task-A100"))["status"])
print("真实退款记录:", c3.execute("SELECT key, result FROM effects").fetchall())
c3.close()
```

### 参考输出（你的程序最后应该打印出这些）

```text
待审批: [('task-A100', 99), ('task-B200', 5000)]
B200 拒绝 -> 审批拒绝
A100 批准后崩溃: 退款成功后、checkpoint 落盘前进程崩溃
重启后 next: ('refund',)
A100 续跑 -> 已退款 99 元（幂等命中，未重复执行）
真实退款记录: [('refund:A100', '已退款 99 元')]
```

## 本周项目里程碑 M21

**可暂停、可恢复的 Agent** ｜ 技术栈：LangGraph Checkpoint + PostgreSQL

Checkpoint 存到 PostgreSQL；危险操作前 interrupt 等人工审批；进程重启后任务能继续

验收标准：

- [ ] 执行中杀掉进程，重启后从最后一个 Checkpoint 继续
- [ ] 审批通过 / 拒绝两条路径都能走通
- [ ] 恢复后已执行的工具不会重复执行
- [ ] 前端有待审批列表

**面试讲法**：长任务一定会遇到崩溃和等待人工，Checkpoint 让状态落盘，配合工具幂等，恢复时不会重复下单或重复发消息。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，A100 在退款成功后、checkpoint 落盘前崩溃，重启续跑
print("A100 续跑 ->", ...)
```

- A. 已退款 99 元
- B. 已退款 99 元（幂等命中，未重复执行）
- C. 审批拒绝

<details><summary>答案与解析</summary>

**正确答案：B**。refund 节点没完成就崩溃，恢复时会重跑；幂等表里已有 refund:A100，所以直接返回旧结果。

</details>

### 2. 先作答

幂等键用 str(uuid.uuid4()) 每次进入节点时生成，会怎样？

- A. 没问题，uuid 不会重复
- B. 重跑时生成新 key，幂等检查永远查不到，工具会重复执行
- C. 数据库会报主键冲突

<details><summary>答案与解析</summary>

**正确答案：B**。幂等键必须在重跑时保持不变，要用 run_id + tool_call_id 这类确定的业务 id。

</details>

### 3. 先作答

待审批列表最直接的数据来源是？

- A. 遍历所有 thread 的 get_state，找 interrupts 不为空的（或 runs 表里 status=waiting_approval）
- B. 扫描日志文件
- C. 让模型自己报告

<details><summary>答案与解析</summary>

**正确答案：A**。今天代码用 checkpointer.list + get_state().interrupts；生产里先查 runs 表的状态再取 interrupts 详情。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M21 怎么保证恢复后不重复执行工具？</summary>

Checkpoint 让已完成节点不重跑；崩溃时没完成的节点会重跑，所以工具用 run_id + tool_call_id 做幂等键，执行前查 tool_effects 表，有就返回旧结果。

</details>

<details><summary>2. M21 的审批链路？</summary>

危险工具 → approve 节点 interrupt 抛出工具和参数 → 前端待审批列表 → 审批接口校验状态后投递 Command(resume=决定) → 批准执行 / 拒绝回填原因。

</details>

## 动手任务

按上面 7 步完成 M21，提交到 YokeAgent 仓库，README 增加一节"可暂停与可恢复"，画出审批时序图。**验收标准**（和"项目"页一致）：① 执行中杀掉进程，重启后从最后一个 Checkpoint 继续；② 审批通过 / 拒绝两条路径都能走通；③ 恢复后已执行的工具不会重复执行；④ 前端有待审批列表。录一段 1 分钟的屏幕录像：发起任务 → 等待审批 → kill Worker → 重启 → 批准 → 完成。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M21：LangGraph Checkpoint 存 PostgreSQL、危险工具前 interrupt 审批、工具幂等、待审批列表（关键代码粘贴在下面）。请按大厂 Code Review 标准，从"崩溃恢复正确性、并发恢复、重复审批、幂等键设计、状态一致性"五个角度找问题，每个问题标风险等级并说明会造成什么后果。只指出问题和原因，让我自己改，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 146 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day145](../Day145/README.md) ｜ [总目录](../INDEX.md) ｜ [Day147 →](../Day147/README.md)
