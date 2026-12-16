# Day 333 · 薄弱点补强（一）

> 第 48 周 · 投递与面试（一） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-11-18（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：补强并发三个高频失分点：线程池提交顺序和参数怎么定、count++ 为什么要换原子类、CompletableFuture 的异常和线程池用法

**为什么值得学**：并发题是 Java 后端面试的必考项，而且很容易被追问到线上场景（线程池打满、接口超时）。前端出身最容易在这里露怯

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
- `node study-days/day.js 333`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 333 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 333 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 333 天：薄弱点补强（一）」，阶段目标：补强并发三个高频失分点：线程池提交顺序和参数怎么定、count++ 为什么要换原子类、CompletableFuture 的异常和线程池用法。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 线程池提交任务的顺序？
2. 为什么不用 Executors.newFixedThreadPool？
3. AtomicInteger 和 LongAdder 怎么选？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| OOM | 内存用光，JVM 抛 OutOfMemoryError（见第 53 天） |
| 反压 | 下游忙不过来时让上游放慢，CallerRuns 让提交者自己执行（见第 244 天） |
| 公共 ForkJoinPool | JDK 自带、全进程共用的线程池，线程数约 CPU 核数 − 1（见第 25 天） |
| 并行流 | parallelStream()，把 Stream 拆到多线程跑，默认也用公共池 |
| CPU 密集 / IO 密集 | CPU 密集一直在算（加密、压缩）；IO 密集大多时间在等网络、磁盘、数据库 |
| 载体线程“钉住” | 虚拟线程卡在 synchronized 里阻塞时，底层真实线程也被占住不能换人（见第 40 天） |
| CAS | 比较并交换：内存值还等于我读到的旧值才写入新值，否则重读重试（见第 50 天） |

先说结论：线程池的提交顺序是**核心线程 → 队列 → 非核心线程 → 拒绝**，不是“先把线程开到最大再排队”。这是并发题里最常见的错误。

**线程池 7 个参数**

| 参数 | 含义 | 常见错误 |
| --- | --- | --- |
| corePoolSize | 常驻线程数 | 以为任务少时线程会降到 0 |
| maximumPoolSize | 最大线程数 | 以为超过 core 就马上开新线程 |
| keepAliveTime + unit | 非核心线程空闲多久回收 | - |
| workQueue | 任务队列 | 用无界队列，max 永远不生效，还可能 OOM |
| threadFactory | 给线程起名字 | 不起名，线上 jstack 看不出是哪个池 |
| handler | 拒绝策略 | 默认 AbortPolicy 抛异常，没人捕获 |

今天的代码：core=1、max=2、队列容量 2，提交 6 个卡住的任务。任务 1 交给核心线程，任务 2、3 进队列，任务 4 队列满了才开第 2 个线程，任务 5、6 被拒绝。

**为什么不用 Executors 的快捷方法**：`newFixedThreadPool` 用的是无界 `LinkedBlockingQueue`，任务堆积会 OOM；`newCachedThreadPool` 最大线程数是 Integer.MAX_VALUE，会把线程开爆。生产代码手动 new ThreadPoolExecutor。

**参数怎么定**：CPU 密集型取 CPU 核数 + 1；IO 密集型按“核数 × (1 + 等待时间 / 计算时间)”估一个起点，比如 8 核、等待 90ms 计算 10ms，起点是 80。**最终以压测为准**，并通过监控活跃线程数、队列长度、拒绝次数动态调整。

**拒绝策略**：AbortPolicy 抛异常；CallerRunsPolicy 让提交任务的线程自己执行，起到反压作用；DiscardPolicy 静默丢弃；DiscardOldestPolicy 丢最老的。核心业务一般用 CallerRuns 或自定义（记日志 + 落库补偿）。

**count++ 不是原子操作**：它是“读 → 加 1 → 写回”三步，多线程会互相覆盖。解决办法：

- `AtomicInteger`：CAS 自旋，竞争激烈时大量失败重试。
- `LongAdder`：把计数分散到多个格子，各线程加自己的格子，读的时候求和。高并发计数（比如接口调用次数）用它。
- `volatile` 只保证可见性和有序性，**不保证原子性**，不能修 count++。

**CompletableFuture 两个坑**：一是异常不会自动打印，必须用 `exceptionally` / `handle` 接住，否则 join 时才炸或者被悄悄吞掉；二是不传线程池时用的是公共 ForkJoinPool（并行流 parallelStream 默认也跑在它上面），在里面跑阻塞 IO 会把它占满，拖慢所有用到它的代码，应该传自定义线程池。

前端类比：`CompletableFuture.allOf` 像 `Promise.all`，`exceptionally` 像 `.catch`。区别是 Node 只有一个 JS 线程，不会有 count++ 被覆盖的问题；Java 是真并行。

**JDK 21 虚拟线程**：适合 IO 密集型任务，一个请求一个虚拟线程，不需要池化。注意在 JDK 21 上，虚拟线程在 synchronized 块里阻塞会“钉住”载体线程，长时间阻塞的地方改用 ReentrantLock。

**面试这样答：**“线程池提交任务时，先用核心线程，核心满了进队列，队列满了才扩到最大线程，再满就走拒绝策略。所以用无界队列时最大线程数等于没配。参数我会按任务类型估起点：CPU 密集取核数加一，IO 密集按等待和计算时间的比例放大，然后压测确定，上线后监控活跃线程、队列长度和拒绝次数。队列一定用有界的，拒绝策略核心业务用 CallerRuns 做反压，或者自定义记录后补偿。”

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `PoolOrder.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 333        # 打开这一天
node study-days/day.js 333 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java PoolOrder.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
```

#### 第 2 段 · 原文件第 5～20 行

```java
// 并发补强：线程池的提交顺序是 核心线程 → 队列 → 非核心线程 → 拒绝；以及 count++ 为什么要换 LongAdder
public class PoolOrder {
    public static void main(String[] args) throws Exception {
        CountDownLatch gate = new CountDownLatch(1); // 先让所有任务卡住，方便观察池子状态
        AtomicInteger done = new AtomicInteger();
        ThreadPoolExecutor pool = new ThreadPoolExecutor(
                1, 2, 30, TimeUnit.SECONDS,              // core=1, max=2
                new ArrayBlockingQueue<>(2),             // 有界队列，容量 2
                new ThreadPoolExecutor.AbortPolicy());   // 满了直接抛异常
        List<String> log = new ArrayList<>();
        for (int i = 1; i <= 6; i++) {
            int id = i;
            try {
                pool.execute(() -> {
                    try { gate.await(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                    done.incrementAndGet();
```

#### 第 3 段 · 原文件第 21～31 行

```java
                });
                log.add("任务" + id + " → 线程数 " + pool.getPoolSize() + "，队列 " + pool.getQueue().size());
            } catch (RejectedExecutionException e) {
                log.add("任务" + id + " → 被拒绝");
            }
        }
        log.forEach(System.out::println);
        gate.countDown();
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println("执行完成 " + done.get() + " 个，拒绝 " + (6 - done.get()) + " 个");
```

#### 第 4 段 · 原文件第 33～43 行

```java
        // count++ 不是原子操作：读 → 加 1 → 写回。用 LongAdder 后 8 个线程各加 10 万次，结果一定对
        LongAdder adder = new LongAdder();
        ExecutorService es = Executors.newFixedThreadPool(8);
        CountDownLatch end = new CountDownLatch(8);
        for (int t = 0; t < 8; t++) es.execute(() -> {
            for (int j = 0; j < 100_000; j++) adder.increment();
            end.countDown();
        });
        end.await();
        es.shutdown();
        System.out.println("LongAdder 结果：" + adder.sum());
```

#### 第 5 段 · 原文件第 45～51 行

```java
        // CompletableFuture 的异常不会自己打印，必须 exceptionally / handle 接住
        String r = CompletableFuture.supplyAsync(() -> { if (true) throw new IllegalStateException("下游超时"); return "ok"; })
                .exceptionally(e -> "降级结果（" + e.getCause().getMessage() + "）")
                .get();
        System.out.println(r);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
任务1 → 线程数 1，队列 0
任务2 → 线程数 1，队列 1
任务3 → 线程数 1，队列 2
任务4 → 线程数 2，队列 2
任务5 → 被拒绝
任务6 → 被拒绝
执行完成 4 个，拒绝 2 个
LongAdder 结果：800000
降级结果（下游超时）
```

## 自测题（先作答，再点开答案）

### 1. 先作答

core=2, max=10, 队列用无界 LinkedBlockingQueue。持续提交 1000 个慢任务，最多会有几个线程？

- A. 10
- B. 2
- C. 1000

<details><summary>答案与解析</summary>

**正确答案：B**。队列永远不满，就永远不会扩到 max，任务全堆在队列里。

</details>

### 2. 先作答

volatile int count; 10 个线程各执行 1000 次 count++，结果一定是 10000 吗？

- A. 一定是
- B. 不一定，volatile 不保证原子性
- C. 编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。count++ 是读、加、写三步，volatile 只保证每次读到最新值，挡不住两个线程同时读到同一个值。

</details>

### 3. 先作答

在 CompletableFuture.supplyAsync(() -&gt; httpCall()) 里调用一个要 2 秒的 HTTP 接口，没传线程池。主要风险是？

- A. 没有风险
- B. 占用公共 ForkJoinPool，拖慢其他用到它的任务（包括并行流）
- C. 会抛编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。公共池线程数约等于 CPU 核数减一，阻塞 IO 很快把它占满。应该传自定义的 IO 线程池。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 线程池提交任务的顺序？</summary>

核心线程 → 队列 → 非核心线程（到 max）→ 拒绝策略。

</details>

<details><summary>2. 为什么不用 Executors.newFixedThreadPool？</summary>

它用无界队列，任务堆积会 OOM，max 也不生效；生产要手动指定有界队列和拒绝策略。

</details>

<details><summary>3. AtomicInteger 和 LongAdder 怎么选？</summary>

低竞争用 AtomicInteger（CAS）；高并发计数用 LongAdder（分段累加，读时求和）。

</details>

## 动手任务

① 运行 `PoolOrder.java`，先预测：把队列容量改成 3、提交 7 个任务，线程数和拒绝数各是多少，再运行验证。② 把拒绝策略换成 `CallerRunsPolicy`，观察任务 5、6 发生了什么（提示：主线程会被卡住，可以先把 gate 换成短暂 sleep）。③ 写下你知识库项目里哪里用了线程池、参数是多少、为什么，作为面试素材。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是字节的 Java 并发面试官。请出一个线上场景：“接口在大促时大量超时，jstack 发现某个线程池的线程全部 WAITING”。一步步追问我：可能原因是什么、怎么定位、线程池参数怎么调、拒绝策略怎么选。每次只问一个问题，我答完你再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 333 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day332](../Day332/README.md) ｜ [总目录](../INDEX.md) ｜ [Day334 →](../Day334/README.md)
