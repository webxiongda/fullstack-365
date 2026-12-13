# Day 291 · 数据库与缓存闭卷

> 第 42 周 · Python 八股二轮 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-30（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：闭卷答清数据库与缓存的 10 道高频题（B+ 树与最左前缀、EXPLAIN、N+1、隔离级别与 MVCC、锁、连接池与短事务、Redis 数据结构、穿透击穿雪崩、缓存一致性、分布式锁与限流），并用代码演示 N+1、索引命中和缓存更新顺序 3 个常错点

**为什么值得学**："数据库与中间件"是后端面试必考轮次；Agent 平台的 Run / Step 表、任务领取、模型限流和配置缓存全靠这些，第 6～7 周和第 39 周学过，今天要能闭卷说清

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 复合索引最左前缀是什么？
2. 缓存一致性的标准做法？
3. 穿透、击穿、雪崩各怎么解决？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天怎么用**：先闭卷，每题 30 秒，再对照；错的写进错题本，标上第 6、7 周或第 39 周。代码用 SQLite 内存库和 dict 演示原理，PostgreSQL 的写法在答案里。

**今天代码演示了什么**：Q1 列表 + 逐条查明细一共 6 条 SQL，改成 JOIN 只要 1 条；Q2 复合索引 `(tenant_id, status, created_at)`，条件带最左两列走索引，只带 status 变成全表 SCAN，带 tenant_id 但按 created_at 排序（跳过了中间的 status）需要额外排序 `USE TEMP B-TREE FOR ORDER BY`；Q3 "先删缓存再写库"在常见的并发交错下把旧值回填进缓存，"先写库再删缓存"只有在读比"写库 + 删缓存"还慢时才会脏。

#### 高频题

**Q1. 为什么数据库索引用 B+ 树？什么是最左前缀？**

**30 秒答：**B+ 树又矮又胖，一个节点存几百个键，三四层就能存上亿行，查一次只要几次磁盘 IO；数据都在叶子节点且叶子之间连成链表，范围查询和排序顺着链表扫就行。复合索引按列的顺序排序，只有从最左边的列开始连续使用才能用上：(a, b, c) 能用于 a、a+b、a+b+c，不能用于只有 b；中间断了，后面的列就不能用于定位或排序（今天代码 Q2）。

- 追问：列的顺序怎么定？→ 等值条件的列放前面，范围条件和排序的列放后面；区分度高的优先。
- 追问：什么是覆盖索引？→ 要查的列都在索引里，不用回表，SQLite 计划里显示 COVERING INDEX，PostgreSQL 是 Index Only Scan。

**Q2. 慢查询怎么定位？EXPLAIN 看什么？**

**30 秒答：**先从慢查询日志或 pg_stat_statements 找出总耗时最高的 SQL，再用 `EXPLAIN (ANALYZE, BUFFERS)` 看实际执行计划：是 Seq Scan 还是 Index Scan、估算行数和实际行数差多少、哪个节点耗时最多、有没有额外的 Sort 和 Hash。估算偏差大说明统计信息旧了，先 ANALYZE。

- 追问：加了索引为什么不走？→ 对列用了函数或隐式类型转换、LIKE 以 % 开头、返回行数占比太高优化器觉得全表扫更快、统计信息过期。
- 追问：EXPLAIN ANALYZE 有风险吗？→ 会真实执行，UPDATE / DELETE 要放在事务里执行完回滚。

**Q3. 什么是 N+1 查询？ORM 里怎么解决？**

**30 秒答：**先查 1 次列表，再对每一条查 1 次关联数据，一共 N+1 次往返（今天代码 Q1）。ORM 的懒加载最容易造成这个问题。解决：JOIN 一次查出来；或者用 IN 批量查（SQLAlchemy 的 `selectinload` 是 2 条 SQL，`joinedload` 是 1 条 JOIN）。异步 SQLAlchemy 里懒加载直接报错，必须显式预加载。

- 追问：selectinload 和 joinedload 怎么选？→ 一对多、子表行数多用 selectinload，避免 JOIN 后主表行被重复；多对一用 joinedload。
- 追问：怎么在测试里发现 N+1？→ 统计一次接口调用执行的 SQL 条数并断言上限（今天代码用 set_trace_callback 计数）。

**Q4. PostgreSQL 的隔离级别和 MVCC？**

**30 秒答：**每行有多个版本，xmin / xmax 记录哪个事务创建、删除了它，读操作按快照判断能看到哪个版本，所以读不阻塞写、写不阻塞读。默认 Read Committed，每条语句一个新快照，会有不可重复读；Repeatable Read 整个事务一个快照，并发更新同一行时后提交的报序列化错误；Serializable 检测读写依赖，可能报错要应用重试。

- 追问：MVCC 的代价？→ 旧版本要 VACUUM 清理，长事务会让旧版本清不掉、表膨胀。
- 追问："先查余额再扣减"有什么问题？→ Read Committed 下两个事务都读到旧值，出现丢失更新；用 `UPDATE ... SET balance = balance - x WHERE balance >= x` 原子更新，或 SELECT FOR UPDATE。

**Q5. 怎么让多个 Worker 安全地领取任务？乐观锁和悲观锁怎么选？**

**30 秒答：**悲观锁：`SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1`，锁住一行，别的 Worker 跳过被锁的行领下一个，适合任务队列。乐观锁：带版本号更新 `UPDATE ... WHERE id = ? AND version = ?`，影响行数为 0 就说明被别人改了，适合冲突少的场景。

- 追问：死锁怎么避免？→ 所有事务按相同顺序加锁、事务尽量短、设置 lock_timeout；PostgreSQL 检测到死锁会中止其中一个事务。
- 追问：领任务后 Worker 挂了怎么办？→ 租约加心跳，租约过期允许别人接手（第 27 周）。

**Q6. 连接池怎么配？为什么要短事务？**

**30 秒答：**连接池复用数据库连接，避免每个请求都重新建连接和认证。池大小不是越大越好：PostgreSQL 每个连接是一个进程，max_connections 有限，多个应用实例的池加起来不能超。关键是缩短每次持有连接的时间：事务里不要调模型、不要调外部 HTTP，只在读写数据库时拿连接，用完马上还（M36 压测的根因）。

- 追问：连接池满了是什么现象？→ 请求卡在拿连接上，SQLAlchemy 报 QueuePool limit reached / connection timed out。
- 追问：实例很多连接不够用？→ 前面加 PgBouncer 做事务级连接池。

**Q7. Redis 的数据结构在 Agent 平台里分别用在哪？**

**30 秒答：**String：缓存配置、计数器、分布式锁；Hash：一个对象的多个字段（Run 的实时状态）；List / Stream：轻量队列，Stream 支持消费组和确认；Set：去重（处理过的消息 ID）；Sorted Set：排行榜、延迟队列（score 是执行时间）、滑动窗口限流。Redis 快是因为数据在内存、单线程执行命令没有锁竞争、IO 多路复用。

- 追问：大 key 有什么问题？→ 读写和删除都会阻塞单线程，用 UNLINK 异步删除，拆成多个 key。
- 追问：持久化？→ RDB 快照和 AOF 日志，常用 AOF everysec，最多丢 1 秒（第 39 周）。

**Q8. 缓存穿透、击穿、雪崩分别是什么？怎么解决？**

**30 秒答：**穿透：查一个根本不存在的数据，每次都打到数据库，用空值缓存（短 TTL）或布隆过滤器。击穿：一个热点 key 过期的瞬间大量请求同时查库，用互斥锁让一个请求回源、其他等待，或者逻辑过期后台刷新。雪崩：大量 key 同时过期或 Redis 挂了，TTL 加随机值打散，Redis 做高可用，数据库前加限流降级。

- 追问：空值缓存有什么副作用？→ 数据后来创建了，缓存里还是空值，所以 TTL 要短，创建时主动删除。
- 追问：对照前端？→ 击穿像多个组件同时请求同一个接口，SWR / React Query 的请求去重就是在解决这个问题。

**Q9. 缓存和数据库怎么保持一致？为什么是"先写库再删缓存"？**

**30 秒答：**标准做法是 Cache Aside：读时先查缓存，没有就查库再回填；写时先更新数据库，再删除缓存（不是更新缓存）。先删缓存再写库，中间有读请求会把旧值读出来回填，缓存长期是旧值（今天代码 Q3 第一行）；先写库再删缓存，只有读比"写库 + 删缓存"还慢这种少见交错才会脏，再用 TTL 或延迟双删兜底。

- 追问：删缓存失败怎么办？→ 重试，或者订阅数据库变更日志（CDC）异步删除，保证最终一致。
- 追问：为什么删而不是更新缓存？→ 两个并发写可能以相反顺序更新缓存；而且很多缓存是计算结果，删掉等下次读再算更省。

**Q10. Redis 分布式锁怎么实现？要注意什么？**

**30 秒答：**`SET key token NX PX 30000` 原子地加锁并设过期时间，token 是随机值；释放时用 Lua 脚本先比较 token 再删除，防止删掉别人的锁。注意：业务执行时间超过过期时间锁会提前释放，需要续期（看门狗）；Redis 主从切换可能丢锁，强一致场景要配合数据库的 fencing token 或乐观锁。

- 追问：限流怎么做？→ 固定窗口用 INCR + EXPIRE；滑动窗口用 Sorted Set；令牌桶用 Lua 脚本原子补充和扣减，多实例共享同一个桶（第 28 周）。
- 追问：Redlock 靠谱吗？→ 有争议，依赖时钟；大多数业务用单实例锁加数据库兜底就够了。

**前端类比**：N+1 像列表页每一行各发一次请求拿详情，正确做法是批量接口；缓存一致性像前端乐观更新后要让 React Query 的缓存失效（invalidate），而不是手动改缓存。

**面试这样答：**（以"任务列表接口很慢怎么办"为例）先看是不是 N+1：统计一次请求执行了多少条 SQL，ORM 懒加载造成的改成 selectinload 或 JOIN。然后用 EXPLAIN ANALYZE 看执行计划，按 tenant_id、status、created_at 建复合索引，等值条件在前、排序列在后，满足最左前缀，最好是覆盖索引。热点数据加 Redis 缓存，用 Cache Aside，写库后删缓存，TTL 加随机值防雪崩，空结果短 TTL 缓存防穿透。还要检查事务里有没有调用外部服务，长时间占着连接会把连接池耗尽。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day291_db_cache_closed_book.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 291        # 打开这一天
node study-days/day.js 291 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day291_db_cache_closed_book.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 26 | `def plan()` |
| 36 | `def simulate()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 闭卷自测：数据库与缓存最容易答错的 3 个点（SQLite 内存库 + dict 模拟 Redis）
import sqlite3
```

#### 第 2 段 · 原文件第 4～11 行

```python
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE runs(id INTEGER PRIMARY KEY, tenant_id TEXT, status TEXT, created_at INT);
CREATE TABLE steps(id INTEGER PRIMARY KEY, run_id INT, name TEXT);
CREATE INDEX idx_runs ON runs(tenant_id, status, created_at);
""")
db.executemany("INSERT INTO runs VALUES(?,?,?,?)", [(i, f"t{i % 2}", "done", i) for i in range(1, 6)])
db.executemany("INSERT INTO steps VALUES(NULL,?,?)", [(r, f"step{s}") for r in range(1, 6) for s in range(2)])
```

#### 第 3 段 · 原文件第 13～22 行

```python
# Q1 N+1：先查列表，再循环查每一条的明细
sqls: list[str] = []
db.set_trace_callback(sqls.append)               # 记录真正发到数据库的每条 SQL
for (run_id,) in db.execute("SELECT id FROM runs").fetchall():
    db.execute("SELECT name FROM steps WHERE run_id=?", (run_id,)).fetchall()
n_plus_one = len(sqls)
sqls.clear()
db.execute("SELECT r.id, s.name FROM runs r JOIN steps s ON s.run_id = r.id").fetchall()
db.set_trace_callback(None)
print(f"Q1 5 个 run 逐条查明细: {n_plus_one} 条 SQL；改成 JOIN: {len(sqls)} 条")
```

#### 第 4 段 · 原文件第 25～27 行

```python
# Q2 复合索引 (tenant_id, status, created_at) 的最左前缀
def plan(sql: str) -> str:
    return " | ".join(row[3] for row in db.execute("EXPLAIN QUERY PLAN " + sql))
```

#### 第 5 段 · 原文件第 30～32 行

```python
print("Q2 WHERE tenant_id=? AND status=? ->", plan("SELECT id FROM runs WHERE tenant_id='t1' AND status='done'"))
print("   WHERE status=?（跳过最左列）  ->", plan("SELECT id FROM runs WHERE status='done'"))
print("   WHERE tenant_id=? ORDER BY created_at ->", plan("SELECT id FROM runs WHERE tenant_id='t1' ORDER BY created_at"))
```

#### 第 6 段 · 原文件第 35～48 行

```python
# Q3 缓存一致性：两种写法，在同一种并发交错下的结果
def simulate(order: list[str]) -> str:
    store, cache = {"agent:1": "v1"}, {}
    read_val = None
    for op in order:                              # 每个元素是一个原子步骤，顺序就是并发交错
        if op == "W:删缓存":
            cache.pop("agent:1", None)
        elif op == "W:写库":
            store["agent:1"] = "v2"
        elif op == "R:缓存未命中读库":
            read_val = cache.get("agent:1") or store["agent:1"]
        elif op == "R:回填缓存":
            cache["agent:1"] = read_val
    return f"库={store['agent:1']} 缓存={cache.get('agent:1')}"
```

#### 第 7 段 · 原文件第 51～53 行

```python
print("Q3 先删缓存再写库:", simulate(["W:删缓存", "R:缓存未命中读库", "W:写库", "R:回填缓存"]), "<- 旧值被回填，长期不一致")
print("   先写库再删缓存:", simulate(["W:写库", "R:缓存未命中读库", "W:删缓存", "R:回填缓存"]), "<- 这种交错下一致")
print("   先写库再删缓存:", simulate(["R:缓存未命中读库", "W:写库", "W:删缓存", "R:回填缓存"]), "<- 读比\"写库+删缓存\"还慢才会出现，概率低，靠延迟双删或 TTL 兜底")
```

### 参考输出（你的程序最后应该打印出这些）

```text
Q1 5 个 run 逐条查明细: 6 条 SQL；改成 JOIN: 1 条
Q2 WHERE tenant_id=? AND status=? -> SEARCH runs USING COVERING INDEX idx_runs (tenant_id=? AND status=?)
   WHERE status=?（跳过最左列）  -> SCAN runs
   WHERE tenant_id=? ORDER BY created_at -> SEARCH runs USING COVERING INDEX idx_runs (tenant_id=?) | USE TEMP B-TREE FOR ORDER BY
Q3 先删缓存再写库: 库=v2 缓存=v1 <- 旧值被回填，长期不一致
   先写库再删缓存: 库=v2 缓存=v2 <- 这种交错下一致
   先写库再删缓存: 库=v2 缓存=v1 <- 读比"写库+删缓存"还慢才会出现，概率低，靠延迟双删或 TTL 兜底
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，5 个 run 逐条查明细一共几条 SQL？

- A. 5
- B. 6
- C. 1

<details><summary>答案与解析</summary>

**正确答案：B**。1 条查列表 + 5 条查明细 = N+1 = 6；JOIN 只要 1 条。

</details>

### 2. 先作答

# 复合索引 (tenant_id, status, created_at)，WHERE status = 'done' 的计划是？

- A. SEARCH runs USING INDEX idx_runs (status=?)
- B. SCAN runs
- C. SEARCH runs USING COVERING INDEX idx_runs (tenant_id=?)

<details><summary>答案与解析</summary>

**正确答案：B**。跳过了最左列 tenant_id，用不上索引定位，变成全表扫描。

</details>

### 3. 先作答

# 今天代码 Q3，"先删缓存再写库"的结果是？

- A. 库=v2 缓存=v2
- B. 库=v2 缓存=v1
- C. 库=v1 缓存=v1

<details><summary>答案与解析</summary>

**正确答案：B**。删缓存后、写库前有读请求，读到旧值 v1 并回填，缓存长期是旧值。

</details>

### 4. 先作答

Redis 分布式锁释放时直接 DEL key 有什么问题？

- A. 没有问题
- B. 锁可能已过期并被别人拿到，DEL 会删掉别人的锁；要用 Lua 比较 token 再删
- C. DEL 命令太慢

<details><summary>答案与解析</summary>

**正确答案：B**。加锁时存随机 token，释放时比较后再删，两步要原子。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 复合索引最左前缀是什么？</summary>

(a, b, c) 按列顺序排序，只有从 a 开始连续使用才能用上；只查 b 用不上，跳过中间列后面的列不能用于定位和排序。

</details>

<details><summary>2. 缓存一致性的标准做法？</summary>

Cache Aside：读时未命中查库回填；写时先更新数据库再删除缓存，删除失败重试或用 CDC，TTL 兜底。

</details>

<details><summary>3. 穿透、击穿、雪崩各怎么解决？</summary>

穿透：空值缓存 / 布隆过滤器；击穿：互斥锁回源或逻辑过期；雪崩：TTL 加随机、Redis 高可用、限流降级。

</details>

## 动手任务

20 分钟闭卷：① 写出 10 道题的关键词并自评；② 改今天的代码：建一个索引 `(tenant_id, created_at)`，验证 `WHERE tenant_id = ? ORDER BY created_at` 不再需要 TEMP B-TREE；③ 在 Q3 里加一种"延迟双删"的交错，验证缓存最终正确；④ 错题写进错题本。交付：评分表、修改后的输出、错题本更新。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是后端面试官，考我"数据库与缓存"，结合 Agent 平台场景（Run / Step 表、任务领取、配置缓存、模型限流）。范围：B+ 树与最左前缀、覆盖索引、EXPLAIN ANALYZE、N+1、隔离级别与 MVCC、丢失更新、FOR UPDATE SKIP LOCKED 与乐观锁、连接池与短事务、Redis 数据结构选型、穿透击穿雪崩、Cache Aside 一致性、分布式锁与限流。规则：一次一题，30 秒回答，追问一层；答错只给提示；最后出一道场景题："任务列表接口 P95 从 200ms 涨到 3 秒，你怎么排查"，让我按步骤回答并点评。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 291 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day290](../Day290/README.md) ｜ [总目录](../INDEX.md) ｜ [Day292 →](../Day292/README.md)
