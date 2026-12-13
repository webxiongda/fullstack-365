# Day 014 · 复盘日：Python 进阶语法（闭卷 + 模拟面试）

> 第 2 周 · Python 进阶语法 ｜ 阶段 P1 · Python 后端基本盘
> 日期：2026-12-27（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 2 周：不看资料写出类、魔术方法、生成器、装饰器、with 的要点，做完周测和一轮 Python 后端模拟面试

**为什么值得学**：本周内容是 Python 面试"进阶题"的主战场（数据模型、生成器、装饰器、上下文管理器），也是 FastAPI、Pydantic、SQLAlchemy 的底层基础，必须能讲出原理

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 用 30 秒讲清装饰器的执行时机和顺序
2. 本周最容易错的 3 个点？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（约 2 小时）**，不学新内容。和上周一样，**先考再看**：

1. **10 分钟**：白纸闭卷写出本周知识点。建议按"语法 → 背后调用的魔术方法 → 一个坑"三列来写。
2. **15 分钟**：做下面的周测，再到"复习"页把本周回忆卡过一遍。
3. **15 分钟**：对照第 8～12 天和下面的知识地图补漏。重点检查能不能**不看资料手写**一个带参数的装饰器和一个 @contextmanager。
4. **30 分钟**：到"面试"页做一轮 **Python 后端**模拟面试；时间够再做一轮**项目深挖**，让面试官追问 M2 的模型设计。
5. **10 分钟**：记错题、写周复盘，看一眼下周主题（类型系统、Pydantic、pytest、ruff）。

#### 本周知识地图

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 8 | 类属性共享、实例属性各一份；property / classmethod；MRO；dataclass 生成 init / repr / eq，frozen、slots、default_factory | 可变类属性被所有实例共享；dataclass 默认不可哈希 |
| 9 | 语法映射魔术方法；repr 和 str 的分工；eq 和 hash 的约定；NotImplemented；鸭子类型 vs Protocol | 只重写 __eq__ 后放进 set 报错；sum 自定义对象没给起始值 |
| 10 | for 背后是 iter + next + StopIteration；可迭代对象 vs 迭代器；生成器惰性、暂停恢复、只能用一次；yield from；batched | 同一个生成器用两次，第二次是空的 |
| 11 | 闭包与延迟绑定；装饰器 = 高阶函数，定义时执行；wraps；带参数三层；多个装饰器从下往上装饰、从外往里执行 | 循环里的 lambda 都拿到最后一个值；忘了 wraps |
| 12 | 异常树：CancelledError / KeyboardInterrupt 不在 Exception 下；else / finally；raise from；with 的 enter / exit；@contextmanager | yield 没包 try / finally；__exit__ 误返回 True 吞异常；裸 except |
| 13 | M2：Agent / Task / Run / Step 的关系，生成器执行器，max_steps 闸门 | 只调用生成器不遍历，以为已经执行了 |

#### 怎么判断自己真的掌握了

- 周测 6 题对 5 题以上，错题能说清是哪个机制导致的。
- 5 分钟内白纸手写出 `retry(times)` 装饰器（有 wraps、透传参数、最终失败会抛异常）。
- 能 30 秒讲清：**"生成器的执行过程"**、**"装饰器的执行时机和顺序"**、**"with 背后发生了什么"**。
- 能把本周概念和前端对上号：dataclass ↔ TS 参数属性，魔术方法 ↔ Symbol 钩子，生成器 ↔ function*，装饰器 ↔ HOC，with ↔ using。

#### 模拟面试建议

去"面试"页选 **Python 后端**。本周是 Python 二面常见的"原理追问"区：面试官通常会从"装饰器怎么实现"或"生成器和普通函数的区别"开始，一路追到"FastAPI 的 @app.get 是什么装饰器""yield 和 async / await 有什么关系"。答题时用"**结论 → 机制 → 例子 → 坑**"四步。答不上来的点记到面试页手动记录里，会自动变成复习卡。

再选一轮**项目深挖**，重点练 M2 的讲法：为什么 Run 和 Step 分开、为什么执行器用生成器、max_steps 防的是什么。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
class P:
    def hi(self): return "P"
class B(P): pass
class Q(P):
    def hi(self): return "Q"
class D(B, Q): pass

print(D().hi())
```

- A. P
- B. Q
- C. TypeError

<details><summary>答案与解析</summary>

**正确答案：B**。MRO 是 D → B → Q → P → object，B 没有 hi，下一个是 Q，先于 P 被找到。

</details>

### 2. 看代码，猜输出

```python
@dataclass(frozen=True)
class C:
    x: int

c = C(1)
print(c == C(1), hash(c) == hash(C(1)))
```

- A. False False
- B. True True
- C. True False

<details><summary>答案与解析</summary>

**正确答案：B**。dataclass 按字段比较；frozen=True 时会按字段生成 __hash__，相等的对象哈希相同。

</details>

### 3. 看代码，猜输出

```python
class A:
    def __repr__(self):
        return "A()"

print(f"{A()}")
```

- A. &lt;__main__.A object at ...&gt;
- B. A()
- C. 空字符串

<details><summary>答案与解析</summary>

**正确答案：B**。f-string 用 __str__，没有定义时退回 __repr__。

</details>

### 4. 看代码，猜输出

```python
def g():
    yield 1
    yield 2

x = g()
print(next(x), list(x), list(x))
```

- A. 1 [1, 2] [1, 2]
- B. 1 [2] []
- C. 1 [2] [2]

<details><summary>答案与解析</summary>

**正确答案：B**。next 取走 1，list 取完剩下的 2，生成器已耗尽，再 list 是空。

</details>

### 5. 看代码，猜输出

```python
def count(fn):
    n = 0
    def w(*a):
        nonlocal n
        n += 1
        return n
    return w

@count
def f(): pass

f(); f()
print(f())
```

- A. None
- B. 1
- C. 3

<details><summary>答案与解析</summary>

**正确答案：C**。f 已经被替换成 w，闭包里的 n 在三次调用间累加。原函数根本没被调用。

</details>

### 6. 看代码，猜输出

```python
class M:
    def __enter__(self): print("in"); return self
    def __exit__(self, *a): print("out")

try:
    with M():
        raise KeyError("k")
except KeyError:
    print("caught")
```

- A. in / caught
- B. in / out / caught
- C. in / out

<details><summary>答案与解析</summary>

**正确答案：B**。__exit__ 一定执行；它返回 None（假），异常继续往外抛，被外层捕获。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 用 30 秒讲清装饰器的执行时机和顺序</summary>

@deco 等价于 fn = deco(fn)，在 def 执行时（import 时）运行；多个装饰器从下往上装饰，调用时从外往里。

</details>

<details><summary>2. 本周最容易错的 3 个点？</summary>

可变类属性共享、生成器只能用一次、contextmanager 的 yield 没包 try/finally。（写出你自己的版本）

</details>

## 动手任务

在 YokeAgent 仓库新建 `docs/review/week02.md`：① 按"语法 → 魔术方法 / 机制 → 坑"写一张本周总结表；② 周测错题和原因；③ 白纸手写的 retry 装饰器拍照或誊写进去，并标出和标准写法的差异；④ 模拟面试里答得最差的一题，重写成 30 秒回答；⑤ 下周目标。commit 并 push。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是金山办公 AI 平台组的 Python 后端面试官，候选人是转 Python 两周的资深前端，项目是 YokeAgent（多 Agent 执行平台）。请围绕这些主题做二面：类属性与实例属性、dataclass 的 frozen / slots / default_factory、__eq__ 与 __hash__、迭代器协议与生成器、装饰器（会让我口述手写带参数的 retry）、上下文管理器与异常体系（追问 CancelledError）。每个问题根据我的回答追问一层原理，再追问一层"在 YokeAgent 里怎么用"。我卡住时只给提示。问完 6 题后按"准确性、深度、项目结合、表达"四项打分，并给出下周最该补的 3 个点。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day013](../Day013/README.md) ｜ [总目录](../INDEX.md) ｜ [Day015 →](../Day015/README.md)
