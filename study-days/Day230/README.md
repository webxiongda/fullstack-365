# Day 230 · 项目 M33：Prompt 与配置版本管理

> 第 33 周 · 版本与配置管理 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-07-31（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M33：给 YokeAgent 做 Prompt 与 Agent 配置的版本管理：每次修改生成不可变的新版本，评测结果绑定版本，按比例灰度，一键回滚到任意历史版本

**为什么值得学**：这是"从 Demo 到平台"的标志性能力，面试讲法就是"Prompt 就是代码，要有版本、灰度和回滚；评测结果绑在版本上，出问题能快速定位是哪次改动"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M33 的四张表和各自作用？
2. M33 怎么讲给面试官？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M33：Prompt 与配置版本管理**，技术栈 **PostgreSQL**。验收标准（和"项目"页一致）：① 每次修改生成新版本，旧版本不可变；② 可以按比例灰度新版本；③ 一键回滚到任意历史版本；④ 每个版本能看到对应的评测结果。下面 7 步按顺序做，最后的代码是用 sqlite3 写的最小可运行版本，PostgreSQL 的写法放在每一步里。

**第 1 步：建表（25 分钟）**

```
CREATE TABLE agent_config_version (
  tenant_id TEXT, agent TEXT, version INT, body JSONB NOT NULL, sha TEXT NOT NULL,
  created_by TEXT, created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (tenant_id, agent, version));
CREATE TABLE eval_result (tenant_id TEXT, agent TEXT, version INT, suite TEXT,
  success NUMERIC, p0_pass BOOLEAN, report_url TEXT, PRIMARY KEY (tenant_id, agent, version, suite));
CREATE TABLE release (tenant_id TEXT, agent TEXT, stable INT, canary INT, percent INT, salt TEXT,
  PRIMARY KEY (tenant_id, agent));
CREATE TABLE release_audit (seq BIGSERIAL PRIMARY KEY, tenant_id TEXT, agent TEXT,
  actor TEXT, action TEXT, at TIMESTAMPTZ DEFAULT now());
```

**关键点**：版本表加 `BEFORE UPDATE OR DELETE` 触发器拒绝修改，应用账号只给 INSERT / SELECT 权限（第 225 天）。`body` 是完整的配置快照：Prompt 版本、带日期的模型快照、工具列表、参数（第 226 天）。用 Alembic 写迁移（第 6 周）。**坑**：多人同时发布时 `MAX(version)+1` 会撞主键，用事务 + 主键冲突重试，或者 `SELECT ... FOR UPDATE` 锁住 release 那一行。

**第 2 步：发布接口（25 分钟）**：`POST /agents/{agent}/versions`，请求体是配置 JSON。先用 Pydantic 校验（第 3 周），再用 `json.dumps(body, sort_keys=True)` 规范化后算 sha，插入新版本。返回新版本号。**坑**：不规范化的话，key 顺序不同的同一份配置会算出不同的 sha。

**第 3 步：评测结果绑定版本（30 分钟）**：发布后触发 M31 的评测流水线（30 个任务），跑完把成功率、P0 是否全过、报告链接写进 `eval_result`，主键里带 version。这一步做完，"每个版本能看到对应的评测结果"就满足了。**坑**：评测时必须用这个版本的完整配置，不能只换 Prompt 用默认模型。

**第 4 步：灰度接口（30 分钟）**：`POST /agents/{agent}/canary {version, percent}`。先查门禁（第 227 天）：有评测结果、P0 全过、成功率不低于 stable 版本 2 个点以上，不满足返回 409 并说明原因。满足就写 release 表，salt 用版本号生成（每次灰度换 salt）。路由函数用 `sha256(agent:salt:user) % 100 < percent`。今天代码里 v3 换了模型、成功率更高，但 P0 没全过，被拒绝。

**第 5 步：Runtime 接入（25 分钟）**：Run 创建时调用 `route(tenant, agent, user)` 得到版本号，写进 `run.config_version`，整个 Run 都用这一版；Trace 的根 Span 加属性 `config.version`（第 30 周）。**坑**：release 表每次请求都查数据库会成为热点，用进程内缓存 + 10～30 秒 TTL，或者发布时通过 Redis Pub/Sub 通知刷新。

**第 6 步：一键回滚和全量（20 分钟）**：`POST /agents/{agent}/rollback {to_version}` 只改 release 表：`stable = to_version, canary = NULL, percent = 0`，写审计。可以回滚到任意历史版本，因为旧版本都还在而且没被改过。全量同理：`stable = canary`。

**第 7 步：前端页面（25 分钟）**：版本历史列表（版本号、sha、作者、评测成功率、P0 状态）、两个版本的配置 diff、灰度滑块、回滚按钮（二次确认）、审计日志。这是前端经验的发挥点：diff 视图可以直接用 `react-diff-viewer` 一类的组件。

下面的代码把发布、评测绑定、门禁、灰度、回滚、不可变、审计串成一个最小闭环，输出就是今天要截图放进 README 的内容。

**常见坑汇总**：版本可以被 UPDATE；没有规范化就算 sha；评测时没用完整配置；灰度用了内置 hash 或随机数；Run 中途切换版本；回滚时把旧版本"复制一份成新版本"却没记录来源（可以这么做，但要在 note 里写 rollback from vN）；release 缓存不失效。

**面试这样答：**Prompt 就是代码，要有版本、灰度和回滚。我把 Agent 的 Prompt、模型快照、工具列表和参数合成一份配置快照，每次修改插入新版本，触发器和权限保证旧版本不可变。发布后自动跑评测，结果绑定在版本上，P0 全过、成功率不低于稳定版才能按比例灰度，分桶用 sha256 加 salt。回滚只改 release 表的指针，秒级生效，能回到任意历史版本。每个 Run 和 Trace 都记录配置版本，出问题能快速定位是哪次改动。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day230_m33_config_registry.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 230        # 打开这一天
node study-days/day.js 230 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day230_m33_config_registry.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 18 | `def publish()` |
| 25 | `def record_eval()` |
| 29 | `def log()` |
| 33 | `def start_canary()` |
| 45 | `def route()` |
| 51 | `def rollback()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# M33 最小闭环：Agent 配置不可变版本 + 评测结果绑定版本 + 按比例灰度 + 一键回滚 + 审计
import hashlib
import json
import sqlite3
```

#### 第 2 段 · 原文件第 6～15 行

```python
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE config_version (agent TEXT, version INTEGER, body TEXT NOT NULL, sha TEXT NOT NULL,
  PRIMARY KEY (agent, version));
CREATE TRIGGER cv_immutable BEFORE UPDATE ON config_version BEGIN SELECT RAISE(ABORT, 'immutable'); END;
CREATE TABLE eval_result (agent TEXT, version INTEGER, suite TEXT, success REAL, p0_pass INTEGER,
  PRIMARY KEY (agent, version, suite));
CREATE TABLE release (agent TEXT PRIMARY KEY, stable INTEGER, canary INTEGER, percent INTEGER, salt TEXT);
CREATE TABLE audit (seq INTEGER PRIMARY KEY AUTOINCREMENT, agent TEXT, action TEXT);
""")
```

#### 第 3 段 · 原文件第 18～22 行

```python
def publish(agent: str, body: dict) -> int:
    text = json.dumps(body, sort_keys=True, ensure_ascii=False)       # 规范化后再算 sha，key 顺序不影响
    v = db.execute("SELECT COALESCE(MAX(version), 0) + 1 FROM config_version WHERE agent=?", (agent,)).fetchone()[0]
    db.execute("INSERT INTO config_version VALUES (?, ?, ?, ?)", (agent, v, text, hashlib.sha256(text.encode()).hexdigest()[:8]))
    return v
```

#### 第 4 段 · 原文件第 25～26 行

```python
def record_eval(agent: str, version: int, success: float, p0_pass: bool) -> None:
    db.execute("INSERT INTO eval_result VALUES (?, ?, 'regression-30', ?, ?)", (agent, version, success, p0_pass))
```

#### 第 5 段 · 原文件第 29～30 行

```python
def log(agent: str, action: str) -> None:
    db.execute("INSERT INTO audit (agent, action) VALUES (?, ?)", (agent, action))
```

#### 第 6 段 · 原文件第 33～42 行

```python
def start_canary(agent: str, version: int, percent: int) -> str:
    ev = db.execute("SELECT success, p0_pass FROM eval_result WHERE agent=? AND version=?", (agent, version)).fetchone()
    base = db.execute("SELECT e.success FROM release r JOIN eval_result e ON e.agent=r.agent AND e.version=r.stable "
                      "WHERE r.agent=?", (agent,)).fetchone()
    if ev is None or not ev[1] or ev[0] < base[0] - 0.02:             # 门禁：必须有评测、P0 全过、成功率不降超 2 点
        log(agent, f"拒绝灰度 v{version}，评测 {ev}")
        return f"拒绝灰度 v{version}"
    db.execute("UPDATE release SET canary=?, percent=?, salt=? WHERE agent=?", (version, percent, f"v{version}", agent))
    log(agent, f"灰度 v{version} {percent}%")
    return f"开始灰度 v{version} {percent}%"
```

#### 第 7 段 · 原文件第 45～48 行

```python
def route(agent: str, user: str) -> int:
    stable, canary, percent, salt = db.execute("SELECT stable, canary, percent, salt FROM release WHERE agent=?", (agent,)).fetchone()
    b = int(hashlib.sha256(f"{agent}:{salt}:{user}".encode()).hexdigest()[:8], 16) % 100
    return canary if canary and b < percent else stable
```

#### 第 8 段 · 原文件第 51～53 行

```python
def rollback(agent: str, to_version: int) -> None:                    # 一键回滚：只改指针，版本本身不动
    db.execute("UPDATE release SET stable=?, canary=NULL, percent=0 WHERE agent=?", (to_version, agent))
    log(agent, f"回滚到 v{to_version}")
```

#### 第 9 段 · 原文件第 56～71 行

```python
A = "support-agent"
for body, ev in [({"prompt": 7, "model": "model-a", "tools": ["kb"]}, (0.80, True)),
                 ({"prompt": 8, "model": "model-a", "tools": ["kb", "ticket"]}, (0.86, True)),
                 ({"prompt": 8, "model": "model-b", "tools": ["kb", "ticket"]}, (0.90, False))]:
    record_eval(A, publish(A, body), *ev)
db.execute("INSERT INTO release VALUES (?, 1, NULL, 0, '')", (A,))
print(start_canary(A, 3, 10))
print(start_canary(A, 2, 10))
users = [f"u{i:03d}" for i in range(500)]
print("v2 灰度命中:", sum(route(A, u) == 2 for u in users), "/ 500")
print(start_canary(A, 2, 50), "| 命中:", sum(route(A, u) == 2 for u in users), "/ 500")
db.execute("UPDATE release SET stable=2, canary=NULL, percent=0 WHERE agent=?", (A,))
log(A, "v2 全量")
rollback(A, 1)
print("回滚后 u001 用的版本:", route(A, "u001"))
try:
```

#### 第 10 段 · 原文件第 72～78 行

```python
    db.execute("UPDATE config_version SET body='{}' WHERE version=1")
except sqlite3.IntegrityError as e:
    print("改历史版本:", e)
for row in db.execute("SELECT c.version, c.sha, e.success, e.p0_pass FROM config_version c "
                      "LEFT JOIN eval_result e USING (agent, version) ORDER BY c.version"):
    print("版本 v%d sha=%s 成功率=%.2f P0全过=%d" % row)
print([a for (a,) in db.execute("SELECT action FROM audit ORDER BY seq")])
```

### 参考输出（你的程序最后应该打印出这些）

```text
拒绝灰度 v3
开始灰度 v2 10%
v2 灰度命中: 50 / 500
开始灰度 v2 50% | 命中: 257 / 500
回滚后 u001 用的版本: 1
改历史版本: immutable
版本 v1 sha=0cb58b7e 成功率=0.80 P0全过=1
版本 v2 sha=a7c21d62 成功率=0.86 P0全过=1
版本 v3 sha=4582f420 成功率=0.90 P0全过=0
['拒绝灰度 v3，评测 (0.9, 0)', '灰度 v2 10%', '灰度 v2 50%', 'v2 全量', '回滚到 v1']
```

## 本周项目里程碑 M33

**Prompt 与配置版本管理** ｜ 技术栈：PostgreSQL

Agent 配置和 Prompt 版本化，支持灰度发布和一键回滚，评测结果绑定版本

验收标准：

- [ ] 每次修改生成新版本，旧版本不可变
- [ ] 可以按比例灰度新版本
- [ ] 一键回滚到任意历史版本
- [ ] 每个版本能看到对应的评测结果

**面试讲法**：Prompt 就是代码，要有版本、灰度和回滚；评测结果绑在版本上，出问题能快速定位是哪次改动。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，v3 为什么被拒绝灰度？

- A. 成功率比 v1 低
- B. P0 用例没有全部通过
- C. 没有评测结果

<details><summary>答案与解析</summary>

**正确答案：B**。v3 成功率 0.90 最高，但 p0_pass 是 0，门禁要求 P0 全过。

</details>

### 2. 先作答

# v2 灰度 10% 和 50% 时命中的用户数（共 500 人）

- A. 50 和 250
- B. 50 和 257
- C. 10 和 50

<details><summary>答案与解析</summary>

**正确答案：B**。哈希分桶的结果接近比例但不会刚好整除，实际输出是 50 / 500 和 257 / 500。

</details>

### 3. 先作答

回滚到 v1 时，代码对数据库做了什么？

- A. 把 v1 复制成 v4
- B. 只改 release 表：stable=1、canary=NULL、percent=0，并写审计
- C. 删除 v2、v3

<details><summary>答案与解析</summary>

**正确答案：B**。版本不可变也不删除，回滚就是挪指针，所以能回到任意历史版本。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M33 的四张表和各自作用？</summary>

config_version 存不可变的配置快照；eval_result 按版本存评测结果；release 存 stable / canary / percent / salt 指针；audit 只追加记录每次变更。

</details>

<details><summary>2. M33 怎么讲给面试官？</summary>

Prompt 就是代码：配置快照不可变、评测结果绑定版本、门禁通过才能按比例灰度、回滚是挪指针秒级生效，Run 和 Trace 都记录版本号，出问题能定位到哪次改动。

</details>

## 动手任务

按上面 7 步完成 M33，提交到 YokeAgent 仓库，README 加一节"配置版本管理与灰度"，放上版本历史页面截图和今天代码的输出。**验收标准**（和"项目"页一致）：① 每次修改生成新版本，旧版本不可变；② 可以按比例灰度新版本；③ 一键回滚到任意历史版本；④ 每个版本能看到对应的评测结果。写 3 个 pytest：UPDATE 版本表会失败、门禁不过返回 409、回滚后新 Run 用的是旧版本。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M33：Agent 配置不可变版本、评测结果绑定版本、门禁通过才能按比例灰度、一键回滚和审计（表结构和接口粘贴在下面）。请你像资深面试官做项目深挖：问我并发发布怎么避免版本号冲突、release 缓存怎么失效、Run 中途配置变了怎么办、多租户下版本表怎么隔离、怎么证明某次事故是某个版本引起的。一次一个问题，只指出问题，不要替我给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 230 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day229](../Day229/README.md) ｜ [总目录](../INDEX.md) ｜ [Day231 →](../Day231/README.md)
