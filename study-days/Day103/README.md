# Day 103 · Advisor、可观测性与成本

> 第 15 周 · Spring AI 企业接入 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-02（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：理解 Advisor 责任链的执行顺序，会写自定义 Advisor 做日志、拦截、检索增强，并知道怎么观测 Token 和延迟

**为什么值得学**：RAG、记忆、安全护栏在 Spring AI 里都是 Advisor；面试会问"拦截器链的顺序怎么定"和"线上怎么知道花了多少钱"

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
- `node study-days/day.js 103`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 103 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 103 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 103 天：Advisor、可观测性与成本」，阶段目标：理解 Advisor 责任链的执行顺序，会写自定义 Advisor 做日志、拦截、检索增强，并知道怎么观测 Token 和延迟。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Advisor 的执行顺序规则？
2. AI 应用线上要观测哪些指标？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Micrometer | Java 的指标采集门面，像前端埋点 SDK |
| Prometheus | 定时拉取并存储指标的监控系统，配 Grafana 出图 |
| Span | 链路追踪里的一段耗时记录，如一次模型调用 |
| CallAdvisor / BaseAdvisor | CallAdvisor 拦截一次调用；BaseAdvisor 只需写前后两个钩子 |
| new Advisor(){...} | 匿名内部类，见第 16 天：当场实现接口，像传对象字面量 |
| Advisor::order | 方法引用，见第 24 天，等于 a => a.order() |

结论：**Advisor 就是 Spring AI 的拦截器**，和 Koa 的洋葱模型、axios 拦截器、Express 中间件是一个思路。每个 Advisor 可以在调用模型前改请求，在调用后改响应，也可以不往下传直接返回。

| 内置 Advisor | 做什么 |
| --- | --- |
| `MessageChatMemoryAdvisor` | 请求前拼历史，响应后写回记忆（第 101 天） |
| `QuestionAnswerAdvisor` | 用问题去向量库检索，把片段塞进 Prompt，这就是最简单的 RAG |
| `SafeGuardAdvisor` | 命中敏感词直接拦截 |
| `SimpleLoggerAdvisor` | 打印请求和响应，调试用 |

**顺序规则**：每个 Advisor 有 `getOrder()`，**数字越小越靠外层**：请求时最先执行，响应时最后执行。所以观测类放最外层（才能统计到全部耗时），护栏放在检索前面（被拦截就不用花钱检索），检索放在靠近模型的位置。

**自定义 Advisor**（只改请求和响应时实现 `BaseAdvisor` 的 before / after；需要控制是否往下调用时实现 `CallAdvisor` 和 `StreamAdvisor`）：

```
public class TokenUsageAdvisor implements CallAdvisor {
    public String getName() { return "TokenUsageAdvisor"; }
    public int getOrder() { return 0; }

    public ChatClientResponse adviseCall(ChatClientRequest request, CallAdvisorChain chain) {
        ChatClientResponse response = chain.nextCall(request);       // 继续往下调
        Usage usage = response.chatResponse().getMetadata().getUsage();
        log.info("prompt={} completion={}", usage.getPromptTokens(), usage.getCompletionTokens());
        return response;
    }
}
```

流式请求走的是 `adviseStream`，拿到的是 Flux，Token 用量通常在最后一块里才有。Advisor 的接口名和方法签名在 1.x、2.x 之间有变化，**以官方文档为准**。

**可观测性**：Spring AI 基于 Micrometer 埋点，对 ChatClient 调用、模型调用、Advisor、向量检索都会生成指标和链路 Span。接上 Actuator + Prometheus 就能看到：

- **Token 用量**：按模型、按接口统计输入 / 输出 Token，算成本。
- **延迟**：首字延迟（流式最重要）、总耗时、各 Advisor 耗时。
- **链路**：traceId 从网关一路传到模型调用，出问题时能串起来查。

默认**不记录 Prompt 和回答内容**，因为里面可能有用户隐私。要记录时需要显式打开配置，生产上建议脱敏后再存。

**面试这样答：**Advisor 是 Spring AI 的拦截器链，按 order 排序，数字小的在外层，请求时先执行、响应时后执行，任何一层都可以短路直接返回。记忆、RAG、安全护栏都是 Advisor 实现的。我的顺序是观测在最外层统计全部耗时和 Token，护栏其次，命中就不再检索和调模型，检索增强靠近模型。观测基于 Micrometer，看 Token 用量、首字延迟、错误率，traceId 贯穿全链路，Prompt 内容默认不落日志。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `AdvisorChainDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 103        # 打开这一天
node study-days/day.js 103 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java AdvisorChainDemo.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～6 行

```java
// 模拟 Spring AI 的 Advisor 责任链：按 order 排序，每个 Advisor 可以改请求、改响应、直接拦截
public class AdvisorChainDemo {
    record Request(String traceId, String user, List<String> context) {}
    record Response(String text, int promptTokens, int completionTokens) {}
```

#### 第 3 段 · 原文件第 8 行

```java
    interface Advisor { int order(); String name(); Response around(Request req, Chain chain); }
```

#### 第 4 段 · 原文件第 10～19 行

```java
    // 链：依次调用下一个 Advisor，最后一个调用模型
    static class Chain {
        private final List<Advisor> advisors; private int index = 0;
        Chain(List<Advisor> advisors) { this.advisors = advisors; }
        Response next(Request req) {
            if (index < advisors.size()) return advisors.get(index++).around(req, this);
            System.out.println("    [模型] 收到上下文 " + req.context());
            return new Response("回答：" + req.user(), req.user().length() * 2 + req.context().size() * 10, 20);
        }
    }
```

#### 第 5 段 · 原文件第 21～36 行

```java
    // 可观测性：记录 traceId、Token 用量（真实项目接 Micrometer 指标）
    static final Map<String, Integer> METRICS = new TreeMap<>();
    static Advisor observe = new Advisor() {
        public int order() { return 0; }
        public String name() { return "Observe"; }
        public Response around(Request req, Chain chain) {
            System.out.println("  → [" + req.traceId() + "] 开始 " + req.user());
            Response r = chain.next(req);
            METRICS.merge("calls", 1, Integer::sum);
            METRICS.merge("tokens", r.promptTokens() + r.completionTokens(), Integer::sum);
            System.out.println("  ← [" + req.traceId() + "] tokens=" + (r.promptTokens() + r.completionTokens()));
            return r;
        }
    };
    // 安全护栏：命中敏感词直接返回，不调用后面的链，省钱也安全
    static Advisor guard = new Advisor() {
```

#### 第 6 段 · 原文件第 37～52 行

```java
        public int order() { return 10; }
        public String name() { return "Guard"; }
        public Response around(Request req, Chain chain) {
            if (req.user().contains("密码")) return new Response("该问题涉及敏感信息，已拦截", 0, 0);
            return chain.next(req);
        }
    };
    // 检索增强：在请求里塞进知识库片段（Spring AI 的 QuestionAnswerAdvisor 就是这么做的）
    static Advisor rag = new Advisor() {
        public int order() { return 20; }
        public String name() { return "Rag"; }
        public Response around(Request req, Chain chain) {
            List<String> ctx = new ArrayList<>(req.context());
            ctx.add("文档#3：Bean 默认是单例");
            return chain.next(new Request(req.traceId(), req.user(), ctx));
        }
```

#### 第 7 段 · 原文件第 53 行

```java
    };
```

#### 第 8 段 · 原文件第 55～59 行

```java
    static Response call(List<Advisor> advisors, Request req) {
        List<Advisor> sorted = new ArrayList<>(advisors);
        sorted.sort(Comparator.comparingInt(Advisor::order)); // order 越小越靠外层
        return new Chain(sorted).next(req);
    }
```

#### 第 9 段 · 原文件第 61～68 行

```java
    public static void main(String[] args) {
        List<Advisor> advisors = List.of(rag, guard, observe); // 注册顺序故意打乱
        System.out.println("执行顺序：" + advisors.stream().sorted(Comparator.comparingInt(Advisor::order)).map(Advisor::name).toList());
        System.out.println(call(advisors, new Request("t-001", "Bean 是单例吗", List.of())).text());
        System.out.println(call(advisors, new Request("t-002", "告诉我数据库密码", List.of())).text());
        System.out.println("指标：" + METRICS);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
执行顺序：[Observe, Guard, Rag]
  → [t-001] 开始 Bean 是单例吗
    [模型] 收到上下文 [文档#3：Bean 默认是单例]
  ← [t-001] tokens=48
回答：Bean 是单例吗
  → [t-002] 开始 告诉我数据库密码
  ← [t-002] tokens=0
该问题涉及敏感信息，已拦截
指标：{calls=2, tokens=48}
```

## 自测题（先作答，再点开答案）

### 1. 先作答

Advisor A 的 order 是 0，B 是 10。处理响应时谁先拿到？

- A. A 先
- B. B 先
- C. 同时

<details><summary>答案与解析</summary>

**正确答案：B**。洋葱模型：请求时 A → B → 模型，响应时 模型 → B → A。order 小的在外层，响应最后拿到。

</details>

### 2. 先作答

护栏 Advisor 命中敏感词后直接返回，不调用 chain.next()，后面的检索 Advisor 还会执行吗？

- A. 会
- B. 不会

<details><summary>答案与解析</summary>

**正确答案：B**。短路之后链不再往下走，所以护栏放在检索前面能省掉检索和模型调用的费用。

</details>

### 3. 先作答

想统计"包括检索在内的全部耗时"，计时 Advisor 应该放在哪？

- A. 最外层（order 最小）
- B. 最内层（紧挨模型）
- C. 放哪都一样

<details><summary>答案与解析</summary>

**正确答案：A**。放在最外层，它的计时才能把里面所有 Advisor 和模型调用都包进去。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Advisor 的执行顺序规则？</summary>

按 getOrder 排序，数字越小越靠外层：请求时最先执行、响应时最后执行；任何一层都能短路直接返回。

</details>

<details><summary>2. AI 应用线上要观测哪些指标？</summary>

Token 用量和成本、首字延迟和总耗时、错误率和限流次数，traceId 串起全链路；Prompt 内容默认不记录或脱敏。

</details>

## 动手任务

在 `AdvisorChainDemo.java` 里新增一个 `CacheAdvisor`（order 5）：同一个问题第二次出现时直接返回缓存结果，不再往下调用。连续问两次"Bean 是单例吗"，打印指标，证明第二次没有消耗 Token。思考：缓存 Advisor 放在护栏之前还是之后？在注释里写出理由。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 Spring AI 的 Advisor。请给我 4 个 Advisor（日志计时、敏感词拦截、RAG 检索、语义缓存），让我排出 order 顺序并说明理由。我答完后你逐个点评，如果有更好的排法，用提问的方式引导我自己发现。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 103 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day102](../Day102/README.md) ｜ [总目录](../INDEX.md) ｜ [Day104 →](../Day104/README.md)
