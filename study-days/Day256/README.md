# Day 256 · 设计可暂停恢复的 Agent 系统

> 第 37 周 · 系统设计（上） ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-08-26（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计一个可暂停、可恢复的 Agent 系统：讲清 Checkpoint 存什么、等审批时怎么释放资源、崩溃后谁来接管、副作用怎么不重复，以及"僵尸 Worker"怎么防

**为什么值得学**：长任务、人工审批、Worker 崩溃是 Agent 落地绕不开的三件事，面试官会一路追问到"邮件会不会发两次"；YokeAgent 的 M21（Checkpoint）和 M27（断点续跑）就是这道题的实战答案

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 可暂停恢复的 Agent 系统靠哪五件事？
2. "发完邮件还没存档就崩了"怎么办？
3. 为什么有了租约还要版本号？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Checkpoint | 每执行完一步就把"做到哪了、状态是什么"存进数据库，像游戏存档 |
| 租约 Lease | Worker 领任务时拿一个有过期时间的"占用证"，要定期续约；过期了别人就能接管 |
| 乐观锁 | 写入时带上读到的版本号，版本没变才能写成功，变了说明别人先改过 |
| 副作用 | 对外部世界的真实改动：发邮件、扣款、写别人的系统，做了就收不回 |
| 僵尸 Worker | 以为自己还持有任务、其实租约早就过期的 Worker（卡顿、网络分区后醒来） |

**结论**：可暂停恢复 = **每步写 Checkpoint** + **等待时释放 Worker** + **租约接管** + **副作用幂等** + **版本号防覆盖**。五个缺一个都会出事：没有 Checkpoint 崩溃后从头跑；不释放 Worker 审批三天就占三天；没有租约任务永远卡住；没有幂等邮件发两封；没有版本号，醒过来的旧 Worker 会把新进度写回旧的。

**1. 需求澄清**

- "暂停"有几种来源：用户主动暂停、等人工审批、等外部回调（比如等 CI 跑完）、预算用完等充值。
- 暂停能持续多久？几分钟还是几天（决定状态能不能放内存）。
- 恢复的粒度：从"步"恢复就够，还是要从模型调用中途恢复？（通常按步，模型调用中途断了就重调一次。）
- 哪些工具有副作用？副作用能不能撤销（发邮件不能，创建草稿可以删除）。

**2. 容量估算**：假设每天 20 万任务，30% 有审批，审批平均等待 4 小时。同时处于 waiting 的任务 = 20 万 × 30% ÷ 86400 × 4 × 3600 ≈ **1 万个**。如果等审批时还占着 Worker 协程，就要多 1 万个槽位；释放后它们只是数据库里的 1 万行。每个 Checkpoint 平均 20KB，每天 20 万 × 30 步 × 20KB ≈ 120GB，要只存增量或定期清理中间 Checkpoint。

**3. 架构**

| 组件 | 职责 |
| --- | --- |
| Checkpoint 存储 | PostgreSQL：runs 表存 status / cursor / version，checkpoints 表存每步的状态快照（LangGraph 的 PostgresSaver 也是这个思路） |
| 租约管理 | runs 表加 `owner, lease_until`；Worker 每 10 秒续约；扫描器把过期的任务重新入队 |
| 副作用账本 | `effects(idem_key PRIMARY KEY, result)`，工具执行前先插入，插入失败说明做过了 |
| 恢复入口 | 审批服务、回调接口、用户"继续"按钮，都只做一件事：更新状态并重新入队 |

**4. 数据模型**

```
runs(id, status, cursor, state jsonb, version, owner, lease_until)
checkpoints(run_id, seq, state jsonb, created_at)     -- 可回放、可时间旅行
effects(idem_key PK, run_id, tool, result, created_at) -- idem_key = run_id:step_seq:tool
approvals(run_id, step_seq, approver, decision, comment)
```

**5. 关键流程（今天的代码）**

1. worker-1 跑完 draft，写 checkpoint v1；到审批点，状态改 **waiting**，写 v2，**Worker 释放**。
2. 三天后王经理审批通过：写入 `approved_by`，状态改 pending 重新入队（v3）。任何 Worker 都能接，不需要是原来那个。
3. worker-2 领到任务，**真的发出了邮件**，但还没来得及写 Checkpoint 就卡住了（长 GC、网络分区）。
4. 租约过期，worker-3 接管，从 cursor=2（send_mail）重做。副作用账本里已经有 `r1:send_mail`，所以**跳过发送**，写 v4，再跑 archive 写 v5，succeeded。
5. worker-2 醒来，拿着 v3 的版本号去写回，`UPDATE ... WHERE version = 3` 影响 0 行，**写回被拒绝**。最终邮件账本只有 1 条。

LangGraph 里的对应写法（以 1.3.2 为准）：节点里调用 `interrupt(payload)` 暂停，恢复时 `graph.invoke(Command(resume=...), config)`，同一个 `thread_id` 从 Checkpointer 里读回状态。注意：**恢复时整个节点会从头重新执行**，所以 interrupt 之前的副作用一样要幂等。

**6. 扩展与故障**

- **Checkpoint 太大**：大字段（文件、长文本）放对象存储，Checkpoint 只存引用；只保留最近 N 个和关键节点的快照。
- **恢复时配置已经升级**：Run 绑定启动时的 agent_version，恢复用旧版本，避免新旧 Prompt / 工具混用（M33）。
- **外部副作用不支持幂等**：先写"准备发送"记录，再调用，再写"已发送"；恢复时发现停在"准备发送"，就去对方系统查询确认，或转人工。
- **审批一直没人处理**：设超时，超时后自动拒绝或升级给上级，并通知发起人。

**7. 面试官追问**

- "租约设多长？"→ 比单步最长耗时略长，再配合续约。太短会误判，太长恢复慢；常见 30～60 秒、每 10 秒续约。
- "为什么不用分布式锁？"→ 锁也会过期，过期后旧持有者照样能写；最终都要靠**写入时的版本号 / fencing token** 兜底。
- "Temporal 怎么做的？"→ Workflow 代码确定性重放事件历史，Activity 结果被记录不会重复执行；本质也是事件日志 + 幂等（第 27 周）。

**面试这样答：**我的设计是每执行完一步就写 Checkpoint，记录 cursor、状态和版本号；遇到审批就把状态改成 waiting 并释放 Worker，审批通过后重新入队，任何 Worker 都能从 cursor 接着跑。Worker 领任务要拿租约并定期续约，过期就由别的 Worker 接管。有副作用的工具用 run_id 加步骤号做幂等键，先查账本再执行。为了防止卡住后醒来的旧 Worker 覆盖新进度，写 Checkpoint 时带版本号做乐观锁，版本不对就拒绝。这样即使"发完邮件还没存档就崩了"，接管后也不会重复发送。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day256_pause_resume.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 256        # 打开这一天
node study-days/day.js 256 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day256_pause_resume.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `def load()` |
| 20 | `def save()` |
| 28 | `def do_step()` |
| 36 | `def execute()` |
| 48 | `def commit()` |
| 55 | `def drive()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 可暂停恢复：每步写 Checkpoint（带版本号乐观锁），等审批时释放 Worker，副作用用幂等键防重复
import json
import sqlite3
```

#### 第 2 段 · 原文件第 5～11 行

```python
STEPS = ["draft", "approve", "send_mail", "archive"]
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE runs(run_id TEXT PRIMARY KEY, status TEXT, cursor INT, state TEXT, version INT);
CREATE TABLE effects(idem_key TEXT PRIMARY KEY, result TEXT);   -- 副作用账本
""")
db.execute("INSERT INTO runs VALUES('r1', 'pending', 0, '{}', 0)")
```

#### 第 3 段 · 原文件第 14～17 行

```python
def load(run_id: str) -> tuple[str, int, dict, int]:
    status, cursor, state, version = db.execute(
        "SELECT status, cursor, state, version FROM runs WHERE run_id = ?", (run_id,)).fetchone()
    return status, cursor, json.loads(state), version
```

#### 第 4 段 · 原文件第 20～25 行

```python
def save(run_id: str, version: int, status: str, cursor: int, state: dict) -> bool:
    # 乐观锁：只有版本号没变才能写成功，防止"以为自己还活着"的旧 Worker 覆盖新进度
    cur = db.execute("UPDATE runs SET status=?, cursor=?, state=?, version=version+1 "
                     "WHERE run_id=? AND version=?",
                     (status, cursor, json.dumps(state, ensure_ascii=False), run_id, version))
    return cur.rowcount == 1
```

#### 第 5 段 · 原文件第 28～33 行

```python
def do_step(run_id: str, step: str) -> str:
    if step != "send_mail":
        return f"{step} ok"
    inserted = db.execute("INSERT OR IGNORE INTO effects VALUES(?, '已发送')",
                          (f"{run_id}:send_mail",)).rowcount
    return "真的发出 1 封邮件" if inserted else "幂等键已存在，跳过发送"
```

#### 第 6 段 · 原文件第 36～45 行

```python
def execute(worker: str, run_id: str) -> tuple | None:
    status, cursor, state, version = load(run_id)
    if status in ("waiting", "succeeded"):
        return None
    step = STEPS[cursor]
    if step == "approve" and "approved_by" not in state:
        save(run_id, version, "waiting", cursor, state)
        print(f"[{worker}] 到达审批点，状态 waiting，Worker 释放")
        return None
    return version, cursor, state, step, do_step(run_id, step)   # 已执行，还没写 Checkpoint
```

#### 第 7 段 · 原文件第 48～52 行

```python
def commit(worker: str, run_id: str, pending: tuple) -> None:
    version, cursor, state, step, result = pending
    status = "succeeded" if cursor + 1 == len(STEPS) else "running"
    ok = save(run_id, version, status, cursor + 1, {**state, step: result})
    print(f"[{worker}] {step}: {result} -> {f'checkpoint v{version + 1}' if ok else '写回被拒绝（版本已变）'}")
```

#### 第 8 段 · 原文件第 55～57 行

```python
def drive(worker: str, run_id: str) -> None:
    while (pending := execute(worker, run_id)) is not None:
        commit(worker, run_id, pending)
```

#### 第 9 段 · 原文件第 60～70 行

```python
drive("worker-1", "r1")
status, cursor, state, version = load("r1")
save("r1", version, "pending", cursor + 1, {**state, "approved_by": "王经理"})   # 三天后审批通过
print("审批通过，重新入队")
stale = execute("worker-2", "r1")        # worker-2 发完邮件后卡住（网络分区 / 长 GC），没来得及写 Checkpoint
print("worker-2 卡住，租约过期，worker-3 接管")
drive("worker-3", "r1")
commit("worker-2", "r1", stale)          # worker-2 醒来想写回旧进度
status, cursor, state, version = load("r1")
print("最终:", status, f"v{version}", "| 邮件账本:", db.execute("SELECT COUNT(*) FROM effects").fetchone()[0], "条")
print("state:", state)
```

### 参考输出（你的程序最后应该打印出这些）

```text
[worker-1] draft: draft ok -> checkpoint v1
[worker-1] 到达审批点，状态 waiting，Worker 释放
审批通过，重新入队
worker-2 卡住，租约过期，worker-3 接管
[worker-3] send_mail: 幂等键已存在，跳过发送 -> checkpoint v4
[worker-3] archive: archive ok -> checkpoint v5
[worker-2] send_mail: 真的发出 1 封邮件 -> 写回被拒绝（版本已变）
最终: succeeded v5 | 邮件账本: 1 条
state: {'draft': 'draft ok', 'approved_by': '王经理', 'send_mail': '幂等键已存在，跳过发送', 'archive': 'archive ok'}
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，最后打印的"邮件账本"有几条？

- A. 0 条
- B. 1 条
- C. 2 条

<details><summary>答案与解析</summary>

**正确答案：B**。worker-2 真的发了一次，worker-3 重做 send_mail 时幂等键已存在，跳过发送，所以只有 1 条。

</details>

### 2. 先作答

# worker-2 醒来后调用 commit()，结果是？

- A. checkpoint v4
- B. 写回被拒绝（版本已变）
- C. 抛出异常

<details><summary>答案与解析</summary>

**正确答案：B**。worker-2 持有的版本是 v3，此时库里已经是 v5，UPDATE ... WHERE version=3 影响 0 行，写回被拒绝。

</details>

### 3. 先作答

# 最终打印的状态和版本是？

- A. succeeded v5
- B. succeeded v4
- C. waiting v2

<details><summary>答案与解析</summary>

**正确答案：A**。v1 draft、v2 waiting、v3 审批通过、v4 send_mail、v5 archive 并 succeeded。

</details>

### 4. 先作答

LangGraph 里用 interrupt() 暂停，恢复时节点会怎么执行？

- A. 从 interrupt 那一行接着往下
- B. 整个节点从头重新执行，interrupt 返回 resume 的值
- C. 跳过这个节点

<details><summary>答案与解析</summary>

**正确答案：B**。所以 interrupt 之前的代码不能有不幂等的副作用，或者把副作用放到单独的节点里。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 可暂停恢复的 Agent 系统靠哪五件事？</summary>

每步写 Checkpoint；等待时释放 Worker；租约 + 续约，过期由别人接管；副作用用幂等键记账；写 Checkpoint 带版本号防止旧 Worker 覆盖。

</details>

<details><summary>2. "发完邮件还没存档就崩了"怎么办？</summary>

接管的 Worker 会重做这一步，但工具执行前先查副作用账本（idem_key = run_id:步骤），已存在就跳过；外部系统不支持幂等时先记"准备发送"，恢复时去对方系统确认。

</details>

<details><summary>3. 为什么有了租约还要版本号？</summary>

租约过期后旧 Worker 并不知道，醒来照样会写；只有写入时校验版本号（fencing token）才能真正拒绝它。

</details>

## 动手任务

1. 给今天的代码加"租约"：runs 表加 `owner, lease_until`，用一个整数变量模拟时钟；worker-3 只有在 `now > lease_until` 时才能接管，否则打印"任务仍被 worker-2 持有"。
2. 加一个审批超时：waiting 超过 72 小时自动改为 cancelled，并打印原因。
3. 用三句话写下：LangGraph 的 interrupt 恢复时为什么要求节点幂等。

交付：修改后的代码和输出、三句话的说明。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在练系统设计题"设计一个可暂停恢复的 Agent 系统"，我的方案是 Checkpoint + 等待时释放 Worker + 租约接管 + 副作用幂等 + 版本号乐观锁（下面粘贴细节）。请你扮演面试官，用故障场景连环追问：Worker 在不同位置崩溃会怎样、租约时间怎么定、外部系统不支持幂等怎么办、恢复时 Agent 配置已经升级怎么办、Checkpoint 太大怎么办。一次一个场景，我答完你只说漏了什么，不直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 256 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day255](../Day255/README.md) ｜ [总目录](../INDEX.md) ｜ [Day257 →](../Day257/README.md)
