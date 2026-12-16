# Day 124 · Token 计数与成本计算

> 第 18 周 · 结构化输出与工具调用 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-23（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 Java 计算一次模型调用的 token 与成本，说清输入/输出 token 价格不同、模型路由为什么能省 80% 费用

**为什么值得学**：140 万用户 C 端 AI 最现实的约束是成本；面试会问“怎么算一次请求多少钱、怎么降本”

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 一次模型调用成本怎么算？
2. C 端 AI 降本三个手段？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Token | 模型计费单位，约等于 0.5～1 个汉字或 4 个英文字符 |
| 输入 token | 发给模型的 prompt 计入输入价格 |
| 输出 token | 模型生成内容计入输出价格，通常更贵 |
| 成本路由 | 简单问题走便宜模型，复杂问题走旗舰模型 |
| 用量表 | 按模型/用户/功能记录 token 和费用，用于看板和配额 |

#### 1. 成本怎么算

`费用 = 输入 token × 输入单价 / 1000 + 输出 token × 输出单价 / 1000`。不同模型单价差 10 倍以上，所以模型路由和上下文压缩是 C 端 AI 的生死线。

#### 2. 今天代码的结果

同一个 800 输入 + 400 输出请求，便宜模型 1.0000、旗舰模型 8.0000，差 88%。真实项目要按租户/功能/模型记录用量，超预算熔断。

#### 3. 面试怎么讲

先讲单位经济：单次成本 × 日调用量 × 30 天；再说控制手段：小模型路由、语义缓存、上下文压缩、输出长度限制。

**面试这样答：**成本按输入/输出 token 分别乘单价计算；同一个请求便宜模型和旗舰模型能差 88%。我在 Java 网关按模型、租户、功能记录 token 和费用，简单请求路由到小模型，加语义缓存和上下文压缩，超预算熔断。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day124Cost.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 124        # 打开这一天
node study-days/day.js 124 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day124Cost.java
```

### 分段参考（共 3 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
public class Day124Cost {
    record Usage(String model, int inTok, int outTok, double inPrice, double outPrice) {}
```

#### 第 2 段 · 原文件第 4～6 行

```java
    static double cost(Usage u) {
        return (u.inTok() * u.inPrice() + u.outTok() * u.outPrice()) / 1000.0;
    }
```

#### 第 3 段 · 原文件第 8～15 行

```java
    public static void main(String[] args) {
        var cheap = new Usage("cheap", 800, 400, 0.5, 1.5);
        var flagship = new Usage("flagship", 800, 400, 4.0, 12.0);
        System.out.printf("cheap cost: %.4f%n", cost(cheap));
        System.out.printf("flagship cost: %.4f%n", cost(flagship));
        System.out.printf("saving: %.0f%%%n", (1 - cost(cheap) / cost(flagship)) * 100);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
cheap cost: 1.0000
flagship cost: 8.0000
saving: 88%
```

## 自测题（先作答，再点开答案）

### 1. 先作答

模型费用由哪两部分构成？

- A. 只有输入 token
- B. 输入 token × 输入单价 + 输出 token × 输出单价
- C. 固定月费

<details><summary>答案与解析</summary>

**正确答案：B**。按 token 计费，输入和输出单价通常不同，输出更贵。

</details>

### 2. 先作答

C 端 AI 降本最有效的手段之一是？

- A. 把温度调高
- B. 简单请求路由到便宜小模型 + 缓存
- C. 增加上下文长度

<details><summary>答案与解析</summary>

**正确答案：B**。模型路由、语义缓存和上下文压缩都是直接降本手段。

</details>

### 3. 先作答

为什么要按租户/功能记录用量？

- A. 方便写周报
- B. 做成本看板、配额和熔断
- C. 让日志更漂亮

<details><summary>答案与解析</summary>

**正确答案：B**。没有分账就不知道谁在烧钱，也无法做配额和预算熔断。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 一次模型调用成本怎么算？</summary>

输入 token × 输入单价 / 1000 + 输出 token × 输出单价 / 1000。

</details>

<details><summary>2. C 端 AI 降本三个手段？</summary>

模型路由（简单走小模型）、语义缓存、上下文压缩/限制输出。

</details>

## 动手任务

1. 运行代码，把调用量乘以 10 万，算出日成本。
2. 假设 60% 请求路由到 cheap，重算平均成本。
3. 写出你会记录的 5 个用量字段。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI 平台成本面试官。一次问一个问题：成本怎么归因、模型路由怎么选、缓存命中率怎么提升、预算熔断怎么做。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 124 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day123](../Day123/README.md) ｜ [总目录](../INDEX.md) ｜ [Day125 →](../Day125/README.md)
