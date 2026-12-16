# Day 124 · Token 计数与成本计算

> 第 18 周 · 结构化输出与工具调用 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-23（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能在调用前估算 token、调用后按 usage 精确计算费用（含缓存命中），解释 Agent 多轮为什么越来越贵，并做预算拦截

**为什么值得学**：AI 应用的成本几乎全是 token 费用，老板和面试官都会问"一次请求多少钱、怎么控制"；YokeAgent 的用量统计、配额限流（第 19 周）和成本看板（第 37 周）都建立在今天的计算上

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 一次调用的费用怎么算？
2. Agent 多轮为什么越来越贵？怎么控？
3. 预算拦截怎么做？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 输入 / 输出 token | prompt_tokens 是你发过去的，completion_tokens 是模型生成的，**输出单价通常贵好几倍** |
| 缓存命中 cached tokens | 和之前请求前缀相同的输入部分，厂商按更低价格收费 |
| 推理 token | 推理模型内部思考用的 token，用户看不到，但按输出计费 |
| tiktoken | OpenAI 的分词库，可以在本地精确计算 OpenAI 模型的 token 数 |
| 预扣 | 调用前按最坏情况先占用额度，调用后按实际 usage 结算 |
| Decimal | Python 的精确十进制小数，算钱必须用它 |

**结论**：费用 = (未命中缓存的输入 × 输入价 + 命中缓存的输入 × 缓存价 + 输出 × 输出价) ÷ 100 万。**调用前估算只用来拦截，计费一律以 API 返回的 usage 为准**。Agent 每一轮都要重发完整历史，输入 token 是**累加**的，5 轮的总输入远大于最后一轮的长度。

**1. 怎么数 token**

| 方法 | 准确度 | 用在哪 |
| --- | --- | --- |
| API 返回的 usage | 精确 | 计费、统计、对账，唯一依据 |
| 厂商分词库（OpenAI 用 tiktoken） | 对该厂商精确 | 调用前裁剪历史、切片大小 |
| 字符数估算（今天的 estimate） | 粗略 | 多厂商网关的预检、预算拦截 |

- 每条消息还有几个格式 token 的开销（角色标记、分隔符），工具定义、Schema 也算输入，所以估算要留余量。
- 流式调用默认不返回 usage，要传 `stream_options={"include_usage": True}`，最后一个 chunk 带 usage（第 61 天提过）。
- 推理 token 在 `usage.completion_tokens_details.reasoning_tokens`，缓存命中在 `usage.prompt_tokens_details.cached_tokens`，字段名以厂商文档为准，网关要统一。

**2. 计费（今天代码，价格是虚构的）**

```
big-model：输入 4 元 / 百万，缓存 1 元 / 百万，输出 16 元 / 百万
1200 输入 + 300 输出            → (1200×4 + 300×16) / 1e6 = 0.009600 元
1500 输入（1024 命中）+ 200 输出 → (476×4 + 1024×1 + 200×16) / 1e6 = 0.006128 元
```

- 第二条输入更多却更便宜，因为大部分命中了缓存。**Prompt 缓存**通常要求前缀完全相同且达到一定长度（具体阈值以厂商为准），所以把 system、工具定义这些**不变的内容放最前面**，变化的用户输入放最后（第 19 周细讲）。
- 钱用 `Decimal` 并且显式 `quantize` 舍入，`0.1 + 0.2` 那种浮点误差在对账时会变成真实的差额。数据库里存"微元"整数或 NUMERIC 类型。

**3. Agent 的成本为什么涨得快**

代码里起始历史 800 token，每轮新增 500：5 轮分别发送 800、1300、1800、2300、2800，**累计输入 9000**，是最后一轮的 3 倍多。轮数翻倍，总输入接近翻 4 倍（平方增长）。控制手段：

1. 限制最大轮数和每轮输出长度。
2. 工具结果裁剪：大段返回只保留摘要（第 18 周）。
3. 历史压缩：旧轮次做摘要（第 23 周）。
4. 利用 Prompt 缓存：历史只追加不修改，前缀就能持续命中。
5. 简单步骤路由到小模型：同样的用量，mini-model 的费用不到大模型的十分之一。

**4. 预算拦截**

调用前按"估算输入 + 输出打满 max_tokens"算出最坏费用，加上今天已用的额度，超过就拒绝或降级到小模型；调用后按实际 usage 结算，多扣的退回。代码里同样的请求，大模型被拒绝，小模型放行，这就是网关里的"降级"。真实系统里额度计数放 Redis（第 229 天的原子操作），按租户和用户两级。

**在 YokeAgent 里**：每个 Step 记录 model、prompt_tokens、cached_tokens、completion_tokens、cost；Run 汇总总成本；租户有每日额度，超了返回 429 并提示升级套餐。

**面试这样答：**费用按输入、缓存命中的输入、输出三部分分别乘单价，输出通常贵好几倍，计费以 API 返回的 usage 为准，钱用 Decimal 计算。调用前我用厂商分词器或字符估算做预检，按输出打满 max_tokens 的最坏情况预扣额度，超了就拒绝或降级到小模型，调用后按实际用量结算。Agent 每轮重发完整历史，总输入随轮数接近平方增长，所以要限制轮数、裁剪工具结果、压缩旧历史，并把不变的 system 和工具定义放在前面提高缓存命中率。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day68_token_cost.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 124        # 打开这一天
node study-days/day.js 124 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day68_token_cost.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 12 | `def cost()` |
| 19 | `def estimate()` |
| 25 | `def estimate_messages()` |
| 49 | `def check_budget()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# Token 计数与成本：调用前估算、调用后按 usage 精确记账、多轮 Agent 的成本为什么涨得快
from decimal import ROUND_HALF_UP, Decimal
```

#### 第 2 段 · 原文件第 4～9 行

```python
# 每百万 token 的价格（元），数字是虚构的，真实价格以厂商官网为准
PRICES = {
    "big-model": {"input": Decimal("4.00"), "cached": Decimal("1.00"), "output": Decimal("16.00")},
    "mini-model": {"input": Decimal("0.30"), "cached": Decimal("0.075"), "output": Decimal("1.20")},
}
M = Decimal(1_000_000)
```

#### 第 3 段 · 原文件第 12～16 行

```python
def cost(model: str, prompt: int, completion: int, cached: int = 0) -> Decimal:
    p = PRICES[model]
    # 命中缓存的输入按缓存价算，其余输入按原价，输出单独算（输出通常贵好几倍）
    yuan = ((prompt - cached) * p["input"] + cached * p["cached"] + completion * p["output"]) / M
    return yuan.quantize(Decimal("0.000001"), rounding=ROUND_HALF_UP)  # 钱用 Decimal，别用 float
```

#### 第 4 段 · 原文件第 19～22 行

```python
def estimate(text: str) -> int:
    # 调用前的粗估：中文约 1 字 1 token，英文约 4 个字符 1 token；精确值以 API 返回的 usage 为准
    cjk = sum(1 for ch in text if "\u4e00" <= ch <= "\u9fff")
    return cjk + (len(text) - cjk + 3) // 4
```

#### 第 5 段 · 原文件第 25～26 行

```python
def estimate_messages(messages: list[dict]) -> int:
    return sum(estimate(m["content"]) + 4 for m in messages) + 3  # 每条消息有几个格式 token 的开销
```

#### 第 6 段 · 原文件第 29～31 行

```python
msgs = [{"role": "system", "content": "你是 YokeAgent 的周报助手"},
        {"role": "user", "content": "根据下面的提交记录写周报：feat: add redis cache; fix: jwt exp"}]
print("调用前估算输入 token:", estimate_messages(msgs))
```

#### 第 7 段 · 原文件第 33～36 行

```python
# 调用后按 API 返回的 usage 记账（prompt_tokens_details.cached_tokens 是缓存命中的部分）
usages = [("big-model", 1200, 300, 0), ("big-model", 1500, 200, 1024), ("mini-model", 1500, 200, 0)]
for model, p, c, cached in usages:
    print(f"{model:<10} 输入 {p}（缓存 {cached}）输出 {c} -> {cost(model, p, c, cached)} 元")
```

#### 第 8 段 · 原文件第 38～44 行

```python
# Agent 每一轮都要把完整历史重新发一遍：每轮新增 500 token，输入 token 是累加的
history, total_prompt = 800, 0
for step in range(1, 6):
    total_prompt += history
    print(f"第 {step} 轮 发送 {history} token，累计输入 {total_prompt}")
    history += 500
print("5 轮累计成本:", cost("big-model", total_prompt, 5 * 200), "元")
```

#### 第 9 段 · 原文件第 46 行

```python
DAILY_BUDGET = Decimal("0.05")  # 每个用户每天的额度
```

#### 第 10 段 · 原文件第 49～51 行

```python
def check_budget(spent: Decimal, model: str, est_prompt: int, max_output: int) -> str:
    worst = cost(model, est_prompt, max_output)  # 按最坏情况（输出打满 max_tokens）预扣
    return "放行" if spent + worst <= DAILY_BUDGET else f"拒绝：预计 {worst} 元，今天已用 {spent} 元"
```

#### 第 11 段 · 原文件第 54～56 行

```python
print(check_budget(Decimal("0.01"), "big-model", 2000, 1000))
print(check_budget(Decimal("0.04"), "big-model", 2000, 1000))
print(check_budget(Decimal("0.04"), "mini-model", 2000, 1000))
```

### 参考输出（你的程序最后应该打印出这些）

```text
调用前估算输入 token: 42
big-model  输入 1200（缓存 0）输出 300 -> 0.009600 元
big-model  输入 1500（缓存 1024）输出 200 -> 0.006128 元
mini-model 输入 1500（缓存 0）输出 200 -> 0.000690 元
第 1 轮 发送 800 token，累计输入 800
第 2 轮 发送 1300 token，累计输入 2100
第 3 轮 发送 1800 token，累计输入 3900
第 4 轮 发送 2300 token，累计输入 6200
第 5 轮 发送 2800 token，累计输入 9000
5 轮累计成本: 0.052000 元
放行
拒绝：预计 0.024000 元，今天已用 0.04 元
放行
```

## 自测题（先作答，再点开答案）

### 1. 先作答

print(cost("big-model", 1500, 200, cached=1024))   # 今天代码的价格表

- A. 0.009200 元
- B. 0.006128 元
- C. 0.004224 元

<details><summary>答案与解析</summary>

**正确答案：B**。(476×4 + 1024×1 + 200×16) / 1e6 = 0.006128；命中缓存的 1024 个按 1 元 / 百万计。

</details>

### 2. 看代码，猜输出

```python
# 起始 800 token，每轮新增 500，跑 5 轮
print(total_prompt)
```

- A. 2800
- B. 9000
- C. 4000

<details><summary>答案与解析</summary>

**正确答案：B**。每轮都重发完整历史：800 + 1300 + 1800 + 2300 + 2800 = 9000。

</details>

### 3. 先作答

计费和对账应该以什么为准？

- A. 调用前用字符数估算的值
- B. API 返回的 usage
- C. 前端统计的字数

<details><summary>答案与解析</summary>

**正确答案：B**。估算只用于预检和拦截，usage 才是厂商实际收费的依据。

</details>

### 4. 先作答

print(0.1 + 0.2 == 0.3)

- A. True
- B. False

<details><summary>答案与解析</summary>

**正确答案：B**。二进制浮点无法精确表示 0.1，所以金额要用 Decimal 或整数分 / 微元。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 一次调用的费用怎么算？</summary>

(未命中缓存输入 × 输入价 + 缓存命中 × 缓存价 + 输出 × 输出价) ÷ 100 万；以 usage 为准，用 Decimal。

</details>

<details><summary>2. Agent 多轮为什么越来越贵？怎么控？</summary>

每轮重发完整历史，总输入近似平方增长；限轮数、裁剪工具结果、压缩历史、提高缓存命中、简单步骤用小模型。

</details>

<details><summary>3. 预算拦截怎么做？</summary>

调用前按估算输入 + 输出打满 max_tokens 预扣，超额拒绝或降级小模型；调用后按实际 usage 结算退差。

</details>

## 动手任务

在今天代码基础上：① 写 `Ledger` 类，按 (tenant_id, user_id) 累计当天费用，提供 `reserve(est)` 预扣和 `settle(reserved, actual)` 结算；② 模拟 3 次调用（其中 1 次实际用量比预估少），打印每次的预扣、实际和余额；③ 把第 3 部分的 5 轮 Agent 改成"第 3 轮起把旧历史压缩成 300 token 的摘要"，对比累计输入。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我写了 token 估算、按 usage 计费和预算拦截的代码（粘贴代码）。请你扮演一位关注成本的技术负责人，问我：一次请求的费用构成、为什么不能用估算值计费、Agent 成本平方增长的原因和对策、Prompt 缓存怎么提高命中率、额度在分布式环境下怎么扣。一次一个问题，我答完你只指出漏洞，不直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 124 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day123](../Day123/README.md) ｜ [总目录](../INDEX.md) ｜ [Day125 →](../Day125/README.md)
