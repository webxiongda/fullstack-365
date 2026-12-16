# Day 109 · Rerank 重排与引用溯源

> 第 16 周 · 企业级 RAG 原理 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-08（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用指代消解、同义改写、问题拆分改写查询，并用多路召回 + RRF 合并结果

**为什么值得学**：用户的真实提问又短又口语化，直接检索命中率很低；查询改写是 RAG 优化里投入小、见效快的一环，面试常问"多轮对话里的 RAG 怎么做"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 常见的查询改写方法有哪些？
2. 查询改写怎么控制延迟？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| CompletableFuture | Java 的 Promise，allOf 相当于 Promise.all |
| 虚拟线程 | 见第 40 天：JDK 21 的轻量线程，开上万个也不贵 |
| split("，\|还有") | 正则切分：遇到"，"或"还有"就切，\| 表示或 |

结论：**用户怎么问，和文档怎么写，往往对不上**。查询改写就是在检索前把问题"翻译"成更好搜的样子。

| 问题 | 例子 | 改写方法 |
| --- | --- | --- |
| **指代** | 上一轮聊事务，这一轮问"它为什么不生效" | 结合最近几轮对话，把"它"换成具体主题 |
| **措辞不同** | 用户说"不生效"，文档写"失效" | 同义改写 / 业务词典 / 让模型生成多个问法（Multi-Query） |
| **一句多问** | "为什么失效，还有加在私有方法上行不行" | 拆成子问题分别检索 |
| **问得太具体** | "2024 年 3 月那次故障的根因" | Step-back：先退一步问更泛的问题（"故障复盘文档"） |
| **问题太短** | "HNSW" | HyDE：让模型先写一段假答案，用假答案的向量去检索 |

今天的代码里，原问题直接检索只召回了 tx2，漏掉了最关键的 tx1（自调用失效的原因）；经过指代消解、拆分、同义改写后，两篇都召回了。

**真实项目怎么改写**：用一个便宜、快的模型，Prompt 里给最近 3～5 轮对话和当前问题，要求只输出 JSON：

```
你是检索改写助手。根据对话历史，把用户最后一个问题改写成可以独立检索的查询。
要求：补全指代；一句多问要拆开；每个子问题再给一个同义说法；不要回答问题。
只输出 JSON：{"queries": ["...", "..."]}
【历史】... 【问题】它为什么不生效，还有注解加在私有方法上行不行
```

**多路召回**：不只是多条查询，也可以是多种检索方式，比如向量、BM25、FAQ 精确匹配、按元数据过滤（"最新版本的文档"）。每一路各取 Top-K，用 RRF 合并去重，再交给 Rerank。

**成本和延迟**是面试官一定会追问的：

- 改写多一次模型调用，大约多 300～800 毫秒。可以和其他准备工作并行，或者用小模型。
- 多路检索要**并发**执行（Java 里用 `CompletableFuture` 或虚拟线程），总耗时约等于最慢的一路。
- 不是每个问题都要改写：首轮、问题已经很完整时跳过；可以先用规则判断有没有代词、长度够不够。
- 改写可能改错意思。保留原问题作为其中一路，避免越改越偏。

**面试这样答：**用户提问常常带指代、措辞和文档不一致、一句话问多件事，直接检索命中率低。我们在检索前用小模型做查询改写：结合最近几轮对话补全指代，一句多问拆成子问题，每个子问题再生成同义问法，原问题也保留一路。多条查询并发检索，用 RRF 合并去重后再 Rerank。为了控制延迟，首轮或完整问题跳过改写，改写和检索都并发执行，并用评估集验证命中率确实提升了。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `QueryRewrite.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 109        # 打开这一天
node study-days/day.js 109 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java QueryRewrite.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～13 行

```java
// 查询改写 + 多路召回：把"口语化、带指代"的问题改成几条好检索的查询，分别召回后去重融合
public class QueryRewrite {
    static final Map<String, String> DOCS = new LinkedHashMap<>();
    static {
        DOCS.put("tx1", "Spring 事务 自调用 失效 原因 是 绕过 代理");
        DOCS.put("tx2", "@Transactional 只对 public 方法 生效");
        DOCS.put("tx3", "事务 传播 行为 REQUIRES_NEW 新开 一个");
        DOCS.put("idx", "联合 索引 最左 前缀 原则");
    }
    // 同义词表：用户说"不生效"，文档里写的是"失效"（真实项目让大模型改写，或维护业务词典）
    static final Map<String, String> SYNONYM = Map.of("不生效", "失效", "没用", "失效", "注解", "@Transactional");
```

#### 第 3 段 · 原文件第 15～18 行

```java
    // 第 1 步：指代消解，把"它"换成上一轮聊的主题（真实项目交给大模型，带上最近几轮对话）
    static String resolve(String question, String lastTopic) {
        return question.replace("它", lastTopic);
    }
```

#### 第 4 段 · 原文件第 20～23 行

```java
    static String synonym(String q) {
        for (var e : SYNONYM.entrySet().stream().sorted(Map.Entry.comparingByKey()).toList()) q = q.replace(e.getKey(), e.getValue());
        return q;
    }
```

#### 第 5 段 · 原文件第 25～34 行

```java
    // 第 2 步：拆成子问题，每个子问题再出一个同义词版本（LinkedHashSet 去重并保持顺序）
    static List<String> expand(String q) {
        Set<String> queries = new LinkedHashSet<>();
        for (String part : q.split("，|还有")) {
            if (part.isBlank()) continue;
            queries.add(part.strip());
            queries.add(synonym(part.strip()));
        }
        return new ArrayList<>(queries);
    }
```

#### 第 6 段 · 原文件第 36～45 行

```java
    // 简单关键词召回：查询里的词在文档里出现几个就得几分
    static List<String> recall(String query) {
        Map<String, Integer> score = new LinkedHashMap<>();
        DOCS.forEach((id, text) -> {
            int s = 0;
            for (String w : text.split(" ")) if (query.contains(w)) s++;
            if (s >= 2) score.put(id, s);
        });
        return score.entrySet().stream().sorted(Map.Entry.<String, Integer>comparingByValue().reversed()).map(Map.Entry::getKey).toList();
    }
```

#### 第 7 段 · 原文件第 47～50 行

```java
    public static void main(String[] args) {
        String raw = "它为什么不生效，还有注解加在私有方法上行不行";
        System.out.println("原问题：" + raw);
        System.out.println("直接检索：" + recall(raw));
```

#### 第 8 段 · 原文件第 52～53 行

```java
        String q = resolve(raw, "Spring 事务 自调用");
        System.out.println("指代消解：" + q);
```

#### 第 9 段 · 原文件第 55～66 行

```java
        // 多路召回 + RRF 去重融合：同一篇文档被多条查询命中，排名越靠前
        Map<String, Double> fused = new HashMap<>();
        for (String sub : expand(q)) {
            List<String> hits = recall(sub);
            System.out.println("  查询「" + sub + "」→ " + hits);
            for (int i = 0; i < hits.size(); i++) fused.merge(hits.get(i), 1.0 / (60 + i + 1), Double::sum);
        }
        List<String> top = fused.entrySet().stream().sorted(Map.Entry.<String, Double>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
            .map(Map.Entry::getKey).toList();
        System.out.println("融合结果：" + top);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
原问题：它为什么不生效，还有注解加在私有方法上行不行
直接检索：[tx2]
指代消解：Spring 事务 自调用为什么不生效，还有注解加在私有方法上行不行
  查询「Spring 事务 自调用为什么不生效」→ [tx1]
  查询「Spring 事务 自调用为什么失效」→ [tx1]
  查询「注解加在私有方法上行不行」→ []
  查询「@Transactional加在私有方法上行不行」→ [tx2]
融合结果：[tx1, tx2]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

多轮对话中用户问"那它的默认值是多少"，直接拿这句话检索会怎样？

- A. 效果很好
- B. "它"没有具体指向，很难召回相关文档
- C. 报错

<details><summary>答案与解析</summary>

**正确答案：B**。需要结合历史做指代消解，把"它"换成具体的东西再检索。

</details>

### 2. 先作答

HyDE 的做法是？

- A. 让模型先写一段假答案，用假答案的向量去检索
- B. 把问题翻译成英文
- C. 只用关键词检索

<details><summary>答案与解析</summary>

**正确答案：A**。假答案和真文档的写法更接近，向量更容易匹配上。代价是多一次生成调用，而且假答案可能带偏。

</details>

### 3. 先作答

改写出 4 条查询，每条检索耗时约 100ms，怎么让总耗时接近 100ms？

- A. 串行执行
- B. 并发执行，再合并结果
- C. 只保留 1 条查询

<details><summary>答案与解析</summary>

**正确答案：B**。多路检索相互独立，并发执行后总耗时约等于最慢的一路。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 常见的查询改写方法有哪些？</summary>

指代消解、同义改写 / Multi-Query、问题拆分、Step-back 退一步提问、HyDE 假答案检索；原问题保留一路防止改偏。

</details>

<details><summary>2. 查询改写怎么控制延迟？</summary>

用小模型改写，首轮和完整问题跳过，多路检索并发执行，结果用 RRF 合并。

</details>

## 动手任务

改造 `QueryRewrite.java`：① 加一个 `needRewrite(String q)`，问题里没有"它 / 这个 / 那个"且长度超过 10 才跳过改写；② 用 `CompletableFuture.supplyAsync` 并发执行每条子查询的 `recall`，`join` 后再按原来的顺序合并，确认结果和串行一致。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 RAG 的查询改写。请给我 5 个真实用户的口语化提问（带指代、错别字、一句多问等问题），让我逐个写出改写后的查询，你点评我改写得好不好、有没有改偏，并在最后追问我"改写这一步怎么评估效果"。不要直接给改写结果。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 109 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day108](../Day108/README.md) ｜ [总目录](../INDEX.md) ｜ [Day110 →](../Day110/README.md)
