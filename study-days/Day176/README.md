# Day 176 · React + Java 流式全链路

> 第 26 周 · AI 全栈整合上线 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-14（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：设计一套流式事件协议，用 Java 实现带鉴权、落库、引用和错误事件的流式接口，并和 React 前端、Nginx 串成完整链路

**为什么值得学**："React + Java 流式全链路"是 AI 应用研发岗最典型的实操题；把前端、后端、代理、模型网关每一层的坑都讲清楚，就是你和只会调接口的候选人的区别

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
- `node study-days/day.js 176`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 176 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 176 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 176 天：React + Java 流式全链路」，阶段目标：设计一套流式事件协议，用 Java 实现带鉴权、落库、引用和错误事件的流式接口，并和 React 前端、Nginx 串成完整链路。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 流式接口的事件协议怎么设计？
2. 流式接口的错误为什么要分两段处理？
3. 流式回答什么时候落库？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| SseEmitter / StreamingResponse | 服务端流式响应：生成器每产出一段就立刻发给客户端一段 |
| 事件协议 | 流里每条消息带 event 类型：meta、delta、citations、done、error，前端按类型分别处理 |
| 流前错误 / 流中错误 | 流开始前出错可以返回 401、422；流开始后状态码已经是 200，只能发 error 事件 |
| 占位消息 | 流开始前先插入一条 status=streaming 的消息，拿到 message_id，结束后再更新 |
| X-Accel-Buffering | 告诉 Nginx 这个响应不要缓冲，收到一段就转发一段 |

#### 1. 整条链路

浏览器 fetch 读流 → Nginx（关缓冲、调超时）→ Java 网关（鉴权 → 参数校验 → 占位落库 → SseEmitter 按事件协议输出 → finally 更新状态）→ 模型网关（上游 SSE）。每一层都可能让流"卡住"。

#### 2. 事件协议怎么设计

| 事件 | 什么时候发 | 前端怎么处理 |
| --- | --- | --- |
| meta | 流开始，返回 message_id | 占位消息替换成真实 id |
| status | 首 token 前的阶段提示 | 显示"正在检索知识库…" |
| delta | 模型每生成一段 | 追加正文，引用标记先缓冲 |
| citations | 答案完成或检索后 | 渲染来源卡片 |
| done | 结束，带用量 | 标记完成，停止转圈 |
| error | 流开始后出错 | 保留已生成内容 + 错误提示和重试按钮 |

#### 3. 错误分两段处理

流开始前：参数为空返回 422，未登录返回 401；流开始后：HTTP 状态码已经发出，只能发 `error` 事件并保留部分内容，消息状态落库为 `failed`，已生成部分不能丢。

#### 4. 上线必调的三个部署项

- Nginx：`proxy_buffering off;`、`proxy_read_timeout 300s;`，Java 响应头加 `X-Accel-Buffering: no`，否则线上流式会"最后一下子全部出来"。
- 心跳：每 10～15 秒发一行 SSE 注释（以冒号开头），防止代理掐掉空闲连接。
- 落库：开始前插入 streaming 占位；结束、断开、出错都在 finally 里更新 done / stopped / failed；定时任务把超时仍 streaming 的记录改成 failed。

**面试这样答：**全链路是 React fetch 读流 → Nginx 关缓冲 → Java 鉴权校验、插入 streaming 占位、按 meta/status/delta/citations/done/error 事件协议输出、finally 更新状态 → 模型网关上游 SSE。错误分两段：流开始前返回 401/422，流开始后发 error 事件并保留已生成内容；Nginx 要关 proxy_buffering，加 X-Accel-Buffering: no 和心跳。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day176StreamProtocol.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 176        # 打开这一天
node study-days/day.js 176 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day176StreamProtocol.java
```

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day176StreamProtocol {
    record Event(String type, String data) {}
```

#### 第 3 段 · 原文件第 6～8 行

```java
    static String validate(String msg) {
        return msg == null || msg.isBlank() ? "VALIDATION_ERROR: message must not be blank" : null;
    }
```

#### 第 4 段 · 原文件第 10～13 行

```java
    public static void main(String[] args) {
        String err = validate("");
        System.out.println("pre-stream: " + (err != null ? "422 " + err : "200"));
        System.out.println("stream started: 200 text/event-stream");
```

#### 第 5 段 · 原文件第 15～30 行

```java
        List<Event> events = new ArrayList<>();
        events.add(new Event("meta", "{\"messageId\":\"msg_2\"}"));
        events.add(new Event("status", "{\"stage\":\"retrieving\"}"));
        StringBuilder content = new StringBuilder();
        String[] chunks = {"根据《报销制度》，", "发票需在 30 天内提交。"};
        for (String c : chunks) {
            content.append(c);
            events.add(new Event("delta", c));
        }
        // 模拟上游模型中途断开：状态码已经发出，只能发 error 事件
        events.add(new Event("error", "{\"code\":\"UPSTREAM_TIMEOUT\",\"message\":\"回答生成超时\"}"));
        String status = "failed";
        events.add(new Event("done", "{\"status\":\"" + status + "\"}"));
        for (Event e : events) System.out.println("event: " + e.type() + " data: " + e.data());
        System.out.println("msg_2 -> status=" + status + " content=" + content);
    }
```

#### 第 6 段 · 原文件第 31 行

```java
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
pre-stream: 422 VALIDATION_ERROR: message must not be blank
stream started: 200 text/event-stream
event: meta data: {"messageId":"msg_2"}
event: status data: {"stage":"retrieving"}
event: delta data: 根据《报销制度》，
event: delta data: 发票需在 30 天内提交。
event: error data: {"code":"UPSTREAM_TIMEOUT","message":"回答生成超时"}
event: done data: {"status":"failed"}
msg_2 -> status=failed content=根据《报销制度》，发票需在 30 天内提交。
```

## 自测题（先作答，再点开答案）

### 1. 先作答

消息为空时，接口应该怎么返回？

- A. 200 然后发 delta 事件
- B. 流开始前直接返回 422 VALIDATION_ERROR
- C. 先开始流再发 500

<details><summary>答案与解析</summary>

**正确答案：B**。流开始前可以返回 4xx 状态码；开始后状态码已经发出，只能发 error 事件。

</details>

### 2. 先作答

今天代码模拟上游中途断开后，msg_2 的状态和内容是？

- A. done，完整内容
- B. streaming，空内容
- C. failed，保留已生成的部分内容

<details><summary>答案与解析</summary>

**正确答案：C**。流中出错发 error 事件，状态落库 failed，已经生成的内容保留。

</details>

### 3. 先作答

部署后本地正常，线上流式回答总是最后一下子全部出来，最可能的原因？

- A. 模型变慢了
- B. Nginx 缓冲了响应，没关 proxy_buffering 或缺少 X-Accel-Buffering: no
- C. 前端 React 版本太低

<details><summary>答案与解析</summary>

**正确答案：B**。代理缓冲会把所有分块攒起来一次发，流式必须关缓冲。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 流式接口的事件协议怎么设计？</summary>

meta（消息 id）→ status（阶段）→ delta（正文）→ citations（引用）→ done（用量）；出错发 error（code + message）。

</details>

<details><summary>2. 流式接口的错误为什么要分两段处理？</summary>

流开始前可以返回 401 / 422 等状态码；流开始后状态码已发出，只能发 error 事件并保留部分内容。

</details>

<details><summary>3. 流式回答什么时候落库？</summary>

流开始前插入 streaming 占位；结束、断开、出错都在 finally 里更新为 done / stopped / failed；崩溃靠定时任务把超时的 streaming 改成 failed。

</details>

## 动手任务

1. 运行代码，把 chunks 改成 3 段并在第 2 段后插入 error，观察输出。
2. 写出 Nginx 流式 location 要加的 3 行配置。
3. 画出一次流式请求从 React 到模型网关的 4 层链路。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI 全栈面试官。一次问一个问题：流式事件协议怎么设计、流前流中错误怎么处理、占位消息和 finally 落库怎么做、Nginx 要调什么。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 176 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day175](../Day175/README.md) ｜ [总目录](../INDEX.md) ｜ [Day177 →](../Day177/README.md)
