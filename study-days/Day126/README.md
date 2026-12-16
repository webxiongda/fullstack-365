# Day 126 · 复盘日：结构化输出与工具调用（闭卷 + 模拟面试）

> 第 18 周 · 结构化输出与工具调用 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-25（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 18 周「结构化输出与工具调用」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. JSON Mode 和 Structured Output 的区别？
2. strict 模式对 Schema 有什么要求？
3. 有了 Structured Output 为什么还要服务端校验？
4. Tool Calling 的完整流程？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 18 周「结构化输出与工具调用」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. JSON Schema 与 Structured Output
2. Tool Calling 完整调用链
3. 并行工具调用与错误回传
4. Pydantic 生成 Schema 与校验重试
5. Token 计数与成本计算

#### 闭卷三问（先作答，再看回忆卡）

1. JSON Mode 和 Structured Output 的区别？
2. strict 模式对 Schema 有什么要求？
3. 有了 Structured Output 为什么还要服务端校验？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「模型网关」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「结构化输出与工具调用」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
loose = {"type": "object", "properties": {"a": {"type": "string"}, "b": {"type": "integer"}}, "required": ["a"]}
print(strict_problems(loose))
```

- A. []
- B. 只报缺 additionalProperties
- C. 报两条：缺 additionalProperties: false，b 不在 required 里

<details><summary>答案与解析</summary>

**正确答案：C**。strict 模式要求关闭额外字段，并且所有字段都必须在 required 里。

</details>

### 2. 先作答

c.function.arguments 的类型是？

- A. dict
- B. str（JSON 字符串）
- C. Pydantic 模型

<details><summary>答案与解析</summary>

**正确答案：B**。arguments 是 JSON 字符串，要自己 json.loads 并校验，模型可能给出非法 JSON。

</details>

### 3. 先作答

模型一次返回 4 个 tool_calls，其中 1 个失败，下一轮 messages 里应该有几条 tool 消息？

- A. 3 条（只放成功的）
- B. 4 条（失败的也要有）
- C. 1 条（只放失败的）

<details><summary>答案与解析</summary>

**正确答案：B**。每个 tool_call_id 都必须有对应的 tool 消息，否则接口报错或模型对不上。

</details>

### 4. 先作答

校验失败重试时，下一轮 messages 应该追加什么？

- A. 只追加一条"请重试"
- B. 模型的错误输出（assistant）+ 一条说明字段和错误类型的 user 消息
- C. 完整的 Python 堆栈

<details><summary>答案与解析</summary>

**正确答案：B**。模型要知道改哪一份、错在哪；堆栈浪费 token 且可能泄露内部信息。

</details>

### 5. 先作答

print(cost("big-model", 1500, 200, cached=1024))   # 今天代码的价格表

- A. 0.009200 元
- B. 0.006128 元
- C. 0.004224 元

<details><summary>答案与解析</summary>

**正确答案：B**。(476×4 + 1024×1 + 200×16) / 1e6 = 0.006128；命中缓存的 1024 个按 1 元 / 百万计。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. JSON Mode 和 Structured Output 的区别？</summary>

JSON Mode 只保证是合法 JSON；Structured Output 把 Schema 交给模型服务，用约束解码保证输出符合 Schema。

</details>

<details><summary>2. strict 模式对 Schema 有什么要求？</summary>

每个 object 写 additionalProperties: false；所有字段都在 required 里，可选字段用 null 联合类型。

</details>

<details><summary>3. 有了 Structured Output 为什么还要服务端校验？</summary>

它只保证格式不保证内容；部分关键字厂商不支持；换模型可能降级。服务端校验后把错误回传重试。

</details>

<details><summary>4. Tool Calling 的完整流程？</summary>

带 tools 请求 → 模型返回 tool_calls（id、name、arguments 字符串）→ 服务端校验并执行 → 追加 assistant 消息和带 tool_call_id 的 tool 消息 → 再请求拿最终回答。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M18 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 18 周「结构化输出与工具调用」，范围是：JSON Schema 与 Structured Output；Tool Calling 完整调用链；并行工具调用与错误回传；Pydantic 生成 Schema 与校验重试；Token 计数与成本计算。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day125](../Day125/README.md) ｜ [总目录](../INDEX.md) ｜ [Day127 →](../Day127/README.md)
