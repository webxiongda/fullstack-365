# Day 075 · 分布式事务：本地消息表与最终一致性

> 第 11 周 · 微服务协作、MQ 与幂等 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-03-05（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 2PC、TCC、Saga、本地消息表在某一步失败时怎么收场，并按场景选方案

**为什么值得学**：拆成微服务后，"下单扣库存扣余额"跨了多个数据库；分布式事务是阿里、字节后端面试的必考题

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
- `node study-days/day.js 75`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 75 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 75 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 75 天：分布式事务：本地消息表与最终一致性」，阶段目标：能说清 2PC、TCC、Saga、本地消息表在某一步失败时怎么收场，并按场景选方案。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 2PC、TCC、Saga、本地消息表怎么选？
2. TCC 的空回滚、幂等、悬挂分别是什么？
3. RocketMQ 事务消息的流程？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 协调者 | 分布式事务里的"总指挥"，问大家能不能提交，再统一下令 |
| 参与者 | 真正执行本地事务的各个服务或数据库，听协调者指挥 |
| XA | 数据库厂商都支持的 2PC 标准接口，数据库自己当参与者 |
| Seata AT 模式 | Seata 自动记录改前数据，失败时自动生成反向 SQL 回滚 |
| @GlobalTransactional | Seata 注解，加在入口方法上，里面跨服务的调用算一个全局事务 |

**结论**：跨服务没法用一个数据库事务包住。方案按一致性从强到弱排：**2PC 强一致但慢 → TCC 业务自己预留资源 → Saga 先提交、失败再补偿 → 本地消息表 / 事务消息异步最终一致**。实际项目里用得最多的是后两种。

| 方案 | 失败时怎么办 | 优点 | 缺点 | 适用 |
| --- | --- | --- | --- | --- |
| **2PC / XA** | 准备阶段有人投 NO，协调者通知全部回滚 | 强一致，业务无感 | 准备后一直锁资源；协调者挂了参与者会卡住 | 库内、低并发 |
| **TCC** | Try 失败就调所有参与者的 Cancel，释放预留 | 不长时间锁库，隔离性好 | 每个接口写三个方法，侵入大 | 资金、库存 |
| **Saga** | 按相反顺序执行已提交步骤的补偿动作 | 适合长流程，每步本地提交 | 没有隔离，别人能看到中间状态 | 跨多个系统的长流程 |
| **本地消息表** | 不回滚，定时任务一直重试投递直到成功 | 可靠、简单 | 只能"往前推"，下游必须最终能成功 | 发券、加积分、通知 |

**示例代码**用同一个下单场景演示：2PC 里优惠券服务投了 NO，全部回滚；TCC 先冻结 30 元，优惠券 Try 失败后 Cancel 解冻；Saga 第 3 步失败，先退余额再加回库存（倒序）；本地消息表前两次投递超时，第 3 次成功，重复投递时消费方按消息 ID 去重。

**TCC 的三个坑**（面试常追问）：

- **空回滚**：Try 请求丢了没执行，却收到了 Cancel。Cancel 要能识别"没 Try 过"，直接返回成功。
- **幂等**：Confirm、Cancel 会被重试，执行多次结果要一样。
- **悬挂**：Cancel 先到，Try 因为网络延迟后到，又把资源冻住了且永远没人释放。Try 执行前要检查"这个事务已经 Cancel 过"。

三个坑的统一解法：建一张事务控制表，按全局事务 ID 记录每个分支的状态。

**本地消息表的关键**：业务数据和消息写在**同一个本地事务**里，所以"订单写成功但消息丢了"不会发生。RocketMQ 的事务消息是同一个思路：先发半消息，本地事务提交后再确认，Broker 没收到确认会回查。

**Seata** 是阿里开源的分布式事务框架，默认 AT 模式：自动记录修改前的数据（undo_log），失败时生成反向 SQL 回滚，业务代码只加一个注解。

```
@GlobalTransactional(name = "create-order", rollbackFor = Exception.class)
public void createOrder(OrderDTO dto) {
    stockClient.deduct(dto.getSku(), dto.getQty());       // 远程分支事务 1
    accountClient.debit(dto.getUserId(), dto.getAmount()); // 远程分支事务 2
    orderMapper.insert(dto.toEntity());                    // 本地分支
}
```

**和前端的对比**：Saga 的补偿就像编辑器的撤销栈，做过的操作按相反顺序一个个 undo。

**面试这样答：**"分布式事务我按一致性要求选方案。强一致且并发低用 2PC 或 Seata AT；涉及钱、库存这类需要隔离的用 TCC，Try 阶段只冻结资源，要处理空回滚、幂等和悬挂；跨多个系统的长流程用 Saga，失败时倒序补偿。像下单后发券、加积分这种下游一定能成功的，我用本地消息表或 RocketMQ 事务消息，业务和消息在一个本地事务里写入，定时重试投递，消费方按消息 ID 做幂等。大部分业务能接受最终一致，就不要上 2PC。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `TxPatterns.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 75        # 打开这一天
node study-days/day.js 75 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java TxPatterns.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～7 行

```java
// 下单 = 扣库存 + 扣余额 + 发优惠券。模拟某一步失败时，四种分布式事务方案各自怎么收场
public class TxPatterns {
    static Map<String, Integer> db = new LinkedHashMap<>();
    static { db.put("余额", 100); db.put("冻结余额", 0); } // 用 LinkedHashMap 保证打印顺序固定
    static void log(String s) { System.out.println("  " + s); }
```

#### 第 3 段 · 原文件第 9～17 行

```java
    // 1) 2PC：协调者先问所有参与者"能不能提交"，有一个说不行就全部回滚
    static void twoPC(boolean couponOk) {
        System.out.println("[2PC]");
        Map<String, Boolean> votes = new LinkedHashMap<>();
        votes.put("库存服务", true); votes.put("账户服务", true); votes.put("优惠券服务", couponOk);
        votes.forEach((k, v) -> log("prepare " + k + " → " + (v ? "YES（锁住资源等待）" : "NO")));
        boolean all = votes.values().stream().allMatch(b -> b);
        log(all ? "全部 YES → commit" : "有人 NO → 全部 rollback，资源锁到此刻才释放");
    }
```

#### 第 4 段 · 原文件第 19～29 行

```java
    // 2) TCC：Try 预留资源，Confirm 真正扣，Cancel 释放预留；业务自己写三个方法
    static void tcc(boolean couponOk) {
        System.out.println("[TCC]");
        db.merge("余额", -30, Integer::sum); db.merge("冻结余额", 30, Integer::sum);
        log("Try 账户：冻结 30 → " + db);
        if (!couponOk) {
            log("Try 优惠券失败 → 调 Cancel");
            db.merge("余额", 30, Integer::sum); db.merge("冻结余额", -30, Integer::sum);
            log("Cancel 账户：解冻 30 → " + db);
        }
    }
```

#### 第 5 段 · 原文件第 31～42 行

```java
    // 3) Saga：每步直接提交，失败时按相反顺序执行补偿动作
    static void saga(int failAt) {
        System.out.println("[Saga]");
        List<String> steps = List.of("扣库存", "扣余额", "发优惠券");
        List<String> undo = List.of("加回库存", "退回余额", "收回优惠券");
        Deque<Integer> done = new ArrayDeque<>();
        for (int i = 0; i < steps.size(); i++) {
            if (i == failAt) { log(steps.get(i) + " 失败，开始补偿"); break; }
            log(steps.get(i) + " 已提交"); done.push(i);
        }
        while (!done.isEmpty()) log("补偿：" + undo.get(done.pop()));
    }
```

#### 第 6 段 · 原文件第 44～59 行

```java
    // 4) 本地消息表：订单和消息在同一个本地事务里写入，定时任务反复投递，消费方按消息 ID 去重
    static void localMessage() {
        System.out.println("[本地消息表]");
        Map<String, String> msgTable = new LinkedHashMap<>();
        msgTable.put("msg-1", "待发送");
        log("本地事务：插入订单 + 插入 msg-1，一起提交");
        Set<String> consumed = new HashSet<>();
        int[] failTimes = {2}; // 前 2 次投递网络超时
        for (int round = 1; msgTable.containsValue("待发送"); round++) {
            if (failTimes[0]-- > 0) { log("第 " + round + " 次投递超时，稍后重试"); continue; }
            boolean first = consumed.add("msg-1");
            log("第 " + round + " 次投递成功，消费方" + (first ? "发券" : "已处理过，跳过"));
            msgTable.put("msg-1", "已发送");
        }
        log("重复投递一次：" + (consumed.add("msg-1") ? "又发了券（错误）" : "去重，不重复发券"));
    }
```

#### 第 7 段 · 原文件第 61～67 行

```java
    public static void main(String[] args) {
        twoPC(false);
        tcc(false);
        saga(2);
        localMessage();
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
[2PC]
  prepare 库存服务 → YES（锁住资源等待）
  prepare 账户服务 → YES（锁住资源等待）
  prepare 优惠券服务 → NO
  有人 NO → 全部 rollback，资源锁到此刻才释放
[TCC]
  Try 账户：冻结 30 → {余额=70, 冻结余额=30}
  Try 优惠券失败 → 调 Cancel
  Cancel 账户：解冻 30 → {余额=100, 冻结余额=0}
[Saga]
  扣库存 已提交
  扣余额 已提交
  发优惠券 失败，开始补偿
  补偿：退回余额
  补偿：加回库存
[本地消息表]
  本地事务：插入订单 + 插入 msg-1，一起提交
  第 1 次投递超时，稍后重试
  第 2 次投递超时，稍后重试
  第 3 次投递成功，消费方发券
  重复投递一次：去重，不重复发券
```

## 自测题（先作答，再点开答案）

### 1. 先作答

Saga 依次执行 A、B、C，C 失败了，补偿顺序是？

- A. 补偿 A → 补偿 B
- B. 补偿 B → 补偿 A
- C. 补偿 A、B、C

<details><summary>答案与解析</summary>

**正确答案：B**。只补偿已经提交的步骤，而且按相反顺序，和撤销栈一样。

</details>

### 2. 先作答

TCC 中，Try 请求因网络丢失没执行，却收到了 Cancel，这叫什么？

- A. 悬挂
- B. 空回滚
- C. 脏读

<details><summary>答案与解析</summary>

**正确答案：B**。空回滚：Cancel 要能识别没 Try 过，直接返回成功，不能报错。

</details>

### 3. 先作答

本地消息表为什么能保证"订单成功了消息一定不丢"？

- A. 消息发了两次
- B. 订单和消息写在同一个本地数据库事务里
- C. 用了 2PC

<details><summary>答案与解析</summary>

**正确答案：B**。同一个本地事务，要么都写入要么都不写，之后靠定时任务重试投递。

</details>

### 4. 先作答

2PC 最大的问题是？

- A. 不能保证一致性
- B. 准备阶段后一直锁着资源，协调者挂了参与者会卡住
- C. 必须写三个方法

<details><summary>答案与解析</summary>

**正确答案：B**。2PC 是同步阻塞的，性能差，协调者是单点。写三个方法是 TCC 的特点。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 2PC、TCC、Saga、本地消息表怎么选？</summary>

强一致低并发用 2PC / Seata AT；资金库存用 TCC；长流程用 Saga 补偿；下游一定能成功的用本地消息表或事务消息。

</details>

<details><summary>2. TCC 的空回滚、幂等、悬挂分别是什么？</summary>

空回滚：没 Try 就 Cancel；幂等：Confirm / Cancel 重试结果一样；悬挂：Cancel 先到 Try 后到。靠事务控制表记录状态解决。

</details>

<details><summary>3. RocketMQ 事务消息的流程？</summary>

先发半消息 → 执行本地事务 → 提交或回滚半消息；Broker 没收到结果就回查本地事务状态。

</details>

## 动手任务

改造示例里的 `saga` 方法：让"退回余额"这个补偿动作第一次执行时失败，加上最多 3 次重试，3 次都失败就打印"转人工处理"。再给每个补偿动作加一个已执行标记，证明重复执行补偿不会多退钱。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学分布式事务。请给我一个真实场景：140 万用户业务用户充值会员（扣支付 → 开通会员 → 加提问配额 → 发通知），让我选方案并说明每一步失败怎么办。我说完后你指出漏掉的失败场景，追问 TCC 的空回滚和悬挂，不要先给参考答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 75 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day074](../Day074/README.md) ｜ [总目录](../INDEX.md) ｜ [Day076 →](../Day076/README.md)
