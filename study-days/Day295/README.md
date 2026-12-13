# Day 295 · LLM 原理闭卷

> 第 43 周 · AI 八股二轮 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-10-04（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：闭卷答出 LLM 原理的 10 道高频题（自回归生成、Token、注意力与 KV Cache、上下文窗口、采样参数、幻觉、Prompt、结构化输出、Tool Calling、成本），每题 30 秒内说完并扛住两层追问，再用一段假模型代码自测 temperature、top_p、finish_reason 和费用计算

**为什么值得学**：Agent 岗一面基本从"大模型是怎么生成文本的""temperature 怎么设"开始，答不顺会直接影响后面项目深挖的评价；这些题对应第 9～11 周，二轮要做到不看笔记也说得清

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 大模型生成文本的原理和三个工程影响？
2. temperature、top_p 怎么设？
3. 一次调用的费用公式？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 闭卷二轮 | 先遮住答案自己说一遍、录音计时，再对照答案找漏，漏掉的写进错题本。第一轮是"学会"，第二轮是"说得出来" |
| 自回归 | 每次只预测下一个 token，接到末尾，再用新的整段去预测下一个，直到结束 |
| logits | 模型对每个候选 token 打的原始分数，经过 softmax 变成概率 |
| KV Cache | 把前面 token 算过的注意力 Key / Value 存起来，生成下一个 token 时不用重算整段 |
| Prefill / Decode | Prefill 一次性处理整个 prompt，决定首 Token 时延；Decode 一个一个往外吐 token，决定吐字速度 |

**结论**：LLM 原理题考的不是论文细节，而是**你能不能把原理和工程决策连起来**：知道是自回归，所以有流式和 max_tokens 截断；知道长上下文 prefill 贵，所以要裁剪历史、稳定前缀命中缓存；知道采样有随机性，所以工具调用用低温度、程序里做校验。每道题按"一句话结论 → 两三个要点 → 落到 YokeAgent 的一个做法"回答。

**今天怎么练（约 60 分钟）**：① 只看题目，每题用手机计时说 30 秒；② 展开下面的答案对照，说漏的关键词标红；③ 跑今天的代码，先猜输出再看结果；④ 标红的题写进错题本，第 299 天统一清零。

**今天的代码**：三段自测。第一段用同一组 logits 算 T=0.5 / 1.0 / 2.0 的分布，"武汉"的概率从 0.84 降到 0.43，长尾"火星"从 0.00 升到 0.10，top_p=0.9 保留了前 3 个候选；第二段是一张"下一个 token"表做的假模型，贪心解码，max_tokens=10 时正常结束 `finish_reason=stop`，max_tokens=3 时被截断成 `length`；第三段用 Decimal 算费用，12000 输入里 10000 命中前缀缓存，费用从 0.030400 元降到 0.015400 元，并演示 Agent 5 轮累计输入 25000 token。

#### 高频题

**Q1. 大模型是怎么生成一段文字的？**

**30 秒答：**现在主流是 Decoder-only 的 Transformer，做自回归预测：把已有的全部 token 输入模型，得到下一个 token 在词表上的 logits，softmax 成概率后按采样参数选一个，接到末尾再预测下一个，直到生成结束符或达到 max_tokens。所以输出天然是一个一个出来的，这就是流式输出的基础，也是为什么会被 max_tokens 截断。

- 追问：模型"记得"上一轮对话吗？→ 不记得，接口是无状态的，后端每次把 system、历史和新问题拼成 messages 重新发（第 60 天）。
- 追问：为什么同样的问题两次回答不一样？→ 采样有随机性；即使 temperature=0，服务端批处理和浮点误差也可能带来差异，所以要稳定的地方用 Schema 和程序校验，不靠"每次都一样"。

**Q2. Token 是什么？为什么中文常常比英文贵？**

**30 秒答：**Token 是分词器切出来的子词单位，常用 BPE 这类算法，高频片段合成一个 token。计费、上下文窗口都按 token 算。英文常见单词一个 token，中文按经验 1 个汉字约 1～1.5 个 token，不同模型的分词器差别很大。预估可以用分词器本地算，计费和统计以 API 返回的 usage 为准。

- 追问：预算拦截用估算还是 usage？→ 调用前用估算的输入加满 max_tokens 预扣，调用后按 usage 结算退差（第 68、75 天）。
- 追问：换模型时 token 数会变吗？→ 会，分词器不同，同一段话 token 数不同，成本和窗口占用都要重新算。

**Q3. 注意力机制在做什么？为什么长上下文又慢又贵？**

**30 秒答：**自注意力让每个 token 根据和其他 token 的相关度（Query 和 Key 的点积）去加权汇总它们的信息（Value），这样模型能看到整段上下文。代价是计算量随长度平方增长。推理分两段：Prefill 一次处理整个 prompt，prompt 越长首 Token 越慢；Decode 每步生成一个 token，用 KV Cache 复用前面算过的 K / V，但缓存也占显存。所以上下文越长，首 Token 越慢、越贵。

- 追问：KV Cache 和厂商的 Prompt 缓存是一回事吗？→ 原理相关：厂商把相同前缀的计算结果跨请求复用，命中部分按折扣价计费；所以稳定的系统提示、工具定义要放最前面（第 74 天）。
- 追问：首 Token 时延由什么组成？→ 网络、网关、RAG 前置步骤、排队和 prefill（第 109 天）。

**Q4. 上下文窗口包括什么？超了怎么办？**

**30 秒答：**窗口是一次调用里 system、历史消息、工具定义、检索内容、本次输入，**加上输出**的 token 总和。调用前先预留输出空间，剩下的按预算分配：system 和最新问题必须保留，历史从新往旧按轮整体装，装不下的早期对话压缩成摘要，工具结果先裁剪。窗口大不等于效果好，信息放在中间容易被忽略，所以要选、要压。

- 追问：裁剪时 tool_calls 和 tool 结果能拆开吗？→ 不能，要成对保留，否则接口会报错（第 99 天）。
- 追问：摘要会丢信息怎么办？→ 用固定字段的结构化摘要，数字和专名原样保留，原文全量落库可回溯（第 100 天）。

**Q5. temperature、top_p、top_k 分别做什么？怎么设？**

**30 秒答：**temperature 在 softmax 之前缩放 logits，越低分布越尖、越确定，越高越平、越发散；top_p 按概率从高到低累加到 p 就截断，丢掉长尾；top_k 只保留前 k 个候选。一般只调一个。工具调用、JSON 抽取、分类设 0～0.2，创作类才用 0.7 以上。今天代码里 T=0.5 时"武汉"占 0.84，T=2.0 时只剩 0.43。

- 追问：temperature 设 0 就一定不会幻觉吗？→ 不会，它只让模型选最可能的 token，最可能的也可能是错的；幻觉要靠资料和校验解决。
- 追问：推理模型还能调 temperature 吗？→ 有的厂商固定不让调，按厂商文档来，网关层要做参数适配（第 71 天）。

**Q6. 幻觉是怎么来的？怎么减少？**

**30 秒答：**模型按概率生成"看起来通顺"的内容，训练数据里没有、过时或者问题本身有错误前提时，它也会编一个答案。减少的办法：用 RAG 和工具给真实资料；Prompt 里允许说不知道并要求引用来源；程序里用 Schema、白名单和业务规则校验，比如工具名和参数必须存在；低温度；最后用评测集把幻觉率量化出来。

- 追问：引用也是模型编的怎么办？→ 服务端校验引用编号是否在检索结果里、数字是否和原文一致，不通过就重试或拒答（第 89 天）。
- 追问：怎么量化？→ 忠实度：把答案拆成结论，逐条判断是否被资料支持（第 94 天）。

**Q7. 一个稳定的 Prompt 怎么写？分隔符能防提示注入吗？**

**30 秒答：**分五块：角色、任务、可检查的规则、输出格式、2～5 个 few-shot 示例；用户数据和检索内容放进分隔符或标签里，和指令分开。分隔符只能降低风险，不能防住注入：对模型来说指令和数据都是 token。真正的防线在模型外面：输出校验、工具按用户身份鉴权、高危操作人工确认。

- 追问：few-shot 要注意什么？→ 覆盖不同类别，格式和要求完全一致，数量控制 token 成本（第 59 天）。
- 追问：Prompt 怎么管理？→ 版本化、不可变、每次 Run 记录版本和 sha，改动要过评测（第 225 天）。

**Q8. JSON Mode、Structured Output 有什么区别？有了它还要校验吗？**

**30 秒答：**JSON Mode 只保证输出是合法 JSON；Structured Output 把 JSON Schema 交给模型服务，用约束解码保证输出符合 Schema，strict 模式要求每个对象 additionalProperties 为 false、字段都写进 required。还要服务端校验：它只保证格式不保证内容对，部分厂商不支持全部关键字，换模型可能降级。校验失败把字段路径和错误回传让模型重试，最多 2～3 次。

- 追问：Schema 从哪来？→ 用 Pydantic 定义，model_json_schema 生成，model_validate_json 校验，一处定义两处用（第 67 天）。
- 追问：哪些错误可以替模型修？→ 只做确定无害的清洗，比如剥掉代码块标记，不猜字段值。

**Q9. Tool Calling 的完整调用链是什么？**

**30 秒答：**请求带上 tools（名字、描述、参数 Schema）→ 模型返回 finish_reason 为 tool_calls 的 assistant 消息，里面有 id、name 和 arguments 字符串 → 服务端解析、校验参数、按当前用户权限执行 → 追加这条 assistant 消息和每个调用对应的 tool 消息（带 tool_call_id）→ 再请求一次，模型根据结果给最终回答。模型只负责"决定调什么"，执行永远在服务端。

- 追问：finish_reason 还有哪些值？→ stop 正常结束，length 被 max_tokens 截断，content_filter 被安全策略拦截（第 60 天）。今天代码里 max_tokens=3 就是 length。
- 追问：一次返回多个 tool_calls 怎么办？→ 没有依赖的用 gather 并发，每个都单独超时，结果按 tool_call_id 全部回填，失败的也要回（第 66 天）。

**Q10. 一次调用多少钱？Agent 为什么越跑越贵？**

**30 秒答：**费用 =（未命中缓存的输入 × 输入价 + 命中缓存的输入 × 缓存价 + 输出 × 输出价）÷ 100 万，用 usage 和 Decimal 算，价格表带生效时间。Agent 每一轮都要重发完整历史，输入 token 随轮数累加，总量接近平方增长；控制办法是限轮数、裁剪工具结果、压缩历史、稳定前缀提高缓存命中、简单步骤路由到小模型。今天代码里命中 10000 个缓存 token 后，费用降到一半左右。

- 追问：输出 token 为什么更贵？→ 输出要一个一个 decode，占用推理资源的时间更长，所以单价通常是输入的几倍。
- 追问：YokeAgent 怎么防止单任务烧钱？→ 单任务预算：80% 降级小模型，100% 停止、存 Checkpoint、通知负责人（第 236 天）。

**前端类比**：自回归生成像输入法联想，每次只根据已经打出来的字猜下一个字；temperature 像联想的"大胆程度"；前缀缓存像 HTTP 缓存，URL 不变才能命中，所以稳定的内容要放在前面、动态内容放后面。

**面试这样答：**（以"大模型是怎么生成文本的"为例）主流大模型是 Decoder-only Transformer 做自回归：根据已有的所有 token 算出下一个 token 的概率分布，按 temperature、top_p 采样一个接到末尾，循环到结束符或 max_tokens。这带来三个工程影响：一是输出天然可以流式，我在 YokeAgent 里用 SSE 推给前端；二是 prompt 越长 prefill 越慢越贵，所以我会裁剪历史、把稳定的系统提示和工具定义放前面命中缓存；三是采样有随机性，所以工具调用用低温度，参数一律在服务端用 Schema 校验，不靠模型自觉。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day295_llm_closed_book.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 295        # 打开这一天
node study-days/day.js 295 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day295_llm_closed_book.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `def softmax()` |
| 15 | `def top_p()` |
| 37 | `def generate()` |
| 56 | `def cost()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# LLM 原理闭卷自测：采样参数、自回归生成与 finish_reason、带缓存的费用计算（假模型，不联网）
import math
from decimal import Decimal
```

#### 第 2 段 · 原文件第 6～12 行

```python
def softmax(logits: dict[str, float], temperature: float) -> dict[str, float]:
    # temperature 先缩放 logits 再归一化：越低分布越尖，越高越平
    scaled = {t: v / temperature for t, v in logits.items()}
    m = max(scaled.values())
    exp = {t: math.exp(v - m) for t, v in scaled.items()}
    total = sum(exp.values())
    return {t: exp[t] / total for t in logits}
```

#### 第 3 段 · 原文件第 15～23 行

```python
def top_p(probs: dict[str, float], p: float) -> list[str]:
    # 按概率从高到低累加，累计到 p 就截断，长尾候选直接丢掉
    kept, acc = [], 0.0
    for tok, pr in sorted(probs.items(), key=lambda x: -x[1]):
        kept.append(tok)
        acc += pr
        if acc >= p:
            break
    return kept
```

#### 第 4 段 · 原文件第 26～31 行

```python
LOGITS = {"武汉": 2.0, "北京": 1.0, "上海": 0.5, "火星": -1.0}
print("Q1 temperature 怎么影响分布？")
for t in (0.5, 1.0, 2.0):
    probs = softmax(LOGITS, t)
    print(f"  T={t}: " + " ".join(f"{k}={v:.2f}" for k, v in probs.items()))
print("  top_p=0.9 (T=1.0) 保留:", top_p(softmax(LOGITS, 1.0), 0.9))
```

#### 第 5 段 · 原文件第 33～34 行

```python
# 假模型：一张"下一个 token"表，贪心解码（相当于 temperature=0）
NEXT = {"<s>": "YokeAgent", "YokeAgent": "是", "是": "多", "多": "Agent", "Agent": "平台", "平台": "<eos>"}
```

#### 第 6 段 · 原文件第 37～44 行

```python
def generate(max_tokens: int) -> tuple[str, str]:
    out, cur = [], "<s>"
    while len(out) < max_tokens:
        cur = NEXT[cur]                      # 每次只预测一个 token，接到末尾再预测下一个
        if cur == "<eos>":
            return "".join(out), "stop"
        out.append(cur)
    return "".join(out), "length"            # 被 max_tokens 截断
```

#### 第 7 段 · 原文件第 47～50 行

```python
print("Q2 自回归生成与 finish_reason")
for mt in (10, 3):
    text, reason = generate(mt)
    print(f"  max_tokens={mt}: {text!r} finish_reason={reason}")
```

#### 第 8 段 · 原文件第 52～53 行

```python
# 价格单位：元 / 百万 token（示例价格，真实以厂商价格表为准）
PRICE = {"input": Decimal("2"), "cached": Decimal("0.5"), "output": Decimal("8")}
```

#### 第 9 段 · 原文件第 56～58 行

```python
def cost(prompt: int, cached: int, completion: int) -> Decimal:
    fee = (prompt - cached) * PRICE["input"] + cached * PRICE["cached"] + completion * PRICE["output"]
    return (fee / Decimal(1_000_000)).quantize(Decimal("0.000001"))
```

#### 第 10 段 · 原文件第 61～69 行

```python
print("Q3 一次调用多少钱？（用 usage 和 Decimal 算）")
print("  无缓存   :", cost(12000, 0, 800), "元")
print("  命中 10k :", cost(12000, 10000, 800), "元")
# Agent 每轮重发完整历史：输入 token 随轮数累加
history, total_in = 2000, 0
for _ in range(5):
    total_in += history
    history += 1500                          # 每轮新增模型回复 + 工具结果
print("  5 轮 Agent 累计输入 token:", total_in)
```

### 参考输出（你的程序最后应该打印出这些）

```text
Q1 temperature 怎么影响分布？
  T=0.5: 武汉=0.84 北京=0.11 上海=0.04 火星=0.00
  T=1.0: 武汉=0.61 北京=0.22 上海=0.14 火星=0.03
  T=2.0: 武汉=0.43 北京=0.26 上海=0.21 火星=0.10
  top_p=0.9 (T=1.0) 保留: ['武汉', '北京', '上海']
Q2 自回归生成与 finish_reason
  max_tokens=10: 'YokeAgent是多Agent平台' finish_reason=stop
  max_tokens=3: 'YokeAgent是多' finish_reason=length
Q3 一次调用多少钱？（用 usage 和 Decimal 算）
  无缓存   : 0.030400 元
  命中 10k : 0.015400 元
  5 轮 Agent 累计输入 token: 25000
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，top_p=0.9（T=1.0）保留了哪些候选？

- A. ['武汉']
- B. ['武汉', '北京']
- C. ['武汉', '北京', '上海']

<details><summary>答案与解析</summary>

**正确答案：C**。概率从高到低累加：0.61 + 0.22 = 0.83 还不到 0.9，再加上海 0.14 才超过 0.9，所以保留 3 个，火星被截掉。

</details>

### 2. 先作答

# generate(max_tokens=3) 的 finish_reason 是？

- A. stop
- B. length
- C. tool_calls

<details><summary>答案与解析</summary>

**正确答案：B**。还没生成到 &lt;eos&gt; 就达到 3 个 token 的上限，被截断，对应 API 里的 finish_reason=length。

</details>

### 3. 先作答

# 12000 输入里 10000 命中缓存、输出 800，费用是？

- A. 0.030400 元
- B. 0.015400 元
- C. 0.005400 元

<details><summary>答案与解析</summary>

**正确答案：B**。(2000 × 2 + 10000 × 0.5 + 800 × 8) ÷ 100 万 = 15400 ÷ 100 万 = 0.0154 元。

</details>

### 4. 先作答

已经用了 Structured Output（strict），服务端还要不要校验？

- A. 不用，厂商保证了
- B. 要，它只保证格式，不保证内容，换模型还可能降级
- C. 只在测试环境校验

<details><summary>答案与解析</summary>

**正确答案：B**。约束解码保证符合 Schema，但值是否合理、业务规则是否满足仍要程序校验，失败回传重试。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 大模型生成文本的原理和三个工程影响？</summary>

自回归：按已有 token 预测下一个的概率分布，采样接到末尾循环。影响：可以流式；prompt 越长 prefill 越慢越贵，要裁剪和命中缓存；有随机性，要低温度 + 程序校验。

</details>

<details><summary>2. temperature、top_p 怎么设？</summary>

temperature 缩放 logits，top_p 截掉长尾，一般只调一个；工具调用和 JSON 抽取 0～0.2，创作 0.7 以上；设 0 也不能消除幻觉。

</details>

<details><summary>3. 一次调用的费用公式？</summary>

(未命中输入 × 输入价 + 缓存命中 × 缓存价 + 输出 × 输出价) ÷ 100 万，按 usage 和 Decimal 算；Agent 每轮重发历史，输入随轮数累加。

</details>

## 动手任务

闭卷把 10 道题各说一遍，用手机录音，每题限 40 秒，挑出最差的 3 道重写答案写进错题本（标注回到第几天复习）。然后改代码：① 加一个 `top_k(probs, k)` 函数，打印 T=1.0 时 k=2 的保留结果；② 把 Agent 5 轮的累计输入 token 套进 `cost()`，分别算"每轮命中 2000 个缓存 token"和"不命中"的总费用。交付：3 道题的新答案 + 改后的代码和输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI Agent 开发岗的一面面试官，请就"LLM 原理"对我做 15 分钟闭卷连环问：从"大模型是怎么生成文本的"开始，根据我的回答依次深入到 Token 与计费、注意力与 KV Cache、上下文窗口裁剪、temperature / top_p、幻觉、Structured Output、Tool Calling 调用链、成本控制。一次只问一个问题，我答完先指出漏掉的关键词（不要给完整答案），再追问一层；最后按"准确、完整、能落到工程做法"三项打分（各 10 分），列出我最该重练的 3 道题。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 295 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day294](../Day294/README.md) ｜ [总目录](../INDEX.md) ｜ [Day296 →](../Day296/README.md)
