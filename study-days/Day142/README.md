# Day 142 · 切片策略：固定长度、语义与父子块

> 第 21 周 · RAG 工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-11（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：实现固定长度、递归分隔符、父子块三种切片，并说清 chunk_size、overlap 怎么定

**为什么值得学**：切片决定检索的颗粒度：切太碎丢上下文，切太大向量不专一；面试问 RAG 必问"你怎么切的、为什么这么切"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. chunk_size 太大和太小分别有什么问题？
2. 父子块是怎么工作的？
3. overlap 有什么用？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 切片 chunk | 把长文档切成一段段，每段单独向量化、单独被检索 |
| chunk_size | 每段的长度上限，按字符或 token 算 |
| overlap 重叠 | 相邻两段共享的部分，减少一句话被切断后两边都看不懂 |
| 递归切分 | 先按大分隔符（段落）切，太长再按小分隔符（句子）切，最后才硬切 |
| 父子块 | 小的子块用来检索，命中后把它所在的大父块交给模型 |

#### 1. 固定长度切

每 N 个字切一刀，步长 N - overlap。实现最简单，但不管语义：今天代码里第 3 块开头是半句、结尾也是半句，两个主题混在一起。只适合格式很乱、没有结构的文本兜底。

#### 2. 递归分隔符切

分隔符从大到小试：`\n\n`（段落）→ `。`（句子）→ 硬切。相邻的小片段尽量合并到不超过 size。LangChain 的 RecursiveCharacterTextSplitter 就是这个思路，中文要把 `。！？；` 加进分隔符列表。

#### 3. 父子块

子块（句子级）用来做向量检索，命中后按 parent_id 取它所在的父块（段落级）交给模型。今天代码 3 个父块、8 个子块：小块负责"找得到"，大块负责"答得全"。

#### 4. 参数怎么定

- chunk_size：中文常见 300～600 字，英文 300～800 token；不要超过 Embedding 模型最大输入（超了会被静默截断）。
- overlap：10%～20%，保证跨边界的句子两边都留一点。
- 用评测集对比两种切法的 Recall@5，不要拍脑袋。

**面试这样答：**切片是在"检索准"和"上下文全"之间取舍：太小信息不全、一句话被切断；太大一块混多个主题，向量被平均，检索不准还浪费 token。默认按结构递归切 + 10%～20% overlap，长文档再加父子块：子块检索、父块给模型，参数用评测集验证。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day142Chunking.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 142        # 打开这一天
node study-days/day.js 142 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day142Chunking.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～14 行

```java
public class Day142Chunking {
    static List<String> fixed(String s, int size, int overlap) {
        List<String> out = new ArrayList<>();
        int start = 0;
        while (start < s.length()) {
            int end = Math.min(start + size, s.length());
            out.add(s.substring(start, end));
            if (end == s.length()) break;
            start += size - overlap;
        }
        return out;
    }
```

#### 第 3 段 · 原文件第 16～25 行

```java
    static List<String> splitKeep(String s, String sep) {
        List<String> out = new ArrayList<>();
        int start = 0, idx;
        while ((idx = s.indexOf(sep, start)) >= 0) {
            out.add(s.substring(start, idx + sep.length()));
            start = idx + sep.length();
        }
        if (start < s.length()) out.add(s.substring(start));
        return out;
    }
```

#### 第 4 段 · 原文件第 27～42 行

```java
    static List<String> recursive(String s, int max, String[] seps, int si) {
        s = s.trim();
        if (s.length() <= max) return List.of(s);
        if (si >= seps.length) return fixed(s, max, 0);
        List<String> out = new ArrayList<>();
        String cur = "";
        for (String piece : splitKeep(s, seps[si])) {
            piece = piece.trim();
            if (piece.isEmpty()) continue;
            if (cur.isEmpty()) cur = piece;
            else if ((cur + piece).length() <= max) cur = cur + piece;
            else { out.addAll(recursive(cur, max, seps, si + 1)); cur = piece; }
        }
        if (!cur.isEmpty()) out.addAll(recursive(cur, max, seps, si + 1));
        return out;
    }
```

#### 第 5 段 · 原文件第 44～57 行

```java
    public static void main(String[] args) {
        System.out.println("fixed=" + fixed("abcdefghij", 4, 1));
        String doc = "退款说明。VIP 用户 30 天内可退。普通用户 7 天内可退。\n\n"
            + "发票说明。电子发票 3 个工作日内开出。纸质发票需联系客服。\n\n"
            + "配送说明。全国包邮。";
        List<String> parents = Arrays.stream(doc.split("\n\n")).toList();
        List<String> children = new ArrayList<>();
        for (String p : parents) for (String c : p.split("。")) if (!c.isBlank()) children.add(c + "。");
        List<String> chunks = recursive(doc, 30, new String[]{"\n\n", "。"}, 0);
        System.out.println("recursive=" + chunks);
        System.out.println("parents=" + parents.size() + " children=" + children.size());
        System.out.println("child[0]=" + children.get(0));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
fixed=[abcd, defg, ghij]
recursive=[退款说明。VIP 用户 30 天内可退。, 普通用户 7 天内可退。, 发票说明。电子发票 3 个工作日内开出。纸质发票需联系客服。, 配送说明。全国包邮。]
parents=3 children=8
child[0]=退款说明。
```

## 自测题（先作答，再点开答案）

### 1. 先作答

fixed("abcdefghij", size=4, overlap=1) 的结果是？

- A. [abcd, efgh, ij]
- B. [abcd, defg, ghij]
- C. [abcd, defg, ghij, j]

<details><summary>答案与解析</summary>

**正确答案：B**。步长 = 4 - 1 = 3：abcd、defg、ghij，最后一块刚好到末尾就停。

</details>

### 2. 先作答

今天代码里父子块的数量是？

- A. 3 个父块、8 个子块
- B. 3 个父块、3 个子块
- C. 8 个父块、3 个子块

<details><summary>答案与解析</summary>

**正确答案：A**。三段段落是 3 个父块，每段拆成句子共 8 个子块。

</details>

### 3. 先作答

Embedding 模型最大输入 512 token，你的切片有 900 token，通常会怎样？

- A. 模型报错，入库失败
- B. 被静默截断，后半段等于没入库
- C. 模型自动切成两段分别向量化

<details><summary>答案与解析</summary>

**正确答案：B**。多数 Embedding 接口会直接截断超出部分，所以切片前要控制长度。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. chunk_size 太大和太小分别有什么问题？</summary>

太小信息不全、一句话被切断；太大一块混多个主题，向量被平均，检索不准，还浪费上下文 token。

</details>

<details><summary>2. 父子块是怎么工作的？</summary>

子块（句子级）用来做向量检索，命中后按 parent_id 取它所在的父块（段落级）交给模型。

</details>

<details><summary>3. overlap 有什么用？</summary>

让跨边界的句子在相邻两块里都保留一点上下文，常见取 chunk_size 的 10%～20%。

</details>

## 动手任务

1. 运行代码，把 recursive 的 max 改成 20，观察切块数量变化。
2. 把 overlap 改成 0，对比固定切分的输出。
3. 写出你给 YokeAgent 知识库定的 chunk_size 和理由。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 RAG 面试官。一次问一个问题：chunk_size 怎么定、overlap 多少合适、递归切分怎么实现、父子块为什么能提升效果。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 142 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day141](../Day141/README.md) ｜ [总目录](../INDEX.md) ｜ [Day143 →](../Day143/README.md)
