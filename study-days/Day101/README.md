# Day 101 · ChatMemory 与多轮上下文

> 第 15 周 · Spring AI 企业接入 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-03-31（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：理解大模型"记忆"的本质，会配置 ChatMemory，并能处理会话隔离和历史截断

**为什么值得学**：多轮对话是 AI 应用的基本功能；"记忆串号"和"上下文超长"是线上真实问题，也是面试高频追问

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
- `node study-days/day.js 101`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 101 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 101 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 101 天：ChatMemory 与多轮上下文」，阶段目标：理解大模型"记忆"的本质，会配置 ChatMemory，并能处理会话隔离和历史截断。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 大模型怎么实现多轮记忆？
2. 历史太长怎么办？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| JDBC | Java 连数据库的标准接口，见第 50 天 |
| IllegalArgumentException | 参数不合法时抛的异常，像 JS 里 throw new TypeError |
| Builder 链式配置 | .a().b().build() 一步步设参数，见第 99 天 |
| a -> a.param(...) | lambda，见第 24 天，等于 JS 的箭头函数 |

#### 核心讲解

结论：**模型本身没有记忆**，每次请求都是独立的。所谓记忆，就是服务端把历史消息存起来，下次请求时再一起发过去。第 6 天的 TS 脚本里你每轮手动把历史 messages 带上，第 92 天又在 TS 里按 token 预算裁剪过历史；Spring AI 把"存历史 + 按窗口裁剪"封装成了 `ChatMemory`。

| 组件 | 作用 | 前端类比 |
| --- | --- | --- |
| **ChatMemoryRepository** | 存储层：内存、JDBC、Redis 等 | localStorage / IndexedDB |
| **ChatMemory** | 策略层：存什么、留多少。常用 `MessageWindowChatMemory`，只保留最近 N 条 | 只保留最近 20 条的数组 |
| **MessageChatMemoryAdvisor** | 拦截器：请求前取历史拼进去，响应后把本轮问答写回 | axios 拦截器 |

```
@Bean
ChatMemory chatMemory(ChatMemoryRepository repository) {      // 默认内存实现，可换 JDBC
    return MessageWindowChatMemory.builder()
        .chatMemoryRepository(repository)
        .maxMessages(20)
        .build();
}

@Bean
ChatClient chatClient(ChatClient.Builder builder, ChatMemory chatMemory) {
    return builder.defaultAdvisors(MessageChatMemoryAdvisor.builder(chatMemory).build()).build();
}

// 每次调用必须带会话 ID
chatClient.prompt()
    .user(question)
    .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, conversationId))
    .call().content();
```

注意：不同版本对会话 ID 的要求不同。较新的版本里不传会话 ID 会直接抛 `IllegalArgumentException`，没有默认值；旧版本有默认 ID，容易让所有用户共用一份记忆。**以你所用版本的官方文档为准**，自己的代码里永远显式传。

**三个线上必踩的坑**：

- **串号**：会话 ID 用前端传的值要校验归属（这个会话是不是当前登录用户的），否则 A 能读到 B 的聊天记录。会话 ID 建议用"用户 ID + 会话 ID"组合。
- **超长**：历史越来越长，Token 费用线性上涨，超过上下文窗口还会直接报错。策略：① 滑动窗口，只留最近 N 条；② 按 Token 预算截断；③ 老对话让模型总结成一段摘要，放在 system 后面。
- **截断位置**：system 消息永远保留；不要把一问一答拆散，只留下 assistant 没有对应 user，模型会困惑。今天的代码演示了这两条规则。

**存哪里**：内存实现重启就丢、多实例之间不共享，只适合演示。生产用 JDBC（MySQL）或 Redis，并设置过期时间。完整聊天记录（给用户看的）和给模型的记忆（截断后的）最好分开存。

**面试这样答：**大模型接口是无状态的，记忆靠服务端存历史、每次请求带上。Spring AI 里用 ChatMemory 管策略、Repository 管存储、MessageChatMemoryAdvisor 在请求前后自动读写。生产上要注意三点：会话 ID 必须带用户维度并校验归属，防止串号；用滑动窗口或 Token 预算截断，配合摘要压缩控制成本；存储用 Redis 或数据库而不是内存，保证多实例共享和重启不丢。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ChatMemoryDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 101        # 打开这一天
node study-days/day.js 101 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ChatMemoryDemo.java
```

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～7 行

```java
// 模拟 Spring AI 的 MessageWindowChatMemory：按会话 ID 隔离，只保留最近 N 条，system 消息永远保留
public class ChatMemoryDemo {
    record Msg(String role, String content) {
        public String toString() { return role + ":" + content; }
    }
```

#### 第 3 段 · 原文件第 9～11 行

```java
    static class WindowChatMemory {
        private final int maxMessages;
        private final Map<String, List<Msg>> store = new HashMap<>(); // 真实项目换成 Redis / JDBC
```

#### 第 4 段 · 原文件第 13 行

```java
        WindowChatMemory(int maxMessages) { this.maxMessages = maxMessages; }
```

#### 第 5 段 · 原文件第 15～26 行

```java
        void add(String conversationId, Msg m) {
            List<Msg> list = store.computeIfAbsent(conversationId, k -> new ArrayList<>());
            list.add(m);
            // 超出窗口：从最老的非 system 消息开始删
            while (list.size() > maxMessages) {
                int idx = list.get(0).role().equals("system") ? 1 : 0;
                list.remove(idx);
            }
            // 删完如果第一条非 system 消息是 assistant，说明问答被拆散了，一并删掉
            int first = list.get(0).role().equals("system") ? 1 : 0;
            if (list.size() > first && list.get(first).role().equals("assistant")) list.remove(first);
        }
```

#### 第 6 段 · 原文件第 28～31 行

```java
        List<Msg> get(String conversationId) {
            return List.copyOf(store.getOrDefault(conversationId, List.of()));
        }
    }
```

#### 第 7 段 · 原文件第 33～41 行

```java
    // 模拟一轮对话：先取历史拼进请求，再把本轮问答写回记忆
    static String chat(WindowChatMemory memory, String cid, String user) {
        List<Msg> request = new ArrayList<>(memory.get(cid));
        request.add(new Msg("user", user));
        String answer = "答" + user.substring(1);
        memory.add(cid, new Msg("user", user));
        memory.add(cid, new Msg("assistant", answer));
        return "发给模型 " + request.size() + " 条 → " + answer;
    }
```

#### 第 8 段 · 原文件第 43～45 行

```java
    public static void main(String[] args) {
        WindowChatMemory memory = new WindowChatMemory(5);
        memory.add("alice", new Msg("system", "你是面试官"));
```

#### 第 9 段 · 原文件第 47～50 行

```java
        System.out.println(chat(memory, "alice", "问1"));
        System.out.println(chat(memory, "alice", "问2"));
        System.out.println(chat(memory, "bob", "问1"));
        System.out.println(chat(memory, "alice", "问3"));
```

#### 第 10 段 · 原文件第 52～54 行

```java
        // 会话隔离：alice 和 bob 各存各的
        System.out.println("alice = " + memory.get("alice"));
        System.out.println("bob   = " + memory.get("bob"));
```

#### 第 11 段 · 原文件第 56～64 行

```java
        // 没有会话 ID 时直接拒绝，避免所有人共用一份记忆
        String cid = null;
        try {
            Objects.requireNonNull(cid, "conversationId 不能为空");
        } catch (NullPointerException e) {
            System.out.println("拒绝请求：" + e.getMessage());
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
发给模型 2 条 → 答1
发给模型 4 条 → 答2
发给模型 1 条 → 答1
发给模型 6 条 → 答3
alice = [system:你是面试官, user:问2, assistant:答2, user:问3, assistant:答3]
bob   = [user:问1, assistant:答1]
拒绝请求：conversationId 不能为空
```

## 自测题（先作答，再点开答案）

### 1. 先作答

窗口 maxMessages = 5，历史是 [system, user1, asst1, user2, asst2]，再写入 user3 后会发生什么？

- A. 删掉 system
- B. 删掉 user1，紧接着孤立的 asst1 也删掉
- C. 什么都不删，6 条全保留

<details><summary>答案与解析</summary>

**正确答案：B**。system 永远保留；删掉最老的 user1 后，asst1 没有对应的问题，一并删除，保证问答成对。

</details>

### 2. 先作答

服务部署了 3 个实例，ChatMemory 用默认内存实现，用户会遇到什么问题？

- A. 没问题
- B. 请求落到不同实例时记忆时有时无
- C. 每次回答变慢 3 倍

<details><summary>答案与解析</summary>

**正确答案：B**。内存实现各实例各存一份，负载均衡把请求打到别的实例就丢了上下文。要换成 Redis / JDBC。

</details>

### 3. 先作答

会话 ID 直接用前端传来的 conversationId，有什么风险？

- A. 没有风险
- B. 用户改个 ID 就能读别人的对话
- C. 会导致 Token 变多

<details><summary>答案与解析</summary>

**正确答案：B**。这是水平越权。要校验会话属于当前登录用户，或者把用户 ID 拼进会话 ID。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 大模型怎么实现多轮记忆？</summary>

模型无状态，服务端按会话 ID 存历史消息，每次请求把历史带上；Spring AI 用 ChatMemory + MessageChatMemoryAdvisor 自动完成。

</details>

<details><summary>2. 历史太长怎么办？</summary>

滑动窗口只留最近 N 条，或按 Token 预算截断，老内容让模型总结成摘要；system 消息保留，问答成对删除。

</details>

## 动手任务

改造 `ChatMemoryDemo.java`：把"按条数截断"改成"按字数预算截断"——每条消息按 content 长度计算，总长度超过 20 时从最老的非 system 消息开始删（仍然保证问答成对）。打印每轮发给模型的消息和总长度，证明不会超预算。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学大模型对话记忆。请你出一个场景题：一个 AI 客服系统，用户反馈"有时候它记得我刚才说的，有时候又不记得"。让我一步步排查原因，你只在我卡住时给一个提示，最后点评我的排查思路。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 101 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day100](../Day100/README.md) ｜ [总目录](../INDEX.md) ｜ [Day102 →](../Day102/README.md)
