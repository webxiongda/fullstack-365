# Day 153 · 项目 M22：Agent Memory

> 第 22 周 · Agent Memory ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-15（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M22：给 YokeAgent 加上短期会话记忆 + 长期记忆（写入前判断、跨会话检索、用户查看和删除、按租户隔离），存储用 PostgreSQL + pgvector

**为什么值得学**：Memory 是 Agent 从"工具"变成"助手"的关键一步，也是面试官最爱追问"你怎么决定记什么、怎么删"的地方；M22 让你有一套能演示的真实实现

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M22 的长期记忆怎么写入？
2. M22 怎么保证按租户隔离和用户可删除？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M22：Agent Memory**。技术栈：pgvector + PostgreSQL。先跑通下面的最小可运行版本（SQLite + 假向量代替 PostgreSQL + pgvector），看清"写入判断 → 新会话召回 → 查看 → 删除 → 租户隔离"整条链路，再按 7 步搬进项目。

**第 1 步：建表和索引（25 分钟）**

```
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE memories (
  id          bigserial PRIMARY KEY,
  tenant_id   text NOT NULL,
  user_id     text NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('semantic','episodic','procedural')),
  key         text,                       -- 语义记忆的稳定 key，如 pref.lang
  text        text NOT NULL,              -- 已脱敏
  embedding   vector(1536) NOT NULL,
  importance  real NOT NULL DEFAULT 0.5,
  pinned      boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  last_access timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON memories (tenant_id, user_id);
CREATE INDEX ON memories USING hnsw (embedding vector_cosine_ops);
CREATE UNIQUE INDEX ON memories (tenant_id, user_id, key) WHERE key IS NOT NULL;   -- 同 key 只留一条，冲突即覆盖
```

用 Alembic 写迁移（第 6 周）。**坑**：向量维度要和 Embedding 模型一致，换模型要重建列和索引。

**第 2 步：短期记忆（20 分钟）**：直接用 M21 的 Checkpoint，每个 run 一个 thread；调用模型前按第 148 天的规则裁剪（token 预算 + tool 成对 + 滚动摘要）。

**第 3 步：写入前判断（30 分钟）**

- 会话结束后投递 `extract_memories(run_id)` 异步任务，只读 `role=user` 的消息（防投毒）。
- 把这些消息和该用户已有的记忆一起交给小模型，输出第 150 天的 `MemoryDecision` 列表，`should_write=False` 的丢弃。
- 写入前脱敏；有 key 的用 `INSERT ... ON CONFLICT (tenant_id, user_id, key) WHERE key IS NOT NULL DO UPDATE` 覆盖，旧值写进 memory_history。
- 用户明确说"记住"的走热路径：Agent 调 `save_memory` 工具当场写，`pinned=true`。

**第 4 步：检索并注入 prompt（25 分钟）**

```
SELECT text, 1 - (embedding <=> :q) AS score
FROM memories
WHERE tenant_id = :tid AND user_id = :uid AND kind = :kind     -- 先过滤，再排序
ORDER BY embedding <=> :q
LIMIT 2;
```

三类各取 top-2，低于阈值（先用 0.3，按评测调）的丢掉，按"[用户事实] / [相关经历] / [操作规程]"分段写进 system prompt。命中的记忆更新 `last_access`，给遗忘算法用。

**第 5 步：用户查看和删除 API（25 分钟）**

- `GET /memories`：分页列出当前用户的记忆，带 kind、创建时间、来源 run。
- `DELETE /memories/{id}`：条件里带 tenant_id 和 user_id，影响行数为 0 返回 404。
- `DELETE /memories`：一键遗忘，同一个事务删记忆和画像，再删缓存，记审计。
- 前端"我的记忆"页：列表 + 单条删除 + 一键遗忘（二次确认）+ "不使用记忆"开关。

**第 6 步：租户隔离（25 分钟）**：MemoryRepo 在依赖注入时绑定 token 里的 tenant_id 和 user_id（第 7 周的写法）；memories 表开 RLS：

```
ALTER TABLE memories ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON memories
  USING (tenant_id = current_setting('app.tenant_id'));
-- 每个请求的事务开始时：SET LOCAL app.tenant_id = :tid
```

**第 7 步：测试（30 分钟）**

- 写入判断：闲聊、一次性问题、带手机号的消息不产生记忆；"以后代码都用 TypeScript 写"产生一条语义记忆。
- 跨会话：在 run A 里说偏好，新建 run B 问"写个排序函数"，B 的 system prompt 里包含这条偏好（断言 prompt 内容，不依赖真实模型）。
- 查看和删除：删除后 `GET /memories` 看不到，召回也为空。
- 隔离：globex 租户的同名用户召回不到 acme 的记忆，删除 acme 的记忆返回 404。

**常见坑汇总**：从工具结果里抽记忆（投毒）；向量用原文算；检索先排序后过滤（pgvector 的 HNSW 在过滤条件很严时会召回不足，数据量大时要按租户分区或调 `hnsw.ef_search`）；删除只删主表；记忆和画像不同步；每轮对话都同步抽取导致回答变慢。

**面试这样答：**记忆不是把聊天记录全存下来。短期记忆就是 run 的 Checkpoint 加裁剪和摘要；长期记忆在会话结束后异步抽取，只读用户本人的消息，由小模型判断值不值得记，脱敏后写进 pgvector，同 key 冲突时覆盖并保留历史。检索时先按租户、用户、类型过滤再按向量距离排序，过阈值的分段放进 system prompt。用户可以查看、单条删除和一键遗忘，删除在一个事务里完成；隔离靠 repository 层加 RLS 兜底。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day153_m22_memory_service.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 153        # 打开这一天
node study-days/day.js 153 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day153_m22_memory_service.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `def embed()` |
| 17 | `def fake_judge()` |
| 25 | `class MemoryService` |
| 26 | `def __init__()` |
| 31 | `def on_message()` |
| 41 | `def recall()` |
| 47 | `def list_mine()` |
| 50 | `def delete()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
# M22 最小闭环：短期会话 + 长期记忆（写入判断、检索、查看、删除、租户隔离），SQLite 代替 PostgreSQL + pgvector
import hashlib
import json
import math
import re
import sqlite3
```

#### 第 2 段 · 原文件第 9～14 行

```python
def embed(text: str, dim: int = 64) -> list[float]:  # 假 Embedding：字符哈希分桶 + 归一化
    v = [0.0] * dim
    for ch in text:
        v[int(hashlib.md5(ch.encode()).hexdigest(), 16) % dim] += 1
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]
```

#### 第 3 段 · 原文件第 17～22 行

```python
def fake_judge(msg: str) -> str | None:
    # 假模型："值得记吗？"只记偏好和长期事实，闲聊、一次性问题、敏感信息都不记
    if re.search(r"1[3-9]\d{9}|密码", msg):
        return None
    m = re.search(r"(以后|我(?:喜欢|习惯|是))(.+)", msg)
    return m.group(0) if m else None
```

#### 第 4 段 · 原文件第 25～29 行

```python
class MemoryService:
    def __init__(self) -> None:
        self.db = sqlite3.connect(":memory:")
        self.db.execute("CREATE TABLE mem(id INTEGER PRIMARY KEY, tenant TEXT, user_id TEXT, text TEXT, vec TEXT)")
        self.sessions: dict[str, list[str]] = {}  # 短期记忆：session_id -> 最近消息
```

#### 第 5 段 · 原文件第 31～39 行

```python
    def on_message(self, tenant: str, user: str, sid: str, msg: str) -> str:
        self.sessions.setdefault(sid, []).append(msg)
        self.sessions[sid] = self.sessions[sid][-6:]  # 短期只留最近 6 条
        fact = fake_judge(msg)
        if fact is None:
            return "不记"
        self.db.execute("INSERT INTO mem(tenant, user_id, text, vec) VALUES (?, ?, ?, ?)",
                        (tenant, user, fact, json.dumps(embed(fact))))
        return f"记住：{fact}"
```

#### 第 6 段 · 原文件第 41～45 行

```python
    def recall(self, tenant: str, user: str, query: str, k: int = 2, min_score: float = 0.3) -> list[str]:
        q = embed(query)  # WHERE 里先按租户和用户过滤，再算相似度（pgvector 里是 ORDER BY vec <=> q）
        rows = self.db.execute("SELECT text, vec FROM mem WHERE tenant=? AND user_id=?", (tenant, user)).fetchall()
        scored = sorted(((sum(a * b for a, b in zip(q, json.loads(v))), t) for t, v in rows), reverse=True)
        return [t for s, t in scored[:k] if s >= min_score]
```

#### 第 7 段 · 原文件第 47～48 行

```python
    def list_mine(self, tenant: str, user: str) -> list[tuple[int, str]]:
        return self.db.execute("SELECT id, text FROM mem WHERE tenant=? AND user_id=? ORDER BY id", (tenant, user)).fetchall()
```

#### 第 8 段 · 原文件第 50～52 行

```python
    def delete(self, tenant: str, user: str, mid: int) -> bool:
        cur = self.db.execute("DELETE FROM mem WHERE id=? AND tenant=? AND user_id=?", (mid, tenant, user))
        return cur.rowcount == 1
```

#### 第 9 段 · 原文件第 55～58 行

```python
svc = MemoryService()
for msg in ["你好呀", "以后代码都用 TypeScript 写", "我的手机号 13800138000", "我习惯先看结论再看细节", "帮我查下今天的天气"]:
    print(msg, "->", svc.on_message("acme", "bear", "s1", msg))
svc.on_message("globex", "bear", "s9", "以后代码都用 Go 写")  # 另一个租户的同名用户
```

#### 第 10 段 · 原文件第 60～68 行

```python
# 新会话 s2：短期记忆是空的，但长期记忆能用上
print("s2 短期记忆:", svc.sessions.get("s2", []))
ctx = svc.recall("acme", "bear", "用什么语言写代码")
print("s2 召回:", ctx)
print("globex 召回:", svc.recall("globex", "bear", "用什么语言写代码"))
print("我的记忆:", svc.list_mine("acme", "bear"))
print("globex 删 acme 的 1 号:", svc.delete("globex", "bear", 1))
print("自己删 1 号:", svc.delete("acme", "bear", 1))
print("删后召回:", svc.recall("acme", "bear", "用什么语言写代码"))
```

### 参考输出（你的程序最后应该打印出这些）

```text
你好呀 -> 不记
以后代码都用 TypeScript 写 -> 记住：以后代码都用 TypeScript 写
我的手机号 13800138000 -> 不记
我习惯先看结论再看细节 -> 记住：我习惯先看结论再看细节
帮我查下今天的天气 -> 不记
s2 短期记忆: []
s2 召回: ['以后代码都用 TypeScript 写']
globex 召回: ['以后代码都用 Go 写']
我的记忆: [(1, '以后代码都用 TypeScript 写'), (2, '我习惯先看结论再看细节')]
globex 删 acme 的 1 号: False
自己删 1 号: True
删后召回: []
```

## 本周项目里程碑 M22

**Agent Memory** ｜ 技术栈：pgvector + PostgreSQL

短期会话记忆 + 长期记忆（用户偏好的写入、检索、删除）

验收标准：

- [ ] 长期记忆写入前先判断是否值得记
- [ ] 新对话能用上之前记住的偏好
- [ ] 用户可以查看和删除自己的记忆
- [ ] 记忆按租户隔离

**面试讲法**：记忆不是把聊天记录全存下来，而是有选择地抽取事实，并且要给用户删除的权利。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print("globex 召回:", svc.recall("globex", "bear", "用什么语言写代码"))
```

- A. ['以后代码都用 TypeScript 写']
- B. ['以后代码都用 Go 写']
- C. ['以后代码都用 TypeScript 写', '以后代码都用 Go 写']

<details><summary>答案与解析</summary>

**正确答案：B**。检索时 WHERE 先按租户和用户过滤，globex 的 bear 只能看到自己那条 Go 偏好。

</details>

### 2. 先作答

新会话 s2 的短期记忆是空列表，为什么还能用上"用 TypeScript 写"的偏好？

- A. 因为 s2 复用了 s1 的 Checkpoint
- B. 因为偏好在长期记忆里，按租户和用户检索，和会话无关
- C. 因为模型自己记住了

<details><summary>答案与解析</summary>

**正确答案：B**。短期记忆跟着会话，长期记忆跟着人；新会话靠长期记忆检索拿到偏好。

</details>

### 3. 先作答

删除接口写成 DELETE FROM memories WHERE id = :id，会有什么问题？

- A. 没问题，id 是主键
- B. 任何人知道 id 就能删别人的记忆，必须同时带 tenant_id 和 user_id 条件
- C. SQL 语法错误

<details><summary>答案与解析</summary>

**正确答案：B**。越权删除（IDOR）。今天代码 globex 删 acme 的 1 号返回 False，就是因为条件里带了租户和用户。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M22 的长期记忆怎么写入？</summary>

会话结束后异步任务只读用户消息，连同已有记忆交给小模型判断是否值得记；脱敏后写入，同 key 冲突覆盖并留历史；用户明说"记住"走热路径并固定。

</details>

<details><summary>2. M22 怎么保证按租户隔离和用户可删除？</summary>

Repo 从 token 绑定租户和用户，所有查询带条件，表开 RLS 兜底；删除条件带租户和用户，0 行返回 404；一键遗忘在一个事务里删记忆和画像，再删缓存并审计。

</details>

## 动手任务

按上面 7 步完成 M22，提交到 YokeAgent 仓库，README 增加一节"Agent Memory 设计"，写清记什么、不记什么、怎么删。**验收标准**（和"项目"页一致）：① 长期记忆写入前先判断是否值得记；② 新对话能用上之前记住的偏好；③ 用户可以查看和删除自己的记忆；④ 记忆按租户隔离。跑一遍 `uv run pytest -q` 截图，并录一段演示：说偏好 → 新开对话生效 → 在"我的记忆"页删除 → 再开对话不再生效。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M22：短期会话记忆 + 长期记忆（写入判断、pgvector 检索、查看删除、租户隔离），关键代码粘贴在下面。请按大厂 Code Review 标准，从"写入质量、检索准确性、隐私与越权、删除彻底性、性能"五个角度找问题，每个问题标风险等级并说明后果。只指出问题和原因，让我自己改，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 153 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day152](../Day152/README.md) ｜ [总目录](../INDEX.md) ｜ [Day154 →](../Day154/README.md)
