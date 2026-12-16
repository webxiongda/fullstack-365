# Day 064 · 线程生命周期与 synchronized

> 第 10 周 · 并发基础与线程池 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-22（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 4 种方式启动线程，能说清线程的 6 种状态和它们之间怎么转换

**为什么值得学**：并发是大厂 Java 面试的必考大块，线程状态和 sleep / wait 区别是第一道题；后面的线程池、锁全建立在这之上

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 线程有哪 6 种状态？
2. sleep 和 wait 的区别？
3. 怎么正确停止一个线程？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**结论**：Java 里真正启动线程的只有一种办法：`Thread.start()`。Runnable、Callable、线程池都只是"给线程准备任务"的不同写法。

**和 JS 的根本区别**：JS 主线程只有一个，靠事件循环轮流执行回调，同一时刻只有一段 JS 在跑；Web Worker 之间默认不共享内存，靠 postMessage 传消息。Java 的多个线程**共享同一个堆**，可以同时读写同一个对象，并发问题就是从这里来的。

| 写法 | 特点 | 什么时候用 |
| --- | --- | --- |
| 继承 Thread | 占用了唯一的继承名额，任务和线程绑死 | 基本不用 |
| 实现 Runnable | 任务和线程分离，没有返回值 | 简单后台任务 |
| Callable + FutureTask | 有返回值，能抛受检异常，`get()` 阻塞等结果 | 要拿结果的任务 |
| 线程池 ExecutorService | 复用线程，控制并发数 | **生产环境的标准做法**（第 10 周细讲） |
| 虚拟线程（Java 21） | JVM 调度的轻量线程，可以开几十万个 | 大量 IO 等待的任务 |

**start 和 run 的区别**：`start()` 让 JVM 新建一个操作系统线程，再在新线程里调 `run()`；直接调 `run()` 只是普通方法调用，还在当前线程执行（代码里打印的是 main）。同一个 Thread 对象 start 两次会抛 `IllegalThreadStateException`。

**6 种状态**（`Thread.State` 枚举）：

| 状态 | 什么时候进入 |
| --- | --- |
| NEW | new 出来还没 start |
| RUNNABLE | start 之后。包含操作系统层面的"就绪"和"运行中"，**阻塞在 Socket IO 上也显示 RUNNABLE** |
| BLOCKED | 等 synchronized 的锁 |
| WAITING | 无限期等待：`wait()`、`join()`、`LockSupport.park()` |
| TIMED_WAITING | 有超时的等待：`sleep(n)`、`wait(n)`、`join(n)` |
| TERMINATED | run 执行完或抛出异常 |

- **sleep 和 wait**：sleep 是 Thread 的静态方法，**不释放锁**，到时间自己醒；wait 是 Object 的方法，必须在 synchronized 里调用，**会释放锁**，要等 notify 或超时，醒来后还要重新抢锁。
- **BLOCKED 和 WAITING**：BLOCKED 是"想进门但门锁着"；WAITING 是"进过门了，主动出来等通知"。用 ReentrantLock 等锁时显示的是 WAITING，不是 BLOCKED，因为它底层用的是 park。
- **中断**：`interrupt()` 只是设置一个标志，礼貌地请求停止。线程在 sleep / wait / join 时会立刻抛 `InterruptedException` 并清除标志。catch 住之后要么退出，要么调用 `Thread.currentThread().interrupt()` 恢复标志，**不要空 catch**。
- **不要用 stop()**：它会强行释放所有锁，对象可能停在一半的状态，已经被废弃。

**jstack 是什么**：JDK 自带的命令，`jstack ` 打印这个 Java 进程里所有线程的调用栈和状态（叫“线程快照”），线上卡住、CPU 飙高时先用它看线程在干什么。注意它显示的是 Java 层面的状态，所以等 socket 数据的线程也显示 RUNNABLE。第 145 天会细讲排查流程。

**面试这样答：**创建线程本质只有 Thread.start 一种，Runnable、Callable 是定义任务的方式，Callable 能拿返回值；生产中用线程池，Java 21 的 IO 密集场景可以用虚拟线程。线程有 6 种状态：NEW、RUNNABLE、BLOCKED、WAITING、TIMED_WAITING、TERMINATED。等 synchronized 锁是 BLOCKED，wait、join、park 是 WAITING，带超时的是 TIMED_WAITING。sleep 不释放锁，wait 释放锁而且必须在 synchronized 里调用。停止线程用 interrupt 配合检查标志，不用 stop。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ThreadLifecycle.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 64        # 打开这一天
node study-days/day.js 64 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ThreadLifecycle.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.concurrent.*;
```

#### 第 2 段 · 原文件第 3～8 行

```java
public class ThreadLifecycle {
    // 自旋等待：直到线程真的进入目标状态再打印，保证输出确定
    static void waitState(Thread t, Thread.State s) {
        while (t.getState() != s) Thread.onSpinWait();
        System.out.println(t.getName() + " 现在是 " + s);
    }
```

#### 第 3 段 · 原文件第 10～17 行

```java
    public static void main(String[] args) throws Exception {
        // 方式 1：Runnable（最常用，任务和线程分离）
        int[] box = new int[1];
        Thread t1 = new Thread(() -> box[0] = 1 + 2, "runnable-线程");
        System.out.println(t1.getName() + " 刚 new 出来是 " + t1.getState());
        t1.start();
        t1.join();                                            // 等它跑完再读结果
        System.out.println("t1 结果 = " + box[0] + "，状态 " + t1.getState());
```

#### 第 4 段 · 原文件第 19～22 行

```java
        // 方式 2：Callable + FutureTask，能拿返回值、能抛异常
        FutureTask<Integer> task = new FutureTask<>(() -> 10 * 10);
        new Thread(task, "callable-线程").start();
        System.out.println("Callable 返回 = " + task.get()); // get 会阻塞到结果出来
```

#### 第 5 段 · 原文件第 24～27 行

```java
        // 方式 3：Java 21 虚拟线程，写法和普通线程一样
        Thread vt = Thread.ofVirtual().name("虚拟线程").start(() -> box[0] = 42);
        vt.join();
        System.out.println(vt.getName() + " 是虚拟线程 " + vt.isVirtual() + "，结果 = " + box[0]);
```

#### 第 6 段 · 原文件第 29～31 行

```java
        // run() 和 start() 的区别：run 只是普通方法调用，在当前线程执行
        Thread t2 = new Thread(() -> System.out.println("run() 里当前线程是 " + Thread.currentThread().getName()), "t2");
        t2.run();
```

#### 第 7 段 · 原文件第 33～41 行

```java
        // 演示 BLOCKED / WAITING / TIMED_WAITING 三种等待状态
        Object lock = new Object();
        Thread blocked = new Thread(() -> { synchronized (lock) { } }, "抢锁线程");
        Thread waiting = new Thread(() -> {
            synchronized (lock) { try { lock.wait(); } catch (InterruptedException ignored) { } }
        }, "wait线程");
        Thread sleeping = new Thread(() -> {
            try { Thread.sleep(60_000); } catch (InterruptedException e) { System.out.println("sleep线程 被中断，提前醒来"); }
        }, "sleep线程");
```

#### 第 8 段 · 原文件第 43～56 行

```java
        waiting.start();
        waitState(waiting, Thread.State.WAITING);             // wait() 会释放锁
        synchronized (lock) {
            blocked.start();
            waitState(blocked, Thread.State.BLOCKED);         // main 拿着锁，它只能排队
            lock.notifyAll();                                 // 唤醒 wait线程，它要等 main 释放锁
        }
        sleeping.start();
        waitState(sleeping, Thread.State.TIMED_WAITING);
        sleeping.interrupt();                                 // 中断是"礼貌地请求停止"
        for (Thread t : new Thread[]{blocked, waiting, sleeping}) t.join();
        System.out.println("全部结束：" + blocked.getState() + " " + waiting.getState() + " " + sleeping.getState());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
runnable-线程 刚 new 出来是 NEW
t1 结果 = 3，状态 TERMINATED
Callable 返回 = 100
虚拟线程 是虚拟线程 true，结果 = 42
run() 里当前线程是 main
wait线程 现在是 WAITING
抢锁线程 现在是 BLOCKED
sleep线程 现在是 TIMED_WAITING
sleep线程 被中断，提前醒来
全部结束：TERMINATED TERMINATED TERMINATED
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
Thread t = new Thread(() -> System.out.println(Thread.currentThread().getName()), "worker");
t.run();
```

- A. worker
- B. main
- C. Thread-0

<details><summary>答案与解析</summary>

**正确答案：B**。run() 只是普通方法调用，在当前线程（main）执行。

</details>

### 2. 看代码，猜输出

```python
Thread t = new Thread(() -> {});
t.start();
t.start();
```

- A. 正常运行两次
- B. 抛 IllegalThreadStateException
- C. 第二次被忽略

<details><summary>答案与解析</summary>

**正确答案：B**。线程只能启动一次，状态不是 NEW 就不能再 start。

</details>

### 3. 先作答

线程 A 在 synchronized(lock) 里调用了 Thread.sleep(5000)，线程 B 想进入 synchronized(lock)，B 处于什么状态？

- A. TIMED_WAITING
- B. BLOCKED
- C. RUNNABLE

<details><summary>答案与解析</summary>

**正确答案：B**。sleep 不释放锁，B 在等锁，所以是 BLOCKED。A 才是 TIMED_WAITING。

</details>

### 4. 先作答

线程正在 socket.read() 上等对方发数据，jstack 里看到的状态是？

- A. BLOCKED
- B. WAITING
- C. RUNNABLE

<details><summary>答案与解析</summary>

**正确答案：C**。Java 的 RUNNABLE 包含了操作系统层面的 IO 阻塞，这是排查线上问题时常见的误判点。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 线程有哪 6 种状态？</summary>

NEW、RUNNABLE、BLOCKED（等 synchronized 锁）、WAITING（wait / join / park）、TIMED_WAITING（带超时的等待）、TERMINATED。

</details>

<details><summary>2. sleep 和 wait 的区别？</summary>

sleep 是 Thread 的静态方法，不释放锁；wait 是 Object 的方法，必须在 synchronized 里调用，会释放锁，被 notify 后要重新抢锁。

</details>

<details><summary>3. 怎么正确停止一个线程？</summary>

调用 interrupt() 设置中断标志，线程里检查标志或在 InterruptedException 中退出；不要用已废弃的 stop()。

</details>

## 动手任务

写 `Download.java`：用 Callable 模拟下载 3 个文件（每个任务返回文件名和"大小"，大小写死），分别用 3 个线程执行，最后按文件名顺序打印结果和总大小。再加一个"取消下载"：第 3 个任务里用 `while (!Thread.currentThread().isInterrupted())` 循环，main 调用 interrupt 后它要打印"已取消"并退出。输出必须每次一样。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学了 Java 线程的创建和 6 种状态。请给我 5 个代码片段，每段让我说出某个线程在某一时刻的状态（NEW / RUNNABLE / BLOCKED / WAITING / TIMED_WAITING / TERMINATED）。一次给一段，我回答后你再讲对错和原因，不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 64 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day063](../Day063/README.md) ｜ [总目录](../INDEX.md) ｜ [Day065 →](../Day065/README.md)
