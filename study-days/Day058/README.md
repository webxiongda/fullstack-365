# Day 058 · 采样参数与幻觉

> 第 9 周 · LLM 基础原理 ｜ 阶段 P2 · LLM 应用 × AI 全栈成型
> 日期：2027-02-09（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清 temperature、top_p、top_k 怎么改变下一个 token 的选择，知道不同任务该怎么设，以及幻觉从哪来、怎么压

**为什么值得学**：参数设错会让抽取任务输出不稳定、创作任务千篇一律；"怎么减少幻觉"几乎是 AI 应用岗必问题，YokeAgent 的工具调用和 RAG 都要靠它稳住

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. temperature、top_p、top_k 分别做什么？
2. 工具调用和 JSON 抽取的 temperature 怎么设？
3. 怎么减少幻觉？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| logits | 模型给词表里每个 token 打的原始分数，还不是概率 |
| softmax | 把一组分数变成加起来等于 1 的概率 |
| temperature | 温度：先把分数除以它再 softmax，越低越保守，越高越发散 |
| top_k | 只在概率最高的 k 个 token 里选 |
| top_p（核采样） | 从高到低累加概率，累计到 p 就停，只在这一小撮里选 |
| 贪心解码 | 每一步都直接选概率最大的那个 |
| 幻觉 | 模型一本正经地编出不存在的事实、接口、引用 |

**结论**：采样参数不改变模型"知道什么"，只改变"从候选里怎么挑"。**要稳定就调低温度，要多样就调高**；幻觉的根源是模型只学会了"什么话听起来像对的"，压幻觉主要靠**给它真实资料、让它能说不知道、再在程序里校验**，而不是只靠调参数。

**1. 三个参数各管什么（对照今天代码的输出）**

| 参数 | 做法 | 代码里的效果 |
| --- | --- | --- |
| temperature | logits ÷ T 再 softmax | T=0.2 时"平台"占 0.98，T=2.0 时降到 0.40，连"香蕉"都有 0.03 |
| top_k | 只留前 k 个，重新归一化 | k=2 只剩平台和框架 |
| top_p | 累计概率到 p 就截断 | p=0.9 留下 3 个，长尾的"项目""香蕉"被砍掉 |

- 代码最后用 100 个固定点数代替随机数做采样，可以看到 T=0.2 时 100 次里 98 次选"平台"，T=2.0 时 3 次选到了"香蕉"。**高温度下胡说八道的概率是真实存在的。**
- OpenAI 接口有 temperature 和 top_p，没有 top_k；很多开源模型和国内厂商都支持 top_k。官方建议**两个参数只调一个**。
- temperature=0 近似贪心，但**不保证每次完全一样**：GPU 浮点运算顺序、批处理、MoE 路由都会带来微小差异。`seed` 参数也只是"尽量"可复现。需要确定性的地方（测试）用假模型，就像这门课一样。
- 部分推理模型不支持调 temperature，以厂商文档为准。

**2. 其他常见参数**

- `max_tokens`（新接口叫 `max_completion_tokens`）：输出上限，兼顾成本和防止跑飞。
- `stop`：遇到指定字符串就停。
- `frequency_penalty` / `presence_penalty`：惩罚已经出现过的 token，减少车轱辘话。

**3. 不同任务怎么设**

| 任务 | 建议 | 原因 |
| --- | --- | --- |
| 分类、抽取、工具调用、生成 JSON | temperature 0～0.2 | 答案只有一个对的，越稳越好 |
| 客服问答、RAG 回答 | 0.2～0.5 | 要忠于资料，措辞略自然 |
| 写文案、头脑风暴 | 0.7～1.0 | 需要多样性 |

**4. 幻觉从哪来**

- 训练目标是"预测最像的下一个词"，不是"说真话"，没见过的事实也会编得很流畅。
- 知识有截止日期，私有数据（公司文档、你的数据库）它根本没见过。
- 问题本身带错误前提（"YokeAgent 的 v5 版本有哪些功能"），模型倾向于顺着你说。
- 上下文太长、关键信息埋在中间，或者高温度采样选中了长尾 token。

**5. 怎么压（按效果排序）**

1. **给资料**：RAG 检索真实文档、用工具查数据库，让模型"开卷考试"。
2. **允许说不知道**：prompt 写明"资料里没有就回答不知道"，并要求附上引用来源。
3. **程序校验**：结构化输出用 Schema 校验，工具名和参数在代码里白名单检查，引用的片段 id 必须真实存在。
4. **降低温度**、缩短上下文、把关键约束放在开头和结尾。
5. **评测**：建测试集统计幻觉率，每次改 prompt 都回归（第 14 周）。

**在 YokeAgent 里**：Agent 决定调哪个工具时用低温度；工具名不在注册表里、参数不合法都在代码里拦下来，这就是"幻觉工具"的防线（第 17 周会专门讲）。

**面试这样答：**模型每一步输出的是下一个 token 的概率分布，temperature 先缩放 logits，越低分布越尖越稳定；top_p 按累计概率截掉长尾，top_k 只保留前 k 个，一般只调一个。抽取、工具调用、JSON 输出我用 0 到 0.2，创作类用 0.7 以上；temperature 为 0 也不保证完全确定，测试里用假模型。幻觉的根源是模型只学到"像对的"，我主要靠 RAG 和工具提供真实资料、允许回答不知道并附引用、用 Schema 和白名单在程序里校验，最后用评测集量化幻觉率。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day58_sampling.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 58        # 打开这一天
node study-days/day.js 58 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day58_sampling.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `def softmax()` |
| 17 | `def top_k()` |
| 23 | `def top_p()` |
| 34 | `def show()` |
| 45 | `def sample()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 采样参数：temperature / top_k / top_p 是怎么改变"下一个 token"的
import math
```

#### 第 2 段 · 原文件第 4～5 行

```python
# 模型对"YokeAgent 是一个___"的下一个词打出的原始分数（logits），数字是虚构的
LOGITS = {"平台": 4.0, "框架": 3.2, "工具": 2.5, "项目": 1.5, "香蕉": -1.0}
```

#### 第 3 段 · 原文件第 8～14 行

```python
def softmax(logits: dict[str, float], temperature: float) -> dict[str, float]:
    # 先除以温度再做 softmax：温度低 → 差距放大，温度高 → 差距缩小
    scaled = {k: v / temperature for k, v in logits.items()}
    m = max(scaled.values())  # 减去最大值，防止 exp 溢出
    exps = {k: math.exp(v - m) for k, v in scaled.items()}
    total = sum(exps.values())
    return {k: v / total for k, v in exps.items()}
```

#### 第 4 段 · 原文件第 17～20 行

```python
def top_k(probs: dict[str, float], k: int) -> dict[str, float]:
    kept = dict(sorted(probs.items(), key=lambda kv: -kv[1])[:k])
    s = sum(kept.values())
    return {t: p / s for t, p in kept.items()}  # 留下的重新归一化
```

#### 第 5 段 · 原文件第 23～31 行

```python
def top_p(probs: dict[str, float], p: float) -> dict[str, float]:
    kept, acc = {}, 0.0
    for tok, pr in sorted(probs.items(), key=lambda kv: -kv[1]):
        kept[tok] = pr
        acc += pr
        if acc >= p:  # 累计概率够 p 就停，后面的长尾全部丢掉
            break
    s = sum(kept.values())
    return {t: v / s for t, v in kept.items()}
```

#### 第 6 段 · 原文件第 34～35 行

```python
def show(name: str, probs: dict[str, float]) -> None:
    print(f"{name:<16}", "  ".join(f"{t}={p:.2f}" for t, p in probs.items()))
```

#### 第 7 段 · 原文件第 38～42 行

```python
for t in (0.2, 1.0, 2.0):
    show(f"temperature={t}", softmax(LOGITS, t))
base = softmax(LOGITS, 1.0)
show("top_k=2", top_k(base, 2))
show("top_p=0.9", top_p(base, 0.9))
```

#### 第 8 段 · 原文件第 45～52 行

```python
def sample(probs: dict[str, float], u: float) -> str:
    # 按累计概率区间取词；u 是 0～1 之间的"骰子点数"
    acc = 0.0
    for tok, pr in probs.items():
        acc += pr
        if u < acc:
            return tok
    return tok
```

#### 第 9 段 · 原文件第 55～59 行

```python
# 用 100 个均匀分布的固定点数代替随机数，输出可复现：看每个词大约被选中几次
for t in (0.2, 1.0, 2.0):
    probs = softmax(LOGITS, t)
    picks = [sample(probs, (i + 0.5) / 100) for i in range(100)]
    print(f"T={t} 100 次采样:", {tok: picks.count(tok) for tok in LOGITS if picks.count(tok)})
```

#### 第 10 段 · 原文件第 61～62 行

```python
# temperature=0 时各家 API 都退化成贪心：永远取概率最大的那个
print("贪心解码:", max(LOGITS, key=LOGITS.__getitem__))
```

### 参考输出（你的程序最后应该打印出这些）

```text
temperature=0.2  平台=0.98  框架=0.02  工具=0.00  项目=0.00  香蕉=0.00
temperature=1.0  平台=0.57  框架=0.26  工具=0.13  项目=0.05  香蕉=0.00
temperature=2.0  平台=0.40  框架=0.27  工具=0.19  项目=0.11  香蕉=0.03
top_k=2          平台=0.69  框架=0.31
top_p=0.9        平台=0.60  框架=0.27  工具=0.13
T=0.2 100 次采样: {'平台': 98, '框架': 2}
T=1.0 100 次采样: {'平台': 57, '框架': 25, '工具': 13, '项目': 5}
T=2.0 100 次采样: {'平台': 40, '框架': 27, '工具': 18, '项目': 12, '香蕉': 3}
贪心解码: 平台
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码，LOGITS 里"平台"分数最高
show("temperature=0.2", softmax(LOGITS, 0.2))   # 平台的概率约是？
```

- A. 0.57
- B. 0.98
- C. 1.00

<details><summary>答案与解析</summary>

**正确答案：B**。温度 0.2 相当于把分差放大 5 倍，"平台"几乎拿走全部概率（0.98），但不是 1。

</details>

### 2. 先作答

show("top_p=0.9", top_p(base, 0.9))   # 留下几个候选？

- A. 2 个
- B. 3 个
- C. 5 个

<details><summary>答案与解析</summary>

**正确答案：B**。按 0.57、0.26、0.13 累加，到第 3 个时累计超过 0.9 就停，留下平台、框架、工具。

</details>

### 3. 先作答

temperature=0 时，同一个请求发两次，输出一定完全一样吗？

- A. 一定一样
- B. 不保证，浮点运算和批处理会带来细微差异
- C. 一定不一样

<details><summary>答案与解析</summary>

**正确答案：B**。temperature=0 近似贪心但不是严格确定；需要稳定可复现的测试要用假模型。

</details>

### 4. 先作答

内部知识库问答经常编出不存在的制度条款，最有效的第一步是？

- A. 把 temperature 调到 2
- B. 检索真实文档放进上下文，要求附引用，资料里没有就说不知道
- C. 换一个参数更多的模型

<details><summary>答案与解析</summary>

**正确答案：B**。私有知识模型根本没见过，调参数解决不了，要"开卷"并允许说不知道。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. temperature、top_p、top_k 分别做什么？</summary>

temperature 缩放 logits 控制分布尖锐程度；top_p 按累计概率截掉长尾；top_k 只留前 k 个候选。一般只调一个。

</details>

<details><summary>2. 工具调用和 JSON 抽取的 temperature 怎么设？</summary>

0～0.2，答案唯一要求稳定；创作类才用 0.7 以上。

</details>

<details><summary>3. 怎么减少幻觉？</summary>

RAG / 工具提供真实资料；prompt 允许说不知道并要求引用；Schema 和白名单在程序里校验；低温度；用评测集量化。

</details>

## 动手任务

运行今天的代码后：① 给 `LOGITS` 加一个新词"系统"=3.9，观察 T=0.2 时"平台"的概率变成多少，解释为什么两个高分词会"分票"；② 实现 `top_k_then_p(probs, k, p)`（先 top_k 再 top_p，很多开源推理框架就是这个顺序）；③ 写一张表：YokeAgent 里"选工具""总结运行结果""起 Agent 名字"三个场景分别用什么 temperature，各一句理由。交付：代码 + 表格。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
今天学了采样参数和幻觉，我写了 softmax、top_k、top_p 的实现（粘贴代码）。请你扮演 AI 应用面试官：先给我 3 个业务场景让我选 temperature 并说理由，再追问"temperature=0 为什么不一定确定"和"怎么系统性地降低幻觉"。每次只问一个问题，我答完你点评缺了什么，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 58 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day057](../Day057/README.md) ｜ [总目录](../INDEX.md) ｜ [Day059 →](../Day059/README.md)
