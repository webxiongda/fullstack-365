# Day 007 · 复盘日：Python 速通（对照 TS）（闭卷 + 模拟面试）

> 第 1 周 · Python 速通（对照 TS） ｜ 阶段 P1 · Python 后端基本盘
> 日期：2026-12-20（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 1 周：不看资料写出 uv、类型、容器、函数、import 的要点，做完周测和一轮 Python 后端模拟面试

**为什么值得学**：第 1 周是后面所有 Python 内容的地基；自己从脑子里"取"一遍比重读笔记记得牢，模拟面试检验能不能用嘴讲出来

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 用 30 秒讲清 Python 和 JS 真假值的区别
2. 本周最容易错的 3 个点？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（约 2 小时）**，不学新内容。顺序很重要，**先考再看，不要先翻笔记**：

1. **10 分钟**：白纸闭卷，写出本周所有知识点（uv 命令、真假值、四种容器、参数形态、import 机制……），能写多少写多少。
2. **15 分钟**：做下面的周测，再到"复习"页把本周的回忆卡过一遍。
3. **15 分钟**：对照第 1～5 天的讲解和下面的知识地图，用红笔补上白纸上漏掉的、写错的。
4. **30 分钟**：到"面试"页做一轮 **Python 后端**模拟面试，结束后看评分，把答不上来的点加进复习卡。
5. **10 分钟**：把错题记进错题本，写周复盘，规划下周（下周是类、生成器、装饰器、with）。

#### 本周知识地图（白纸回忆时按这张表对照）

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 1 | uv ≈ pnpm + nvm；.venv ≈ node_modules（带解释器）；pyproject.toml ≈ package.json；uv.lock 要提交 | 直接用系统 python3 运行导致 ModuleNotFoundError；把 .venv 提交进 Git |
| 2 | 动态强类型；0 / "" / None / 空容器是假；/ 返回 float，// 向下取整；判断 None 用 is | 以为 [] 是真；用 `x or 默认值` 把 0 也替换掉；-7 // 2 答成 -3 |
| 3 | list / dict / set / tuple 的可变性、有序性、查找复杂度；推导式；dict 是哈希表且保持插入顺序 | b = a 以为复制；切片是浅拷贝；`[[0] * 3] * 3` |
| 4 | 默认值只算一次；*args 是 tuple、**kwargs 是 dict；/ 和 * 的含义；LEGB | 可变默认参数；函数里 `total += 1` 报 UnboundLocalError |
| 5 | import 执行一次并缓存到 sys.modules；包内相对导入要用 python -m；from import 不是实时绑定 | 直接运行包内文件；循环导入；文件名和标准库重名 |
| 6 | YokeAgent 骨架：src 布局、分层依赖方向、project.scripts 入口、ruff + pytest | 只在本机跑过，没有重新 clone 自查 |

#### 怎么判断自己真的掌握了

- 白纸写出的知识点覆盖上表 80% 以上。
- 周测 6 题对 5 题以上，错的题能说清**为什么错**，而不只是记住选项。
- 能不翻笔记、30 秒讲清这三题：**"可变默认参数为什么有坑"**、**"Python 真假值和 JS 有什么不同"**、**"import 的执行和缓存机制"**。
- 能对照前端说清 uv 的 5 个常用命令：`uv init`、`uv add`、`uv sync`、`uv run`、`uvx`。

#### 模拟面试建议

去"面试"页选 **Python 后端**。本周内容偏语言基础，面试官大概率从"Python 和你熟悉的 JS 有什么区别"切入，然后追问默认参数、可变与不可变、dict 原理。练习重点是**表达结构**：先给一句结论，再举一个代码例子，最后说一个坑或在 YokeAgent 里的用法。答不上来的题，在面试页的手动记录里写成"知识点：正确答案"，会自动变成复习卡。

如果还有时间，再选一轮 **项目深挖**，让面试官问 M1 的目录分层和依赖管理，提前练"为什么这样设计"的说法。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 先作答

CI 里安装依赖，要求"锁文件和 pyproject.toml 不一致就直接失败"，用哪条命令？

- A. uv add
- B. uv sync --locked
- C. uv lock --upgrade
- D. pip install .

<details><summary>答案与解析</summary>

**正确答案：B**。--locked 要求 uv.lock 是最新的，否则报错，相当于 pnpm install --frozen-lockfile。

</details>

### 2. 先作答

print(-7 // 2, -7 % 3)

- A. -3 -1
- B. -4 2
- C. -4 -1

<details><summary>答案与解析</summary>

**正确答案：B**。// 向下取整得 -4；余数符号跟除数走，-7 = 3 × (-3) + 2。

</details>

### 3. 先作答

print([] == False, not [])

- A. True True
- B. False True
- C. False False

<details><summary>答案与解析</summary>

**正确答案：B**。[] 在 if 里是假，但它不等于 False（类型不同，不做转换）；not [] 是 True。

</details>

### 4. 看代码，猜输出

```python
t = (1, [2])
t[1].append(3)
print(t)
```

- A. TypeError
- B. (1, [2, 3])
- C. (1, [2])

<details><summary>答案与解析</summary>

**正确答案：B**。tuple 不能换掉里面的引用，但引用指向的 list 自己可以改。

</details>

### 5. 看代码，猜输出

```python
def f(x, items=[]):
    items.append(x)
    return items

print(f(1) is f(2), f(3))
```

- A. False [3]
- B. True [1, 2, 3]
- C. False [1, 2, 3]

<details><summary>答案与解析</summary>

**正确答案：B**。三次调用共用同一个默认列表，f(1) 和 f(2) 返回的是同一个对象。

</details>

### 6. 先作答

a.py 里 import b，b.py 里 from a import A，运行 import a 时报 "cannot import name 'A' from partially initialized module 'a'"。最根本的修法是？

- A. 把 import 写两遍
- B. 调整依赖方向或抽出公共模块，消除循环
- C. 把文件改名

<details><summary>答案与解析</summary>

**正确答案：B**。这是循环导入。延迟导入能临时绕过，根本解法是让依赖单向。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 用 30 秒讲清 Python 和 JS 真假值的区别</summary>

0、""、None、空容器都是假；JS 里空数组、空对象是真。判断"没有值"用 is None，别用 not x。

</details>

<details><summary>2. 本周最容易错的 3 个点？</summary>

可变默认参数、浅拷贝 / 赋值不复制、// 向下取整。（写出你自己的版本）

</details>

## 动手任务

在 YokeAgent 仓库新建 `docs/review/week01.md` 写周复盘：① 本周掌握了什么（对照知识地图打勾）；② 周测错了哪些、为什么错；③ 模拟面试里答得最差的一题，重写成 30 秒标准回答；④ 下周目标。commit 并 push。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位武汉 AI 创业公司的 Python 后端面试官，候选人是 7 年前端、刚学一周 Python。请围绕这些主题面试我：uv 与虚拟环境、Python 和 JS 的类型差异、list / dict / tuple 的区别与 dict 原理、可变默认参数、*args / **kwargs、import 机制与循环导入。一次只问一个问题，根据我的回答追问一层原理或实际场景；我答不上来时给一个提示，不要直接给答案。问完 6 题后，按"准确性、深度、表达结构"三项打分，并列出我最该补的 3 个点。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day006](../Day006/README.md) ｜ [总目录](../INDEX.md) ｜ [Day008 →](../Day008/README.md)
