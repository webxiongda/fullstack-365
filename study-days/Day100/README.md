# Day 100 · Spring AI ChatClient 与多模型配置

> 第 15 周 · Spring AI 企业接入 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-03-30（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 Spring AI 的 ChatClient 发同步和流式请求，理解"换模型只改配置"是怎么做到的

**为什么值得学**：项目里 M17 要把对话链路迁到 Spring AI；面试常问"为什么用 Spring AI、它和直接调 HTTP 比好在哪"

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
- `node study-days/day.js 100`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 100 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 100 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 100 天：Spring AI ChatClient 与多模型配置」，阶段目标：会用 Spring AI 的 ChatClient 发同步和流式请求，理解"换模型只改配置"是怎么做到的。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. ChatModel 和 ChatClient 的区别？
2. Spring AI 怎么做到换模型只改配置？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Bean / @Configuration | Bean 见第 31 天；@Configuration 是声明 Bean 的类 |
| 构造器注入 | 依赖通过构造函数传入，见第 31 天 |
| BOM | 统一管理一组依赖版本的清单，像 monorepo 锁版本 |
| starter | 一个依赖带上一整套功能和默认配置，原理第 120 天细讲 |
| Reactor / Flux | Spring 的响应式库；Flux 是异步元素流，像 Observable |
| Advisor | 包在模型调用前后的拦截器，像 axios 拦截器，第 103 天细讲 |
| CompletableFuture | Java 的 Promise：代表一个将来才有的结果 |

Spring AI 做的事和前端的 **Vercel AI SDK** 很像：给不同厂商的大模型套上统一接口，业务代码只认接口，换厂商改配置就行。它分两层：

| 层 | 是什么 | 前端类比 |
| --- | --- | --- |
| **ChatModel** | 底层接口，每个厂商一个实现（OpenAI、DeepSeek、通义、Ollama……），负责把 Prompt 转成厂商的 HTTP 请求 | AI SDK 里的 provider |
| **ChatClient** | 上层的链式 API，带默认 system、默认参数、Advisor（拦截器）、工具、结构化输出 | `generateText()` / `streamText()` |

**"换模型只改配置"的原理**：引入某个厂商的 starter 后，Spring Boot 自动配置会读取配置项、创建对应的 ChatModel Bean，再给你注入一个 `ChatClient.Builder`。你的 Service 只依赖 ChatClient，不知道背后是谁。今天的代码就是用纯 JDK 把这套机制模拟了一遍。

**配置**（DeepSeek、通义等兼容 OpenAI 格式的厂商，可以直接用 OpenAI starter 改 base-url；也有各自的专用 starter）：

```
<!-- pom.xml：用 BOM 统一版本，再引 starter -->
<artifactId>spring-ai-starter-model-openai</artifactId>

# application.yml
spring:
  ai:
    openai:
      api-key: ${LLM_API_KEY}          # 从环境变量注入，不写死
      base-url: https://api.deepseek.com
      chat:
        options:
          model: ${LLM_MODEL}
          temperature: 0.7
```

**代码**：

```
@Configuration
class AiConfig {
    @Bean
    ChatClient chatClient(ChatClient.Builder builder) {   // Builder 由自动配置注入
        return builder.defaultSystem("你是 Java 老师，回答简洁").build();
    }
}

@RestController
class ChatController {
    private final ChatClient chatClient;
    ChatController(ChatClient chatClient) { this.chatClient = chatClient; }

    @GetMapping("/chat")                                   // 同步：等完整回答
    String chat(@RequestParam String q) {
        return chatClient.prompt().user(q).call().content();
    }

    @GetMapping(value = "/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    Flux<String> stream(@RequestParam String q) {          // 流式：返回 Reactor 的 Flux
        return chatClient.prompt().user(q).stream().content();
    }

    record Quiz(String question, List<String> options, int answer) {}
    @GetMapping("/quiz")                                   // 结构化输出：直接映射成 Java 对象
    Quiz quiz(@RequestParam String topic) {
        return chatClient.prompt().user("出一道关于 " + topic + " 的单选题").call().entity(Quiz.class);
    }
}
```

- `call()` 是同步阻塞，`stream()` 返回 `Flux`，相当于前端的 async iterator。Spring MVC 也能直接返回 Flux 做 SSE。
- 请求级参数用 `.options(...)` 覆盖默认值，比如出题时把 temperature 调低。
- `entity(Class)` 会在 Prompt 里追加 JSON Schema 格式要求，再把回答反序列化，相当于 AI SDK 的 `generateObject` + zod。
- Spring AI 1.x 到 2.x 有不少 API 调整（包名、Builder 方法、starter 名称），**具体写法以官方文档为准**，写代码前先看你用的版本的文档。

**面试这样答：**Spring AI 分两层：ChatModel 是各厂商的实现，负责协议转换；ChatClient 是统一的链式 API，支持同步 call、流式 stream、结构化输出 entity，还能挂 Advisor 和工具。我们引入 starter 后由自动配置根据配置项创建 ChatModel，业务只依赖 ChatClient，所以切换 DeepSeek、通义或本地 Ollama 只改配置和依赖，不改业务代码。Key 通过环境变量注入。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MiniChatClient.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 100        # 打开这一天
node study-days/day.js 100 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MiniChatClient.java
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 37 | `class Spec` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～12 行

```java
// 用纯 JDK 模拟 Spring AI 的核心设计：ChatClient（流式 API）→ ChatModel（厂商实现），模型由配置决定
public class MiniChatClient {
    record Options(String model, double temperature) {
        // 请求级参数覆盖默认参数，没传的字段沿用默认值（演示约定：model 为 null、temperature 为负数表示"没传"）
        Options merge(Options o) {
            if (o == null) return this;
            return new Options(o.model != null ? o.model : model, o.temperature >= 0 ? o.temperature : temperature);
        }
    }
    record Prompt(String system, String user, Options options) {}
```

#### 第 3 段 · 原文件第 14～21 行

```java
    // 每个厂商实现同一个接口，业务代码只依赖接口
    interface ChatModel { String call(Prompt p); }
    static class DeepSeekModel implements ChatModel {
        public String call(Prompt p) { return "[deepseek/" + p.options().model() + " t=" + p.options().temperature() + "] 回答：" + p.user(); }
    }
    static class QwenModel implements ChatModel {
        public String call(Prompt p) { return "[qwen/" + p.options().model() + " t=" + p.options().temperature() + "] 回答：" + p.user(); }
    }
```

#### 第 4 段 · 原文件第 23～30 行

```java
    // 模拟自动配置：读配置项，决定创建哪个 ChatModel（相当于 starter 做的事）
    static ChatModel autoConfigure(Map<String, String> props) {
        return switch (props.get("ai.provider")) {
            case "deepseek" -> new DeepSeekModel();
            case "qwen" -> new QwenModel();
            default -> throw new IllegalStateException("未知厂商：" + props.get("ai.provider"));
        };
    }
```

#### 第 5 段 · 原文件第 32～43 行

```java
    // ChatClient：持有默认 system 和默认参数，提供链式调用
    static class ChatClient {
        private final ChatModel model; private final String defaultSystem; private final Options defaults;
        ChatClient(ChatModel model, String defaultSystem, Options defaults) { this.model = model; this.defaultSystem = defaultSystem; this.defaults = defaults; }
        Spec prompt() { return new Spec(); }
        class Spec {
            private String user; private Options opts;
            Spec user(String u) { this.user = u; return this; }
            Spec options(Options o) { this.opts = o; return this; }
            String content() { return model.call(new Prompt(defaultSystem, user, defaults.merge(opts))); }
        }
    }
```

#### 第 6 段 · 原文件第 45～48 行

```java
    static ChatClient build(Map<String, String> props) {
        Options defaults = new Options(props.get("ai.model"), Double.parseDouble(props.get("ai.temperature")));
        return new ChatClient(autoConfigure(props), "你是 Java 老师，回答简洁", defaults);
    }
```

#### 第 7 段 · 原文件第 50～55 行

```java
    public static void main(String[] args) {
        Map<String, String> dev = Map.of("ai.provider", "deepseek", "ai.model", "deepseek-flash", "ai.temperature", "0.7");
        ChatClient client = build(dev);
        System.out.println(client.prompt().user("什么是 Bean").content());
        // 单次请求覆盖参数：只改 temperature，model 沿用默认
        System.out.println(client.prompt().user("出 3 道面试题").options(new Options(null, 0.2)).content());
```

#### 第 8 段 · 原文件第 57～59 行

```java
        // 换厂商：只改配置，业务代码一行不动
        Map<String, String> prod = Map.of("ai.provider", "qwen", "ai.model", "qwen-plus", "ai.temperature", "0.3");
        System.out.println(build(prod).prompt().user("什么是 Bean").content());
```

#### 第 9 段 · 原文件第 61～67 行

```java
        try {
            build(Map.of("ai.provider", "unknown", "ai.model", "x", "ai.temperature", "0"));
        } catch (IllegalStateException e) {
            System.out.println("启动失败：" + e.getMessage());
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
[deepseek/deepseek-flash t=0.7] 回答：什么是 Bean
[deepseek/deepseek-flash t=0.2] 回答：出 3 道面试题
[qwen/qwen-plus t=0.3] 回答：什么是 Bean
启动失败：未知厂商：unknown
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
chatClient.prompt().user(q).stream().content()
// 返回类型是？
```

- A. String
- B. Flux&lt;String&gt;
- C. CompletableFuture&lt;String&gt;

<details><summary>答案与解析</summary>

**正确答案：B**。stream() 返回 Reactor 的 Flux，每个元素是一段增量文本，可以直接作为 SSE 返回给前端。

</details>

### 2. 先作答

项目从 DeepSeek 切到通义千问，理想情况下要改什么？

- A. 所有调用模型的 Service
- B. 依赖和配置文件
- C. 前端代码

<details><summary>答案与解析</summary>

**正确答案：B**。业务只依赖 ChatClient 接口，具体 ChatModel 由自动配置根据依赖和配置创建。

</details>

### 3. 先作答

默认 temperature 0.7，出题接口想用 0.2，怎么做最合适？

- A. 改全局配置为 0.2
- B. 在这次请求上用 .options(...) 覆盖
- C. 再建一个 Spring Boot 应用

<details><summary>答案与解析</summary>

**正确答案：B**。请求级参数覆盖默认参数，没覆盖的字段沿用默认值，和今天代码里的 merge 一样。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. ChatModel 和 ChatClient 的区别？</summary>

ChatModel 是底层的厂商实现，负责协议转换；ChatClient 是上层链式 API，带默认 system、参数、Advisor、工具和结构化输出。

</details>

<details><summary>2. Spring AI 怎么做到换模型只改配置？</summary>

引入厂商 starter 后，自动配置读取配置项创建对应 ChatModel Bean，业务只依赖 ChatClient 接口。

</details>

## 动手任务

改造今天的 `MiniChatClient.java`：① 加一个 `OllamaModel` 实现，配置 `ai.provider=ollama` 时使用；② 给 `Spec` 加一个 `system(String)` 方法，可以覆盖默认 system；③ 加一个 `stream()` 方法返回 `List`，把回答按字拆开，模拟流式。在 main 里各测一次。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 Spring AI 的 ChatClient。请你先问我："Spring AI 是怎么做到切换模型不改业务代码的？"等我回答后，从自动配置、条件装配、接口抽象三个角度指出我讲漏的地方，再追问一个相关问题。不要直接给完整答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 100 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day099](../Day099/README.md) ｜ [总目录](../INDEX.md) ｜ [Day101 →](../Day101/README.md)
