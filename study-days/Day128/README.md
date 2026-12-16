# Day 128 · 超时、重试与指数退避

> 第 19 周 · 模型网关 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-27（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：给模型调用设计超时、重试、指数退避，并说清哪些错误该重试、哪些绝不能重试

**为什么值得学**：模型 API 超时和 5xx 很常见；无脑重试会烧钱、放大故障，面试必问退避和重试边界

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 哪些错误可以重试，哪些不能？
2. 指数退避公式和额外要求？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 超时 | 单次调用最多等待时间，防止线程被卡死 |
| 可重试错误 | 网络超时、429 限流、502/503/504 |
| 不可重试 | 400 参数错、401/403 权限、业务拒绝 |
| 指数退避 | 每次等待时间翻倍，可加随机抖动 |
| 最大次数 | 重试上限，超过就降级/报错 |

#### 1. 先分清错误类型

429/5xx/超时可以重试；400/401/403/404 重试也不会成功。超时但下游可能已执行时，要靠幂等键确认，不能盲目重试。

#### 2. 退避怎么算

第 i 次重试等待 `base × 2^i` 毫秒，加少量随机抖动避免惊群；同时设最大尝试次数和总超时。

#### 3. 代码输出

前两次模拟 503，等待 100ms、200ms，第三次成功。真实代码把 `sleep` 加上，并限制总耗时。

**面试这样答：**只有超时、429 和 5xx 才重试，400/401/403 不重试；重试用指数退避加抖动，设最大次数和总超时。超时结果不确定时先靠幂等键确认，避免重复副作用。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day128Retry.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 128        # 打开这一天
node study-days/day.js 128 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day128Retry.java
```

### 分段参考（共 3 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
public class Day128Retry {
    static int calls = 0;
```

#### 第 2 段 · 原文件第 4～8 行

```java
    static String call() {
        calls++;
        if (calls < 3) throw new RuntimeException("503");
        return "ok";
    }
```

#### 第 3 段 · 原文件第 10～23 行

```java
    public static void main(String[] args) {
        int base = 100, maxAttempts = 3;
        for (int i = 0; i < maxAttempts; i++) {
            try {
                System.out.println("attempt " + (i + 1) + " -> " + call());
                break;
            } catch (RuntimeException e) {
                int wait = base * (1 << i);
                System.out.println("attempt " + (i + 1) + " -> " + e.getMessage() + ", backoff=" + wait + "ms");
            }
        }
        System.out.println("total attempts=" + calls);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
attempt 1 -> 503, backoff=100ms
attempt 2 -> 503, backoff=200ms
attempt 3 -> ok
total attempts=3
```

## 自测题（先作答，再点开答案）

### 1. 先作答

下面哪个错误适合重试？

- A. 400 参数错
- B. 503 服务暂不可用
- C. 403 无权限

<details><summary>答案与解析</summary>

**正确答案：B**。503 是暂时性故障；400/403 重试也不会成功。

</details>

### 2. 先作答

指数退避第 3 次（i=2）的等待时间怎么算？

- A. base
- B. base × 2^2
- C. base + 2

<details><summary>答案与解析</summary>

**正确答案：B**。第 i 次（从 0 开始）等待 base × 2^i。

</details>

### 3. 先作答

超时但下游可能已执行，重试前应该？

- A. 直接重试
- B. 先靠幂等键确认
- C. 把超时调大

<details><summary>答案与解析</summary>

**正确答案：B**。超时结果不确定，幂等键避免重复扣款/发券。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 哪些错误可以重试，哪些不能？</summary>

超时、429、5xx 可重试；400、401/403、404、业务拒绝不重试。

</details>

<details><summary>2. 指数退避公式和额外要求？</summary>

等待 base × 2^i，加随机抖动；设最大次数和总超时。

</details>

## 动手任务

1. 运行代码，把 maxAttempts 改成 2，观察结果。
2. 给等待加随机抖动范围 0～50ms，写出伪代码。
3. 列出你业务里 3 个下游的超时和重试配置。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是稳定性面试官。一次问一个问题：哪些错误重试、退避怎么算、超时后怎么防重复、重试预算怎么控。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 128 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day127](../Day127/README.md) ｜ [总目录](../INDEX.md) ｜ [Day129 →](../Day129/README.md)
