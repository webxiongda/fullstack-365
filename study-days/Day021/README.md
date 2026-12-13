# Day 021 · 复盘日：类型系统与工程化（闭卷 + 模拟面试）

> 第 3 周 · 类型系统与工程化 ｜ 阶段 P1 · Python 后端基本盘
> 日期：2027-01-03（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 3 周（类型系统与工程化）：先测再看，能用 30 秒讲清注解、Protocol、Pydantic、pytest、ruff 各自解决什么问题

**为什么值得学**：这一周的内容是面试里"你们项目怎么保证代码质量"的标准答案素材；复盘日不学新内容，用自测和模拟面试检验能不能讲出来

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 用一句话讲清"类型注解 vs Pydantic"
2. "你们项目怎么保证代码质量"的回答框架？
3. 本周最容易错的 3 个点？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（约 2 小时）**，**不要先翻笔记**，按顺序做：

1. **10 分钟**：白纸闭卷写出本周知识点：注解写法、收窄、mypy strict、泛型语法、Protocol vs ABC、TypedDict、Pydantic 三层校验、lax / strict、fixture、parametrize、mock 打在哪、ruff 规则码、pre-commit。
2. **15 分钟**：做下面的周测，再到"复习"页把本周卡片过一遍。
3. **15 分钟**：对照第 15～19 天的内容，找出白纸上漏掉的和测验错的。
4. **30 分钟**：到"面试"页做一轮 **Python 后端**模拟面试，开场就说"请重点问类型注解、Pydantic 和测试"，结束后看评分，把薄弱点加入复习卡。
5. **10 分钟**：检查 M3 的验收标准是否都勾上了，把错题记进错题本，规划下周（asyncio）。

#### 本周知识地图（白纸回忆时对照）

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 15 | 注解运行时不检查，存在 __annotations__；mypy --strict；X \| None 先收窄 | 以为写了注解运行时会拦；mypy 默认跳过没注解的函数 |
| 16 | def f[T]、class Box[T]；Protocol 结构化 vs ABC 名义；TypedDict 运行时是 dict | 没加 @runtime_checkable 就 isinstance；list[int] 传给 list[float] |
| 17 | Pydantic 三层校验；lax 默认转换；extra 默认 ignore；loc + type | 测试比对 msg 文案；把 v1 的 .dict() 用在 v2 |
| 18 | fixture 注入和 yield 清理；parametrize 笛卡尔积；Mock 的 return_value / side_effect | patch 打在定义处而不是使用处 |
| 19 | ruff check / format 分工；safe / unsafe fix；pre-commit + CI 两道关 | 以为有 pre-commit 就不用 CI |
| 20 | M3：AgentConfig 校验、frozen、参数化测试、JSON Schema | 错误断言写死英文提示 |

#### 本周的主线：数据从外面进来要过几道关

| 阶段 | 工具 | 发现什么问题 |
| --- | --- | --- |
| 写代码时 | Pylance（pyright） | 类型不匹配、None 没处理 |
| 提交前 | pre-commit + ruff | 未用的 import、可变默认参数、格式 |
| CI | ruff + mypy --strict + pytest | 所有静态问题和逻辑回归 |
| 运行时边界 | Pydantic | 外部输入（请求、配置、LLM 输出）的脏数据 |

面试被问"你怎么保证代码质量"时，按这张表从左到右讲，比罗列工具名有说服力得多。

#### 怎么判断自己真的掌握了

- 白纸写出的知识点覆盖上表 80% 以上。
- 周测 6 题对 5 题以上，错的题能说清**为什么错**。
- 能不看笔记讲清：①Python 注解和 TS 类型的本质区别 ②Pydantic 和 zod 的行为差异 ③怎么测依赖大模型的代码。

#### 模拟面试建议

去"面试"页选 **Python 后端**。本周重点练"**工具 → 解决的问题 → 我在项目里怎么用**"的三段式回答，每个回答都带一个 YokeAgent 里的例子（比如 M3 的配置校验）。答不出的题记成"知识点：正确答案"，会自动变成复习卡。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
def f(x: int) -> int:
    return x + 1

print(f(True))
```

- A. 2
- B. TypeError
- C. True1

<details><summary>答案与解析</summary>

**正确答案：A**。注解运行时不检查；bool 是 int 的子类，True + 1 == 2。mypy 也不会报错，因为 bool 本来就是 int 的子类型。

</details>

### 2. 先作答

Protocol 和 ABC，哪个不需要继承就能被当成实现？

- A. Protocol
- B. ABC
- C. 都需要继承

<details><summary>答案与解析</summary>

**正确答案：A**。Protocol 是结构化类型，签名对上就算实现；ABC 必须继承。

</details>

### 3. 看代码，猜输出

```python
class M(BaseModel):
    n: int

print(M(n=3.0).n)
```

- A. 3.0
- B. 3
- C. ValidationError

<details><summary>答案与解析</summary>

**正确答案：B**。lax 模式下 3.0 能无损转成 int 3；3.5 才会报 int_from_float 之类的错误。

</details>

### 4. 先作答

Pydantic 默认遇到模型里没定义的字段会怎样？

- A. 报 extra_forbidden
- B. 静默忽略
- C. 加到模型上

<details><summary>答案与解析</summary>

**正确答案：B**。默认 extra="ignore"，要报错需显式设置 extra="forbid"。

</details>

### 5. 看代码，猜输出

```python
# service.py: from llm import chat
测试要 mock chat，应该 patch：
```

- A. "llm.chat"
- B. "service.chat"
- C. "chat"

<details><summary>答案与解析</summary>

**正确答案：B**。patch 打在使用方的命名空间。

</details>

### 6. 先作答

ruff check --fix 和 ruff format，哪个会删掉未使用的 import？

- A. ruff format
- B. ruff check --fix（F401）
- C. 都不会

<details><summary>答案与解析</summary>

**正确答案：B**。format 只管排版，删 import 是 lint 规则 F401 的自动修复。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 用一句话讲清"类型注解 vs Pydantic"</summary>

注解给检查器和编辑器看，运行时不检查；Pydantic 读注解在运行时校验外部数据，用在系统边界。

</details>

<details><summary>2. "你们项目怎么保证代码质量"的回答框架？</summary>

编辑器 Pylance 实时提示 → pre-commit 跑 ruff → CI 跑 ruff + mypy --strict + pytest → 运行时边界用 Pydantic 校验。

</details>

<details><summary>3. 本周最容易错的 3 个点？</summary>

mypy 默认跳过无注解函数、Pydantic 默认 lax 且忽略多余字段、mock 要 patch 使用处。（写出你自己的版本）

</details>

## 动手任务

在仓库里写 `notes/week03-review.md`：① 本周掌握了什么（按知识地图逐行打勾）；② 周测错了哪些、为什么；③ 用"编辑器 → 提交前 → CI → 运行时"四层写一段 200 字的"我怎么保证代码质量"；④ M3 验收标准完成情况；⑤ 下周目标。push 到 GitHub。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一名大厂 Python 后端面试官，我是有 7 年前端经验、正在转 AI Agent 开发的候选人。请围绕"类型注解与 mypy、Protocol、Pydantic v2、pytest 与 mock、ruff 与 pre-commit"对我进行模拟面试：一次只问一个问题，根据我的回答追问一层（例如"那 Pydantic 的 lax 模式会带来什么风险"），共 8 题。不要提前给答案，最后按"准确性、深度、表达结构"三项打分，并指出我最该补的 2 个点。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day020](../Day020/README.md) ｜ [总目录](../INDEX.md) ｜ [Day022 →](../Day022/README.md)
