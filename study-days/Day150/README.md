# Day 150 · 记忆写入策略与遗忘

> 第 22 周 · Agent Memory ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-12（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能实现记忆写入的"守门"（值不值得记、敏感信息不记、去重、冲突覆盖），并用"重要度 × 时间衰减 + 访问加分"做自动遗忘

**为什么值得学**：记忆系统最常见的失败是"什么都记"：存满闲聊和过期信息，检索全是噪音还泄露隐私；写入策略和遗忘是面试官区分"做过"和"看过"的题

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 记忆写入前要过哪几道检查？
2. 热路径写入和后台写入怎么选？
3. 记忆怎么遗忘？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 写入守门 | 写入前先判断：是不是稳定的事实或偏好、有没有敏感信息、是不是已经记过 |
| 热路径写入 | 对话过程中由 Agent 调一个 `save_memory` 工具当场写，用户能立刻看到效果 |
| 后台写入 | 会话结束后由异步任务（第 8 周的任务队列）统一抽取、去重、合并，不拖慢回答 |
| 冲突覆盖 | 同一个 key 来了新值（以前喜欢 TS，现在说更喜欢 Python），用新的覆盖旧的，旧值留历史 |
| 时间衰减 | 分数随"多久没用到"按半衰期变小，30 天没用到分数减半 |
| pinned | 用户明确要求"记住"的，固定不参与自动遗忘 |

**结论**：记忆不是聊天记录的备份。写入时**先过守门**：闲聊不记、敏感信息不记、重复的只加重要度、冲突的用新值覆盖；之后每条记忆有一个分数 = **重要度 × 0.5^(多久没用 / 半衰期) + 访问加分**，定期清理低于阈值的，用户明确要求记住的不删。

**1. 今天代码的 7 条消息分别发生了什么**

| 消息 | 结果 | 规则 |
| --- | --- | --- |
| 今天天气不错哈哈 | 跳过 | 抽不出稳定事实 |
| 我喜欢用TypeScript | 新增 pref.lang | 偏好，重要度 0.8 |
| 我的手机号是13800138000 | 跳过 | 敏感信息不进长期记忆 |
| 我在武汉工作 | 新增 profile.city | 稳定事实 |
| 我喜欢用TypeScript（第二次） | 去重，重要度升到 0.9 | 重复提到说明更重要 |
| 记住周报每周五发 | 新增 note，pinned | 用户明确要求 |
| 我更喜欢用Python | 覆盖 pref.lang | 同 key 新值，以新为准 |

60 天后：pref.lang 被覆盖后一直没用到，0.8 × 0.25 = 0.20，低于 0.3 被忘掉；profile.city 在第 50 天被用过一次，只"老"了 10 天，还加了访问分，0.61 留下；note 分数 0.23 也低于阈值，但它是 pinned，不删。

**2. 热路径还是后台**

|  | 热路径（save_memory 工具） | 后台（会话结束后异步抽取） |
| --- | --- | --- |
| 时效 | 当场生效，下一句就能用 | 有延迟，通常下次对话才生效 |
| 回答时延 | 多一次工具调用，变慢 | 不影响 |
| 质量 | 模型边聊边判断，容易记多或记错 | 能看完整段对话，去重合并更准 |
| 适合 | 用户明说"记住" | 从对话里归纳偏好和经验 |

推荐两者结合：用户明说的走热路径、标 pinned；其他的交给后台任务批量处理。

**3. 用模型做守门（真实项目写法，参考）**

```
class MemoryDecision(BaseModel):          # 第 10 周的结构化输出
    should_write: bool
    kind: Literal["semantic", "episodic", "procedural"]
    key: str = Field(description="稳定的 key，如 pref.lang、profile.city")
    value: str
    importance: float = Field(ge=0, le=1)
    reason: str

# prompt 要写清：只记跨会话仍然成立的事实、偏好、经验；不记一次性问题、情绪、
# 第三方的隐私、手机号 / 身份证 / 密钥；已有记忆列表一并给出，让模型决定新增还是更新
```

把"已有记忆"一起给模型，它才能判断是新增、更新还是重复。这一步的成本可以用小模型（第 34 周的模型路由）。

**4. 遗忘的几种方式**

- **TTL**：情景记忆设 90 天过期，到期直接删。LangGraph 的 `store.put(..., ttl=分钟数)` 支持这个（1.3.2 的 put 有 ttl 参数）。
- **衰减分数**：今天的写法，参考了 Generative Agents 论文里"近因 × 重要度 × 相关性"的打分思路。
- **容量上限**：每个用户最多 500 条，超出时删分数最低的，类似 LRU。
- **合并压缩**：10 条零散的"喜欢简洁回答"合并成一条画像字段（明天讲）。

**5. 坑**

- **覆盖不留历史**：用户说"我搬到北京了"，直接覆盖城市没问题；但如果是模型理解错了，没有历史就无法回滚。覆盖时把旧值写进历史表。
- **访问加分太大**：一条错误记忆被检索得越多就越"长寿"，越删不掉。加分要有上限。
- **遗忘只删主表**：向量索引、缓存里还有，检索还能召回（第 152 天细讲）。
- **敏感信息正则只是兜底**：正则挡不住"我的身份证尾号是……"这种说法，模型守门和正则要一起用。

**前端类比**：像浏览器的 HTTP 缓存策略：不是什么都缓存（Cache-Control: no-store 对应敏感信息不记），有过期时间（TTL），容量满了按最近最少使用淘汰（LRU），用户能一键清除。

**在 YokeAgent 里**：对话结束后投递一个 `extract_memories(run_id)` 任务，用小模型输出 MemoryDecision 列表；每天凌晨跑一次遗忘任务，删掉分数低于阈值且不是 pinned 的记忆。

**面试这样答：**记忆不能什么都存，我在写入前做守门：只记跨会话稳定的事实、偏好和经验，闲聊、一次性问题和敏感信息不记；已有记忆一起给模型，让它判断新增、更新还是重复，重复的提高重要度，冲突的用新值覆盖并保留历史。用户明说"记住"的走热路径并固定，其他的会话结束后异步抽取。遗忘用 TTL 加衰减分数：重要度乘以按半衰期衰减的系数再加访问分，低于阈值定期清理，删除时向量索引一起删。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day150_write_and_forget.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 150        # 打开这一天
node study-days/day.js 150 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day150_write_and_forget.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `def fake_extract()` |
| 22 | `class Mem` |
| 32 | `class MemoryStore` |
| 33 | `def __init__()` |
| 37 | `def write()` |
| 50 | `def score()` |
| 54 | `def recall()` |
| 60 | `def forget()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 记忆写入策略（值不值得记、去重、冲突覆盖）+ 遗忘（重要度 × 时间衰减 + 访问加分）
import re
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 5 行

```python
DAY, NOW = 86400, 1_700_000_000  # 固定时钟，输出可复现
```

#### 第 3 段 · 原文件第 8～18 行

```python
def fake_extract(msg: str) -> dict | None:
    # 假模型：把一句话抽取成 {key, value, importance}，抽不出稳定事实就返回 None
    rules = [
        (r"记住(.+)", "note", 0.9),
        (r"我(?:更)?喜欢用?(\w+)", "pref.lang", 0.8),
        (r"我在(\w+)工作", "profile.city", 0.7),
    ]
    for pattern, key, imp in rules:
        if m := re.search(pattern, msg):
            return {"key": key, "value": m.group(1), "importance": imp}
    return None
```

#### 第 4 段 · 原文件第 21～29 行

```python
@dataclass
class Mem:
    key: str
    value: str
    importance: float
    created: int
    last_access: int
    hits: int = 0
    pinned: bool = False  # 用户明确说"记住"的，不参与自动遗忘
```

#### 第 5 段 · 原文件第 32～35 行

```python
class MemoryStore:  # 半衰期 30 天，分数低于 0.3 就忘掉
    def __init__(self, half_life_days: float = 30, threshold: float = 0.3) -> None:
        self.items: dict[str, Mem] = {}
        self.half_life, self.threshold = half_life_days, threshold
```

#### 第 6 段 · 原文件第 37～48 行

```python
    def write(self, msg: str, now: int) -> str:
        if re.search(r"\d{11}|密码", msg):  # 敏感信息不进长期记忆
            return "跳过：含敏感信息"
        fact = fake_extract(msg)
        if fact is None:
            return "跳过：闲聊，没有稳定事实"
        old = self.items.get(fact["key"])
        if old and old.value == fact["value"]:
            old.importance = min(1.0, old.importance + 0.1)  # 重复提到 = 更重要
            return f"去重：{fact['key']} 重要度升到 {old.importance:.1f}"
        self.items[fact["key"]] = Mem(fact["key"], fact["value"], fact["importance"], now, now, pinned=fact["key"] == "note")
        return f"{'覆盖' if old else '新增'}：{fact['key']} = {fact['value']}"
```

#### 第 7 段 · 原文件第 50～52 行

```python
    def score(self, m: Mem, now: int) -> float:
        age_days = (now - m.last_access) / DAY
        return m.importance * 0.5 ** (age_days / self.half_life) + 0.05 * m.hits
```

#### 第 8 段 · 原文件第 54～58 行

```python
    def recall(self, key: str, now: int) -> str | None:
        if m := self.items.get(key):
            m.hits, m.last_access = m.hits + 1, now  # 被用到就"续命"
            return m.value
        return None
```

#### 第 9 段 · 原文件第 60～64 行

```python
    def forget(self, now: int) -> list[str]:
        dead = sorted(k for k, m in self.items.items() if not m.pinned and self.score(m, now) < self.threshold)
        for k in dead:
            del self.items[k]
        return dead
```

#### 第 10 段 · 原文件第 67～70 行

```python
store = MemoryStore()
for msg in ["今天天气不错哈哈", "我喜欢用TypeScript", "我的手机号是13800138000", "我在武汉工作",
            "我喜欢用TypeScript", "记住周报每周五发", "我更喜欢用Python"]:
    print(msg, "->", store.write(msg, NOW))
```

#### 第 11 段 · 原文件第 72～77 行

```python
store.recall("profile.city", NOW + 50 * DAY)  # 第 50 天用到了城市
later = NOW + 60 * DAY
for k, m in sorted(store.items.items()):
    print(f"60 天后 {k} score={store.score(m, later):.2f} pinned={m.pinned}")
print("遗忘:", store.forget(later))
print("剩下:", sorted(store.items))
```

### 参考输出（你的程序最后应该打印出这些）

```text
今天天气不错哈哈 -> 跳过：闲聊，没有稳定事实
我喜欢用TypeScript -> 新增：pref.lang = TypeScript
我的手机号是13800138000 -> 跳过：含敏感信息
我在武汉工作 -> 新增：profile.city = 武汉
我喜欢用TypeScript -> 去重：pref.lang 重要度升到 0.9
记住周报每周五发 -> 新增：note = 周报每周五发
我更喜欢用Python -> 覆盖：pref.lang = Python
60 天后 note score=0.23 pinned=True
60 天后 pref.lang score=0.20 pinned=False
60 天后 profile.city score=0.61 pinned=False
遗忘: ['pref.lang']
剩下: ['note', 'profile.city']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print("遗忘:", store.forget(later))
```

- A. ['note', 'pref.lang']
- B. ['pref.lang']
- C. ['profile.city']

<details><summary>答案与解析</summary>

**正确答案：B**。note 分数 0.23 低于阈值，但它是 pinned 不参与遗忘；pref.lang 0.20 被删；profile.city 第 50 天被访问过，0.61 留下。

</details>

### 2. 先作答

重要度 0.8 的记忆，半衰期 30 天，60 天没被访问，衰减后的分数是？

- A. 0.4
- B. 0.2
- C. 0.0

<details><summary>答案与解析</summary>

**正确答案：B**。60 天是两个半衰期，0.8 × 0.5 × 0.5 = 0.2。

</details>

### 3. 先作答

用户第二次说"我喜欢用TypeScript"，今天的代码怎么处理？

- A. 再新增一条相同的记忆
- B. 去重，把已有记忆的重要度从 0.8 提到 0.9
- C. 覆盖成同样的值，重要度不变

<details><summary>答案与解析</summary>

**正确答案：B**。key 和 value 都相同时视为重复，只提高重要度（上限 1.0）。

</details>

### 4. 先作答

下面哪条最不应该写进长期记忆？

- A. 我们团队用 PostgreSQL 16
- B. 帮我把这段话翻译成英文
- C. 我习惯先看结论再看细节

<details><summary>答案与解析</summary>

**正确答案：B**。翻译请求是一次性任务，不是跨会话稳定的事实或偏好。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 记忆写入前要过哪几道检查？</summary>

是不是跨会话稳定的事实 / 偏好 / 经验；有没有敏感信息；和已有记忆比是新增、重复（提高重要度）还是冲突（新值覆盖、旧值留历史）。

</details>

<details><summary>2. 热路径写入和后台写入怎么选？</summary>

用户明说"记住"走热路径当场写并固定；其他的会话结束后异步抽取，不拖慢回答，能看完整对话去重合并。

</details>

<details><summary>3. 记忆怎么遗忘？</summary>

TTL 到期删除；分数 = 重要度 × 0.5^(未访问天数 / 半衰期) + 有上限的访问分，低于阈值定期清理；容量上限按分数淘汰；pinned 不删。

</details>

## 动手任务

在今天代码基础上：① 覆盖时把旧值存进 `self.history[key]` 列表，打印 pref.lang 的历史；② 访问加分设上限 0.2，写一个用例证明"一条记忆被访问 100 次后分数也不会超过 importance + 0.2"；③ 加一个容量上限 `max_items=3`，写入第 4 条时淘汰分数最低的非 pinned 记忆。交付：代码 + 输出截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天实现了 Agent 记忆的写入守门和遗忘（去重、冲突覆盖、敏感信息过滤、半衰期衰减、pinned），代码在下面。请你扮演产品经理兼面试官，给我出几个两难问题，比如"用户说的偏好前后矛盾""一条记忆是错的但经常被检索到""用户说别记这个"。每次只问一个，让我先给方案，你再从用户体验和实现成本两个角度追问，不要直接给出答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 150 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day149](../Day149/README.md) ｜ [总目录](../INDEX.md) ｜ [Day151 →](../Day151/README.md)
