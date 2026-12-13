# Day 184 · 任务状态机设计

> 第 27 周 · 持久化执行 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-06-15（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计 Run 的六态状态机（转换表 + 终态），用条件更新防止两个 Worker 同时改状态，并在每次转换时写事件日志

**为什么值得学**：status 字段到处随手 UPDATE，迟早出现"已成功的任务又变成运行中"；状态机是 M27 的第一条验收标准（非法转换被拒绝），也是面试官判断你做没做过真实任务系统的分水岭

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Run 的六个状态和三个终态？
2. 为什么状态更新要带 WHERE status = 旧状态？
3. 状态机怎么测试？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 状态机 FSM | 列清楚"有哪些状态、在什么事件下能从哪个状态到哪个状态"，表里没有的一律不许 |
| 转换表 | (当前状态, 事件) → 新状态 的映射，代码里就是一个 dict |
| 终态 | succeeded / failed / cancelled，进去了就不能再出来 |
| 条件更新（CAS） | `UPDATE ... WHERE status = 旧状态`，只有状态没被别人改过才生效 |
| 事件日志 | 每次转换追加一条"谁、什么时候、从哪到哪、因为什么" |

**结论**：不要让业务代码直接 `SET status = 'xxx'`。所有状态变化都通过一个 `fire(run_id, event)` 函数：先查转换表，不合法直接拒绝；合法再用**条件更新**写库，同一个事务里追加一条事件。这样状态永远是合法的，出了问题看事件日志就知道是谁改的。

**1. 六个状态各是什么意思**

| 状态 | 含义 | 谁让它进入 |
| --- | --- | --- |
| pending | 已创建，等 Worker 领取 | API 创建 / Worker 失联后重新入队 |
| running | 某个 Worker 正在执行 | Worker 领取 |
| waiting | 暂停，等人工审批或外部回调，不占 Worker | Agent 调用了需要审批的工具 |
| succeeded | 成功结束 | Worker（Evaluator 通过后） |
| failed | 失败结束：重试用完、超时、不可恢复的错误 | Worker / 超时检测 |
| cancelled | 用户或系统取消 | API |

**2. 设计要点**

- **用事件驱动，不用"目标状态"驱动**：调用方说"发生了 cancel"，由状态机决定去哪。同一个 cancel，pending 时直接 cancelled，running 时真实项目里先标记 `cancel_requested`，等 Worker 在安全点停下（第 193 天）。
- **终态不可逆**：用户想"重试一个失败的 Run"，推荐新建一次 attempt（或新 Run 关联旧 Run），而不是把 failed 改回 running，否则统计和审计都乱了。
- **requeue 事件**：Worker 失联时把 running 退回 pending，交给别的 Worker。M27 里会和租约一起用。
- **waiting 要记原因和截止时间**：`waiting_reason`（approval / callback），`wait_until`，到期没人处理就转 failed 或提醒。
- **Step 也有状态机**：pending → running → ok / failed / skipped（第 156 天的 DAG），Run 的状态由 Step 汇总推进。

**3. 为什么一定要条件更新**：两个 Worker 同时读到 r2 是 pending，都想把它改成 running。如果写成 `UPDATE runs SET status='running' WHERE id='r2'`，两个人都"成功"，任务被执行两遍。加上 `AND status='pending'` 后，第二个人的更新影响行数为 0，他就知道"晚了一步"。今天代码里 worker-a 拿着旧状态更新，影响行数 = 0。这是乐观并发，和 HTTP 的 `If-Match: ETag` 一个思路。

PostgreSQL 里的写法（参考，未运行）：

```
CREATE TABLE runs (
  id uuid PRIMARY KEY,
  status text NOT NULL CHECK (status IN ('pending','running','waiting','succeeded','failed','cancelled')),
  version int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- 转换 + 写事件放在同一个事务里
UPDATE runs SET status = 'running', version = version + 1, updated_at = now()
WHERE id = $1 AND status = 'pending'
RETURNING version;
INSERT INTO run_events (run_id, frm, event, to_status, actor) VALUES ($1, 'pending', 'start', 'running', $2);
```

数据库层再加一道 `CHECK` 约束，防止有人绕过代码直接写非法值。

**4. 前端类比**：这就是 **useReducer / XState**。reducer 里 `switch (state) { case 'loading': if (event === 'SUCCESS') ... }`，没处理的事件直接返回原状态；按钮在 loading 时 disabled，也是"这个状态下不接受这个事件"。后端多了一层并发：前端只有一个用户在点，后端有多个 Worker 在抢。

**5. 测试怎么写**：转换表是纯数据，可以穷举。用 pytest 参数化：所有 (状态, 事件) 组合里，表里有的必须成功，表里没有的必须抛 `IllegalTransition`。这正是 M27 的验收项"非法状态转换会被拒绝（有测试）"。

**面试这样答：**我把 Run 设计成 pending、running、waiting、succeeded、failed、cancelled 六个状态，转换关系写成一张表，所有状态变化都走一个 fire 函数，表里没有的转换直接拒绝，终态不可逆，重试就新建 attempt。写库用条件更新，WHERE 带上旧状态，影响行数为 0 说明被别的 Worker 抢先了，避免重复执行。每次转换在同一事务里写一条事件，用于审计和排查。转换表用参数化测试穷举覆盖。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day184_state_machine.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 184        # 打开这一天
node study-days/day.js 184 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day184_state_machine.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class S` |
| 30 | `class IllegalTransition` |
| 34 | `def fire()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Run 状态机：转换表 + 条件更新（WHERE status = 旧状态）+ 每次转换写事件
import sqlite3
from enum import StrEnum
```

#### 第 2 段 · 原文件第 6～12 行

```python
class S(StrEnum):
    PENDING = "pending"
    RUNNING = "running"
    WAITING = "waiting"      # 等人工审批 / 等外部回调
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    CANCELLED = "cancelled"
```

#### 第 3 段 · 原文件第 15～27 行

```python
# 允许的转换：key 是 (from, event)，value 是 to；表里没有的一律拒绝
TRANSITIONS: dict[tuple[S, str], S] = {
    (S.PENDING, "start"): S.RUNNING,
    (S.PENDING, "cancel"): S.CANCELLED,
    (S.RUNNING, "wait"): S.WAITING,
    (S.RUNNING, "succeed"): S.SUCCEEDED,
    (S.RUNNING, "fail"): S.FAILED,
    (S.RUNNING, "cancel"): S.CANCELLED,
    (S.RUNNING, "requeue"): S.PENDING,   # Worker 挂了，交给别人重新领
    (S.WAITING, "resume"): S.RUNNING,
    (S.WAITING, "cancel"): S.CANCELLED,
}
TERMINAL = {S.SUCCEEDED, S.FAILED, S.CANCELLED}
```

#### 第 4 段 · 原文件第 30～31 行

```python
class IllegalTransition(Exception):
    pass
```

#### 第 5 段 · 原文件第 34～46 行

```python
def fire(db: sqlite3.Connection, run_id: str, event: str, actor: str) -> S:
    cur = S(db.execute("SELECT status FROM runs WHERE id = ?", (run_id,)).fetchone()[0])
    to = TRANSITIONS.get((cur, event))
    if to is None:
        raise IllegalTransition(f"{cur} --{event}--> ?")
    # 条件更新：只有状态还是 cur 时才改，相当于一次 CAS，防止两个 Worker 同时改
    n = db.execute("UPDATE runs SET status = ? WHERE id = ? AND status = ?", (to, run_id, cur)).rowcount
    if n == 0:
        raise IllegalTransition(f"{actor} 晚了一步，状态已被别人改掉")
    db.execute("INSERT INTO run_events (run_id, frm, event, to_status, actor) VALUES (?,?,?,?,?)",
               (run_id, cur, event, to, actor))
    db.commit()
    return to
```

#### 第 6 段 · 原文件第 49～55 行

```python
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE runs (id TEXT PRIMARY KEY, status TEXT NOT NULL);
CREATE TABLE run_events (seq INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT, frm TEXT,
                         event TEXT, to_status TEXT, actor TEXT);
INSERT INTO runs VALUES ('r1', 'pending'), ('r2', 'pending');
""")
```

#### 第 7 段 · 原文件第 57～58 行

```python
for ev, actor in [("start", "worker-a"), ("wait", "worker-a"), ("resume", "api"), ("succeed", "worker-a")]:
    print(f"r1 {ev:8} -> {fire(db, 'r1', ev, actor)}")
```

#### 第 8 段 · 原文件第 60～64 行

```python
for ev in ["resume", "cancel"]:  # 已结束的 run 不能再动
    try:
        fire(db, "r1", ev, "api")
    except IllegalTransition as e:
        print("拒绝:", e)
```

#### 第 9 段 · 原文件第 66～70 行

```python
# 并发抢同一个 pending 任务：A 读到 pending 后，B 先完成了更新
cur = db.execute("SELECT status FROM runs WHERE id='r2'").fetchone()[0]
fire(db, "r2", "start", "worker-b")
n = db.execute("UPDATE runs SET status='running' WHERE id='r2' AND status=?", (cur,)).rowcount
print(f"worker-a 用旧状态 {cur} 做条件更新，影响行数 = {n}")
```

#### 第 10 段 · 原文件第 72～75 行

```python
print("r1 事件日志:")
for row in db.execute("SELECT seq, frm, event, to_status, actor FROM run_events WHERE run_id='r1'"):
    print("  ", row)
print("终态:", sorted(str(s) for s in TERMINAL))
```

### 参考输出（你的程序最后应该打印出这些）

```text
r1 start    -> running
r1 wait     -> waiting
r1 resume   -> running
r1 succeed  -> succeeded
拒绝: succeeded --resume--> ?
拒绝: succeeded --cancel--> ?
worker-a 用旧状态 pending 做条件更新，影响行数 = 0
r1 事件日志:
   (1, 'pending', 'start', 'running', 'worker-a')
   (2, 'running', 'wait', 'waiting', 'worker-a')
   (3, 'waiting', 'resume', 'running', 'api')
   (4, 'running', 'succeed', 'succeeded', 'worker-a')
终态: ['cancelled', 'failed', 'succeeded']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# r1 已经 succeeded，再执行
fire(db, "r1", "resume", "api")
# 结果？
```

- A. 状态变回 running
- B. 抛出 IllegalTransition: succeeded --resume--&gt; ?
- C. 静默忽略，什么都不打印

<details><summary>答案与解析</summary>

**正确答案：B**。转换表里没有 (succeeded, resume)，终态不可逆，代码打印"拒绝: succeeded --resume--&gt; ?"。

</details>

### 2. 看代码，猜输出

```python
# worker-a 读到 r2 是 pending，worker-b 先把它改成 running
UPDATE runs SET status='running' WHERE id='r2' AND status='pending'
# 影响行数？
```

- A. 1
- B. 0
- C. 抛出异常

<details><summary>答案与解析</summary>

**正确答案：B**。状态已经不是 pending，条件不满足，rowcount = 0，worker-a 就知道自己晚了一步。

</details>

### 3. 先作答

用户想重试一个 failed 的 Run，推荐怎么做？

- A. 直接 UPDATE status = 'running'
- B. 新建一次 attempt（或新 Run 关联旧 Run），旧记录保持 failed
- C. 删掉旧 Run 重新插入

<details><summary>答案与解析</summary>

**正确答案：B**。终态不可逆，保留旧记录便于统计和审计；新 attempt 从 pending 开始走正常流程。

</details>

### 4. 先作答

下面哪个状态不占用 Worker？

- A. running
- B. waiting
- C. 都占用

<details><summary>答案与解析</summary>

**正确答案：B**。waiting 是在等人工审批或外部回调，Worker 应该释放出来去做别的任务，恢复时重新领取。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Run 的六个状态和三个终态？</summary>

pending、running、waiting、succeeded、failed、cancelled；终态是 succeeded、failed、cancelled，进入后不可再变。

</details>

<details><summary>2. 为什么状态更新要带 WHERE status = 旧状态？</summary>

这是条件更新（乐观并发），两个 Worker 同时改时只有一个成功，另一个影响行数为 0，避免重复执行。

</details>

<details><summary>3. 状态机怎么测试？</summary>

转换表是纯数据，用参数化测试穷举 (状态, 事件)：表里有的必须成功，没有的必须被拒绝。

</details>

## 动手任务

在今天代码基础上：① 加一个 `retry` 事件，只允许 `failed → pending`，并在 `runs` 表加 `attempt` 列，retry 时 +1；② 写一个循环穷举所有 (状态, 事件) 组合，打印合法转换的数量和非法转换的数量（不要求 pytest，用 assert 即可）；③ 想一想 retry 违反了"终态不可逆"吗？用两句话写出你的取舍。交付：代码 + 输出 + 两句取舍。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天设计了 Agent Run 的状态机：六个状态、转换表、条件更新和事件日志，代码如下（粘贴）。请你当代码评审：检查我的转换表有没有漏掉的场景（比如 waiting 超时、running 中途取消、Worker 失联），条件更新能不能防住并发。每次只指出一个问题并反问我怎么改，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 184 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day183](../Day183/README.md) ｜ [总目录](../INDEX.md) ｜ [Day185 →](../Day185/README.md)
