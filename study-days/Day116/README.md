# Day 116 · 手写 Agent Loop（下）：步数、预算与超时

> 第 17 周 · Agent 入门 ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-08（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：给 Agent Loop 加上步数上限、token 预算和总超时三道闸，停下时返回已有结果和明确的停止原因

**为什么值得学**：Agent 最常见的线上事故是"跑不停、烧钱、卡死"；面试官问"怎么防止 Agent 无限循环"，标准答案就是这三道闸加停止原因

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 怎么防止 Agent 无限循环、烧钱、卡死？
2. 软预算和硬预算的区别？
3. 为什么测试里要用假时钟？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| max_steps | 最多调用几次模型（也叫 max_turns、recursion_limit），防止一直不交卷 |
| token 预算 | 这次任务最多花多少 token，防止上下文越滚越大把钱烧光 |
| 总超时 deadline | 整个任务的截止时间点，不是每一步各算各的 |
| stop_reason | 停止原因：completed / max_steps / token_budget / timeout，给前端和监控用 |
| 部分结果 partial | 没跑完时已经拿到的工具结果，也要还给调用方 |
| 假时钟 | 把"当前时间"做成可注入的对象，测试里手动拨动，结果可复现 |

**结论**：Agent 必须有**三道闸**：步数、token、时间，任何一道触发都要**立即停下、带上已有结果、写清停止原因**，而不是抛一个 500。三道闸防的是不同的问题，缺一不可。

**1. 三道闸各防什么**

| 闸 | 防什么 | 今天代码里的例子 |
| --- | --- | --- |
| 步数上限 | 模型一直换着参数调工具，不交卷 | 一直翻页搜索，第 8 步被拦下 |
| token 预算 | 单步不多但历史越滚越长；工具返回超大结果 | 每步 800 token，预算 2000，第 4 步前被拦下 |
| 总超时 | 模型或工具很慢，用户等不了 | 每步 7 秒，总 30 秒，第 5 步时间不够 |

只设步数不够：3 步也可能因为一个工具返回 10 万字而烧掉几十万 token。只设超时也不够：模型很快，但每一步都在原地打转。

**2. 检查放在哪里**

- **每次调模型之前**检查预算和剩余时间：已经超了就不要再发请求，钱是在发请求那一刻花出去的。
- **超时要往下传**：单次模型调用的 timeout 用"剩余总时间"，不要每次都给固定 60 秒，否则总超时形同虚设。这和前端用一个 `AbortSignal.timeout()` 贯穿整条请求链是一个思路。
- 生产环境用 asyncio 写法：`async with asyncio.timeout(remaining):` 包住模型调用和工具调用（第 4 周学过）。

**3. 注意输出里的 tokens=2400（预算明明是 2000）**：因为是"调用前检查"，第 3 步前只花了 1600，没超，放行后这一步又花了 800。这叫**软预算**，会超出最多一步的量。要做**硬预算**，调用前先估算"本次输入 token + max_tokens"，并把 max_tokens 设成 `min(上限, 剩余预算 - 输入)`。面试时主动说出这个差别很加分。

**4. 停下之后怎么办**

- **返回结构化结果**：`RunResult(stop_reason, answer, steps, tokens, partial)`。前端据此显示"已查到 4 条资料，因超时未完成，可继续"，而不是一个报错弹窗。
- **收尾轮**（可选）：步数快用完时，最后一轮不再提供工具（OpenAI 接口里 `tool_choice="none"`），提示模型"根据已有信息给出结论"。代价是多一次调用，好处是用户拿到的是总结而不是半截日志。
- **用户主动取消**：每步开始前检查取消标志，和三道闸走同一个出口，stop_reason 记为 cancelled。

**5. 为什么用假时钟**：如果用 `time.time()` 判断超时，测试要真的等 30 秒，而且机器忙时结果会变。把时钟作为参数注入，测试里每次模型调用拨快 7 秒，结果 100% 可复现，和前端的 `jest.useFakeTimers()` 一样。M17 的 5 个测试都靠它。

**6. 框架里对应的东西**：OpenAI Agents SDK 的 `Runner.run(agent, input, max_turns=...)` 超过轮数抛 `MaxTurnsExceeded`；LangGraph 用 `recursion_limit` 限制图的执行步数。它们默认只管步数，token 预算和总超时基本要自己做，这正是自研 Runtime 的价值之一。

**在 YokeAgent 里**：三道闸的阈值放在 Agent 配置里（不同 Agent 不同，客服 Agent 8 步 / 30 秒，研发 Agent 50 步 / 20 分钟），租户级还有每日 token 配额（第 11 周的网关配额）。runs 表记录 stop_reason，看板上按停止原因统计，timeout 占比突然变高就说明某个工具变慢了。

**面试这样答：**我给 Agent 设三道闸：最大步数防原地打转，token 预算防上下文和工具结果把钱烧光，总超时防模型或工具太慢。每次调模型前检查预算和剩余时间，单次调用的超时用剩余总时间；如果要硬预算，就预估输入 token 并动态设置 max_tokens。任何一道触发都返回结构化结果：停止原因、已完成步数、花了多少 token 和已拿到的部分结果，前端据此提示用户继续或调整。时钟做成可注入的，测试才能稳定复现。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day116_limits.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 116        # 打开这一天
node study-days/day.js 116 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day116_limits.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `class FakeClock` |
| 6 | `def __init__()` |
| 8 | `def now()` |
| 11 | `class FakeLLM` |
| 13 | `def __init__()` |
| 15 | `def chat()` |
| 27 | `class RunResult` |
| 35 | `def run()` |
| 38 | `def done()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 手写 Agent Loop（下）：步数上限、token 预算、总超时，停下时返回已有结果和停止原因
import json
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 5～9 行

```python
class FakeClock:  # 假时钟：时间只在"模型调用"时前进，输出完全确定
    def __init__(self):
        self.t = 0.0
    def now(self) -> float:
        return self.t
```

#### 第 3 段 · 原文件第 11～24 行

```python
class FakeLLM:
    """每次调用返回 (回复, 本次消耗 token, 本次耗时秒)；answer_at 轮之前一直翻页搜索"""
    def __init__(self, clock: FakeClock, answer_at: int, latency: float = 2.0):
        self.clock, self.answer_at, self.latency, self.n = clock, answer_at, latency, 0
    def chat(self, messages: list[dict], timeout: float) -> tuple[dict, int]:
        self.n += 1
        if self.latency > timeout:  # 真实代码里是 httpx / asyncio.wait_for 抛超时
            self.clock.t += timeout
            raise TimeoutError
        self.clock.t += self.latency
        if self.n >= self.answer_at:
            return {"content": "找到 3 篇相关文档，结论是……", "tool_calls": []}, 300
        call = {"id": f"c{self.n}", "function": {"name": "search", "arguments": json.dumps({"page": self.n})}}
        return {"content": None, "tool_calls": [call]}, 800
```

#### 第 4 段 · 原文件第 26～33 行

```python
@dataclass
class RunResult:
    stop_reason: str            # completed / max_steps / token_budget / timeout
    answer: str | None
    steps: int
    tokens: int
    elapsed: float
    partial: list[str] = field(default_factory=list)  # 已经拿到的工具结果，超限时也要还给调用方
```

#### 第 5 段 · 原文件第 35～50 行

```python
def run(llm: FakeLLM, clock: FakeClock, max_steps=8, token_budget=5000, total_timeout=30.0) -> RunResult:
    start, tokens, partial = clock.now(), 0, []
    msgs: list[dict] = [{"role": "user", "content": "帮我查资料"}]
    def done(reason: str, answer=None, step=0) -> RunResult:
        return RunResult(reason, answer, step, tokens, clock.now() - start, partial)
    for step in range(1, max_steps + 1):
        remaining = total_timeout - (clock.now() - start)
        if remaining <= 0:
            return done("timeout", step=step - 1)
        if tokens >= token_budget:  # 调用前检查：已经花超了就不再发请求
            return done("token_budget", step=step - 1)
        try:
            reply, used = llm.chat(msgs, timeout=remaining)  # 单次调用的超时 = 剩余总时间
        except TimeoutError:
            return done("timeout", step=step)
        tokens += used
```

#### 第 6 段 · 原文件第 51～58 行

```python
        msgs.append(reply)
        if not reply["tool_calls"]:
            return done("completed", reply["content"], step)
        for c in reply["tool_calls"]:
            out = f"第 {json.loads(c['function']['arguments'])['page']} 页结果"
            partial.append(out)
            msgs.append({"role": "tool", "tool_call_id": c["id"], "content": out})
    return done("max_steps", step=max_steps)
```

#### 第 7 段 · 原文件第 60～71 行

```python
cases = {
    "正常完成": dict(answer_at=3),
    "步数上限": dict(answer_at=99, budget=100_000),
    "token 预算": dict(answer_at=99, budget=2000),
    "总超时": dict(answer_at=99, latency=7.0),
}
for name, cfg in cases.items():
    clock = FakeClock()
    llm = FakeLLM(clock, cfg["answer_at"], cfg.get("latency", 2.0))
    r = run(llm, clock, token_budget=cfg.get("budget", 5000))
    print(f"[{name}] {r.stop_reason}: steps={r.steps} tokens={r.tokens} "
          f"elapsed={r.elapsed:.0f}s partial={len(r.partial)} answer={r.answer}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
[正常完成] completed: steps=3 tokens=1900 elapsed=6s partial=2 answer=找到 3 篇相关文档，结论是……
[步数上限] max_steps: steps=8 tokens=6400 elapsed=16s partial=8 answer=None
[token 预算] token_budget: steps=3 tokens=2400 elapsed=6s partial=3 answer=None
[总超时] timeout: steps=5 tokens=3200 elapsed=30s partial=4 answer=None
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，"token 预算"那一行
# 预算是 2000，打印出来的 tokens 是多少？
```

- A. 2000
- B. 1600
- C. 2400

<details><summary>答案与解析</summary>

**正确答案：C**。调用前检查：第 3 步前只花了 1600，放行后又花 800，变成 2400，第 4 步前才拦下。这是软预算。

</details>

### 2. 看代码，猜输出

```python
# "总超时"那一行：每步 7 秒，总超时 30 秒
# partial 有几条？
```

- A. 4
- B. 5
- C. 30

<details><summary>答案与解析</summary>

**正确答案：A**。前 4 步共 28 秒，各拿到 1 条结果；第 5 步剩 2 秒不够 7 秒，调用超时，停在 timeout。

</details>

### 3. 先作答

单次模型调用的超时应该设成多少？

- A. 固定 60 秒
- B. 剩余总时间（deadline - now）
- C. 不设，靠总超时兜底

<details><summary>答案与解析</summary>

**正确答案：B**。超时要随调用链往下传，每次都给固定 60 秒，总超时就失效了。

</details>

### 4. 先作答

任务触发了步数上限，API 应该怎么返回？

- A. 抛 500，让前端显示"服务异常"
- B. 返回 stop_reason=max_steps、已完成步数和部分结果
- C. 静默返回空字符串

<details><summary>答案与解析</summary>

**正确答案：B**。停下不等于失败，结构化的停止原因和部分结果让前端可以提示用户继续或调整。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 怎么防止 Agent 无限循环、烧钱、卡死？</summary>

三道闸：最大步数、token 预算、总超时；每次调模型前检查，触发后返回停止原因和部分结果。

</details>

<details><summary>2. 软预算和硬预算的区别？</summary>

软预算是调用前检查已花费，可能超出一步；硬预算先估算输入 token 并把 max_tokens 设为剩余预算，保证不超。

</details>

<details><summary>3. 为什么测试里要用假时钟？</summary>

真实时间受机器负载影响且要真等；注入时钟后手动拨动，超时测试快且 100% 可复现。

</details>

## 动手任务

在今天的代码上：① 加一个 `cancelled` 停止原因：传入一个 `should_cancel(step) -> bool` 回调，第 3 步时返回 True；② 把 token 预算改成硬预算：给 FakeLLM.chat 加 `max_tokens` 参数，每步消耗取 `min(800, max_tokens)`，让"token 预算"那一行最终 tokens 不超过 2000；③ 写出 5 种停止原因各自前端该显示的一句提示文案。交付：代码、输出和文案表。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我给手写的 Agent Loop 加了步数上限、token 预算和总超时（粘贴代码）。请你扮演面试官，从"怎么防止 Agent 无限循环"开始连环追问：三道闸各防什么、检查放在哪、软硬预算、超时怎么传递、停下后怎么返回。一次只问一个问题，我回答后再追问下一层，不要直接给答案，最后指出我最薄弱的一点。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 116 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day115](../Day115/README.md) ｜ [总目录](../INDEX.md) ｜ [Day117 →](../Day117/README.md)
