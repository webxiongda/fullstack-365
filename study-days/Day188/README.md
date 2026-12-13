# Day 188 · 项目 M27：任务状态机与断点续跑

> 第 27 周 · 持久化执行 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-06-19（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M27：给 YokeAgent 实现 Run 状态机 + 租约/心跳 + 幂等键 + 事件日志，Worker 崩溃或卡死后由其他 Worker 接管，副作用不重复

**为什么值得学**：这是 YokeAgent 从"单进程 Demo"变成"可以多 Worker 部署的平台"的关键一步；面试讲法：用数据库行锁 + 心跳做任务租约，Worker 挂了租约过期别人接手，幂等键保证接手后不重复执行副作用

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. M27 的租约机制怎么工作？
2. 为什么有了租约还要 fencing token？
3. M27 的四条验收标准？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M27：任务状态机与断点续跑**，技术栈 **PostgreSQL + 幂等键**。交付：Run 状态机（pending / running / waiting / succeeded / failed / cancelled），Worker 崩溃后由其他 Worker 接管。验收标准（和"项目"页一致）：① 非法状态转换会被拒绝（有测试）；② Worker 心跳超时后任务被重新领取；③ 有副作用的工具调用带幂等键，重复执行不产生重复效果；④ 每次状态变化写事件日志。下面 7 步按顺序做。

**第 1 步：表结构（20 分钟）**

```
ALTER TABLE runs
  ADD COLUMN status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','running','waiting','succeeded','failed','cancelled')),
  ADD COLUMN owner text,                 -- 当前持有租约的 Worker
  ADD COLUMN lease_until timestamptz,    -- 租约到期时间
  ADD COLUMN version int NOT NULL DEFAULT 0,   -- 每次被领取 +1，当 fencing token 用
  ADD COLUMN next_step int NOT NULL DEFAULT 0;
CREATE INDEX runs_claimable ON runs (lease_until) WHERE status IN ('pending', 'running');
CREATE TABLE run_events (seq bigserial PRIMARY KEY, run_id uuid, at timestamptz DEFAULT now(), msg text);
CREATE TABLE idempotency_keys (key text PRIMARY KEY, result jsonb, created_at timestamptz DEFAULT now());
```

**坑**：Alembic 迁移（第 6 周）里给存量数据设好默认值；部分索引只覆盖可领取的行，表再大领取也快。

**第 2 步：状态机模块 + 测试（30 分钟）**：把第 184 天的转换表放进 `runtime/state_machine.py`，所有状态变化只走一个函数，函数内部"条件更新 + 写事件"在同一个事务里。pytest 参数化穷举所有 (状态, 目标) 组合，覆盖验收 ①。

**第 3 步：领取任务（30 分钟）**：一条 SQL 同时完成"找到可领的 + 加锁 + 写租约"：

```
UPDATE runs SET owner = $1, lease_until = now() + interval '30 seconds', version = version + 1
WHERE id = (
  SELECT id FROM runs
  WHERE status = 'pending' OR (status = 'running' AND lease_until < now())
  ORDER BY created_at
  FOR UPDATE SKIP LOCKED          -- 多个 Worker 同时领取时互不阻塞，各拿各的
  LIMIT 1
)
RETURNING id, version, next_step, status;
```

**关键点**：`SKIP LOCKED` 让被别人锁住的行直接跳过，不会排队等锁。时间一律用数据库的 `now()`，不用 Worker 本地时间，避免机器之间时钟不一致。

**第 4 步：心跳续约（30 分钟）**：Worker 执行期间起一个后台 asyncio 任务，每 10 秒续一次租约（租约 30 秒，心跳间隔约为租约的 1/3，允许丢两次心跳）：

```
UPDATE runs SET lease_until = now() + interval '30 seconds'
WHERE id = $1 AND version = $2;   -- 影响行数为 0：说明已经被别人接管，立刻停止执行
```

**坑**：续约失败一定要让主任务停下（cancel 正在执行的步骤），否则两个 Worker 会同时跑同一个 Run。

**第 5 步：fencing token（20 分钟）**：租约只能保证"过期后别人能领"，挡不住"旧 Worker 卡了 40 秒又醒过来继续写"。所以每次写进度、写结果都带上领取时拿到的 `version`：`WHERE id = $1 AND version = $2`。被接管后 version 已经变了，旧 Worker 的写入全部作废。今天代码里 A 醒来提交返回 False 就是这个效果。

**第 6 步：副作用工具接幂等键（30 分钟）**：Runtime 在调用标记了 `side_effect=True` 的工具时注入 `idempotency_key = f"{run_id}:{step}:{tool}"`；工具先查 `idempotency_keys`，有就直接返回记录的结果。B 接管后重做第 1 步 send_email 时命中幂等，邮件总共只发了 1 封，覆盖验收 ③。

**第 7 步：接管测试（20 分钟）**：用**可注入的假时钟**（函数参数传 `now`，或者测试里用 PostgreSQL 时把 `lease_until` 直接改成过去的时间）写 4 个测试：非法转换被拒绝；A 领取后不续约，时间推到租约之后 B 能领到、从 next_step 继续；B 接管后 A 的提交失败；send_email 只执行一次且事件日志条数正确。

下面的代码是整个闭环的**最小可运行版本**（sqlite3 + 假时钟）：A 做完第 0 步、发完邮件后卡死；t=20 时租约（到 40）还没过期，B 领不到；t=45 B 接管，从第 1 步开始，邮件幂等命中；t=50 A 醒来提交失败；已成功的 Run 再改成 running 被拒绝；事件日志 5 条。sqlite 没有 `SKIP LOCKED`，用单条 `UPDATE ... RETURNING` 代替。

**常见坑汇总**：用 Worker 本地时间判断租约；续约失败后任务还在跑；只有租约没有 fencing，旧 Worker 醒来覆盖新结果；幂等键用 uuid；状态变化和事件日志不在一个事务里；waiting 状态还占着租约（等审批时应释放 owner，恢复时重新领取）。

**面试这样答：**我用数据库行锁加心跳做任务租约：Worker 用 FOR UPDATE SKIP LOCKED 领取 Run，写入 owner、lease_until，并把 version 加一；执行中每做完一步续约，Worker 挂了租约过期，别的 Worker 就能重新领取，从 next_step 继续。为了防止卡住的旧 Worker 醒来乱写，所有写入都带领取时的 version 当 fencing token。接手后会重做崩溃窗口里的那一步，所以副作用工具带 run_id、步骤和工具名组成的幂等键，重复执行不产生重复效果；每次状态变化都在同一事务里写事件日志，四条验收都有测试覆盖。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day188_m27_lease.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 188        # 打开这一天
node study-days/day.js 188 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day188_m27_lease.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 18 | `def log()` |
| 22 | `def set_status()` |
| 30 | `def claim()` |
| 46 | `def commit_step()` |
| 53 | `def do_step()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# M27 最小闭环：状态机 + 租约/心跳 + fencing 版本号 + 幂等键 + 事件日志（sqlite3 + 假时钟）
import sqlite3
```

#### 第 2 段 · 原文件第 4～15 行

```python
LEASE = 30                                   # 租约 30 秒，Worker 每做完一步续一次
STEPS = ["search", "send_email", "summarize"]
ALLOWED = {("pending", "running"), ("running", "succeeded"),
           ("running", "failed"), ("pending", "cancelled"), ("running", "cancelled")}
db = sqlite3.connect(":memory:", isolation_level=None)
db.executescript("""
CREATE TABLE runs (id TEXT PRIMARY KEY, status TEXT, owner TEXT, lease_until INT, version INT, next_step INT);
CREATE TABLE events (seq INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT, at INT, msg TEXT);
CREATE TABLE idem (key TEXT PRIMARY KEY, result TEXT);
INSERT INTO runs VALUES ('r1', 'pending', NULL, 0, 0, 0);
""")
emails_sent: list[str] = []
```

#### 第 3 段 · 原文件第 18～19 行

```python
def log(run_id: str, now: int, msg: str) -> None:
    db.execute("INSERT INTO events (run_id, at, msg) VALUES (?, ?, ?)", (run_id, now, msg))
```

#### 第 4 段 · 原文件第 22～27 行

```python
def set_status(run_id: str, to: str, now: int) -> None:
    cur = db.execute("SELECT status FROM runs WHERE id = ?", (run_id,)).fetchone()[0]
    if (cur, to) not in ALLOWED:
        raise ValueError(f"非法转换 {cur} -> {to}")
    db.execute("UPDATE runs SET status = ? WHERE id = ?", (to, run_id))
    log(run_id, now, f"{cur} -> {to}")
```

#### 第 5 段 · 原文件第 30～43 行

```python
def claim(worker: str, now: int) -> tuple[str, int, int] | None:
    # 领取：pending 的，或者 running 但租约已过期的（原 Worker 大概率挂了）
    row = db.execute("""UPDATE runs SET owner = ?, lease_until = ?, version = version + 1
        WHERE id = (SELECT id FROM runs WHERE status = 'pending' OR (status = 'running' AND lease_until < ?) LIMIT 1)
        RETURNING id, version, next_step, status""", (worker, now + LEASE, now)).fetchone()
    if row is None:
        return None
    run_id, version, step, status = row
    if status == "pending":
        set_status(run_id, "running", now)
    else:
        log(run_id, now, "租约过期，原 Worker 视为失联")
    log(run_id, now, f"{worker} 领取 version={version} 从第 {step} 步开始")
    return run_id, version, step
```

#### 第 6 段 · 原文件第 46～50 行

```python
def commit_step(run_id: str, version: int, step: int, now: int) -> bool:
    # fencing：带着领取时的 version 写，被别人接管后 version 变了，旧 Worker 的写入全部作废
    n = db.execute("UPDATE runs SET next_step = ?, lease_until = ? WHERE id = ? AND version = ?",
                   (step + 1, now + LEASE, run_id, version)).rowcount
    return n == 1
```

#### 第 7 段 · 原文件第 53～60 行

```python
def do_step(run_id: str, step: int) -> str:
    key = f"{run_id}:{step}:{STEPS[step]}"   # 幂等键：run + 步骤位置，重做时不变
    if (hit := db.execute("SELECT result FROM idem WHERE key = ?", (key,)).fetchone()):
        return f"{hit[0]}（幂等命中，未重复执行）"
    if STEPS[step] == "send_email":
        emails_sent.append(key)
    db.execute("INSERT INTO idem VALUES (?, ?)", (key, f"{STEPS[step]} ok"))
    return f"{STEPS[step]} ok"
```

#### 第 8 段 · 原文件第 63～78 行

```python
run_id, va, _ = claim("worker-a", now=0)
print("A:", do_step(run_id, 0), "| 提交", commit_step(run_id, va, 0, now=10))
print("A:", do_step(run_id, 1), "| 然后卡死（GC 停顿 / 网络分区），没来得及提交")
print("t=20 B 尝试领取:", claim("worker-b", now=20))                 # 租约到 40，还没过期
run_id, vb, step = claim("worker-b", now=45)
for s in range(step, len(STEPS)):
    print("B:", do_step(run_id, s), "| 提交", commit_step(run_id, vb, s, now=45 + s))
set_status(run_id, "succeeded", now=48)
print("t=50 A 醒来提交第 1 步:", commit_step(run_id, va, 1, now=50))
try:
    set_status(run_id, "running", now=51)
except ValueError as e:
    print("拒绝:", e)
print("邮件实际发送:", len(emails_sent), "封")
for row in db.execute("SELECT seq, at, msg FROM events"):
    print("  event", row)
```

### 参考输出（你的程序最后应该打印出这些）

```text
A: search ok | 提交 True
A: send_email ok | 然后卡死（GC 停顿 / 网络分区），没来得及提交
t=20 B 尝试领取: None
B: send_email ok（幂等命中，未重复执行） | 提交 True
B: summarize ok | 提交 True
t=50 A 醒来提交第 1 步: False
拒绝: 非法转换 succeeded -> running
邮件实际发送: 1 封
  event (1, 0, 'pending -> running')
  event (2, 0, 'worker-a 领取 version=1 从第 0 步开始')
  event (3, 45, '租约过期，原 Worker 视为失联')
  event (4, 45, 'worker-b 领取 version=2 从第 1 步开始')
  event (5, 48, 'running -> succeeded')
```

## 本周项目里程碑 M27

**任务状态机与断点续跑** ｜ 技术栈：PostgreSQL + 幂等键

Run 状态机（pending / running / waiting / succeeded / failed / cancelled），Worker 崩溃后由其他 Worker 接管

验收标准：

- [ ] 非法状态转换会被拒绝（有测试）
- [ ] Worker 心跳超时后任务被重新领取
- [ ] 有副作用的工具调用带幂等键，重复执行不产生重复效果
- [ ] 每次状态变化写事件日志

**面试讲法**：用数据库行锁 + 心跳做任务租约，Worker 挂了租约过期，别的 Worker 接手；幂等键保证接手后不重复执行副作用。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，t=20 时 B 尝试领取，结果？

- A. ('r1', 2, 1)
- B. None
- C. 抛出异常

<details><summary>答案与解析</summary>

**正确答案：B**。A 在 t=10 提交时把租约续到 40，t=20 时还没过期，r1 不满足领取条件，返回 None。

</details>

### 2. 先作答

# t=50 A 醒来，带着 version=1 提交第 1 步，结果？

- A. True，覆盖 B 的进度
- B. False，version 已经是 2，写入作废
- C. 抛出 IllegalTransition

<details><summary>答案与解析</summary>

**正确答案：B**。B 在 t=45 领取时 version 变成 2，A 的 WHERE version = 1 不再匹配，这就是 fencing token。

</details>

### 3. 先作答

# 整个过程邮件实际发送几封？

- A. 0 封
- B. 1 封
- C. 2 封

<details><summary>答案与解析</summary>

**正确答案：B**。A 发了一次并写了幂等记录；B 重做第 1 步时幂等键 r1:1:send_email 命中，没有再发。

</details>

### 4. 先作答

心跳间隔一般怎么设？

- A. 和租约一样长
- B. 约为租约时长的 1/3，丢一两次心跳也不会误判
- C. 越长越好，减少数据库压力

<details><summary>答案与解析</summary>

**正确答案：B**。间隔等于租约时，一次网络抖动就会过期被接管；1/3 左右留出了容错空间。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M27 的租约机制怎么工作？</summary>

Worker 领取时写 owner 和 lease_until，执行中定期心跳续约；租约过期说明 Worker 失联，其他 Worker 可以重新领取并从 next_step 继续。

</details>

<details><summary>2. 为什么有了租约还要 fencing token？</summary>

旧 Worker 可能只是卡住，醒来后继续写；每次领取 version+1，所有写入带 version 条件，被接管后旧写入全部作废。

</details>

<details><summary>3. M27 的四条验收标准？</summary>

非法状态转换被拒绝（有测试）、心跳超时后任务被重新领取、副作用工具带幂等键不重复、每次状态变化写事件日志。

</details>

## 动手任务

按上面 7 步完成 M27，提交到 YokeAgent 仓库，并在 README 加一节"任务租约与断点续跑"，画出 A 卡死、B 接管、A 醒来写入失败的时序。**验收标准**（和"项目"页一致）：① 非法状态转换会被拒绝（有测试）；② Worker 心跳超时后任务被重新领取；③ 有副作用的工具调用带幂等键，重复执行不产生重复效果；④ 每次状态变化写事件日志。跑一遍 `uv run pytest -q`，4 个测试都通过后截图。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M27：Run 状态机、FOR UPDATE SKIP LOCKED 领取、心跳续约、fencing version、副作用幂等键和事件日志。下面是领取 SQL、心跳代码、工具幂等实现和测试（粘贴）。请按大厂 Code Review 的标准指出问题：时钟来源、续约失败后的处理、fencing 是否覆盖所有写入、waiting 状态是否释放租约、测试是否真的模拟了崩溃。只列问题和原因，让我自己改，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 188 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day187](../Day187/README.md) ｜ [总目录](../INDEX.md) ｜ [Day189 →](../Day189/README.md)
