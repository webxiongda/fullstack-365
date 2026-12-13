# Day 208 · 执行回放

> 第 30 周 · 可观测性 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-07-09（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清执行回放的原理：录制每次模型和工具的输入输出，回放时不调真实服务直接喂回去；能用输入哈希发现"从第几步开始走偏"，并从第 N 步分叉调试

**为什么值得学**：用户说"昨天那个任务结果不对"，Agent 的输出每次都不一样，不能原样重现就没法修；执行回放是 Agent 平台区别于普通后端的能力，面试讲"怎么复现和调试 Agent 的线上问题"时它是最有分量的答案

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 执行回放的原理？
2. 走偏检测有什么用？
3. 回放的铁律？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 事件日志 Event Log | 把 Run 里每次模型调用、工具调用的输入和输出按顺序存下来，是回放的原材料 |
| 回放 Replay | 重新跑一遍 Agent 代码，但遇到模型或工具调用时不真的调用，直接返回录制的结果 |
| 走偏检测 Divergence | 回放时现在的输入和录制时的输入对不上，说明代码或提示词改了，执行路径从这一步开始不一样了 |
| 分叉 Fork | 前 N 步用录制结果，第 N+1 步开始换成新逻辑真实执行，只调试出问题的那一步 |
| 时间旅行 Time Travel | LangGraph 的说法：从某个历史 checkpoint 取出状态，修改后从那里继续跑 |

**结论**：Agent 的不确定性来自模型和外部工具，代码本身是确定的。所以只要**把所有不确定的调用录下来**，回放时按顺序喂回去，整个 Run 就能原样重现，而且不花一分钱 token、不碰外部系统。录制时给每次调用的输入算一个哈希，回放时一比对就知道从哪一步开始走偏。

**1. 前端类比**：Redux DevTools 的时间旅行就是这个原理，reducer 是纯函数，只要录下 action 序列就能回到任意时刻。rrweb 录制用户操作做会话回放也是"录事件、按顺序重放"。Agent 里的"action"就是模型和工具的返回值。

**2. 今天代码的四个场景**

| 场景 | 做法 | 结果 |
| --- | --- | --- |
| 线上运行 | live_after=0，全部真实调用并录制 | 5 个事件，结论"数据源被拦截" |
| 原样回放 | 全部用录制结果 | 结论完全一样，没有调用任何模型和工具 |
| 改提示词后回放 | 系统提示变了，第 1 步输入哈希对不上 | 报"第 1 步走偏"，告诉你从哪开始不一样 |
| 从第 4 步分叉 | 前 3 步用录制，第 4 步起换成修好的 fetch | 得到新结论，只重新执行了 2 步 |

**3. 录什么**

- 每次模型调用：完整的 messages、tools、模型名和参数、返回内容（包括 tool_calls）、usage。
- 每次工具调用：工具名、参数、返回值或错误。
- 其他不确定来源：当前时间、随机数、uuid。Agent 代码里取时间要通过一个可注入的 clock（第 17 周的做法），回放时也从录制里取。
- 代码版本：git commit、提示词版本、Agent 配置版本，回放时先对版本。

YokeAgent 里第 17 周的 Step 表已经逐步落库了大部分内容，补上"输入哈希"和"完整的模型请求"就能支持回放。完整请求很大，可以存对象存储，表里只放地址和哈希。

**4. 回放的铁律：写操作绝不重新执行**：回放和分叉时，send_email、创建工单、付款这些有副作用的工具一律用录制结果，或者替换成假实现。分叉到写操作那一步时，默认切换到 dry-run 模式，只打印"将要执行什么"。否则调试一次就给客户多发一封邮件。

**5. 走偏检测怎么用**

- **回归测试**：把线上有代表性的 Run 录下来当测试用例，改了提示词或代码后回放，看哪些用例在第几步走偏。走偏不一定是错，但需要人看一眼。这和前端的快照测试很像。
- **定位问题**：用户反馈结果不对，原样回放确认能重现，再逐步看每一步的输入输出，找到第一个"不合理"的地方。
- **验证修复**：从出问题的那一步分叉，换上修好的逻辑，看后面的结果对不对。

**6. LangGraph 的时间旅行**：如果 Agent 是用 LangGraph 写的（第 20～22 周），checkpointer 已经存了每一步的状态：

```
history = list(graph.get_state_history(config))        # 按时间倒序的所有 checkpoint
target = next(s for s in history if s.next == ("tools",))
fork_cfg = graph.update_state(target.config, {"messages": [fixed_msg]})   # 修改后产生新分支
graph.invoke(None, fork_cfg)                            # 从这个 checkpoint 继续跑
```

它和今天代码的区别是：LangGraph 回到的是"状态"，之后的模型调用会真的重新调用；今天的事件日志回放连模型输出都用录制的，完全确定。两者结合用：用 checkpoint 定位和分叉，用事件日志保证可复现。

**7. 常见坑**

- 代码里直接调 `datetime.now()`、`random`，回放结果每次不一样。
- 并行工具调用的返回顺序不固定，回放时按顺序取就对不上。要按调用 id 对齐，而不是按到达顺序。
- 录制数据里有用户隐私和密钥，回放平台给太多人看。要和 Trace 一样脱敏、控制权限、设保留期。
- 只录了模型输出没录输入，没法做走偏检测。

**面试这样答：**Agent 的不确定性来自模型和外部工具，所以我把每次模型和工具调用的输入输出连同输入哈希按顺序录进事件日志，时间和随机数也通过可注入的接口录下来。回放时代码照常跑，遇到调用就返回录制结果，不花 token 也不碰外部系统，能原样重现线上问题。改了提示词或代码后回放，比对输入哈希就知道从第几步开始走偏，可以当回归测试用；调试时前 N 步用录制、后面换新逻辑做分叉。铁律是回放和分叉时有副作用的工具绝不真实执行。LangGraph 的 checkpoint 时间旅行和事件日志可以结合使用。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day208_replay.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 208        # 打开这一天
node study-days/day.js 208 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day208_replay.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `def digest()` |
| 11 | `def live_llm()` |
| 17 | `def live_tool()` |
| 21 | `class Recorder` |
| 22 | `def __init__()` |
| 27 | `def call()` |
| 41 | `def agent()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 执行回放：录制时把每次模型 / 工具的输入输出写进事件日志；回放时不调真实模型，按日志喂回去
# 用途：原样重现线上问题、改代码后检测"从第几步开始走偏"、从第 N 步分叉调试
import hashlib
import json
```

#### 第 2 段 · 原文件第 7～8 行

```python
def digest(obj) -> str:
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:8]
```

#### 第 3 段 · 原文件第 11～14 行

```python
def live_llm(messages: list[str]) -> str:     # 线上的模型（这里是假模型，输出固定）
    if len(messages) < 3:
        return ["call:search", "call:fetch"][len(messages) - 1]
    return "final:数据源被拦截，结论不可信" if "403" in messages[-1] else "final:月薪 30-40K"
```

#### 第 4 段 · 原文件第 17～18 行

```python
def live_tool(name: str) -> str:
    return {"search": "12 条岗位", "fetch": "403 被拦截"}[name]
```

#### 第 5 段 · 原文件第 21～25 行

```python
class Recorder:
    def __init__(self, events: list[dict] | None = None, live_after: int | None = None) -> None:
        self.events = list(events or [])
        self.live_after = len(self.events) if live_after is None else live_after  # 前几步用录制结果
        self.cursor = 0
```

#### 第 6 段 · 原文件第 27～38 行

```python
    def call(self, kind: str, fn, arg):
        key = digest([kind, arg])                 # 用输入的哈希对齐：输入变了，说明执行路径变了
        if self.cursor < self.live_after:
            ev = self.events[self.cursor]
            self.cursor += 1
            if ev["kind"] != kind or ev["in"] != key:
                raise RuntimeError(f"第 {ev['step']} 步走偏：录制时 {ev['kind']}({ev['in']})，现在 {kind}({key})")
            return ev["out"]                      # 不调真实模型 / 工具，直接返回录制结果
        out = fn(arg)
        self.events = self.events[:self.cursor] + [{"step": self.cursor + 1, "kind": kind, "in": key, "out": out}]
        self.cursor += 1
        return out
```

#### 第 7 段 · 原文件第 41～47 行

```python
def agent(rec: Recorder, system: str, tool=live_tool) -> str:
    messages = [system]
    while True:
        reply = rec.call("llm", live_llm, messages)
        if reply.startswith("final:"):
            return reply.removeprefix("final:")
        messages = messages + [rec.call("tool", tool, reply.removeprefix("call:"))]
```

#### 第 8 段 · 原文件第 50～53 行

```python
rec = Recorder(live_after=0)
print("线上运行:", agent(rec, "你是求职助手"))
for ev in rec.events:
    print(f"  #{ev['step']} {ev['kind']:<4} in={ev['in']} out={ev['out']}")
```

#### 第 9 段 · 原文件第 55～60 行

```python
log = json.loads(json.dumps(rec.events))         # 模拟从数据库读出事件日志
print("原样回放:", agent(Recorder(log), "你是求职助手"))
try:
    agent(Recorder(log), "你是求职助手，只用官方数据")   # 改了提示词再回放
except RuntimeError as e:
    print("改提示词后回放:", e)
```

#### 第 10 段 · 原文件第 62～65 行

```python
fixed_tool = lambda name: "官网 JD 8 份" if name == "fetch" else live_tool(name)
fork = Recorder(log, live_after=3)               # 前 3 步用录制结果，第 4 步起换成修好的 fetch
print("从第 4 步分叉:", agent(fork, "你是求职助手", tool=fixed_tool))
print("分叉后的事件:", [f"#{e['step']} {e['out']}" for e in fork.events[3:]])
```

### 参考输出（你的程序最后应该打印出这些）

```text
线上运行: 数据源被拦截，结论不可信
  #1 llm  in=a3093585 out=call:search
  #2 tool in=7dfa76fc out=12 条岗位
  #3 llm  in=80b1deac out=call:fetch
  #4 tool in=65138d4b out=403 被拦截
  #5 llm  in=5564e8a3 out=final:数据源被拦截，结论不可信
原样回放: 数据源被拦截，结论不可信
改提示词后回放: 第 1 步走偏：录制时 llm(a3093585)，现在 llm(4b840643)
从第 4 步分叉: 月薪 30-40K
分叉后的事件: ['#4 官网 JD 8 份', '#5 final:月薪 30-40K']
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，"原样回放"调用了几次 live_llm？

- A. 0 次
- B. 3 次
- C. 5 次

<details><summary>答案与解析</summary>

**正确答案：A**。Recorder(log) 的 live_after 等于事件数 5，所有调用都返回录制结果，不调用真实函数。结论和线上完全一样。

</details>

### 2. 先作答

# 改了系统提示后回放，报的是第几步走偏？

- A. 第 1 步
- B. 第 3 步
- C. 第 5 步

<details><summary>答案与解析</summary>

**正确答案：A**。第 1 步的模型输入就包含系统提示，输入哈希从 a3093585 变成了 4b840643，立刻发现。

</details>

### 3. 先作答

# 从第 4 步分叉后，fork.events[3:] 是？

- A. ['#4 403 被拦截', '#5 final:数据源被拦截，结论不可信']
- B. ['#4 官网 JD 8 份', '#5 final:月薪 30-40K']
- C. []

<details><summary>答案与解析</summary>

**正确答案：B**。前 3 步用录制结果，第 4 步起真实执行修好的 fetch，后面的事件被替换成新的。

</details>

### 4. 先作答

分叉调试时，第 5 步是 send_email，应该怎么处理？

- A. 正常发送，反正是调试
- B. 切换成 dry-run 或假实现，只记录将要发送的内容
- C. 跳过这一步

<details><summary>答案与解析</summary>

**正确答案：B**。回放和分叉时有副作用的工具绝不真实执行，否则调试一次就给客户多发一封邮件。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 执行回放的原理？</summary>

把模型、工具、时间、随机数这些不确定来源的输入输出按顺序录下来，回放时代码照常跑，遇到调用就返回录制结果，整个 Run 原样重现。

</details>

<details><summary>2. 走偏检测有什么用？</summary>

录制时给每次调用的输入算哈希，回放时比对，能知道改动从第几步开始改变了执行路径，可以当回归测试和定位问题用。

</details>

<details><summary>3. 回放的铁律？</summary>

有副作用的工具（发邮件、写库、付款）回放和分叉时绝不真实执行，用录制结果或 dry-run。

</details>

## 动手任务

运行今天的代码，然后：① 给 `Recorder` 加一个 `clock`：Agent 在最终答案里带上"生成时间"，线上用固定的假时钟返回 "2026-12-12 10:00"，回放时从事件日志取，证明回放结果一致；② 加一个有副作用的 `send_report` 工具，回放和分叉时如果走到它，打印 "[dry-run] 将发送: ..." 而不是执行；③ 写一个 `diff_runs(a, b)`，逐步对比两次 Run 的事件，打印第一个不同的步骤。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Agent 执行回放，写了一个录制 / 回放 / 走偏检测 / 分叉的示例（粘贴代码）。请你扮演 YokeAgent 的架构评审，一次问我一个问题：并行工具调用怎么对齐、时间和随机数怎么处理、录制数据存哪里多大、回放时有副作用的工具怎么办、它和 LangGraph checkpoint 时间旅行的区别和结合方式。等我回答后点评并追问，不要直接给出实现。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 208 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day207](../Day207/README.md) ｜ [总目录](../INDEX.md) ｜ [Day209 →](../Day209/README.md)
