# Day 175 · 复盘日：Agent SDK 与生态（闭卷 + 模拟面试）

> 第 25 周 · Agent SDK 与生态 ｜ 阶段 P3 · Agent 核心
> 日期：2027-06-06（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 25 周：OpenAI Agents SDK、Claude Agent SDK 与 Skills、框架选型、A2A、Coding Agent 主循环，以及 M25 的选型文档

**为什么值得学**："用过哪些框架、为什么这么选、Agent 之间怎么协作"是 Agent 平台岗的必考组合；下周开始面试串讲，这周的生态知识要先能脱稿讲出来

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 本周的一条主线怎么讲？
2. 本周最容易错的 3 个点？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（约 2 小时）**，**先闭卷，再看笔记**：

1. **10 分钟**：白纸画一张"生态地图"：OpenAI Agents SDK、Claude Agent SDK、LangGraph、自研 Runtime、MCP、A2A、Skills 各自在哪一层、解决什么问题。
2. **15 分钟**：做下面的周测，再到"复习"页把本周回忆卡过一遍。
3. **15 分钟**：对照第 169～174 天内容，找出白纸上漏掉的点和做错的题。
4. **30 分钟**：到"面试"页做一轮 **Agent 架构** 模拟面试（重点框架选型与生态），时间够再做一轮 **项目深挖**，让面试官追问 M25 的 ADR。
5. **10 分钟**：错题写进错题本，补完 M25 没做完的验收项。

#### 本周知识地图

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 169 OpenAI Agents SDK | Agent + Runner 循环；Handoff 是 transfer_to_xxx 工具；护栏并行 / 阻塞；实现 Model 接口做假模型；max_turns 默认 10 | 以为它有持久化；忘了 last_agent |
| 170 Claude Agent SDK 与 Skills | 开放 Claude Code 的循环和工具；Skills 三层加载；description 决定命中；Skill / MCP / Subagent 的区别 | description 写太宽；把第三方 Skill 当无害文档 |
| 171 框架选型 | 四个问题；判断表；外层自研 + 内层 LangGraph；Engine 接口防锁定 | 只比 Hello World 行数；以为 InMemorySaver 能持久化 |
| 172 A2A | Agent Card；message/send；Task 状态；Artifact；和 MCP 的区别 | 把 A2A 当成"远程工具调用" |
| 173 Coding Agent 主循环 | 六步骨架；显式 submit；输出截断；str_replace 唯一性；验证后提交 | 没调工具就当完成；输出整段回填 |
| 174 M25 | 同任务同模型对照；加权打分；敏感性检查；ADR 结构 | 对比不公平；不写实验局限 |

#### 一张表分清本周的名词

| 东西 | 它是什么 | 一句话 |
| --- | --- | --- |
| OpenAI Agents SDK | 编排库 | 薄循环，转交和护栏好用 |
| Claude Agent SDK | 开放出来的 Coding Agent | 工具、权限、Hook 现成 |
| LangGraph | 图编排 + 持久化 | 审批、恢复、分支循环 |
| MCP | 协议 | Agent 用工具 |
| A2A | 协议 | Agent 委托 Agent |
| Skills | 上下文管理方式 | 按需加载的说明书 |

#### 怎么判断自己掌握了

- 能脱稿说出 Agents SDK 的 Runner 循环四步，并指出它和你的 Agent Loop 的对应关系。
- 能用 30 秒讲清 MCP 和 A2A 的区别，各举一个 YokeAgent 里的例子。
- 面试官问"为什么用 LangGraph"，能用 M25 的数据回答，并主动说出实验局限。
- 周测 6 题对 5 题以上。

#### 模拟面试建议

去"面试"页选 **Agent 架构**。常见追问链："用过哪些 Agent 框架 → 各自的优缺点 → 你们为什么选这个 → 有数据吗 → 框架大改版怎么办 → Agent 之间怎么协作"。回答先给结论，再给 M25 的数据，最后主动说局限。下周是面试串讲，今天顺手把前 25 周你觉得最没把握的 3 个主题记下来，下周重点补。

**面试这样答：**被问"用过哪些 Agent 框架"时：我用过 OpenAI Agents SDK、LangGraph，也自己写过 Runtime。Agents SDK 上手最快，Handoff 和护栏好用，但没有持久化；LangGraph 的 Checkpoint 和 interrupt 适合要审批、要断点恢复的长任务。我用同一组 10 个任务做过对比，最后执行层选 LangGraph，平台层自研，中间用自己的接口隔离；工具走 MCP，跨团队的 Agent 协作看 A2A。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 先作答

OpenAI Agents SDK 里，Handoff 对模型来说是什么？

- A. 一条系统提示词
- B. 一个名为 transfer_to_xxx 的工具
- C. 一个新的 Runner
- D. 一次 HTTP 请求

<details><summary>答案与解析</summary>

**正确答案：B**。SDK 自动生成转交工具，模型调用它，Runner 切换当前 Agent。

</details>

### 2. 先作答

Skills 启动时加载什么？

- A. 所有 SKILL.md 全文
- B. 所有脚本源码
- C. 每个 Skill 的 name 和 description
- D. 什么都不加载

<details><summary>答案与解析</summary>

**正确答案：C**。第一层只加载元数据；命中后才读正文，正文提到的资源再按需读。

</details>

### 3. 先作答

"任务要人工审批，审批可能隔天才点"，选型时最先排除什么？

- A. 没有持久化执行能力的方案
- B. LangGraph + SQLite checkpointer
- C. 自研 + 状态落库
- D. 任何框架都可以

<details><summary>答案与解析</summary>

**正确答案：A**。跨越"等人"就需要持久化，状态只在内存里的方案直接排除。

</details>

### 4. 先作答

A2A 里远程 Agent 回复 Task 状态 input-required，调用方应该？

- A. 当作失败重试
- B. 补充信息后再发消息
- C. 直接调用 tasks/cancel
- D. 换一个 Agent

<details><summary>答案与解析</summary>

**正确答案：B**。对方缺信息，等调用方补充，同一个 Task 可以多轮。

</details>

### 5. 先作答

Coding Agent 的 run 工具输出 5000 行测试日志，回填时应该？

- A. 全部回填
- B. 截断并标注原始长度
- C. 不回填
- D. 让模型重新跑一次

<details><summary>答案与解析</summary>

**正确答案：B**。截断防止撑爆上下文，标注截断让模型知道可以再查。

</details>

### 6. 先作答

M25 对比实验里，哪项不应该算进"代码行数"？

- A. 编排代码
- B. 共用的工具实现
- C. 审批逻辑
- D. 恢复逻辑

<details><summary>答案与解析</summary>

**正确答案：B**。工具是三方共用的，算进去会掩盖编排方式本身的差异。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 本周的一条主线怎么讲？</summary>

框架层：Agents SDK 快、LangGraph 能持久化和审批、自研可控；协议层：MCP 用工具、A2A 委托 Agent；上下文层：Skills 按需加载；选型靠同任务对照实验和 ADR。

</details>

<details><summary>2. 本周最容易错的 3 个点？</summary>

以为 Agents SDK 有持久化；把 A2A 当远程工具调用；对比实验条件不一致。（写出你自己的版本）

</details>

## 动手任务

在 `yoke-agent/docs/review/week25.md` 写周复盘：① 画出（或文字描述）本周的生态地图；② 用自己的话写 MCP / A2A / Skills / Subagent 的区别；③ 周测和模拟面试答错的题，每题写"错在哪 + 正确说法"；④ M25 验收标准完成情况，ADR 里的实验局限；⑤ 前 25 周最没把握的 3 个主题，作为下周面试串讲的重点。push 到 GitHub。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位 AI Agent 平台研发岗的面试官，现在对我做"Agent 框架与生态"方向的模拟面试，时长 20 分钟。范围：OpenAI Agents SDK（Runner 循环、Handoff、Guardrail、Model 接口）、Claude Agent SDK 与 Skills 渐进式加载、LangGraph 与自研 Runtime 的选型、A2A 与 MCP 的区别、开源 Coding Agent 主循环，以及我做的 M25（三种实现对比 + ADR）。规则：一次只问一个问题，根据我的回答连环追问 2～3 层；我答完不要立刻给标准答案，最后统一打分（满分 10 分），列出我答得最差的 3 个点和改进方向。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day174](../Day174/README.md) ｜ [总目录](../INDEX.md) ｜ [Day176 →](../Day176/README.md)
