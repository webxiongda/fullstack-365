# Day 097 · 项目 M14：RAG 评测报告

> 第 14 周 · RAG 评测与优化 ｜ 阶段 P2 · LLM 应用 × AI 全栈成型
> 日期：2027-03-20（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M14：建 50 题评测集，一条命令算出 recall@5、MRR 和忠实度，对比两种切片策略并写出评测报告

**为什么值得学**：这是"我不靠感觉调 RAG"的证据：面试时拿出一张对比表比说十句"效果很好"都管用；评测脚本以后也是 Agent 评测（第 31 周）的基础

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M14 评测报告包含哪些内容？
2. 评测怎么接进开发流程？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M14：RAG 评测报告**，技术栈 pytest + LLM-as-Judge。下面 7 步按顺序做，每步单独提交。

**第 1 步：写满 50 题评测集（50 分钟）**：在 `evals/kb_v1.jsonl` 里，按第 92 天的字段（question、answer、gold、kind、source）写。来源：第 91 天复盘时攒的种子题 + M13 演示时自己问过的问题 + LLM 合成后人工改写。题型大致按单跳 20、改写 10、多跳 8、无答案 7、表格数字 5 分配。**gold 存"文档 + 原文片段"**，因为下面要对比两种切法，切片 id 会变。

**第 2 步：评测集体检（15 分钟）**：用第 92 天的 lint 检查重复题、gold 原文是否真的在文档里、有答案的题是否都有 gold。体检不过不许跑评测。

**第 3 步：两种切片各建一份索引（25 分钟）**：同一批文档分别用策略 A（固定长度，比如 300 字无重叠）和策略 B（按标题 + 递归分隔符，300～500 字，重叠 1 句）入库，`chunker_version` 分别记为 `fixed-300` 和 `recursive-v1`。其他环节（Embedding、检索、Rerank、Prompt）完全相同，**一次只变一个因素**。

**第 4 步：检索指标（25 分钟）**：对每题跑检索，按"切片是否包含 gold 原文"判定命中，算 recall@5 和 MRR（第 93 天）。无答案题不进检索指标，单独算拒答率。

**第 5 步：忠实度（30 分钟）**：对每题生成答案，用第 94 天的 Judge 拆结论、逐条评审，算忠实度。评审模型和 Prompt 版本写死在配置里；先抽 20 条人工标注对一致率。**坑**：评审调用多，用 `asyncio.Semaphore` 控并发（第 4 周），结果缓存到本地文件，重跑时只评新答案。

**第 6 步：一条命令可重跑（20 分钟）**

```
# Makefile / pyproject 里的脚本
uv run python -m yoke.evals.run --set evals/kb_v1.jsonl --chunker fixed-300,recursive-v1 --out reports/

# tests/test_rag_eval.py：评测作为回归门禁，指标跌破基线就失败
def test_recall_not_regressed():
    m = run_eval("evals/kb_v1.jsonl", chunker="recursive-v1")
    assert m["recall@5"] >= BASELINE["recall@5"] - 0.02
    assert m["faithfulness"] >= 0.85
```

**坑**：评测依赖真实模型时不要放进每次提交的 CI，单独一个手动触发或每晚运行的 job；单元测试里用假模型。

**第 7 步：写报告（15 分钟）**：`reports/rag_eval_v1.md` 包含：评测集版本和题型分布；两种策略的对比表（切片数、recall@5、MRR、忠实度）；按题型拆分的表；没命中题清单和原因（用第 95 天的诊断）；结论和下一步。

下面的代码是报告的**最小可运行版本**：同一份文档，"固定 16 字"和"按句切"两种切法，10 道题，规则版评审代替 LLM。看输出：固定切法有 3 个关键事实被切断（"15 分钟""2 个工作日""21 点"），recall@5 只有 0.60；按句切 1.00。忠实度 0.50 比 recall 还低，因为假模型只看前 3 个片段，关键事实排在第 4、5 名时就开始编，这正说明 **MRR 也很重要**。

**常见坑汇总**：两种策略同时改了别的参数，结论说不清是谁的功劳；gold 存 chunk_id，换切法后全部失效；只报平均值不列错题；评审模型没校准；题量太少就下结论；评测集和调参用同一批题，没有留 test 集。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day97_m14_eval_report.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 97        # 打开这一天
node study-days/day.js 97 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day97_m14_eval_report.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `def fixed()` |
| 18 | `def by_sentence()` |
| 21 | `def grams()` |
| 25 | `def retrieve()` |
| 29 | `def fake_generate()` |
| 33 | `def judge_faithful()` |
| 37 | `def evaluate()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# M14 评测报告最小版：同一评测集，对比"固定长度"和"按句切"两种切片的 recall@5、MRR、忠实度
import re
```

#### 第 2 段 · 原文件第 4～13 行

```python
DOC = ("退款政策：普通用户购买后 7 天内可以无理由退款。VIP 用户购买后 30 天内可以退款。"
       "退款原路退回，银行卡 5 个工作日到账，微信 1 个工作日到账。"
       "发票说明：电子发票在付款后 24 小时内开出。纸质发票需要联系财务，邮寄需要 3 天。"
       "账号安全：密码连续输错 5 次，账号锁定 15 分钟。修改手机号需要人工审核 2 个工作日。"
       "会员权益：VIP 每月赠送 2 张免运费券。VIP 专属客服工作时间是 9 点到 21 点。")
# 评测集：问题 + 标准答案里的关键事实；"应命中的片段" = 包含关键事实的切片（两种切法 id 不同，所以按内容判定）
EVAL = [("VIP 多久内能退款", "30 天"), ("普通用户退款期限", "7 天"), ("银行卡退款几天到账", "银行卡 5 个工作日"),
        ("电子发票多久开出", "24 小时"), ("纸质发票邮寄要多久", "3 天"), ("密码输错几次会锁定", "5 次"),
        ("账号锁定多久", "15 分钟"), ("改手机号要多久", "2 个工作日"), ("VIP 送几张免运费券", "2 张"),
        ("VIP 客服几点下班", "21 点")]
```

#### 第 3 段 · 原文件第 15～16 行

```python
def fixed(text: str, size: int = 16) -> list[str]:
    return [text[i:i + size] for i in range(0, len(text), size)]
```

#### 第 4 段 · 原文件第 18～19 行

```python
def by_sentence(text: str) -> list[str]:
    return [s for s in re.split(r"(?<=。)", text) if s]
```

#### 第 5 段 · 原文件第 21～23 行

```python
def grams(s: str) -> set[str]:
    s = s.replace(" ", "")
    return {s[i:i + 2] for i in range(len(s) - 1)}
```

#### 第 6 段 · 原文件第 25～27 行

```python
def retrieve(q: str, chunks: list[str], k: int = 5) -> list[str]:
    score = {i: len(grams(q) & grams(c)) for i, c in enumerate(chunks)}
    return [chunks[i] for i in sorted(score, key=lambda i: (-score[i], i))[:k]]
```

#### 第 7 段 · 原文件第 29～31 行

```python
def fake_generate(ctx: list[str], fact: str) -> str:
    # 假模型：关键事实在前 3 个片段里就照抄；不在就"凭感觉"编一个，模拟幻觉
    return f"答案是{fact}" if any(fact in c for c in ctx[:3]) else "答案大概是 10 天"
```

#### 第 8 段 · 原文件第 33～35 行

```python
def judge_faithful(answer: str, ctx: list[str]) -> bool:
    # 规则版评审（代替 LLM-as-Judge）：答案里的每个数字都要在上下文里出现过
    return all(n in "".join(ctx[:3]) for n in re.findall(r"\d+", answer))
```

#### 第 9 段 · 原文件第 37～46 行

```python
def evaluate(chunks: list[str]) -> dict[str, float]:
    recall = mrr = faithful = 0.0
    for q, fact in EVAL:
        top = retrieve(q, chunks)
        ranks = [i for i, c in enumerate(top, 1) if fact in c]
        recall += 1 if ranks else 0            # 每题只有一个关键事实，recall@5 等于 hit@5
        mrr += 1 / ranks[0] if ranks else 0
        faithful += judge_faithful(fake_generate(top, fact), top)
    n = len(EVAL)
    return {"recall@5": recall / n, "MRR": mrr / n, "忠实度": faithful / n}
```

#### 第 10 段 · 原文件第 48～56 行

```python
rows = {"固定 16 字": fixed(DOC), "按句切": by_sentence(DOC)}
print(f"评测集 {len(EVAL)} 题")
print("| 策略 | 切片数 | recall@5 | MRR | 忠实度 |")
print("|---|---|---|---|---|")
for name, chunks in rows.items():
    m = evaluate(chunks)
    print(f"| {name} | {len(chunks)} | {m['recall@5']:.2f} | {m['MRR']:.3f} | {m['忠实度']:.2f} |")
lost = [f for _, f in EVAL if not any(f in c for c in rows["固定 16 字"])]
print("固定切法里被切断的关键事实:", lost)
```

### 参考输出（你的程序最后应该打印出这些）

```text
评测集 10 题
| 策略 | 切片数 | recall@5 | MRR | 忠实度 |
|---|---|---|---|---|
| 固定 16 字 | 14 | 0.60 | 0.520 | 0.50 |
| 按句切 | 9 | 1.00 | 1.000 | 1.00 |
固定切法里被切断的关键事实: ['15 分钟', '2 个工作日', '21 点']
```

## 本周项目里程碑 M14

**RAG 评测报告** ｜ 技术栈：pytest + LLM-as-Judge

建 50 题评测集，算出召回率、MRR 和忠实度，对比两种切片策略

验收标准：

- [ ] 评测集包含问题、标准答案、应命中的片段
- [ ] 输出 recall@5、MRR、忠实度三个数字
- [ ] 两种切片策略的对比表
- [ ] 评测脚本一条命令可重跑

**面试讲法**：我不靠感觉调 RAG：先建评测集，每次改切片或检索都重跑，用数字判断有没有变好。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，"固定 16 字"那一行的 recall@5 是？

- A. 1.00
- B. 0.60
- C. 0.50

<details><summary>答案与解析</summary>

**正确答案：B**。10 题里有 3 个关键事实被切断，另有 1 题没检索到，6/10 = 0.60。

</details>

### 2. 先作答

对比两种切片策略时，下面哪个做法是对的？

- A. 顺便把 Rerank 也换成新模型
- B. 只换切片，其他环节完全相同
- C. 两种策略用不同的评测集

<details><summary>答案与解析</summary>

**正确答案：B**。一次只变一个因素，结论才能归因到切片策略上。

</details>

### 3. 先作答

为什么今天代码里固定切法的忠实度（0.50）比 recall@5（0.60）还低？

- A. 评审有 bug
- B. 假模型只看前 3 个片段，关键事实排在第 4、5 名时模型开始编
- C. 忠实度总是比 recall 低

<details><summary>答案与解析</summary>

**正确答案：B**。recall@5 只说明进了前 5，生成时真正被用上的是靠前的片段，所以排序（MRR）也要看。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M14 评测报告包含哪些内容？</summary>

评测集版本与题型分布、两种策略的 recall@5 / MRR / 忠实度对比表、按题型拆分、没命中题清单与原因、结论与下一步。

</details>

<details><summary>2. 评测怎么接进开发流程？</summary>

一条命令可重跑；pytest 里设基线门禁，指标跌破基线就失败；依赖真实模型的评测单独每晚或手动跑，单测用假模型。

</details>

## 动手任务

按上面 7 步完成 M14，提交到 YokeAgent 仓库。**验收标准**（和"项目"页一致）：① 评测集包含问题、标准答案、应命中的片段；② 输出 recall@5、MRR、忠实度三个数字；③ 有两种切片策略的对比表；④ 评测脚本一条命令可重跑。README 加一节"RAG 评测"贴上对比表。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M14 RAG 评测报告（粘贴报告全文和评测脚本）。请你扮演面试官做项目深挖：先让我用 1 分钟讲清这份报告的结论，然后针对评测集质量、指标选择、评审模型可信度、实验是否只变了一个因素四个方面各追问一个问题。一次只问一个，等我回答后再问下一个，最后指出报告里最站不住脚的一点，不要直接帮我改报告。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 97 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day096](../Day096/README.md) ｜ [总目录](../INDEX.md) ｜ [Day098 →](../Day098/README.md)
