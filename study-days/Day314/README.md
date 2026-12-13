# Day 314 · 项目 M45：面试反馈修复（一）

> 第 45 周 · 投递与面试（一） ｜ 阶段 P6 · 投递与面试
> 日期：2027-10-23（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M45：从求职页记录里挑出 2 个被问倒的项目问题，一个补实现（上下文按组裁剪，tool_calls 和 tool 结果成组保留），一个补设计文档（外部系统不支持幂等键时的崩溃恢复），更新题库并在模拟面试里重答

**为什么值得学**：面试官问倒你的问题，很可能下一家公司还会问；把它变成项目里的代码和文档，下次就能讲"我是怎么做的"而不是"我觉得可以这样"。这也是第 45～52 周项目日的固定做法：面试反馈驱动项目改进

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 上下文裁剪为什么要按组？
2. M45 的做法？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，目标是 **M45：面试反馈修复（一）**。技术栈按需。交付物：从求职页记录里挑出 2 个被问倒的项目问题，补实现或补设计文档。下面 6 步按顺序做。

**第 1 步：挑问题、写原因（20 分钟）**

打开"求职"页的面试记录和第 310、311 天的复盘，挑出**和项目直接相关、而且被问倒**的问题。示例：

| 问题 | 当时怎么答 | 为什么被问倒 | 补什么 |
| --- | --- | --- | --- |
| 多轮对话超过上下文窗口怎么裁剪？裁掉 tool 消息会怎样？ | "从最早的消息开始删" | 没想到 tool 消息必须跟在发起它的 tool_calls 后面，单独删会让请求报错 | **补实现**：按组裁剪 |
| 工具执行完、Checkpoint 没写就崩了，外部系统又不支持幂等键怎么办？ | 答到幂等键就卡住 | 只考虑了支持幂等键的外部系统 | **补设计文档**：意图记录 + 查询确认 |

**挑选标准**：优先补"一周内能做完、能演示"的；需要大改架构的写设计文档，说清楚方案和取舍。

**第 2 步：问题一，先写失败的测试（20 分钟）**

```
def test_trim_keeps_tool_pairs():
    out = safe_trim(HISTORY, budget=175)
    assert check(out) == "合法"            # 不能出现孤立的 tool 消息
    assert out[0]["role"] == "system"      # system 必须保留

def test_naive_trim_breaks():              # 反例：证明旧做法确实有问题
    assert check(naive_trim(HISTORY, 175)).startswith("400")
```

先让反例测试通过、正例测试失败（红），再写实现（绿）。反例测试是给面试官看的证据：旧做法**确实**会出错。

**第 3 步：实现按组裁剪（40 分钟）**

- 把消息分组：一条 assistant(tool_calls) 和紧跟着的所有 tool 结果是一组，其他消息各自一组。**组是裁剪的最小单位**。
- system 必须保留；从最新的一组往回装，装不下就停。
- 被丢掉的组用一句"已省略更早的 N 组对话"代替，并给这句提示预留 token；更好的做法是把丢掉的部分用小模型做成摘要（第 15 周的上下文压缩），本次先做省略提示。
- token 估算：今天代码按字符数示意，真实项目里用模型对应的分词器计数（第 10 周 Token 计数），并留 10% 余量。

**常见坑**：只看 role 不看 tool_call_id，一组里有多个并行 tool 结果时只保留了一个；裁剪后第一条非 system 消息是 assistant，有的模型要求 user 开头；把用户最新的问题也裁掉了（最新一条 user 消息应该和 system 一样必留）。

**第 4 步：问题二，写设计文档（40 分钟）**

在 `docs/adr/` 下新建一篇 ADR（第 42 周的格式），结构：

```
标题：外部系统不支持幂等键时的崩溃恢复
背景：工具执行完、Checkpoint 写入前 Worker 崩溃，恢复后会重复执行
方案：
  1. 执行前写 intents(run_id, step, tool, args_hash, status='pending')
  2. 执行后同一事务写结果 + intents.status='done' + Checkpoint
  3. 恢复时遇到 status='pending' 的意图：
     a. 工具实现了 query_status（按业务键查询）→ 查到就补记结果，查不到再执行
     b. 没有查询能力 → 挂起，转人工确认
备选：两阶段（先创建草稿再确认发送）；接受至少一次并在下游去重
取舍：多一次写库；需要每个外部工具声明是否支持幂等 / 查询
影响：Tool Registry 增加 idempotent、queryable 两个元数据字段
```

**第 5 步：更新简历和题库（20 分钟）**

- 题库：两道题都写上新的 30 秒标准答案，答案里说"我在 YokeAgent 里是这样做的"，附 PR 链接。
- 简历：如果这个改进有亮点（比如"上下文按组裁剪，消除了长对话场景下的 400 错误"），加进项目经历；没有就不加，不要为了加而加。

**第 6 步：模拟面试重答（30 分钟）**：到"面试"页选 **项目深挖**，让 AI 专门问这两道题并追问 3 层，录音，对比第一次被问倒时的回答。

下面的代码就是第 3 步的最小可运行版本：8 条历史消息共 216 token，预算 175。逐条删的做法删掉最早的 user 和 assistant(tool_calls) 之后刚好装得下，留下了一条孤立的 tool 消息，模拟的 API 校验返回 400；按组删的做法把 t1 这一组整体丢掉，换成省略提示，合法。

**面试这样答：**上下文超长时，我在 YokeAgent 里按"组"裁剪：一条带 tool_calls 的 assistant 消息和它的所有 tool 结果是一组，要么整组保留要么整组丢弃，因为 API 要求 tool 消息前面必须有对应的 tool_calls。system 和最新的用户问题必留，从最新的组往回装，装不下的用一句省略提示或者摘要代替。这个问题是我面试时被问倒后补的，补之前我写了一个反例测试，证明逐条删确实会产生 400 错误。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day314_trim_context.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 314        # 打开这一天
node study-days/day.js 314 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day314_trim_context.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 16 | `def tokens()` |
| 20 | `def check()` |
| 30 | `def naive_trim()` |
| 38 | `def group()` |
| 49 | `def safe_trim()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# M45 补实现：被问倒的"上下文超长怎么裁剪"。裁剪时 system 必留，assistant 的 tool_calls 和对应的 tool 结果必须成组保留或成组丢弃
Msg = dict
```

#### 第 2 段 · 原文件第 4～13 行

```python
HISTORY: list[Msg] = [
    {"role": "system", "content": "你是 YokeAgent 的运维助手" * 2},
    {"role": "user", "content": "帮我查一下昨天失败的任务" * 3},
    {"role": "assistant", "tool_calls": [{"id": "t1", "name": "list_runs"}], "content": ""},
    {"role": "tool", "tool_call_id": "t1", "content": "run-7 失败，原因超时。" * 6},
    {"role": "assistant", "content": "昨天有 1 个任务失败：run-7 超时。"},
    {"role": "user", "content": "重跑 run-7"},
    {"role": "assistant", "tool_calls": [{"id": "t2", "name": "retry_run"}], "content": ""},
    {"role": "tool", "tool_call_id": "t2", "content": "run-7 已重新入队"},
]
```

#### 第 3 段 · 原文件第 16～17 行

```python
def tokens(m: Msg) -> int:
    return len(m.get("content", "")) + 10 * len(m.get("tool_calls", []))  # 示意：按字符数估算
```

#### 第 4 段 · 原文件第 20～27 行

```python
def check(msgs: list[Msg]) -> str:
    """模拟 API 的校验：tool 消息前面必须有发起它的 tool_calls"""
    open_ids: set[str] = set()
    for m in msgs:
        open_ids |= {c["id"] for c in m.get("tool_calls", [])}
        if m["role"] == "tool" and m["tool_call_id"] not in open_ids:
            return f"400 错误：tool 消息 {m['tool_call_id']} 找不到对应的 tool_calls"
    return "合法"
```

#### 第 5 段 · 原文件第 30～35 行

```python
def naive_trim(msgs: list[Msg], budget: int) -> list[Msg]:
    """被问倒时的做法：保留 system，从最早的消息开始一条条删"""
    sys, rest = msgs[:1], msgs[1:]
    while sum(map(tokens, sys + rest)) > budget:
        rest = rest[1:]
    return sys + rest
```

#### 第 6 段 · 原文件第 38～46 行

```python
def group(msgs: list[Msg]) -> list[list[Msg]]:
    """把 assistant(tool_calls) 和紧跟着的 tool 结果打成一组，组是裁剪的最小单位"""
    groups: list[list[Msg]] = []
    for m in msgs:
        if m["role"] == "tool":
            groups[-1].append(m)
        else:
            groups.append([m])
    return groups
```

#### 第 7 段 · 原文件第 49～61 行

```python
def safe_trim(msgs: list[Msg], budget: int) -> list[Msg]:
    sys, groups = msgs[:1], group(msgs[1:])
    kept: list[list[Msg]] = []
    used = sum(map(tokens, sys)) + 20             # 给"已省略"提示预留 20
    for g in reversed(groups):                    # 从最新的一组往回装，装不下就停
        cost = sum(map(tokens, g))
        if used + cost > budget:
            break
        kept.insert(0, g)
        used += cost
    dropped = len(groups) - len(kept)
    note = [{"role": "user", "content": f"（已省略更早的 {dropped} 组对话）"}] if dropped else []
    return sys + note + [m for g in kept for m in g]
```

#### 第 8 段 · 原文件第 64～69 行

```python
BUDGET = 175
print("原始 token：", sum(map(tokens, HISTORY)), "预算：", BUDGET)
for name, fn in [("逐条删", naive_trim), ("按组删", safe_trim)]:
    out = fn(HISTORY, BUDGET)
    roles = " ".join(m["role"][0] for m in out)
    print(f"{name}：保留 {len(out)} 条 [{roles}] token={sum(map(tokens, out))} → {check(out)}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
原始 token： 216 预算： 175
逐条删：保留 6 条 [s t a u a t] token=170 → 400 错误：tool 消息 t1 找不到对应的 tool_calls
按组删：保留 6 条 [s u a u a t] token=100 → 合法
```

## 本周项目里程碑 M45

**面试反馈修复（一）** ｜ 技术栈：按需

从求职页记录里挑出 2 个被问倒的项目问题，补实现或补设计文档

验收标准：

- [ ] 列出被问倒的问题和原因
- [ ] 至少补 1 个实现
- [ ] 更新简历或题库
- [ ] 在模拟面试里重答一次

**面试讲法**：把面试暴露的问题变成项目改进，下次被问到就能讲实际做法。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# "逐条删"为什么报 400？
```

- A. token 超过预算
- B. 留下了 t1 的 tool 结果，但发起它的 assistant(tool_calls) 被删了
- C. system 消息被删了

<details><summary>答案与解析</summary>

**正确答案：B**。逐条删在删掉 user 和 assistant(tool_calls) 后 token = 170 ≤ 175 就停了，第一条非 system 消息是孤立的 tool 消息。

</details>

### 2. 先作答

# "按组删"保留的 6 条消息角色依次是？

- A. s t a u a t
- B. s u a u a t
- C. s u a t u a

<details><summary>答案与解析</summary>

**正确答案：B**。system + 省略提示（user）+ "昨天有 1 个任务失败"（assistant）+ "重跑 run-7"（user）+ t2 这一组（assistant + tool）。

</details>

### 3. 先作答

M45 的四条验收标准不包括哪一项？

- A. 列出被问倒的问题和原因
- B. 至少补 1 个实现
- C. 把所有面试题都补上实现

<details><summary>答案与解析</summary>

**正确答案：C**。验收标准是：列出问题和原因、至少补 1 个实现、更新简历或题库、在模拟面试里重答一次。

</details>

### 4. 先作答

"外部系统不支持幂等键"这种需要改架构的问题，M45 里最合适的处理是？

- A. 不管它
- B. 写一篇 ADR 说清方案、备选和取舍
- C. 在简历里写"已解决"

<details><summary>答案与解析</summary>

**正确答案：B**。短期做不完的改动用设计文档讲清楚，面试时能讲出方案和取舍；没做完不能写成已解决。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 上下文裁剪为什么要按组？</summary>

API 要求 tool 消息前面必须有发起它的 tool_calls，单独删掉其中一条会报错；所以 assistant(tool_calls) 和它的 tool 结果要整组保留或整组丢弃。

</details>

<details><summary>2. M45 的做法？</summary>

挑 2 个被问倒的项目问题，写清原因；能一周做完的先写反例测试再补实现，要改架构的写 ADR；更新题库和简历；模拟面试重答。

</details>

## 动手任务

按上面 6 步完成 M45，提交到 YokeAgent 仓库：裁剪函数和测试放在 Runtime 的上下文模块里，ADR 放 `docs/adr/`。**验收标准**（和"项目"页一致）：① 列出被问倒的问题和原因；② 至少补 1 个实现；③ 更新简历或题库；④ 在模拟面试里重答一次。跑一遍 `uv run pytest -q tests/runtime/test_context_trim.py` 截图（包含反例测试），附上重答录音。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M45：根据面试反馈补了上下文按组裁剪（粘贴代码和测试）和一篇"外部系统不支持幂等键时的崩溃恢复"ADR（粘贴）。请按大厂 Code Review 的标准审查：裁剪逻辑在并行 tool_calls、最新 user 消息、超长单条消息这些边界下会不会出错；ADR 的方案有没有漏掉的失败路径。只列问题、风险等级和原因，不要直接给改好的代码。最后用面试官的口吻就这两个点各追问我 2 层。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 314 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day313](../Day313/README.md) ｜ [总目录](../INDEX.md) ｜ [Day315 →](../Day315/README.md)
