# Day 237 · 项目 M34：性能与成本优化

> 第 34 周 · 性能与成本 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-08-07（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M34：给 YokeAgent 做性能与成本优化：在固定评测集上拆解时延和成本，做模型路由、Prompt 与工具缓存、并行工具和预算熔断，交付优化前后的 P95 时延和单任务成本对比

**为什么值得学**：面试讲项目时"优化了多少"必须有数字；M34 的面试讲法就是"我把一次任务的时间和钱拆到每一步，找到最贵的环节再优化，结果有前后对比数据"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M34 做了哪些优化？
2. M34 怎么讲给面试官？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M34：性能与成本优化**，技术栈 **缓存 + 模型路由**。验收标准（和"项目"页一致）：① 给出优化前后的 P95 时延和单任务成本；② 简单步骤路由到小模型；③ 重复的工具调用结果走缓存；④ 单任务费用超过预算时停止并通知。下面 8 步按顺序做，最后的代码用假时钟 + 假模型把整个前后对比跑成一个确定的最小闭环。

**第 1 步：固定评测集和基线（20 分钟）**：从 M31 的评测集里挑 20 个任务，覆盖简单、复杂和一个"停不下来"的任务（今天代码里的 `runaway`）。基线就是当前线上配置，记成一个配置版本（M33），后面每次优化都是一个新版本，结果绑定在版本上。**坑**：优化前后用的任务不一样，数字就没有可比性。

**第 2 步：拆解时延和成本（25 分钟）**：用第 30 周接好的 Trace，按第 232 天的方法汇总每个环节的耗时占比，再按 usage 算每次 LLM 调用的钱（区分普通输入、缓存命中输入、输出）。输出一张表：环节、平均耗时、P95、成本占比。**坑**：只看平均值；成本只算了输出 token。

**第 3 步：工具并行（20 分钟）**：同一轮的只读工具用 `asyncio.gather` + Semaphore 并行（第 233 天），耗时从"三个相加"变成"取最慢"。今天代码里每步工具时间从 1100ms 降到最多 600ms。

**第 4 步：Prompt 前缀缓存 + 工具结果缓存（30 分钟）**：Prompt 组装改成"系统提示词 → 排好序的工具定义 → 历史 → 动态信息"，2000 token 的稳定前缀按缓存价计费（第 234 天）；只读工具结果按 `(tenant, tool@version, args)` 缓存，命中时耗时按 5ms 算。今天 147 次工具调用命中 104 次（`get_user` 的参数每步都一样，命中最多）。**坑**：缓存 key 漏了租户；给写操作也加了缓存。

**第 5 步：模型路由（25 分钟）**：简单任务（FAQ、抽取类）的每一步都走小模型，复杂任务保留大模型（第 235 天）。今天 20 个任务里有 12 个走了小模型。上线前要在评测集上确认成功率没掉，掉了就加级联校验。

**第 6 步：控制输出长度（15 分钟）**：第 232 天的结论是生成阶段占时间大头。提示词要求中间步骤输出结构化短结果，设置 `max_tokens`，今天把每步输出从 300 降到 150 token。**坑**：max_tokens 太小会把 JSON 截断，要配合 Schema 校验和重试。

**第 7 步：预算熔断和通知（25 分钟）**：每次调用前预估，单任务预算 3 分，会超就停止（第 236 天）。Run 状态置为 `budget_exceeded`、保存 Checkpoint，用飞书机器人或邮件发通知：任务 ID、已花费、预算、最后一步在做什么。今天 runaway 任务在第 5 步前预估超预算被停下，最贵任务从 19.44 分降到 2.24 分。

**第 8 步：出报告（20 分钟）**：README 加一节"性能与成本优化"，放一张对比表：

| 指标 | 优化前 | 优化后 | 变化 |
| --- | --- | --- | --- |
| P50 时延 | 15090ms | 3644ms | -76% |
| P95 时延 | 22695ms | 12195ms | -46% |
| 单任务平均成本 | 2.90 分 | 0.69 分 | -76% |
| 最贵任务 | 19.44 分 | 2.24 分 | 预算熔断 |

再写清楚每项优化各贡献了多少（可以每次只打开一项，逐项跑一遍），以及成功率有没有变化。表里的数字来自今天的模拟，你的项目要换成真实 Trace 统计的数字，并注明样本量。

**读数据时要注意**：P95 只降了 46%，比 P50 少很多。原因是 P95 落在复杂任务上，它们仍然用大模型、要走 3 步，主要时间还是大模型生成。这正好是面试时可以主动讲的"下一步"：复杂任务做步骤级路由（规划用大模型，抽取和摘要用小模型），或者合并步骤减少调用轮数。

下面的代码把六项优化写成一个开关 `optimized`，同一批任务各跑一遍，输出就是 README 里那张表的来源。

**常见坑汇总**：前后任务集不同；只报平均值不报 P95；优化后没复测成功率；缓存 key 漏租户；max_tokens 截断 JSON；预算停止后直接丢掉进度；成本只算输出 token；把模拟数字当成线上数字写进简历。

**面试这样答：**我把一次任务的时间和钱拆到每一步，找到最贵的环节再优化。在固定的 20 个评测任务上先跑基线，发现时间主要花在大模型生成和串行工具上，钱主要花在重复发送的长上下文上。于是做了工具并行、稳定前缀缓存、只读工具结果缓存、简单任务走小模型、限制输出长度，并加了单任务预算，超了就停止并通知。结果 P95 降了 46%，单任务成本降了 76%，同时复测成功率，确认没有下降。P95 降得少是因为复杂任务还在用大模型，下一步做步骤级路由。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day237_m34_perf_cost.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 237        # 打开这一天
node study-days/day.js 237 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day237_m34_perf_cost.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 11 | `def llm()` |
| 19 | `def run_task()` |
| 42 | `def pct()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# M34 最小闭环：同一批 20 个任务，跑"优化前 / 优化后"，用假时钟 + 假模型给出 P95 时延和单任务成本的对比
import math
```

#### 第 2 段 · 原文件第 4～8 行

```python
PRICE = {"large": (2.0, 0.5, 8.0), "small": (0.3, 0.075, 1.2)}   # 元 / 百万 token：输入、缓存命中输入、输出
SPEED = {"large": (300, 20, 50), "small": (150, 40, 150)}       # 首 token 基础 ms、每多少输入 token 加 1ms、输出 token/s
TOOL_MS = {"search_kb": 600, "get_order": 300, "get_user": 200}
STABLE = 2000                                                   # system + 工具定义，稳定前缀
TASKS = [("simple" if i % 5 < 3 else "complex", f"q{i % 6}") for i in range(19)] + [("runaway", "q9")]
```

#### 第 3 段 · 原文件第 11～16 行

```python
def llm(model: str, in_tok: int, out_tok: int, cached: int) -> tuple[int, float]:
    base, per, tps = SPEED[model]
    p_in, p_cached, p_out = PRICE[model]
    ms = base + in_tok // per + out_tok * 1000 // tps
    fen = ((in_tok - cached) * p_in + cached * p_cached + out_tok * p_out) / 1e6 * 100
    return ms, fen
```

#### 第 4 段 · 原文件第 19～34 行

```python
def run_task(kind: str, query: str, optimized: bool, cache: dict, notes: list) -> tuple[int, float]:
    ms, fen, ctx = 0, 0.0, STABLE + 500
    steps = {"simple": 2, "complex": 3, "runaway": 12}[kind]   # runaway：模型一直不肯结束
    for step in range(steps):
        model = "small" if optimized and kind == "simple" else "large"     # 优化 1：简单任务走小模型
        cached = STABLE if optimized else 0                     # 优化 2：稳定前缀在前，命中 Prompt 缓存
        out = 150 if optimized else 300                         # 优化 3：提示词要求简洁 + max_tokens
        t, c = llm(model, ctx, out, cached)
        if optimized and fen + c > 3.0:                         # 优化 5：单任务预算 3 分，调用前预估，超了就停
            notes.append(f"{kind}/{query} 第 {step + 1} 步预估超预算（已花 {fen:.2f} 分），停止并通知")
            break
        ms, fen = ms + t, fen + c
        tools = [("search_kb", f"{query}/s{step}"), ("get_order", f"{query}/s{step}"), ("get_user", "me")]
        lat = []
        for name, arg in tools:
            hit = optimized and (name, arg) in cache            # 优化 4：只读工具结果缓存
```

#### 第 5 段 · 原文件第 35～39 行

```python
            cache[(name, arg)] = cache.get((name, arg), 0) + 1
            lat.append(5 if hit else TOOL_MS[name])
        ms += max(lat) if optimized else sum(lat)               # 优化 6：互不依赖的工具并行
        ctx += 800
    return ms, fen
```

#### 第 6 段 · 原文件第 42～44 行

```python
def pct(values: list[int], p: float) -> int:
    s = sorted(values)
    return s[math.ceil(p * len(s)) - 1]
```

#### 第 7 段 · 原文件第 47～61 行

```python
report = {}
for optimized in [False, True]:
    cache: dict = {}
    notes: list[str] = []
    rows = [run_task(k, q, optimized, cache, notes) for k, q in TASKS]
    lat = [r[0] for r in rows]
    report[optimized] = (pct(lat, 0.5), pct(lat, 0.95), sum(r[1] for r in rows) / len(rows), max(r[1] for r in rows))
    label = "优化后" if optimized else "优化前"
    print(f"{label}: P50 {report[optimized][0]}ms  P95 {report[optimized][1]}ms  "
          f"单任务平均 {report[optimized][2]:.2f} 分  最贵任务 {report[optimized][3]:.2f} 分")
    for n in notes:
        print("   ", n)
    if optimized:
        calls = sum(cache.values())
        print(f"    工具调用 {calls} 次，缓存命中 {calls - len(cache)} 次；小模型任务 {sum(k == 'simple' for k, _ in TASKS)}/20")
```

#### 第 8 段 · 原文件第 63～65 行

```python
before, after = report[False], report[True]
print(f"P50 降低 {1 - after[0] / before[0]:.0%}，P95 降低 {1 - after[1] / before[1]:.0%}，"
      f"单任务平均成本降低 {1 - after[2] / before[2]:.0%}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
优化前: P50 15090ms  P95 22695ms  单任务平均 2.90 分  最贵任务 19.44 分
优化后: P50 3644ms  P95 12195ms  单任务平均 0.69 分  最贵任务 2.24 分
    runaway/q9 第 5 步预估超预算（已花 2.24 分），停止并通知
    工具调用 147 次，缓存命中 104 次；小模型任务 12/20
P50 降低 76%，P95 降低 46%，单任务平均成本降低 76%
```

## 本周项目里程碑 M34

**性能与成本优化** ｜ 技术栈：缓存 + 模型路由

拆解时延和成本，做优化，给出优化前后的数据；预算超限自动熔断

验收标准：

- [ ] 给出优化前后的 P95 时延和单任务成本
- [ ] 简单步骤路由到小模型
- [ ] 重复的工具调用结果走缓存
- [ ] 单任务费用超过预算时停止并通知

**面试讲法**：我把一次任务的时间和钱拆到每一步，找到最贵的环节再优化，结果有前后对比数据。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，P95 时延降低了多少？

- A. 76%
- B. 46%
- C. 22%

<details><summary>答案与解析</summary>

**正确答案：B**。P95 从 22695ms 降到 12195ms，降低 46%；P50 和平均成本才是 76%。

</details>

### 2. 先作答

# 哪个任务触发了预算熔断？在第几步？

- A. complex/q3 第 3 步
- B. runaway/q9 第 5 步，已花 2.24 分
- C. simple/q0 第 2 步

<details><summary>答案与解析</summary>

**正确答案：B**。runaway 任务会跑 12 步，第 5 步调用前预估超过 3 分预算，停止并通知。

</details>

### 3. 先作答

为什么 P95 的降幅比 P50 小很多？

- A. 缓存没生效
- B. P95 落在复杂任务上，它们仍用大模型、要走 3 步，生成时间是大头
- C. P95 的计算方法错了

<details><summary>答案与解析</summary>

**正确答案：B**。简单任务换小模型后大幅变快，拉低了 P50；复杂任务只享受到缓存、并行和缩短输出。

</details>

### 4. 先作答

# 优化后工具调用 147 次，缓存命中多少次？

- A. 104 次
- B. 43 次
- C. 147 次

<details><summary>答案与解析</summary>

**正确答案：A**。输出里写的是"缓存命中 104 次"，get_user 的参数每步都相同，命中最多。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M34 做了哪些优化？</summary>

固定 20 个评测任务做基线；工具并行、Prompt 前缀缓存和工具结果缓存、简单任务走小模型、限制输出长度、单任务预算熔断并通知；报告给出前后 P50 / P95 和单任务成本。

</details>

<details><summary>2. M34 怎么讲给面试官？</summary>

我把一次任务的时间和钱拆到每一步，发现生成和串行工具最贵，逐项优化后在同一批任务上对比：P95 降 46%、单任务成本降 76%，超预算任务自动停止并通知；下一步是复杂任务的步骤级路由。

</details>

## 动手任务

按上面 8 步完成 M34，提交到 YokeAgent 仓库，README 加一节"性能与成本优化"，放上前后对比表、各环节耗时占比图和预算熔断的通知截图。**验收标准**（和"项目"页一致）：① 给出优化前后的 P95 时延和单任务成本；② 简单步骤路由到小模型；③ 重复的工具调用结果走缓存；④ 单任务费用超过预算时停止并通知。另外在今天的代码里把六项优化拆成六个开关，逐项打开各跑一次，列出每项对 P95 和成本的单独贡献。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M34：在固定的 20 个评测任务上拆解时延和成本，做了工具并行、Prompt 前缀缓存、工具结果缓存、小模型路由、限制输出长度和单任务预算熔断，P95 降了 46%、单任务成本降了 76%（报告粘贴在下面）。请你像资深面试官做项目深挖：问我数据是怎么采集的、样本量够不够、哪项优化贡献最大、成功率有没有掉、为什么 P95 降得比 P50 少、预算停止后用户体验怎么处理、下一步还能怎么优化。一次一个问题，只指出问题，不要替我给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 237 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day236](../Day236/README.md) ｜ [总目录](../INDEX.md) ｜ [Day238 →](../Day238/README.md)
