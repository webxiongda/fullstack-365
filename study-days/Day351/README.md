# Day 351 · 技术短板补强（一）

> 第 51 周 · 查漏补缺 ｜ 阶段 P6 · 投递与面试
> 日期：2027-11-29（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用"短板雷达"给全年 5 条主线打分，按"差距 × 面试频率"挑出最该补的 3 项，并把 Python 后端和 LLM / RAG 的高频短板按"自查清单 → 补强方法 → 检验题"补完

**为什么值得学**：入职前和试用期是最后一段能集中补课的时间；面试里被问倒的点，入职后大概率会在真实需求里再遇到一次。YokeAgent 的 Worker（asyncio）、任务表（事务）、知识库（检索评测）都建立在今天这两条主线上

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 补短板先补哪个？
2. 一个知识点怎么算"补完了"？
3. RAG 答非所问先查什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 短板雷达 | 把每条主线拆成具体知识点，逐项打 0 / 1 / 2 分，看哪条线最弱 |
| 三档打分 | 0 讲不出来；1 能讲概念但写不出代码或扛不住第 2 层追问；2 能写代码并扛住 3 层追问 |
| 补强优先级 | 差距（2 − 得分）× 面试频率。只看自己觉得弱的地方，容易补到面试很少问的冷门点 |
| 协作式取消 | asyncio 的取消不会强行打断，而是在下一个 await 处抛 CancelledError，代码要配合处理 |
| Recall@k | 正确文档出现在检索结果前 k 条里的比例，衡量"找没找到" |
| MRR | 正确文档排名的倒数的平均值（排第 1 得 1，第 2 得 0.5），衡量"排得靠不靠前" |

**结论**：补短板不是把全年内容重学一遍。先用雷达打分找出**差距大、又常被问**的 3 项，每项按"闭卷自查 → 对照原课 → 写最小代码 → 录 30 秒讲法 → 让 AI 追问 3 层"做一个闭环，一项约 45 分钟。其余低优先级的点放进复习卡，按周过。今天先做 Python 后端和 LLM / RAG 两条线，明天做 Agent 核心和工程化。

**1. 自查清单（闭卷打分，不许翻笔记）**

| 主线 | 知识点 | 2 分标准（能做到才算） | 原课 |
| --- | --- | --- | --- |
| Python 后端 | asyncio 超时与取消 | 说清 wait_for / asyncio.timeout 超时后任务被取消、CancelledError 不能吞、finally 释放资源 | 第 25 天 |
| 事务与并发扣减 | 写出"条件更新 + 检查影响行数"防超卖，说出 Read Committed 下的行为 | 第 40、267 天 |  |
| 缓存一致性 | 先写库再删缓存，说清为什么不先删缓存、延迟双删解决什么 | 第 46 天 |  |
| JWT 与 RBAC | 签名只防篡改不防泄露；过期 + 刷新令牌；租户 ID 必须从令牌取而不是从参数取 | 第 43、44 天 |  |
| LLM / RAG | token 与上下文 | 能估算一次请求的输入输出 token 和费用，说清上下文超长时的裁剪顺序 | 第 9、10 周 |
| 切块与混合检索 | 说清 BM25 管关键词、向量管语义，RRF 用排名融合，不用分数相加 | 第 12、13 周 |  |
| 检索评测 | 手算 Recall@k、MRR；RAG 答非所问先看检索指标再看生成 | 第 14 周 |  |
| 引用与拒答 | 检索分数低于阈值时拒答；答案带引用编号，能校验引用是否真的在上下文里 | 第 13 周 |  |

**2. 补强方法：每项 45 分钟的闭环**

- **10 分钟闭卷**：白纸写出定义、流程和一个坑，写不出来的部分标红。
- **10 分钟对照**：翻原课，只看标红的部分，不从头读。
- **15 分钟最小代码**：20 行以内复现这个知识点（例如用 asyncio.timeout 包一个 sleep，打印 CancelledError 和 finally）。能跑出来才算会。
- **10 分钟讲法**：录 30 秒回答，然后用下面的 AI 提示词让它追问 3 层。答不到第 3 层就回到第一步。

**3. 检验题（示例面试题 + 标准答案 + 追问链）**

| 题目 | 标准答案要点 | 追问链 |
| --- | --- | --- |
| asyncio.wait_for 超时后，被等待的协程怎么样了？ | 被取消：它在当前 await 处收到 CancelledError，finally 里的清理会执行；3.11 起推荐 async with asyncio.timeout() | 吞掉 CancelledError 会怎样（取消信号丢失，TaskGroup 退不出）→ 协程里有同步阻塞调用还能取消吗（不能，要 to_thread 并自己检查标志）→ 对照 JS（AbortController 也是协作式） |
| 两个 Worker 同时领同一个任务，怎么保证只有一个领到？ | `UPDATE tasks SET status='running', worker=:w WHERE id=:id AND status='queued'`，影响行数为 1 的才算领到；批量领用 `FOR UPDATE SKIP LOCKED` | 为什么不先 SELECT 再 UPDATE（两步之间会被抢）→ Repeatable Read 下冲突会怎样（报序列化错误，要重试）→ Worker 领到后挂了（租约过期回收，第 27 周） |
| 知识库问答答非所问，怎么定位？ | 先用评测集看 Recall@5：找不到就是检索问题（切块、关键词、向量模型）；找到了但答错是生成问题（Prompt、上下文顺序、拒答阈值） | Recall 高但 MRR 低说明什么（找到了但排得靠后，加 rerank）→ 评测集怎么来（线上日志抽样 + 人工标注 50 条起步）→ 指标提升怎么确认不是波动（固定评测集，前后对比） |

**4. 今天的代码**：13 个知识点的示例打分（换成你自己的）。输出里 Agent 核心只有 50%，最该补的是 MCP 传输与能力协商（差距 2 × 频率 2 = 4），其次是 asyncio 取消和召回评测。注意排序键里加了名字做第二关键字，同分时输出也是确定的。打分要诚实：**"看答案觉得懂"不算 1 分，能闭卷说出来才算**。

**面试这样答：**（被问"你觉得自己哪里还比较弱、怎么补"）我每个阶段末会把知识点拆开打 0 到 2 分，按"差距乘面试频率"排优先级。比如最近一次打分，MCP 的传输和能力协商是 0 分，我就闭卷写流程、写一个同进程的 client-server 跑通、再让 AI 追问三层，直到能讲清 initialize 握手和 stdio、Streamable HTTP 的区别。低优先级的点我不硬补，放进复习卡按周过。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day351_radar.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 351        # 打开这一天
node study-days/day.js 351 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day351_radar.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class Item` |
| 28 | `def bar()` |
| 32 | `# 1.` |
| 41 | `# 2.` |
| 42 | `def priority()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 短板雷达：按全年 5 条主线自查打分，找出最该补的 3 项（分数为示例，换成你自己的）
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 4～10 行

```python
# 0 = 讲不出来，1 = 能讲概念但写不出代码 / 答不到第 2 层追问，2 = 能写代码 + 能扛 3 层追问
@dataclass(frozen=True)
class Item:
    line: str  # 属于哪条主线
    name: str
    score: int
    freq: int  # 面试里被问到的频率：1 低、2 中、3 高（来自求职页的面试记录）
```

#### 第 3 段 · 原文件第 12～26 行

```python
ITEMS = [
    Item("Python 后端", "asyncio 取消与超时", 1, 3),
    Item("Python 后端", "事务隔离级别与行锁", 1, 2),
    Item("Python 后端", "缓存一致性（先写库再删缓存）", 2, 2),
    Item("LLM / RAG", "混合检索 + RRF 融合", 2, 3),
    Item("LLM / RAG", "召回评测 Recall@k / MRR", 1, 3),
    Item("LLM / RAG", "上下文窗口与 token 计费", 2, 2),
    Item("Agent 核心", "Checkpoint 与 interrupt 恢复", 2, 3),
    Item("Agent 核心", "MCP 传输与能力协商", 0, 2),
    Item("Agent 工程化", "租约 + fencing token", 1, 2),
    Item("Agent 工程化", "pass@k 与 pass^k", 2, 2),
    Item("Agent 工程化", "提示注入与污点追踪", 1, 3),
    Item("YokeDev", "补丁冲突与重读", 2, 2),
    Item("YokeDev", "防止 Agent 改弱测试", 1, 3),
]
```

#### 第 4 段 · 原文件第 28～30 行

```python
def bar(ratio: float, width: int = 10) -> str:
    filled = round(ratio * width)
    return "█" * filled + "░" * (width - filled)
```

#### 第 5 段 · 原文件第 32～39 行

```python
# 1. 每条主线的掌握度 = 得分 / 满分
lines: dict[str, list[Item]] = {}
for it in ITEMS:
    lines.setdefault(it.line, []).append(it)
print("== 五条主线掌握度 ==")
for line, items in lines.items():
    ratio = sum(i.score for i in items) / (2 * len(items))
    print(f"{bar(ratio)} {ratio:>4.0%}  {line}")
```

#### 第 6 段 · 原文件第 41～43 行

```python
# 2. 补强优先级 = 差距 × 面试频率；同分时按名字排序，保证输出确定
def priority(it: Item) -> int:
    return (2 - it.score) * it.freq
```

#### 第 7 段 · 原文件第 45～49 行

```python
todo = sorted((i for i in ITEMS if i.score < 2), key=lambda i: (-priority(i), i.name))
print("== 补强优先级 Top 3 ==")
for rank, it in enumerate(todo[:3], 1):
    print(f"{rank}. [{it.line}] {it.name}：差距 {2 - it.score} × 频率 {it.freq} = {priority(it)}")
print(f"其余 {len(todo) - 3} 项放进复习卡，每周过一遍")
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 五条主线掌握度 ==
███████░░░  67%  Python 后端
████████░░  83%  LLM / RAG
█████░░░░░  50%  Agent 核心
███████░░░  67%  Agent 工程化
████████░░  75%  YokeDev
== 补强优先级 Top 3 ==
1. [Agent 核心] MCP 传输与能力协商：差距 2 × 频率 2 = 4
2. [Python 后端] asyncio 取消与超时：差距 1 × 频率 3 = 3
3. [LLM / RAG] 召回评测 Recall@k / MRR：差距 1 × 频率 3 = 3
其余 4 项放进复习卡，每周过一遍
```

## 自测题（先作答，再点开答案）

### 1. 先作答

知识点 A：得分 0，面试频率 1；知识点 B：得分 1，面试频率 3。按"差距 × 频率"谁先补？

- A. A 先补，因为它是 0 分
- B. B 先补，B 的优先级 3 大于 A 的 2
- C. 一样，都要补

<details><summary>答案与解析</summary>

**正确答案：B**。A：(2−0)×1 = 2；B：(2−1)×3 = 3。0 分不等于最紧急，面试频率要算进去。

</details>

### 2. 先作答

async with asyncio.timeout(1): await slow()，slow 里有 try/finally。1 秒后会发生什么？

- A. slow 继续在后台跑完
- B. slow 在当前 await 处收到 CancelledError，finally 执行，外层抛 TimeoutError
- C. 整个事件循环停止

<details><summary>答案与解析</summary>

**正确答案：B**。超时通过取消实现：内部是 CancelledError，退出 async with 时转换成 TimeoutError。

</details>

### 3. 先作答

检索评测：3 个问题，正确文档的排名分别是 1、2、没找到（前 5 条里都没有）。MRR 是多少？

- A. 0.5
- B. 0.75
- C. 1.0

<details><summary>答案与解析</summary>

**正确答案：A**。(1 + 1/2 + 0) / 3 = 0.5。没找到的记 0 分。

</details>

### 4. 先作答

下面哪种领任务的写法在并发下是安全的？

- A. 先 SELECT status，等于 queued 再 UPDATE
- B. UPDATE ... WHERE id=:id AND status='queued'，检查影响行数是否为 1
- C. 在 Python 里加 threading.Lock

<details><summary>答案与解析</summary>

**正确答案：B**。条件更新是一条原子语句；多个进程 / 多台机器时 threading.Lock 管不到。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 补短板先补哪个？</summary>

按"差距（2 − 得分）× 面试频率"排序，取前 3 项做闭环，其余进复习卡。

</details>

<details><summary>2. 一个知识点怎么算"补完了"？</summary>

闭卷能写出来、20 行代码能跑、30 秒能讲清、扛得住 3 层追问。

</details>

<details><summary>3. RAG 答非所问先查什么？</summary>

先看检索的 Recall@k：找不到是检索问题，找到了答错是生成问题。

</details>

## 动手任务

复制今天的代码，把 `ITEMS` 换成你自己的打分（至少 Python 后端、LLM / RAG 各 6 项，频率来自"求职"页的面试记录），运行得到 Top 3。对 Top 3 里属于 Python 后端或 LLM / RAG 的项，各做一次 45 分钟闭环，交付：`yoke-agent/docs/review/gap-week51.md`，每项写"闭卷写出的内容 + 20 行验证代码 + 30 秒讲稿 + AI 追问到第几层"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位武汉 AI Agent 平台研发岗的技术面试官，现在帮我检验 Python 后端和 LLM / RAG 两条线的短板。我会告诉你我打分最低的 3 个知识点。规则：每个知识点先让我闭卷讲 30 秒，然后顺着我的回答追问 3 层（怎么做 → 为什么 → 出问题或量大了怎么办）；我答完不要直接给标准答案，只指出漏了什么、给一个提示让我再答一次；3 个点都问完后，按 0 / 1 / 2 分给每个点打分，并说明到 2 分还差什么。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 351 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day350](../Day350/README.md) ｜ [总目录](../INDEX.md) ｜ [Day352 →](../Day352/README.md)
