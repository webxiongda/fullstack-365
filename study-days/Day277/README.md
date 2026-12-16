# Day 277 · 高可用：超时、重试、隔离

> 第 40 周 · 高并发实战（140 万用户） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-09-23（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能解释服务雪崩是怎么发生的，并用超时、重试（指数退避）、隔离舱三件套阻止它扩散

**为什么值得学**："下游服务变慢，你的服务怎么不被拖垮"是高可用面试的核心题；线上大部分事故都和没设超时、乱重试有关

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
- `node study-days/day.js 277`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 277 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 277 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 277 天：高可用：超时、重试、隔离」，阶段目标：能解释服务雪崩是怎么发生的，并用超时、重试（指数退避）、隔离舱三件套阻止它扩散。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 服务雪崩怎么发生的？
2. 重试要注意什么？
3. 线程池隔离和信号量隔离的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| P99 | 耗时从小到大排第 99% 位置的值，最慢 1% 的体验；第 278 天细讲 |
| 虚拟线程 | JDK 21 的轻量线程，可开上万个；第 239 天细讲 |
| Semaphore | 信号量，限制同时进入的数量，像只有 N 个号的取号机 |
| CompletableFuture | Java 的异步结果，类似 Promise；见第 76 天 |

**结论**：雪崩不是因为下游挂了，而是因为**下游变慢，上游一直等**。线程全卡在等待上，线程池满了，上游也不能服务了，再传给它的上游。三件套的分工是：**超时**让你不要一直等，**重试**处理偶发失败，**隔离舱**让一个下游的问题只影响自己那一块。

**① 超时**：每一次远程调用（HTTP、RPC、数据库、Redis）都必须有超时，包括连接超时和读超时。

- 取值参考下游的 P99，比如 P99 是 80ms，超时设 150～200ms。设成 10 秒等于没设。
- **超时预算**：入口接口总共 1 秒，调用链上每一跳的超时加起来不能超过它，越往下越短。

**② 重试**：用好了提高成功率，用错了就是自己 DDoS 自己。口径和第 72 天一致："重试 N 次"不含第一次调用，最多调用 N+1 次。

- 只重试**幂等**操作和**可恢复**的错误（超时、连接失败、503、429）；4xx 参数错误重试多少次都没用。
- **指数退避 + 随机抖动**：等 100、200、400ms……再加随机值，避免所有客户端同一时刻一起重试。
- **重试放大**：调用链 A → B → C → D 有 3 跳，每一跳都"重试 2 次"（最多调用 3 次），D 彻底挂了时，A 的 1 个请求会让 D 收到 3×3×3 = 27 次调用。原则是**只在一层重试**，并设重试预算（重试请求不超过总量的 10%）。

**③ 隔离舱（Bulkhead）**：名字来自船舱隔板，一个舱进水船不沉。

|  | 线程池隔离 | 信号量隔离 |
| --- | --- | --- |
| 做法 | 每个下游一个独立线程池 | 每个下游一个计数器，限制同时调用数 |
| 能否超时中断 | 能，调用线程不被卡住 | 不能，靠下游自己的超时 |
| 开销 | 线程切换、线程数多 | 几乎为零 |
| 适合 | 慢、不可靠的外部调用 | 本地或快速调用；虚拟线程下首选 |

三件套再加上**熔断**（失败率超过阈值直接快速失败，过一会儿放少量请求试探）和**降级**（返回缓存、默认值），就是完整的容错方案。Spring Cloud 里常用 Resilience4j：

```
@CircuitBreaker(name = "recommend", fallbackMethod = "defaultList")
@Bulkhead(name = "recommend", type = Bulkhead.Type.SEMAPHORE)
@Retry(name = "recommend")
public List<Item> recommend(long userId) { return client.recommend(userId); }

# application.yml
resilience4j:
  retry.instances.recommend:
    max-attempts: 3
    wait-duration: 100ms
    enable-exponential-backoff: true
    enable-randomized-wait: true
  bulkhead.instances.recommend.max-concurrent-calls: 20
  timelimiter.instances.recommend.timeout-duration: 200ms
```

**示例代码**：下游要 500ms，我们只等 100ms 然后降级；一个不稳定的查询前两次失败，按 100ms、200ms 退避后第 3 次成功；推荐服务的信号量上限 2，5 个请求同时到达，放行 2 个，立刻拒绝 3 个。

**和前端的对比**：超时就是 `AbortController` + `setTimeout`；重试就是 axios-retry 的指数退避；隔离舱像 p-limit 这类"并发请求池"，限制同一个接口最多同时发几个。

**面试这样答：**"雪崩的根因是下游变慢、上游线程一直等待，最终资源耗尽层层传导。我会做三件事：所有远程调用都设超时，参考下游 P99 并按调用链做超时预算；重试只针对幂等操作和可恢复错误，用指数退避加随机抖动，并且只在一层重试，避免流量逐层放大；用隔离舱按下游拆分资源，慢的外部调用用线程池隔离，快的用信号量隔离。再配合熔断和降级，下游故障时快速失败并返回兜底数据。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Resilience.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 277        # 打开这一天
node study-days/day.js 277 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Resilience.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
```

#### 第 2 段 · 原文件第 5～15 行

```java
// 高可用三件套：超时（不无限等）+ 重试（指数退避）+ 隔离舱（信号量限制并发）
public class Resilience {
    // ① 超时：下游要 500ms，我们只等 100ms，超时就降级
    static String callWithTimeout() {
        return CompletableFuture.supplyAsync(() -> {
                    try { Thread.sleep(500); } catch (InterruptedException e) { }
                    return "推荐结果";
                })
                .completeOnTimeout("默认推荐（降级）", 100, TimeUnit.MILLISECONDS)
                .join();
    }
```

#### 第 3 段 · 原文件第 17～32 行

```java
    // ② 重试：只重试幂等的读请求；退避时间 base * 2^(n-1)，封顶 cap
    static final AtomicInteger calls = new AtomicInteger();
    static String flakyQuery() {
        if (calls.incrementAndGet() < 3) throw new RuntimeException("连接被重置");
        return "查询成功";
    }
    static String retry(int maxAttempts, long base, long cap) {
        for (int i = 1; ; i++) {
            try { return flakyQuery() + "（第 " + i + " 次）"; }
            catch (RuntimeException e) {
                if (i == maxAttempts) return "放弃：" + e.getMessage();
                long backoff = Math.min(cap, base << (i - 1));  // 线上还要加随机抖动，防止重试风暴
                System.out.println("  第 " + i + " 次失败：" + e.getMessage() + "，等 " + backoff + "ms 后重试");
                try { Thread.sleep(backoff / 10); } catch (InterruptedException ie) { } // 演示时缩短 10 倍
            }
        }
```

#### 第 4 段 · 原文件第 33 行

```java
    }
```

#### 第 5 段 · 原文件第 35～36 行

```java
    // ③ 隔离舱：推荐服务最多占 2 个并发，满了直接拒绝，不拖垮下单链路
    static final Semaphore recommendSlots = new Semaphore(2);
```

#### 第 6 段 · 原文件第 38～41 行

```java
    public static void main(String[] args) throws Exception {
        System.out.println("超时控制：" + callWithTimeout());
        System.out.println("重试：");
        System.out.println("  结果：" + retry(4, 100, 1000));
```

#### 第 7 段 · 原文件第 43～58 行

```java
        int n = 5;
        CountDownLatch tried = new CountDownLatch(n), release = new CountDownLatch(1);
        AtomicInteger accepted = new AtomicInteger(), rejected = new AtomicInteger();
        List<Thread> ts = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            ts.add(Thread.ofVirtual().start(() -> {
                if (recommendSlots.tryAcquire()) {        // 抢不到不排队，立刻失败
                    accepted.incrementAndGet();
                    tried.countDown();
                    try { release.await(); } catch (InterruptedException e) { }
                    recommendSlots.release();
                } else { rejected.incrementAndGet(); tried.countDown(); }
            }));
        }
        tried.await();       // 等 5 个请求都尝试过
        release.countDown(); // 正在处理的 2 个请求完成
```

#### 第 8 段 · 原文件第 59～63 行

```java
        for (Thread t : ts) t.join();
        System.out.println("隔离舱（上限 2）：放行 " + accepted.get() + "，拒绝 " + rejected.get());
        System.out.println("请求结束后空闲名额：" + recommendSlots.availablePermits());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
超时控制：默认推荐（降级）
重试：
  第 1 次失败：连接被重置，等 100ms 后重试
  第 2 次失败：连接被重置，等 200ms 后重试
  结果：查询成功（第 3 次）
隔离舱（上限 2）：放行 2，拒绝 3
请求结束后空闲名额：2
```

## 自测题（先作答，再点开答案）

### 1. 先作答

调用链 A → B → C，每一层都配置"失败重试 2 次"（最多调用 3 次）。C 彻底挂了，A 的 1 个请求会让 C 收到多少次调用？

- A. 3 次
- B. 6 次
- C. 9 次

<details><summary>答案与解析</summary>

**正确答案：C**。B 每次被调都会调 C 3 次，A 又会调 B 3 次，3 × 3 = 9。层数越多放大越严重，所以只在一层重试。

</details>

### 2. 先作答

以下哪个错误不应该重试？

- A. 连接超时
- B. HTTP 503
- C. HTTP 400 参数错误

<details><summary>答案与解析</summary>

**正确答案：C**。400 是请求本身有问题，重试多少次结果都一样。只重试超时、连接失败、503、429 这类可能自己恢复的错误。

</details>

### 3. 先作答

Semaphore(2)，5 个请求同时 tryAcquire()（不等待），且前两个还没 release。结果？

- A. 5 个都成功
- B. 2 个成功，3 个立刻失败
- C. 2 个成功，3 个排队等待

<details><summary>答案与解析</summary>

**正确答案：B**。tryAcquire() 不阻塞，拿不到许可立即返回 false。这就是信号量隔离：满了直接拒绝，不让请求堆积。

</details>

### 4. 先作答

为什么指数退避还要加"随机抖动"？

- A. 让日志更好看
- B. 避免大量客户端在同一时刻一起重试，形成新的流量尖峰
- C. 减少重试次数

<details><summary>答案与解析</summary>

**正确答案：B**。下游恢复的那一刻，如果所有客户端都在第 200ms 整点重试，会再次把它打挂。抖动把重试时间打散。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 服务雪崩怎么发生的？</summary>

下游变慢，上游线程一直等待，线程池耗尽后上游也不可用，故障沿调用链向上传导。

</details>

<details><summary>2. 重试要注意什么？</summary>

只重试幂等操作和可恢复错误；指数退避加随机抖动；只在一层重试，设重试预算，防止流量逐层放大。

</details>

<details><summary>3. 线程池隔离和信号量隔离的区别？</summary>

线程池隔离每个下游独立线程池，能超时中断但开销大；信号量隔离只限制并发数，开销小但不能中断，适合快速调用。

</details>

## 动手任务

给示例代码加一个最简熔断器 `CircuitBreaker`：连续失败 3 次进入 OPEN 状态，OPEN 时直接返回降级结果不调下游；调用 5 次后进入 HALF_OPEN 放 1 个请求试探，成功就回到 CLOSED。用一个固定的成功 / 失败序列驱动，打印每次调用时熔断器的状态。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学高可用的超时、重试、隔离舱和熔断。请你描述一个线上故障场景（例如"推荐服务 P99 从 50ms 涨到 3s，下单接口也开始超时"），让我一步步分析原因并给出改造方案。每次只追问一个点，指出我方案里的漏洞，不要直接给完整答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 277 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day276](../Day276/README.md) ｜ [总目录](../INDEX.md) ｜ [Day278 →](../Day278/README.md)
