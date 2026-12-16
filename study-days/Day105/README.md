# Day 105 · 复盘日：Spring AI 企业接入（闭卷 + 模拟面试）

> 第 15 周 · Spring AI 企业接入 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-04（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 15 周「Spring AI 企业接入」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. Java 原生怎么调大模型流式接口？
2. HttpClient 遇到 401 / 500 会抛异常吗？
3. connectTimeout 和 request.timeout 有什么区别？
4. ChatModel 和 ChatClient 的区别？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 15 周「Spring AI 企业接入」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. 用 Java HttpClient 调大模型
2. Spring AI ChatClient 与多模型配置
3. ChatMemory 与多轮上下文
4. @Tool 工具调用与权限
5. Advisor、可观测性与成本

#### 闭卷三问（先作答，再看回忆卡）

1. Java 原生怎么调大模型流式接口？
2. HttpClient 遇到 401 / 500 会抛异常吗？
3. connectTimeout 和 request.timeout 有什么区别？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「企业级 RAG 原理」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「Spring AI 企业接入」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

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

项目从 DeepSeek 切到通义千问，理想情况下要改什么？

- A. 所有调用模型的 Service
- B. 依赖和配置文件
- C. 前端代码

<details><summary>答案与解析</summary>

**正确答案：B**。业务只依赖 ChatClient 接口，具体 ChatModel 由自动配置根据依赖和配置创建。

</details>

### 3. 先作答

会话 ID 直接用前端传来的 conversationId，有什么风险？

- A. 没有风险
- B. 用户改个 ID 就能读别人的对话
- C. 会导致 Token 变多

<details><summary>答案与解析</summary>

**正确答案：B**。这是水平越权。要校验会话属于当前登录用户，或者把用户 ID 拼进会话 ID。

</details>

### 4. 先作答

用户问"订单 A100 到哪了"，queryOrder 方法是谁执行的？

- A. 大模型在云端执行
- B. 你的 Java 程序执行
- C. 浏览器执行

<details><summary>答案与解析</summary>

**正确答案：B**。模型只返回"想调哪个工具、参数是什么"，执行永远在你的程序里。

</details>

### 5. 先作答

护栏 Advisor 命中敏感词后直接返回，不调用 chain.next()，后面的检索 Advisor 还会执行吗？

- A. 会
- B. 不会

<details><summary>答案与解析</summary>

**正确答案：B**。短路之后链不再往下走，所以护栏放在检索前面能省掉检索和模型调用的费用。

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

<details><summary>4. ChatModel 和 ChatClient 的区别？</summary>

ChatModel 是底层的厂商实现，负责协议转换；ChatClient 是上层链式 API，带默认 system、参数、Advisor、工具和结构化输出。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M15 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 15 周「Spring AI 企业接入」，范围是：用 Java HttpClient 调大模型；Spring AI ChatClient 与多模型配置；ChatMemory 与多轮上下文；@Tool 工具调用与权限；Advisor、可观测性与成本。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day104](../Day104/README.md) ｜ [总目录](../INDEX.md) ｜ [Day106 →](../Day106/README.md)
