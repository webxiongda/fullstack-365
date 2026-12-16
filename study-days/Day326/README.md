# Day 326 · 手写代码题

> 第 47 周 · 面试冲刺（二） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-11-11（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：15 分钟内手写并讲清 LRU、生产者消费者、线程安全单例、令牌桶四道大厂高频手写题

**为什么值得学**：手写题是一面的筛子，写不出来基本直接挂；面试官看的不只是能跑，还有边界、并发安全和你边写边讲的能力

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
- `node study-days/day.js 326`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 326 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 326 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 326 天：手写代码题」，阶段目标：15 分钟内手写并讲清 LRU、生产者消费者、线程安全单例、令牌桶四道大厂高频手写题。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. LRU 为什么用 HashMap + 双向链表？
2. DCL 单例为什么要 volatile？
3. wait 为什么要放在 while 里？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| DCL | 双重检查锁：锁外判一次空、锁内再判一次，只在第一次创建时加锁 |
| 指令重排 | CPU 和编译器为了快，会调换互不依赖的指令顺序 |

**先说结论**：手写题的评分顺序是 **正确 → 边界 → 并发安全 → 复杂度 → 好不好测**。动笔前先花 30 秒说思路和数据结构，面试官认可了再写。

| 题目 | 核心思路 | 必讲的点 | 常见追问 |
| --- | --- | --- | --- |
| LRU 缓存 | HashMap 找节点 O(1) + 双向链表调顺序 O(1)，头部最新、尾部最旧 | 哨兵头尾节点省去判空；get 也要把节点移到头部；满了先删尾再插入 | 线程安全怎么做（加锁或分段）；Java 里用 LinkedHashMap 怎么写 |
| 生产者消费者 | synchronized + wait / notifyAll 实现有界缓冲区 | 判断条件必须用 while：一是防虚假唤醒（没人通知也可能醒）；二是防被抢先，notifyAll 唤醒两个消费者，第一个取走唯一的元素，第二个醒来时队列又空了；用 notifyAll，避免只唤醒同类线程导致卡死 | 换成 ReentrantLock + 两个 Condition；直接用 BlockingQueue |
| 线程安全单例 | 双重检查锁 + volatile，或静态内部类 | new 分三步：分配内存 → 执行构造 → 把地址赋给引用；后两步没有依赖，可能被重排成先赋值再构造。volatile 禁止这种重排，否则别的线程在锁外判空看到非空，拿到半初始化对象 | 枚举单例为什么能防反射和序列化破坏 |
| 令牌桶限流 | 按时间差补令牌，上限为桶容量，有令牌才放行 | 时间从参数传入，方便测试；允许突发流量（桶满时一次放行容量个） | 和漏桶、滑动窗口的区别；分布式下用 Redis + Lua |

**LRU 追问：LinkedHashMap 版**（面试官常问"如果允许用 JDK 呢"）：

```
class LRU<K, V> extends LinkedHashMap<K, V> {
    private final int cap;
    LRU(int cap) { super(16, 0.75f, true); this.cap = cap; } // true = 按访问顺序
    @Override
    protected boolean removeEldestEntry(Map.Entry<K, V> e) { return size() > cap; }
}
```

**单例追问：静态内部类**：`private static class Holder { static final Config I = new Config(); }`，第一次调用 `Holder.I` 时才加载内部类，类加载本身是线程安全的，不用写锁。

**其他常考**：两个线程交替打印 1～100（wait / notify 或信号量）、手写阻塞队列、写一个会死锁的例子再修复、快排和归并；前端方向还有 Promise.all、防抖节流、深拷贝、发布订阅。

**边写边讲的节奏**：说数据结构 → 写骨架和方法签名 → 写主流程 → 主动说边界（容量为 0、key 已存在、并发）→ 用一个小例子走一遍。写完不说话等面试官看，是最常见的减分项。

**面试这样答：**（LRU）"我用 HashMap 加双向链表。HashMap 存 key 到节点，保证 O(1) 找到；链表头部放最近用的，尾部放最久没用的。get 命中后把节点移到头部；put 时 key 存在就更新并移到头部，不存在时如果满了先删尾节点和它在 Map 里的 key，再插到头部。头尾用哨兵节点，省掉判空。要线程安全的话，最简单是方法加锁，并发高时可以按 key 分段。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `HandWrite.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 326        # 打开这一天
node study-days/day.js 326 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java HandWrite.java
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `class Node` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.concurrent.*;
```

#### 第 2 段 · 原文件第 4～19 行

```java
// 大厂四道高频手写题：LRU、生产者消费者、线程安全单例、令牌桶限流
public class HandWrite {
    // ① LRU：HashMap 负责 O(1) 查找，双向链表负责 O(1) 调整顺序；头部最新，尾部最旧
    static class LRU {
        class Node { int k, v; Node prev, next; Node(int k, int v) { this.k = k; this.v = v; } }
        final int cap; final Map<Integer, Node> map = new HashMap<>();
        final Node head = new Node(0, 0), tail = new Node(0, 0); // 哨兵节点，省掉判空
        LRU(int cap) { this.cap = cap; head.next = tail; tail.prev = head; }
        void unlink(Node n) { n.prev.next = n.next; n.next.prev = n.prev; }
        void addFirst(Node n) { n.next = head.next; n.prev = head; head.next.prev = n; head.next = n; }
        int get(int k) { Node n = map.get(k); if (n == null) return -1; unlink(n); addFirst(n); return n.v; }
        void put(int k, int v) {
            Node n = map.get(k);
            if (n != null) { n.v = v; unlink(n); addFirst(n); return; }
            if (map.size() == cap) { Node old = tail.prev; unlink(old); map.remove(old.k); } // 淘汰最久没用的
            n = new Node(k, v); map.put(k, n); addFirst(n);
```

#### 第 3 段 · 原文件第 20～22 行

```java
        }
        public String toString() { StringBuilder sb = new StringBuilder(); for (Node n = head.next; n != tail; n = n.next) sb.append(n.k).append(' '); return sb.toString().trim(); }
    }
```

#### 第 4 段 · 原文件第 24～30 行

```java
    // ② 生产者消费者：wait / notifyAll 手写有界缓冲区，判断条件必须用 while 防虚假唤醒
    static class Buffer {
        final Deque<Integer> q = new ArrayDeque<>(); final int cap;
        Buffer(int cap) { this.cap = cap; }
        synchronized void put(int x) throws InterruptedException { while (q.size() == cap) wait(); q.addLast(x); notifyAll(); }
        synchronized int take() throws InterruptedException { while (q.isEmpty()) wait(); int x = q.removeFirst(); notifyAll(); return x; }
    }
```

#### 第 5 段 · 原文件第 32～40 行

```java
    // ③ 单例：双重检查锁，volatile 防止"先赋值引用、后执行构造"的指令重排
    static class Config {
        private static volatile Config instance;
        private Config() {}
        static Config get() {
            if (instance == null) { synchronized (Config.class) { if (instance == null) instance = new Config(); } }
            return instance;
        }
    }
```

#### 第 6 段 · 原文件第 42～50 行

```java
    // ④ 令牌桶：按时间差补令牌，有令牌才放行；时间从外部传入，方便测试
    static class TokenBucket {
        final long capacity, ratePerSec; double tokens; long lastMs;
        TokenBucket(long capacity, long ratePerSec, long nowMs) { this.capacity = capacity; this.ratePerSec = ratePerSec; this.tokens = capacity; this.lastMs = nowMs; }
        synchronized boolean tryAcquire(long nowMs) {
            tokens = Math.min(capacity, tokens + (nowMs - lastMs) * ratePerSec / 1000.0); lastMs = nowMs;
            if (tokens >= 1) { tokens -= 1; return true; } return false;
        }
    }
```

#### 第 7 段 · 原文件第 52～54 行

```java
    public static void main(String[] args) throws Exception {
        LRU lru = new LRU(2); lru.put(1, 1); lru.put(2, 2); lru.get(1); lru.put(3, 3);
        System.out.println("① LRU 链表（新→旧）：" + lru + "，get(2)=" + lru.get(2));
```

#### 第 8 段 · 原文件第 56～60 行

```java
        Buffer buf = new Buffer(2); int[] sum = {0};
        Thread producer = new Thread(() -> { try { for (int i = 1; i <= 100; i++) buf.put(i); } catch (InterruptedException ignored) {} });
        Thread consumer = new Thread(() -> { try { for (int i = 0; i < 100; i++) sum[0] += buf.take(); } catch (InterruptedException ignored) {} });
        producer.start(); consumer.start(); producer.join(); consumer.join();
        System.out.println("② 消费总和：" + sum[0] + "（1 加到 100 应为 5050）");
```

#### 第 9 段 · 原文件第 62～66 行

```java
        Set<Config> seen = ConcurrentHashMap.newKeySet(); CountDownLatch go = new CountDownLatch(1);
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < 50; i++) { Thread t = new Thread(() -> { try { go.await(); seen.add(Config.get()); } catch (InterruptedException ignored) {} }); ts.add(t); t.start(); }
        go.countDown(); for (Thread t : ts) t.join();
        System.out.println("③ 50 个线程拿到的实例个数：" + seen.size());
```

#### 第 10 段 · 原文件第 68～73 行

```java
        TokenBucket tb = new TokenBucket(3, 2, 0); StringBuilder sb = new StringBuilder();
        long[] times = {0, 0, 0, 0, 500, 1000, 1000, 1000}; // 前 4 个同时到，之后每 500ms 补 1 个
        for (long t : times) sb.append(tb.tryAcquire(t) ? "通过 " : "拒绝 ");
        System.out.println("④ 令牌桶（容量 3，每秒 2 个）：" + sb.toString().trim());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
① LRU 链表（新→旧）：3 1，get(2)=-1
② 消费总和：5050（1 加到 100 应为 5050）
③ 50 个线程拿到的实例个数：1
④ 令牌桶（容量 3，每秒 2 个）：通过 通过 通过 拒绝 通过 通过 拒绝 拒绝
```

## 自测题（先作答，再点开答案）

### 1. 先作答

LRU 容量 2：put(1) put(2) get(1) put(3)，被淘汰的是？

- A. 1
- B. 2
- C. 3

<details><summary>答案与解析</summary>

**正确答案：B**。get(1) 让 1 变成最近使用，put(3) 时淘汰最久没用的 2。

</details>

### 2. 先作答

生产者消费者里写成 if (q.isEmpty()) wait(); 会有什么问题？

- A. 没问题
- B. 虚假唤醒或被其他消费者抢先时，醒来后队列仍是空的，直接取会出错
- C. 编译不通过

<details><summary>答案与解析</summary>

**正确答案：B**。被唤醒不代表条件成立，必须用 while 重新检查。

</details>

### 3. 先作答

双重检查锁单例里，instance 不加 volatile 可能出现什么？

- A. 创建出两个实例
- B. 其他线程拿到还没执行完构造的半初始化对象
- C. 死锁

<details><summary>答案与解析</summary>

**正确答案：B**。new 可能被重排成"分配内存 → 赋值引用 → 执行构造"，第一次判空在锁外，会看到非空但未初始化的对象。

</details>

### 4. 先作答

令牌桶容量 3、每秒补 2 个，t=0 同时来 4 个请求，结果是？

- A. 4 个都通过
- B. 前 3 个通过，第 4 个拒绝
- C. 只通过 2 个

<details><summary>答案与解析</summary>

**正确答案：B**。桶初始是满的，允许 3 个突发请求；第 4 个没有令牌被拒，500ms 后才补回 1 个。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. LRU 为什么用 HashMap + 双向链表？</summary>

HashMap 保证 O(1) 找到节点，双向链表保证 O(1) 删除和移到头部；单向链表删节点要找前驱，做不到 O(1)。

</details>

<details><summary>2. DCL 单例为什么要 volatile？</summary>

防止 new 被重排成先赋值引用再执行构造，导致其他线程拿到半初始化对象。

</details>

<details><summary>3. wait 为什么要放在 while 里？</summary>

被唤醒不代表条件成立（虚假唤醒、被别的线程抢先），醒来要重新检查条件。

</details>

## 动手任务

关掉今天的代码，计时 15 分钟在空白文件里手写 LRU 和令牌桶，写完运行 `HandWrite.java` 的 main 做对照。然后改一道追问：把生产者消费者改成 ReentrantLock + notFull / notEmpty 两个 Condition，确认消费总和仍是 5050。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是腾讯的面试官，现在进入手写代码环节。请从 LRU、生产者消费者、线程安全单例、令牌桶里随机出一道，限时 15 分钟。我会先口述思路再贴代码。请检查：正确性、边界情况、并发安全、复杂度，并像真实面试一样追问一个变体（比如"要支持过期时间呢"）。只指出问题，不要直接给出完整代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 326 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day325](../Day325/README.md) ｜ [总目录](../INDEX.md) ｜ [Day327 →](../Day327/README.md)
