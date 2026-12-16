# Day 259 · 复盘日：可观测性与评测（闭卷 + 模拟面试）

> 第 37 周 · 可观测性与评测 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-09-05（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 37 周「可观测性与评测」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. Trace 和 Span 是什么关系？
2. 跨服务和异步任务怎么接上同一条 Trace？
3. Simple 和 Batch 两种 SpanProcessor 怎么选？
4. Langfuse 和 OpenTelemetry 是什么关系？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 37 周「可观测性与评测」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. Trace、Span 与 OpenTelemetry
2. Langfuse 接入
3. Token 与成本看板
4. 为什么 Agent 难评测
5. 离线评测集与任务成功率

#### 闭卷三问（先作答，再看回忆卡）

1. Trace 和 Span 是什么关系？
2. 跨服务和异步任务怎么接上同一条 Trace？
3. Simple 和 Batch 两种 SpanProcessor 怎么选？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「实时通信与 Generative UI」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「可观测性与评测」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，mcp.search_jobs 在树里的父节点是？

- A. agent.run
- B. tool.search_jobs
- C. 它自己是根

<details><summary>答案与解析</summary>

**正确答案：B**。tool.search_jobs 把当前上下文 inject 进 headers，tool_server 用 extract 取出来作为父上下文，所以挂在 tool.search_jobs 下面，而且 trace_id 相同。

</details>

### 2. 先作答

# search_jobs 那一行的 input 是？

- A. {"city": "武汉", "api_key": "sk-live-abc123"}
- B. {"city": "武汉", "api_key": "sk-***"}
- C. -

<details><summary>答案与解析</summary>

**正确答案：B**。mask 在导出前把 sk- 开头的密钥替换掉了，数据离开进程前就已经脱敏。

</details>

### 3. 先作答

# "最贵的 2 次 Run" 第一名是？

- A. run-1
- B. run-2
- C. run-3

<details><summary>答案与解析</summary>

**正确答案：B**。run-2 是 $0.03750：9000 输入全部没命中缓存，1500 输出都按 big-4o 价格。

</details>

### 4. 先作答

为什么 Agent 评测要在沙箱里跑，每条用例前重置状态？

- A. 为了跑得更快
- B. Agent 会产生副作用（退款、发邮件），用例之间还会互相污染
- C. 沙箱里模型更聪明

<details><summary>答案与解析</summary>

**正确答案：B**。真实环境会被改坏；上一条用例退掉的订单会影响下一条用例的期望。

</details>

### 5. 先作答

# 今天代码里 q2 "改一下时间" 为什么判失败？

- A. 回复太短
- B. 信息不够却没追问，直接调用了 reschedule
- C. 没有调用 search_order

<details><summary>答案与解析</summary>

**正确答案：B**。clarify 类的判定是"回复是问句且没调工具"，Agent 瞎猜订单并执行，比做不到更危险。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Trace 和 Span 是什么关系？</summary>

Trace 是一次完整请求，用 trace_id 串起来；Span 是其中一个步骤，带父 span_id，组成一棵调用树，属性、事件、状态都挂在 span 上。

</details>

<details><summary>2. 跨服务和异步任务怎么接上同一条 Trace？</summary>

进程内靠 contextvars 自动传递；跨服务用 W3C traceparent 请求头 inject / extract；异步队列把 traceparent 放进任务消息，Worker 取出来作为父上下文。

</details>

<details><summary>3. Simple 和 Batch 两种 SpanProcessor 怎么选？</summary>

Simple 同步导出、顺序确定，用于测试；Batch 后台攒批发送，用于生产，短命进程退出前要 flush 或 shutdown。

</details>

<details><summary>4. Langfuse 和 OpenTelemetry 是什么关系？</summary>

新版 Langfuse SDK 建在 OTel 上，服务端提供 OTLP 端点；可以用 Langfuse SDK 埋点，也可以用纯 OTel 埋点只把导出器指向 Langfuse。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M37 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 37 周「可观测性与评测」，范围是：Trace、Span 与 OpenTelemetry；Langfuse 接入；Token 与成本看板；为什么 Agent 难评测；离线评测集与任务成功率。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day258](../Day258/README.md) ｜ [总目录](../INDEX.md) ｜ [Day260 →](../Day260/README.md)
