# Day 155 · 会话存储与消息裁剪

> 第 23 周 · 多轮对话与上下文工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-24（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计会话 / 消息两张表，并按 token 预算从最新一轮往回裁剪历史，保证工具调用和工具结果不被拆开

**为什么值得学**：大模型 API 本身不记事，"记得上一句"全靠后端每次把历史重新发过去；裁剪做错了，要么超出上下文窗口直接报错，要么把关键信息丢掉。YokeAgent 的对话和 Agent 运行记录都建在这两张表上

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 模型为什么"记得"上一轮？
2. 按 token 裁剪历史的三条规则？
3. 为什么消息一条一行，而不是整个会话存一个 JSONB 数组？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 无状态 API | Chat Completions 每次请求都是独立的，模型不会替你保存上一轮，历史要自己带上 |
| 会话 conversation | 一次对话的容器：属于哪个租户、哪个用户、标题、摘要 |
| 消息 message | 会话里的一条记录，role 是 system / user / assistant / tool 之一 |
| 轮 turn | 一条 user 消息加上它引出的 assistant 回复和 tool 结果，裁剪时按轮整体保留或丢弃 |
| token 预算 | 这次请求允许输入多少 token = 上下文窗口 − 输出预留（max_tokens）− 安全余量 |
| 滑动窗口 | 只保留最近若干轮，旧的滑出去，最简单的裁剪策略 |

**结论**：多轮对话 = **数据库存全量** + **每次请求按预算挑一部分发给模型**。存储和"发什么"是两件事：库里一条都不删，发给模型的那份要裁剪。裁剪的三条铁律：system 永远保留、最新的用户问题永远保留、**按轮整体取舍**（tool 结果不能脱离发起它的 assistant 消息单独存在）。

**1. 模型为什么"不记事"**

它更像 React 的纯函数组件：每次渲染都要把全部 props 传进去，组件自己不保存上次的 props。第 60 天学过的 messages 数组就是这份 props，每一轮你都要把 system + 历史 + 新问题重新拼好发出去。所以历史越长，每次请求越贵、越慢（第 179 天会算首 token 时延）。

**2. 表怎么设计（PostgreSQL 写法，今天代码用 SQLite 演示）**

```
CREATE TABLE conversations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL,
  user_id     uuid NOT NULL,
  title       text,
  summary     text,                     -- 明天的摘要压缩用
  summarized_until bigint NOT NULL DEFAULT 0,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz               -- 软删除
);
CREATE TABLE messages (
  id              bigserial PRIMARY KEY,           -- 自增 id 决定顺序
  conversation_id uuid NOT NULL REFERENCES conversations(id),
  role            text NOT NULL CHECK (role IN ('system','user','assistant','tool')),
  content         text NOT NULL DEFAULT '',
  tool_calls      jsonb,                           -- assistant 发起的工具调用
  tool_call_id    text,                            -- tool 消息对应哪次调用
  tokens          int  NOT NULL,                   -- 写入时算好，裁剪时不用重复算
  status          text NOT NULL DEFAULT 'done',    -- streaming / done / stopped / failed
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON messages (conversation_id, id);
CREATE INDEX ON conversations (tenant_id, user_id, updated_at DESC);
```

- **为什么不把整段对话存成一个 JSONB 数组**：每次追加都要读出整行再写回，两个请求并发追加会互相覆盖；行越来越大，也没法分页加载。一条消息一行，追加就是 INSERT。
- **排序用自增 id，不用 created_at**：同一毫秒写入两条（比如 assistant 和 tool）时间戳可能相同，顺序就乱了。
- **tokens 列**：写入时算一次存下来，裁剪时直接求和，不用每次请求把全部历史重新跑一遍 tokenizer。
- 租户隔离照第 226 天：查消息前先确认会话的 tenant_id 等于 token 里的租户。

**3. 裁剪策略怎么选**

| 策略 | 做法 | 优点 | 缺点 |
| --- | --- | --- | --- |
| 固定条数 | 只取最近 20 条 | 最简单 | 一条长消息就可能超限 |
| 按 token 滑动窗口 | 从最新一轮往回装，装满预算为止（今天的代码） | 不会超限 | 早期的约束会被忘掉 |
| 摘要 + 最近 N 轮 | 早期内容压缩成摘要（明天） | 长对话也记得目标 | 多一次模型调用，摘要可能失真 |
| 检索式记忆 | 历史向量化，按问题检索相关的几轮（第 24 周 Memory） | 超长历史可用 | 实现复杂，检索可能漏 |

**4. 裁剪的三条铁律**

1. **system 永远保留**，而且放第一条。
2. **按轮整体取舍**：assistant 的 tool_calls 和后面的 tool 结果必须成对出现。只剩一条 tool 消息、找不到发起它的 tool_calls 时，OpenAI 兼容接口会直接返回 400。今天代码里"病假"那一轮有 4 条消息，要么全留要么全丢。
3. **最新的用户问题哪怕超预算也要保留**；真的连它都放不下，说明单条输入太长，应该在入口就拦住（第 31 周的 max_length 校验）。

**5. 预算怎么算**：`budget = 上下文窗口 − max_tokens − 安全余量`。例如 128K 窗口、预留 4K 输出、留 10% 余量，输入预算约 111K。但**能装不代表该装**：输入越长越贵越慢，实际项目常把历史限制在 4K～8K，把空间留给检索资料。token 数用粗估还是精确 tokenizer：粗估加余量够用，再用接口返回的 `usage.prompt_tokens` 定期校准。

**6. 前端这边**：会话列表按 `updated_at` 倒序做游标分页；进入会话先拉最近 50 条，向上滚动再加载更早的（和聊天软件一样）；发送时先乐观插入用户消息，流结束后用服务端返回的 message_id 替换临时 id。

**在 YokeAgent 里**：对话页直接用这两张表；第 17 周的 Agent Loop 里，每一步的"模型决定 → 工具结果"也是一轮，同样要按轮裁剪，tool 结果不能落单。

**面试这样答：**模型接口是无状态的，多轮对话靠后端每次把历史拼进 messages。我把会话和消息分两张表，一条消息一行，用自增 id 排序，写入时算好 token 数。发请求前按预算裁剪：system 和最新问题必须保留，其余从最新一轮往回装，按轮整体取舍，保证 tool_calls 和 tool 结果成对，否则接口会 400。只做滑动窗口会忘掉早期约束，所以超过阈值后我会把早期轮次压缩成摘要，原文仍完整留在库里。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day99_session_trim.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 155        # 打开这一天
node study-days/day.js 155 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day99_session_trim.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 17 | `def count_tokens()` |
| 24 | `def add()` |
| 29 | `def load()` |
| 34 | `def trim()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 会话存储 + 按 token 预算裁剪：SQLite 演示，PostgreSQL 表结构一样
import re
import sqlite3
```

#### 第 2 段 · 原文件第 5～14 行

```python
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE conversations (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, user_id TEXT NOT NULL, title TEXT);
CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,            -- 自增 id 就是消息顺序，不靠时间戳排序
  conversation_id TEXT NOT NULL REFERENCES conversations(id),
  role TEXT NOT NULL CHECK (role IN ('system', 'user', 'assistant', 'tool')),
  content TEXT NOT NULL, tokens INT NOT NULL);
CREATE INDEX idx_msg_conv ON messages (conversation_id, id);
""")
```

#### 第 3 段 · 原文件第 17～21 行

```python
def count_tokens(text: str) -> int:
    # 粗估：中文 1 字 ≈ 1 token，英文 / 数字约 4 个字符 1 token；生产环境换成模型对应的 tokenizer
    cjk = len(re.findall(r"[\u4e00-\u9fff]", text))
    other = len(re.sub(r"[\u4e00-\u9fff\s]", "", text))
    return cjk + (other + 3) // 4
```

#### 第 4 段 · 原文件第 24～26 行

```python
def add(conv: str, role: str, content: str) -> None:
    db.execute("INSERT INTO messages (conversation_id, role, content, tokens) VALUES (?, ?, ?, ?)",
               (conv, role, content, count_tokens(content)))
```

#### 第 5 段 · 原文件第 29～31 行

```python
def load(conv: str) -> list[dict]:
    rows = db.execute("SELECT role, content, tokens FROM messages WHERE conversation_id = ? ORDER BY id", (conv,))
    return [{"role": r, "content": c, "tokens": t} for r, c, t in rows]
```

#### 第 6 段 · 原文件第 34～49 行

```python
def trim(msgs: list[dict], budget: int) -> list[dict]:
    system, rest = msgs[0], msgs[1:]
    turns: list[list[dict]] = []  # 按"轮"分组：一条 user + 它后面的 assistant / tool，整轮保留或整轮丢弃
    for m in rest:
        if m["role"] == "user" or not turns:
            turns.append([])
        turns[-1].append(m)
    kept, used = [], system["tokens"]
    for turn in reversed(turns):  # 从最新的一轮往回装
        cost = sum(m["tokens"] for m in turn)
        if kept and used + cost > budget:  # 最新一轮哪怕超预算也必须保留
            break
        kept.insert(0, turn)
        used += cost
    print(f"  预算 {budget}：保留 {len(kept)}/{len(turns)} 轮，共 {used} tokens")
    return [system] + [m for t in kept for m in t]
```

#### 第 7 段 · 原文件第 52～61 行

```python
db.execute("INSERT INTO conversations VALUES ('c1', 't_acme', 'u_1', '请假制度')")
add("c1", "system", "你是 YokeAgent 的企业知识助手，只根据资料回答。")
add("c1", "user", "年假有几天？")
add("c1", "assistant", "入职满一年有 5 天年假，满十年 10 天。")
add("c1", "user", "病假怎么请？")
add("c1", "assistant", "调用工具查询制度。")
add("c1", "tool", "病假需在 OA 提交并附医院证明，3 天以内主管审批。")
add("c1", "assistant", "病假在 OA 提交，附医院证明，3 天内主管审批即可。")
add("c1", "user", "那婚假呢？")
db.commit()
```

#### 第 8 段 · 原文件第 63～68 行

```python
msgs = load("c1")
print("库里消息数:", len(msgs), "总 tokens:", sum(m["tokens"] for m in msgs))
print("英文估算:", count_tokens("hello world"), "中文估算:", count_tokens("你好世界"))
for budget in (200, 80, 30):
    result = trim(msgs, budget)
    print("  发给模型:", [m["role"] for m in result])
```

### 参考输出（你的程序最后应该打印出这些）

```text
库里消息数: 8 总 tokens: 101
英文估算: 3 中文估算: 4
  预算 200：保留 3/3 轮，共 101 tokens
  发给模型: ['system', 'user', 'assistant', 'user', 'assistant', 'tool', 'assistant', 'user']
  预算 80：保留 2/3 轮，共 80 tokens
  发给模型: ['system', 'user', 'assistant', 'tool', 'assistant', 'user']
  预算 30：保留 1/3 轮，共 24 tokens
  发给模型: ['system', 'user']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
for budget in (200, 80, 30):
    result = trim(msgs, budget)
# 预算 80 时，发给模型的角色列表是？
```

- A. ['system', 'user', 'assistant', 'tool', 'assistant', 'user']
- B. ['system', 'tool', 'assistant', 'user']
- C. ['system', 'user', 'assistant', 'user']

<details><summary>答案与解析</summary>

**正确答案：A**。从最新一轮往回装：婚假那轮（只有 user）+ 病假那轮（user、assistant、tool、assistant）刚好 80 tokens，年假那轮装不下整轮丢弃。

</details>

### 2. 先作答

print(count_tokens("hello world"))

- A. 2
- B. 3
- C. 11

<details><summary>答案与解析</summary>

**正确答案：B**。去掉空格剩 10 个非中文字符，(10 + 3) // 4 = 3。

</details>

### 3. 先作答

裁剪时只保留了一条 role=tool 的消息，前面发起调用的 assistant 消息被切掉了，会发生什么？

- A. 没有影响
- B. 模型自动忽略这条 tool 消息
- C. OpenAI 兼容接口直接返回 400：tool 消息必须跟在带 tool_calls 的 assistant 消息后面

<details><summary>答案与解析</summary>

**正确答案：C**。所以裁剪要按"轮"整体取舍，assistant 的 tool_calls 和对应的 tool 结果必须一起保留或一起丢弃。

</details>

### 4. 先作答

消息表用什么字段决定消息顺序最稳？

- A. 自增主键 id
- B. content 字母序
- C. created_at

<details><summary>答案与解析</summary>

**正确答案：A**。同一毫秒写入多条时时间戳可能相同；自增 id 单调递增，排序稳定。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 模型为什么"记得"上一轮？</summary>

它不记得。接口无状态，后端每次把 system + 历史 + 新问题拼成 messages 重新发过去。

</details>

<details><summary>2. 按 token 裁剪历史的三条规则？</summary>

system 永远保留；最新的用户问题必须保留；其余从最新一轮往回按轮整体装，tool_calls 和 tool 结果成对保留。

</details>

<details><summary>3. 为什么消息一条一行，而不是整个会话存一个 JSONB 数组？</summary>

追加就是 INSERT，不会并发覆盖；可以分页加载；按 id 排序稳定。

</details>

## 动手任务

在 `yoke-agent/playground/day99/` 运行今天的代码，然后：① 给 `trim` 加一个参数 `pin_first=True`：第一轮用户问题（常常写着任务目标）也固定保留；② 给 `add` 加 `status` 参数，`load` 时跳过 `status = 'failed'` 的消息；③ 打印预算 80 时开启和关闭 `pin_first` 的两种结果。交付：代码 + 运行输出，说明两种结果为什么不同。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了多轮对话的会话存储和按 token 预算裁剪，下面是我的表设计和 trim 函数（粘贴）。请你扮演 AI 应用后端面试官：先问我为什么要按"轮"裁剪而不是按条，再追问 tool_calls 落单会怎样、预算怎么算、长对话忘掉早期约束怎么办。一次只问一个问题，等我回答后点评，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 155 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day154](../Day154/README.md) ｜ [总目录](../INDEX.md) ｜ [Day156 →](../Day156/README.md)
