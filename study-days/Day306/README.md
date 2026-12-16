# Day 306 · Hot 100 冲刺：20 分钟解题模板与错题二刷

> 第 44 周 · 算法专题（二） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-22（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：建立 Hot 100 冲刺方法：20 分钟解题模板、按结果安排二刷、错题复盘，避免盲目刷题

**为什么值得学**：算法冲刺最怕刷了就忘；用间隔重复和错题二刷，把时间花在不会的题上

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Hot 100 三档结果对应的重做间隔？
2. 20 分钟解题模板怎么分？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 20 分钟模板 | 5 分钟审题 + 10 分钟写 + 5 分钟测试/复杂度 |
| 三档结果 | 独立做出 / 看提示 / 看题解，决定下次重做间隔 |
| 二刷 | 只看错题和没独立做出的题，不重复刷会的 |
| 题型识别 | 看到题先归类：哈希、双指针、滑动窗口、DP、图 |

**结论**：刷题的目标不是题量，而是**在 20 分钟内稳定写出中等题**。按结果安排 1/3/7 天重做，错题写清错因和模板。

#### 1. 20 分钟怎么分

- 0~5 分钟：复述题意、边界、例子，识别题型。
- 5~15 分钟：写代码，先写模板再补细节。
- 15~20 分钟：跑例子、检查边界、说复杂度。

#### 2. 三档结果

独立做出 → 7 天后重做；看提示 → 3 天后；看题解 → 1 天后。连续独立做出两次可以拉长到 21/60 天。

#### 3. 错题复盘

错题本只写三件事：错因（边界/模板/思路）、正确模板、下次提醒。不要抄整段题解。

#### 4. 冲刺节奏

每天 2 题，周末重做错题；考前两周只做错题和中等高频，不再开新题。

**面试这样答：**我用 20 分钟模板练题：5 分钟审题和识别题型，10 分钟写，5 分钟测试和复杂度。按独立/提示/题解三档安排 7/3/1 天重做，错题只记错因和模板，不抄题解。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day306Plan.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 306        # 打开这一天
node study-days/day.js 306 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day306Plan.java
```

### 分段参考（共 2 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～9 行

```java
public class Day306Plan {
    static int nextReview(String result) {
        return switch (result) {
            case "self" -> 7;
            case "hint" -> 3;
            case "answer" -> 1;
            default -> throw new IllegalArgumentException("unknown result");
        };
    }
```

#### 第 2 段 · 原文件第 11～16 行

```java
    public static void main(String[] args) {
        for (String result : new String[]{"self", "hint", "answer", "self"})
            System.out.println(result + " -> next review in " + nextReview(result) + " day(s)");
        System.out.println("mock: 45 min, 2 medium problems, 20 min each + 5 min review");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
self -> next review in 7 day(s)
hint -> next review in 3 day(s)
answer -> next review in 1 day(s)
self -> next review in 7 day(s)
mock: 45 min, 2 medium problems, 20 min each + 5 min review
```

## 自测题（先作答，再点开答案）

### 1. 先作答

看题解才做出的题，应该多久后重做？

- A. 1 天
- B. 7 天
- C. 30 天

<details><summary>答案与解析</summary>

**正确答案：A**。看题解说明还没掌握，尽快 1 天后重做。

</details>

### 2. 先作答

20 分钟模板里，审题和识别题型占多久？

- A. 5 分钟
- B. 10 分钟
- C. 15 分钟

<details><summary>答案与解析</summary>

**正确答案：A**。先花 5 分钟看清题意和题型，再写代码。

</details>

### 3. 先作答

错题本最应该记什么？

- A. 完整题解
- B. 错因、正确模板、下次提醒
- C. 题目难度

<details><summary>答案与解析</summary>

**正确答案：B**。记错因和模板，避免下次犯同样的错；抄题解收益低。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Hot 100 三档结果对应的重做间隔？</summary>

独立做出 7 天，看提示 3 天，看题解 1 天；连续独立可拉长到 21/60 天。

</details>

<details><summary>2. 20 分钟解题模板怎么分？</summary>

5 分钟审题/识别题型，10 分钟写，5 分钟测试和复杂度。

</details>

## 动手任务

1. 用今天代码的规则给自己排一周算法计划。
2. 整理最近 10 道错题，只写错因和模板。
3. 做一次 45 分钟限时模拟：2 道中等题。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是算法教练。根据我最近的错题（粘贴），帮我安排 7 天二刷计划；只问错因和模板，不要直接给题解。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 306 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day305](../Day305/README.md) ｜ [总目录](../INDEX.md) ｜ [Day307 →](../Day307/README.md)
