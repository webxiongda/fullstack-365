# Day 065 · volatile、JMM 与 CAS

> 第 10 周 · 并发基础与线程池 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-23（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 synchronized 的三种写法，能讲清它锁的是什么、Monitor 怎么工作、锁升级的过程

**为什么值得学**："synchronized 原理和锁升级"是并发面试最高频的题之一；用错锁对象是线上超卖、余额错乱的常见原因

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
- `node study-days/day.js 65`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 65 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 65 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 65 天：volatile、JMM 与 CAS」，阶段目标：会用 synchronized 的三种写法，能讲清它锁的是什么、Monitor 怎么工作、锁升级的过程。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. synchronized 锁的是什么？
2. 讲一下锁升级
3. Monitor 里有哪些关键结构？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| CAS | 比较并交换：值等于预期才改，CPU 一条指令完成，第 130 天细讲 |
| JIT | 即时编译器：把热点字节码编译成机器码，像 V8 的 TurboFan |
| 逃逸分析 | JIT 判断对象会不会被别的线程拿到，不会就能去掉锁 |
| 载体线程 | 真正在 CPU 上跑虚拟线程的平台线程，第 144 天细讲 |
| pinning | 虚拟线程被“钉”在载体线程上让不出去，阻塞时连真线程一起卡住 |

**结论**：synchronized 锁的永远是**一个对象**。同一时刻只有一个线程能持有这个对象的锁，所以被它包住的代码同时具备**原子性、可见性、有序性**。

**为什么 count++ 会出错**：它是三步：读出 count、加 1、写回去。两个线程都读到 5，各自加 1 写回 6，结果少加了一次。代码里不加锁的结果只能保证 ≤ 20000，加锁后一定是 20000。

| 写法 | 锁的对象 | 注意 |
| --- | --- | --- |
| 修饰实例方法 | this（当前实例） | 两个实例之间互不影响 |
| 修饰 static 方法 | 类对象 Xxx.class | 和实例锁不是同一把锁 |
| 代码块 `synchronized (obj)` | 括号里的对象 | 推荐，锁的范围最小；锁对象用 private final |

**底层原理**：

- 代码块编译成 `monitorenter` / `monitorexit` 两条字节码，异常路径还有一条 monitorexit，保证抛异常也会释放锁；方法上则是一个 `ACC_SYNCHRONIZED` 标志。
- 每个对象的**对象头**里有一段 Mark Word，记录锁状态。竞争激烈时会关联一个 **Monitor**（HotSpot 里叫 ObjectMonitor）：`owner` 是持有锁的线程，`EntryList` 是排队抢锁的线程（BLOCKED），`WaitSet` 是调用了 wait 的线程（WAITING），`recursions` 是重入次数。
- **可重入**：持有锁的线程再次进入同一把锁，只是计数 +1，所以代码里 `withdrawTwice` 调 `withdraw` 不会把自己锁死。

**锁升级**：为了让"没什么竞争"的场景足够快，JVM 会按竞争程度逐步升级：

| 状态 | 怎么实现 | 适合 |
| --- | --- | --- |
| 无锁 | - | 没有线程加锁 |
| 偏向锁 | Mark Word 记下线程 ID，同一线程再来不做任何同步操作 | 始终只有一个线程 |
| 轻量级锁 | 在线程栈里放 Lock Record，用 CAS 把 Mark Word 指向它；失败就自旋一会儿 | 多线程交替执行，几乎不同时抢 |
| 重量级锁 | 膨胀成 Monitor，抢不到的线程挂起，靠操作系统唤醒 | 真正激烈的竞争 |

**加分点**：偏向锁在 JDK 15 默认关闭（JEP 374），JDK 18 起相关参数被移除，所以 JDK 21 实际是**无锁 → 轻量级锁 → 重量级锁**。面试先讲经典四级，再补这一句，能体现你跟进了新版本。另外 JIT 还有**锁消除**（逃逸分析发现对象不会被别的线程访问就去掉锁）和**锁粗化**（循环里反复加解锁合并成一次）。

**虚拟线程的坑**：JDK 21 里虚拟线程在 synchronized 块里做阻塞 IO，会把底层的载体线程一起卡住（pinning），JDK 24 的 JEP 491 才解决。所以 JDK 21 上配合虚拟线程时，长时间持锁的地方建议用 ReentrantLock。

**面试这样答：**synchronized 锁的是对象，实例方法锁 this，静态方法锁 Class 对象，代码块锁括号里的对象。它通过 monitorenter 和 monitorexit 实现，竞争时对象关联一个 Monitor，里面有持有者、等锁队列和等待队列，支持重入。为了降低开销，锁会按竞争程度从无锁升级到偏向锁、轻量级锁、重量级锁；JDK 15 以后偏向锁默认关闭，JDK 21 上实际是无锁、轻量级、重量级三级。它能保证原子性、可见性和有序性。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `SyncDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 65        # 打开这一天
node study-days/day.js 65 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java SyncDemo.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```java
public class SyncDemo {
    static int unsafeCount = 0;   // 不加锁
    static int safeCount = 0;     // 加锁
    static final Object LOCK = new Object();
```

#### 第 2 段 · 原文件第 6～11 行

```java
    // 两个线程各加 n 次，join 等它们都结束
    static void runTwice(Runnable r) throws InterruptedException {
        Thread a = new Thread(r), b = new Thread(r);
        a.start(); b.start();
        a.join(); b.join();
    }
```

#### 第 3 段 · 原文件第 13～24 行

```java
    // synchronized 修饰实例方法：锁的是 this
    static class Account {
        private int balance = 100;
        synchronized boolean withdraw(int n) {
            if (balance < n) return false;
            balance -= n;
            return true;
        }
        // 可重入：已经持有 this 锁，再调另一个 synchronized 方法不会把自己锁死
        synchronized boolean withdrawTwice(int n) { return withdraw(n) && withdraw(n); }
        synchronized int balance() { return balance; }
    }
```

#### 第 4 段 · 原文件第 26～30 行

```java
    public static void main(String[] args) throws InterruptedException {
        int n = 10_000;
        // count++ 是"读-改-写"三步，不是原子操作
        runTwice(() -> { for (int i = 0; i < n; i++) unsafeCount++; });
        runTwice(() -> { for (int i = 0; i < n; i++) synchronized (LOCK) { safeCount++; } });
```

#### 第 5 段 · 原文件第 32～34 行

```java
        // 不加锁的值每次可能不同，所以只打印确定的结论
        System.out.println("不加锁结果 ≤ 20000：" + (unsafeCount <= 2 * n));
        System.out.println("加锁后结果 = " + safeCount);
```

#### 第 6 段 · 原文件第 36～37 行

```java
        Account acc = new Account();
        System.out.println("可重入：连续取两次 30 成功 " + acc.withdrawTwice(30) + "，余额 " + acc.balance());
```

#### 第 7 段 · 原文件第 39～49 行

```java
        // 10 个线程同时抢着取 10 元，余额 40 只够 4 次
        int[] ok = new int[1];
        Thread[] ts = new Thread[10];
        for (int i = 0; i < ts.length; i++) {
            ts[i] = new Thread(() -> { if (acc.withdraw(10)) synchronized (ok) { ok[0]++; } });
            ts[i].start();
        }
        for (Thread t : ts) t.join();
        System.out.println("成功取款 " + ok[0] + " 次，余额 " + acc.balance() + "，没有扣成负数：" + (acc.balance() >= 0));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
不加锁结果 ≤ 20000：true
加锁后结果 = 20000
可重入：连续取两次 30 成功 true，余额 40
成功取款 4 次，余额 0，没有扣成负数：true
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
class A {
  synchronized void f() {}
  static synchronized void g() {}
}
线程 1 调 a.f()，线程 2 同时调 A.g()，会互相阻塞吗？
```

- A. 会，都是 A 的锁
- B. 不会，一个锁 this，一个锁 A.class
- C. 取决于 JVM

<details><summary>答案与解析</summary>

**正确答案：B**。实例锁和类锁是两把不同的锁。

</details>

### 2. 看代码，猜输出

```python
synchronized (new Object()) { count++; }
多个线程执行，count 安全吗？
```

- A. 安全
- B. 不安全，每次锁的都是新对象，等于没加锁

<details><summary>答案与解析</summary>

**正确答案：B**。锁对象必须是所有线程共享的同一个对象，一般用 private final Object lock。

</details>

### 3. 先作答

同一个线程在 synchronized 方法里调用同一对象的另一个 synchronized 方法，会怎样？

- A. 死锁
- B. 正常执行，synchronized 可重入
- C. 抛异常

<details><summary>答案与解析</summary>

**正确答案：B**。Monitor 记录持有者和重入次数，同一线程再次进入只是计数 +1。

</details>

### 4. 先作答

在 JDK 21 默认配置下，synchronized 的锁状态会经过偏向锁吗？

- A. 会，经典四级都有
- B. 不会，偏向锁 JDK 15 起默认关闭，JDK 18 起相关参数已移除

<details><summary>答案与解析</summary>

**正确答案：B**。实际是无锁 → 轻量级锁 → 重量级锁。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. synchronized 锁的是什么？</summary>

一个对象：实例方法锁 this，静态方法锁 Class 对象，代码块锁括号里指定的对象。

</details>

<details><summary>2. 讲一下锁升级</summary>

无锁 → 偏向锁（记录线程 ID）→ 轻量级锁（CAS + 自旋）→ 重量级锁（Monitor，线程挂起）；JDK 15 起偏向锁默认关闭。

</details>

<details><summary>3. Monitor 里有哪些关键结构？</summary>

owner（持有锁的线程）、EntryList（等锁的线程）、WaitSet（调用 wait 的线程）、recursions（重入次数）。

</details>

## 动手任务

写 `Ticket.java`：3 个窗口（线程）同时卖 100 张票，每卖一张记一次。要求：① 用 synchronized 代码块保证不超卖，最后打印"共卖出 100 张，是否超卖：false"；② 再写一个故意锁错对象的版本（每个窗口锁自己的 this），只打印"卖出张数 ≥ 100：true"这类确定的结论，并在注释里解释为什么锁错了。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我学了 synchronized 和锁升级。请扮演面试官，从"synchronized 和 ReentrantLock 有什么区别"开始追问，逐步深入到对象头、Monitor、锁升级、JDK 新版本的变化。一次只问一个，我答完你指出不准确的地方再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 65 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day064](../Day064/README.md) ｜ [总目录](../INDEX.md) ｜ [Day066 →](../Day066/README.md)
