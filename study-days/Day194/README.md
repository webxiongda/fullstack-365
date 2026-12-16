# Day 194 · 上下文管理器 with 与异常体系

> 第 28 周 · Python 进阶语法 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-02（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握 Python 异常体系和 try / except / else / finally，会自定义业务异常、用 raise from 保留原因，能用类和 @contextmanager 写上下文管理器

**为什么值得学**：Agent 要在沙箱、数据库事务、锁、临时文件这些资源用完后保证释放，靠的就是 with；异常分层决定了"哪些错误重试、哪些直接失败"，面试常追问 CancelledError 为什么不是 Exception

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
- `node study-days/day.js 194`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 194 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 194 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 194 天：上下文管理器 with 与异常体系」，阶段目标：掌握 Python 异常体系和 try / except / else / finally，会自定义业务异常、用 raise from 保留原因，能用类和 @contextmanager 写上下文管理器。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么 CancelledError 和 KeyboardInterrupt 不继承 Exception？
2. raise X from e 有什么用？
3. with 背后发生了什么？@contextmanager 要注意什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| BaseException / Exception | 所有异常的根是 BaseException；业务代码只捕获它的子类 Exception |
| raise ... from e | 抛新异常时挂上原始原因，相当于 JS 的 new Error(msg, { cause: e }) |
| 上下文管理器 | 实现了 __enter__ / __exit__ 的对象，配合 with 使用，保证收尾代码一定执行 |
| @contextmanager | 用一个带 yield 的生成器函数写上下文管理器，yield 前是进入，后是退出 |
| EAFP | "先做了再说，出错再处理"，Python 推荐的风格，对应 LBYL "先检查再做" |
| ExceptionGroup | 3.11 新增，一次装多个异常，配合 except* 使用，并发任务里会遇到 |

**结论**：**业务异常自己建一棵继承树，调用方按层级捕获；资源一律用 with 管理**，不管中间有没有异常，__exit__ 都会执行。with 就是把 try / finally 封装成可复用的对象。

#### 1. 异常体系（只记关键分支）

```
BaseException
├── SystemExit              # sys.exit() 抛的
├── KeyboardInterrupt       # Ctrl + C
├── GeneratorExit
├── asyncio.CancelledError  # 3.8 起在这里，不在 Exception 下面
└── Exception               # 业务代码只捕获这一支
    ├── ValueError / TypeError / KeyError / IndexError
    ├── OSError → FileNotFoundError, ConnectionError, TimeoutError
    └── YokeError（自己定义的根）→ ToolError, BudgetExceeded …
```

- `except Exception` 故意接不住 Ctrl+C 和协程取消：如果 Agent 的工具代码写了 `except Exception: pass`，用户点"停止"时取消信号不会被吞掉，任务能正常停下。这就是 CancelledError 被移出 Exception 的原因。
- **永远不要写裸的 `except:`**，它连 KeyboardInterrupt 都会吞掉。

#### 2. try 的完整形态

| 块 | 什么时候执行 | JS 对应 |
| --- | --- | --- |
| `try` | 正常执行 | try |
| `except X as e` | 抛了 X（或子类）时，可以写多个，从上到下匹配第一个 | catch（只能一个，要自己 instanceof） |
| `else` | try 没抛异常时，放"只在成功后才做"的代码，避免被误捕获 | 无 |
| `finally` | 无论如何都执行，包括 try 里 return 了 | finally |

- try 里 return 了，finally 仍然会在返回前执行；finally 里如果也 return，会覆盖 try 的返回值（别这么写）。
- `except ... as e` 的 e 在块结束后会被删除，块外再用 e 是 NameError。要保留就赋给别的变量。
- 在 except 里原样往上抛用 `raise`（不带参数），能保留完整调用栈。

#### 3. 自定义异常与 raise from

- 每个项目定义一个根异常（`class YokeError(Exception)`），下面按含义分子类。调用方可以 `except ToolError` 精确处理，也可以 `except YokeError` 兜底，不会误捕获第三方库的异常。
- 把底层异常翻译成业务异常时用 `raise ToolError(...) from e`：原异常存进 `__cause__`，日志里会显示 "The above exception was the direct cause of…"，排查时两层都能看到。
- 不写 from 时 Python 也会把原异常存进 `__context__`，但提示语是 "During handling of the above exception, another exception occurred"，看起来像处理过程又出了 bug。想刻意隐藏原因就写 `from None`。
- Python 偏好 **EAFP**：直接 `d[key]` 然后 `except KeyError`，而不是先 `if key in d`。在并发场景里"先检查再做"之间状态可能已经变了，EAFP 更安全。

#### 4. with 和上下文管理器

```
with Sandbox("a") as box:   # 1. 调 __enter__()，返回值赋给 box
    ...                     # 2. 执行代码块
                            # 3. 不管有没有异常，都调 __exit__(类型, 异常, 栈)
```

- `__exit__` 收到异常信息；**返回 True 表示"这个异常我处理了"**，异常就不会往外抛。大多数情况应返回 False / None，让异常继续传播。
- `@contextmanager` 写法更短：yield 之前是 enter，yield 的值给 as，yield 之后是 exit。**yield 必须包在 try / finally 里**，否则代码块抛异常时 yield 后面的清理代码不会执行，资源就泄漏了。
- 标准库里的现成工具：`open()` 文件、`threading.Lock()`、`tempfile.TemporaryDirectory()`、`contextlib.suppress(异常)` 忽略指定异常、`contextlib.ExitStack` 动态管理不定数量的资源。
- 前端对照：TS 5.2 的 `using res = getResource()` 配合 `Symbol.dispose`，作用域结束自动释放，就是借鉴的 with。

#### 5. 3.11 的 ExceptionGroup（了解）

并发跑多个任务时可能同时失败好几个，`ExceptionGroup` 把它们装在一起，用 `except* ToolError` 按类型分别处理。第 30 周的 `asyncio.TaskGroup` 会直接抛它，到时候细讲。

#### 在 YokeAgent 里用在哪

工具执行包在 `with sandbox(run_id):` 里，退出时一定清理临时目录和子进程；数据库事务用 `with session.begin():`，异常自动回滚；工具报错统一翻译成 `ToolError`，执行器据此决定"回传给模型重试"还是"直接失败"，而 CancelledError 永远不吞，保证用户能随时停止。

**面试这样答：**Python 异常的根是 BaseException，业务代码只捕获 Exception，KeyboardInterrupt 和 asyncio.CancelledError 不在 Exception 下面，避免被通用捕获吞掉。try 的 else 在没有异常时执行，finally 总会执行。项目里定义一个根业务异常再分子类，转换底层异常时用 raise from 保留原因。资源用 with 管理，__enter__ 获取，__exit__ 在任何情况下释放，返回 True 会吞掉异常；用 contextmanager 写时要把 yield 放进 try / finally。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day12_context.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 194        # 打开这一天
node study-days/day.js 194 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day12_context.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `# 1.` |
| 8 | `class YokeError` |
| 11 | `class ToolError` |
| 14 | `class BudgetExceeded` |
| 17 | `# 2.` |
| 29 | `# 3.` |
| 30 | `def call_tool()` |
| 43 | `# 4.` |
| 44 | `class Sandbox` |
| 45 | `def __init__()` |
| 48 | `def __enter__()` |
| 52 | `def __exit__()` |
| 64 | `# 5.` |
| 66 | `def run_scope()` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 第 12 天：上下文管理器 with 与异常体系
import asyncio
from collections.abc import Iterator
from contextlib import contextmanager, suppress
```

#### 第 2 段 · 原文件第 7～8 行

```python
# 1. 自定义异常体系：业务异常都继承一个根，调用方可以按层级捕获
class YokeError(Exception): ...  # YokeAgent 所有业务异常的基类
```

#### 第 3 段 · 原文件第 11 行

```python
class ToolError(YokeError): ...
```

#### 第 4 段 · 原文件第 14 行

```python
class BudgetExceeded(YokeError): ...
```

#### 第 5 段 · 原文件第 17～26 行

```python
# 2. try / except / else / finally 的执行顺序
for b in (3, 0):
    try:
        result = 6 // b
    except ZeroDivisionError:
        print("  except：除数为 0")
    else:
        print("  else：没出错才执行，结果", result)
    finally:
        print("  finally：无论如何都执行")
```

#### 第 6 段 · 原文件第 29～34 行

```python
# 3. raise ... from：把底层异常包成业务异常，保留原始原因（类似 JS 的 new Error(msg, { cause })）
def call_tool(name: str) -> str:
    try:
        return {"search": "ok"}[name]
    except KeyError as e:
        raise ToolError(f"工具 {name} 未注册") from e
```

#### 第 7 段 · 原文件第 37～40 行

```python
try:
    call_tool("shell")
except YokeError as e:  # 捕获基类，子类都能接住
    print(type(e).__name__, "|", e, "| 原因：", repr(e.__cause__))
```

#### 第 8 段 · 原文件第 43～46 行

```python
# 4. 类写法的上下文管理器：__enter__ 进入，__exit__ 一定会执行
class Sandbox:
    def __init__(self, name: str) -> None:
        self.name = name
```

#### 第 9 段 · 原文件第 48～50 行

```python
    def __enter__(self) -> "Sandbox":
        print(f"  创建沙箱 {self.name}")
        return self  # 返回值就是 as 后面的变量
```

#### 第 10 段 · 原文件第 52～54 行

```python
    def __exit__(self, exc_type: type[BaseException] | None, *_: object) -> bool:
        print(f"  销毁沙箱 {self.name}，异常：{exc_type.__name__ if exc_type else None}")
        return exc_type is BudgetExceeded  # 返回 True 表示"异常我处理了，别往外抛"
```

#### 第 11 段 · 原文件第 57～61 行

```python
with Sandbox("a") as box:
    print("  在沙箱里运行", box.name)
with Sandbox("b"):
    raise BudgetExceeded("超出预算")  # 被 __exit__ 吞掉
print("BudgetExceeded 被吞掉，程序继续")
```

#### 第 12 段 · 原文件第 64～72 行

```python
# 5. 生成器写法：yield 之前是 enter，之后（放 finally 里）是 exit
@contextmanager
def run_scope(run_id: str) -> Iterator[list[str]]:
    logs: list[str] = [f"open {run_id}"]
    try:
        yield logs
    finally:
        logs.append(f"close {run_id}")
        print("  run_scope 日志：", logs)
```

#### 第 13 段 · 原文件第 75～80 行

```python
with suppress(ToolError), run_scope("r1") as logs:  # suppress：指定的异常直接忽略
    logs.append("step 1")
    call_tool("shell")
# 6. except Exception 接不住 Ctrl+C 和协程取消，这是故意的设计
print("KeyboardInterrupt 是 Exception 子类吗？", issubclass(KeyboardInterrupt, Exception))
print("CancelledError 是 Exception 子类吗？", issubclass(asyncio.CancelledError, Exception))
```

### 参考输出（你的程序最后应该打印出这些）

```text
  else：没出错才执行，结果 2
  finally：无论如何都执行
  except：除数为 0
  finally：无论如何都执行
ToolError | 工具 shell 未注册 | 原因： KeyError('shell')
  创建沙箱 a
  在沙箱里运行 a
  销毁沙箱 a，异常：None
  创建沙箱 b
  销毁沙箱 b，异常：BudgetExceeded
BudgetExceeded 被吞掉，程序继续
  run_scope 日志： ['open r1', 'step 1', 'close r1']
KeyboardInterrupt 是 Exception 子类吗？ False
CancelledError 是 Exception 子类吗？ False
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
def f():
    try:
        return "try"
    finally:
        print("finally")

print(f())
```

- A. 只输出 try
- B. 先 finally 后 try（两行）
- C. 先 try 后 finally（两行）

<details><summary>答案与解析</summary>

**正确答案：B**。return 之前会先执行 finally，所以先打印 finally，再打印返回值。

</details>

### 2. 看代码，猜输出

```python
@contextmanager
def scope():
    print("open")
    yield
    print("close")

try:
    with scope():
        raise ValueError("x")
except ValueError:
    print("caught")
```

- A. open / close / caught
- B. open / caught
- C. open / close

<details><summary>答案与解析</summary>

**正确答案：B**。异常在 yield 处抛出，yield 后面的代码没执行。要把 yield 包进 try / finally 才能保证 close。

</details>

### 3. 看代码，猜输出

```python
try:
    1 / 0
except ZeroDivisionError as e:
    pass
print(e)
```

- A. division by zero
- B. NameError: name 'e' is not defined
- C. None

<details><summary>答案与解析</summary>

**正确答案：B**。except 块结束时 e 会被删除，避免异常对象和调用栈形成循环引用。

</details>

### 4. 先作答

Agent 工具代码里写了 except Exception: pass，用户点击"停止"触发 asyncio.CancelledError，会怎样？

- A. 被吞掉，任务继续运行
- B. 不会被捕获，取消正常生效
- C. 程序崩溃

<details><summary>答案与解析</summary>

**正确答案：B**。CancelledError 从 3.8 起继承 BaseException，except Exception 接不住它。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么 CancelledError 和 KeyboardInterrupt 不继承 Exception？</summary>

防止业务代码的 except Exception 把"停止 / 取消"信号吞掉，让任务能可靠地被终止。

</details>

<details><summary>2. raise X from e 有什么用？</summary>

把原始异常存进 __cause__，日志里同时显示两层原因；把底层异常翻译成业务异常时使用。

</details>

<details><summary>3. with 背后发生了什么？@contextmanager 要注意什么？</summary>

进入调 __enter__，退出无论是否异常都调 __exit__，返回 True 会吞异常；生成器写法要把 yield 包进 try / finally。

</details>

## 动手任务

写 `run_guard.py`：① 定义 `YokeError` → `ToolError`、`BudgetExceeded` 异常树；② 用 `@contextmanager` 写 `run_guard(run_id: str, budget: int)`：进入时打印开始，退出时一定打印"清理 run_id"，代码块里抛 BudgetExceeded 时记录并吞掉，其他异常继续往外抛；③ 写一个函数把 KeyError 翻译成 ToolError（用 raise from），在 with 里调用它，验证异常能传出来且 `__cause__` 是 KeyError；④ 去掉 try / finally 再跑一次，观察"清理"那行是否消失。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Python 的异常体系和上下文管理器。请你给我 3 段有问题的代码（裸 except、contextmanager 没有 try/finally、在 except 里 raise e 丢栈、__exit__ 错误地返回 True 等），一次一段，让我找出问题并说明后果。我回答后你点评，答不全时提示我从"资源有没有释放、异常有没有被吞"两个角度想，不要直接给答案。最后问我"为什么 CancelledError 不继承 Exception"。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 194 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day193](../Day193/README.md) ｜ [总目录](../INDEX.md) ｜ [Day195 →](../Day195/README.md)
