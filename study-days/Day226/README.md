# Day 226 · Agent 配置与灰度发布

> 第 33 周 · 版本与配置管理 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-07-27（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把 Prompt、模型、工具、参数合成一份"Agent 配置快照"整体版本化，并用确定的哈希分桶做灰度：同一用户永远同一桶、放量时老用户不掉出、每次灰度换 salt

**为什么值得学**："新版 Agent 怎么上线、怎么控制影响面"是 Agent 平台研发岗的高频题；灰度分桶写错（用了内置 hash、每次随机）是线上真实踩过的坑，M33 的按比例灰度就靠今天这套

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 灰度分桶怎么写，为什么？
2. 为什么版本化的单位是整份 Agent 配置？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Agent 配置快照 | 把 Prompt 版本、模型名、工具列表、温度、步数上限等合成一份 JSON，整体有一个版本号 |
| 灰度发布 / 金丝雀 canary | 新版本先只给一小部分用户用，观察指标没问题再逐步放量 |
| 分桶 bucket | 把用户 ID 哈希后对 100 取余，得到 0～99 的桶号，桶号小于放量比例就用新版本 |
| 粘性 sticky | 同一个用户每次请求都落在同一个桶，不会这次新版下次旧版 |
| salt 盐 | 拼进哈希的一个字符串，每次灰度换一个，让"先吃螃蟹的人"每次不一样 |
| 白名单 allowlist | 不管比例多少都先用新版本的用户，通常是内部员工 |

**结论**：Agent 的行为由**一整份配置**决定，所以版本化的单位是"配置快照"，不是单独的 Prompt。灰度时用 **sha256(agent:salt:user_id) % 100** 算桶号，桶号小于放量比例就走新版本。这个算法有三个性质：**确定**（重启、换机器结果都一样）、**粘性**（同一用户不来回跳）、**单调**（5% 放到 20% 时，原来那 5% 的人一定还在）。

**1. 为什么要整份配置一起版本化**：Prompt v8 是配合 `create_ticket` 工具写的，如果只回滚 Prompt 不回滚工具，或者只换模型不换 Prompt，就会出现"每一项单独看都对，组合起来没测过"的情况。所以配置快照至少包括：

```
{"version": 4, "prompt_version": 8, "model": "model-a-2026-06",
 "tools": ["search_kb", "create_ticket"], "temperature": 0.2,
 "max_steps": 12, "budget_cny": 2.0}
```

今天代码用 `@dataclass(frozen=True)` 表示快照：创建后字段不能再改，和数据库里的不可变版本是同一个意思。模型名要写到**具体快照**（带日期的那种），不能写 `latest` 这类会自己变的别名，原因见明天。

**2. 分桶的写法和坑**

- **不能用 Python 内置 `hash()`**：字符串的 hash 每个进程用不同的随机种子（`PYTHONHASHSEED`），重启后同一个用户会换桶。也不能用 `random.random()`，那样每次请求都会变。要用 `hashlib.sha256` 或 murmurhash 这种跨进程、跨语言都稳定的哈希。
- **哈希里要带上 agent 名和 salt**：不带 agent 名，所有 Agent 的灰度都落在同一批用户身上；不带 salt，每次灰度都是同一批人当小白鼠。代码最后一行显示：换了 salt 之后两次 20% 灰度只重合 38 人（约等于随机期望 214 × 20% ≈ 43）。
- **按什么分桶**：按用户 ID 能保证同一个人体验一致；To B 场景常按**租户 ID** 分桶，整个公司一起切，客服解释起来简单。按请求随机分是最差的选择，同一个对话前后两轮可能用不同的 Prompt。
- **单调放量**：判断条件是 `bucket < percent`，所以比例从 5 调到 20，原来桶号 0～4 的人还在 0～19 里，代码打印的 `上一档的人全部还在：True` 就是在验证这一点。

**3. 放量节奏**：常见是 白名单（内部员工）→ 1% → 5% → 20% → 50% → 100%，每一档停留足够的时间和样本量（例如至少 500 次 Run），看成功率、人工接管率、平均 token、P95 时延这几个指标，和稳定版对比没有明显变差才进下一档。在线对比的统计方法第 31 周学过（A/B 实验）。

**4. 前端类比**：这和前端的**灰度发布 / AB 实验 SDK** 完全一样。LaunchDarkly、GrowthBook 这类工具的百分比放量，内部也是对 `flagKey + userId` 做稳定哈希分桶；前端做"新版首页给 10% 用户看"时，如果用 `Math.random()`，用户刷新一次页面就变一次，这就是不粘性的后果。

**5. 真实项目里的流程**：发布新配置版本 → 离线评测通过（第 31 周的回归评测，结果绑定在版本上）→ 开白名单 → 按比例放量 → 观察指标 → 全量（把 stable 指向新版本、清空 canary）或回滚（percent 置 0）。路由逻辑放在 Agent Runtime 的入口：收到请求先按租户和用户算出配置版本，写进 Run 记录，之后这个 Run 的每一步都用这一版，**中途不切换**，即使中途调了放量比例。

**在 YokeAgent 里**：`release` 表存每个 Agent 的 `stable / canary / percent / salt`，后台发布页有一个放量滑块；Run 详情和 Trace 上都标着 `config_version`，看板可以按版本分组对比成功率。

**面试这样答：**我把 Prompt 版本、模型快照、工具列表和参数合成一份配置快照整体版本化，灰度的单位是这份快照。分桶用 sha256 对 agent 名、salt 和用户 ID 做哈希再对 100 取余，桶号小于放量比例就走新版本。这样是确定的、同一用户不会来回跳、放量时原来的用户不会掉出去；每次灰度换 salt，避免总是同一批人试新版。不能用 Python 内置 hash，它每个进程的种子不同。Run 开始时确定版本并记下来，中途不切换。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day226_canary.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 226        # 打开这一天
node study-days/day.js 226 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day226_canary.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class AgentConfig` |
| 16 | `class Rollout` |
| 25 | `def bucket()` |
| 31 | `def pick()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Agent 配置灰度：按用户 ID 做确定的哈希分桶，同一个用户永远落在同一个桶里
import hashlib
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 6～12 行

```python
@dataclass(frozen=True)
class AgentConfig:                       # 一份完整的 Agent 配置快照：Prompt 版本 + 模型 + 工具 + 参数
    version: int
    prompt_version: int
    model: str
    tools: tuple[str, ...]
    temperature: float
```

#### 第 3 段 · 原文件第 15～22 行

```python
@dataclass
class Rollout:
    agent: str
    stable: AgentConfig
    canary: AgentConfig
    percent: int                         # 0～100：新版本拿到多少比例的用户
    salt: str                            # 每次灰度换一个 salt，避免总是同一批用户当小白鼠
    allowlist: set[str] = field(default_factory=set)   # 内部员工先体验
```

#### 第 4 段 · 原文件第 25～28 行

```python
def bucket(agent: str, salt: str, user_id: str) -> int:
    # 不能用内置 hash()：它每个进程的随机种子不同，重启后用户会换桶
    digest = hashlib.sha256(f"{agent}:{salt}:{user_id}".encode()).hexdigest()
    return int(digest[:8], 16) % 100
```

#### 第 5 段 · 原文件第 31～34 行

```python
def pick(r: Rollout, user_id: str) -> AgentConfig:
    if user_id in r.allowlist:
        return r.canary
    return r.canary if bucket(r.agent, r.salt, user_id) < r.percent else r.stable
```

#### 第 6 段 · 原文件第 37～40 行

```python
v3 = AgentConfig(3, 7, "model-a-2026-06", ("search_kb",), 0.2)
v4 = AgentConfig(4, 8, "model-a-2026-06", ("search_kb", "create_ticket"), 0.2)
r = Rollout("support-agent", stable=v3, canary=v4, percent=0, salt="r-0412", allowlist={"staff-01"})
users = [f"u{i:04d}" for i in range(1000)]
```

#### 第 7 段 · 原文件第 42～43 行

```python
print("u0001 的桶号:", bucket(r.agent, r.salt, "u0001"), "再算一次:", bucket(r.agent, r.salt, "u0001"))
print("percent=0 时 staff-01 拿到 v", pick(r, "staff-01").version, sep="")
```

#### 第 8 段 · 原文件第 45～50 行

```python
previous: set[str] = set()
for p in [5, 20, 50, 100]:
    r.percent = p
    hit = {u for u in users if pick(r, u).version == 4}
    print(f"灰度 {p:>3}%：命中 {len(hit):>4} 人，上一档的人全部还在：{previous <= hit}")
    previous = hit
```

#### 第 9 段 · 原文件第 52～56 行

```python
r.percent = 20
r2 = Rollout(r.agent, v3, v4, 20, salt="r-0520")       # 下一次灰度换 salt
first = {u for u in users if pick(r, u).version == 4}
second = {u for u in users if pick(r2, u).version == 4}
print("换 salt 后两次灰度的重合人数:", len(first & second), "/", len(first))
```

### 参考输出（你的程序最后应该打印出这些）

```text
u0001 的桶号: 11 再算一次: 11
percent=0 时 staff-01 拿到 v4
灰度   5%：命中   49 人，上一档的人全部还在：True
灰度  20%：命中  214 人，上一档的人全部还在：True
灰度  50%：命中  505 人，上一档的人全部还在：True
灰度 100%：命中 1000 人，上一档的人全部还在：True
换 salt 后两次灰度的重合人数: 38 / 214
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 灰度从 5% 放到 20%，代码打印的是？
print(f"...上一档的人全部还在：{previous <= hit}")
```

- A. True
- B. False
- C. 有时 True 有时 False

<details><summary>答案与解析</summary>

**正确答案：A**。判断条件是 bucket &lt; percent，桶号是确定的，0～4 号桶一定包含在 0～19 号桶里，所以放量是单调的。

</details>

### 2. 先作答

用 int(hash(user_id)) % 100 分桶，会出什么问题？

- A. 分布不均匀
- B. 每次进程重启，同一用户可能换桶
- C. 速度太慢

<details><summary>答案与解析</summary>

**正确答案：B**。Python 的字符串 hash 默认每个进程用随机种子（PYTHONHASHSEED），跨进程、跨机器不一致，要用 hashlib。

</details>

### 3. 先作答

# 换 salt 后两次 20% 灰度的重合人数，今天代码的输出？

- A. 214 / 214
- B. 38 / 214
- C. 0 / 214

<details><summary>答案与解析</summary>

**正确答案：B**。换了 salt 等于重新洗牌，重合人数接近随机期望 214 × 20% ≈ 43，实际是 38。

</details>

### 4. 先作答

一个 Run 进行到第 5 步时，运营把灰度从 10% 调到 0%，这个 Run 应该？

- A. 从第 6 步开始切回旧配置
- B. 继续用开始时确定的版本跑完
- C. 立刻失败

<details><summary>答案与解析</summary>

**正确答案：B**。Run 开始时确定配置版本并记录，中途不切换，否则一个 Run 里混用两套 Prompt 和工具，结果不可解释。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 灰度分桶怎么写，为什么？</summary>

sha256(agent:salt:user_id) % 100 &lt; percent。确定、粘性、放量单调；换 salt 换一批试点用户；不能用内置 hash 或随机数。

</details>

<details><summary>2. 为什么版本化的单位是整份 Agent 配置？</summary>

Prompt、模型、工具、参数是配套测试过的，单独换其中一项会出现没测过的组合；整份快照才能整体评测、整体灰度、整体回滚。

</details>

## 动手任务

在今天代码基础上：① 把分桶从按用户改成可选"按租户"（`Rollout` 加 `unit: "user" | "tenant"`），构造 10 个租户、每个租户 100 个用户，打印 20% 灰度时命中了哪些租户；② 写一个检查函数，验证同一个租户的所有用户拿到的版本一致；③ 统计 1000 个用户在 100 个桶里的分布，打印最多和最少的桶各有多少人。交付：代码 + 运行输出 + 一句话说明 To B 场景为什么常按租户灰度。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天写了 Agent 配置的灰度发布：配置快照用 frozen dataclass，分桶用 sha256(agent:salt:user_id) % 100（代码粘贴在下面）。请你扮演做过大规模灰度的后端架构师，追问我：为什么不能用内置 hash、按用户还是按租户分桶、放量时怎么保证老用户不掉出、正在跑的 Run 遇到调比例怎么办、每一档放量看哪些指标。一次一个问题，先让我回答，再指出不足，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 226 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day225](../Day225/README.md) ｜ [总目录](../INDEX.md) ｜ [Day227 →](../Day227/README.md)
