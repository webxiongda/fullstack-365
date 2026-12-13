# Day 254 · 设计企业级 Agent 平台

> 第 37 周 · 系统设计（上） ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-08-24（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用七步框架完整设计一个企业级 Agent 平台：说清控制面 / 数据面分离、Run 状态机、幂等提交、多租户、审批和观测，并能回答面试官的常见追问

**为什么值得学**："设计一个企业级 Agent 平台"是 Agent 平台研发岗出现频率最高的系统设计题，而它几乎就是 YokeAgent 本身；能把 M27～M36 做过的东西串成一张架构图，就是最有说服力的回答

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 企业级 Agent 平台怎么分层？
2. Run 状态机为什么是核心？
3. 同一个任务怎么防止被重复执行？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 控制面 Control Plane | 管"规则"的部分：Agent 配置、版本、租户、配额、权限，变化慢、请求少 |
| 数据面 Data Plane | 真正"干活"的部分：队列、Worker、模型调用、工具执行，量大、要能横向扩 |
| Run / Step | 一次任务执行叫 Run，里面每次模型调用或工具调用叫 Step（M2 定下的领域模型） |
| 幂等键 Idempotency Key | 客户端给每次提交带一个唯一键，重复提交时返回同一个 Run，不会跑两遍 |
| 事件日志 | 按顺序追加的执行记录，只增不改，用来回放、审计和断线补发 |

**结论**：企业级 Agent 平台 = **控制面**（配置、租户、配额、审批）+ **数据面**（队列、Worker、状态机、模型网关、工具沙箱）+ **观测**（Trace、成本、评测）。核心是一个**严格的 Run 状态机**：所有状态变化都经过它、都写事件日志，这样崩溃能恢复、过程能回放、账能对上。

**1. 需求澄清（先问这些）**

- 功能：租户管理员配置 Agent（模型、工具、Prompt、预算）；用户提交任务、实时看进度、审批危险操作、取消；管理员看成本和 Trace。
- 非功能（假设面试官给的数）：200 个租户、5 万日活、每人每天 4 个任务、平均 2 分钟、8 次模型调用；可用性 99.9%；数据按租户隔离；单任务成本上限可配置。
- 这次不做：模型训练、私有化 GPU 推理（只接模型 API）。

**2. 容量估算**（直接用第 253 天的结果）：每天 20 万任务，峰值约 7 次/秒，**同时在跑约 830 个**，模型调用峰值每分钟约 3300 次，每天约 48 亿 token。存储：每个 Run 平均 30 个事件 × 1KB = 30KB，每天 6GB，一年约 2TB，事件表要按月分区，冷数据转对象存储。

**3. 架构分层**

| 层 | 组件 | 关键点 |
| --- | --- | --- |
| 接入层 | API 网关、鉴权、SSE 网关 | JWT + 租户识别；提交接口只写库入队，立即返回 run_id |
| 控制面 | Agent 配置服务、租户 / 配额、审批服务 | 配置不可变版本 + 灰度（M33）；审批结果写回 Run |
| 调度 | 任务队列（Redis Stream / PG 队列）、调度器 | 按租户公平调度、优先级、取消传播（M28） |
| 执行层 | Worker 池（asyncio）、Run 状态机、Checkpoint | 无状态 Worker，状态全在库里，任何 Worker 都能接着跑（M27） |
| 能力层 | 模型网关、工具注册 / MCP、代码沙箱 | 统一限流、Fallback；工具权限分级；沙箱无网络（M29） |
| 数据层 | PostgreSQL、Redis、向量库、对象存储 | Run / Step / 事件按 tenant_id 隔离；大文件放对象存储 |
| 观测 | OpenTelemetry、Langfuse、评测流水线 | 每个 Run 一条 Trace，按租户统计 token 和费用（M30、M31） |

为什么要分控制面和数据面：两边的**变化频率和扩容方式不同**。控制面请求少、要求强一致；数据面请求多、要求能横向加 Worker。分开之后数据面挂了，管理员还能改配置、关租户；控制面发布新版本，也不会打断正在跑的任务。前端类比：控制面像后台管理系统，数据面像 C 端的高并发页面，两者分开部署。

**4. 数据模型**

```
agents(id, tenant_id, name, current_version)
agent_versions(agent_id, version, config_json, created_by)   -- 不可变
runs(id, tenant_id, agent_id, agent_version, status, cursor, idem_key,
     budget_tokens, used_tokens, version, created_at)
     UNIQUE (tenant_id, idem_key)                             -- 幂等提交
steps(run_id, seq, kind, input, output, tokens, status)       -- 一次调用一行
run_events(run_id, seq, type, payload, ts)  PARTITION BY RANGE (ts)
approvals(run_id, step_seq, approver, decision, ts)
```

**5. 关键流程：提交一个任务到完成**

1. 客户端带幂等键调用 `POST /runs`：`INSERT ... ON CONFLICT (tenant_id, idem_key) DO NOTHING`，冲突就返回已有 run_id。今天代码里第二次提交返回同一个 run-1。
2. 写库和入队要原子：用 Outbox 表或"PG 当队列"（`SELECT ... FOR UPDATE SKIP LOCKED`），避免写库成功、入队失败。
3. Worker 取任务，`pending → running`，按 Step 执行，每步写 Step 和事件、更新 cursor（Checkpoint）。
4. 遇到需要审批的工具：`running → waiting`，**Worker 立刻释放**，前端收到审批事件。今天代码里 run-1 停在 waiting 时，Worker 去跑了 run-2。
5. 审批通过后 Run 重新入队，任意 Worker 从 cursor 接着跑，最后 `running → succeeded`。
6. 非法流转一律拒绝：今天代码里对已经 succeeded 的 run-2 再改成 running，直接抛错。状态机就是平台的"宪法"，防止并发和 Bug 把状态改乱。

**6. 扩展与故障**

| 场景 | 处理 |
| --- | --- |
| Worker 崩溃 | 租约（lease）过期后别的 Worker 接管，从最后一个 Checkpoint 恢复；有副作用的工具靠幂等键防重复（第 256 天） |
| 模型 API 限流 / 挂掉 | 模型网关排队 + 熔断 + 切备用厂商（第 260 天） |
| 某个租户刷爆系统 | 租户级并发上限 + 公平调度 + 预算熔断 |
| 事件表太大 | 按月分区，90 天前的转对象存储 |
| 新版本 Agent 配置有问题 | 灰度 + 评测门禁 + 一键回滚（M33） |

**7. 面试官追问**

- "为什么不直接用 Celery？"→ Celery 适合短任务；Agent 任务要暂停等审批、要按步恢复、要按租户公平调度，这些都要自己的状态机，队列只负责"通知有活干"。
- "状态放 Redis 还是 PostgreSQL？"→ Run 的权威状态放 PostgreSQL（要事务、要查询、要审计），Redis 放队列、限流计数和缓存。
- "多租户怎么隔离？"→ 默认共享表 + tenant_id + 行级安全（RLS），大客户可以独立 schema 或独立库；配额、限流、缓存 key 都带 tenant_id。
- "怎么保证同一个 Run 不被两个 Worker 同时跑？"→ 领任务时用 `SKIP LOCKED` + 租约，写 Checkpoint 时带版本号乐观锁。

**面试这样答：**我会把平台拆成控制面和数据面。控制面管 Agent 配置版本、租户配额和审批；数据面是提交接口、任务队列、无状态 Worker 池、模型网关和工具沙箱，状态全部落在 PostgreSQL。核心是 Run 状态机：pending、running、waiting、succeeded、failed、cancelled，所有流转都校验并写事件日志。提交带幂等键防重复；每步写 Checkpoint，Worker 崩溃后别的 Worker 从 cursor 接着跑；等审批时进入 waiting 并释放 Worker。按我们的估算峰值约 830 个任务同时在跑，真正的瓶颈是模型限额，所以模型网关要统一限流和 Fallback，再配合租户级公平调度和预算熔断。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day254_agent_platform.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 254        # 打开这一天
node study-days/day.js 254 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day254_agent_platform.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `class Run` |
| 23 | `class Platform` |
| 24 | `def __init__()` |
| 29 | `def submit()` |
| 38 | `def move()` |
| 44 | `def work_once()` |
| 57 | `def approve()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 企业级 Agent 平台的骨架：控制面收任务（幂等）→ 队列 → 数据面 Worker 执行 → 状态机 + 事件日志
from collections import deque
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 5～10 行

```python
# 合法的状态流转，其他一律拒绝（状态机是平台的"宪法"）
TRANSITIONS = {
    "pending": {"running", "cancelled"},
    "running": {"waiting", "succeeded", "failed", "cancelled"},
    "waiting": {"running", "cancelled"},
}
```

#### 第 3 段 · 原文件第 13～20 行

```python
@dataclass
class Run:
    run_id: str
    tenant: str
    steps: list[str]
    status: str = "pending"
    cursor: int = 0                      # 执行到第几步
    events: list[str] = field(default_factory=list)
```

#### 第 4 段 · 原文件第 23～27 行

```python
class Platform:
    def __init__(self) -> None:
        self.runs: dict[str, Run] = {}
        self.idem: dict[tuple[str, str], str] = {}   # (租户, 幂等键) -> run_id
        self.queue: deque[str] = deque()
```

#### 第 5 段 · 原文件第 29～36 行

```python
    def submit(self, tenant: str, idem_key: str, steps: list[str]) -> str:
        if (tenant, idem_key) in self.idem:          # 前端重复点击 / 网关重试：返回同一个 run
            return self.idem[(tenant, idem_key)]
        run_id = f"run-{len(self.runs) + 1}"
        self.runs[run_id] = Run(run_id, tenant, steps)
        self.idem[(tenant, idem_key)] = run_id
        self.queue.append(run_id)
        return run_id
```

#### 第 6 段 · 原文件第 38～42 行

```python
    def move(self, run: Run, to: str) -> None:
        if to not in TRANSITIONS.get(run.status, set()):
            raise ValueError(f"{run.run_id}: 非法流转 {run.status} -> {to}")
        run.events.append(f"{run.status}->{to}")
        run.status = to
```

#### 第 7 段 · 原文件第 44～55 行

```python
    def work_once(self) -> None:
        # 数据面：Worker 从队列取任务，逐步执行；遇到 approve 步骤进入 waiting，交出 Worker
        run = self.runs[self.queue.popleft()]
        self.move(run, "running")
        while run.cursor < len(run.steps):
            step = run.steps[run.cursor]
            if step == "approve":               # 等人审批：不占着 Worker
                self.move(run, "waiting")
                return
            run.events.append(f"step:{step}")
            run.cursor += 1
        self.move(run, "succeeded")
```

#### 第 8 段 · 原文件第 57～61 行

```python
    def approve(self, run_id: str) -> None:
        run = self.runs[run_id]
        run.events.append("approved")
        run.cursor += 1                      # 审批步骤本身算完成
        self.queue.append(run_id)            # 重新入队，任何 Worker 都能接着跑
```

#### 第 9 段 · 原文件第 64～78 行

```python
p = Platform()
a = p.submit("acme", "req-1", ["plan", "search", "approve", "send_mail"])
b = p.submit("acme", "req-1", ["plan", "search", "approve", "send_mail"])
c = p.submit("globex", "req-9", ["plan", "summarize"])
print("重复提交返回同一个 run:", a == b, "| 队列:", list(p.queue))
p.work_once()
p.work_once()
print(a, p.runs[a].status, "|", c, p.runs[c].status)
p.approve(a)
p.work_once()
print(a, p.runs[a].status, p.runs[a].events)
try:
    p.move(p.runs[c], "running")
except ValueError as e:
    print("拒绝:", e)
```

### 参考输出（你的程序最后应该打印出这些）

```text
重复提交返回同一个 run: True | 队列: ['run-1', 'run-2']
run-1 waiting | run-2 succeeded
run-1 succeeded ['pending->running', 'step:plan', 'step:search', 'running->waiting', 'approved', 'waiting->running', 'step:send_mail', 'running->succeeded']
拒绝: run-2: 非法流转 succeeded -> running
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码里，b = p.submit("acme", "req-1", ...) 之后
print(a == b, list(p.queue))
```

- A. True ['run-1', 'run-2']
- B. False ['run-1', 'run-2', 'run-3']
- C. True ['run-1']

<details><summary>答案与解析</summary>

**正确答案：A**。同一个租户、同一个幂等键返回已有的 run-1，不再入队；globex 的任务是 run-2，所以队列里只有两个。

</details>

### 2. 先作答

# 第一次 work_once() 之后 run-1 的状态是？

- A. succeeded
- B. running
- C. waiting

<details><summary>答案与解析</summary>

**正确答案：C**。执行完 plan、search 后遇到 approve 步骤，状态改成 waiting 并 return，Worker 被释放去跑 run-2。

</details>

### 3. 先作答

为什么要把控制面和数据面分开？

- A. 为了多用几个微服务
- B. 两边的变化频率、一致性要求和扩容方式不同；数据面故障时还能改配置、关租户
- C. 控制面需要 GPU

<details><summary>答案与解析</summary>

**正确答案：B**。控制面请求少、要求强一致；数据面量大、要能横向扩。分开后互不拖累。

</details>

### 4. 先作答

提交接口"写 runs 表成功、发队列消息失败"，任务就丢了。标准做法是？

- A. 先发队列再写库
- B. Outbox 表或用 PG 当队列（SKIP LOCKED），保证写库和入队在一个事务里
- C. 失败了让用户再点一次

<details><summary>答案与解析</summary>

**正确答案：B**。双写不一致是经典问题，用事务内的 Outbox 或直接以数据库为队列解决。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 企业级 Agent 平台怎么分层？</summary>

接入层（鉴权、SSE）→ 控制面（配置版本、租户配额、审批）→ 调度（队列、公平调度）→ 执行层（无状态 Worker、状态机、Checkpoint）→ 能力层（模型网关、工具、沙箱）→ 数据层 → 观测。

</details>

<details><summary>2. Run 状态机为什么是核心？</summary>

所有状态变化都经过它校验并写事件日志，非法流转直接拒绝；这样崩溃可恢复、过程可回放、审批和取消有统一入口，并发 Bug 不会把状态改乱。

</details>

<details><summary>3. 同一个任务怎么防止被重复执行？</summary>

提交时 (tenant_id, idem_key) 唯一约束防重复提交；领任务用 SKIP LOCKED + 租约；写 Checkpoint 带版本号乐观锁；有副作用的工具再加幂等键。

</details>

## 动手任务

1. 给今天的代码加一个 `cancel(run_id)`：pending / waiting 的任务可以直接取消，running 的任务打上取消标记，Worker 在下一步开始前检查并改成 cancelled。打印一次合法取消和一次非法取消（对 succeeded 的任务取消）。
2. 在 `yoke-agent/docs/system-design/agent-platform.md` 画出（或用表格写出）YokeAgent 的分层架构，每层标出对应的里程碑编号（M27、M28……）。
3. 写下 3 个你认为面试官最可能追问的问题和你的回答。

交付：带 cancel 的代码和输出、agent-platform.md。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在练系统设计题"设计一个企业级 Agent 平台"，下面是我的架构分层、数据模型和提交任务的关键流程（粘贴）。请你扮演 AI 平台研发岗的面试官：先只问需求澄清阶段我漏掉的问题；然后针对我的设计连环追问，重点追问状态机、幂等、多租户隔离和模型限额；每次只问一个问题，我回答后告诉我"回答到位 / 不到位"以及缺了什么关键词，不要直接给完整答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 254 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day253](../Day253/README.md) ｜ [总目录](../INDEX.md) ｜ [Day255 →](../Day255/README.md)
