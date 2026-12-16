# Day 122 · 并行工具调用与错误回传

> 第 18 周 · 结构化输出与工具调用 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-21（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 CompletableFuture 并行执行多个工具，单个工具超时/失败不影响其他结果，并合并成结构化返回

**为什么值得学**：C 端聚合接口和 Agent 工具调用都怕串行等待；大厂面试必问 ComtableFuture、线程池和超时降级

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
- `node study-days/day.js 122`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 122 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 122 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 122 天：并行工具调用与错误回传」，阶段目标：用 CompletableFuture 并行执行多个工具，单个工具超时/失败不影响其他结果，并合并成结构化返回。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 并行工具调用用什么 API，注意什么？
2. 为什么线程池要按下游隔离？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 并行工具调用 | 模型一轮返回多个 tool_call，Java 并行执行 |
| CompletableFuture | Java 异步编排，可组合多个异步任务 |
| 线程池隔离 | 不同下游用不同线程池，避免一个慢依赖拖垮全部 |
| 超时降级 | 单个工具超时返回兜底值，不阻塞整体 |
| 错误回传 | 失败工具的结果以错误结构交回模型 |

#### 1. 为什么要并行

查订单、查库存、查优惠券串行要 3 倍时间；并行后总耗时取决于最慢的那个。用 `CompletableFuture.supplyAsync` 提交到有界线程池，再按顺序 `get()` 汇总。

#### 2. 一个失败怎么办

单个 future 抛 `ExecutionException` 时，只把这个工具标成 `ERROR`，其他结果照常返回；模型看到错误结果后可以重试或换工具。

#### 3. 生产坑

不要用默认 `ForkJoinPool` 跑阻塞 IO；线程池要有界、命名、监控；每个下游设置单独超时。

**面试这样答：**多工具调用我用 CompletableFuture 提交到有界线程池并行执行，按工具顺序汇总；单个工具超时或异常只把该工具标成 ERROR 回传，不影响其他结果。线程池按下游隔离并设置超时，避免一个慢依赖拖垮整体。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day122Parallel.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 122        # 打开这一天
node study-days/day.js 122 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day122Parallel.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.concurrent.*;
```

#### 第 2 段 · 原文件第 4～5 行

```java
public class Day122Parallel {
    record ToolResult(String tool, String status, String data) {}
```

#### 第 3 段 · 原文件第 7～10 行

```java
    static ToolResult call(String tool) {
        if (tool.equals("stock")) throw new RuntimeException("timeout");
        return new ToolResult(tool, "OK", tool + "-data");
    }
```

#### 第 4 段 · 原文件第 12～26 行

```java
    public static void main(String[] args) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(3);
        List<String> tools = List.of("order", "stock", "coupon");
        List<Future<ToolResult>> futures = new ArrayList<>();
        for (String tool : tools) futures.add(pool.submit(() -> call(tool)));
        for (int i = 0; i < tools.size(); i++) {
            try {
                System.out.println(futures.get(i).get());
            } catch (ExecutionException e) {
                System.out.println(new ToolResult(tools.get(i), "ERROR", e.getCause().getMessage()));
            }
        }
        pool.shutdown();
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
ToolResult[tool=order, status=OK, data=order-data]
ToolResult[tool=stock, status=ERROR, data=timeout]
ToolResult[tool=coupon, status=OK, data=coupon-data]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

并行调用 3 个工具，总耗时主要由什么决定？

- A. 三者耗时之和
- B. 最慢的那个工具
- C. 最快那个

<details><summary>答案与解析</summary>

**正确答案：B**。并行后总耗时约等于最慢下游，除非有整体超时。

</details>

### 2. 先作答

一个工具超时，最合适的处理是？

- A. 整个请求失败
- B. 该工具返回 ERROR，其他结果照常汇总
- C. 无限重试

<details><summary>答案与解析</summary>

**正确答案：B**。部分失败要隔离，错误结构化回传，让上层决定降级。

</details>

### 3. 先作答

为什么不用默认 ForkJoinPool 跑阻塞 IO？

- A. 它会抢占公共线程，影响全应用
- B. 它不支持 Future
- C. 它只能跑 CPU 任务且无线程名

<details><summary>答案与解析</summary>

**正确答案：A**。阻塞 IO 会占满公共池；要用有界、可监控的业务线程池。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 并行工具调用用什么 API，注意什么？</summary>

CompletableFuture.supplyAsync + 有界线程池；按顺序汇总，单工具失败隔离为 ERROR。

</details>

<details><summary>2. 为什么线程池要按下游隔离？</summary>

避免一个慢依赖占满线程拖垮其他接口；不同下游可独立超时和扩容。

</details>

## 动手任务

1. 运行代码，给 stock 工具加一个 200ms 超时模拟。
2. 把池大小改成 2，观察 3 个任务怎么排队。
3. 口述：为什么不能用 Executors.newFixedThreadPool 无界队列。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 Java 并发面试官。一次只问一个问题：CompletableFuture 怎么编排、线程池参数怎么定、一个下游超时怎么办、怎么监控队列。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 122 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day121](../Day121/README.md) ｜ [总目录](../INDEX.md) ｜ [Day123 →](../Day123/README.md)
