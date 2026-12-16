# Day 145 · 引用来源与答案溯源

> 第 21 周 · RAG 工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-14（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：让模型按编号引用来源，并用程序校验引用（无引用、越界、数字不符），检索不到时明确回答"不知道"

**为什么值得学**：企业用户不信没出处的答案；带引用、可点开原文核对是知识库产品的基本要求，也是 M21 的验收标准

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 怎么让 RAG 的答案带可靠的引用？
2. RAG 的"不知道"在哪几个地方做？
3. 为什么编号用 [1][2] 而不是数据库 id？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 引用 citation | 答案里每个结论后面标 [1] [2]，对应给模型的第几个片段 |
| 溯源 grounding | 答案里的信息都能在给定资料里找到依据 |
| 拒答 | 资料不够时回答"不知道"，而不是凭模型自己的知识编 |
| 引用校验 | 程序检查模型给的引用是否存在、是否真的支持这句话 |
| 来源卡片 | 前端在答案下面展示的文件名 + 页码 + 原文片段，可点击跳转 |

#### 1. 引用分三步

1. **给片段编号**：用 [1] [2] 而不是数据库 id（c7），模型对短编号更不容易写错，服务端再映射回 chunk_id。
2. **要求模型按编号引用**：Prompt 说清三条规则——只根据资料回答；每句末尾标编号；资料里没有就说"不知道"。
3. **程序校验后再返回**：模型说的不能直接信，引用越界、引用了但数字对不上，都要在服务端拦下来。

#### 2. 校验什么

| 检查 | 例子 | 处理 |
| --- | --- | --- |
| 没有引用 | 这句话没有标 [n] | 删掉或标记未经核实 |
| 引用越界 | "退款不收手续费[5]"，只给了 2 个片段 | 删掉，典型的幻觉 |
| 数字不符 | "3 个工作日到账[2]"，原文是 5 个工作日 | 删掉或重新生成 |
| 通过 | "VIP 用户 30 天内可以退款[1]" | 保留，生成来源卡片 |

数字、日期、金额、专有名词的硬校验成本几乎为零，能拦住最危险的一类错误；语义是否支持的软校验交给 LLM-as-Judge 抽样做。

#### 3. 拒答要在两个地方做

检索后最高分低于阈值直接拒答，不调模型；Prompt 里也明确允许资料不足时回答不知道。阈值用无答案题在评测集上定。流式输出时前端要缓冲到右括号再把 [1] 渲染成引用链接，不能看到 "[" 就渲染。

**面试这样答：**引用分三步：片段用 [1][2] 编号放进 Prompt，要求每句标编号；服务端校验无引用、越界、数字不符，再映射回文档和页码返回 sources。拒答在两个地方做：检索最高分低于阈值直接拒答不调模型，Prompt 里也明确允许回答不知道。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day145Citations.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 145        # 打开这一天
node study-days/day.js 145 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day145Citations.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.regex.*;
```

#### 第 2 段 · 原文件第 4～5 行

```java
public class Day145Citations {
    record Source(String title, String text) {}
```

#### 第 3 段 · 原文件第 7～20 行

```java
    static List<String> check(String answer, List<Source> sources) {
        List<String> bad = new ArrayList<>();
        Matcher m = Pattern.compile("\\[(\\d+)\\]").matcher(answer);
        List<Integer> cited = new ArrayList<>();
        while (m.find()) cited.add(Integer.parseInt(m.group(1)));
        if (cited.isEmpty()) return List.of("无引用");
        for (int n : cited) if (n < 1 || n > sources.size()) bad.add("引用越界 [" + n + "]");
        Matcher num = Pattern.compile("(\\d+)\\s*个工作日").matcher(answer);
        while (num.find()) {
            boolean found = sources.stream().anyMatch(s -> s.text().contains(num.group(1) + " 个工作日"));
            if (!found) bad.add("数字不符 " + num.group(1) + " 个工作日");
        }
        return bad;
    }
```

#### 第 4 段 · 原文件第 22～35 行

```java
    public static void main(String[] args) {
        List<Source> sources = List.of(
            new Source("退款制度", "VIP 用户 30 天内可以退款，5 个工作日到账"),
            new Source("发票制度", "电子发票 3 个工作日开出"));
        String a1 = "VIP 用户 30 天内可以退款[1]。5 个工作日到账[1]。";
        String a2 = "退款不收手续费[5]。";
        String a3 = "退款 7 个工作日到账[1]。";
        System.out.println("a1 -> " + check(a1, sources));
        System.out.println("a2 -> " + check(a2, sources));
        System.out.println("a3 -> " + check(a3, sources));
        double topScore = 0.12;
        System.out.println(topScore < 0.5 ? "拒绝回答: 不知道：知识库里没有找到相关内容。" : "调用模型生成");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
a1 -> []
a2 -> [引用越界 [5]]
a3 -> [数字不符 7 个工作日]
拒绝回答: 不知道：知识库里没有找到相关内容。
```

## 自测题（先作答，再点开答案）

### 1. 先作答

只给了 2 个片段，模型输出"退款不收手续费[5]。"，check() 的结论是？

- A. 通过
- B. 引用越界 [5]
- C. 数字不符

<details><summary>答案与解析</summary>

**正确答案：B**。片段编号只有 1、2，[5] 越界，是典型幻觉。

</details>

### 2. 先作答

a3 是"退款 7 个工作日到账[1]。"，check() 的结论是？

- A. 通过
- B. 数字不符
- C. 引用越界

<details><summary>答案与解析</summary>

**正确答案：B**。来源里没有"7 个工作日"，数字对不上，删掉或重新生成。

</details>

### 3. 先作答

流式输出时前端收到 "...退款[" 和 "1]。" 两个分块，正确做法？

- A. 收到就渲染
- B. 缓冲到右括号再把 [1] 渲染成引用链接
- C. 丢弃不完整的分块

<details><summary>答案与解析</summary>

**正确答案：B**。引用标记被切在两个分块里，直接渲染会先露出 [ 再变成链接，应该缓冲到右括号。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 怎么让 RAG 的答案带可靠的引用？</summary>

片段用短编号放进 Prompt，要求每句标编号；服务端校验无引用、越界、数字不符，再映射回文档和页码返回 sources。

</details>

<details><summary>2. RAG 的"不知道"在哪几个地方做？</summary>

检索后最高分低于阈值直接拒答不调模型；Prompt 里明确允许资料不足时回答不知道；阈值用无答案题调。

</details>

<details><summary>3. 为什么编号用 [1][2] 而不是数据库 id？</summary>

短编号模型更不容易写错，服务端再映射回 chunk_id；数据库 id 又长又容易编错。

</details>

## 动手任务

1. 运行代码，把 a1 里的 3 改成 7，观察数字不符的提示。
2. 给 check 加一条"无引用"判断并跑一个没有 [n] 的答案。
3. 写出你会返回给前端的 sources 字段。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 RAG 面试官。一次问一个问题：引用怎么设计、服务端校验哪些内容、拒答在哪做、流式引用怎么渲染。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 145 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day144](../Day144/README.md) ｜ [总目录](../INDEX.md) ｜ [Day146 →](../Day146/README.md)
