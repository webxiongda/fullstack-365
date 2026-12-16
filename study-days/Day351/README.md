# Day 351 · 技术短板补强（一）

> 第 51 周 · 查漏补缺 ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-12-06（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 2PC、TCC、Saga、本地消息表、事务消息五种方案的取舍，并能讲透"至少一次投递 + 幂等消费 = 最终一致"

**为什么值得学**：分布式事务是后端二面、系统设计必考，也是简历里"下单 + 扣库存 + 加积分"这类链路最容易被追问出漏洞的地方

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
- `node study-days/day.js 351`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 351 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 351 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 351 天：技术短板补强（一）」，阶段目标：能说清 2PC、TCC、Saga、本地消息表、事务消息五种方案的取舍，并能讲透"至少一次投递 + 幂等消费 = 最终一致"。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 分布式事务有哪些方案？怎么选？
2. 本地消息表怎么保证最终一致？
3. 幂等怎么实现？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**问题**：下单要写订单库、扣库存服务、加积分服务。单机的 `@Transactional` 只管一个数据库，跨服务就包不住了。

先说结论：**大部分业务接受"几秒内最终一致"**，用本地消息表或事务消息；只有资金类强一致场景才上 TCC；2PC 很少用在高并发链路。

| 方案 | 怎么做 | 一致性 | 代价 | 适合 |
| --- | --- | --- | --- | --- |
| 2PC / XA | 协调者先让所有参与者"准备"，都同意再"提交" | 强一致 | 准备阶段一直持有锁，慢；协调者挂了参与者会卡住 | 低并发、同一机房的数据库 |
| TCC | 每个服务写 Try（预留）、Confirm（确认）、Cancel（释放）三个接口 | 接近强一致 | 业务侵入大，要处理空回滚、悬挂、幂等 | 资金、库存冻结 |
| Saga | 一串本地事务，失败就按相反顺序执行补偿 | 最终一致 | 中间状态对外可见，补偿要自己写 | 长流程，比如订票 + 订酒店 |
| 本地消息表 | 业务数据和消息在同一个本地事务里写，定时任务投递 | 最终一致 | 多一张表和一个扫描任务 | 最常用，下单加积分、发通知 |
| 事务消息 | RocketMQ 先发"半消息"，本地事务成功再提交，MQ 会回查 | 最终一致 | 依赖支持事务消息的 MQ | 同上，不想自己维护消息表 |

**本地消息表的三个关键点**（今天的代码）：

- **同库同事务**：订单和消息一起写，要么都成功要么都不写，不会出现"订单成功了但消息丢了"。
- **至少一次投递**：定时任务扫描 NEW 状态的消息，失败就下一轮重试。代码里第 2 次其实送达了，但 ack 丢了，生产者以为失败又发了一次。
- **幂等消费**：消费端用消息 id 去重，重复的直接跳过。MQ 调了 3 次，积分只加了 100。注意：投递仍是至少一次，只是业务效果只生效一次，这就是常说的“效果上恰好一次”。重试超过上限要告警，转人工处理。

**幂等的三种做法**：去重表 + 唯一索引（`msg_id` 唯一，插入冲突就跳过）；状态机条件更新（`UPDATE ... SET status='DONE' WHERE id=? AND status='NEW'`，影响行数为 0 说明处理过）；业务唯一键（订单号）。

**TCC 的三个坑**：**空回滚**，Try 因为超时没执行到，却收到了 Cancel，要识别出来直接返回成功；**悬挂**，Cancel 先到、Try 后到，Try 要检查已经回滚过就不再预留；**幂等**，Confirm / Cancel 都可能被重试。三个坑都靠一张"事务记录表"解决。

事务消息的参考写法（RocketMQ，需要真实 MQ）：

```
// 1. 发半消息，消费者暂时看不到
producer.sendMessageInTransaction(msg, orderDto);
// 2. 回调里执行本地事务，返回 COMMIT / ROLLBACK
public LocalTransactionState executeLocalTransaction(Message msg, Object arg) {
    orderService.create((OrderDto) arg);
    return LocalTransactionState.COMMIT_MESSAGE;
}
// 3. MQ 没收到结果时会回查：查订单表决定提交还是回滚
public LocalTransactionState checkLocalTransaction(MessageExt msg) { ... }
```

前端类比：乐观更新 + 失败重试 + 请求带去重 key。重试保证"最终会成功"，去重 key 保证"重复提交不会扣两次钱"。

**面试这样答：**"跨服务一致性我先问业务能不能接受短暂不一致。大多数场景，比如下单后加积分，我用本地消息表：订单和消息在同一个本地事务里写，定时任务扫描投递，失败重试，消费端用消息 id 做唯一索引去重，也就是至少一次投递加幂等消费，最终一致。资金类强一致要求高的用 TCC，要处理空回滚、悬挂和幂等。2PC 在准备阶段一直持有锁，协调者还是单点，一般不用在高并发链路。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `OutboxDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 351        # 打开这一天
node study-days/day.js 351 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java OutboxDemo.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～5 行

```java
// 本地消息表（Outbox）+ 重试投递 + 幂等消费：最终一致性最常用的落地方案
public class OutboxDemo {
    record Msg(String id, String orderId, int points) {}
```

#### 第 3 段 · 原文件第 7～14 行

```java
    // 订单库：订单表和消息表在同一个库，同一个本地事务里写
    static final Map<String, String> orders = new LinkedHashMap<>();
    static final Map<String, String> outbox = new LinkedHashMap<>();   // msgId -> NEW / SENT
    static final Map<String, Msg> outboxBody = new HashMap<>();
    // 积分服务：processed 表记录处理过的消息 id，用来去重
    static final Set<String> processed = new HashSet<>();
    static int userPoints = 0;
    static int brokerCalls = 0;
```

#### 第 4 段 · 原文件第 16～22 行

```java
    static void createOrder(String orderId, int points) {
        // 模拟一个本地事务：两张表要么都写成功，要么都不写
        orders.put(orderId, "PAID");
        String msgId = "m-" + orderId;
        outbox.put(msgId, "NEW");
        outboxBody.put(msgId, new Msg(msgId, orderId, points));
    }
```

#### 第 5 段 · 原文件第 24～30 行

```java
    // MQ 投递：第 1 次网络超时；第 2 次其实送达了，但 ack 丢了，生产者以为失败
    static boolean send(Msg m) {
        brokerCalls++;
        if (brokerCalls == 1) return false;
        consume(m);
        return brokerCalls != 2;
    }
```

#### 第 6 段 · 原文件第 32～39 行

```java
    static void consume(Msg m) {
        if (!processed.add(m.id())) {   // 幂等：同一条消息只加一次积分
            System.out.println("  消费端：" + m.id() + " 重复，跳过");
            return;
        }
        userPoints += m.points();
        System.out.println("  消费端：" + m.id() + " 加积分 " + m.points());
    }
```

#### 第 7 段 · 原文件第 41～50 行

```java
    // 定时任务扫描 NEW 状态的消息，失败就等下一轮重试（至少一次投递）
    static void relay(int round) {
        System.out.println("第 " + round + " 轮扫描");
        for (var e : outbox.entrySet()) {
            if (!e.getValue().equals("NEW")) continue;
            boolean ok = send(outboxBody.get(e.getKey()));
            System.out.println("  投递 " + e.getKey() + (ok ? " 成功，标记 SENT" : " 失败，保持 NEW"));
            if (ok) e.setValue("SENT");
        }
    }
```

#### 第 8 段 · 原文件第 52～58 行

```java
    public static void main(String[] args) {
        createOrder("o1", 100);
        for (int round = 1; round <= 3; round++) relay(round);
        System.out.println("订单 " + orders + "，消息 " + outbox);
        System.out.println("MQ 调用 " + brokerCalls + " 次，用户积分 " + userPoints);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 轮扫描
  投递 m-o1 失败，保持 NEW
第 2 轮扫描
  消费端：m-o1 加积分 100
  投递 m-o1 失败，保持 NEW
第 3 轮扫描
  消费端：m-o1 重复，跳过
  投递 m-o1 成功，标记 SENT
订单 {o1=PAID}，消息 {m-o1=SENT}
MQ 调用 3 次，用户积分 100
```

## 自测题（先作答，再点开答案）

### 1. 先作答

OutboxDemo 里 MQ 被调用了 3 次，为什么积分只加了 100？

- A. 消费端用 processed 集合按消息 id 去重
- B. MQ 自带恰好一次投递
- C. 第 3 次投递失败了

<details><summary>答案与解析</summary>

**正确答案：A**。第 2 次已送达但 ack 丢失，第 3 次是重复投递，被幂等判断跳过。

</details>

### 2. 先作答

订单表和消息表为什么必须在同一个本地事务里写？

- A. 为了性能
- B. 否则可能订单成功但消息没写，积分就永远不会加
- C. 框架要求

<details><summary>答案与解析</summary>

**正确答案：B**。同一事务保证两者同时成功或同时失败，后面靠重试把消息送达。

</details>

### 3. 先作答

TCC 的"空回滚"是指？

- A. Try 没执行到却收到 Cancel，要直接返回成功
- B. Cancel 执行了两次
- C. Confirm 失败

<details><summary>答案与解析</summary>

**正确答案：A**。Try 超时没到达，事务管理器发起回滚。没有预留过资源，Cancel 什么都不用做，但要记录下来防止悬挂。

</details>

### 4. 先作答

投递层面是“至少一次”（同一条消息可能送到多次），消费端再按消息 id 幂等去重。从业务结果看（积分最终加了几次），相当于哪种语义？

- A. 最多一次
- B. 恰好一次
- C. 可能丢消息

<details><summary>答案与解析</summary>

**正确答案：B**。投递本身仍是至少一次，消息确实会到达多次；但重复的那几次被去重跳过，业务效果只生效一次，所以说“效果上恰好一次”（effectively once）。MQ 自己并没有做到恰好一次投递。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 分布式事务有哪些方案？怎么选？</summary>

2PC 强一致但慢、有单点；TCC 适合资金，要处理空回滚、悬挂、幂等；Saga 适合长流程；本地消息表和事务消息做最终一致，最常用。先问业务能否接受短暂不一致。

</details>

<details><summary>2. 本地消息表怎么保证最终一致？</summary>

业务数据和消息同库同事务写入；定时任务扫描未发送消息重试投递；消费端按消息 id 幂等；超过重试上限告警转人工。

</details>

<details><summary>3. 幂等怎么实现？</summary>

去重表加唯一索引、状态机条件更新看影响行数、业务唯一键。

</details>

## 动手任务

改 `OutboxDemo.java`：让积分服务前 2 次消费抛异常（不写 processed），验证重试后积分仍然是 100、不多不少。再写出 processed 表的建表 SQL（`msg_id` 唯一索引）和一句话说明"为什么要先加积分和写 processed 在同一个本地事务里"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你扮演大厂后端二面面试官，围绕"下单后扣库存、加积分怎么保证一致"连续追问我 4 层：方案选择 → 消息丢了怎么办 → 重复消费怎么办 → 重试一直失败怎么办。一次只问一个问题，我答完再追问。最后指出我哪一层答得最含糊，不要给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 351 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day350](../Day350/README.md) ｜ [总目录](../INDEX.md) ｜ [Day352 →](../Day352/README.md)
