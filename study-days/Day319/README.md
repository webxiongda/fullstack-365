# Day 319 · 场景题：任务执行到一半崩溃

> 第 46 周 · 场景题冲刺 ｜ 阶段 P6 · 投递与面试
> 日期：2027-10-28（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能按"排查思路 → 定位 → 修复 → 预防"答完"任务执行到一半崩溃"场景题：复现"重跑导致邮件发两次"，用租约接管 + 每步 Checkpoint + 幂等键修复，并能回答旧 Worker 假死醒来、外部系统不支持幂等这两层追问

**为什么值得学**：这是 Agent 平台岗出现频率最高的场景题之一，直接考 YokeAgent 的 M27（状态机与断点续跑）和 M21（可暂停恢复）；第 311 天的二面复盘里，这条追问链断在了第 3 层，今天要把它补到第 4 层

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 崩溃恢复的三件套？
2. 最危险的崩溃窗口是什么？怎么处理？
3. 崩溃恢复怎么预防和验证？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 租约 lease | Worker 领任务时拿到一个"有效期到 t 时刻"的占有权，要定时续约，过期别人就能接管 |
| 心跳 | Worker 定时续约的动作，进程死了心跳就停了 |
| Checkpoint | 每完成一步就把"做到哪了、中间结果是什么"存进数据库 |
| 幂等键 | 同一个操作带同一个键，对方只执行一次，重复请求直接返回上次的结果 |
| fencing token | 租约的版本号，每次被接管就加 1，写入时带上，旧版本的写被拒绝 |

**结论**：崩溃恢复要回答三个问题：**谁来接着做**（租约 + 心跳，过期后别的 Worker 用原子 UPDATE 抢到）、**从哪接着做**（每步 Checkpoint，从记录的下一步开始）、**做过的会不会再做一次**（副作用带幂等键，最危险的窗口是"副作用已经发生、Checkpoint 还没写"）。三者缺一个，都会出现"任务卡死"或者"邮件发两次"。

**面试官原题**：一个 Agent 任务要跑 20 分钟，跑到一半 Worker 被 OOM kill 了，会发生什么？你怎么设计？

**1. 排查思路：先看影响**

- 任务状态是不是一直卡在 running？用户看到的是"一直转圈"还是报错？
- 副作用做到了哪一步：邮件发了没、订单改了没？这决定要不要通知用户或者人工补偿。
- 止血：手动把卡住的任务标记为可接管，或者暂停后人工确认再恢复。

**2. 定位**：查 Worker 的退出原因（OOM 事件、退出码 137）；在 Trace 里找最后一个完成的 Span；对比数据库里的 Checkpoint 和外部系统的副作用记录，确认崩溃发生在哪个窗口。同时查 OOM 的根因（比如工具把整个大文件读进内存），这是另一条修复线。

**3. 修复：三件套**

```
-- 抢租约：原子 UPDATE，只有一个 Worker 能成功（今天代码用 SQLite 演示）
UPDATE runs SET owner = $worker, lease_until = now() + interval '30 seconds',
                fence = fence + 1
 WHERE id = $run_id AND status = 'running' AND lease_until < now()
RETURNING fence;

-- 每步完成：结果、Checkpoint、状态在同一个事务里写，并校验 fence
UPDATE runs SET next_step = $i + 1 WHERE id = $run_id AND fence = $my_fence;
```

- **租约与心跳**：心跳间隔 10 秒，租约 30 秒（大于心跳间隔的 2～3 倍，避免网络抖动误判）。后台定时扫描过期租约，或者让空闲 Worker 去抢。
- **每步 Checkpoint**：LLM 的输出也要存进 Checkpoint，恢复时直接用存下来的决策，不重新调模型，否则模型可能做出不一样的选择。
- **幂等键**：用 run_id + 步骤序号，不用随机 ID。今天代码里 B 接管后从第 2 步重做，带着同一个幂等键 run-9:2，邮件服务识别出来，没有重发。

**4. 两层关键追问**

- **旧 Worker 没死，只是卡住了（长时间 GC、网络分区），醒来继续写怎么办？**→ 用 fencing token：每次抢租约 fence 加 1，所有写操作带上自己的 fence，数据库只接受当前 fence 的写，旧 Worker 的写全部失败，它发现后自行退出。
- **外部系统不支持幂等键怎么办？**→ 执行前写意图记录，执行后写结果；恢复时遇到"有意图、没结果"，先按业务键去外部系统查询，查到就补记，查不到或者不能查询就挂起转人工。这是第 311 天断掉的第 4 层。

**5. 预防**

- **崩溃注入测试**：在每一步前后随机 kill Worker（测试里用固定位置注入，保证可复现），断言最终副作用次数正确，放进 CI（M46 就是做这个）。
- 重试上限 + 死信：同一个任务被接管超过 3 次还失败，进死信队列转人工，避免毒任务反复把 Worker 打挂。
- 给 Worker 设内存限制和大文件流式处理，从源头减少 OOM。
- 监控：卡在 running 超过阈值的任务数、接管次数、死信数量。

**追问链**：为什么不用"重启后从头跑"？→ 有副作用的步骤会重复执行，长任务还会浪费前面的 token → Checkpoint 写太频繁会不会有性能问题？→ 每步一次，一个 Run 几十步，写入量很小；大的中间结果存对象存储，Checkpoint 只存引用 → Temporal 是怎么做的？→ Workflow 的每个决策都记成事件历史，恢复时重放历史，Activity 的结果直接从历史里取，原理一样（第 27 周）。

**今天的代码**：Worker A 抢到租约，执行到"发送邮件"之后、写 Checkpoint 之前被 kill。t=10 时 B 抢不到（A 的租约到 t=30），t=31 时抢到。修复前 B 从第 0 步重跑，客户收到 2 封邮件；修复后 B 从 Checkpoint 的第 2 步继续，带着同一个幂等键，邮件服务没有重发，客户只收到 1 封。

**面试这样答：**OOM 之后 Worker 的心跳停了，租约过期，别的 Worker 用原子 UPDATE 抢到任务，从 Checkpoint 记录的下一步继续，LLM 的输出也在 Checkpoint 里，恢复时不重新调模型。最危险的窗口是副作用已经发生、Checkpoint 还没写，所以有副作用的工具都带 run_id 加步骤序号的幂等键；外部系统不支持幂等的，执行前写意图记录，恢复时先查询再决定。为了防止旧 Worker 假死醒来继续写，租约带 fencing token。预防靠崩溃注入测试、接管次数上限加死信，以及卡住任务的监控。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day319_crash_resume.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 319        # 打开这一天
node study-days/day.js 319 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day319_crash_resume.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class Mailbox` |
| 9 | `def __init__()` |
| 13 | `def send()` |
| 22 | `class Crash` |
| 26 | `def execute()` |
| 40 | `def claim()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 场景题：任务执行到一半 Worker 崩溃。复现"重跑导致邮件发两次"，再用 租约接管 + Checkpoint + 幂等键 修复
import sqlite3
```

#### 第 2 段 · 原文件第 4 行

```python
STEPS = ["拉取订单", "生成发票", "发送邮件", "更新状态"]
```

#### 第 3 段 · 原文件第 7～11 行

```python
class Mailbox:
    """外部邮件服务：支持幂等键，同一个键只真正发送一次"""
    def __init__(self) -> None:
        self.sent: list[str] = []
        self.keys: set[str] = set()
```

#### 第 4 段 · 原文件第 13～19 行

```python
    def send(self, body: str, key: str | None = None) -> str:
        if key and key in self.keys:
            return "（幂等键已存在，没有重发）"
        if key:
            self.keys.add(key)
        self.sent.append(body)
        return
```

#### 第 5 段 · 原文件第 22～23 行

```python
class Crash(Exception):
    pass
```

#### 第 6 段 · 原文件第 26～37 行

```python
def execute(db: sqlite3.Connection, mail: Mailbox, run_id: str, worker: str, fixed: bool, crash_at: str = "") -> None:
    row = db.execute("SELECT next_step FROM runs WHERE id=?", (run_id,)).fetchone()
    start = row[0] if fixed else 0                     # 修复前：重启后从头跑
    for i in range(start, len(STEPS)):
        step, note = STEPS[i], ""
        if step == "发送邮件":
            note = mail.send(f"发票 {run_id}", key=f"{run_id}:{i}" if fixed else None)
        print(f"  {worker} 完成第 {i} 步 {step}{note}")
        if step == crash_at:                           # 副作用已发生、Checkpoint 还没写时崩溃
            raise Crash(f"{worker} 在第 {i} 步之后被 kill")
        db.execute("UPDATE runs SET next_step=? WHERE id=?", (i + 1, run_id))  # 每步写 Checkpoint
    db.execute("UPDATE runs SET status='done' WHERE id=?", (run_id,))
```

#### 第 7 段 · 原文件第 40～44 行

```python
def claim(db: sqlite3.Connection, run_id: str, worker: str, now: int) -> bool:
    """租约：只有没人持有、或者租约已过期，才能抢到；原子 UPDATE 保证只有一个 Worker 成功"""
    cur = db.execute("UPDATE runs SET owner=?, lease_until=? WHERE id=? AND status='running' AND lease_until<?",
                     (worker, now + 30, run_id, now))
    return cur.rowcount == 1
```

#### 第 8 段 · 原文件第 47～62 行

```python
for fixed in (False, True):
    print("== 修复后 ==" if fixed else "== 修复前 ==")
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE runs(id TEXT PRIMARY KEY, status TEXT, next_step INT, owner TEXT, lease_until INT)")
    db.execute("INSERT INTO runs VALUES('run-9', 'running', 0, NULL, -1)")
    mail = Mailbox()
    print(f"  t=0  A 抢租约：{claim(db, 'run-9', 'A', 0)}")
    try:
        execute(db, mail, "run-9", "A", fixed, crash_at="发送邮件")
    except Crash as e:
        print(f"  💥 {e}，心跳停止")
    print(f"  t=10 B 抢租约：{claim(db, 'run-9', 'B', 10)}（A 的租约到 t=30）")
    print(f"  t=31 B 抢租约：{claim(db, 'run-9', 'B', 31)}")
    execute(db, mail, "run-9", "B", fixed)
    status, step = db.execute("SELECT status, next_step FROM runs").fetchone()
    print(f"  结果：status={status} next_step={step}，客户收到邮件 {len(mail.sent)} 封")
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 修复前 ==
  t=0  A 抢租约：True
  A 完成第 0 步 拉取订单
  A 完成第 1 步 生成发票
  A 完成第 2 步 发送邮件None
  💥 A 在第 2 步之后被 kill，心跳停止
  t=10 B 抢租约：False（A 的租约到 t=30）
  t=31 B 抢租约：True
  B 完成第 0 步 拉取订单
  B 完成第 1 步 生成发票
  B 完成第 2 步 发送邮件None
  B 完成第 3 步 更新状态
  结果：status=done next_step=4，客户收到邮件 2 封
== 修复后 ==
  t=0  A 抢租约：True
  A 完成第 0 步 拉取订单
  A 完成第 1 步 生成发票
  A 完成第 2 步 发送邮件None
  💥 A 在第 2 步之后被 kill，心跳停止
  t=10 B 抢租约：False（A 的租约到 t=30）
  t=31 B 抢租约：True
  B 完成第 2 步 发送邮件（幂等键已存在，没有重发）
  B 完成第 3 步 更新状态
  结果：status=done next_step=4，客户收到邮件 1 封
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# t=10 时 B 为什么抢不到租约？
```

- A. 任务已经完成了
- B. A 的租约到 t=30 才过期，UPDATE 的 lease_until &lt; now 条件不满足
- C. B 的权限不够

<details><summary>答案与解析</summary>

**正确答案：B**。A 在 t=0 拿到 30 秒租约，t=10 时还没过期；t=31 时过期，B 才抢到。

</details>

### 2. 先作答

# 修复后 B 从第几步开始执行？

- A. 第 0 步
- B. 第 2 步
- C. 第 3 步

<details><summary>答案与解析</summary>

**正确答案：B**。A 完成第 0、1 步都写了 Checkpoint（next_step=2），第 2 步发完邮件还没写 Checkpoint 就崩了，所以 B 从第 2 步重做，靠幂等键避免重发。

</details>

### 3. 先作答

旧 Worker 长时间 GC 停顿后醒来，继续往数据库写结果，最好的防护是？

- A. 把租约时间设得很长
- B. fencing token：写入时带租约版本号，旧版本的写被拒绝
- C. 让 Worker 醒来后先 sleep 一会儿

<details><summary>答案与解析</summary>

**正确答案：B**。租约过期后别人已经接管，必须让旧持有者的写入失效。

</details>

### 4. 先作答

恢复时为什么要用 Checkpoint 里存的 LLM 输出，而不是重新调一次模型？

- A. 省钱是唯一原因
- B. 重新调用可能得到不同的决策，和已经执行的步骤对不上
- C. LLM 不支持重复调用

<details><summary>答案与解析</summary>

**正确答案：B**。模型输出有随机性，恢复要"重放"已做的决策，而不是重新决策。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 崩溃恢复的三件套？</summary>

租约 + 心跳（谁来接着做）、每步 Checkpoint（从哪接着做，LLM 输出也存）、副作用幂等键（做过的不再做）；再加 fencing token 防旧 Worker 假死醒来。

</details>

<details><summary>2. 最危险的崩溃窗口是什么？怎么处理？</summary>

副作用已经发生、Checkpoint 还没写。用 run_id + 步骤序号做幂等键；外部系统不支持幂等就写意图记录，恢复时先查询再决定，查不到转人工。

</details>

<details><summary>3. 崩溃恢复怎么预防和验证？</summary>

崩溃注入测试放进 CI（固定位置 kill，断言副作用次数）；接管次数上限 + 死信；卡住任务、接管次数监控；Worker 内存限制。

</details>

## 动手任务

① 运行今天的代码，在 `runs` 表里加一个 `fence` 字段，抢租约时加 1，写 Checkpoint 时校验 fence，再模拟"A 没死、在 t=35 醒来继续写"，确认 A 的写被拒绝；② 检查 YokeAgent 的 M27：有副作用的工具是不是都带了幂等键，LLM 输出有没有存进 Checkpoint；③ 把今天的面试回答录音，控制在 90 秒内。交付：改过的代码和输出 + 检查结论 + 录音。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI Agent 平台岗的二面面试官，请就"任务执行到一半崩溃"对我做连环追问。从"一个 20 分钟的 Agent 任务跑到一半 Worker 被 OOM kill 了会怎样"开始，一次只问一个问题，至少追问 4 层，重点追问：租约时长怎么定、副作用在 Checkpoint 之前发生怎么办、旧 Worker 假死醒来怎么办、外部系统不支持幂等怎么办。不要提示答案。结束后画出追问链，标出我在哪一层答得含糊，并给我一个 1～10 分的评分。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 319 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day318](../Day318/README.md) ｜ [总目录](../INDEX.md) ｜ [Day320 →](../Day320/README.md)
