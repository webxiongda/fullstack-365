# Day 203 · 复盘日：类型系统与工程化（闭卷 + 模拟面试）

> 第 29 周 · 类型系统与工程化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-11（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 29 周「类型系统与工程化」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：none，预计 2 小时。

### 开始前 1 分钟
- 准备一张纸/笔记，今天以闭卷、写作或项目任务为主
- 在仓库根目录运行命令
- 遇到不会的先写 3 行自己的理解，再问 AI

### 手把手步骤
1. 15 分钟：合上资料，在白纸写出本周 5 个主题和它们的关系。
2. 20 分钟：做 5 道闭卷题，不查资料；不确定的标记出来。
3. 20 分钟：翻本周课程对照，找出白纸漏掉的知识点。
4. 45 分钟：去“面试”页做一轮模拟面试，一次只答一题。
5. 20 分钟：错题写进 mistakes.md，300 字周复盘。

### 复制即用命令
- `node study-days/day.js 203`：打开今天的 README 和任务
- `node study-days/day.js 203 done`：做完后标记完成

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `不知道从哪开始` | 先做完成标准里的第一条，再回来做第二条 |
| `写不出来` | 先写 3 行伪代码或画一张图，再补细节 |
| `学完记不住` | 合上资料，用自己的话讲 1 分钟；讲不出的地方就是没学会 |

### 完成标准（今天算学会的证据）
- [ ] 白纸能画出本周知识地图
- [ ] 5 道闭卷题完成，错题已记录
- [ ] 模拟面试完成 1 轮
- [ ] 300 字复盘写完
- [ ] 下周先补的 2 件事已写

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 203 天：复盘日：类型系统与工程化（闭卷 + 模拟面试）」，阶段目标：闭卷复盘第 29 周「类型系统与工程化」，能讲清 5 个主题并说出本周项目证据。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. Python 类型注解运行时会检查吗？
2. str | None 的值怎么安全使用？
3. mypy 默认会检查没写注解的函数吗？
4. Protocol 和 ABC 的区别？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 29 周「类型系统与工程化」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. Type Hints 与 mypy / pyright
2. 泛型、Protocol 与 TypedDict
3. Pydantic v2：校验与序列化
4. pytest：fixture、参数化与 mock
5. ruff、pre-commit 与项目规范

#### 闭卷三问（先作答，再看回忆卡）

1. Python 类型注解运行时会检查吗？
2. str | None 的值怎么安全使用？
3. mypy 默认会检查没写注解的函数吗？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「并发与 asyncio」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「类型系统与工程化」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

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
class M(BaseModel):
    n: int
    tags: list[str] = []

a = M(n=1); b = M(n=2)
a.tags.append("x")
print(b.tags)
```

- A. ['x']
- B. []
- C. AttributeError

<details><summary>答案与解析</summary>

**正确答案：B**。Pydantic 会为每个实例复制默认值，不会共享，和函数默认参数陷阱不同。

</details>

### 4. 看代码，猜输出

```python
@pytest.mark.parametrize("a", [1, 2])
@pytest.mark.parametrize("b", ["x", "y", "z"])
def test_x(a, b): pass

# 一共生成几个用例？
```

- A. 2
- B. 5
- C. 6

<details><summary>答案与解析</summary>

**正确答案：C**。叠加的 parametrize 是笛卡尔积，2 × 3 = 6，实际运行结果 6 passed。

</details>

### 5. 先作答

ruff check 和 ruff format 的分工是？

- A. 完全一样
- B. check 找可疑写法（对照 ESLint），format 只管排版（对照 Prettier）
- C. format 会删除未使用的 import

<details><summary>答案与解析</summary>

**正确答案：B**。删 import 是 check --fix 做的（F401），format 只改空格、引号、换行。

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

<details><summary>4. Protocol 和 ABC 的区别？</summary>

Protocol 是结构化类型，签名对上就算实现，不用继承，静态检查；ABC 是名义类型，必须继承，运行时强制实现抽象方法。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M29 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 29 周「类型系统与工程化」，范围是：Type Hints 与 mypy / pyright；泛型、Protocol 与 TypedDict；Pydantic v2：校验与序列化；pytest：fixture、参数化与 mock；ruff、pre-commit 与项目规范。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day202](../Day202/README.md) ｜ [总目录](../INDEX.md) ｜ [Day204 →](../Day204/README.md)
