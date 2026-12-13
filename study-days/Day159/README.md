# Day 159 · Workflow 还是 Agent：什么时候不用 Agent

> 第 23 周 · 规划与反思 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-21（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用一张判断表说清某个需求该用固定 Workflow、Agent 还是两者混合，并能算出两种方案的调用次数和 token 差距

**为什么值得学**：面试官很爱问"这个场景你为什么用 Agent"，答不上来就像在堆技术；YokeAgent 里大部分任务其实是 Workflow 加几个 LLM 节点，只有开放式任务才交给 Agent 循环

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 什么时候不用 Agent？
2. Workflow 和 Agent 的成本差距从哪来？
3. 常见的混合方案？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Workflow 工作流 | 步骤和分支由代码写死，LLM 只在某些节点里干具体的活（分类、抽取、写回复） |
| Agent | 由模型在循环里自己决定下一步调哪个工具、什么时候结束 |
| Prompt Chaining | 一个 LLM 调用的输出作为下一个的输入，固定顺序 |
| Routing 路由 | 先分类，再走不同的固定分支 |
| Orchestrator-Workers | 一个模型动态拆任务派给多个执行者，介于 Workflow 和 Agent 之间 |
| Evaluator-Optimizer | 一个生成、一个评估，循环改进（就是第 157、158 天的组合） |

**结论**：**能画成流程图的，就别交给模型决定下一步。**Agent 适合"步骤事先不知道、需要边做边探索"的开放任务；其余场景用 Workflow 更便宜、更快、更好测、更好排查。实际项目里最常见的是**混合**：Workflow 搭骨架，个别节点里放一个小 Agent。

**1. 判断表（今天的重点）**

| 判断维度 | 倾向 Workflow | 倾向 Agent |
| --- | --- | --- |
| 步骤能不能提前写死 | 能，产品经理能画出流程图 | 不能，要看中间结果才知道下一步 |
| 分支数量 | 少（5 个以内），可枚举 | 多到写不完，或者组合爆炸 |
| 输入的多样性 | 格式固定（工单、表单、发票） | 开放问题（"帮我查一下为什么告警"） |
| 出错代价 | 高：钱、生产配置、对外发送 | 低：可以重试、只读操作、有人工兜底 |
| 时延要求 | 严格（秒级响应的客服） | 宽松（几分钟的调研、后台任务） |
| 成本预算 | 每次调用都要精打细算 | 单次价值高，多花几倍 token 也划算 |
| 可测试、可审计 | 要求每条路径都能测、能解释 | 能接受用评测集看成功率 |

今天代码把它简化成 `decide()`：步骤已知且分支少 → Workflow；开放且出错代价低 → Agent；开放但出错代价高 → Agent + 人工审批；其他 → Workflow + 局部 LLM 节点。

**2. 成本差距从哪来**：同一个退款工单，Workflow 只有 2 次 LLM 调用、约 800 token；Agent 每一轮都要把系统提示和全部历史再发一遍，还多查了一次订单，4 次调用约 3420 token，是 4.3 倍。Agent 的 token 随轮数**平方级**增长（每轮输入 = 之前所有内容），这是第 17 周"预算"那节课的直接结果。

**3. 业界的说法**：Anthropic 2024 年底的文章《Building effective agents》把这件事讲得很清楚：先用最简单的方案，只有在简单方案不够用时才增加复杂度；它把常见模式分成 Workflow（Prompt Chaining、Routing、Parallelization、Orchestrator-Workers、Evaluator-Optimizer）和真正的 Agent。面试时引用这个分类，比空讲"Agent 很强大"有说服力。

**4. 混合方案长什么样**

```
工单进来 → [LLM 分类] → 退款类 → [查订单] → [规则判断是否可退] → [LLM 写回复] → 人工抽检
                       → 技术类 → [排障 Agent：查日志、查监控，最多 8 步] → [Evaluator] → 回复
                       → 其他   → 转人工
```

骨架是 Workflow（可测、可控），只有"技术排障"这一个开放问题交给 Agent，并且给它设步数上限和 Evaluator。用 LangGraph 时，骨架是固定边，Agent 是其中一个子图（第 21 周子图）。

**5. 反过来的信号：该从 Workflow 升级成 Agent 了**

- 流程图里的 if-else 越写越多，每周都在加分支。
- 大量请求落进"其他 → 转人工"，说明固定分支覆盖不了。
- 用户的问题需要多轮查资料、看结果再决定下一步。

**前端类比**：Workflow 像写死的**路由表和表单向导**，Agent 像让用户在对话框里随便说、由程序猜下一步要做什么。大部分业务页面用前者，只有搜索、Copilot 这类入口才需要后者。

**在 YokeAgent 里**：平台同时支持两种任务类型：`workflow`（固定的 LangGraph 图）和 `agent`（带预算的循环）。新需求先按判断表评估，默认走 workflow。

**面试这样答：**我的原则是能画成流程图的就不用 Agent。判断看几个维度：步骤能否提前写死、分支多不多、输入是否开放、出错代价、时延和成本预算、是否要求每条路径可测可审计。步骤确定、出错代价高的用 Workflow，开放探索型任务才用 Agent，并加上步数上限、Evaluator 和人工审批。实际最常用的是混合：Workflow 做骨架，个别开放节点放一个受限的 Agent。我算过同一个工单，Agent 方案的 token 是 Workflow 的 4 倍多，所以默认选 Workflow。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day159_workflow_or_agent.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 159        # 打开这一天
node study-days/day.js 159 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day159_workflow_or_agent.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class Case` |
| 14 | `def decide()` |
| 26 | `def workflow()` |
| 32 | `def agent()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# Workflow 还是 Agent：同一个"退款工单"任务，固定流程 vs 自主循环，比较调用次数、token 和可预测性
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 5～11 行

```python
@dataclass
class Case:
    name: str
    steps_known: bool      # 步骤能不能提前写死
    branches: int          # 需要处理的分支数
    open_ended: bool       # 是否需要边做边探索
    error_cost: str        # 出错代价：low / high
```

#### 第 3 段 · 原文件第 14～22 行

```python
def decide(c: Case) -> str:
    # 判断表的代码版：能写成流程图的就别交给模型决定下一步
    if c.steps_known and c.branches <= 5:
        return "Workflow"
    if c.open_ended and c.error_cost == "low":
        return "Agent"
    if c.open_ended:
        return "Agent + 人工审批"
    return "Workflow + 局部 LLM 节点"
```

#### 第 4 段 · 原文件第 25～28 行

```python
# 固定流程：分类 → 查订单 → 生成回复，每一步写死，只有 2 个节点用 LLM
def workflow(ticket: str) -> tuple[int, int]:
    calls = [("classify", 300), ("lookup_order", 0), ("reply", 500)]
    return sum(1 for _, t in calls if t), sum(t for _, t in calls)
```

#### 第 5 段 · 原文件第 31～41 行

```python
# Agent 循环：每一轮都把历史塞回模型，让它决定下一步（假模型按脚本选工具）
def agent(ticket: str) -> tuple[int, int]:
    script = ["lookup_order", "lookup_policy", "lookup_order", "reply"]  # 多查了一次订单
    history, llm_calls, tokens = 400, 0, 0
    for tool in script:
        llm_calls += 1
        tokens += history + 80          # 输入 = 系统提示 + 全部历史，输出约 80
        history += 250                  # 工具结果追加进上下文，越滚越长
        if tool == "reply":
            break
    return llm_calls, tokens
```

#### 第 6 段 · 原文件第 44～48 行

```python
w_calls, w_tokens = workflow("订单 1024 要退款")
a_calls, a_tokens = agent("订单 1024 要退款")
print(f"Workflow: LLM 调用 {w_calls} 次，约 {w_tokens} token，步骤固定")
print(f"Agent   : LLM 调用 {a_calls} 次，约 {a_tokens} token，步骤由模型决定")
print(f"Agent 成本是 Workflow 的 {a_tokens / w_tokens:.1f} 倍")
```

#### 第 7 段 · 原文件第 50～58 行

```python
cases = [
    Case("退款工单分类回复", True, 3, False, "high"),
    Case("每日日报汇总", True, 1, False, "low"),
    Case("排查线上告警根因", False, 20, True, "low"),
    Case("自动修改生产配置", False, 10, True, "high"),
    Case("合同字段抽取 + 规则校验", False, 8, False, "high"),
]
for c in cases:
    print(f"{c.name} -> {decide(c)}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
Workflow: LLM 调用 2 次，约 800 token，步骤固定
Agent   : LLM 调用 4 次，约 3420 token，步骤由模型决定
Agent 成本是 Workflow 的 4.3 倍
退款工单分类回复 -> Workflow
每日日报汇总 -> Workflow
排查线上告警根因 -> Agent
自动修改生产配置 -> Agent + 人工审批
合同字段抽取 + 规则校验 -> Workflow + 局部 LLM 节点
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print(f"Agent 成本是 Workflow 的 {a_tokens / w_tokens:.1f} 倍")
```

- A. Agent 成本是 Workflow 的 2.0 倍
- B. Agent 成本是 Workflow 的 4.3 倍
- C. Agent 成本是 Workflow 的 3.4 倍

<details><summary>答案与解析</summary>

**正确答案：B**。Workflow 300+500=800；Agent 4 轮输入分别是 400、650、900、1150，各加 80 输出，共 3420，3420/800≈4.3。

</details>

### 2. 先作答

decide(Case("自动修改生产配置", False, 10, True, "high"))

- A. Workflow
- B. Agent
- C. Agent + 人工审批

<details><summary>答案与解析</summary>

**正确答案：C**。步骤不能写死、是开放任务，但出错代价高，所以要 Agent + 人工审批。

</details>

### 3. 先作答

发票字段抽取：格式固定，抽出来后按规则校验金额，出错会影响报销。选什么？

- A. 多 Agent 协作
- B. Workflow：LLM 抽取节点 + 规则校验节点
- C. ReAct Agent 自由发挥

<details><summary>答案与解析</summary>

**正确答案：B**。步骤固定、出错代价高，用 Workflow，LLM 只负责抽取这一步。

</details>

### 4. 先作答

下面哪个信号说明 Workflow 该升级（部分）成 Agent 了？

- A. 接口响应时间变长
- B. "其他 → 转人工"的比例越来越高，分支每周都在加
- C. 模型价格下降

<details><summary>答案与解析</summary>

**正确答案：B**。固定分支覆盖不了真实请求，才是引入 Agent 的理由。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 什么时候不用 Agent？</summary>

步骤能提前写死、分支可枚举、出错代价高、时延和成本敏感、要求每条路径可测可审计时，用 Workflow；Agent 只给开放探索型任务。

</details>

<details><summary>2. Workflow 和 Agent 的成本差距从哪来？</summary>

Agent 每轮都要带上全部历史再调模型，token 随轮数近似平方增长，还可能走冗余步骤；Workflow 调用次数固定。

</details>

<details><summary>3. 常见的混合方案？</summary>

Workflow 搭骨架（分类、固定分支、规则校验），只把开放的子问题交给一个带步数上限和 Evaluator 的 Agent 子图。

</details>

## 动手任务

用今天的判断表评估 YokeAgent 里的 5 个真实需求（自己想，例如：每日运行报表、知识库问答、批量导入文档、线上告警排查、合同审批），每个写：选 Workflow / Agent / 混合、理由（至少 2 个维度）、如果用 Agent 要加哪些限制。再把其中一个加进代码的 `cases` 运行验证。交付：`docs/decisions/workflow-vs-agent.md` 一张表 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了怎么判断一个需求用 Workflow 还是 Agent，下面是我整理的判断表（粘贴）。请你扮演一个喜欢挑战候选人的面试官，给我出 4 个具体业务场景，让我逐个判断该用哪种方案并说出理由；我答完后你再反驳我一次，看我能不能守住或修正判断。一次只给一个场景，不要直接告诉我答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 159 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day158](../Day158/README.md) ｜ [总目录](../INDEX.md) ｜ [Day160 →](../Day160/README.md)
