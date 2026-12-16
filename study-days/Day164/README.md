# Day 164 · 条件边、循环与 Reducer

> 第 24 周 · LangGraph 可控工作流 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-02（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用条件边根据状态选择下一步，用"边指回前面的节点"实现循环，并用业务条件、步数计数和 recursion_limit 三层保证循环一定会结束

**为什么值得学**：Agent 的本质就是"想 → 做 → 看结果 → 决定继续还是结束"的循环；面试官一定会问"LangGraph 里怎么防止 Agent 死循环"，第 17 周的步数上限今天要搬进图里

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
- `node study-days/day.js 164`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 164 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 164 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 164 天：条件边、循环与 Reducer」，阶段目标：能用条件边根据状态选择下一步，用"边指回前面的节点"实现循环，并用业务条件、步数计数和 recursion_limit 三层保证循环一定会结束。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. LangGraph 怎么防止 Agent 死循环？
2. 条件边和 Command 怎么选？
3. 业务重试和技术重试有什么区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 条件边 | `add_conditional_edges(源节点, 路由函数, 映射)`：根据状态决定下一步 |
| 路由函数 | 只读状态、返回一个标签（或节点名）的函数，不修改状态 |
| path_map 映射 | 标签到节点名的对照表，例如 retry 对应 write |
| 循环 | 边指回前面的节点，比如 check 失败后回到 write |
| recursion_limit | 一次运行最多执行多少个超级步，超过就抛 GraphRecursionError |
| Command | 节点直接返回"更新 + 跳转目标"，不用单独写路由函数 |

**结论**：条件边 = 一个只读的路由函数 + 一张"标签 → 节点"的映射；循环就是条件边里有一项指回前面的节点。防死循环要三层：**业务条件**（检查通过就结束）、**状态里的计数**（attempt 达到上限就放弃）、**recursion_limit**（框架兜底）。前端类比：路由函数像 React Router 的路由守卫，只决定去哪个页面，不改数据。

**1. 条件边的写法**

```
g.add_conditional_edges(
    "check",                                  # 从哪个节点出发
    make_route(max_attempts),                 # 路由函数：读状态，返回标签
    {"retry": "write", "give_up": "give_up", "done": END},   # 标签 → 节点
)
```

- 路由函数返回值标成 `Literal["retry", "give_up", "done"]`，既方便类型检查，也让 LangGraph 画图时知道所有可能的去向。
- path_map 也可以直接传节点名列表（第 162 天的写法），这时路由函数要返回节点名。
- 路由函数返回一个列表时，会同时触发多个节点（并行分支，明天讲合并）。
- **路由函数只做判断，不要在里面改状态或调模型**。需要计算的东西放进节点，把结果写进状态，路由函数只读。

**2. 循环：写 → 检查 → 不通过就重写**

今天的代码模拟"让模型写 SQL，执行检查，不通过就带着错误重写"：假模型前两次写错，第三次写对。最多 3 次时第三次成功；最多 2 次时走到 give_up。这是 Agent 里最常见的"自我修正"循环，第 23 周的 Reflection 也是这个结构。

**3. 三层防死循环**

| 层 | 做法 | 作用 |
| --- | --- | --- |
| 业务条件 | 检查通过就去 END | 正常结束 |
| 状态计数 | 状态里放 attempt / steps，达到上限走 give_up 节点 | 优雅结束：能记录原因、返回部分结果 |
| recursion_limit | `invoke(..., {"recursion_limit": 25})` | 兜底：路由写错时也能停下来 |

- **recursion_limit 统计的是超级步数**，不是循环次数。今天代码里故意把路由写成"永远 retry"，设置 6 之后抛出 `GraphRecursionError`。
- **注意默认值**：以 1.3.2 源码为准，默认值是 **10007**（可用环境变量 LANGGRAPH_DEFAULT_RECURSION_LIMIT 改），很多旧教程写的 25 已经不对了。默认这么大，等于没有保护，**生产环境一定要自己设**，按"正常最大步数 × 2"左右估算。
- GraphRecursionError 属于"兜底触发"，说明路由逻辑有 bug，要告警，不能当成正常结束。正常的上限应该走状态计数那一层。

**4. 另一种写法：Command**

```
def triage(s: State) -> Command[Literal["write", "__end__"]]:
    return Command(update={"log": ["triage"]}, goto="write" if s["attempt"] == 0 else END)
```

- 节点自己决定去哪，同时更新状态。返回值注解里写清所有可能的目标，图才能画出来。
- 怎么选：**判断逻辑简单、想让结构一眼看清，用条件边**；跳转和更新紧密相关（比如多 Agent 之间转交任务，第 25 周的 Handoff），用 Command。

**5. 和节点级重试的区别**

今天的"重写"循环是**业务重试**：每次带着新信息（错误原因）重新思考。网络超时这类**技术重试**不需要画进图里，1.3.2 的 `add_node(..., retry_policy=RetryPolicy(max_attempts=3))` 可以给单个节点配退避重试（参数有 initial_interval、backoff_factor、max_attempts、jitter、retry_on），对应第 34 周和第 18 周学的指数退避。

**面试这样答：**LangGraph 用条件边做分支：一个只读的路由函数根据状态返回标签，再通过映射找到下一个节点；边指回前面的节点就是循环，Agent 的"思考、行动、观察"就是这样画出来的。防死循环我做三层：业务条件满足就结束；状态里记步数或重试次数，到上限走专门的放弃节点，记录原因；最后用 recursion_limit 兜底，它统计超级步数。1.3.2 的默认值是 10007，基本等于没有限制，所以必须显式设置，触发了要告警。节点内部的网络重试用 RetryPolicy，不画进图里。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day136_conditional.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 164        # 打开这一天
node study-days/day.js 164 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 python day136_conditional.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 11 | `class State` |
| 18 | `def write()` |
| 23 | `def check()` |
| 28 | `def make_route()` |
| 29 | `def route()` |
| 36 | `def give_up()` |
| 40 | `def build()` |
| 66 | `def triage()` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 条件边与循环：写 SQL -> 检查 -> 不通过就带着错误重写，最多 3 次（以 langgraph==1.3.2 为准）
from typing import Literal, TypedDict
```

#### 第 2 段 · 原文件第 4～6 行

```python
from langgraph.errors import GraphRecursionError
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command
```

#### 第 3 段 · 原文件第 8 行

```python
DRAFTS = ["SELEC * FROM runs", "SELECT * FROM run", "SELECT * FROM runs"]  # 假模型：第 3 次才写对
```

#### 第 4 段 · 原文件第 11～15 行

```python
class State(TypedDict):
    attempt: int
    sql: str
    error: str
    log: list[str]
```

#### 第 5 段 · 原文件第 18～20 行

```python
def write(s: State) -> dict:
    sql = DRAFTS[min(s["attempt"], len(DRAFTS) - 1)]
    return {"sql": sql, "attempt": s["attempt"] + 1, "log": s["log"] + [f"write#{s['attempt'] + 1}"]}
```

#### 第 6 段 · 原文件第 23～25 行

```python
def check(s: State) -> dict:
    err = "" if s["sql"] == "SELECT * FROM runs" else f"语法或表名错误: {s['sql']}"
    return {"error": err, "log": s["log"] + ["check:" + ("ok" if not err else "fail")]}
```

#### 第 7 段 · 原文件第 28～33 行

```python
def make_route(max_attempts: int):
    def route(s: State) -> Literal["retry", "give_up", "done"]:  # 路由函数：只读状态，返回一个标签
        if not s["error"]:
            return "done"
        return "retry" if s["attempt"] < max_attempts else "give_up"
    return route
```

#### 第 8 段 · 原文件第 36～37 行

```python
def give_up(s: State) -> dict:
    return {"log": s["log"] + ["give_up"]}
```

#### 第 9 段 · 原文件第 40～51 行

```python
def build(max_attempts: int = 3, buggy: bool = False):
    g = StateGraph(State)
    g.add_node("write", write)
    g.add_node("check", check)
    g.add_node("give_up", give_up)
    g.add_edge(START, "write")
    g.add_edge("write", "check")
    # path_map：标签 -> 节点；retry 指回 write 就形成了循环
    g.add_conditional_edges("check", (lambda s: "retry") if buggy else make_route(max_attempts),
                            {"retry": "write", "give_up": "give_up", "done": END})
    g.add_edge("give_up", END)
    return g.compile()
```

#### 第 10 段 · 原文件第 54～56 行

```python
init = {"attempt": 0, "sql": "", "error": "", "log": []}
print("最多 3 次:", build(3).invoke(init)["log"])
print("最多 2 次:", build(2).invoke(init)["log"])
```

#### 第 11 段 · 原文件第 58～62 行

```python
# 兜底：路由写错（永远 retry）时，recursion_limit 限制总步数（超级步），防止死循环烧 token
try:
    build(buggy=True).invoke(init, {"recursion_limit": 6})
except GraphRecursionError:
    print("recursion_limit=6 -> GraphRecursionError")
```

#### 第 12 段 · 原文件第 65～67 行

```python
# 另一种写法：节点直接 return Command(goto=...)，更新状态和跳转一起做
def triage(s: State) -> Command[Literal["write", "__end__"]]:
    return Command(update={"log": ["triage"]}, goto="write" if s["attempt"] == 0 else END)
```

#### 第 13 段 · 原文件第 70～75 行

```python
g = StateGraph(State)
g.add_node("triage", triage)
g.add_node("write", write)
g.add_edge(START, "triage")
g.add_edge("write", END)
print("Command 跳转:", g.compile().invoke(init)["log"])
```

### 参考输出（你的程序最后应该打印出这些）

```text
最多 3 次: ['write#1', 'check:fail', 'write#2', 'check:fail', 'write#3', 'check:ok']
最多 2 次: ['write#1', 'check:fail', 'write#2', 'check:fail', 'give_up']
recursion_limit=6 -> GraphRecursionError
Command 跳转: ['triage', 'write#1']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天的代码：DRAFTS 第 3 次才写对
print(build(2).invoke(init)["log"])
```

- A. ['write#1', 'check:fail', 'write#2', 'check:fail', 'write#3', 'check:ok']
- B. ['write#1', 'check:fail', 'write#2', 'check:fail', 'give_up']
- C. ['write#1', 'check:fail', 'give_up']

<details><summary>答案与解析</summary>

**正确答案：B**。第 2 次失败时 attempt=2，不小于上限 2，路由返回 give_up。

</details>

### 2. 先作答

在 langgraph 1.3.2 里不传 recursion_limit，默认值是？

- A. 25
- B. 10007
- C. 没有上限

<details><summary>答案与解析</summary>

**正确答案：B**。以 1.3.2 源码为准默认 10007，旧教程里的 25 已经过时，所以生产环境必须显式设置。

</details>

### 3. 先作答

recursion_limit 统计的是什么？

- A. 条件边被调用的次数
- B. 超级步（每一轮执行）的数量
- C. 模型调用次数

<details><summary>答案与解析</summary>

**正确答案：B**。每个超级步算一次，超过上限抛 GraphRecursionError。

</details>

### 4. 先作答

路由函数里可以做哪件事？

- A. 调用模型判断意图
- B. 读取状态里的 error 和 attempt，返回 "retry" 或 "done"
- C. 把 attempt 加 1 写回状态

<details><summary>答案与解析</summary>

**正确答案：B**。路由函数只读状态做判断；需要计算或修改状态的事放在节点里。

</details>

### 5. 看代码，猜输出

```python
# triage 节点返回 Command(update={"log": ["triage"]}, goto="write")
# 最终 log 是？
```

- A. ['triage']
- B. ['triage', 'write#1']
- C. ['write#1']

<details><summary>答案与解析</summary>

**正确答案：B**。Command 先写入 log 再跳到 write，write 在原 log 后追加 write#1。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. LangGraph 怎么防止 Agent 死循环？</summary>

三层：业务条件满足就结束；状态里记步数，到上限走放弃节点；recursion_limit 兜底（统计超级步，1.3.2 默认 10007，必须显式设置）。

</details>

<details><summary>2. 条件边和 Command 怎么选？</summary>

判断简单、想让结构清晰用条件边（路由函数只读状态）；跳转和状态更新紧密相关，比如 Agent 之间转交，用 Command。

</details>

<details><summary>3. 业务重试和技术重试有什么区别？</summary>

业务重试带着新信息重新思考，画成图里的循环；网络超时这类技术重试用节点的 RetryPolicy，不画进图。

</details>

## 动手任务

给今天的 SQL 循环加两个功能：① `check` 失败时把错误原因写进状态，`write` 读取上一次的错误（打印出来证明它"看到"了）；② 再加一个 `human` 节点：重试用完后不直接放弃，而是先去 human，human 里如果 `approved=True` 就结束，否则 give_up。画出（或打印 Mermaid）新的图结构，并分别跑 approved 为 True 和 False 两种情况。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 LangGraph 的条件边和循环（路由函数、path_map、Command、recursion_limit、RetryPolicy）。请你给我一个场景："一个写代码的 Agent，写完跑测试，失败就带着报错重写，最多 5 次，超过要人工介入"，让我口述怎么画图、状态里放哪些字段、三层防死循环怎么设计。你通过追问检查我的设计有没有漏洞（比如测试一直超时怎么办、recursion_limit 设多少），每次只问一个问题，不要直接给出设计。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 164 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day163](../Day163/README.md) ｜ [总目录](../INDEX.md) ｜ [Day165 →](../Day165/README.md)
