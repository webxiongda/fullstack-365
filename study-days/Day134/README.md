# Day 134 · Embedding 原理与相似度

> 第 20 周 · Embedding 与向量检索 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-03（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：说清 Embedding 是什么，能用 Java 手算余弦、点积、欧氏距离，理解归一化后三者为什么等价

**为什么值得学**：RAG 的召回质量从 Embedding 开始；YokeAgent 的知识库检索、语义缓存、长期记忆都靠"文本变向量、向量比相似"，面试必问"余弦和点积有什么区别"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 余弦、点积、欧氏距离有什么区别和联系？
2. Embedding 工程上有哪些坑？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Embedding | 模型把一段文本变成一串固定长度的数字，意思相近的文本数字也相近 |
| 维度 | 向量里有多少个数字；越高表达越细，存储和计算也越贵 |
| 余弦相似度 | 只看两个向量的方向夹角，-1～1，越大越像，和长度无关 |
| 点积 | 对应位置相乘再相加；向量长度会影响结果 |
| 归一化 | 把向量长度缩放成 1，方向不变；之后点积就等于余弦 |

#### 1. Embedding 是怎么来的

Embedding 模型（如 OpenAI text-embedding-3、BGE-M3、通义 text-embedding-v3）也是 Transformer，但它不生成文字，而是把整段文本压成一个向量。训练时让"问题和答案""同义句"在空间里靠近、无关句子远离。所以"退款"和"退钱"会挨得很近，哪怕字面完全不一样。

今天代码先用手写的 4 维向量（宠物、金钱、情绪、时间）理解原理，真实模型的每一维没人能解释。

#### 2. 三种度量怎么算

| 度量 | 公式 | 前端类比 |
| --- | --- | --- |
| 余弦 cos | dot(a,b) / (\|a\| × \|b\|) | 只看方向像不像，不看句子长短 |
| 点积 dot | Σ a[i] × b[i] | 乘法再求和，最快 |
| 欧氏距离 L2 | √Σ (a[i] - b[i])² | 两点直线距离，越小越像 |

**归一化后三者排序一致**：长度都变成 1，点积 = 余弦，L2² = 2 - 2 × cos。生产里向量都先归一化，用点积算得最快。

#### 3. 工程上的四个注意点

- **入库和查询必须用同一个模型版本**：换了模型，旧向量全部作废，要全量重算。
- **注意最大输入长度**：超过模型上限会被静默截断，后半段等于没入库，所以要先切片。
- **有的模型查询要加指令前缀**（如"为这个句子生成表示用于检索文档"），按模型文档来。
- **阈值在自己的数据上评测**：余弦 0.8 像不像没有通用标准，用评测集定。

向量擅长"意思相近"，但对错误码、型号、专有名词这类要字面精确匹配的内容不敏感，所以后面还要加 BM25 关键词检索。

**面试这样答：**Embedding 把文本变成固定长度向量，意思相近的向量也相近。余弦只看方向；点积和欧氏距离受长度影响，归一化后点积等于余弦、L2² = 2 - 2cos，三者排序一致，用点积最快。工程上入库和查询必须同一模型版本，换模型要全量重算，切片不能超过模型输入上限。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day134Embedding.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 134        # 打开这一天
node study-days/day.js 134 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day134Embedding.java
```

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```java
public class Day134Embedding {
    static double dot(double[] a, double[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) s += a[i] * b[i];
        return s;
    }
```

#### 第 2 段 · 原文件第 8 行

```java
    static double norm(double[] a) { return Math.sqrt(dot(a, a)); }
```

#### 第 3 段 · 原文件第 10 行

```java
    static double cos(double[] a, double[] b) { return dot(a, b) / (norm(a) * norm(b)); }
```

#### 第 4 段 · 原文件第 12～16 行

```java
    static double l2(double[] a, double[] b) {
        double s = 0;
        for (int i = 0; i < a.length; i++) { double d = a[i] - b[i]; s += d * d; }
        return Math.sqrt(s);
    }
```

#### 第 5 段 · 原文件第 18～23 行

```java
    static double[] normalize(double[] a) {
        double n = norm(a);
        double[] r = new double[a.length];
        for (int i = 0; i < a.length; i++) r[i] = a[i] / n;
        return r;
    }
```

#### 第 6 段 · 原文件第 25～38 行

```java
    public static void main(String[] args) {
        // 4 维手写向量：宠物、金钱、情绪、时间
        double[] cat = {0.9, 0.1, 0.2, 0.0};
        double[] dog = {0.8, 0.1, 0.2, 0.1};
        double[] refund = {0.0, 0.9, 0.3, 0.4};
        double[] bigDog = {8.0, 1.0, 2.0, 1.0};
        System.out.printf("cos(猫,狗)=%.3f dot=%.3f l2=%.3f%n", cos(cat, dog), dot(cat, dog), l2(cat, dog));
        System.out.printf("cos(猫,退款)=%.3f%n", cos(cat, refund));
        System.out.printf("cos(猫,狗x10)=%.3f%n", cos(cat, bigDog));
        double[] nc = normalize(cat), nd = normalize(dog);
        System.out.printf("归一化后 dot=%.3f l2=%.3f%n", dot(nc, nd), l2(nc, nd));
        System.out.printf("dot 与 cos 差=%.3f%n", Math.abs(dot(nc, nd) - cos(cat, dog)));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
cos(猫,狗)=0.992 dot=0.770 l2=0.141
cos(猫,退款)=0.157
cos(猫,狗x10)=0.992
归一化后 dot=0.992 l2=0.123
dot 与 cos 差=0.000
```

## 自测题（先作答，再点开答案）

### 1. 先作答

余弦相似度只关心两个向量的什么？

- A. 长度
- B. 方向夹角
- C. 元素个数

<details><summary>答案与解析</summary>

**正确答案：B**。余弦除以了两个向量的长度，只看方向；长度变化不影响余弦。

</details>

### 2. 先作答

把狗向量整体放大 10 倍，cos(猫, 狗) 会怎样？

- A. 变成 10 倍
- B. 不变
- C. 变成 1/10

<details><summary>答案与解析</summary>

**正确答案：B**。方向没变，余弦只看方向；但点积会变成 10 倍，所以点积要先归一化。

</details>

### 3. 先作答

向量归一化之后，点积和余弦的关系是？

- A. 点积等于余弦
- B. 点积是余弦的平方
- C. 两者没有关系

<details><summary>答案与解析</summary>

**正确答案：A**。长度都变成 1，dot = cos；L2² = 2 - 2cos，排序也一致。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 余弦、点积、欧氏距离有什么区别和联系？</summary>

余弦只看方向；点积和 L2 受长度影响。归一化后点积 = 余弦、L2² = 2 - 2cos，排序一致，用点积最快。

</details>

<details><summary>2. Embedding 工程上有哪些坑？</summary>

入库和查询用同一模型版本，换模型全量重算；先切片避免超过输入上限；有的模型查询要加指令前缀；阈值在自己数据上评测。

</details>

## 动手任务

1. 运行代码，把 cat 向量改成 {0.1, 0.9, 0.2, 0}，观察它更像"退款"还是"狗"。
2. 把 dog 放大 10 倍，对比 cos 和 dot 的变化。
3. 用一句话写出：为什么向量检索还需要 BM25。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 RAG 面试官。一次问一个问题：Embedding 怎么训练、余弦和点积区别、归一化后为什么等价、换模型要做什么、为什么还要 BM25。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 134 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day133](../Day133/README.md) ｜ [总目录](../INDEX.md) ｜ [Day135 →](../Day135/README.md)
