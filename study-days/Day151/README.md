# Day 151 · RAG 常见失败模式与排查

> 第 22 周 · RAG 评测与优化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-20（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：按链路从前往后定位 RAG 失败的根因：知识缺失、解析丢失、召回失败、排序失败、上下文被裁、生成出错

**为什么值得学**：线上 RAG 答错是常态，能快速说出"问题出在哪一环、怎么验证、怎么修"是高级工程师和调包工程师的区别，面试场景题必考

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
- `node study-days/day.js 151`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 151 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 151 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 151 天：RAG 常见失败模式与排查」，阶段目标：按链路从前往后定位 RAG 失败的根因：知识缺失、解析丢失、召回失败、排序失败、上下文被裁、生成出错。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. RAG 答错的排查顺序？
2. 排查 RAG 问题的前提是什么？
3. 为什么排查要从前往后？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 失败模式 | RAG 答错的典型原因分类：知识、解析、召回、排序、上下文、生成 |
| Trace 链路记录 | 一次问答每一步的输入输出：改写结果、召回列表、Rerank 结果、最终 Prompt、答案 |
| 知识缺失 | 知识库里本来就没有答案 |
| lost in the middle | 长上下文中间的内容容易被模型忽略 |
| 坏例集 bad case | 线上答错的问题汇总，排查后加进评测集 |

#### 1. 排查顺序：从前往后

不要一上来就改 Prompt。沿着链路从前往后查，**第一个断掉的环节就是根因**：原文有没有 → 切片有没有 → 召回 top 50 有没有 → Rerank top 5 有没有 → 进 Prompt 了没有 → 模型用对了没有。越往前越便宜也越该先修。

#### 2. 六个环节和六种修法

| 环节 | 怎么判断 | 修法 |
| --- | --- | --- |
| ① 知识缺失 | 原文里搜不到关键事实 | 补文档；加拒答约束 |
| ② 解析 / 切片丢失 | 原文有，所有切片里都没有 | 换解析器、表格转行、调切片 |
| ③ 召回失败 | gold 不在 top 50 | 查询改写、加 BM25、换 Embedding |
| ④ 排序失败 | 在 top 50，不在 top 5 | 换 Rerank、调 k、元数据加权 |
| ⑤ 上下文被裁 | 在 top 5，但没进 Prompt | 压缩片段、调预算、重要放前面 |
| ⑥ 生成出错 | 资料进了 Prompt，答案还是错 | 换模型、改 Prompt、加引用校验 |

#### 3. 前提是每次都记 Trace

没有 Trace 就只能猜。每次问答记完整链路：改写结果、召回列表和分数、Rerank 结果、进 Prompt 的片段、答案、用户反馈。排查完的坏例要加进评测集，防止下次再犯。

**面试这样答：**排查 RAG 从前往后：原文有没有 → 切片有没有 → 召回 top 50 有没有 → Rerank top 5 有没有 → 进 Prompt 没有 → 模型用对没有，第一个断掉的就是根因。越往前越便宜，别一上来就改 Prompt；前提是每次问答都记完整 Trace，坏例加进评测集。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day151Diagnose.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 151        # 打开这一天
node study-days/day.js 151 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day151Diagnose.java
```

### 分段参考（共 3 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
public class Day151Diagnose {
    record Trace(boolean inDoc, boolean inChunks, boolean inRecall50, boolean inRerank5, boolean inPrompt, boolean answerOk) {}
```

#### 第 2 段 · 原文件第 4～12 行

```java
    static String diagnose(Trace t) {
        if (!t.inDoc()) return "① 知识缺失";
        if (!t.inChunks()) return "② 解析 / 切片丢失";
        if (!t.inRecall50()) return "③ 召回失败";
        if (!t.inRerank5()) return "④ 排序失败";
        if (!t.inPrompt()) return "⑤ 上下文被裁";
        if (!t.answerOk()) return "⑥ 生成出错";
        return "OK";
    }
```

#### 第 3 段 · 原文件第 14～26 行

```java
    public static void main(String[] args) {
        Trace[] qs = {
            new Trace(true, true, true, true, true, true),
            new Trace(true, false, false, false, false, false),
            new Trace(false, false, false, false, false, false),
            new Trace(true, true, false, false, false, false),
            new Trace(true, true, true, false, false, false),
            new Trace(true, true, true, true, false, false),
            new Trace(true, true, true, true, true, false)
        };
        for (int i = 0; i < qs.length; i++) System.out.println("q" + (i + 1) + " -> " + diagnose(qs[i]));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
q1 -> OK
q2 -> ② 解析 / 切片丢失
q3 -> ① 知识缺失
q4 -> ③ 召回失败
q5 -> ④ 排序失败
q6 -> ⑤ 上下文被裁
q7 -> ⑥ 生成出错
```

## 自测题（先作答，再点开答案）

### 1. 先作答

q5 的 gold 在召回 top50 里，但 Rerank top5 没有它，根因是？

- A. ③ 召回失败
- B. ④ 排序失败
- C. ⑥ 生成出错

<details><summary>答案与解析</summary>

**正确答案：B**。候选池里有，精排没提上来，属于排序失败。

</details>

### 2. 先作答

原文 PDF 里有"银行卡 | 5"，所有切片里都找不到这段，这是哪个环节？

- A. 召回失败
- B. 解析 / 切片丢失
- C. 生成出错

<details><summary>答案与解析</summary>

**正确答案：B**。原文有但切片没有，说明解析或切片把内容丢了。

</details>

### 3. 先作答

知识库里没有客服电话，模型却编了一个，最该做的两件事？

- A. 换更大的模型
- B. 补文档 + 加强拒答约束（阈值和 Prompt）
- C. 调大 top k

<details><summary>答案与解析</summary>

**正确答案：B**。知识缺失要补文档，同时用阈值和 Prompt 约束模型资料不足就说不知道。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. RAG 答错的排查顺序？</summary>

原文有没有 → 切片有没有 → 召回 top 50 有没有 → Rerank top 5 有没有 → 进 Prompt 没有 → 模型用对没有，第一个断掉的就是根因。

</details>

<details><summary>2. 排查 RAG 问题的前提是什么？</summary>

每次问答记完整 Trace：改写结果、召回列表、Rerank 结果、进 Prompt 的片段、答案和用户反馈。

</details>

<details><summary>3. 为什么排查要从前往后？</summary>

前面的环节断了，后面怎么调都没用，而且越往前越便宜、越容易验证。

</details>

## 动手任务

1. 运行代码，把 q4 的 inChunks 改成 false，观察输出。
2. 给你的 YokeAgent 设计 5 个必须记进 Trace 的字段。
3. 挑一个线上答错场景，按六步写出根因。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 RAG 排障面试官。一次问一个问题：答错怎么定位、六个环节怎么区分、每步怎么修、Trace 要记什么。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 151 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day150](../Day150/README.md) ｜ [总目录](../INDEX.md) ｜ [Day152 →](../Day152/README.md)
