# Day 197 · Type Hints 与 mypy / pyright

> 第 29 周 · 类型系统与工程化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-05（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能给函数、变量写类型注解，用 mypy / pyright 在运行前查出类型错误，并看懂报错

**为什么值得学**："Python 的类型注解运行时生效吗"是一面高频题；YokeAgent 的 Pydantic 配置、FastAPI 接口、工具 Schema 都靠注解生成，M29 的验收项就有 mypy 零报错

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
- `node study-days/day.js 197`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 197 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 197 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 197 天：Type Hints 与 mypy / pyright」，阶段目标：能给函数、变量写类型注解，用 mypy / pyright 在运行前查出类型错误，并看懂报错。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Python 类型注解运行时会检查吗？
2. str | None 的值怎么安全使用？
3. mypy 默认会检查没写注解的函数吗？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 类型注解 Type Hints | 在变量、参数、返回值后面写类型，例如 `def f(a: int) -> str`，写法和 TS 很像 |
| 静态检查 | 不运行代码，只读源码找类型错误，对照 `tsc --noEmit` |
| mypy | Python 社区最老牌的类型检查器，用 Python 写，`uv run --with mypy mypy 文件` 就能跑 |
| pyright / Pylance | 微软出的检查器，Node 写的，速度快；VS Code 的 Pylance 插件内核就是它 |
| 收窄 narrowing | 用 `if x is None`、`isinstance` 判断后，检查器自动把类型缩小，和 TS 的控制流分析一样 |
| __annotations__ | 注解在运行时存放的位置，Pydantic、FastAPI 就是读它来做校验 |

**结论**：Python 注解的写法几乎就是 TS，但有一个根本区别——**TS 的类型在编译时检查，Python 的注解运行时完全不检查**。`add("1", "2")` 照样能跑，输出 `12`。检查交给 mypy / pyright 在运行前做；而 Pydantic、FastAPI 会在运行时主动读取注解做校验，这是注解的第二个用处。

**1. 对照 TS 记写法**

| 意思 | TypeScript | Python 3.12 |
| --- | --- | --- |
| 变量 | `let n: number = 1` | `n: int = 1` |
| 函数 | `function f(a: string): void` | `def f(a: str) -> None:` |
| 数组 / 字典 | `string[]`、`Record<string, number>` | `list[str]`、`dict[str, int]` |
| 元组 | `[string, number]` | `tuple[str, int]`（不定长写 `tuple[int, ...]`） |
| 可能为空 | `string \| undefined` | `str \| None`（老写法 `Optional[str]`） |
| 字面量联合 | `'read' \| 'write'` | `Literal["read", "write"]` |
| 函数类型 | `(s: string) => string` | `Callable[[str], str]`（从 `collections.abc` 导入） |
| 任意 / 未知 | `any` / `unknown` | `Any` / `object` |

Python 3.9 之后直接用内置的 `list`、`dict`，3.10 之后用 `X | None`。看到 `from typing import List, Optional` 就是老代码，ruff 的 UP 规则会帮你自动改掉（第 201 天）。

**2. 运行时不检查，但会保存下来**

- 注解存在 `函数.__annotations__` 里，示例里打印出来是 `{'a': , ...}`。
- 变量注解 `retries: int = "3"` 运行时也不报错，`type(retries)` 还是 `str`。
- 所以：**想在运行时拦住脏数据，要用 Pydantic**（第 199 天）；注解本身只服务于检查器、编辑器和框架。

**3. Optional 必须先收窄**：`dict.get` 返回 `int | None`，直接 `steps * 2` mypy 会报错。写 `if steps is None: return 0` 之后，检查器就知道下面的 `steps` 是 `int`。这和 TS 里 `if (!x) return` 之后 x 不再是 undefined 是同一个机制。

**4. 代码 + mypy 真实检查结果**（mypy 2.4.1 实际运行）

```
# check.py
def add(a: int, b: int) -> int:
    return a + b

add("1", "2")

def find_agent(agents: dict[str, int], name: str) -> int | None:
    return agents.get(name)

def max_steps_of(agents: dict[str, int], name: str) -> int:
    steps = find_agent(agents, name)
    return steps * 2          # 没收窄

retries: int = "3"

def total(xs):                # 没写注解
    return sum(xs)
```

```
$ uv run --with mypy==2.4.1 mypy --strict check.py
check.py:5: error: Argument 1 to "add" has incompatible type "str"; expected "int"  [arg-type]
check.py:5: error: Argument 2 to "add" has incompatible type "str"; expected "int"  [arg-type]
check.py:14: error: Unsupported operand types for * ("None" and "int")  [operator]
check.py:14: note: Left operand is of type "int | None"
check.py:17: error: Incompatible types in assignment (expression has type "str", variable has type "int")  [assignment]
check.py:20: error: Function is missing a type annotation  [no-untyped-def]
Found 5 errors in 1 file (checked 1 source file)
```

不加 `--strict` 时最后一条 `no-untyped-def` 不会出现：**mypy 默认跳过没写注解的函数**，连函数体都不检查。这和 TS 会自动推断不一样，所以项目里一定要开 strict。pyright（Pylance）会在同样的位置报错，文案不同。报错末尾方括号里的 `[arg-type]` 是错误码，忽略时要带上它。

**5. mypy 和 pyright 怎么选**

|  | mypy | pyright |
| --- | --- | --- |
| 出品 | Python 社区，Guido 参与过 | 微软，VS Code Pylance 的内核 |
| 安装 | `uv add --dev mypy` | `uv add --dev pyright`（会自动下载 Node 运行时）或 npm |
| 特点 | 生态老，插件多（如 `pydantic.mypy`） | 快，推断更积极，编辑器体验好 |
| 建议 | CI 里跑 `mypy --strict` | 编辑器里用 Pylance 实时提示 |

```
# pyproject.toml，对照 tsconfig.json 的 "strict": true
[tool.mypy]
python_version = "3.12"
strict = true
```

**6. 常见坑**

- `# type: ignore` 不带错误码会把这一行所有错误都吞掉，要写成 `# type: ignore[arg-type]`。
- `Any` 会"传染"：一个函数返回 Any，用它的地方全部失去检查，相当于 TS 的 any。不确定类型用 `object`，再收窄。
- 注解写错了运行时也不会提醒你，只有检查器能发现，所以检查必须进 CI。

**在 YokeAgent 里**：所有函数签名都带注解，CI 跑 `mypy --strict`；后面 Pydantic 读注解校验配置，FastAPI 读注解生成接口文档，Tool Registry 读注解生成工具的 JSON Schema。

**面试这样答：**Python 的类型注解是可选的元数据，运行时不做任何检查，只保存在 __annotations__ 里，真正的检查由 mypy 或 pyright 在运行前做静态分析，类似 tsc --noEmit。它的价值有两层：一是编辑器补全和提前发现 None、参数类型这类错误；二是 Pydantic、FastAPI 在运行时读取注解做校验和生成文档。项目里我会开 mypy --strict 放进 CI，Optional 的值先收窄再用，type: ignore 必须带错误码。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day15_type_hints.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 197        # 打开这一天
node study-days/day.js 197 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day15_type_hints.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `def add()` |
| 20 | `def find_agent()` |
| 24 | `def max_steps_of()` |
| 44 | `def apply_all()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
"""Type Hints 只给工具看：运行时不检查，mypy / pyright 才会报错。"""
from collections.abc import Callable
from typing import get_type_hints
```

#### 第 2 段 · 原文件第 6～7 行

```python
def add(a: int, b: int) -> int:
    return a + b
```

#### 第 3 段 · 原文件第 10～12 行

```python
# 运行时不拦截：传字符串照样执行（mypy 会在这一行报 arg-type 错误）
print(add(1, 2))
print(add("1", "2"))  # type: ignore[arg-type]
```

#### 第 4 段 · 原文件第 14～16 行

```python
# 注解存在函数对象上，框架（FastAPI / Pydantic）就是读这里
print(add.__annotations__)
print(get_type_hints(add))
```

#### 第 5 段 · 原文件第 19～21 行

```python
# X | None 必须先收窄，才能当 X 用（对照 TS 的 string | undefined）
def find_agent(agents: dict[str, int], name: str) -> int | None:
    return agents.get(name)
```

#### 第 6 段 · 原文件第 24～28 行

```python
def max_steps_of(agents: dict[str, int], name: str) -> int:
    steps = find_agent(agents, name)
    if steps is None:  # 收窄：这个分支之后 steps 的类型是 int
        return 0
    return steps * 2
```

#### 第 7 段 · 原文件第 31～32 行

```python
agents = {"planner": 5, "coder": 10}
print(max_steps_of(agents, "coder"), max_steps_of(agents, "nobody"))
```

#### 第 8 段 · 原文件第 35～37 行

```python
# 变量注解也不会在运行时生效
retries: int = "3"  # type: ignore[assignment]
print(type(retries).__name__)
```

#### 第 9 段 · 原文件第 40～41 行

```python
# 集合与可调用对象的写法（3.9+ 直接用内置 list / dict）
Handler = Callable[[str], str]
```

#### 第 10 段 · 原文件第 44～45 行

```python
def apply_all(handlers: list[Handler], text: str) -> list[str]:
    return [h(text) for h in handlers]
```

#### 第 11 段 · 原文件第 48 行

```python
print(apply_all([str.upper, str.title], "yoke agent"))
```

### 参考输出（你的程序最后应该打印出这些）

```text
3
12
{'a': <class 'int'>, 'b': <class 'int'>, 'return': <class 'int'>}
{'a': <class 'int'>, 'b': <class 'int'>, 'return': <class 'int'>}
20 0
str
['YOKE AGENT', 'Yoke Agent']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
def f(x: int) -> int:
    return x * 2

print(f("ab"))
```

- A. TypeError
- B. abab
- C. 4

<details><summary>答案与解析</summary>

**正确答案：B**。注解运行时不检查，"ab" * 2 就是字符串重复。mypy 会在这一行报 arg-type 错误。

</details>

### 2. 看代码，猜输出

```python
def h(a: int, b: str = "x") -> None: ...
print(h.__annotations__)
```

- A. {'a': &lt;class 'int'&gt;, 'b': &lt;class 'str'&gt;, 'return': None}
- B. {'a': 'int', 'b': 'str'}
- C. {}

<details><summary>答案与解析</summary>

**正确答案：A**。注解按参数名保存成 dict，返回值的 key 是 return，-&gt; None 存的就是 None。

</details>

### 3. 看代码，猜输出

```python
def g(name: str | None) -> int:
    return len(name)

# 运行 mypy 会怎样？
```

- A. 没有错误
- B. 报错：len 的参数类型 "str | None" 不兼容
- C. 只有运行时传 None 才报错，mypy 不管

<details><summary>答案与解析</summary>

**正确答案：B**。mypy 实际输出：Argument 1 to "len" has incompatible type "str | None"; expected "Sized"。要先 if name is None 收窄。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Python 类型注解运行时会检查吗？</summary>

不会。注解只存进 __annotations__，靠 mypy / pyright 静态检查；Pydantic、FastAPI 会在运行时主动读注解做校验。

</details>

<details><summary>2. str | None 的值怎么安全使用？</summary>

先收窄：if x is None 提前返回或给默认值，之后检查器就把它当 str，和 TS 的控制流收窄一样。

</details>

<details><summary>3. mypy 默认会检查没写注解的函数吗？</summary>

不会，连函数体都跳过。要开 --strict（或 disallow_untyped_defs），否则大量代码处于"没检查"状态。

</details>

## 动手任务

新建 `day15.py`，写 3 个带注解的函数：`load_config(text: str) -> dict[str, str]`（把 `"a=1\nb=2"` 解析成 dict）、`get_model(cfg: dict[str, str]) -> str | None`、`pick_model(cfg: dict[str, str]) -> str`（拿不到时返回 `"deepseek-chat"`）。先故意留 2 个类型错误，运行 `uv run --with mypy==2.4.1 mypy --strict day15.py` 看报错，再改到输出 `Success`。交付：最终代码 + 修复前的 mypy 报错文本。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Python 类型注解和 mypy。请你扮演严格的 Code Reviewer：我会贴一段带注解的代码和 mypy 输出，你只指出哪里注解写得不准确（例如该用 str | None、该用 Sequence、Any 滥用、type: ignore 没带错误码）以及为什么，不要直接给我改好的代码。最后出 2 道"这段代码 mypy 会不会报错"的判断题考我，我答完再揭晓。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 197 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day196](../Day196/README.md) ｜ [总目录](../INDEX.md) ｜ [Day198 →](../Day198/README.md)
