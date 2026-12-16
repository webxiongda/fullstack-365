# Day 099 · 用 Java HttpClient 调大模型

> 第 15 周 · Spring AI 企业接入 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-03-29（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：不用任何框架，用 JDK 自带的 HttpClient 调通大模型的流式接口，处理好 401、超时和分包

**为什么值得学**：Spring AI 底层就是在发 HTTP 请求；先自己用 HttpClient 走一遍，面试被问"框架帮你做了什么"时才讲得清楚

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
- `node study-days/day.js 99`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 99 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 99 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 99 天：用 Java HttpClient 调大模型」，阶段目标：不用任何框架，用 JDK 自带的 HttpClient 调通大模型的流式接口，处理好 401、超时和分包。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Java 原生怎么调大模型流式接口？
2. HttpClient 遇到 401 / 500 会抛异常吗？
3. connectTimeout 和 request.timeout 有什么区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Builder | 建造者模式：一步步链式设置参数，最后 build() 得到对象 |
| Stream 的 filter / map | 见第 25 天，和数组的 filter / map 一样 |
| takeWhile | 从头开始取元素，遇到第一个不满足条件的就停 |
| 文本块 """ | Java 15 起的多行字符串，像 JS 模板字符串，见第 40 天 |
| try-with-resources | 见第 23 天：用完自动关闭资源，像 finally 里 close |

结论先行：调大模型就是发一个 **POST JSON**，和你在前端用 fetch 调接口没有本质区别。Java 11 起自带 `java.net.http.HttpClient`，不用装依赖。

| 前端 fetch | Java HttpClient | 说明 |
| --- | --- | --- |
| `fetch(url, { method, headers, body })` | `HttpRequest.newBuilder(URI).header().POST()` | 请求用 Builder 一步步拼 |
| `await res.text()` | `BodyHandlers.ofString()` | 一次拿完整响应 |
| `for await (chunk of res.body)` | `BodyHandlers.ofLines()` | 流式，一行一行交付 |
| `AbortSignal.timeout(60000)` | `.timeout(Duration.ofSeconds(60))` | 超时必须设（下面代码用的就是 60 秒） |
| `res.ok` / `res.status` | `response.statusCode()` | 非 2xx 不会抛异常，要自己判断 |

**流式输出的三个要点**（和第 6 天项目日写的 TS 流式脚本、第 96 天讲的 SSE 协议完全一样，只是换了语言）：

- 请求体带 `"stream": true`，服务端返回 `text/event-stream`，每段是一行 `data: {json}`，最后是 `data: [DONE]`。
- 网络会把一行切成两半。前端版要自己写缓冲区；Java 的 `ofLines()` 已经按换行切好并帮你拼接半行，拿到的一定是完整的行。
- 中文是多字节字符，可能在字节层面被切开。`ofLines()` 按 UTF-8 解码时会处理好；如果你自己用 `ofInputStream()` 读字节，就要用 `InputStreamReader` 包一层，不能按字节手动转字符串。

**两个超时要分开**：`connectTimeout` 管"连上服务器"，`request.timeout` 管"发出请求到收到响应头"。大模型排队、思考时首包可能要等十几秒，这个值要比普通接口设得长。注意流式响应体开始传输后就不受它限制了，生成中途卡住要自己兜底（比如超过 N 秒没收到新数据就取消请求）。

**今天的代码**：在同一个文件里用 `com.sun.net.httpserver.HttpServer` 起一个假的大模型服务，故意把一行数据切成两半发送，然后用 HttpClient 去调它。不需要 Key、不花钱，结果每次都一样。换成真实厂商只需改地址和 Key：

```
String base = System.getenv().getOrDefault("LLM_BASE_URL", "https://api.deepseek.com");
String key = System.getenv("LLM_API_KEY");   // 只从环境变量读
HttpRequest req = HttpRequest.newBuilder(URI.create(base + "/chat/completions"))
    .timeout(Duration.ofSeconds(60))
    .header("Authorization", "Bearer " + key)
    .header("Content-Type", "application/json")
    .POST(HttpRequest.BodyPublishers.ofString(json))
    .build();
```

真实项目里 JSON 用 Jackson 解析（`ObjectMapper.readTree(data).at("/choices/0/delta/content")`），不要像演示代码那样用 indexOf 截字符串。

**面试这样答：**大模型接口本质是 HTTP POST，我先用 JDK 的 HttpClient 直接调过：请求带 stream 参数，服务端用 SSE 按行推送 data 事件，客户端用 ofLines 按行读取，过滤 data 前缀、遇到 DONE 结束，把每段 delta 拼起来。要注意三点：Key 从环境变量读；非 2xx 状态码要单独处理；连接超时和整体超时分开设，流式请求的整体超时要放长。Spring AI 帮我封装的就是这一层，再加上多厂商适配和重试。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `LlmHttpClient.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 99        # 打开这一天
node study-days/day.js 99 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java LlmHttpClient.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～8 行

```java
import com.sun.net.httpserver.HttpServer;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
```

#### 第 2 段 · 原文件第 10～25 行

```java
public class LlmHttpClient {
    public static void main(String[] args) throws Exception {
        // 1. 本地起一个假的大模型服务：校验 Key，再用 SSE 一段一段推送
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/chat/completions", ex -> {
            String auth = ex.getRequestHeaders().getFirst("Authorization");
            if (auth == null || !auth.startsWith("Bearer ")) {
                byte[] err = "{\"error\":\"invalid api key\"}".getBytes(StandardCharsets.UTF_8);
                ex.sendResponseHeaders(401, err.length);
                ex.getResponseBody().write(err);
                ex.close();
                return;
            }
            ex.getRequestBody().readAllBytes();
            ex.getResponseHeaders().add("Content-Type", "text/event-stream");
            ex.sendResponseHeaders(200, 0); // 长度传 0 = 分块传输，边生成边发
```

#### 第 3 段 · 原文件第 26～38 行

```java
            // 故意把第二行切成两半发送，模拟网络分包
            List<String> parts = List.of(
                "data: {\"choices\":[{\"delta\":{\"content\":\"JVM 是\"}}]}\n\n",
                "data: {\"choices\":[{\"delta\":{\"con",
                "tent\":\"执行字节码的\"}}]}\n\n",
                "data: {\"choices\":[{\"delta\":{\"content\":\"虚拟机。\"}}]}\n\n",
                "data: [DONE]\n\n");
            try (OutputStream out = ex.getResponseBody()) {
                for (String p : parts) { out.write(p.getBytes(StandardCharsets.UTF_8)); out.flush(); }
            }
        });
        server.start();
        String base = "http://127.0.0.1:" + server.getAddress().getPort();
```

#### 第 4 段 · 原文件第 40～44 行

```java
        // 2. 客户端：Key 只从环境变量读，本地演示时给一个假值
        String key = System.getenv().getOrDefault("LLM_API_KEY", "sk-local-demo");
        HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        String body = """
            {"model":"deepseek-flash","stream":true,"messages":[{"role":"user","content":"一句话解释 JVM"}]}""";
```

#### 第 5 段 · 原文件第 46～50 行

```java
        // 3. 不带 Key：拿到 401，按状态码处理而不是直接解析
        HttpRequest bad = HttpRequest.newBuilder(URI.create(base + "/v1/chat/completions"))
            .POST(HttpRequest.BodyPublishers.ofString(body)).build();
        HttpResponse<String> r1 = client.send(bad, HttpResponse.BodyHandlers.ofString());
        System.out.println("无 Key → HTTP " + r1.statusCode() + " " + r1.body());
```

#### 第 6 段 · 原文件第 52～67 行

```java
        // 4. 带 Key + 流式：ofLines() 按行交付，被切开的半行会自动拼好
        HttpRequest req = HttpRequest.newBuilder(URI.create(base + "/v1/chat/completions"))
            .timeout(Duration.ofSeconds(60))   // 管到收到响应头，给模型排队和首包留够时间
            .header("Content-Type", "application/json")
            .header("Authorization", "Bearer " + key)
            .POST(HttpRequest.BodyPublishers.ofString(body)).build();
        HttpResponse<java.util.stream.Stream<String>> r2 = client.send(req, HttpResponse.BodyHandlers.ofLines());
        System.out.println("带 Key → HTTP " + r2.statusCode());
        StringBuilder answer = new StringBuilder();
        r2.body().filter(l -> l.startsWith("data:")).map(l -> l.substring(5).trim())
            .takeWhile(d -> !d.equals("[DONE]"))
            .forEach(d -> {
                // 演示用：截取 content 字段；真实项目用 Jackson 解析 JSON
                int i = d.indexOf("\"content\":\"") + 11;
                String delta = d.substring(i, d.indexOf('"', i));
                System.out.println("收到片段：" + delta);
```

#### 第 7 段 · 原文件第 68～73 行

```java
                answer.append(delta);
            });
        System.out.println("完整回答：" + answer + "（" + answer.length() + " 个字符）");
        server.stop(0);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
无 Key → HTTP 401 {"error":"invalid api key"}
带 Key → HTTP 200
收到片段：JVM 是
收到片段：执行字节码的
收到片段：虚拟机。
完整回答：JVM 是执行字节码的虚拟机。（15 个字符）
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
HttpResponse<String> r = client.send(req, BodyHandlers.ofString());
// 服务端返回 401，这一行会怎样？
```

- A. 抛出 IOException
- B. 正常返回，r.statusCode() 是 401
- C. 返回 null

<details><summary>答案与解析</summary>

**正确答案：B**。HttpClient 和 fetch 一样，4xx / 5xx 不算异常，要自己判断状态码。只有网络断开、超时这类问题才抛异常。

</details>

### 2. 先作答

模型排队 + 思考，首包（响应头）最慢要等 20 秒左右，之后流式回答还会持续 40 秒。下面哪个设置最合理？

- A. 不设超时，等它自己结束
- B. connectTimeout 5 秒，request.timeout 60 秒
- C. connectTimeout 60 秒，request.timeout 5 秒

<details><summary>答案与解析</summary>

**正确答案：B**。连接应该很快建立；request.timeout 只管到响应头返回，要比 20 秒的首包等待更长，60 秒合适。后面 40 秒的流式传输不受它限制，要另外做"N 秒没收到新数据就取消"。不设超时，上游卡住时线程会一直被占着。

</details>

### 3. 先作答

服务端把一行 data 切成两次发送，用 BodyHandlers.ofLines() 读，会拿到什么？

- A. 两条半行，要自己拼
- B. 一条完整的行
- C. 直接报 JSON 解析错误

<details><summary>答案与解析</summary>

**正确答案：B**。ofLines 按换行符切分，未遇到换行的半行会留着等后面的数据，交给你的总是完整行。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Java 原生怎么调大模型流式接口？</summary>

HttpClient 发 POST，请求体 stream 为 true，用 BodyHandlers.ofLines 按行读取，过滤 data: 前缀，遇到 [DONE] 结束，把 delta.content 拼起来。

</details>

<details><summary>2. HttpClient 遇到 401 / 500 会抛异常吗？</summary>

不会，和 fetch 一样正常返回，要自己判断 statusCode；只有连接失败、超时才抛异常。

</details>

<details><summary>3. connectTimeout 和 request.timeout 有什么区别？</summary>

connectTimeout 只管建立连接；request.timeout 管整个请求到响应头返回的时间，流式请求要设得长一些。

</details>

## 动手任务

在 `~/java-365/day92/` 运行今天的代码，然后改造：① 假服务第 3 段返回 `data: {"error":"rate limit"}`，客户端识别出错误并打印"被限流"；② 把"无 Key → 401"的判断抽成方法 `static void checkStatus(HttpResponse r)`，非 2xx 时抛出带状态码的异常；③ 有 Key 的话设置 `LLM_BASE_URL` / `LLM_API_KEY`，对真实厂商跑一次。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是前端，今天用 Java HttpClient 调通了大模型的 SSE 流式接口。请扮演面试官连续追问我 3 个问题（比如分包、超时、背压、线程占用），一次只问一个，等我回答后点评我的回答缺了什么，不要直接给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 99 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day098](../Day098/README.md) ｜ [总目录](../INDEX.md) ｜ [Day100 →](../Day100/README.md)
