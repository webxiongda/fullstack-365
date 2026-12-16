# Day 108 · 混合检索 BM25 + 向量

> 第 16 周 · 企业级 RAG 原理 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-07（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能手写 BM25 和 RRF 融合，说清为什么要混合检索、为什么要重排

**为什么值得学**：纯向量检索在专有名词、错误码上经常翻车；"混合检索 + 重排"是 RAG 优化的标准答案，也是你 M6 项目的亮点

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
- `node study-days/day.js 108`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 108 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 108 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 108 天：混合检索 BM25 + 向量」，阶段目标：能手写 BM25 和 RRF 融合，说清为什么要混合检索、为什么要重排。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么要混合检索？
2. RRF 是什么？为什么用它？
3. 双塔和交叉编码器的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 余弦相似度 | 两个向量夹角的余弦，越接近 1 越像，见第 106 天 |
| 量纲 | 分数的取值范围和单位，BM25 无上限，余弦在 -1～1 |
| IDF | 逆文档频率：越少文档包含的词权重越高 |
| 交叉编码器 | 把问题和文档拼一起送进模型打分，准但慢 |
| ts_rank | PostgreSQL 全文检索的相关度打分函数 |
| <=> | pgvector 的余弦距离运算符，越小越像，见第 106 天 |
| ROW_NUMBER() OVER | 窗口函数：按指定顺序给每行编名次 1、2、3 |

结论：**向量检索懂"意思"，关键词检索懂"字面"，两个一起用再精排**，是目前 RAG 检索的主流做法。

|  | 关键词检索 BM25 | 向量检索 |
| --- | --- | --- |
| 擅长 | 专有名词、型号、错误码、人名，比如"HikariCP""ORA-00942" | 同义词、口语化表达，比如"连接不够用"≈"连接池耗尽" |
| 不擅长 | 换个说法就搜不到 | 精确字面匹配，罕见词向量学得不好 |
| 实现 | ES、PostgreSQL 全文检索 | pgvector、Milvus、ES 向量字段 |

**BM25 的三个直觉**（不用背公式）：

- **词频有上限**：一个词在文档里出现越多越相关，但出现 10 次不会比 3 次好太多（参数 k1 控制饱和速度）。
- **稀有词更值钱**（IDF）：所有文档都有的"的""最大"权重低，只有一篇有的"HikariCP"权重高。今天的代码里 d1 因为命中 HikariCP 排第一。
- **长文档要惩罚**（参数 b）：长文档天然包含更多词，要按长度做归一化。

**怎么融合两路结果**：BM25 分数可能是 2.3（今天代码里 d1 是 2.317），余弦最多是 1，量纲不同，直接相加不行。常用 **RRF（倒数排名融合）**：只看名次，每路贡献 `1 / (k + 名次)`，k 通常取 60。两路都排前面的文档得分最高。优点是不用调权重、对分数分布不敏感；也可以先把分数归一化再加权求和，但要调参。

**为什么还要重排（Rerank）**：

|  | 双塔（Embedding） | 交叉编码器（Rerank 模型） |
| --- | --- | --- |
| 怎么算 | 问题、文档**分别**算向量再比 | 问题和文档**拼在一起**输入模型打分 |
| 准确度 | 一般 | 高，能看到词与词之间的关系 |
| 速度 | 快，文档向量可以提前算好 | 慢，每对都要现算 |
| 用法 | 粗召回，从百万条里找 Top-50 | 精排，把 Top-50 重排后取 Top-5 |

所以标准链路是：**多路召回（各取 Top-20～50）→ RRF 融合去重 → Rerank 精排 → 取 Top-3～5 拼进 Prompt**。Rerank 还可以设分数阈值，都不相关时让模型回答"不知道"，减少幻觉。Rerank 会增加一两百毫秒延迟和费用，要在评估集上确认收益。

```
-- PostgreSQL 一条 SQL 里同时做两路召回（示意）
WITH kw AS (SELECT id, ROW_NUMBER() OVER (ORDER BY ts_rank(tsv, q) DESC) AS r
            FROM chunk, plainto_tsquery('simple', :text) q WHERE tsv @@ q LIMIT 20),
     vec AS (SELECT id, ROW_NUMBER() OVER (ORDER BY embedding <=> :vec) AS r
            FROM chunk ORDER BY embedding <=> :vec LIMIT 20)
SELECT id, SUM(1.0 / (60 + r)) AS rrf FROM (SELECT * FROM kw UNION ALL SELECT * FROM vec) t
GROUP BY id ORDER BY rrf DESC LIMIT 20;
```

**面试这样答：**纯向量检索对专有名词和错误码不敏感，纯关键词检索不懂同义词，所以我们做混合检索：BM25 和向量两路各召回 Top-20，用 RRF 按名次融合，避免两种分数量纲不同的问题；再用交叉编码器 Rerank 精排取 Top-5，并设分数阈值，都不相关就拒答。双塔模型负责从海量数据里快速粗召回，交叉编码器负责在少量候选上精排，兼顾速度和准确度。上线前用评估集对比，确认命中率提升后再开启。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `HybridSearch.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 108        # 打开这一天
node study-days/day.js 108 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java HybridSearch.java
```

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.stream.*;
```

#### 第 2 段 · 原文件第 4～13 行

```java
// 混合检索：BM25（关键词）+ 向量（语义）两路召回，用 RRF 按名次融合
public class HybridSearch {
    // 文档已分好词（中文真实项目用 IK / jieba 分词，或直接用 ES / PG 全文检索）
    static final Map<String, String> DOCS = new LinkedHashMap<>();
    static {
        DOCS.put("d1", "HikariCP 连接池 默认 最大 连接数 是 10");
        DOCS.put("d2", "数据库 连接 不够用 时 请求 会 排队 等待 超时");
        DOCS.put("d3", "线程池 核心 线程数 与 最大 线程数 的 区别");
        DOCS.put("d4", "MySQL 最大 连接数 max_connections 默认 151");
    }
```

#### 第 3 段 · 原文件第 15～30 行

```java
    // BM25：词在本文出现越多越相关（有上限 k1），越稀有的词权重越高（IDF），长文档要惩罚（b）
    static Map<String, Double> bm25(String query) {
        double k1 = 1.2, b = 0.75;
        Map<String, List<String>> tokens = new LinkedHashMap<>();
        DOCS.forEach((id, text) -> tokens.put(id, List.of(text.split(" "))));
        double avgLen = tokens.values().stream().mapToInt(List::size).average().orElse(1);
        int n = DOCS.size();
        Map<String, Double> scores = new LinkedHashMap<>();
        for (var e : tokens.entrySet()) {
            double s = 0;
            for (String q : query.split(" ")) {
                long tf = e.getValue().stream().filter(q::equals).count();
                long df = tokens.values().stream().filter(t -> t.contains(q)).count();
                double idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
                s += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * e.getValue().size() / avgLen));
            }
```

#### 第 4 段 · 原文件第 31～34 行

```java
            if (s > 0) scores.put(e.getKey(), s);
        }
        return scores;
    }
```

#### 第 5 段 · 原文件第 36～39 行

```java
    static List<String> rank(Map<String, Double> scores) {
        return scores.entrySet().stream().sorted(Map.Entry.<String, Double>comparingByValue().reversed())
            .map(Map.Entry::getKey).limit(3).collect(Collectors.toList()); // 每路只取 Top-3
    }
```

#### 第 6 段 · 原文件第 41～47 行

```java
    // RRF：只看名次不看分数，score = Σ 1 / (k + 名次)，k 一般取 60
    static Map<String, Double> rrf(List<List<String>> rankings, int k) {
        Map<String, Double> fused = new HashMap<>();
        for (List<String> r : rankings)
            for (int i = 0; i < r.size(); i++) fused.merge(r.get(i), 1.0 / (k + i + 1), Double::sum);
        return fused;
    }
```

#### 第 7 段 · 原文件第 49～54 行

```java
    public static void main(String[] args) {
        String query = "HikariCP 最大 连接数";
        Map<String, Double> kw = bm25(query);
        List<String> kwRank = rank(kw);
        System.out.println("BM25 排名：");
        kwRank.forEach(id -> System.out.printf("  %s %.3f  %s%n", id, kw.get(id), DOCS.get(id)));
```

#### 第 8 段 · 原文件第 56～59 行

```java
        // 向量路：假设 Embedding 余弦得分如下（真实项目来自向量库），语义上 d2 也很相关
        Map<String, Double> vec = Map.of("d2", 0.86, "d1", 0.81, "d4", 0.74, "d3", 0.52);
        List<String> vecRank = rank(vec);
        System.out.println("向量排名：" + vecRank);
```

#### 第 9 段 · 原文件第 61～66 行

```java
        // 两路分数量纲不同（本例 d1 的 BM25 是 2.317，余弦最多是 1），不能直接相加，所以用名次融合
        Map<String, Double> fused = rrf(List.of(kwRank, vecRank), 60);
        System.out.println("RRF 融合：");
        List<String> candidates = fused.entrySet().stream().sorted(Map.Entry.<String, Double>comparingByValue().reversed())
            .map(Map.Entry::getKey).toList();
        candidates.forEach(id -> System.out.printf("  %s %.5f%n", id, fused.get(id)));
```

#### 第 10 段 · 原文件第 68～73 行

```java
        // 精排：把"问题 + 候选文档"成对交给 Rerank 模型打分（这里用固定分数模拟），取前 2 条进 Prompt
        Map<String, Double> rerank = Map.of("d1", 0.97, "d4", 0.41, "d2", 0.63, "d3", 0.05);
        System.out.println("Rerank 后进 Prompt：" + candidates.stream()
            .sorted(Comparator.comparingDouble((String id) -> rerank.get(id)).reversed()).limit(2).toList());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
BM25 排名：
  d1 2.317  HikariCP 连接池 默认 最大 连接数 是 10
  d4 1.143  MySQL 最大 连接数 max_connections 默认 151
  d3 0.347  线程池 核心 线程数 与 最大 线程数 的 区别
向量排名：[d2, d1, d4]
RRF 融合：
  d1 0.03252
  d4 0.03200
  d2 0.01639
  d3 0.01587
Rerank 后进 Prompt：[d1, d2]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

用户搜错误码"ORA-00942"，哪路检索更可能找到？

- A. 向量检索
- B. BM25 关键词检索
- C. 两者一样

<details><summary>答案与解析</summary>

**正确答案：B**。错误码是罕见的精确字面，向量模型学得不好，关键词检索最擅长。

</details>

### 2. 先作答

BM25 分数是 2.3，余弦是 0.86，为什么不直接相加融合？

- A. 量纲不同，BM25 会压倒向量分
- B. 相加太慢
- C. Java 不支持 double 相加

<details><summary>答案与解析</summary>

**正确答案：A**。分数范围不同，直接相加等于让一路说了算。RRF 只看名次，回避了这个问题。

</details>

### 3. 先作答

RRF 中 k = 60，文档在两路都排第 1，得分是？

- A. 2 / 61
- B. 1 / 61
- C. 2 / 60

<details><summary>答案与解析</summary>

**正确答案：A**。每路贡献 1 / (60 + 1)，两路相加是 2 / 61，约 0.0328。

</details>

### 4. 先作答

为什么不直接用 Rerank 模型对全库百万条文档排序？

- A. Rerank 不准
- B. 交叉编码器每对都要现算，百万条太慢太贵
- C. Rerank 不支持中文

<details><summary>答案与解析</summary>

**正确答案：B**。交叉编码器准但慢，只适合在粗召回后的几十条候选上精排。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么要混合检索？</summary>

向量检索懂语义但对专有名词、错误码不敏感；BM25 擅长字面匹配但不懂同义词。两路互补，用 RRF 融合。

</details>

<details><summary>2. RRF 是什么？为什么用它？</summary>

倒数排名融合，每路贡献 1/(k+名次)，k 常取 60；只看名次不看分数，不受两路分数量纲不同影响，也不用调权重。

</details>

<details><summary>3. 双塔和交叉编码器的区别？</summary>

双塔分别编码问题和文档，快、可预计算，用于粗召回；交叉编码器把两者拼在一起打分，准但慢，用于对少量候选精排。

</details>

## 动手任务

改造 `HybridSearch.java`：① 实现"分数归一化后加权求和"的融合方式（min-max 归一化，BM25 权重 0.3、向量 0.7），和 RRF 结果对比打印；② 把 Rerank 阈值设为 0.5，低于阈值的候选丢掉，如果一个都不剩就打印"知识库中没有相关内容"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 RAG 的混合检索和重排。请扮演面试官，给我一个线上问题："用户搜产品型号 X-2000 总是搜不到，但搜『那款便宜的扫地机』能搜到"。让我分析原因并给出方案，然后追问融合方式和 Rerank 的成本问题。一次只问一个，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 108 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day107](../Day107/README.md) ｜ [总目录](../INDEX.md) ｜ [Day109 →](../Day109/README.md)
