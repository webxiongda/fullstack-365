# Day 114 · 任务规划与多工具编排

> 第 17 周 · Agent 与 MCP（Java 视角） ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-13（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把一个复杂问题拆成带依赖的子任务，按拓扑顺序分层执行，同层并行，失败可重试

**为什么值得学**：面试常问"Agent 怎么处理多步骤任务、Plan-and-Execute 和 ReAct 怎么选"；真实业务（客服、数据分析）都是多工具编排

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
- `node study-days/day.js 114`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 114 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 114 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 114 天：任务规划与多工具编排」，阶段目标：能把一个复杂问题拆成带依赖的子任务，按拓扑顺序分层执行，同层并行，失败可重试。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Plan-and-Execute 和 ReAct 怎么选？
2. 执行模型给的计划前要校验什么？
3. 同一层子任务怎么并行？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 入度 | 一个步骤还有几个依赖没完成，为 0 就可以执行 |
| Kahn 算法 | 反复取出入度为 0 的节点并给后继减 1 的拓扑排序 |
| CompletableFuture.allOf | 等一组异步任务全部完成，相当于 Promise.all |

**结论**：复杂问题先拆（Plan）再做（Execute）。让模型一次性输出一份计划：有哪些步骤、每步调什么工具、依赖哪些前置步骤。程序按依赖关系执行，**没有依赖关系的步骤可以并行**，最后汇总结果。

|  | ReAct | Plan-and-Execute |
| --- | --- | --- |
| 决策方式 | 走一步想一步 | 先出完整计划，再按计划执行 |
| 模型调用次数 | 每一步都调一次 | 规划一次 + 汇总一次，中间不调 |
| 并行 | 难 | 同一层的步骤天然可并行 |
| 适合 | 探索型、下一步取决于上一步结果 | 步骤明确的任务（查订单 + 查物流 + 查券） |
| 缺点 | 慢、贵、容易绕圈 | 计划错了要重新规划（replan） |

**计划长什么样**：要求模型按 JSON Schema 输出（结构化输出），程序才能可靠地解析：

```
{ "steps": [
  { "id": "order",  "tool": "get_order",     "deps": [] },
  { "id": "coupon", "tool": "list_coupons",  "deps": [] },
  { "id": "ship",   "tool": "get_logistics", "deps": ["order"] },
  { "id": "reply",  "tool": "compose",       "deps": ["ship", "coupon"] }
] }
```

**执行器的四个要点**：

- **先校验计划**：工具名在白名单里、参数符合 Schema、步数不超上限、依赖里**没有环**。模型给的计划是不可信输入。
- **拓扑排序分层**：**入度** = 一个步骤还有几个依赖没完成。**Kahn 算法**：把入度为 0 的步骤放进当前层，执行完后把依赖它们的步骤入度各减 1，减到 0 的进入下一层；如果还有步骤没执行、却找不到入度为 0 的，说明依赖里有环。真实执行器里同层用 `CompletableFuture.allOf` 并行，相当于前端的 `Promise.all`。下方演示代码为了看清顺序，同层是用 for 循环依次执行的（打印的"可并行"指可以并行），今天的任务就是把它改成 allOf 并行。
- **结果通过上下文传递**：下游步骤从共享的结果 Map 里拿上游输出，示例里"写回复"读的是"查物流"和"查优惠券"的结果。
- **失败处理**：只读、幂等的工具（查询）可以自动重试；有副作用的（扣款、发短信）不能盲目重试。重试还失败就降级（写"暂时查不到"），或把错误交给模型重新规划。

**多 Agent**：一个"主管 Agent"把子任务分给专门的子 Agent（检索 Agent、写作 Agent），本质还是任务拆解 + 编排。面试时说清楚：能用单 Agent + 好的工具解决就不要上多 Agent，层数越多越难调试、成本越高。

**面试这样答：**步骤明确的任务我用 Plan-and-Execute：让模型按 JSON Schema 输出带依赖的计划，执行前校验工具白名单、参数和有没有环，再按拓扑排序分层执行，同层并行，结果通过上下文传给下游。查询类工具失败自动重试，有副作用的工具不重试，失败就降级或触发重新规划。下一步取决于上一步结果的探索型任务，才用 ReAct 一步一步走。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Planner.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 114        # 打开这一天
node study-days/day.js 114 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Planner.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.function.Function;
```

#### 第 2 段 · 原文件第 4～6 行

```java
public class Planner {
    // 计划里的一个子任务：名字、依赖哪些任务、调用哪个工具
    record Task(String name, List<String> deps, Function<Map<String, String>, String> tool) {}
```

#### 第 3 段 · 原文件第 8 行

```java
    static int logisticsCalls = 0; // 模拟物流接口第一次超时
```

#### 第 4 段 · 原文件第 10～25 行

```java
    // 按依赖关系分层（拓扑排序 Kahn 算法）：入度 = 还没完成的依赖个数，入度为 0 的进入当前层
    static List<List<Task>> layers(List<Task> plan) {
        Map<String, Integer> indeg = new LinkedHashMap<>();
        plan.forEach(t -> indeg.put(t.name(), t.deps().size()));
        List<List<Task>> result = new ArrayList<>();
        int doneCount = 0;
        while (doneCount < plan.size()) {
            List<Task> layer = plan.stream().filter(t -> indeg.get(t.name()) == 0).toList();
            if (layer.isEmpty()) throw new IllegalStateException("计划里有环，无法执行");
            for (Task t : layer) {
                indeg.put(t.name(), -1); // 标记已完成
                // 依赖它的任务入度减 1
                for (Task d : plan) if (d.deps().contains(t.name())) indeg.merge(d.name(), -1, Integer::sum);
            }
            doneCount += layer.size();
            result.add(layer);
```

#### 第 5 段 · 原文件第 26～28 行

```java
        }
        return result;
    }
```

#### 第 6 段 · 原文件第 30～40 行

```java
    // 执行单个任务：失败重试 1 次，还失败就把错误写进结果，不让整个计划崩掉
    static String exec(Task t, Map<String, String> ctx) {
        for (int attempt = 1; attempt <= 2; attempt++) {
            try {
                return t.tool().apply(ctx);
            } catch (RuntimeException e) {
                System.out.println("  " + t.name() + " 第 " + attempt + " 次失败：" + e.getMessage());
            }
        }
        return "失败";
    }
```

#### 第 7 段 · 原文件第 42～52 行

```java
    public static void main(String[] args) {
        // 用户问题："我的订单到哪了？有没有能用的优惠券？" —— 规划器拆成 4 步
        List<Task> plan = List.of(
                new Task("查订单", List.of(), c -> "订单#1001"),
                new Task("查优惠券", List.of(), c -> "满100减10"),
                new Task("查物流", List.of("查订单"), c -> {
                    if (++logisticsCalls == 1) throw new RuntimeException("超时");
                    return c.get("查订单") + " 已到深圳";
                }),
                new Task("写回复", List.of("查物流", "查优惠券"),
                        c -> c.get("查物流") + "；可用券：" + c.get("查优惠券")));
```

#### 第 8 段 · 原文件第 54～62 行

```java
        Map<String, String> ctx = new LinkedHashMap<>(); // 任务之间共享的结果
        List<List<Task>> ls = layers(plan);
        for (int i = 0; i < ls.size(); i++) {
            List<String> names = ls.get(i).stream().map(Task::name).toList();
            System.out.println("第 " + (i + 1) + " 层（可并行）：" + names);
            // 演示版同层先串行执行，方便看清顺序；真实执行器用 CompletableFuture.allOf 并行（今天的任务就是改成并行）
            for (Task t : ls.get(i)) ctx.put(t.name(), exec(t, ctx));
        }
        System.out.println("最终回复：" + ctx.get("写回复"));
```

#### 第 9 段 · 原文件第 64～71 行

```java
        // 规划出错：A 依赖 B，B 又依赖 A
        try {
            layers(List.of(new Task("A", List.of("B"), c -> ""), new Task("B", List.of("A"), c -> "")));
        } catch (IllegalStateException e) {
            System.out.println("校验计划：" + e.getMessage());
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 层（可并行）：[查订单, 查优惠券]
第 2 层（可并行）：[查物流]
  查物流 第 1 次失败：超时
第 3 层（可并行）：[写回复]
最终回复：订单#1001 已到深圳；可用券：满100减10
校验计划：计划里有环，无法执行
```

## 自测题（先作答，再点开答案）

### 1. 先作答

Planner 输出的第 1 层是？

- A. [查订单]
- B. [查订单, 查优惠券]
- C. [查订单, 查物流]

<details><summary>答案与解析</summary>

**正确答案：B**。查订单和查优惠券都没有依赖，入度为 0，同一层可并行。

</details>

### 2. 先作答

"查物流"第一次超时，代码会怎样？

- A. 整个计划失败
- B. 重试一次，第二次成功
- C. 跳过查物流，直接写回复

<details><summary>答案与解析</summary>

**正确答案：B**。exec 最多尝试 2 次，第二次 logisticsCalls 为 2，正常返回。

</details>

### 3. 先作答

下面哪个工具失败后可以放心自动重试？

- A. 发送短信
- B. 扣减余额
- C. 查询订单状态

<details><summary>答案与解析</summary>

**正确答案：C**。查询是只读、幂等的；短信和扣款重试可能重复执行。

</details>

### 4. 先作答

Plan-and-Execute 相比 ReAct 的主要好处？

- A. 模型调用少、可并行、计划能先校验
- B. 模型永远不会规划错
- C. 不需要定义工具

<details><summary>答案与解析</summary>

**正确答案：A**。计划一次生成，中间步骤由程序执行；计划可能错，所以要校验和 replan。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Plan-and-Execute 和 ReAct 怎么选？</summary>

步骤明确、可并行的用 Plan-and-Execute；下一步依赖上一步结果的探索型任务用 ReAct。

</details>

<details><summary>2. 执行模型给的计划前要校验什么？</summary>

工具在白名单、参数符合 Schema、步数不超上限、依赖无环。

</details>

<details><summary>3. 同一层子任务怎么并行？</summary>

Java 用 CompletableFuture.allOf，JS 用 Promise.all，等一层全部完成再解锁下一层。

</details>

## 动手任务

在 `Planner.java` 里：① 新增无依赖任务"查退款政策"，并让"写回复"也依赖它，确认它出现在第 1 层；② 把每一层的执行改成用 `CompletableFuture.supplyAsync` 并行，再用 `allOf` 等待，注意结果 Map 要换成 `ConcurrentHashMap`；③ 确认最终回复和串行版本一致。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Agent 的任务规划和多工具编排。请给我一个真实业务问题（比如电商客服或数据分析），让我先口述怎么拆成带依赖的子任务、哪些能并行、哪些失败不能重试。你只针对我的方案提问和指出漏洞，不要先给参考方案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 114 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day113](../Day113/README.md) ｜ [总目录](../INDEX.md) ｜ [Day115 →](../Day115/README.md)
