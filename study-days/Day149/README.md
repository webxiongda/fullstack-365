# Day 149 · 长期记忆：语义、情景与程序记忆

> 第 22 周 · Agent Memory ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-11（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能区分长期记忆的三类（语义、情景、程序），按 (租户, 用户) 命名空间存储并按类型检索，再分段组装进 system prompt

**为什么值得学**："Agent 记住用户"是产品体验的分水岭，也是面试必问的 Memory 设计题；分清三类记忆，才能回答"存什么、怎么用、和 RAG 有什么区别"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 长期记忆的三种类型？
2. 长期记忆和 RAG 有什么区别？
3. 长期记忆怎么检索才稳？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 长期记忆 | 跨会话保留的信息，新开一个对话还能用上 |
| 语义记忆 semantic | 关于用户和世界的**事实**：偏好 TypeScript、在武汉、公司用 PostgreSQL |
| 情景记忆 episodic | **发生过的事**：上次部署失败是因为端口被占用、上周帮他改过简历 |
| 程序记忆 procedural | **怎么做事的规则**：部署前先查端口、提交前跑 ruff，通常体现为 system prompt 或技能说明 |
| 命名空间 namespace | 记忆的"文件夹路径"，如 `("acme", "u_bear", "semantic")`，隔离和检索都靠它 |
| Store | LangGraph 里跨 thread 的长期存储，和按 thread 存的 Checkpoint 是两回事 |

**结论**：短期记忆跟着会话走，长期记忆跟着**人**走。长期记忆按用途分三类：语义记忆回答"他是谁、喜欢什么"，情景记忆回答"以前遇到过什么"，程序记忆回答"应该怎么做"。存的时候按 **(租户, 用户, 类型)** 分命名空间，用的时候按类型分别检索，再分段放进 prompt，让模型知道哪句是事实、哪句是经验、哪句是规则。

**1. 三类记忆对照**

| 类型 | 例子 | 什么时候写 | 怎么用 |
| --- | --- | --- | --- |
| 语义 | 偏好 TypeScript；在武汉 | 用户说出稳定事实或偏好时 | 放进 system 的"用户信息"段，或更新成结构化画像（第 151 天） |
| 情景 | 12-20 部署失败，换端口解决 | 一次任务结束后，总结成"情况 → 做法 → 结果" | 遇到相似任务时检索出来当 few-shot 示例 |
| 程序 | 部署前先跑 lsof 查端口 | 从多次成功 / 失败中归纳出规则，或用户明确要求 | 直接改写 system prompt 或技能文件 |

这套分法来自认知科学，后来被 CoALA 等 Agent 架构论文采用，LangGraph 的 Memory 文档也用这三个词。你每天用的 `AGENTS.md` 就是一份程序记忆。

**2. 今天代码在做什么**

- 假 Embedding：每个字符按 md5 分到 64 个桶里计数再归一化，相同的字越多余弦相似度越高。真实项目换成 Embedding 模型（第 12 周）。
- 先按命名空间取出这个用户的记忆，再按类型过滤，最后算相似度。**先过滤再排序**，别的用户的记忆根本不会参与计算，`("acme", "u_other")` 查出来是空列表。
- query"部署又失败了，端口好像被占用"命中了情景记忆（0.476）和程序记忆（0.382），语义记忆最高只有 0.291，和问题关系不大。真实项目要设**最低分阈值**，低于阈值就不放进 prompt，否则会塞进无关信息。

**3. 长期记忆和 RAG 的区别**

|  | RAG 知识库 | 长期记忆 |
| --- | --- | --- |
| 内容来源 | 文档、手册，管理员上传 | 和用户的交互中抽取 |
| 归属 | 租户共享 | 属于某个用户 |
| 变化 | 文档更新时批量重建 | 每次对话都可能增、改、删 |
| 难点 | 切片、召回、重排 | 写什么、冲突怎么合并、什么时候忘、用户删除权 |

底层技术相同（Embedding + 向量检索，YokeAgent 都用 pgvector），区别在写入和生命周期。

**4. LangGraph Store 写法（参考，以 1.3.2 为准，已实测）**

```
from langgraph.store.memory import InMemoryStore   # 生产换 PostgresStore
from langgraph.runtime import Runtime

store = InMemoryStore(index={"embed": embed_fn, "dims": 1536, "fields": ["text"]})
store.put(("acme", "u_bear", "semantic"), "lang", {"text": "偏好 TypeScript"})
hits = store.search(("acme", "u_bear"), query="用什么语言写", limit=3)   # 按前缀检索

def answer(state: State, runtime: Runtime) -> dict:
    mems = runtime.store.search(("acme", state["user_id"]), query=state["question"], limit=3)
    ...
app = graph.compile(checkpointer=saver, store=store)   # Checkpoint 管会话，Store 管长期
```

**5. 坑**

- **所有记忆混在一起检索**：事实、经历、规则一起按相似度排序，规则类记忆常常被挤掉。按类型分别取 top-k。
- **不设阈值**：每次都塞 3 条进去，哪怕都不相关，模型会被误导。
- **把情景记忆当事实**：上次换了 8001 端口不代表以后都用 8001，放进 prompt 时标明"这是过去的经历"。
- **命名空间从请求参数取**：和第 7 周的租户隔离一样，user_id 只从登录态取（第 152 天细讲）。

**前端类比**：短期记忆像组件 state，刷新就没；长期记忆像存在服务端的用户设置，换设备登录还在。三类记忆像 localStorage 里分开的三个 key：`profile`、`history`、`rules`。

**在 YokeAgent 里**：memories 表带 `tenant_id`、`user_id`、`kind` 三列；回答前按 kind 各检索 top-2、过阈值后分段写进 system prompt；程序记忆积累到一定数量由管理员审核后合并进 Agent 的系统提示。

**面试这样答：**短期记忆是会话内的上下文，长期记忆跨会话、跟着用户走。长期记忆我按用途分三类：语义记忆存事实和偏好，情景记忆存过去的任务经历，程序记忆存做事的规则，通常体现为 system prompt。存储按租户、用户、类型分命名空间，检索时先按命名空间过滤再算相似度，各类型分别取 top-k 并设最低分阈值，分段放进 prompt。它和 RAG 底层技术一样，区别在于记忆来自交互、归属个人、会频繁增改删，难点是写入策略和生命周期。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day149_long_term_memory.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 149        # 打开这一天
node study-days/day.js 149 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day149_long_term_memory.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `def embed()` |
| 16 | `def cosine()` |
| 21 | `class Memory` |
| 27 | `class LongTermMemory` |
| 28 | `def __init__()` |
| 31 | `def add()` |
| 34 | `def search()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 长期记忆三类：语义（事实/偏好）、情景（发生过的事）、程序（做事的规则），用假向量检索
import hashlib
import math
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 7～13 行

```python
def embed(text: str, dim: int = 64) -> list[float]:
    # 假 Embedding：每个字符按 md5 落到一个桶里计数，再归一化；相同的字越多越相似
    v = [0.0] * dim
    for ch in text:
        v[int(hashlib.md5(ch.encode()).hexdigest(), 16) % dim] += 1
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]
```

#### 第 3 段 · 原文件第 16～17 行

```python
def cosine(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))
```

#### 第 4 段 · 原文件第 20～24 行

```python
@dataclass
class Memory:
    kind: str  # semantic / episodic / procedural
    text: str
    vec: list[float]
```

#### 第 5 段 · 原文件第 27～29 行

```python
class LongTermMemory:
    def __init__(self) -> None:
        self.items: dict[tuple[str, str], list[Memory]] = {}  # 命名空间 (租户, 用户)
```

#### 第 6 段 · 原文件第 31～32 行

```python
    def add(self, ns: tuple[str, str], kind: str, text: str) -> None:
        self.items.setdefault(ns, []).append(Memory(kind, text, embed(text)))
```

#### 第 7 段 · 原文件第 34～37 行

```python
    def search(self, ns: tuple[str, str], query: str, kind: str, k: int = 1) -> list[tuple[float, str]]:
        q = embed(query)
        hits = [(round(cosine(q, m.vec), 3), m.text) for m in self.items.get(ns, []) if m.kind == kind]
        return sorted(hits, reverse=True)[:k]
```

#### 第 8 段 · 原文件第 40～47 行

```python
ltm = LongTermMemory()
ns = ("acme", "u_bear")
ltm.add(ns, "semantic", "用户偏好 TypeScript，回答里的代码用 TS 写")
ltm.add(ns, "semantic", "用户在武汉，时区 Asia/Shanghai")
ltm.add(ns, "episodic", "12-20 部署 YokeAgent 失败：8000 端口被占用，换 8001 解决")
ltm.add(ns, "episodic", "12-22 RAG 召回差：切片太大，改成 500 字后变好")
ltm.add(ns, "procedural", "部署前先跑 lsof -i 检查端口，再 docker compose up")
ltm.add(ns, "procedural", "改完代码先跑 ruff 和 pytest 再提交")
```

#### 第 9 段 · 原文件第 49～52 行

```python
query = "部署又失败了，端口好像被占用"
print("query:", query)
for kind in ["semantic", "episodic", "procedural"]:
    print(f"{kind:>10}:", ltm.search(ns, query, kind))
```

#### 第 10 段 · 原文件第 54～60 行

```python
# 组装进 Prompt：三类记忆放在不同段落，模型知道哪个是事实、哪个是经验、哪个是规则
profile = ltm.search(ns, "代码用什么语言写", "semantic")[0][1]
episode = ltm.search(ns, query, "episodic")[0][1]
rule = ltm.search(ns, query, "procedural")[0][1]
print("--- system prompt ---")
print(f"[用户事实] {profile}\n[相关经历] {episode}\n[操作规程] {rule}")
print("别的用户查不到:", ltm.search(("acme", "u_other"), query, "episodic"))
```

### 参考输出（你的程序最后应该打印出这些）

```text
query: 部署又失败了，端口好像被占用
  semantic: [(0.291, '用户偏好 TypeScript，回答里的代码用 TS 写')]
  episodic: [(0.476, '12-20 部署 YokeAgent 失败：8000 端口被占用，换 8001 解决')]
procedural: [(0.382, '部署前先跑 lsof -i 检查端口，再 docker compose up')]
--- system prompt ---
[用户事实] 用户偏好 TypeScript，回答里的代码用 TS 写
[相关经历] 12-20 部署 YokeAgent 失败：8000 端口被占用，换 8001 解决
[操作规程] 部署前先跑 lsof -i 检查端口，再 docker compose up
别的用户查不到: []
```

## 自测题（先作答，再点开答案）

### 1. 先作答

"上周三帮用户排查过 Redis 连接超时，原因是连接池太小"属于哪类记忆？

- A. 语义记忆
- B. 情景记忆
- C. 程序记忆

<details><summary>答案与解析</summary>

**正确答案：B**。描述的是一次发生过的事（情况 → 原因），是情景记忆。

</details>

### 2. 看代码，猜输出

```python
# 运行今天的代码
print(ltm.search(("acme", "u_other"), query, "episodic"))
```

- A. []
- B. [(0.476, '12-20 部署 YokeAgent 失败……')]
- C. 报 KeyError

<details><summary>答案与解析</summary>

**正确答案：A**。先按命名空间取记忆，u_other 没有任何记忆，get 返回空列表，结果为空。

</details>

### 3. 先作答

今天的 query 命中语义记忆的最高分只有 0.291，生产里应该怎么处理？

- A. 照样放进 prompt，多总比少好
- B. 设最低分阈值，低于阈值的不放进 prompt
- C. 把 k 调大到 10

<details><summary>答案与解析</summary>

**正确答案：B**。不相关的记忆会误导模型，要用阈值过滤。

</details>

### 4. 先作答

"提交代码前先跑 ruff 和 pytest"最适合怎么使用？

- A. 当成用户事实放进画像
- B. 作为程序记忆写进 system prompt 或技能说明
- C. 只在用户问到 ruff 时检索

<details><summary>答案与解析</summary>

**正确答案：B**。这是做事的规则，属于程序记忆，应当在相关任务中始终生效。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 长期记忆的三种类型？</summary>

语义记忆：事实和偏好；情景记忆：发生过的事和经验；程序记忆：做事的规则，通常体现为 system prompt 或技能。

</details>

<details><summary>2. 长期记忆和 RAG 有什么区别？</summary>

底层都是 Embedding + 向量检索；RAG 内容来自文档、租户共享、批量更新，记忆来自交互、归属个人、频繁增改删，难点在写入策略和生命周期。

</details>

<details><summary>3. 长期记忆怎么检索才稳？</summary>

按 (租户, 用户, 类型) 命名空间先过滤再算相似度，各类型分别取 top-k，设最低分阈值，分段标明来源放进 prompt。

</details>

## 动手任务

在今天代码基础上：① 给 `search` 加 `min_score` 参数（默认 0.35），重新跑，确认语义记忆那条被过滤掉；② 加一个 `search_all(ns, query)`，三类各取 top-1、过阈值后按"[用户事实] / [相关经历] / [操作规程]"拼成 prompt 段落，没有命中的段落不输出；③ 自己写 2 条情景记忆和 1 条程序记忆，换一个 query（比如"RAG 回答不准"）验证命中。交付：代码 + 输出截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Agent 长期记忆的三种类型（语义、情景、程序），并用假向量做了按命名空间和类型的检索（代码在下面）。请你给我 6 条真实对话片段，让我逐条判断该不该存、存成哪一类、命名空间怎么写。每次只给一条，等我回答后再点评，最后总结我判断错的规律，不要提前给出答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 149 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day148](../Day148/README.md) ｜ [总目录](../INDEX.md) ｜ [Day150 →](../Day150/README.md)
