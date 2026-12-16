# Day 148 · 评测集怎么建

> 第 22 周 · RAG 评测与优化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-17（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：建一份可用的 RAG 评测集：题目从哪来、每题存哪些字段、覆盖哪些题型，并用 Java 脚本做自动体检和稳定切分

**为什么值得学**：没有评测集，所有 RAG 优化都是"感觉变好了"；面试官问"你怎么证明效果提升"，评测集就是答案的起点，M22 要交 50 题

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
- `node study-days/day.js 148`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 148 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 148 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 148 天：评测集怎么建」，阶段目标：建一份可用的 RAG 评测集：题目从哪来、每题存哪些字段、覆盖哪些题型，并用 Java 脚本做自动体检和稳定切分。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. RAG 评测集每道题要存哪些字段？
2. 评测集的题从哪里来、覆盖哪些题型？
3. 为什么用哈希切分 dev / test？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 评测集 | 一批固定的问题 + 标准答案 + 应命中的资料，每次改动后都拿它重跑打分 |
| gold 标注 | 人确认过的正确答案和应该被检索到的片段 |
| 题型 / 切面 | 按难度和场景分类：单跳、多跳、无答案、口语改写等 |
| dev / test 切分 | dev 集日常调参用，test 集只在发版前看，防止调参调到背答案 |
| JSONL | 每行一个 JSON 对象的文件格式，方便追加和 diff |

#### 1. 每道题存什么

| 字段 | 用途 | 例子 |
| --- | --- | --- |
| question | 用户会怎么问，越像真实口吻越好 | VIP 退款后多久到账？ |
| answer | 标准答案，给正确性和忠实度打分用 | 30 天内可退，5 个工作日到账 |
| gold | 应命中的资料，给 recall / MRR 用 | doc1#退款 |
| kind | 题型，出报告时按题型拆分看 | 多跳 |
| source | 题目来源，线上真实问题权重更高 | 线上日志 |

**关键细节**：gold 如果只存 chunk_id，换了切片策略 id 全变，评测集就废了。更稳的是存 `doc_id + 关键原文片段`，评测时判断哪个切片包含这段原文。

#### 2. 题目从哪来

按价值排序：**线上真实问题** > 业务专家出题 > LLM 根据切片合成后人工审核。LLM 合成的题容易照抄原文措辞，检索很容易命中，分数虚高。题型至少覆盖：单跳事实、口语改写、多跳、无答案、表格数字；多租户再加越权题。

#### 3. 自动体检与稳定切分

今天代码的体检查出两个问题：q6 重复题、q7 的 gold 文档不存在。dev/test 切分用 `hash(question) % 10 < 3`，同一个问题每次都落在同一集合，报告可复现；不要用 `random()`，否则每次运行题目乱跳。

**面试这样答：**评测集是 RAG 的单元测试。每题存问题、标准答案、应命中的资料（doc_id + 原文片段）、题型和来源；题目来源优先线上真实问题，其次业务专家，LLM 合成要人审。用脚本做重复和缺失体检，dev/test 用稳定哈希切分，保证每次报告可复现。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day148EvalSet.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 148        # 打开这一天
node study-days/day.js 148 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day148EvalSet.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day148EvalSet {
    record Case(String q, String answer, List<String> gold, String kind) {}
```

#### 第 3 段 · 原文件第 6～8 行

```java
    static int stableHash(String s) {
        return Math.floorMod(s.hashCode(), 1000003);
    }
```

#### 第 4 段 · 原文件第 10～25 行

```java
    public static void main(String[] args) {
        List<Case> cases = List.of(
            new Case("VIP 退款多久到账？", "30 天内可退，5 个工作日到账", List.of("doc1#退款"), "单跳"),
            new Case("怎么把钱退回来", "提交退款申请后 5 个工作日到账", List.of("doc1#退款"), "口语改写"),
            new Case("YokePro 负责人所在部门报销上限", "研发部 800 元", List.of("doc2#组织", "doc3#报销"), "多跳"),
            new Case("公司年会在哪办？", "不知道", List.of(), "无答案"),
            new Case("发票多久开出", "3 个工作日", List.of("doc4#发票"), "单跳"),
            new Case("VIP 退款多久到账？", "重复题", List.of("doc1#退款"), "单跳"),
            new Case("配送范围", "全国包邮", List.of("doc9#配送"), "单跳"));
        Set<String> docs = Set.of("doc1", "doc2", "doc3", "doc4");
        Set<String> seen = new HashSet<>();
        List<String> issues = new ArrayList<>();
        for (Case c : cases) {
            if (!seen.add(c.q())) issues.add("重复题: " + c.q());
            for (String g : c.gold()) if (!docs.contains(g.split("#")[0])) issues.add("gold 不存在: " + g);
        }
```

#### 第 5 段 · 原文件第 26～34 行

```java
        int dev = 0, test = 0;
        for (Case c : cases) {
            if (stableHash(c.q()) % 10 < 3) dev++;
            else test++;
        }
        System.out.println("cases=" + cases.size() + " issues=" + issues);
        System.out.println("dev=" + dev + " test=" + test);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
cases=7 issues=[重复题: VIP 退款多久到账？, gold 不存在: doc9#配送]
dev=1 test=6
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码的 lint 查出了几个问题？

- A. 1 个
- B. 2 个：q6 重复、q7 的 gold 不存在
- C. 0 个

<details><summary>答案与解析</summary>

**正确答案：B**。q6 和 q1 问题相同；q7 的 gold 指向不存在的 doc9。

</details>

### 2. 先作答

为什么评测集的 gold 最好存"文档 + 原文片段"而不是 chunk_id？

- A. chunk_id 太长
- B. 换切片策略后 chunk_id 全变，按原文判定命中才能复用
- C. 数据库不支持存 id

<details><summary>答案与解析</summary>

**正确答案：B**。切片策略一换，chunk_id 全变；按原文内容判定才能跨切法对比。

</details>

### 3. 先作答

dev / test 切分为什么不用 random()？

- A. random 太慢
- B. 每次运行结果不同，题目在集合间乱跳，报告不可复现
- C. random 不能生成小数

<details><summary>答案与解析</summary>

**正确答案：B**。用稳定哈希保证同一问题永远落在同一集合。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. RAG 评测集每道题要存哪些字段？</summary>

问题、标准答案、应命中的资料（文档 + 原文片段）、题型、来源，多租户再加所属知识库。

</details>

<details><summary>2. 评测集的题从哪里来、覆盖哪些题型？</summary>

线上真实问题优先，其次业务专家，LLM 合成要人审；覆盖单跳、口语改写、多跳、无答案、表格数字，多租户加越权题。

</details>

<details><summary>3. 为什么用哈希切分 dev / test？</summary>

同一问题每次落在同一集合，报告可复现，不会调参调到"背答案"。

</details>

## 动手任务

1. 运行代码，给 cases 加一道无答案题并确认不会触发 lint。
2. 把 q7 的 gold 改成存在的 doc4，观察 issues。
3. 写出你给 YokeAgent 出的 5 类题型各 1 题。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 RAG 评测面试官。一次问一个问题：评测集怎么建、gold 怎么存、题目怎么防泄漏、dev/test 怎么切、怎么保证评测稳定。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 148 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day147](../Day147/README.md) ｜ [总目录](../INDEX.md) ｜ [Day149 →](../Day149/README.md)
