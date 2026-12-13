# Day 270 · 分布式：CAP、一致性与分布式事务

> 第 39 周 · 后端深度补强 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-09（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用自己的话讲清 CAP、常见一致性模型，对比 2PC、TCC、Saga、本地消息表四种分布式事务方案，并用代码实现带补偿重试和幂等的 Saga

**为什么值得学**："跨服务怎么保证一致性"是系统设计和后端面试的压轴题；Agent 执行一串有副作用的工具（冻结配额、建沙箱、部署、发通知）本质上就是一个 Saga，失败了要能撤回

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 2PC、TCC、Saga 怎么选？
2. Saga 补偿有什么要求？
3. CAP 怎么理解？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| CAP | 网络分区（P）发生时，一致性（C）和可用性（A）只能保一个 |
| 强一致 / 线性一致 | 写成功后，任何人马上读都是新值，像只有一份数据 |
| 最终一致 | 短时间内不同地方读到的可能不同，但不再写的话最终会一样 |
| 2PC 两阶段提交 | 协调者先问所有参与者"能提交吗"，都说能才统一提交 |
| TCC | Try 预留资源、Confirm 确认、Cancel 释放，三个接口都由业务自己写 |
| Saga | 把长事务拆成一串本地事务，每步配一个补偿动作，失败时倒着补偿 |
| 补偿 compensation | 用一个新操作抵消之前操作的效果（退款、释放、关闭），而不是数据库回滚 |
| Raft / 多数派 | 写入超过半数节点才算成功，etcd、Kafka KRaft 都用它保证强一致 |

**结论**：分布式系统里网络一定会出问题，所以 CAP 实际是在问"**出问题时你选报错还是选返回可能旧的数据**"。跨服务事务基本不用 2PC 这种强一致方案，互联网业务主流是**最终一致**：本地消息表 / Outbox + MQ + 幂等，或者 Saga 补偿；资金类强要求用 TCC。

**1. CAP 和一致性模型**

- CP：分区时宁可不可用也不返回错的数据，比如 etcd、ZooKeeper，写入要多数派确认。
- AP：分区时继续服务，数据之后再对齐，比如 Redis 主从（异步复制）、DNS、CDN。
- PACELC 补充：没有分区时（E），还要在**延迟（L）和一致性（C）**之间取舍，同步复制更一致但更慢。
- 常用的中间档：**读己之写**（用户自己刚改的必须马上看到，别人可以晚一点），实现方法是写完一段时间内读主库。前端类比：乐观更新 UI 先显示新值，就是在给用户"读己之写"的体验。

**2. 四种分布式事务方案**

| 方案 | 怎么做 | 一致性 | 问题 | 适合 |
| --- | --- | --- | --- | --- |
| 2PC / XA | prepare 全部成功再 commit | 强一致 | 同步阻塞；协调者挂了参与者一直锁着资源 | 同一个团队控制的少数数据库 |
| TCC | Try 冻结 → Confirm 扣减 / Cancel 解冻 | 最终一致，隔离性好（资源已预留） | 每个业务写三个接口；要处理空回滚、悬挂、幂等 | 资金、库存、额度 |
| Saga | 依次执行本地事务，失败倒序补偿 | 最终一致，**没有隔离**（中间状态别人看得见） | 补偿要幂等、要能重试；有些操作补偿不了 | 长流程、跨多个服务 |
| 本地消息表 / Outbox | 业务和消息同事务写，异步投递，下游幂等 | 最终一致 | 下游失败要重试到成功，不能回滚上游 | "上游成功了下游一定要跟上"的场景 |

PostgreSQL 支持 `PREPARE TRANSACTION` 做 2PC 参与者，但默认 `max_prepared_transactions = 0` 是关的，官方也提醒悬挂的 prepared 事务会一直持有锁。

**3. Saga 的两种写法**

- **编排（orchestration）**：一个协调者按顺序调各个服务、记录进度、决定补偿。今天的代码就是这种，流程集中、好排查。
- **协同（choreography）**：每个服务听上一个的事件自己做下一步，没有中心，服务多了很难看清全局。

**4. 今天代码里的三个要点**

1. **倒序补偿**：deploy 失败后，先释放沙箱，再解冻配额，和执行顺序相反。
2. **补偿必须重试到成功**：释放沙箱第 1 次超时，第 2 次成功。补偿不能"失败就算了"，重试多次仍失败要告警转人工。
3. **补偿要幂等**：补偿消息可能被重复投递，`unfreeze_quota` 先查 Saga 日志，已经补偿过就跳过，所以重复补偿后配额还是 800。

Saga 日志在生产里要**落库**：协调者崩溃重启后，读日志就知道做到哪一步、该继续还是该补偿，这和 LangGraph 的 Checkpoint 是同一个思路。

**5. TCC 的三个坑**：**空回滚**（Try 没执行就收到 Cancel，要能识别并直接返回成功）、**悬挂**（Cancel 先到、Try 后到，Try 要检查已取消就拒绝）、**幂等**（Confirm / Cancel 都可能重复调用）。Java 生态的 Seata 封装了 AT、TCC、Saga 模式，Python 生态一般自己实现。

**在 YokeAgent 里**：一次 Run 调用多个有副作用的工具，就是 Saga。每个危险工具在 Tool Registry 里登记补偿动作（创建 PR ↔ 关闭 PR，发布 ↔ 回滚到上个版本，冻结配额 ↔ 解冻）；发邮件这种**补偿不了的操作**放在流程最后，并在执行前走人工审批（M18、M21）。Run 的每一步写入 steps 表，就是 Saga 日志。

**面试这样答：**CAP 说的是网络分区时一致性和可用性只能选一个，实际系统多数选最终一致，再对关键路径做读己之写。分布式事务我会按场景选：2PC 强一致但同步阻塞、协调者是单点，很少用在跨服务；资金和额度用 TCC，Try 先冻结资源，要处理空回滚、悬挂和幂等；长流程用 Saga，每步配补偿，失败倒序补偿，补偿必须幂等、重试到成功，Saga 日志落库支持崩溃后继续；"上游成功下游必须跟上"用 Outbox 加 MQ 加幂等。YokeAgent 里一串有副作用的工具调用就是按 Saga 设计的，补偿不了的操作放最后并要求人工审批。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day270_saga.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 270        # 打开这一天
node study-days/day.js 270 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day270_saga.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `class Step` |
| 15 | `def freeze_quota()` |
| 18 | `def unfreeze_quota()` |
| 23 | `def create_sandbox()` |
| 26 | `def release_sandbox()` |
| 32 | `def deploy()` |
| 37 | `def undo_deploy()` |
| 44 | `def run_saga()` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Saga 编排模拟：每一步都有补偿动作，失败时按相反顺序补偿；补偿要幂等、可重试
from collections.abc import Callable
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 5～7 行

```python
state = {"quota": 1000, "sandboxes": set(), "deployed": []}  # 三个"服务"各自的数据
log: list[str] = []  # Saga 日志：生产里落库，崩溃后靠它继续补偿
flaky = {"release_sandbox": 1}  # 让"释放沙箱"第一次失败，演示补偿重试
```

#### 第 3 段 · 原文件第 9～13 行

```python
@dataclass
class Step:
    name: str
    action: Callable[[str], None]
    compensate: Callable[[str], None]
```

#### 第 4 段 · 原文件第 15～16 行

```python
def freeze_quota(run: str) -> None:
    state["quota"] -= 200
```

#### 第 5 段 · 原文件第 18～21 行

```python
def unfreeze_quota(run: str) -> None:
    if f"comp_freeze_quota:{run}" in log:  # 幂等：已经补偿过就不再加一次
        return
    state["quota"] += 200
```

#### 第 6 段 · 原文件第 23～24 行

```python
def create_sandbox(run: str) -> None:
    state["sandboxes"].add(run)
```

#### 第 7 段 · 原文件第 26～30 行

```python
def release_sandbox(run: str) -> None:
    if flaky["release_sandbox"] > 0:
        flaky["release_sandbox"] -= 1
        raise TimeoutError("sandbox 服务超时")
    state["sandboxes"].discard(run)  # discard 本身幂等
```

#### 第 8 段 · 原文件第 32～35 行

```python
def deploy(run: str) -> None:
    if run == "run-2":
        raise RuntimeError("部署失败：镜像拉取超时")
    state["deployed"].append(run)
```

#### 第 9 段 · 原文件第 37～38 行

```python
def undo_deploy(run: str) -> None:
    pass  # 最后一步失败时它本身没生效，不用撤
```

#### 第 10 段 · 原文件第 40～42 行

```python
STEPS = [Step("freeze_quota", freeze_quota, unfreeze_quota),
         Step("create_sandbox", create_sandbox, release_sandbox),
         Step("deploy", deploy, undo_deploy)]
```

#### 第 11 段 · 原文件第 44～59 行

```python
def run_saga(run: str) -> str:
    done: list[Step] = []
    for step in STEPS:
        try:
            step.action(run)
            log.append(f"{step.name}:{run}")
            done.append(step)
        except Exception as e:
            print(f"  {step.name} 失败: {e}，开始补偿")
            for s in reversed(done):  # 相反顺序补偿
                for attempt in range(1, 4):  # 补偿不能放弃，只能重试（生产里还要告警转人工）
                    try:
                        s.compensate(run)
                        log.append(f"comp_{s.name}:{run}")
                        print(f"  补偿 {s.name} 成功（第 {attempt} 次）")
                        break
```

#### 第 12 段 · 原文件第 60～63 行

```python
                    except TimeoutError as ce:
                        print(f"  补偿 {s.name} 第 {attempt} 次失败: {ce}")
            return "compensated"
    return "succeeded"
```

#### 第 13 段 · 原文件第 65～71 行

```python
for run_id in ["run-1", "run-2"]:
    print(f"{run_id}:")
    print("  结果:", run_saga(run_id))
    print(f"  配额={state['quota']} 沙箱={sorted(state['sandboxes'])} 已部署={state['deployed']}")
unfreeze_quota("run-2")  # 模拟补偿消息被重复投递
print("重复补偿后配额:", state["quota"])
print("Saga 日志:", log)
```

### 参考输出（你的程序最后应该打印出这些）

```text
run-1:
  结果: succeeded
  配额=800 沙箱=['run-1'] 已部署=['run-1']
run-2:
  deploy 失败: 部署失败：镜像拉取超时，开始补偿
  补偿 create_sandbox 第 1 次失败: sandbox 服务超时
  补偿 create_sandbox 成功（第 2 次）
  补偿 freeze_quota 成功（第 1 次）
  结果: compensated
  配额=800 沙箱=['run-1'] 已部署=['run-1']
重复补偿后配额: 800
Saga 日志: ['freeze_quota:run-1', 'create_sandbox:run-1', 'deploy:run-1', 'freeze_quota:run-2', 'create_sandbox:run-2', 'comp_create_sandbox:run-2', 'comp_freeze_quota:run-2']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# run-2 失败后，补偿的执行顺序是？
```

- A. 先解冻配额，再释放沙箱
- B. 先释放沙箱，再解冻配额
- C. 只解冻配额

<details><summary>答案与解析</summary>

**正确答案：B**。补偿按执行顺序的反方向进行：最后成功的 create_sandbox 先补偿，freeze_quota 最后补偿。

</details>

### 2. 先作答

# 代码最后重复调用 unfreeze_quota("run-2")，配额是？

- A. 800
- B. 1000
- C. 1200

<details><summary>答案与解析</summary>

**正确答案：A**。补偿是幂等的：Saga 日志里已有 comp_freeze_quota:run-2，直接跳过，配额保持 800（只有 run-1 占用的 200）。

</details>

### 3. 先作答

Saga 和 TCC 最大的区别是？

- A. Saga 是强一致的
- B. TCC 的 Try 先预留资源，Saga 每一步直接提交、中间状态对外可见
- C. TCC 不需要幂等

<details><summary>答案与解析</summary>

**正确答案：B**。Saga 没有隔离性，别人能看到中间状态；TCC 先冻结，隔离更好但要写三个接口。

</details>

### 4. 先作答

TCC 的"空回滚"指什么？

- A. Cancel 执行失败
- B. Try 还没执行（比如超时没到）就收到了 Cancel
- C. Confirm 执行了两次

<details><summary>答案与解析</summary>

**正确答案：B**。Cancel 要能识别"没有对应的 Try 记录"，直接返回成功，并记录下来防止迟到的 Try 造成悬挂。

</details>

### 5. 先作答

Redis 主从（异步复制）在 CAP 里更接近？

- A. CP
- B. AP
- C. CA

<details><summary>答案与解析</summary>

**正确答案：B**。主库确认写入后不等从库，分区或切换时继续服务但可能丢数据 / 读到旧值，更偏 AP。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 2PC、TCC、Saga 怎么选？</summary>

2PC 强一致但阻塞、协调者单点，很少跨服务用；资金额度用 TCC 先冻结；长流程用 Saga 倒序补偿；上游成功下游必须跟上用 Outbox + MQ + 幂等。

</details>

<details><summary>2. Saga 补偿有什么要求？</summary>

倒序执行、必须幂等、失败要重试到成功（再失败转人工）、Saga 日志落库支持崩溃后继续；补偿不了的操作放最后。

</details>

<details><summary>3. CAP 怎么理解？</summary>

分区一定会发生，发生时选一致（报错 / 不可用）还是选可用（可能返回旧数据）；没分区时还要在延迟和一致性之间取舍（PACELC）。

</details>

## 动手任务

运行今天的代码，然后：① 把 `log` 改成写入 `sqlite3` 表，模拟协调者在"补偿完 create_sandbox 之后"崩溃，写一个 `resume_saga(run)` 读日志继续补偿剩下的步骤；② 给 Step 加一个 `compensable: bool` 字段，新增"发送通知邮件"这一步并标为不可补偿，让编排器在启动时检查：不可补偿的步骤必须排在最后，否则拒绝运行。交付：代码和输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 CAP、一致性模型和分布式事务（粘贴我的 Saga 代码和笔记）。请你扮演系统设计面试官，出一个场景："用户在 YokeAgent 里发起一次付费的代码部署任务，涉及配额服务、沙箱服务、部署服务和通知服务"，让我设计一致性方案。一次只问一个问题，追问 2PC / TCC / Saga 的取舍、补偿失败怎么办、协调者崩溃怎么办、中间状态被用户看到怎么办。不要直接给答案，最后指出我设计里最大的风险。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 270 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day269](../Day269/README.md) ｜ [总目录](../INDEX.md) ｜ [Day271 →](../Day271/README.md)
