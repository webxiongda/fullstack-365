# Day 073 · Sentinel 限流、熔断与降级

> 第 11 周 · 微服务协作、MQ 与幂等 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-03-03（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能分清限流、熔断、降级，手写滑动窗口限流和熔断器的三态状态机

**为什么值得学**：大模型这种慢且贵的依赖最容易拖垮系统；"熔断器有哪几个状态、怎么切换"和"限流算法对比"是必考题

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
- `node study-days/day.js 73`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 73 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 73 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 73 天：Sentinel 限流、熔断与降级」，阶段目标：能分清限流、熔断、降级，手写滑动窗口限流和熔断器的三态状态机。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 限流、熔断、降级的区别？
2. 熔断器的三个状态怎么切换？
3. 常见限流算法？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| QPS | 每秒请求数；见第 208 天 |
| LeapArray | Sentinel 内部的环形数组，每格是一个时间小窗口，用来做滑动窗口统计 |
| BlockException | Sentinel 限流或熔断拦下请求时抛出的异常，降级方法会收到它 |

**结论**：三个词各管一件事。**限流**在入口保护自己，请求太多就拒绝；**熔断**在出口保护自己，下游一直出错就暂时别调了；**降级**是被限流或熔断后返回什么，比如缓存、默认值、备用服务。

| 限流算法 | 做法 | 特点 |
| --- | --- | --- |
| 固定窗口 | 每秒一个计数器，到点清零 | 简单；窗口交界处可能瞬间放过 2 倍流量 |
| **滑动窗口** | 1 秒拆成多个小格，统计最近 1 秒所有小格之和 | 平滑，Sentinel 的 LeapArray 就是这个 |
| 漏桶 | 请求进桶，按固定速率流出 | 输出绝对平稳，不允许突发 |
| 令牌桶 | 按速率往桶里放令牌，拿到令牌才能过 | 允许一定突发（Guava RateLimiter） |

**示例代码的限流部分**：QPS 上限 5，1 秒拆成 4 个 250ms 的小格。0～600ms 放过 5 个，900ms 时最近 1 秒内已经有 5 个，被拒绝；到 1000ms 时，0ms 那一格已经滑出窗口，又能放行了。

**熔断器状态机**：

- **关闭 CLOSED**：正常调用，同时统计错误率。请求数达到最小值（示例是 5 个）且错误率**严格大于**阈值 50% 就切到打开，正好 50% 不打开（和 Sentinel 的规则一致，示例代码也用 >）。
- **打开 OPEN**：不调下游，直接走降级。等待熔断时长（示例 5 秒）。
- **半开 HALF_OPEN**：放一个探测请求过去。成功就回到关闭，失败就再次打开，重新计时。

示例中 t=400ms 时 5 个请求错了 4 个，熔断打开；t=5400 第一次探测失败，重新打开；t=10400 下游恢复，探测成功回到关闭。设置"最小请求数"是为了避免只来 1 个请求、错了 1 个就被判定为 100% 错误率。

Sentinel 支持三种熔断策略：**慢调用比例**（大模型最常用，超过 3 秒算慢）、**异常比例**、**异常数**。

```
@SentinelResource(value = "askModel", blockHandler = "onBlock", fallback = "onError")
public String ask(String q) { return modelClient.chat(q); }

// 被限流或熔断时调用（参数多一个 BlockException）
public String onBlock(String q, BlockException e) { return "当前提问人数过多，请稍后再试"; }
// 业务方法抛异常时调用
public String onError(String q, Throwable t) { return cache.getOrDefault(q, "AI 服务繁忙"); }
```

```
DegradeRule rule = new DegradeRule("askModel")
    .setGrade(CircuitBreakerStrategy.ERROR_RATIO.getType())
    .setCount(0.5)            // 错误率阈值 50%，超过才熔断
    .setMinRequestAmount(5)   // 至少 5 个请求才判断
    .setStatIntervalMs(1000)  // 统计窗口 1 秒
    .setTimeWindow(5);        // 熔断 5 秒
DegradeRuleManager.loadRules(List.of(rule));
```

|  | Sentinel | Resilience4j | Hystrix |
| --- | --- | --- | --- |
| 状态 | 阿里开源，国内主流 | Spring Cloud 官方推荐 | 已停更 |
| 特点 | 控制台、热点参数限流、集群限流 | 轻量、函数式组合 | 线程池隔离 |

**常见坑**：Sentinel 规则默认存在内存里，重启就没了，要持久化到 Nacos；`blockHandler` 只处理限流和熔断，业务异常要配 `fallback`；按用户限流用热点参数规则，否则一个用户刷接口会把所有人的额度用光。

**和前端的对比**：限流像节流 throttle；熔断像前端请求连续失败后停止自动重试、显示"服务异常"，过一会儿再试一次。

**面试这样答：**"限流保护自己不被打爆，熔断防止下游故障拖垮自己，降级决定出问题时返回什么。限流我用滑动窗口或令牌桶，Sentinel 内部用 LeapArray 把一秒拆成多个小格。熔断器有三个状态：关闭时统计错误率或慢调用比例，达到最小请求数且超过阈值就打开；打开期间直接降级，过了熔断时长进入半开，放一个探测请求，成功关闭、失败重新打开。我们调大模型用慢调用比例熔断，降级到备用模型或缓存答案，规则持久化在 Nacos。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MiniSentinel.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 73        # 打开这一天
node study-days/day.js 73 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MiniSentinel.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～18 行

```java
// 迷你 Sentinel：滑动窗口限流（1 秒拆成 4 个 250ms 小格）+ 熔断器状态机（关闭 → 打开 → 半开）
public class MiniSentinel {
    // 滑动窗口：每个小格记录所属时间段的起点和计数，过期的小格复用前清零（Sentinel 的 LeapArray）
    static class SlidingWindow {
        final int buckets = 4, span = 250; final long[] start = new long[4]; final int[] count = new int[4];
        int sum(long now) {
            int s = 0;
            for (int i = 0; i < buckets; i++) if (now - start[i] < buckets * span) s += count[i];
            return s;
        }
        boolean tryPass(long now, int limit) {
            int idx = (int) (now / span % buckets); long bs = now - now % span;
            if (start[idx] != bs) { start[idx] = bs; count[idx] = 0; } // 旧格子过期，清零复用
            if (sum(now) >= limit) return false;
            count[idx]++;
            return true;
```

#### 第 3 段 · 原文件第 19～20 行

```java
        }
    }
```

#### 第 4 段 · 原文件第 22～37 行

```java
    enum State { CLOSED, OPEN, HALF_OPEN }
    // 熔断器：统计最近调用的错误率，超过阈值就打开；打开一段时间后放一个探测请求
    static class Breaker {
        State state = State.CLOSED; long openedAt; int total, errors;
        final int minCalls = 5; final double ratio = 0.5; final long waitMs = 5000;
        boolean allow(long now) {
            if (state == State.OPEN && now - openedAt >= waitMs) state = State.HALF_OPEN; // 冷却结束，放行一个探测请求
            return state != State.OPEN;
        }
        void record(long now, boolean ok) {
            if (state == State.HALF_OPEN) { // 探测成功就恢复，失败就继续熔断
                if (ok) { state = State.CLOSED; total = errors = 0; } else { state = State.OPEN; openedAt = now; }
                return;
            }
            total++; if (!ok) errors++;
            if (total >= minCalls && (double) errors / total > ratio) { state = State.OPEN; openedAt = now; } // 错误率严格大于 50% 才打开，和 Sentinel 一致
```

#### 第 5 段 · 原文件第 38～39 行

```java
        }
    }
```

#### 第 6 段 · 原文件第 41～46 行

```java
    public static void main(String[] args) {
        SlidingWindow w = new SlidingWindow();
        int[] times = {0, 100, 200, 300, 600, 900, 1000, 1100, 1300};
        StringBuilder sb = new StringBuilder("限流 QPS=5：");
        for (int t : times) sb.append(t).append("ms").append(w.tryPass(t, 5) ? "✓ " : "✗ ");
        System.out.println(sb.toString().trim());
```

#### 第 7 段 · 原文件第 48～58 行

```java
        Breaker b = new Breaker();
        // 下游大模型服务：100ms～9000ms 之间一直超时，之后恢复
        for (long now : new long[]{0, 100, 200, 300, 400, 500, 3000, 5400, 8000, 10400, 10500}) {
            if (!b.allow(now)) { System.out.println("t=" + now + " 熔断中 → 降级：返回缓存答案"); continue; }
            State before = b.state;
            boolean ok = now < 100 || now >= 9000;
            b.record(now, ok);
            System.out.println("t=" + now + " [" + before + "] 调用" + (ok ? "成功" : "超时") + " → " + b.state);
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
限流 QPS=5：0ms✓ 100ms✓ 200ms✓ 300ms✓ 600ms✓ 900ms✗ 1000ms✓ 1100ms✓ 1300ms✓
t=0 [CLOSED] 调用成功 → CLOSED
t=100 [CLOSED] 调用超时 → CLOSED
t=200 [CLOSED] 调用超时 → CLOSED
t=300 [CLOSED] 调用超时 → CLOSED
t=400 [CLOSED] 调用超时 → OPEN
t=500 熔断中 → 降级：返回缓存答案
t=3000 熔断中 → 降级：返回缓存答案
t=5400 [HALF_OPEN] 调用超时 → OPEN
t=8000 熔断中 → 降级：返回缓存答案
t=10400 [HALF_OPEN] 调用成功 → CLOSED
t=10500 [CLOSED] 调用成功 → CLOSED
```

## 自测题（先作答，再点开答案）

### 1. 先作答

固定窗口限流每秒 100 个，0.9 秒来了 100 个，1.1 秒又来了 100 个，会怎样？

- A. 只放过 100 个
- B. 0.2 秒内放过了 200 个，这是固定窗口的临界问题
- C. 全部拒绝

<details><summary>答案与解析</summary>

**正确答案：B**。两个请求批次落在不同窗口里，都通过了。滑动窗口能解决。

</details>

### 2. 先作答

熔断器处于 OPEN 状态，熔断时长到了以后会进入？

- A. CLOSED
- B. HALF_OPEN，放探测请求
- C. 一直 OPEN

<details><summary>答案与解析</summary>

**正确答案：B**。半开状态下探测成功才关闭，失败重新打开。

</details>

### 3. 先作答

为什么熔断规则要设置"最小请求数"？

- A. 提高性能
- B. 避免请求太少时误判，比如只有 1 个请求失败就算 100% 错误率
- C. Sentinel 必须配置

<details><summary>答案与解析</summary>

**正确答案：B**。样本太少统计不可靠。示例中至少 5 个请求才判断。

</details>

### 4. 先作答

@SentinelResource 中 blockHandler 和 fallback 的区别？

- A. 没有区别
- B. blockHandler 处理限流 / 熔断抛出的 BlockException，fallback 处理业务异常
- C. fallback 只处理限流

<details><summary>答案与解析</summary>

**正确答案：B**。两者分开配，限流时提示"稍后再试"，业务异常时返回缓存答案。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 限流、熔断、降级的区别？</summary>

限流在入口拒绝过多请求保护自己；熔断在出口停止调用故障的下游；降级是被限流或熔断后返回缓存、默认值或备用服务。

</details>

<details><summary>2. 熔断器的三个状态怎么切换？</summary>

CLOSED 统计错误率，超过阈值（且达到最小请求数）→ OPEN；熔断时长到 → HALF_OPEN 放探测；成功 → CLOSED，失败 → OPEN。

</details>

<details><summary>3. 常见限流算法？</summary>

固定窗口（临界突刺）、滑动窗口（Sentinel）、漏桶（匀速）、令牌桶（允许突发，Guava RateLimiter）。

</details>

## 动手任务

给 `MiniSentinel` 加一个令牌桶 `TokenBucket(capacity=5, ratePerSec=2)`：用逻辑时间按速率补令牌。用同样的请求时间点 `0,100,200,300,600,900,1000,1100,1300` 跑一遍，和滑动窗口的结果对比，写一句话说明两者对突发流量的处理有什么不同。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Sentinel 限流熔断。请你出一道场景题："AI 问答接口依赖外部大模型，平时 P99 是 2 秒，某天大模型变慢到 30 秒"，让我说出限流、超时、熔断、降级分别怎么配，阈值怎么定。我答完后你追问半开状态和规则持久化，不要先给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 73 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day072](../Day072/README.md) ｜ [总目录](../INDEX.md) ｜ [Day074 →](../Day074/README.md)
