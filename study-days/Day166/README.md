# Day 166 · 多 Agent 的成本与稳定性取舍

> 第 24 周 · Multi-Agent 模式 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-28（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能算清多 Agent 的成功率连乘和 token 成本，说出什么时候值得用多 Agent，并给一次 Run 加上 token 预算和调用次数熔断

**为什么值得学**：面试官最怕"为了多 Agent 而多 Agent"；M24 的面试讲法就是"多 Agent 不一定更好，成本更高时要有成功率提升来证明"，今天把这句话变成能算的账

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 多 Agent 的成本和稳定性风险是什么？
2. 怎么证明多 Agent 值得？
3. 多 Agent 适合什么任务？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 成功率连乘 | 串行 n 步、每步成功率 p，整体成功率是 p 的 n 次方，步骤越多掉得越快 |
| 上下文隔离 | 每个子 Agent 只看自己需要的内容，不背着别人的历史 |
| 重复开销 | 每个子 Agent 都有自己的系统提示、交接上下文，主管每次调度也要读一遍汇总 |
| 熔断 | 预算或次数超过上限时直接停止，不再调用模型 |
| 期望收益 | 成功率 × 每次成功的价值 − 成本，用来比较两个方案值不值 |

**结论**：多 Agent 的账有两本。**成功率**：环节越多越容易出错，靠重试和验收才能拉回来；**成本**：子 Agent 各自的系统提示、交接和主管调度都要花 token，但上下文隔离又能省掉单 Agent 越滚越长的历史。**值不值要用评测数据算，不能靠感觉**，并且一定要有预算熔断。

**1. 成功率会连乘（今天代码第 1 部分）**

| 串行步数 | 每步 95%，不重试 | 每步可重试 1 次 |
| --- | --- | --- |
| 1 | 95.0% | 99.8% |
| 5 | 77.4% | 98.8% |
| 10 | 59.9% | 97.5% |

多 Agent 每多一次交接就多一个可能出错的环节（主管派错人、交接丢信息、子 Agent 理解偏了）。所以要么减少串行环节，要么让每个环节可重试、可验收。注意"可重试"的前提是失败能被**发现**，这就是 Evaluator 和 Reviewer 的价值。

**2. token 不是简单地乘以 Agent 个数（今天代码第 2 部分）**：单 Agent 跑 9 轮，每轮都背着之前全部历史，约 40500 token；Supervisor + 3 个子 Agent 各 3 轮，虽然多了系统提示、交接和主管调度，但每个子 Agent 的历史短，约 45500 token，只多 12%。换一组参数（子 Agent 多、每个都要完整背景）就会贵很多倍。业界数据可以参考 Anthropic 2025 年的文章《How we built our multi-agent research system》：他们的多 Agent 调研系统 token 消耗约是普通对话的 15 倍，单 Agent 约 4 倍，所以只适合价值足够高、能并行拆开的任务。

**3. 值不值（今天代码第 3 部分）**：假设评测集上单 Agent 成功率 70%、多 Agent 82%，每次成功价值 5 元，多 Agent 的期望收益更高（4.009 对 3.419 元）。但如果是一个成功价值 0.05 元的闲聊场景，多出来的成本就不划算。**成功率必须来自评测集**（第 31 周），不是拍脑袋。

**4. 什么时候值得上多 Agent**

| 适合 | 不适合 |
| --- | --- |
| 能拆成多个**互不依赖**的方向并行探索（调研多个竞品） | 强耦合的任务，每一步都依赖前一步的细节（改同一段代码） |
| 单 Agent 上下文装不下，需要隔离 | 单 Agent 上下文装得下、已经够准 |
| 不同环节要不同权限或不同模型 | 对时延敏感的在线请求 |
| 单次成功价值高，能接受几倍成本 | 量大、单次价值低的请求 |

反方观点也要知道：Cognition（Devin 团队）2025 年的文章《Don't Build Multi-Agents》认为，子 Agent 之间共享不到完整上下文，会做出互相矛盾的决定，所以他们的 Coding Agent 坚持单线程加上下文压缩。面试时把两种观点都讲出来，再说你的判断依据，会比只站一边更有说服力。

**5. 稳定性兜底（今天代码第 4 部分）**

- **预算熔断**：一次 Run 设 token 上限和子 Agent 调用次数上限，超了立即停，状态标记 `budget_exceeded`。代码里 reviewer 想再用 3000 token 时超过 12000 的上限，被熔断。
- **降级**：多 Agent 方案失败或超预算时，退回单 Agent 或 Workflow 给一个"够用"的结果。
- **超时**：每个子 Agent 单独设超时，主管整体再设一个（第 4 周 asyncio 超时）。
- **观测**：按 Agent 记录 token、耗时、成功率（M24 验收标准），否则你根本不知道钱花在哪个 Agent 上。

**在 YokeAgent 里**：Run 配置有 `max_tokens`、`max_agent_calls`、`timeout`，Runtime 每次调用模型前先 `budget.charge()`；成本看板按 Agent 分组（第 30 周）。

**面试这样答：**多 Agent 不一定更好。一方面串行环节的成功率会连乘，10 步每步 95% 只剩 60%，要靠可验收、可重试把它拉回来；另一方面每个子 Agent 都有自己的系统提示和交接上下文，主管调度也花 token，虽然上下文隔离能省掉一部分历史，但整体通常更贵，业界数据是普通对话的十几倍。所以我用评测集比较两种方案的成功率和成本，算期望收益再决定；适合可并行、上下文装不下、需要权限隔离的高价值任务。上线时每次 Run 都有 token 和调用次数熔断，失败时降级到单 Agent。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day166_cost_stability.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 166        # 打开这一天
node study-days/day.js 166 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day166_cost_stability.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `def chain_success()` |
| 16 | `def single_agent_tokens()` |
| 21 | `def multi_agent_tokens()` |
| 42 | `class Budget` |
| 44 | `def __init__()` |
| 47 | `def charge()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 多 Agent 的账：成功率会连乘、token 会翻倍，所以要算清楚"多花的钱换来了多少成功率"
PRICE_PER_1K = 0.002   # 假设每 1K token 0.002 元（只为演示量级）
```

#### 第 2 段 · 原文件第 5～8 行

```python
def chain_success(p: float, n: int, retries: int = 0) -> float:
    # 每一步成功率 p，允许重试 retries 次；n 步串行，必须全部成功
    step = 1 - (1 - p) ** (retries + 1)
    return step ** n
```

#### 第 3 段 · 原文件第 11～13 行

```python
print("1) 串行链路的成功率（每步 95%）")
for n in (1, 3, 5, 10):
    print(f"   {n:>2} 步: 不重试 {chain_success(0.95, n):.1%}，每步可重试 1 次 {chain_success(0.95, n, 1):.1%}")
```

#### 第 4 段 · 原文件第 16～18 行

```python
def single_agent_tokens(turns: int, sys: int = 1500, per_turn: int = 600) -> int:
    # 单 Agent：一个上下文越滚越长，每轮输入 = 系统提示 + 之前所有轮
    return sum(sys + per_turn * i for i in range(1, turns + 1))
```

#### 第 5 段 · 原文件第 21～26 行

```python
def multi_agent_tokens(workers: int, turns_each: int, sys: int = 1500, per_turn: int = 600,
                       handoff: int = 800) -> int:
    # Supervisor 每次调度都读一遍汇总；每个子 Agent 有自己的系统提示，还要收一份交接上下文
    sup = sum(sys + handoff * i for i in range(1, workers + 2))
    each = sum(sys + handoff + per_turn * i for i in range(1, turns_each + 1))
    return sup + workers * each
```

#### 第 6 段 · 原文件第 29～34 行

```python
single = single_agent_tokens(turns=9)
multi = multi_agent_tokens(workers=3, turns_each=3)
print("2) 同一个任务的 token")
print(f"   单 Agent 9 轮: {single} token，约 {single / 1000 * PRICE_PER_1K:.3f} 元")
print(f"   Supervisor + 3 个子 Agent 各 3 轮: {multi} token，约 {multi / 1000 * PRICE_PER_1K:.3f} 元")
print(f"   多 Agent / 单 Agent = {multi / single:.2f} 倍")
```

#### 第 7 段 · 原文件第 36～39 行

```python
print("3) 值不值：每个任务成功的业务价值 5 元（成功率是评测集上的假设值）")
for name, succ, tokens in [("单 Agent", 0.70, single), ("多 Agent", 0.82, multi)]:
    cost = tokens / 1000 * PRICE_PER_1K
    print(f"   {name}: 成功率 {succ:.0%}，单次成本 {cost:.3f} 元，期望收益 {succ * 5 - cost:.3f} 元")
```

#### 第 8 段 · 原文件第 42～45 行

```python
class Budget:
    # 稳定性兜底：一次 Run 的 token 预算 + 子 Agent 调用次数上限，超了就熔断
    def __init__(self, max_tokens: int, max_calls: int) -> None:
        self.max_tokens, self.max_calls, self.tokens, self.calls = max_tokens, max_calls, 0, 0
```

#### 第 9 段 · 原文件第 47～51 行

```python
    def charge(self, agent: str, tokens: int) -> str:
        if self.calls + 1 > self.max_calls or self.tokens + tokens > self.max_tokens:
            return f"熔断：{agent} 想再用 {tokens}，已用 {self.tokens}/{self.max_tokens}，调用 {self.calls}/{self.max_calls}"
        self.tokens, self.calls = self.tokens + tokens, self.calls + 1
        return f"{agent} 扣 {tokens}，累计 {self.tokens}"
```

#### 第 10 段 · 原文件第 54～57 行

```python
print("4) 预算熔断")
b = Budget(max_tokens=12000, max_calls=4)
for agent, t in [("supervisor", 2300), ("researcher", 4200), ("coder", 4500), ("reviewer", 3000)]:
    print("  ", b.charge(agent, t))
```

### 参考输出（你的程序最后应该打印出这些）

```text
1) 串行链路的成功率（每步 95%）
    1 步: 不重试 95.0%，每步可重试 1 次 99.8%
    3 步: 不重试 85.7%，每步可重试 1 次 99.3%
    5 步: 不重试 77.4%，每步可重试 1 次 98.8%
   10 步: 不重试 59.9%，每步可重试 1 次 97.5%
2) 同一个任务的 token
   单 Agent 9 轮: 40500 token，约 0.081 元
   Supervisor + 3 个子 Agent 各 3 轮: 45500 token，约 0.091 元
   多 Agent / 单 Agent = 1.12 倍
3) 值不值：每个任务成功的业务价值 5 元（成功率是评测集上的假设值）
   单 Agent: 成功率 70%，单次成本 0.081 元，期望收益 3.419 元
   多 Agent: 成功率 82%，单次成本 0.091 元，期望收益 4.009 元
4) 预算熔断
   supervisor 扣 2300，累计 2300
   researcher 扣 4200，累计 6500
   coder 扣 4500，累计 11000
   熔断：reviewer 想再用 3000，已用 11000/12000，调用 3/4
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print(f"{chain_success(0.95, 10):.1%}")
```

- A. 95.0%
- B. 59.9%
- C. 50.0%

<details><summary>答案与解析</summary>

**正确答案：B**。0.95 的 10 次方约等于 0.599，10 个串行环节每个 95%，整体只剩六成。

</details>

### 2. 先作答

# 今天代码第 4 部分，哪个 Agent 被熔断？

- A. coder
- B. reviewer
- C. 都没有

<details><summary>答案与解析</summary>

**正确答案：B**。前 3 次累计 11000，reviewer 再要 3000 会超过 12000 的 token 上限，被熔断。

</details>

### 3. 先作答

# print(f"多 Agent / 单 Agent = {multi / single:.2f} 倍")

- A. 多 Agent / 单 Agent = 4.00 倍
- B. 多 Agent / 单 Agent = 1.12 倍
- C. 多 Agent / 单 Agent = 0.89 倍

<details><summary>答案与解析</summary>

**正确答案：B**。45500 / 40500 ≈ 1.12。单 Agent 9 轮的历史越滚越长，抵消了多 Agent 的大部分重复开销；换一组参数结果会很不一样，所以要实际测。

</details>

### 4. 先作答

下面哪个场景最不适合用多 Agent？

- A. 同时调研 5 个竞品并汇总
- B. 在线客服的单轮问答，要求 1 秒内响应
- C. 代码改完后由独立 Reviewer 审核

<details><summary>答案与解析</summary>

**正确答案：B**。时延敏感、单次价值低，多 Agent 的额外调用和成本都不划算。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 多 Agent 的成本和稳定性风险是什么？</summary>

串行环节成功率连乘；每个子 Agent 的系统提示、交接和主管调度都要额外 token，通常比单 Agent 贵；交接会丢信息、做出矛盾决定。

</details>

<details><summary>2. 怎么证明多 Agent 值得？</summary>

用同一个评测集比较单 / 多 Agent 的成功率和成本，算期望收益；并按 Agent 记录 token，上线配预算熔断和降级。

</details>

<details><summary>3. 多 Agent 适合什么任务？</summary>

可并行拆开的宽任务、单 Agent 上下文装不下、需要权限或模型隔离、单次价值高；强耦合、时延敏感、低价值的请求不适合。

</details>

## 动手任务

在今天代码基础上：① 改 `multi_agent_tokens` 的参数（workers=5、handoff=3000），找出多 Agent 比单 Agent 贵 2 倍以上的组合；② 把"值不值"那部分改成函数 `break_even(succ_single, succ_multi, cost_single, cost_multi)`，算出每次成功价值至少多少元时多 Agent 才划算；③ 给 Budget 加 `timeout`（用注入的假时钟），超时也熔断。交付：代码 + 运行输出 + 一句话结论。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天算了多 Agent 的成功率连乘、token 成本和期望收益，还写了预算熔断，代码如下（粘贴）。请你扮演一个对多 Agent 持怀疑态度的技术负责人，质疑我"为什么不直接用一个强模型的单 Agent"，并追问我怎么证明多 Agent 值得、成本失控怎么办、线上不稳定怎么降级。一次一个问题，我答完你再反驳，不要直接给出结论。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 166 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day165](../Day165/README.md) ｜ [总目录](../INDEX.md) ｜ [Day167 →](../Day167/README.md)
