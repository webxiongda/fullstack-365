# Day 079 · TCP 三次握手、四次挥手与 TIME_WAIT

> 第 12 周 · Linux、网络与线上排障 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-03-09（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：画出三次握手、四次挥手每一步的报文（SYN / ACK / FIN、seq / ack）和双方状态，说清为什么是三次、为什么要 TIME_WAIT

**为什么值得学**：TCP 握手挥手是网络面试第一题；线上的 TIME_WAIT / CLOSE_WAIT 堆积、连接池和 backlog 配置都要靠它来理解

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
- `node study-days/day.js 79`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 79 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 79 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 79 天：TCP 三次握手、四次挥手与 TIME_WAIT」，阶段目标：画出三次握手、四次挥手每一步的报文（SYN / ACK / FIN、seq / ack）和双方状态，说清为什么是三次、为什么要 TIME_WAIT。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么是三次握手而不是两次？
2. TIME_WAIT 的作用和危害？
3. TCP 和 UDP 的核心区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| MSL | 报文在网络里最长能活多久；Linux 的 TIME_WAIT 固定 60 秒 |
| RST | TCP 的“强制断开”包，收到后连接立刻作废 |
| 四元组 | 源 IP、源端口、目的 IP、目的端口，唯一确定一条连接 |
| ISN 随机 | 初始序号随机生成，防旧连接的包混进来，也防别人伪造 |
| tcp_tw_reuse | Linux 参数：允许发起新连接时复用 TIME_WAIT 的端口 |
| EADDRNOTAVAIL | 本地端口用光了，connect 报“无法分配请求的地址” |

**结论**：TCP 是**可靠的字节流**。可靠靠的是"序号 + 确认 + 超时重传"；握手的本质是**双方交换并确认初始序号（ISN）**，挥手的本质是**两个方向分别关闭**。

**三次握手**（客户端 ISN=100，服务端 ISN=300）

```
客户端                         服务端（已 listen）
  SYN seq=100           ──▶   CLOSED→SYN_SENT  /  LISTEN→SYN_RCVD
  ◀── SYN+ACK seq=300 ack=101
  ACK seq=101 ack=301   ──▶   双方 ESTABLISHED
```

- **ack = 对方 seq + 1**：SYN 和 FIN 虽然不带数据，但各占 1 个序号。数据传输时 ack = 对方下一个要发的字节号。
- **为什么是三次**：① 双方都要确认"我能发、你能收"，两次只证明了服务端能收发、客户端能发；② 防止网络里滞留的**旧 SYN** 突然到达，服务端白白建立连接（客户端收到不认识的 SYN+ACK 会回 RST）；③ 同步双方 ISN。四次没必要，因为服务端的 SYN 和 ACK 可以合并成一个包。
- **两个队列**：SYN 到达放进**半连接队列**，第三次 ACK 到达后移入**全连接队列**，等应用 accept()。SYN Flood 攻击就是只发 SYN 不回 ACK，打满半连接队列，防御靠 `tcp_syncookies`。全连接队列长度由 backlog 决定，Spring Boot 里是 `server.tomcat.accept-count`。

**四次挥手**（客户端主动关闭）

```
  FIN          ──▶   客户端 FIN_WAIT_1
  ◀── ACK            服务端 CLOSE_WAIT，客户端 FIN_WAIT_2
       （服务端把剩下的数据发完）
  ◀── FIN            服务端 LAST_ACK
  ACK          ──▶   客户端 TIME_WAIT（等 2MSL）→ CLOSED，服务端 CLOSED
```

- **为什么四次**：TCP 是全双工，每个方向单独关。服务端收到 FIN 时可能还有数据没发完，所以 ACK 先回，FIN 等数据发完再发，不能合并。
- **TIME_WAIT 为什么要等 2MSL**（Linux 固定 60 秒）：① 最后一个 ACK 可能丢失，对方会重发 FIN，自己还在才能再回 ACK；② 让这条连接残留在网络里的旧报文全部过期，不会串到下一个相同四元组的新连接里。
- **谁会有 TIME_WAIT**：**主动关闭的一方**。BFF 用短连接疯狂调 Java 时，BFF 机器上会堆满 TIME_WAIT，端口耗尽后报 `EADDRNOTAVAIL`。解决：HTTP keep-alive + 连接池复用连接，必要时开 `tcp_tw_reuse`。
- **CLOSE_WAIT 堆积**是被动关闭方没调 close，几乎都是代码 bug，不是调内核参数能解决的。

**TCP 怎么做到可靠**

| 机制 | 解决什么 |
| --- | --- |
| 序号 + 确认 + 重传 | 丢包重发、乱序重排、重复丢弃 |
| 滑动窗口（流量控制） | 接收方处理不过来时让发送方慢一点，和 Stream 背压是一个思路 |
| 拥塞控制 | 慢启动、拥塞避免、快重传、快恢复，防止把整个网络打爆 |

|  | TCP | UDP |
| --- | --- | --- |
| 连接 | 要握手 | 直接发 |
| 可靠性 | 不丢、不乱、不重 | 尽力而为 |
| 边界 | 字节流，没有消息边界（所以有"粘包"，要靠协议分帧） | 一个数据报就是一条消息 |
| 场景 | HTTP/1.1、HTTP/2、MySQL、Redis | DNS、音视频、QUIC（HTTP/3） |

**面试这样答：**三次握手是客户端发 SYN、服务端回 SYN+ACK、客户端再回 ACK，目的是确认双方收发能力并同步初始序号，三次还能防止历史 SYN 导致的无效连接。挥手要四次，因为 TCP 全双工，被动方收到 FIN 后可能还有数据要发，ACK 和 FIN 要分开。主动关闭方最后进入 TIME_WAIT 等 2MSL，一是保证最后的 ACK 丢了能重发，二是让旧报文过期。线上短连接多会导致 TIME_WAIT 堆积，用连接池和 keep-alive 解决；CLOSE_WAIT 多则是代码没关连接。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `TcpState.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 79        # 打开这一天
node study-days/day.js 79 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java TcpState.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～5 行

```java
// 用状态机模拟 TCP 三次握手、数据传输、四次挥手（客户端主动关闭）
public class TcpState {
    enum S { CLOSED, LISTEN, SYN_SENT, SYN_RCVD, ESTABLISHED, FIN_WAIT_1, FIN_WAIT_2, CLOSE_WAIT, LAST_ACK, TIME_WAIT }
```

#### 第 3 段 · 原文件第 7～16 行

```java
    static class Peer {
        final String name;
        S state;
        long seq; // 自己的序号，真实 TCP 是随机 ISN，这里固定方便看
        Peer(String name, S init, long isn) { this.name = name; this.state = init; this.seq = isn; }
        void to(S next) {
            System.out.printf("  %-6s %-11s -> %s%n", name, state, next);
            state = next;
        }
    }
```

#### 第 4 段 · 原文件第 18～20 行

```java
    static void send(Peer from, String flags, long seq, long ack) {
        System.out.printf("%s 发送 [%s] seq=%d ack=%d%n", from.name, flags, seq, ack);
    }
```

#### 第 5 段 · 原文件第 22～24 行

```java
    public static void main(String[] args) {
        Peer c = new Peer("客户端", S.CLOSED, 100);
        Peer s = new Peer("服务端", S.LISTEN, 300); // 服务端已 listen()
```

#### 第 6 段 · 原文件第 26～30 行

```java
        System.out.println("== 三次握手 ==");
        send(c, "SYN", c.seq, 0);            c.to(S.SYN_SENT);
        send(s, "SYN,ACK", s.seq, c.seq + 1); s.to(S.SYN_RCVD); // SYN 消耗 1 个序号
        send(c, "ACK", c.seq + 1, s.seq + 1); c.to(S.ESTABLISHED); s.to(S.ESTABLISHED);
        c.seq++; s.seq++;
```

#### 第 7 段 · 原文件第 32～35 行

```java
        System.out.println("== 传输 5 字节 ==");
        send(c, "PSH,ACK", c.seq, s.seq);    // 数据 "hello"
        c.seq += 5;
        send(s, "ACK", s.seq, c.seq);        // 确认号 = 对方下一个要发的字节
```

#### 第 8 段 · 原文件第 37～44 行

```java
        System.out.println("== 四次挥手 ==");
        send(c, "FIN", c.seq, s.seq);         c.to(S.FIN_WAIT_1);
        send(s, "ACK", s.seq, c.seq + 1);     s.to(S.CLOSE_WAIT); c.to(S.FIN_WAIT_2);
        System.out.println("  （服务端还能继续发剩余数据，发完才关）");
        send(s, "FIN", s.seq, c.seq + 1);     s.to(S.LAST_ACK);
        send(c, "ACK", c.seq + 1, s.seq + 1); c.to(S.TIME_WAIT); s.to(S.CLOSED);
        System.out.println("  客户端等待 2MSL，防止最后的 ACK 丢失");
        c.to(S.CLOSED);
```

#### 第 9 段 · 原文件第 46～50 行

```java
        // 非法事件：ESTABLISHED 之前不能发数据
        Map<S, Set<String>> allowed = Map.of(S.SYN_SENT, Set.of("SYN,ACK"), S.ESTABLISHED, Set.of("PSH", "FIN", "ACK"));
        System.out.println("SYN_SENT 收到 PSH 合法吗：" + allowed.get(S.SYN_SENT).contains("PSH"));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 三次握手 ==
客户端 发送 [SYN] seq=100 ack=0
  客户端    CLOSED      -> SYN_SENT
服务端 发送 [SYN,ACK] seq=300 ack=101
  服务端    LISTEN      -> SYN_RCVD
客户端 发送 [ACK] seq=101 ack=301
  客户端    SYN_SENT    -> ESTABLISHED
  服务端    SYN_RCVD    -> ESTABLISHED
== 传输 5 字节 ==
客户端 发送 [PSH,ACK] seq=101 ack=301
服务端 发送 [ACK] seq=301 ack=106
== 四次挥手 ==
客户端 发送 [FIN] seq=106 ack=301
  客户端    ESTABLISHED -> FIN_WAIT_1
服务端 发送 [ACK] seq=301 ack=107
  服务端    ESTABLISHED -> CLOSE_WAIT
  客户端    FIN_WAIT_1  -> FIN_WAIT_2
  （服务端还能继续发剩余数据，发完才关）
服务端 发送 [FIN] seq=301 ack=107
  服务端    CLOSE_WAIT  -> LAST_ACK
客户端 发送 [ACK] seq=107 ack=302
  客户端    FIN_WAIT_2  -> TIME_WAIT
  服务端    LAST_ACK    -> CLOSED
  客户端等待 2MSL，防止最后的 ACK 丢失
  客户端    TIME_WAIT   -> CLOSED
SYN_SENT 收到 PSH 合法吗：false
```

## 自测题（先作答，再点开答案）

### 1. 先作答

客户端发 SYN seq=1000，服务端回 SYN+ACK 时 ack 是多少？

- A. 1000
- B. 1001
- C. 随机值

<details><summary>答案与解析</summary>

**正确答案：B**。SYN 占一个序号，ack 表示"期望你下一个序号是 1001"。

</details>

### 2. 先作答

客户端主动断开连接，哪一方会进入 TIME_WAIT？

- A. 客户端
- B. 服务端
- C. 双方都会

<details><summary>答案与解析</summary>

**正确答案：A**。TIME_WAIT 出现在主动关闭的一方。如果是服务端主动关（例如 Nginx 关闭空闲连接），服务端就会有 TIME_WAIT。

</details>

### 3. 先作答

为什么握手是三次，挥手却要四次？

- A. 挥手要多确认一次更安全
- B. 握手时服务端的 SYN 和 ACK 能合并；挥手时被动方可能还有数据没发完，ACK 和 FIN 要分开
- C. 历史原因，没有道理

<details><summary>答案与解析</summary>

**正确答案：B**。TCP 全双工，每个方向单独关闭。

</details>

### 4. 先作答

SYN Flood 攻击打满的是哪个队列？

- A. 全连接队列（accept 队列）
- B. 半连接队列（SYN 队列）
- C. 发送缓冲区

<details><summary>答案与解析</summary>

**正确答案：B**。攻击者只发 SYN 不回最后的 ACK，连接一直停在 SYN_RCVD，占满半连接队列。用 syncookies 防御。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么是三次握手而不是两次？</summary>

确认双方都能收发并同步初始序号；防止网络里滞留的旧 SYN 让服务端建立无效连接。

</details>

<details><summary>2. TIME_WAIT 的作用和危害？</summary>

等 2MSL 保证最后 ACK 能重传、让旧报文过期；短连接多时会占满本地端口，用连接池 / keep-alive 解决。

</details>

<details><summary>3. TCP 和 UDP 的核心区别？</summary>

TCP 面向连接、可靠、字节流、有流量和拥塞控制；UDP 无连接、不保证可靠、按数据报收发、开销小。

</details>

## 动手任务

在本机执行 `ss -tan | awk '{print $1}' | sort | uniq -c`，统计当前各 TCP 状态的连接数；然后开一个终端 `curl -s https://www.baidu.com > /dev/null`，马上再统计一次，找到新出现的 TIME_WAIT（macOS 用 `netstat -an -p tcp`）。把两次结果和你的解释写进 `java-365/day149/tcp.md`，并手画一张三次握手 + 四次挥手的时序图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学完 TCP 三次握手和四次挥手。请连续追问我 5 个由浅到深的问题（例如：第三次握手丢了会怎样、TIME_WAIT 太多怎么办、半连接队列满了会怎样），一次只问一个，我回答后你先指出不准确的地方，再问下一个，不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 79 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day078](../Day078/README.md) ｜ [总目录](../INDEX.md) ｜ [Day080 →](../Day080/README.md)
