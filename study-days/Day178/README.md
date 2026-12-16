# Day 178 · AI 应用的错误处理与降级体验

> 第 26 周 · AI 全栈整合上线 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-16（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：把 AI 应用的错误分类成"可重试 / 不可重试 / 需要降级"，设计主模型 → 备用模型 → 缓存 → 只给检索结果的降级阶梯，并给前端统一的错误结构

**为什么值得学**：大模型接口慢、贵、不稳定，上游一抖整个产品就不可用；面试官很爱问"模型挂了你的产品怎么办"，能讲出降级阶梯和用户体验细节的人很少

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. AI 应用的降级阶梯？
2. 哪些错误不应该重试？
3. 前端统一错误结构有哪些字段？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 错误分类 | 按原因把错误分成超时、限流、上下文超长、内容拦截、鉴权失败等，每类有固定处理方式 |
| 降级阶梯 | 主路径失败后按顺序尝试更便宜或更保守的方案，直到给出一个可用结果 |
| 部分成功 | 流式输出到一半失败，已生成的内容保留并标记，用户可以继续或重试 |
| 统一错误结构 | 后端返回 code（给程序判断）+ message（给人看）+ action（前端显示什么按钮） |
| 重试预算 | 一次请求最多重试几次、最多花多少时间，超了就降级 |

#### 1. 错误分类表

| 错误 | 典型原因 | 后端处理 | 用户看到 |
| --- | --- | --- | --- |
| 超时 | 上游慢、输出太长 | 按重试预算重试，再切备用模型 | 回答生成超时了 + 重试按钮 |
| 429 限流 | 超过厂商 RPM / TPM 或自己的配额 | 读 Retry-After 退避；自己的配额超了不重试 | 倒计时后自动重试 |
| 上下文超长 | 历史或检索资料太多 | 不重试，触发摘要压缩 | 已开启新会话并带上摘要 |
| 内容拦截 | 厂商安全策略或自己的审核 | 不重试、不换模型，记审计日志 | 这个问题暂时无法回答 |
| 鉴权失败 | API Key 失效、欠费 | 立刻告警，切备用厂商 | 服务暂时不可用（不暴露 Key 细节） |
| 流中断 | 上游连接断开 | 保留已生成内容，标记 failed | 已生成内容 + 继续 / 重试 |

#### 2. 降级阶梯

主模型 → 备用模型 → 缓存（精确 / 语义）→ 只返回检索原文和出处 → 友好报错。每一步记 trail，统计降级率并告警。今天代码的场景"主备都限流、命中缓存"：trail 是 `gpt-main:rate_limit → qwen-backup:rate_limit → cache:hit`。

#### 3. 前端统一错误结构

字段：`code`（程序判断、埋点）、`message`（给人看）、`action`（显示重试 / 升级 / 联系客服）、`retryable`、`retry_after`、`request_id`（排查用）。能重试的按预算重试；换模型也没用的（内容拦截、上下文超长）立刻明确提示；全部失败时宁可给"相关原文"，也不要空白页。

**面试这样答：**AI 应用错误先分类再决定重试、降级还是直接提示：超时、限流、5xx 按重试预算重试并切备用；内容拦截、上下文超长、自己的配额用完不重试，直接给明确提示。降级阶梯是主模型 → 备用模型 → 缓存 → 只返回检索原文 → 友好报错，每步记 trail；前端拿到统一错误结构 code、message、action、retryable、request_id。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day178Degrade.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 178        # 打开这一天
node study-days/day.js 178 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day178Degrade.java
```

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day178Degrade {
    record Err(String type, int status) {}
```

#### 第 3 段 · 原文件第 6～13 行

```java
    static String classify(Err e) {
        return switch (e.type()) {
            case "timeout", "rate_limit", "5xx" -> "retryable";
            case "content_filter", "context_too_long", "bad_request" -> "not_retryable";
            case "auth" -> "alert_and_switch";
            default -> "unknown";
        };
    }
```

#### 第 4 段 · 原文件第 15～22 行

```java
    static String message(Err e) {
        return switch (e.type()) {
            case "auth" -> "服务暂时不可用，我们已收到告警";
            case "content_filter" -> "这个问题暂时无法回答";
            case "context_too_long" -> "已开启新会话并带上摘要";
            default -> "回答生成超时了，请重试";
        };
    }
```

#### 第 5 段 · 原文件第 24～29 行

```java
    public static void main(String[] args) {
        List<String> trail = new ArrayList<>();
        trail.add("gpt-main:rate_limit");
        trail.add("qwen-backup:rate_limit");
        trail.add("cache:hit");
        System.out.println("trail=" + trail);
```

#### 第 6 段 · 原文件第 31～37 行

```java
        Err filter = new Err("content_filter", 200);
        System.out.println("content_filter -> " + classify(filter) + "，不切备用模型，直接返回：" + message(filter));
        Err auth = new Err("auth", 401);
        System.out.println("auth -> " + classify(auth) + "，用户看到：" + message(auth));
        System.out.println("all failed, no cache -> 返回最相关原文 + 出处，并说明模型繁忙");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
trail=[gpt-main:rate_limit, qwen-backup:rate_limit, cache:hit]
content_filter -> not_retryable，不切备用模型，直接返回：这个问题暂时无法回答
auth -> alert_and_switch，用户看到：服务暂时不可用，我们已收到告警
all failed, no cache -> 返回最相关原文 + 出处，并说明模型繁忙
```

## 自测题（先作答，再点开答案）

### 1. 先作答

场景"主备都限流，命中缓存"，trail 是？

- A. [gpt-main:rate_limit, qwen-backup:rate_limit, cache:hit]
- B. [cache:hit]
- C. [gpt-main:rate_limit]

<details><summary>答案与解析</summary>

**正确答案：A**。按降级阶梯依次尝试，每一步都记录在 trail 里。

</details>

### 2. 先作答

内容被拦截（content_filter）时为什么不去试备用模型？

- A. 备用模型也挂了
- B. content_filter 被分类为不可重试，换模型也没用，直接给明确提示
- C. 代码写错了

<details><summary>答案与解析</summary>

**正确答案：B**。内容拦截、上下文超长等错误换模型也不会通过，重试只会浪费成本和时间。

</details>

### 3. 先作答

主模型和备用模型都挂了、也没有缓存，知识库问答产品最好的做法是？

- A. 把检索到的最相关原文和出处直接返回，并说明模型繁忙
- B. 无限重试直到成功
- C. 显示"网络错误"

<details><summary>答案与解析</summary>

**正确答案：A**。给相关原文仍然对用户有价值，比空白页或无限等待好。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. AI 应用的降级阶梯？</summary>

主模型 → 备用模型 → 缓存（精确 / 语义）→ 只返回检索原文 → 友好报错；每一步记 trail，统计降级率并告警。

</details>

<details><summary>2. 哪些错误不应该重试？</summary>

内容拦截、上下文超长、自己的配额用完、请求参数错误；换模型也没用，直接给用户明确提示和下一步。

</details>

<details><summary>3. 前端统一错误结构有哪些字段？</summary>

code（程序判断、埋点）、message（给人看）、action（显示什么按钮）、retryable、retry_after、request_id（排查用）。

</details>

## 动手任务

1. 运行代码，把 trail 改成主模型超时、备用命中，观察输出。
2. 写出 context_too_long 的用户提示和前端 action。
3. 画出你的降级阶梯 5 层，标出每层记什么指标。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI 应用稳定性面试官。一次问一个问题：错误怎么分类、降级阶梯怎么设计、哪些错误不重试、前端错误结构有哪些字段、流中断怎么处理。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 178 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day177](../Day177/README.md) ｜ [总目录](../INDEX.md) ｜ [Day179 →](../Day179/README.md)
