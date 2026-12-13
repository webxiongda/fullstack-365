# Day 070 · 复盘日：结构化输出与工具调用（闭卷 + 模拟面试）

> 第 10 周 · 结构化输出与工具调用 ｜ 阶段 P2 · LLM 应用 × AI 全栈成型
> 日期：2027-02-21（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 10 周：JSON Schema 与 Structured Output、Tool Calling 调用链、并行调用与错误回传、Pydantic 校验重试、Token 成本

**为什么值得学**：结构化输出和工具调用是"AI 应用"和"Agent"之间的桥，面试里 Agent 架构题的前半段都从这里问起；把 M10 讲清楚，下阶段的 Agent Loop 只是把它放进循环

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 用 1 分钟讲清 YokeAgent 的一次工具调用
2. 本周最容易错的 3 个点？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（约 2 小时）**，**先闭卷，再看笔记**：

1. **10 分钟**：白纸画出一次带工具的对话：messages 怎么变（user → assistant(tool_calls) → tool × N → assistant），每一步谁在执行、在哪里校验、错误怎么回到模型、usage 记在哪。
2. **15 分钟**：做下面的周测，再到"复习"页把本周回忆卡过一遍。
3. **15 分钟**：对照第 64～68 天内容，找出白纸上漏掉的点和做错的题。
4. **30 分钟**：到"面试"页做一轮 **Agent 架构** 模拟面试（重点工具调用链和错误恢复），时间够再做一轮 **LLM 与 RAG**（重点结构化输出和成本）。
5. **10 分钟**：错题写进错题本，补完 M10 没做完的验收项。

#### 本周知识地图

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 64 Structured Output | 三档可靠性；strict 两条规则；约束解码保证格式不保证内容；服务端再校验 | 以为 JSON Mode 能保证字段；可选字段不放 required |
| 65 Tool Calling | 两轮请求；arguments 是字符串；assistant 消息要放回；tool_call_id 配对；tool_choice | 漏放 assistant 消息；让模型做权限判断 |
| 66 并行与错误 | gather 并发 + 单独超时；结果按调用顺序；错误结构化回传；有副作用不并行 | 失败的调用不回 tool 消息；把异常抛给用户 |
| 67 Pydantic 重试 | 一处定义生成 Schema 并校验；原输出 + 错误回传；2～3 次上限；只做无害清洗 | 字段带默认值导致不在 required；无限重试 |
| 68 Token 成本 | 三段计费公式；usage 为准；Decimal；多轮平方增长；预扣与降级 | 用估算值计费；用 float 算钱 |

#### 怎么判断自己掌握了

- 能不看资料写出一次工具调用的两轮 messages（含 tool_call_id）。
- 能写出校验失败重试循环的骨架，并说出为什么要把错误输出也放回历史。
- 能当场算出"1500 输入（1024 命中缓存）+ 200 输出"的费用。
- 周测 6 题对 5 题以上，错的题能说清为什么。

#### 模拟面试建议

去"面试"页选 **Agent 架构**。这部分面试官最爱问"出错了怎么办"：参数错了、工具超时了、模型编了个工具名、一直调工具停不下来、成本超了。练习时每个异常场景都按"怎么发现 → 怎么回传或拦截 → 上限是多少 → 记录在哪"四步回答，并落到 M10 的代码上。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 先作答

strict 模式下，下面哪个 Schema 会被拒绝？

- A. 所有字段都在 required 里，additionalProperties: false
- B. 有一个字段不在 required 里
- C. 可选字段写成 ["string", "null"] 且在 required 里

<details><summary>答案与解析</summary>

**正确答案：B**。strict 要求所有字段都必填，可选用 null 联合类型表达。

</details>

### 2. 先作答

模型返回 tool_calls 后，下一轮请求的 messages 末尾应该是？

- A. 只有 tool 消息
- B. 带 tool_calls 的 assistant 消息，后面跟每个调用对应的 tool 消息
- C. 一条新的 user 消息

<details><summary>答案与解析</summary>

**正确答案：B**。assistant 消息和 tool 消息必须配对出现。

</details>

### 3. 看代码，猜输出

```python
# 第 66 天：4 个工具并发，完成顺序 c3、c2、c1、c4
# gather 返回结果的顺序是？
```

- A. c3、c2、c1、c4
- B. c1、c2、c3、c4
- C. 随机

<details><summary>答案与解析</summary>

**正确答案：B**。gather 按传参顺序返回结果。

</details>

### 4. 看代码，猜输出

```python
# 第 67 天：{"label": "Bug", "priority": 9, "summary": "登录报 500", "confidence": 0.9}
# 回传的错误类型里不包括哪个？
```

- A. literal_error
- B. less_than_equal
- C. json_invalid

<details><summary>答案与解析</summary>

**正确答案：C**。这次是合法 JSON，错在字段：literal_error、less_than_equal、extra_forbidden。

</details>

### 5. 先作答

Agent 起始历史 800 token、每轮新增 500，5 轮累计输入多少？

- A. 2800
- B. 9000
- C. 4500

<details><summary>答案与解析</summary>

**正确答案：B**。每轮重发完整历史：800+1300+1800+2300+2800=9000。

</details>

### 6. 先作答

查询数据库工具的 tenant_id 放在哪里最安全？

- A. 工具参数里，由模型填写
- B. 从当前登录用户的上下文取，不暴露给模型
- C. 写在 system prompt 里让模型记住

<details><summary>答案与解析</summary>

**正确答案：B**。模型的参数不可信，权限相关的值只能来自服务端的登录态。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 用 1 分钟讲清 YokeAgent 的一次工具调用</summary>

带 Pydantic 生成的 tools 请求 → 模型返回 tool_calls → 注册表找工具、校验参数、用登录态做权限 → gather 并发执行、错误结构化回传 → 追加 assistant 和 tool 消息再请求 → 最终回答；每次调用记日志和 usage，循环和重试都有上限。

</details>

<details><summary>2. 本周最容易错的 3 个点？</summary>

arguments 是字符串要校验；失败的调用也要回 tool 消息；Pydantic 默认值让字段不在 required。（写出你自己的版本）

</details>

## 动手任务

在 `yoke-agent/docs/review/week10.md` 写周复盘：① 用文字或图写出 M10 一次多工具调用的 messages 变化；② 周测和模拟面试里答错的题，每题写"错在哪 + 正确说法"；③ M10 验收标准完成情况，没完成的写原因和补做时间；④ 用今天的价格表估算你 M10 演示一次的费用；⑤ 下周目标（模型网关）。push 到 GitHub。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位 Agent 平台方向的面试官，现在对我做"结构化输出与工具调用"方向的模拟面试，时长 20 分钟。范围：JSON Schema 与 Structured Output（strict、约束解码）、Tool Calling 完整调用链、并行工具调用与错误回传、Pydantic 生成 Schema 与校验失败重试、Token 计数与成本控制，并结合我的 YokeAgent M10 项目追问。规则：一次只问一个问题，根据我的回答连环追问 2～3 层，重点问异常场景；我答完不要立刻给标准答案，最后统一打分（满分 10 分），列出我答得最差的 3 个点和改进方向。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day069](../Day069/README.md) ｜ [总目录](../INDEX.md) ｜ [Day071 →](../Day071/README.md)
