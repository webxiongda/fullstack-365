# Day 066 · ThreadLocal 与内存泄漏

> 第 10 周 · 并发基础与线程池 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-24（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 JMM 的三大问题、volatile 能管什么不能管什么，以及双重检查单例为什么必须加 volatile

**为什么值得学**："volatile 的作用和原理"、"DCL 为什么要 volatile"是并发八股必考；状态标志没加 volatile 会导致线程永远停不下来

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
- `node study-days/day.js 66`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 66 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 66 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 66 天：ThreadLocal 与内存泄漏」，阶段目标：能说清 JMM 的三大问题、volatile 能管什么不能管什么，以及双重检查单例为什么必须加 volatile。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. volatile 能保证什么、不能保证什么？
2. DCL 单例为什么要加 volatile？
3. 说几条 happens-before 规则

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**结论**：volatile 只管两件事：**可见性**（一个线程改了，别的线程马上能看到）和**有序性**（禁止它前后的指令被重排）。它**不保证原子性**，count++ 照样会丢。

**JMM（Java 内存模型）是什么**：它是一套规则，规定一个线程的写什么时候对另一个线程可见。可以把它理解成：每个线程有自己的**工作内存**（对应 CPU 缓存、寄存器），共享变量在**主内存**。线程先在自己的工作内存里改，什么时候写回、别人什么时候重新读，不加约束就不确定。

| 问题 | 原因 | 谁能解决 |
| --- | --- | --- |
| 原子性 | count++ 分三步，中间可能被打断 | synchronized、Lock、原子类 |
| 可见性 | 改动停在 CPU 缓存里，别的线程读旧值 | volatile、synchronized、final |
| 有序性 | 编译器和 CPU 为了性能重排指令 | volatile、synchronized |

**volatile 怎么实现**：JVM 在 volatile 读写前后插入**内存屏障**。写 volatile 时，前面所有的写都会先刷出去；读 volatile 时，后面的读都要重新从内存拿。在 x86 上，volatile 写会带一条 `lock` 前缀指令，它会让其他 CPU 缓存里的这行数据失效。

**happens-before 规则**（面试说出 4 条就够）：

- 程序顺序：同一线程里，前面的操作对后面可见。
- 锁：解锁 happens-before 之后对同一把锁的加锁。
- **volatile**：对 volatile 变量的写 happens-before 之后对它的读。代码里写 `data = 42` 再写 `ready = true`，读到 ready 为 true 的线程一定能看到 data 是 42。
- 线程：`start()` 之前的操作对新线程可见；线程里的操作对 `join()` 返回后的线程可见。
- 传递性：A 先于 B，B 先于 C，则 A 先于 C。

**双重检查单例为什么要 volatile**：`instance = new Config()` 实际分三步：① 分配内存 ② 执行构造器初始化 ③ 把引用赋给 instance。② 和 ③ 可能被重排成 ①③②。线程 A 执行完 ③ 还没执行 ②，线程 B 在外层检查看到 instance 不为 null，直接拿去用，用到的是**还没初始化完的对象**。加 volatile 禁止这种重排。

```
// 状态标志：最典型的 volatile 用法
private volatile boolean running = true;
public void stop() { running = false; }        // 一个线程写
public void loop() { while (running) { ... } } // 另一个线程读
// 不加 volatile，JIT 可能把 running 提到循环外只读一次，变成死循环
```

- **适合 volatile**：一写多读的状态标志、DCL 单例、发布一个不可变的配置对象。
- **不适合**：计数器、"先检查再修改"这类复合操作，要用原子类或锁。
- **前端类比**：JS 单线程，基本遇不到这个问题；只有 `SharedArrayBuffer` 多个 Worker 共享内存时，才需要用 `Atomics` 保证可见性和顺序。

**面试这样答：**JMM 定义了线程之间共享变量的可见性规则，要解决原子性、可见性、有序性三个问题。volatile 通过内存屏障保证可见性和禁止重排，但不保证原子性，所以 count++ 用 volatile 还是会丢。它的核心规则是对 volatile 的写 happens-before 之后对它的读。典型用法是状态标志和双重检查单例：new 对象可能被重排成先赋引用再初始化，别的线程会拿到半初始化的对象，加 volatile 能禁止这种重排。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `VolatileDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 66        # 打开这一天
node study-days/day.js 66 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java VolatileDemo.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;
```

#### 第 2 段 · 原文件第 4～6 行

```java
public class VolatileDemo {
    // 1. 可见性：volatile 保证 main 改了 stop，worker 一定能看到
    static volatile boolean stop = false;
```

#### 第 3 段 · 原文件第 8～10 行

```java
    // 2. 有序性：写 ready（volatile）之前的普通写，对读到 ready=true 的线程都可见
    static int data = 0;
    static volatile boolean ready = false;
```

#### 第 4 段 · 原文件第 12～13 行

```java
    // 3. 不保证原子性
    static volatile int volatileCount = 0;
```

#### 第 5 段 · 原文件第 15～28 行

```java
    // 4. 双重检查单例：instance 必须是 volatile，防止拿到"半初始化"的对象
    static class Config {
        private static volatile Config instance;
        final String url;
        private Config() { url = "jdbc:mysql://localhost/demo"; }
        static Config get() {
            if (instance == null) {
                synchronized (Config.class) {
                    if (instance == null) instance = new Config();
                }
            }
            return instance;
        }
    }
```

#### 第 6 段 · 原文件第 30～41 行

```java
    public static void main(String[] args) throws Exception {
        CountDownLatch started = new CountDownLatch(1);
        Thread worker = new Thread(() -> {
            started.countDown();
            long loops = 0;
            while (!stop) loops++;              // 如果 stop 不是 volatile，这里可能永远读缓存里的 false
        });
        worker.start();
        started.await();
        stop = true;
        worker.join(3000);
        System.out.println("worker 已退出：" + !worker.isAlive());
```

#### 第 7 段 · 原文件第 43～50 行

```java
        Thread reader = new Thread(() -> {
            while (!ready) Thread.onSpinWait();
            System.out.println("读到 ready=true 后，data = " + data);
        });
        reader.start();
        data = 42;                              // 普通写
        ready = true;                           // volatile 写：把前面的写一起"发布"出去
        reader.join();
```

#### 第 8 段 · 原文件第 52～57 行

```java
        AtomicInteger atomicCount = new AtomicInteger();
        Runnable add = () -> { for (int i = 0; i < 10_000; i++) { volatileCount++; atomicCount.incrementAndGet(); } };
        Thread a = new Thread(add), b = new Thread(add);
        a.start(); b.start(); a.join(); b.join();
        System.out.println("volatile 计数 ≤ 20000：" + (volatileCount <= 20_000) + "（++ 不是原子操作，可能丢失更新）");
        System.out.println("AtomicInteger 计数 = " + atomicCount.get());
```

#### 第 9 段 · 原文件第 59～64 行

```java
        Config[] got = new Config[2];
        Thread c1 = new Thread(() -> got[0] = Config.get()), c2 = new Thread(() -> got[1] = Config.get());
        c1.start(); c2.start(); c1.join(); c2.join();
        System.out.println("两个线程拿到同一个单例：" + (got[0] == got[1]) + "，url 已初始化：" + (got[0].url != null));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
worker 已退出：true
读到 ready=true 后，data = 42
volatile 计数 ≤ 20000：true（++ 不是原子操作，可能丢失更新）
AtomicInteger 计数 = 20000
两个线程拿到同一个单例：true，url 已初始化：true
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
static volatile int count = 0;
// 两个线程各执行 10000 次 count++
最终 count 一定是 20000 吗？
```

- A. 一定是
- B. 不一定，volatile 不保证原子性

<details><summary>答案与解析</summary>

**正确答案：B**。count++ 是读-改-写三步，volatile 只保证每次读到最新值，挡不住两个线程同时读到同一个值。

</details>

### 2. 先作答

双重检查单例里 instance 不加 volatile，最可能出现的问题是？

- A. 创建出两个实例
- B. 别的线程拿到还没初始化完的对象
- C. 死锁

<details><summary>答案与解析</summary>

**正确答案：B**。synchronized 保证只创建一次；问题出在赋值和初始化被重排，外层检查不在锁里。

</details>

### 3. 看代码，猜输出

```python
int data = 0; volatile boolean ready = false;
线程 A：data = 42; ready = true;
线程 B：if (ready) print(data);
如果 B 打印了，打印出的值可能是？
```

- A. 只可能是 42
- B. 可能是 0 或 42

<details><summary>答案与解析</summary>

**正确答案：A**。volatile 写之前的普通写，对读到这个 volatile 值的线程都可见（happens-before）。B 读到 ready 为 true 时才会打印，打印的一定是 42。

</details>

### 4. 先作答

下面哪个不能保证可见性？

- A. volatile
- B. synchronized
- C. 普通 static 变量

<details><summary>答案与解析</summary>

**正确答案：C**。普通变量的修改什么时候对其他线程可见是不确定的。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. volatile 能保证什么、不能保证什么？</summary>

保证可见性和有序性（禁止重排），不保证原子性。

</details>

<details><summary>2. DCL 单例为什么要加 volatile？</summary>

new 对象分为分配内存、初始化、赋引用三步，后两步可能重排，别的线程会拿到半初始化的对象；volatile 禁止这种重排。

</details>

<details><summary>3. 说几条 happens-before 规则</summary>

程序顺序规则、锁规则（解锁先于后续加锁）、volatile 规则（写先于后续读）、线程 start / join 规则、传递性。

</details>

## 动手任务

写 `Config.java`：一个线程每隔一会儿"重新加载配置"（创建一个新的不可变 record 对象并赋给 `volatile` 字段），另外 3 个线程循环读取配置，读够 5 次后退出。要求：① 只打印确定的结论，比如"3 个读线程全部退出：true""读到的配置都不是 null：true"；② 在注释里说明为什么这里用 volatile 就够了，不需要 synchronized。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 JMM 和 volatile。请用苏格拉底式提问帮我理解"为什么 DCL 单例要加 volatile"：不要直接讲答案，从"new 一个对象分几步"开始一步步引导，让我自己推出重排会导致什么问题。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 66 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day065](../Day065/README.md) ｜ [总目录](../INDEX.md) ｜ [Day067 →](../Day067/README.md)
