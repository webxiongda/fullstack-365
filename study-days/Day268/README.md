# Day 268 · 并行工具调用与推测执行

> 第 39 周 · 性能与成本优化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-09-14（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把模型一次返回的多个互不依赖的工具调用并行执行（带并发上限、结果按顺序回填），并在模型规划时对只读工具做推测执行，猜错就取消

**为什么值得学**：工具串行是 Agent 时延的第二大来源，"并行工具调用怎么做、哪些工具能并行、推测执行有什么风险"是 Agent Runtime 面试的高频题；M39 的"优化后数据"里有一块来自这里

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
- `node study-days/day.js 268`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 268 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 268 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 268 天：并行工具调用与推测执行」，阶段目标：能把模型一次返回的多个互不依赖的工具调用并行执行（带并发上限、结果按顺序回填），并在模型规划时对只读工具做推测执行，猜错就取消。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 并行工具调用怎么实现？
2. 推测执行的前提和代价？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 并行工具调用 | 模型在一条回复里给出多个 tool_calls，Runtime 同时执行，而不是一个等一个 |
| 并发上限 | 同时最多跑几个，用 `asyncio.Semaphore` 控制，防止把下游服务或限流额度打爆 |
| 推测执行 | 模型还在想的时候，先把"大概率会用到"的只读工具跑起来；猜对省时间，猜错取消 |
| 只读 / 幂等 | 调用多少次都不会改变外部状态，只有这类工具能并行重试和推测执行 |
| 虚拟时钟 | 今天代码里的假时间：sleep 不真的等，而是把时间直接跳到下一个定时器，所以耗时是算出来的 |

**结论**：同一轮里**互不依赖**的工具调用一律并行，总耗时从"加起来"变成"取最慢的那个"；并发数要设上限。推测执行只对**只读工具**做，猜对能把工具时间藏进模型思考时间里，猜错不会更慢，但会多花一次调用的钱和下游资源。

**1. 模型怎么告诉你"可以并行"**：OpenAI 兼容接口里，模型的一条 assistant 消息可以带多个 `tool_calls`，每个有自己的 `id`。这说明模型认为它们可以同时做（第 18 周学过基础用法，今天讲 Runtime 层的时延和取舍）。Runtime 的做法：

```
results = await asyncio.gather(*(run_tool(c) for c in msg.tool_calls))
for call, result in zip(msg.tool_calls, results):
    messages.append({"role": "tool", "tool_call_id": call.id, "content": result})
```

`gather` 返回的结果顺序和传入顺序一致（今天输出三行结果都是 weather、calendar、search_kb 的顺序），用 `tool_call_id` 回填，模型就能对上号。部分 SDK 有 `parallel_tool_calls` 参数控制模型是否允许一次给多个调用，参数名以你用的 SDK 版本文档为准。

**2. 今天的三组数字**：三个工具分别要 400 / 300 / 600ms。串行 1300ms；并行不限并发 600ms（等于最慢的那个）；并发上限 2 时 900ms，因为 search_kb 要等 calendar 在 300ms 让出名额后才开始，300 + 600 = 900。上限越小越接近串行，上限要按下游的承受能力和模型 API 的限流额度来定。

**3. 哪些工具不能并行**：

- **有依赖**：先查订单号再按订单号退款，后一个的参数来自前一个的结果，只能串行。模型一般会分两轮给出。
- **有副作用且互相影响**：两个写同一行数据的工具并行，可能产生竞争。保守做法：写操作串行执行，或者整轮里只要有写工具就整轮串行。
- **失败处理**：一个工具失败不应该让其他已成功的结果丢掉。用 `gather(..., return_exceptions=True)`，把异常转成 `{"error": ...}` 回填给模型，让它决定重试还是换路；每个工具都要有自己的超时（第 30 周的 `asyncio.timeout`）。

**4. 推测执行**：Agent 每轮都要先等模型规划（今天设为 800ms），再去调工具。如果从历史数据看，"问售后问题"的任务 90% 第一步都会调 `search_kb`，那就在发出模型请求的同时先把 search_kb 跑起来：

- 猜对：模型 800ms 后说要 search_kb，结果已经在路上，总耗时 800ms（不推测是 800 + 600 = 1400ms）。
- 猜错：取消预跑的任务，再调模型真正要的工具，耗时和不推测一样是 1400ms，但多发了一次 get_weather。
- 前提：只读、便宜、参数能提前确定（比如直接用用户原话做检索词）；要统计命中率，命中率太低就关掉。

注意别和**推测解码（speculative decoding）**搞混，那是模型推理层的技术（小模型先草拟 token、大模型批量校验），由推理服务实现，和 Agent 层的推测执行不是一回事。

**5. 为什么用虚拟时钟**：并发示例如果用真的 `asyncio.sleep`，机器负载高时耗时会抖动，输出就不确定。今天的 `VirtualClock` 把所有 sleep 记成定时器，没有可运行的协程时直接把时间跳到最早的定时器。这和前端测试里 Jest / Vitest 的 `useFakeTimers` 是一个思路。

**6. 前端类比**：串行 vs 并行就是 `for` 循环里逐个 `await` 和 `Promise.all` 的区别；并发上限像 `p-limit`；推测执行像鼠标悬停时预取路由数据（React Query 的 `prefetchQuery`、React / Taro 的 Link 预取），用户没点就丢掉，取消用 `AbortController`。

**在 YokeAgent 里**：工具注册时声明 `read_only` 和 `max_concurrency`；Runtime 收到多个 tool_calls 时，只读工具并行、写工具串行；推测执行做成按 Agent 配置的开关，默认关，只对命中率超过阈值的检索类工具打开，浪费的调用单独记账。

**面试这样答：**模型一次返回多个 tool_calls 时，我用 asyncio.gather 并行执行，加 Semaphore 控制并发上限，结果按顺序用 tool_call_id 回填；单个工具失败转成错误结果回填，不影响其他结果。有依赖的调用和写操作串行。另外对命中率高的只读检索工具做推测执行，在模型规划的同时预跑，猜对省掉一整段工具时间，猜错就取消，代价是多一次调用，所以要统计命中率和浪费的成本。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day233_parallel_speculative.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 268        # 打开这一天
node study-days/day.js 268 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day233_parallel_speculative.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class VirtualClock` |
| 8 | `def __init__()` |
| 13 | `def sleep()` |
| 18 | `def run()` |
| 36 | `def tool()` |
| 42 | `def serial()` |
| 46 | `def parallel()` |
| 49 | `def one()` |
| 55 | `def agent_turn()` |
| 66 | `def main()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 并行工具调用与推测执行：用"虚拟时钟"跑 asyncio，耗时是算出来的，不受机器快慢影响
import asyncio
import heapq
import itertools
```

#### 第 2 段 · 原文件第 7～11 行

```python
class VirtualClock:
    def __init__(self) -> None:
        self.now = 0
        self._timers: list[tuple[int, int, asyncio.Future]] = []
        self._seq = itertools.count()
```

#### 第 3 段 · 原文件第 13～16 行

```python
    async def sleep(self, ms: int) -> None:
        fut = asyncio.get_running_loop().create_future()
        heapq.heappush(self._timers, (self.now + ms, next(self._seq), fut))
        await fut
```

#### 第 4 段 · 原文件第 18～28 行

```python
    async def run(self, coro) -> object:
        self.now, self._timers = 0, []
        task = asyncio.ensure_future(coro)
        while not task.done():
            for _ in range(20):
                await asyncio.sleep(0)               # 让所有就绪的协程跑到下一个 sleep
            if self._timers and not task.done():
                self.now, _, fut = heapq.heappop(self._timers)   # 时间直接跳到最早的定时器
                if not fut.done():                       # 被取消的协程，它的定时器直接丢掉
                    fut.set_result(None)
        return task.result()
```

#### 第 5 段 · 原文件第 31～33 行

```python
clock = VirtualClock()
LATENCY = {"get_weather": 400, "get_calendar": 300, "search_kb": 600}
calls: list[str] = []
```

#### 第 6 段 · 原文件第 36～39 行

```python
async def tool(name: str) -> str:
    calls.append(name)
    await clock.sleep(LATENCY[name])
    return f"{name}:ok"
```

#### 第 7 段 · 原文件第 42～43 行

```python
async def serial(names: list[str]) -> list[str]:
    return [await tool(n) for n in names]
```

#### 第 8 段 · 原文件第 46～47 行

```python
async def parallel(names: list[str], limit: int) -> list[str]:
    sem = asyncio.Semaphore(limit)                   # 并发上限：别把下游打爆，也受模型 API 限流约束
```

#### 第 9 段 · 原文件第 49～52 行

```python
    async def one(n: str) -> str:
        async with sem:
            return await tool(n)
    return list(await asyncio.gather(*(one(n) for n in names)))   # 结果顺序和传入顺序一致
```

#### 第 10 段 · 原文件第 55～63 行

```python
async def agent_turn(speculate: str | None, model_wants: str) -> str:
    # 模型规划要 800ms；推测执行：规划的同时先跑"大概率会用到"的只读工具
    pre = asyncio.ensure_future(tool(speculate)) if speculate else None
    await clock.sleep(800)                          # 假模型思考中，最后决定调用 model_wants
    if pre and speculate == model_wants:
        return await pre                              # 猜对了：结果可能已经好了
    if pre:
        pre.cancel()                                  # 猜错了：取消，浪费的调用要记账
    return await tool(model_wants)
```

#### 第 11 段 · 原文件第 66～75 行

```python
async def main() -> None:
    names = list(LATENCY)
    for label, make in [("串行", lambda: serial(names)), ("并行 limit=3", lambda: parallel(names, 3)),
                        ("并行 limit=2", lambda: parallel(names, 2))]:
        result = await clock.run(make())
        print(f"{label:<12} 耗时 {clock.now:>4}ms  结果 {result}")
    for label, guess in [("不推测", None), ("推测对了", "search_kb"), ("推测错了", "get_weather")]:
        calls.clear()
        await clock.run(agent_turn(guess, "search_kb"))
        print(f"{label:<8} 耗时 {clock.now:>4}ms  实际发起的调用 {calls}")
```

#### 第 12 段 · 原文件第 78 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
串行           耗时 1300ms  结果 ['get_weather:ok', 'get_calendar:ok', 'search_kb:ok']
并行 limit=3   耗时  600ms  结果 ['get_weather:ok', 'get_calendar:ok', 'search_kb:ok']
并行 limit=2   耗时  900ms  结果 ['get_weather:ok', 'get_calendar:ok', 'search_kb:ok']
不推测      耗时 1400ms  实际发起的调用 ['search_kb']
推测对了     耗时  800ms  实际发起的调用 ['search_kb']
推测错了     耗时 1400ms  实际发起的调用 ['get_weather', 'search_kb']
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 三个工具 400 / 300 / 600ms，并发上限 limit=2，今天代码输出的耗时是？

- A. 600ms
- B. 900ms
- C. 1300ms

<details><summary>答案与解析</summary>

**正确答案：B**。先跑 400 和 300；300ms 时 calendar 让出名额，search_kb 才开始，300 + 600 = 900ms。

</details>

### 2. 看代码，猜输出

```python
results = await asyncio.gather(tool("a"), tool("b"), tool("c"))
# results 的顺序由什么决定？
```

- A. 谁先完成谁在前
- B. 和传入参数的顺序一致
- C. 随机

<details><summary>答案与解析</summary>

**正确答案：B**。gather 按传入顺序返回结果，和完成先后无关，所以可以直接和 tool_calls zip 回填。

</details>

### 3. 先作答

下面哪个工具适合做推测执行？

- A. create_refund（发起退款）
- B. send_email（发邮件）
- C. search_kb（检索知识库）

<details><summary>答案与解析</summary>

**正确答案：C**。推测执行只能用于只读、便宜的工具，猜错了取消也没有副作用。

</details>

### 4. 先作答

# 今天代码里"推测错了"和"不推测"比较，结果是？

- A. 更慢，耗时 2000ms
- B. 一样 1400ms，但多发了一次 get_weather
- C. 更快，耗时 800ms

<details><summary>答案与解析</summary>

**正确答案：B**。猜错时取消预跑任务再调正确工具，耗时不变，代价是多一次调用。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 并行工具调用怎么实现？</summary>

模型一次返回多个 tool_calls，用 asyncio.gather 并行、Semaphore 限并发、按顺序用 tool_call_id 回填；失败转成错误结果；有依赖和写操作串行。

</details>

<details><summary>2. 推测执行的前提和代价？</summary>

只对只读、便宜、参数可提前确定的工具做，在模型规划时预跑；猜对省时间，猜错取消，代价是多一次调用，要监控命中率。

</details>

## 动手任务

在今天代码上加两个功能：① 让 `get_calendar` 抛出异常，改用 `gather(..., return_exceptions=True)`，把异常转成 `"get_calendar:error"` 回填，确认另外两个结果仍然正常；② 给 `agent_turn` 加一个计数器，跑 10 轮（其中 7 轮模型要 search_kb、3 轮要 get_weather，推测固定猜 search_kb），打印总耗时和浪费的调用次数，和"不推测"对比。交付：代码 + 输出 + 一句话结论。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天实现了并行工具调用（gather + Semaphore + 按 tool_call_id 回填）和只读工具的推测执行（代码粘贴在下面）。请你扮演 Agent Runtime 方向的面试官，问我：哪些工具不能并行、一个工具失败其他结果怎么处理、并发上限怎么定、推测执行在什么情况下应该关掉、它和推测解码有什么区别。一次一个问题，我答完后点评，只给提示，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 268 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day267](../Day267/README.md) ｜ [总目录](../INDEX.md) ｜ [Day269 →](../Day269/README.md)
