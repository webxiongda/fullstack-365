# Day 325 · 场景题：技术选型

> 第 47 周 · 面试冲刺（二） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-11-10（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用"约束 → 候选 → 加权对比 → 风险和退路 → 验证"答技术选型题，能说清 MQ、向量库等常见选型的取舍

**为什么值得学**：选型题考的是判断力，高级岗和总监面必问；只说"A 比 B 好"不说约束和代价，会被认为没做过决策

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
- `node study-days/day.js 325`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 325 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 325 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 325 天：场景题：技术选型」，阶段目标：用"约束 → 候选 → 加权对比 → 风险和退路 → 验证"答技术选型题，能说清 MQ、向量库等常见选型的取舍。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 技术选型的五步框架？
2. Kafka、RocketMQ、RabbitMQ 怎么选？
3. 团队对选型有分歧怎么办？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| HNSW | 向量索引：多层“近邻图”，像跳表一样从上层粗找到下层细找 |
| pgvector / Milvus | 前者是 PostgreSQL 的向量插件，后者是独立的向量数据库 |
| SEO | 让搜索引擎能抓到并排好名次，要求 HTML 里直接有内容 |
| CSR / SSR / SSG | 浏览器渲染 / 服务器每次渲染 / 构建时提前生成静态页 |
| PoC | 概念验证：用小规模真实数据先试一遍再决定 |
| 灰度 | 新版本先给一小部分流量，没问题再逐步放大 |
| ADR | 架构决策记录：写下当时的选项、选择和理由 |

**先说结论**：**没有最好的技术，只有在当前约束下最合适的**。选型题的标准答案永远从"看场景"开始，以"怎么验证、怎么退回"结束。

**五步框架**：① 先说约束（数据量、QPS、团队熟悉度、运维能力、预算、上线时间）→ ② 列 2～3 个候选 → ③ 先排除不满足硬约束的候选（一票否决项，比如业务必须有死信队列，没有的直接出局），再按维度加权打分（今天的代码）→ ④ 说风险和退路（选错了换的成本有多大）→ ⑤ 说怎么验证（PoC、压测、灰度）。

**常见选型速查**

| 场景 | 候选 | 怎么选 |
| --- | --- | --- |
| 消息队列 | Kafka / RocketMQ / RabbitMQ | 日志、埋点等超高吞吐选 Kafka；业务消息要事务消息、延迟消息、重试死信选 RocketMQ；量小、路由复杂、团队熟悉选 RabbitMQ |
| 向量库 | pgvector / Milvus / Elasticsearch | 百万级以内、想少一套运维选 pgvector；千万级以上、需要多种索引选 Milvus；已经有 ES 又要关键词 + 向量混合检索选 ES |
| 缓存一致性 | 先更新库再删缓存 / 延迟双删 / 订阅 binlog | 大多数场景先更新库再删缓存；对一致性要求高用 binlog 订阅异步删除，代价是多一套组件 |
| 渲染方式 | CSR / SSR / SSG | 后台系统 CSR；需要 SEO 和首屏的内容页 SSR；内容基本不变的文档站 SSG |
| 架构 | 单体 / 微服务 | 团队 10 人以下、业务还在变，先模块化单体；团队变大、模块发布节奏不同再拆 |

**连环追问链**（起点："你的项目为什么用 pgvector，不用 Milvus"）

| 层 | 追问 | 答题要点 |
| --- | --- | --- |
| 1 | 为什么选它？ | 说约束：文档块约【N】万条、团队一个人、已有 PostgreSQL，少一套组件少一份运维 |
| 2 | 它的瓶颈在哪？ | 数据量到千万级时 HNSW 索引内存占用大、构建慢，过滤条件多时召回率下降 |
| 3 | 到什么时候会换？ | 给出可量化的触发条件：数据量超过【X】、P99 检索延迟超过【Y ms】 |
| 4 | 换的成本怎么降？ | 代码里抽象 VectorStore 接口，业务只依赖接口；双写一段时间对比召回率再切换 |
| 5 | 团队有人坚持要用 Milvus 怎么办？ | 不争论好坏，拿同一份评估集做 PoC 对比效果、延迟和运维成本，用数据决定，并写进 ADR |

**面试这样答：**"选型我先看约束。我们文档块在百万以内，团队只有我一个后端，已经在用 PostgreSQL，所以选 pgvector，少一套组件。它的瓶颈是数据到千万级后索引内存和构建时间，所以我定了触发条件：数据量超过【X】或 P99 检索超过【Y ms】就评估迁移 Milvus。代码里检索抽象成 VectorStore 接口，迁移时双写对比，再灰度切换。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `TechPick.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 325        # 打开这一天
node study-days/day.js 325 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java TechPick.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～6 行

```java
// 技术选型的"加权打分表"：把拍脑袋变成可讨论的数字
// 场景：AI 知识库的"文档入库异步任务"要选一个消息队列
public class TechPick {
    record Criterion(String name, int weight) {}
```

#### 第 3 段 · 原文件第 8～21 行

```java
    public static void main(String[] args) {
        // 权重由业务决定：入库任务每秒只有百级，最看重重试 / 死信和运维成本
        List<Criterion> cs = List.of(
                new Criterion("吞吐上限", 20),
                new Criterion("延迟 / 重试 / 死信", 25),
                new Criterion("运维成本", 25),
                new Criterion("团队熟悉度", 20),
                new Criterion("社区与云托管", 10));
        // 每项 1～5 分，分数要能说出依据，不能凭感觉
        Map<String, int[]> scores = new LinkedHashMap<>();
        scores.put("Kafka", new int[]{5, 2, 2, 3, 5});
        scores.put("RocketMQ", new int[]{4, 5, 3, 3, 4});
        scores.put("RabbitMQ", new int[]{3, 4, 4, 4, 3});
        scores.put("Redis Stream", new int[]{3, 2, 5, 5, 4});
```

#### 第 4 段 · 原文件第 23～32 行

```java
        int totalW = cs.stream().mapToInt(Criterion::weight).sum();
        System.out.println("权重合计：" + totalW);
        List<Map.Entry<String, Double>> result = new ArrayList<>();
        for (var e : scores.entrySet()) {
            double sum = 0;
            for (int i = 0; i < cs.size(); i++) sum += cs.get(i).weight() * e.getValue()[i];
            result.add(Map.entry(e.getKey(), sum / totalW)); // 加权平均，满分 5
        }
        result.sort(Map.Entry.<String, Double>comparingByValue().reversed());
        for (var r : result) System.out.printf("%-12s %.2f%n", r.getKey(), r.getValue());
```

#### 第 5 段 · 原文件第 34～45 行

```java
        // 敏感性检查：如果业务变成"每秒十万级日志"，吞吐权重拉高，结论会不会变？
        int[] w2 = {50, 5, 15, 10, 20};
        String best = null;
        double bestScore = -1;
        for (var e : scores.entrySet()) {
            double sum = 0;
            for (int i = 0; i < w2.length; i++) sum += w2[i] * e.getValue()[i];
            if (sum / 100 > bestScore) { bestScore = sum / 100; best = e.getKey(); }
        }
        System.out.printf("换成日志场景后第一名：%s %.2f%n", best, bestScore);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
权重合计：100
RocketMQ     3.80
Redis Stream 3.75
RabbitMQ     3.70
Kafka        3.10
换成日志场景后第一名：Kafka 4.20
```

## 自测题（先作答，再点开答案）

### 1. 先作答

回答技术选型题，第一句话最好说什么？

- A. "我觉得 Kafka 最好"
- B. "先看场景约束：数据量、QPS、团队和运维能力"
- C. "大厂都用 Kafka"

<details><summary>答案与解析</summary>

**正确答案：B**。选型的前提是约束，不先说约束，后面所有结论都站不住。

</details>

### 2. 先作答

TechPick 中，入库任务场景排第一的是 RocketMQ；把权重整组换成日志场景（吞吐 50、重试死信 5、运维 15、熟悉度 10、社区 20）后第一名变成？

- A. RocketMQ
- B. Kafka
- C. RabbitMQ

<details><summary>答案与解析</summary>

**正确答案：B**。权重反映业务重点，日志场景最看重吞吐，Kafka 得分最高。这就是敏感性检查：约束一变，结论跟着变。

</details>

### 3. 先作答

加权打分后前两名只差 0.05 分，应该怎么决定？

- A. 选分高的，0.05 也是赢
- B. 看有没有一票否决项（如缺死信队列），再用 PoC 验证
- C. 随便选一个

<details><summary>答案与解析</summary>

**正确答案：B**。分数接近说明差别不在打分维度上，要看硬约束和实测数据。

</details>

### 4. 先作答

怎么降低"选错技术"的代价？

- A. 选最流行的就不会错
- B. 业务代码依赖抽象接口，迁移时双写对比、灰度切换
- C. 一开始就把所有候选都接上

<details><summary>答案与解析</summary>

**正确答案：B**。可替换的设计让选型从"一次定终身"变成"可以低成本纠正"。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 技术选型的五步框架？</summary>

约束 → 2～3 个候选 → 加权对比 → 风险和退路 → PoC / 压测 / 灰度验证。

</details>

<details><summary>2. Kafka、RocketMQ、RabbitMQ 怎么选？</summary>

超高吞吐日志选 Kafka；业务消息要事务、延迟、死信选 RocketMQ；量小、路由灵活、团队熟悉选 RabbitMQ。

</details>

<details><summary>3. 团队对选型有分歧怎么办？</summary>

不争论好坏，用同一份评估集做 PoC，对比效果、延迟、运维成本，用数据决定并写进 ADR。

</details>

## 动手任务

① 挑你主线项目里的一个真实选型（向量库、缓存、MQ 任选），在 `docs/adr-001.md` 按五步框架写一份 ADR。② 把你的候选和打分填进 `TechPick.java` 跑一遍，再改一组权重做敏感性检查，把两次结果都写进 ADR。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是百度的技术总监。请问我"你的 YokeAgent为什么用现在的向量库 / 消息队列"，然后连环追问：瓶颈在哪 → 什么时候换 → 换的成本 → 团队有人反对怎么办。一次一个问题。我如果只说优点不说代价，或者没有给出可量化的触发条件，请直接指出，不要替我回答。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 325 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day324](../Day324/README.md) ｜ [总目录](../INDEX.md) ｜ [Day326 →](../Day326/README.md)
