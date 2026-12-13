# Day 288 · Python 基础与数据模型闭卷

> 第 42 周 · Python 八股二轮 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-27（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：闭卷答清 Python 基础与数据模型的 10 道高频题（对象模型、is 与 ==、可变默认参数、深浅拷贝、作用域、闭包、装饰器、迭代器与生成器、魔术方法、类与 MRO），每题 30 秒，并能接住 1～2 层追问

**为什么值得学**：Python 后端面的第一轮几乎都从这里开始；你是前端转 Python，面试官会专门挑"和 JS 不一样"的地方问，答错一道就会被怀疑基础不扎实

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 可变默认参数为什么危险，怎么写？
2. 只定义 __eq__ 会怎样？
3. super() 调用的是谁？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天怎么用**：这是二轮复习，**先闭卷**。每道题先遮住答案自己说 30 秒（录音），再对照；说不出来或漏了关键词的，写进错题本，标上第几周的内容（第 1～2 周）。最后运行今天的代码，先在纸上写下 3 道题的答案再看输出。

**今天代码演示了什么**：最容易答错的 3 个点。可变默认参数第二次调用返回 `['a', 'b']`；闭包晚绑定三个 lambda 都返回 2，用 `i=i` 修正后是 `[0, 1, 2]`；只写 `__eq__` 的类被设成 `__hash__ = None`，放进 set 报 `unhashable type`，普通 `@dataclass` 也一样，`frozen=True` 才能哈希。

#### 高频题

**Q1. Python 的变量和赋值是怎么回事？可变和不可变有什么区别？**

**30 秒答：**变量是贴在对象上的名字，赋值是让名字指向一个对象，不复制对象。int、str、tuple、frozenset 不可变，"修改"其实是新建对象再让名字指过去；list、dict、set 可变，原地修改所有指向它的名字都看得到。函数传参也是传对象引用，和 JS 传对象一样。

- 追问：tuple 里放 list，tuple 还算不可变吗？→ tuple 本身的元素引用不能换，但里面的 list 能改，所以这样的 tuple 不能哈希。
- 追问：`a += [1]` 和 `a = a + [1]` 有区别吗？→ 前者调 __iadd__ 原地修改，后者新建列表；别的名字指向同一个列表时结果不同。

**Q2. is 和 == 有什么区别？**

**30 秒答：**== 比较值，调用 __eq__；is 比较是不是同一个对象（身份）。只有和单例比较时用 is，比如 `x is None`。小整数（-5 到 256）和部分字符串会被缓存，所以有时 is 碰巧为 True，这是实现细节，不能依赖。

- 追问：为什么判断 None 要用 is？→ None 是单例，is 不能被重载，更快也更安全；== 可能被自定义 __eq__ 影响。
- 追问：对照 JS？→ 像 === 比对象引用，但 Python 的 == 可以被类重新定义。

**Q3. 为什么不能用可变对象做默认参数？**

**30 秒答：**默认值在 def 执行时只求值一次，存在函数的 __defaults__ 上，之后每次调用共用同一个对象，往里面 append 会累积（今天代码 Q1）。写法是默认 None，函数里再新建：`tags: list[str] | None = None`。

- 追问：Pydantic / dataclass 里怎么写列表默认值？→ dataclass 用 `field(default_factory=list)`，直接写 [] 会报错；Pydantic 写 [] 会帮你拷贝，但统一用 default_factory 更清楚。
- 追问：有没有利用这个特性的场景？→ 可以当简单的缓存，但可读性差，用 functools.lru_cache 更好。

**Q4. 浅拷贝和深拷贝的区别？**

**30 秒答：**浅拷贝只复制最外层容器，里面的元素还是同一批对象：`list(a)`、`a[:]`、`copy.copy`、`dict.copy()`。深拷贝递归复制所有层：`copy.deepcopy`，会处理循环引用。`[[0] * 3] * 3` 连浅拷贝都不是，三行是同一个列表。

- 追问：Agent 状态里为什么常用深拷贝？→ 存检查点时要冻结当时的状态，浅拷贝后续修改会污染已存的快照；更好的做法是序列化成 JSON 存。
- 追问：对照 JS？→ 展开运算符是浅拷贝，structuredClone 是深拷贝。

**Q5. 说一下 LEGB 作用域，global 和 nonlocal 干什么用？**

**30 秒答：**查找变量的顺序是 Local → Enclosing（外层函数）→ Global（模块）→ Builtins。函数里对一个名字赋值，它就被当作局部变量；想改模块变量用 global，想改外层函数的变量用 nonlocal。

- 追问：下面为什么报 UnboundLocalError：`x = 1; def f(): print(x); x = 2`？→ 编译时看到 f 里给 x 赋值，x 整个函数都是局部的，print 时还没赋值。
- 追问：for 循环里的变量出了循环还能用吗？→ 能，Python 没有块级作用域，这点和 JS 的 let 不同。

**Q6. 什么是闭包？闭包晚绑定是什么坑？**

**30 秒答：**内层函数引用了外层函数的变量，外层返回后这些变量仍然被内层函数持有，就是闭包。闭包记住的是变量本身，不是当时的值，调用时才去查，所以循环里创建的 lambda 都看到循环结束时的值（今天代码 Q2）。修法：默认参数 `lambda i=i: i` 或 `functools.partial`。

- 追问：JS 里 for 循环用 var 有一样的问题，let 为什么没有？→ let 每次迭代创建新的绑定；Python 没有块级作用域，只能靠默认参数或工厂函数。
- 追问：闭包变量存在哪？→ 函数的 __closure__ 里的 cell 对象。

**Q7. 装饰器的原理？为什么要用 functools.wraps？带参数的装饰器怎么写？**

**30 秒答：**装饰器就是接收函数、返回新函数的高阶函数，`@deco` 等价于 `f = deco(f)`，在定义时执行。包一层后函数名、docstring、签名都变成内层函数的，wraps 把这些元信息拷回来，FastAPI 依赖注入、日志、调试都依赖它。带参数的装饰器多一层：`deco(arg)` 先返回真正的装饰器。

- 追问：装饰 async 函数要注意什么？→ 内层也要写成 async def 并 await 原函数，否则返回的是没执行的协程。
- 追问：多个装饰器的顺序？→ 离函数最近的先包，调用时最外层先执行。

**Q8. 迭代器和生成器的区别？yield 做了什么？**

**30 秒答：**迭代器是实现了 __iter__ 和 __next__ 的对象，取完抛 StopIteration；生成器是用 yield 写迭代器的简便方式，调用生成器函数不执行函数体，返回生成器对象，每次 next 执行到下一个 yield 暂停并保存现场。好处是惰性，一次只占一个元素的内存。

- 追问：生成器能遍历两次吗？→ 不能，消费完就空了（第 292 天代码 Q2），要么重新调用函数，要么转成 list。
- 追问：yield from 是什么？→ 把子生成器的值逐个转发出去，也是 async/await 的前身。对照 JS 的 function* 和 yield*。

**Q9. __eq__ 和 __hash__ 有什么关系？__repr__ 和 __str__ 呢？**

**30 秒答：**相等的对象哈希必须相同，否则 dict 和 set 会出错。只定义 __eq__ 时 Python 自动把 __hash__ 设成 None，对象变成不可哈希（今天代码 Q3）；要放进 set 就手写 __hash__ 返回关键字段元组的哈希，或用 frozen dataclass。__repr__ 给开发者看，尽量能还原对象；__str__ 给用户看，print 时优先用它，没有就回退到 __repr__。

- 追问：可变对象能做 dict 的键吗？→ 不应该，哈希依赖的字段变了，就再也找不到了。
- 追问：什么是鸭子类型？→ 不看类型看能力，实现了 __len__ 和 __getitem__ 就能被 len() 和下标访问，对照 TS 的结构类型。

**Q10. 多继承时方法怎么查找？super() 调用的是谁？dataclass、Pydantic、TypedDict 怎么选？**

**30 秒答：**按 MRO（C3 线性化）的顺序查找，`Cls.__mro__` 能看到；super() 不是"父类"，而是 MRO 里的下一个类，所以多继承时每个类都调 super() 才能保证每个类只执行一次。选型：内部数据结构用 dataclass（轻、快）；外部输入要校验和序列化用 Pydantic；只是给 dict 标类型（比如 JSON 配置、LangGraph 的 State）用 TypedDict。

- 追问：__slots__ 有什么用？→ 固定属性列表，不建 __dict__，省内存、访问快，不能随便加属性。
- 追问：Mixin 是什么？→ 只提供一组方法、不单独使用的小类，靠 MRO 组合进来。

**前端类比**：可变默认参数像在模块顶层写了一个共享的数组；闭包晚绑定就是 `var` 循环里的 setTimeout；__eq__ 和 __hash__ 的关系像 Map 的键比较，JS 里对象做键只按引用。

**面试这样答：**（以"说说 Python 和 JS 你踩过的坑"为例）我从前端转过来时踩过三个：第一是可变默认参数，默认值在定义时只算一次，所有调用共用一个列表，所以统一写成 None 再在函数里新建；第二是闭包晚绑定，闭包记住的是变量不是值，循环里创建回调要用默认参数固定住；第三是数据模型，只写 __eq__ 不写 __hash__ 对象就不能放进 set，需要哈希时用 frozen dataclass。另外 Python 没有块级作用域，函数里给变量赋值它就变成局部的，改外层要用 nonlocal 或 global。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day288_closed_book.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 288        # 打开这一天
node study-days/day.js 288 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day288_closed_book.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `def check()` |
| 11 | `# 1.` |
| 12 | `def add_tag()` |
| 22 | `# 2.` |
| 29 | `# 3.` |
| 30 | `class Point` |
| 31 | `def __init__()` |
| 34 | `def __eq__()` |
| 48 | `class FrozenPoint` |
| 55 | `class PlainPoint` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 闭卷自测：Python 基础与数据模型里最容易答错的 3 个点，先自己写下答案再运行对照
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 5～8 行

```python
def check(no: int, question: str, actual: object, why: str) -> None:
    print(f"Q{no} {question}")
    print(f"   实际: {actual}")
    print(f"   原因: {why}")
```

#### 第 3 段 · 原文件第 11～14 行

```python
# 1. 可变默认参数：默认值在 def 执行时只求值一次，所有调用共用同一个 list
def add_tag(tag: str, tags: list[str] = []) -> list[str]:
    tags.append(tag)
    return tags
```

#### 第 4 段 · 原文件第 17～19 行

```python
add_tag("a")
check(1, 'add_tag("a"); add_tag("b") 第二次返回什么？', add_tag("b"),
      "默认值存在 add_tag.__defaults__ 里，被两次调用共享；改成 tags: list[str] | None = None")
```

#### 第 5 段 · 原文件第 22～26 行

```python
# 2. 闭包晚绑定：lambda 记住的是变量 i，不是当时的值，调用时循环早已结束
funcs = [lambda: i for i in range(3)]
fixed = [lambda i=i: i for i in range(3)]          # 用默认参数在定义时把值"拍下来"
check(2, "[lambda: i for i in range(3)] 依次调用得到？", [f() for f in funcs],
      f"查找发生在调用时，i 已经是 2；用 lambda i=i: i 修正后得到 {[f() for f in fixed]}")
```

#### 第 6 段 · 原文件第 29～32 行

```python
# 3. 只写 __eq__ 不写 __hash__：Python 会把 __hash__ 设成 None，对象不能放进 set / 当 dict 的键
class Point:
    def __init__(self, x: int, y: int) -> None:
        self.x, self.y = x, y
```

#### 第 7 段 · 原文件第 34～35 行

```python
    def __eq__(self, other: object) -> bool:
        return isinstance(other, Point) and (self.x, self.y) == (other.x, other.y)
```

#### 第 8 段 · 原文件第 38～44 行

```python
try:
    {Point(1, 2)}
    result = "可以放进 set"
except TypeError as e:
    result = f"TypeError: {e}"
check(3, "只定义了 __eq__ 的 Point 能放进 set 吗？", result,
      "相等的对象必须哈希相同，Python 无法自动保证，干脆禁用；需要时手写 __hash__ 或用 frozen dataclass")
```

#### 第 9 段 · 原文件第 47～50 行

```python
@dataclass(frozen=True)
class FrozenPoint:
    x: int
    y: int
```

#### 第 10 段 · 原文件第 53～56 行

```python
print("   对照: frozen dataclass ->", sorted({FrozenPoint(1, 2), FrozenPoint(1, 2), FrozenPoint(0, 1)}, key=lambda p: (p.x, p.y)))
@dataclass
class PlainPoint:          # 默认 eq=True、frozen=False：同样会把 __hash__ 设成 None
    x: int
```

#### 第 11 段 · 原文件第 59 行

```python
print("   对照: 普通 @dataclass 的 __hash__ ->", PlainPoint.__hash__)
```

### 参考输出（你的程序最后应该打印出这些）

```text
Q1 add_tag("a"); add_tag("b") 第二次返回什么？
   实际: ['a', 'b']
   原因: 默认值存在 add_tag.__defaults__ 里，被两次调用共享；改成 tags: list[str] | None = None
Q2 [lambda: i for i in range(3)] 依次调用得到？
   实际: [2, 2, 2]
   原因: 查找发生在调用时，i 已经是 2；用 lambda i=i: i 修正后得到 [0, 1, 2]
Q3 只定义了 __eq__ 的 Point 能放进 set 吗？
   实际: TypeError: unhashable type: 'Point'
   原因: 相等的对象必须哈希相同，Python 无法自动保证，干脆禁用；需要时手写 __hash__ 或用 frozen dataclass
   对照: frozen dataclass -> [FrozenPoint(x=0, y=1), FrozenPoint(x=1, y=2)]
   对照: 普通 @dataclass 的 __hash__ -> None
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，add_tag("a") 之后 add_tag("b") 返回？

- A. ['b']
- B. ['a', 'b']
- C. TypeError

<details><summary>答案与解析</summary>

**正确答案：B**。默认列表在 def 时只创建一次，被两次调用共享。

</details>

### 2. 看代码，猜输出

```python
funcs = [lambda: i for i in range(3)]
print([f() for f in funcs])
```

- A. [0, 1, 2]
- B. [2, 2, 2]
- C. NameError

<details><summary>答案与解析</summary>

**正确答案：B**。闭包调用时才查 i，循环结束 i 是 2。

</details>

### 3. 看代码，猜输出

```python
from dataclasses import dataclass
@dataclass
class P:
    x: int
print(P.__hash__)
```

- A. &lt;function P.__hash__&gt;
- B. None
- C. &lt;slot wrapper __hash__ of object&gt;

<details><summary>答案与解析</summary>

**正确答案：B**。dataclass 默认 eq=True、frozen=False，会把 __hash__ 设成 None（今天代码最后一行）。

</details>

### 4. 看代码，猜输出

```python
x = 1
def f():
    print(x)
    x = 2
f()
```

- A. 打印 1
- B. UnboundLocalError
- C. 打印 2

<details><summary>答案与解析</summary>

**正确答案：B**。f 里给 x 赋值，x 在整个函数里都是局部变量，print 时还没赋值。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 可变默认参数为什么危险，怎么写？</summary>

默认值在 def 时只求值一次并被所有调用共享；默认写 None，函数里再新建，dataclass 用 field(default_factory=list)。

</details>

<details><summary>2. 只定义 __eq__ 会怎样？</summary>

Python 把 __hash__ 设成 None，对象不能放进 set 或当 dict 键；需要哈希就手写 __hash__ 或用 frozen dataclass。

</details>

<details><summary>3. super() 调用的是谁？</summary>

MRO（C3 线性化）里的下一个类，不一定是直接父类；多继承时每个类都调 super() 才能保证每个类只执行一次。

</details>

## 动手任务

20 分钟闭卷：① 不看资料，在纸上写出 10 道题每题的 3 个关键词，再对照答案打分（每题 0 / 1 / 2 分）；② 运行今天的代码前先写下 3 道题的预测，对照输出；③ 把低于 2 分的题写进 `mistakes.md`，格式：题目 / 我当时的答案 / 正确答案的关键词 / 来自第几周。交付：评分表截图和错题本更新。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位 Python 后端面试官，正在对我做 Python 基础与数据模型的闭卷快问快答。范围：对象与赋值、is 与 ==、可变默认参数、深浅拷贝、LEGB 与 nonlocal、闭包晚绑定、装饰器与 wraps、迭代器与生成器、__eq__ / __hash__ / __repr__、MRO 与 super、dataclass / Pydantic / TypedDict 选型。规则：一次问一题，要求我 30 秒内回答；答完后追问一层；我答错时只说"不对"和一个提示，让我再答一次，不要直接给答案。10 题后给我打分，并列出需要写进错题本的题。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 288 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day287](../Day287/README.md) ｜ [总目录](../INDEX.md) ｜ [Day289 →](../Day289/README.md)
