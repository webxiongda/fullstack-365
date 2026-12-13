# Day 140 · 复盘日：LangGraph（上）（闭卷 + 模拟面试）

> 第 20 周 · LangGraph（上） ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-02（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 20 周 LangGraph（上）：能讲清为什么用状态图，写出 StateGraph 的状态、节点、条件边、循环、reducer 和工具调用节点，说清 M20 的设计与取舍

**为什么值得学**：LangGraph 是武汉 Agent 岗位 JD 里最常出现的框架之一，面试官会从"为什么用"问到"reducer 怎么合并""怎么防死循环"；本周内容也是下周 Checkpoint 和人工审批的地基

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 用 30 秒讲清 LangGraph 的核心概念
2. 本周最容易错的 3 个点？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（约 2 小时）**，**全程先闭卷**：

1. **15 分钟**：白纸默写 M20 的图：节点、固定边、条件边（标出三个去向的条件）、RunState 的字段，并标出哪些字段有 reducer。
2. **15 分钟**：做下面的周测，再到"复习"页过本周回忆卡。
3. **15 分钟**：对照知识地图，每天用一句话说出核心点，说不出来的标红。
4. **40 分钟**：到"面试"页选 **Agent 架构** 做一轮（重点：手写 Runtime 和 LangGraph 的取舍、防死循环），再选 **项目深挖** 讲 M19 + M20。
5. **20 分钟**：写周复盘文档，补完 M20 没做完的验收项。

#### 第 20 周知识地图

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 134 为什么用状态图 | 手写循环的痛点（分支、恢复、观测、并行）；节点和边分开；超级步；什么时候不用 | 为了用框架而用框架；说不出 LangGraph 带来的约束 |
| 135 StateGraph | State / Node / Edge / START / END / compile；节点返回部分更新；invoke 和 stream；输入输出 Schema | 原地修改状态；拼错字段名被静默忽略；State 里放不可序列化对象 |
| 136 条件边与循环 | 路由函数只读、返回标签；path_map；循环；三层防死循环；recursion_limit 统计超级步；Command | 以为默认 recursion_limit 是 25（1.3.2 是 10007）；在路由函数里改状态 |
| 137 Reducer | 默认覆盖且同步只能写一次；operator.add；add_messages 追加 / 替换 / 删除；自定义纯函数；fan-out / fan-in；Overwrite | 并行写普通字段报 InvalidUpdateError；返回空列表想清空累积字段 |
| 138 工具调用节点 | model → tools_condition → ToolNode → model；tool_calls 和 ToolMessage 对应；并行调用按顺序返回；handle_tool_errors | 以为 ToolNode 默认兜住所有异常；权限检查散落在各个工具里 |
| 139 M20 | plan / act / observe + 条件边；行为测试先行；对比文档 | 测试绑定内部实现；trace 没加 reducer |

#### 手写 Runtime 和 LangGraph 对照

| 手写（第 17～18 周） | LangGraph（第 20 周） |
| --- | --- |
| while 循环 + if | 节点 + 条件边 |
| 局部变量和 Run 对象 | RunState + reducer |
| max_steps 判断 | 状态计数 + stop 节点 + recursion_limit |
| 手动拼接 tool 消息 | ToolNode / 自定义工具节点 + add_messages |
| 手动 yield 事件 | stream_mode="updates" |
| 暂停恢复要自己设计 | 下周：checkpointer + interrupt |

#### 模拟面试建议

第一轮选 **Agent 架构**，准备两段 1 分钟回答："为什么先手写再换 LangGraph"和"LangGraph 怎么防止 Agent 死循环"。第二轮选 **项目深挖**，把 M19（MCP）和 M20（LangGraph）串起来讲：Runtime 用状态图编排，工具层同时支持本地工具和 MCP 工具，权限检查集中在自定义工具节点。下周学 Checkpoint 前，把"State 里哪些字段不能序列化"想清楚。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 先作答

下面哪种情况最能体现状态图相比手写循环的优势？

- A. 调一次模型翻译文章
- B. 有人工审批、需要暂停后第二天继续、前端要实时看到进度的 Agent
- C. 读一个配置文件

<details><summary>答案与解析</summary>

**正确答案：B**。分支、暂停恢复和逐步观测正是手写循环最难维护、状态图最擅长的地方。

</details>

### 2. 看代码，猜输出

```python
def node(s):
    s["status"] = "done"
    return {}
# 运行后 status 是？
```

- A. done
- B. 保持原值
- C. KeyError

<details><summary>答案与解析</summary>

**正确答案：B**。只有 return 的字段会写回状态，原地修改不生效。

</details>

### 3. 先作答

在 langgraph 1.3.2 里，生产环境的 recursion_limit 应该？

- A. 不设，默认 25 足够
- B. 显式设置，因为默认值 10007 基本等于没有保护
- C. 设成 1

<details><summary>答案与解析</summary>

**正确答案：B**。默认值很大，路由写错时会跑很久、烧很多 token；按正常最大步数估算并显式设置。

</details>

### 4. 先作答

两个并行检索节点都写 hits 字段，hits 没有 reducer，结果是？

- A. 后完成的覆盖先完成的
- B. InvalidUpdateError
- C. 自动拼接

<details><summary>答案与解析</summary>

**正确答案：B**。默认通道同一个超级步只能接收一个值，并行写入要声明 reducer。

</details>

### 5. 先作答

add_messages 收到一条 id 已存在的 AIMessage，会？

- A. 追加到末尾
- B. 替换原来那条
- C. 报错

<details><summary>答案与解析</summary>

**正确答案：B**。同 id 替换、新 id 追加、RemoveMessage 删除。

</details>

### 6. 先作答

ToolNode 默认遇到工具执行时抛出的业务异常，会？

- A. 转成 status=error 的 ToolMessage
- B. 重新抛出，图中断
- C. 重试 3 次

<details><summary>答案与解析</summary>

**正确答案：B**。默认只处理参数不合法；预期内的业务异常要配 handle_tool_errors。

</details>

### 7. 先作答

M20 的 observe 之后，计划已经全部执行完，路由去哪？

- A. act
- B. finish
- C. stop

<details><summary>答案与解析</summary>

**正确答案：B**。cursor 达到计划长度先判断完成；只有没做完且超过步数才去 stop。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 用 30 秒讲清 LangGraph 的核心概念</summary>

State 是共享状态，节点读状态返回部分更新，边和条件边决定下一步，按超级步执行；reducer 决定同一字段多次写入怎么合并；工具循环是 model → tools_condition → ToolNode → model。

</details>

<details><summary>2. 本周最容易错的 3 个点？</summary>

原地修改状态不生效；1.3.2 的 recursion_limit 默认 10007 要显式设置；ToolNode 默认不兜业务异常。（写出你自己的版本）

</details>

## 动手任务

在 `yoke-agent/docs/review/week20.md` 写周复盘并 push：① 本周周测和模拟面试的错题（错在哪 + 正确说法）；② 用 Mermaid 画出 M20 的图（可以直接用 `get_graph().draw_mermaid()` 的输出）；③ 列出 RunState 每个字段：类型、是否有 reducer、能否序列化；④ M20 验收完成情况和对比文档链接；⑤ 写下你对"下周加 checkpoint 后，进程崩溃能从哪里恢复"的猜想，下周验证。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位武汉 AI Agent 平台团队的面试官，现在对我做 20 分钟的 LangGraph 专题模拟面试。背景：我先手写了 Agent Runtime，再用 LangGraph 1.3.2 重写（plan、act、observe 节点，条件边控制循环，trace 用 reducer，原有测试全部通过），工具层接了 MCP。请从"为什么要用 LangGraph"开始，逐步深入到节点状态更新规则、条件边与防死循环、reducer 与并行合并、工具节点的错误处理、换框架的代价，每个话题追问 2～3 层。一次只问一个问题，不要替我回答，最后按"原理理解 / 工程细节 / 取舍表达"三项各打 10 分并给出改进建议。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day139](../Day139/README.md) ｜ [总目录](../INDEX.md) ｜ [Day141 →](../Day141/README.md)
