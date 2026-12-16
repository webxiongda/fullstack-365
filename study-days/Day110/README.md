# Day 110 · RAG 评估：召回率与忠实度

> 第 16 周 · 企业级 RAG 原理 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-09（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能分开评估检索和生成两个环节：手算 Recall@K、Hit@K、MRR，理解忠实度怎么衡量

**为什么值得学**：面试官问"你的 RAG 效果怎么样"，要答得出指标、口径和数字；分环节评估才能知道问题出在检索还是生成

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
- `node study-days/day.js 110`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 110 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 110 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 110 天：RAG 评估：召回率与忠实度」，阶段目标：能分开评估检索和生成两个环节：手算 Recall@K、Hit@K、MRR，理解忠实度怎么衡量。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. RAG 为什么要分检索和生成两段评估？
2. Recall@K、Hit@K、MRR 分别看什么？
3. 忠实度怎么衡量？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| temperature | 见第 93 天：越低输出越稳定，越高越发散 |
| RAGAS | 开源 RAG 评估框架，用大模型当裁判算忠实度等指标 |

#### 核心讲解

结论：**RAG 要分两段评估**。检索没找到正确文档，模型再强也答不对；检索找对了，模型也可能编内容。只看最终回答对不对，就不知道该优化哪一段。

| 环节 | 指标 | 含义 |
| --- | --- | --- |
| 检索 | **Recall@K** | 相关文档里有多少比例出现在前 K 条。有 2 篇相关、召回 1 篇就是 0.5 |
| **Hit@K**（命中率） | 前 K 条里至少有一篇相关就算命中，按问题算比例 |  |
| **MRR** | 第一个相关文档排名的倒数取平均。排第 1 得 1 分，排第 3 得 1/3。看"排得靠不靠前" |  |
| Precision@K | 前 K 条里相关的比例，看噪音多不多 |  |
| 生成 | **忠实度 Faithfulness** | 回答里的每个说法能否在检索到的上下文里找到依据，衡量幻觉 |
| **答案相关性** | 回答是否切题，有没有答非所问 |  |
| 正确率 | 和标准答案对比是否正确（第 55 天用大模型当裁判做过） |  |

今天代码里的例子：上下文只说了默认 10 个连接和 30 秒超时，模型却加了一句"官方推荐 CPU 核数乘 4"。这句话可能是对的，但**上下文里没有**，所以是不忠实的。RAG 要求模型基于给定资料回答，否则引用来源就没有意义。

**忠实度怎么算**：真实项目用大模型当裁判，先把回答拆成一条条独立陈述，再逐条判断"上下文能否支持"，支持的比例就是忠实度。RAGAS 等开源框架就是这个思路，还提供上下文精确率、上下文召回率等指标。

**怎么建评估集**：

- 50～200 条，每条有问题、相关文档 ID、标准答案要点。可以让模型根据文档先生成候选问题，再人工筛选修改。
- 覆盖：直接能查到的、需要多段拼接的、多轮指代的、**知识库里没有的**（检验会不会老实说不知道）。
- 每次改切片、换模型、调 Prompt，都跑一遍对比基线，看哪些用例由对变错。

**根据指标定位问题**：Recall 低 → 优化切片、混合检索、查询改写；Recall 高但 MRR 低 → 加 Rerank；检索都对但忠实度低 → 改 Prompt（"只根据资料回答，没有就说不知道"）、降 temperature、要求标注引用。线上再看用户点赞点踩、引用点击率、"不知道"的比例。

**面试这样答：**我们把 RAG 拆成检索和生成两段评估。检索看 Recall@K、Hit@K 和 MRR，生成看忠实度和答案正确率，忠实度用大模型裁判把回答拆成陈述逐条判断是否有上下文依据。评估集有一百多条，覆盖直接查询、多段拼接、多轮指代和知识库没有的问题。每次改动都和基线对比：Recall 低就优化切片和混合检索，MRR 低就加 Rerank，忠实度低就改 Prompt 并要求标注引用。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `RagEval.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 110        # 打开这一天
node study-days/day.js 110 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java RagEval.java
```

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～6 行

```java
// RAG 评估：检索看召回率 / 命中率 / MRR，生成看忠实度（回答里的每句话能不能在检索到的上下文里找到依据）
public class RagEval {
    // 一条测试用例：问题、标准答案所在的文档（可能多篇）、检索返回的 Top-K
    record Case(String q, Set<String> relevant, List<String> retrieved) {}
```

#### 第 3 段 · 原文件第 8～17 行

```java
    static double recallAtK(Case c, int k) {
        long hit = c.retrieved().stream().limit(k).filter(c.relevant()::contains).count();
        return (double) hit / c.relevant().size();
    }
    static boolean hitAtK(Case c, int k) { return recallAtK(c, k) > 0; }
    // MRR：第一个相关文档排第几，排第 1 得 1 分，排第 3 得 1/3 分
    static double reciprocalRank(Case c) {
        for (int i = 0; i < c.retrieved().size(); i++) if (c.relevant().contains(c.retrieved().get(i))) return 1.0 / (i + 1);
        return 0;
    }
```

#### 第 4 段 · 原文件第 19～30 行

```java
    // 忠实度（简化版）：一句话的关键词全部出现在上下文里，才算有依据
    // 真实项目用大模型当裁判，逐句判断 supported / unsupported
    static double faithfulness(String answer, String context) {
        String[] sentences = answer.split("。");
        int supported = 0;
        for (String s : sentences) {
            boolean ok = Arrays.stream(s.split(" ")).filter(w -> !w.isBlank()).allMatch(context::contains);
            System.out.println("    " + (ok ? "✓ " : "✗ 无依据 ") + s.replace(" ", ""));
            if (ok) supported++;
        }
        return (double) supported / sentences.length;
    }
```

#### 第 5 段 · 原文件第 32～47 行

```java
    public static void main(String[] args) {
        List<Case> cases = List.of(
            new Case("HikariCP 默认最大连接数", Set.of("pool"), List.of("pool", "mysql", "thread")),
            new Case("事务为什么失效", Set.of("tx", "aop"), List.of("tx", "mvcc", "lock")),
            new Case("深分页怎么优化", Set.of("page"), List.of("index", "slowsql", "page")),
            new Case("Redis 持久化方式", Set.of("rdb"), List.of("cache", "lock", "mq")));
        int k = 3;
        double recall = 0, mrr = 0; int hits = 0;
        System.out.println("问题 | Recall@3 | Hit@3 | RR");
        for (Case c : cases) {
            double r = recallAtK(c, k), rr = reciprocalRank(c);
            recall += r; mrr += rr; if (hitAtK(c, k)) hits++;
            System.out.printf("%s | %.2f | %s | %.2f%n", c.q(), r, hitAtK(c, k) ? "✓" : "✗", rr);
        }
        int n = cases.size();
        System.out.printf("平均 Recall@3=%.3f  Hit@3=%.1f%%  MRR=%.3f%n", recall / n, hits * 100.0 / n, mrr / n);
```

#### 第 6 段 · 原文件第 49～55 行

```java
        // 生成阶段：检索对了，模型仍然可能编内容
        String context = "HikariCP 默认 maximumPoolSize 为 10，连接 超时 默认 30 秒";
        String answer = "HikariCP 默认 maximumPoolSize 为 10。连接 超时 默认 30 秒。官方 推荐 设置 为 CPU 核数 乘 4。";
        System.out.println("忠实度逐句检查：");
        System.out.printf("忠实度 = %.2f%n", faithfulness(answer, context));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
问题 | Recall@3 | Hit@3 | RR
HikariCP 默认最大连接数 | 1.00 | ✓ | 1.00
事务为什么失效 | 0.50 | ✓ | 1.00
深分页怎么优化 | 1.00 | ✓ | 0.33
Redis 持久化方式 | 0.00 | ✗ | 0.00
平均 Recall@3=0.625  Hit@3=75.0%  MRR=0.583
忠实度逐句检查：
    ✓ HikariCP默认maximumPoolSize为10
    ✓ 连接超时默认30秒
    ✗ 无依据 官方推荐设置为CPU核数乘4
忠实度 = 0.67
```

## 自测题（先作答，再点开答案）

### 1. 先作答

相关文档是 {tx, aop}，检索 Top-3 是 [tx, mvcc, lock]，Recall@3 是？

- A. 1.0
- B. 0.5
- C. 0.33

<details><summary>答案与解析</summary>

**正确答案：B**。两篇相关文档只召回了 tx 一篇，1 / 2 = 0.5。

</details>

### 2. 先作答

唯一的相关文档排在第 3 位，这条的倒数排名（RR）是？

- A. 3
- B. 1/3
- C. 0

<details><summary>答案与解析</summary>

**正确答案：B**。RR = 1 / 名次；MRR 是所有问题的 RR 取平均。

</details>

### 3. 先作答

检索 Recall 很高，但回答里经常出现资料里没有的内容，应该优先优化什么？

- A. 换 Embedding 模型
- B. 生成环节：Prompt 要求只依据资料、标注引用、降低 temperature
- C. 加大切片

<details><summary>答案与解析</summary>

**正确答案：B**。检索已经找对了，问题在生成环节的忠实度。

</details>

### 4. 先作答

评估集里要不要放"知识库里没有答案"的问题？

- A. 不要，会拉低分数
- B. 要，检验模型会不会老实说不知道

<details><summary>答案与解析</summary>

**正确答案：B**。拒答能力是控制幻觉的关键，没有这类用例就测不出来。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. RAG 为什么要分检索和生成两段评估？</summary>

只看最终答案不知道问题出在哪：检索没找到要优化召回，找到了还答错要优化生成。

</details>

<details><summary>2. Recall@K、Hit@K、MRR 分别看什么？</summary>

Recall@K 看相关文档召回了多少比例；Hit@K 看前 K 条有没有至少一篇相关；MRR 看第一个相关文档排得靠不靠前。

</details>

<details><summary>3. 忠实度怎么衡量？</summary>

把回答拆成独立陈述，用大模型裁判逐条判断能否被检索到的上下文支持，支持的比例就是忠实度。

</details>

## 动手任务

改造 `RagEval.java`：① 加上 `precisionAtK`，打印每条用例的 Precision@3 和平均值；② 新增一条"知识库里没有"的用例（relevant 为空集），想清楚 Recall 公式会遇到什么问题（除以 0），并单独处理：这类用例改为检查模型是否回答"不知道"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 RAG 评估。我会给你一组我项目的指标：Recall@5 = 0.92，MRR = 0.48，忠实度 = 0.71，正确率 = 0.66。请让我先分析问题最可能出在哪一环、优先做什么优化，然后你根据我的分析追问，最后点评我的诊断思路。不要直接告诉我答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 110 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day109](../Day109/README.md) ｜ [总目录](../INDEX.md) ｜ [Day111 →](../Day111/README.md)
