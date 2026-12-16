# Day 107 · 切片策略与元数据

> 第 16 周 · 企业级 RAG 原理 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-06（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会按段落切片并设置重叠，能给每个切片带上元数据，并说清切片大小怎么选

**为什么值得学**：切片质量直接决定检索上限；"chunk size 怎么定""为什么要 overlap""表格和代码怎么切"是 RAG 面试必问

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
- `node study-days/day.js 107`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 107 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 107 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 107 天：切片策略与元数据」，阶段目标：会按段落切片并设置重叠，能给每个切片带上元数据，并说清切片大小怎么选。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 切片为什么要重叠？
2. 切片要带哪些元数据？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 召回率 | 该找到的片段里，实际找到了多少比例 |
| Top-K | 只取相似度最高的前 K 条结果 |
| TokenTextSplitter | Spring AI 自带的切片器，按 Token 数切块 |
| split("\n\\s*\n") | 正则按空行切段落：换行 + 任意空白 + 换行 |

#### 核心讲解

结论：**切片是把长文档切成适合检索的小段**。太大，一段里混着好几个主题，向量被"平均"得很模糊，还浪费 Prompt 空间；太小，一句话缺少上下文，检索到了模型也看不懂。

| 策略 | 做法 | 优缺点 |
| --- | --- | --- |
| 固定长度 | 每 500 字切一刀 | 最简单，但会把一句话切成两半 |
| **按结构切** | 先按标题，再按段落，段落太长再按句子（递归切分） | 保留语义边界，最常用，今天的代码就是这种 |
| 语义切分 | 相邻句子向量相似度突然下降处切开 | 效果好，但要多算一遍 Embedding |
| 父子切片 | 小块用来检索，命中后把所在的大块交给模型 | 检索准、上下文全，存储多一份 |

**重叠（overlap）**：下一块开头带上上一块的结尾，一般 10%～20%。今天代码里不重叠时，第二块只剩"所以自调用时事务会失效"，单独看不知道原因；加了重叠后，第二块带上了"自调用不经过代理"，检索和回答都更完整。代价是存储变多、相同内容可能被重复召回，要在拼 Prompt 前去重。

**切片大小怎么选**：常见起点是 300～800 Token。没有标准答案，准备一批"问题 + 应命中的片段"做评估集（第 110 天细讲），对比几组参数，看召回率和回答正确率再定。FAQ 类短内容可以一问一答一个块；长篇技术文档适合大一些的块加父子切片。

**元数据（metadata）比你想的更重要**：

- **来源**：文档 ID、标题路径（第几章 / 第几节）、页码、切片序号。回答里的引用来源靠它，用户点击能跳回原文。
- **过滤**：知识库 ID、权限标签、部门、更新时间。检索时带上过滤条件，**权限要在检索层过滤**，不能召回后再过滤（Top-K 可能全被过滤掉）。
- **增量更新**：内容哈希、版本号。文档修改后只重算变了的块。
- **标题拼进正文**：把"事务 > 自调用"这样的标题路径拼在切片前面再向量化，召回效果通常明显变好。

**特殊内容**：表格不要按行切散，整表一块或转成"列名: 值"的文字；代码块保持完整；PDF 要先处理页眉页脚和分栏。

```
// Spring AI：读取 → 切分 → 写入向量库（类名和参数以官方文档为准）
List<Document> docs = new TextReader(resource).get();
List<Document> chunks = new TokenTextSplitter().apply(docs);   // 按 Token 切
chunks.forEach(c -> c.getMetadata().put("kbId", kbId));        // 带上元数据
vectorStore.add(chunks);
```

**面试这样答：**我们按文档结构递归切分：先按标题、再按段落，超长段落再按句子，块大小从 500 Token 左右起步，用评估集对比后确定，相邻块有 10%～20% 的重叠，避免关键句的上下文被切断。每个块带上文档 ID、标题路径、序号、知识库和权限标签、内容哈希，用于引用溯源、检索时的权限过滤和增量更新；标题路径还会拼进正文再向量化。表格和代码块单独处理，不切散。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Chunker.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 107        # 打开这一天
node study-days/day.js 107 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Chunker.java
```

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～7 行

```java
// 按段落切片 + 重叠 + 元数据：先按空行切段落，段落拼到上限就出一块，下一块带上上一块的最后一段
public class Chunker {
    record Chunk(String docId, int index, String heading, String text) {
        public String toString() { return docId + "#" + index + " [" + heading + "] " + text.length() + "字 | " + text.replace("\n", " / "); }
    }
```

#### 第 3 段 · 原文件第 9～24 行

```java
    static List<Chunk> split(String docId, String markdown, int maxChars, boolean overlap) {
        List<Chunk> chunks = new ArrayList<>();
        List<String> buf = new ArrayList<>();
        String heading = "", bufHeading = "";
        for (String para : markdown.split("\n\\s*\n")) {
            para = para.strip();
            if (para.isEmpty()) continue;
            if (para.startsWith("#")) { // 遇到新标题：先把手里的块交出去，块不跨标题
                flush(chunks, docId, bufHeading, buf);
                buf.clear();
                String[] lines = para.split("\n", 2);
                heading = lines[0].replaceFirst("^#+\\s*", "");
                if (lines.length < 2) continue;
                para = lines[1].strip();
            }
            int len = String.join("\n", buf).length();
```

#### 第 4 段 · 原文件第 25～37 行

```java
            if (!buf.isEmpty() && len + para.length() + 1 > maxChars) {
                flush(chunks, docId, bufHeading, buf);
                String last = buf.get(buf.size() - 1);
                buf.clear();
                // 重叠：上一块的最后一段放到下一块开头，避免一句话的上下文被切断
                if (overlap && last.length() + para.length() + 1 <= maxChars) buf.add(last);
            }
            if (buf.isEmpty()) bufHeading = heading;
            buf.add(para);
        }
        flush(chunks, docId, bufHeading, buf);
        return chunks;
    }
```

#### 第 5 段 · 原文件第 39～41 行

```java
    static void flush(List<Chunk> chunks, String docId, String heading, List<String> buf) {
        if (!buf.isEmpty()) chunks.add(new Chunk(docId, chunks.size(), heading, String.join("\n", buf)));
    }
```

#### 第 6 段 · 原文件第 43～46 行

```java
    public static void main(String[] args) {
        String doc = """
            # 事务
            Spring 用 AOP 代理实现声明式事务。
```

#### 第 7 段 · 原文件第 48 行

```java
            同一个类里方法自调用，不经过代理。
```

#### 第 8 段 · 原文件第 50 行

```java
            所以自调用时事务会失效。
```

#### 第 9 段 · 原文件第 52～53 行

```java
            # 索引
            联合索引遵循最左前缀原则。
```

#### 第 10 段 · 原文件第 55～64 行

```java
            范围查询之后的列用不上索引。
            """;
        System.out.println("== 不重叠 maxChars=45 ==");
        split("tx.md", doc, 45, false).forEach(System.out::println);
        System.out.println("== 重叠 maxChars=45 ==");
        split("tx.md", doc, 45, true).forEach(System.out::println);
        System.out.println("== 太大 maxChars=200 ==");
        split("tx.md", doc, 200, true).forEach(System.out::println);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 不重叠 maxChars=45 ==
tx.md#0 [事务] 41字 | Spring 用 AOP 代理实现声明式事务。 / 同一个类里方法自调用，不经过代理。
tx.md#1 [事务] 12字 | 所以自调用时事务会失效。
tx.md#2 [索引] 28字 | 联合索引遵循最左前缀原则。 / 范围查询之后的列用不上索引。
== 重叠 maxChars=45 ==
tx.md#0 [事务] 41字 | Spring 用 AOP 代理实现声明式事务。 / 同一个类里方法自调用，不经过代理。
tx.md#1 [事务] 30字 | 同一个类里方法自调用，不经过代理。 / 所以自调用时事务会失效。
tx.md#2 [索引] 28字 | 联合索引遵循最左前缀原则。 / 范围查询之后的列用不上索引。
== 太大 maxChars=200 ==
tx.md#0 [事务] 54字 | Spring 用 AOP 代理实现声明式事务。 / 同一个类里方法自调用，不经过代理。 / 所以自调用时事务会失效。
tx.md#1 [索引] 28字 | 联合索引遵循最左前缀原则。 / 范围查询之后的列用不上索引。
```

## 自测题（先作答，再点开答案）

### 1. 先作答

切片太大（一块 5000 字）主要会带来什么问题？

- A. 向量混了多个主题变得模糊，Prompt 也放不下几块
- B. 向量库存不下
- C. 模型无法回答中文

<details><summary>答案与解析</summary>

**正确答案：A**。一个向量要代表一大段内容，语义被平均掉；而且 Top-5 就把上下文窗口占满了。

</details>

### 2. 先作答

用户只能看自己部门的文档。正确的做法是？

- A. 先检索 Top-5，再过滤掉没权限的
- B. 检索时就带上部门过滤条件
- C. 在 Prompt 里告诉模型不要说别的部门的内容

<details><summary>答案与解析</summary>

**正确答案：B**。召回后再过滤，Top-5 可能全被过滤掉；靠 Prompt 约束不可靠，还可能泄露。权限必须在检索层过滤。

</details>

### 3. 先作答

今天代码里，不重叠时第二块是"所以自调用时事务会失效"，问题在哪？

- A. 太短，缺少"为什么"的上下文
- B. 没有问题
- C. 标题错了

<details><summary>答案与解析</summary>

**正确答案：A**。原因在上一块里，单独检索到这一块时模型不知道为什么会失效。重叠就是为了解决这个问题。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 切片为什么要重叠？</summary>

避免关键句的上下文被切到相邻块里；一般重叠 10%～20%，代价是存储增加，拼 Prompt 前要去重。

</details>

<details><summary>2. 切片要带哪些元数据？</summary>

文档 ID、标题路径、序号用于引用溯源；知识库和权限标签用于检索时过滤；内容哈希和版本用于增量更新。

</details>

## 动手任务

改造 `Chunker.java`：① 给 `Chunk` 加一个 `hash` 字段（用 `text.hashCode()` 即可），模拟增量更新：修改文档里的一段后重新切片，打印哪些块的 hash 变了，只有这些需要重新向量化；② 把标题拼在切片正文前面（例如"【事务】Spring 用 AOP……"），思考这样做对检索有什么好处。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 RAG 的切片策略。请给我一份真实场景：公司内部有 PDF 制度文件、带表格的产品价格表、Markdown 技术文档三类资料。让我分别设计切片方案和元数据，你逐个追问我的设计理由，指出可能的问题，不要直接给方案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 107 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day106](../Day106/README.md) ｜ [总目录](../INDEX.md) ｜ [Day108 →](../Day108/README.md)
