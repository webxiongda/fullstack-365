# Day 116 · 把内部业务接口封装成 MCP Server

> 第 17 周 · Agent 与 MCP（Java 视角） ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-15（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计"系统提示 + 摘要 + 最近消息"的上下文组装策略，按 token 预算截断

**为什么值得学**：多轮对话和长任务 Agent 都会撞上下文上限；面试常问"对话太长怎么办、长期记忆怎么做、为什么不直接用超长上下文"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 对话太长怎么处理？
2. 只做滑动窗口截断有什么问题？
3. 为什么不无脑用超长上下文？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| tokenizer | 把文本切成 token 的分词器，每个模型自带一套，见第 92 天 |
| 首字延迟 | 从发出请求到收到第一个字的时间，像前端的 TTFB |

**结论**：模型本身没有记忆，"记忆"就是你每次塞进上下文的内容。上下文有上限、按 token 计费、越长越慢，所以要分层管理：

| 记忆层 | 存什么 | 怎么放进上下文 |
| --- | --- | --- |
| 短期记忆 | 最近几轮原文 | 滑动窗口，按 token 预算从新往旧放 |
| 摘要记忆 | 被挤出窗口的旧对话 | 压缩成几句话，作为一条 system 消息 |
| 长期记忆 | 用户画像、偏好、事实 | 存数据库 / 向量库，按当前问题检索相关的几条 |

**常见策略对比**：

- **只保留最近 N 轮**：最简单，但早期的关键事实（名字、需求）会丢。示例最后一行就是在检查名字有没有丢。
- **按 token 截断**：比按条数准。中文大约 1 个字对应 1～1.5 个 token，不同模型的 tokenizer 不一样，真实项目用 tokenizer 库计算，而且要给回答预留 `max_tokens`。
- **摘要**：超过阈值时异步让模型把旧对话压缩，摘要要保留人名、数字、用户偏好、未完成的任务。缺点是摘要会丢细节，也要多花一次模型调用。
- **检索式长期记忆**：把事实存起来，每轮按问题检索最相关的几条，和 RAG 是同一套技术。

**为什么不直接用 100 万 token 的长上下文**：

- **Lost in the middle**：放在上下文中间的信息更容易被模型忽略，重要内容放开头或结尾。
- **成本和延迟**：每轮都要把全部历史重新发送，费用和首字延迟跟着涨。
- **Prompt Caching**：很多厂商会缓存不变的前缀，命中后更便宜更快。所以 system 提示和工具定义放最前面、保持稳定，变化的对话放后面。

**Agent 的工作记忆**：工具返回几千行日志或整页 HTML 时，不要原样塞回上下文，先截断或提取关键字段，否则几步之后上下文就爆了。

**前端类比**：像虚拟列表，只渲染视口附近的行（最近消息），其余的用占位和统计信息代替（摘要）。

**面试这样答：**我把记忆分三层：最近几轮原文按 token 预算从新往旧放，system 提示永远保留；被挤出窗口的旧对话异步压缩成摘要，保留实体、数字和用户偏好；用户画像这类长期事实存数据库或向量库，每轮按问题检索。不直接用超长上下文，是因为中间内容容易被忽略、成本和延迟线性上涨；我还会把稳定的 system 和工具定义放在前面，提高 prompt cache 命中率。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Memory.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 116        # 打开这一天
node study-days/day.js 116 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Memory.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～6 行

```java
public class Memory {
    record Msg(String role, String text) {
        int tokens() { return text.length(); } // 粗估：1 个汉字约 1 个 token，真实项目用 tokenizer 计算
    }
```

#### 第 3 段 · 原文件第 8～16 行

```java
    // 规则摘要：从被挤出窗口的旧消息里抽出"用户事实"，真实项目里这一步交给模型做
    // maxTokens：摘要最多能占的 token，超出就截断，保证不突破总预算
    static String summarize(List<Msg> old, int maxTokens) {
        List<String> facts = old.stream()
                .filter(m -> m.role().equals("user") && m.text().startsWith("我"))
                .map(Msg::text).toList();
        String s = "早期对话摘要：" + String.join("；", facts);
        return s.length() <= maxTokens ? s : s.substring(0, Math.max(0, maxTokens - 1)) + "…";
    }
```

#### 第 4 段 · 原文件第 18～33 行

```java
    // 组装发给模型的上下文：system 永远保留 + 摘要 + 从新到旧尽量多放最近的消息
    static List<Msg> build(Msg system, List<Msg> history, int budget) {
        int used = system.tokens();
        LinkedList<Msg> recent = new LinkedList<>();
        int i = history.size() - 1;
        for (; i >= 0; i--) {
            Msg m = history.get(i);
            if (used + m.tokens() > budget * 0.7) break; // 最近消息最多占预算的 70%，剩下的留给摘要
            used += m.tokens();
            recent.addFirst(m);
        }
        List<Msg> ctx = new ArrayList<>(List.of(system));
        if (i >= 0) ctx.add(new Msg("system", summarize(history.subList(0, i + 1), budget - used)));
        ctx.addAll(recent);
        return ctx;
    }
```

#### 第 5 段 · 原文件第 35 行

```java
    static int total(List<Msg> ms) { return ms.stream().mapToInt(Msg::tokens).sum(); }
```

#### 第 6 段 · 原文件第 37～52 行

```java
    public static void main(String[] args) {
        Msg system = new Msg("system", "你是简历助手");
        List<Msg> history = List.of(
                new Msg("user", "我叫张小明"),
                new Msg("assistant", "你好，有什么可以帮你"),
                new Msg("user", "我做了7年前端"),
                new Msg("assistant", "经验很丰富，想投什么岗位"),
                new Msg("user", "目标是大厂AI应用岗"),
                new Msg("assistant", "那项目要突出RAG和Agent"),
                new Msg("user", "帮我改一下项目经历"));
        int budget = 60;
        System.out.println("原始历史：" + history.size() + " 条，" + total(history) + " tokens，预算 " + budget);
        List<Msg> ctx = build(system, history, budget);
        for (Msg m : ctx) System.out.println("  [" + m.role() + "] " + m.text());
        System.out.println("压缩后：" + ctx.size() + " 条，" + total(ctx) + " tokens");
        // 只截断不摘要的话，"我叫张小明"这个事实就丢了
```

#### 第 7 段 · 原文件第 53～56 行

```java
        boolean kept = ctx.stream().anyMatch(m -> m.text().contains("张小明"));
        System.out.println("名字还在上下文里：" + kept);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
原始历史：7 条，68 tokens，预算 60
  [system] 你是简历助手
  [system] 早期对话摘要：我叫张小明；我做了7年前端
  [user] 目标是大厂AI应用岗
  [assistant] 那项目要突出RAG和Agent
  [user] 帮我改一下项目经历
压缩后：5 条，60 tokens
名字还在上下文里：true
```

## 自测题（先作答，再点开答案）

### 1. 先作答

Memory 的输出里，"经验很丰富，想投什么岗位"这句去哪了？

- A. 原样保留在上下文里
- B. 被挤出窗口；它不是"我"开头的用户消息，没进摘要
- C. 被删除后程序报错

<details><summary>答案与解析</summary>

**正确答案：B**。规则摘要只保留用户的事实陈述，助手的寒暄被丢弃。

</details>

### 2. 先作答

Lost in the middle 指的是？

- A. 上下文中间的信息更容易被模型忽略
- B. 网络中间节点丢包
- C. 消息队列中间件丢消息

<details><summary>答案与解析</summary>

**正确答案：A**。重要信息放上下文开头或结尾效果更好。

</details>

### 3. 先作答

为了提高 Prompt Cache 命中率，上下文应该怎么排？

- A. 每次变化的内容放最前面
- B. 稳定的 system 提示和工具定义放前面，变化的对话放后面
- C. 每次随机打乱顺序

<details><summary>答案与解析</summary>

**正确答案：B**。缓存按前缀匹配，前缀越稳定命中越多。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 对话太长怎么处理？</summary>

system 永远保留，最近消息按 token 预算放，旧对话压缩成摘要，长期事实存库按需检索。

</details>

<details><summary>2. 只做滑动窗口截断有什么问题？</summary>

早期关键事实（名字、需求）会丢，所以要配合摘要或长期记忆。

</details>

<details><summary>3. 为什么不无脑用超长上下文？</summary>

中间信息易被忽略，成本和延迟随长度上涨；还会降低 prompt cache 命中。

</details>

## 动手任务

在 `Memory.java` 里加"长期记忆"：① 新建 `Map profile`，在 summarize 时把"我叫 X"解析成 `name=X` 存进去；② build 时把 profile 拼成一条 system 消息放在最前面；③ 把预算降到 40，确认名字仍然在上下文里。交付：代码 + 两种预算下的输出对比。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Agent 的记忆和长上下文管理。请给我一个场景：一个陪练面试的 AI 要连续对话 2 小时。让我设计它的记忆方案（哪些原文保留、什么时候摘要、哪些存长期记忆）。你只负责追问边界情况和指出问题，不要直接给方案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 116 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day115](../Day115/README.md) ｜ [总目录](../INDEX.md) ｜ [Day117 →](../Day117/README.md)
