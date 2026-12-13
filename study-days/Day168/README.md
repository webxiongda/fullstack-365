# Day 168 · 复盘日：Multi-Agent 模式（闭卷 + 模拟面试）

> 第 24 周 · Multi-Agent 模式 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-30（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 24 周：Supervisor、Handoff 与路由、Planner / Executor / Reviewer、共享状态、成本与稳定性取舍，以及 M24 的对比实验

**为什么值得学**："你为什么用多 Agent、它们怎么协作、怎么证明值得"是 Agent 架构面试的必考链；能拿 M24 的数据回答，比背概念有说服力得多

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 本周的一条主线怎么讲？
2. 本周最容易错的 3 个点？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（约 2 小时）**，**先闭卷，再看笔记**：

1. **10 分钟**：白纸画出 M24 的图：supervisor 和三个子 Agent、Command 的去向、共享状态的 4 个字段和各自的 reducer。
2. **15 分钟**：做下面的周测，再到"复习"页把本周回忆卡过一遍。
3. **15 分钟**：对照第 162～167 天内容，找出白纸上漏掉的点和做错的题。
4. **30 分钟**：到"面试"页做一轮 **Agent 架构** 模拟面试（重点多 Agent），时间够再做一轮 **系统设计**，题目用"设计一个多 Agent 任务调度系统"。
5. **10 分钟**：错题写进错题本，补完 M24 没做完的验收项，特别是对比实验的表。

#### 本周知识地图

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 162 Supervisor | 主管调度、子 Agent 交回；Command(goto, update)；调度上限；主管只看摘要 | 不设上限；把子 Agent 完整对话给主管 |
| 163 Handoff 与路由 | 路由 / Handoff / 当工具三者区别；transfer_to_xxx；上下文过滤；交接权限；防踢皮球 | 把 Handoff 和当工具混为一谈；全部历史原样传递 |
| 164 Planner / Executor / Reviewer | Send 并行；reducer 合并；检查清单；定向返工；Reviewer 和 Evaluator 的区别 | Reviewer 共享 Executor 上下文；打回时全部重做 |
| 165 通信与共享状态 | 三种通信方式；InvalidUpdateError；命名空间；只共享结论；乐观锁 | 以为并行写会自动覆盖；跨进程共享不做并发控制 |
| 166 成本与稳定性 | 成功率连乘；token 的重复开销与上下文隔离；期望收益；预算熔断和降级 | 不做对比就说多 Agent 更好；只记子 Agent 不记主管 |
| 167 M24 | 三个子 Agent + 主管；按 Agent 记 token；单 Agent 基线对比 | 两边工具或模型不一致导致对比不公平 |

#### 四种多 Agent 结构对比

| 结构 | 谁决定下一步 | 适合 |
| --- | --- | --- |
| Supervisor | 主管 | 需要集中控制、好观测的任务 |
| Handoff | 当前 Agent 自己 | 客服、助手，对话要在专员之间流转 |
| Planner / Executor / Reviewer | 计划 + 审核清单 | 可拆分、能并行、要质量把关的任务（研发） |
| 子 Agent 当工具 | 主 Agent | 只需要"借用"一下专业能力，控制权不变 |

#### 怎么判断自己掌握了

- 能不看资料写出 Supervisor 节点返回 `Command` 的那几行，以及 Send 扇出的条件边函数。
- 能当场解释为什么两个并行节点写同一个普通字段会报 `InvalidUpdateError`，以及怎么改。
- 能用 M24 的数据回答"多 Agent 值不值"，并说出一个不适合用多 Agent 的场景。
- 周测 6 题对 5 题以上。

#### 模拟面试建议

去"面试"页选 **Agent 架构**，常见追问链："为什么用多 Agent → 怎么分工 → 子 Agent 之间怎么传数据 → 并发写冲突怎么办 → 成本多了多少 → 怎么证明值得"。回答时先给结论，再给 M24 的具体做法和数据，最后主动说局限，比如"对比实验只有 10 个任务，结论只说明方向，上线前会扩大评测集"。第 25 周会学 OpenAI Agents SDK，今天可以先想想它的 handoffs 和你手写的版本有什么不同。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 先作答

Supervisor 节点返回 Command(goto="coder", update={...})，它和条件边最大的区别？

- A. Command 只能更新状态
- B. 节点自己决定去哪并同时更新状态，不需要另写条件边函数
- C. Command 只能用在子图里

<details><summary>答案与解析</summary>

**正确答案：B**。条件边是外部函数决定去向，Command 是节点自己返回 goto 和 update。

</details>

### 2. 先作答

客服场景：前台 Agent 判断用户要退款，之后由退款 Agent 直接和用户对话。这是？

- A. 路由
- B. Handoff
- C. 子 Agent 当工具

<details><summary>答案与解析</summary>

**正确答案：B**。对话控制权转移给退款 Agent，由它直接回复用户，就是 Handoff。

</details>

### 3. 先作答

Planner 用 Send 派出 3 个 Executor，Reviewer 打回 1 个。第 2 轮应该执行几个 Executor？

- A. 3 个
- B. 1 个
- C. 0 个

<details><summary>答案与解析</summary>

**正确答案：B**。定向返工：只重做没通过的子任务，已通过的不动。

</details>

### 4. 先作答

两个并行节点同一步都写 State 里的 summary: str，LangGraph 1.3.2 会？

- A. 保留后写的
- B. 把两个值拼起来
- C. 抛 InvalidUpdateError

<details><summary>答案与解析</summary>

**正确答案：C**。没有 reducer 的 key 每一步只能接收一个值，要用 Annotated 配 reducer 或者分命名空间。

</details>

### 5. 先作答

串行 5 个环节，每个成功率 95%，不重试时整体成功率约？

- A. 95%
- B. 77%
- C. 50%

<details><summary>答案与解析</summary>

**正确答案：B**。0.95 的 5 次方 ≈ 0.774。

</details>

### 6. 先作答

面试官问"你的多 Agent 比单 Agent 好吗"，最好的回答方式？

- A. 多 Agent 分工更细，肯定更好
- B. 用同一个评测集比较两者的成功率和平均 token，说明在哪类任务上值得、哪类不值得
- C. 业界都在用多 Agent

<details><summary>答案与解析</summary>

**正确答案：B**。M24 的面试讲法：多 Agent 不一定更好，成本更高时要有成功率提升来证明。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 本周的一条主线怎么讲？</summary>

选结构（Supervisor / Handoff / Planner-Executor-Reviewer / 当工具）→ 设计共享状态（reducer、命名空间、只共享结论）→ 加保护（调度上限、交接上限、预算熔断）→ 用对比实验证明值得。

</details>

<details><summary>2. 本周最容易错的 3 个点？</summary>

主管或子 Agent 不设上限；并行写同一个无 reducer 的 key；没有对比实验就说多 Agent 更好。（写出你自己的版本）

</details>

## 动手任务

在 `yoke-agent/docs/review/week24.md` 写周复盘：① 画出（或文字描述）M24 的图和共享状态设计；② 用一张表对比 Supervisor / Handoff / Planner-Executor-Reviewer / 子 Agent 当工具；③ 周测和模拟面试答错的题，每题写"错在哪 + 正确说法"；④ M24 对比实验的结论，以及实验还有哪些不公平或样本不足的地方；⑤ 下周目标（Agent SDK 与生态）。push 到 GitHub。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位 AI Agent 平台研发岗的面试官，现在对我做"Multi-Agent 架构"方向的模拟面试，时长 20 分钟。范围：Supervisor 模式与 LangGraph Command、Handoff 与路由的区别、Planner / Executor / Reviewer 与 Send 并行、多 Agent 共享状态与并发写冲突、多 Agent 的成本与稳定性取舍，以及我做的 M24（Supervisor + 三个子 Agent + 单 Agent 对比实验）。规则：一次只问一个问题，根据我的回答连环追问 2～3 层；我答完不要立刻给标准答案，最后统一打分（满分 10 分），列出我答得最差的 3 个点和改进方向。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day167](../Day167/README.md) ｜ [总目录](../INDEX.md) ｜ [Day169 →](../Day169/README.md)
