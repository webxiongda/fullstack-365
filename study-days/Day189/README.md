# Day 189 · 复盘日：Python 速通（对照 TS）（闭卷 + 模拟面试）

> 第 27 周 · Python 速通（对照 TS） ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-06-27（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 27 周「Python 速通（对照 TS）」，能讲清 5 个主题并说出本周项目证据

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
- `node study-days/day.js 189`：打开今天的 README 和任务
- `node study-days/day.js 189 done`：做完后标记完成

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
我是 8 年前端，正在学「第 189 天：复盘日：Python 速通（对照 TS）（闭卷 + 模拟面试）」，阶段目标：闭卷复盘第 27 周「Python 速通（对照 TS）」，能讲清 5 个主题并说出本周项目证据。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. uv、.venv、pyproject.toml 分别对应前端的什么？
2. 装了包却报 ModuleNotFoundError，最常见原因？
3. .venv 和 node_modules 最大的区别？
4. Python 里哪些值是假？和 JS 最大的不同？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 27 周「Python 速通（对照 TS）」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. uv、虚拟环境与第一个 Python 项目
2. 变量、类型与真假值：和 JS 不一样的坑
3. list / dict / set / tuple 与推导式
4. 函数：默认参数陷阱、*args / **kwargs、作用域
5. 模块、包与 import 机制

#### 闭卷三问（先作答，再看回忆卡）

1. uv、.venv、pyproject.toml 分别对应前端的什么？
2. 装了包却报 ModuleNotFoundError，最常见原因？
3. .venv 和 node_modules 最大的区别？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「Python 进阶语法」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「Python 速通（对照 TS）」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 先作答

刚 git clone 一个 uv 项目（有 pyproject.toml 和 uv.lock），第一条命令应该敲什么？

- A. pip install -r requirements.txt
- B. uv sync
- C. uv init
- D. source .venv/bin/activate

<details><summary>答案与解析</summary>

**正确答案：B**。uv sync 按 uv.lock 创建 .venv 并装好依赖，相当于 pnpm install。uv init 是新建项目；.venv 还不存在，没东西可激活。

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

### 4. 看代码，猜输出

```python
def run(task, *, dry_run=False): ...

下面哪个调用合法？
```

- A. run("a", True)
- B. run("a", dry_run=True)
- C. run(task="a", True)

<details><summary>答案与解析</summary>

**正确答案：B**。* 之后的参数只能按关键字传；位置参数也不能写在关键字参数后面。

</details>

### 5. 看代码，猜输出

```python
# config.py
MAX = 3

# main.py
from config import MAX
import config
config.MAX = 10
print(MAX, config.MAX)
```

- A. 10 10
- B. 3 10
- C. 3 3

<details><summary>答案与解析</summary>

**正确答案：B**。from import 把当时的值绑定到 main 的 MAX 上，后续改 config.MAX 不影响它。和 ESM 的实时绑定不同。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. uv、.venv、pyproject.toml 分别对应前端的什么？</summary>

uv ≈ pnpm + nvm；.venv ≈ node_modules（但带解释器）；pyproject.toml ≈ package.json，uv.lock ≈ pnpm-lock.yaml。

</details>

<details><summary>2. 装了包却报 ModuleNotFoundError，最常见原因？</summary>

用错了解释器（比如系统 python3），没用项目 .venv 里的。用 uv run 执行就不会错。

</details>

<details><summary>3. .venv 和 node_modules 最大的区别？</summary>

Python 按当前解释器的 site-packages 找包，不会逐级向上找；一个环境里每个包只能有一个版本。

</details>

<details><summary>4. Python 里哪些值是假？和 JS 最大的不同？</summary>

0、0.0、""、None、空容器（[]、{}、set()）是假。JS 里空数组和空对象是真。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M27 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 27 周「Python 速通（对照 TS）」，范围是：uv、虚拟环境与第一个 Python 项目；变量、类型与真假值：和 JS 不一样的坑；list / dict / set / tuple 与推导式；函数：默认参数陷阱、*args / **kwargs、作用域；模块、包与 import 机制。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day188](../Day188/README.md) ｜ [总目录](../INDEX.md) ｜ [Day190 →](../Day190/README.md)
