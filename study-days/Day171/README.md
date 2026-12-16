# Day 171 · 超时、重试、预算与熔断

> 第 25 周 · Java Agent 工程化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-09（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：给工具调用设计超时、重试、预算和熔断，能说清什么错误该重试、什么时候必须停

**为什么值得学**：Agent 调模型和工具都会慢、会失败；没有超时和预算，一次任务能把成本烧穿

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 哪些错误可以重试，哪些不能？
2. 一次 Agent Run 应该设哪些预算？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 超时 | 一次调用最多等多久，超过就放弃 |
| 重试 | 失败后再试，只对可重试错误有效 |
| 指数退避 | 每次重试间隔翻倍，再加随机抖动，避免同时打爆下游 |
| 预算 | 一次任务允许花的 token/金额/步数上限 |
| 熔断 | 下游连续失败时直接拒绝，给它恢复时间 |

**结论**：重试不是万能药。只对**超时、限流、5xx** 重试；4xx、参数错误、权限拒绝不要重试。每次重试都要计入预算，超预算就停。

#### 1. 错误分类

- 可重试：网络超时、连接重置、429、502/503/504。
- 不可重试：400 参数错、401/403 权限、404 不存在、业务规则拒绝。
- 不确定：超时但下游可能已执行；必须靠幂等键，不能盲目重试。

#### 2. 退避策略

第 n 次重试等待 `base × 2^n + random(0, jitter)`，例如 100ms、200ms、400ms，加 0~100ms 抖动。设置最大次数和最大总时长，避免无限重试。

#### 3. 预算和熔断

一次 Run 设 token 预算、金额预算、步数预算；每步扣减，低于阈值停止并返回已有结果。下游连续失败触发熔断，半开探测恢复。

#### 4. 取消传播

用户点停止后，取消信号要传到模型请求和工具执行；工具内部要检查中断标志，释放资源。否则前端停了，后端还在烧钱。

**面试这样答：**我只对超时、限流和 5xx 重试，4xx 和业务拒绝不重试；退避用指数加抖动，设最大次数和总时长。一次 Run 有 token、金额、步数预算，超了就停并返回已有结果。用户取消要传到上游请求和工具，避免后台继续烧钱。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day171Retry.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 171        # 打开这一天
node study-days/day.js 171 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day171Retry.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
public class Day171Retry {
    static int calls = 0;
```

#### 第 2 段 · 原文件第 4～8 行

```java
    static String flaky() {
        calls++;
        if (calls < 3) throw new RuntimeException("timeout");
        return "ok";
    }
```

#### 第 3 段 · 原文件第 10～25 行

```java
    public static void main(String[] args) {
        int maxAttempts = 4, budget = 100, used = 0;
        String result = "failed";
        for (int i = 1; i <= maxAttempts; i++) {
            used += 10;
            try {
                result = flaky();
                System.out.println("attempt " + i + " -> " + result);
                break;
            } catch (RuntimeException e) {
                System.out.println("attempt " + i + " -> " + e.getMessage() + ", used=" + used);
            }
            if (used >= budget) {
                System.out.println("budget exhausted");
                break;
            }
```

#### 第 4 段 · 原文件第 26～29 行

```java
        }
        System.out.println("final=" + result + ", attempts=" + calls);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
attempt 1 -> timeout, used=10
attempt 2 -> timeout, used=20
attempt 3 -> ok
final=ok, attempts=3
```

## 自测题（先作答，再点开答案）

### 1. 先作答

下面哪种错误最适合重试？

- A. 400 参数错误
- B. 503 下游暂时不可用
- C. 403 无权限

<details><summary>答案与解析</summary>

**正确答案：B**。503 是暂时性故障，可退避重试；400/403 重试也不会成功。

</details>

### 2. 先作答

指数退避为什么要加随机抖动？

- A. 让日志好看
- B. 避免大量客户端同时重试打爆下游
- C. 减少 token

<details><summary>答案与解析</summary>

**正确答案：B**。抖动打散重试时间，防止惊群。

</details>

### 3. 先作答

超时但下游可能已执行，正确做法是？

- A. 直接重试
- B. 用幂等键确认后再重试
- C. 忽略不管

<details><summary>答案与解析</summary>

**正确答案：B**。超时结果不确定，必须靠幂等键避免重复副作用。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 哪些错误可以重试，哪些不能？</summary>

超时、429、5xx 可重试；400、401/403、404、业务拒绝不重试。

</details>

<details><summary>2. 一次 Agent Run 应该设哪些预算？</summary>

token 预算、金额预算、步数预算，外加最大总时长。

</details>

## 动手任务

1. 给你负责的一个下游调用画错误分类表：可重试/不可重试/不确定。
2. 写一个退避策略：最大次数、间隔、抖动、总超时。
3. 给一次 AI 任务设 token 和金额预算，写出超预算后的降级。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是稳定性面试官。我给你一个下游调用和重试策略（粘贴），一次问一个问题：哪些错误该重试、退避怎么算、预算怎么设、超时后怎么防重复。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 171 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day170](../Day170/README.md) ｜ [总目录](../INDEX.md) ｜ [Day172 →](../Day172/README.md)
