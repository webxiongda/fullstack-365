# Day 147 · 复盘日：LangGraph（下）（闭卷 + 模拟面试）

> 第 21 周 · LangGraph（下） ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-09（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 21 周：Checkpoint 持久化、interrupt 人工审批、子图、流式事件、时间旅行，能把 M21 的崩溃恢复链路讲清楚

**为什么值得学**：LangGraph 的状态管理是 Agent 平台岗面试最常被深挖的点；能说清"存了什么、什么会重跑、怎么不重复执行"，才扛得住连环追问

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 用一句话说清 Checkpoint 和幂等的分工？
2. 本周最容易错的 3 个点？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（约 2 小时）**，**先闭卷，再看笔记**：

1. **10 分钟**：白纸画出一个 run 从发起到完成的全过程：每步存 Checkpoint → 遇到危险工具 interrupt → 审批 → Command(resume) → 崩溃 → 重启续跑 → 幂等挡住重复执行。
2. **15 分钟**：做下面的周测，再到"复习"页把本周回忆卡过一遍。
3. **15 分钟**：对照第 141～146 天内容，找出白纸上漏掉的点和做错的题。
4. **30 分钟**：到"面试"页做一轮 **Agent 架构** 模拟面试（重点 Checkpoint 和 Human-in-the-loop），时间够再做一轮 **项目深挖**，让面试官追问 M21。
5. **10 分钟**：错题写进错题本，补完 M21 没做完的验收项。

#### 本周知识地图

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 141 Checkpoint | 每个 super-step 存一次；thread_id 串历史；invoke(None) 续跑；durability 三种模式；Saver 选型 | 以为恢复后什么都不重跑；thread_id 用 user_id；State 放连接对象 |
| 142 interrupt | interrupt 抛值暂停；Command(resume) 恢复；Command(goto, update) 分流；必须有 checkpointer | interrupt 前放副作用；except Exception 吞中断；接口不防重复审批 |
| 143 子图 | 共享 key 直接挂 / 不同状态在函数里转换；checkpointer 只给父图；interrupt 冒泡 | 共享 add 字段被重复合并；为拆而拆 |
| 144 流式 | updates / values / messages / custom；v2 格式；按节点名过滤 token；转 SSE | 把大对象和内部 prompt 推给前端；不处理断开 |
| 145 时间旅行 | get_state_history；回放 invoke(None, 旧 config)；分叉 update_state + as_node；历史只追加 | 忘了回放会重跑副作用；用 step 号定位快照 |
| 146 M21 | PostgresSaver；runs 状态表；审批 API 和待审批列表；run_id + tool_call_id 幂等 | 幂等键用随机 uuid；多 Worker 同时恢复同一个 run |

#### 本周最值得背下来的一句话

"Checkpoint 保证**已完成的节点不重跑**，幂等保证**没完成的节点重跑时不重复产生副作用**，两者合起来才是可靠的崩溃恢复。"

#### 怎么判断自己掌握了

- 能不看资料写出"编译带 checkpointer → 带 thread_id 调用 → interrupt → Command(resume)"的 10 行骨架代码。
- 能说出第 141 天和第 142 天代码里节点执行次数为什么是 2 和 4。
- 能画出回放和分叉之后的历史树，标出每张快照的 source。
- 周测 6 题对 5 题以上，错的题能说清为什么。

#### 模拟面试建议

去"面试"页选 **Agent 架构**。面试官喜欢从一个场景切入连环追问，例如"任务跑到一半 Worker 挂了 → 恢复后会不会重复发邮件 → 幂等键怎么设计 → 两个 Worker 同时恢复怎么办"。回答时每层先给结论，再说机制，最后主动说一个局限，比如"Checkpoint 是步级别的，节点内部的进度不会保存，所以长节点要拆小"。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 先作答

一个图 A → B → C，B 执行到一半进程崩溃。用同一个 thread_id 调 invoke(None) 恢复后，哪些节点会执行？

- A. A、B、C
- B. B、C
- C. 只有 C

<details><summary>答案与解析</summary>

**正确答案：B**。A 完成后已存 Checkpoint 不再重跑；B 没完成，从头重跑；然后 C。

</details>

### 2. 先作答

审批节点里 interrupt() 之前有一行"发送钉钉通知"，两个任务各审批一次（各暂停一次、恢复一次），共发了几条通知？

- A. 2
- B. 4
- C. 1

<details><summary>答案与解析</summary>

**正确答案：B**。每个任务暂停时进入一次、恢复时从头再进入一次，通知在 interrupt 前面，所以每个任务发两条，共 4 条。

</details>

### 3. 先作答

父图和子图共享 docs: Annotated[list, operator.add]，父图 docs=["a"]，子图追加 ["b"]，父图最终 docs 是？

- A. ['a', 'b']
- B. ['a', 'a', 'b']
- C. ['b']

<details><summary>答案与解析</summary>

**正确答案：B**。子图交回完整的 ["a", "b"]，父图再用 add 合并一次，a 重复。

</details>

### 4. 先作答

只想给前端推最终回答节点的 token，应该怎么做？

- A. stream_mode="values"，取 answer 字段
- B. stream_mode="messages"，按元数据 langgraph_node 过滤
- C. stream_mode="updates"，取最后一条

<details><summary>答案与解析</summary>

**正确答案：B**。messages 模式逐 token 输出，元数据里的 langgraph_node 标明来源节点。

</details>

### 5. 先作答

想修正模型在第 3 步生成的错误参数后重跑，正确做法是？

- A. 删掉第 3 步之后的所有 Checkpoint 再 invoke
- B. update_state(第 3 步后快照的 config, {参数: 正确值}) 再 invoke(None, 新 config)
- C. 直接改数据库里的 Checkpoint 二进制

<details><summary>答案与解析</summary>

**正确答案：B**。分叉：update_state 生成新快照并返回新 config，从它继续；原历史保留。

</details>

### 6. 先作答

M21 里工具幂等键最合适的是？

- A. uuid4()
- B. run_id + tool_call_id
- C. 当前时间戳

<details><summary>答案与解析</summary>

**正确答案：B**。幂等键必须在节点重跑时保持不变，run_id + tool_call_id 对同一次工具调用是确定的。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 用一句话说清 Checkpoint 和幂等的分工？</summary>

Checkpoint 保证已完成的节点不重跑；幂等保证没完成的节点重跑时不会重复产生副作用，两者结合才是可靠的崩溃恢复。

</details>

<details><summary>2. 本周最容易错的 3 个点？</summary>

interrupt 前放副作用会执行两次；共享 reducer 字段的子图会重复合并；回放会重新执行工具。（写出你自己的版本）

</details>

## 动手任务

在 `yoke-agent/docs/review/week21.md` 写周复盘：① 画出 M21 的"发起 → 审批 → 崩溃 → 恢复 → 完成"时序图（可用 Mermaid）；② 周测和模拟面试里答错的题，每题写"错在哪 + 正确说法"；③ M21 验收标准完成情况，没完成的写原因和补做时间；④ 用 3 句话写"LangGraph 帮我省了什么、带来了什么约束"；⑤ 下周目标（Agent Memory）。push 到 GitHub。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位 AI Agent 平台研发岗的面试官，现在对我做"LangGraph 状态管理与可恢复执行"方向的模拟面试，时长 20 分钟。范围：Checkpoint 存储内容与落盘时机、崩溃恢复时哪些节点重跑、interrupt 与 Command(resume) 的审批流程、子图的状态传递、流式事件设计、时间旅行的回放与分叉，以及我做的 M21 项目（可暂停、可恢复的 Agent）。规则：一次只问一个问题，根据我的回答连环追问 2～3 层；我答完不要立刻给标准答案，最后统一打分（满分 10 分），列出我答得最差的 3 个点和改进方向。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day146](../Day146/README.md) ｜ [总目录](../INDEX.md) ｜ [Day148 →](../Day148/README.md)
