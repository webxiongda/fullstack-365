# Day 191 · 魔术方法与鸭子类型

> 第 28 周 · Python 进阶语法 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-06-29（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：理解 Python 数据模型：len、+、==、in、for 背后调用的是哪个魔术方法，会让自己的类支持这些语法，能讲清鸭子类型

**为什么值得学**：框架大量依赖魔术方法（Pydantic 的 __eq__、FastAPI 依赖的 __call__、SQLAlchemy 的运算符重载）；"__repr__ 和 __str__ 区别""__eq__ 和 __hash__ 的关系"是 Python 面试高频题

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
- `node study-days/day.js 191`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 191 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 191 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 191 天：魔术方法与鸭子类型」，阶段目标：理解 Python 数据模型：len、+、==、in、for 背后调用的是哪个魔术方法，会让自己的类支持这些语法，能讲清鸭子类型。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. __repr__ 和 __str__ 的区别？
2. 为什么重写 __eq__ 后对象不能放进 set？
3. 什么是鸭子类型？和 TS 结构类型的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 魔术方法 dunder | 前后两个下划线的方法，如 __len__，由 Python 在特定语法时自动调用 |
| 数据模型 | "什么语法调用什么魔术方法"的整套规则，官方文档叫 Data Model |
| __repr__ / __str__ | repr 给开发者看（调试、日志），str 给用户看（print） |
| NotImplemented | 运算方法的特殊返回值，意思是"我不会算，换对方试试"，不是异常 |
| 鸭子类型 | 不看对象是什么类，只看它有没有需要的方法 |
| 协议 protocol | 一组约定好的方法，如迭代协议 = __iter__ + __next__ |
| ABC | 抽象基类，collections.abc 里有 Sized、Iterable 等，可以做 isinstance 判断 |

**结论**：Python 的语法是"翻译"成方法调用的：`len(x)` 就是 `x.__len__()`，`a + b` 就是 `a.__add__(b)`。给自己的类实现这些方法，它就能像内置类型一样用。Python 在**运行时**只看方法存不存在，这就是鸭子类型。

#### 1. 语法和魔术方法对照表

| 你写的 | Python 调用的 | JS 里的近似 |
| --- | --- | --- |
| `repr(x)`、调试器、列表里显示 | `__repr__` | console.log 显示的结构 |
| `str(x)`、`print(x)`、f-string | `__str__`（没写就用 __repr__） | `toString()` |
| `a == b` | `__eq__` | 无，=== 不能重载 |
| `a < b`、`sorted()` | `__lt__` | sort 的比较函数 |
| `a + b` | `__add__`，失败再试 `b.__radd__` | 无运算符重载 |
| `len(x)` | `__len__` | `.length` |
| `x[k]`、`x[k] = v` | `__getitem__` / `__setitem__` | Proxy 的 get / set |
| `k in x` | `__contains__` | `has()` |
| `for i in x` | `__iter__`（明天细讲） | `[Symbol.iterator]` |
| `if x:` | `__bool__`，没有就看 `__len__` 是否为 0 | 无，对象永远是真 |
| `x(...)` | `__call__` | 函数本身 |
| `with x:` | `__enter__` / `__exit__`（第 194 天） | using + Symbol.dispose |
| `hash(x)`、当 dict 键、放进 set | `__hash__` | 无 |

#### 2. __repr__ 和 __str__

- repr 的目标是**无歧义**，最好能看出怎么重建这个对象：`Tokens(200)`。str 的目标是**好读**：`200 tokens`。
- 只写一个时写 `__repr__`：print 找不到 __str__ 会退回用 repr；但 list、dict 里的元素**永远用 repr 显示**，所以 `print([a, b])` 看到的是 `[Tokens(120), Tokens(80)]`。
- 日志里推荐用 `f"{obj!r}"` 打 repr，能区分字符串 `'1'` 和数字 `1`。

#### 3. __eq__ 和 __hash__ 的约定（必考）

- 规则：**相等的对象哈希值必须相同**。否则 dict / set 会出现"明明相等却找不到"的情况。
- 因此只要你重写了 `__eq__` 而没写 `__hash__`，Python 会把 `__hash__` 设成 None，这个类就不能放进 set、不能当 dict 键（报 `unhashable type`）。这也是昨天 dataclass 默认不可哈希的原因。
- 要可哈希就用参与比较的、**不会变**的字段算哈希：`return hash((self.a, self.b))`。可变对象不应该可哈希，因为改了字段哈希就变了，在 dict 里就"丢了"。

#### 4. 运算符重载与 NotImplemented

- `a + b` 的流程：先调 `a.__add__(b)`；如果返回 `NotImplemented`，再调 `b.__radd__(a)`；两边都不支持才抛 TypeError。
- 所以类型不对时要 `return NotImplemented`，而不是 raise，给对方一个机会。
- 经典坑：`sum([Tokens(1), Tokens(2)])` 会报错，因为 sum 从整数 0 开始加，`0 + Tokens` 两边都不支持。解决：`sum(items, Tokens(0))` 指定起始值，或者实现 `__radd__`。
- `functools.total_ordering`：写 __eq__ 和 __lt__，自动补齐  >=。

#### 5. 鸭子类型 vs TS 结构类型

- "走起来像鸭子、叫起来像鸭子，就是鸭子"。`len()` 不关心你是 list 还是自定义类，有 `__len__` 就行。
- TS 的结构类型是**编译期**按形状检查；Python 的鸭子类型是**运行时**才发现方法不存在（AttributeError）。想要编译期检查，第 29 周用 `typing.Protocol`，它就是 Python 版的 TS interface。
- `collections.abc` 里的 ABC 能识别鸭子类型：只要类实现了 __len__，`isinstance(obj, Sized)` 就是 True，不需要继承。
- Python 风格偏 **EAFP**（先做，出错再处理）：直接调用，用 try/except 接 AttributeError / KeyError，而不是先层层 if 判断。

#### 在 YokeAgent 里用在哪

工具注册表实现 `__getitem__` / `__contains__` / `__len__` / `__iter__`，用起来和 dict 一样，但内部可以加权限检查和日志；token 用量对象实现 `__add__`，多步运行的用量直接相加；Run 的 `__repr__` 只显示 id 和状态，避免日志里打出整段对话。

**面试这样答：**Python 的语法会映射到魔术方法，比如 len 调 __len__、加号调 __add__、in 调 __contains__，实现这些方法就能让自定义类像内置类型一样使用，这叫数据模型。repr 面向开发者要求无歧义，str 面向用户，容器里显示的是 repr。重写 __eq__ 必须同时考虑 __hash__，相等的对象哈希必须相同，否则不可哈希。Python 是鸭子类型，运行时只看有没有方法，需要静态检查时用 Protocol。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day09_dunder.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 191        # 打开这一天
node study-days/day.js 191 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day09_dunder.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class Tokens` |
| 10 | `def __init__()` |
| 13 | `def __repr__()` |
| 16 | `def __str__()` |
| 19 | `def __add__()` |
| 24 | `def __eq__()` |
| 27 | `def __lt__()` |
| 30 | `def __hash__()` |
| 34 | `class ToolRegistry` |
| 37 | `def __init__()` |
| 40 | `def __setitem__()` |
| 43 | `def __getitem__()` |
| 46 | `def __len__()` |
| 49 | `def __contains__()` |

### 分段参考（共 21 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 第 9 天：魔术方法与鸭子类型
from collections.abc import Callable, Iterator
from functools import total_ordering
```

#### 第 2 段 · 原文件第 6～8 行

```python
@total_ordering  # 只写 __eq__ 和 __lt__，自动补齐 <= > >=
class Tokens:
    """token 用量：支持 + 比较 和 打印"""
```

#### 第 3 段 · 原文件第 10～11 行

```python
    def __init__(self, n: int) -> None:
        self.n = n
```

#### 第 4 段 · 原文件第 13～14 行

```python
    def __repr__(self) -> str:  # 给开发者看（调试、列表里显示）
        return f"Tokens({self.n})"
```

#### 第 5 段 · 原文件第 16～17 行

```python
    def __str__(self) -> str:  # 给用户看（print / f-string）
        return f"{self.n} tokens"
```

#### 第 6 段 · 原文件第 19～22 行

```python
    def __add__(self, other: object) -> "Tokens":
        if not isinstance(other, Tokens):
            return NotImplemented  # 告诉 Python：我不会处理，别报错，试试对方
        return Tokens(self.n + other.n)
```

#### 第 7 段 · 原文件第 24～25 行

```python
    def __eq__(self, other: object) -> bool:
        return isinstance(other, Tokens) and self.n == other.n
```

#### 第 8 段 · 原文件第 27～28 行

```python
    def __lt__(self, other: "Tokens") -> bool:
        return self.n < other.n
```

#### 第 9 段 · 原文件第 30～31 行

```python
    def __hash__(self) -> int:  # 重写 __eq__ 后要自己给 __hash__，否则不能放进 set
        return hash(self.n)
```

#### 第 10 段 · 原文件第 34～35 行

```python
class ToolRegistry:
    """像 dict 一样用的工具注册表：len、in、[]、for 都支持"""
```

#### 第 11 段 · 原文件第 37～38 行

```python
    def __init__(self) -> None:
        self._tools: dict[str, Callable[[str], str]] = {}
```

#### 第 12 段 · 原文件第 40～41 行

```python
    def __setitem__(self, name: str, fn: Callable[[str], str]) -> None:
        self._tools[name] = fn
```

#### 第 13 段 · 原文件第 43～44 行

```python
    def __getitem__(self, name: str) -> Callable[[str], str]:
        return self._tools[name]
```

#### 第 14 段 · 原文件第 46～47 行

```python
    def __len__(self) -> int:
        return len(self._tools)
```

#### 第 15 段 · 原文件第 49～50 行

```python
    def __contains__(self, name: str) -> bool:
        return name in self._tools
```

#### 第 16 段 · 原文件第 52～53 行

```python
    def __iter__(self) -> Iterator[str]:
        return iter(sorted(self._tools))
```

#### 第 17 段 · 原文件第 55～56 行

```python
    def __call__(self, name: str, arg: str) -> str:  # 实例可以像函数一样调用
        return self[name](arg)
```

#### 第 18 段 · 原文件第 59～65 行

```python
a, b = Tokens(120), Tokens(80)
print(a + b, repr(a + b), [a, b])
print(a > b, a == Tokens(120), sorted([a, b]), len({a, Tokens(120)}))
try:
    a + 5
except TypeError as e:
    print("TypeError:", e)
```

#### 第 19 段 · 原文件第 67～71 行

```python
reg = ToolRegistry()
reg["upper"] = str.upper
reg["echo"] = lambda s: s
print(len(reg), "upper" in reg, list(reg), reg("upper", "hi"))
print(bool(ToolRegistry()))  # 没写 __bool__ 时看 __len__，为 0 就是假
```

#### 第 20 段 · 原文件第 74～77 行

```python
# 鸭子类型：不看类型，只看有没有这个方法
class FakeFile:
    def __len__(self) -> int:
        return 42
```

#### 第 21 段 · 原文件第 80 行

```python
print(len(FakeFile()), len("abc"), len([1, 2]))
```

### 参考输出（你的程序最后应该打印出这些）

```text
200 tokens Tokens(200) [Tokens(120), Tokens(80)]
True True [Tokens(80), Tokens(120)] 1
TypeError: unsupported operand type(s) for +: 'Tokens' and 'int'
2 True ['echo', 'upper'] HI
False
42 3 2
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
class T:
    def __eq__(self, other):
        return True

print({T()})
```

- A. {&lt;T object&gt;}
- B. TypeError: unhashable type: 'T'
- C. set()

<details><summary>答案与解析</summary>

**正确答案：B**。只重写 __eq__ 时 __hash__ 被设为 None，对象不可哈希。

</details>

### 2. 看代码，猜输出

```python
class K:
    def __init__(self, n): self.n = n
    def __repr__(self): return f"K({self.n})"
    def __str__(self): return f"{self.n}k"

print([K(1)], K(1))
```

- A. [1k] 1k
- B. [K(1)] 1k
- C. [K(1)] K(1)

<details><summary>答案与解析</summary>

**正确答案：B**。容器里的元素用 repr 显示，单独 print 用 str。

</details>

### 3. 看代码，猜输出

```python
K 实现了 __add__（类型不对时返回 NotImplemented），没有 __radd__。
print(sum([K(1), K(2)]))
```

- A. 3k
- B. TypeError: unsupported operand type(s) for +: 'int' and 'K'
- C. K(3)

<details><summary>答案与解析</summary>

**正确答案：B**。sum 从 0 开始，0 + K(1) 两边都不支持。写 sum(items, K(0)) 或实现 __radd__。

</details>

### 4. 看代码，猜输出

```python
class L:
    def __len__(self):
        return 0

print(bool(L()))
```

- A. True
- B. False
- C. TypeError

<details><summary>答案与解析</summary>

**正确答案：B**。没有 __bool__ 时看 __len__，长度为 0 就是假。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. __repr__ 和 __str__ 的区别？</summary>

repr 给开发者看、要求无歧义，容器和调试器用它；str 给用户看，print 用它，没写 str 时退回 repr。

</details>

<details><summary>2. 为什么重写 __eq__ 后对象不能放进 set？</summary>

相等的对象哈希必须相同，只改 eq 不改 hash 会破坏约定，所以 Python 把 __hash__ 设为 None；要可哈希就用不可变字段实现 __hash__。

</details>

<details><summary>3. 什么是鸭子类型？和 TS 结构类型的区别？</summary>

只看对象有没有需要的方法，不看类型；Python 在运行时检查，TS 在编译期按形状检查，Python 的静态版本是 Protocol。

</details>

## 动手任务

写 `messages_box.py`：实现 `MessageList` 类，内部用 list 存消息 dict。① 支持 `len()`、`box[i]`、`"user" in box`（判断有没有该角色的消息）、`for m in box`；② `__repr__` 只显示条数和最后一条的角色；③ 实现 `__add__` 把两个 MessageList 合并成新对象，类型不对返回 NotImplemented；④ 空列表在 `if box:` 里为假。每个功能写一行 assert 验证。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Python 的魔术方法和鸭子类型。请你出 4 道题：先给一段使用自定义类的代码（涉及 repr/str、eq/hash、NotImplemented、bool/len），让我预测输出或报错，一次一题。我答完你点评，答错时提示我该去看哪个魔术方法，不要直接给答案。最后让我解释"为什么 Python 需要 Protocol"，并和 TS interface 对比。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 191 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day190](../Day190/README.md) ｜ [总目录](../INDEX.md) ｜ [Day192 →](../Day192/README.md)
