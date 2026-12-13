# Day 158 · Evaluator：结果验证

> 第 23 周 · 规划与反思 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-20（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能写出分层的 Evaluator：结构校验 → 业务规则 → 评分，结果不合格时给出可执行的失败原因

**为什么值得学**："模型说完成了"不等于真的完成了；M23 的验收标准就是 Evaluator 判断是否完成，面试里能讲清 Evaluator 怎么设计、怎么防止误判，是区分 Demo 和平台的关键

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Evaluator 怎么设计？
2. 怎么让 LLM-as-Judge 更可靠？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Evaluator 评估器 | 任务做完后专门负责验收的一环，判断结果是否达到要求，不负责产出内容 |
| 验收标准 | 写在任务里的"怎样才算完成"，比如必须有 3 个技能、引用必须来自检索结果 |
| jsonschema | 按 JSON Schema 校验数据的 Python 库，今天用 4.26.0 版本 |
| LLM-as-Judge | 用一个模型按评分标准给结果打分（第 15 周学过），适合判断语义质量 |
| rubric 评分细则 | 给评审模型的打分说明：每一分代表什么，带正反例 |
| 误判 | 该过的没过（假阴性，白白重做）、不该过的过了（假阳性，错误结果交给用户） |

**结论**：Evaluator 让结果**可验证**。顺序按"便宜、确定"到"贵、有波动"排：**先结构校验，再业务规则，最后才用 LLM 打分**，前一层没过就不跑后面的。每一条不通过都要写成**能照着改的原因**，交给 Planner 重规划或 Executor 重做。

**1. 为什么不能信 Agent 自己说完成**：Agent 的最后一句"任务已完成"只是模型生成的一段文字。常见的假完成：漏字段、引用编造的来源、数字算错、只做了一半却标记 done。今天代码里的 4 个候选，A 缺字段、B 编造引用、C 内容空洞，都会自称 done。

**2. 三层检查**

| 层 | 查什么 | 怎么查 | 成本 |
| --- | --- | --- | --- |
| 结构 | 字段齐不齐、类型对不对、数量够不够 | JSON Schema / Pydantic | 几乎为 0，结果确定 |
| 规则 | 引用是否真的来自检索结果、数字能否对上、状态是否 done | 普通代码，和真实数据比对 | 很低，结果确定 |
| 语义 | 摘要是否抓住重点、回答是否切题 | LLM-as-Judge + rubric | 一次模型调用，有波动 |

**3. jsonschema 4.26.0 的用法**

```
from jsonschema import Draft202012Validator
validator = Draft202012Validator(SCHEMA)          # 编译一次，复用
for e in validator.iter_errors(data):              # 拿到全部错误，而不是遇到第一个就抛异常
    print(e.json_path, e.message)                  # 例如 $.skills ['Python'] is too short
```

`validate(data, schema)` 只抛第一个错误；做 Evaluator 要一次性拿到全部错误，所以用 `iter_errors`。如果项目里已经用 Pydantic 定义了输出模型，直接 `model_validate` 也行，效果一样。

**4. LLM-as-Judge 怎么用才靠谱**

- **换一个模型或至少换一套提示词**，避免"自己评自己"的自我偏好。
- rubric 写清每一分的含义，附 1～2 个打分示例；要求模型先写理由再给分，输出 JSON `{"reason": "...", "score": 3}`。
- 温度设 0；能用规则判断的就别交给模型。
- **评测 Evaluator 本身**：拿 50～100 条人工标注过的结果，算 Evaluator 和人的一致率，低于 85% 就调 rubric。

**5. 失败原因要能照着改**：写"引用了不存在的来源 jd_99"，而不是"质量不合格"。M23 里这条原因会直接进 Planner 的 feedback。

**6. Evaluator 和 Reflection、Reviewer 的区别**：Reflection 是生成者自己改自己；Reviewer 是过程中的同行评审，给修改意见（第 164 天）；Evaluator 站在最后，回答"这个任务算不算完成"，结论是 **pass / fail / 转人工**。三者可以同时存在。

**前端类比**：结构层是 zod 校验，规则层是 E2E 测试里的断言，语义层像设计走查，人眼判断"看起来对不对"。CI 里也是先跑 lint 和类型检查，再跑慢的 E2E。

**在 YokeAgent 里**：每个任务配置 `acceptance`（Schema + 规则 + 可选的 rubric），Run 的状态只有 Evaluator 通过才变成 `succeeded`；Evaluator 的每次判断和原因都写进 Trace，后面第 31 周做评测时直接复用。

**面试这样答：**我不把模型说的"完成了"当成完成，而是用一个独立的 Evaluator 验收。它分三层：先用 JSON Schema 校验结构，再用代码检查业务规则，比如引用必须来自检索结果、数字能对上，最后才用另一个模型按 rubric 打分，前一层不过就不跑后面。每个失败都给出能照着改的原因，交回 Planner 重规划。Evaluator 自己也要评测，用人工标注集算一致率，避免误判。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day158_evaluator.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 158        # 打开这一天
node study-days/day.js 158 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with jsonschema==4.26.0 python day158_evaluator.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 18 | `def fake_judge()` |
| 23 | `def evaluate()` |

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# Evaluator：不信 Agent 自己说"完成了"，按 结构 → 规则 → 评分 三层检查，不过就给出可执行的原因
from jsonschema import Draft202012Validator
```

#### 第 2 段 · 原文件第 4～15 行

```python
SCHEMA = {
    "type": "object",
    "required": ["summary", "skills", "citations", "status"],
    "properties": {
        "summary": {"type": "string", "minLength": 10},
        "skills": {"type": "array", "items": {"type": "string"}, "minItems": 3},
        "citations": {"type": "array", "items": {"type": "string"}, "minItems": 1},
        "status": {"enum": ["done", "partial"]},
    },
}
SOURCES = {"jd_01", "jd_02", "jd_03"}   # 这次任务真实检索到的文档 id
validator = Draft202012Validator(SCHEMA)
```

#### 第 3 段 · 原文件第 18～20 行

```python
def fake_judge(summary: str) -> int:
    # 假的 LLM-as-Judge：按评分标准打 1～5 分（真实项目用另一个模型 + 固定 rubric）
    return 4 if "LangGraph" in summary else 2
```

#### 第 4 段 · 原文件第 23～38 行

```python
def evaluate(out: dict) -> tuple[bool, list[str]]:
    # 第 1 层：结构，便宜、确定，先跑
    errs = [f"结构 {e.json_path}: {e.message}" for e in sorted(validator.iter_errors(out), key=str)]
    if errs:
        return False, errs
    # 第 2 层：业务规则，同样确定
    fake = sorted(set(out["citations"]) - SOURCES)
    if fake:
        errs.append(f"规则: 引用了不存在的来源 {fake}")
    if out["status"] != "done":
        errs.append("规则: Agent 自己标记为 partial")
    # 第 3 层：语义质量，贵且有波动，放最后
    score = fake_judge(out["summary"])
    if score < 3:
        errs.append(f"评分: {score}/5，低于阈值 3，摘要没有提到核心框架")
    return not errs, errs
```

#### 第 5 段 · 原文件第 41～54 行

```python
CANDIDATES = {
    "A 缺字段": {"summary": "要求 Python 和 RAG", "skills": ["Python"], "status": "done"},
    "B 编造引用": {"summary": "要求 Python、LangGraph、RAG 和 MCP", "skills": ["Python", "LangGraph", "RAG"],
                 "citations": ["jd_01", "jd_99"], "status": "done"},
    "C 空洞": {"summary": "要求候选人有扎实的工程能力和沟通能力", "skills": ["Python", "SQL", "沟通"],
             "citations": ["jd_02"], "status": "done"},
    "D 合格": {"summary": "要求 Python、LangGraph、RAG，半数提到 MCP", "skills": ["Python", "LangGraph", "RAG"],
             "citations": ["jd_01", "jd_03"], "status": "done"},
}
for name, out in CANDIDATES.items():
    ok, reasons = evaluate(out)
    print(f"{name}: {'通过' if ok else '不通过'}")
    for r in reasons:
        print("   -", r)
```

### 参考输出（你的程序最后应该打印出这些）

```text
A 缺字段: 不通过
   - 结构 $: 'citations' is a required property
   - 结构 $.skills: ['Python'] is too short
B 编造引用: 不通过
   - 规则: 引用了不存在的来源 ['jd_99']
C 空洞: 不通过
   - 评分: 2/5，低于阈值 3，摘要没有提到核心框架
D 合格: 通过
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，候选 B 的结果？

- A. 通过
- B. 不通过：结构错误
- C. 不通过：规则: 引用了不存在的来源 ['jd_99']

<details><summary>答案与解析</summary>

**正确答案：C**。B 结构完整，但 citations 里的 jd_99 不在 SOURCES 里，规则层拦下。

</details>

### 2. 先作答

候选 A 的 summary 也不提 LangGraph，为什么输出里没有"评分"那一条？

- A. fake_judge 出错了
- B. 结构层不通过就直接返回，后面两层不跑
- C. summary 太短被跳过

<details><summary>答案与解析</summary>

**正确答案：B**。evaluate 里结构有错误时立即 return，便宜的检查先跑，不通过就不花钱跑后面的 LLM 评分。

</details>

### 3. 看代码，猜输出

```python
from jsonschema import Draft202012Validator
v = Draft202012Validator({"type": "object", "required": ["a", "b"]})
print(len(list(v.iter_errors({}))))
```

- A. 1
- B. 2
- C. 0

<details><summary>答案与解析</summary>

**正确答案：B**。required 对每个缺失的字段各产出一个错误（实际运行输出 2），这正是用 iter_errors 而不是 validate 的原因：一次拿到全部问题，一次性交回去改。

</details>

### 4. 先作答

三层检查为什么要按"结构 → 规则 → LLM 评分"的顺序？

- A. 按字母顺序
- B. 越往后越贵、越不确定，便宜确定的先跑，不过就不浪费后面的成本
- C. LLM 评分必须最后才能读到结果

<details><summary>答案与解析</summary>

**正确答案：B**。结构和规则是确定的代码检查，几乎不花钱；LLM 评分要调模型、结果有波动，放最后。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Evaluator 怎么设计？</summary>

独立于生成者；分三层：结构校验（Schema）→ 业务规则（代码比对真实数据）→ LLM-as-Judge 按 rubric 评分，前一层不过就停；输出 pass / fail / 转人工和可执行的原因。

</details>

<details><summary>2. 怎么让 LLM-as-Judge 更可靠？</summary>

换模型或换提示词避免自评偏好；rubric 写清每一分含义并给示例；先理由后分数、温度 0；用人工标注集评测它的一致率。

</details>

## 动手任务

在今天代码基础上：① 加一个候选 E：结构和引用都对，但 `status` 是 `"partial"`，确认它被规则层拦下；② 再加一条规则："skills 里的每个技能都必须在 summary 里出现"，把失败原因写成"skills 里的 X 没在摘要中出现"；③ 让 `evaluate` 返回三种结论之一：`pass` / `fail` / `human`（评分恰好是 3 分时转人工）。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天写了一个三层 Evaluator（jsonschema 结构校验 → 业务规则 → 假的 LLM-as-Judge），代码如下（粘贴）。请你扮演评测方向的面试官，追问：为什么要分层、LLM 评委有哪些偏差、怎么知道 Evaluator 本身准不准、误判了怎么办。一次只问一个问题，我答完后点评，不要直接给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 158 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day157](../Day157/README.md) ｜ [总目录](../INDEX.md) ｜ [Day159 →](../Day159/README.md)
