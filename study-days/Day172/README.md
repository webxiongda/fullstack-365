# Day 172 · 全链路 Trace 与执行回放

> 第 25 周 · Java Agent 工程化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-10（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 Trace/Span 还原一次 Agent Run 的调用树，能回答“它为什么这么做、时间花在哪、花了多少 token”

**为什么值得学**：Agent 出问题最难排查；大厂面试会问可观测性、Trace 链路、成本归因和回放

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
- `node study-days/day.js 172`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 172 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 172 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 172 天：全链路 Trace 与执行回放」，阶段目标：用 Trace/Span 还原一次 Agent Run 的调用树，能回答“它为什么这么做、时间花在哪、花了多少 token”。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 一次 Agent Run 的 Trace 至少记录什么？
2. Trace 为什么要脱敏？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Trace | 一次完整请求的调用链，包含多个 Span |
| Span | 链路里的一个操作：一次模型调用、一次工具调用 |
| parent | 父子关系，决定调用树结构 |
| 属性 | 模型名、token 数、工具名、耗时、错误码 |
| 回放 | 按事件顺序重现一次 Run，排查“为什么这么做” |

**结论**：可观测性不是“多打日志”，而是**结构化 Trace + 指标 + 事件回放**。每个模型/工具调用都要有 Span，能按 Run ID 串起来。

#### 1. 一次 Run 的调用树

```
run (1200ms)
├── llm.plan (400ms, 800 tok)
├── tool.queryOrder (120ms)
└── llm.answer (650ms, 1200 tok)
```

根 Span 记录总耗时；子 Span 记录每步输入输出摘要、token、错误。注意父子耗时不能简单相加，根 Span 是端到端时间。

#### 2. 要记哪些属性

模型名、prompt 版本、输入/输出 token、工具名、参数摘要、结果状态、错误码、重试次数、租户/用户 ID（脱敏）。敏感字段不进 Trace。

#### 3. 指标和告警

按模型/工具/租户聚合：QPS、错误率、P95 延迟、token 成本、缓存命中率。错误率或成本突增触发告警。

#### 4. 回放

事件日志按 seq 回放，前端展示每一步的决策和结果；复现问题时不需要重新调模型。回放要脱敏，权限受控。

**面试这样答：**我用 Trace/Span 串一次 Run 的所有模型和工具调用，记录模型、token、耗时、工具参数摘要和错误；按 Run ID 能看完整调用树。指标按模型/工具/租户聚合，成本突增能告警；事件日志支持回放，排查“它为什么这么做”。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day172Trace.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 172        # 打开这一天
node study-days/day.js 172 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day172Trace.java
```

### 分段参考（共 3 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.List;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day172Trace {
    record Span(String id, String parent, String name, int ms, int tokens) {}
```

#### 第 3 段 · 原文件第 6～20 行

```java
    public static void main(String[] args) {
        var spans = List.of(
            new Span("s1", null, "run", 1200, 0),
            new Span("s2", "s1", "llm.plan", 400, 800),
            new Span("s3", "s1", "tool.queryOrder", 120, 0),
            new Span("s4", "s1", "llm.answer", 650, 1200));
        int tokens = 0;
        for (Span span : spans) {
            System.out.println((span.parent() == null ? "" : "  ") + span.name() + " " + span.ms() + "ms " + span.tokens() + "tok");
            tokens += span.tokens();
        }
        System.out.println("trace total=1200ms, tokens=" + tokens);
        System.out.println("replay: s1 -> s2 -> s3 -> s4");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
run 1200ms 0tok
  llm.plan 400ms 800tok
  tool.queryOrder 120ms 0tok
  llm.answer 650ms 1200tok
trace total=1200ms, tokens=2000
replay: s1 -> s2 -> s3 -> s4
```

## 自测题（先作答，再点开答案）

### 1. 先作答

Trace 和 Span 的关系是？

- A. 一个 Trace 包含多个 Span
- B. 一个 Span 包含多个 Trace
- C. 两者一样

<details><summary>答案与解析</summary>

**正确答案：A**。Trace 是一次完整调用链，Span 是链路上的单个操作。

</details>

### 2. 先作答

下面哪个最适合放进 Span 属性？

- A. 用户完整手机号
- B. 模型名、token 数、耗时、错误码
- C. 数据库密码

<details><summary>答案与解析</summary>

**正确答案：B**。属性用于排障和成本分析，敏感信息要脱敏或不记录。

</details>

### 3. 先作答

Agent “为什么这么做”最适合用什么还原？

- A. 只看最终答案
- B. 按事件日志回放每一步决策
- C. 重启服务

<details><summary>答案与解析</summary>

**正确答案：B**。事件日志按序回放能看到规划、工具选择和结果，定位决策问题。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 一次 Agent Run 的 Trace 至少记录什么？</summary>

根 Span 总耗时；每次模型/工具调用的名称、耗时、token、参数摘要、错误。

</details>

<details><summary>2. Trace 为什么要脱敏？</summary>

Trace 会存输入输出和用户信息，泄漏会被越权查看；敏感字段必须脱敏并控制权限。

</details>

## 动手任务

1. 给你的一次 AI 调用画调用树，标出每个 Span 的耗时和 token。
2. 列出 8 个要记录的属性，标出哪些需要脱敏。
3. 设计 3 个告警：错误率、P95 延迟、单次成本。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是可观测性面试官。我给你一次 Agent Run 的调用树（粘贴），一次问一个问题：怎么定位慢、怎么归因成本、怎么回放决策、哪些字段要脱敏。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 172 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day171](../Day171/README.md) ｜ [总目录](../INDEX.md) ｜ [Day173 →](../Day173/README.md)
