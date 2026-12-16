# Day 141 · 文档解析：PDF、Word、Markdown

> 第 21 周 · RAG 工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-10（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：把 PDF、Word、Markdown 解析成统一的 Block 列表（文本 + 来源位置），说清每种格式的坑和工具选型

**为什么值得学**：RAG 答得好不好，上限由解析决定：解析丢了的内容，后面检索和模型都救不回来；YokeAgent 知识库上传后的第一步就是解析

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
- `node study-days/day.js 141`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 141 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 141 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 141 天：文档解析：PDF、Word、Markdown」，阶段目标：把 PDF、Word、Markdown 解析成统一的 Block 列表（文本 + 来源位置），说清每种格式的坑和工具选型。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. PDF 解析最常见的坑有哪些？
2. 为什么每个 Block 都要带位置元数据？
3. 表格内容怎么入库？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 文档解析 | 把各种格式的文件变成"干净文本 + 结构信息"，后面才能切片和向量化 |
| 文字型 / 扫描型 PDF | 文字型能直接提取字符；扫描型是一张张图片，必须先 OCR |
| 版面分析 | 识别页面里哪块是标题、正文、表格、页眉页脚、双栏，决定阅读顺序 |
| run | Word 里一段连续同格式的文字；一句话改过格式就会被拆成好几个 run |
| Block | 统一结构：来源文件 + 位置（页码 / 标题路径）+ 文本 |

#### 1. 三种格式的本质区别

| 格式 | 里面存什么 | 主要的坑 |
| --- | --- | --- |
| PDF | 排版指令：在坐标 (x, y) 处画某个字形，没有段落和标题概念 | 页眉页脚重复、双栏顺序乱、表格变散字、扫描件没文字层、字体缺映射中文乱码 |
| Word（docx） | 一个 zip 包，正文在 word/document.xml，有段落和样式 | 一句话被拆成多个 run 要拼起来；页眉页脚在别的 xml；老 .doc 是二进制 |
| Markdown | 纯文本 + 标记，# 就是标题层级 | 代码块里的 # 不是标题；表格要保留行列 |

#### 2. 统一输出 Block

今天代码把 Markdown 按标题路径切成 Block（`产品手册 > 退款`），把 docx 的多个 run 拼成一段，去掉 PDF 每页重复的页眉。每个 Block 都带位置元数据，后面引用才能回答"出自第几页 / 哪个标题下"。

#### 3. 表格怎么入库

不要拍平成一串字，转成 Markdown 表格，或者每行转成"列名：值"，保留行列对应关系。扫描件先 OCR（PaddleOCR / Tesseract / 多模态模型）。

**面试这样答：**解析的目标是把不同格式统一成带位置元数据的 Block 列表：文本决定能不能检索到，位置决定能不能给出引用。PDF 有页眉页脚、双栏、表格、扫描件、字体映射等坑；Word 要把拆开的 run 拼起来；Markdown 按标题路径切。表格转成行列结构，不要拍平。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day141ParseDocs.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 141        # 打开这一天
node study-days/day.js 141 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day141ParseDocs.java
```

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day141ParseDocs {
    record Block(String loc, String text) {}
```

#### 第 3 段 · 原文件第 6～21 行

```java
    static List<Block> parseMd(String md) {
        List<Block> out = new ArrayList<>();
        Deque<String> heads = new ArrayDeque<>();
        for (String line : md.split("\n")) {
            line = line.trim();
            if (line.isEmpty()) continue;
            if (line.startsWith("#")) {
                int level = line.indexOf(' ') > 0 ? line.indexOf(' ') : 1;
                while (heads.size() >= level) heads.removeLast();
                heads.addLast(line.substring(level).trim());
            } else {
                out.add(new Block(String.join(" > ", heads), line));
            }
        }
        return out;
    }
```

#### 第 4 段 · 原文件第 23～30 行

```java
    static String parseDocx(String xml) {
        StringBuilder sb = new StringBuilder();
        for (String part : xml.split("<w:t>")) {
            int end = part.indexOf("</w:t>");
            if (end >= 0) sb.append(part, 0, end);
        }
        return sb.toString();
    }
```

#### 第 5 段 · 原文件第 32～40 行

```java
    static List<String> parsePdf(List<String> pages) {
        List<String> out = new ArrayList<>();
        for (String page : pages) {
            for (String line : page.split("\n")) {
                if (!line.trim().equals("ACME Handbook") && !line.isBlank()) out.add(line.trim());
            }
        }
        return out;
    }
```

#### 第 6 段 · 原文件第 42～50 行

```java
    public static void main(String[] args) {
        String md = "# 产品手册\n## 退款\n退款 7 天内可申请。\n## 发票\n电子发票 3 个工作日开出。";
        for (Block b : parseMd(md)) System.out.println("md  [" + b.loc() + "] " + b.text());
        String docx = "<w:r><w:t>差旅住宿每晚上限 </w:t></w:r><w:r><w:t>500 元</w:t></w:r>";
        System.out.println("docx " + parseDocx(docx));
        List<String> pdf = List.of("ACME Handbook\n退款 7 天内可申请。", "ACME Handbook\n发票 3 个工作日开出。");
        System.out.println("pdf  " + parsePdf(pdf));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
md  [产品手册 > 退款] 退款 7 天内可申请。
md  [产品手册 > 发票] 电子发票 3 个工作日开出。
docx 差旅住宿每晚上限 500 元
pdf  [退款 7 天内可申请。, 发票 3 个工作日开出。]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

docx 里一段被拆成两个 run："差旅住宿每晚上限 " 和 "500 元"，解析结果是？

- A. 差旅住宿每晚上限
- B. 差旅住宿每晚上限 500 元
- C. 500 元

<details><summary>答案与解析</summary>

**正确答案：B**。同一段落里的多个 run 要按顺序拼起来，不能只取第一个。

</details>

### 2. 先作答

Markdown "# 产品手册 / ## 退款 / ## 发票" 中，发票内容的 loc 是？

- A. 发票
- B. 产品手册 &gt; 发票
- C. 产品手册 &gt; 退款 &gt; 发票

<details><summary>答案与解析</summary>

**正确答案：B**。二级标题会弹出同级及更深的标题，所以发票的路径是"产品手册 &gt; 发票"。

</details>

### 3. 先作答

扫描版合同 PDF 用 extract_text() 提取，最可能得到？

- A. 完整合同文字
- B. 空字符串或几乎为空
- C. 自动 OCR 出全文

<details><summary>答案与解析</summary>

**正确答案：B**。扫描件只有图片没有文字层，必须先 OCR。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. PDF 解析最常见的坑有哪些？</summary>

页眉页脚页码重复、双栏阅读顺序错乱、表格被拍平、扫描件没有文字层要 OCR、字体缺映射导致中文乱码。

</details>

<details><summary>2. 为什么每个 Block 都要带位置元数据？</summary>

检索结果要能回答出自哪个文件第几页、哪个标题下，这是引用溯源的基础，也方便排查解析问题。

</details>

<details><summary>3. 表格内容怎么入库？</summary>

不要拍平成一串字，转成 Markdown 表格或每行转成"列名：值"，保留行列对应关系。

</details>

## 动手任务

1. 运行代码，在 md 里再加一行"## 换货"，观察 Block 的 loc。
2. 把 parseDocx 的输入加一个空 run，确认输出不受影响。
3. 写出你会存进元数据的 4 个字段。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 RAG 面试官。一次问一个问题：PDF/Word/Markdown 各自有什么坑、Block 为什么要带位置、表格怎么入库、扫描件怎么办。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 141 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day140](../Day140/README.md) ｜ [总目录](../INDEX.md) ｜ [Day142 →](../Day142/README.md)
