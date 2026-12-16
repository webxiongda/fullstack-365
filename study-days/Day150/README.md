# Day 150 · 忠实度与答案相关性：LLM-as-Judge

> 第 22 周 · RAG 评测与优化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-19（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 LLM-as-Judge 算忠实度和答案相关性：拆结论、逐条评审、解析 JSON、处理坏输出，并说清评审模型的偏差和校准方法

**为什么值得学**：检索指标只能说明"资料找对了"，答案有没有编、有没有跑题要靠生成指标；M22 要交忠实度数字，面试也常问"LLM 当评委靠谱吗"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 忠实度怎么算？
2. LLM-as-Judge 有哪些偏差，怎么让它可信？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| LLM-as-Judge | 用一个大模型按评分规则给另一个模型的输出打分 |
| 忠实度 faithfulness | 答案里的结论有几成能被给定资料支持，衡量有没有编 |
| 答案相关性 answer relevancy | 答案是不是在回答这个问题，衡量有没有跑题 |
| 结论拆分 claim | 把答案拆成一条条能单独判断对错的陈述 |
| 评分规则 rubric | 写给评审模型的打分标准，越具体越稳定 |
| 一致率 | 评审模型和人工标注结果相同的比例，用来校准评审 |

**结论**：**忠实度 = 被资料支持的结论数 / 结论总数**，衡量幻觉；**答案相关性**衡量答非所问。两者都用 LLM 评审，但评审本身会出错，所以要：二元判断而不是 1～10 打分、给明确规则、输出 JSON 并校验、解析失败按不通过算、定期和人工标注对一致率。

**1. 忠实度怎么算（今天代码）**

1. **拆结论**：把答案按句拆成 3 条。真实项目里让 LLM 拆，因为一句话可能包含两个结论。
2. **逐条评审**：每条结论 + 资料发给评审模型，问"资料是否支持这条结论"，只能回答 supported / unsupported。
3. **算分**：今天 3 条里"赠送优惠券"资料没提，忠实度 = 2/3 = 0.67。

注意第 2 条结论的评审输出带了 markdown 围栏 ```` ```json ````，第 3 条第一次输出了"好的，我认为……"这种非 JSON。代码先剥围栏再解析，解析失败重试一次，还失败就**按不通过算**。评审出错时宁严勿松，不然坏输出会把分数抬高。真实项目里用第 18 周的结构化输出（JSON Schema）能大幅减少格式问题。

**2. 答案相关性怎么算**：Ragas 的做法是让模型**根据答案反推几个问题**，再算这些问题和原问题的 Embedding 相似度平均值。答案切题，反推出来的问题就和原问题很像。今天代码里切题答案得 0.623，跑题答案得 0.141。注意它**不管答案对不对**，只管切不切题，所以要和忠实度一起看。

**3. 四个常用的 RAG 指标（Ragas 的分法）**

| 指标 | 输入 | 回答的问题 |
| --- | --- | --- |
| Context Recall | 标准答案 + 检索片段 | 需要的资料都找到了吗 |
| Context Precision | 问题 + 检索片段 | 找到的资料里有用的排在前面吗 |
| Faithfulness | 答案 + 检索片段 | 答案有没有编 |
| Answer Relevancy | 问题 + 答案 | 答案有没有跑题 |

有标准答案时，还可以加**正确性**（答案和标准答案是否一致）。忠实度高不代表正确：资料本身过期了，答案忠实于资料也是错的。

**4. 评审模型的偏差和对策**

| 偏差 | 表现 | 对策 |
| --- | --- | --- |
| 打分漂移 | 1～10 分时同一答案这次 7 分下次 8 分 | 改成二元判断或 3 档，temperature 设 0 |
| 位置偏差 | 两两比较时偏爱放在前面的 | 交换顺序各评一次，两次一致才算 |
| 长度偏差 | 偏爱更长、更"完整"的答案 | 规则里写明"长度不加分" |
| 自我偏好 | 偏爱同一家族模型生成的答案 | 评审用不同厂商或更强的模型 |
| 随机性 | 边界情况结果摇摆 | 评 3 次取多数（今天代码的投票） |

**5. 评审也要被评测**：抽 50～100 条让人工标注，算评审模型和人的一致率，低于 85%～90% 就改规则或换模型。规则改了要重新对一致率。评审成本也不低：每题拆出 3～5 条结论，每条一次调用，用便宜模型做初筛、只把边界情况交给强模型。

**在 YokeAgent 里**：评测脚本里的 Judge 走模型网关（第 19 周），固定评审模型和 Prompt 版本，报告里写明"评审模型 + Prompt 版本 + 一致率"，换评审模型时先重测一致率。

**面试这样答：**生成质量我主要看忠实度和答案相关性。忠实度是把答案拆成独立结论，逐条让评审模型判断资料是否支持，支持数除以总数；相关性是让模型根据答案反推问题，算和原问题的相似度。LLM 评审有打分漂移、位置偏差、长度偏差和自我偏好，所以我用二元判断、temperature 0、明确规则、JSON 输出并校验，解析失败按不通过算，评审用不同厂商的模型，边界情况多次投票。最重要的是用人工标注集校准，一致率达标才信它的分数。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day94_llm_judge.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 150        # 打开这一天
node study-days/day.js 150 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day94_llm_judge.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 21 | `def fake_judge()` |
| 24 | `def parse_verdict()` |
| 31 | `def judge_claim()` |
| 39 | `def embed()` |
| 46 | `def answer_relevancy()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# LLM-as-Judge：忠实度（答案里的每条结论是否被资料支持）+ 答案相关性（答案是否在回答这个问题）
import hashlib, json, math, re
from collections import Counter
```

#### 第 2 段 · 原文件第 5～7 行

```python
CONTEXT = "[1] VIP 用户 30 天内可退款。[2] 退款原路退回，5 个工作日内到账。"
QUESTION = "VIP 退款多久到账？"
ANSWER = "VIP 用户 30 天内可以退款。退款 5 个工作日内到账。退款会额外赠送优惠券。"
```

#### 第 3 段 · 原文件第 9～12 行

```python
JUDGE_PROMPT = """你是严格的评审。只根据<资料>判断<结论>是否被支持，不要用你自己的知识。
输出 JSON：{{"verdict": "supported" 或 "unsupported", "reason": "一句话"}}
<资料>{context}</资料>
<结论>{claim}</结论>"""
```

#### 第 4 段 · 原文件第 14～22 行

````python
# 假评审模型：按调用顺序返回脚本化输出，其中故意混入带 markdown 围栏的、格式坏掉的输出
SCRIPT = iter([
    '{"verdict": "supported", "reason": "[1] 写了 30 天"}',
    '```json\n{"verdict": "supported", "reason": "[2] 写了 5 个工作日"}\n```',
    '好的，我认为这条不被支持',                               # 第一次格式坏了，要重试
    '{"verdict": "unsupported", "reason": "资料没提优惠券"}',
])
def fake_judge(prompt: str) -> str:
    return next(SCRIPT)
````

#### 第 5 段 · 原文件第 24～29 行

````python
def parse_verdict(raw: str) -> dict:
    raw = re.sub(r"^```(json)?|```$", "", raw.strip(), flags=re.M).strip()
    data = json.loads(raw)
    if data.get("verdict") not in {"supported", "unsupported"}:
        raise ValueError("verdict 取值非法")
    return data
````

#### 第 6 段 · 原文件第 31～37 行

```python
def judge_claim(claim: str, retries: int = 2) -> dict:
    for attempt in range(1, retries + 1):
        try:
            return parse_verdict(fake_judge(JUDGE_PROMPT.format(context=CONTEXT, claim=claim))) | {"attempt": attempt}
        except (json.JSONDecodeError, ValueError):
            continue
    return {"verdict": "unsupported", "reason": "评审输出无法解析", "attempt": retries}   # 解析失败按不通过算，宁严勿松
```

#### 第 7 段 · 原文件第 39～44 行

```python
def embed(t: str, dim: int = 64) -> list[float]:
    v = [0.0] * dim
    for i in range(len(t) - 1):
        v[int(hashlib.md5(t[i:i + 2].encode()).hexdigest(), 16) % dim] += 1
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]
```

#### 第 8 段 · 原文件第 46～49 行

```python
def answer_relevancy(question: str, generated: list[str]) -> float:
    # 思路同 Ragas：让模型根据答案反推几个问题，和原问题越像，说明答案越切题
    q = embed(question)
    return sum(sum(a * b for a, b in zip(q, embed(g))) for g in generated) / len(generated)
```

#### 第 9 段 · 原文件第 51～56 行

```python
claims = [s for s in re.split(r"(?<=。)", ANSWER) if s]
results = [judge_claim(c) for c in claims]
for c, r in zip(claims, results):
    print(r["verdict"], f"(第 {r['attempt']} 次)", c, "|", r["reason"])
supported = sum(r["verdict"] == "supported" for r in results)
print(f"忠实度 = {supported}/{len(claims)} = {supported / len(claims):.2f}")
```

#### 第 10 段 · 原文件第 58～62 行

```python
# 假模型根据两个不同答案反推出的问题（真实项目里同样是一次 LLM 调用）
on_topic = ["VIP 退款多久能到账？", "VIP 的退款几天到账？", "退款到账要多久？"]
off_topic = ["VIP 有什么权益？", "优惠券怎么用？", "怎么开发票？"]
print("相关性（切题答案）:", round(answer_relevancy(QUESTION, on_topic), 3))
print("相关性（跑题答案）:", round(answer_relevancy(QUESTION, off_topic), 3))
```

#### 第 11 段 · 原文件第 64～65 行

```python
votes = Counter(["supported", "unsupported", "supported"])   # 同一条结论评 3 次取多数，降低评审的随机性
print("3 次投票:", dict(sorted(votes.items())), "->", votes.most_common(1)[0][0])
```

### 参考输出（你的程序最后应该打印出这些）

```text
supported (第 1 次) VIP 用户 30 天内可以退款。 | [1] 写了 30 天
supported (第 1 次) 退款 5 个工作日内到账。 | [2] 写了 5 个工作日
unsupported (第 2 次) 退款会额外赠送优惠券。 | 资料没提优惠券
忠实度 = 2/3 = 0.67
相关性（切题答案）: 0.623
相关性（跑题答案）: 0.141
3 次投票: {'supported': 2, 'unsupported': 1} -> supported
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码：3 条结论，第 3 条"赠送优惠券"资料里没有
print(f"{supported / len(claims):.2f}")
```

- A. 1.00
- B. 0.67
- C. 0.33

<details><summary>答案与解析</summary>

**正确答案：B**。2 条被支持，2/3 = 0.67。

</details>

### 2. 先作答

评审模型连续 2 次都没输出合法 JSON，今天代码怎么处理？

- A. 跳过这条结论，不计入分母
- B. 按 unsupported 计入，宁严勿松
- C. 按 supported 计入

<details><summary>答案与解析</summary>

**正确答案：B**。跳过或算通过都会让分数虚高，评审出错时按不通过算更安全。

</details>

### 3. 先作答

答案是"VIP 有专属客服和免运费券"，问题是"VIP 退款多久到账"。资料里确实写了专属客服和免运费券。哪个指标会低？

- A. 忠实度
- B. 答案相关性
- C. 两个都高

<details><summary>答案与解析</summary>

**正确答案：B**。内容都有出处，忠实度高；但完全没回答到账时间，相关性低。

</details>

### 4. 先作答

让 LLM 两两比较 A、B 两个答案，怎么减少位置偏差？

- A. 总是把好的放前面
- B. 交换顺序各评一次，两次一致才算数
- C. 让答案更长

<details><summary>答案与解析</summary>

**正确答案：B**。评审模型常偏爱第一个，交换顺序后结论仍一致才可信。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 忠实度怎么算？</summary>

把答案拆成独立结论，逐条让评审模型判断是否被检索资料支持，支持数 / 结论总数。

</details>

<details><summary>2. LLM-as-Judge 有哪些偏差，怎么让它可信？</summary>

打分漂移、位置偏差、长度偏差、自我偏好；用二元判断、temperature 0、明确规则、换厂商模型、多次投票，并和人工标注对一致率。

</details>

## 动手任务

在今天的代码上：① 写一个 `split_claims` 的改进版：遇到"，并且"或"；"时也拆成两条结论；② 准备 6 条结论，自己当"人工标注"写下 supported / unsupported，再和 `fake_judge` 脚本化的结果比，算出一致率；③ 让一致率故意低于 80%，打印一行"评审不可信，需要改规则"。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 LLM-as-Judge，实现了忠实度和答案相关性的计算（粘贴代码和评审 Prompt）。请你扮演评测负责人，挑我评审 Prompt 的毛病：每次指出一个可能导致评审不准的地方（比如规则模糊、没说怎么处理部分支持），问我怎么改，等我回答后再指出下一个，不要直接给改好的 Prompt。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 150 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day149](../Day149/README.md) ｜ [总目录](../INDEX.md) ｜ [Day151 →](../Day151/README.md)
