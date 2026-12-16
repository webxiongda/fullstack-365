# Day 173 · Agent 评测与回归

> 第 25 周 · Java Agent 工程化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-11（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 Golden Dataset 和规则断言评测 Agent，输出任务成功率、工具准确率，并接进 CI 防回归

**为什么值得学**：改 Prompt、换模型都可能让 Agent 变差；大厂 AI 岗必问“你怎么证明优化有效”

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
- `node study-days/day.js 173`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 173 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 173 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 173 天：Agent 评测与回归」，阶段目标：用 Golden Dataset 和规则断言评测 Agent，输出任务成功率、工具准确率，并接进 CI 防回归。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Agent 评测集至少覆盖哪三类？
2. 为什么评测要进 CI？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Golden Dataset | 一批人工确认过的问题、标准答案和应调用工具 |
| 任务成功率 | 最终结果正确的比例 |
| 工具准确率 | 该调用工具时调了、不该调时没调的比例 |
| 轨迹评测 | 不只看答案，还看步骤、工具选择和参数 |
| LLM-as-Judge | 用另一个模型按 rubric 打分，适合开放式答案 |

**结论**：Agent 评测要**规则优先、模型打分兜底、人工抽查校准**。每次改 Prompt/模型/工具都跑同一套集，指标下降就拦住。

#### 1. 评测集怎么建

从真实线上问题抽样，覆盖成功、需要澄清、应拒绝三类；每题写清输入、期望结果、允许的工具、禁止的动作。先 30~50 题，稳定后扩到 100~300 题。

#### 2. 指标

- 任务成功率：最终答案/状态是否正确。
- 工具准确率：该用工具时用了，不该用时没乱调。
- 轨迹评分：步骤是否最短、参数是否正确、有没有重复调用。
- 成本/延迟：平均 token、P95 耗时，作为约束指标。

#### 3. CI 回归

PR 里改了 Prompt、模型配置、工具定义就触发评测；成功率下降超过阈值（例如 5%）CI 失败。报告附失败用例和 diff，方便定位。

#### 4. LLM-as-Judge 的坑

裁判模型有偏好，评分标准要写细；关键用例用规则断言，模型打分只做辅助；定期人工抽查，防止裁判和被测模型一起跑偏。

**面试这样答：**我建 Golden Dataset，覆盖成功、澄清、拒绝三类；规则断言优先，开放式答案用 LLM-as-Judge，再人工抽查校准。指标看任务成功率、工具准确率、轨迹、成本和延迟；每次改 Prompt 或模型都跑同一套集，下降超过阈值 CI 失败。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day173Eval.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 173        # 打开这一天
node study-days/day.js 173 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day173Eval.java
```

### 分段参考（共 3 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.List;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day173Eval {
    record Case(String id, boolean success, boolean rightTool) {}
```

#### 第 3 段 · 原文件第 6～19 行

```java
    public static void main(String[] args) {
        var cases = List.of(
            new Case("c1", true, true),
            new Case("c2", true, false),
            new Case("c3", false, true),
            new Case("c4", true, true),
            new Case("c5", false, false));
        long ok = cases.stream().filter(Case::success).count();
        long tool = cases.stream().filter(Case::rightTool).count();
        System.out.printf("task success: %d/%d = %.0f%%%n", ok, cases.size(), ok * 100.0 / cases.size());
        System.out.printf("tool accuracy: %d/%d = %.0f%%%n", tool, cases.size(), tool * 100.0 / cases.size());
        System.out.println("failed cases: c3,c5 -> 进回归集");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
task success: 3/5 = 60%
tool accuracy: 3/5 = 60%
failed cases: c3,c5 -> 进回归集
```

## 自测题（先作答，再点开答案）

### 1. 先作答

Agent 评测为什么要看轨迹而不只看最终答案？

- A. 轨迹更好看
- B. 答案对但步骤可能越权/重复调用/成本高
- C. 最终答案无法保存

<details><summary>答案与解析</summary>

**正确答案：B**。轨迹能发现工具乱调、步骤冗余、越权等最终答案看不出的问题。

</details>

### 2. 先作答

CI 里评测成功率下降多少适合拦住？

- A. 任何下降都拦
- B. 按业务设阈值，例如 5%
- C. 下降 50% 才拦

<details><summary>答案与解析</summary>

**正确答案：B**。阈值按业务容忍度设；5% 是常见起点，关键业务可以更严。

</details>

### 3. 先作答

LLM-as-Judge 最需要注意什么？

- A. 裁判模型越大越好
- B. 评分标准要细，并人工抽查校准
- C. 完全替代人工

<details><summary>答案与解析</summary>

**正确答案：B**。裁判有偏好，必须细化 rubric 并人工抽查，不能完全替代规则和人工。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 评测集至少覆盖哪三类？</summary>

成功完成、需要澄清、应该拒绝。

</details>

<details><summary>2. 为什么评测要进 CI？</summary>

改 Prompt/模型/工具都可能回归；CI 用同一套集自动拦住下降。

</details>

## 动手任务

1. 为你的 AI 功能写 10 条评测用例：输入、期望结果、允许工具、禁止动作。
2. 选 3 个指标，写出计算方式和阈值。
3. 设计一张 CI 报告样例。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI 评测面试官。我给你一个 Agent 功能和评测集（粘贴），一次问一个问题：指标怎么定、轨迹怎么评、LLM-as-Judge 怎么校准、怎么接 CI。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 173 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day172](../Day172/README.md) ｜ [总目录](../INDEX.md) ｜ [Day174 →](../Day174/README.md)
