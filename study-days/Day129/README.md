# Day 129 · Fallback 与模型路由

> 第 19 周 · 模型网关 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-28（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计模型路由规则和 Fallback 链，并用熔断器让持续故障的模型暂时下线

**为什么值得学**：单一模型一挂整个产品就挂；路由决定成本和效果，Fallback 和熔断决定可用性。面试问"模型网关怎么做高可用"，答的就是这三件事

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 模型路由一般看哪些维度？
2. Fallback 什么时候切、什么时候不切？
3. 熔断器的三种状态怎么转换？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 模型路由 | 按任务类型、上下文长度、租户套餐等规则，决定这次请求用哪个模型 |
| Fallback 降级链 | 主模型失败就按顺序换下一个，全失败再返回友好提示 |
| 熔断器 Circuit Breaker | 某个上游连续失败就先"拉闸"一段时间，期间直接跳过它，不再浪费请求 |
| closed / open / half_open | 熔断器三种状态：正常放行 / 拉闸跳过 / 到点后放一个探测请求试试 |
| 上下文窗口 | 模型一次能接收的最大 token 数，请求超过它直接报错 |
| 语义路由 | 用一个小模型或 Embedding 先判断问题类型，再选模型 |

**结论**：路由回答"该用谁"，Fallback 回答"它挂了用谁"，熔断回答"它一直挂着还要不要试"。三者组合，网关才能在某家模型故障时自动绕开，用户基本无感。

**1. 路由规则怎么定**

| 维度 | 规则举例 |
| --- | --- |
| 任务类型 | 分类、抽取、改写用小模型；写代码、复杂推理用大模型 |
| 上下文长度 | 估算的输入 token × 1.2（给输出留余量）超过窗口的模型直接剔除 |
| 能力要求 | 要工具调用、要 JSON Schema 输出、要看图，就只选支持的模型 |
| 租户套餐 | 免费用户只能用小模型；企业客户可以指定私有部署的模型 |
| 合规 | 某些客户数据不能出境，只能路由到国内厂商或本地模型 |

路由的输出不是一个模型，而是一条**候选链**，比如 `["large", "small", "long"]`，后面的 Fallback 按这个顺序试。今天代码里 `chat 900k` 返回空列表，说明没有模型装得下，这时不该硬调，而是先压缩上下文（第 23 周）或直接告诉用户。

**2. Fallback 的规则**

- **只对"换个模型可能就好了"的错误切换**：超时、5xx、429。400 参数错换了模型多半也错；但"上下文太长"可以切到窗口更大的模型。
- **先重试再切换**：同一个模型按昨天的策略重试 1～2 次，仍失败再切下一个；总时间预算由整条链共享。
- **切换要留痕**：响应里带实际使用的模型名，日志和 Trace 记录"从 A 切到 B，原因是 503"，方便算故障率和对账。
- **注意效果差异**：备用模型的提示词效果可能不一样，重要场景的提示词要在备用模型上也跑过评测（第 22 周）。

**3. 熔断器**

```
closed ──连续失败 3 次──▶ open ──过 30 秒──▶ half_open
  ▲                                         │
  └──────────── 探测成功 ◀──────────────────┤
                 探测失败 ──▶ 重新 open ─────┘
```

没有熔断时，一个挂掉的模型每次都要等超时（可能 30 秒）才切到备用，所有用户都慢。熔断后直接跳过，延迟回到正常。今天代码里 t=3s 和 t=10s 都直接"熔断跳过"；t=33s 进入 half_open，放一个请求去探测，成功后回到 closed。生产实现还会按"时间窗口内的错误率"判断，而不是简单数连续失败次数，并且熔断状态要放 Redis，让多个网关实例共享。前端类比：接口连续报错时前端先显示降级 UI，隔一段时间再自动重试。

**4. 更进一步的路由**

- **加权 / 灰度**：新模型先分 5% 流量，看评测指标和投诉率再放量。
- **按健康度和延迟动态选**：同一个模型在两家云上都有，选最近 1 分钟 P95 延迟低的那家。
- **语义路由 / 小模型路由**：先用便宜模型判断问题难度，简单的直接回答，难的交给大模型（第 39 周"小模型路由"会深入）。

**在 YokeAgent 里**：Agent 配置写 `model: auto` 和能力要求（要工具调用），网关按规则生成候选链；规划步骤用大模型，摘要、分类这类子步骤路由到小模型省钱。

**面试这样答：**网关先按任务类型、上下文长度、能力要求和租户套餐算出一条候选模型链，窗口装不下的直接剔除。调用时每个模型先重试一两次，超时、5xx、429 再按链切换到下一个，参数错误不切换，切换过程记进日志和 Trace。每个上游有熔断器，连续失败或错误率超阈值就打开，期间直接跳过，过一段时间进入半开放一个探测请求，成功就恢复。这样某家模型故障时，用户最多感觉到几次慢请求，之后网关直接绕开它。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day73_fallback.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 129        # 打开这一天
node study-days/day.js 129 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day73_fallback.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `def route()` |
| 17 | `class Breaker` |
| 21 | `def state()` |
| 25 | `def record()` |
| 35 | `class Gateway` |
| 38 | `def chat()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 模型路由 + Fallback 链 + 熔断器：选对模型，挂了自动换，连续失败就先别打它
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 4～6 行

```python
MODELS = {  # 名称: (上下文窗口, 每百万输入 token 的示例价格)
    "small": (32_000, 1), "large": (128_000, 10), "long": (1_000_000, 15),
}
```

#### 第 3 段 · 原文件第 9～13 行

```python
def route(task: str, prompt_tokens: int) -> list[str]:
    # 规则路由：简单任务用便宜模型，窗口不够的直接跳过，返回按优先级排的候选链
    prefer = {"classify": ["small", "large"], "code": ["large", "long"], "chat": ["large", "small"]}[task]
    chain = [m for m in prefer + ["long"] if MODELS[m][0] >= prompt_tokens * 1.2]  # 留 20% 给输出
    return list(dict.fromkeys(chain))  # 去重且保持顺序
```

#### 第 4 段 · 原文件第 16～31 行

```python
@dataclass
class Breaker:
    """熔断器：closed 正常 → 连续失败 3 次 open（30s 内直接跳过）→ 到点 half_open 放一个探测请求"""
    fails: int = 0
    opened_at: float | None = None
    def state(self, now: float) -> str:
        if self.opened_at is None:
            return "closed"
        return "half_open" if now - self.opened_at >= 30 else "open"
    def record(self, ok: bool, now: float) -> None:
        if ok:
            self.fails, self.opened_at = 0, None
        else:
            self.fails += 1
            if self.fails >= 3 or self.opened_at is not None:  # half_open 探测失败立刻再打开
                self.opened_at = now
```

#### 第 5 段 · 原文件第 34～49 行

```python
@dataclass
class Gateway:
    health: dict[str, bool]                      # 假上游：True 正常，False 返回 503
    breakers: dict[str, Breaker] = field(default_factory=lambda: {m: Breaker() for m in MODELS})
    def chat(self, task: str, tokens: int, now: float) -> str:
        tried = []
        for m in route(task, tokens):
            st = self.breakers[m].state(now)
            if st == "open":
                tried.append(f"{m}(熔断跳过)")
                continue
            ok = self.health[m]
            self.breakers[m].record(ok, now)
            if ok:
                return " → ".join(tried + [f"{m}({st} 成功)"])
            tried.append(f"{m}(503)")
```

#### 第 6 段 · 原文件第 50 行

```python
        return " → ".join(tried + ["全部失败，返回降级提示"])
```

#### 第 7 段 · 原文件第 53～61 行

```python
print("classify 2k:", route("classify", 2_000))
print("code 200k:", route("code", 200_000))
print("chat 900k:", route("chat", 900_000))
gw = Gateway(health={"small": True, "large": False, "long": True})
for t in [0, 1, 2, 3, 10]:
    print(f"t={t:>2}s", gw.chat("chat", 5_000, now=t))
gw.health["large"] = True  # 上游恢复
print("t=33s", gw.chat("chat", 5_000, now=33), "| large 状态:", gw.breakers["large"].state(33))
print("t=34s", gw.chat("chat", 5_000, now=34), "| large 状态:", gw.breakers["large"].state(34))
```

### 参考输出（你的程序最后应该打印出这些）

```text
classify 2k: ['small', 'large', 'long']
code 200k: ['long']
chat 900k: []
t= 0s large(503) → small(closed 成功)
t= 1s large(503) → small(closed 成功)
t= 2s large(503) → small(closed 成功)
t= 3s large(熔断跳过) → small(closed 成功)
t=10s large(熔断跳过) → small(closed 成功)
t=33s large(half_open 成功) | large 状态: closed
t=34s large(closed 成功) | large 状态: closed
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# MODELS 窗口：small 32k、large 128k、long 1M，预留 20% 给输出
print(route("code", 200_000))
```

- A. ['large', 'long']
- B. ['long']
- C. []

<details><summary>答案与解析</summary>

**正确答案：B**。200k × 1.2 = 240k，超过 large 的 128k，只剩窗口 1M 的 long。

</details>

### 2. 看代码，猜输出

```python
# large 一直 503，熔断阈值连续 3 次，open 持续 30 秒
# t=0、1、2 各请求一次后，t=10 再请求，large 的处理是？
```

- A. 再试一次 large，失败后切 small
- B. 直接跳过 large（熔断中），用 small
- C. 返回 503 给用户

<details><summary>答案与解析</summary>

**正确答案：B**。第 3 次失败时熔断器打开，30 秒内直接跳过，t=10 输出 large(熔断跳过) → small。

</details>

### 3. 先作答

主模型返回 400：messages 格式错误。网关应该？

- A. 切到备用模型
- B. 直接把错误返回给调用方
- C. 无限重试

<details><summary>答案与解析</summary>

**正确答案：B**。参数错误是请求本身的问题，换模型大概率还是错，直接返回让调用方修。

</details>

### 4. 先作答

熔断器 half_open 状态的作用是？

- A. 永久下线这个模型
- B. 放少量探测请求，成功就恢复、失败就重新打开
- C. 把流量平分给所有模型

<details><summary>答案与解析</summary>

**正确答案：B**。半开状态用一个真实请求试探上游是否恢复，避免一恢复就被全部流量打挂。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 模型路由一般看哪些维度？</summary>

任务类型、上下文长度（含输出余量）、能力要求（工具调用 / 结构化输出 / 多模态）、租户套餐、合规要求；输出是一条候选链。

</details>

<details><summary>2. Fallback 什么时候切、什么时候不切？</summary>

超时、5xx、429 先重试再切下一个；400 参数错不切；上下文超长可以切到窗口更大的模型；切换要记录原因。

</details>

<details><summary>3. 熔断器的三种状态怎么转换？</summary>

closed 连续失败或错误率超阈值 → open 直接跳过 → 冷却时间到 → half_open 放探测请求，成功回 closed，失败回 open。

</details>

## 动手任务

在今天代码上加两个能力：① 给 `route` 加 `need_tools: bool` 参数，假设 `small` 不支持工具调用，需要工具时把它剔除；② 把熔断判断从"连续失败 3 次"改成"最近 10 次请求里失败率 ≥ 50% 且至少 4 次请求"（用 `collections.deque(maxlen=10)` 记录结果）。交付：代码 + 输出，输出里要能看到熔断在第几次请求打开。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学模型网关的路由、Fallback 和熔断，下面是我的实现（粘贴代码）。请你扮演系统设计面试官，给我一个场景："主力模型厂商在晚高峰大面积 503，持续 20 分钟"，让我讲网关会发生什么、用户会看到什么。根据我的回答追问熔断状态多实例共享、备用模型效果差异、切换后的成本变化。一次一个问题，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 129 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day128](../Day128/README.md) ｜ [总目录](../INDEX.md) ｜ [Day130 →](../Day130/README.md)
