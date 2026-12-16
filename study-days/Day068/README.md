# Day 068 · CompletableFuture 聚合查询

> 第 10 周 · 并发基础与线程池 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-26（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 CompletableFuture 做并行、串联、合并、批量等待、异常兜底和超时降级

**为什么值得学**：聚合接口（详情页同时查用户、订单、推荐）是后端最常见的提速手段；CompletableFuture 和前端 Promise 几乎一一对应，是你的优势区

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
- `node study-days/day.js 68`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 68 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 68 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 68 天：CompletableFuture 聚合查询」，阶段目标：会用 CompletableFuture 做并行、串联、合并、批量等待、异常兜底和超时降级。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. thenApply、thenCompose、thenCombine 的区别？
2. CompletableFuture 的三个常见坑？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**结论**：CompletableFuture 就是 Java 版的 Promise。会 Promise 链，你已经会了 80%；剩下 20% 是 Java 特有的坑：**线程池要自己传**、**异常会被包一层**、**超时不会取消原任务**。

| Promise 写法 | CompletableFuture | 说明 |
| --- | --- | --- |
| `new Promise / async 函数` | `supplyAsync(() -> v, pool)` | 有返回值；没返回值用 runAsync |
| `.then(x => y)` | `thenApply` | 同步转换结果 |
| `.then(x => fetch(...))` | `thenCompose` | 下一步返回的也是异步结果，拍平 |
| `.then(x => console.log(x))` | `thenAccept / thenRun` | 只消费不返回 |
| `Promise.all([a, b])` 取两个 | `a.thenCombine(b, (x, y) -> ...)` | 两个都完成后合并 |
| `Promise.all(list)` | `allOf(...)` | 返回 Void，结果要逐个 join |
| `Promise.race / any` | `anyOf(...)` | 任意一个完成 |
| `.catch` | `exceptionally` | 出错时给降级值 |
| `.finally` | `whenComplete` / `handle` | handle 能同时拿结果和异常并改写结果 |
| `await` | `join()` / `get()` | 阻塞当前线程等结果 |

#### 核心讲解

**Java 特有的 5 个坑**：

- **默认线程池**：不传 executor 时用 `ForkJoinPool.commonPool()`，线程数是 CPU 核数减 1，全 JVM 共享（并行流也用它）。IO 任务把它堵住，别的地方也跟着慢。**IO 任务一律传自定义线程池**。
- **Async 后缀**：`thenApply` 在"完成上一步的线程"或"调用 thenApply 的线程"里执行；`thenApplyAsync` 会再提交到线程池。耗时的回调用 Async 版本并传线程池。
- **异常包装**：异步任务里抛的异常会被包成 `CompletionException`，所以代码里用 `ex.getCause()` 拿原始异常。规则是：异常在 supplyAsync、thenApply 这类阶段**里面抛出**，或者从上游阶段**传下来**，exceptionally 拿到的都是 CompletionException；只有对一个被 `completeExceptionally(ex)` 直接标记失败的 future 调 exceptionally，拿到的才是原始 ex。稳妥写法：`Throwable cause = ex instanceof CompletionException ? ex.getCause() : ex;``join()` 抛非受检的 CompletionException，`get()` 抛受检的 ExecutionException。
- **超时**：Java 9 起有 `orTimeout`（到点抛 TimeoutException）和 `completeOnTimeout`（到点给默认值）。它们只是让这个 Future 提前结束，**原来的任务还在跑**，下游调用本身也要配超时。
- **allOf 的一个失败**：任何一个失败，allOf 也以异常结束；要"部分成功也返回"，就给每个子任务先加 exceptionally 兜底，再 allOf。

**聚合接口的标准写法**：

```
var user   = supplyAsync(() -> userApi.get(id), io).completeOnTimeout(User.EMPTY, 200, MILLISECONDS);
var orders = supplyAsync(() -> orderApi.list(id), io).exceptionally(ex -> List.of());
var recs   = supplyAsync(() -> recApi.top(id), io).completeOnTimeout(List.of(), 150, MILLISECONDS);
allOf(user, orders, recs).join();
return new DetailVO(user.join(), orders.join(), recs.join());   // 耗时 ≈ 最慢的那个，而不是三者之和
```

**面试这样答：**CompletableFuture 用来编排异步任务，supplyAsync 发起，thenApply 转换结果，thenCompose 串联有依赖的异步调用，thenCombine 合并两个独立结果，allOf 和 anyOf 处理一批任务，exceptionally 和 handle 做异常兜底，Java 9 之后用 orTimeout 和 completeOnTimeout 做超时降级。我在聚合接口里把互不依赖的下游调用并行化，耗时从三者之和降到最慢的一个。要注意三点：一定传自定义线程池，不用公共的 ForkJoinPool；异常会被包成 CompletionException，要取 getCause；超时只结束 Future，不会取消原任务，下游也要设超时。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `CfDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 68        # 打开这一天
node study-days/day.js 68 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java CfDemo.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.concurrent.*;
```

#### 第 2 段 · 原文件第 4～9 行

```java
// CompletableFuture 编排：并行查询 → 合并 → 串联 → 批量等待 → 异常兜底 → 超时降级
public class CfDemo {
    static String sleepThen(String v, long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { throw new RuntimeException(e); }
        return v;
    }
```

#### 第 3 段 · 原文件第 11～13 行

```java
    public static void main(String[] args) {
        // 一定要传自定义线程池，默认的 ForkJoinPool.commonPool 是全局共享的
        ExecutorService io = Executors.newFixedThreadPool(4);
```

#### 第 4 段 · 原文件第 15～20 行

```java
        // 1. 两个互不依赖的查询并行跑，都完成后合并（类似 Promise.all 取两个结果）
        CompletableFuture<String> user = CompletableFuture.supplyAsync(() -> sleepThen("Bear", 50), io);
        CompletableFuture<Integer> orders = CompletableFuture.supplyAsync(() -> sleepThen("3", 30), io)
                .thenApply(Integer::parseInt);                       // 类似 .then(x => parseInt(x))
        String profile = user.thenCombine(orders, (u, o) -> u + " 有 " + o + " 个订单").join();
        System.out.println("thenCombine: " + profile);
```

#### 第 5 段 · 原文件第 22～26 行

```java
        // 2. 有依赖的串联：先查 userId，再用 userId 查积分（类似 then 里返回 Promise）
        int points = CompletableFuture.supplyAsync(() -> 1001L, io)
                .thenCompose(id -> CompletableFuture.supplyAsync(() -> id == 1001L ? 520 : 0, io))
                .join();
        System.out.println("thenCompose: 积分 " + points);
```

#### 第 6 段 · 原文件第 28～35 行

```java
        // 3. 批量：allOf 等全部完成，再按提交顺序收集结果（顺序稳定）
        List<CompletableFuture<String>> chunks = new ArrayList<>();
        for (int i = 1; i <= 5; i++) {
            int idx = i;
            chunks.add(CompletableFuture.supplyAsync(() -> sleepThen("片段" + idx, 60 - idx * 10L), io));
        }
        CompletableFuture.allOf(chunks.toArray(new CompletableFuture[0])).join();
        System.out.println("allOf: " + chunks.stream().map(CompletableFuture::join).toList());
```

#### 第 7 段 · 原文件第 37～44 行

```java
        // 4. 异常兜底：exceptionally 相当于 .catch，返回降级值
        String rec = CompletableFuture.supplyAsync(() -> {
                    if (true) throw new IllegalStateException("推荐服务挂了");
                    return "推荐列表";
                }, io)
                .exceptionally(ex -> "默认推荐（原因: " + ex.getCause().getMessage() + "）")
                .join();
        System.out.println("exceptionally: " + rec);
```

#### 第 8 段 · 原文件第 46～54 行

```java
        // 5. 超时：一个永远不完成的调用，orTimeout 到点抛 TimeoutException；completeOnTimeout 直接给默认值
        CompletableFuture<String> hang = new CompletableFuture<>();
        try {
            hang.orTimeout(50, TimeUnit.MILLISECONDS).join();
        } catch (CompletionException e) {
            System.out.println("orTimeout: " + e.getCause().getClass().getSimpleName());
        }
        String v = new CompletableFuture<String>().completeOnTimeout("缓存兜底值", 50, TimeUnit.MILLISECONDS).join();
        System.out.println("completeOnTimeout: " + v);
```

#### 第 9 段 · 原文件第 56～63 行

```java
        // 6. handle 同时拿到结果和异常，适合统一记录日志
        String h = CompletableFuture.supplyAsync(() -> 10 / 0, io)
                .handle((r, ex) -> ex == null ? "结果 " + r : "失败: " + ex.getCause().getClass().getSimpleName())
                .join();
        System.out.println("handle: " + h);
        io.shutdown();
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
thenCombine: Bear 有 3 个订单
thenCompose: 积分 520
allOf: [片段1, 片段2, 片段3, 片段4, 片段5]
exceptionally: 默认推荐（原因: 推荐服务挂了）
orTimeout: TimeoutException
completeOnTimeout: 缓存兜底值
handle: 失败: ArithmeticException
```

## 自测题（先作答，再点开答案）

### 1. 先作答

先查 userId，再用 userId 异步查积分，第二步本身返回 CompletableFuture，用哪个方法？

- A. thenApply
- B. thenCompose
- C. thenCombine

<details><summary>答案与解析</summary>

**正确答案：B**。thenApply 会得到 CompletableFuture&lt;CompletableFuture&lt;T&gt;&gt; 嵌套；thenCompose 负责拍平，类似 then 里 return 一个 Promise。

</details>

### 2. 看代码，猜输出

```python
CompletableFuture.supplyAsync(() -> 1 / 0)
  .exceptionally(ex -> ex.getClass().getSimpleName())
  .join();
// 返回值的类型名是？（假设泛型兼容）
```

- A. ArithmeticException
- B. CompletionException

<details><summary>答案与解析</summary>

**正确答案：B**。异步阶段抛出的异常会被包成 CompletionException 传给 exceptionally，原始异常要用 ex.getCause()。

</details>

### 3. 先作答

supplyAsync(task) 不传线程池时用的是？

- A. 每次新建一个线程
- B. ForkJoinPool.commonPool()，全 JVM 共享
- C. Tomcat 的请求线程池

<details><summary>答案与解析</summary>

**正确答案：B**。commonPool 并行度是核数减 1，IO 任务会把它堵住，所以要传自定义线程池。

</details>

### 4. 先作答

future.orTimeout(1, SECONDS) 超时后，原来正在执行的下游调用会？

- A. 被自动中断取消
- B. 继续执行，只是这个 Future 以 TimeoutException 结束

<details><summary>答案与解析</summary>

**正确答案：B**。orTimeout 只影响 Future 的结果，不会中断执行任务的线程。下游 HTTP 调用本身要配超时。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. thenApply、thenCompose、thenCombine 的区别？</summary>

thenApply 同步转换结果；thenCompose 串联返回 Future 的下一步并拍平；thenCombine 合并两个独立 Future 的结果。

</details>

<details><summary>2. CompletableFuture 的三个常见坑？</summary>

默认用共享的 commonPool，要传自定义线程池；异常被包成 CompletionException；orTimeout 不会取消原任务。

</details>

## 动手任务

写 `Detail.java`：模拟详情页聚合接口，三个下游分别 sleep 80ms、50ms、300ms 返回"用户""订单""推荐"。要求：推荐超过 100ms 用 `completeOnTimeout` 降级为"默认推荐"，订单服务抛异常时用 `exceptionally` 返回"订单暂不可用"。最后打印三个结果拼成的一行（不要打印耗时数字，打印"总耗时小于 200ms: true"这样的布尔结论）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是 React 前端，很熟悉 Promise 和 async/await。请你给我 3 段用 Promise 写的前端代码（Promise.all、链式 then、catch 降级、超时 race），让我翻译成 Java CompletableFuture。一次一段，我写完你只指出错误和不地道的地方，不要直接给出翻译。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 68 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day067](../Day067/README.md) ｜ [总目录](../INDEX.md) ｜ [Day069 →](../Day069/README.md)
