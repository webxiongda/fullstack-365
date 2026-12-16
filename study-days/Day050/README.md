# Day 050 · JDBC、连接池与 MyBatis 映射

> 第 8 周 · MyBatis 与事务 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-08（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：看懂 JDBC 的标准写法，理解连接池为什么必须有，能说清 HikariCP 的核心参数

**为什么值得学**：线上"接口突然全部超时"很多是连接池打满或连接泄漏；面试常问连接池原理和参数怎么配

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
- `node study-days/day.js 50`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 50 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 50 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 50 天：JDBC、连接池与 MyBatis 映射」，阶段目标：看懂 JDBC 的标准写法，理解连接池为什么必须有，能说清 HikariCP 的核心参数。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么要用连接池？
2. HikariCP 最重要的几个参数？
3. 连接池打满了怎么排查？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| TCP 三次握手 | 建立网络连接前客户端和服务端来回确认 3 次，要花时间 |
| wait_timeout | MySQL 参数：连接空闲超过这么久，服务端主动断开（默认 8 小时） |
| 线程 | 程序里同时干活的执行单位，每个请求通常占一个线程 |
| 锁竞争 | 多个线程抢同一把锁，抢不到就排队，越多越慢 |
| CAS | 比较并交换：值没被别人改过才写入，不加锁的并发更新 |
| ConcurrentBag | HikariCP 自己写的连接容器，用 CAS 减少锁竞争 |

**结论**：数据库连接很贵，不能每个请求都新建。连接池提前建好一批连接，请求来了**借**，用完**还**，到上限就**排队等**，等太久就报超时。

**JDBC 是什么**：Java 访问数据库的标准接口，MySQL、PostgreSQL 各自提供驱动去实现它。MyBatis、JPA 底层都是 JDBC。标准写法如下（参考，需要 MySQL）：

```
try (Connection conn = dataSource.getConnection();
     PreparedStatement ps = conn.prepareStatement(
         "SELECT id, name FROM user WHERE id = ?")) {
    ps.setLong(1, 1001L);              // 参数绑定，防 SQL 注入
    try (ResultSet rs = ps.executeQuery()) {
        while (rs.next()) System.out.println(rs.getString("name"));
    }
}   // try-with-resources 自动 close：池化连接的 close 是"还回池子"
```

**为什么要连接池**：新建一条连接要 TCP 三次握手、MySQL 认证、初始化会话，耗时是毫秒级，而一条简单查询可能只要零点几毫秒。前端类比：HTTP 的 keep-alive，或者 Prisma 的 `connection_limit`。

| HikariCP 参数 | 默认值 | 说明 |
| --- | --- | --- |
| maximum-pool-size | 10 | 最大连接数。不是越大越好，MySQL 线程切换也有成本 |
| minimum-idle | 等于最大值 | 官方建议不设，做成固定大小的池 |
| connection-timeout | 30 秒 | 借不到连接最多等多久，线上一般调到 3 秒左右，快速失败 |
| max-lifetime | 30 分钟 | 连接最长存活时间，要比 MySQL 的 wait_timeout 短，否则会拿到已被服务端断开的连接 |
| leak-detection-threshold | 0（关闭） | 借出超过这个时间没还就打日志，用来查连接泄漏 |

```
spring:
  datasource:
    url: jdbc:mysql://localhost:3306/demo
    username: ${DB_USER}
    password: ${DB_PASSWORD}      # 从环境变量读，不写死
    hikari:
      maximum-pool-size: 10
      connection-timeout: 3000
```

- **池子开多大**：HikariCP 文档给的经验公式是 `CPU 核数 × 2 + 磁盘数`，大多数服务 10～20 就够。慢 SQL 不解决，加连接只会把数据库压垮。
- **连接泄漏**：借了不还（没 close、异常路径没关。比如把 `conn.close()` 写在 try 块最后一行，中途抛异常就跳过了这一行），池子很快被借光，所有请求卡在 connection-timeout。所以一律用 try-with-resources。
- **HikariCP 为什么快**：用 ConcurrentBag 管理连接（优先从当前线程用过的连接里取，减少锁竞争），自己实现的 FastList 去掉了范围检查，代码路径很短。

**面试这样答：**建连接要握手和认证，成本远高于一次查询，所以用连接池复用。HikariCP 是 Spring Boot 默认的池，借连接时先拿空闲的，没有就在上限内新建，到上限就排队，超过 connection-timeout 抛异常。我会把超时调短做快速失败，max-lifetime 设得比 MySQL wait_timeout 短，再开泄漏检测；池子大小按核数估算，不靠加连接掩盖慢 SQL。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MiniPool.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 50        # 打开这一天
node study-days/day.js 50 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MiniPool.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
```

#### 第 2 段 · 原文件第 4～6 行

```java
public class MiniPool {
    // 模拟一条物理连接：真实场景是 TCP + MySQL 握手 + 认证，创建很贵
    record RealConn(int id) {}
```

#### 第 3 段 · 原文件第 8～18 行

```java
    // 借出去的"代理连接"：业务调 close() 时不是真关闭，而是还回池子
    static class PooledConn implements AutoCloseable {
        final RealConn real; final MiniPool pool; boolean closed;
        PooledConn(RealConn real, MiniPool pool) { this.real = real; this.pool = pool; }
        String query(String sql) { return "conn-" + real.id() + " 执行 " + sql; }
        @Override public void close() {
            if (closed) return;          // 防止重复归还
            closed = true;
            pool.idle.offer(real);       // 还回空闲队列
        }
    }
```

#### 第 4 段 · 原文件第 20～22 行

```java
    final BlockingQueue<RealConn> idle = new LinkedBlockingQueue<>();
    final AtomicInteger created = new AtomicInteger();
    final int maxSize; final long timeoutMs;
```

#### 第 5 段 · 原文件第 24 行

```java
    MiniPool(int maxSize, long timeoutMs) { this.maxSize = maxSize; this.timeoutMs = timeoutMs; }
```

#### 第 6 段 · 原文件第 26～35 行

```java
    PooledConn borrow() throws InterruptedException {
        RealConn c = idle.poll();                            // 1. 先拿空闲的
        if (c == null && created.get() < maxSize) {          // 2. 没空闲且没到上限，新建（演示版，HikariCP 用 CAS 保证并发安全）
            c = new RealConn(created.incrementAndGet());
            System.out.println("新建物理连接 conn-" + c.id());
        }
        if (c == null) c = idle.poll(timeoutMs, TimeUnit.MILLISECONDS); // 3. 到上限就排队等
        if (c == null) throw new IllegalStateException("获取连接超时：池已满 " + maxSize + " 个");
        return new PooledConn(c, this);
    }
```

#### 第 7 段 · 原文件第 37～52 行

```java
    public static void main(String[] args) throws Exception {
        MiniPool pool = new MiniPool(2, 100);
        // try-with-resources：用完自动 close，也就是自动归还
        try (PooledConn a = pool.borrow()) {
            System.out.println(a.query("SELECT 1"));
        }
        try (PooledConn b = pool.borrow()) {
            System.out.println(b.query("SELECT 2") + "（复用，没有新建）");
        }
        PooledConn x = pool.borrow();
        PooledConn y = pool.borrow();
        System.out.println("借出 2 个，空闲 " + pool.idle.size());
        try {
            pool.borrow();                                   // 第 3 个：超过 maxSize
        } catch (IllegalStateException e) {
            System.out.println(e.getMessage());
```

#### 第 8 段 · 原文件第 53～57 行

```java
        }
        x.close(); y.close(); x.close();                     // 重复 close 不会重复归还
        System.out.println("归还后空闲 " + pool.idle.size() + "，累计创建 " + pool.created.get());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
新建物理连接 conn-1
conn-1 执行 SELECT 1
conn-1 执行 SELECT 2（复用，没有新建）
新建物理连接 conn-2
借出 2 个，空闲 0
获取连接超时：池已满 2 个
归还后空闲 2，累计创建 2
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
Connection conn = dataSource.getConnection();
// ... 查询 ...
conn.close();
// 用的是 HikariCP，close 之后物理连接怎样了？
```

- A. 被真正断开
- B. 还回连接池，等下一个请求复用

<details><summary>答案与解析</summary>

**正确答案：B**。池给你的是代理连接，close 被改写成"归还"。

</details>

### 2. 先作答

maximum-pool-size=10，10 个连接都被慢 SQL 占着，第 11 个请求会怎样？

- A. 立刻新建第 11 个连接
- B. 排队等待，超过 connection-timeout 抛异常
- C. 直接复用别人正在用的连接

<details><summary>答案与解析</summary>

**正确答案：B**。到上限后只能等别人归还，等超时就报 Connection is not available。

</details>

### 3. 先作答

下面哪种写法最容易造成连接泄漏？

- A. try-with-resources 包住 Connection
- B. try 里 getConnection，close 写在 try 的最后一行
- C. 交给 MyBatis 管理连接

<details><summary>答案与解析</summary>

**正确答案：B**。try 里中途抛异常，最后一行的 close 就执行不到。

</details>

### 4. 先作答

线上接口偶发报"连接已关闭"，最可能要调哪个参数？

- A. maximum-pool-size
- B. max-lifetime 要小于 MySQL 的 wait_timeout
- C. minimum-idle

<details><summary>答案与解析</summary>

**正确答案：B**。MySQL 会主动断开空闲太久的连接，池里的连接要在那之前自己退休。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么要用连接池？</summary>

建连接要 TCP 握手、认证、初始化会话，成本远高于一次查询；连接池复用连接并限制总数，保护数据库。

</details>

<details><summary>2. HikariCP 最重要的几个参数？</summary>

maximum-pool-size（上限，默认 10）、connection-timeout（借不到等多久）、max-lifetime（要小于 wait_timeout）、leak-detection-threshold（查泄漏）。

</details>

<details><summary>3. 连接池打满了怎么排查？</summary>

看是否有慢 SQL 或长事务占着连接、是否有连接泄漏（开泄漏检测），而不是先调大池子。

</details>

## 动手任务

在 `MiniPool.java` 基础上改：① 加一个 `activeCount()` 方法返回当前借出数；② 模拟"忘记 close"：借 2 个都不还，第 3 次借时打印"疑似连接泄漏"并给出借出数。提交代码和运行截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学了 JDBC 和 HikariCP 连接池。请你扮演面试官，围绕"线上接口突然全部超时，日志里是 Connection is not available"这个场景追问我排查思路，一次只问一个问题，我答完再点评，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 50 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day049](../Day049/README.md) ｜ [总目录](../INDEX.md) ｜ [Day051 →](../Day051/README.md)
