# Day 135 · pgvector 存储与 HNSW 索引

> 第 20 周 · Embedding 与向量检索 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-04（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：讲清 pgvector 怎么存向量、HNSW 和 IVFFlat 两种索引的原理和取舍，会写建表、建索引和检索 SQL

**为什么值得学**：向量一多暴力扫描就扛不住，近似索引是向量检索的核心；YokeAgent 要在 pgvector 上建 HNSW，面试必问"HNSW 和 IVFFlat 怎么选、参数怎么调"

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
- `node study-days/day.js 135`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 135 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 135 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 135 天：pgvector 存储与 HNSW 索引」，阶段目标：讲清 pgvector 怎么存向量、HNSW 和 IVFFlat 两种索引的原理和取舍，会写建表、建索引和检索 SQL。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. HNSW 和 IVFFlat 的原理和取舍？
2. HNSW 三个参数分别影响什么？
3. 向量检索加租户过滤有什么坑？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| pgvector | PostgreSQL 的向量扩展，加了 vector 类型、距离运算符和向量索引 |
| ANN 近似最近邻 | 不保证找到最准的前 k 个，但快几十上百倍；用召回率衡量找对了多少 |
| IVFFlat | 先把向量聚类成 lists 个桶，查询时只扫离问题最近的 probes 个桶 |
| HNSW | 把向量连成多层近邻图，查询时从入口沿着边往更近的点走 |
| ef_search | HNSW 查询时的候选队列大小，越大越准越慢 |

#### 1. 数据量小直接扫，大了再建索引

几万条以内暴力扫描（顺序算距离）就够快；百万级必须上 ANN 索引。今天代码用 2 个桶的 IVFFlat 模拟：`probes=1` 只扫最近的桶，边界上的好结果会漏；`probes=2` 扫全部桶，召回变满但扫描数翻倍。

#### 2. pgvector 基本写法（以 0.8 为准）

```
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE chunks (
  id BIGSERIAL PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  content TEXT,
  embedding vector(1024),
  embedding_model TEXT
);
-- 余弦距离用 vector_cosine_ops，点积 vector_ip_ops，欧氏 vector_l2_ops
CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);
SET hnsw.ef_search = 100;
SELECT id, content FROM chunks
  WHERE tenant_id = 'acme'
  ORDER BY embedding <=> $1 LIMIT 5;
```

#### 3. HNSW 和 IVFFlat 怎么选

| 维度 | HNSW | IVFFlat |
| --- | --- | --- |
| 结构 | 多层近邻图，贪心搜索 | k-means 分桶，扫 probes 个桶 |
| 召回/速度 | 更高更快 | 依赖 probes，边界可能漏 |
| 建索引 | 慢、占内存，可边写边建 | 快、省内存，但表里要先有数据 |
| 适合 | 默认选择、在线写入多 | 数据分布稳定、内存紧张 |

三个参数：`m` 每个点的边数（召回和内存）、`ef_construction` 建索引候选数（图质量和时间）、`ef_search` 查询候选数（可在线调，越大越准越慢）。

#### 4. 租户过滤的坑

HNSW 会先取 `ef_search` 个候选再过滤 `WHERE tenant_id`，小租户可能过滤后结果不够甚至 0 条。解决：开 pgvector 0.8 的 `iterative_scan`、调大 `ef_search`、按租户分区或建部分索引，极小租户直接暴力扫描。

**面试这样答：**小数据量暴力扫描，大了建 ANN 索引。默认选 HNSW：多层近邻图，召回高查询快可边写边建，代价是建索引慢占内存；IVFFlat 建得快省内存但要先有数据、分布变了要重建。参数 m 和 ef_construction 影响图质量，ef_search 查询时可调。租户过滤要前置，或用 iterative_scan、分区、部分索引避免结果不足。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day135Ann.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 135        # 打开这一天
node study-days/day.js 135 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day135Ann.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day135Ann {
    record Pt(String id, double x) {}
```

#### 第 3 段 · 原文件第 6～15 行

```java
    public static void main(String[] args) {
        List<Pt> pts = List.of(
            new Pt("a", 3.5), new Pt("b", 4.0), new Pt("c", 4.2),
            new Pt("d", 4.4), new Pt("e", 4.5), new Pt("f", 5.0), new Pt("g", 5.2));
        double split = 4.3; // 两个桶：x < 4.3 和 x >= 4.3
        double query = 4.25;
        List<Pt> truth = new ArrayList<>(pts);
        truth.sort(Comparator.comparingDouble(p -> Math.abs(p.x() - query)));
        Set<String> gold = Set.of(truth.get(0).id(), truth.get(1).id(), truth.get(2).id());
        System.out.println("truth top3=" + new TreeSet<>(gold));
```

#### 第 4 段 · 原文件第 17～30 行

```java
        for (int probes = 1; probes <= 2; probes++) {
            List<Pt> cand = new ArrayList<>();
            for (Pt p : pts) {
                int bucket = p.x() < split ? 0 : 1;
                boolean nearBucket = bucket == (query < split ? 0 : 1);
                if (probes == 2 || nearBucket) cand.add(p);
            }
            cand.sort(Comparator.comparingDouble(p -> Math.abs(p.x() - query)));
            List<String> top3 = cand.subList(0, Math.min(3, cand.size())).stream().map(Pt::id).toList();
            long hit = top3.stream().filter(gold::contains).count();
            System.out.printf("probes=%d scanned=%d top3=%s recall=%.2f%n", probes, cand.size(), top3, hit / 3.0);
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
truth top3=[b, c, d]
probes=1 scanned=3 top3=[c, b, a] recall=0.67
probes=2 scanned=7 top3=[c, d, b] recall=1.00
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码里 probes 从 1 改成 2，发生了什么？

- A. recall 不变，扫描数不变
- B. recall 提高，扫描数增加
- C. recall 降低，扫描数增加

<details><summary>答案与解析</summary>

**正确答案：B**。probes=1 只扫最近的桶漏了边界结果；probes=2 扫两个桶，召回变满但扫描数翻倍。

</details>

### 2. 先作答

线上 HNSW 召回不够，想不重建索引就提升，调哪个？

- A. m
- B. ef_construction
- C. hnsw.ef_search

<details><summary>答案与解析</summary>

**正确答案：C**。ef_search 是查询时候选队列大小，可在线调大提升召回，代价是更慢。

</details>

### 3. 先作答

建索引用的是 vector_cosine_ops，查询却用 &lt;-&gt;（欧氏距离）会怎样？

- A. 照样走 HNSW 索引
- B. 走不了这个索引，可能退化成顺序扫描
- C. 结果一定错

<details><summary>答案与解析</summary>

**正确答案：B**。索引运算符要和查询运算符匹配；余弦索引用 &lt;=&gt;，点积用 &lt;#&gt;，L2 用 &lt;-&gt;。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. HNSW 和 IVFFlat 的原理和取舍？</summary>

IVFFlat 是 k-means 分桶扫 probes 个桶，建得快省内存，但要先有数据、分布变了要重建；HNSW 是多层近邻图贪心搜索，召回和速度更好，建得慢占内存，可边写边建。

</details>

<details><summary>2. HNSW 三个参数分别影响什么？</summary>

m 每个点边数影响召回和内存；ef_construction 建索引候选数影响图质量和时间；ef_search 查询候选数可在线调。

</details>

<details><summary>3. 向量检索加租户过滤有什么坑？</summary>

HNSW 先取候选再过滤，小租户可能结果不足；用 iterative_scan、调大 ef_search、按租户分区或部分索引。

</details>

## 动手任务

1. 运行代码，把 split 改成 4.0 再观察 probes=1 的 recall。
2. 写出 HNSW 建表建索引 SQL，并标出余弦距离用哪个运算符。
3. 用 3 行写出：为什么多租户知识库不能只靠后置过滤。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是向量数据库面试官。一次问一个问题：HNSW 和 IVFFlat 怎么选、三个参数怎么调、租户过滤有什么坑、pgvector 和专用向量库怎么选。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 135 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day134](../Day134/README.md) ｜ [总目录](../INDEX.md) ｜ [Day136 →](../Day136/README.md)
