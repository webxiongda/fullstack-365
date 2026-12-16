# Day 131 · 用量统计、配额与限流

> 第 19 周 · 模型网关 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-30（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：按用户做令牌桶限流和配额，防止单个用户/租户把模型预算打穿

**为什么值得学**：140 万用户的 AI 功能必须防刷；面试会问“令牌桶 vs 固定窗口、按用户还是按 IP、超限返回什么”

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 令牌桶限流的原理？
2. AI 功能限流应该按哪些维度？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 令牌桶 | 桶里放令牌，请求取一个，没有就拒绝或排队，按速率补充 |
| 配额 | 按天/月给用户或租户的 token/次数上限 |
| 限流维度 | 用户、租户、接口、模型分别限额 |
| 超限返回 | 429 + 友好文案 + 重试时间 |
| 热 key 隔离 | 大客户单独配额，避免挤占小客户 |

#### 1. 为什么按用户限流

只按 IP 会被代理绕过；只按全局限流会被单个大客户占满。至少按用户 + 租户 + 模型三层限额，危险接口单独配额。

#### 2. 令牌桶代码

今天用简化版固定容量桶：每个用户 3 个令牌，用完返回 429。真实生产用 Redis Lua 做原子扣减，并设置补充速率。

#### 3. 超限体验

返回 429 和明确文案（“今天额度用完了，明天再来/升级套餐”），不要报 500；监控按用户统计 429 比例。

**面试这样答：**我按用户、租户、模型三层做配额与令牌桶限流，Redis Lua 原子扣减，超限返回 429 和友好文案；大客户单独配额防止挤占。监控 429 比例、消耗速率和预算余额，接近阈值提前告警。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day131Quota.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 131        # 打开这一天
node study-days/day.js 131 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day131Quota.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～5 行

```java
public class Day131Quota {
    static Map<String, Integer> tokens = new HashMap<>();
    static int capacity = 3;
```

#### 第 3 段 · 原文件第 7～12 行

```java
    static boolean allow(String user) {
        int left = tokens.getOrDefault(user, capacity);
        if (left <= 0) return false;
        tokens.put(user, left - 1);
        return true;
    }
```

#### 第 4 段 · 原文件第 14～19 行

```java
    public static void main(String[] args) {
        for (int i = 1; i <= 5; i++) System.out.println("req " + i + " -> " + (allow("u1") ? "allowed" : "429"));
        tokens.put("u2", capacity);
        System.out.println("u2 -> " + (allow("u2") ? "allowed" : "429"));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
req 1 -> allowed
req 2 -> allowed
req 3 -> allowed
req 4 -> 429
req 5 -> 429
u2 -> allowed
```

## 自测题（先作答，再点开答案）

### 1. 先作答

令牌桶和固定窗口相比的优势是？

- A. 实现更复杂
- B. 允许一定突发流量，长期速率可控
- C. 不需要 Redis

<details><summary>答案与解析</summary>

**正确答案：B**。令牌桶按速率补充，可吸收短突发，比固定窗口平滑。

</details>

### 2. 先作答

超过配额最合适的 HTTP 状态码？

- A. 500
- B. 429
- C. 404

<details><summary>答案与解析</summary>

**正确答案：B**。429 Too Many Requests，附重试时间和友好文案。

</details>

### 3. 先作答

只按 IP 限流为什么不够？

- A. IP 太短
- B. 代理/ NAT 会共享 IP，且容易被换 IP 绕过
- C. 模型不支持 IP

<details><summary>答案与解析</summary>

**正确答案：B**。要按用户/租户/接口等业务维度限流。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 令牌桶限流的原理？</summary>

桶按速率补充令牌，请求取令牌，没有就拒绝或排队；可吸收一定突发。

</details>

<details><summary>2. AI 功能限流应该按哪些维度？</summary>

用户、租户、接口、模型；大客户单独配额，危险工具单独限额。

</details>

## 动手任务

1. 运行代码，把 capacity 改成 5 再观察。
2. 给不同用户设置不同 capacity（VIP 10，普通 3）。
3. 写出 Redis Lua 令牌桶需要哪些 key 和字段。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI 平台面试官。一次问一个问题：令牌桶怎么实现、怎么按租户限流、429 怎么设计、怎么防止大客户挤占。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 131 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day130](../Day130/README.md) ｜ [总目录](../INDEX.md) ｜ [Day132 →](../Day132/README.md)
