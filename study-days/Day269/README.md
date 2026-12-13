# Day 269 · 消息队列：Kafka / RabbitMQ 与可靠投递

> 第 39 周 · 后端深度补强 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-08（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能对比 Kafka 和 RabbitMQ 的模型和适用场景，讲清"至少一次 + 消费端幂等"的可靠投递链路（生产者确认、Broker 持久化、消费后 ack、Outbox），并用代码证明不做幂等会重复记账

**为什么值得学**："消息丢了 / 重复了怎么办"是中间件面试的必考题；YokeAgent 的任务分发、Run 事件、计费都是异步消息，重复消费就是重复扣费、重复执行工具

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 怎么保证消息不丢？
2. 怎么保证不重复消费？
3. Kafka 和 RabbitMQ 怎么选？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Broker | 消息中间件的服务端，负责存消息、投递消息 |
| Kafka partition / offset | Kafka 把一个 topic 切成多个分区，每个分区是一个只追加的日志，offset 是消息在日志里的位置 |
| consumer group | 同一组的消费者分摊分区，一个分区同一时刻只给组里一个消费者 |
| RabbitMQ exchange / queue | 生产者发到交换机，交换机按路由规则投到队列，消费者从队列拿 |
| ack 确认 | 消费者告诉 Broker"这条处理完了"，没 ack 的消息会重新投递 |
| publisher confirm / acks=all | Broker 告诉生产者"这条已经安全存好了" |
| 至少一次 at-least-once | 保证不丢，但可能重复；配合幂等消费，效果上等于"恰好一次" |
| Outbox 模式 | 业务数据和"待发送消息"写进同一个数据库事务，再由后台把消息发出去 |

**结论**：消息可靠性要分三段看：**生产者别丢**（确认 + 重试）、**Broker 别丢**（持久化 + 多副本）、**消费者别丢**（处理完再 ack）。三段都做到，结果是"至少一次"，**重复不可避免**，所以消费端必须幂等。所谓"恰好一次"，在业务里基本等于"至少一次 + 幂等"。

**1. Kafka 和 RabbitMQ 怎么选**

|  | Kafka | RabbitMQ |
| --- | --- | --- |
| 模型 | 分区日志，消费者自己记 offset，消息消费后不删（按保留时间删） | 队列，消费 ack 后删除 |
| 擅长 | 高吞吐、事件流、日志、可回放（重置 offset 重新消费） | 灵活路由、延迟 / 优先级、单条任务分发 |
| 顺序 | 分区内有序，按 key 分区（如 run_id）保证同一 Run 有序 | 单队列单消费者有序，多消费者就乱 |
| 可靠配置 | `acks=all`、`replication.factor=3`、`min.insync.replicas=2` | publisher confirm、durable 队列、持久化消息、quorum queue |
| 重试 / 死信 | 没有内置，自己建重试 topic 和死信 topic | nack + 死信交换机 DLX、TTL |

Kafka 3.0 起生产者默认 `acks=all` 且开启幂等生产（Broker 按生产者 ID + 序号去重），Kafka 4.x 只支持 KRaft，不再依赖 ZooKeeper。RabbitMQ 新版本推荐用 quorum queue（基于 Raft）做高可用。前端类比：Kafka 像 **Redux 的 action 日志**，谁都能从头回放；RabbitMQ 像**任务派单**，派出去处理完就划掉。

**2. 今天代码里的两次重复**

- **生产者重复**：m2 已经存进 Broker，但确认在网络上丢了，生产者超时重发，队列里有两条 m2。
- **消费者重复**：m3 处理完、ack 之前进程崩溃，Broker 认为没处理，重新投递。

不做幂等，记账 880（正确是 500）；做了幂等，两次重复都被跳过。注意代码的顺序：**先处理，再 ack**。如果反过来先 ack 再处理，崩溃时消息就丢了，这是"至多一次"。

**3. 幂等消费怎么落地**

```
-- 去重表，和业务写入放在同一个数据库事务里
CREATE TABLE consumed_messages (msg_id TEXT PRIMARY KEY, consumed_at TIMESTAMPTZ DEFAULT now());

BEGIN;
INSERT INTO consumed_messages (msg_id) VALUES ($1) ON CONFLICT DO NOTHING;   -- 影响 0 行 = 重复，直接提交并 ack
UPDATE tenant_usage SET tokens = tokens + $2 WHERE tenant_id = $3;
COMMIT;   -- 提交成功后再 ack
```

关键点：msg_id 必须是**业务唯一 ID**（生产者重试也不变），不能用 Broker 生成的投递 ID；去重记录和业务更新**同一个事务**，否则"记了账没记去重"照样重复。天然幂等的操作（`SET status='done'`）可以不建表。

**4. 生产者这一侧：Outbox 模式**：业务写数据库成功了，发消息却失败了怎么办？把消息先写进同库的 `outbox` 表，和业务数据同一个事务提交，后台 relay 进程轮询 outbox 发到 MQ，发成功再标记。消息可能重复发，但绝不会"数据改了消息没发"。也可以用 CDC（如 Debezium 读 PostgreSQL WAL）代替轮询。

**5. 其他高频追问**

- **消息积压**：先看消费者是不是卡在慢依赖上；扩容消费者（Kafka 消费者数不能超过分区数）；临时把消息转存，先保核心。
- **毒消息**：一直处理失败的消息，重试 N 次后进死信队列，别让它堵住后面的消息（第 8 周学过）。
- **顺序**：只在需要的范围内保证顺序，比如同一个 run_id 的事件进同一分区。

**在 YokeAgent 里**：现在任务分发用 Redis 上的 arq 队列（第 8 周），Run 事件和计费事件量大了以后适合换 Kafka，按 run_id 分区保证事件有序，前端回放、计费、Trace 三个消费者组各自消费。工具调用的幂等键（run_id + tool_call_id，M21、M27）和今天的 msg_id 去重是同一个思路。

**面试这样答：**可靠投递分三段：生产者用 confirm 或 acks=all 加重试，关键业务用 Outbox 把消息和业务数据放进同一个事务；Broker 开持久化和多副本，Kafka 配 replication.factor=3、min.insync.replicas=2；消费者处理完再手动 ack 或提交 offset。这样得到的是至少一次，重复无法避免，所以消费端要幂等：用业务唯一的消息 ID 建去重表，和业务更新放在同一个事务里。Kafka 适合高吞吐、可回放的事件流，RabbitMQ 适合灵活路由的任务分发。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day269_mq_reliable.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 269        # 打开这一天
node study-days/day.js 269 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day269_mq_reliable.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class Msg` |
| 11 | `class Broker` |
| 12 | `def __init__()` |
| 16 | `def publish()` |
| 19 | `def deliver()` |
| 26 | `def ack()` |
| 29 | `def requeue_unacked()` |
| 33 | `def produce()` |
| 41 | `def consume()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 消息队列可靠投递模拟：生产者重试 + 消费后才 ack（至少一次）+ 消费端幂等
from collections import deque
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 5～9 行

```python
@dataclass(frozen=True)
class Msg:
    msg_id: str  # 业务唯一 ID，生产者重试也不变
    run_id: str
    tokens: int
```

#### 第 3 段 · 原文件第 11～14 行

```python
class Broker:
    def __init__(self) -> None:
        self.queue: deque[Msg] = deque()
        self.unacked: dict[str, Msg] = {}
```

#### 第 4 段 · 原文件第 16～17 行

```python
    def publish(self, msg: Msg) -> None:
        self.queue.append(msg)
```

#### 第 5 段 · 原文件第 19～24 行

```python
    def deliver(self) -> Msg | None:
        if not self.queue:
            return None
        msg = self.queue.popleft()
        self.unacked[msg.msg_id] = msg  # 投递后进入"待确认"，没 ack 不算完
        return msg
```

#### 第 6 段 · 原文件第 26～27 行

```python
    def ack(self, msg_id: str) -> None:
        self.unacked.pop(msg_id)
```

#### 第 7 段 · 原文件第 29～31 行

```python
    def requeue_unacked(self) -> None:  # 消费者断开连接：未确认的消息重新投递
        self.queue.extend(self.unacked.values())
        self.unacked.clear()
```

#### 第 8 段 · 原文件第 33～39 行

```python
def produce(broker: Broker) -> None:
    for i, tokens in enumerate([120, 300, 80], start=1):
        msg = Msg(f"m{i}", f"run-{i}", tokens)
        broker.publish(msg)
        if i == 2:  # 模拟 broker 的确认在网络上丢了，生产者超时重发同一条
            print("生产者: m2 确认超时，重发")
            broker.publish(msg)
```

#### 第 9 段 · 原文件第 41～56 行

```python
def consume(broker: Broker, idempotent: bool) -> int:
    billed = 0  # 本例的业务副作用：给租户记账
    processed: set[str] = set()  # 生产里是一张带唯一约束的表，和记账在同一个数据库事务里
    crashed = False
    while True:
        msg = broker.deliver()
        if msg is None:
            if broker.unacked:
                broker.requeue_unacked()
                continue
            return billed
        if idempotent and msg.msg_id in processed:
            print(f"  跳过重复消息 {msg.msg_id}")
            broker.ack(msg.msg_id)
            continue
        billed += msg.tokens
```

#### 第 10 段 · 原文件第 57～63 行

```python
        processed.add(msg.msg_id)
        if msg.msg_id == "m3" and not crashed:  # 处理完、ack 之前进程崩溃
            crashed = True
            print(f"  处理完 {msg.msg_id} 但 ack 前崩溃，消息会重投")
            broker.requeue_unacked()
            continue
        broker.ack(msg.msg_id)
```

#### 第 11 段 · 原文件第 65～71 行

```python
for idem in (False, True):
    print(f"=== 消费端幂等: {idem} ===")
    b = Broker()
    produce(b)
    print("队列里的消息:", [m.msg_id for m in b.queue])
    total = consume(b, idem)
    print(f"记账 token 总数: {total}（正确应为 {120 + 300 + 80}）")
```

### 参考输出（你的程序最后应该打印出这些）

```text
=== 消费端幂等: False ===
生产者: m2 确认超时，重发
队列里的消息: ['m1', 'm2', 'm2', 'm3']
  处理完 m3 但 ack 前崩溃，消息会重投
记账 token 总数: 880（正确应为 500）
=== 消费端幂等: True ===
生产者: m2 确认超时，重发
队列里的消息: ['m1', 'm2', 'm2', 'm3']
  跳过重复消息 m2
  处理完 m3 但 ack 前崩溃，消息会重投
  跳过重复消息 m3
记账 token 总数: 500（正确应为 500）
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# 消费端不做幂等时，记账 token 总数是？
```

- A. 500
- B. 800
- C. 880

<details><summary>答案与解析</summary>

**正确答案：C**。m2 被生产者重发多记 300，m3 ack 前崩溃被重投多记 80：500 + 300 + 80 = 880。

</details>

### 2. 先作答

消费者"先 ack 再处理"，处理时崩溃，结果是？

- A. 消息重复
- B. 消息丢失
- C. 没有影响

<details><summary>答案与解析</summary>

**正确答案：B**。Broker 已经认为处理完了不会重投，这是至多一次。应该处理完再 ack。

</details>

### 3. 先作答

幂等去重用的 msg_id 应该是？

- A. Broker 每次投递生成的 delivery tag
- B. 生产者生成的业务唯一 ID，重试时不变
- C. 消费时的时间戳

<details><summary>答案与解析</summary>

**正确答案：B**。重发和重投时 Broker 侧的 ID 可能变，只有业务 ID 能识别"同一件事"。

</details>

### 4. 先作答

Kafka 里想让同一个 Run 的事件按顺序消费，应该？

- A. 只建一个分区
- B. 用 run_id 作为消息 key，同一个 run 进同一分区
- C. 消费者里排序

<details><summary>答案与解析</summary>

**正确答案：B**。Kafka 只保证分区内有序，按 key 分区既保序又能并行。

</details>

### 5. 先作答

业务写库成功但发 MQ 失败，最常用的解决办法是？

- A. 先发消息再写库
- B. Outbox：消息和业务数据写同一个事务，后台再发
- C. 发送失败就忽略

<details><summary>答案与解析</summary>

**正确答案：B**。Outbox 保证"数据改了消息一定会发"，代价是可能重复，交给消费端幂等。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 怎么保证消息不丢？</summary>

生产者 confirm / acks=all + 重试（关键业务用 Outbox）；Broker 持久化 + 多副本；消费者处理完再 ack。

</details>

<details><summary>2. 怎么保证不重复消费？</summary>

做不到不重复投递，只能幂等消费：业务唯一 msg_id 建去重表，和业务更新同一个事务。

</details>

<details><summary>3. Kafka 和 RabbitMQ 怎么选？</summary>

Kafka 是分区日志，高吞吐、可回放、分区内有序，适合事件流；RabbitMQ 是队列 + 路由，适合任务分发、延迟和死信。

</details>

## 动手任务

运行今天的代码，然后：① 把 `processed` 和 `billed` 改成用 `sqlite3` 内存库存，去重和记账放在同一个事务里（`INSERT ... ON CONFLICT DO NOTHING` 判断 rowcount）；② 加一个"处理时抛异常"的毒消息 m4，重试 3 次后放进 `dead_letters` 列表，不影响 m1～m3；③ 打印最终记账和死信列表。交付：代码和输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了消息队列的可靠投递（粘贴我的代码和笔记）。请你扮演中间件方向的面试官，从"你们的消息会丢吗、会重复吗"开始追问：生产者、Broker、消费者三段分别怎么保证；Kafka 的 acks 和 ISR；Outbox 模式；幂等消费的实现细节和事务边界；积压和毒消息怎么处理；Kafka 和 RabbitMQ 的选型。一次只问一个问题，我答完先指出漏洞再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 269 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day268](../Day268/README.md) ｜ [总目录](../INDEX.md) ｜ [Day270 →](../Day270/README.md)
