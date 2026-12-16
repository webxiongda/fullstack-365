# Day 185 · list / dict / set / tuple 与推导式

> 第 27 周 · Python 速通（对照 TS） ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-06-23（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：熟练使用 list / dict / set / tuple 四种容器和推导式，知道每种的时间复杂度和可变性陷阱

**为什么值得学**：Agent 的消息列表、工具注册表、去重后的检索结果全靠这四种容器；"list 和 tuple 区别""dict 为什么快"是 Python 面试开场题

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
- `node study-days/day.js 185`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 185 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 185 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 185 天：list / dict / set / tuple 与推导式」，阶段目标：熟练使用 list / dict / set / tuple 四种容器和推导式，知道每种的时间复杂度和可变性陷阱。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. list 和 tuple 的区别？
2. dict 查找为什么是 O(1)？为什么有序？
3. [[0] * 3] * 3 有什么问题？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| list | 可变有序列表，相当于 JS 数组 |
| dict | 键值对，相当于 JS 的 Map / 普通对象，3.7 起保证按插入顺序 |
| set | 不重复元素的集合，相当于 JS 的 Set，**无序** |
| tuple | 不可变的有序序列，相当于 TS 的 readonly 元组 |
| 切片 slice | a[开始:结束:步长]，左闭右开，类似 arr.slice() 但更强 |
| 推导式 comprehension | 一行生成新容器：[x * 2 for x in a if x > 0]，相当于 filter + map |
| 可哈希 hashable | 值不会变、能算出固定哈希值的对象，只有它能当 dict 的键或放进 set |

**结论**：**有顺序要改用 list，查找用 dict / set，固定不变用 tuple**。推导式是 Python 最常用的写法，替代 JS 里的 map / filter 链。

#### 1. 四种容器对照

|  | list | dict | set | tuple |
| --- | --- | --- | --- | --- |
| 字面量 | `[1, 2]` | `{"a": 1}` | `{1, 2}`（空集合只能写 `set()`） | `(1, 2)`，单元素 `(1,)` |
| 可变 | 是 | 是 | 是 | **否** |
| 有序 | 是 | 按插入顺序 | **否** | 是 |
| 查找 `x in c` | O(n) 逐个比 | O(1) 哈希 | O(1) 哈希 | O(n) |
| JS 对应 | Array | Map / Object | Set | readonly 元组 |

- `{}` 是空 dict 不是空 set；`(1)` 就是数字 1，括号只是分组，**逗号才是 tuple**：`t = 1, 2` 也是 tuple。
- dict 的键必须可哈希：str、int、tuple 可以，list、dict 不行（会 `TypeError: unhashable type: 'list'`）。需要用"组合键"时就用 tuple，比如 `cache[(user_id, model)]`。
- 大量 `in` 判断时把 list 转成 set，复杂度从 O(n) 降到 O(1)。

#### 2. 常用操作对照 JS

| Python | JS | 注意 |
| --- | --- | --- |
| `a.append(x)` | `a.push(x)` | 返回 None |
| `a[-1]` | `a.at(-1)` | 负数下标从后往前 |
| `a[1:3]`、`a[::-1]` | `a.slice(1, 3)`、`[...a].reverse()` | 切片越界不报错，返回空列表 |
| `a.sort()` / `sorted(a)` | `a.sort()` / `a.toSorted()` | sort 原地改并返回 None；sorted 返回新列表 |
| `d.get("k", 0)` | `obj.k ?? 0` | `d["k"]` 键不存在直接 KeyError，不是 undefined |
| `{**d, "a": 9}` / `d \| other` | `{...d, a: 9}` | 后面的覆盖前面的 |
| `first, *rest = a` | `const [first, ...rest] = a` | * 可以放在中间 |
| `for i, x in enumerate(a)` | `a.forEach((x, i) => ...)` | 同时拿下标和值 |
| `for k, v in d.items()` | `Object.entries(d)` |  |

#### 3. 推导式

```
[s.upper() for s in steps if s != "done"]   # list：filter + map
{name: len(name) for name in tools}         # dict
{s for s in steps}                          # set，自动去重
(x * x for x in nums)                       # 圆括号是生成器，第 192 天讲
```

推导式比 for + append 更快也更清楚。超过两层嵌套或有复杂分支时，改回普通 for 循环，可读性优先。

#### 4. 可变性的三个坑

- **赋值不复制**：`b = a` 只是多贴一个标签，改 b 就是改 a，和 JS 一样。复制用 `a[:]`、`list(a)`、`a.copy()`。
- **浅拷贝**：`a[:]` 只复制外层，里面的子列表还是共享的，嵌套结构要 `copy.deepcopy`（相当于 structuredClone）。
- **`[[0] * 3] * 3`**：外层把**同一个**子列表复制了 3 次，改一格三行一起变。要写成 `[[0] * 3 for _ in range(3)]`。
- tuple 不可变指的是"里面放的引用不能换"，如果放了 list，这个 list 自己还能改：`t = (1, [2]); t[1].append(3)` 合法。所以含 list 的 tuple 不能当 dict 的键。

#### 5. dict 为什么快（面试追问）

dict 底层是**哈希表**：用 `hash(key)` 算出位置直接定位，平均 O(1)。3.6 之后 CPython 改成"紧凑字典"：一个数组按插入顺序存键值，另一个稀疏的索引表存位置，既省内存又保留了插入顺序，3.7 起顺序成为语言规范。set 也是哈希表，只是没有值。

#### 在 YokeAgent 里用在哪

对话历史 `messages` 是 list[dict]；工具注册表是 `dict[str, Tool]`，按名字 O(1) 查找；允许的工具白名单用 set 做 `in` 判断；Step 的唯一标识 `(run_id, index)` 用 tuple 当键。

**面试这样答：**list 是可变有序序列，查找 O(n)；tuple 不可变，可以当 dict 的键，适合表示固定结构的记录；dict 和 set 底层是哈希表，查找平均 O(1)，键必须可哈希，dict 从 3.7 起保证插入顺序。复制时要注意赋值只是引用，切片和 copy 是浅拷贝，嵌套结构要 deepcopy。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day03_collections.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 185        # 打开这一天
node study-days/day.js 185 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day03_collections.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `# 1.` |
| 8 | `# 2.` |
| 14 | `# 3.` |
| 22 | `# 4.` |
| 28 | `# 5.` |
| 34 | `# 6.` |
| 39 | `# 7.` |
| 45 | `# 8.` |
| 49 | `# 9.` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 第 3 天：list / dict / set / tuple 与推导式
# 场景：YokeAgent 一次运行产生的步骤记录
steps = ["plan", "search", "read", "search", "answer"]
```

#### 第 2 段 · 原文件第 5～6 行

```python
# 1. list 切片：左闭右开，支持负数，越界不报错
print(steps[1:3], steps[-2:], steps[::-1][:2], steps[10:])
```

#### 第 3 段 · 原文件第 8～12 行

```python
# 2. 切片得到浅拷贝；直接赋值只是多一个名字
alias = steps
copy = steps[:]
steps.append("done")
print(len(alias), len(copy))
```

#### 第 4 段 · 原文件第 14～20 行

```python
# 3. dict：保持插入顺序，取不存在的键会 KeyError
tools = {"search": 2, "read": 1}
print(tools.get("shell"), tools.get("shell", 0))
try:
    tools["shell"]
except KeyError as e:
    print("KeyError:", e)
```

#### 第 5 段 · 原文件第 22～26 行

```python
# 4. 统计每个步骤出现次数（get 给默认值，类似 JS 的 ?? 0）
counts: dict[str, int] = {}
for name in steps:
    counts[name] = counts.get(name, 0) + 1
print(counts)
```

#### 第 6 段 · 原文件第 28～32 行

```python
# 5. 推导式：list / dict / set 三种写法
lengths = [len(s) for s in steps if s != "done"]
upper = {s: s.upper() for s in ("plan", "read")}
unique = {s for s in steps}
print(lengths, upper, sorted(unique))
```

#### 第 7 段 · 原文件第 34～37 行

```python
# 6. set 运算：交集、差集（打印前先 sorted，set 本身无序）
allowed = {"search", "read", "answer"}
used = set(steps)
print(sorted(used & allowed), sorted(used - allowed))
```

#### 第 8 段 · 原文件第 39～43 行

```python
# 7. tuple：不可变，可以当 dict 的键；单元素要加逗号
pos = (3, "read")
print(type((1)).__name__, type((1,)).__name__)
cache = {pos: "已读取"}
print(cache[(3, "read")])
```

#### 第 9 段 · 原文件第 45～47 行

```python
# 8. 解包：和 JS 解构很像，* 收集剩余部分
first, *middle, last = steps
print(first, middle, last)
```

#### 第 10 段 · 原文件第 49～55 行

```python
# 9. 经典坑：[[0] * 3] * 3 是同一个子列表复制了 3 次
grid = [[0] * 3] * 3
grid[0][0] = 9
print(grid)
safe = [[0] * 3 for _ in range(3)]
safe[0][0] = 9
print(safe)
```

### 参考输出（你的程序最后应该打印出这些）

```text
['search', 'read'] ['search', 'answer'] ['answer', 'search'] []
6 5
None 0
KeyError: 'shell'
{'plan': 1, 'search': 2, 'read': 1, 'answer': 1, 'done': 1}
[4, 6, 4, 6, 6] {'plan': 'PLAN', 'read': 'READ'} ['answer', 'done', 'plan', 'read', 'search']
['answer', 'read', 'search'] ['done', 'plan']
int tuple
已读取
plan ['search', 'read', 'search', 'answer'] done
[[9, 0, 0], [9, 0, 0], [9, 0, 0]]
[[9, 0, 0], [0, 0, 0], [0, 0, 0]]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
a = [1, 2, 3]
c = a
c += [4]
print(a)
```

- A. [1, 2, 3]
- B. [1, 2, 3, 4]
- C. TypeError

<details><summary>答案与解析</summary>

**正确答案：B**。c 和 a 是同一个列表，+= 对 list 是原地扩展。注意 c = c + [4] 会创建新列表，a 不变。

</details>

### 2. 看代码，猜输出

```python
nums = [3, 1, 2]
print(nums.sort(), nums)
```

- A. [1, 2, 3] [1, 2, 3]
- B. None [1, 2, 3]
- C. None [3, 1, 2]

<details><summary>答案与解析</summary>

**正确答案：B**。list.sort() 原地排序并返回 None；想要返回值用 sorted(nums)。

</details>

### 3. 看代码，猜输出

```python
m = [[1, 2], [3, 4]]
copy = m[:]
copy[0].append(9)
print(m)
```

- A. [[1, 2], [3, 4]]
- B. [[1, 2, 9], [3, 4]]
- C. [[1, 2], [3, 4], 9]

<details><summary>答案与解析</summary>

**正确答案：B**。切片是浅拷贝，外层是新列表，但子列表还是同一个对象。

</details>

### 4. 先作答

print(type((1)).__name__, type((1,)).__name__)

- A. tuple tuple
- B. int tuple
- C. int int

<details><summary>答案与解析</summary>

**正确答案：B**。括号只是分组，逗号才构成 tuple。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. list 和 tuple 的区别？</summary>

list 可变，tuple 不可变；tuple 可哈希（元素都可哈希时），能当 dict 的键，适合表示固定结构。

</details>

<details><summary>2. dict 查找为什么是 O(1)？为什么有序？</summary>

底层是哈希表，按 hash(key) 直接定位；3.6 起紧凑字典按插入顺序存条目，3.7 起顺序写进语言规范。

</details>

<details><summary>3. [[0] * 3] * 3 有什么问题？</summary>

三行是同一个子列表，改一格三行一起变；要写 [[0] * 3 for _ in range(3)]。

</details>

## 动手任务

写 `messages.py`：给一段对话历史 `list[dict]`（每条有 role、content，至少 6 条，含重复的 user 消息）。用推导式完成：① 取出所有 user 消息的内容；② 统计每种 role 的条数（dict）；③ 对 user 内容去重并按字母排序；④ 只保留最后 4 条消息（切片）。每一步打印结果，并在注释里写出对应的 JS 写法。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Python 的 list、dict、set、tuple 和推导式。请给我 3 个小需求（例如对话历史统计、工具去重、按键分组），一次一个，让我用推导式写出来。看完我的代码后指出：可读性问题、复杂度问题、有没有更 Pythonic 的写法，只给提示不要直接给答案。最后追问一个"dict 底层原理"的面试题。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 185 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day184](../Day184/README.md) ｜ [总目录](../INDEX.md) ｜ [Day186 →](../Day186/README.md)
