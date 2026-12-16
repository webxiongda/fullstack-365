# Day 284 · IM 即时通讯

> 第 41 周 · 系统设计（上） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-09-30（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计一个 IM 即时通讯系统，讲清长连接接入、消息不丢不重不乱（msgId + seq + ack）和已读未读

**为什么值得学**：腾讯、字节、钉钉都有 IM 业务，"消息怎么保证可靠"是高频追问；AI 对话平台的流式推送也用同样的长连接思路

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
- `node study-days/day.js 284`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 284 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 284 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 284 天：IM 即时通讯」，阶段目标：能设计一个 IM 即时通讯系统，讲清长连接接入、消息不丢不重不乱（msgId + seq + ack）和已读未读。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. IM 怎么保证消息不丢、不重、有序？
2. 未读数怎么算？
3. IM 接入层和逻辑层为什么分开？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| NAT | 运营商让很多手机共用一个公网 IP，空闲太久的连接映射会被悄悄回收 |
| HBase | 按行键有序存储的分布式数据库，适合按"会话 + seq"顺序扫海量消息 |
| Redis INCR | 把 key 的值原子加 1 并返回新值，多台机器同时调也不会发重号 |

**结论**：IM 的可靠性靠三件事：**客户端 msgId 去重**（不重）、**服务端会话内递增 seq**（有序、能发现缺口）、**ack + 按 seq 补拉**（不丢）。未读数 = 会话最大 seq − 我的已读 seq。

**① 需求澄清**：功能：单聊、群聊（500 人以内）、在线实时推送、离线消息、多端同步、已读未读。非功能：消息不丢、不重、同一会话内有序；端到端延迟 200 毫秒内。

**② 容量估算**：日活 1 亿，人均每天发 40 条 → 40 亿条 → 平均 4 万 QPS，峰值约 12 万。同时在线约 3000 万长连接，单台接入机按经验 50 万连接，**理论上需要 60 台**；再考虑单机故障时连接要转移到别的机器、发版时要分批腾挪连接、单机不能跑满，按约 1.5 倍留余量，**实际准备约 100 台**。每条消息约 200 字节，每天约 0.8 TB，一年近 300 TB，要冷热分离。

**③ 核心架构**（分层，接入层只管连接）：

- **接入层**：WebSocket / TCP 长连接网关，负责握手鉴权、心跳、把消息转给逻辑层。不放业务逻辑，方便单独扩容。
- **路由**：Redis 记录 `user → 所在网关节点`，推送时先查用户连在哪台机器。
- **逻辑层**：消息服务做鉴权、去重、分配 seq、落库、找接收方推送；群聊服务展开成员。
- **存储**：消息表（按会话分片）、会话表、离线消息；历史消息可用 HBase 等适合按 key 顺序扫描的存储。

**④ 数据模型**：

```
message(conv_id, seq, msg_id, from_uid, type, content, created_at)
  PRIMARY KEY (conv_id, seq)        -- 按会话拉取天然有序
  UNIQUE (conv_id, msg_id)          -- 客户端重发去重
user_conv(user_id, conv_id, read_seq, last_seq, muted)
  -- 会话列表和未读数都从这张表来
```

**⑤ 关键流程**（发送一条单聊消息）：

1. 客户端生成唯一 msgId，本地显示"发送中"，发给接入层。
2. 消息服务按 msgId 去重 → 用 Redis `INCR seq:{conv_id}` 分配 seq → 落库 → **回 ack 给发送方**，这时客户端才显示"已发送"。超时没收到 ack 就用**同一个 msgId** 重发，服务端去重保证不会存两条。
3. 查路由，接收方在线就推送；接收方收到后回 ack。没有 ack 或不在线，就当离线消息。
4. 接收方上线或发现 seq 不连续（收到 1、2、4），就用"我连续收到的最大 seq"去服务端拉取后面的消息。示例代码演示了这个补拉过程。

**已读未读**：已读回执只上报"我读到了第几条"，服务端用 `max` 更新 read_seq，旧回执乱序到达也不会倒退。群聊每人一个 read_seq；"这条消息几个人读了"在大群里代价很高，一般只在小群或工作场景做。

**⑥ 扩展与瓶颈**：

- **群聊写扩散还是读扩散**：小群可以给每个成员写一份收件箱；大群只存一份消息，成员各自维护 read_seq，读扩散。
- **心跳**：移动网络的 NAT 会悄悄回收空闲连接，客户端要定时发心跳（几十秒到几分钟，可自适应），断开后指数退避重连。
- **多端同步**：每个设备记自己的同步位置，上线后按 seq 增量拉取。
- **接入层发版**：重启会断开大量连接，要分批灰度，客户端重连时打散时间避免"重连风暴"。

**和前端的对比**：你做过 WebSocket 断线重连和心跳，那是客户端一半；今天补的是服务端一半：连接在哪台机器、消息编号谁来发、断线期间的消息怎么补。

**⑦ 面试追问**：seq 为什么不用全局递增？（全局递增要单点发号，压力大；只要求同一会话内有序，按会话递增就够。）为什么先落库再 ack？（先 ack 后落库，服务端挂了消息就丢了。）

**面试这样答：**"IM 我分接入层和逻辑层：接入层是长连接网关，只管连接、心跳和鉴权，用户连在哪台机器记在 Redis 里；逻辑层负责消息处理。可靠性靠三点：客户端为每条消息生成 msgId，超时用同一个 msgId 重发，服务端按 msgId 去重；服务端给每个会话分配递增 seq，落库后再回 ack；接收方发现 seq 有缺口或重新上线时，按最大连续 seq 去拉取。未读数用会话最大 seq 减已读 seq 算，已读进度只能前进。大群只存一份消息，读扩散。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ImDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 284        # 打开这一天
node study-days/day.js 284 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ImDemo.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～5 行

```java
// IM 核心：每个会话一个递增序号 seq；客户端按 msgId 去重、按 seq 发现缺口补拉；未读数 = 最大 seq - 已读 seq
public class ImDemo {
    record Msg(long seq, String msgId, String from, String text) {}
```

#### 第 3 段 · 原文件第 7～11 行

```java
    static class Conversation {                       // 服务端：会话消息存储（生产上 seq 用 Redis INCR 生成）
        long maxSeq = 0;
        final List<Msg> store = new ArrayList<>();
        final Map<String, Long> dedup = new HashMap<>(); // 客户端重发同一 msgId，不重复入库
        final Map<String, Long> readSeq = new HashMap<>();
```

#### 第 4 段 · 原文件第 13～23 行

```java
        Msg send(String msgId, String from, String text) {
            Long old = dedup.get(msgId);
            if (old != null) return store.get((int) (old - 1)); // 幂等：返回第一次的结果
            Msg m = new Msg(++maxSeq, msgId, from, text);
            store.add(m); dedup.put(msgId, m.seq());
            return m;
        }
        List<Msg> pull(long afterSeq) { return store.subList((int) afterSeq, (int) maxSeq); } // 拉取 seq > afterSeq
        void markRead(String user, long seq) { readSeq.merge(user, seq, Math::max); } // 已读只能前进
        long unread(String user) { return maxSeq - readSeq.getOrDefault(user, 0L); }
    }
```

#### 第 5 段 · 原文件第 25～33 行

```java
    static class Client {                              // 客户端：本地按 seq 排好的消息
        final TreeMap<Long, Msg> local = new TreeMap<>();
        void receive(Msg m) { local.put(m.seq(), m); }
        long continuousSeq() {                         // 从 1 开始连续收到的最大 seq
            long s = 0;
            while (local.containsKey(s + 1)) s++;
            return s;
        }
    }
```

#### 第 6 段 · 原文件第 35～43 行

```java
    public static void main(String[] args) {
        Conversation conv = new Conversation();
        Client bob = new Client();
        Msg m1 = conv.send("a-001", "alice", "在吗");
        Msg m2 = conv.send("a-002", "alice", "下午开会");
        Msg retry = conv.send("a-002", "alice", "下午开会");  // 网络超时后客户端重发
        Msg m3 = conv.send("a-003", "alice", "3 点 A 会议室");
        Msg m4 = conv.send("a-004", "alice", "带电脑");
        System.out.println("重发后 seq 仍是 " + retry.seq() + "，服务端共 " + conv.maxSeq + " 条");
```

#### 第 7 段 · 原文件第 45～50 行

```java
        bob.receive(m1); bob.receive(m2); bob.receive(m4);   // 长连接推送时 m3 丢了
        long cont = bob.continuousSeq();
        System.out.println("bob 本地 seq：" + bob.local.keySet() + "，连续到 " + cont + "，发现缺口");
        for (Msg m : conv.pull(cont)) bob.receive(m);        // 按 seq 补拉，重复的直接覆盖
        System.out.println("补拉后：" + bob.local.keySet());
        bob.local.values().forEach(m -> System.out.println("  #" + m.seq() + " " + m.from() + "：" + m.text()));
```

#### 第 8 段 · 原文件第 52～57 行

```java
        System.out.println("bob 未读：" + conv.unread("bob"));
        conv.markRead("bob", 3);
        conv.markRead("bob", 2);                             // 乱序的旧已读回执不能让进度倒退
        System.out.println("bob 读到 #3 后未读：" + conv.unread("bob"));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
重发后 seq 仍是 2，服务端共 4 条
bob 本地 seq：[1, 2, 4]，连续到 2，发现缺口
补拉后：[1, 2, 3, 4]
  #1 alice：在吗
  #2 alice：下午开会
  #3 alice：3 点 A 会议室
  #4 alice：带电脑
bob 未读：4
bob 读到 #3 后未读：1
```

## 自测题（先作答，再点开答案）

### 1. 先作答

客户端发消息后迟迟没收到 ack，重发时应该？

- A. 用同一个 msgId 重发，由服务端去重
- B. 不重发，等用户手动重试
- C. 直接显示发送成功
- D. 生成一个新的 msgId 再发

<details><summary>答案与解析</summary>

**正确答案：A**。同一个 msgId 才能让服务端识别这是重发，从而只存一条。

</details>

### 2. 先作答

客户端本地收到的 seq 是 [1, 2, 4]，接下来应该？

- A. 直接显示，3 号可能不重要
- B. 用 2 作为起点向服务端拉取 seq &gt; 2 的消息
- C. 清空本地重新拉全部
- D. 等服务端重推 4 号

<details><summary>答案与解析</summary>

**正确答案：B**。seq 连续才能发现缺口，按最大连续 seq 补拉即可。

</details>

### 3. 先作答

会话最大 seq = 50，用户 read_seq = 42，又收到一个迟到的"已读到 40"回执，处理后未读数是？

- A. 50
- B. 10
- C. 8
- D. 0

<details><summary>答案与解析</summary>

**正确答案：C**。read_seq 用 max 更新，迟到的旧回执不会让进度倒退，未读仍是 50 − 42 = 8。

</details>

### 4. 先作答

为什么 IM 的 seq 通常按会话递增，而不是全局递增？

- A. 按会话递增更安全
- B. Redis 不支持全局递增
- C. 全局递增会溢出
- D. 只需保证同一会话内有序，按会话递增避免全局单点发号

<details><summary>答案与解析</summary>

**正确答案：D**。全局有序既不需要，代价也高，按会话分片更容易扩展。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. IM 怎么保证消息不丢、不重、有序？</summary>

不重：msgId 幂等；有序：会话内递增 seq；不丢：落库后 ack，接收方按 seq 发现缺口并补拉。

</details>

<details><summary>2. 未读数怎么算？</summary>

会话最大 seq 减用户已读 seq；已读回执用 max 更新，只能前进。

</details>

<details><summary>3. IM 接入层和逻辑层为什么分开？</summary>

接入层只管长连接和心跳，状态重、发版难；逻辑层无状态易扩展，两者独立扩容和发布。

</details>

## 动手任务

给 `ImDemo.java` 增加群聊已读统计：一个群有 alice、bob、carol 三人，发 5 条消息，bob 读到 5、carol 读到 2。写方法 `readCount(seq)` 返回第 seq 条有几个人读了（发送者不算），打印每条消息的已读人数。思考并在注释里写：群成员 500 人时，这种做法的代价在哪里。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在准备 IM 系统设计。请你扮演面试官，先让我画整体架构，然后重点追问消息可靠性：断网重连、服务端宕机、消息乱序、多端同步、大群已读回执。每次只问一个问题，我答完先指出遗漏再追问，不要给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 284 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day283](../Day283/README.md) ｜ [总目录](../INDEX.md) ｜ [Day285 →](../Day285/README.md)
