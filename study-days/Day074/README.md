# Day 074 · MQ 消费幂等：防重复发券 / 扣款

> 第 11 周 · 微服务协作、MQ 与幂等 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-03-04（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说出重复消费的三个来源，用唯一索引和状态机实现消费幂等，避开"先查后插"和"用 msgId 去重"两个坑

**为什么值得学**：MQ 只保证"至少一次"，重复消费一定会发生；"重复扣款、重复加积分"是真金白银的事故，面试必问幂等怎么做

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：java，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `java -version`，确认是 21.x（不是 8/11/17）
- 在仓库根目录运行命令，路径才对
- 这段代码只用 JDK 标准库，不用装依赖

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 74`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 74 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 74 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `错误: 找不到或无法加载主类` | 运行时写类名，不写 .class；public class 名必须和文件名一致 |
| `错误: 需要 class, interface 或 enum` | 检查大括号是否配对、行尾是否少了分号、引号是不是中文引号 |
| `NullPointerException` | 看堆栈第一行自己的文件，检查对象有没有 new / 是否为 null |
| `UnsupportedClassVersionError` | 编译和运行用的 JDK 版本不一致，统一用 JDK 21 |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 74 天：MQ 消费幂等：防重复发券 / 扣款」，阶段目标：能说出重复消费的三个来源，用唯一索引和状态机实现消费幂等，避开"先查后插"和"用 msgId 去重"两个坑。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 重复消费的三个来源？
2. 消费幂等怎么做？
3. 为什么不用"先查后插"和 msgId 去重？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**结论**：消息不丢的代价是**可能重复**，主流 MQ 都只保证**至少投递一次**。所以不要想着"让 MQ 不重复"，而是让消费者**处理多少次结果都一样**（幂等）。最可靠的做法是**数据库唯一索引**和**带条件的状态更新**。

**重复从哪来**

- **生产者重试**：消息其实到了，ack 丢了，生产者又发一条。这时两条的 msgId 可能不同。
- **消费者提交位点失败**：处理成功了，提交位点前崩溃或超时，重启后从旧位点再消费一次。
- **Rebalance**：消费者增减时队列重新分配，新接手的消费者从上次提交的位点开始，中间那段会再消费一遍。

**幂等方案对比**

| 方案 | 做法 | 适合 |
| --- | --- | --- |
| **唯一索引** | 去重表或业务表上建唯一索引，插入重复就报 `DuplicateKeyException`，捕获后直接确认消息 | 新增类操作：加积分流水、创建订单 |
| **状态机** | `UPDATE ... WHERE id = ? AND status = 'PAID'`，影响行数为 0 说明已经处理过 | 状态流转：发货、退款 |
| 乐观锁版本号 | `UPDATE ... SET version = version + 1 WHERE id = ? AND version = ?` | 更新类操作 |
| Redis SETNX | `SET key 1 NX EX 86400`，设置成功才处理 | 性能要求高、允许极少数重复的场景；Redis 和业务库不在一个事务里 |

```
-- 积分流水表：同一订单只能加一次积分
CREATE TABLE point_log (
  id BIGINT PRIMARY KEY,
  order_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  points INT NOT NULL,
  UNIQUE KEY uk_order (order_id)
);

// 消费者：插入流水和加积分在同一个事务里
@Transactional
public void onOrderPaid(OrderPaid e) {
    try {
        pointLogMapper.insert(e.orderId(), e.userId(), e.points());
    } catch (DuplicateKeyException dup) {
        return;                                  // 处理过了，直接当成功
    }
    userMapper.addPoints(e.userId(), e.points());
}
```

**两个常见坑**

- **先查后插**：`if (!exists(orderId)) insert(...)`。两个消费者线程同时查都不存在，然后都插入、都加积分。查询和插入之间不是原子的，必须靠唯一索引兜底。
- **用 msgId 去重**：生产者重发时 msgId 会变（示例代码里的 m9），按 msgId 挡不住。去重 key 要用**业务唯一键**，比如订单号，或者生产者自己生成的业务消息 id。

还要注意：去重记录和业务操作要在**同一个事务**里。如果先写去重表、业务失败了没回滚，下次重投会被误判成"已处理"，变成丢消息。耗时很长的任务可以加"处理中"状态和超时时间。

**前端类比**：和"防止按钮重复提交"是一回事。前端禁用按钮只是体验优化，真正可靠的是后端用幂等 token 或唯一键兜底；MQ 消费端就是那个后端。

**面试这样答：**"MQ 只保证至少一次，生产者重试、消费者提交位点失败、Rebalance 都会导致重复，所以消费端必须幂等。新增类操作我用业务唯一键加唯一索引，比如积分流水表对订单号建唯一索引，插入冲突就直接确认消息，流水和加积分在同一个事务里；状态流转用带条件的 UPDATE，影响行数为 0 就跳过。不用先查后插，因为有并发窗口；也不用 msgId 去重，因为生产者重发时 msgId 会变。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `IdempotentConsumer.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 74        # 打开这一天
node study-days/day.js 74 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java IdempotentConsumer.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～5 行

```java
// 重复消费与幂等：同一笔订单的"加积分"消息被投递了 3 次，看三种消费者的结果
public class IdempotentConsumer {
    record Msg(String msgId, String orderId, int points) {}
```

#### 第 3 段 · 原文件第 7～11 行

```java
    // 模拟数据库唯一索引：插入重复的 key 会失败（真实场景是 DuplicateKeyException）
    static class UniqueIndex {
        private final Set<String> keys = new HashSet<>();
        boolean insert(String key) { return keys.add(key); }
    }
```

#### 第 4 段 · 原文件第 13～24 行

```java
    static int consume(List<Msg> msgs, String dedupBy) {
        UniqueIndex idx = new UniqueIndex();
        int total = 0;
        for (Msg m : msgs) {
            if (dedupBy != null) {
                String key = dedupBy.equals("msgId") ? m.msgId() : m.orderId();
                if (!idx.insert(key)) continue; // 插入去重表失败 = 处理过了，直接确认消息
            }
            total += m.points();                // 真正的业务：加积分
        }
        return total;
    }
```

#### 第 5 段 · 原文件第 26～32 行

```java
    // 状态机幂等：UPDATE orders SET status='SHIPPED' WHERE id=? AND status='PAID'
    static Map<String, String> status = new HashMap<>(Map.of("o1", "PAID"));
    static int ship(String orderId) {
        if (!"PAID".equals(status.get(orderId))) return 0; // 影响行数 0：已经发过货
        status.put(orderId, "SHIPPED");
        return 1;
    }
```

#### 第 6 段 · 原文件第 34～42 行

```java
    public static void main(String[] args) {
        List<Msg> msgs = List.of(
                new Msg("m1", "o1", 10),  // 第一次投递
                new Msg("m1", "o1", 10),  // 消费超时，Broker 重新投递，msgId 相同
                new Msg("m9", "o1", 10),  // 生产者没收到 ack 重发，msgId 变了
                new Msg("m2", "o2", 20));
        System.out.println("不去重          → 积分 " + consume(msgs, null));
        System.out.println("按 msgId 去重   → 积分 " + consume(msgs, "msgId") + "（重发换了 msgId，没挡住）");
        System.out.println("按订单号去重    → 积分 " + consume(msgs, "orderId") + "（正确）");
```

#### 第 7 段 · 原文件第 44～47 行

```java
        System.out.println("发货消息第 1 次 → 影响行数 " + ship("o1") + "，状态 " + status.get("o1"));
        System.out.println("发货消息第 2 次 → 影响行数 " + ship("o1") + "，状态 " + status.get("o1"));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
不去重          → 积分 50
按 msgId 去重   → 积分 40（重发换了 msgId，没挡住）
按订单号去重    → 积分 30（正确）
发货消息第 1 次 → 影响行数 1，状态 SHIPPED
发货消息第 2 次 → 影响行数 0，状态 SHIPPED
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
if (!logMapper.exists(orderId)) {
    logMapper.insert(orderId);
    addPoints(userId, 10);
}
两个消费者线程同时处理同一条重复消息，会怎样？
```

- A. 只加一次积分
- B. 可能两个线程都查到不存在，都加了积分
- C. 一定抛异常

<details><summary>答案与解析</summary>

**正确答案：B**。查询和插入之间有并发窗口。要给 order_id 建唯一索引，靠插入冲突兜底。

</details>

### 2. 先作答

生产者没收到 ack 重发了一条，用 msgId 去重能挡住吗？

- A. 能，msgId 全局唯一
- B. 不一定，重发的消息可能有新的 msgId，要用业务唯一键去重

<details><summary>答案与解析</summary>

**正确答案：B**。msgId 标识的是"一次发送"，不是"一笔业务"。示例代码里 m9 就是重发生成的新 msgId。

</details>

### 3. 看代码，猜输出

```python
UPDATE orders SET status = 'SHIPPED' WHERE id = 1 AND status = 'PAID';
第二次执行影响行数是？
```

- A. 1
- B. 0
- C. 报错

<details><summary>答案与解析</summary>

**正确答案：B**。第一次执行后状态已是 SHIPPED，条件不满足，影响 0 行，据此判断已处理过。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 重复消费的三个来源？</summary>

生产者没收到 ack 重发；消费者处理完提交位点前崩溃；Rebalance 后从旧位点重新消费。

</details>

<details><summary>2. 消费幂等怎么做？</summary>

新增类用业务唯一键 + 唯一索引，冲突就当成功；状态流转用带条件的 UPDATE 看影响行数；去重记录和业务在同一事务。

</details>

<details><summary>3. 为什么不用"先查后插"和 msgId 去重？</summary>

先查后插有并发窗口；生产者重发时 msgId 会变，要用业务唯一键。

</details>

## 动手任务

给 `IdempotentConsumer.java` 加一个"退款"场景：订单状态 `SHIPPED → REFUNDING → REFUNDED`，退款消息被投递 3 次，其中第 2 次投递时状态已经是 `REFUNDING`（正在处理中）。用状态机写出 `refund()`，保证只退一次钱，打印每次投递的处理结果。交付：代码 + 一句话说明"处理中"状态要配超时时间的原因。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 MQ 重复消费和幂等。请你给我出 3 个业务场景（例如加积分、扣库存、发优惠券），每个场景让我设计幂等方案：去重 key 用什么、靠什么保证原子性、失败了怎么办。一次一个场景，我答完你指出漏洞（比如并发窗口、事务边界），给提示但不直接给方案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 74 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day073](../Day073/README.md) ｜ [总目录](../INDEX.md) ｜ [Day075 →](../Day075/README.md)
