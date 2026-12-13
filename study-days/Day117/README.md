# Day 117 · Agent 失败模式：死循环、幻觉工具、参数错误

> 第 17 周 · Agent 入门 ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-09（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能识别 Agent 的三类典型失败（死循环、幻觉工具、参数错误），并实现"错误回传让模型自我修正 + 死循环和连续错误直接停"的保护层

**为什么值得学**：面试官最爱问"Agent 调了一个不存在的工具 / 参数传错 / 一直重复调用怎么办"；这一层保护决定了 YokeAgent 是 Demo 还是能上线的平台

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Agent 调用了不存在的工具或参数传错怎么办？
2. 怎么检测 Agent 死循环？
3. 连续错误计数为什么成功一次要清零？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 幻觉工具 | 模型调用了一个根本不存在的工具，或者把名字拼错 |
| 参数错误 | arguments 不是合法 JSON、缺参数、参数名编错、类型不对、值超范围 |
| 死循环 | 模型用相同参数反复调同一个工具，或者在两三个调用之间来回打转 |
| 错误回传 | 把错误写成 tool 消息的内容还给模型，让它下一轮自己改 |
| 规范化签名 | 工具名 + 按键排序后的参数 JSON，用来判断两次调用是不是"同一个调用" |
| 熔断 | 连续失败到一定次数就不再尝试，直接停下 |

**结论**：处理 Agent 失败只有两种手段：**模型能自己改的，把错误回传**（幻觉工具、参数错误）；**模型改不了的，直接停**（死循环、连续出错）。绝不能让一个 KeyError 把整个任务弄崩，也不能让模型在错误里无限打转。

**1. 常见失败模式一览**

| 失败 | 长什么样 | 处理 |
| --- | --- | --- |
| 幻觉工具 | 调 get_wether、调一个旧版本才有的工具 | 回传"不存在，可用工具有……" |
| JSON 不合法 | {"city": 武汉}、被 max_tokens 截断的半截 JSON | 回传解析错误的位置，要求重新生成 |
| 参数不匹配 | town 代替 city、少了必填参数、多了编造的参数 | 回传正确的参数列表 |
| 死循环 | 相同参数连续调 3 次；A、B、A、B 来回切换 | 停下，或先提示一次再停 |
| 连续出错 | 改了几次还是错 | 连续 N 次错误就熔断，成功一次清零 |
| 不调工具就编答案 | 直接回答"订单已发货"，其实没查 | 提示词要求"必须基于工具结果"，评测里专门测（第 31 周） |

**2. 错误信息怎么写，模型才改得对**

- **说清哪里错**：哪个字段、错误类型、模型传了什么。
- **给出正确选项**：可用工具列表、参数名列表、枚举值。今天第 3 步回传了"get_weather 的参数是 ['city']"，第 4 步模型就改对了。
- **不要贴堆栈**：Traceback 对模型没用，还浪费 token，可能泄露内部路径。
- **统一前缀**，比如"错误："开头，方便日志统计和前端标红。

**3. 死循环检测怎么做**

```
key = name + json.dumps(args, sort_keys=True)      # 参数顺序不同也算同一个调用
history.append(key)
if history[-3:] == [key] * 3: stop("loop_detected")  # 相同调用连续 3 次
```

- **sort_keys**：模型这次写 {"a":1,"b":2}，下次写 {"b":2,"a":1}，不排序就识别不出来。JSON 不合法时退回用原始字符串。
- **来回打转**：连续检测抓不到 A、B、A、B，可以再加"最近 6 次里同一调用出现 3 次以上"的窗口规则。
- **先提醒再停**：第一次检测到时，可以回传一条"你已用相同参数调用 3 次且结果相同，请换方法或直接回答"，给一次机会；再犯才停。今天的代码为了清楚直接停。
- **不要误伤**：轮询类工具（查任务状态）本来就会重复调用，可以在工具注册时标记 `allow_repeat`。

**4. 参数检查用 inspect.signature 先绑定**：`sig.bind(**args)` 不执行函数，只检查参数能不能对上，缺参数或多参数会抛 TypeError。注意今天第 3 步传的是 town，报的却是"缺少 city"，因为 bind 先检查必填参数。第 18 周会换成 Pydantic，连类型和取值范围一起校验。

**5. 从源头减少失败**：工具描述写清楚用途和参数含义；能用枚举就别用自由字符串；同一个 Agent 的工具别太多（几十个工具时选错的概率明显上升，要按场景分组）；OpenAI 的 strict 模式能保证参数符合 Schema，但保证不了"值是对的"，业务校验还是要做。

**在 YokeAgent 里**：工具执行统一走 `execute()`，任何异常都转成"错误："开头的 tool 消息；steps 表记录 `ok` 字段，看板统计每个工具的错误率，某个工具错误率高通常说明它的描述或 Schema 写得不好。死循环和连续错误的阈值放在 Agent 配置里。

**面试这样答：**我把 Agent 的失败分两类处理。模型能自己修正的，比如调用不存在的工具、JSON 不合法、参数名错，我把错误转成 tool 消息回传，写清哪里错、正确选项是什么，不贴堆栈，模型通常下一轮就能改对。模型改不了的我直接停：用工具名加排序后的参数做签名，相同调用连续 3 次判定死循环；再加连续错误计数，成功一次清零，连续 N 次就熔断。同时从源头减少错误：写好工具描述、多用枚举、控制工具数量。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day117_failures.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 117        # 打开这一天
node study-days/day.js 117 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day117_failures.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `def get_weather()` |
| 7 | `def search_news()` |
| 22 | `def execute()` |
| 37 | `def canonical()` |
| 43 | `def run()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Agent 三大失败模式：幻觉工具、参数错误、死循环。错误回传给模型自我修正，死循环直接停
import inspect
import json
```

#### 第 2 段 · 原文件第 5～9 行

```python
def get_weather(city: str) -> str:
    return f"{city}：小雨 12 度"
def search_news(q: str) -> str:
    return "暂无相关新闻"
TOOLS = {"get_weather": get_weather, "search_news": search_news}
```

#### 第 3 段 · 原文件第 11～20 行

```python
SCRIPT = [  # FakeLLM 每轮返回的 (工具名, 原始 arguments 字符串)，模拟真实模型会犯的错
    ("get_wether", '{"city": "武汉"}'),     # 幻觉工具：名字拼错
    ("get_weather", '{"city": 武汉}'),      # JSON 不合法：字符串没加引号
    ("get_weather", '{"town": "武汉"}'),    # 参数名编错
    ("get_weather", '{"city": "武汉"}'),    # 根据错误信息改对了
    ("search_news", '{"q": "武汉 天气"}'),
    ("search_news", '{"q": "武汉 天气"}'),
    ("search_news", '{"q": "武汉 天气"}'),  # 第 3 次一模一样的调用 → 判定死循环
    ("search_news", '{"q": "不会执行到这里"}'),
]
```

#### 第 4 段 · 原文件第 22～35 行

```python
def execute(name: str, raw_args: str) -> tuple[bool, str]:
    """执行一次工具调用；任何错误都转成给模型看的文字，而不是让整个 Agent 崩掉"""
    if name not in TOOLS:
        return False, f"错误：不存在工具 {name}，可用工具：{sorted(TOOLS)}"
    try:
        args = json.loads(raw_args)
    except json.JSONDecodeError as e:
        return False, f"错误：arguments 不是合法 JSON（{e.msg}，第 {e.pos} 个字符），请重新生成"
    sig = inspect.signature(TOOLS[name])
    try:
        sig.bind(**args)  # 先对签名做绑定检查，参数不对不执行
    except TypeError as e:
        return False, f"错误：参数不匹配（{e}），{name} 的参数是 {list(sig.parameters)}"
    return True, TOOLS[name](**args)
```

#### 第 5 段 · 原文件第 37～41 行

```python
def canonical(name: str, raw: str) -> str:
    try:  # 参数顺序不同但内容相同，也算同一个调用
        return name + json.dumps(json.loads(raw), sort_keys=True, ensure_ascii=False)
    except json.JSONDecodeError:
        return name + raw
```

#### 第 6 段 · 原文件第 43～55 行

```python
def run(max_steps: int = 10, loop_limit: int = 3, max_errors: int = 4) -> str:
    history: list[str] = []  # 规范化后的调用签名，用于死循环检测
    errors = 0
    for step, (name, raw) in enumerate(SCRIPT[:max_steps], start=1):
        history.append(canonical(name, raw))
        if len(history) >= loop_limit and len(set(history[-loop_limit:])) == 1:
            return f"停止：死循环（{name} 相同参数连续调用 {loop_limit} 次），第 {step} 步"
        ok, out = execute(name, raw)
        errors = 0 if ok else errors + 1  # 连续错误计数，成功一次就清零
        print(f"第 {step} 步 {'✓' if ok else '✗'} {name} -> {out}")
        if errors >= max_errors:
            return f"停止：连续 {max_errors} 次工具错误"
    return "停止：步数上限"
```

#### 第 7 段 · 原文件第 57～59 行

```python
print(run())
print("--- 把连续错误上限调成 2 ---")
print(run(max_errors=2))
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 步 ✗ get_wether -> 错误：不存在工具 get_wether，可用工具：['get_weather', 'search_news']
第 2 步 ✗ get_weather -> 错误：arguments 不是合法 JSON（Expecting value，第 9 个字符），请重新生成
第 3 步 ✗ get_weather -> 错误：参数不匹配（missing a required argument: 'city'），get_weather 的参数是 ['city']
第 4 步 ✓ get_weather -> 武汉：小雨 12 度
第 5 步 ✓ search_news -> 暂无相关新闻
第 6 步 ✓ search_news -> 暂无相关新闻
停止：死循环（search_news 相同参数连续调用 3 次），第 7 步
--- 把连续错误上限调成 2 ---
第 1 步 ✗ get_wether -> 错误：不存在工具 get_wether，可用工具：['get_weather', 'search_news']
第 2 步 ✗ get_weather -> 错误：arguments 不是合法 JSON（Expecting value，第 9 个字符），请重新生成
停止：连续 2 次工具错误
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，第 3 步模型传了 {"town": "武汉"}
# 回传给模型的错误信息里括号中的内容是？
```

- A. got an unexpected keyword argument 'town'
- B. missing a required argument: 'city'
- C. Expecting value

<details><summary>答案与解析</summary>

**正确答案：B**。inspect.signature().bind() 先检查必填参数，所以报的是缺少 city，而不是多了 town。

</details>

### 2. 先作答

# 第一次 run()（连续错误上限 4）在第几步停下？原因是？

- A. 第 3 步，连续 3 次工具错误
- B. 第 7 步，死循环
- C. 第 8 步，步数上限

<details><summary>答案与解析</summary>

**正确答案：B**。第 4 步成功后错误计数清零；第 5、6、7 步都是相同的 search_news 调用，第 7 步判定死循环，且这一步不执行。

</details>

### 3. 先作答

死循环检测时为什么要 json.dumps(args, sort_keys=True)？

- A. 让输出更好看
- B. 参数键顺序不同但内容相同时，也能识别成同一个调用
- C. json.dumps 默认会报错

<details><summary>答案与解析</summary>

**正确答案：B**。模型每次生成的键顺序可能不同，规范化后再比较。

</details>

### 4. 先作答

工具执行抛了异常，下面哪种回传内容最好？

- A. 完整的 Python Traceback
- B. "错误"两个字
- C. "错误：参数不匹配，get_weather 的参数是 ['city']"

<details><summary>答案与解析</summary>

**正确答案：C**。说清错在哪、正确选项是什么，模型才能改对；堆栈浪费 token 且可能泄露内部信息。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 调用了不存在的工具或参数传错怎么办？</summary>

不抛异常，把错误写成 tool 消息回传：说清错在哪、给出可用工具或正确参数，让模型下一轮自己修正。

</details>

<details><summary>2. 怎么检测 Agent 死循环？</summary>

工具名 + sort_keys 的参数 JSON 作签名，相同签名连续 N 次判定死循环；再加窗口规则抓来回打转，可先提醒一次再停。

</details>

<details><summary>3. 连续错误计数为什么成功一次要清零？</summary>

它要抓的是"改不对了"，偶发错误后改对说明自我修正有效，不应该累计到熔断。

</details>

## 动手任务

在今天的代码上：① 加"来回打转"检测：最近 6 次调用里同一签名出现 3 次就停（构造 A、B、A、B、A 的脚本验证）；② 第一次检测到死循环时先回传提醒"你已重复调用 3 次，请换方法或直接回答"，第二次再停；③ 给 `TOOLS` 加一个 `check_status(task_id)`，标记为允许重复，验证它不会被误判。交付：代码 + 3 个场景的输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我给 Agent Loop 写了一层失败保护：幻觉工具和参数错误回传，死循环和连续错误直接停（粘贴代码）。请你扮演资深 Agent 平台工程师做 Code Review：找出我的检测会漏掉或误判的场景（至少 3 个），每个只描述场景和后果，让我自己想怎么改，不要给代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 117 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day116](../Day116/README.md) ｜ [总目录](../INDEX.md) ｜ [Day118 →](../Day118/README.md)
