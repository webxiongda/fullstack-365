# Day 331 · Agent 框架版本变化

> 第 48 周 · 前沿跟进 ｜ 阶段 P6 · 投递与面试
> 日期：2027-11-09（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握 Agent 框架（LangGraph、OpenAI Agents SDK、MCP SDK 等）升级的固定流程：读 Changelog 做影响面分析、看懂 semver 和弃用警告、用锁文件和适配层控制风险，用测试和评测集验证后再合并

**为什么值得学**：Agent 生态的框架更新很快，大版本之间常有破坏性变更；面试官问"框架升级把你们搞挂过吗""为什么要包一层"，考的是你能不能让平台不被上游牵着走

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 框架升级的标准流程？
2. 平时怎么降低升级风险？
3. 为什么 Agent 框架升级必须跑评测集？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| semver 语义化版本 | 主版本.次版本.修订号：主版本变 = 可能不兼容，次版本 = 新增功能，修订号 = 修 bug |
| 0.x 版本 | 主版本为 0 时，按惯例次版本变化也可能不兼容，要按大版本对待 |
| 弃用（deprecated） | 还能用但会发警告，未来某个版本会删掉 |
| 锁文件 | uv.lock 记录每个依赖的精确版本，保证每台机器装得一样，相当于 pnpm-lock.yaml |
| 适配层 | 自己的代码只调用自己定义的接口，框架调用集中在一个模块里，换框架或升级只改这一处 |
| 影响面分析 | 从 Changelog 里筛出和"我们用到的 API"有关的条目，判断要改多少 |

**结论**：框架升级不是"改个版本号看能不能跑"，而是 **读 Changelog → 影响面分析 → 开分支改 → 单测 + Agent 评测 + 轨迹对比 → 灰度 → 合并**。平时用**锁文件固定版本、适配层隔离框架、把弃用警告当错误**，升级就不会是一场事故。本课不列具体框架的版本变化，**截至 2026-12，请以各项目官方 Changelog 和迁移指南为准**；本课程代码固定的版本（如 `langgraph==1.3.2`、`openai-agents==0.27.0`、`mcp==2.3.0`）是 2026-12-12 解析的。

#### 1. 去哪看变化

| 来源 | 看什么 |
| --- | --- |
| GitHub Releases / CHANGELOG.md | 每个版本的新增、变更、修复、移除 |
| 官方迁移指南（Migration Guide） | 大版本升级时逐条对照，常附代码对比 |
| 弃用警告 | 本地跑测试时出现的 DeprecationWarning，会告诉你哪个版本删除 |
| 协议规范的修订记录 | MCP 这类协议按日期标识修订版本，客户端和服务端初始化时协商版本，要看新修订对传输和鉴权的要求 |
| Issue 里的 breaking 标签 | 别人升级踩的坑 |

#### 2. 影响面分析（今天的代码）

用虚构框架 agentkit 演示：先 `grep` 自己的代码得到用到的 API 列表，再只看**当前版本到目标版本之间**的 Changelog 条目，按风险排序：

| 标记 | 类型 | 处理 |
| --- | --- | --- |
| 🔴 必须改 | removed | 不改就跑不起来，先改 |
| 🟠 要验证 | changed | 行为变了，代码能跑但结果可能不同，靠测试和评测发现 |
| 🟡 尽早迁移 | deprecated | 这次顺手改掉，不要攒到下个大版本 |
| 🟢 收益 | fixed / added | 升级的理由，写进 PR 描述 |

最危险的是 **changed**：比如"工具参数 schema 默认开启 strict"，代码不报错，但某些工具调用可能开始被拒绝，只有 Agent 评测集能发现。

#### 3. 平时的防护

```
# pyproject.toml：直接依赖写兼容范围，锁文件锁死精确版本
dependencies = ["langgraph>=1.3,<2", "openai-agents>=0.27,<0.28"]   # 0.x 按次版本锁
# 测试时把弃用警告当错误，第一时间发现
uv run pytest -W error::DeprecationWarning
# 适配层：业务代码只认自己的接口
class AgentRuntime(Protocol):
    async def run(self, task: Task) -> RunResult: ...
    async def resume(self, run_id: str, human_input: dict) -> RunResult: ...
# runtime/langgraph_impl.py 里才 import langgraph
```

- **依赖更新机器人**（Dependabot / Renovate 一类）每周提 PR，CI 跑全套测试，小步升级比一年攒一次容易。
- **契约测试**：针对适配层写测试（run、resume、interrupt、流式事件），换实现也要全过。
- **轨迹对比**：同一批评测用例，升级前后工具调用序列是否一致，不一致的逐个看原因。

#### 4. 跟前端对照

这套和前端升级 React / Vite 大版本几乎一样：看 CHANGELOG 和迁移指南、跑 codemod、锁 pnpm-lock、组件库外面包一层业务组件。区别是 Agent 框架的"行为变化"不一定报错，**必须有评测集**，就像前端必须有视觉回归测试才能发现样式悄悄变了。

**面试这样答：**（题目：Agent 框架升级你们怎么做？）平时三件事：锁文件固定精确版本，0.x 的框架按次版本锁；测试里把弃用警告当错误；业务代码只依赖我们自己的 Runtime 接口，框架调用集中在适配层。升级时先读 Changelog 和迁移指南，只看当前到目标版本之间、和我们用到的 API 有关的条目，删除的先改，行为变更靠单测、契约测试和 Agent 评测集加轨迹对比发现，过了再灰度合并。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day331_changelog_impact.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 331        # 打开这一天
node study-days/day.js 331 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day331_changelog_impact.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 21 | `def ver()` |
| 25 | `def in_range()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 框架升级前先做"影响面分析"：只看和我们用到的 API 有关的变更
# agentkit 是虚构的框架名，changelog 也是示例数据，真实升级请读官方 changelog
import re
```

#### 第 2 段 · 原文件第 5～6 行

```python
USED_APIS = {"Agent.run", "Runner.stream", "tool", "Checkpointer.put", "Handoff"}  # 来自 grep 自己的代码
CURRENT, TARGET = "1.4.2", "2.1.0"
```

#### 第 3 段 · 原文件第 8～18 行

```python
CHANGELOG = [  # (版本, 类型, API, 说明)
    ("1.5.0", "added", "Agent.run_async", "新增异步入口"),
    ("1.5.0", "deprecated", "Runner.stream", "改用 Runner.stream_events，2.0 移除"),
    ("1.6.1", "fixed", "Checkpointer.put", "修复并发写丢失"),
    ("2.0.0", "removed", "Runner.stream", "已移除"),
    ("2.0.0", "changed", "tool", "参数 schema 默认开启 strict"),
    ("2.0.0", "changed", "Memory.search", "返回值改成对象"),
    ("2.1.0", "added", "Handoff.filter", "交接时可过滤历史消息"),
    ("2.2.0", "removed", "Handoff", "不在本次升级范围"),
]
RISK = {"removed": 3, "changed": 2, "deprecated": 1, "fixed": 0, "added": 0}
```

#### 第 4 段 · 原文件第 21～22 行

```python
def ver(v: str) -> tuple[int, ...]:
    return tuple(int(x) for x in re.findall(r"\d+", v))
```

#### 第 5 段 · 原文件第 25～26 行

```python
def in_range(v: str) -> bool:
    return ver(CURRENT) < ver(v) <= ver(TARGET)  # 只看 (当前, 目标] 之间的版本
```

#### 第 6 段 · 原文件第 29～39 行

```python
major_jump = ver(TARGET)[0] - ver(CURRENT)[0]
print(f"升级 agentkit {CURRENT} -> {TARGET}，跨 {major_jump} 个大版本（semver：大版本号变化 = 可能有破坏性变更）")
hits = [e for e in CHANGELOG if in_range(e[0]) and (e[2] in USED_APIS or e[2].split(".")[0] in USED_APIS)]
for v, kind, api, note in sorted(hits, key=lambda e: (-RISK[e[1]], ver(e[0]))):
    mark = {3: "🔴 必须改", 2: "🟠 要验证", 1: "🟡 尽早迁移", 0: "🟢 收益"}[RISK[kind]]
    print(f"  {mark} {v} {kind:<10} {api}: {note}")
skipped = [e[2] for e in CHANGELOG if in_range(e[0]) and e not in hits]
print("  与我们无关，跳过：", skipped)
score = max(RISK[e[1]] for e in hits)
print("升级风险：", ["低", "中", "高", "高（有删除）"][score])
print("动作：开分支 -> 改掉 🔴 -> 跑单测和 Agent 评测集 -> 对比轨迹 -> 灰度 -> 合并")
```

### 参考输出（你的程序最后应该打印出这些）

```text
升级 agentkit 1.4.2 -> 2.1.0，跨 1 个大版本（semver：大版本号变化 = 可能有破坏性变更）
  🔴 必须改 2.0.0 removed    Runner.stream: 已移除
  🟠 要验证 2.0.0 changed    tool: 参数 schema 默认开启 strict
  🟡 尽早迁移 1.5.0 deprecated Runner.stream: 改用 Runner.stream_events，2.0 移除
  🟢 收益 1.6.1 fixed      Checkpointer.put: 修复并发写丢失
  🟢 收益 2.1.0 added      Handoff.filter: 交接时可过滤历史消息
  与我们无关，跳过： ['Agent.run_async', 'Memory.search']
升级风险： 高（有删除）
动作：开分支 -> 改掉 🔴 -> 跑单测和 Agent 评测集 -> 对比轨迹 -> 灰度 -> 合并
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# 为什么 Memory.search 的变更被跳过？
```

- A. 它是 2.2.0 的变更
- B. 我们的代码没有用到 Memory
- C. 它是 added 类型
- D. 风险太低

<details><summary>答案与解析</summary>

**正确答案：B**。USED_APIS 里没有 Memory 相关 API，影响面分析只关心用到的部分。

</details>

### 2. 先作答

# Handoff 在 2.2.0 被移除，为什么没有出现在结果里？

- A. Handoff 不在 USED_APIS
- B. 2.2.0 不在 (1.4.2, 2.1.0] 的升级范围内
- C. 代码有 bug
- D. 移除类型被忽略

<details><summary>答案与解析</summary>

**正确答案：B**。只看当前版本之后、目标版本及之前的条目；但要记下来，下次升级到 2.2.0 时它是 🔴。

</details>

### 3. 先作答

下面哪类变更最容易"代码不报错但结果变了"？

- A. removed
- B. changed
- C. added
- D. fixed

<details><summary>答案与解析</summary>

**正确答案：B**。行为变更不会让 import 失败，只有测试和评测集能发现。

</details>

### 4. 先作答

一个 0.x 版本的框架，依赖范围怎么写更稳？

- A. &gt;=0.27
- B. &gt;=0.27,&lt;0.28
- C. *
- D. &gt;=0,&lt;1

<details><summary>答案与解析</summary>

**正确答案：B**。0.x 时次版本变化也可能不兼容，按次版本锁范围，精确版本交给锁文件。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 框架升级的标准流程？</summary>

读 Changelog 和迁移指南 → 影响面分析 → 开分支改 → 单测 + 契约测试 + Agent 评测和轨迹对比 → 灰度 → 合并。

</details>

<details><summary>2. 平时怎么降低升级风险？</summary>

锁文件固定版本、0.x 按次版本锁、弃用警告当错误、适配层隔离框架、依赖机器人小步升级。

</details>

<details><summary>3. 为什么 Agent 框架升级必须跑评测集？</summary>

行为变更（如 schema 校验变严、默认参数变化）不报错但会改变工具调用结果，只有评测和轨迹对比能发现。

</details>

## 动手任务

① 在 YokeAgent 仓库里 `grep` 出你实际用到的 LangGraph / MCP / Agents SDK 的类和函数，填进今天代码的 `USED_APIS`；② 去其中一个框架的官方 GitHub Releases，把最近 3 个版本里和你相关的条目抄进 `CHANGELOG`（抄原文，不要自己编），跑一遍得到风险等级；③ 本地跑一次 `uv run pytest -W error::DeprecationWarning`，记录有几条弃用警告。交付：修改后的脚本输出 + 弃用警告清单 + 一句话"现在升级要改几处"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我要在面试里讲"Agent 框架升级"。请你扮演面试官，先让我用 1 分钟讲我的升级流程，然后追问 4 个问题，一次一个：① 你怎么发现"行为变了但没报错"的变更；② 适配层会不会变成过度设计；③ 0.x 版本的依赖你怎么锁；④ 升级后线上出问题怎么快速回滚。不要给答案，每题只评"清楚 / 含糊"，最后指出我哪个回答没有具体做法。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 331 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day330](../Day330/README.md) ｜ [总目录](../INDEX.md) ｜ [Day332 →](../Day332/README.md)
