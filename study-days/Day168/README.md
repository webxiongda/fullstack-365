# Day 168 · 复盘日：LangGraph 可控工作流（闭卷 + 模拟面试）

> 第 24 周 · LangGraph 可控工作流 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-06（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 24 周「LangGraph 可控工作流」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. 为什么用状态图，而不是手写 while 循环？
2. LangGraph 是怎么执行的？
3. 什么时候不该用 LangGraph？
4. LangGraph 节点怎么更新状态？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 24 周「LangGraph 可控工作流」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. 为什么需要状态图
2. StateGraph：State、Node 与 Edge
3. 条件边、循环与 Reducer
4. 工具调用节点与子图
5. 和手写状态机怎么选

#### 闭卷三问（先作答，再看回忆卡）

1. 为什么用状态图，而不是手写 while 循环？
2. LangGraph 是怎么执行的？
3. 什么时候不该用 LangGraph？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「Java Agent 工程化」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「LangGraph 可控工作流」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码
print(app.invoke({"amount": 300, "tries": 0, "trace": []})["trace"])
```

- A. ['classify', 'refund']
- B. ['classify', 'refund', 'refund']
- C. ['classify', 'review', 'refund', 'refund']

<details><summary>答案与解析</summary>

**正确答案：B**。300 不超过 1000，跳过 review；refund 第一次后 tries=1 小于 2，再执行一次，tries=2 后结束。

</details>

### 2. 看代码，猜输出

```python
def bad_node(s):
    s["answer"] = "我是原地改的"
    return {"steps": 1}
# 初始 answer 是 "原值"，结束后 answer 是？
```

- A. 我是原地改的
- B. 原值
- C. KeyError

<details><summary>答案与解析</summary>

**正确答案：B**。只有 return 的字段会写回状态，原地修改被丢弃，输出是 {..., "answer": "原值", "steps": 1}。

</details>

### 3. 先作答

recursion_limit 统计的是什么？

- A. 条件边被调用的次数
- B. 超级步（每一轮执行）的数量
- C. 模型调用次数

<details><summary>答案与解析</summary>

**正确答案：B**。每个超级步算一次，超过上限抛 GraphRecursionError。

</details>

### 4. 先作答

模型一次返回 3 个 tool_calls，ToolNode 返回的 ToolMessage 顺序是？

- A. 按完成先后
- B. 和 tool_calls 的顺序一致
- C. 随机

<details><summary>答案与解析</summary>

**正确答案：B**。ToolNode 并发执行但按调用顺序收集结果，每条用 tool_call_id 对应。

</details>

### 5. 看代码，猜输出

```python
# 今天代码，父图 docs 初始为 ["old"]，检索子图追加 2 篇
app.invoke({"question": "q", "docs": ["old"], "answer": ""})["docs"]
```

- A. ['old', 'doc:q#1', 'doc:q#2']
- B. ['old', 'old', 'doc:q#1', 'doc:q#2']
- C. ['doc:q#1', 'doc:q#2']

<details><summary>答案与解析</summary>

**正确答案：B**。子图把自己的完整 docs（含 old）交回父图，父图的 operator.add 再合并一次，old 出现两次。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么用状态图，而不是手写 while 循环？</summary>

分支、重试、审批、暂停恢复、并行多了以后，手写控制流散在 if 和标志位里；状态图把节点和边分开，状态集中，框架负责调度、流式输出和 checkpoint。

</details>

<details><summary>2. LangGraph 是怎么执行的？</summary>

按超级步推进：一步内运行所有被触发的节点，结束时把它们的更新合并进 State，再按边决定下一步触发谁。

</details>

<details><summary>3. 什么时候不该用 LangGraph？</summary>

一次调用加固定后处理、线性几步、不需要暂停恢复时，普通函数更简单。

</details>

<details><summary>4. LangGraph 节点怎么更新状态？</summary>

读整份状态，返回只包含要改字段的 dict；没有 reducer 的字段直接覆盖，原地修改不会生效。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M24 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 24 周「LangGraph 可控工作流」，范围是：为什么需要状态图；StateGraph：State、Node 与 Edge；条件边、循环与 Reducer；工具调用节点与子图；和手写状态机怎么选。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day167](../Day167/README.md) ｜ [总目录](../INDEX.md) ｜ [Day169 →](../Day169/README.md)
