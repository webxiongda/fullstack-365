# Day 156 · 上下文压缩与摘要

> 第 23 周 · 多轮对话与上下文工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-25（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能在上下文超过阈值时把早期轮次增量压缩成结构化摘要，并说清摘要失真、触发时机和原文保留的处理方式

**为什么值得学**：滑动窗口会把"预算 3 万以内""必须对接飞书"这种早期约束丢掉，用户会觉得 AI 很健忘；摘要压缩是长对话和长时间运行 Agent 的标配，也是 M23 的验收项

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 摘要压缩的流程？
2. 为什么要增量摘要？
3. 摘要失真怎么防？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 摘要压缩 | 把早期的多轮对话交给模型写成一段短摘要，用摘要代替原文进上下文 |
| 增量摘要 | 每次只把"旧摘要 + 新挤出去的消息"发给模型，生成新摘要，不重复处理全部历史 |
| 结构化摘要 | 按固定字段写摘要：目标、约束、已确认事实、待办，比一段自由文本更不容易丢信息 |
| 压缩阈值 | 上下文达到预算的某个比例（比如 80%）就触发压缩，给本轮回答留余量 |
| 摘要游标 | summarized_until：摘要已经覆盖到第几条消息，之后的消息原样保留 |

**结论**：上下文 = **system + 早期摘要 + 最近 N 轮原文 + 新问题**。到阈值就把最近 N 轮之前、还没被摘要覆盖的部分，连同旧摘要一起交给模型生成新摘要，然后移动游标。**数据库里的原文一条不删**，摘要只影响"发给模型的那份"。

**1. 为什么光裁剪不够**

用户第 1 轮说"预算 3 万以内"，聊到第 20 轮问"那就买 A 吧？"。滑动窗口早把第 1 轮丢了，模型推荐了 5 万的方案。摘要压缩就是把这类长期有效的信息留下来，类似前端把关键状态从组件 state 提到全局 store，组件卸载了状态还在。

**2. 流程（今天代码的 add_turn）**

1. 新一轮写入后算上下文 token 数。
2. 超过 `budget × 0.8`：挑出"游标之后、最近 keep_turns 轮之前"的消息。
3. 调用摘要模型：输入 = 旧摘要 + 这批消息；输出 = 新的结构化摘要。
4. 保存摘要，游标移到这批消息末尾。之后发给模型的是 system + 摘要 + 游标之后的原文。

今天的输出里，第 4 轮压缩时模型收到 6 条新消息、没有旧摘要；第 5 轮只收到 2 条新消息和旧摘要。这就是增量：每次压缩的成本和新增内容成正比，和总长度无关。

**3. 摘要 Prompt 怎么写**

```
你在为一段客服对话维护"工作记忆"。根据【旧摘要】和【新对话】输出新的 JSON：
{"目标": "...", "约束": ["..."], "已确认事实": ["..."], "待办": ["..."], "用户偏好": ["..."]}
规则：
1. 数字、金额、日期、人名、专有名词必须原样保留，不要改写或约分
2. 旧摘要里的内容除非被新对话明确推翻，否则保留
3. 不要加入对话里没有出现的信息
4. 只输出 JSON
【旧摘要】{prev_summary}
【新对话】{messages}
```

用第 18 周学的 Structured Output 约束成 JSON，再用 Pydantic 校验，失败就重试一次，还失败就先不压缩（宁可多花 token，也不要写坏摘要）。

**4. 什么时候触发**

| 方式 | 做法 | 取舍 |
| --- | --- | --- |
| 同步、请求前 | 拼上下文时发现超了，先压缩再回答 | 简单，但这次的首 token 要多等一次模型调用 |
| 异步、回答后 | 本轮回答结束后投递一个压缩任务（第 232 天的队列） | 不影响用户等待，推荐；下一轮开始前大概率已经压缩好 |
| 兜底 | 异步任务还没完成又来了新消息，就临时用滑动窗口裁剪 | 保证任何时候都不超限 |

**5. 摘要的风险和对策**

- **失真**：模型把"3 万"写成"几万"。对策：Prompt 里要求数字原样保留；关键字段结构化；重要约束同时抽成"用户偏好"写进长期记忆（第 24 周）。
- **越压越糊**：摘要的摘要再摘要，信息逐层丢失。对策：字段固定，每次是"更新字段"而不是"重写一段话"。
- **不可追溯**：用户问"我之前说的预算是多少"，摘要里写错了。对策：原文全量保留，需要时按关键词或向量去原文里检索。
- **成本**：摘要用便宜的小模型，走第 19 周的模型网关路由。

**6. 其他能压的地方**：工具结果（一次 SQL 返回 2000 行，只留前 20 行 + 总行数 + 字段统计）、检索片段（只留和问题相关的句子）、代码文件（只留函数签名）。Claude Code 的 `/compact` 命令就是把长会话压缩成摘要后继续工作，思路一样。

**在 YokeAgent 里**：长时间运行的 Agent 每一步都在累积工具结果，第 18 周的"工具结果裁剪"和今天的摘要压缩一起用，才能让一个 50 步的任务不爆上下文。

**面试这样答：**我用"摘要 + 最近 N 轮"管理长对话。上下文到预算的 80% 时，把最近 N 轮之前、还没被覆盖的消息连同旧摘要交给小模型，生成结构化摘要（目标、约束、已确认事实、待办），再移动 summarized_until 游标，所以每次压缩只处理新增内容。摘要在回答结束后异步生成，不影响首 token；来不及时用滑动窗口兜底。为了防失真，要求数字原样保留并用 Schema 校验，原文全量留在库里可以回溯。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day100_summary_compress.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 156        # 打开这一天
node study-days/day.js 156 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day100_summary_compress.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `def count_tokens()` |
| 11 | `class FakeSummarizer` |
| 14 | `def __init__()` |
| 17 | `def __call__()` |
| 22 | `class Conversation` |
| 23 | `def __init__()` |
| 29 | `def context()` |
| 35 | `def tokens()` |
| 38 | `def add_turn()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 上下文压缩：超过阈值时把早期轮次交给（假）模型做增量摘要，最近 keep_turns 轮原样保留
import json
import re
```

#### 第 2 段 · 原文件第 6～8 行

```python
def count_tokens(text: str) -> int:  # 和第 99 天同一个粗估
    cjk = len(re.findall(r"[\u4e00-\u9fff]", text))
    return cjk + (len(re.sub(r"[\u4e00-\u9fff\s]", "", text)) + 3) // 4
```

#### 第 3 段 · 原文件第 11～12 行

```python
class FakeSummarizer:
    """假模型：按脚本返回结构化摘要，同时记录每次收到了什么，方便检查"增量"是否生效"""
```

#### 第 4 段 · 原文件第 14～15 行

```python
    def __init__(self, replies: list[dict]) -> None:
        self.replies, self.calls = replies, []
```

#### 第 5 段 · 原文件第 17～19 行

```python
    def __call__(self, prev: dict | None, msgs: list[dict]) -> dict:
        self.calls.append({"带旧摘要": prev is not None, "新消息数": len(msgs)})
        return self.replies[len(self.calls) - 1]
```

#### 第 6 段 · 原文件第 22～27 行

```python
class Conversation:
    def __init__(self, system: str, budget: int, keep_turns: int, llm: FakeSummarizer) -> None:
        self.system, self.budget, self.keep_turns, self.llm = system, budget, keep_turns, llm
        self.turns: list[list[dict]] = []  # 全量历史：数据库里永远完整保留
        self.summary: dict | None = None
        self.summarized = 0  # 已经被摘要覆盖到第几轮（对应表里的 summarized_until）
```

#### 第 7 段 · 原文件第 29～33 行

```python
    def context(self) -> list[dict]:
        msgs = [{"role": "system", "content": self.system}]
        if self.summary:
            msgs.append({"role": "system", "content": "[早期对话摘要] " + json.dumps(self.summary, ensure_ascii=False, separators=(",", ":"))})
        return msgs + [m for t in self.turns[self.summarized:] for m in t]
```

#### 第 8 段 · 原文件第 35～36 行

```python
    def tokens(self) -> int:
        return sum(count_tokens(m["content"]) for m in self.context())
```

#### 第 9 段 · 原文件第 38～47 行

```python
    def add_turn(self, user: str, assistant: str) -> None:
        self.turns.append([{"role": "user", "content": user}, {"role": "assistant", "content": assistant}])
        if self.tokens() > self.budget * 0.8:  # 到 80% 就压缩，给本轮回答留余量
            cut = len(self.turns) - self.keep_turns
            evicted = [m for t in self.turns[self.summarized:cut] for m in t]
            if evicted:
                before = self.tokens()
                self.summary = self.llm(self.summary, evicted)  # 只把"旧摘要 + 新挤出去的消息"发给模型
                self.summarized = cut
                print(f"  第 {len(self.turns)} 轮触发压缩：{before} -> {self.tokens()} tokens")
```

#### 第 10 段 · 原文件第 50～65 行

```python
llm = FakeSummarizer([
    {"目标": "帮公司选报销系统", "约束": ["预算 3 万以内", "要对接飞书"], "待办": []},
    {"目标": "帮公司选报销系统", "约束": ["预算 3 万以内", "要对接飞书", "50 人规模"], "待办": ["对比 A、B 两家"]},
])
conv = Conversation("你是采购助手。", budget=110, keep_turns=1, llm=llm)
dialog = [
    ("我们想买一个报销系统，预算 3 万以内。", "好的，预算 3 万以内，我先了解一下需求。"),
    ("必须能对接飞书审批。", "明白，对接飞书审批是硬性要求。"),
    ("公司大概 50 人。", "50 人规模，按人数计费的方案也在预算内。"),
    ("帮我对比 A 和 B 两家。", "A 家按年付费功能全，B 家按人头付费上手快。"),
    ("哪家对接飞书更省事？", "B 家有现成的飞书插件，A 家需要二次开发。"),
]
for i, (u, a) in enumerate(dialog, 1):
    conv.add_turn(u, a)
    print(f"第 {i} 轮后上下文 {conv.tokens()} tokens，原文保留 {len(conv.turns) - conv.summarized} 轮")
print("模型调用记录:", llm.calls)
```

#### 第 11 段 · 原文件第 66～68 行

```python
print("最终摘要:", json.dumps(conv.summary, ensure_ascii=False))
print("发给模型的角色:", [m["role"] for m in conv.context()])
print("全量历史仍有", sum(len(t) for t in conv.turns), "条消息")
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 轮后上下文 39 tokens，原文保留 1 轮
第 2 轮后上下文 63 tokens，原文保留 2 轮
第 3 轮后上下文 86 tokens，原文保留 3 轮
  第 4 轮触发压缩：112 -> 70 tokens
第 4 轮后上下文 70 tokens，原文保留 1 轮
  第 5 轮触发压缩：97 -> 81 tokens
第 5 轮后上下文 81 tokens，原文保留 1 轮
模型调用记录: [{'带旧摘要': False, '新消息数': 6}, {'带旧摘要': True, '新消息数': 2}]
最终摘要: {"目标": "帮公司选报销系统", "约束": ["预算 3 万以内", "要对接飞书", "50 人规模"], "待办": ["对比 A、B 两家"]}
发给模型的角色: ['system', 'system', 'user', 'assistant']
全量历史仍有 10 条消息
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print("模型调用记录:", llm.calls)
```

- A. [{'带旧摘要': True, '新消息数': 6}]
- B. [{'带旧摘要': False, '新消息数': 6}, {'带旧摘要': True, '新消息数': 2}]
- C. [{'带旧摘要': False, '新消息数': 8}, {'带旧摘要': False, '新消息数': 10}]

<details><summary>答案与解析</summary>

**正确答案：B**。第 4 轮压缩前 3 轮（6 条）；第 5 轮只把第 4 轮这 2 条加上旧摘要发过去，这就是增量摘要。

</details>

### 2. 看代码，猜输出

```python
# 第 5 轮结束后
print("全量历史仍有", sum(len(t) for t in conv.turns), "条消息")
```

- A. 2 条
- B. 4 条
- C. 10 条

<details><summary>答案与解析</summary>

**正确答案：C**。压缩只改变发给模型的内容，原文一条不删，5 轮共 10 条。

</details>

### 3. 先作答

摘要压缩放在哪个时机，对用户等待时间影响最小？

- A. 本轮回答结束后异步压缩，来不及时用滑动窗口兜底
- B. 每天凌晨批量压缩
- C. 每次请求前同步压缩

<details><summary>答案与解析</summary>

**正确答案：A**。同步压缩会让首 token 多等一次模型调用；凌晨批量对正在进行的长对话没用。

</details>

### 4. 先作答

用户第 1 轮说预算 3 万，摘要里写成了"预算几万"。最有效的预防是？

- A. 把摘要写得更长
- B. 结构化摘要 + Prompt 要求数字原样保留 + 原文可回溯
- C. 不做摘要，全部原文发送

<details><summary>答案与解析</summary>

**正确答案：B**。固定字段和"原样保留数字"能减少失真，原文全量保留可以在需要时回查。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 摘要压缩的流程？</summary>

超过阈值（如 80%）→ 取游标之后、最近 N 轮之前的消息 + 旧摘要 → 小模型生成结构化摘要 → 移动 summarized_until 游标；原文不删。

</details>

<details><summary>2. 为什么要增量摘要？</summary>

每次只处理新挤出去的消息和旧摘要，成本和新增内容成正比，不会随对话变长越来越贵。

</details>

<details><summary>3. 摘要失真怎么防？</summary>

固定字段的结构化摘要、要求数字和专名原样保留、Schema 校验失败就不压缩、原文全量保留可回溯。

</details>

## 动手任务

在今天的代码基础上：① 给摘要加一个"用户偏好"字段，在对话里加一轮"我喜欢简短的回答"，让假模型的第二个回复包含它；② 把 `keep_turns` 改成 2，观察压缩触发的轮次和压缩后的 token 数怎么变；③ 写 3 行结论：keep_turns 调大的好处和代价。交付：代码 + 两次运行的输出 + 结论。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了长对话的摘要压缩：阈值触发、增量摘要、结构化字段、原文保留。请你扮演面试官，先让我讲一遍整体流程，然后追问：摘要什么时候生成、摘要写错了怎么办、和滑动窗口怎么配合、Agent 长任务里怎么用。一次只问一个问题，等我回答后再点评和追问，不要直接给出答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 156 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day155](../Day155/README.md) ｜ [总目录](../INDEX.md) ｜ [Day157 →](../Day157/README.md)
