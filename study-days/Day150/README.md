# Day 150 · 忠实度与答案相关性：LLM-as-Judge

> 第 22 周 · RAG 评测与优化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-19（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 LLM-as-Judge 算忠实度和答案相关性：拆结论、逐条评审、解析 JSON、处理坏输出，并说清评审模型的偏差和校准方法

**为什么值得学**：检索指标只能说明"资料找对了"，答案有没有编、有没有跑题要靠生成指标；M22 要交忠实度数字，面试也常问"LLM 当评委靠谱吗"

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
- `node study-days/day.js 150`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 150 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 150 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 150 天：忠实度与答案相关性：LLM-as-Judge」，阶段目标：用 LLM-as-Judge 算忠实度和答案相关性：拆结论、逐条评审、解析 JSON、处理坏输出，并说清评审模型的偏差和校准方法。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 忠实度怎么算？
2. LLM-as-Judge 有哪些偏差，怎么让它可信？
3. 评审输出解析失败怎么处理？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| LLM-as-Judge | 用一个大模型按评分规则给另一个模型的输出打分 |
| 忠实度 faithfulness | 答案里的结论有几成能被给定资料支持，衡量有没有编 |
| 答案相关性 | 答案是不是在回答这个问题，衡量有没有跑题 |
| 结论拆分 claim | 把答案拆成一条条能单独判断对错的陈述 |
| 一致率 | 评审模型和人工标注结果相同的比例，用来校准评审 |

#### 1. 忠实度怎么算

今天代码把答案拆成 3 条结论：VIP 30 天内可退、5 个工作日到账、赠送优惠券。逐条让评审模型判断资料是否支持，只能回答 supported / unsupported。资料里没提"赠送优惠券"，所以忠实度 = 2 / 3 = 0.67。

#### 2. 坏输出怎么处理

第 2 条评审输出带了 markdown 围栏，先剥围栏再解析；第 3 条第一次输出"好的，我认为……"不是 JSON，重试一次还是不行，就**按不通过算**。评审出错时宁严勿松，不然坏输出会把分数抬高。真实项目用结构化输出（JSON Schema）能大幅减少格式问题。

#### 3. 评审模型的偏差和校准

- **打分漂移**：1～10 分不稳定，改成二元 supported / unsupported 更稳。
- **位置偏差**：两两比较 A/B 时交换顺序各评一次，两次一致才算数。
- **长度偏差 / 自我偏好**：长答案、同厂商模型更容易得高分，换厂商模型或多次投票。
- **校准**：定期抽一批和人工标注对一致率，低于阈值就修 rubric。

答案相关性是另一个维度：答案说"VIP 有专属客服和免运费券"，资料确实支持，忠实度高，但没回答"退款多久到账"，相关性低。

**面试这样答：**忠实度 = 被资料支持的结论数 / 结论总数，衡量幻觉；答案相关性衡量答非所问。做法是拆结论、二元判断、给明确规则、输出 JSON 并校验，解析失败按不通过算；定期和人工标注对一致率，用交换顺序、换厂商模型、多次投票减少偏差。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day150Judge.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 150        # 打开这一天
node study-days/day.js 150 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day150Judge.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～8 行

````java
public class Day150Judge {
    static String fakeJudge(String claim, int attempt) {
        if (claim.contains("30 天")) return "{\"verdict\":\"supported\"}";
        if (claim.contains("5 个工作日")) return "```json\n{\"verdict\":\"supported\"}\n```";
        return attempt == 1 ? "好的，我认为这条结论没问题" : "无法判断";
    }
````

#### 第 3 段 · 原文件第 10～15 行

````java
    static String parseVerdict(String raw) {
        String s = raw.replace("```json", "").replace("```", "").trim();
        int i = s.indexOf("\"verdict\"");
        if (i < 0) return "invalid";
        return s.contains("supported") && !s.contains("unsupported") ? "supported" : "unsupported";
    }
````

#### 第 4 段 · 原文件第 17～32 行

```java
    public static void main(String[] args) {
        List<String> claims = List.of("VIP 30 天内可退", "5 个工作日到账", "赠送优惠券");
        int supported = 0;
        for (String c : claims) {
            String v = parseVerdict(fakeJudge(c, 1));
            if (v.equals("invalid")) v = parseVerdict(fakeJudge(c, 2));
            if (v.equals("invalid")) v = "unsupported";
            System.out.println(c + " -> " + v);
            if (v.equals("supported")) supported++;
        }
        System.out.printf("faithfulness=%.2f (%d/%d)%n", (double) supported / claims.size(), supported, claims.size());
        String offTopic = "VIP 有专属客服和免运费券";
        String rel = parseVerdict("{\"verdict\":\"unsupported\"}");
        System.out.println("答案相关性: " + offTopic + " -> " + rel);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
VIP 30 天内可退 -> supported
5 个工作日到账 -> supported
赠送优惠券 -> unsupported
faithfulness=0.67 (2/3)
答案相关性: VIP 有专属客服和免运费券 -> unsupported
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码里 3 条结论的忠实度是？

- A. 1.00
- B. 0.67
- C. 0.33

<details><summary>答案与解析</summary>

**正确答案：B**。2 条 supported、1 条 unsupported，2/3 = 0.67。

</details>

### 2. 先作答

评审模型连续 2 次都没输出合法 JSON，今天代码怎么处理？

- A. 跳过这条结论
- B. 按 unsupported 计入，宁严勿松
- C. 按 supported 计入

<details><summary>答案与解析</summary>

**正确答案：B**。解析失败按不通过算，避免坏输出把分数抬高。

</details>

### 3. 先作答

答案是"VIP 有专属客服和免运费券"，问题问"VIP 退款多久到账"，哪个指标会低？

- A. 忠实度
- B. 答案相关性
- C. 两个都高

<details><summary>答案与解析</summary>

**正确答案：B**。资料支持这些说法所以忠实度不低，但没回答问题所以相关性低。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 忠实度怎么算？</summary>

把答案拆成独立结论，逐条让评审模型判断是否被检索资料支持，支持数 / 结论总数。

</details>

<details><summary>2. LLM-as-Judge 有哪些偏差，怎么让它可信？</summary>

打分漂移、位置偏差、长度偏差、自我偏好；用二元判断、temperature 0、明确规则、换厂商模型、多次投票，并和人工标注对一致率。

</details>

<details><summary>3. 评审输出解析失败怎么处理？</summary>

先剥 markdown 围栏再解析，失败重试一次，仍失败按不通过算。

</details>

## 动手任务

1. 运行代码，把第 3 条结论改成资料里有的内容，观察 faithfulness。
2. 把 parseVerdict 改成只认 supported，看看坏输出会怎样。
3. 写出你会和人工对一致率的 5 条样本。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 RAG 评测面试官。一次问一个问题：忠实度和相关性怎么算、LLM 评委有什么偏差、坏输出怎么处理、怎么校准评委。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 150 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day149](../Day149/README.md) ｜ [总目录](../INDEX.md) ｜ [Day151 →](../Day151/README.md)
