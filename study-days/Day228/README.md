# Day 228 · 多租户配置隔离

> 第 33 周 · 版本与配置管理 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-07-29（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计"平台默认 &lt; 租户覆盖 &lt; Agent 配置"的分层配置：每层只能改允许的字段、合并后按套餐封顶，查询和缓存的 key 都带 tenant_id

**为什么值得学**：YokeAgent 是企业级多租户平台，配置串租户（A 公司的模型、密钥、预算被 B 公司用到）是最严重的事故之一；面试官问多租户几乎一定会追问"配置和缓存怎么隔离"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 多租户分层配置怎么合并？
2. 配置隔离要在哪些地方带 tenant_id？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 租户 tenant | 平台上的一个客户（一家公司），它的数据、配置、额度和别人完全分开 |
| 分层配置 | 平台默认值 → 租户覆盖 → Agent 自己的配置，后一层覆盖前一层 |
| 可覆盖白名单 | 每一层允许改哪些 key，例如租户能改模型和语言，不能改安全策略 |
| 套餐上限 | 免费版、专业版的预算和步数上限，合并完之后统一封顶 |
| 行级隔离 | 每张表都有 tenant_id，所有查询都带 `WHERE tenant_id = ?` |
| 缓存 key 串租户 | 缓存 key 里漏了 tenant_id，导致 A 租户的结果被 B 租户读到 |

**结论**：多租户配置要解决两件事。第一是**合并规则**：按"平台 → 租户 → Agent"逐层覆盖，但每层只能改白名单里的字段，合并完再按租户的套餐封顶，平台默认值也要过这一关。第二是**隔离**：数据库每次查询带 tenant_id，缓存 key、日志、Trace 也都带 tenant_id，任何一处漏了都会串。

**1. 为什么要分层**：几百个租户，每个租户几十个 Agent，不可能每个 Agent 都写一份完整配置。平台定默认值（默认模型、默认步数、安全策略），租户改自己关心的（用哪家模型、预算多少），Agent 再细调（这个 Agent 最多 12 步）。这和前端的 **CSS 层叠**、或者 **ESLint 配置的 extends** 是一个思路：后面的覆盖前面的。

**2. 白名单和封顶缺一不可**（今天代码里 tiny 租户的两个越权行为）

- tiny 想把 `safety_policy` 改成 `off`：这个 key 不在 `TENANT_CAN_SET` 里，直接忽略并记下来。安全策略、审计开关、数据保留期这类字段只有平台能改。
- tiny 是免费套餐，却想把预算设成 50 元：合并完之后按 `PLAN_LIMIT` 封顶成 1.0。
- 还有一个容易漏的：平台默认 `max_steps=10`，但免费套餐上限是 8。所以**封顶要放在合并之后**，对最终结果统一检查，而不是只检查租户写入的值。代码里第三条提示就是这个。
- 越权字段不要静默丢掉了事，要记录下来（审计 + 后台提示），否则租户会觉得"我明明配置了怎么不生效"。

**3. 隔离要贯穿每一层**

| 位置 | 怎么带 tenant_id | 漏了会怎样 |
| --- | --- | --- |
| 数据库 | 联合主键 (tenant_id, agent_id)；所有查询带 tenant_id；PostgreSQL 可以再开 RLS 兜底（第 7 周） | agent_id 撞名时读到别家配置 |
| 缓存 | key = (tenant_id, agent_id, config_version) | 今天代码的 bad_cache：tiny 拿到了 acme 的 model-b |
| 密钥 | 每个租户自己的模型 API Key 存在密钥服务里，按 tenant_id 取（第 29 周） | 用 A 的 Key 给 B 跑，费用记错、数据出境 |
| 日志和 Trace | Span 属性带 tenant_id，看板按租户过滤 | 运维看到别家的对话内容 |
| 工具结果缓存 | key 带 tenant_id（第 234 天） | A 的知识库检索结果给了 B |

tenant_id 必须**从鉴权上下文里拿**（JWT 解出来的，第 7 周），不能信请求体里传的 tenant_id。FastAPI 里通常做成一个依赖 `Depends(current_tenant)`，所有 repository 方法第一个参数就是 tenant_id，从函数签名上就不给"忘了带"的机会。

**4. 配置和版本的关系**：分层合并出来的是"生效配置"，它依赖三个东西：平台默认的版本、租户覆盖的版本、Agent 配置的版本。简单做法是任何一层变化都让缓存失效；更严谨的做法是 Run 开始时把**合并后的完整配置**存进 Run 记录（或者存它的 sha），事后能还原"这个 Run 到底用的是什么配置"。

**在 YokeAgent 里**：`resolve_config(tenant_id, agent_id)` 是 Runtime 入口的第一步，返回生效配置和一组 notes，后台"生效配置"页面展示每个字段来自哪一层、有没有被封顶。

**面试这样答：**我做的是三层配置：平台默认、租户覆盖、Agent 配置，逐层覆盖。每层有可覆盖白名单，安全策略这类字段只有平台能改，越权写入会被忽略并记审计；合并完再按套餐统一封顶，连平台默认值也要检查。隔离方面，tenant_id 从鉴权上下文取，数据库联合主键加所有查询带 tenant_id，缓存 key、密钥、Trace 也都带 tenant_id。我写过反例测试，缓存 key 漏了 tenant_id 时 B 租户会拿到 A 的模型配置。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day228_tenant_config.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 228        # 打开这一天
node study-days/day.js 228 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day228_tenant_config.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 23 | `def resolve()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 多租户配置隔离：平台默认 < 租户覆盖 < Agent 版本，每层只能改允许改的 key，查询和缓存都带 tenant_id
import json
import sqlite3
```

#### 第 2 段 · 原文件第 5～7 行

```python
PLATFORM = {"model": "model-a", "max_steps": 10, "budget_cny": 2.0, "safety_policy": "strict", "language": "zh"}
TENANT_CAN_SET = {"model", "max_steps", "budget_cny", "language"}     # safety_policy 只有平台能改
PLAN_LIMIT = {"free": {"budget_cny": 1.0, "max_steps": 8}, "pro": {"budget_cny": 10.0, "max_steps": 30}}
```

#### 第 3 段 · 原文件第 9～20 行

```python
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE tenant (id TEXT PRIMARY KEY, plan TEXT NOT NULL);
CREATE TABLE tenant_config (tenant_id TEXT, key TEXT, value TEXT, PRIMARY KEY (tenant_id, key));
CREATE TABLE agent (tenant_id TEXT, agent_id TEXT, overrides TEXT, PRIMARY KEY (tenant_id, agent_id));
""")
db.executemany("INSERT INTO tenant VALUES (?, ?)", [("acme", "pro"), ("tiny", "free")])
db.executemany("INSERT INTO tenant_config VALUES (?, ?, ?)", [
    ("acme", "model", '"model-b"'), ("acme", "budget_cny", "5.0"),
    ("tiny", "budget_cny", "50.0"), ("tiny", "safety_policy", '"off"')])          # tiny 想越权
db.executemany("INSERT INTO agent VALUES (?, ?, ?)", [
    ("acme", "helpdesk", '{"max_steps": 12}'), ("tiny", "helpdesk", '{"language": "en"}')])
```

#### 第 4 段 · 原文件第 23～38 行

```python
def resolve(tenant_id: str, agent_id: str) -> tuple[dict, list[str]]:
    plan = db.execute("SELECT plan FROM tenant WHERE id=?", (tenant_id,)).fetchone()[0]
    cfg, notes = dict(PLATFORM), []
    rows = db.execute("SELECT key, value FROM tenant_config WHERE tenant_id=? ORDER BY key", (tenant_id,))
    row = db.execute("SELECT overrides FROM agent WHERE tenant_id=? AND agent_id=?", (tenant_id, agent_id)).fetchone()
    layers = [(k, json.loads(v)) for k, v in rows] + sorted(json.loads(row[0]).items() if row else [])
    for key, value in layers:
        if key not in TENANT_CAN_SET:
            notes.append(f"忽略越权字段 {key}")
            continue
        cfg[key] = value
    for key, limit in PLAN_LIMIT[plan].items():          # 合并完再按套餐封顶，平台默认值也要过这一关
        if cfg[key] > limit:
            notes.append(f"{key}={cfg[key]} 超过 {plan} 套餐上限，截断为 {limit}")
            cfg[key] = limit
    return cfg, notes
```

#### 第 5 段 · 原文件第 41～45 行

```python
for t in ["acme", "tiny"]:
    cfg, notes = resolve(t, "helpdesk")
    print(t, cfg)
    for n in notes:
        print("   ", n)
```

#### 第 6 段 · 原文件第 47～49 行

```python
# 越租户访问：所有查询都带 tenant_id，agent_id 撞名也不会串
row = db.execute("SELECT overrides FROM agent WHERE tenant_id=? AND agent_id=?", ("tiny", "helpdesk")).fetchone()
print("tiny 查 agent_id=helpdesk:", row, "（两家都有 helpdesk，只会拿到自己租户的那条）")
```

#### 第 7 段 · 原文件第 51～56 行

```python
bad_cache: dict[str, dict] = {}
good_cache: dict[tuple[str, str], dict] = {}
for t in ["acme", "tiny"]:
    bad_cache.setdefault("helpdesk", resolve(t, "helpdesk")[0])            # 缓存 key 漏了租户
    good_cache.setdefault((t, "helpdesk"), resolve(t, "helpdesk")[0])
print("错误缓存给 tiny 的模型:", bad_cache["helpdesk"]["model"], "| 正确缓存:", good_cache[("tiny", "helpdesk")]["model"])
```

### 参考输出（你的程序最后应该打印出这些）

```text
acme {'model': 'model-b', 'max_steps': 12, 'budget_cny': 5.0, 'safety_policy': 'strict', 'language': 'zh'}
tiny {'model': 'model-a', 'max_steps': 8, 'budget_cny': 1.0, 'safety_policy': 'strict', 'language': 'en'}
    忽略越权字段 safety_policy
    budget_cny=50.0 超过 free 套餐上限，截断为 1.0
    max_steps=10 超过 free 套餐上限，截断为 8
tiny 查 agent_id=helpdesk: ('{"language": "en"}',) （两家都有 helpdesk，只会拿到自己租户的那条）
错误缓存给 tiny 的模型: model-b | 正确缓存: model-a
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，tiny 租户最终的 max_steps 是？

- A. 10
- B. 8
- C. 12

<details><summary>答案与解析</summary>

**正确答案：B**。tiny 没覆盖 max_steps，用的是平台默认 10，但免费套餐上限 8，合并后统一封顶成 8。

</details>

### 2. 先作答

# tiny 在 tenant_config 里写了 safety_policy="off"，结果是？

- A. 生效，变成 off
- B. 被忽略，保持 strict，并记一条"忽略越权字段"
- C. 整个配置解析失败

<details><summary>答案与解析</summary>

**正确答案：B**。safety_policy 不在 TENANT_CAN_SET 白名单里，只有平台能改。

</details>

### 3. 先作答

# bad_cache 的 key 只有 agent_id，tiny 读到的 model 是？

- A. model-a
- B. model-b
- C. KeyError

<details><summary>答案与解析</summary>

**正确答案：B**。acme 先写入缓存，tiny 用同一个 key 读到了 acme 的 model-b，这就是缓存串租户。

</details>

### 4. 先作答

接口要知道当前请求属于哪个租户，tenant_id 应该从哪里拿？

- A. 请求体里的 tenant_id 字段
- B. 鉴权上下文（JWT 解出来的身份）
- C. URL 查询参数

<details><summary>答案与解析</summary>

**正确答案：B**。请求体和查询参数都可以被伪造，tenant_id 只能信服务端校验过的身份。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 多租户分层配置怎么合并？</summary>

平台默认 → 租户覆盖 → Agent 配置逐层覆盖；每层只能改白名单字段，越权的忽略并审计；合并后按套餐统一封顶。

</details>

<details><summary>2. 配置隔离要在哪些地方带 tenant_id？</summary>

数据库主键和查询、缓存 key、密钥、日志和 Trace、工具结果缓存；tenant_id 从鉴权上下文取。

</details>

## 动手任务

在今天代码基础上：① 让 `resolve` 额外返回每个字段的来源（platform / tenant / agent / clamped），打印成一张表；② 加一个 `ConfigRepo` 类，所有方法第一个参数是 `tenant_id`，没有任何不带 tenant_id 的查询方法；③ 写两条断言测试：缓存 key 漏租户时会串（反例），带租户时不串（正例）。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天实现了多租户分层配置：平台默认 < 租户覆盖 < Agent 配置，带可覆盖白名单和套餐封顶，查询和缓存都带 tenant_id（代码粘贴在下面）。请你扮演做过 SaaS 平台的安全架构师，追问我：tenant_id 从哪来、缓存和 Trace 怎么隔离、租户自带模型 API Key 怎么存、配置变化后正在跑的 Run 怎么办、怎么测试有没有串租户。一次一个问题，我答完再指出问题，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 228 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day227](../Day227/README.md) ｜ [总目录](../INDEX.md) ｜ [Day229 →](../Day229/README.md)
