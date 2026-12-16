# Day 255 · Token 与成本看板

> 第 37 周 · 可观测性与评测 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-09-01（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能从每次模型调用的 usage 里精确算出费用（区分缓存命中的输入），按租户、模型、Run 汇总成看板，并做 80% 告警、100% 熔断的预算控制

**为什么值得学**：Agent 一次 Run 可能调十几次模型，成本是 Agent 平台能不能商业化的关键；"一次任务花多少钱、谁花的、怎么控制"是面试和老板都会问的问题，YokeAgent 的多租户计费也靠它

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：python，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `uv --version`，没有就 `brew install uv`
- 第三方库由 `check` 按固定版本自动安装，不用手动 pip
- 在仓库根目录运行命令

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 255`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 255 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 255 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `ModuleNotFoundError` | 用 `uv run` 或课程的 `check` 运行；不要用系统 python3 |
| `IndentationError` | 统一 4 个空格，不要 Tab 和空格混用 |
| `SyntaxError: invalid character` | 检查中文引号、全角空格、全角冒号 |
| `AttributeError` | 先 `print(type(x))` 看对象类型，再核对库版本和 API |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 255 天：Token 与成本看板」，阶段目标：能从每次模型调用的 usage 里精确算出费用（区分缓存命中的输入），按租户、模型、Run 汇总成看板，并做 80% 告警、100% 熔断的预算控制。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 单次模型调用的费用怎么算？
2. 预算控制怎么做？
3. 成本看板最该看哪几项？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| usage | 模型响应里返回的 token 用量。OpenAI 兼容接口是 prompt_tokens、completion_tokens，以及 prompt_tokens_details.cached_tokens |
| 缓存命中 Cached Tokens | 提示词开头和之前请求一样的部分，厂商按更低的价格计费（常见是输入价的几分之一） |
| 价格表 Price Table | 每个模型的输入、缓存输入、输出单价，存配置表并带生效日期，调价后历史账单不变 |
| Decimal | Python 的十进制精确小数。钱不能用 float 算，0.1 + 0.2 不等于 0.3 |
| 预算熔断 | 租户本周期的花费到达预算就拒绝新任务（或降级到便宜模型），防止账单失控 |

**结论**：成本看板的数据源就是每个 generation span 上的 usage。算钱只做一件事：**未命中缓存的输入 × 输入价 + 命中缓存的输入 × 缓存价 + 输出 × 输出价**，用 Decimal 算，价格从带生效日期的配置表取。然后按租户、模型、Run 三个维度汇总，再拿租户的花费和预算比，超 80% 告警，到 100% 熔断。

**1. usage 从哪来**

```
resp.usage = {
  "prompt_tokens": 12000,
  "completion_tokens": 800,
  "prompt_tokens_details": {"cached_tokens": 8000},        # 12000 里有 8000 命中缓存
  "completion_tokens_details": {"reasoning_tokens": 300}   # 推理模型的思考 token，按输出价计费
}
```

- **流式**：OpenAI 兼容接口要在请求里加 `stream_options={"include_usage": True}`，usage 在最后一个 chunk 里（第 9 周讲过）。
- **不同厂商字段不同**：在模型网关（第 28 周）里统一转换成内部格式 `{input, cached, output}`，下游只认这一种。
- **不要自己数 token 代替 usage**：tiktoken 这类分词器只适合事前估算（判断会不会超上下文），计费以厂商返回为准。

**2. 为什么用 Decimal**：单次调用的费用常常是 0.00345 美元这种量级，float 累加上万次会出现分位误差，对账时差几分钱就说不清。Python 用 `Decimal`，数据库用 `NUMERIC(18, 8)`，前端展示时再四舍五入。前端类比：JS 的 `0.1 + 0.2 === 0.30000000000000004`，金额要用整数分或 decimal.js。

**3. 今天代码的看板怎么读**

| 结论 | 说明 |
| --- | --- |
| 大模型占 92% 的钱 | big-4o 只有 3 次调用，但单价是 mini 的 16 倍以上。优化成本先看这个模型的调用能不能换小模型 |
| 缓存省了 0.01255 美元 | 占总成本约 16%。把系统提示和工具定义放在消息最前面且保持不变，命中率才高（第 23 周） |
| run-2 最贵 | 9000 输入没有命中缓存、1500 输出。点进这个 Run 的 Trace 看是不是上下文太长 |
| t-acme 133% 熔断 | 超预算，新任务拒绝或降级；t-wuhan 86% 发告警 |

**4. 看板要有哪些图**

- 按天的总成本趋势，按模型堆叠。突然上涨时先看是哪个模型。
- 按租户排行和预算使用率，给运营和销售看。
- 单次 Run 成本分布（p50 / p95），以及最贵的 Top N Run，能点进 Trace。
- 每次 Run 的平均模型调用次数、平均输入 token。这两个数涨了，通常是 Agent 在原地打转或上下文没压缩。
- 缓存命中率。

数据量小时直接 SQL 汇总 generation 表；量大了放 ClickHouse 按小时预聚合。Langfuse 自带按模型、用户的费用看板，但按租户计费和预算熔断要在 YokeAgent 自己的库里做，因为它要参与业务判断。

**5. 预算控制放在哪**：两处检查。**任务开始前**：租户本周期已用 + 本任务预估 ≥ 预算就拒绝。**每次模型调用后**：累加到 Redis 计数器（`INCRBYFLOAT` 或按微分存整数 `INCRBY`），超过就让当前 Run 走第 17 周的 token_budget 停止逻辑，保存已有结果。月底对账以数据库为准，Redis 只做实时判断。

**6. 常见坑**

- 用 float 算钱；或者价格写死在代码里，调价后历史账单被重算。
- 忘了缓存价，所有输入都按全价算，看板比实际账单贵。
- 重试的调用没记账，或者失败的调用没记账。只要厂商收费了就要记。
- Embedding、重排、语音这些非对话调用没进看板。
- 只看总额不看单 Run 分布，少数异常 Run 把平均值拉高也发现不了。

**面试这样答：**成本数据来自每次模型调用的 usage，网关统一成输入、缓存输入、输出三个数，流式调用在最后一个 chunk 取。费用用 Decimal 按带生效日期的价格表算，缓存命中的部分按缓存价。看板按租户、模型、Run 三个维度汇总，重点看成本趋势、最贵的 Run、缓存命中率和每次 Run 的调用次数。预算在任务开始前预估一次、每次调用后实时累加，80% 告警、100% 熔断或降级到便宜模型，月底以数据库对账。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day206_cost_board.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 255        # 打开这一天
node study-days/day.js 255 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day206_cost_board.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 21 | `def cost()` |
| 26 | `def usd()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Token 与成本看板：从 generation 记录里算钱，按租户 / 模型汇总，算缓存省了多少，检查预算
from collections import defaultdict
from decimal import ROUND_HALF_UP, Decimal
```

#### 第 2 段 · 原文件第 5～10 行

```python
# 示例价格（美元 / 百万 token），真实价格以厂商官网为准，存配置表，按生效日期取
PRICES = {
    "big-4o": {"input": Decimal("2.50"), "cached": Decimal("1.25"), "output": Decimal("10.00")},
    "mini": {"input": Decimal("0.15"), "cached": Decimal("0.075"), "output": Decimal("0.60")},
}
BUDGET = {"t-acme": Decimal("0.05"), "t-wuhan": Decimal("0.015")}  # 每个租户本周期预算（美元）
```

#### 第 3 段 · 原文件第 12～18 行

```python
# 每条记录 = 一个 generation span 的 usage（tenant, run, model, 输入, 其中命中缓存, 输出）
CALLS = [
    ("t-acme", "run-1", "big-4o", 12000, 8000, 800), ("t-acme", "run-1", "mini", 3000, 0, 200),
    ("t-acme", "run-2", "big-4o", 9000, 0, 1500), ("t-wuhan", "run-3", "mini", 40000, 30000, 2000),
    ("t-wuhan", "run-4", "big-4o", 2000, 0, 300), ("t-acme", "run-5", "mini", 5000, 4000, 100),
]
M = Decimal(1_000_000)
```

#### 第 4 段 · 原文件第 21～23 行

```python
def cost(model: str, inp: int, cached: int, out: int) -> Decimal:
    p = PRICES[model]
    return ((inp - cached) * p["input"] + cached * p["cached"] + out * p["output"]) / M
```

#### 第 5 段 · 原文件第 26～27 行

```python
def usd(x: Decimal) -> str:
    return "$" + str(x.quantize(Decimal("0.00001"), rounding=ROUND_HALF_UP))
```

#### 第 6 段 · 原文件第 30～41 行

```python
by_tenant: dict[str, Decimal] = defaultdict(Decimal)
by_model: dict[str, Decimal] = defaultdict(Decimal)
by_run: dict[str, Decimal] = defaultdict(Decimal)
saved = Decimal(0)
tokens = 0
for tenant, run, model, inp, cached, out in CALLS:
    c = cost(model, inp, cached, out)
    by_tenant[tenant] += c
    by_model[model] += c
    by_run[run] += c
    saved += cached * (PRICES[model]["input"] - PRICES[model]["cached"]) / M
    tokens += inp + out
```

#### 第 7 段 · 原文件第 43～56 行

```python
total = sum(by_tenant.values())
print(f"总 token {tokens}，总成本 {usd(total)}，缓存省下 {usd(saved)}")
print("== 按模型")
for model, c in sorted(by_model.items(), key=lambda kv: -kv[1]):
    share = int(c / total * 100)
    print(f"{model:<7} {usd(c):>9} {'█' * (share // 5):<20} {share}%")
print("== 最贵的 2 次 Run")
for run, c in sorted(by_run.items(), key=lambda kv: -kv[1])[:2]:
    print(run, usd(c))
print("== 预算检查")
for tenant, c in sorted(by_tenant.items()):
    ratio = c / BUDGET[tenant]
    state = "超预算，熔断新任务" if ratio >= 1 else ("告警：超过 80%" if ratio >= Decimal("0.8") else "正常")
    print(f"{tenant:<8} 已用 {usd(c)} / {usd(BUDGET[tenant])} ({int(ratio * 100)}%) -> {state}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
总 token 75900，总成本 $0.07953，缓存省下 $0.01255
== 按模型
big-4o   $0.07350 ██████████████████   92%
mini     $0.00603 █                    7%
== 最贵的 2 次 Run
run-2 $0.03750
run-1 $0.02857
== 预算检查
t-acme   已用 $0.06658 / $0.05000 (133%) -> 超预算，熔断新任务
t-wuhan  已用 $0.01295 / $0.01500 (86%) -> 告警：超过 80%
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，t-wuhan 的预算状态是？

- A. 正常
- B. 告警：超过 80%
- C. 超预算，熔断新任务

<details><summary>答案与解析</summary>

**正确答案：B**。已用 $0.01295，预算 $0.015，比例 86%，在 80% 到 100% 之间。

</details>

### 2. 先作答

# 第一条调用 ("big-4o", 输入 12000，其中缓存 8000，输出 800) 的费用？（单价：输入 2.50、缓存 1.25、输出 10.00 美元 / 百万 token）

- A. $0.03800
- B. $0.02800
- C. $0.03000

<details><summary>答案与解析</summary>

**正确答案：B**。(4000 × 2.50 + 8000 × 1.25 + 800 × 10.00) / 1,000,000 = (10000 + 10000 + 8000) / 1e6 = 0.028。按全价算就是 0.038，所以缓存价一定要算。

</details>

### 3. 先作答

# "最贵的 2 次 Run" 第一名是？

- A. run-1
- B. run-2
- C. run-3

<details><summary>答案与解析</summary>

**正确答案：B**。run-2 是 $0.03750：9000 输入全部没命中缓存，1500 输出都按 big-4o 价格。

</details>

### 4. 先作答

为什么不用 tiktoken 自己数 token 来计费？

- A. tiktoken 太慢
- B. 计费以厂商返回的 usage 为准，自己数的结果和厂商不一定一致，也算不出缓存命中
- C. tiktoken 不支持中文

<details><summary>答案与解析</summary>

**正确答案：B**。分词器只用来事前估算，比如判断是否超出上下文窗口。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 单次模型调用的费用怎么算？</summary>

(输入 − 缓存命中) × 输入价 + 缓存命中 × 缓存价 + 输出 × 输出价，用 Decimal，价格表带生效日期。

</details>

<details><summary>2. 预算控制怎么做？</summary>

任务开始前按预估检查一次，每次模型调用后实时累加（Redis），80% 告警、100% 熔断或降级，月底以数据库对账。

</details>

<details><summary>3. 成本看板最该看哪几项？</summary>

按模型的成本趋势、租户排行和预算使用率、单 Run 成本分布和 Top N、每 Run 调用次数、缓存命中率。

</details>

## 动手任务

运行今天的代码，然后：① 给 PRICES 加 `effective_from` 日期，CALLS 加调用日期，实现"按调用当天的价格算钱"，加一条调价前后的对比；② 加一个"每 Run 平均调用次数"指标；③ 给 `t-acme` 加降级逻辑：超过 100% 后新调用从 big-4o 换成 mini，打印降级后的预估成本；④ 写一段 SQL（SQLite 语法即可），从 `generations(tenant, run_id, model, input, cached, output, cost)` 表按租户和模型汇总。交付：代码 + 输出 + SQL。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我写了 YokeAgent 的 token 成本看板和预算检查（粘贴代码和输出）。请你扮演产品负责人兼财务，一次问我一个问题：某个租户的账单比 Langfuse 上看到的高怎么查、缓存命中率低怎么优化、预算熔断会不会误杀正在跑的重要任务、调价后历史账单怎么办、怎么向客户解释一次任务为什么花这么多钱。等我回答后点评并追问，不要直接给出答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 255 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day254](../Day254/README.md) ｜ [总目录](../INDEX.md) ｜ [Day256 →](../Day256/README.md)
