# Day 152 · GraphRAG 与 Agentic RAG 概览

> 第 22 周 · RAG 评测与优化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-21（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 GraphRAG 和 Agentic RAG 各自解决什么问题、怎么工作、代价是什么，并用代码跑通图上多跳和多轮检索

**为什么值得学**：普通 RAG 对多跳问题和总结类问题很吃力；GraphRAG 和 Agentic RAG 是面试里的"进阶题"，Agentic RAG 也是下一阶段 Agent 的入口

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. GraphRAG 怎么工作？
2. Agentic RAG 和普通 RAG 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 知识图谱 | 用"实体 - 关系 - 实体"三元组表示知识，比如（张三，所属部门，研发部） |
| GraphRAG | 入库时用 LLM 抽取实体关系建图，检索时沿图找相关内容 |
| 社区摘要 | 把图里联系紧密的一群实体聚成"社区"，提前为每个社区写摘要，回答全局问题 |
| Agentic RAG | 把检索做成工具，让模型自己决定搜什么、搜几次、什么时候停 |
| 多跳 multi-hop | 答案要经过好几步推理才能拿到，每一步依赖上一步的结果 |

**结论**：普通 RAG 是"**一次检索、一次生成**"，适合单跳事实题。**GraphRAG** 用入库时建好的关系图解决多跳和全局总结；**Agentic RAG** 用多轮检索 + 模型决策解决多跳和复杂问题。两者都更贵、更慢，先用评测集证明普通 RAG 不够再上。

**1. 普通 RAG 为什么答不好多跳题**：问"YokePro 负责人所在部门的报销上限"，答案要走三步：YokePro → 张三 → 研发部 → 800 元。一次检索时，第二跳"张三属于研发部"里没有问题中的任何关键词，很难被召回。今天代码一次检索拿到 c1 和 c3，**缺了 c2**，而 c3 只是因为同分时 id 排在 c4（市场部）前面碰巧选对，换个顺序就答错了。

**2. GraphRAG 怎么做（以微软 GraphRAG 的思路为准）**

1. **入库**：每个切片让 LLM 抽取实体和关系，合并同名实体，建成图；每条边记住出自哪个切片（今天 TRIPLES 的第 4 列），回答时才能引用。
2. **聚社区**：用 Leiden 等社区发现算法把图分成若干群，为每个社区生成摘要。
3. **Local Search**：问题里有具体实体时，从实体出发沿边走几跳，收集相关的三元组和原始切片。今天的 `graph_walk` 就是这个，三跳拿到 800 元和证据 c1、c2、c3。
4. **Global Search**：问"所有报销制度有什么共同点"这种全局问题，对社区摘要做 map-reduce，普通 RAG 的 top 5 根本覆盖不了。

**代价**：入库时每个切片都要调 LLM 抽取，成本是普通 RAG 的几倍到几十倍；文档更新后图要增量维护；实体合并（"张三""张总""zhangsan"）容易出错。轻量方案有 LightRAG 等，入库成本低一些。

**3. Agentic RAG 怎么做**：把 `search(query)` 做成第 18 周学的工具，模型在循环里决定下一步：

```
while 步数 < 上限:
    动作 = 模型(问题 + 已经检索到的内容)
    if 动作 == 回答: 校验引用 → 返回
    if 动作 == 检索: 结果 = search(动作.query)，追加到消息里
```

今天的代码里，模型三次检索分别拿到 c1、c2、c3，第 4 步回答并引用这三个片段。程序检查引用的片段**是不是自己真的检索到的**（"非法引用"为空才通过）。几个必须有的护栏：**最大步数**（防止一直搜）、**每步超时**、**总 token 预算**、**引用校验**。这其实就是一个最小的 Agent Loop，第 17 周会正式手写。

**4. 相关的变体**

- **Self-RAG**：模型自己判断要不要检索、检索结果有没有用、答案是否被支持。
- **Corrective RAG（CRAG）**：先给检索结果打分，质量差就改写问题重搜，或者转去网页搜索。
- **路由**：先判断问题类型，事实题走普通 RAG，多跳走 Agentic，总结题走 GraphRAG Global。

**5. 怎么选**

| 方案 | 擅长 | 代价 | 什么时候用 |
| --- | --- | --- | --- |
| 普通 RAG | 单跳事实题 | 最低，1 次检索 + 1 次生成 | 默认方案，大部分 FAQ 和制度问答 |
| GraphRAG | 实体关系多跳、全局总结 | 入库很贵，图要维护 | 实体关系密集的领域（组织架构、供应链、案件） |
| Agentic RAG | 多跳、需要追问的复杂问题 | 时延和 token 是普通 RAG 的几倍，结果不稳定 | 问题复杂、用户能接受多等几秒 |

**在 YokeAgent 里**：第 13～16 周先做好普通 RAG 并用评测集打底；评测里多跳题明显偏低时，在 Agent 阶段把知识库检索注册成工具（`kb_search`），由 Agent 多轮调用，这就是 Agentic RAG，不需要另起一套。

**面试这样答：**普通 RAG 一次检索一次生成，多跳题的中间环节因为没有问题里的关键词很难被召回，总结类问题 top k 也覆盖不了。GraphRAG 在入库时用 LLM 抽实体关系建图并做社区摘要，局部问题沿图多跳，全局问题对社区摘要做 map-reduce，代价是入库成本高、图要维护。Agentic RAG 把检索做成工具，让模型多轮决定搜什么，配合最大步数、超时、token 预算和引用校验。我的做法是普通 RAG 打底，用评测集证明多跳题不行再按问题类型路由到这两种方案。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day96_graph_agentic_rag.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 152        # 打开这一天
node study-days/day.js 152 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day96_graph_agentic_rag.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `def graph_walk()` |
| 21 | `def keyword_search()` |
| 36 | `def fake_llm()` |
| 39 | `def agentic_rag()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# GraphRAG：用三元组图做多跳；Agentic RAG：让（假）模型决定搜什么、搜几次、什么时候停
import json
from collections import defaultdict
```

#### 第 2 段 · 原文件第 5～12 行

```python
CHUNKS = {"c1": "YokePro 项目的负责人是张三。", "c2": "张三属于研发部。",
          "c3": "研发部的差旅报销上限是每晚 800 元。", "c4": "市场部的差旅报销上限是每晚 600 元。"}
# GraphRAG 入库时让 LLM 从每个切片抽取 (实体, 关系, 实体)，这里直接写出抽取结果
TRIPLES = [("YokePro", "负责人", "张三", "c1"), ("张三", "所属部门", "研发部", "c2"),
           ("研发部", "报销上限", "每晚 800 元", "c3"), ("市场部", "报销上限", "每晚 600 元", "c4")]
GRAPH: dict[str, list[tuple[str, str, str]]] = defaultdict(list)
for h, r, t, src in TRIPLES:
    GRAPH[h].append((r, t, src))
```

#### 第 3 段 · 原文件第 14～19 行

```python
def graph_walk(start: str, relations: list[str]) -> tuple[str, list[str]]:
    node, path = start, []
    for rel in relations:                      # 沿着关系一跳一跳走，每跳记下证据片段
        r, node, src = next(e for e in GRAPH[node] if e[0] == rel)
        path.append(src)
    return node, path
```

#### 第 4 段 · 原文件第 21～23 行

```python
def keyword_search(q: str, k: int = 2) -> list[str]:
    score = {cid: sum(w in t for w in q.split()) for cid, t in CHUNKS.items()}
    return [cid for cid in sorted(score, key=lambda c: (-score[c], c)) if score[cid] > 0][:k]
```

#### 第 5 段 · 原文件第 25～27 行

```python
question = "YokePro 负责人 所在部门 报销上限"
print("一次检索 top2:", keyword_search(question), "<- 缺第二跳 c2；c3 只是同分时碰巧排在 c4 前面")
print("图上三跳:", graph_walk("YokePro", ["负责人", "所属部门", "报销上限"]))
```

#### 第 6 段 · 原文件第 29～37 行

```python
# Agentic RAG：假模型按脚本输出"下一步动作"，真实项目里就是带 search 工具的 tool calling
SCRIPT = iter([
    {"action": "search", "query": "YokePro 负责人"},
    {"action": "search", "query": "张三 属于"},
    {"action": "search", "query": "研发部 报销上限"},
    {"action": "answer", "text": "每晚 800 元", "cite": ["c1", "c2", "c3"]},
])
def fake_llm(messages: list[dict]) -> dict:
    return next(SCRIPT)
```

#### 第 7 段 · 原文件第 39～50 行

```python
def agentic_rag(question: str, max_steps: int = 5) -> dict:
    messages, seen = [{"role": "user", "content": question}], []
    for step in range(1, max_steps + 1):       # 一定要有步数上限，防止模型一直搜下去
        act = fake_llm(messages)
        if act["action"] == "answer":
            missing = [c for c in act["cite"] if c not in seen]   # 只能引用自己真正检索到的片段
            return {"answer": act["text"], "steps": step, "cite": act["cite"], "非法引用": missing}
        hits = keyword_search(act["query"], k=1)
        seen += hits
        print(f"第 {step} 步 search({act['query']}) -> {hits} {CHUNKS[hits[0]]}")
        messages.append({"role": "tool", "content": json.dumps({h: CHUNKS[h] for h in hits}, ensure_ascii=False)})
    return {"answer": "不知道", "steps": max_steps, "cite": [], "非法引用": []}
```

#### 第 8 段 · 原文件第 52 行

```python
print(agentic_rag("YokePro 负责人所在部门的差旅报销上限是多少？"))
```

### 参考输出（你的程序最后应该打印出这些）

```text
一次检索 top2: ['c1', 'c3'] <- 缺第二跳 c2；c3 只是同分时碰巧排在 c4 前面
图上三跳: ('每晚 800 元', ['c1', 'c2', 'c3'])
第 1 步 search(YokePro 负责人) -> ['c1'] YokePro 项目的负责人是张三。
第 2 步 search(张三 属于) -> ['c2'] 张三属于研发部。
第 3 步 search(研发部 报销上限) -> ['c3'] 研发部的差旅报销上限是每晚 800 元。
{'answer': '每晚 800 元', 'steps': 4, 'cite': ['c1', 'c2', 'c3'], '非法引用': []}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码：一次关键词检索 top2
print(keyword_search("YokePro 负责人 所在部门 报销上限"))
```

- A. ['c1', 'c2']
- B. ['c1', 'c3']
- C. ['c3', 'c4']

<details><summary>答案与解析</summary>

**正确答案：B**。c1 命中 YokePro 和负责人得 2 分；c3、c4 都只命中"报销上限"得 1 分，同分按 id 排，c3 在前。c2 一个词都没命中。

</details>

### 2. 先作答

"把所有部门的报销制度对比总结一下"，最适合哪种方案？

- A. 普通 RAG top 5
- B. GraphRAG 的 Global Search（社区摘要 map-reduce）
- C. 只用 BM25

<details><summary>答案与解析</summary>

**正确答案：B**。全局总结类问题需要覆盖大量文档，top 5 不够；社区摘要提前做好了聚合。

</details>

### 3. 先作答

Agentic RAG 里最不能少的护栏是？

- A. 更长的系统提示词
- B. 最大步数、超时和 token 预算
- C. 更高的 temperature

<details><summary>答案与解析</summary>

**正确答案：B**。模型可能一直搜下去或越搜越偏，必须有步数和预算上限，到了上限就收尾或回答不知道。

</details>

### 4. 先作答

GraphRAG 相比普通 RAG 最大的代价在哪？

- A. 检索时要用 GPU
- B. 入库时每个切片都要调 LLM 抽取实体关系，成本高，图还要维护
- C. 不能引用来源

<details><summary>答案与解析</summary>

**正确答案：B**。建图要对每个切片调 LLM，文档更新后要增量维护图，实体合并也容易出错。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. GraphRAG 怎么工作？</summary>

入库时 LLM 抽取实体关系建图并聚社区写摘要；局部问题从实体出发沿边多跳，全局问题对社区摘要做 map-reduce。

</details>

<details><summary>2. Agentic RAG 和普通 RAG 的区别？</summary>

普通 RAG 一次检索一次生成；Agentic RAG 把检索做成工具，模型多轮决定搜什么、何时停，要配步数、超时、预算和引用校验。

</details>

## 动手任务

在今天的代码上：① 给 `TRIPLES` 加一条（李四，所属部门，市场部）和（YokeLite，负责人，李四），用 `graph_walk` 回答"YokeLite 负责人所在部门的报销上限"；② 把 `SCRIPT` 改成模型一直输出 search，确认 `max_steps=3` 时返回"不知道"。交付：代码 + 两段输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 GraphRAG 和 Agentic RAG（粘贴代码）。请你扮演架构评审，给我 3 个业务场景（比如公司制度问答、供应链关系查询、法律案件分析），每次一个，让我判断用普通 RAG、GraphRAG 还是 Agentic RAG，并说出代价；我答完你追问一个反例，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 152 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day151](../Day151/README.md) ｜ [总目录](../INDEX.md) ｜ [Day153 →](../Day153/README.md)
