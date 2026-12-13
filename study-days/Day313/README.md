# Day 313 · 薄弱点补强（二）

> 第 45 周 · 投递与面试（一） ｜ 阶段 P6 · 投递与面试
> 日期：2027-10-22（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：补完 LLM / Agent 类的三个薄弱点：RAG 指标 Recall@k 和 MRR 的算法和常见错算、流式 tool_calls 按 index 拼接、MCP 与 Function Calling 的关系，每个都用检验题验收，并排好间隔复习

**为什么值得学**：这三个点在一面里被问到的频率很高，而且很容易"以为自己会"：指标会说名字但算不对，流式工具调用只在非流式下写过，MCP 讲不清和 Function Calling 的分工。答错一个，面试官就会怀疑整个项目是不是自己写的

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Recall@k 和 MRR 的区别？
2. 流式 tool_calls 怎么拼？
3. MCP 和 Function Calling 的关系？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Recall@k | 标准答案块里，被检索结果前 k 个找回来的比例 |
| MRR | 每个问题取"第一个命中块排名的倒数"，再对所有问题求平均；没命中算 0 |
| 增量 delta | 流式输出里每次推过来的一小块内容，tool_calls 的参数也是一块块到的 |
| index | 流式 tool_calls 里区分"这是第几个工具调用"的字段，按它把分块归到对应的调用 |
| 间隔复习 | 补完后第 1、3、7 天再各做一次检验题，防止过几天又忘 |

**结论**：LLM / Agent 类的薄弱点，最好的检验方式是**手算 + 运行对答案**。今天三个点：RAG 指标要会算，尤其是"没命中的问题算 0、不能跳过"；流式 tool_calls 要**按 index 分组拼接 arguments 字符串**，全部到齐后再解析 JSON；MCP 和 Function Calling 是**上下游关系**。每个点补完排进间隔复习，第 1、3、7 天各做一次检验题。

**1. 薄弱点三：RAG 指标（第 312 天排第 3）**

| 指标 | 回答的问题 | 怎么算 | 常见错 |
| --- | --- | --- | --- |
| Recall@k | 前 k 个里找没找全 | 命中的标准块数 ÷ 标准块总数 | 分母写成 k |
| Hit@k（命中率） | 前 k 个里有没有至少一个 | 有就是 1，没有就是 0 | 和 Recall 混为一谈 |
| MRR | 第一个对的排得靠不靠前 | 每个问题 1 ÷ 首个命中的排名，再平均 | 没命中的问题跳过不算 |

手算今天代码里的三个问题："年假怎么结转"标准块 c7 排第 2，Recall@3 = 1、RR = 1/2；"报销发票抬头"有两个标准块 c4、c5，前 3 个里只有 c4，Recall@3 = 0.5，c4 排第 1，RR = 1；"试用期多久"完全没命中，两个都是 0。平均 Recall@3 = 0.50，MRR = (0.5 + 1 + 0) ÷ 3 = 0.50。如果把没命中的问题跳过，会算出 0.75，**指标虚高**，最差的问题反而被藏起来了。

**2. 薄弱点四：流式 tool_calls 拼接**

非流式时，tool_calls 一次给全。流式时，第一块带 index、id 和函数名，后面的块只带 index 和一小段 arguments 字符串；两个工具调用的分块还可能**交替到达**。正确做法：

```
calls = {}
for ch in chunks:
    c = calls.setdefault(ch["index"], {"id": "", "name": "", "arguments": ""})
    c["id"] = ch.get("id") or c["id"]          # id、name 只在第一块出现
    c["name"] = ch.get("name") or c["name"]
    c["arguments"] += ch.get("arguments", "")  # 字符串拼接，流结束后再 json.loads
```

常见错：不分 index 直接把所有 arguments 拼在一起，两个调用的参数串到一起，`json.loads` 报错；或者每来一块就尝试 `json.loads`，前面几块是不完整的 JSON，必然失败。前端类比：像处理 SSE，`data:` 行要按事件边界攒齐再解析，不能每收到一个网络包就 JSON.parse。真实 SDK 的字段名以 openai 3.66.0 为准，结构就是 `choices[0].delta.tool_calls[i].index / id / function.name / function.arguments`。

**3. 薄弱点五：MCP 与 Function Calling 的关系**

|  | Function Calling | MCP |
| --- | --- | --- |
| 谁和谁之间 | 模型 ↔ 应用 | 应用（MCP Client）↔ 工具提供方（MCP Server） |
| 解决什么 | 模型怎么表达"我要调哪个工具、参数是什么" | 工具、资源、提示词怎么用统一协议暴露和发现 |
| 谁执行工具 | 应用自己执行 | 应用把调用转发给 MCP Server 执行 |
| YokeAgent 里 | 模型网关的 tools 参数 | M19：MCP Client 拉取工具列表，转成 tools 交给模型 |

检验题：① 用了 MCP 还需要 Function Calling 吗？（需要，模型还是通过 Function Calling 说要调哪个工具，MCP 只负责工具从哪来、怎么调过去）② 不支持 Function Calling 的模型能用 MCP 工具吗？（可以用 Prompt 让模型输出约定格式再解析，但稳定性差，一般不这么做）

**4. 间隔复习排期**

| 薄弱点 | 补完当天 | 第 1 天 | 第 3 天 | 第 7 天 |
| --- | --- | --- | --- | --- |
| RAG 指标 | 手算 3 题 | 换一组数据再算 | 30 秒口述 | 闭卷写公式和例子 |
| 流式 tool_calls | 跑通今天代码 | 闭卷手写 merge | 口述常见错 | 闭卷手写 merge |
| MCP 关系 | 画对比表 | 30 秒口述 | 被追问 2 层 | 30 秒口述 |

到"复习"页把这三个点做成回忆卡，系统会按间隔提醒你。连续两次检验都对，才从薄弱点清单里划掉。

**今天的代码**：两道检验题合在一个脚本里。第一题算出平均 Recall@3 = 0.50、MRR = 0.50，并演示"跳过没命中的问题"会把 MRR 算成 0.75。第二题把 5 个交替到达的分块按 index 拼成两个调用：`call_a search_kb {'query': '年假结转'}` 和 `call_b get_user {'uid': 42}`；不分 index 直接拼会报 `JSONDecodeError: Expecting ',' delimiter`。先自己在纸上算出结果，再运行对答案。

**面试这样答：**（面试官问：你的 RAG 评测用什么指标）检索层我看 Recall@k 和 MRR：Recall@k 看前 k 个结果里标准答案块找回了多少，MRR 看第一个正确的块排得靠不靠前，没命中的问题按 0 算，不能跳过，否则指标虚高。生成层看忠实度和答案相关性，用 LLM-as-Judge 加人工抽检。先看检索层，Recall 低就不用去调 Prompt 了，问题在检索。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day313_check_quiz.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 313        # 打开这一天
node study-days/day.js 313 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day313_check_quiz.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 12 | `def recall_at()` |
| 16 | `def reciprocal_rank()` |
| 41 | `def merge()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 薄弱点检验题：自己先手算，再运行对答案。错一次就说明这个点还没补好
import json
```

#### 第 2 段 · 原文件第 4～9 行

```python
# ---- 检验题 1：RAG 指标。3 个问题，每个问题的标准答案块 + 检索返回的前 5 个块 ----
CASES = {
    "年假怎么结转": ({"c7"}, ["c3", "c7", "c1", "c9", "c2"]),
    "报销发票抬头": ({"c4", "c5"}, ["c4", "c8", "c6", "c5", "c1"]),
    "试用期多久": ({"c2"}, ["c9", "c3", "c6", "c8", "c1"]),
}
```

#### 第 3 段 · 原文件第 12～13 行

```python
def recall_at(k: int, gold: set[str], got: list[str]) -> float:
    return len(gold & set(got[:k])) / len(gold)  # 标准答案块里被前 k 个找回来的比例
```

#### 第 4 段 · 原文件第 16～20 行

```python
def reciprocal_rank(gold: set[str], got: list[str]) -> float:
    for i, c in enumerate(got, 1):
        if c in gold:
            return 1 / i                         # 第一个命中块排第几，取倒数
    return 0.0                                   # 没命中算 0，不能跳过这个问题
```

#### 第 5 段 · 原文件第 23～29 行

```python
for q, (gold, got) in CASES.items():
    print(f"{q}：Recall@3={recall_at(3, gold, got):.2f} RR={reciprocal_rank(gold, got):.2f}")
n = len(CASES)
print(f"平均 Recall@3={sum(recall_at(3, g, r) for g, r in CASES.values()) / n:.2f}")
print(f"MRR={sum(reciprocal_rank(g, r) for g, r in CASES.values()) / n:.2f}")
hit = [reciprocal_rank(g, r) for g, r in CASES.values() if reciprocal_rank(g, r) > 0]
print(f"常见错答：跳过没命中的问题再平均 = {sum(hit) / len(hit):.2f}（偏高）")
```

#### 第 6 段 · 原文件第 31～38 行

```python
# ---- 检验题 2：流式 tool_calls 的增量拼接。arguments 是分好几块到的，要按 index 拼 ----
CHUNKS = [
    {"index": 0, "id": "call_a", "name": "search_kb", "arguments": ""},
    {"index": 0, "arguments": '{"query": "年'},
    {"index": 1, "id": "call_b", "name": "get_user", "arguments": '{"uid'},
    {"index": 0, "arguments": '假结转"}'},
    {"index": 1, "arguments": '": 42}'},
]
```

#### 第 7 段 · 原文件第 41～48 行

```python
def merge(chunks: list[dict]) -> list[dict]:
    calls: dict[int, dict] = {}
    for ch in chunks:
        c = calls.setdefault(ch["index"], {"id": "", "name": "", "arguments": ""})
        c["id"] = ch.get("id") or c["id"]        # id 和 name 只在第一块出现
        c["name"] = ch.get("name") or c["name"]
        c["arguments"] += ch.get("arguments", "")  # arguments 是字符串，要拼接
    return [calls[i] for i in sorted(calls)]
```

#### 第 8 段 · 原文件第 51～57 行

```python
for c in merge(CHUNKS):
    print(f"{c['id']} {c['name']} {json.loads(c['arguments'])}")
try:
    wrong = "".join(ch.get("arguments", "") for ch in CHUNKS)  # 错误做法：不分 index 直接拼
    json.loads(wrong)
except json.JSONDecodeError as e:
    print(f"常见错答：不按 index 拼接 → JSONDecodeError: {e.msg}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
年假怎么结转：Recall@3=1.00 RR=0.50
报销发票抬头：Recall@3=0.50 RR=1.00
试用期多久：Recall@3=0.00 RR=0.00
平均 Recall@3=0.50
MRR=0.50
常见错答：跳过没命中的问题再平均 = 0.75（偏高）
call_a search_kb {'query': '年假结转'}
call_b get_user {'uid': 42}
常见错答：不按 index 拼接 → JSONDecodeError: Expecting ',' delimiter
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# 3 个问题的 MRR 是？
```

- A. 0.50
- B. 0.75
- C. 0.83

<details><summary>答案与解析</summary>

**正确答案：A**。(1/2 + 1/1 + 0) ÷ 3 = 0.50。没命中的"试用期多久"按 0 计入。

</details>

### 2. 先作答

# "报销发票抬头"的 Recall@3 是？

- A. 0.33
- B. 0.50
- C. 1.00

<details><summary>答案与解析</summary>

**正确答案：B**。标准块有 c4、c5 两个，前 3 个结果（c4、c8、c6）里只有 c4，1/2 = 0.50。

</details>

### 3. 先作答

# 不按 index 拼接 arguments，会发生什么？

- A. 两个调用的参数被合并成一个合法 JSON
- B. json.loads 报 JSONDecodeError
- C. 只保留第一个调用

<details><summary>答案与解析</summary>

**正确答案：B**。交替到达的分块被串在一起，变成 {"query": "年{"uid假结转"}": 42} 这样的乱码，解析失败。

</details>

### 4. 先作答

用了 MCP 之后，还需要 Function Calling 吗？

- A. 不需要，MCP 替代了它
- B. 需要，模型仍通过 Function Calling 表达要调哪个工具，MCP 负责工具的发现和调用转发
- C. 只有本地 stdio 模式需要

<details><summary>答案与解析</summary>

**正确答案：B**。两者是上下游：MCP 解决工具从哪来，Function Calling 解决模型怎么说要用哪个。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Recall@k 和 MRR 的区别？</summary>

Recall@k 看前 k 个里标准答案块找回了多少；MRR 看第一个正确块排名的倒数再平均，没命中算 0、不能跳过。

</details>

<details><summary>2. 流式 tool_calls 怎么拼？</summary>

按 index 分组，id 和 name 取第一块，arguments 字符串依次拼接，流结束后再 json.loads。

</details>

<details><summary>3. MCP 和 Function Calling 的关系？</summary>

Function Calling 是模型和应用之间的约定，MCP 是应用和工具提供方之间的协议；MCP Client 拿到工具列表转成 tools 交给模型。

</details>

## 动手任务

① 闭卷：先在纸上手算今天代码里 3 个问题的 Recall@3 和 MRR，再运行对答案；② 闭卷手写 `merge` 函数，再把 `CHUNKS` 改成 3 个工具调用交替到达，确认还能正确拼接；③ 把三个薄弱点做成回忆卡放进"复习"页，并按今天的表排好第 1、3、7 天的复习。交付：手算照片 + 改过的代码和输出 + 复习排期截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚补完三个薄弱点：RAG 指标（Recall@k、MRR）、流式 tool_calls 拼接、MCP 与 Function Calling 的关系。请你出一套检验题：每个点 2 道，形式包括"给数据让我手算""给一段代码让我找 bug""30 秒口述"。一次只给一道，等我回答后再判对错并简短说明，不要提前给答案。全部做完后告诉我哪个点还没补好，建议我第 3 天复习时重点看什么。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 313 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day312](../Day312/README.md) ｜ [总目录](../INDEX.md) ｜ [Day314 →](../Day314/README.md)
