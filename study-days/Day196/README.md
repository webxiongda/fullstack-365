# Day 196 · 复盘日：Python 进阶语法（闭卷 + 模拟面试）

> 第 28 周 · Python 进阶语法 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-04（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 28 周「Python 进阶语法」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. 类属性和实例属性的区别？
2. dataclass 自动生成了什么？常用参数？
3. classmethod 和 staticmethod 的区别？
4. __repr__ 和 __str__ 的区别？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 28 周「Python 进阶语法」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. 类、继承与 dataclass
2. 魔术方法与鸭子类型
3. 迭代器与生成器 yield
4. 闭包与装饰器
5. 上下文管理器 with 与异常体系

#### 闭卷三问（先作答，再看回忆卡）

1. 类属性和实例属性的区别？
2. dataclass 自动生成了什么？常用参数？
3. classmethod 和 staticmethod 的区别？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「类型系统与工程化」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「Python 进阶语法」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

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
it = iter([1, 2, 3])
print(1 in it, list(it))
```

- A. True [1, 2, 3]
- B. True [2, 3]
- C. False []

<details><summary>答案与解析</summary>

**正确答案：B**。in 会从迭代器里一个个取，找到 1 就停，1 已经被消耗掉了。

</details>

### 4. 先作答

接上题，print(hi.__name__) 输出？

- A. hi
- B. w
- C. deco

<details><summary>答案与解析</summary>

**正确答案：B**。没用 functools.wraps，被装饰后的函数就是内部的 w。

</details>

### 5. 看代码，猜输出

```python
def f():
    try:
        return "try"
    finally:
        print("finally")

print(f())
```

- A. 只输出 try
- B. 先 finally 后 try（两行）
- C. 先 try 后 finally（两行）

<details><summary>答案与解析</summary>

**正确答案：B**。return 之前会先执行 finally，所以先打印 finally，再打印返回值。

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

<details><summary>4. __repr__ 和 __str__ 的区别？</summary>

repr 给开发者看、要求无歧义，容器和调试器用它；str 给用户看，print 用它，没写 str 时退回 repr。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M28 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 28 周「Python 进阶语法」，范围是：类、继承与 dataclass；魔术方法与鸭子类型；迭代器与生成器 yield；闭包与装饰器；上下文管理器 with 与异常体系。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day195](../Day195/README.md) ｜ [总目录](../INDEX.md) ｜ [Day197 →](../Day197/README.md)
