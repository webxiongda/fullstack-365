# Day 193 · 闭包与装饰器

> 第 28 周 · Python 进阶语法 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-01（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：理解闭包和延迟绑定，能手写普通装饰器、带参数的装饰器和注册型装饰器，说清多个装饰器的执行顺序

**为什么值得学**：FastAPI 的 @app.get、Agent 框架的 @tool、重试和限流都是装饰器；"手写一个带参数的重试装饰器"是 Python 面试的经典手写题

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
- `node study-days/day.js 193`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 193 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 193 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 193 天：闭包与装饰器」，阶段目标：理解闭包和延迟绑定，能手写普通装饰器、带参数的装饰器和注册型装饰器，说清多个装饰器的执行顺序。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 装饰器的本质是什么？什么时候执行？
2. 为什么要用 functools.wraps？
3. 多个装饰器的执行顺序？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 闭包 closure | 内层函数记住了外层函数的变量，外层函数返回后还能用，和 JS 完全一样 |
| 延迟绑定 late binding | 闭包记住的是**变量**，调用时才去读它当时的值，不是创建时的值 |
| 装饰器 decorator | 接收一个函数、返回一个新函数的函数；@deco 是语法糖 |
| 高阶函数 | 参数或返回值是函数的函数，装饰器就是高阶函数 |
| functools.wraps | 把原函数的名字、文档复制到包装函数上，避免"改头换面" |
| 注册型装饰器 | 不包装函数，只是把函数登记到某个表里再原样返回，如 @app.get、@tool |
| lru_cache | 标准库自带的缓存装饰器，相同参数直接返回上次结果 |

**结论**：`@deco` 放在函数上面，等价于定义完之后执行 `fn = deco(fn)`。装饰器就是前端熟悉的**高阶函数 / React HOC**，只是 Python 给了一个专门的语法，而且**在定义函数时（通常是 import 时）就执行**。

#### 1. 闭包和延迟绑定

- 闭包和 JS 一样：`make_counter()` 返回的 `inc` 记住了 count，改它要写 `nonlocal count`（第 186 天）。
- **延迟绑定坑**：`[lambda: i for i in range(3)]` 三个函数调用结果都是 2。因为它们记住的是同一个变量 i，调用时循环早已结束，i 停在 2。
- JS 里 `for (var i ...)` 有同样的问题，`let` 每轮新建绑定所以没问题。**Python 没有 let**，修法是用默认参数在创建时"拍快照"：`lambda i=i: i`，或者用 `functools.partial`。
- 这个坑在 Agent 代码里很常见：循环里给每个工具生成回调函数，结果所有回调都指向最后一个工具。

#### 2. 装饰器的三种写法

```
# ① 最基本的包装型：在调用前后加逻辑
def log_call(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        print("调用", fn.__name__)
        return fn(*args, **kwargs)
    return wrapper

# ② 带参数：多一层，先接参数，返回真正的装饰器
def retry(times):
    def decorator(fn):
        @functools.wraps(fn)
        def wrapper(*args, **kwargs):
            ...  # 失败就重试 times 次
        return wrapper
    return decorator

@retry(times=3)        # 先执行 retry(3) 得到 decorator，再 decorator(fn)
def web_search(q): ...

# ③ 注册型：不包装，只登记
TOOLS = {}
def tool(fn):
    TOOLS[fn.__name__] = fn
    return fn
```

- wrapper 用 `*args, **kwargs` 接收并原样透传，这样能装饰任何签名的函数（第 186 天学的就用在这里）。
- **一定加 `@functools.wraps(fn)`**：不加的话被装饰后的函数 `__name__` 变成 "wrapper"、docstring 丢失。注册表按名字登记、日志打印函数名、FastAPI 根据签名生成文档都会出错。
- 带参数和不带参数的区别只看 `@` 后面：`@retry(times=3)` 有括号，说明 retry 是"返回装饰器的函数"。

#### 3. 多个装饰器的顺序（必考）

```
@tool          # 第 3 个装饰，拿到的是已经包了两层的函数
@log_call      # 第 2 个装饰
@retry(3)      # 第 1 个装饰，离函数最近
def web_search(q): ...
# 等价于：web_search = tool(log_call(retry(3)(web_search)))
```

**装饰时从下往上，调用时从外往里**。像洋葱：retry 在最里层，log 在外面，所以日志只打一次，重试在日志里面发生；如果把 log_call 放到 retry 下面，每次重试都会打一条日志。

#### 4. 装饰器什么时候执行

- 装饰器在 **def 语句执行时**运行，也就是模块被 import 时，而不是函数被调用时。
- 所以注册型装饰器有个隐含前提：**定义工具的模块必须被 import 过**，工具才会出现在注册表里。这就是为什么 YokeAgent 要在 `tools/__init__.py` 里统一 import 所有工具模块。FastAPI 的路由也是同理。

#### 5. 和前端对照，以及常见内置装饰器

| Python | 前端 |
| --- | --- |
| 函数装饰器 | 高阶函数 `withRetry(fn)`、React HOC `withAuth(Page)` |
| 装饰类、方法 | TS / ES 装饰器（只能用在 class 和成员上，Python 能用在任何函数上） |
| `@functools.lru_cache` | `useMemo` / lodash.memoize |
| `@app.get("/runs")` | Express 的 `app.get("/runs", handler)` |

本周已经见过的内置装饰器：`@property`、`@classmethod`、`@dataclass`、`@total_ordering`，明天还有 `@contextmanager`。给装饰器写精确的类型注解要用 `ParamSpec`，第 29 周学泛型时补上。

#### 在 YokeAgent 里用在哪

`@tool` 把函数注册进工具表，并从函数名、docstring、类型注解生成给模型看的工具描述；`@retry` 包住调用外部 API 的工具，只对网络类错误重试；后面还会有 `@trace` 记录每次工具调用的参数和耗时。

**面试这样答：**装饰器是接收函数返回新函数的高阶函数，@deco 等价于 fn = deco(fn)，在函数定义时执行。包装函数用 *args、**kwargs 透传参数，并用 functools.wraps 保留原函数的元信息。带参数的装饰器多一层，先接收参数再返回装饰器。多个装饰器从下往上装饰、从外往里执行。闭包记住的是变量而不是值，循环里创建闭包要用默认参数绑定当前值。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day11_decorator.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 193        # 打开这一天
node study-days/day.js 193 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day11_decorator.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `# 1.` |
| 11 | `# 2.` |
| 15 | `def tool()` |
| 20 | `# 3.` |
| 21 | `def retry()` |
| 22 | `def decorator()` |
| 24 | `def wrapper()` |
| 37 | `def log_call()` |
| 39 | `def wrapper()` |
| 52 | `def web_search()` |
| 65 | `def always_fail()` |

### 分段参考（共 14 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 第 11 天：闭包与装饰器
import functools
from collections.abc import Callable
from typing import Any
```

#### 第 2 段 · 原文件第 6～9 行

```python
# 1. 闭包的经典坑：循环里的 lambda 记住的是变量，不是当时的值
late = [lambda: i for i in range(3)]
bound = [lambda i=i: i for i in range(3)]  # 用默认参数把当时的值"拍个快照"
print([f() for f in late], [f() for f in bound])
```

#### 第 3 段 · 原文件第 11～12 行

```python
# 2. 装饰器 = 接收函数、返回新函数的高阶函数；@tool 等价于 fn = tool(fn)
TOOLS: dict[str, Callable[..., Any]] = {}
```

#### 第 4 段 · 原文件第 15～17 行

```python
def tool(fn: Callable[..., Any]) -> Callable[..., Any]:
    TOOLS[fn.__name__] = fn  # 注册后原样返回，不包装
    return fn
```

#### 第 5 段 · 原文件第 20～30 行

```python
# 3. 带参数的装饰器 = 三层：参数 -> 装饰器 -> 包装函数
def retry(times: int) -> Callable[[Callable[..., Any]], Callable[..., Any]]:
    def decorator(fn: Callable[..., Any]) -> Callable[..., Any]:
        @functools.wraps(fn)  # 保留原函数的 __name__ / __doc__
        def wrapper(*args: Any, **kwargs: Any) -> Any:
            for attempt in range(1, times + 1):
                try:
                    return fn(*args, **kwargs)
                except ConnectionError as e:
                    print(f"  第 {attempt} 次失败：{e}")
            raise RuntimeError(f"{fn.__name__} 重试 {times} 次仍失败")
```

#### 第 6 段 · 原文件第 32 行

```python
        return wrapper
```

#### 第 7 段 · 原文件第 34 行

```python
    return decorator
```

#### 第 8 段 · 原文件第 37～41 行

```python
def log_call(fn: Callable[..., Any]) -> Callable[..., Any]:
    @functools.wraps(fn)
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        print(f"→ 调用 {fn.__name__}，参数 {args}")
        return fn(*args, **kwargs)
```

#### 第 9 段 · 原文件第 43 行

```python
    return wrapper
```

#### 第 10 段 · 原文件第 46 行

```python
calls = {"n": 0}  # 用来模拟"前两次网络失败，第三次成功"
```

#### 第 11 段 · 原文件第 49～57 行

```python
@tool  # 最外层：最后装饰，拿到的是已经包了 retry 和 log 的函数
@log_call
@retry(times=3)  # 最里层：最先装饰
def web_search(query: str) -> str:
    """搜索网页"""
    calls["n"] += 1
    if calls["n"] < 3:
        raise ConnectionError("网络抖动")
    return f"关于 {query} 的 5 条结果"
```

#### 第 12 段 · 原文件第 60～61 行

```python
print(web_search("uv 是什么"))
print(list(TOOLS), web_search.__name__, web_search.__doc__)
```

#### 第 13 段 · 原文件第 64～66 行

```python
@retry(times=2)
def always_fail() -> None:
    raise ConnectionError("服务挂了")
```

#### 第 14 段 · 原文件第 69～72 行

```python
try:
    always_fail()
except RuntimeError as e:
    print("RuntimeError:", e)
```

### 参考输出（你的程序最后应该打印出这些）

```text
[2, 2, 2] [0, 1, 2]
→ 调用 web_search，参数 ('uv 是什么',)
  第 1 次失败：网络抖动
  第 2 次失败：网络抖动
关于 uv 是什么 的 5 条结果
['web_search'] web_search 搜索网页
  第 1 次失败：服务挂了
  第 2 次失败：服务挂了
RuntimeError: always_fail 重试 2 次仍失败
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
fs = [lambda: i for i in range(3)]
print([f() for f in fs])
```

- A. [0, 1, 2]
- B. [2, 2, 2]
- C. [3, 3, 3]

<details><summary>答案与解析</summary>

**正确答案：B**。三个 lambda 记住的是同一个变量 i，调用时 i 已经是 2。用 lambda i=i: i 修复。

</details>

### 2. 看代码，猜输出

```python
def deco(fn):
    print("装饰", fn.__name__)
    return fn

@deco
def a():
    print("运行 a")

print("开始")
a()
```

- A. 开始 / 装饰 a / 运行 a
- B. 装饰 a / 开始 / 运行 a
- C. 开始 / 运行 a

<details><summary>答案与解析</summary>

**正确答案：B**。装饰器在 def 执行时就运行，比"开始"更早。

</details>

### 3. 看代码，猜输出

```python
def tag(name):
    def deco(fn):
        def w():
            return f"<{name}>{fn()}</{name}>"
        return w
    return deco

@tag("b")
@tag("i")
def hi():
    return "hi"

print(hi())
```

- A. &lt;i&gt;&lt;b&gt;hi&lt;/b&gt;&lt;/i&gt;
- B. &lt;b&gt;&lt;i&gt;hi&lt;/i&gt;&lt;/b&gt;
- C. &lt;b&gt;hi&lt;/b&gt;

<details><summary>答案与解析</summary>

**正确答案：B**。从下往上装饰：先包 i，再在外面包 b；调用时从外往里。

</details>

### 4. 先作答

接上题，print(hi.__name__) 输出？

- A. hi
- B. w
- C. deco

<details><summary>答案与解析</summary>

**正确答案：B**。没用 functools.wraps，被装饰后的函数就是内部的 w。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 装饰器的本质是什么？什么时候执行？</summary>

接收函数返回新函数的高阶函数，@deco 等价于 fn = deco(fn)；在 def 执行时（通常是 import 时）运行。

</details>

<details><summary>2. 为什么要用 functools.wraps？</summary>

保留原函数的 __name__、__doc__、签名等元信息，否则注册表、日志、文档生成都会拿到 wrapper。

</details>

<details><summary>3. 多个装饰器的执行顺序？</summary>

装饰时从下往上（离函数最近的先装饰），调用时从外往里，像洋葱。

</details>

## 动手任务

写 `tool_decorators.py`：① 写注册型装饰器 `@tool`，把函数登记到 `TOOLS`，同时记录它的 docstring 作为描述；② 写带参数的 `@timeout_budget(max_calls: int)`，同一个函数调用超过 max_calls 次就抛异常（用闭包计数）；③ 写 `@log_call` 打印函数名和参数；④ 三个叠在一个工具上，调换 log_call 和 timeout_budget 的顺序，观察输出差别，并在注释里解释。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Python 闭包和装饰器。请你像面试官一样让我现场手写一个带参数的重试装饰器 retry(times, exceptions)：只对指定异常重试，最终失败时抛出最后一次的异常，并保留原函数元信息。我贴出代码后，你逐条指出问题（有没有 wraps、异常有没有被吞、参数透传是否完整），只给提示不给答案。然后追问"多个装饰器的执行顺序"和"装饰器在什么时候执行"。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 193 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day192](../Day192/README.md) ｜ [总目录](../INDEX.md) ｜ [Day194 →](../Day194/README.md)
