# Day 192 · 迭代器与生成器 yield

> 第 28 周 · Python 进阶语法 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-06-30（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：分清可迭代对象和迭代器，会用 yield 写生成器做惰性、逐步产出的数据流，避开"生成器只能用一次"的坑

**为什么值得学**：Agent 运行是一步一步产出事件的，大模型流式输出是一段一段到达的，都是生成器的思路；M28 要用生成器模拟一次 Run，后面的 SSE 流式接口也用它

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
- `node study-days/day.js 192`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 192 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 192 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 192 天：迭代器与生成器 yield」，阶段目标：分清可迭代对象和迭代器，会用 yield 写生成器做惰性、逐步产出的数据流，避开"生成器只能用一次"的坑。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 可迭代对象和迭代器有什么区别？
2. 生成器有什么特点？适合什么场景？
3. for 循环在背后做了什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 可迭代对象 iterable | 能被 for 遍历的东西（list、dict、str、文件），实现了 __iter__ |
| 迭代器 iterator | 真正"一个一个往外给"的对象，实现了 __next__，给完了抛 StopIteration |
| 生成器 generator | 带 yield 的函数返回的对象，是最省事的迭代器写法，相当于 JS 的 function* |
| yield | 交出一个值并暂停，下次 next 时从这里继续 |
| 惰性 lazy | 用到才算，不提前把所有结果算好放进内存 |
| yield from | 把另一个可迭代对象的元素逐个转交出去，相当于 JS 的 yield* |
| itertools | 标准库里的迭代工具箱：islice、chain、batched 等 |

**结论**：for 循环背后就是"先 iter() 拿迭代器，再不停 next()，直到 StopIteration"。生成器函数用 yield 一次交出一个值，**按需计算、只能遍历一次**，特别适合流式数据和逐步执行的任务。

#### 1. for 循环背后发生了什么

```
for step in steps:          # 等价于下面这段
    print(step)

it = iter(steps)            # 调 steps.__iter__()，拿到迭代器
while True:
    try:
        step = next(it)     # 调 it.__next__()
    except StopIteration:   # 没有了就结束
        break
    print(step)
```

|  | Python | JS |
| --- | --- | --- |
| 可迭代协议 | `__iter__()` | `[Symbol.iterator]()` |
| 取下一个 | `__next__()` 直接返回值 | `next()` 返回 `{ value, done }` |
| 结束信号 | 抛 `StopIteration` 异常 | `done: true` |
| 生成器 | `def f(): yield 1` | `function* f() { yield 1 }` |
| 委托 | `yield from other` | `yield* other` |

- **可迭代对象 ≠ 迭代器**：list 是可迭代对象，每次 `iter(list)` 都给一个新的迭代器，所以 list 能遍历无数次。迭代器的 `__iter__` 返回自己，用完就空了。
- 迭代器是有状态的：`it = iter([1, 2, 3])` 之后 `1 in it` 会消耗掉 1，接着 `list(it)` 只剩 [2, 3]。

#### 2. 生成器：最省事的迭代器

- 函数里只要出现 `yield`，调用它就**不会执行函数体**，而是返回一个生成器对象。第一次 `next()` 才开始执行，跑到第一个 yield 暂停，局部变量全部保留。
- 函数执行完（或 return）就抛 StopIteration，return 的值放在 `StopIteration.value` 里，for 循环拿不到它。
- **只能用一次**：遍历完再遍历就是空的，不报错。这是最常见的 bug：把生成器传给两个函数，第二个拿到空数据。需要多次用就 `list(gen)` 存下来，或者每次重新调用生成器函数。
- 生成器表达式 `(x * x for x in nums)`：圆括号版推导式，不建列表。当唯一参数时括号可省：`sum(x * x for x in nums)`。

#### 3. 为什么要惰性

| 场景 | 用 list | 用生成器 |
| --- | --- | --- |
| 读 2GB 日志文件 | 全读进内存可能爆掉 | `for line in open(path)` 文件对象本身就是迭代器，一次一行 |
| 分页拉取 1 万条记录 | 等全部拉完才能处理 | 拉一页 yield 一页，边拉边处理 |
| 无限序列（自增 ID） | 做不到 | `while True: yield n`，配合 `islice` 取前 N 个 |
| 大模型流式输出 | 等完整回答才显示 | 每来一段 yield 一段，前端逐字显示 |

#### 4. 进阶：yield from、send 和 itertools

- `yield from sub()`：把子生成器的值原样转交，还能拿到子生成器 return 的值。用来把一个大流程拆成几个小生成器组合。
- `gen.send(value)`：给暂停中的生成器传值，`x = yield y` 里的 x 就是传进来的值。第一次必须先 `next(gen)` 启动。这是早期 Python 协程的基础，今天了解即可，第 30 周的 async / await 是它的升级版。
- `itertools` 常用：`islice(it, 5)` 取前 5 个；`chain(a, b)` 首尾相接；`batched(it, 100)`（3.12 新增）每 100 个一批，做 Embedding 批量请求时非常好用。

#### 在 YokeAgent 里用在哪

M28 里 `execute(run)` 写成生成器，按顺序 yield `start → step × N → end` 事件：调用方可以一边执行一边打印、存库、推给前端，也可以在任意一步停止。第 9 周做流式对话时，把这里的 `def` 换成 `async def`、`for` 换成 `async for`，就是 FastAPI 的 SSE 流式响应。

**面试这样答：**可迭代对象实现 __iter__，每次返回一个新的迭代器；迭代器实现 __next__，取完抛 StopIteration，for 循环就是在背后调用这两个方法。生成器是用 yield 实现迭代器的简便写法，调用时不执行，每次 next 运行到下一个 yield 暂停并保留状态，所以是惰性的、省内存，但只能遍历一次。适合大文件、分页、流式输出这类按需产生数据的场景。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day10_generator.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 192        # 打开这一天
node study-days/day.js 192 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day10_generator.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `# 1.` |
| 7 | `class Countdown` |
| 8 | `def __init__()` |
| 11 | `def __iter__()` |
| 14 | `def __next__()` |
| 24 | `# 2.` |
| 25 | `def run_events()` |
| 41 | `# 3.` |
| 45 | `# 4.` |
| 46 | `def ids()` |
| 56 | `# 5.` |
| 57 | `def all_events()` |
| 64 | `# 6.` |
| 68 | `# 7.` |

### 分段参考（共 15 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 第 10 天：迭代器与生成器 yield
from collections.abc import Generator, Iterator
from itertools import islice
```

#### 第 2 段 · 原文件第 6～9 行

```python
# 1. 手写迭代器协议：__iter__ 返回自己，__next__ 取下一个，没了就抛 StopIteration
class Countdown:
    def __init__(self, start: int) -> None:
        self.current = start
```

#### 第 3 段 · 原文件第 11～12 行

```python
    def __iter__(self) -> "Countdown":
        return self
```

#### 第 4 段 · 原文件第 14～18 行

```python
    def __next__(self) -> int:
        if self.current <= 0:
            raise StopIteration
        self.current -= 1
        return self.current + 1
```

#### 第 5 段 · 原文件第 21 行

```python
print(list(Countdown(3)))
```

#### 第 6 段 · 原文件第 24～31 行

```python
# 2. 生成器函数：带 yield 的函数，调用时不执行，返回一个生成器对象
def run_events(task: str, steps: int) -> Iterator[str]:
    print("  [生成器开始执行]")
    yield f"start {task}"
    for i in range(1, steps + 1):
        yield f"step {i}"
    yield "end"
    print("  [生成器执行完毕]")
```

#### 第 7 段 · 原文件第 34～39 行

```python
gen = run_events("写周报", 2)
print("调用后还没执行，类型：", type(gen).__name__)
print(next(gen))  # 执行到第一个 yield 暂停
print(next(gen))
for event in gen:  # for 会自动处理 StopIteration
    print(event)
```

#### 第 8 段 · 原文件第 41～42 行

```python
# 3. 生成器只能遍历一次，第二次是空的
print("第二次遍历：", list(gen))
```

#### 第 9 段 · 原文件第 45～50 行

```python
# 4. 惰性：无限序列也没问题，要多少取多少
def ids() -> Iterator[int]:
    n = 0
    while True:
        n += 1
        yield n
```

#### 第 10 段 · 原文件第 53 行

```python
print(list(islice(ids(), 5)))
```

#### 第 11 段 · 原文件第 56～59 行

```python
# 5. yield from：把另一个可迭代对象的元素逐个转交出去
def all_events() -> Iterator[str]:
    yield from ["queued"]
    yield from run_events("查资料", 1)
```

#### 第 12 段 · 原文件第 62 行

```python
print([e for e in all_events()])
```

#### 第 13 段 · 原文件第 64～66 行

```python
# 6. 生成器表达式：圆括号，不会一次生成整个列表
squares = (n * n for n in range(10))
print(type(squares).__name__, sum(x for x in squares if x % 2 == 0))
```

#### 第 14 段 · 原文件第 68～73 行

```python
# 7. send：给暂停的生成器传值，yield 表达式的结果就是传进来的值
def accumulator() -> Generator[int, int, None]:
    total = 0
    while True:
        value = yield total
        total += value
```

#### 第 15 段 · 原文件第 76～78 行

```python
acc = accumulator()
next(acc)  # 先启动到第一个 yield
print(acc.send(10), acc.send(5))
```

### 参考输出（你的程序最后应该打印出这些）

```text
[3, 2, 1]
调用后还没执行，类型： generator
  [生成器开始执行]
start 写周报
step 1
step 2
end
  [生成器执行完毕]
第二次遍历： []
[1, 2, 3, 4, 5]
  [生成器开始执行]
  [生成器执行完毕]
['queued', 'start 查资料', 'step 1', 'end']
generator 120
10 15
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
g = (x for x in range(3))
print(list(g), list(g))
```

- A. [0, 1, 2] [0, 1, 2]
- B. [0, 1, 2] []
- C. TypeError

<details><summary>答案与解析</summary>

**正确答案：B**。生成器只能遍历一次，第二次是空的，而且不会报错。

</details>

### 2. 看代码，猜输出

```python
def gen():
    print("A")
    yield 1

g = gen()
print("C")
print(next(g))
```

- A. A C 1（各占一行）
- B. C A 1（各占一行）
- C. C 1（各占一行）

<details><summary>答案与解析</summary>

**正确答案：B**。调用 gen() 不执行函数体，next 时才运行到 yield，所以先打印 C。

</details>

### 3. 看代码，猜输出

```python
it = iter([1, 2, 3])
print(1 in it, list(it))
```

- A. True [1, 2, 3]
- B. True [2, 3]
- C. False []

<details><summary>答案与解析</summary>

**正确答案：B**。in 会从迭代器里一个个取，找到 1 就停，1 已经被消耗掉了。

</details>

### 4. 看代码，猜输出

```python
from itertools import batched
print(list(batched("abcde", 2)))
```

- A. [('a', 'b'), ('c', 'd'), ('e',)]
- B. [('a', 'b'), ('c', 'd')]
- C. ['ab', 'cd', 'e']

<details><summary>答案与解析</summary>

**正确答案：A**。batched 每 n 个打包成 tuple，最后不够的也保留。3.12 新增。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 可迭代对象和迭代器有什么区别？</summary>

可迭代对象实现 __iter__，每次返回新迭代器，可以反复遍历；迭代器实现 __next__，有状态，用完就空。

</details>

<details><summary>2. 生成器有什么特点？适合什么场景？</summary>

调用时不执行，next 时运行到下一个 yield 暂停并保留状态；惰性、省内存、只能用一次。适合大文件、分页、流式输出。

</details>

<details><summary>3. for 循环在背后做了什么？</summary>

先 iter(x) 拿迭代器，再反复 next()，捕获 StopIteration 后结束。

</details>

## 动手任务

写 `stream_demo.py`：① 写生成器 `fake_llm_stream(text: str, size: int)`，把一段回答每 size 个字 yield 一次，模拟大模型流式输出；② 写生成器 `with_index(stream)`，在每段前加序号，用 `yield from` 或 for 实现；③ 用 `itertools.islice` 只取前 3 段打印；④ 演示一次"生成器被用了两次第二次是空的"，再改成正确写法。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Python 的迭代器和生成器，我熟悉 JS 的 function* 和 Symbol.iterator。请你出 3 道"预测执行顺序 / 输出"的题（涉及生成器暂停恢复、只能遍历一次、yield from），一次一道。我答完你点评，答错时提示我画出每次 next 时代码停在哪一行，不要直接给答案。最后问我"生成器和 async 生成器在流式接口里分别怎么用"。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 192 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day191](../Day191/README.md) ｜ [总目录](../INDEX.md) ｜ [Day193 →](../Day193/README.md)
