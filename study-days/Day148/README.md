# Day 148 · 评测集怎么建

> 第 22 周 · RAG 评测与优化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-17（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能建一份可用的 RAG 评测集：题目从哪来、每题存哪些字段、覆盖哪些题型，并用脚本做自动体检和稳定切分

**为什么值得学**：没有评测集，所有 RAG 优化都是"感觉变好了"；面试官问"你怎么证明效果提升"，评测集就是答案的起点，M22 要交 50 题

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. RAG 评测集每道题要存哪些字段？
2. 评测集的题从哪里来、覆盖哪些题型？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 评测集 eval set | 一批固定的问题 + 标准答案 + 应命中的资料，每次改动后都拿它重跑打分 |
| gold / 标注 | 人确认过的"正确答案"和"应该被检索到的片段" |
| 题型 / 切面 | 按难度和场景给题目分类：单跳、多跳、无答案、口语改写等 |
| dev / test 切分 | dev 集日常调参用，test 集只在发版前看，防止调参调到"背答案" |
| 合成数据 | 让 LLM 根据切片出题，再由人审核修改 |
| JSONL | 每行一个 JSON 对象的文件格式，方便追加和 diff |

**结论**：评测集是 RAG 的"单元测试"。起步 **50～100 题**就够用，关键是**覆盖真实问法和各种题型**，每题都有人确认过的 gold。题目来源按价值排序：**线上真实问题 > 业务专家出题 > LLM 合成后人工审**。

**1. 每道题存什么**

| 字段 | 用途 | 例子 |
| --- | --- | --- |
| question | 用户会怎么问，越像真实口吻越好 | VIP 退款后多久到账？ |
| answer | 标准答案，给正确性和忠实度打分用 | 30 天内可退，5 个工作日到账 |
| gold | 应命中的片段，给 recall / MRR 用 | ["c1", "c3"] |
| kind | 题型，出报告时按题型拆分看 | 多跳 |
| source | 题目来源，线上题的权重更高 | 线上日志 |
| tenant / kb | 多租户场景下这题属于哪个知识库 | acme / 财务制度 |

**一个关键细节**：gold 如果只存 chunk_id，换了切片策略 id 全变，评测集就废了。更稳的做法是存 **doc_id + 关键原文**（或字符区间），评测时再判断"哪个切片包含这段原文"。M22 对比两种切法就必须这样做（第 153 天的代码就是按内容判定命中）。

**2. 题型要覆盖哪些**

| 题型 | 考什么 | 建议占比 |
| --- | --- | --- |
| 单跳事实 | 一个片段就能答 | 40% |
| 口语 / 同义改写 | "买错了能退吗"对"无理由退款" | 20% |
| 多跳 | 要两个以上片段拼起来 | 15% |
| 无答案 | 知识库里没有，期望回答"不知道" | 15% |
| 表格 / 数字 / 时效 | 表格里的值、新旧版本制度 | 10% |

多租户平台再加一类**越权题**：用 A 租户的身份问 B 租户才有的内容，期望"不知道"。

**3. LLM 合成题要人审**：看今天代码的输出，LLM 照着切片出的题是"密码输错 5 次锁定 15 分钟是真的吗？"，几乎照抄原文，检索当然能命中，分数虚高。人工要改成用户口吻（"账号怎么突然登不上了"），并补上多跳和无答案题。合成题适合快速凑出覆盖面，不能代替线上真实问题。

**4. 自动体检**：评测集本身也会有 bug。今天的 `lint` 查出两类：q6 和 q5 重复（重复题会让某类题权重虚高）；q7 的 gold 指向不存在的 c9（文档更新后切片 id 变了）。其他常见检查：有答案的题必须有 gold、题型分布是否失衡、答案是否过期。体检放进 CI，评测集改动也要过检查。

**5. dev / test 切分**：日常调 chunk_size、阈值只看 dev；test 只在发版前看一次，防止反复对着同一批题调参导致过拟合。切分用**稳定哈希**（sha1(id) 取模），不要用 `random` 或内置 `hash()`，后者每次进程启动结果都可能不同（第 185 天讲过的 PYTHONHASHSEED）。

**6. 版本管理**：评测集用 JSONL 存在仓库里（`evals/kb_v1.jsonl`），每次改动走 PR，报告里写明评测集版本。线上发现答错的问题，修好后**把它加进评测集**，这就是回归测试。

```
{"id": "q3", "question": "VIP 退款后多久到账？", "answer": "30 天内可退，5 个工作日到账",
 "gold": [{"doc": "refund.pdf", "quote": "VIP 用户 30 天内可退款"}, {"doc": "refund.pdf", "quote": "5 个工作日到账"}],
 "kind": "多跳", "source": "人工"}
```

**在 YokeAgent 里**：每个知识库可以挂一份评测集，后台改了切片或检索配置后，一键跑评测出报告（M22）；线上被用户点"踩"的问题自动进入待标注池。

**面试这样答：**我先建 50～100 题的评测集，来源优先线上真实问题，其次业务专家，LLM 合成的题必须人工改成真实口吻。每题存问题、标准答案、应命中的资料和题型，gold 存文档加原文片段而不是切片 id，这样换切法也能复用。题型覆盖单跳、改写、多跳、无答案、表格，多租户再加越权题。评测集本身做自动体检，按稳定哈希切 dev 和 test，用 JSONL 放在仓库里做版本管理，线上答错的题修好后加进去做回归。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day92_build_evalset.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 148        # 打开这一天
node study-days/day.js 148 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day92_build_evalset.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `class Case` |
| 18 | `def fake_llm_generate()` |
| 34 | `def lint()` |
| 47 | `def split()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 评测集怎么建：从切片生成候选题 → 人工标注 gold → 自动体检（缺字段、gold 不存在、重复、分布）→ 稳定切分 dev / test
import hashlib, json
from collections import Counter
from dataclasses import asdict, dataclass
```

#### 第 2 段 · 原文件第 6～7 行

```python
CHUNKS = {"c1": "VIP 用户 30 天内可退款", "c2": "普通用户 7 天内可无理由退款", "c3": "退款原路退回，5 个工作日到账",
          "c4": "电子发票付款后 24 小时开出", "c5": "密码输错 5 次锁定 15 分钟"}
```

#### 第 3 段 · 原文件第 9～16 行

```python
@dataclass
class Case:
    id: str
    question: str
    answer: str                # 标准答案（给忠实度 / 正确性打分用）
    gold: list[str]            # 应该命中的片段 id（给 recall / MRR 用）
    kind: str                  # 单跳 / 多跳 / 口语改写 / 无答案
    source: str = "人工"        # 人工 / 线上日志 / LLM 生成后人工审
```

#### 第 4 段 · 原文件第 18～20 行

```python
def fake_llm_generate(chunk_id: str, text: str) -> dict:
    # 假模型：真实项目里让 LLM 针对每个切片出一道题，再由人审核；这里按脚本返回
    return {"question": f"{text.split('，')[0]}是真的吗？", "answer": text, "gold": [chunk_id]}
```

#### 第 5 段 · 原文件第 22～32 行

```python
cases = [
    Case("q1", "VIP 多久内能退款？", "30 天内", ["c1"], "单跳"),
    Case("q2", "我是普通会员，买错了还能退吗", "7 天内可无理由退款", ["c2"], "口语改写", "线上日志"),
    Case("q3", "VIP 退款后多久到账？", "30 天内可退，5 个工作日到账", ["c1", "c3"], "多跳"),
    Case("q4", "公司年会在哪里举办？", "不知道", [], "无答案"),
    Case("q5", "发票多久开出？", "24 小时内", ["c4"], "单跳"),
    Case("q6", "发票多久开出？", "24 小时内", ["c4"], "单跳"),            # 故意重复
    Case("q7", "账号被锁怎么办？", "15 分钟后自动解锁", ["c9"], "单跳"),    # 故意写错 gold
]
gen = fake_llm_generate("c5", CHUNKS["c5"])
cases.append(Case("q8", gen["question"], gen["answer"], gen["gold"], "单跳", "LLM 生成后人工审"))
```

#### 第 6 段 · 原文件第 34～45 行

```python
def lint(cases: list[Case]) -> list[str]:
    problems, seen = [], {}
    for c in cases:
        if any(g not in CHUNKS for g in c.gold):
            problems.append(f"{c.id}: gold 片段不存在 {c.gold}")
        if c.kind != "无答案" and not c.gold:
            problems.append(f"{c.id}: 有答案的题必须标 gold")
        key = c.question.strip().rstrip("？?")
        if key in seen:
            problems.append(f"{c.id}: 和 {seen[key]} 重复")
        seen.setdefault(key, c.id)
    return problems
```

#### 第 7 段 · 原文件第 47～49 行

```python
def split(case_id: str) -> str:
    # 用稳定哈希切分，换机器、换顺序结果都一样；不要用 random 或内置 hash()
    return "test" if int(hashlib.sha1(case_id.encode()).hexdigest(), 16) % 10 < 3 else "dev"
```

#### 第 8 段 · 原文件第 51～58 行

```python
print("LLM 生成的题:", gen["question"], "（照抄原文，要人工改写成用户口吻）")
for p in lint(cases):
    print("体检:", p)
clean = [c for c in cases if c.id not in {"q6", "q7"}]
print("题型分布:", dict(sorted(Counter(c.kind for c in clean).items())))
print("来源分布:", dict(sorted(Counter(c.source for c in clean).items())))
print("切分:", {c.id: split(c.id) for c in clean})
print("一行 JSONL:", json.dumps(asdict(clean[2]), ensure_ascii=False))
```

### 参考输出（你的程序最后应该打印出这些）

```text
LLM 生成的题: 密码输错 5 次锁定 15 分钟是真的吗？ （照抄原文，要人工改写成用户口吻）
体检: q6: 和 q5 重复
体检: q7: gold 片段不存在 ['c9']
题型分布: {'单跳': 3, '口语改写': 1, '多跳': 1, '无答案': 1}
来源分布: {'LLM 生成后人工审': 1, '人工': 4, '线上日志': 1}
切分: {'q1': 'dev', 'q2': 'dev', 'q3': 'test', 'q4': 'dev', 'q5': 'dev', 'q8': 'dev'}
一行 JSONL: {"id": "q3", "question": "VIP 退款后多久到账？", "answer": "30 天内可退，5 个工作日到账", "gold": ["c1", "c3"], "kind": "多跳", "source": "人工"}
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 今天代码：lint(cases) 查出了几个问题？

- A. 1 个
- B. 2 个：q6 重复、q7 的 gold 不存在
- C. 0 个

<details><summary>答案与解析</summary>

**正确答案：B**。输出两行体检结果："q6: 和 q5 重复"和"q7: gold 片段不存在 ['c9']"。

</details>

### 2. 先作答

为什么评测集的 gold 最好存"文档 + 原文片段"而不是 chunk_id？

- A. chunk_id 太长
- B. 换切片策略后 chunk_id 全变，按原文内容判定命中才能复用
- C. 数据库不支持存 id

<details><summary>答案与解析</summary>

**正确答案：B**。对比不同切法时，切片 id 不一样，只有按内容判定才能用同一份评测集。

</details>

### 3. 先作答

dev / test 切分为什么不用 random.random() &lt; 0.3？

- A. random 太慢
- B. 每次运行结果不同，题目在两个集合间乱跳，报告不可复现
- C. random 不能生成小数

<details><summary>答案与解析</summary>

**正确答案：B**。切分必须稳定，用 sha1(id) 取模这种确定的哈希；内置 hash() 对字符串也会随进程变化。

</details>

### 4. 先作答

完全由 LLM 根据切片生成的题目，最大的问题是？

- A. 题目太难
- B. 措辞照抄原文，检索很容易命中，分数虚高
- C. 不能生成中文

<details><summary>答案与解析</summary>

**正确答案：B**。真实用户的说法和文档差别很大，照抄原文的题测不出改写和同义召回的能力。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. RAG 评测集每道题要存哪些字段？</summary>

问题、标准答案、应命中的资料（文档 + 原文片段）、题型、来源，多租户场景再加所属知识库。

</details>

<details><summary>2. 评测集的题从哪里来、覆盖哪些题型？</summary>

线上真实问题优先，其次业务专家，LLM 合成要人审；覆盖单跳、口语改写、多跳、无答案、表格数字，多租户加越权题。

</details>

## 动手任务

在今天的代码上：① 把 `gold` 改成 `[{"doc": ..., "quote": ...}]` 结构，`lint` 改成检查 quote 是否真的出现在某个切片里；② 补 2 道题：一道越权题（kind=越权，期望"不知道"），一道表格题；③ 输出题型分布。交付：代码 + 输出 + 你自己为 YokeAgent 知识库写的前 10 道真实问题（JSONL）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了怎么建 RAG 评测集（粘贴代码和我写的 10 道题）。请你扮演做过搜索评测的工程师，逐题审核我的评测集：每次只挑一道，指出它的问题（太像原文、gold 不全、题型重复、答案模糊等），让我自己改；我改完再看下一道。不要直接帮我改写题目。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 148 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day147](../Day147/README.md) ｜ [总目录](../INDEX.md) ｜ [Day149 →](../Day149/README.md)
