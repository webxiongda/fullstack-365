# Day 136 · 关键词检索：BM25 与全文检索

> 第 20 周 · Embedding 与向量检索 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-05（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：写出 BM25 公式并解释 IDF、词频饱和、长度惩罚，知道中文全文检索要先分词

**为什么值得学**：向量检索对错误码、型号、人名这类要"字面精确"的查询很弱，BM25 是补上这块的标准方案；面试常让你手推 BM25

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
- `node study-days/day.js 136`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 136 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 136 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 136 天：关键词检索：BM25 与全文检索」，阶段目标：写出 BM25 公式并解释 IDF、词频饱和、长度惩罚，知道中文全文检索要先分词。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. BM25 由哪几部分组成？
2. 为什么向量检索之外还需要 BM25？
3. 中文全文检索怎么做？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| BM25 | 经典的关键词相关度打分公式，Elasticsearch / Lucene 的默认算法 |
| TF 词频 | 词在这篇文档里出现几次，越多越相关，但有上限 |
| IDF 逆文档频率 | 词在多少篇文档里出现过；越少见越值钱，"的""是"几乎不值钱 |
| k1 / b | k1 控制词频多快饱和（常用 1.2～2.0），b 控制长文档惩罚（常用 0.75） |
| 分词 | 把句子切成词；英文按空格，中文要分词器或按字切 n-gram |

#### 1. 公式拆开看

```
score(D, Q) = Σ IDF(t) × tf × (k1 + 1) / (tf + k1 × (1 - b + b × |D| / avgdl))
IDF(t) = ln(1 + (N - n + 0.5) / (n + 0.5))
```

- **IDF**：今天的例子里 `err`、`4031` 只出现在少数文档，IDF 高，一个词就能把相关文档顶到前面。
- **词频饱和**：tf 从 1 到 2 分数涨得多，从 10 到 20 几乎不涨，重复刷词没用。
- **长度惩罚**：文档比平均长度长，同样的 tf 得分被压低，避免长文档占便宜。

#### 2. 中文要先分词

英文按空格切就行；中文没有空格，要么用 jieba / zhparser / pg_jieba 分词，要么按相邻两个字切 bigram（今天代码用的方式，简单但索引会变大）。错误码、版本号要整体保留，不能拆碎。

#### 3. BM25 和向量检索互补

| 查询 | 向量检索 | BM25 |
| --- | --- | --- |
| "怎么把钱退回来" | 强（语义相近） | 弱（字面不重合） |
| "ERR-4031 怎么处理" | 弱（编号不敏感） | 强（编号精确命中） |

PostgreSQL 自带全文检索的 `ts_rank` 没有 IDF，不区分稀有词和常见词；要 BM25 效果通常上 Elasticsearch / OpenSearch，或者自己在应用层算。

**面试这样答：**BM25 由三部分组成：IDF 让稀有词更值钱，饱和词频由 k1 控制避免刷词，长度修正由 b 控制惩罚长文档，对所有查询词求和。它只认字不认意思，对错误码、型号、人名很准，正好和向量检索互补。中文要先分词，错误码版本号要整体保留。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day136Bm25.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 136        # 打开这一天
node study-days/day.js 136 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day136Bm25.java
```

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～18 行

```java
public class Day136Bm25 {
    static List<String> tokenize(String s) {
        List<String> out = new ArrayList<>();
        StringBuilder ascii = new StringBuilder();
        StringBuilder cjk = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (c < 128 && Character.isLetterOrDigit(c)) {
                ascii.append(Character.toLowerCase(c));
                if (cjk.length() > 0) { addBigrams(cjk.toString(), out); cjk.setLength(0); }
            } else if (c >= 0x4e00 && c <= 0x9fff) {
                if (ascii.length() > 0) { out.add(ascii.toString()); ascii.setLength(0); }
                cjk.append(c);
            } else {
                if (ascii.length() > 0) { out.add(ascii.toString()); ascii.setLength(0); }
                if (cjk.length() > 0) { addBigrams(cjk.toString(), out); cjk.setLength(0); }
            }
```

#### 第 3 段 · 原文件第 19～23 行

```java
        }
        if (ascii.length() > 0) out.add(ascii.toString());
        if (cjk.length() > 0) addBigrams(cjk.toString(), out);
        return out;
    }
```

#### 第 4 段 · 原文件第 25～28 行

```java
    static void addBigrams(String s, List<String> out) {
        if (s.length() == 1) { out.add(s); return; }
        for (int i = 0; i < s.length() - 1; i++) out.add(s.substring(i, i + 2));
    }
```

#### 第 5 段 · 原文件第 30～45 行

```java
    public static void main(String[] args) {
        List<String> docs = List.of(
            "ERR-4031 报错：先检查 API Key 是否过期",
            "退款申请提交后 1 到 3 个工作日到账",
            "ERR-4031 处理步骤：重新生成 API Key 再重试",
            "发票怎么开：电子发票 3 个工作日开出");
        List<List<String>> toks = docs.stream().map(Day136Bm25::tokenize).toList();
        List<String> q = tokenize("ERR-4031 怎么处理");
        System.out.println("query tokens=" + q);
        double k1 = 1.2, b = 0.75, avgdl = toks.stream().mapToInt(List::size).average().orElse(1);
        int N = docs.size();
        List<double[]> scored = new ArrayList<>();
        for (int i = 0; i < N; i++) {
            double score = 0;
            Map<String, Integer> tf = new HashMap<>();
            for (String t : toks.get(i)) tf.merge(t, 1, Integer::sum);
```

#### 第 6 段 · 原文件第 46～61 行

```java
            for (String term : new HashSet<>(q)) {
                int n = 0;
                for (List<String> d : toks) if (d.contains(term)) n++;
                if (n == 0) continue;
                double idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
                int f = tf.getOrDefault(term, 0);
                if (f == 0) continue;
                double len = toks.get(i).size();
                score += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * len / avgdl));
            }
            scored.add(new double[]{i, score});
        }
        scored.sort((x, y) -> Double.compare(y[1], x[1]));
        for (int i = 0; i < 2; i++) System.out.printf("doc%d score=%.2f%n", (int) scored.get(i)[0], scored.get(i)[1]);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
query tokens=[err, 4031, 怎么, 么处, 处理]
doc2 score=2.61
doc0 score=1.50
```

## 自测题（先作答，再点开答案）

### 1. 先作答

查询 "ERR-4031 怎么处理"，按今天的分词规则，token 里包含？

- A. err-4031 整体
- B. err、4031、怎么、么处、处理
- C. 每个汉字单独

<details><summary>答案与解析</summary>

**正确答案：B**。英文数字按非字母数字切开并转小写，中文按相邻两字 bigram。

</details>

### 2. 先作答

BM25 公式里 b 设为 0 会怎样？

- A. 不考虑文档长度，长短文档一视同仁
- B. 词频不再饱和
- C. IDF 失效

<details><summary>答案与解析</summary>

**正确答案：A**。b 控制长度归一化强度；b=0 时完全不做长度惩罚。

</details>

### 3. 先作答

下面哪类查询 BM25 比向量检索更靠谱？

- A. "怎么把钱要回来"
- B. "错误码 ERR-4031 是什么意思"
- C. "我想退款"

<details><summary>答案与解析</summary>

**正确答案：B**。BM25 对错误码、型号、专有名词这类字面精确匹配更准；语义相近的问法向量更强。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. BM25 由哪几部分组成？</summary>

IDF（稀有词更值钱）× 饱和词频（k1 控制）× 长度修正（b 控制），对所有查询词求和。

</details>

<details><summary>2. 为什么向量检索之外还需要 BM25？</summary>

向量对错误码、型号、人名这类字面精确匹配不敏感；BM25 只认字，这类查询很准，两者互补。

</details>

<details><summary>3. 中文全文检索怎么做？</summary>

先分词：jieba / zhparser / pg_jieba，或按字切 bigram；错误码、版本号要整体保留。

</details>

## 动手任务

1. 运行代码，把查询改成"退款多久到账"，观察 top2 变成哪两篇。
2. 把 k1 改成 0.1 和 10，观察分数变化。
3. 写出 BM25 三个部分各自解决什么问题。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是搜索 / RAG 面试官。一次问一个问题：BM25 公式每一项含义、为什么需要 IDF、中文怎么分词、BM25 和向量怎么互补。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 136 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day135](../Day135/README.md) ｜ [总目录](../INDEX.md) ｜ [Day137 →](../Day137/README.md)
