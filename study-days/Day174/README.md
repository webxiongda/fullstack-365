# Day 174 · 项目 M25：技术选型文档

> 第 25 周 · Agent SDK 与生态 ｜ 阶段 P3 · Agent 核心
> 日期：2027-06-05（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M25：同一组 10 个任务分别用自研 Runtime、LangGraph、OpenAI Agents SDK 实现，对比代码量、成功率、成本、可控性，写出放进 docs/adr/ 的技术选型文档

**为什么值得学**："选型要有数据"是高级岗和初级岗的分水岭；这份 ADR 是面试项目深挖里回答"为什么用 LangGraph"的底气

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M25 的选型结论怎么讲？
2. ADR 应该包含哪几部分？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（约 3 小时）**，交付物：**三种实现 + 统一评测脚本 + 一份 ADR**。对应 project.js 的 M25 验收标准：三种实现跑同一组 10 个任务；对比代码量、成功率、成本、可控性；写出最终选择和理由；文档放进仓库 `docs/adr/`。

**第 1 步：定任务集（20 分钟）**

从 YokeAgent 真实场景里挑 10 个任务，覆盖不同难度：3 个单工具、3 个多步、2 个需要审批、1 个工具会报错、1 个需要拒答。每个任务写成一行 JSONL：`{"id": "t01", "input": "...", "expect": {"tools": ["query_order"], "contains": "199"}}`。

- 关键点：**判定标准必须是程序能检查的**（调用了哪些工具、回答里包含什么），不能靠肉眼。
- 常见坑：任务全是简单题，三种实现成功率都是 100%，对比没有意义。

**第 2 步：抽出公共部分（20 分钟）**

工具实现、提示词、模型（同一个模型、同样的 temperature）三方共用，放进 `experiments/common/`。**只有编排方式不同**，对比才公平。用真实模型跑时，记得把 API Key 放环境变量；先用假模型把三条链路跑通，再换真实模型。

**第 3 步：三种实现（60 分钟）**

```
experiments/
├── common/        # tools.py  prompts.py  tasks.jsonl
├── own/run.py     # 第 17～18 周的自研 Runtime
├── langgraph/run.py
├── agents_sdk/run.py
└── score.py       # 今天的评分脚本
```

- 自研：复用 M17 / M18 的 Runtime，审批用你自己的状态表。
- LangGraph：复用 M20 / M21 的图，审批用 `interrupt()`，checkpointer 用 SQLite。
- Agents SDK：第 169 天的写法；审批没有现成机制，记下你是怎么绕的，这本身就是一条对比结论。
- 每次运行写一条记录到 `runs/.jsonl`：任务 id、是否成功、token 数、步数、耗时。

**第 4 步：统一评分（30 分钟）**

今天的代码就是 `score.py` 的核心：读三份运行记录，算成功率、平均 token、单任务成本、平均步数，再加上代码行数和人工评的可控性（断点恢复、人工审批、换厂商、读得懂内部，每项 0～2 分），按权重打分，直接输出 Markdown 表。代码里的数据是**示例**，换成你的实测结果。

- 关键点：权重要先定好再看结果，并且**做一次敏感性检查**：换一组权重，结论变不变。今天示例里换权重后仍选 LangGraph，结论才算稳。
- 常见坑：成本只算子 Agent 不算调度；代码行数把工具实现也算进去（工具是共用的，应该排除）。

**第 5 步：写 ADR（40 分钟）**

```
# ADR-0003：YokeAgent 单 Agent 执行引擎选型
## 状态：已采纳（2027-06-xx）
## 背景：任务要支持人工审批、断点恢复、带循环的流程；团队 1 人
## 选项：A 自研 Runtime / B LangGraph / C OpenAI Agents SDK
## 评测：10 个任务，同一模型，结果表（贴 score.py 输出）
## 决定：执行引擎用 LangGraph；平台层自研；中间用 AgentEngine 接口隔离
## 理由：成功率最高（9/10），Checkpoint + interrupt 现成，可控性 0.88
## 后果：要跟进 LangGraph 版本；checkpointer 需要换成 Postgres；
##       Agents SDK 在审批场景需要自己落库，暂不采用
## 复查条件：LangGraph 大版本升级，或任务量超过 X/天时重新评估
```

**第 6 步：自查与提交（10 分钟）**

- README 里加一段"技术选型"并链接 ADR；
- ADR 里写清楚**实验的局限**：只有 10 个任务、只用了一个模型，结论说明方向；
- push 到 GitHub。

**面试这样答：**选型要有数据。我用同一组 10 个任务、同一个模型对比了自研、LangGraph 和 OpenAI Agents SDK，看成功率、成本、代码量和可控性，最后选 LangGraph 是因为 Checkpoint 和 Human-in-the-loop 是现成的；平台层还是自研，中间用自己的接口隔离，换权重做过敏感性检查，结论不变。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day174_adr_score.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 174        # 打开这一天
node study-days/day.js 174 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day174_adr_score.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class TaskRun` |
| 25 | `def metrics()` |
| 36 | `def normalize()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# M25 选型对比：把三种实现跑同一组 10 个任务的记录汇总成指标，按权重打分，输出可以直接贴进 ADR 的 Markdown 表
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 5～9 行

```python
@dataclass(frozen=True)
class TaskRun:
    ok: bool
    tokens: int
    steps: int
```

#### 第 3 段 · 原文件第 12～22 行

```python
# 示例数据：换成你自己 runs/*.jsonl 里的实测结果（每种实现 10 条）
RUNS: dict[str, list[TaskRun]] = {
    "自研 Runtime": [TaskRun(i not in (3, 7), 2100 + i * 40, 4) for i in range(10)],
    "LangGraph": [TaskRun(i != 7, 2300 + i * 40, 4) for i in range(10)],
    "OpenAI Agents SDK": [TaskRun(i not in (3, 7), 1900 + i * 40, 3) for i in range(10)],
}
LOC = {"自研 Runtime": 420, "LangGraph": 180, "OpenAI Agents SDK": 120}  # 核心代码行数（不含工具实现）
# 可控性：断点恢复 / 人工审批 / 换模型厂商 / 读得懂内部，每项 0～2 分，人工评
CONTROL = {"自研 Runtime": [1, 1, 2, 2], "LangGraph": [2, 2, 2, 1], "OpenAI Agents SDK": [1, 1, 1, 1]}
WEIGHTS = {"成功率": 0.35, "成本": 0.15, "代码量": 0.15, "可控性": 0.35}  # YokeAgent 看重可控性
PRICE_PER_1K = 0.002  # 假设的每千 token 价格（元）
```

#### 第 4 段 · 原文件第 25～33 行

```python
def metrics(name: str) -> dict[str, float]:
    runs = RUNS[name]
    return {
        "成功率": sum(r.ok for r in runs) / len(runs),
        "平均 token": sum(r.tokens for r in runs) / len(runs),
        "平均步数": sum(r.steps for r in runs) / len(runs),
        "代码行": LOC[name],
        "可控性": sum(CONTROL[name]) / 8,
    }
```

#### 第 5 段 · 原文件第 36～40 行

```python
def normalize(values: dict[str, float], lower_better: bool) -> dict[str, float]:
    lo, hi = min(values.values()), max(values.values())
    if hi == lo:
        return {k: 1.0 for k in values}
    return {k: (hi - v) / (hi - lo) if lower_better else (v - lo) / (hi - lo) for k, v in values.items()}
```

#### 第 6 段 · 原文件第 43～48 行

```python
table = {n: metrics(n) for n in RUNS}
scores = {"成功率": normalize({n: m["成功率"] for n, m in table.items()}, False),
          "成本": normalize({n: m["平均 token"] for n, m in table.items()}, True),
          "代码量": normalize({n: m["代码行"] for n, m in table.items()}, True),
          "可控性": normalize({n: m["可控性"] for n, m in table.items()}, False)}
total = {n: round(sum(WEIGHTS[k] * scores[k][n] for k in WEIGHTS), 2) for n in RUNS}
```

#### 第 7 段 · 原文件第 50～61 行

```python
print("| 方案 | 成功率 | 平均 token | 单任务成本(元) | 平均步数 | 代码行 | 可控性 | 加权分 |")
print("|---|---|---|---|---|---|---|---|")
for n, m in table.items():
    cost = m["平均 token"] / 1000 * PRICE_PER_1K
    print(f"| {n} | {m['成功率']:.0%} | {m['平均 token']:.0f} | {cost:.4f} | {m['平均步数']:.1f} "
          f"| {m['代码行']} | {m['可控性']:.2f} | {total[n]:.2f} |")
best = max(total, key=total.get)
print(f"\n结论：选 {best}（加权分 {total[best]}）")
# 敏感性检查：权重换成"更看重成本和代码量"，结论会不会变
WEIGHTS.update({"成功率": 0.25, "成本": 0.3, "代码量": 0.3, "可控性": 0.15})
alt = {n: round(sum(WEIGHTS[k] * scores[k][n] for k in WEIGHTS), 2) for n in RUNS}
print("换一组权重后:", alt, "-> 选", max(alt, key=alt.get))
```

### 参考输出（你的程序最后应该打印出这些）

```text
| 方案 | 成功率 | 平均 token | 单任务成本(元) | 平均步数 | 代码行 | 可控性 | 加权分 |
|---|---|---|---|---|---|---|---|
| 自研 Runtime | 80% | 2280 | 0.0046 | 4.0 | 420 | 0.75 | 0.31 |
| LangGraph | 90% | 2480 | 0.0050 | 4.0 | 180 | 0.88 | 0.82 |
| OpenAI Agents SDK | 80% | 2080 | 0.0042 | 3.0 | 120 | 0.50 | 0.30 |

结论：选 LangGraph（加权分 0.82）
换一组权重后: {'自研 Runtime': 0.25, 'LangGraph': 0.64, 'OpenAI Agents SDK': 0.6} -> 选 LangGraph
```

## 本周项目里程碑 M25

**技术选型文档** ｜ 技术栈：对比实验

同一个任务分别用自研 Runtime、LangGraph、OpenAI Agents SDK 实现，写选型文档

验收标准：

- [ ] 三种实现跑同一组 10 个任务
- [ ] 对比代码量、成功率、成本、可控性
- [ ] 写出最终选择和理由
- [ ] 文档放进仓库 docs/adr/

**面试讲法**：选型要有数据。我用同一组任务对比了三种方案，最后选 LangGraph 是因为 Checkpoint 和 Human-in-the-loop 现成。

## 自测题（先作答，再点开答案）

### 1. 先作答

今天示例数据里，LangGraph 的成功率和加权分是？

- A. 80%，0.31
- B. 90%，0.82
- C. 80%，0.30
- D. 100%，1.00

<details><summary>答案与解析</summary>

**正确答案：B**。运行输出：LangGraph 成功率 90%，加权分 0.82。

</details>

### 2. 先作答

对比三种实现时，下面哪项必须保持一致？

- A. 代码行数
- B. 模型、温度、工具实现和提示词
- C. 运行时间
- D. 编排方式

<details><summary>答案与解析</summary>

**正确答案：B**。只有编排方式不同，其余全部共用，对比才公平。

</details>

### 3. 先作答

做"敏感性检查"的目的是？

- A. 让结果更好看
- B. 确认换一组合理权重后结论是否仍然成立
- C. 减少任务数
- D. 测试脚本性能

<details><summary>答案与解析</summary>

**正确答案：B**。如果权重一变结论就翻转，说明结论不稳，ADR 里要写明。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M25 的选型结论怎么讲？</summary>

同一组 10 个任务、同一模型对比三种实现，LangGraph 成功率最高、Checkpoint 和审批现成，所以执行引擎用它；平台层自研，中间接口隔离；换权重结论不变。

</details>

<details><summary>2. ADR 应该包含哪几部分？</summary>

状态、背景、选项、评测数据、决定、理由、后果（要承担的风险）、复查条件。

</details>

## 动手任务

按 6 步完成 M25（约 3 小时）：`experiments/` 下三种实现 + `tasks.jsonl`（10 个任务）+ `score.py`；`docs/adr/0003-agent-engine.md` 写完整 ADR，贴上评分表和敏感性检查结果，并写明实验局限。README 加"技术选型"小节。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M25：用同一组 10 个任务对比自研 Runtime、LangGraph、OpenAI Agents SDK，写了 ADR。我会贴出 ADR 和评分表。请你扮演面试官做项目深挖：质疑实验是否公平、样本够不够、权重怎么定的、如果明年 LangGraph 大改版怎么办。一次只问一个问题，追问 2～3 层，不要替我回答，最后告诉我哪个回答最没说服力。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 174 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day173](../Day173/README.md) ｜ [总目录](../INDEX.md) ｜ [Day175 →](../Day175/README.md)
