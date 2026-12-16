# Day 138 · Rerank 重排

> 第 20 周 · Embedding 与向量检索 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-07（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：说清 Rerank 为什么比向量召回准、为什么只能用在少量候选上，会用重排分数做"答不了就说不知道"的阈值

**为什么值得学**：召回决定"能不能找到"，Rerank 决定"前几条准不准"，直接影响大模型答案质量；RAG 面试里"怎么提升检索精度"，Rerank 是必答项

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 双塔和交叉编码器的区别？
2. Rerank 在 RAG 里怎么用？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Rerank 重排 | 召回之后，用更准但更慢的模型给候选重新打分排序 |
| 双塔 Bi-Encoder | 问题和文档分别变向量再比相似度；文档向量可提前算好，所以快 |
| 交叉编码器 | 把"问题 + 文档"拼在一起送进模型直接打相关分；看得见两边每个词的关系，准但每对都要算 |
| P@k | 前 k 条结果里有几条是真正相关的 |
| 相关性阈值 | 重排最高分都低于它，就认为知识库里没有答案 |

#### 1. 双塔和交叉编码器的区别

|  | 双塔（Embedding） | 交叉编码器（Reranker） |
| --- | --- | --- |
| 怎么算 | 问题和文档各自编码成向量，再算余弦 | 问题 + 文档拼在一起过模型，输出一个相关分 |
| 看到什么 | 文档向量提前算好，看不到问题 | 注意力能看到问题和文档每个词之间的关系 |
| 速度 | 查询时一次矩阵乘法 | 每个候选跑一次模型，100 个候选就 100 次 |
| 用在哪 | 从百万条里粗召回 | 对几十条候选精排 |

#### 2. 两阶段检索

先粗召回 20～50 条（快），再 Rerank 出前 3～5 条给大模型（准）。今天代码里召回顺序是 d2、d5、d1、d6，前两条都不相关，P@2 = 0；重排后 d1、d6 排前二，P@2 = 1.0。

#### 3. 用阈值做拒答

重排最高分低于阈值（如 0.5），说明知识库里没有相关内容，直接回答"不知道"，不要硬让模型编。阈值用无答案题在评测集上定。另外重排后前几条经常是同一段被切成的相邻块，可以用 MMR 在相关性和多样性之间取平衡。

**面试这样答：**召回用双塔，快但粗；Rerank 用交叉编码器，把问题和文档拼一起过模型直接打分，准但慢，所以只对召回出来的 20～50 条候选精排，取前 3～5 条给模型。重排最高分低于阈值就直接回答不知道，减少幻觉；阈值在评测集上定。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day138Rerank.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 138        # 打开这一天
node study-days/day.js 138 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day138Rerank.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day138Rerank {
    record Cand(String id, double score) {}
```

#### 第 3 段 · 原文件第 6～10 行

```java
    static double pAt(List<Cand> list, int k, Set<String> rel) {
        int hit = 0;
        for (int i = 0; i < k && i < list.size(); i++) if (rel.contains(list.get(i).id())) hit++;
        return (double) hit / k;
    }
```

#### 第 4 段 · 原文件第 12～24 行

```java
    public static void main(String[] args) {
        Set<String> rel = Set.of("d1", "d6");
        List<Cand> before = List.of(
            new Cand("d2", 0.88), new Cand("d5", 0.81), new Cand("d1", 0.79), new Cand("d6", 0.70));
        Map<String, Double> cross = Map.of("d1", 0.92, "d6", 0.85, "d2", 0.41, "d5", 0.30);
        List<Cand> after = new ArrayList<>(before);
        after.sort((a, b) -> Double.compare(cross.get(b.id()), cross.get(a.id())));
        System.out.printf("before P@2=%.1f%n", pAt(before, 2, rel));
        System.out.printf("after  P@2=%.1f order=%s%n", pAt(after, 2, rel), after.stream().map(Cand::id).toList());
        double maxScore = 0.28; // "发票怎么开" 的最高重排分
        System.out.println(maxScore < 0.5 ? "answer: 不知道：知识库里没有找到相关内容。" : "answer: 交给模型生成");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
before P@2=0.0
after  P@2=1.0 order=[d1, d6, d2, d5]
answer: 不知道：知识库里没有找到相关内容。
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码重排前后 P@2 分别是？

- A. 0.0 和 1.0
- B. 0.5 和 1.0
- C. 1.0 和 1.0

<details><summary>答案与解析</summary>

**正确答案：A**。召回前二是 d2、d5 都不相关；重排后 d1、d6 排前二，都相关。

</details>

### 2. 先作答

为什么不直接用交叉编码器从 100 万条文档里检索？

- A. 交叉编码器不准
- B. 每个候选都要和问题一起跑一次模型，太慢
- C. 不支持中文

<details><summary>答案与解析</summary>

**正确答案：B**。交叉编码器每个候选一次推理，只适合精排少量候选。

</details>

### 3. 先作答

重排最高分 0.28、阈值 0.5，系统应该？

- A. 把前 3 条交给模型生成
- B. 回答"知识库里没有找到相关内容"
- C. 把阈值降到 0.2

<details><summary>答案与解析</summary>

**正确答案：B**。最高分低于阈值说明没有相关资料，直接拒答减少幻觉。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 双塔和交叉编码器的区别？</summary>

双塔分别编码问题和文档再算相似度，文档向量可离线算，快但粗；交叉编码器把问题和文档拼一起过模型打分，准但每对都要算，只能精排少量候选。

</details>

<details><summary>2. Rerank 在 RAG 里怎么用？</summary>

召回 20～50 条 → Rerank → 取前 3～5 条给大模型；最高分低于阈值就回答没找到，阈值在评测集上定。

</details>

## 动手任务

1. 运行代码，把 d6 从 before 里删掉，观察 after 的 P@2。
2. 把阈值改成 0.2，观察输出变化并写出风险。
3. 用两行写出为什么 Rerank 不能替代召回。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 RAG 面试官。一次问一个问题：双塔和交叉编码器区别、两阶段检索怎么定候选数、Rerank 分数怎么做拒答、MMR 解决什么。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 138 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day137](../Day137/README.md) ｜ [总目录](../INDEX.md) ｜ [Day139 →](../Day139/README.md)
