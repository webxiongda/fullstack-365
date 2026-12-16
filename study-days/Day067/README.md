# Day 067 · 线程池参数、拒绝策略与监控

> 第 10 周 · 并发基础与线程池 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-25（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：背熟线程池 7 个参数和任务提交的 4 步流程，能用确定的例子说明 4 种拒绝策略

**为什么值得学**："线程池参数、执行流程、拒绝策略"几乎是所有 Java 后端面试的必考题；M10 文档入库异步化要直接用到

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
- `node study-days/day.js 67`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 67 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 67 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 67 天：线程池参数、拒绝策略与监控」，阶段目标：背熟线程池 7 个参数和任务提交的 4 步流程，能用确定的例子说明 4 种拒绝策略。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 线程池 7 个参数？
2. 任务提交的执行顺序？
3. 4 种拒绝策略？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| ctl 高 3 位 / 低 29 位 | 一个 int 拆两半：高 3 位存状态，低 29 位存线程数，一次 CAS 改完 |
| RUNNING / SHUTDOWN | 正常接任务 / 不接新任务但把队列里的做完（shutdown()） |
| STOP | 不接新任务、丢弃队列、中断正在跑的线程（shutdownNow()） |
| TIDYING / TERMINATED | 任务和线程都清空了，正在执行 / 已执行完 terminated() 钩子 |
| UncaughtExceptionHandler | 线程抛出没人 catch 的异常时的回调，像 window.onerror |
| MQ | 消息队列（如 RocketMQ、Kafka），把任务存起来异步处理 |
| 补偿 | 失败后用重试或定时任务把数据修正回正确状态 |

**结论**：线程池 = 一组复用的工作线程 + 一个任务队列。新任务来了，按**核心线程 → 队列 → 非核心线程 → 拒绝**的顺序处理。注意顺序：**队列满了才会扩到最大线程数**，很多人以为是先加线程。

```
new ThreadPoolExecutor(
    4,                                   // corePoolSize 核心线程数，常驻
    8,                                   // maximumPoolSize 最大线程数
    60, TimeUnit.SECONDS,                // keepAliveTime 非核心线程空闲多久回收
    new ArrayBlockingQueue<>(200),       // workQueue 任务队列，必须有界
    namedFactory("ingest"),              // threadFactory 给线程起名字
    new ThreadPoolExecutor.CallerRunsPolicy()); // handler 拒绝策略
```

**execute 的 4 步**：

1. 当前线程数 < corePoolSize：**新建核心线程**执行这个任务（即使有空闲线程也新建）。
2. 否则尝试 `workQueue.offer`：成功就**排队**。
3. 队列满了，线程数 < maximumPoolSize：**新建非核心线程**执行这个任务。
4. 线程数也到上限了：**执行拒绝策略**。

今天代码的配置是核心 1、最大 2、队列 1，任务先被闸门卡住：任务 1 进核心线程，任务 2 进队列，任务 3 进非核心线程，任务 4、5 触发拒绝。因为提交顺序固定，结果每次都一样。

| 拒绝策略 | 行为 | 适用场景 |
| --- | --- | --- |
| **AbortPolicy**（默认） | 抛 RejectedExecutionException | 调用方能感知并处理，比如返回"系统繁忙" |
| **CallerRunsPolicy** | 提交任务的线程自己执行 | 任务不能丢，同时让提交方变慢，形成天然的反压 |
| **DiscardPolicy** | 静默丢弃 | 可丢的数据，如非关键埋点。线上慎用，出问题很难查 |
| **DiscardOldestPolicy** | 丢掉队列里最老的任务，再重新提交当前任务 | 只关心最新数据，如行情刷新。今天的例子里任务 2、4 被挤掉 |

- **自定义拒绝策略**：实现 `RejectedExecutionHandler`，常见做法是记日志 + 告警 + 把任务落库或发 MQ，稍后补偿。
- **线程池状态**：`ctl` 一个 int 同时存两样东西，高 3 位是运行状态（RUNNING、SHUTDOWN、STOP、TIDYING、TERMINATED），低 29 位是线程数。
- **shutdown vs shutdownNow**：前者不接新任务，队列里的继续执行完；后者中断正在执行的线程，并返回队列里没执行的任务。
- **execute vs submit**：execute 的任务抛异常会打到线程的 UncaughtExceptionHandler，这个工作线程会被替换掉；submit 把异常包进 Future，**不调用 get 就看不到**，这是"线程池吞异常"的常见原因。
- **核心线程会回收吗**：默认不会，`allowCoreThreadTimeOut(true)` 之后会。`prestartAllCoreThreads()` 可以预热。

**面试这样答：**ThreadPoolExecutor 有 7 个参数：核心线程数、最大线程数、非核心线程空闲存活时间和单位、任务队列、线程工厂、拒绝策略。提交任务时，线程数小于核心数就新建核心线程；否则放进队列；队列满了且线程数小于最大值就建非核心线程；都满了就执行拒绝策略。JDK 自带 4 种策略：默认的 AbortPolicy 抛异常，CallerRunsPolicy 让提交线程自己执行，DiscardPolicy 静默丢弃，DiscardOldestPolicy 丢队头最老的任务。我在项目里用有界队列，拒绝时记日志告警并给前端返回"系统繁忙"，关键任务落库补偿。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `RejectDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 67        # 打开这一天
node study-days/day.js 67 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java RejectDemo.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.concurrent.*;
```

#### 第 2 段 · 原文件第 4～19 行

```java
// 核心 1、最大 2、队列 1：同时最多容纳 3 个任务，第 4、5 个看拒绝策略怎么处理
public class RejectDemo {
    static List<Integer> run(String label, RejectedExecutionHandler handler) throws Exception {
        CountDownLatch gate = new CountDownLatch(1);          // 闸门：任务先卡住，保证提交顺序决定结果
        List<Integer> done = Collections.synchronizedList(new ArrayList<>());
        List<Integer> rejected = new ArrayList<>();
        List<Integer> byCaller = Collections.synchronizedList(new ArrayList<>());
        ThreadPoolExecutor pool = new ThreadPoolExecutor(1, 2, 60, TimeUnit.SECONDS,
                new ArrayBlockingQueue<>(1), handler);
        for (int id = 1; id <= 5; id++) {
            int task = id;
            Runnable r = () -> {
                if (Thread.currentThread().getName().equals("main")) { byCaller.add(task); return; }
                try { gate.await(); } catch (InterruptedException ignored) { }
                done.add(task);
            };
```

#### 第 3 段 · 原文件第 20～34 行

```java
            try {
                pool.execute(r);
            } catch (RejectedExecutionException e) {
                rejected.add(task);                              // AbortPolicy 抛异常，调用方自己兜底
            }
            if (id == 3) System.out.println(label + " 提交 3 个后: 线程数=" + pool.getPoolSize() + " 队列=" + pool.getQueue().size());
        }
        gate.countDown();
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
        List<Integer> sorted = new ArrayList<>(done);
        Collections.sort(sorted);
        System.out.println(label + " 被拒绝(抛异常): " + rejected + " 调用者自己执行: " + byCaller + " 线程池执行完: " + sorted);
        return sorted;
    }
```

#### 第 4 段 · 原文件第 36～42 行

```java
    public static void main(String[] args) throws Exception {
        run("AbortPolicy", new ThreadPoolExecutor.AbortPolicy());
        run("CallerRunsPolicy", new ThreadPoolExecutor.CallerRunsPolicy());
        run("DiscardPolicy", new ThreadPoolExecutor.DiscardPolicy());
        run("DiscardOldestPolicy", new ThreadPoolExecutor.DiscardOldestPolicy());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
AbortPolicy 提交 3 个后: 线程数=2 队列=1
AbortPolicy 被拒绝(抛异常): [4, 5] 调用者自己执行: [] 线程池执行完: [1, 2, 3]
CallerRunsPolicy 提交 3 个后: 线程数=2 队列=1
CallerRunsPolicy 被拒绝(抛异常): [] 调用者自己执行: [4, 5] 线程池执行完: [1, 2, 3]
DiscardPolicy 提交 3 个后: 线程数=2 队列=1
DiscardPolicy 被拒绝(抛异常): [] 调用者自己执行: [] 线程池执行完: [1, 2, 3]
DiscardOldestPolicy 提交 3 个后: 线程数=2 队列=1
DiscardOldestPolicy 被拒绝(抛异常): [] 调用者自己执行: [] 线程池执行完: [1, 3, 5]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

核心 2、最大 10、队列容量 100，同时提交 50 个长任务，线程数是多少？

- A. 10
- B. 2
- C. 50

<details><summary>答案与解析</summary>

**正确答案：B**。队列没满就不会创建非核心线程，48 个任务都在排队。这也是"最大线程数设了却不生效"的原因。

</details>

### 2. 先作答

核心 1、最大 2、队列 1，任务都卡住不结束，依次提交任务 1～4，用 AbortPolicy，哪个被拒绝？

- A. 任务 2
- B. 任务 3
- C. 任务 4

<details><summary>答案与解析</summary>

**正确答案：C**。1 进核心线程，2 进队列，3 进非核心线程，4 被拒绝。

</details>

### 3. 看代码，猜输出

```python
pool.submit(() -> { throw new RuntimeException("x"); });
// 不调用 future.get()
```

- A. 控制台打印异常栈
- B. 异常被包进 Future，什么都看不到
- C. 线程池停止工作

<details><summary>答案与解析</summary>

**正确答案：B**。submit 包装成 FutureTask，异常存在 Future 里。要么调 get，要么用 execute + UncaughtExceptionHandler，要么在任务里自己 try-catch 记日志。

</details>

### 4. 先作答

想让任务不丢，同时在高峰时自动让上游变慢，选哪种拒绝策略？

- A. DiscardPolicy
- B. CallerRunsPolicy
- C. DiscardOldestPolicy

<details><summary>答案与解析</summary>

**正确答案：B**。提交线程自己执行任务，就没空继续提交新任务，形成反压。缺点是如果提交线程是 Tomcat 线程，接口会变慢。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 线程池 7 个参数？</summary>

corePoolSize、maximumPoolSize、keepAliveTime、unit、workQueue、threadFactory、handler。

</details>

<details><summary>2. 任务提交的执行顺序？</summary>

核心线程未满 → 建核心线程；否则入队；队列满且未到最大线程数 → 建非核心线程；否则拒绝。

</details>

<details><summary>3. 4 种拒绝策略？</summary>

AbortPolicy 抛异常（默认）、CallerRunsPolicy 调用者执行、DiscardPolicy 静默丢弃、DiscardOldestPolicy 丢最老的任务。

</details>

## 动手任务

写 `MyReject.java`：实现一个自定义拒绝策略 `LogAndSavePolicy`，被拒绝时把任务编号加进一个"待补偿列表"，并计数。用核心 1、最大 1、队列 2 的线程池 + 闸门，提交 6 个任务，打印"待补偿任务: [4, 5, 6]"。先自己推算结果，再运行验证。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学了线程池执行流程。请你给我出 3 道"推算题"：给出核心数、最大数、队列容量、拒绝策略和提交顺序，让我推算每个任务的去向（核心线程 / 队列 / 非核心线程 / 被拒绝）。一次一道，我答完你再判断并解释，不要先给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 67 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day066](../Day066/README.md) ｜ [总目录](../INDEX.md) ｜ [Day068 →](../Day068/README.md)
