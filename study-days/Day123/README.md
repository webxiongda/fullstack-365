# Day 123 · Jackson / Bean Validation 校验与重试

> 第 18 周 · 结构化输出与工具调用 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-22（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：工具参数校验失败时，把具体错误回传模型，让模型在 2 次内自我修正，而不是直接抛 500

**为什么值得学**：模型第一次给的参数经常不对（金额为负、订单号格式错）；能否自愈是 Agent 工程能力的分水岭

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
- `node study-days/day.js 123`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 123 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 123 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 123 天：Jackson / Bean Validation 校验与重试」，阶段目标：工具参数校验失败时，把具体错误回传模型，让模型在 2 次内自我修正，而不是直接抛 500。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 工具参数校验失败怎么让模型自愈？
2. 为什么要记录重试次数？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 参数校验 | 工具执行前检查必填、类型、范围、格式 |
| 错误回传 | 把校验错误作为 tool 结果交给模型，让它修正 |
| 最大重试 | 防止模型反复犯同一个错，通常 2 次 |
| 自愈闭环 | 校验 → 错误 → 修正 → 再校验 |
| 兜底 | 重试耗尽仍失败就转人工或返回明确失败 |

#### 1. 为什么不能直接抛异常

模型第一次参数错了是常态。如果直接 500，用户看到“系统异常”，模型也没机会修正。正确做法是把错误文本作为工具结果回传，模型看到 `amountFen must be > 0` 后会改。

#### 2. 重试要有上限

模型可能反复给同一个错参数；设最大 2 次，仍失败就返回 `VALIDATION_ERROR`。每次重试都记录尝试次数，便于评测。

#### 3. 代码看 main

`fakeLlm` 第 1 次参数非法抛异常，第 2 次修正；循环最多 3 次。真实项目里异常文本就是回传给模型的 `tool` 消息。

**面试这样答：**工具参数先做 Schema 校验，失败不直接抛 500，而是把具体错误作为 tool 结果回传模型，让它修正；最多重试 2 次，仍失败返回统一错误码并转人工，同时记录重试次数用于评测。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day123Retry.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 123        # 打开这一天
node study-days/day.js 123 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day123Retry.java
```

### 分段参考（共 3 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
public class Day123Retry {
    record Args(String orderId, int amountFen) {}
```

#### 第 2 段 · 原文件第 4～7 行

```java
    static Args fakeLlm(int attempt) {
        if (attempt == 1) throw new IllegalArgumentException("amountFen must be > 0");
        return new Args("A1024", 12900);
    }
```

#### 第 3 段 · 原文件第 9～20 行

```java
    public static void main(String[] args) {
        for (int attempt = 1; attempt <= 3; attempt++) {
            try {
                Args parsed = fakeLlm(attempt);
                System.out.println("attempt " + attempt + " -> OK " + parsed);
                break;
            } catch (IllegalArgumentException e) {
                System.out.println("attempt " + attempt + " -> INVALID: " + e.getMessage());
            }
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
attempt 1 -> INVALID: amountFen must be > 0
attempt 2 -> OK Args[orderId=A1024, amountFen=12900]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

工具参数非法时，最合适的返回是？

- A. 500 系统错误
- B. 把字段错误作为 tool 结果回传模型
- C. 静默忽略

<details><summary>答案与解析</summary>

**正确答案：B**。错误回传让模型有机会修正，同时用户看到的是可解释的失败。

</details>

### 2. 先作答

为什么重试要有上限？

- A. 日志太多
- B. 模型可能反复犯同一个错，消耗 token
- C. Java 不支持无限循环

<details><summary>答案与解析</summary>

**正确答案：B**。没有上限会烧 token 且拖慢响应；2 次后转人工。

</details>

### 3. 先作答

重试次数应该记录到哪？

- A. 只打印到控制台
- B. 作为指标/trace 记录，用于评测和排障
- C. 不记录

<details><summary>答案与解析</summary>

**正确答案：B**。重试次数是 Agent 质量指标，进入 Trace 便于定位模型或工具问题。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 工具参数校验失败怎么让模型自愈？</summary>

把具体字段错误作为 tool 消息回传，模型据此修正；最多重试 2 次，仍失败兜底。

</details>

<details><summary>2. 为什么要记录重试次数？</summary>

它是评测指标，能发现模型或工具描述的问题；也用于成本与超时分析。

</details>

## 动手任务

1. 运行代码，观察两次尝试输出。
2. 让 fakeLlm 第 1、2 次都失败，看循环在第 3 次停止。
3. 把错误消息改成中文，思考模型是否能理解。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 Agent 工程师面试官。围绕“工具参数校验失败重试”一次问一个问题：错误怎么回传、重试几次、怎么防重复副作用、怎么记录指标。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 123 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day122](../Day122/README.md) ｜ [总目录](../INDEX.md) ｜ [Day124 →](../Day124/README.md)
