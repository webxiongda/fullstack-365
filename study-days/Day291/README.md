# Day 291 · AI 对话平台设计

> 第 42 周 · 系统设计（下） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-07（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计一个类 ChatGPT 的 AI 对话平台，讲清流式长连接、上下文截断与摘要、模型路由、配额和停止生成

**为什么值得学**：AI 应用岗的系统设计题十有八九是它；你的知识库项目就是它的缩小版，能把项目经验直接讲成设计方案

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
- `node study-days/day.js 291`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 291 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 291 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 291 天：AI 对话平台设计」，阶段目标：能设计一个类 ChatGPT 的 AI 对话平台，讲清流式长连接、上下文截断与摘要、模型路由、配额和停止生成。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. AI 对话平台和普通 Web 系统设计上的最大区别？
2. 上下文超出预算怎么截断？
3. 停止生成要做哪些事？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| WebFlux | 见第 290 天 |
| 虚拟线程 | JDK 21 的轻量线程：等待 IO 时不占系统线程，一台机器能开几十万个 |
| SSE | 服务端推送：一个 HTTP 响应持续写 data: 行，前端用 EventSource 读 |
| proxy_buffering | Nginx"先攒一批响应再转发"的开关，流式输出必须关掉 |
| 语义缓存 | 新问题和缓存里的问题意思相近（向量相似），就直接返回旧回答 |
| 前缀缓存 | 厂商缓存相同开头的提示词计算结果，再次命中更快更便宜 |

**结论**：AI 对话平台和普通 Web 系统最大的区别是**请求慢且长**（一次回答 10～30 秒）、**按 Token 花钱**。所以设计重点是：**非阻塞的流式长连接**、**上下文按 Token 预算截断**、**按难度路由模型**、**预扣 + 结算的配额**。

**① 需求澄清**：功能：多轮对话、流式输出、会话列表、停止生成、重新生成、选择模型、免费 / 付费额度。非功能：首字时间（TTFT）1.5 秒内；支持大量同时进行的回答；成本可控；输入输出都要内容安全审核。

**② 容量估算**：日活 100 万，人均 15 次提问 → 1500 万次 / 天 → 平均约 170 QPS，峰值约 500。QPS 不高，但每个回答持续约 20 秒，**同时在流的连接数 = QPS × 时长 = 500 × 20 = 1 万**。如果每个连接占一个线程，要 1 万个线程，所以要用 WebFlux 非阻塞或 Java 21 虚拟线程。Token：每次输入约 2000、输出约 500，每天约 375 亿 Token，按每百万 Token 1 元的示意价，每天约 3.75 万元，**成本是第一位的约束**。消息存储每天约 3000 万条 × 1 KB ≈ 30 GB。

**③ 核心架构**（从上到下）：前端（fetch 读流 / SSE）→ API 网关（鉴权、按用户限流）→ **对话服务**（会话管理、上下文构建、配额、审核）→ **模型网关**（路由、重试、熔断，下一个项目日实现）→ 各家大模型。旁路：MySQL 存会话和消息，Redis 缓存最近几轮和配额，MQ 异步做计量、标题生成、离线审核。

**④ 数据模型**：

```
conversation(id, user_id, title, model, summary, created_at, updated_at)
  INDEX (user_id, updated_at)         -- 左侧会话列表
message(id, conv_id, parent_id, role, content, tokens, model, status, created_at)
  -- status: streaming / done / stopped / failed
  -- parent_id：重新生成时同一个问题下有多个回答，形成分支
```

消息量大以后按 conv_id 或 user_id 分库分表，历史会话冷数据归档。

**⑤ 关键流程**（一次提问）：

1. 配额预扣（按输入 + max_tokens）→ 输入内容安全检测。
2. **构建上下文**：system 提示词 + 会话摘要 + 最近几轮，按 Token 预算从新往旧**按整轮**装入，装不下的旧轮次用摘要代替。示例代码中 7 条消息约 148 Token；**预算 100 Token 指整个上下文**（system + 摘要 + 历史一起算，不只是历史），所以只保留最近一轮加摘要，发送约 94 Token。
3. **路由**：简单寒暄走便宜模型，设计 / 代码类走强模型，超长上下文走长窗口模型，免费用户的难题降一档。
4. **流式转发**：边收上游边推给前端，同时在内存里拼接完整回答；输出分段做安全检测，命中就中止。
5. **结束落库**：正常结束、用户停止、上游报错都要把已生成的部分落库并标记状态，再按实际 Token 结算配额。

**停止生成**：前端 AbortController 断开 → 服务端感知连接关闭 → **取消上游请求**（不取消的话模型还在生成，Token 照样计费）→ 保存已生成部分，状态 stopped。

**⑥ 扩展与瓶颈**：

- **Nginx / 网关**：关闭代理缓冲（`proxy_buffering off`），读超时调到 60 秒以上，否则流会被攒住或被掐断。
- **断线续传**：手机切网后重连，用消息 id + 已收到的字符位置，从 Redis 里暂存的流缓冲接着推。
- **限流按 Token**：只按次数限流不够，一个超长问题顶一百个短问题。实际三个维度一起限：每分钟 Token 用量、请求次数、**同时在流的回答数（并发数）**，比如每个用户最多同时生成 2 个回答，防止一个人占满连接。
- **省钱**：常见问题做语义缓存；摘要和标题生成用便宜模型；system 提示词固定放前面，利用厂商的前缀缓存。

**和前端的对比**：你在 M1、M2 做过前端读流和停止生成，今天补的是服务端视角：连接数怎么估、上下文谁来截、停止时怎么把上游也停掉。

**⑦ 面试追问**：上下文太长怎么办？（滑动窗口 + 摘要；关键信息抽取成结构化记忆；文档类内容走 RAG 只放相关片段。）怎么做到多机部署时用户刷新后还能看到正在生成的回答？（生成过程写 Redis 流缓冲，任何一台机器都能接着推。）

**面试这样答：**"AI 对话平台的特点是请求慢、按 Token 计费。按日活 100 万估，峰值 500 QPS，但每个回答 20 秒，同时在流约 1 万个连接，所以对话服务用 WebFlux 或虚拟线程做非阻塞流式转发，网关关闭缓冲。一次提问先预扣配额、做输入审核，然后按 Token 预算构建上下文：system 加摘要加最近几轮，按整轮从新往旧装，装不下的用摘要代替；再按问题难度和用户套餐路由模型。流式过程中分段审核，结束、停止、报错都要落库已生成内容并按实际 Token 结算。停止生成时必须取消上游请求，否则还在计费。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ChatContext.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 291        # 打开这一天
node study-days/day.js 291 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ChatContext.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～5 行

```java
// AI 对话平台两个核心算法：① 按 Token 预算截断上下文（保留 system + 摘要 + 最近几轮）② 按问题难度和用户套餐路由模型
public class ChatContext {
    record Msg(String role, String content) {}
```

#### 第 3 段 · 原文件第 7～12 行

```java
    // 粗估 Token：中文约 1 字 1 Token，英文约 4 字符 1 Token；生产用厂商的 tokenizer
    static int tokens(String s) {
        int cn = 0, other = 0;
        for (char c : s.toCharArray()) if (c >= 0x4e00 && c <= 0x9fff) cn++; else other++;
        return cn + (other + 3) / 4 + 4;                          // +4 是每条消息的角色等固定开销
    }
```

#### 第 4 段 · 原文件第 14～29 行

```java
    // budget 是整个上下文的预算：先扣掉 system 和摘要，剩下的从最新往前按"轮"（user + assistant 两条）装，装不下就停；丢掉的旧轮次用摘要代替
    static List<Msg> fit(Msg system, List<Msg> history, int budget) {
        Msg summary = new Msg("system", "前情摘要：用户在准备系统设计面试，已讨论短链和 Feed");
        int used = tokens(system.content()) + tokens(summary.content());
        Deque<Msg> kept = new ArrayDeque<>();
        int i = history.size() - 2;
        for (; i >= 0; i -= 2) {                                   // 一次退一整轮，避免只剩回答没有问题
            int t = tokens(history.get(i).content()) + tokens(history.get(i + 1).content());
            if (used + t > budget) break;
            used += t; kept.addFirst(history.get(i + 1)); kept.addFirst(history.get(i));
        }
        List<Msg> out = new ArrayList<>(List.of(system));
        if (i >= 0) out.add(summary);                              // 有轮次被丢掉才加摘要
        out.addAll(kept);
        return out;
    }
```

#### 第 5 段 · 原文件第 31～38 行

```java
    // 路由：免费用户 + 简单问题走便宜模型；长上下文或代码 / 推理类走强模型
    static String route(String plan, String question, int ctxTokens) {
        boolean hard = question.contains("设计") || question.contains("代码") || question.length() > 60;
        if (ctxTokens > 6000) return "long-ctx-model（长上下文）";
        if (hard && plan.equals("pro")) return "strong-model（强模型，示意价 ¥0.02 / 千 Token）";
        if (hard) return "mid-model（免费用户的难题，降一档）";
        return "cheap-model（便宜模型，示意价 ¥0.001 / 千 Token）";
    }
```

#### 第 6 段 · 原文件第 40～50 行

```java
    public static void main(String[] args) {
        Msg sys = new Msg("system", "你是系统设计面试教练，回答先给结论再给细节。");
        List<Msg> history = new ArrayList<>();
        String[][] turns = {
            {"user", "短链系统怎么估算 QPS？"}, {"assistant", "先从日活和人均写入算出每天写入量，再除以十万秒，峰值乘三。"},
            {"user", "Feed 流推模式和拉模式怎么选？"}, {"assistant", "普通用户推，大 V 拉，读的时候合并。"},
            {"user", "IM 消息怎么保证不丢不重？"}, {"assistant", "客户端 msgId 去重，服务端会话内 seq 递增，缺口按 seq 补拉。"},
        };
        for (String[] t : turns) history.add(new Msg(t[0], t[1]));
        int all = tokens(sys.content()) + history.stream().mapToInt(m -> tokens(m.content())).sum();
        System.out.println("完整历史 " + (history.size() + 1) + " 条，约 " + all + " Token");
```

#### 第 7 段 · 原文件第 52～55 行

```java
        List<Msg> ctx = fit(sys, history, 100);                   // 整个上下文（system + 摘要 + 历史）共 100 Token 预算
        int used = ctx.stream().mapToInt(m -> tokens(m.content())).sum();
        System.out.println("预算 100 Token → 发送 " + ctx.size() + " 条，约 " + used + " Token：");
        ctx.forEach(m -> System.out.println("  [" + m.role() + "] " + m.content()));
```

#### 第 8 段 · 原文件第 57～62 行

```java
        System.out.println("路由① free  \"你好\" → " + route("free", "你好", 300));
        System.out.println("路由② pro   \"设计一个秒杀系统\" → " + route("pro", "设计一个秒杀系统", 800));
        System.out.println("路由③ free  \"写段代码\" → " + route("free", "写段代码实现 LRU", 800));
        System.out.println("路由④ pro   上传长文档 → " + route("pro", "总结这份文档", 9000));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
完整历史 7 条，约 148 Token
预算 100 Token → 发送 4 条，约 94 Token：
  [system] 你是系统设计面试教练，回答先给结论再给细节。
  [system] 前情摘要：用户在准备系统设计面试，已讨论短链和 Feed
  [user] IM 消息怎么保证不丢不重？
  [assistant] 客户端 msgId 去重，服务端会话内 seq 递增，缺口按 seq 补拉。
路由① free  "你好" → cheap-model（便宜模型，示意价 ¥0.001 / 千 Token）
路由② pro   "设计一个秒杀系统" → strong-model（强模型，示意价 ¥0.02 / 千 Token）
路由③ free  "写段代码" → mid-model（免费用户的难题，降一档）
路由④ pro   上传长文档 → long-ctx-model（长上下文）
```

## 自测题（先作答，再点开答案）

### 1. 先作答

峰值 500 QPS，每个回答平均 20 秒，同时在流的连接数约为？

- A. 500
- B. 1 万
- C. 25
- D. 100 万

<details><summary>答案与解析</summary>

**正确答案：B**。并发数 = 到达率 × 平均时长（利特尔法则），500 × 20 = 1 万。

</details>

### 2. 先作答

上下文截断时，为什么要按"整轮"（user + assistant）丢弃，而不是逐条丢？

- A. 没有区别
- B. 整轮丢更快
- C. 逐条丢可能只剩回答没有问题，模型看不懂上下文
- D. 模型只接受偶数条消息

<details><summary>答案与解析</summary>

**正确答案：C**。示例代码最初版本就出现了"只剩回答"的问题，改成按轮装入后才正确。

</details>

### 3. 先作答

用户点了停止生成，服务端只关闭了和前端的连接，没有取消上游请求，会怎样？

- A. 前端会报错
- B. 数据库会锁住
- C. 没有影响
- D. 模型继续生成直到结束，Token 照样计费，浪费钱和连接

<details><summary>答案与解析</summary>

**正确答案：D**。停止要贯穿整条链路：前端 → 对话服务 → 模型网关 → 厂商。

</details>

### 4. 先作答

AI 对话接口的限流，最合理的维度是？

- A. 按用户的 Token 用量（加上次数和并发数）
- B. 按 IP 每天 10 次
- C. 不限流
- D. 只按请求次数

<details><summary>答案与解析</summary>

**正确答案：A**。成本和资源占用由 Token 决定，一个长请求可能顶一百个短请求。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. AI 对话平台和普通 Web 系统设计上的最大区别？</summary>

请求慢且长（并发连接 = QPS × 时长）、按 Token 计费；所以要非阻塞流式、按 Token 截断上下文、模型路由、预扣结算配额。

</details>

<details><summary>2. 上下文超出预算怎么截断？</summary>

system + 摘要 + 最近几轮，按 Token 预算从新往旧按整轮装入，被丢弃的旧轮次用摘要代替。

</details>

<details><summary>3. 停止生成要做哪些事？</summary>

前端 abort → 服务端感知断开 → 取消上游模型请求 → 保存已生成部分标记 stopped → 按实际 Token 结算。

</details>

## 动手任务

扩展 `ChatContext.java`：① 给 `fit` 增加"置顶消息"：用户标记为重要的某一轮（例如第 1 轮）无论多旧都必须保留，其他轮次再按预算装入 ② 给 `route` 加一条规则：用户本月剩余配额低于 1000 Token 时一律走便宜模型。打印 3 种情况的结果。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我要练习"设计一个类 ChatGPT 的对话平台"。请你扮演字节 AI 应用岗的面试官，先让我做需求澄清和容量估算，然后依次追问：同时在流的连接数怎么扛、上下文怎么截断、模型怎么路由、停止生成的链路、配额怎么防超扣、多机部署下的断线续传。每次一个问题，我答完你先指出漏洞再追问，不要给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 291 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day290](../Day290/README.md) ｜ [总目录](../INDEX.md) ｜ [Day292 →](../Day292/README.md)
