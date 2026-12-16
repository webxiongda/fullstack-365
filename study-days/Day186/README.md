# Day 186 · 函数：默认参数陷阱、*args / **kwargs、作用域

> 第 27 周 · Python 速通（对照 TS） ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-06-24（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会写带默认值、*args / **kwargs、仅关键字参数的函数，能解释默认参数陷阱和 LEGB 作用域规则

**为什么值得学**：Agent 的工具函数签名、装饰器、框架回调都建立在函数参数机制上；"可变默认参数"是 Python 面试出现频率最高的坑题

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
- `node study-days/day.js 186`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 186 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 186 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 186 天：函数：默认参数陷阱、*args / **kwargs、作用域」，阶段目标：会写带默认值、*args / **kwargs、仅关键字参数的函数，能解释默认参数陷阱和 LEGB 作用域规则。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么不能用可变对象做默认参数？
2. *args 和 **kwargs 分别是什么类型？
3. 什么时候会出现 UnboundLocalError？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 位置参数 | 按顺序传的参数：f(1, 2) |
| 关键字参数 | 按名字传的参数：f(a=1, b=2)，顺序随意，JS 只能靠传对象模拟 |
| *args | 把多出来的位置参数收集成 tuple，相当于 JS 的 ...rest |
| **kwargs | 把多出来的关键字参数收集成 dict |
| 作用域 LEGB | 找变量的顺序：Local 本函数 → Enclosing 外层函数 → Global 模块 → Built-in 内置 |
| nonlocal / global | 声明"我要改的是外层 / 模块级的那个变量" |
| 一等公民 | 函数可以赋值、当参数、当返回值，和 JS 一样 |

**结论**：Python 函数的参数比 JS 灵活（关键字参数、仅位置 / 仅关键字），但有一个和 JS 正好相反的规则：**默认值只在定义函数时计算一次**。

#### 1. 默认参数陷阱（必考）

```
def add_step(step, history=[]):   # [] 在 def 执行时就创建好了
    history.append(step)
    return history

add_step("plan")   # ['plan']
add_step("act")    # ['plan', 'act']  ← 上次的还在
```

- **原因**：`def` 是一条执行语句，执行时把默认值算好存在函数对象的 `__defaults__` 里。之后每次调用不传 history，用的都是这同一个列表。
- **和 JS 相反**：JS 的 `function f(h = [])` 每次调用都会重新求值，得到新数组。所以前端转 Python 特别容易踩。
- **正确写法**：用 `None` 当哨兵，`history: list[str] | None = None`，函数里 `if history is None: history = []`。
- dict、set、自定义对象做默认值同理。ruff 的 B006 规则会直接报出来，第 29 周接上 ruff 后就不会漏。

#### 2. 参数的五种形态

```
def run(task, /, model="gpt", *tools, max_steps=5, **extra):
#       ↑仅位置  ↑普通          ↑收集位置  ↑仅关键字     ↑收集关键字
```

| 写法 | 含义 | 用途 |
| --- | --- | --- |
| `/` 之前 | 只能按位置传 | 参数名以后想改也不影响调用方 |
| `*args` | 多余位置参数 → tuple | 不定数量的输入，如 `print(*values)` |
| 单独一个 `*` 或 *args 之后 | 只能按关键字传 | 布尔开关、配置项，强制写 `dry_run=True`，可读性高 |
| `**kwargs` | 多余关键字参数 → dict | 透传参数，装饰器里最常用 |

- 调用时 `*` / `**` 反过来是**展开**：`f(*[1, 2], **{"mode": "fast"})`，相当于 JS 的 `f(...arr)`，而 `**` 展开 dict 在 JS 里没有直接对应。
- 规则顺序：位置参数必须在关键字参数前面，`f(a=1, 2)` 是语法错误。
- 传参方式和 JS 一样是"传对象引用"：函数里给参数重新赋值不影响外面，但修改参数指向的 list 会影响外面。

#### 3. 作用域：LEGB 和 UnboundLocalError

- 读变量按 L → E → G → B 的顺序找，所以函数里可以直接读全局变量。
- **关键规则**：只要函数体里**对某个名字赋值**（包括 `+=`），Python 在编译时就把它当成局部变量。于是 `total += 1` 会先读局部的 total，此时还没赋值，抛 `UnboundLocalError`。JS 里对应的是 let 的暂时性死区。
- 要改模块级变量写 `global total`，要改外层函数的变量写 `nonlocal count`。实际项目里尽量少用 global，把状态放进对象或参数里。
- **if / for / while 不会创建新作用域**（函数、类、推导式才会）：for 循环结束后循环变量还能访问，行为像 JS 的 var，不像 let。

#### 4. 函数是对象

- 可以放进 dict 做分发表：`handlers = {"search": search, "read": read}`，然后 `handlers[name](arg)`，这就是最简单的工具路由。
- `lambda` 只能写**一个表达式**，不能有语句和多行，比 JS 箭头函数弱很多；逻辑稍复杂就用 def。
- 函数第一行的字符串是 **docstring**，通过 `fn.__doc__` 读取。后面做工具调用时，工具的描述就从 docstring 和类型注解自动生成。

#### 在 YokeAgent 里用在哪

工具函数签名统一写成 `def tool(query: str, *, limit: int = 5) -> str`：业务参数按位置，配置项强制关键字。执行器透传参数时用 `**kwargs`；记录调用历史的 list 绝不能当默认参数，否则不同用户的运行会串数据。

**面试这样答：**默认参数在 def 执行时只求值一次，保存在函数对象上，所以可变默认值会在多次调用之间共享，正确做法是用 None 做默认值再在函数内新建。*args 收集多余位置参数为 tuple，**kwargs 收集多余关键字参数为 dict，单独的星号之后是仅关键字参数。变量查找按 LEGB，函数里对变量赋值会让它成为局部变量，要改外层变量需要 nonlocal 或 global。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day04_functions.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 186        # 打开这一天
node study-days/day.js 186 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day04_functions.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `# 1.` |
| 6 | `def add_step_bad()` |
| 15 | `def add_step()` |
| 25 | `# 2.` |
| 26 | `def call_tool()` |
| 38 | `# 3.` |
| 39 | `def run_agent()` |
| 49 | `# 4.` |
| 53 | `def bump_bad()` |
| 63 | `def make_counter()` |
| 66 | `def inc()` |
| 77 | `# 5.` |

### 分段参考（共 18 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 第 4 天：函数——默认参数陷阱、*args / **kwargs、作用域
from collections.abc import Callable
```

#### 第 2 段 · 原文件第 5～8 行

```python
# 1. 默认参数陷阱：默认值在 def 执行时只算一次，所有调用共用同一个 list
def add_step_bad(step: str, history: list[str] = []) -> list[str]:
    history.append(step)
    return history
```

#### 第 3 段 · 原文件第 11 行

```python
print(add_step_bad("plan"), add_step_bad("act"))
```

#### 第 4 段 · 原文件第 14～19 行

```python
# 正确写法：用 None 做哨兵，函数里再新建
def add_step(step: str, history: list[str] | None = None) -> list[str]:
    if history is None:
        history = []
    history.append(step)
    return history
```

#### 第 5 段 · 原文件第 22 行

```python
print(add_step("plan"), add_step("act"))
```

#### 第 6 段 · 原文件第 25～27 行

```python
# 2. *args 收集多余的位置参数（tuple），**kwargs 收集多余的关键字参数（dict）
def call_tool(name: str, *args: int, **kwargs: str) -> str:
    return f"{name} args={args} kwargs={kwargs}"
```

#### 第 7 段 · 原文件第 30 行

```python
print(call_tool("add", 1, 2, mode="fast"))
```

#### 第 8 段 · 原文件第 32～35 行

```python
# 调用时 * 和 ** 反过来是"展开"，类似 JS 的 ...
nums = [3, 4]
opts = {"mode": "safe"}
print(call_tool("add", *nums, **opts))
```

#### 第 9 段 · 原文件第 38～40 行

```python
# 3. / 之前只能按位置传，* 之后只能按关键字传
def run_agent(task: str, /, *, max_steps: int = 5, dry_run: bool = False) -> str:
    return f"{task}: max_steps={max_steps}, dry_run={dry_run}"
```

#### 第 10 段 · 原文件第 43～47 行

```python
print(run_agent("写周报", max_steps=3))
try:
    run_agent("写周报", 3)  # 第二个参数只能写 max_steps=3
except TypeError as e:
    print("TypeError:", e)
```

#### 第 11 段 · 原文件第 49～50 行

```python
# 4. 作用域 LEGB：Local -> Enclosing -> Global -> Built-in
total = 0
```

#### 第 12 段 · 原文件第 53～57 行

```python
def bump_bad() -> None:
    try:
        total += 1  # 函数里有赋值，total 就被当成局部变量
    except UnboundLocalError as e:
        print("UnboundLocalError:", e)
```

#### 第 13 段 · 原文件第 60 行

```python
bump_bad()
```

#### 第 14 段 · 原文件第 63～64 行

```python
def make_counter() -> Callable[[], int]:
    count = 0
```

#### 第 15 段 · 原文件第 66～69 行

```python
    def inc() -> int:
        nonlocal count  # 改外层函数的变量要声明 nonlocal
        count += 1
        return count
```

#### 第 16 段 · 原文件第 71 行

```python
    return inc
```

#### 第 17 段 · 原文件第 74～75 行

```python
counter = make_counter()
print(counter(), counter(), counter())
```

#### 第 18 段 · 原文件第 77～79 行

```python
# 5. 函数是一等公民：可以当参数、放进 dict
handlers = {"double": lambda x: x * 2, "square": lambda x: x**2}
print({name: fn(5) for name, fn in handlers.items()})
```

### 参考输出（你的程序最后应该打印出这些）

```text
['plan', 'act'] ['plan', 'act']
['plan'] ['act']
add args=(1, 2) kwargs={'mode': 'fast'}
add args=(3, 4) kwargs={'mode': 'safe'}
写周报: max_steps=3, dry_run=False
TypeError: run_agent() takes 1 positional argument but 2 were given
UnboundLocalError: cannot access local variable 'total' where it is not associated with a value
1 2 3
{'double': 10, 'square': 25}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
def f(a, b=[]):
    b.append(a)
    return len(b)

print(f(1), f(2), f(3, []))
```

- A. 1 1 1
- B. 1 2 1
- C. 1 2 3

<details><summary>答案与解析</summary>

**正确答案：B**。前两次共用同一个默认列表；第三次传了新列表，所以是 1。

</details>

### 2. 看代码，猜输出

```python
def h(*args, **kw):
    return len(args), sorted(kw)

print(h(1, 2, a=3, b=4))
```

- A. (4, [])
- B. (2, ['a', 'b'])
- C. (2, [3, 4])

<details><summary>答案与解析</summary>

**正确答案：B**。1、2 进 args；a、b 进 kw，sorted(dict) 排序的是键。

</details>

### 3. 看代码，猜输出

```python
total = 0
def bump():
    total += 1
bump()
```

- A. total 变成 1
- B. UnboundLocalError
- C. 什么都不发生

<details><summary>答案与解析</summary>

**正确答案：B**。函数里对 total 赋值，它被当成局部变量；+= 要先读它，此时还没赋值。需要 global total。

</details>

### 4. 看代码，猜输出

```python
def run(task, *, dry_run=False): ...

下面哪个调用合法？
```

- A. run("a", True)
- B. run("a", dry_run=True)
- C. run(task="a", True)

<details><summary>答案与解析</summary>

**正确答案：B**。* 之后的参数只能按关键字传；位置参数也不能写在关键字参数后面。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么不能用可变对象做默认参数？</summary>

默认值在 def 执行时只算一次，存在函数对象上，多次调用共用同一个对象；用 None 做哨兵，函数里再新建。

</details>

<details><summary>2. *args 和 **kwargs 分别是什么类型？</summary>

*args 是 tuple，收集多余位置参数；**kwargs 是 dict，收集多余关键字参数。调用时 * / ** 表示展开。

</details>

<details><summary>3. 什么时候会出现 UnboundLocalError？</summary>

函数里对一个名字赋值，它就成了局部变量；赋值前先读它就报错。改外层变量要 nonlocal / global。

</details>

## 动手任务

写 `tool_call.py`：① 定义 `def call_tool(name: str, /, *args: str, timeout: float = 10, **options: str) -> str`，返回一段描述调用的字符串。② 用一个 dict 做分发表，注册 `upper` 和 `reverse` 两个工具函数，`call_tool` 按名字查表执行。③ 写一个 `make_history()` 闭包，每次调用 `record(step)` 返回当前全部记录，验证两个 history 之间互不影响。④ 故意写一个可变默认参数的版本，用 `uvx ruff check --select B006` 看它能不能被检查出来。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Python 函数参数和作用域。请出 4 道题考我：默认参数陷阱、*args/**kwargs 展开、仅关键字参数、UnboundLocalError，每题先让我预测输出，再让我解释原因。我答错时给提示让我重新推理，不要直接说答案。最后问我一个"Python 和 JS 默认参数有什么区别"的面试题并点评我的回答。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 186 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day185](../Day185/README.md) ｜ [总目录](../INDEX.md) ｜ [Day187 →](../Day187/README.md)
