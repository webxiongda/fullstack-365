# Day 124 · 工具结果裁剪与上下文预算

> 第 18 周 · 工具系统 ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-16（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能给工具结果做裁剪（文本头尾截断、列表只留前 N 条、完整内容外置），并在整段上下文超预算时优先压缩旧的工具结果

**为什么值得学**：M18 验收要求"工具返回内容超长时自动截断"；工具结果是 Agent 最大的 token 来源，面试问"Agent 的上下文怎么管"时这是必答点

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 工具结果太长怎么处理？
2. 整段上下文超预算怎么办？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 上下文预算 | 一次请求里最多能放多少 token：窗口大小减去系统提示、工具 Schema 和预留给输出的部分 |
| 头尾截断 | 长文本只保留开头和结尾，中间换成"省略 N 字符" |
| artifact 外置 | 完整结果另存（对象存储 / 数据库），上下文里只放引用，模型需要时再用工具读取 |
| 压缩占位 | 旧的工具结果内容换成一行"已压缩，需要时读取"，消息本身保留 |
| token 估算 | 调用前粗略估计 token 数，用于预判；精确值以模型返回的 usage 为准 |
| Lost in the middle | 上下文太长时，模型对中间部分的信息利用变差 |

**结论**：上下文是有预算的资源，工具结果是最大的开销。管理分两层：**单个结果入场前就裁剪**（并告诉模型被裁了、怎么拿全文），**整段上下文超预算时先压缩最旧的工具结果**，系统提示、用户问题和最近几步不动。

**1. 为什么工具结果要管**

- **贵**：一个 SQL 查询或一份日志就可能几万 token，而且第 115 天讲过历史每轮全量重发，第 2 步拿到的大结果，后面每一步都要再付一次钱。
- **撑爆**：超过上下文窗口直接报错，run 失败。
- **变笨**：上下文越长，模型越容易忽略中间的关键信息，回答质量反而下降。

**2. 第一层：单个结果入场前裁剪**

| 结果类型 | 裁剪方式 |
| --- | --- |
| 日志、命令输出 | 头尾截断，对齐到整行；报错通常在结尾，所以尾部要留 |
| 列表、查询结果 | 只留前 N 条，附上 total 和 truncated，让模型决定要不要翻页 |
| JSON 对象 | 只保留模型需要的字段，去掉 id 以外的内部字段、空值 |
| 网页、文档 | 转纯文本，按相关度只取片段（第 12～13 周的检索思路） |

最好的裁剪发生在**设计工具时**：search 返回片段而不是整篇文档，list 默认分页，接口天生就是"给模型看的"。

**3. 一定要告诉模型"被裁了"**：今天的截断结果里写着"省略 1368 字符，完整内容 artifact://run9/step2.log"。如果悄悄截断，模型会以为自己看到了全部，得出"日志里没有错误"这种错误结论。告诉它被裁了，并给一个 `read_artifact(ref, offset)` 工具，它就能按需读取。

**4. 第二层：整段上下文超预算**

```
可用预算 = 上下文窗口 - 系统提示 - 工具 Schema - 预留输出（max_tokens）
超了怎么办（按顺序）：
  ① 最旧的 tool 结果换成占位符         ← 今天代码做的
  ② 更早的几轮对话压缩成摘要           ← 第 15 周学过
  ③ 还不够：停下，stop_reason=context_overflow
```

- **换内容，不删消息**：tool 消息被删掉，assistant 里的 tool_call_id 就对不上了，真实 API 直接报 400（第 115 天的硬规则）。所以只把 content 换成占位符。
- **不动的部分**：system、用户的问题、最近 keep_recent 条。今天代码只压缩了第 2 条（最旧的告警列表），压完就够预算了，CPU 曲线保留。
- **不改原历史**：代码里先复制再改，数据库里的 steps 永远是完整的，只有"发给模型的视图"被压缩。前端类比：Redux 里存完整数据，selector 只取页面需要的部分。

**5. 和 Prompt 缓存的冲突**：压缩会改动历史前缀，导致缓存命中失效（第 11 周）。不要每一轮都压一点，而是超过阈值时一次压一大段，压完之后的前缀又能稳定命中缓存。

**6. token 估算**：今天用"中文 1 字约 1 token、其他约 4 字符 1 token"粗估，只用于调用前判断要不要压缩；生产环境用对应模型的分词器，账单和预算统计以模型返回的 usage 为准。

**在 YokeAgent 里**：Registry 元数据加 `max_chars`，执行器统一裁剪并把全文存到 artifacts 表；Runner 每次调模型前调用 `fit_budget` 生成发给模型的视图；看板统计每个工具的平均结果长度，长期偏大的工具要改设计。

**面试这样答：**我把上下文当成有预算的资源管。第一层在工具结果入场前裁剪：日志做头尾截断、列表只留前 N 条并带 total、完整内容存成 artifact，并明确告诉模型被截断了、可以用工具按需读取，避免它误以为看到了全部。第二层在每次调模型前检查整段上下文，超预算时先把最旧的工具结果换成占位符，再把早期对话压缩成摘要，系统提示、用户问题和最近几步不动；只换内容不删消息，保证 tool_call_id 配对不报错。原始历史完整落库，压缩的只是发给模型的视图。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day124_truncate.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 124        # 打开这一天
node study-days/day.js 124 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day124_truncate.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `def est_tokens()` |
| 12 | `def clip_text()` |
| 20 | `def clip_rows()` |
| 24 | `def fit_budget()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 工具结果裁剪与上下文预算：单个结果头尾截断 / 列表只留前 N 条；整段对话超预算时先压缩旧的工具结果
import json
import math
```

#### 第 2 段 · 原文件第 5～8 行

```python
def est_tokens(text: str) -> int:
    """粗估 token：中文约 1 字 1 token，其余约 4 字符 1 token（生产环境用 tiktoken 等分词器）"""
    cjk = sum(1 for ch in text if "\u4e00" <= ch <= "\u9fff")
    return cjk + math.ceil((len(text) - cjk) / 4)
```

#### 第 3 段 · 原文件第 10 行

```python
ARTIFACTS: dict[str, str] = {}  # 完整结果另存（生产环境放对象存储），模型需要时再用工具按需读取
```

#### 第 4 段 · 原文件第 12～18 行

```python
def clip_text(text: str, max_chars: int, ref: str) -> str:
    if len(text) <= max_chars:
        return text
    ARTIFACTS[ref] = text
    head, tail = text[: max_chars * 2 // 3], text[-(max_chars // 3):]  # 日志类结果：开头和结尾最有用
    head, tail = head[: head.rfind("\n") + 1 or None], tail[tail.find("\n") + 1:]  # 对齐到整行，不切半行
    return f"{head}...[省略 {len(text) - len(head) - len(tail)} 字符，完整内容 {ref}]...\n{tail}"
```

#### 第 5 段 · 原文件第 20～22 行

```python
def clip_rows(rows: list[dict], keep: int) -> str:
    """列表结果只留前 keep 条，并告诉模型一共多少条，让它决定要不要翻页"""
    return json.dumps({"total": len(rows), "shown": rows[:keep], "truncated": len(rows) > keep}, ensure_ascii=False)
```

#### 第 6 段 · 原文件第 24～33 行

```python
def fit_budget(messages: list[dict], budget: int, keep_recent: int = 2) -> list[dict]:
    """超预算时从最旧的 tool 消息开始换成占位符；system、user 和最近 keep_recent 条不动"""
    msgs = [dict(m) for m in messages]  # 不改原历史，原历史还要写库
    total = lambda: sum(est_tokens(m["content"]) for m in msgs)
    for i, m in enumerate(msgs[: len(msgs) - keep_recent]):
        if total() <= budget:
            break
        if m["role"] == "tool":
            m["content"] = f"[第 {i} 条工具结果已压缩，需要时调用 read_artifact]"
    return msgs
```

#### 第 7 段 · 原文件第 35～38 行

```python
log = "\n".join(f"2026-12-01 10:00:{i:02d} INFO request ok" for i in range(40)) + "\nERROR db timeout at pool.acquire"
clipped = clip_text(log, 120, "artifact://run9/step2.log")
print(clipped)
print("原始", est_tokens(log), "tokens -> 裁剪后", est_tokens(clipped), "tokens")
```

#### 第 8 段 · 原文件第 40～41 行

```python
rows = [{"id": i, "title": f"工单{i}"} for i in range(1, 501)]
print(clip_rows(rows, keep=3))
```

#### 第 9 段 · 原文件第 43～56 行

```python
history = [
    {"role": "system", "content": "你是运维 Agent"},
    {"role": "user", "content": "排查昨晚的告警"},
    {"role": "tool", "content": "告警列表 " * 300},
    {"role": "tool", "content": "CPU 曲线 " * 60},
    {"role": "assistant", "content": "数据库连接池可能耗尽，我去看日志"},
    {"role": "tool", "content": clipped},
]
before = sum(est_tokens(m["content"]) for m in history)
fitted = fit_budget(history, budget=600)
after = sum(est_tokens(m["content"]) for m in fitted)
print(f"上下文 {before} -> {after} tokens（预算 600）")
for m in fitted:
    print(f"  {m['role']:9} {m['content'][:28]!r}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
2026-12-01 10:00:00 INFO request ok
2026-12-01 10:00:01 INFO request ok
...[省略 1368 字符，完整内容 artifact://run9/step2.log]...
ERROR db timeout at pool.acquire
原始 368 tokens -> 裁剪后 45 tokens
{"total": 500, "shown": [{"id": 1, "title": "工单1"}, {"id": 2, "title": "工单2"}, {"id": 3, "title": "工单3"}], "truncated": true}
上下文 1544 -> 288 tokens（预算 600）
  system    '你是运维 Agent'
  user      '排查昨晚的告警'
  tool      '[第 2 条工具结果已压缩，需要时调用 read_art'
  tool      'CPU 曲线 CPU 曲线 CPU 曲线 CPU 曲线 '
  assistant '数据库连接池可能耗尽，我去看日志'
  tool      '2026-12-01 10:00:00 INFO req'
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，40 行日志 + 1 行 ERROR，裁到 120 字符
# 估算 token 从多少降到多少？
```

- A. 368 → 45
- B. 368 → 120
- C. 1544 → 288

<details><summary>答案与解析</summary>

**正确答案：A**。原始日志估算 368 tokens，头尾截断后只剩 2 行开头 + 省略提示 + ERROR 行，约 45 tokens。1544 → 288 是整段上下文压缩的结果。

</details>

### 2. 看代码，猜输出

```python
# fit_budget(history, budget=600) 之后
# 哪条工具结果被换成了占位符？
```

- A. 告警列表和 CPU 曲线都被换了
- B. 只有最旧的告警列表
- C. 最新的日志结果

<details><summary>答案与解析</summary>

**正确答案：B**。从最旧的 tool 消息开始压缩，压完告警列表就降到预算以内，后面的不再动；最近 2 条本来就受保护。

</details>

### 3. 先作答

上下文超预算时，为什么把旧 tool 消息的 content 换成占位符，而不是直接删掉这条消息？

- A. 删除比替换慢
- B. 删掉后 assistant 里的 tool_call_id 没有对应结果，API 会报错
- C. 占位符能让模型恢复原内容

<details><summary>答案与解析</summary>

**正确答案：B**。每个 tool_call_id 都要有对应的 tool 消息，这是消息格式的硬规则。

</details>

### 4. 先作答

工具结果被截断，但没有告诉模型，最可能出现什么问题？

- A. 模型调用变慢
- B. 模型以为看到了全部内容，得出错误结论
- C. API 返回 400

<details><summary>答案与解析</summary>

**正确答案：B**。比如日志尾部的 ERROR 被裁掉，模型会说"日志里没有错误"。必须标明省略了多少、怎么读取全文。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 工具结果太长怎么处理？</summary>

入场前按类型裁剪（日志头尾截断、列表前 N 条 + total）、全文存 artifact，并告诉模型被截断以及怎么按需读取。

</details>

<details><summary>2. 整段上下文超预算怎么办？</summary>

先把最旧的工具结果换成占位符，再把早期对话摘要化，保留 system、用户问题和最近几步；只换内容不删消息；原历史完整落库。

</details>

## 动手任务

运行今天的代码，然后：① 实现 `read_artifact(ref, offset, limit)`，让模型能按需分段读取被截断的日志；② 给 `clip_rows` 加 `fields` 参数，只保留指定字段；③ 在 `fit_budget` 里加第二步：压完所有旧工具结果还超预算时，把最早的一条 assistant 消息换成"[早期推理已省略]"，仍超就返回 `None` 表示 context_overflow。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天实现了工具结果裁剪和上下文预算控制（粘贴代码）。请你扮演面试官，问我"一个 Agent 跑了 30 步，上下文快满了，你怎么办"，然后根据我的回答连环追问：裁剪策略、怎么让模型知道被裁了、压缩时的消息格式问题、和 Prompt 缓存的冲突。一次只问一个，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 124 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day123](../Day123/README.md) ｜ [总目录](../INDEX.md) ｜ [Day125 →](../Day125/README.md)
