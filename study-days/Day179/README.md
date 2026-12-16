# Day 179 · 首 Token 时延与吞吐

> 第 26 周 · AI 全栈整合上线 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-17（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：说清 TTFT、TPOT、端到端时延和吞吐的定义与组成，用可注入时钟埋点算出 P50 / P95，并讲出降低首 token 时延和提升吞吐的取舍

**为什么值得学**：M26 要求把首 Token 时延写进 README；"你的系统时延多少、怎么优化的"是 AI 应用面试必问题，只会说"开了流式"不够，要能拆出每一段花在哪

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. TTFT 由哪几段组成？
2. 降低 TTFT 的手段？
3. 并发和吞吐怎么取舍？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| TTFT | Time To First Token：从发出请求到收到第一个 token 的时间，决定用户等多久才看到字 |
| TPOT / ITL | Time Per Output Token：之后每个 token 的平均间隔，决定字出得快不快 |
| 端到端时延 | 从请求到最后一个 token 的总时间 ≈ TTFT + TPOT × (输出 token 数 − 1) |
| 吞吐 | 单位时间整个服务生成的 token 数（tokens/s），或每秒处理的请求数 |
| P50 / P95 | 把所有请求耗时排序，第 50% 和第 95% 位置的值；P95 代表大多数用户的最差体验 |

#### 1. 一次请求的时间线

| 阶段 | 典型耗时 | 能不能省 |
| --- | --- | --- |
| 网络 + 网关 + 鉴权限流 | 几十 ms | 连接复用、就近接入 |
| 查询改写（小模型） | 100～300 ms | 简单问题跳过或并行 |
| 检索 + 重排 | 50～200 ms | 并行召回、限制候选数 |
| 排队（并发满了） | 0～很久 | 扩容、限流阈值设在拐点前 |
| prefill（读完整个 prompt） | 和 prompt 长度成正比 | 缩短 prompt、命中 Prompt 缓存 |
| decode（逐个生成 token） | 每 token 十几到几十 ms | 限制输出长度、换更快模型 |

#### 2. 今天代码的数字

prefill 800ms + 网络 80ms → TTFT 880ms；TPOT 25ms、输出 200 token → 总耗时 880 + 25 × 199 = 5855ms。8 个请求、4 个并发槽位：前 4 个 TTFT 80ms，后 4 个要等 1000ms 才轮到，TTFT 1080ms；P50 = 80ms，P95 = 1080ms。

#### 3. 为什么看 P95 不看平均

18 个 300ms 加 2 个慢请求（4000ms、9000ms），平均 920ms 看起来还行，但 P50 是 300ms、P95 是 4000ms——平均会被少数慢请求拉高，也会掩盖慢请求。优化目标是压低 P95。

#### 4. 吞吐和延迟的取舍

并发越高总吞吐越高、排队越少，但单用户 TPOT 会变慢（GPU 被更多请求分）。压测画出 P95 曲线，限流阈值设在拐点之前。

**面试这样答：**用户感受到的速度 = TTFT（多久出第一个字）+ TPOT（字出得多快）。TTFT 由网络、鉴权、改写、检索重排、排队和 prefill 组成，prompt 越长 prefill 越慢；TPOT 由模型和服务端负载决定。指标看 P50 / P95 不看平均。降 TTFT 靠缩短 prompt、稳定前缀缓存、并行检索、跳过改写；并发越高吞吐越高但单用户 TPOT 变慢，压测找拐点。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day179Ttft.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 179        # 打开这一天
node study-days/day.js 179 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day179Ttft.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～9 行

```java
public class Day179Ttft {
    static long pct(List<Long> xs, double p) {
        List<Long> s = new ArrayList<>(xs);
        Collections.sort(s);
        int idx = (int) Math.ceil(p * s.size()) - 1;
        return s.get(Math.max(0, idx));
    }
```

#### 第 3 段 · 原文件第 11～15 行

```java
    public static void main(String[] args) {
        long prefill = 800, network = 80, tpot = 25, outTokens = 200;
        long ttft = prefill + network;
        long total = ttft + tpot * (outTokens - 1);
        System.out.println("ttft=" + ttft + "ms total=" + total + "ms");
```

#### 第 4 段 · 原文件第 17～21 行

```java
        // 8 个请求，4 个并发槽位，每个请求占用 1000ms
        List<Long> ttfts = new ArrayList<>();
        for (int i = 0; i < 8; i++) ttfts.add((i < 4 ? 0L : 1000L) + 80L);
        System.out.println("8 req / 4 slots: ttft=" + ttfts);
        System.out.printf("P50=%dms P95=%dms%n", pct(ttfts, 0.5), pct(ttfts, 0.95));
```

#### 第 5 段 · 原文件第 23～30 行

```java
        List<Long> samples = new ArrayList<>();
        for (int i = 0; i < 18; i++) samples.add(300L);
        samples.add(4000L);
        samples.add(9000L);
        long avg = Math.round(samples.stream().mapToLong(Long::longValue).average().orElse(0));
        System.out.printf("samples avg=%dms P50=%dms P95=%dms%n", avg, pct(samples, 0.5), pct(samples, 0.95));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
ttft=880ms total=5855ms
8 req / 4 slots: ttft=[80, 80, 80, 80, 1080, 1080, 1080, 1080]
P50=80ms P95=1080ms
samples avg=920ms P50=300ms P95=4000ms
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码单请求的 TTFT 和总耗时分别是？

- A. 880ms 和 5855ms
- B. 800ms 和 5800ms
- C. 280ms 和 880ms

<details><summary>答案与解析</summary>

**正确答案：A**。TTFT = prefill 800 + 网络 80 = 880；总耗时 = 880 + 25 × 199 = 5855ms。

</details>

### 2. 先作答

8 个请求、4 个并发槽位，TTFT P95 是？

- A. 13060ms
- B. 280ms
- C. 1080ms

<details><summary>答案与解析</summary>

**正确答案：C**。后 4 个请求排队 1000ms + 80ms = 1080ms，P95 取排序后第 8 个（最大值）。

</details>

### 3. 先作答

下面哪个优化对 TTFT 没有帮助？

- A. 稳定前缀命中 Prompt 缓存
- B. 把 max_tokens 从 1000 调到 2000
- C. 检索结果从 Top 20 减到 Top 5

<details><summary>答案与解析</summary>

**正确答案：B**。max_tokens 限制的是输出长度，影响总耗时和成本，不影响首 token 到达时间。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. TTFT 由哪几段组成？</summary>

网络 + 网关鉴权限流 + RAG 前置步骤（改写、检索、重排）+ 排队 + prefill；prompt 越长 prefill 越慢。

</details>

<details><summary>2. 降低 TTFT 的手段？</summary>

流式 + 首 token 前状态提示；缩短 prompt；稳定前缀命中缓存；检索并行、跳过不必要的改写；复用连接；时延敏感步骤用小模型。

</details>

<details><summary>3. 并发和吞吐怎么取舍？</summary>

并发越高总吞吐越高、排队越少，但单用户 TPOT 变慢；压测画出 P95 曲线，限流阈值设在拐点之前。

</details>

## 动手任务

1. 运行代码，把输出 token 改成 500，重算 total。
2. 把并发槽位改成 2，观察 P50 / P95 变化。
3. 写出你会写进 README 的 4 个时延指标。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI 性能面试官。一次问一个问题：TTFT 和 TPOT 怎么定义、TTFT 由哪几段组成、怎么优化、并发和吞吐怎么取舍、为什么要看 P95。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 179 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day178](../Day178/README.md) ｜ [总目录](../INDEX.md) ｜ [Day180 →](../Day180/README.md)
