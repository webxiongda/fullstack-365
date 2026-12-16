# Day 145 · 引用来源与答案溯源

> 第 21 周 · RAG 工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-14（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能让模型按编号引用来源，并用程序校验引用（无引用、越界、数字不符），检索不到时明确回答"不知道"

**为什么值得学**：企业用户不信没出处的答案；带引用、可点开原文核对是知识库产品的基本要求，也是 M21 的验收标准

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 怎么让 RAG 的答案带可靠的引用？
2. RAG 的"不知道"在哪几个地方做？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 引用 citation | 答案里每个结论后面标 [1] [2]，对应给模型的第几个片段 |
| 溯源 grounding | 答案里的信息都能在给定资料里找到依据 |
| 拒答 | 资料不够时回答"不知道"，而不是凭模型自己的知识编 |
| 引用校验 | 程序检查模型给的引用是否存在、是否真的支持这句话 |
| 来源卡片 | 前端在答案下面展示的"文件名 + 页码 + 原文片段"，可点击跳转 |

**结论**：引用分三步：**给片段编号** → **要求模型按编号引用** → **程序校验引用后再返回**。模型说的不能直接信，引用越界、引用了但内容对不上，都要在服务端拦下来。检索分数太低时干脆不调模型，直接回答"不知道"。

**1. Prompt 怎么写**：片段用 `[1] [2]` 编号放在分隔符里（第 9 周的分隔符技巧），说清三条规则：只根据资料回答；每句末尾标编号；资料里没有就说"不知道"。编号用 1、2、3 而不是数据库 id（`c7`），模型对短编号更不容易写错，服务端再映射回 chunk_id。

**2. 程序校验（今天代码的 check）**

| 检查 | 今天的例子 | 处理 |
| --- | --- | --- |
| 这句话没有引用 | - | 删掉，或标记"未经核实" |
| 引用编号越界 | "退款不收手续费[5]"，只给了 2 个片段 | 删掉，这是典型的幻觉 |
| 数字对不上 | "3 个工作日到账[2]"，原文是 5 个工作日 | 删掉或重新生成 |
| 通过 | "VIP 用户 30 天内可以退款[1]" | 保留，生成来源卡片 |

数字、日期、金额、专有名词的硬校验成本几乎为零，能拦住最危险的一类错误。"语义上是否支持"这种软校验，交给第 150 天的 LLM-as-Judge，线上可以抽样做。

**3. 拒答要在两个地方做**

- **检索后**：最高分低于阈值（今天是 0.5）就不调模型，直接返回"不知道"，省钱也不会被模型编出答案。阈值用评测集里的"无答案题"来调（第 148 天）。
- **生成时**：Prompt 里允许并鼓励说"不知道"。不写这句，模型倾向于用自己的知识补全。

**4. 返回给前端的结构**

```
{
  "answer": "VIP 用户 30 天内可以退款[1]。",
  "sources": [
    {"n": 1, "doc": "退款政策.pdf", "loc": "p2", "chunk": "c7"}
  ]
}
```

前端把 `[1]` 渲染成上标链接，hover 显示原文片段，点击打开 PDF 跳到第 2 页（PDF.js 支持 `#page=2`）。流式输出时，`[1]` 可能被拆在两个 chunk 里（先来 `[` 后来 `1]`），前端要缓冲到右括号再渲染，和第 195 天处理 SSE 半包是同一类问题。sources 可以在流结束时作为最后一个事件发出。

**5. 引用的粒度**：句子级引用（每句一个编号）最常见；要求更高的场景（法务、医疗）做到"引用原文的具体一句"，片段里再按句编号 `[2.3]`；更省事的做法是只在答案末尾列出用到的文档，但用户没法核对每句话。

**6. 还有哪些做法**：部分模型 API 提供原生的 citations 能力（直接返回引用的原文区间），效果更稳，但换模型就要换解析逻辑，所以 YokeAgent 在模型网关后面统一成上面的结构。

**在 YokeAgent 里**：问答接口固定返回 `answer + sources`，校验没通过的句子会被删掉并记一条 `citation_check_failed` 指标，指标升高说明模型或检索出问题了。

**面试这样答：**我把检索到的片段编号后放进 Prompt，要求每句话标注来源编号、资料没有就回答不知道。模型返回后服务端做引用校验：没有引用、编号越界、数字和原文对不上的句子删掉，再把编号映射回文档和页码生成来源卡片，前端可以点开原文核对。检索阶段最高分低于阈值就直接拒答，不调模型。语义层面的支持度用 LLM-as-Judge 离线评测和线上抽样。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day89_citations.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 145        # 打开这一天
node study-days/day.js 145 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day89_citations.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class Hit` |
| 13 | `def build_prompt()` |
| 18 | `def fake_llm()` |
| 22 | `def check()` |
| 39 | `def answer()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 引用来源与答案溯源：编号喂片段 → 模型按 [n] 引用 → 程序校验引用 → 生成前端可点的来源列表
import re
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 5～11 行

```python
@dataclass
class Hit:
    chunk_id: str
    source: str
    loc: str
    text: str
    score: float
```

#### 第 3 段 · 原文件第 13～16 行

```python
def build_prompt(question: str, hits: list[Hit]) -> str:
    ctx = "\n".join(f"[{i}] {h.text}" for i, h in enumerate(hits, 1))
    return ("只根据<资料>回答，每句话末尾用 [编号] 标注来源；资料里没有就回答\"不知道\"。\n"
            f"<资料>\n{ctx}\n</资料>\n问题：{question}")
```

#### 第 4 段 · 原文件第 18～20 行

```python
def fake_llm(prompt: str) -> str:
    # 假模型：第二句故意编了一个资料里没有的数字，第三句故意引用不存在的 [5]
    return "VIP 用户 30 天内可以退款[1]。退款 3 个工作日到账[2]。退款不收手续费[5]。"
```

#### 第 5 段 · 原文件第 22～37 行

```python
def check(answer: str, hits: list[Hit]) -> list[dict]:
    report = []
    for sent in [s for s in re.split(r"(?<=[。！？])", answer) if s.strip()]:
        ids = [int(x) for x in re.findall(r"\[(\d+)\]", sent)]
        claim = re.sub(r"\[\d+\]", "", sent)
        if not ids:
            report.append({"句子": claim, "结论": "无引用"})
            continue
        if any(i < 1 or i > len(hits) for i in ids):
            report.append({"句子": claim, "结论": f"引用越界 {ids}"})
            continue
        cited = "".join(hits[i - 1].text for i in ids)
        # 便宜的硬校验：句子里的数字必须在被引用的原文里出现；语义层面的支持度交给第 94 天的 Judge
        bad_nums = [n for n in re.findall(r"\d+", claim) if n not in re.findall(r"\d+", cited)]
        report.append({"句子": claim, "结论": f"数字不符 {bad_nums}" if bad_nums else "通过", "引用": ids})
    return report
```

#### 第 6 段 · 原文件第 39～48 行

```python
def answer(question: str, hits: list[Hit], min_score: float = 0.5) -> dict:
    hits = [h for h in hits if h.score >= min_score]
    if not hits:   # 检索不到可信片段就不调模型，直接说不知道，省钱也防幻觉
        return {"answer": "不知道：知识库里没有找到相关内容。", "sources": []}
    raw = fake_llm(build_prompt(question, hits))
    report = check(raw, hits)
    kept = "".join(r["句子"].rstrip("。") + "".join(f"[{i}]" for i in r["引用"]) + "。" for r in report if r["结论"] == "通过")
    used = sorted({i for r in report if r["结论"] == "通过" for i in r["引用"]})
    return {"answer": kept, "report": report,
            "sources": [{"n": i, "doc": hits[i - 1].source, "loc": hits[i - 1].loc, "chunk": hits[i - 1].chunk_id} for i in used]}
```

#### 第 7 段 · 原文件第 50～59 行

```python
hits = [Hit("c7", "退款政策.pdf", "p2", "VIP 用户 30 天内可退款。", 0.82),
        Hit("c9", "退款政策.pdf", "p3", "退款原路退回，5 个工作日内到账。", 0.71),
        Hit("c2", "发票.md", "开票 > 电子发票", "电子发票付款后开出。", 0.31)]
print(build_prompt("VIP 怎么退款？", [h for h in hits if h.score >= 0.5]).splitlines()[1:4])
res = answer("VIP 怎么退款？", hits)
for r in res["report"]:
    print(r["结论"], "|", r["句子"])
print("最终回答:", res["answer"])
print("来源:", res["sources"])
print(answer("公司年会在哪办？", [Hit("c2", "发票.md", "开票", "电子发票付款后开出。", 0.12)]))
```

### 参考输出（你的程序最后应该打印出这些）

```text
['<资料>', '[1] VIP 用户 30 天内可退款。', '[2] 退款原路退回，5 个工作日内到账。']
通过 | VIP 用户 30 天内可以退款。
数字不符 ['3'] | 退款 3 个工作日到账。
引用越界 [5] | 退款不收手续费。
最终回答: VIP 用户 30 天内可以退款[1]。
来源: [{'n': 1, 'doc': '退款政策.pdf', 'loc': 'p2', 'chunk': 'c7'}]
{'answer': '不知道：知识库里没有找到相关内容。', 'sources': []}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码：只给了 2 个片段，模型输出"退款不收手续费[5]。"
# check() 对这句话的结论是？
```

- A. 通过
- B. 引用越界 [5]
- C. 数字不符

<details><summary>答案与解析</summary>

**正确答案：B**。编号只有 1～2，引用 [5] 说明模型编造了来源，直接拦下。

</details>

### 2. 看代码，猜输出

```python
# 今天代码：问"公司年会在哪办？"，唯一的片段 score=0.12
print(answer("公司年会在哪办？", hits)["answer"])
```

- A. 模型根据片段编一个地点
- B. 不知道：知识库里没有找到相关内容。
- C. 抛出异常

<details><summary>答案与解析</summary>

**正确答案：B**。分数低于阈值 0.5，所有片段被过滤掉，不调模型直接拒答。

</details>

### 3. 先作答

流式输出时前端收到 "...退款[" 和 "1]。" 两个分块，正确做法？

- A. 收到就渲染，[ 先显示出来
- B. 缓冲到右括号再把 [1] 渲染成引用链接
- C. 丢弃不完整的分块

<details><summary>答案与解析</summary>

**正确答案：B**。引用标记可能被拆到两个分块，要缓冲完整再渲染，和 SSE 半包处理是同一个道理。

</details>

### 4. 先作答

Prompt 里给片段编号，用 [1][2] 还是数据库 id [c7][c9] 更好？

- A. 数据库 id，省得映射
- B. 短编号，模型不容易写错，服务端再映射回 id
- C. 都不用，让模型自己写文件名

<details><summary>答案与解析</summary>

**正确答案：B**。短编号对模型更友好，也方便做越界检查；映射关系在服务端，模型无法伪造 id。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 怎么让 RAG 的答案带可靠的引用？</summary>

片段编号放进 Prompt，要求每句标编号；服务端校验无引用、越界、数字不符，再映射回文档和页码返回 sources。

</details>

<details><summary>2. RAG 的"不知道"在哪几个地方做？</summary>

检索后最高分低于阈值直接拒答不调模型；Prompt 里明确允许资料不足时回答不知道；阈值用无答案题调。

</details>

## 动手任务

在今天的代码上：① 给 `check` 加一条规则：句子里出现的**专有名词**（简单起见，用正则匹配连续的英文单词，如 VIP、YokePro）必须在被引用的原文里出现；② 让 `fake_llm` 输出一句"YokePro 用户 30 天内可退款[1]。"，确认被拦下。交付：代码 + 输出，输出里能看到新规则的拦截结果。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天实现了 RAG 的引用校验和拒答（粘贴代码）。请你扮演挑剔的产品经理 + 测试，设计 3 个能骗过我这个校验的模型输出（例如数字对但意思反了），每次给一个，让我判断能不能拦住、如果拦不住怎么补；不要直接告诉我怎么改。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 145 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day144](../Day144/README.md) ｜ [总目录](../INDEX.md) ｜ [Day146 →](../Day146/README.md)
