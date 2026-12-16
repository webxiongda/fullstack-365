# Day 157 · Context Engineering 原则

> 第 23 周 · 多轮对话与上下文工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-26（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 Context Engineering 的几条核心原则，并写一个按优先级和预算组装系统提示、工具、检索资料、记忆、历史的 Context Builder

**为什么值得学**：同一个模型，上下文给得好不好决定了效果的上限；"写 / 选 / 压 / 隔离"是 2025 年以后 Agent 岗面试的高频词，YokeAgent 每一次模型调用都要经过 Context Builder

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Context Engineering 和 Prompt 工程的区别？
2. 上下文布局的原则？
3. 写、选、压、隔离分别指什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Context Engineering | 决定每次调用时把什么信息、以什么顺序和格式放进上下文，比"写好一句 Prompt"范围大得多 |
| 上下文预算 | 给系统提示、工具、检索资料、记忆、历史分别定一个 token 上限，超了按优先级砍 |
| Lost in the Middle | 研究发现模型对上下文开头和结尾的信息利用得最好，中间的容易被忽略 |
| 动态挂载工具 | 按意图只把相关的工具定义放进请求，工具 Schema 本身也占 token，还会干扰选择 |
| 上下文污染 | 错误信息、过时信息、注入指令进了上下文，模型会被带偏 |
| 稳定前缀 | 每次都一样的内容（系统提示、工具定义）放最前面，命中第 19 周学的 Prompt 缓存 |

**结论**：Prompt 工程关心"这句话怎么写"，Context Engineering 关心"**这次调用模型能看到什么**"。原则只有一条主线：**上下文是有限预算，只放和当前任务相关的、可信的、结构清楚的信息**，并且能观测到每次实际放了什么。

**1. 一次调用的上下文由什么组成**

| 部分 | 来源 | 典型大小 | 在今天代码里 |
| --- | --- | --- | --- |
| 系统提示 | 人写的角色、规则、输出格式 | 几百 | 必须保留 |
| 工具定义 | Tool Registry 生成的 JSON Schema | 每个工具 100～500 | 按意图挑 |
| 检索资料 | RAG（第 12～13 周） | 2K～8K | 去重 + 低分丢弃 + 按分数截断 |
| 长期记忆 | 用户画像、偏好（第 24 周） | 几百 | 预算不够先砍 |
| 对话历史 / 摘要 | 第 99～100 天 | 2K～8K | 砍最旧的 |
| 当前问题 | 用户输入 | 几十到几千 | 必须保留，放最后 |

**2. 六条原则**

1. **只放相关的**：挂 30 个工具，模型选错工具的概率明显上升，还白白多几千 token。按意图或按 Agent 角色挂工具，今天代码里"问制度"只挂 search_kb。
2. **结构清楚**：用 XML 标签或 Markdown 标题把资料、历史、问题分开（第 59 天的分隔符），模型更容易区分"指令"和"数据"，也是防注入的第一步（明天）。
3. **重要的放头尾**：规则放开头，当前问题和输出要求放结尾，检索资料按相关度从高到低放中间。
4. **稳定的放前面**：系统提示、工具定义每次都一样，放最前面能命中厂商的前缀缓存，又省钱又快；用户名、当前时间这种每次变化的内容不要插在系统提示中间。
5. **分预算、按优先级砍**：每部分都有上限，超了从最不重要的砍起。优先级随场景变：客服场景历史比长期记忆重要，个性化推荐场景反过来。
6. **可观测**：每次调用把"实际发给模型的上下文"连同 token 分布写进 Trace（第 37 周），答错了先看模型当时看到了什么，大部分问题出在这里。

**3. 常见归纳：写、选、压、隔离**

| 策略 | 意思 | 例子 |
| --- | --- | --- |
| 写 write | 把信息存到上下文外面 | 草稿本、长期记忆、文件 |
| 选 select | 需要时再取回来 | RAG、按意图选工具、检索记忆 |
| 压 compress | 用更少的 token 表达 | 摘要（昨天）、工具结果裁剪 |
| 隔离 isolate | 拆到不同的上下文里 | 子 Agent 各自干活只回传结论（第 24 周）、沙箱 |

**4. 一个推荐的布局**

```
[system]   角色 + 规则 + 输出格式            ← 稳定前缀，命中缓存
[tools]    按意图挑出的 2～5 个工具           ← 稳定前缀
[system]   <记忆>用户是研发部，偏好简短</记忆>
           <早期对话摘要>{...}</早期对话摘要>
[messages] 最近 N 轮原文
[user]     <资料 id="1" score="0.91">...</资料>
           <资料 id="2" score="0.62">...</资料>
           问题：VPN 一直断线怎么办？
           要求：只依据资料回答，引用资料 id，资料里没有就说不知道
```

**5. 今天的代码在做什么**：预算 200 时全部放得下（138 tokens）。预算 110 时，先砍优先级最低的长期记忆（2 条全砍），还超，再从最旧的历史砍起，砍到 103 tokens 为止；系统提示、工具、检索资料、当前问题都没动。检索资料本来有 4 条，一条重复、一条分数 0.31 低于阈值，进上下文前就被过滤了。

**6. 前端类比**：Context Builder 很像首屏性能优化：首屏预算有限，关键 CSS 内联（必须保留），图片按优先级懒加载（按优先级砍），不变的资源走长缓存（稳定前缀），用 Performance 面板看实际加载了什么（可观测）。

**在 YokeAgent 里**：所有模型调用都走一个 `ContextBuilder`，输入是 Run 的状态，输出是 messages + tools + token 分布报告；Agent 的每一步、子 Agent、摘要任务都复用它，这样上下文策略只改一个地方。

**面试这样答：**我把上下文当成有限预算来管理。系统提示、工具定义、记忆、检索资料、历史、当前问题分别有优先级和上限，系统提示和当前问题必须保留，其余超预算时从优先级最低的砍起；工具按意图挂载，检索结果先去重、按阈值过滤再按分数截断。布局上稳定内容放前面命中 Prompt 缓存，规则放开头、问题放结尾，用标签把数据和指令分开。每次调用实际发出的上下文和 token 分布都写进 Trace，排查答错时先看模型看到了什么。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day101_context_builder.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 157        # 打开这一天
node study-days/day.js 157 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day101_context_builder.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `def count_tokens()` |
| 12 | `class Section` |
| 29 | `def build()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Context Builder：把系统提示、工具、记忆、检索片段、历史、问题按优先级装进固定预算
import re
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 6～8 行

```python
def count_tokens(text: str) -> int:  # 和第 99 天同一个粗估
    cjk = len(re.findall(r"[\u4e00-\u9fff]", text))
    return cjk + (len(re.sub(r"[\u4e00-\u9fff\s]", "", text)) + 3) // 4
```

#### 第 3 段 · 原文件第 11～17 行

```python
@dataclass
class Section:
    name: str
    priority: int  # 数字越小越重要；预算不够时从大的开始砍
    items: list[str]
    required: bool = False  # 必须保留的（系统提示、当前问题）不参与裁剪
    dropped: list[str] = field(default_factory=list)
```

#### 第 4 段 · 原文件第 20～26 行

```python
TOOLS = {
    "search_kb": "search_kb(query): 检索企业知识库",
    "create_ticket": "create_ticket(title): 创建工单",
    "send_email": "send_email(to, body): 发送邮件",
    "query_sql": "query_sql(sql): 查询数据仓库",
}
INTENT_TOOLS = {"问制度": ["search_kb"], "报故障": ["search_kb", "create_ticket"]}  # 按意图只挂相关工具
```

#### 第 5 段 · 原文件第 29～44 行

```python
def build(intent: str, question: str, chunks: list[tuple[float, str]], memory: list[str],
          history: list[str], budget: int) -> list[Section]:
    seen, picked = set(), []
    for score, text in sorted(chunks, reverse=True):  # 检索片段：按相关度排序 + 去重 + 低分丢弃
        if score >= 0.5 and text not in seen:
            seen.add(text)
            picked.append(f"[{score:.2f}] {text}")
    sections = [
        Section("系统提示", 0, ["你是 YokeAgent 企业助手。只依据<资料>回答，资料里没有就说不知道。"], required=True),
        Section("工具", 1, [TOOLS[t] for t in INTENT_TOOLS[intent]]),
        Section("检索资料", 2, picked),
        Section("长期记忆", 4, memory),
        Section("历史对话", 3, history),
        Section("当前问题", 0, [question], required=True),  # 问题放最后，离生成位置最近
    ]
    total = lambda: sum(count_tokens(i) for s in sections for i in s.items)
```

#### 第 6 段 · 原文件第 45～48 行

```python
    for s in sorted(sections, key=lambda s: -s.priority):  # 从最不重要的开始砍
        while total() > budget and s.items and not s.required:
            s.dropped.append(s.items.pop(0 if s.name == "历史对话" else -1))  # 历史砍最旧，其余砍最后（分数最低）
    return sections
```

#### 第 7 段 · 原文件第 51～63 行

```python
chunks = [(0.91, "VPN 断线先重启客户端，仍失败就提交 IT 工单。"),
          (0.62, "VPN 账号和域账号相同，密码 90 天过期。"),
          (0.91, "VPN 断线先重启客户端，仍失败就提交 IT 工单。"),  # 多路召回带来的重复
          (0.31, "食堂周五供应火锅。")]
memory = ["用户是研发部的张三", "用户偏好简短回答"]
history = ["user: 昨天 VPN 也断过", "assistant: 建议先重启客户端", "user: 重启了还是不行"]
question = "VPN 一直断线怎么办？"
for budget in (200, 110):
    sections = build("报故障", question, chunks, memory, history, budget)
    print(f"== 预算 {budget}，实际 {sum(count_tokens(i) for s in sections for i in s.items)} tokens")
    for s in sections:
        print(f"  {s.name}：保留 {len(s.items)} 条，砍掉 {s.dropped}")
print("问制度时挂的工具:", INTENT_TOOLS["问制度"], "（不相关的 send_email、query_sql 不进上下文）")
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 预算 200，实际 138 tokens
  系统提示：保留 1 条，砍掉 []
  工具：保留 2 条，砍掉 []
  检索资料：保留 2 条，砍掉 []
  长期记忆：保留 2 条，砍掉 []
  历史对话：保留 3 条，砍掉 []
  当前问题：保留 1 条，砍掉 []
== 预算 110，实际 103 tokens
  系统提示：保留 1 条，砍掉 []
  工具：保留 2 条，砍掉 []
  检索资料：保留 2 条，砍掉 []
  长期记忆：保留 0 条，砍掉 ['用户偏好简短回答', '用户是研发部的张三']
  历史对话：保留 1 条，砍掉 ['user: 昨天 VPN 也断过', 'assistant: 建议先重启客户端']
  当前问题：保留 1 条，砍掉 []
问制度时挂的工具: ['search_kb'] （不相关的 send_email、query_sql 不进上下文）
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，预算 110
# 长期记忆和历史对话各剩几条？
```

- A. 长期记忆 1 条，历史对话 0 条
- B. 都没砍
- C. 长期记忆 0 条，历史对话 1 条

<details><summary>答案与解析</summary>

**正确答案：C**。从优先级最低的长期记忆（priority 4）开始砍，2 条全砍仍超预算，再从最旧的历史砍 2 条，剩 103 tokens。

</details>

### 2. 先作答

chunks 里有 4 条检索结果，为什么检索资料只保留了 2 条？

- A. 一条和别的重复被去重，一条分数 0.31 低于 0.5 阈值被过滤
- B. 随机丢弃
- C. 预算不够被砍了

<details><summary>答案与解析</summary>

**正确答案：A**。去重和低分过滤发生在组装之前，和预算无关；预算 200 时也是 2 条。

</details>

### 3. 先作答

为什么系统提示和工具定义要放在上下文最前面，且尽量每次一样？

- A. 模型只读前面的内容
- B. 稳定前缀能命中厂商的 Prompt 缓存，降低成本和首 token 时延
- C. 为了好看

<details><summary>答案与解析</summary>

**正确答案：B**。Prompt 缓存按前缀匹配，前缀里插入每次变化的内容（如当前时间）会让缓存全部失效。

</details>

### 4. 先作答

给 Agent 挂 30 个工具定义，最直接的坏处是？

- A. 接口会拒绝请求
- B. 没有坏处，工具越多越强
- C. 多占几千 token，并且模型更容易选错工具

<details><summary>答案与解析</summary>

**正确答案：C**。工具 Schema 也是上下文，按意图或角色只挂相关的几个。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Context Engineering 和 Prompt 工程的区别？</summary>

Prompt 工程关心一句话怎么写；Context Engineering 关心每次调用模型能看到什么：选哪些信息、按什么顺序、多大预算、怎么观测。

</details>

<details><summary>2. 上下文布局的原则？</summary>

稳定内容放前面命中缓存；规则放开头、问题放结尾；资料按相关度排序并用标签和指令分开；各部分分预算按优先级砍。

</details>

<details><summary>3. 写、选、压、隔离分别指什么？</summary>

写：存到上下文外（记忆、文件）；选：需要时检索回来；压：摘要和裁剪；隔离：拆给子 Agent 或沙箱，只回传结论。

</details>

## 动手任务

改今天的代码：① 给每个 Section 加 `max_tokens` 上限（检索资料最多 30、历史最多 20），先按各自上限截断，再按总预算砍；② 加一个"问制度"意图的调用，打印两种意图下工具部分的 token 数；③ 把 build 的结果按第 4 节的布局拼成真正的 messages 列表并打印。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Context Engineering：上下文预算、优先级裁剪、按意图挂工具、稳定前缀、写选压隔离。请你扮演 AI Agent 平台的面试官，给我一个场景（比如"一个能查数据库、发邮件、检索文档的企业助手"），让我设计它每次调用的上下文布局和预算，然后追问我取舍理由。一次只问一个问题，不要直接给答案，最后指出我设计里最大的风险。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 157 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day156](../Day156/README.md) ｜ [总目录](../INDEX.md) ｜ [Day158 →](../Day158/README.md)
