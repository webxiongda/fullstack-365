# Day 180 · 半年复盘：把 Agent Runtime 讲清楚

> 第 26 周 · Agent 核心面试串讲 ｜ 阶段 P3 · Agent 核心
> 日期：2027-06-11（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 3 分钟把 YokeAgent 的 Agent Runtime 从定位、分层、Run 状态机、Step 落库、审批、崩溃恢复、幂等、预算到可观测讲清楚，并答出 8 道追问

**为什么值得学**：半年做下来的 Runtime 是你简历上最值钱的一段，面试官会用"讲讲你的 Agent Runtime"开场然后一路深挖；今天把它整理成一段能脱稿讲、经得起追问的故事

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 崩溃恢复怎么保证不丢步骤？
2. 怎么保证副作用只执行一次？
3. 讲 Runtime 的顺序？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Run / Step | Run 是一次任务，Step 是任务里的一步（一次模型调用或工具调用），都落库 |
| 状态机 | Run 只能按规定的箭头换状态，比如 succeeded 不能再回到 running |
| 游标 cursor | 记录 Run 做到第几步，崩溃后从这里接着做 |
| 幂等键 | run_id + 步骤号组成的编号，下游按它去重，同一步只真正执行一次 |
| 租约 / 心跳 | Worker 定期报"我还活着"，超时没报就认为它挂了，Run 交给别人恢复 |

**结论**：讲 Runtime 不要从代码讲起，按"**一句话定位 → 分层 → 数据模型 → 主循环 → 三个难点（审批、恢复、幂等） → 数据**"的顺序讲，每层一两句，留钩子让面试官追问你准备好的地方。

**3 分钟讲稿骨架（直接套用）**

| 段落 | 说什么 | 时长 |
| --- | --- | --- |
| 定位 | YokeAgent 是企业级多 Agent 执行平台，Runtime 负责把一次任务可靠地跑完：能暂停等审批、能崩溃恢复、能回放 | 20 秒 |
| 分层 | 接口层（创建 Run、SSE 推进度）→ 调度层（队列、租户配额）→ 执行层（主循环，内层用 LangGraph）→ 工具层（执行器 + MCP 网关）→ 存储层（runs / steps / approvals 表） | 40 秒 |
| 数据模型 | Run 有状态机和游标，每个 Step 一行：类型、输入输出、token、耗时 | 30 秒 |
| 难点 | 审批挂起不占进程；Step 结果和游标同一事务提交，崩溃后从游标恢复；有副作用的工具带幂等键 | 60 秒 |
| 数据 | 任务集成功率、P95 步数、平均成本，M25 选型对比的结论 | 30 秒 |

**Q1. Run 有哪些状态？怎么防止非法迁移？**

30 秒答：pending、running、waiting_approval、succeeded、failed、cancelled。所有状态变更走**一个函数**，查允许迁移表，不合法直接报错；数据库层用条件更新 `update runs set status=? where id=? and status=?`，影响 0 行说明被别人改过了，相当于乐观锁，防止两个 Worker 同时推进同一个 Run。今天代码最后 succeeded → running 被拒。

**Q2. 进程崩溃了怎么恢复？**

30 秒答：每一步做完，**Step 结果和游标在同一个事务里提交**，所以库里的游标永远指向"下一步要做什么"。Worker 持有租约并定期心跳；恢复程序扫描心跳超时的 running Run，拉回可恢复状态重新入队，新的 Worker 读游标接着做。今天代码在退款执行后、落库前崩溃，库里游标还是 1，重启后从第 1 步继续。

**Q3. 崩溃恢复会不会重复退款？**

30 秒答：会重跑那一步，所以靠**幂等**兜底：调用有副作用的工具时带上 `run_id:step_idx` 作为幂等键，下游按键去重，第二次直接返回第一次的结果。严格的 exactly-once 做不到，我们做的是"至少一次 + 幂等 = 效果上只执行一次"。今天代码重跑了退款这一步，真实退款次数仍是 1。

追问链：下游不支持幂等键呢？→ 在我们这侧先写"意图记录"再调用，恢复时先查下游状态（按订单号查退款单）再决定要不要调。

**Q4. 人工审批怎么实现？**

30 秒答：遇到 danger 级工具，写审批单（含参数快照），Run 置为 waiting_approval 后**直接返回，不占线程**。审批接口校验状态和审批人权限，通过后把 Run 重新入队，按快照参数执行。审批单有过期时间，过期自动取消；重复点击靠状态机拒绝。

**Q5. 预算和限制怎么做？**

30 秒答：单 Run 级别有 max_steps、token、成本、总超时；租户级有并发数和每日 token 配额，在调度层排队。每步执行前检查，超了置 failed 并写 stop_reason，用户能看到"因为预算不足停止"。今天代码 r2 预算 200，第一步就不够，直接 failed。

**Q6. 线上出问题怎么排查？**

30 秒答：三样东西：Step 表能**按顺序回放**每一步的输入输出；Trace 用 OpenTelemetry，一个 Run 是根 span，每次模型调用和工具调用是子 span，带 token 和耗时；指标看成功率、P95 时长、各 stop_reason 占比。用户反馈"答错了"，拿 run_id 就能回放到哪一步检索错了。

**Q7. 为什么外层自研、内层用 LangGraph？**

30 秒答：M25 用同一组 10 个任务对比过：LangGraph 的 Checkpoint 和 interrupt 现成，成功率最高；但租户、配额、审计、计费是业务，框架不管，所以平台层自研。中间用自己的 AgentEngine 接口隔离，以后换引擎只改一层。

**Q8. 这半年最难的一个问题是什么？**（用 STAR 讲）

参考：**情境**：压测时杀掉 Worker，发现恢复后同一个订单退了两次款。**任务**：保证崩溃恢复不产生重复副作用。**行动**：把 Step 写入和游标更新放进同一个事务；给副作用工具加 run_id:step_idx 幂等键；写了一个"在第 N 步后崩溃"的故障注入测试。**结果**：故障注入测试 100 次，重复副作用 0 次。（数字换成你自己的实测）

**今天的代码演示什么**：80 行把 Runtime 骨架跑一遍：允许迁移表、SQLite 里的 runs / steps 表、危险工具暂停、退款后模拟崩溃、从游标恢复、幂等键保证只退一次、预算不够直接 failed、非法迁移被拒。

**面试这样答：**我的 Runtime 负责把一次任务可靠地跑完。Run 有状态机，所有迁移走一个函数并用条件更新防并发；每一步的 Step 结果和游标在同一事务提交，Worker 挂了由恢复程序按游标续跑；有副作用的工具带 run_id 加步骤号的幂等键，所以恢复重跑也只执行一次；危险工具写审批单后挂起不占进程。外层平台自研，内层执行用 LangGraph，这是 M25 用数据对比后定的。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day180_runtime.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 180        # 打开这一天
node study-days/day.js 180 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day180_runtime.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 17 | `def set_status()` |
| 25 | `def run_tool()` |
| 32 | `def advance()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 半年复盘：把 Agent Runtime 的骨架用 80 行讲清楚——Run 状态机、Step 落库、审批暂停、崩溃后恢复、副作用幂等
import json
import sqlite3
```

#### 第 2 段 · 原文件第 5～8 行

```python
ALLOWED = {"pending": {"running"}, "running": {"waiting_approval", "succeeded", "failed"},
           "waiting_approval": {"running", "cancelled"}}
PLAN = [("search", {"q": "退款规则"}, False), ("refund", {"order": 1024}, True), ("reply", {"text": "已退款"}, False)]
SIDE_EFFECTS: list[str] = []  # 真实世界里已经发生的事（退款、发邮件），不能重复
```

#### 第 3 段 · 原文件第 10～14 行

```python
db = sqlite3.connect(":memory:")
db.executescript("""
create table runs(id text primary key, status text, cursor int, tokens int);
create table steps(run_id text, idx int, tool text, output text, primary key(run_id, idx));
""")
```

#### 第 4 段 · 原文件第 17～22 行

```python
def set_status(run_id: str, new: str) -> None:
    old = db.execute("select status from runs where id=?", (run_id,)).fetchone()[0]
    if new not in ALLOWED.get(old, set()):
        raise ValueError(f"非法状态迁移 {old} -> {new}")
    db.execute("update runs set status=? where id=?", (new, run_id))
    print(f"  {run_id}: {old} -> {new}")
```

#### 第 5 段 · 原文件第 25～29 行

```python
def run_tool(run_id: str, idx: int, tool: str, args: dict) -> str:
    key = f"{run_id}:{idx}"  # 幂等键：同一个 Run 的同一步只真正执行一次
    if tool == "refund" and key not in SIDE_EFFECTS:
        SIDE_EFFECTS.append(key)
    return f"{tool} ok"
```

#### 第 6 段 · 原文件第 32～47 行

```python
def advance(run_id: str, approved: bool = False, crash_at: int | None = None, budget: int = 1000) -> None:
    status, cursor, tokens = db.execute("select status, cursor, tokens from runs where id=?", (run_id,)).fetchone()
    set_status(run_id, "running")
    while cursor < len(PLAN):
        tool, args, dangerous = PLAN[cursor]
        if dangerous and not approved:
            return set_status(run_id, "waiting_approval")
        if tokens + 300 > budget:
            return set_status(run_id, "failed")
        out = run_tool(run_id, cursor, tool, args)
        if crash_at == cursor:  # 工具已执行、结果还没落库时进程挂了
            raise RuntimeError("进程崩溃")
        cursor, tokens, approved = cursor + 1, tokens + 300, False
        with db:  # Step 结果和游标在同一个事务里提交
            db.execute("insert or replace into steps values(?,?,?,?)", (run_id, cursor - 1, tool, json.dumps(out)))
            db.execute("update runs set cursor=?, tokens=? where id=?", (cursor, tokens, run_id))
```

#### 第 7 段 · 原文件第 48 行

```python
    set_status(run_id, "succeeded")
```

#### 第 8 段 · 原文件第 51～66 行

```python
db.execute("insert into runs values('r1','pending',0,0)")
print("1. 启动，遇到危险工具暂停")
advance("r1")
print("2. 审批通过后继续，但退款后进程崩溃")
try:
    advance("r1", approved=True, crash_at=1)
except RuntimeError as e:
    print("  崩溃:", e, "| 库里的游标:", db.execute("select cursor from runs").fetchone()[0])
db.execute("update runs set status='waiting_approval' where id='r1'")  # 恢复程序把卡在 running 的 Run 拉回可恢复状态
print("3. 重启后从游标恢复")
advance("r1", approved=True)
print("  步骤:", db.execute("select idx, tool from steps order by idx").fetchall())
print("  真实退款次数:", len(SIDE_EFFECTS), "| tokens:", db.execute("select tokens from runs").fetchone()[0])
print("4. 预算不够的 Run")
db.execute("insert into runs values('r2','pending',0,0)")
advance("r2", budget=200)
```

#### 第 9 段 · 原文件第 67～70 行

```python
try:
    set_status("r1", "running")
except ValueError as e:
    print("5.", e)
```

### 参考输出（你的程序最后应该打印出这些）

```text
1. 启动，遇到危险工具暂停
  r1: pending -> running
  r1: running -> waiting_approval
2. 审批通过后继续，但退款后进程崩溃
  r1: waiting_approval -> running
  崩溃: 进程崩溃 | 库里的游标: 1
3. 重启后从游标恢复
  r1: waiting_approval -> running
  r1: running -> succeeded
  步骤: [(0, 'search'), (1, 'refund'), (2, 'reply')]
  真实退款次数: 1 | tokens: 900
4. 预算不够的 Run
  r2: pending -> running
  r2: running -> failed
5. 非法状态迁移 succeeded -> running
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码在退款执行后崩溃，重启后又执行了一次退款这一步，为什么"真实退款次数"还是 1？

- A. 第二次没执行
- B. 幂等键 r1:1 已存在，副作用没有重复发生
- C. SQLite 回滚了第一次退款
- D. 崩溃时退款没成功

<details><summary>答案与解析</summary>

**正确答案：B**。恢复会重跑游标所在的那一步，靠 run_id:step_idx 幂等键去重，效果上只执行一次。

</details>

### 2. 先作答

为什么崩溃后库里的游标还是 1？

- A. 游标只在 Run 成功时更新
- B. 游标和 Step 结果在同一事务提交，崩溃发生在提交之前
- C. SQLite 不支持事务
- D. 退款工具重置了游标

<details><summary>答案与解析</summary>

**正确答案：B**。工具执行了但事务还没提交，游标保持指向"下一步要做的"，恢复时从这里开始。

</details>

### 3. 先作答

今天代码最后尝试把 r1 从 succeeded 改成 running，结果？

- A. 成功，Run 重新开始
- B. 抛出"非法状态迁移 succeeded -&gt; running"
- C. 静默忽略
- D. 状态变成 failed

<details><summary>答案与解析</summary>

**正确答案：B**。ALLOWED 表里 succeeded 没有任何允许的下一个状态，集中校验函数直接拒绝。

</details>

### 4. 先作答

两个 Worker 可能同时推进同一个 Run，数据库层最简单的防护是？

- A. 每次都先 select 再 update
- B. 条件更新 where id=? and status=?，影响 0 行就放弃
- C. 加大连接池
- D. 让 Worker 先 sleep 一会

<details><summary>答案与解析</summary>

**正确答案：B**。条件更新相当于乐观锁，先查再改中间有空隙，会被并发穿透。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 崩溃恢复怎么保证不丢步骤？</summary>

Step 结果和游标在同一事务提交；Worker 心跳超时后，恢复程序把 Run 拉回可恢复状态，按游标续跑。

</details>

<details><summary>2. 怎么保证副作用只执行一次？</summary>

做不到严格 exactly-once，用至少一次 + 幂等键（run_id:step_idx）让下游去重，效果上只执行一次。

</details>

<details><summary>3. 讲 Runtime 的顺序？</summary>

一句话定位 → 分层 → 数据模型 → 主循环 → 审批 / 恢复 / 幂等三个难点 → 实测数据。

</details>

## 动手任务

20 分钟：① 按 3 分钟讲稿骨架，用你自己 YokeAgent 的真实表名、真实数字写一版讲稿，放进 `yoke-agent/docs/interview/runtime-pitch.md`；② 对着手机计时讲一遍，超过 3 分 30 秒就删内容；③ 改今天的代码：把 run_tool 里的幂等判断删掉，再运行，确认"真实退款次数"变成 2，然后恢复，在讲稿里用这个实验当 Q8 的证据。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI Agent 平台研发岗的技术负责人，面试的第一个问题是"讲讲你做的 Agent Runtime"。我讲完后，请从这些方向挑 5 个深挖，每个追问到我答不上来为止：状态机和并发推进、崩溃恢复、副作用幂等、人工审批、预算与配额、可观测与排查、为什么自研外层 + LangGraph 内层、最难的问题（STAR）。规则：一次只问一个；不要替我总结，也不要给标准答案，只在我讲得含糊时要求我"给一个具体的表结构 / 数字 / 失败案例"；最后指出讲稿里哪一段最没说服力。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 180 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day179](../Day179/README.md) ｜ [总目录](../INDEX.md) ｜ [Day181 →](../Day181/README.md)
