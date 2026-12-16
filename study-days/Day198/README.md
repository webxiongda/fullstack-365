# Day 198 · 泛型、Protocol 与 TypedDict

> 第 29 周 · 类型系统与工程化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-06（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 3.12 新语法写泛型函数和泛型类，用 Protocol 定义"长得像就行"的接口，用 TypedDict 描述 JSON 字典的结构

**为什么值得学**：YokeAgent 的 Tool 接口、LLM 客户端接口、Result[T] 返回值、消息 dict 都靠这三样；"Protocol 和 ABC 有什么区别"是 Python 面试常见题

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
- `node study-days/day.js 198`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 198 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 198 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 198 天：泛型、Protocol 与 TypedDict」，阶段目标：会用 3.12 新语法写泛型函数和泛型类，用 Protocol 定义"长得像就行"的接口，用 TypedDict 描述 JSON 字典的结构。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Protocol 和 ABC 的区别？
2. TypedDict、dataclass、Pydantic 怎么选？
3. 为什么 list[int] 不能传给 list[float] 参数？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 泛型 Generic | 类型参数化，先占个位 T，用的时候再定具体类型，对照 TS 的 `<T>` |
| 类型变量 TypeVar | 3.12 之前声明 T 的写法：`T = TypeVar("T")`，现在可以直接写 `def f[T]()` |
| Protocol | 只规定"要有哪些属性和方法"，不要求继承，对照 TS 的 interface |
| 名义类型 / 结构化类型 | 名义：必须声明"我是谁的子类"才算；结构化：形状对上就算。Python 类默认是名义的，TS 是结构化的 |
| ABC 抽象基类 | 另一种定义接口的方式，必须继承，没实现抽象方法就不能实例化 |
| TypedDict | 给普通 dict 规定有哪些 key、每个 key 什么类型，运行时仍是普通 dict |
| 不变 invariant | `list[int]` 不能当 `list[float]` 用，因为 list 可写；只读的 Sequence 可以 |

**结论**：三样东西对应 TS 的三个老朋友——**泛型 = `<T>`，Protocol = interface，TypedDict = 给对象字面量写的 type**。它们都只在类型检查时起作用，运行时几乎没有变化。

**1. 泛型：3.12 新语法**

| 用途 | 3.12 写法 | 老写法（老项目里常见） | TS |
| --- | --- | --- | --- |
| 泛型函数 | `def first[T](xs: list[T]) -> T` | `T = TypeVar("T")` 再用 | `function first<T>(xs: T[]): T` |
| 泛型类 | `class Result[T]:` | `class Result(Generic[T]):` | `class Result<T>` |
| 类型别名 | `type Pair[T] = tuple[T, T]` | `Pair: TypeAlias = ...` | `type Pair<T> = [T, T]` |
| 上界 | `def f[T: Base](x: T)` | `TypeVar("T", bound=Base)` | `<T extends Base>` |
| 限定几种 | `def f[T: (int, float)](x: T)` | `TypeVar("T", int, float)` | - |

示例里 `Result[int]` 规定了 `unwrap_or` 的兜底值也必须是 int。传 `biggest("a", "b")` 给只接受 int / float 的泛型，mypy 实际报错：`Value of type variable "T" of "biggest" cannot be "str" [type-var]`。

**2. Protocol：结构化类型**

- 示例里 `SearchTool`、`Calculator` 都**没有继承** `Tool`，但都有 `name` 和 `run(query: str) -> str`，所以能传给 `call_tool(tool: Tool)`。这就是 TS interface 的感觉。
- 签名对不上时 mypy 会列出冲突（真实输出）：

```
error: Argument 1 to "call" has incompatible type "BadTool"; expected "Tool"  [arg-type]
note: Following member(s) of "BadTool" have conflicts:
note:     Expected:
note:         def run(self, query: str) -> str
note:     Got:
note:         def run(self, query: int) -> str
```

- `@runtime_checkable` 之后才能 `isinstance(x, Tool)`，而且**只检查属性和方法名在不在**，不检查参数类型。没加装饰器直接 isinstance 会抛 `TypeError`。

|  | Protocol | ABC 抽象基类 |
| --- | --- | --- |
| 要不要继承 | 不要，形状对上就行 | 必须继承 |
| 什么时候检查 | mypy / pyright 检查时 | 运行时实例化就报错 |
| 第三方类能不能直接用 | 能，不用改它的代码 | 不能，除非包一层 |
| 适合 | 依赖注入、测试替身（FakeLLM） | 需要共享实现代码的基类 |

**3. TypedDict：给 dict 定结构**

- LLM 的消息 `{"role": "user", "content": "..."}`、第三方接口返回的 JSON，本来就是 dict，用 TypedDict 描述最自然。
- 可选 key 用 `NotRequired[str]`，对照 TS 的 `name?: string`；整个类都可选写 `class M(TypedDict, total=False)`。
- **运行时没有任何校验**：`m: Msg = {"role": 1}` 照样运行，`type(m)` 就是 `dict`。
- 坑：TypedDict 不能直接当 `dict[str, X]` 传。我写示例时 mypy 真实报过：`Argument 1 to "dict" has incompatible type "Message"`，原因是 TypedDict 允许有额外 key，值类型对检查器来说是 object。

| 选哪个 | 适合 | 运行时校验 |
| --- | --- | --- |
| TypedDict | 已有的 JSON / dict 结构：LLM 消息、第三方返回 | 没有 |
| dataclass | 内部的领域对象：Run、Step | 没有 |
| Pydantic BaseModel | 系统边界：请求体、配置、LLM 输出 | 有 |

**4. 不变性的坑**：`def total(xs: list[float])` 传 `list[int]`，mypy 会报错并提示 `"list" is invariant`、`Consider using "Sequence" instead`。原因：函数可能往 list 里 append 一个 float，调用方的 list[int] 就被污染了。只读参数一律写 `Sequence[float]` / `Mapping[str, int]`。TS 的数组是协变的，不会报这个错，这是从 TS 过来最容易懵的点。

**在 YokeAgent 里**：`Tool`、`LLMClient` 用 Protocol 定义，测试里写一个 `FakeLLM` 不用继承真实客户端；工具执行结果用 `Result[T]`；消息列表用 TypedDict。

**面试这样答：**泛型用来让函数和类在保持类型信息的前提下复用，3.12 可以直接写 def f[T] 和 class Box[T]，不用再声明 TypeVar。Protocol 是结构化类型，只要属性和方法签名对得上就算实现，不需要继承，适合依赖注入和测试替身；ABC 是名义类型，必须继承，运行时会强制检查抽象方法。TypedDict 给 dict 规定 key 和值类型，只在静态检查时生效，运行时还是普通 dict，需要运行时校验的边界数据我会用 Pydantic。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day16_generics.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 198        # 打开这一天
node study-days/day.js 198 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day16_generics.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `# 1.` |
| 6 | `def first()` |
| 13 | `# 2.` |
| 14 | `class Result` |
| 15 | `def __init__()` |
| 19 | `def unwrap_or()` |
| 27 | `# 3.` |
| 31 | `# 4.` |
| 33 | `class Tool` |
| 36 | `def run()` |
| 39 | `class SearchTool` |
| 42 | `def run()` |
| 46 | `class Calculator` |
| 49 | `def run()` |

### 分段参考（共 17 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
"""泛型（3.12 新语法）、Protocol 结构化类型、TypedDict。"""
from typing import NotRequired, Protocol, TypedDict, runtime_checkable
```

#### 第 2 段 · 原文件第 5～7 行

```python
# 1. 泛型函数：def f[T]，对照 TS 的 function first<T>(xs: T[]): T
def first[T](items: list[T], default: T) -> T:
    return items[0] if items else default
```

#### 第 3 段 · 原文件第 10 行

```python
print(first([3, 1, 2], 0), first([], "空"))
```

#### 第 4 段 · 原文件第 13～17 行

```python
# 2. 泛型类：一个只能放同一种东西的结果容器
class Result[T]:
    def __init__(self, value: T | None = None, error: str = "") -> None:
        self.value = value
        self.error = error
```

#### 第 5 段 · 原文件第 19～20 行

```python
    def unwrap_or(self, fallback: T) -> T:
        return self.value if self.value is not None else fallback
```

#### 第 6 段 · 原文件第 23～25 行

```python
ok: Result[int] = Result(42)
bad: Result[int] = Result(error="timeout")
print(ok.unwrap_or(0), bad.unwrap_or(-1), repr(bad.error))
```

#### 第 7 段 · 原文件第 27～28 行

```python
# 3. type 别名（3.12）：对照 TS 的 type Json = ...
type Json = dict[str, "Json"] | list["Json"] | str | int | float | bool | None
```

#### 第 8 段 · 原文件第 31～34 行

```python
# 4. Protocol：只看"长得像不像"，不需要继承（对照 TS interface）
@runtime_checkable
class Tool(Protocol):
    name: str
```

#### 第 9 段 · 原文件第 36 行

```python
    def run(self, query: str) -> str: ...
```

#### 第 10 段 · 原文件第 39～40 行

```python
class SearchTool:  # 没有继承 Tool
    name = "search"
```

#### 第 11 段 · 原文件第 42～43 行

```python
    def run(self, query: str) -> str:
        return f"搜索结果：{query}"
```

#### 第 12 段 · 原文件第 46～47 行

```python
class Calculator:
    name = "calc"
```

#### 第 13 段 · 原文件第 49～50 行

```python
    def run(self, query: str) -> str:
        return str(sum(int(x) for x in query.split("+")))
```

#### 第 14 段 · 原文件第 53～54 行

```python
def call_tool(tool: Tool, query: str) -> str:
    return f"[{tool.name}] {tool.run(query)}"
```

#### 第 15 段 · 原文件第 57～59 行

```python
for t in (SearchTool(), Calculator()):
    print(call_tool(t, "1+2"))
print(isinstance(Calculator(), Tool), isinstance("str", Tool))
```

#### 第 16 段 · 原文件第 62～66 行

```python
# 5. TypedDict：给 dict 定结构，运行时仍是普通 dict（对照 TS 的 type Msg = {...}）
class Message(TypedDict):
    role: str
    content: str
    name: NotRequired[str]  # 可选键，对照 TS 的 name?: string
```

#### 第 17 段 · 原文件第 69～73 行

```python
msg: Message = {"role": "user", "content": "你好"}
print(type(msg).__name__, msg)
print(sorted(Message.__required_keys__), sorted(Message.__optional_keys__))
payload: Json = {"messages": [{"role": msg["role"], "content": msg["content"]}], "stream": True}
print(payload)
```

### 参考输出（你的程序最后应该打印出这些）

```text
3 空
42 -1 'timeout'
[search] 搜索结果：1+2
[calc] 3
True False
dict {'role': 'user', 'content': '你好'}
['content', 'role'] ['name']
{'messages': [{'role': 'user', 'content': '你好'}], 'stream': True}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
from typing import Protocol
class P(Protocol):
    def run(self) -> str: ...
class A:
    def run(self) -> str: return "a"

print(isinstance(A(), P))
```

- A. True
- B. False
- C. TypeError

<details><summary>答案与解析</summary>

**正确答案：C**。没加 @runtime_checkable 的 Protocol 不能用于 isinstance，实际报错：Instance and class checks can only be used with @runtime_checkable protocols。

</details>

### 2. 看代码，猜输出

```python
from typing import TypedDict
class Msg(TypedDict):
    role: str

m: Msg = {"role": 1}  # type: ignore
print(type(m).__name__, m["role"])
```

- A. dict 1
- B. TypeError
- C. Msg 1

<details><summary>答案与解析</summary>

**正确答案：A**。TypedDict 运行时就是普通 dict，不做任何校验。

</details>

### 3. 看代码，猜输出

```python
def total(xs: list[float]) -> float: ...
ints: list[int] = [1, 2]
total(ints)
# mypy 会怎样？
```

- A. 没问题，int 可以当 float
- B. 报错，list 是不变的，建议改用 Sequence[float]
- C. 运行时报错

<details><summary>答案与解析</summary>

**正确答案：B**。list 可写，所以是不变的（invariant）。只读参数用 Sequence[float]，它是协变的。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Protocol 和 ABC 的区别？</summary>

Protocol 是结构化类型，签名对上就算实现，不用继承，静态检查；ABC 是名义类型，必须继承，运行时强制实现抽象方法。

</details>

<details><summary>2. TypedDict、dataclass、Pydantic 怎么选？</summary>

已有 dict / JSON 结构用 TypedDict；内部领域对象用 dataclass；系统边界需要运行时校验用 Pydantic。

</details>

<details><summary>3. 为什么 list[int] 不能传给 list[float] 参数？</summary>

list 可写，是不变的，函数可能往里放 float；只读参数改用 Sequence[float]。

</details>

## 动手任务

写 `day16.py`：① 定义 `LLMClient` Protocol，要求有 `def chat(self, prompt: str) -> str`；② 写一个 `FakeLLM`（不继承）总是返回 `"ok"`；③ 写泛型函数 `def retry[T](fn: Callable[[], T], times: int) -> T`，失败重试；④ 用 TypedDict 定义 `Message`（role、content，可选 name）。用 `mypy --strict` 检查到 Success。交付：代码 + mypy 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Python 的泛型、Protocol 和 TypedDict。请你出 4 道题考我：2 道"这段代码 mypy 会不会报错、为什么"，1 道"Protocol 还是 ABC"的场景选择，1 道"TypedDict / dataclass / Pydantic 选哪个"。一次一道，我回答后你点评并追问一层，不要先给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 198 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day197](../Day197/README.md) ｜ [总目录](../INDEX.md) ｜ [Day199 →](../Day199/README.md)
