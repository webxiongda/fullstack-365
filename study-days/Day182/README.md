# Day 182 · 复盘日：AI 全栈整合上线（闭卷 + 模拟面试）

> 第 26 周 · AI 全栈整合上线 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-20（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 26 周「AI 全栈整合上线」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. 流式接口的事件协议怎么设计？
2. 流式接口的错误为什么要分两段处理？
3. 流式回答什么时候落库？
4. 知识库上传接口做哪几件事？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 26 周「AI 全栈整合上线」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. React + Java 流式全链路
2. 文件上传与异步解析任务
3. AI 应用的错误处理与降级体验
4. 首 Token 时延与吞吐
5. 真实业务 AI 微创新验收

#### 闭卷三问（先作答，再看回忆卡）

1. 流式接口的事件协议怎么设计？
2. 流式接口的错误为什么要分两段处理？
3. 流式回答什么时候落库？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「Python 速通（对照 TS）」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「AI 全栈整合上线」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
r = client.post("/api/chat/stream", json={"conversation_id": "c1", "message": ""}, headers=ok_headers)
print("空消息:", r.status_code, r.json()["detail"][0]["type"])
```

- A. 空消息: 200 delta
- B. 空消息: 422 string_too_short
- C. 空消息: 400 bad_request

<details><summary>答案与解析</summary>

**正确答案：B**。Pydantic 校验在流开始前完成，min_length=1 不满足返回 422，type 是 string_too_short。

</details>

### 2. 先作答

上传 setup.exe 和一个 4KB 的 big.txt，状态码分别是？

- A. 415 和 413
- B. 400 和 400
- C. 413 和 415

<details><summary>答案与解析</summary>

**正确答案：A**。415 Unsupported Media Type 表示类型不支持；413 Content Too Large 表示超过大小限制。

</details>

### 3. 先作答

print("Key 失效时用户看到:", classify(LLMError("auth", 401)).message)

- A. Key 失效时用户看到: 401
- B. Key 失效时用户看到: API Key 无效，请检查配置
- C. Key 失效时用户看到: 服务暂时不可用，我们已收到告警

<details><summary>答案与解析</summary>

**正确答案：C**。Key 的问题是内部问题，对用户只说服务暂不可用，同时立刻告警给运维。

</details>

### 4. 先作答

下面哪个优化对 TTFT 没有帮助？

- A. 稳定前缀命中 Prompt 缓存
- B. 把 max_tokens 从 1000 调到 2000
- C. 检索结果从 Top 20 减到 Top 5

<details><summary>答案与解析</summary>

**正确答案：B**。max_tokens 只限制输出长度，影响的是端到端时延的上限，不影响第一个 token 什么时候出来。

</details>

### 5. 看代码，猜输出

```python
# 运行今天的代码
print(f"TTFT = {first_token_at}ms，总耗时 = {total}ms")
```

- A. TTFT = 420ms，总耗时 = 4500ms
- B. TTFT = 5217ms，总耗时 = 5217ms
- C. TTFT = 709ms，总耗时 = 5217ms

<details><summary>答案与解析</summary>

**正确答案：C**。首 token 之前所有 span 加起来 709ms（含 rag 的 275ms 和 prefill 420ms），之后 180 个 delta 4500ms，再加落库 8ms。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 流式接口的事件协议怎么设计？</summary>

meta（消息 id）→ status（首 token 前反馈）→ delta（正文）→ citations（引用）→ done（用量）；出错发 error（code + message）。

</details>

<details><summary>2. 流式接口的错误为什么要分两段处理？</summary>

流开始前可以返回 401 / 422 等状态码；流开始后状态码已发出，只能发 error 事件并保留部分内容。

</details>

<details><summary>3. 流式回答什么时候落库？</summary>

流开始前插入 streaming 占位；结束、断开、出错都在生成器 finally 里更新为 done / stopped / failed；崩溃靠定时任务把超时的 streaming 改成 failed。

</details>

<details><summary>4. 知识库上传接口做哪几件事？</summary>

校验类型（后缀 + 魔数）、大小、文件名 → 按知识库 + sha256 去重 → 落库 pending → 投递解析任务 → 返回 202 和 file_id。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M26 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 26 周「AI 全栈整合上线」，范围是：React + Java 流式全链路；文件上传与异步解析任务；AI 应用的错误处理与降级体验；首 Token 时延与吞吐；真实业务 AI 微创新验收。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day181](../Day181/README.md) ｜ [总目录](../INDEX.md) ｜ [Day183 →](../Day183/README.md)
