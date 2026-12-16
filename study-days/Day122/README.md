# Day 122 · 并行工具调用与错误回传

> 第 18 周 · 结构化输出与工具调用 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-21（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能并发执行模型一次返回的多个工具调用，按调用顺序交回结果，并把超时、异常、参数错误转成结构化错误回传给模型

**为什么值得学**：并行工具调用能把 Agent 的一步耗时从"各工具之和"降到"最慢那个"；工具出错时不崩、让模型自己修正，是 Agent 稳定性的关键，也是 M18 的验收项

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 并行工具调用怎么执行？
2. 工具出错了怎么处理？
3. 什么时候不该并行？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 并行工具调用 | 模型一次返回多个 tool_calls，比如同时查 3 个运行的状态 |
| parallel_tool_calls | OpenAI 接口参数，设为 false 时模型一次最多只调一个工具 |
| 错误回传 | 工具失败时不抛给用户，而是把错误作为 tool 消息内容交给模型 |
| 可重试 retryable | 标明这个错误再试一次可能成功（超时）还是改参数才行（找不到） |
| 结果顺序 | asyncio.gather 的返回顺序 = 传参顺序，和谁先完成无关 |

**结论**：模型一次返回多个 tool_calls 时，它们之间**默认互不依赖**，用 `asyncio.gather` 并发执行，每个工具单独加超时；任何一个失败都**转成结构化错误**放进对应的 tool 消息，**每个 tool_call_id 都必须有回应**。模型看到错误后自己决定：换参数重试、换工具、还是告诉用户做不了。

**1. 今天代码的执行过程**

| 调用 | 结果 | 回传内容 |
| --- | --- | --- |
| c1 get_run(run_1) | 0.15 秒后成功 | `{"ok": true, "status": "succeeded"}` |
| c2 get_run(run_9) | 找不到 | `ValueError: 找不到 run_9，可用的有 run_1、run_2`，不可重试 |
| c3 divide(1, 0) | 除零 | `ZeroDivisionError`，不可重试 |
| c4 search_docs | 要 2 秒，超过 0.8 秒的超时 | `超过 0.8s 未返回`，可重试 |

完成顺序是 c3 → c2 → c1 → c4，但 `gather` 返回的结果仍是 c1、c2、c3、c4 的顺序。第 2 轮假模型读到"找不到 run_9，可用的有 run_1、run_2"，自己改成查 run_2，成功了。这就是错误信息要**写给模型看**的原因：说清哪里错、怎么改。

**2. 并发执行的写法**

```
async def run_one(call, timeout=0.8):
    try:
        result = await asyncio.wait_for(TOOLS[name](**args), timeout)
        content = {"ok": True, **result}
    except TimeoutError:                 # 3.11 起 asyncio.TimeoutError 就是内置 TimeoutError
        content = {"ok": False, "error": "...超时", "retryable": True}
    except Exception as e:               # 只接 Exception，不吞 CancelledError
        content = {"ok": False, "error": f"{type(e).__name__}: {e}", "retryable": False}
    return {"role": "tool", "tool_call_id": call["id"], "content": json.dumps(content)}

results = await asyncio.gather(*(run_one(c) for c in calls))
```

- 这里用 `gather` 而不是 `TaskGroup`：一个工具失败不应该取消其他工具（和第 209 天 M30 执行器的理由一样）。异常已经在 `run_one` 里转成结果，gather 不会收到异常。
- 工具很多时加 `Semaphore` 限制同时执行的个数，防止把下游数据库打爆（第 208 天）。
- 同步的工具函数（比如用了同步数据库驱动）用 `asyncio.to_thread` 包一下，别阻塞事件循环。
- 前端类比：就是 `Promise.allSettled`，每个结果都要处理，失败的也要渲染出来。

**3. 什么时候不能并行**

- **有依赖**：第二个调用要用第一个的结果（先查用户 id，再查订单），模型一般会分两轮调；如果它在同一轮给了，说明工具设计有问题。
- **有副作用**：两个调用都写同一条数据、或者"扣款 + 发货"这种要按顺序的操作，可以设 `parallel_tool_calls=False`，或在工具层面标记"写工具串行执行"。
- 重试有副作用的工具前要考虑幂等（第 233 天的幂等键）。

**4. 错误回传的设计原则**

1. **永远回传，不要抛**：工具异常抛出去，整个对话就挂了；回传给模型，它往往能自己恢复。
2. **写给模型看**：说清哪个参数错、合法值是什么，比只给一个错误码有用得多。
3. **不要泄露内部信息**：堆栈、SQL、内部地址不要原样交给模型，它可能直接复述给用户。
4. **标明能否重试**，并在循环里限制总重试次数，防止模型反复调用同一个失败工具。

**在 YokeAgent 里**：每个工具调用是一个子 Step，状态有 succeeded / failed / timeout；Trace 里能看到同一轮的多个工具是并行的（第 37 周可观测性）。

**面试这样答：**模型一次返回多个 tool_calls 时我默认它们互不依赖，用 asyncio.gather 并发执行，每个工具单独 wait_for 超时，必要时用 Semaphore 限流，这样一步的耗时取决于最慢的工具。异常在每个任务内部捕获，转成带 ok、error、retryable 的结构化结果，作为对应 tool_call_id 的 tool 消息交回，每个调用都必须有回应，gather 保证结果顺序和调用顺序一致。错误信息写给模型看，说明哪里错、合法值是什么，但不泄露堆栈和 SQL；有副作用或有依赖的工具关掉并行或串行执行，循环里限制总重试次数。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day66_parallel_tools.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 122        # 打开这一天
node study-days/day.js 122 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day66_parallel_tools.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `def get_run()` |
| 16 | `def divide()` |
| 21 | `def search_docs()` |
| 29 | `def run_one()` |
| 42 | `def fake_llm()` |
| 55 | `def main()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 并行工具调用 + 错误回传：一次返回多个 tool_calls，并发执行；失败不抛给用户，而是作为结果交回模型
import asyncio
import json
```

#### 第 2 段 · 原文件第 5 行

```python
done_order: list[str] = []
```

#### 第 3 段 · 原文件第 8～13 行

```python
async def get_run(run_id: str) -> dict:
    if run_id not in {"run_1", "run_2"}:
        await asyncio.sleep(0.1)
        raise ValueError(f"找不到 {run_id}，可用的有 run_1、run_2")
    await asyncio.sleep(0.15)
    return {"run_id": run_id, "status": "succeeded"}
```

#### 第 4 段 · 原文件第 16～18 行

```python
async def divide(a: float, b: float) -> dict:
    await asyncio.sleep(0.05)
    return {"value": a / b}
```

#### 第 5 段 · 原文件第 21～23 行

```python
async def search_docs(q: str) -> dict:
    await asyncio.sleep(2)  # 模拟一个卡住的工具
    return {"hits": []}
```

#### 第 6 段 · 原文件第 26 行

```python
TOOLS = {"get_run": get_run, "divide": divide, "search_docs": search_docs}
```

#### 第 7 段 · 原文件第 29～39 行

```python
async def run_one(call: dict, timeout: float = 0.8) -> dict:
    name, args = call["name"], json.loads(call["arguments"])
    try:
        result = await asyncio.wait_for(TOOLS[name](**args), timeout)
        content = {"ok": True, **result}
    except TimeoutError:
        content = {"ok": False, "error": f"{name} 超过 {timeout}s 未返回", "retryable": True}
    except Exception as e:  # 工具异常转成结构化错误，让模型自己决定怎么办
        content = {"ok": False, "error": f"{type(e).__name__}: {e}", "retryable": False}
    done_order.append(call["id"])
    return {"role": "tool", "tool_call_id": call["id"], "content": json.dumps(content, ensure_ascii=False)}
```

#### 第 8 段 · 原文件第 42～52 行

```python
def fake_llm(messages: list[dict]) -> list[dict]:
    # 假模型：第一轮并行要 4 个工具；看到"找不到 run_9"后改参数重试；最后不再调工具
    tool_msgs = [m for m in messages if m["role"] == "tool"]
    if not tool_msgs:
        return [{"id": "c1", "name": "get_run", "arguments": '{"run_id": "run_1"}'},
                {"id": "c2", "name": "get_run", "arguments": '{"run_id": "run_9"}'},
                {"id": "c3", "name": "divide", "arguments": '{"a": 1, "b": 0}'},
                {"id": "c4", "name": "search_docs", "arguments": '{"q": "重试策略"}'}]
    if any("找不到 run_9" in m["content"] for m in tool_msgs) and len(tool_msgs) == 4:
        return [{"id": "c5", "name": "get_run", "arguments": '{"run_id": "run_2"}'}]
    return []
```

#### 第 9 段 · 原文件第 55～69 行

```python
async def main() -> None:
    messages: list[dict] = [{"role": "user", "content": "看看我的运行情况"}]
    for round_no in range(1, 4):
        calls = fake_llm(messages)
        if not calls:
            print(f"第 {round_no} 轮：模型不再调用工具，给出最终回答")
            break
        messages.append({"role": "assistant", "tool_calls": calls})
        done_order.clear()
        results = await asyncio.gather(*(run_one(c) for c in calls))  # 结果顺序 = 调用顺序
        print(f"第 {round_no} 轮：{len(calls)} 个工具并发执行，完成顺序 {done_order}")
        for r in results:
            print(f"  {r['tool_call_id']} -> {r['content']}")
        messages.extend(results)  # 每个 tool_call_id 都必须有对应的 tool 消息，失败的也要
    print("消息角色:", [m["role"] for m in messages])
```

#### 第 10 段 · 原文件第 72 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 轮：4 个工具并发执行，完成顺序 ['c3', 'c2', 'c1', 'c4']
  c1 -> {"ok": true, "run_id": "run_1", "status": "succeeded"}
  c2 -> {"ok": false, "error": "ValueError: 找不到 run_9，可用的有 run_1、run_2", "retryable": false}
  c3 -> {"ok": false, "error": "ZeroDivisionError: division by zero", "retryable": false}
  c4 -> {"ok": false, "error": "search_docs 超过 0.8s 未返回", "retryable": true}
第 2 轮：1 个工具并发执行，完成顺序 ['c5']
  c5 -> {"ok": true, "run_id": "run_2", "status": "succeeded"}
第 3 轮：模型不再调用工具，给出最终回答
消息角色: ['user', 'assistant', 'tool', 'tool', 'tool', 'tool', 'assistant', 'tool']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码第 1 轮：完成顺序是 ['c3', 'c2', 'c1', 'c4']
results = await asyncio.gather(*(run_one(c) for c in calls))
print([r["tool_call_id"] for r in results])
```

- A. ['c3', 'c2', 'c1', 'c4']
- B. ['c1', 'c2', 'c3', 'c4']
- C. ['c1', 'c3', 'c2']

<details><summary>答案与解析</summary>

**正确答案：B**。gather 的结果顺序等于传参顺序，与完成先后无关。

</details>

### 2. 先作答

search_docs 超时了，回传的内容里 retryable 是？

- A. True
- B. False
- C. 没有这个字段

<details><summary>答案与解析</summary>

**正确答案：A**。超时是临时错误，再试可能成功；找不到、除零这类要改参数才行，标 False。

</details>

### 3. 先作答

模型一次返回 4 个 tool_calls，其中 1 个失败，下一轮 messages 里应该有几条 tool 消息？

- A. 3 条（只放成功的）
- B. 4 条（失败的也要有）
- C. 1 条（只放失败的）

<details><summary>答案与解析</summary>

**正确答案：B**。每个 tool_call_id 都必须有对应的 tool 消息，否则接口报错或模型对不上。

</details>

### 4. 先作答

为什么这里用 gather 而不是 TaskGroup？

- A. TaskGroup 更慢
- B. TaskGroup 中一个任务失败会取消其他任务，而工具之间应该互不影响
- C. TaskGroup 不支持超时

<details><summary>答案与解析</summary>

**正确答案：B**。并且异常已经在 run_one 内部转成了结果，gather 只负责并发和保持顺序。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 并行工具调用怎么执行？</summary>

asyncio.gather 并发，每个工具 wait_for 单独超时、必要时 Semaphore 限流；结果按调用顺序回传，每个 tool_call_id 都要有 tool 消息。

</details>

<details><summary>2. 工具出错了怎么处理？</summary>

在任务内捕获，转成 {ok, error, retryable} 作为 tool 消息交回模型；错误写清怎么改，不泄露堆栈；限制总重试次数。

</details>

<details><summary>3. 什么时候不该并行？</summary>

调用之间有依赖，或有副作用需要顺序执行时；可设 parallel_tool_calls=False 或写工具串行。

</details>

## 动手任务

在今天代码基础上：① 给 `run_one` 外面加一个 `Semaphore(2)`，用固定的 sleep 间隔设计一个能看出"同时最多 2 个"的输出（不要打印真实耗时）；② 统计每个工具名的失败次数，同一个工具失败 3 次后，回传 `"hint": "不要再调用此工具"`；③ 把超时错误改成自动重试 1 次再回传。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我实现了并行工具调用和错误回传（粘贴代码）。请你扮演 Agent 方向面试官，追问我：gather 和 TaskGroup 的取舍、错误信息该给模型多少细节、有副作用的工具能不能并行、怎么防止模型反复重试同一个失败工具。一次一个问题，我答完你只指出不足，不给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 122 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day121](../Day121/README.md) ｜ [总目录](../INDEX.md) ｜ [Day123 →](../Day123/README.md)
