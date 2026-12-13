# Day 246 · 持久化执行与幂等高频题

> 第 36 周 · Agent 工程化面试串讲 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-08-16（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 30 秒答清持久化执行的 10 道高频题（状态机、断点续跑、幂等键、租约、Temporal、事件溯源），并用一段代码演示"副作用做完、检查点没写就崩了"时为什么邮件只发一次

**为什么值得学**："任务跑到一半崩了怎么办"几乎是 Agent 平台岗必问的第一道工程题；能用 M27 的状态机和幂等键回答，比背概念有说服力

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 持久化执行的核心公式？
2. 副作用做完、检查点没写就崩了怎么办？
3. 老 Worker 卡住后又醒来怎么防止它乱写？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 持久化执行 Durable Execution | 任务的每一步进度都存下来，进程崩了、机器重启了，换一个 Worker 能从断点接着跑 |
| 检查点 Checkpoint | 某一步完成后存下的记录：这一步的输入、输出和当时的状态 |
| 幂等 Idempotent | 同一个操作做一次和做多次，效果一样。重复扣款、重复发邮件就是不幂等 |
| 租约 Lease | Worker 领任务时拿到的"限时占用权"，要定期续期（心跳），过期没续就允许别人接手 |
| 乐观锁 | 更新时带上读到的版本号：`WHERE version = ?`，版本变了说明别人先改了，这次更新失败 |

**结论**：持久化执行的面试题都围绕一句话：**至少执行一次（at-least-once）+ 幂等 = 效果上恰好一次**。崩溃后重跑不可避免，所以要做三件事：① 用状态机和租约保证同一时刻只有一个 Worker 在跑这个任务；② 每步完成就写检查点，恢复时跳过已完成的步骤；③ 有副作用的步骤带幂等键，重做也不会产生第二次效果。

**今天代码演示了什么**：第 1 次执行时 send_email 已经发出（msg-1），还没写检查点进程就被 kill；恢复任务把 Run 标成 interrupted；worker-B 和 worker-C 用同一个版本号抢，只有 B 抢到；B 续跑时 plan、search 直接跳过，send_email 带着同一个幂等键 `r1:send_email` 再调一次，邮件服务返回上次的结果，**实际只发了 1 封**；最后 C 想把已成功的 Run 改回 running，被状态机拒绝。

#### 高频题

**Q1. Agent 长任务和普通 HTTP 请求有什么不同？会遇到哪些问题？**

**30 秒答：**普通请求几百毫秒，失败了让客户端重试；Agent 任务几分钟到几小时，中间会遇到进程崩溃、发布重启、模型限流、等待人工审批。所以不能在请求线程里跑，要放进任务队列异步执行，进度存在数据库里，前端通过 SSE 看进度。

- 追问：发布新版本时正在跑的任务怎么办？→ 优雅停机：Worker 收到 SIGTERM 后不再领新任务，当前步骤做完写好检查点再退出；超过宽限期的由租约过期机制接管。
- 追问：任务等人工审批三天怎么办？→ 状态改成 waiting，释放 Worker，审批回调再把它放回队列，等待期间不占任何资源。

**Q2. 任务状态机怎么设计？为什么要限制状态迁移？**

**30 秒答：**状态有 pending、running、waiting（等审批或外部回调）、succeeded、failed、cancelled，再加一个 interrupted 表示崩溃待恢复。用一张允许迁移表约束，终态不能再变；更新时带版本号做乐观锁。限制迁移是为了防止并发和重复消息把状态改乱，比如已经成功的任务被一条迟到的重试消息改回 running。

- 追问：状态存在哪？→ PostgreSQL 的 runs 表，status + version + lease_until + worker_id；状态变化同时写一条事件，前端和审计都看事件。
- 追问：cancelled 和 failed 区别？→ cancelled 是用户主动取消，不重试；failed 是重试用完仍失败，可以人工重跑。

**Q3. 断点续跑怎么做？检查点存什么？**

**30 秒答：**每完成一步就写一条 step 记录：步骤编号、输入、输出、状态快照，和状态更新放在同一个事务里。恢复时按 run_id 读出已完成的步骤，跳过它们，从第一个未完成的步骤继续。LLM 调用的结果也要存，否则重跑时模型可能给出不同的回答，后面的步骤就对不上了。

- 追问：状态很大怎么办？→ 快照存对象存储，表里只存引用；或者只存增量，每 N 步存一次完整快照。
- 追问：用 LangGraph 怎么做？→ checkpointer 在每个 super-step 后存状态，用同一个 thread_id 再次 invoke 就从断点继续（第 21 周）。

**Q4. 什么是幂等？Agent 里哪些地方要幂等键？**

**30 秒答：**同一个操作执行多次和执行一次效果相同。三个地方要做：① 创建任务的 API，客户端带 Idempotency-Key，重复提交返回同一个 run；② 有副作用的工具调用，用 run_id 加 step_id 作为键，发邮件、扣款、建工单都带上；③ 队列消费，同一条消息投递两次只处理一次。

- 追问：幂等键存多久？→ 至少覆盖最长重试窗口，一般 24 小时到 7 天，存键和结果，重复请求直接返回存下的结果。
- 追问：键用随机 UUID 行不行？→ 不行，重试时必须是同一个键，所以要从业务上确定地生成，比如 run_id:step_id。

**Q5. 副作用已经执行了，检查点还没写就崩了，怎么办？**

**30 秒答：**这正是今天代码演示的情况。重跑这一步是不可避免的，关键是让重跑无害：调用外部系统时带幂等键，对方按键去重返回上次结果。对方不支持幂等键时，执行前先写一条"准备执行"的记录，恢复时看到这条记录就先去对方系统查询是否已经成功，再决定要不要重做。

- 追问：查询也查不到怎么办？→ 标记为需要人工确认，不能自动重做高风险操作（比如付款）。
- 追问：这叫什么模式？→ 发件箱 Outbox 和"先记意图再执行"，本质都是把"做没做"变成可以查询的状态。

**Q6. 两个 Worker 同时恢复同一个任务怎么办？**

**30 秒答：**领任务要互斥。一种是数据库行锁：`SELECT ... FOR UPDATE SKIP LOCKED` 领任务，写入 worker_id 和 lease_until，Worker 定期心跳续租，租约过期才允许别人接手。另一种是乐观锁：带版本号更新，只有一个人能成功。今天代码用的是乐观锁，B 抢到、C 失败。

- 追问：老 Worker 其实没死，只是卡了很久又醒过来怎么办？→ 用 fencing token：每次接手版本号加一，写检查点时带上版本号，老 Worker 的版本已经过期，写入会被拒绝。
- 追问：心跳间隔和租约时长怎么定？→ 租约是心跳间隔的 3 倍左右，比如每 10 秒心跳、租约 30 秒，容忍偶尔一两次心跳丢失。

**Q7. Temporal 的 Workflow 和 Activity 有什么区别？为什么 Workflow 代码必须是确定的？**

**30 秒答：**Workflow 是编排逻辑，Activity 是真正干活的步骤，比如调模型、调工具。Temporal 恢复 Workflow 的方式是按事件历史重放代码，所以 Workflow 里不能直接读当前时间、生成随机数、做网络请求，否则重放结果和第一次不一致。有副作用和不确定的操作都放进 Activity，Activity 有自己的超时和重试策略，结果记进历史。

- 追问：LLM 调用放哪？→ 放 Activity，返回结果写进历史，重放时直接用历史里的结果，不会重新调模型。
- 追问：为什么 YokeAgent 没直接用 Temporal？→ 要多维护一套集群，现阶段任务量用 PostgreSQL 状态机 + 租约够用；但设计上按 Workflow / Activity 的思路拆分，规模上来可以迁移。（按你自己的实际选择回答）

**Q8. 事件溯源是什么？和执行日志、快照怎么配合？**

**30 秒答：**只追加地记录发生过的事件（run_created、step_started、tool_called、step_succeeded），当前状态由事件依次计算出来，事件日志才是真实来源。好处是能完整回放和审计，前端断线重连也是按事件序号补发。事件多了重算慢，就定期存快照，恢复时从最近的快照开始重放后面的事件。

- 追问：事件格式改了怎么办？→ 事件带版本号，读的时候做升级转换，老事件不改写。
- 追问：和 Temporal 的关系？→ Temporal 的事件历史就是事件溯源，重放恢复是同一个思路。

**Q9. LangGraph 的 checkpoint 和自研状态机怎么分工？**

**30 秒答：**LangGraph 管图内部：每个 super-step 存状态，支持 interrupt 等人工、按 thread_id 恢复。平台层的状态机管 Run 的生命周期：排队、租约、取消、计费、审计。两者通过 run_id 关联：Worker 领到 Run 后用 thread_id 等于 run_id 调用图。

- 追问：两边状态不一致怎么办？→ 以平台的 Run 表为准，图的 checkpoint 是执行细节；恢复时先看 Run 状态再决定是否恢复图。

**Q10. 你怎么测试"崩溃后能恢复"？**

**30 秒答：**做故障注入测试：在每一步执行完、写检查点之前，模拟进程被 kill，再启动恢复流程，断言三件事：最终状态是 succeeded、所有步骤都有检查点、每个副作用只发生一次。今天的代码就是一个最小例子，CI 里可以对每个步骤位置都跑一遍。

- 追问：真实环境怎么验证？→ 预发环境压测时随机 kill Worker（混沌测试），看任务成功率和重复副作用的数量。

**前端类比**：幂等键就像表单提交时防止双击的 requestId，后端看到同一个 id 直接返回上次的结果；检查点像你在长表单里每填完一步就存草稿，刷新页面能接着填。

**面试这样答：**（以"任务跑到一半崩了怎么办"为例）我们按至少执行一次加幂等来设计。Run 有明确的状态机，Worker 用数据库行锁加心跳拿租约，崩了租约过期由别的 Worker 接手，乐观锁和 fencing token 保证同一时刻只有一个执行者；每步完成就和状态更新一起写检查点，恢复时跳过已完成步骤，LLM 的结果也存下来不重新调；有副作用的工具用 run_id 加 step_id 作为幂等键，对方按键去重，所以就算副作用做完还没写检查点就崩了，重做也只会发生一次。我用故障注入测试在每一步之后模拟崩溃来验证。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day246_durable.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 246        # 打开这一天
node study-days/day.js 246 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day246_durable.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 16 | `def transit()` |
| 27 | `def send_email()` |
| 34 | `def execute()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 面试串讲演示：状态机 + 乐观锁抢任务 + 步骤检查点 + 幂等键，模拟"副作用做完、检查点没写就崩了"
import sqlite3
```

#### 第 2 段 · 原文件第 4～13 行

```python
ALLOWED = {"pending": {"running"}, "running": {"succeeded", "failed", "interrupted"},
           "interrupted": {"running"}, "succeeded": set(), "failed": set()}
STEPS = ["plan", "search", "send_email", "summarize"]
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE runs(id TEXT PRIMARY KEY, status TEXT, version INT);
CREATE TABLE steps(run_id TEXT, step TEXT, output TEXT, PRIMARY KEY(run_id, step));
INSERT INTO runs VALUES('r1', 'pending', 0);
""")
mailbox: dict[str, str] = {}          # 外部邮件服务：按幂等键去重（真实场景是对方 API 的 Idempotency-Key）
```

#### 第 3 段 · 原文件第 16～24 行

```python
def transit(run_id: str, to: str, worker: str) -> bool:
    status, ver = db.execute("SELECT status, version FROM runs WHERE id=?", (run_id,)).fetchone()
    if to not in ALLOWED[status]:
        print(f"  {worker}: 非法迁移 {status} -> {to}，拒绝")
        return False
    cur = db.execute("UPDATE runs SET status=?, version=version+1 WHERE id=? AND version=?", (to, run_id, ver))
    ok = cur.rowcount == 1                # 乐观锁：版本号变了说明别人先改了
    print(f"  {worker}: {status} -> {to} {'成功' if ok else '失败（版本冲突）'}")
    return ok
```

#### 第 4 段 · 原文件第 27～31 行

```python
def send_email(key: str, body: str) -> str:
    if key in mailbox:
        return f"重复请求，返回上次结果（{mailbox[key]}）"
    mailbox[key] = f"msg-{len(mailbox) + 1}"
    return f"已发送 {mailbox[key]}"
```

#### 第 5 段 · 原文件第 34～45 行

```python
def execute(run_id: str, worker: str, crash_at: str | None) -> None:
    done = {s for (s,) in db.execute("SELECT step FROM steps WHERE run_id=?", (run_id,))}
    for step in STEPS:
        if step in done:
            print(f"  {step}: 跳过（检查点已有）")
            continue
        out = send_email(f"{run_id}:{step}", "周报") if step == "send_email" else f"{step} ok"
        print(f"  {step}: {out}")
        if step == crash_at:
            raise RuntimeError("进程被 kill")        # 副作用已经发生，检查点还没写
        db.execute("INSERT INTO steps VALUES(?, ?, ?)", (run_id, step, out))   # 写检查点
    transit(run_id, "succeeded", worker)
```

#### 第 6 段 · 原文件第 48～63 行

```python
print("第 1 次执行:")
transit("r1", "running", "worker-A")
try:
    execute("r1", "worker-A", crash_at="send_email")
except RuntimeError as e:
    print("  崩溃:", e)
    transit("r1", "interrupted", "recovery")      # 真实场景：租约过期后由恢复任务标记
print("两个 worker 同时抢恢复:")
_, ver = db.execute("SELECT status, version FROM runs WHERE id='r1'").fetchone()
for w in ["worker-B", "worker-C"]:                # 两人读到的是同一个版本号
    cur = db.execute("UPDATE runs SET status='running', version=version+1 WHERE id='r1' AND version=?", (ver,))
    print(f"  {w}: {'抢到' if cur.rowcount else '没抢到'}")
print("worker-B 续跑:")
execute("r1", "worker-B", crash_at=None)
transit("r1", "running", "worker-C")
print("邮件实际发送次数:", len(mailbox))
```

#### 第 7 段 · 原文件第 64～65 行

```python
print("最终:", db.execute("SELECT status, version FROM runs").fetchone(),
      [s for (s,) in db.execute("SELECT step FROM steps ORDER BY rowid")])
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 次执行:
  worker-A: pending -> running 成功
  plan: plan ok
  search: search ok
  send_email: 已发送 msg-1
  崩溃: 进程被 kill
  recovery: running -> interrupted 成功
两个 worker 同时抢恢复:
  worker-B: 抢到
  worker-C: 没抢到
worker-B 续跑:
  plan: 跳过（检查点已有）
  search: 跳过（检查点已有）
  send_email: 重复请求，返回上次结果（msg-1）
  summarize: summarize ok
  worker-B: running -> succeeded 成功
  worker-C: 非法迁移 succeeded -> running，拒绝
邮件实际发送次数: 1
最终: ('succeeded', 4) ['plan', 'search', 'send_email', 'summarize']
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，"邮件实际发送次数"是？

- A. 0
- B. 1
- C. 2

<details><summary>答案与解析</summary>

**正确答案：B**。第 1 次执行发出了 msg-1；续跑时带同一个幂等键 r1:send_email，邮件服务返回上次结果，没有再发。

</details>

### 2. 先作答

# worker-B 和 worker-C 用同一个版本号抢恢复，结果？

- A. 两个都抢到
- B. B 抢到，C 没抢到
- C. 都没抢到

<details><summary>答案与解析</summary>

**正确答案：B**。B 的 UPDATE 成功后 version 加 1，C 带着旧版本号 WHERE version=? 匹配不到行，rowcount 为 0。

</details>

### 3. 先作答

# 最终那行输出的 version 是？

- A. 3
- B. 4
- C. 5

<details><summary>答案与解析</summary>

**正确答案：B**。pending→running、running→interrupted、B 抢到（interrupted→running）、running→succeeded，共 4 次成功更新；C 的非法迁移被拒绝没有加版本。

</details>

### 4. 先作答

幂等键用 uuid4() 每次调用时随机生成，可以吗？

- A. 可以，UUID 不会重复
- B. 不可以，重试时要用同一个键，必须从业务上确定地生成，比如 run_id:step_id
- C. 可以，只要存进数据库

<details><summary>答案与解析</summary>

**正确答案：B**。每次随机生成，重试时就是一个新键，对方无法去重，等于没有幂等。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 持久化执行的核心公式？</summary>

至少执行一次 + 幂等 = 效果上恰好一次：状态机和租约保证单一执行者，每步写检查点跳过已完成，副作用带确定的幂等键。

</details>

<details><summary>2. 副作用做完、检查点没写就崩了怎么办？</summary>

重做不可避免，靠幂等键让重做无害；对方不支持幂等时先记"准备执行"，恢复时先查对方状态，查不到就转人工。

</details>

<details><summary>3. 老 Worker 卡住后又醒来怎么防止它乱写？</summary>

fencing token：每次接手版本号加一，写入时校验版本，过期的 Worker 写不进去。

</details>

## 动手任务

把今天的 10 道题**不看答案**各说一遍，用手机录音，每题控制在 40 秒内，挑出超时或说不清的 3 道重写答案。然后改代码：在 `execute` 里给每一步写检查点时带上当前 version，模拟一个"老 worker"用过期版本写检查点，要求被拒绝（fencing token）。交付：3 道题的新答案 + 代码和输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI Agent 平台研发岗的面试官，请就"持久化执行与幂等"对我连环追问：从"Agent 任务跑到一半进程崩了怎么办"开始，根据我的回答依次深入到状态机、检查点内容、幂等键设计、副作用重复、租约与 fencing token、Temporal 的确定性约束。一次只问一个问题，我答完先指出漏掉的关键点（不要给完整答案），再问下一层，最后给我打分并列出 2 个最需要补的点。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 246 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day245](../Day245/README.md) ｜ [总目录](../INDEX.md) ｜ [Day247 →](../Day247/README.md)
