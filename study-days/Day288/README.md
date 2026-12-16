# Day 288 · 搜索系统与 Elasticsearch

> 第 42 周 · 系统设计（下） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-04（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计知识库的全文搜索系统，讲清倒排索引、ES 的分片与近实时写入、数据同步和深分页

**为什么值得学**："为什么不用 MySQL LIKE""ES 为什么快""写进去为什么搜不到"是搜索题的三连问；RAG 的关键词检索也是同一套原理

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
- `node study-days/day.js 288`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 288 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 288 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 288 天：搜索系统与 Elasticsearch」，阶段目标：能设计知识库的全文搜索系统，讲清倒排索引、ES 的分片与近实时写入、数据同步和深分页。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. ES 为什么搜索快？
2. MySQL 和 ES 怎么同步？
3. ES 深分页怎么办？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| binlog / Canal | binlog 是 MySQL 记录每次数据变更的日志；Canal 伪装成从库来订阅它 |
| translog | ES 的写前日志：数据还没刷到磁盘时宕机，可以靠它恢复 |
| BM25 | 搜索相关度打分公式，TF-IDF 的改进版，词频再高加分也会封顶 |
| IK 分词器 | 中文分词：ik_max_word 细切建索引，ik_smart 粗切做查询 |
| DSL | ES 的 JSON 查询语法，用嵌套对象描述查询条件 |
| 协调节点 | 接收查询的那台 ES 节点：把请求分给各分片，再汇总排序 |
| 别名 alias | 指向真实索引的"软链接"，换索引只改指向，业务无感 |
| B+ 树 | MySQL 的索引结构，按值有序存放，只能从左边前缀开始快速定位 |

**结论**：搜索快靠**倒排索引**（词 → 文档列表），多词查询就是几个列表**求交集**再按相关度排序。ES 把索引拆成**分片**分布到多台机器，写入**约 1 秒后可搜**（近实时）。MySQL 仍是数据的唯一来源，ES 只是用来搜索的副本。

**① 需求澄清**：功能：按关键词搜文档标题和正文、高亮、按租户 / 标签 / 时间过滤、按相关度或时间排序、分页、输入联想。非功能：P99 在 300 毫秒内；新文档几秒内能搜到；不同租户的数据互相搜不到。

**② 容量估算**：1000 万篇文档，平均正文 5 KB → 原始 50 GB，建索引后约 1.5～2 倍，按 100 GB 算，加 1 个副本共 200 GB。单分片建议 10～50 GB，主分片设 5 个。搜索峰值 2000 QPS，写入约 100 篇 / 秒，3 个数据节点起步。

**③ 核心架构**：业务写 MySQL → **Canal 订阅 binlog** → MQ → 索引服务把数据转成 ES 文档写入；搜索服务接收查询、拼 DSL、强制加租户过滤后查 ES。为什么不在业务代码里双写：双写时一边成功一边失败就不一致，binlog 方式解耦且可以重放。

**ES 内部一句话**：一个索引分成多个主分片，每个分片有副本；分片内部由多个不可变的 **segment** 组成。写入先进内存缓冲和 translog，每秒 **refresh** 生成新 segment 才能被搜到，所以叫近实时；后台不断 merge 小 segment。

**④ 数据模型**（mapping）：

```
{ "mappings": { "properties": {
  "title":      { "type": "text", "analyzer": "ik_max_word", "search_analyzer": "ik_smart",
                  "fields": { "raw": { "type": "keyword" } } },
  "content":    { "type": "text", "analyzer": "ik_max_word" },
  "tenant_id":  { "type": "keyword" },
  "tags":       { "type": "keyword" },
  "updated_at": { "type": "date" } } } }
```

text 会分词，用来全文搜；keyword 不分词，用来精确过滤、排序、聚合。中文要装 IK 分词器，否则会一个字一个字地切。

**⑤ 关键流程**：

- **查询**：`bool` 里 `must` 放关键词匹配（参与打分），`filter` 放 tenant_id、标签、时间（不打分、可缓存，更快）。
- **执行**：分两阶段。query 阶段每个分片各自算出自己的前 N 条 id 和分数，协调节点汇总排序；fetch 阶段再按 id 取文档内容。
- **打分**：默认 BM25，思路和示例代码的 TF-IDF 一样：词在这篇文档里出现越多、在全部文档里越少见，分数越高。示例中 doc2 含两次"线程池"，排在 doc1 前面。
- **深分页**：from + size 每个分片都要取 from + size 条再汇总，翻到第 1000 页非常慢，默认限制 1 万条。用 `search_after`（拿上一页最后一条的排序值继续），和 Feed 的游标是同一个思路。

**⑥ 扩展与瓶颈**：

- **改 mapping / 换分词器**：已有字段不能直接改类型，要建新索引全量重建，再用**别名**原子切换，业务无感。
- **主分片数**建好后不能直接改，按 1～2 年的数据量预估；数据按时间增长的（日志）用按天或按月滚动的索引。
- **一致性**：同步链路有延迟，用户刚上传的文档在列表页从 MySQL 读，搜索页提示"索引中"。

**和前端的对比**：倒排索引就像你在前端为了快速搜索，提前建一个 `Map`，而不是每次 `list.filter(x => x.title.includes(q))`。

**⑦ 面试追问**：为什么不用 MySQL？（`LIKE '%词%'` 用不了 B+ 树索引，要全表扫；也没有分词和相关度排序。MySQL 全文索引中文支持和扩展性都弱。）写入后马上搜搜不到？（refresh 间隔 1 秒；确实需要时可以写入时带 `refresh=wait_for`，但不能每次都强制 refresh，会产生大量小 segment。）

**面试这样答：**"搜索我用 ES，MySQL 是数据源。业务写 MySQL，通过 Canal 订阅 binlog 发 MQ，索引服务异步写 ES，避免双写不一致。ES 的核心是倒排索引，多词查询是对词的文档列表求交集，再用 BM25 打分。mapping 里正文用 IK 分词的 text 字段，租户、标签用 keyword，查询时放 filter 里不打分还能缓存。千万级文档约 100 GB，设 5 个主分片 1 个副本。深分页用 search_after，改 mapping 时建新索引用别名切换。ES 是近实时的，写入约 1 秒后才能搜到。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `InvertedIndex.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 288        # 打开这一天
node study-days/day.js 288 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java InvertedIndex.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～6 行

```java
// 搜索核心：倒排索引（词 → 文档列表）+ 多词求交集 + TF-IDF 打分排序
public class InvertedIndex {
    static final Map<String, TreeMap<Integer, Integer>> index = new TreeMap<>(); // 词 → {文档ID → 词频}
    static final Map<Integer, String> docs = new LinkedHashMap<>();
```

#### 第 3 段 · 原文件第 8～9 行

```java
    // 分词：这里文档已用空格切好；中文生产上用 IK 分词器，"线程池" 会切成 线程池 / 线程 / 池
    static List<String> tokenize(String text) { return Arrays.asList(text.toLowerCase().split("\\s+")); }
```

#### 第 4 段 · 原文件第 11～14 行

```java
    static void add(int id, String text) {
        docs.put(id, text);
        for (String w : tokenize(text)) index.computeIfAbsent(w, k -> new TreeMap<>()).merge(id, 1, Integer::sum);
    }
```

#### 第 5 段 · 原文件第 16～22 行

```java
    // TF-IDF：词在这篇文档里出现越多（tf）、在所有文档里越少见（idf），得分越高
    static double score(String w, int doc) {
        Map<Integer, Integer> postings = index.getOrDefault(w, new TreeMap<>());
        int tf = postings.getOrDefault(doc, 0);
        double idf = Math.log((double) docs.size() / postings.size()) + 1;
        return tf * idf;
    }
```

#### 第 6 段 · 原文件第 24～36 行

```java
    static List<String> search(String query) {
        List<String> words = tokenize(query);
        Set<Integer> hit = null;
        for (String w : words) {                    // AND 查询：每个词的文档列表求交集
            Set<Integer> ids = index.getOrDefault(w, new TreeMap<>()).keySet();
            if (hit == null) hit = new TreeSet<>(ids); else hit.retainAll(ids);
        }
        List<Integer> ids = new ArrayList<>(hit == null ? Set.of() : hit);
        Map<Integer, Double> s = new HashMap<>();
        for (int id : ids) s.put(id, words.stream().mapToDouble(w -> score(w, id)).sum());
        ids.sort((a, b) -> Double.compare(s.get(b), s.get(a)));
        return ids.stream().map(id -> String.format("doc%d(%.2f) %s", id, s.get(id), docs.get(id))).toList();
    }
```

#### 第 7 段 · 原文件第 38～52 行

```java
    public static void main(String[] args) {
        add(1, "Java 线程池 参数 详解");
        add(2, "Java 线程池 拒绝策略 线程池 监控");
        add(3, "React Hooks 原理");
        add(4, "Java 虚拟线程 入门");
        System.out.println("倒排表 java → " + index.get("java"));
        System.out.println("倒排表 线程池 → " + index.get("线程池"));
        System.out.println("搜 \"Java 线程池\"：");
        search("Java 线程池").forEach(r -> System.out.println("  " + r));
        System.out.println("搜 \"React\"：" + search("React"));
        System.out.println("搜 \"Vue\"：" + search("Vue"));
        // 对比 MySQL：LIKE '%线程池%' 要扫全表，倒排索引直接查到 2 篇
        System.out.println("词典大小：" + index.size() + " 个词");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
倒排表 java → {1=1, 2=1, 4=1}
倒排表 线程池 → {1=1, 2=2}
搜 "Java 线程池"：
  doc2(4.67) Java 线程池 拒绝策略 线程池 监控
  doc1(2.98) Java 线程池 参数 详解
搜 "React"：[doc3(2.39) React Hooks 原理]
搜 "Vue"：[]
词典大小：11 个词
```

## 自测题（先作答，再点开答案）

### 1. 先作答

为什么 MySQL 的 LIKE '%线程池%' 在大表上很慢？

- A. 前缀是通配符，用不了 B+ 树索引，只能全表扫描
- B. 字符串太长
- C. LIKE 会锁表
- D. MySQL 不支持中文

<details><summary>答案与解析</summary>

**正确答案：A**。B+ 树按前缀有序，%开头无法定位。倒排索引直接按词找到文档。

</details>

### 2. 先作答

在 ES 查询里，tenant_id 条件应该放在哪？

- A. must，参与打分
- B. filter，不打分且可缓存
- C. should，可选匹配
- D. 不需要放，前端过滤

<details><summary>答案与解析</summary>

**正确答案：B**。精确过滤条件放 filter：更快，而且租户隔离必须在服务端强制加上。

</details>

### 3. 先作答

新文档写入 ES 后立刻搜索搜不到，1 秒后能搜到，原因是？

- A. 分词器坏了
- B. ES 写入失败了
- C. 近实时：数据要等 refresh 生成新 segment 后才可搜索
- D. 副本没同步

<details><summary>答案与解析</summary>

**正确答案：C**。默认 refresh 间隔 1 秒，这就是"近实时"。

</details>

### 4. 先作答

用户要翻到第 2000 页，ES 最合适的分页方式？

- A. 把结果全部取回前端分页
- B. 调大 max_result_window 到 1 亿
- C. from = 20000, size = 10
- D. search_after，用上一页最后一条的排序值继续

<details><summary>答案与解析</summary>

**正确答案：D**。from + size 越深每个分片要取的数据越多；search_after 是游标思路。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. ES 为什么搜索快？</summary>

倒排索引：词 → 文档列表，多词查询求交集再按 BM25 打分；数据分片分布在多台机器并行查询。

</details>

<details><summary>2. MySQL 和 ES 怎么同步？</summary>

业务只写 MySQL，Canal 订阅 binlog 发 MQ，索引服务异步写 ES；避免双写，可重放，有秒级延迟。

</details>

<details><summary>3. ES 深分页怎么办？</summary>

from + size 有深度限制且越深越慢，用 search_after 游标翻页；导出全量用 scroll / PIT。

</details>

## 动手任务

在 `InvertedIndex.java` 里加两个功能：① 支持 OR 查询（任意一个词命中即可），对比 "Java React" 的 AND 和 OR 结果 ② 给每篇文档加 `tenant` 字段，`search` 必须传租户并先过滤，验证 A 租户搜不到 B 租户的文档。运行并贴出输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在准备搜索系统的设计题。请你扮演面试官，题目是"给一个千万级文档的知识库设计全文搜索"。依次追问：为什么不用 MySQL、ES 和 MySQL 怎么同步、mapping 怎么设计、深分页、改分词器怎么不停机。每次一个问题，我答完你先点评再追问，不要给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 288 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day287](../Day287/README.md) ｜ [总目录](../INDEX.md) ｜ [Day289 →](../Day289/README.md)
