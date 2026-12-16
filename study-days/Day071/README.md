# Day 071 · 服务拆分原则与 RPC 调用

> 第 11 周 · 微服务协作、MQ 与幂等 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-03-01（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能判断一个系统该不该拆、按什么拆，并用"数据归属、循环依赖、调用链深度"三条检查一个拆分方案

**为什么值得学**：面试问微服务，第一问往往是"你们为什么拆、怎么拆的"；拆错了比不拆更糟，会变成"分布式单体"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 服务拆分的原则？
2. 什么是分布式单体？
3. 康威定律是什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| DDD | 领域驱动设计：先按业务概念划边界，再决定代码和服务怎么拆 |
| 限界上下文 | DDD 里一块业务边界，同一个词在边界内含义唯一 |
| JWT | 登录后签发的带签名令牌，服务端验签就知道你是谁，不用查会话 |
| 限流 / 熔断 | 限流是限制每秒请求数；熔断是下游故障时暂时不调它；第 73 天细讲 |
| 宽表 | 把多张表常用字段冗余进一张大表，查询不用 join |
| qiankun | 蚂蚁开源的微前端框架，把多个前端应用拼进一个页面 |

**结论**：拆服务的理由是**团队太大互相阻塞、模块需要独立发布或独立扩容**，不是因为微服务时髦。推荐路线：单体 → 模块化单体（包和数据先分清）→ 按业务能力拆成服务。

**拆分原则**：

- **按业务能力 / 限界上下文拆**（DDD）：用户、文档、问答、计费各是一块，同一个词在不同上下文含义不同（"订单"在计费里是账单，在问答里不存在）。
- **数据自治**：每个服务有自己的库，别的服务只能调接口或订阅消息，不能直接读写它的表。一张表被两个服务写，拆了等于没拆。
- **高内聚低耦合**：经常一起改的代码放在一个服务里。如果改一个需求总要同时发布三个服务，说明拆错了。
- **没有循环依赖**：A 调 B、B 又调 A，两个服务就没法独立发布。解法是抽出公共部分，或把一个方向改成发消息。
- **同步调用链别太深**：每个服务可用性 99.9%，同步串 5 个，整体只剩约 99.5%。能异步的用 MQ。
- **康威定律**：系统结构会长得像组织结构。一个服务最好由一个小团队负责（"两个披萨团队"）。

**示例代码**给两个方案做体检：方案 A 按技术层拆，查出 3 个问题：quota 表被两个服务同时写、订单服务和 AI 服务循环依赖、从网关出发同步调用 4 层；方案 B 按业务能力拆，配额只归计费服务，AI 服务单向调用计费和用户服务，全部通过。

| 反模式 | 表现 |
| --- | --- |
| 分布式单体 | 拆成了多个服务，但必须一起发布、一起回滚 |
| 按技术层拆 | controller、service、dao 各拆一个服务，每个请求都跨网络 |
| 共享数据库 | 多个服务读写同一批表，改表结构要所有人一起改 |
| 拆得过细 | 一个服务只有一两个接口，运维成本远超收益 |

**拆了以后的代价**：分布式事务、链路追踪、接口版本管理、部署运维、跨服务没法 join（要冗余数据或做宽表）。所以小团队、业务还在快速变化时，模块化单体往往更合适。

**你的 YokeAgent 知识库可以这样拆**：网关 → 用户服务（注册登录、JWT）、文档服务（上传、切片、向量化，CPU 重，要单独扩容）、问答服务（检索 + 调大模型，要限流熔断）、计费服务（配额、充值）。文档入库完成后发 MQ 消息通知问答服务，而不是同步调用。

**和前端的对比**：微前端（qiankun、Module Federation）也是康威定律的产物，代价也一样：共享依赖、应用间通信、样式隔离。

**面试这样答：**"我拆服务先看动机：团队规模和独立发布、独立扩容的需求，没有这些就先做模块化单体。拆的时候按业务能力和限界上下文拆，每个服务独占自己的数据，别人只能走接口或消息。拆完我会检查三件事：有没有表被多个服务写，有没有循环依赖，同步调用链是不是太深。以我的知识库为例，文档入库是 CPU 密集需要单独扩容，问答依赖外部大模型需要单独限流熔断，所以这两块先拆出来，配额统一归计费服务管。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `SplitCheck.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 71        # 打开这一天
node study-days/day.js 71 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java SplitCheck.java
```

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～5 行

```java
// 拆分方案体检：每张表只能归一个服务写（数据自治）、服务之间不能循环依赖、同步调用链不能太深
public class SplitCheck {
    record Plan(String name, Map<String, List<String>> writes, Map<String, List<String>> calls) {}
```

#### 第 3 段 · 原文件第 7～22 行

```java
    static List<String> check(Plan p) {
        List<String> issues = new ArrayList<>();
        // 1. 数据归属：一张表被多个服务写 = 共享数据库，拆了等于没拆
        Map<String, List<String>> owners = new TreeMap<>();
        new TreeMap<>(p.writes).forEach((svc, tables) -> tables.forEach(t -> owners.computeIfAbsent(t, k -> new ArrayList<>()).add(svc)));
        owners.forEach((t, svcs) -> { if (svcs.size() > 1) issues.add("表 " + t + " 被 " + svcs + " 同时写"); });
        // 2. 循环依赖：DFS 找环，有环就没法独立发布
        Set<String> visiting = new HashSet<>(), visited = new HashSet<>();
        for (String s : new TreeSet<>(p.calls.keySet())) dfs(s, p.calls, visiting, visited, new ArrayDeque<>(), issues);
        // 3. 调用链深度：同步链路越长，可用性越差（每跳 99.9% 时 5 跳只剩约 99.5%）
        for (String s : new TreeSet<>(p.calls.keySet())) {
            int d = depth(s, p.calls, new HashSet<>());
            if (d > 3) issues.add("从 " + s + " 出发同步调用 " + d + " 层");
        }
        return issues;
    }
```

#### 第 4 段 · 原文件第 24～34 行

```java
    static void dfs(String s, Map<String, List<String>> g, Set<String> visiting, Set<String> visited, Deque<String> path, List<String> issues) {
        if (visited.contains(s)) return;
        if (visiting.contains(s)) {
            List<String> cycle = new ArrayList<>(path); Collections.reverse(cycle);
            issues.add("循环依赖：" + String.join(" → ", cycle.subList(cycle.indexOf(s), cycle.size())) + " → " + s);
            return;
        }
        visiting.add(s); path.push(s);
        for (String n : g.getOrDefault(s, List.of())) dfs(n, g, visiting, visited, path, issues);
        path.pop(); visiting.remove(s); visited.add(s);
    }
```

#### 第 5 段 · 原文件第 36～41 行

```java
    static int depth(String s, Map<String, List<String>> g, Set<String> seen) {
        if (!seen.add(s)) return 0; // 遇到环就停，环已经在上面报过
        int max = 0;
        for (String n : g.getOrDefault(s, List.of())) max = Math.max(max, depth(n, g, new HashSet<>(seen)));
        return max + 1;
    }
```

#### 第 6 段 · 原文件第 43～58 行

```java
    public static void main(String[] args) {
        // 方案 A：按技术分层拆（错误示范）
        Plan a = new Plan("按技术分层拆",
            Map.of("用户服务", List.of("user"), "订单服务", List.of("order", "quota"), "AI 服务", List.of("quota", "chat_log")),
            Map.of("网关", List.of("订单服务"), "订单服务", List.of("AI 服务"), "AI 服务", List.of("用户服务", "订单服务"), "用户服务", List.of()));
        // 方案 B：按业务能力拆，配额归计费服务，AI 服务通过 MQ 异步上报用量
        Plan b = new Plan("按业务能力拆",
            Map.of("用户服务", List.of("user"), "计费服务", List.of("quota", "order"), "AI 服务", List.of("chat_log")),
            Map.of("网关", List.of("AI 服务"), "AI 服务", List.of("计费服务", "用户服务"), "计费服务", List.of(), "用户服务", List.of()));
        for (Plan p : List.of(a, b)) {
            List<String> issues = check(p);
            System.out.println(p.name() + "：" + (issues.isEmpty() ? "通过" : issues.size() + " 个问题"));
            issues.forEach(i -> System.out.println("  - " + i));
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
按技术分层拆：3 个问题
  - 表 quota 被 [AI 服务, 订单服务] 同时写
  - 循环依赖：AI 服务 → 订单服务 → AI 服务
  - 从 网关 出发同步调用 4 层
按业务能力拆：通过
```

## 自测题（先作答，再点开答案）

### 1. 先作答

订单服务和 AI 服务都直接 UPDATE quota 表，这属于哪种问题？

- A. 循环依赖
- B. 共享数据库，违反数据自治
- C. 调用链太深

<details><summary>答案与解析</summary>

**正确答案：B**。一张表只能归一个服务写，其他服务通过接口或消息来改。

</details>

### 2. 先作答

每个服务可用性 99.9%，同步串联 5 个服务，整体可用性大约是？

- A. 99.9%
- B. 约 99.5%
- C. 约 95%

<details><summary>答案与解析</summary>

**正确答案：B**。0.999 的 5 次方约等于 0.995，串得越多越低。

</details>

### 3. 先作答

改一个需求每次都要同时发布 3 个服务，说明什么？

- A. 服务拆得很好
- B. 可能拆成了分布式单体，经常一起改的代码被拆散了
- C. 要再多拆几个服务

<details><summary>答案与解析</summary>

**正确答案：B**。高内聚原则：经常一起变化的代码应该放在同一个服务里。

</details>

### 4. 先作答

什么情况下最不建议马上拆微服务？

- A. 团队 5 个人，业务方向每周都在变
- B. 团队 80 人，经常互相阻塞发布
- C. 某个模块要单独扩容到 50 台

<details><summary>答案与解析</summary>

**正确答案：A**。小团队、业务不稳定时，拆分的代价大于收益，先做模块化单体。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 服务拆分的原则？</summary>

按业务能力 / 限界上下文拆；数据自治；高内聚低耦合；无循环依赖；同步调用链要短。

</details>

<details><summary>2. 什么是分布式单体？</summary>

拆成了多个服务，却必须一起发布、共享数据库，既有分布式的复杂度又没有独立性。

</details>

<details><summary>3. 康威定律是什么？</summary>

系统的架构会反映组织的沟通结构，服务边界最好和团队边界对齐。

</details>

## 动手任务

在 `SplitCheck` 里加第 4 条检查：一个服务被超过 3 个服务同步依赖时，提示"核心服务，要重点做高可用"。然后按今天讲的思路，把你的 YokeAgent 知识库画成方案 C（至少 4 个服务），写进 main 里跑一遍体检，直到全部通过。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是前端转全栈，正在把 YokeAgent 知识库从单体拆成微服务。我会描述我的拆分方案（服务列表、各自的表、调用关系）。请你扮演架构评审：指出数据归属、循环依赖、同步调用过深、拆得过细的问题，并追问"为什么这个模块值得单独拆"。只提问和指出问题，不要直接给你的拆分方案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 71 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day070](../Day070/README.md) ｜ [总目录](../INDEX.md) ｜ [Day072 →](../Day072/README.md)
