# Day 261 · 设计多 Agent 任务调度系统

> 第 38 周 · 系统设计（下） ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-08-31（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计一个多 Agent 任务调度系统：把任务建成 DAG，按依赖、优先级和每类 Agent 的并发上限派发，处理重试、死信、取消和超时，并说清调度器自己怎么高可用

**为什么值得学**：多 Agent 协作落到工程上就是一个调度问题：研发 Agent 要等调研 Agent，测试 Agent 只有一个池子，线上故障要插队；面试官想听你把第 23、24 周的模式和第 28 周的调度结合起来

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 多 Agent 调度的四个决策维度？
2. 优先级反转和饥饿怎么处理？
3. 调度器怎么做高可用？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| DAG | 有向无环图：任务之间的依赖关系，"写接口"要等"调研"完成 |
| 就绪队列 | 依赖都满足、可以开始的任务，按优先级排好 |
| Agent 池 | 同一类 Agent 的并发上限，比如 coder 池只有 1 个（贵模型 / 同一个代码仓库） |
| 死信 Dead Letter | 重试多次仍失败的任务，放到一边等人处理，不再自动重试 |
| 非抢占调度 | 正在跑的任务不打断，高优先级任务在下一个空位优先拿到 |

**结论**：多 Agent 调度 = **DAG 依赖**决定"能不能开始"，**优先级**决定"谁先开始"，**Agent 池**决定"能同时跑几个"，**重试 / 死信 / 超时**决定"失败了怎么办"。调度器只做决策，状态全部落库，调度器挂了换一个实例从库里恢复。

**1. 需求澄清**

- 任务从哪来？由 Planner Agent 动态生成 DAG（第 23 周），还是预定义的工作流？DAG 执行中能不能新增节点？
- 有哪些 Agent 类型，每类的资源约束是什么（模型额度、沙箱数量、同一仓库只能一个人改）？
- 优先级怎么定：线上故障 P0、用户交互任务 P1、批量任务 P2？是否允许抢占？
- 规模：同时活跃多少个 DAG、每个 DAG 多少节点？

**2. 容量估算**：假设同时 2000 个活跃 DAG、平均 8 个节点、节点平均 60 秒。节点完成速率约 2000 × 8 ÷（8 × 60）≈ 33 个/秒（每个 DAG 串并行混合，这里粗算按串行），每次完成触发一次"找新就绪节点"的调度决策，单个调度器每秒处理几千次没问题，**瓶颈仍在各 Agent 池背后的模型和沙箱**。存储：节点状态表 2000 × 8 = 1.6 万行活跃数据，很小，历史 DAG 归档。

**3. 架构**

| 组件 | 职责 |
| --- | --- |
| DAG 存储 | PostgreSQL：dag、dag_node、dag_edge，节点状态机 pending → ready → running → done / failed / dead |
| 调度器 | 监听"节点完成"事件 → 检查下游依赖 → 新就绪节点进优先级队列 → 按池子容量派发 |
| 就绪队列 | 按 (优先级, 就绪时间) 排序；每个 Agent 池一个队列，避免一个池满了堵住其他池 |
| Agent Worker | 按类型分池：researcher、coder、tester；领取时检查池子容量（Redis 计数或 PG 行锁） |
| 重试与死信 | 失败后指数退避重新进就绪队列；超过次数进死信并通知人；下游节点标记 blocked |

**4. 数据模型**

```
dag(id, tenant_id, root_run_id, priority, status, created_at)
dag_node(id, dag_id, name, agent_type, status, attempts, max_attempts,
         ready_at, started_at, finished_at, output_ref)
dag_edge(dag_id, from_node, to_node)
-- 找新就绪节点：所有上游都 done 的 pending 节点
SELECT n.id FROM dag_node n
WHERE n.dag_id = :dag AND n.status = 'pending'
  AND NOT EXISTS (SELECT 1 FROM dag_edge e JOIN dag_node u ON u.id = e.from_node
                  WHERE e.to_node = n.id AND u.status <> 'done');
```

**5. 关键流程（今天的代码）**

1. t=0 只有"调研登录方案"没有依赖，researcher 池开始跑。
2. t=2 调研完成，"写登录接口"和"写登录页面"同时就绪，但 **coder 池只有 1 个**，按就绪顺序先跑接口。
3. t=3 线上 Bug（P0）到达并就绪，排在就绪队列里。
4. t=5 接口写完，coder 空出来：P0 的"修线上 Bug"**插到了"写登录页面"前面**（非抢占：没有打断正在写的接口）。
5. t=7 修复完成，tester 池跑"验证修复"，coder 池跑"写登录页面"，两个池子并行。
6. t=11 登录测试第 1 次失败（不稳定测试），退避 1 秒后 t=12 重试，t=14 通过。P0 从到达到验证完用了 5 秒。

**6. 扩展与故障**

- **调度器单点**：多实例，用 PG advisory lock 或租约选主；或者无主设计，每个实例用 `SKIP LOCKED` 抢就绪节点。
- **优先级反转**：P0 依赖一个 P2 节点，P2 一直排不上。解决：把优先级沿依赖向上游传递（P0 的上游临时提升为 P0）。
- **饥饿**：P2 任务一直被插队。解决：等待时间越长优先级越高（aging），或者给低优先级保留一定比例的槽位。
- **取消**：取消一个 DAG 时，未开始的节点标 cancelled，正在跑的发取消信号（第 28 周的取消传播）。
- **死信影响下游**：节点进死信后下游标 blocked，DAG 状态 partial_failed，人工修复后可以从该节点重跑。

**7. 面试官追问**

- "为什么不直接用 Airflow？"→ Airflow 的 DAG 是预定义、按批调度的；Agent 的 DAG 由 Planner 运行时生成，节点秒级到分钟级，还要和审批、模型限额联动，用通用工作流引擎（Temporal）+ 自己的调度策略更合适。
- "Planner 生成的图有环怎么办？"→ 入库前做拓扑排序校验，有环就拒绝并把错误交回 Planner 重规划（第 23 周）。
- "重试会不会造成重复副作用？"→ 节点执行带幂等键 dag_id:node_id:attempt 之外的业务键，副作用工具查账本（第 256 天）。

**面试这样答：**我把多 Agent 任务建成 DAG 存在 PostgreSQL 里，每个节点有状态机。调度器监听节点完成事件，找出上游全部完成的节点放进就绪队列，按优先级和就绪时间排序，再按每类 Agent 池的并发上限派发，比如 coder 池只有 1 个时，P0 故障会在下一个空位插到普通任务前面，但不打断正在跑的任务。失败节点指数退避重试，超过次数进死信、下游标记 blocked 并通知人。另外要处理优先级反转和饥饿：优先级沿依赖向上游传递，等待久的任务逐步提高优先级。调度器多实例部署，用 SKIP LOCKED 抢就绪节点，状态都在库里。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day261_dag_scheduler.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 261        # 打开这一天
node study-days/day.js 261 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day261_dag_scheduler.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `class Task` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 多 Agent 任务调度：DAG 依赖 + 优先级 + 按 Agent 类型限并发 + 失败重试（按秒推进的确定性模拟）
import heapq
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 5 行

```python
POOLS = {"researcher": 2, "coder": 1, "tester": 1}     # 每类 Agent 同时最多跑几个
```

#### 第 3 段 · 原文件第 8～17 行

```python
@dataclass
class Task:
    name: str
    agent: str
    cost: int                       # 需要几秒
    prio: int                       # 数字越小越优先：0 = P0 线上故障
    deps: list[str] = field(default_factory=list)
    arrive: int = 0
    fail_times: int = 0             # 假设前几次会失败（模拟不稳定的测试）
    attempts: int = 0
```

#### 第 4 段 · 原文件第 20～35 行

```python
TASKS = [
    Task("调研登录方案", "researcher", 2, 2),
    Task("写登录接口", "coder", 3, 2, ["调研登录方案"]),
    Task("写登录页面", "coder", 2, 2, ["调研登录方案"]),
    Task("登录测试", "tester", 2, 2, ["写登录接口", "写登录页面"], fail_times=1),
    Task("修线上 Bug", "coder", 2, 0, arrive=3),
    Task("验证修复", "tester", 1, 0, ["修线上 Bug"], arrive=3),
]
by_name = {t.name: t for t in TASKS}
done: set[str] = set()
ready: list[tuple[int, int, str]] = []       # (优先级, 进入就绪的顺序, 任务名)
running: dict[str, int] = {}                 # 任务名 -> 结束时间
queued: set[str] = set()
finish: dict[str, int] = {}
seq, t, MAX_ATTEMPTS = 0, 0, 3
while len(done) < len(TASKS):
```

#### 第 5 段 · 原文件第 36～51 行

```python
    for name, end in sorted(running.items()):
        if end == t:
            task = by_name[name]
            del running[name]
            if task.attempts <= task.fail_times and task.attempts < MAX_ATTEMPTS:
                print(f"t={t:>2} ✗ {name} 第 {task.attempts} 次失败，1 秒后重试")
                task.arrive, queued = t + 1, queued - {name}     # 退避 1 秒后重新进就绪队列
            else:
                done.add(name)                                   # 超过重试次数的进死信，这里也算结束
                finish[name] = t
                print(f"t={t:>2} {'☠ 进死信' if task.attempts <= task.fail_times else '✓'} {name}")
    for task in TASKS:                       # 依赖全部完成 + 已到达，才进入就绪队列
        if task.name not in done | queued | running.keys() and task.arrive <= t and set(task.deps) <= done:
            heapq.heappush(ready, (task.prio, seq, task.name))
            queued.add(task.name)
            seq += 1
```

#### 第 6 段 · 原文件第 52～66 行

```python
    skipped = []
    while ready:                             # 按优先级派发，池子满了的先放一边
        prio, s, name = heapq.heappop(ready)
        task = by_name[name]
        busy = sum(by_name[r].agent == task.agent for r in running)
        if busy >= POOLS[task.agent]:
            skipped.append((prio, s, name))
            continue
        task.attempts += 1
        running[name] = t + task.cost
        print(f"t={t:>2} ▶ {name}（{task.agent}，P{prio}）")
    for item in skipped:
        heapq.heappush(ready, item)
    t += 1
print(f"全部完成用时 {t - 1} 秒；P0 故障 t=3 到达，t={finish['验证修复']} 验证完，插在了「写登录页面」前面")
```

### 参考输出（你的程序最后应该打印出这些）

```text
t= 0 ▶ 调研登录方案（researcher，P2）
t= 2 ✓ 调研登录方案
t= 2 ▶ 写登录接口（coder，P2）
t= 5 ✓ 写登录接口
t= 5 ▶ 修线上 Bug（coder，P0）
t= 7 ✓ 修线上 Bug
t= 7 ▶ 验证修复（tester，P0）
t= 7 ▶ 写登录页面（coder，P2）
t= 8 ✓ 验证修复
t= 9 ✓ 写登录页面
t= 9 ▶ 登录测试（tester，P2）
t=11 ✗ 登录测试 第 1 次失败，1 秒后重试
t=12 ▶ 登录测试（tester，P2）
t=14 ✓ 登录测试
全部完成用时 14 秒；P0 故障 t=3 到达，t=8 验证完，插在了「写登录页面」前面
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，t=5 写登录接口完成后，coder 池接着跑的是？

- A. 写登录页面（P2）
- B. 修线上 Bug（P0）
- C. 登录测试

<details><summary>答案与解析</summary>

**正确答案：B**。"写登录页面"t=2 就绪、"修线上 Bug"t=3 就绪，但 P0 优先级更高，在 coder 空出来时先拿到。

</details>

### 2. 先作答

# "登录测试"第 1 次失败后，什么时候重新开始？

- A. t=11
- B. t=12
- C. t=14

<details><summary>答案与解析</summary>

**正确答案：B**。t=11 失败，arrive 设为 t+1，t=12 重新进入就绪队列并立即派发，t=14 完成。

</details>

### 3. 先作答

# 最后一行打印的总用时是？

- A. 全部完成用时 14 秒
- B. 全部完成用时 12 秒
- C. 全部完成用时 16 秒

<details><summary>答案与解析</summary>

**正确答案：A**。最后一个节点"登录测试"在 t=14 完成。

</details>

### 4. 先作答

P0 任务依赖一个 P2 节点，P2 节点一直被别的 P1 任务插队，这叫什么问题？

- A. 饥饿
- B. 优先级反转
- C. 死锁

<details><summary>答案与解析</summary>

**正确答案：B**。高优先级任务被低优先级依赖拖住，解决方法是把优先级沿依赖向上游传递。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 多 Agent 调度的四个决策维度？</summary>

DAG 依赖决定能不能开始；优先级决定谁先开始；Agent 池容量决定能同时跑几个；重试、死信、超时决定失败了怎么办。

</details>

<details><summary>2. 优先级反转和饥饿怎么处理？</summary>

反转：把高优先级沿依赖传递给上游节点；饥饿：按等待时间逐步提高优先级（aging）或给低优先级保留槽位。

</details>

<details><summary>3. 调度器怎么做高可用？</summary>

状态全部落库，调度器无状态多实例；用 SKIP LOCKED 抢就绪节点或租约选主，挂了别的实例从库里继续。

</details>

## 动手任务

1. 给今天的代码加"优先级继承"：新增一个 P0 任务"发布热修复"，依赖"写登录页面"（P2）。让被依赖的节点临时继承 P0，打印前后的派发顺序对比。
2. 把"登录测试"的 `fail_times` 改成 5，确认它在第 3 次失败后进入死信、程序能正常结束。
3. 写一段 SQL：找出某个 DAG 里所有"上游全部完成"的 pending 节点（参考上面的 pre）。

交付：两段修改后的代码输出、SQL。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在练系统设计题"设计多 Agent 任务调度系统"，下面是我的 DAG 数据模型、调度流程和失败处理（粘贴）。请你扮演面试官，从这几个角度连环追问：Planner 动态生成的 DAG 怎么校验、Agent 池容量怎么跨机器控制、优先级反转和饥饿、取消一个跑了一半的 DAG、调度器宕机。每次只问一个问题，我答完你只说缺了什么，不给完整答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 261 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day260](../Day260/README.md) ｜ [总目录](../INDEX.md) ｜ [Day262 →](../Day262/README.md)
