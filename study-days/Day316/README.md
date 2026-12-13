# Day 316 · 场景题：Agent 输出不稳定

> 第 46 周 · 场景题冲刺 ｜ 阶段 P6 · 投递与面试
> 日期：2027-10-25（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能按"排查思路 → 定位 → 修复 → 预防"答完"Agent 输出不稳定"场景题：先分清是格式、内容还是行为不稳定，用 Trace 原始输出按失败原因分类，再逐层加降温度、宽松解析、Schema 校验与带错误重试，最后用 pass^k 做回归门禁

**为什么值得学**：场景题是 Agent 岗二面的必考题型，面试官不看你背了多少概念，看你遇到线上问题时有没有章法；"同一个问题有时对有时错"是 Agent 上线后最常见的投诉，也是 YokeAgent 评测流水线（M31）和版本管理（M33）要解决的事

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 场景题的通用答题框架？
2. Agent 输出不稳定怎么修？
3. 怎么防止输出不稳定再次上线？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 场景题 | 面试官描述一个线上问题，让你说怎么排查、怎么修、怎么防，考的是思路和经验 |
| 止血 | 先让损失停下来（回滚、降级、关功能），再慢慢查根因 |
| Structured Output | 调用时传 JSON Schema，让模型按 Schema 生成，比只要求"返回 JSON"更可靠 |
| 模型快照版本 | 带日期的固定模型版本；不带日期的别名可能被厂商悄悄换成新版本 |
| pass^k | 同一个用例连跑 k 次全部成功的概率，衡量稳不稳定 |

**结论**：所有场景题都用同一个框架回答：**排查思路（先止血、再缩小范围）→ 定位（拿证据找根因）→ 修复（按层修，每层说清收益）→ 预防（让它下次被自动发现）**。"输出不稳定"的根因通常不是一个，而是"模型本身有随机性 + 没有约束输出 + 没有校验兜底 + 变更没有回归"叠在一起，所以修复要**分层**，每加一层都重新测一次效果。

**面试官原题**：你们的工单分类 Agent 上线后，用户反馈同样的工单有时候分类正确，有时候直接报错，你怎么排查？

**1. 排查思路：先问清楚"不稳定"是哪一种**

| 类型 | 表现 | 常见根因 |
| --- | --- | --- |
| 格式不稳定 | JSON 解析失败、缺字段、多了 Markdown 代码块 | 没用 Structured Output，没有校验和重试 |
| 内容不稳定 | 格式对，但分类结果一次一个样 | 温度高、Prompt 边界模糊、上下文（RAG 召回、记忆）每次不同 |
| 行为不稳定 | 工具调用路径不同，有时多调一步、有时不调 | 工具描述重叠、停止条件不清楚 |

同时**先止血**：查最近一周的变更（Prompt 版本、模型版本、参数、依赖），有可疑变更就先回滚；解析失败的请求降级到规则分类或转人工，不要直接把报错抛给用户。

**2. 定位：拿证据，不靠猜**

- **拿原始输出**：从 Trace（M30）里捞出失败请求的原始模型输出，而不是只看"解析失败"这条日志。
- **按失败原因分类**：不是 JSON、有代码块、缺字段、枚举值不对（比如返回了英文 refund）。今天代码就是这一步：10 次里不是 JSON 4 次、枚举值不对 2 次、缺字段 2 次，只有 2 次成功。
- **按变量分组**：失败率按 Prompt 版本、模型版本、温度、租户分组，哪个维度差异最大，根因就在哪。
- **固定输入重放**：同一个输入跑 N 次算一致率，区分"模型随机性"和"输入不同"。

**3. 修复：一层层加，每层都测**

| 层 | 做法 | 今天代码的效果 |
| --- | --- | --- |
| 原样 | temperature 0.8，直接 json.loads | 2/10 |
| ① 降温度 | 分类、抽取这类任务用 0 或接近 0 | 4/10 |
| ② 宽松解析 | 去掉代码块等常见包装再解析 | 7/10 |
| ③ 校验 + 带错误重试 | Pydantic / JSON Schema 校验字段和枚举值，失败时把错误原因回传给模型重试 1 次 | 10/10 |

真实项目里，第 ② 层之前还应该加 **Structured Output**：传 JSON Schema 并开启严格模式，模型在生成时就被约束，大部分格式问题直接消失（以你使用的模型和 SDK 文档为准，openai 3.66.0 里是 response_format 的 json_schema 类型）。还要**锁定模型快照版本**，不用会被厂商悄悄更新的别名。注意温度为 0 也**不保证完全确定**，GPU 并行计算和批处理都会带来细微差异，所以校验和重试这层不能省。

**4. 预防：让下次自动发现**

- **回归门禁**：评测集里每个用例跑 k 次，要求 pass^k 达标，而不是"跑一次过了就行"（第 31 周）。今天代码最后用 pass^5 做门禁。
- **变更走版本管理**：Prompt 和模型版本变更走 M33 的灰度发布，先 5% 流量，看解析失败率再放量。
- **线上监控**：解析失败率、重试率做成指标，超过阈值告警；重试率上涨本身就是"模型行为变了"的早期信号。

**追问链**：temperature=0 为什么还会不一样？→ 厂商不保证确定性，并行计算的浮点误差、批处理都会影响 → 重试会不会让成本翻倍？→ 只对校验失败重试、限 1 次、监控重试率，Structured Output 之后重试率一般很低 → 内容不稳定（分类一次一个样）怎么办？→ 收紧类别定义，Prompt 里给边界例子（few-shot），模糊的样本让模型输出"不确定"转人工，而不是强行选一个。

**今天的代码**：假模型按调用次数轮流返回几种"线上真实见过"的输出，温度高时 5 种，温度低时 3 种，所以输出是确定的、能稳定复现。先跑 10 次按失败原因分类（定位），再逐层加修复，成功率从 2/10 → 4/10 → 7/10 → 10/10，最后用 pass^5 做门禁，结果 PASS。

**面试这样答：**我会先分清是格式、内容还是行为不稳定，同时检查最近的 Prompt 和模型版本变更，可疑就先回滚，解析失败的请求降级到规则或人工。定位时从 Trace 里捞失败请求的原始输出，按失败原因分类，再按 Prompt 版本、模型版本分组看失败率。修复分层做：分类任务降温度、用 Structured Output 约束、锁定模型快照版本，解析后用 Schema 校验，失败带错误原因重试一次。预防靠评测集上的 pass^k 回归门禁、灰度发布和解析失败率告警。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day316_unstable.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 316        # 打开这一天
node study-days/day.js 316 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day316_unstable.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `def fake_llm()` |
| 26 | `def validate()` |
| 40 | `def run()` |
| 47 | `# 1.` |
| 55 | `# 2.` |
| 63 | `# 3.` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 场景题：同一个工单分类 Agent，有时返回合法 JSON，有时带代码块、缺字段、甚至一段解释。复现 → 定位 → 修复
import json
from collections import defaultdict
```

#### 第 2 段 · 原文件第 5～12 行

````python
# 假模型：按调用次数轮流返回几种"线上真实见过"的输出，温度越高花样越多（输出确定，方便复现）
VARIANTS = {
    "high": ['{"category": "退款", "priority": "P1"}', '```json\n{"category": "退款", "priority": "P1"}\n```',
             '{"category": "退款"}', '这是一个退款问题，优先级较高。', '{"category": "refund", "priority": "P1"}'],
    "low": ['{"category": "退款", "priority": "P1"}', '```json\n{"category": "退款", "priority": "P1"}\n```',
            '{"category": "退款"}'],
}
calls = defaultdict(int)
````

#### 第 3 段 · 原文件第 15～20 行

```python
def fake_llm(prompt: str, temp: str, feedback: str = "") -> str:
    if feedback:                     # 带上校验错误重试时，假模型按要求改正
        return '{"category": "退款", "priority": "P1"}'
    i = calls[temp]
    calls[temp] += 1
    return VARIANTS[temp][i % len(VARIANTS[temp])]
```

#### 第 4 段 · 原文件第 23 行

```python
CATS, PRIS = {"退款", "物流", "账号"}, {"P0", "P1", "P2"}
```

#### 第 5 段 · 原文件第 26～37 行

````python
def validate(text: str, lenient: bool) -> tuple[dict | None, str]:
    if lenient:                      # 宽松解析：去掉 Markdown 代码块
        text = text.strip().removeprefix("```json").removesuffix("```").strip()
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return None, "不是 JSON"
    if data.get("category") not in CATS:
        return None, f"category 必须是 {sorted(CATS)} 之一"
    if data.get("priority") not in PRIS:
        return None, "缺少 priority 或取值不对"
    return data, "ok"
````

#### 第 6 段 · 原文件第 40～44 行

```python
def run(temp: str, lenient: bool, retry: bool) -> bool:
    data, err = validate(fake_llm("工单：我要退款", temp), lenient)
    if data is None and retry:      # 把错误原因回传给模型重试一次，最多一次
        data, err = validate(fake_llm("工单：我要退款", temp, feedback=err), lenient)
    return data is not None
```

#### 第 7 段 · 原文件第 47～53 行

```python
# 1. 复现 + 定位：同一输入跑 10 次，按失败原因分类（线上就是按 Trace 里的原始输出分类）
print("== 复现：temperature=0.8，原样 json.loads ==")
reasons = defaultdict(int)
for _ in range(10):
    reasons[validate(fake_llm("工单：我要退款", "high"), lenient=False)[1]] += 1
for r, n in sorted(reasons.items(), key=lambda kv: (-kv[1], kv[0])):
    print(f"{r}：{n} 次")
```

#### 第 8 段 · 原文件第 55～61 行

```python
# 2. 修复：一层层加，每加一层都重新跑 10 次看效果
print("== 修复：逐层加 ==")
for name, temp, lenient, retry in [("原样", "high", False, False), ("+ 降温度", "low", False, False),
                                   ("+ 宽松解析", "low", True, False), ("+ 校验失败带错误重试", "low", True, True)]:
    calls.clear()
    ok = sum(run(temp, lenient, retry) for _ in range(10))
    print(f"{name}：{ok}/10")
```

#### 第 9 段 · 原文件第 63～66 行

```python
# 3. 预防：同一用例连跑 k 次全部成功才算稳定（pass^k），放进回归门禁
calls.clear()
k_ok = all(run("low", True, True) for _ in range(5))
print(f"回归门禁 pass^5：{'PASS' if k_ok else 'FAIL'}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 复现：temperature=0.8，原样 json.loads ==
不是 JSON：4 次
category 必须是 ['物流', '账号', '退款'] 之一：2 次
ok：2 次
缺少 priority 或取值不对：2 次
== 修复：逐层加 ==
原样：2/10
+ 降温度：4/10
+ 宽松解析：7/10
+ 校验失败带错误重试：10/10
回归门禁 pass^5：PASS
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# 复现阶段，10 次里"不是 JSON"出现了几次？
```

- A. 2 次
- B. 4 次
- C. 6 次

<details><summary>答案与解析</summary>

**正确答案：B**。高温度下 5 种输出轮流出现，带代码块的和纯文字解释的两种都不是合法 JSON，10 次里各 2 次，共 4 次。

</details>

### 2. 先作答

# 加了"宽松解析"之后为什么还是 7/10？

- A. 宽松解析有 bug
- B. 剩下 3 次是缺 priority 字段，去掉代码块也解决不了，要靠校验 + 带错误重试
- C. 温度还不够低

<details><summary>答案与解析</summary>

**正确答案：B**。低温度下的 3 种输出里有一种缺字段，只有校验出错误并回传给模型重试才能修好。

</details>

### 3. 先作答

temperature 设成 0 之后，还需要校验和重试吗？

- A. 不需要，输出已经完全确定
- B. 需要，温度为 0 也不保证完全确定，模型版本变化也会改变输出
- C. 只在流式输出时需要

<details><summary>答案与解析</summary>

**正确答案：B**。厂商不保证确定性，校验是最后一道兜底。

</details>

### 4. 先作答

下面哪项属于"预防"而不是"修复"？

- A. 把解析失败的错误回传给模型重试
- B. 评测集上用 pass^k 做回归门禁，Prompt 变更走灰度
- C. 去掉输出里的代码块

<details><summary>答案与解析</summary>

**正确答案：B**。预防是让同类问题下次被自动发现或者根本进不了线上。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 场景题的通用答题框架？</summary>

排查思路（先止血、缩小范围）→ 定位（拿证据找根因）→ 修复（分层修，每层说收益）→ 预防（回归、灰度、监控告警）。

</details>

<details><summary>2. Agent 输出不稳定怎么修？</summary>

分类类任务降温度；Structured Output 约束；锁定模型快照版本；Schema 校验 + 带错误原因重试 1 次；失败降级到规则或人工。

</details>

<details><summary>3. 怎么防止输出不稳定再次上线？</summary>

评测集每个用例跑 k 次看 pass^k 做回归门禁；Prompt 和模型变更走灰度；解析失败率和重试率做告警。

</details>

## 动手任务

① 运行今天的代码，然后在 `VARIANTS["low"]` 里加一种新的坏输出（比如 priority 写成小写 "p1"），先预测每一层的成功率，再运行验证；② 给 YokeAgent 里任意一个要求结构化输出的节点，加上"Schema 校验 + 带错误重试 1 次 + 失败降级"，并加一个 pass^5 的测试；③ 把今天的面试回答录音，控制在 90 秒内。交付：改过的代码和输出 + YokeAgent 的 PR + 录音。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI Agent 平台岗的二面面试官，请给我出一道"Agent 输出不稳定"的场景题（可以换成你自己的业务场景，比如合同抽取或客服意图识别），让我按"排查思路 → 定位 → 修复 → 预防"回答。规则：先只描述现象，我问什么你再补充什么信息（比如 Trace 里能看到什么、最近有什么变更），模拟真实排查；我说完一个阶段你再追问一层；不要提示答案。最后按"有没有先止血、定位有没有证据、修复是否分层、预防能否自动化"四项打分。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 316 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day315](../Day315/README.md) ｜ [总目录](../INDEX.md) ｜ [Day317 →](../Day317/README.md)
