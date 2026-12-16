# Day 190 · 类、继承与 dataclass

> 第 28 周 · Python 进阶语法 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-06-28（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会写 Python 类（属性、property、classmethod、继承），能用 dataclass 定义数据模型并避开可变默认值和类属性共享的坑

**为什么值得学**：YokeAgent 的 Agent / Task / Run / Step 模型就是 dataclass，后面换成 Pydantic 和 SQLAlchemy 模型也是同一套类语法；"类属性和实例属性的区别"是常见面试题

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
- `node study-days/day.js 190`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 190 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 190 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 190 天：类、继承与 dataclass」，阶段目标：会写 Python 类（属性、property、classmethod、继承），能用 dataclass 定义数据模型并避开可变默认值和类属性共享的坑。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 类属性和实例属性的区别？
2. dataclass 自动生成了什么？常用参数？
3. classmethod 和 staticmethod 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| self | 当前实例，相当于 JS 的 this，但必须写成方法的第一个参数 |
| __init__ | 初始化方法，相当于 constructor（对象已经创建好了，它负责填属性） |
| 类属性 / 实例属性 | 写在 class 下面的是类属性，所有实例共享；self.x = 写的是实例属性 |
| @property | 把方法伪装成属性读取，相当于 TS 的 get 访问器 |
| @classmethod | 第一个参数是类本身 cls，常用来写"备用构造器"，如 from_dict |
| MRO | 方法解析顺序：多继承时按什么顺序找方法，Cls.__mro__ 可查看 |
| dataclass | 标准库装饰器，根据字段注解自动生成 __init__ / __repr__ / __eq__ |

**结论**：Python 的类和 TS 的类很像，区别是 **self 要显式写、没有真正的 private、类属性会被所有实例共享**。只装数据的类，直接用 `@dataclass`，省掉一堆样板代码。

#### 1. 类的基本写法对照 TS

| TS | Python | 说明 |
| --- | --- | --- |
| `constructor(name: string)` | `def __init__(self, name: str) -> None` | 没有 new 关键字，直接 `Tool("search")` |
| `this.name = name` | `self.name = name` | self 是普通参数，名字是约定 |
| `private _timeout` / `#timeout` | `self._timeout` | 单下划线只是约定；双下划线 `__x` 会被改名成 `_类名__x`，防的是子类误覆盖，不是安全手段 |
| `get timeout()` | `@property def timeout(self)` | 要可写再加 `@timeout.setter` |
| `static fromDict()` | `@classmethod def from_dict(cls, data)` | 用 cls 构造，子类调用时得到子类实例 |
| `static util()` | `@staticmethod` | 和类无关的工具函数，用得少，通常写成模块函数 |
| `class B extends A` | `class B(A):` | 覆盖方法直接重写，`super().run()` 调父类 |

#### 2. 类属性 vs 实例属性（必考）

```
class Tool:
    registry = []          # 类属性：只有一份，挂在类上
    def __init__(self, name):
        self.name = name   # 实例属性：每个对象一份
```

- 读 `obj.x` 时先找实例自己的属性，找不到再去类上找，类似 JS 的原型链查找。
- 所以 `a.registry.append(1)` 改的是类上那一个列表，`b.registry` 也会看到。这和第 186 天的可变默认参数是同一类问题：**可变对象被共享**。
- 但 `a.n = 5` 是**赋值**，会在实例 a 上新建一个 n，挡住类属性，`A.n` 还是原值。
- 结论：类属性只放常量和真正需要共享的东西（比如注册表、计数器），实例数据一律在 __init__ 里用 self 赋值。

#### 3. 继承与 MRO

- Python 支持多继承：`class C(A, B)`。找方法的顺序由 C3 算法决定，可以用 `C.__mro__` 看，`super()` 也是按 MRO 找"下一个"，不一定是直接父类。
- 实际项目里多继承主要用于 **Mixin**（只提供一组方法、不带状态的小类），比如 `class Agent(LoggingMixin, BaseAgent)`。别用多继承表达复杂的"是一个"关系，能组合就组合。
- `isinstance(obj, Tool)` 会考虑继承，子类实例也算；判断精确类型才用 `type(obj) is Tool`。

#### 4. dataclass：数据类的首选

```
@dataclass
class Step:
    index: int
    action: str
    output: str = ""
    tags: list[str] = field(default_factory=list)
```

- 根据**带类型注解的类变量**自动生成 `__init__(self, index, action, output="", tags=...)`、`__repr__`、`__eq__`（按字段逐个比较）。
- **可变默认值必须用 `field(default_factory=list)`**，直接写 `= []` 会在定义类时就报 ValueError，dataclass 帮你挡住了第 186 天那个坑。
- 有默认值的字段必须写在没默认值的字段后面，和函数参数规则一样；字段多时用 `@dataclass(kw_only=True)` 强制关键字传参。
- `frozen=True`：创建后不能改（改了抛 FrozenInstanceError），而且可哈希，能当 dict 的键。普通 dataclass 定义了 __eq__ 后 __hash__ 被设成 None，**不能放进 set**。
- `slots=True`：用固定槽位存属性，更省内存、访问更快，也不能随手加新属性，适合大量创建的小对象（比如成千上万个 Step）。
- `__post_init__` 里写校验：比如 max_steps 必须大于 0。复杂校验和 JSON 解析留给第 29 周的 Pydantic。
- `dataclasses.asdict(obj)` 递归转成 dict，方便打印和转 JSON。

| 场景 | 用什么 |
| --- | --- |
| 内部数据模型、值对象 | dataclass（标准库，零依赖，快） |
| 接口入参、配置文件、外部 JSON | Pydantic（第 29 周，带运行时校验） |
| 只想描述 dict 的形状给类型检查器看 | TypedDict（第 29 周） |

#### 在 YokeAgent 里用在哪

第 195 天的 M28 用 dataclass 定义 Agent（frozen，配置不可变）、Task、Run、Step；工具基类用普通类加继承，需要审批的 ShellTool 覆盖 run 方法加一层检查。

**面试这样答：**Python 的类用 __init__ 初始化，self 显式传入，没有真正的私有，单下划线是约定，双下划线会改名。类属性挂在类上被所有实例共享，读属性时先找实例再找类，所以可变的类属性会被共享。只存数据的类用 dataclass，它根据注解生成 init、repr、eq，可变默认值要用 default_factory，frozen 让对象不可变且可哈希，slots 节省内存。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day08_dataclass.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 190        # 打开这一天
node study-days/day.js 190 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day08_dataclass.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `# 1.` |
| 6 | `class Tool` |
| 9 | `def __init__()` |
| 15 | `def timeout()` |
| 19 | `def from_dict()` |
| 22 | `def run()` |
| 26 | `# 2.` |
| 27 | `class ShellTool` |
| 28 | `def run()` |
| 39 | `# 3.` |
| 41 | `class Step` |
| 55 | `# 4.` |
| 57 | `class ModelConfig` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 第 8 天：类、继承与 dataclass
from dataclasses import asdict, dataclass, field
```

#### 第 2 段 · 原文件第 5～7 行

```python
# 1. 普通类：self 必须显式写，__init__ 相当于 constructor
class Tool:
    registry: list[str] = []  # 类属性：所有实例共享（小心可变对象）
```

#### 第 3 段 · 原文件第 9～12 行

```python
    def __init__(self, name: str, timeout: float = 10.0) -> None:
        self.name = name  # 实例属性
        self._timeout = timeout  # 单下划线 = 约定私有，不是真私有
        Tool.registry.append(name)
```

#### 第 4 段 · 原文件第 14～16 行

```python
    @property
    def timeout(self) -> float:  # 像 TS 的 get 访问器
        return self._timeout
```

#### 第 5 段 · 原文件第 18～20 行

```python
    @classmethod
    def from_dict(cls, data: dict) -> "Tool":  # 备用构造器，cls 是类本身
        return cls(data["name"], data.get("timeout", 10.0))
```

#### 第 6 段 · 原文件第 22～23 行

```python
    def run(self, query: str) -> str:
        return f"[{self.name}] {query}"
```

#### 第 7 段 · 原文件第 26～29 行

```python
# 2. 继承：super() 调父类，方法覆盖不需要关键字
class ShellTool(Tool):
    def run(self, query: str) -> str:
        return "需审批 " + super().run(query)
```

#### 第 8 段 · 原文件第 32～36 行

```python
search = Tool("search")
shell = ShellTool.from_dict({"name": "shell", "timeout": 3})
print(search.run("uv"), "|", shell.run("ls"))
print(type(shell).__name__, isinstance(shell, Tool), shell.timeout)
print(Tool.registry, [c.__name__ for c in ShellTool.__mro__])
```

#### 第 9 段 · 原文件第 39～45 行

```python
# 3. dataclass：自动生成 __init__ / __repr__ / __eq__，类似 TS 的类型 + 构造器
@dataclass
class Step:
    index: int
    action: str
    output: str = ""
    tags: list[str] = field(default_factory=list)  # 可变默认值必须用工厂
```

#### 第 10 段 · 原文件第 48～52 行

```python
s1 = Step(1, "search")
s2 = Step(1, "search")
s1.tags.append("slow")
print(s1)
print(s1 == s2, s2.tags, asdict(s2))
```

#### 第 11 段 · 原文件第 55～59 行

```python
# 4. frozen=True：创建后不能改，可以做 dict 的键（类似 Readonly）
@dataclass(frozen=True, slots=True)
class ModelConfig:
    name: str
    temperature: float = 0.2
```

#### 第 12 段 · 原文件第 62～67 行

```python
cfg = ModelConfig("deepseek-chat")
try:
    cfg.temperature = 1.0  # type: ignore[misc]
except AttributeError as e:
    print(type(e).__name__, "->", e)
print({cfg: "默认模型"}[ModelConfig("deepseek-chat")])
```

### 参考输出（你的程序最后应该打印出这些）

```text
[search] uv | 需审批 [shell] ls
ShellTool True 3
['search', 'shell'] ['ShellTool', 'Tool', 'object']
Step(index=1, action='search', output='', tags=['slow'])
False [] {'index': 1, 'action': 'search', 'output': '', 'tags': []}
FrozenInstanceError -> cannot assign to field 'temperature'
默认模型
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
class A:
    items = []

a, b = A(), A()
a.items.append(1)
print(b.items)
```

- A. []
- B. [1]
- C. AttributeError

<details><summary>答案与解析</summary>

**正确答案：B**。items 是类属性，a.items 找到的是类上那一个列表，append 修改了共享对象。

</details>

### 2. 看代码，猜输出

```python
class B:
    n = 0

x = B()
x.n = 5
print(B.n, x.n)
```

- A. 5 5
- B. 0 5
- C. 0 0

<details><summary>答案与解析</summary>

**正确答案：B**。赋值会在实例上新建属性 n，挡住类属性，类属性本身不变。

</details>

### 3. 看代码，猜输出

```python
@dataclass
class P:
    tags: list = []

定义这个类时会怎样？
```

- A. 正常，所有实例共享一个列表
- B. ValueError: mutable default ... use default_factory
- C. 每个实例自动得到新列表

<details><summary>答案与解析</summary>

**正确答案：B**。dataclass 在定义时检查到 list 默认值直接报错，要写 field(default_factory=list)。

</details>

### 4. 看代码，猜输出

```python
@dataclass
class S:
    i: int

print({S(1)})
```

- A. {S(i=1)}
- B. TypeError: unhashable type: 'S'
- C. {1}

<details><summary>答案与解析</summary>

**正确答案：B**。dataclass 默认生成 __eq__ 并把 __hash__ 设为 None；加 frozen=True 才可哈希。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 类属性和实例属性的区别？</summary>

类属性挂在类上所有实例共享，实例属性在 __init__ 里用 self 赋值各自一份；读取时先找实例再找类，可变类属性会被共享。

</details>

<details><summary>2. dataclass 自动生成了什么？常用参数？</summary>

__init__、__repr__、__eq__；frozen=True 不可变且可哈希，slots=True 省内存，可变默认值用 field(default_factory=...)。

</details>

<details><summary>3. classmethod 和 staticmethod 的区别？</summary>

classmethod 第一个参数是类 cls，常做备用构造器，子类调用得到子类实例；staticmethod 不接收类和实例，就是放在类里的普通函数。

</details>

## 动手任务

写 `agent_model.py`：① 用 dataclass 定义 `Message(role: str, content: str, tokens: int = 0)`，在 `__post_init__` 里校验 role 只能是 system / user / assistant；② 定义 `Conversation`，字段 `messages: list[Message]` 用 default_factory，加一个 `@property total_tokens`；③ 加 `@classmethod from_dicts(cls, data: list[dict])`；④ 创建两个 Conversation，证明它们的 messages 互不影响，并用 `asdict` 打印。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Python 的类和 dataclass，我是 TypeScript 背景。下面是我写的 agent_model.py（粘贴）。请你：1) 指出和 TS 习惯不同导致的问题（比如类属性共享、私有属性）；2) 判断哪些类该用 frozen / slots；3) 追问我一个"dataclass 和 Pydantic 怎么选"的问题。只指出问题和给提示，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 190 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day189](../Day189/README.md) ｜ [总目录](../INDEX.md) ｜ [Day191 →](../Day191/README.md)
