# Day 070 · 复盘日：并发基础与线程池（闭卷 + 模拟面试）

> 第 10 周 · 并发基础与线程池 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-28（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 10 周「并发基础与线程池」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：none，预计 2 小时。

### 开始前 1 分钟
- 准备一张纸/笔记，今天以闭卷、写作或项目任务为主
- 在仓库根目录运行命令
- 遇到不会的先写 3 行自己的理解，再问 AI

### 手把手步骤
1. 15 分钟：合上资料，在白纸写出本周 5 个主题和它们的关系。
2. 20 分钟：做 5 道闭卷题，不查资料；不确定的标记出来。
3. 20 分钟：翻本周课程对照，找出白纸漏掉的知识点。
4. 45 分钟：去“面试”页做一轮模拟面试，一次只答一题。
5. 20 分钟：错题写进 mistakes.md，300 字周复盘。

### 复制即用命令
- `node study-days/day.js 70`：打开今天的 README 和任务
- `node study-days/day.js 70 done`：做完后标记完成

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `不知道从哪开始` | 先做完成标准里的第一条，再回来做第二条 |
| `写不出来` | 先写 3 行伪代码或画一张图，再补细节 |
| `学完记不住` | 合上资料，用自己的话讲 1 分钟；讲不出的地方就是没学会 |

### 完成标准（今天算学会的证据）
- [ ] 白纸能画出本周知识地图
- [ ] 5 道闭卷题完成，错题已记录
- [ ] 模拟面试完成 1 轮
- [ ] 300 字复盘写完
- [ ] 下周先补的 2 件事已写

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 70 天：复盘日：并发基础与线程池（闭卷 + 模拟面试）」，阶段目标：闭卷复盘第 10 周「并发基础与线程池」，能讲清 5 个主题并说出本周项目证据。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. 线程有哪 6 种状态？
2. sleep 和 wait 的区别？
3. 怎么正确停止一个线程？
4. synchronized 锁的是什么？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 10 周「并发基础与线程池」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. 线程生命周期与 synchronized
2. volatile、JMM 与 CAS
3. ThreadLocal 与内存泄漏
4. 线程池参数、拒绝策略与监控
5. CompletableFuture 聚合查询

#### 闭卷三问（先作答，再看回忆卡）

1. 线程有哪 6 种状态？
2. sleep 和 wait 的区别？
3. 怎么正确停止一个线程？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「微服务协作、MQ 与幂等」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「并发基础与线程池」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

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
synchronized (new Object()) { count++; }
多个线程执行，count 安全吗？
```

- A. 安全
- B. 不安全，每次锁的都是新对象，等于没加锁

<details><summary>答案与解析</summary>

**正确答案：B**。锁对象必须是所有线程共享的同一个对象，一般用 private final Object lock。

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

想让任务不丢，同时在高峰时自动让上游变慢，选哪种拒绝策略？

- A. DiscardPolicy
- B. CallerRunsPolicy
- C. DiscardOldestPolicy

<details><summary>答案与解析</summary>

**正确答案：B**。提交线程自己执行任务，就没空继续提交新任务，形成反压。缺点是如果提交线程是 Tomcat 线程，接口会变慢。

</details>

### 5. 先作答

先查 userId，再用 userId 异步查积分，第二步本身返回 CompletableFuture，用哪个方法？

- A. thenApply
- B. thenCompose
- C. thenCombine

<details><summary>答案与解析</summary>

**正确答案：B**。thenApply 会得到 CompletableFuture&lt;CompletableFuture&lt;T&gt;&gt; 嵌套；thenCompose 负责拍平，类似 then 里 return 一个 Promise。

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

<details><summary>4. synchronized 锁的是什么？</summary>

一个对象：实例方法锁 this，静态方法锁 Class 对象，代码块锁括号里指定的对象。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M10 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 10 周「并发基础与线程池」，范围是：线程生命周期与 synchronized；volatile、JMM 与 CAS；ThreadLocal 与内存泄漏；线程池参数、拒绝策略与监控；CompletableFuture 聚合查询。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day069](../Day069/README.md) ｜ [总目录](../INDEX.md) ｜ [Day071 →](../Day071/README.md)
