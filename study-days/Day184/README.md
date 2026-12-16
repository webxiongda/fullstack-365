# Day 184 · 变量、类型与真假值：和 JS 不一样的坑

> 第 27 周 · Python 速通（对照 TS） ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-06-22（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 Python 的类型规则：动态但强类型、真假值、/ 和 //、== 和 is，避开从 JS 带过来的坑

**为什么值得学**：Agent 代码里到处是"有没有结果""列表是不是空"的判断，真假值和 None 判断写错就是线上 bug；面试常用猜输出题考这些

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
- `node study-days/day.js 184`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 184 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 184 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 184 天：变量、类型与真假值：和 JS 不一样的坑」，阶段目标：能说清 Python 的类型规则：动态但强类型、真假值、/ 和 //、== 和 is，避开从 JS 带过来的坑。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Python 里哪些值是假？和 JS 最大的不同？
2. == 和 is 的区别？什么时候用 is？
3. / 和 // 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 动态类型 | 变量没有类型，值才有类型，同一个变量可以先存数字再存字符串（和 JS 一样） |
| 强类型 | 不同类型不会偷偷互相转换，"1" + 1 直接报错（JS 会拼成 "11"） |
| 真假值 truthy / falsy | 放进 if 里时被当成 True 还是 False |
| None | Python 唯一的"空值"，相当于 JS 的 null 和 undefined 合二为一 |
| is | 判断是不是**同一个对象**，类似 JS 对对象用 === |
| f-string | f"你好 {name}"，相当于 JS 的模板字符串 |
| Decimal | 标准库里的精确小数，算钱用 |

**结论**：Python 和 JS 一样是动态类型，但它是**强类型**，不做隐式转换；真假值规则里**空容器是假**，这是和 JS 最不一样的地方。

#### 1. 真假值：记住"空的、零、None 是假"

| 值 | Python | JS |
| --- | --- | --- |
| `0` `0.0` `""` | 假 | 假 |
| `None` | 假 | null / undefined 也是假 |
| `[]` `{}` `set()` | **假** | **真**（这是最大的坑） |
| `"0"` `" "` `"False"` | 真 | 真 |

- 所以 Python 里判断列表非空直接写 `if steps:`，不用写 `if len(steps) > 0`。
- 但"空"和"没有"要分开：`if result:` 会把 0、空字符串也当成没有。判断 None 一律写 `if result is None:`。
- `and` / `or` 返回的是操作数本身，和 JS 的 `&&` / `||` 一样：`count or 10` 在 count 为 0 时得到 10。Python **没有 ??**，要保留 0 就写 `10 if count is None else count`。
- 三元表达式写法是 `a if 条件 else b`，顺序和 JS 的 `条件 ? a : b` 不一样。

#### 2. 强类型：不会帮你转

- `"1" + 1` 抛 `TypeError`，要自己转：`"1" + str(1)` 或 `int("1") + 1`。
- `"1" == 1` 是 `False`，没有 JS 那种 == 的类型转换规则，所以 Python 只有一个 `==`。
- `"ab" * 3` 得 `"ababab"`，字符串乘整数是重复，这是专门定义的运算，不是转换。

#### 3. 数字：三个和 JS 不一样的地方

| 写法 | Python | 说明 |
| --- | --- | --- |
| `7 / 2` | 3.5 | `/` 永远返回 float，`4 / 2` 也是 2.0 |
| `7 // 2`、`-7 // 2` | 3、-4 | `//` 是**向下取整**，等于 Math.floor(a / b)，不是向 0 截断 |
| `-7 % 3` | 2 | 余数符号跟除数走；JS 的 -7 % 3 是 -1 |
| `2 ** 64` | 18446744073709551616 | int 是任意精度，不会溢出，也没有 253 精度问题，不需要 BigInt |
| `round(2.5)` | 2 | "银行家舍入"：正好 .5 时取偶数，round(3.5) 是 4 |
| `0.1 + 0.2` | 0.30000000000000004 | 和 JS 一样是 IEEE 754 浮点，钱用 `Decimal("0.1")` 或整数分 |

另外：Python 没有 `++` / `--`，写 `i += 1`；`bool` 是 `int` 的子类，`True + True == 2`，所以 `{1: "a", True: "b"}` 只有一个键。

#### 4. == 和 is

- `==` 比**值**（会调用对象的 `__eq__`），`[1, 2] == [1, 2]` 是 True。
- `is` 比**是不是同一个对象**，两个新建的列表 `is` 是 False。
- `is` 只用在 `None`、`True`/`False` 这类单例上。小整数（-5～256）和短字符串会被缓存，`a is b` 有时"碰巧"为 True，不能依赖。

#### 5. 变量与命名

- 变量就是贴在值上的标签，类型跟着值走：`x = 5` 后再 `x = "five"` 合法。类型约束靠第 29 周的类型注解 + mypy，相当于给 JS 加 TS。
- 命名用 `snake_case`，常量用全大写 `MAX_STEPS = 10`。Python 没有 const，全大写只是约定。
- 链式比较：`1 < x < 10` 就是数学含义，等价于 `1 < x and x < 10`。JS 里 `1 < x < 10` 永远为 true，是个经典 bug。

#### 在 YokeAgent 里用在哪

工具调用的返回值可能是 0、空列表或 None，含义完全不同："返回 0 条结果"和"工具没返回"要分开处理，所以判断 None 必须用 `is None`。费用统计（token 单价 × 用量）用 Decimal 或整数，不能用 float 累加。

**面试这样答：**Python 是动态强类型：变量没有类型，但不同类型之间不做隐式转换，"1" + 1 直接 TypeError。真假值方面 0、空字符串、None 和所有空容器都是假，这和 JS 里空数组为真不同。判断 None 用 is，比较值用 ==。数字上 / 总是返回浮点，// 向下取整，int 任意精度不会溢出，涉及金额用 Decimal。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day02_truthy.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 184        # 打开这一天
node study-days/day.js 184 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day02_truthy.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 4 | `# 1.` |
| 8 | `# 2.` |
| 15 | `# 3.` |
| 18 | `# 4.` |
| 21 | `# 5.` |
| 25 | `# 6.` |
| 28 | `# 7.` |
| 31 | `# 8.` |
| 36 | `# 9.` |
| 40 | `# 10.` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 第 2 天：变量、类型与真假值——和 JS 不一样的坑
from decimal import Decimal
```

#### 第 2 段 · 原文件第 4～6 行

```python
# 1. 真假值：空容器都是假，这点和 JS 不同（JS 里 [] 和 {} 是真）
for value in [0, 0.0, "", "0", [], {}, None, [0], " "]:
    print(f"{value!r:>6} -> {bool(value)}")
```

#### 第 3 段 · 原文件第 8～13 行

```python
# 2. 强类型：不会偷偷转换
try:
    print("1" + 1)
except TypeError as e:
    print("TypeError:", e)
print("1" + str(1), int("1") + 1, "ab" * 3)
```

#### 第 4 段 · 原文件第 15～16 行

```python
# 3. 除法：/ 永远得到 float，// 向下取整（不是向 0 截断）
print(7 / 2, 7 // 2, -7 // 2, -7 % 3)
```

#### 第 5 段 · 原文件第 18～19 行

```python
# 4. 整数不会溢出，大数随便算
print(2**64, 10**20 + 1)
```

#### 第 6 段 · 原文件第 21～23 行

```python
# 5. 浮点误差和 JS 一样，钱用 Decimal 或整数分
print(0.1 + 0.2, 0.1 + 0.2 == 0.3)
print(Decimal("0.1") + Decimal("0.2"))
```

#### 第 7 段 · 原文件第 25～26 行

```python
# 6. round 是"银行家舍入"：.5 时取偶数
print(round(2.5), round(3.5), round(0.125, 2))
```

#### 第 8 段 · 原文件第 28～29 行

```python
# 7. bool 是 int 的子类
print(True + True, isinstance(True, int))
```

#### 第 9 段 · 原文件第 31～34 行

```python
# 8. == 比值，is 比是不是同一个对象；判断 None 一律用 is
a = [1, 2]
b = [1, 2]
print(a == b, a is b, None is None)
```

#### 第 10 段 · 原文件第 36～38 行

```python
# 9. 链式比较：1 < x < 10 就是数学里的意思
x = 5
print(1 < x < 10, 1 < x > 3)
```

#### 第 11 段 · 原文件第 40～42 行

```python
# 10. 变量只是名字，类型跟着值走
x = "five"
print(type(x).__name__)
```

### 参考输出（你的程序最后应该打印出这些）

```text
     0 -> False
   0.0 -> False
    '' -> False
   '0' -> True
    [] -> False
    {} -> False
  None -> False
   [0] -> True
   ' ' -> True
TypeError: can only concatenate str (not "int") to str
11 2 ababab
3.5 3 -4 2
18446744073709551616 100000000000000000001
0.30000000000000004 False
0.3
2 4 0.12
2 True
True False True
True True
str
```

## 自测题（先作答，再点开答案）

### 1. 先作答

print(7 // -2)

- A. -3
- B. -4
- C. -3.5

<details><summary>答案与解析</summary>

**正确答案：B**。// 向下取整，-3.5 向下是 -4。JS 的 Math.trunc 才会得到 -3。

</details>

### 2. 先作答

print(bool("False"), not [])

- A. False True
- B. True True
- C. True False

<details><summary>答案与解析</summary>

**正确答案：B**。非空字符串都是真，哪怕内容是 "False"；空列表是假，not [] 为 True。

</details>

### 3. 看代码，猜输出

```python
count = 0
print(count or 10)
```

- A. 0
- B. 10
- C. True

<details><summary>答案与解析</summary>

**正确答案：B**。or 返回第一个真值，0 是假，所以得到 10。要保留 0 应该写 10 if count is None else count。

</details>

### 4. 先作答

print({1: "a", True: "b"})

- A. {1: 'a', True: 'b'}
- B. {1: 'b'}
- C. {True: 'b'}

<details><summary>答案与解析</summary>

**正确答案：B**。True == 1 且哈希相同，被当成同一个键；键保留第一次的 1，值被覆盖成 "b"。

</details>

### 5. 先作答

print(round(2.5), round(3.5))

- A. 3 4
- B. 2 4
- C. 2 3

<details><summary>答案与解析</summary>

**正确答案：B**。round 用银行家舍入，.5 时取最近的偶数。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Python 里哪些值是假？和 JS 最大的不同？</summary>

0、0.0、""、None、空容器（[]、{}、set()）是假。JS 里空数组和空对象是真。

</details>

<details><summary>2. == 和 is 的区别？什么时候用 is？</summary>

== 比值，is 比是不是同一个对象；只在判断 None / True / False 这种单例时用 is。

</details>

<details><summary>3. / 和 // 的区别？</summary>

/ 永远返回 float；// 向下取整（-7 // 2 是 -4），不是向 0 截断。

</details>

## 动手任务

写 `price.py`：给定 token 单价 `"0.000002"` 元、用量 `[1200, 0, 3500]`（0 表示这次调用没用 token，None 表示没统计到，自己再加一个 None）。① 用 Decimal 算总费用；② 统计"没统计到"的次数，要求 0 不能被算进去；③ 打印 `f"共 {n} 次调用，费用 {total} 元"`。写完故意把 `is None` 改成 `not x`，看结果哪里变了。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Python 的类型和真假值，我是 JS 背景。请出 5 道"猜输出"题考我，重点是和 JS 行为不同的地方（真假值、//、%、round、==/is、and/or）。一次只出一道，我答完你再告诉我对错并解释原理，答错的题最后汇总成一张对照表。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 184 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day183](../Day183/README.md) ｜ [总目录](../INDEX.md) ｜ [Day185 →](../Day185/README.md)
