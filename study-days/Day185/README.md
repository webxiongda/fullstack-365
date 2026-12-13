# Day 185 · 断点续跑与幂等键

> 第 27 周 · 持久化执行 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-06-16（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能实现断点续跑（检查点记结果、重启跳过已完成步骤），并用"稳定的幂等键"保证崩溃窗口里重做的副作用不会重复

**为什么值得学**："Worker 挂了重跑，会不会给用户发两封邮件、扣两次钱"是持久化执行最常被追问的点；M27 验收要求"有副作用的工具调用带幂等键，重复执行不产生重复效果"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 什么是崩溃窗口？怎么处理？
2. 幂等键怎么生成才对？
3. 下游不支持幂等时怎么办？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 断点续跑 | 重启后读检查点，已完成的步骤直接跳过（并拿回它当时的结果），从第一个没完成的步骤开始 |
| 幂等 | 同一个操作做一次和做 N 次，效果一样 |
| 幂等键 Idempotency Key | 给一次操作起的唯一编号，下游看到同一个编号就返回第一次的结果，不再执行 |
| 崩溃窗口 | "副作用已经做了、检查点还没写"之间的那一小段时间 |
| 去重表 | 自己维护的 `key → 状态 / 结果` 表，主键唯一，用来拦住重复执行 |

**结论**：断点续跑解决"做过的不再做"，但解决不了崩溃窗口：扣款成功的下一瞬间进程死了，检查点里没有这一步，重启后一定会再扣一次。唯一的办法是让副作用**幂等**：每次调用都带一个**重跑时完全一样**的幂等键（`run_id:步骤序号:工具名`），下游看到重复的键直接返回上次的结果。今天代码里，稳定的键只扣了 1 次；每次现生成的 uuid 扣了 2 次、198 元。

**1. 检查点里存什么**

- 不只存"做过了"，还要存**结果**。后面的步骤要用前面的结果（检索到的资料、扣款流水号），跳过时要能拿回来。
- **模型的回复也要存**。Agent 里下一步调哪个工具、参数是什么，是模型决定的。如果重启后重新调模型，它可能给出不同的参数，幂等键就对不上了。所以每轮模型输出（含 tool_calls）先落库，重启后直接用存下来的那份。这和明天 Temporal"Activity 结果进 History"是一回事，LangGraph 的 checkpoint（第 141 天）也是这么做的。
- 检查点表用 `(run_id, step)` 做主键，同一步重复写会被数据库拒绝，代码最后一行就是这个效果。

**2. 两种顺序的取舍**

| 顺序 | 崩溃在中间会怎样 | 语义 |
| --- | --- | --- |
| 先写检查点，再执行副作用 | 检查点说做了，其实没做：**漏做** | 至多一次 |
| 先执行副作用，再写检查点 | 做了但检查点没记：**重做** | 至少一次 |

Agent 场景一般选"至少一次 + 幂等"。漏发一封审批邮件用户发现不了，重复的问题可以用幂等键兜住。

**3. 幂等键怎么生成**

| 做法 | 行不行 | 原因 |
| --- | --- | --- |
| `run_id:step:tool` | ✅ | 由任务和步骤位置决定，重跑时完全一样 |
| 存下来的 `tool_call_id` | ✅ | 前提是模型输出已经落库，重放时不重新生成 |
| 调用时现生成 `uuid4()` | ❌ | 每次都不一样，等于没有幂等（今天代码的错误示范） |
| 当前时间戳 | ❌ | 重跑时时间变了 |
| 参数的 hash | ⚠️ | 用户真想发两封一样的邮件时会被误拦，要结合 run_id |

**4. 幂等放在哪一层**

- **下游支持**：支付类接口一般支持 `Idempotency-Key` 请求头（Stripe 是典型），直接透传。
- **下游不支持**：自己建去重表。执行前先占位，执行后写结果：

```
INSERT INTO idempotency_keys (key, status) VALUES ($1, 'started')
ON CONFLICT (key) DO NOTHING
RETURNING key;   -- 没返回行：说明之前有人做过（或正在做），去查它的 status 和 result
```

 注意 `started` 但没有结果的记录：说明上次在执行中崩溃了，要么查下游确认（"先查后做"），要么人工处理，不能盲目再做一次。
- **天然幂等**：PUT 覆盖写、"把状态设为 X"、带唯一约束的 INSERT，本身就可以重复执行。设计工具时优先做成这样。

**5. 前端类比**：下单页面点两次"提交"，前端按钮防抖只能防住同一个页面；用户刷新页面再点、网络超时自动重试，都要靠服务端幂等。常见做法是进入确认页时就生成一个 `orderToken`，提交时带上，服务端用唯一索引拦住重复订单。第 51 天讲过任务队列的幂等，今天是把它用到 Agent 的每一个工具调用上。

**在 YokeAgent 里**：Tool Registry（第 120 天）给每个工具加 `side_effect: bool` 标记，有副作用的工具由 Runtime 自动注入 `idempotency_key = run_id:step:tool_name`，工具实现负责透传给下游或查去重表。

**面试这样答：**断点续跑靠每步检查点，检查点里存步骤结果，包括模型的回复，重启后跳过已完成步骤并拿回结果，不重新调模型。但副作用和写检查点之间有崩溃窗口，所以我选先执行后记录的至少一次语义，再给每个副作用工具带上稳定的幂等键，由 run_id、步骤序号和工具名组成，重跑时不变。下游支持就透传 Idempotency-Key，不支持就用去重表先占位再执行，碰到"开始了但没结果"的记录先查下游状态再决定。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day185_resume_idempotency.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 185        # 打开这一天
node study-days/day.js 185 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day185_resume_idempotency.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `class Crash` |
| 9 | `class FakePaymentAPI` |
| 12 | `def __init__()` |
| 16 | `def charge()` |
| 24 | `def run()` |
| 44 | `def stable_key()` |
| 49 | `def random_key()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 断点续跑 + 幂等键：崩溃发生在"副作用做完、检查点还没写"的窗口里，重跑也不能重复扣款
import sqlite3
```

#### 第 2 段 · 原文件第 5～6 行

```python
class Crash(Exception):
    pass
```

#### 第 3 段 · 原文件第 9～10 行

```python
class FakePaymentAPI:
    """模拟下游支付接口：像 Stripe 一样支持 Idempotency-Key，同一个 key 只扣一次"""
```

#### 第 4 段 · 原文件第 12～14 行

```python
    def __init__(self) -> None:
        self.charges: list[int] = []
        self.seen: dict[str, str] = {}
```

#### 第 5 段 · 原文件第 16～21 行

```python
    def charge(self, amount: int, idem_key: str) -> str:
        if idem_key in self.seen:
            return self.seen[idem_key]          # 重复请求：返回第一次的结果
        self.charges.append(amount)
        self.seen[idem_key] = f"pay-{len(self.charges)}"
        return self.seen[idem_key]
```

#### 第 6 段 · 原文件第 24～39 行

```python
def run(db: sqlite3.Connection, api: FakePaymentAPI, run_id: str, crash_after_charge: bool,
        key_fn) -> None:
    steps = ["plan", "charge", "notify"]
    done = {r[0] for r in db.execute("SELECT step FROM checkpoints WHERE run_id = ?", (run_id,))}
    for i, step in enumerate(steps):
        if step in done:
            print(f"  跳过 {step}（检查点已有）")
            continue
        if step == "charge":
            key = key_fn(run_id, i, step)
            result = api.charge(99, idem_key=key)
            if crash_after_charge:
                raise Crash("扣款成功，但检查点还没写进去")
        else:
            result = "ok"
        db.execute("INSERT INTO checkpoints VALUES (?, ?, ?)", (run_id, step, result))
```

#### 第 7 段 · 原文件第 40～41 行

```python
        db.commit()
        print(f"  完成 {step} -> {result}")
```

#### 第 8 段 · 原文件第 44～45 行

```python
def stable_key(run_id: str, i: int, step: str) -> str:
    return f"{run_id}:{i}:{step}"               # 由 run + 步骤位置决定，重跑时完全一样
```

#### 第 9 段 · 原文件第 48～50 行

```python
counter = iter(range(100))
def random_key(run_id: str, i: int, step: str) -> str:
    return f"uuid-{next(counter)}"              # 错误示范：每次调用现生成，等于没有幂等
```

#### 第 10 段 · 原文件第 53～64 行

```python
for name, key_fn in [("稳定幂等键", stable_key), ("每次新生成 key", random_key)]:
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE checkpoints (run_id TEXT, step TEXT, result TEXT, PRIMARY KEY (run_id, step))")
    api = FakePaymentAPI()
    print(f"== {name}")
    try:
        run(db, api, "run-7", crash_after_charge=True, key_fn=key_fn)
    except Crash as e:
        print(f"  崩溃：{e}")
    print("  -- 重启，断点续跑 --")
    run(db, api, "run-7", crash_after_charge=False, key_fn=key_fn)
    print(f"  实际扣款次数 = {len(api.charges)}，金额 = {sum(api.charges)}")
```

#### 第 11 段 · 原文件第 66～70 行

```python
# 检查点表的主键也是一层保护：同一步重复写会被数据库拒绝
try:
    db.execute("INSERT INTO checkpoints VALUES ('run-7', 'plan', 'ok')")
except sqlite3.IntegrityError as e:
    print("重复写检查点被拒绝:", e)
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 稳定幂等键
  完成 plan -> ok
  崩溃：扣款成功，但检查点还没写进去
  -- 重启，断点续跑 --
  跳过 plan（检查点已有）
  完成 charge -> pay-1
  完成 notify -> ok
  实际扣款次数 = 1，金额 = 99
== 每次新生成 key
  完成 plan -> ok
  崩溃：扣款成功，但检查点还没写进去
  -- 重启，断点续跑 --
  跳过 plan（检查点已有）
  完成 charge -> pay-2
  完成 notify -> ok
  实际扣款次数 = 2，金额 = 198
重复写检查点被拒绝: UNIQUE constraint failed: checkpoints.run_id, checkpoints.step
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，"稳定幂等键"这一组最后打印？

- A. 实际扣款次数 = 2，金额 = 198
- B. 实际扣款次数 = 1，金额 = 99
- C. 实际扣款次数 = 0，金额 = 0

<details><summary>答案与解析</summary>

**正确答案：B**。崩溃前扣了一次，重启后用同一个 key "run-7:1:charge" 再调，FakePaymentAPI 直接返回 pay-1，不再扣款。

</details>

### 2. 先作答

# "每次新生成 key"这一组，重启后 charge 返回什么？

- A. pay-1
- B. pay-2
- C. 抛出异常

<details><summary>答案与解析</summary>

**正确答案：B**。key 变成了 uuid-1，下游当成新请求，又扣了一次，返回 pay-2，总金额 198。

</details>

### 3. 先作答

下面哪个最适合当"发审批邮件"工具的幂等键？

- A. str(uuid.uuid4())
- B. f"{run_id}:{step}:send_email"
- C. str(time.time())

<details><summary>答案与解析</summary>

**正确答案：B**。幂等键必须重跑时不变，由任务和步骤位置决定；uuid 和时间戳每次都不一样。

</details>

### 4. 先作答

为什么检查点里要存模型的回复（tool_calls）？

- A. 方便前端展示
- B. 重启后不重新调模型，下一步的工具和参数才会和上次一致，幂等键才对得上
- C. 模型回复比较贵，存下来可以卖

<details><summary>答案与解析</summary>

**正确答案：B**。模型输出不确定，重新调用可能换参数甚至换工具，重放就和上次对不上了。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 什么是崩溃窗口？怎么处理？</summary>

副作用已经做了、检查点还没写的那段时间；选至少一次语义，副作用用稳定幂等键去重。

</details>

<details><summary>2. 幂等键怎么生成才对？</summary>

由 run_id + 步骤序号 + 工具名（或已落库的 tool_call_id）组成，重跑时完全一样；不能用现生成的 uuid 或时间戳。

</details>

<details><summary>3. 下游不支持幂等时怎么办？</summary>

自己建去重表：先 INSERT 占位（ON CONFLICT DO NOTHING），执行后写结果；遇到开始了没结果的记录先查下游状态。

</details>

## 动手任务

在今天代码基础上：① 把 `FakePaymentAPI` 换成"不支持幂等"的版本（去掉 `seen`），自己加一张 `idempotency_keys(key PRIMARY KEY, status, result)` 表，执行前插入 `started`，执行后更新为 `done`；② 模拟"插入 started 后崩溃"，重启时打印"发现未完成的记录，需要先查下游"而不是直接重做。交付：代码 + 输出，最后扣款次数仍然是 1。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了断点续跑和幂等键，写了一个"扣款成功后崩溃再重跑"的脚本（粘贴）。请你扮演支付系统的资深工程师考我：检查点里该存什么、幂等键为什么不能用 uuid、去重表里 started 状态的记录怎么处理、模型输出要不要落库。每次只问一个问题，听完回答再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 185 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day184](../Day184/README.md) ｜ [总目录](../INDEX.md) ｜ [Day186 →](../Day186/README.md)
