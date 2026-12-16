# Day 149 · 召回率、MRR 与命中率

> 第 22 周 · RAG 评测与优化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-18（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能手算 Hit@k、Recall@k、MRR、nDCG，说清它们各自衡量什么，并用固定数据对比两种检索器

**为什么值得学**：检索指标是 RAG 优化的"体温计"：先看检索有没有问题，再看生成；面试官会让你解释 MRR 的计算方式和"为什么 recall 高但答案还是不对"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Recall@k 和 MRR 分别衡量什么？
2. 为什么要分召回和 Rerank 两段测指标？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Hit@k 命中率 | 前 k 个结果里至少有一个是对的，这题就算命中 |
| Recall@k 召回率 | 应命中的片段里，有几成出现在前 k 个结果里 |
| Precision@k 精确率 | 前 k 个结果里有几成是对的 |
| MRR | 第一个正确结果排第几，取倒数，再对所有题求平均 |
| nDCG@k | 考虑所有正确结果的位置，越靠前得分越高，归一化到 0～1 |

**结论**：**Recall@k 看"找没找到"，MRR 看"排得靠不靠前"**。RAG 只把前 k 个片段喂给模型，所以 k 要和线上真正用的 top k 一致。检索指标不好，生成再好也没用；检索指标好但答案还错，问题在生成。

**1. 四个指标怎么算（对照今天代码）**

| 指标 | 公式 | q3 纯向量：排序 c1, c2, c4，gold = {c1, c3} |
| --- | --- | --- |
| Hit@1 | 前 1 个里有没有 gold | c1 是 gold → 1 |
| Recall@3 | \|前 3 ∩ gold\| / \|gold\| | 只找到 c1 → 1/2 = 0.5 |
| RR | 1 / 第一个 gold 的名次 | c1 排第 1 → 1.0 |
| nDCG@3 | Σ 1/log2(名次+1) ÷ 理想情况 | 1 ÷ (1 + 1/log2 3) ≈ 0.613 |

q3 是多跳题，Hit@1 和 RR 都是满分，但 Recall 只有 0.5，说明**只找到一半资料**，模型最多答对一半。这就是只看 Hit 会被骗的地方：多跳题一定要看 Recall。

**2. 今天的对比结果**

| 检索器 | Hit@3 | Recall@3 | MRR | nDCG@3 |
| --- | --- | --- | --- | --- |
| 纯向量 | 0.8 | 0.7 | 0.5667 | 0.5488 |
| 混合 + RRF | 1.0 | 1.0 | 0.9 | 0.9262 |

纯向量的 MRR 只有 0.57：q2 排第 3（RR = 0.333），q5 排第 2（0.5），q4 压根没找到（0）。混合检索把这些都提到了前面。**报告里不要只给平均数**，把"第一名没命中的题"列出来（今天输出的 q2、q4、q5），逐题看原因才知道下一步改哪。

**3. 怎么选指标**

- **Recall@k**：RAG 的主指标。k 取线上 Rerank 之后真正喂给模型的数量（YokeAgent 是 5）。
- **MRR**：模型对前面的片段注意力更高（lost in the middle），而且上下文预算紧张时会裁掉后面的片段，排序很重要。
- **Hit@k**：单跳题为主时最直观，和"用户能不能得到答案"最接近。
- **nDCG**：有多个正确片段、而且有"更相关 / 一般相关"等级时用，搜索团队常用。
- **Precision@k**：RAG 里不太看重，多塞几个无关片段影响有限；但上下文很贵时要看。

**4. 分两段测**：召回阶段（top 50）看 Recall@50，判断"有没有进候选池"；Rerank 之后（top 5）看 Recall@5 和 MRR，判断"排序有没有把它提上来"。两段一对比就知道该改召回还是改 Rerank（第 151 天的排查就用这个思路）。

**5. 注意事项**

- 无答案题不参与检索指标（gold 为空，Recall 没法算），单独统计"拒答率"。
- 题量少时一两道题就能让指标跳 0.1 以上，50 题的评测集，差异小于 0.02～0.04 不要下结论，看逐题变化。
- 指标按题型拆开看：总分涨了，可能是单跳涨了、多跳跌了。

**在 YokeAgent 里**：评测脚本对每个知识库输出 Recall@5、MRR、按题型拆分的表格和"没命中题清单"，M22 报告直接用。

**面试这样答：**检索我主要看 Recall@k 和 MRR。Recall@k 是应命中的片段有几成出现在前 k 个，k 和线上喂给模型的数量一致；MRR 是第一个正确片段名次的倒数求平均，反映排序好不好，因为模型对靠前的内容更敏感，裁剪时也是先丢后面的。多跳题要看 Recall 而不只是 Hit。我会分召回和 Rerank 两段测，判断问题出在哪一段，报告里除了平均值还列出没命中的题逐题分析，题量少时小于几个百分点的差异不下结论。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day93_retrieval_metrics.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 149        # 打开这一天
node study-days/day.js 149 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day93_retrieval_metrics.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `def hit_at_k()` |
| 17 | `def recall_at_k()` |
| 20 | `def reciprocal_rank()` |
| 26 | `def ndcg_at_k()` |
| 31 | `def evaluate()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 检索指标手算：Hit@k、Recall@k、MRR、nDCG@k；用固定的小评测集对比两种检索
import math
```

#### 第 2 段 · 原文件第 4～12 行

```python
# 每题的 gold 片段（无答案题不参与检索指标，单独统计拒答率）
GOLD = {"q1": {"c1"}, "q2": {"c2"}, "q3": {"c1", "c3"}, "q4": {"c4"}, "q5": {"c5"}}
# 两种检索器对每道题返回的排序结果（真实项目里是跑出来的，这里固定下来方便核对）
RUNS = {
    "纯向量": {"q1": ["c1", "c2", "c3"], "q2": ["c1", "c3", "c2"], "q3": ["c1", "c2", "c4"],
             "q4": ["c2", "c3", "c1"], "q5": ["c9", "c5", "c1"]},
    "混合+RRF": {"q1": ["c1", "c3", "c2"], "q2": ["c2", "c1", "c3"], "q3": ["c3", "c1", "c2"],
               "q4": ["c2", "c4", "c1"], "q5": ["c5", "c9", "c2"]},
}
```

#### 第 3 段 · 原文件第 14～15 行

```python
def hit_at_k(ranked: list[str], gold: set[str], k: int) -> float:
    return 1.0 if set(ranked[:k]) & gold else 0.0        # top k 里至少命中一个
```

#### 第 4 段 · 原文件第 17～18 行

```python
def recall_at_k(ranked: list[str], gold: set[str], k: int) -> float:
    return len(set(ranked[:k]) & gold) / len(gold)       # 应命中的片段找回了几成
```

#### 第 5 段 · 原文件第 20～24 行

```python
def reciprocal_rank(ranked: list[str], gold: set[str]) -> float:
    for i, c in enumerate(ranked, 1):
        if c in gold:
            return 1 / i                                   # 第一个命中排第几，取倒数
    return 0.0
```

#### 第 6 段 · 原文件第 26～29 行

```python
def ndcg_at_k(ranked: list[str], gold: set[str], k: int) -> float:
    dcg = sum(1 / math.log2(i + 1) for i, c in enumerate(ranked[:k], 1) if c in gold)
    ideal = sum(1 / math.log2(i + 1) for i in range(1, min(len(gold), k) + 1))
    return dcg / ideal
```

#### 第 7 段 · 原文件第 31～36 行

```python
def evaluate(run: dict[str, list[str]], k: int) -> dict[str, float]:
    n = len(GOLD)
    return {f"Hit@{k}": sum(hit_at_k(run[q], g, k) for q, g in GOLD.items()) / n,
            f"Recall@{k}": sum(recall_at_k(run[q], g, k) for q, g in GOLD.items()) / n,
            "MRR": sum(reciprocal_rank(run[q], g) for q, g in GOLD.items()) / n,
            f"nDCG@{k}": sum(ndcg_at_k(run[q], g, k) for q, g in GOLD.items()) / n}
```

#### 第 8 段 · 原文件第 38～45 行

```python
print("q3 纯向量逐题:", "Hit@1", hit_at_k(RUNS["纯向量"]["q3"], GOLD["q3"], 1),
      "Recall@3", recall_at_k(RUNS["纯向量"]["q3"], GOLD["q3"], 3), "RR", reciprocal_rank(RUNS["纯向量"]["q3"], GOLD["q3"]))
print("q2 纯向量 RR:", round(reciprocal_rank(RUNS["纯向量"]["q2"], GOLD["q2"]), 4))
for k in (1, 3):
    for name, run in RUNS.items():
        print(f"k={k} {name}", {m: round(v, 4) for m, v in evaluate(run, k).items()})
bad = [q for q in GOLD if reciprocal_rank(RUNS["纯向量"][q], GOLD[q]) < 1]
print("纯向量第一名没命中的题:", bad)
```

### 参考输出（你的程序最后应该打印出这些）

```text
q3 纯向量逐题: Hit@1 1.0 Recall@3 0.5 RR 1.0
q2 纯向量 RR: 0.3333
k=1 纯向量 {'Hit@1': 0.4, 'Recall@1': 0.3, 'MRR': 0.5667, 'nDCG@1': 0.4}
k=1 混合+RRF {'Hit@1': 0.8, 'Recall@1': 0.7, 'MRR': 0.9, 'nDCG@1': 0.8}
k=3 纯向量 {'Hit@3': 0.8, 'Recall@3': 0.7, 'MRR': 0.5667, 'nDCG@3': 0.5488}
k=3 混合+RRF {'Hit@3': 1.0, 'Recall@3': 1.0, 'MRR': 0.9, 'nDCG@3': 0.9262}
纯向量第一名没命中的题: ['q2', 'q4', 'q5']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
ranked = ["c2", "c4", "c1"]; gold = {"c4"}
print(reciprocal_rank(ranked, gold))
```

- A. 1.0
- B. 0.5
- C. 0.3333

<details><summary>答案与解析</summary>

**正确答案：B**。第一个正确结果 c4 排第 2，RR = 1/2 = 0.5。

</details>

### 2. 看代码，猜输出

```python
ranked = ["c1", "c2", "c4"]; gold = {"c1", "c3"}
print(recall_at_k(ranked, gold, 3), hit_at_k(ranked, gold, 3))
```

- A. 1.0 1.0
- B. 0.5 1.0
- C. 0.5 0.5

<details><summary>答案与解析</summary>

**正确答案：B**。两个 gold 只找到 c1，Recall = 0.5；但 top 3 里有命中，Hit = 1.0。

</details>

### 3. 看代码，猜输出

```python
# 今天代码：纯向量检索 k=3 的 MRR
# q1=1, q2=1/3, q3=1, q4=0, q5=1/2
```

- A. 0.5667
- B. 0.7
- C. 0.8

<details><summary>答案与解析</summary>

**正确答案：A**。(1 + 0.3333 + 1 + 0 + 0.5) / 5 = 0.5667，和代码输出一致。

</details>

### 4. 先作答

Recall@5 从 0.92 提升到 0.94，评测集只有 50 题，应该怎么看？

- A. 明显提升，马上上线
- B. 只差 1 道题，先看逐题变化再下结论
- C. 说明评测集有 bug

<details><summary>答案与解析</summary>

**正确答案：B**。50 题里 1 道题就是 0.02，可能是随机波动，要看具体哪道题变了、其他题有没有变差。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Recall@k 和 MRR 分别衡量什么？</summary>

Recall@k：应命中的片段有几成进了前 k 个，看找没找到；MRR：第一个正确结果名次倒数的平均，看排得靠不靠前。

</details>

<details><summary>2. 为什么要分召回和 Rerank 两段测指标？</summary>

Recall@50 低说明候选池里就没有，要改召回；Recall@50 高但 Recall@5 低说明排序没提上来，要改 Rerank。

</details>

## 动手任务

在今天的代码上：① 加一个 `precision_at_k`，输出两个检索器的 Precision@3；② 给 RUNS 加一个"混合 + Rerank"，自己编排序结果，让它的 Recall@3 和混合一样、但 MRR 更高；③ 把结果打印成 Markdown 表格。交付：代码 + 表格 + 一句话说明"为什么 MRR 提高了而 Recall 没变"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了检索评测指标 Hit@k、Recall@k、MRR、nDCG，代码如下（粘贴）。请你给我出 3 道手算题：每题给一个排序列表和 gold 集合，让我算出这几个指标，算完你只告诉我对错和哪一步错了，不要直接给答案；最后问我一个"这种情况该看哪个指标"的场景题。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 149 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day148](../Day148/README.md) ｜ [总目录](../INDEX.md) ｜ [Day150 →](../Day150/README.md)
