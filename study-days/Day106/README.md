# Day 106 · Embedding 与向量相似度

> 第 16 周 · 企业级 RAG 原理 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-05（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：理解 Embedding 是什么，能手写余弦相似度和 Top-K 检索，说清余弦、点积、欧氏距离的区别

**为什么值得学**：RAG 的第一步就是向量检索；"为什么用余弦""向量维度怎么选""换模型要做什么"是 AI 应用岗的基础题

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
- `node study-days/day.js 106`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 106 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 106 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 106 天：Embedding 与向量相似度」，阶段目标：理解 Embedding 是什么，能手写余弦相似度和 Top-K 检索，说清余弦、点积、欧氏距离的区别。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么文本检索常用余弦相似度？
2. 换 Embedding 模型要做什么？
3. HNSW 是什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| ANN | 近似最近邻：牺牲一点准确率，换来毫秒级找相似向量 |
| HNSW | 多层"邻居图"索引，从上层粗跳到下层细找，像跳表 |
| IVF | 先把向量聚成若干簇，只在最近的几个簇里查 |
| Milvus / ES | Milvus 是专门的向量数据库；ES 是搜索引擎，也支持向量 |
| <=> / <-> / <#> | pgvector 运算符：余弦距离 / 欧氏距离 / 负内积 |
| :q | SQL 里的命名占位符，执行时填入查询向量，防注入 |
| vector_cosine_ops | 建 HNSW 索引时指定"按余弦距离"建 |
| 余弦距离 | = 1 - 余弦相似度：相似度越大越像，距离越小越像 |

#### 核心讲解

结论：**Embedding 就是把一段文字变成一串数字（向量）**，意思相近的文字，向量的方向也相近。检索时把问题也变成向量，找方向最接近的文档。

可以把向量想成"每个维度代表一个隐含特征"的打分表。今天的代码用 4 维假向量 [Java, 前端, 数据库, 美食] 演示，真实模型一般是 768～3072 维，每一维的含义人看不懂，但距离关系是有意义的。

| 度量 | 公式直觉 | 特点 |
| --- | --- | --- |
| **余弦相似度** | 点积 ÷ 两个长度的乘积 | 只看方向不看长度，范围 -1～1，文本检索最常用 |
| **点积** | 对应位置相乘再相加 | 计算最快；向量**归一化**（长度变成 1）后就等于余弦 |
| **欧氏距离 L2** | 两点之间的直线距离 | 越小越相似，受长度影响；归一化后和余弦排序一致 |

**为什么文本多用余弦**：一篇长文和一句短话可能讲的是同一件事，向量长度差很多但方向接近。余弦只看方向，更符合"意思像不像"。大多数 Embedding 模型输出时已经归一化，这时直接用点积，速度更快、结果一样。

**向量库怎么查得快**：几百万条向量逐条算余弦太慢，向量库用**近似最近邻（ANN）**索引，牺牲一点准确率换速度：

- **HNSW**：多层图，从稀疏的上层快速跳到目标附近，再在下层精找。查询快、召回高，内存占用大。pgvector、Milvus、ES 都支持。
- **IVF**：先把向量聚成若干簇，查询时只搜最近的几个簇。建索引要先有数据，内存省。

```
-- pgvector：<=> 是余弦距离（1 - 余弦相似度），<-> 是 L2，<#> 是负的内积
CREATE TABLE chunk (id BIGSERIAL PRIMARY KEY, content TEXT, embedding VECTOR(1024));
CREATE INDEX ON chunk USING hnsw (embedding vector_cosine_ops);
SELECT id, content, 1 - (embedding <=> :q) AS score
FROM chunk ORDER BY embedding <=> :q LIMIT 5;
```

在 Spring AI 里对应的是 `EmbeddingModel`（把文字变向量）和 `VectorStore`（存和查），PgVectorStore 等实现的配置项以官方文档为准。

**三个面试追问**：

- **问题和文档必须用同一个模型**向量化。不同模型的向量空间不同，维度都可能不一样，混用结果没意义。
- **换 Embedding 模型要全量重建**：所有文档重新向量化，建新索引，切流量后再删旧的。所以表里要记录 `embedding_model` 字段。
- **维度不是越高越好**：维度高表达更细，但存储和计算成本线性上涨。选型看中文效果评测、成本和延迟。

**面试这样答：**Embedding 把文本映射成高维向量，语义相近的文本方向相近。检索时把问题也向量化，用余弦相似度找最接近的文档；余弦只看方向不看长度，适合文本，向量归一化后可以直接用点积提速。数据量大时用 HNSW 这类近似最近邻索引。要注意问题和文档必须用同一个模型，换模型要全量重建索引，所以我会在表里记录向量所用的模型和版本。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `CosineSearch.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 106        # 打开这一天
node study-days/day.js 106 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java CosineSearch.java
```

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～6 行

```java
// 向量检索最小版：余弦相似度 + 归一化 + Top-K
// 真实 Embedding 有 768～3072 维，这里用 4 维假向量，维度含义大致是 [Java, 前端, 数据库, 美食]
public class CosineSearch {
    record Doc(String title, double[] vec) {}
```

#### 第 3 段 · 原文件第 8～13 行

```java
    static double dot(double[] a, double[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) s += a[i] * b[i];
        return s;
    }
    static double norm(double[] a) { return Math.sqrt(dot(a, a)); }
```

#### 第 4 段 · 原文件第 15～19 行

```java
    // 余弦 = 点积 / (长度 × 长度)，只看方向，不看长度
    static double cosine(double[] a, double[] b) {
        if (a.length != b.length) throw new IllegalArgumentException("维度不一致：" + a.length + " vs " + b.length);
        return dot(a, b) / (norm(a) * norm(b));
    }
```

#### 第 5 段 · 原文件第 21～25 行

```java
    // 归一化：长度变成 1，之后点积就等于余弦，向量库常用这招提速
    static double[] normalize(double[] a) {
        double n = norm(a);
        return Arrays.stream(a).map(x -> x / n).toArray();
    }
```

#### 第 6 段 · 原文件第 27～31 行

```java
    static double l2(double[] a, double[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) s += (a[i] - b[i]) * (a[i] - b[i]);
        return Math.sqrt(s);
    }
```

#### 第 7 段 · 原文件第 33～39 行

```java
    public static void main(String[] args) {
        List<Doc> docs = List.of(
            new Doc("Spring Bean 生命周期", new double[]{0.9, 0.1, 0.2, 0.0}),
            new Doc("React Hooks 原理", new double[]{0.1, 0.9, 0.0, 0.0}),
            new Doc("MySQL 索引与 JVM 调优", new double[]{0.6, 0.0, 0.7, 0.0}),
            new Doc("成都火锅推荐", new double[]{0.0, 0.0, 0.0, 1.0}));
        double[] query = {0.8, 0.0, 0.3, 0.0}; // "Java 后端怎么优化性能"
```

#### 第 8 段 · 原文件第 41～44 行

```java
        System.out.println("按余弦相似度排序：");
        docs.stream()
            .sorted(Comparator.comparingDouble((Doc d) -> cosine(query, d.vec())).reversed())
            .forEach(d -> System.out.printf("  %.4f  %s%n", cosine(query, d.vec()), d.title()));
```

#### 第 9 段 · 原文件第 46～48 行

```java
        // 方向相同、长度不同：余弦为 1，欧氏距离却很大
        double[] shortV = {1, 1, 0, 0}, longV = {5, 5, 0, 0};
        System.out.printf("同方向不同长度：cos=%.4f  L2=%.4f%n", cosine(shortV, longV), l2(shortV, longV));
```

#### 第 10 段 · 原文件第 50～52 行

```java
        // 归一化后：点积 == 余弦
        double[] q = normalize(query), d0 = normalize(docs.get(0).vec());
        System.out.printf("归一化后点积=%.4f  原始余弦=%.4f%n", dot(q, d0), cosine(query, docs.get(0).vec()));
```

#### 第 11 段 · 原文件第 54～61 行

```java
        // 不同模型的向量不能混用：维度都可能不一样
        try {
            cosine(query, new double[]{0.1, 0.2, 0.3});
        } catch (IllegalArgumentException e) {
            System.out.println("报错：" + e.getMessage());
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
按余弦相似度排序：
  0.9844  Spring Bean 生命周期
  0.8759  MySQL 索引与 JVM 调优
  0.1034  React Hooks 原理
  0.0000  成都火锅推荐
同方向不同长度：cos=1.0000  L2=5.6569
归一化后点积=0.9844  原始余弦=0.9844
报错：维度不一致：4 vs 3
```

## 自测题（先作答，再点开答案）

### 1. 先作答

向量 [1, 1] 和 [5, 5] 的余弦相似度是？

- A. 0.2
- B. 1.0
- C. 5.0

<details><summary>答案与解析</summary>

**正确答案：B**。方向完全相同，余弦为 1。长度不同只影响欧氏距离。

</details>

### 2. 先作答

Embedding 模型输出的向量都已经归一化，检索时用哪个度量最省计算？

- A. 余弦相似度
- B. 点积
- C. 欧氏距离

<details><summary>答案与解析</summary>

**正确答案：B**。归一化后长度都是 1，点积就等于余弦，还省掉了求长度的开方。

</details>

### 3. 先作答

文档用模型 A 向量化入库，问题用模型 B 向量化来检索，结果会怎样？

- A. 效果略差
- B. 结果没有意义，甚至维度不匹配直接报错
- C. 效果更好，两个模型互补

<details><summary>答案与解析</summary>

**正确答案：B**。不同模型的向量空间不同，必须用同一个模型。今天的代码演示了维度不一致时的报错。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么文本检索常用余弦相似度？</summary>

余弦只看方向不看长度，长文短文讲同一件事也能匹配上；向量归一化后点积等于余弦，可以直接用点积提速。

</details>

<details><summary>2. 换 Embedding 模型要做什么？</summary>

所有文档重新向量化并重建索引，新旧并行切流量；表里要记录向量所用的模型和版本。

</details>

<details><summary>3. HNSW 是什么？</summary>

一种近似最近邻索引，多层图结构，上层快速跳跃、下层精确查找，查询快召回高，代价是内存占用大。

</details>

## 动手任务

改造 `CosineSearch.java`：① 加一个 `topK(double[] query, List docs, int k, double minScore)`，只返回相似度不低于 minScore 的前 k 条；② 问题改成 [0, 0, 0, 0.9]（"附近有什么好吃的"），设 minScore = 0.5，观察只返回火锅那条；③ 再问 [0.3, 0.3, 0.3, 0.3]，思考为什么"什么都沾一点"的问题检索效果差。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 RAG 的向量检索。请用提问的方式考我：先问我余弦、点积、欧氏距离分别适合什么情况，再追问 HNSW 和 IVF 的区别，最后问"线上要换 Embedding 模型怎么做到不停机"。一次只问一个，我答完你再点评，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 106 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day105](../Day105/README.md) ｜ [总目录](../INDEX.md) ｜ [Day107 →](../Day107/README.md)
