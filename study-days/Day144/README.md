# Day 144 · 查询改写与多路召回

> 第 21 周 · RAG 工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-13（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用查询改写（指代消解、多查询、HyDE）和多路召回（BM25 + 向量）提高召回，并用 RRF 合并结果

**为什么值得学**：用户的问题经常是"那它呢"这种口语，直接检索什么都找不到；改写 + 多路召回是线上 RAG 提升召回最直接的手段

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
- `node study-days/day.js 144`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 144 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 144 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 144 天：查询改写与多路召回」，阶段目标：用查询改写（指代消解、多查询、HyDE）和多路召回（BM25 + 向量）提高召回，并用 RRF 合并结果。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么要做查询改写？常见方式有哪些？
2. 为什么用 RRF 合并多路召回？
3. 改写失败怎么办？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 查询改写 | 检索前让模型把用户原话改成更适合检索的问题 |
| 指代消解 | 结合对话历史，把"它""那个"换成具体的东西 |
| Multi-Query | 把一个问题改写成几个不同说法或子问题，分别检索 |
| HyDE | 先让模型写一段"假设答案"，用这段假答案去做向量检索 |
| 多路召回 | 同时用向量、BM25、标题匹配等方式召回，再合并 |

#### 1. 为什么原问题检索不到

对话历史里在聊 YokePro 会员，用户问"那它能退吗，多久到账？"。原问题里没有"YokePro"，直接检索只能找到 d4（到账时间），完全漏掉 YokePro 的退款政策 d1。改写后的独立问题"YokePro 会员能退款吗，退款多久到账"里 d1 排第一。

#### 2. 常用改写方式

| 方式 | 解决什么 | 代价 |
| --- | --- | --- |
| 指代消解 / 独立问题 | 多轮对话里的"它、那个、刚才说的" | 一次小模型调用，多轮必做 |
| Multi-Query | 用户说法和文档说法不一致 | 检索次数翻倍 |
| 问题拆分 | 一句话问了两个问题 | 合并答案时要去重 |
| HyDE | 问题和文档写法差太远 | 假设答案编错会把检索带偏 |

#### 3. 多路召回 + RRF

改写后的查询分别走 BM25 和向量，各自取 top N，用 RRF 按名次合并。改写是一次额外 LLM 调用：用小模型、设超时，失败就退回原问题，不能因为改写把主流程拖挂。改写结果要记进 Trace 方便排查。

**面试这样答：**召回差的第一原因常常不是向量模型不好，而是问题本身不适合检索。多轮对话先做指代消解生成独立问题，再用 Multi-Query 或 HyDE 扩展；然后向量和 BM25 多路召回，用 RRF 按名次合并，最后 Rerank 精排。改写用小模型并设超时，失败退回原问题。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day144Rewrite.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 144        # 打开这一天
node study-days/day.js 144 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day144Rewrite.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～11 行

```java
public class Day144Rewrite {
    static Map<String, String> docs = new LinkedHashMap<>();
    static {
        docs.put("d1", "YokePro 会员 30 天内可退款 退款 5 个工作日返还");
        docs.put("d2", "YokePro 会员价格 每月 39 元");
        docs.put("d3", "YokePro 会员支持多设备同时登录");
        docs.put("d4", "退款到账时间一般为 5 个工作日");
        docs.put("d5", "发票开具后 3 个工作日发送邮箱");
    }
```

#### 第 3 段 · 原文件第 13～28 行

```java
    static List<String> tokens(String s) {
        List<String> out = new ArrayList<>();
        StringBuilder ascii = new StringBuilder(), cjk = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (c < 128 && Character.isLetterOrDigit(c)) ascii.append(Character.toLowerCase(c));
            else if (c >= 0x4e00 && c <= 0x9fff) {
                if (ascii.length() > 0) { out.add(ascii.toString()); ascii.setLength(0); }
                cjk.append(c);
            } else {
                if (ascii.length() > 0) { out.add(ascii.toString()); ascii.setLength(0); }
                if (cjk.length() > 0) { for (int i = 0; i < cjk.length() - 1; i++) out.add(cjk.substring(i, i + 2)); cjk.setLength(0); }
            }
        }
        if (ascii.length() > 0) out.add(ascii.toString());
        if (cjk.length() > 0) for (int i = 0; i < cjk.length() - 1; i++) out.add(cjk.substring(i, i + 2));
        return out;
```

#### 第 4 段 · 原文件第 29 行

```java
    }
```

#### 第 5 段 · 原文件第 31～41 行

```java
    static List<String> search(String q) {
        Set<String> qt = new HashSet<>(tokens(q));
        List<Map.Entry<String, Integer>> scored = new ArrayList<>();
        for (var e : docs.entrySet()) {
            int hit = 0;
            for (String t : new HashSet<>(tokens(e.getValue()))) if (qt.contains(t)) hit++;
            if (hit > 0) scored.add(Map.entry(e.getKey(), hit));
        }
        scored.sort((a, b) -> b.getValue() - a.getValue());
        return scored.stream().map(Map.Entry::getKey).toList();
    }
```

#### 第 6 段 · 原文件第 43～47 行

```java
    static List<String> rrf(int k, List<List<String>> lists) {
        Map<String, Double> m = new HashMap<>();
        for (List<String> l : lists) for (int i = 0; i < l.size(); i++) m.merge(l.get(i), 1.0 / (k + i + 1), Double::sum);
        return m.entrySet().stream().sorted((a, b) -> Double.compare(b.getValue(), a.getValue())).map(Map.Entry::getKey).toList();
    }
```

#### 第 7 段 · 原文件第 49～57 行

```java
    public static void main(String[] args) {
        String raw = "那它能退吗，多久到账？";
        String rewritten = "YokePro 会员能退款吗 退款多久到账";
        System.out.println("raw top=" + search(raw));
        System.out.println("rewritten top=" + search(rewritten));
        List<List<String>> lists = List.of(search("YokePro 会员 退款"), search("退款多久到账"), search("YokePro 会员 价格"));
        System.out.println("rrf top3=" + rrf(60, lists).stream().limit(3).toList());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
raw top=[d4]
rewritten top=[d1, d2, d3, d4]
rrf top3=[d1, d2, d4]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码里，原问题"那它能退吗，多久到账？"直接检索的结果是？

- A. [d1, d4]
- B. [d4]
- C. []

<details><summary>答案与解析</summary>

**正确答案：B**。原问题没有 YokePro 字样，只命中了含"到账"的 d4，漏掉 d1。

</details>

### 2. 先作答

用户问"错误码 E1024 是什么意思"，哪一路召回更靠谱？

- A. 纯向量检索
- B. BM25 / 关键词检索
- C. 两路完全一样

<details><summary>答案与解析</summary>

**正确答案：B**。错误码、型号这类需要字面精确匹配，BM25 更靠谱，向量负责语义。

</details>

### 3. 先作答

HyDE 的主要风险是？

- A. 检索速度变快
- B. 假设答案如果编错了，会把检索带偏到错误文档
- C. 不能用于中文

<details><summary>答案与解析</summary>

**正确答案：B**。HyDE 用模型生成的假设答案去检索，假设答案错就会带偏召回。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么要做查询改写？常见方式有哪些？</summary>

原问题常有代词、口语、复合问题，不适合检索；常见方式是生成独立问题、Multi-Query、问题分解、HyDE。

</details>

<details><summary>2. 为什么用 RRF 合并多路召回？</summary>

不同召回的分数量纲不同（余弦 vs BM25），RRF 只按名次算 1/(k+rank) 求和，不用归一化，简单稳定。

</details>

<details><summary>3. 改写失败怎么办？</summary>

用小模型并设超时，失败退回原问题；改写结果记录到 Trace，便于排查召回问题。

</details>

## 动手任务

1. 运行代码，把 raw 改成"YokePro 能退吗"，观察结果。
2. 给 search 加一路"标题匹配"，再用 rrf 合并。
3. 写出你会记录到 Trace 的 3 个改写字段。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 RAG 面试官。一次问一个问题：为什么改写、指代消解怎么做、Multi-Query 和 HyDE 的代价、多路召回怎么融合。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 144 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day143](../Day143/README.md) ｜ [总目录](../INDEX.md) ｜ [Day145 →](../Day145/README.md)
