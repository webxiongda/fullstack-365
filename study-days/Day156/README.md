# Day 156 · 上下文压缩与摘要

> 第 23 周 · 多轮对话与上下文工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-25（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：在上下文超过阈值时把早期轮次增量压缩成结构化摘要，并说清摘要失真、触发时机和原文保留的处理方式

**为什么值得学**：滑动窗口会把"预算 3 万以内""必须对接飞书"这种早期约束丢掉，用户会觉得 AI 很健忘；摘要压缩是长对话和长任务 Agent 的标配

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 摘要压缩的流程？
2. 为什么要增量摘要？
3. 摘要失真怎么防？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 摘要压缩 | 把早期多轮对话交给模型写成一段短摘要，用摘要代替原文进上下文 |
| 增量摘要 | 每次只把"旧摘要 + 新挤出去的消息"发给模型，生成新摘要，不重复处理全部历史 |
| 结构化摘要 | 按固定字段写摘要：目标、约束、已确认事实、待办，比自由文本更不容易丢信息 |
| 压缩阈值 | 上下文达到预算的某个比例（比如 80%）就触发压缩 |
| 摘要游标 | summarized_until：摘要已经覆盖到第几条消息，之后的消息原样保留 |

#### 1. 为什么光裁剪不够

用户第 1 轮说"预算 3 万以内"，聊到第 20 轮问"那就买 A 吧？"。滑动窗口早把第 1 轮丢了，模型推荐了 5 万的方案。摘要压缩就是把这类长期有效的信息留下来，类似前端把关键状态从组件 state 提到全局 store，组件卸载了状态还在。

#### 2. 流程

1. 新一轮写入后算上下文 token 数。
2. 超过 `budget × 0.8`：挑出"游标之后、最近 keepTurns 轮之前"的消息。
3. 调用摘要模型：输入 = 旧摘要 + 这批消息；输出 = 新的结构化摘要。
4. 保存摘要，游标移到这批消息末尾。之后发给模型的是 system + 摘要 + 游标之后的原文。

今天代码在第 3 轮第一次触发压缩（没有旧摘要，2 条新消息），第 4、5 轮每次只带旧摘要 + 2 条新消息——增量处理，成本和新增内容成正比。

#### 3. 摘要失真怎么防

- 固定字段：目标 / 约束 / 已确认事实 / 待办。
- Prompt 要求数字、日期、专名原样保留；Schema 校验失败就不更新摘要。
- 原文全量保留可回溯；压缩放在本轮回答结束后异步做，来不及时用滑动窗口兜底。

**面试这样答：**超过阈值（如 80%）后，把游标之后、最近 N 轮之前的消息连同旧摘要交给小模型生成结构化摘要，再移动 summarized_until 游标；原文一条不删。增量摘要每次只处理新挤出去的消息，成本和新增内容成正比。摘要用固定字段、数字原样保留、失败不压缩，并异步执行避免拖慢回答。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day156Summary.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 156        # 打开这一天
node study-days/day.js 156 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day156Summary.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day156Summary {
    record Msg(String role, String text, int tokens) {}
```

#### 第 3 段 · 原文件第 6～10 行

```java
    static class Conv {
        List<Msg> history = new ArrayList<>();
        String summary = "";
        int cursor = 0;
        List<String> log = new ArrayList<>();
```

#### 第 4 段 · 原文件第 12～26 行

```java
        void addTurn(String user, String assistant) {
            history.add(new Msg("user", user, 20));
            history.add(new Msg("assistant", assistant, 20));
            int total = history.stream().mapToInt(Msg::tokens).sum();
            if (total > 100) { // 阈值：预算 125 的 80%
                int keepFrom = Math.max(cursor, history.size() - 4); // 最近 2 轮保留原文
                if (keepFrom > cursor) {
                    log.add("带旧摘要=" + !summary.isEmpty() + " 新消息数=" + (keepFrom - cursor));
                    summary = "目标:买 YokePro; 约束:预算 3 万/对接飞书; 已确认:"
                        + (summary.isEmpty() ? "方案 A" : "方案 A, 发票");
                    cursor = keepFrom;
                }
            }
        }
    }
```

#### 第 5 段 · 原文件第 28～39 行

```java
    public static void main(String[] args) {
        Conv c = new Conv();
        c.addTurn("我想买 YokePro，预算 3 万以内", "好的，预算 3 万");
        c.addTurn("要能对接飞书", "支持对接飞书");
        c.addTurn("还有别的吗", "还可以对接企业微信");
        c.addTurn("那就买 A 吧", "已确认 A 方案");
        c.addTurn("发票怎么开", "电子发票 3 个工作日");
        System.out.println("模型调用记录: " + c.log);
        System.out.println("全量历史仍有 " + c.history.size() + " 条消息");
        System.out.println("摘要: " + c.summary);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
模型调用记录: [带旧摘要=false 新消息数=2, 带旧摘要=true 新消息数=2, 带旧摘要=true 新消息数=2]
全量历史仍有 10 条消息
摘要: 目标:买 YokePro; 约束:预算 3 万/对接飞书; 已确认:方案 A, 发票
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码第几次 addTurn 开始触发压缩？

- A. 第 3 轮
- B. 第 1 轮
- C. 第 5 轮

<details><summary>答案与解析</summary>

**正确答案：A**。前两轮共 80 token，第 3 轮后 120 &gt; 100 阈值，触发压缩。

</details>

### 2. 先作答

第 5 轮结束后，全量历史还有几条消息？

- A. 2 条
- B. 4 条
- C. 10 条

<details><summary>答案与解析</summary>

**正确答案：C**。5 轮 × 2 条 = 10 条，数据库原文一条都不删。

</details>

### 3. 先作答

用户第 1 轮说预算 3 万，摘要写成"预算几万"，最有效的预防是？

- A. 把摘要写得更长
- B. 结构化摘要 + 要求数字原样保留 + 原文可回溯
- C. 不做摘要，全部原文发送

<details><summary>答案与解析</summary>

**正确答案：B**。固定字段 + 数字原样保留 + 原文可回溯，三者一起防失真。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 摘要压缩的流程？</summary>

超过阈值（如 80%）→ 取游标之后、最近 N 轮之前的消息 + 旧摘要 → 小模型生成结构化摘要 → 移动 summarized_until 游标；原文不删。

</details>

<details><summary>2. 为什么要增量摘要？</summary>

每次只处理新挤出去的消息和旧摘要，成本和新增内容成正比，不会随对话变长越来越贵。

</details>

<details><summary>3. 摘要失真怎么防？</summary>

固定字段的结构化摘要、要求数字和专名原样保留、Schema 校验失败就不压缩、原文全量保留可回溯。

</details>

## 动手任务

1. 运行代码，把阈值 100 改成 60，观察模型调用记录。
2. 把摘要字段里的"约束"删掉，想想会丢什么信息。
3. 写出你会把摘要压缩放在哪个时机做，为什么。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是上下文工程面试官。一次问一个问题：滑动窗口有什么问题、摘要压缩怎么触发、增量摘要怎么算、摘要失真怎么防。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 156 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day155](../Day155/README.md) ｜ [总目录](../INDEX.md) ｜ [Day157 →](../Day157/README.md)
