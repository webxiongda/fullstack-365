# Day 267 · PostgreSQL：MVCC、隔离级别与锁

> 第 39 周 · 后端深度补强 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-06（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清 PostgreSQL 的 MVCC 版本链和快照可见性规则，说出 Read Committed、Repeatable Read、Serializable 在 PostgreSQL 里分别会出什么现象，并知道丢失更新和死锁怎么防

**为什么值得学**：数据库与中间件面试必问"MVCC 怎么实现、隔离级别有什么区别"；YokeAgent 里 Worker 抢任务、扣 token 配额、更新 Run 状态都是并发写同一行，答不清就说明项目没经过并发考验

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. PostgreSQL 的 MVCC 怎么实现？
2. RC 和 RR 在 PG 里的区别？
3. 丢失更新怎么防？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| MVCC 多版本并发控制 | 更新一行时不原地改，而是新写一个版本，旧版本留着给还在读的事务看，所以读写互不阻塞 |
| xmin / xmax | PostgreSQL 每个行版本头上的两个事务 ID：谁创建了它、谁删掉（或覆盖）了它 |
| 快照 snapshot | 事务拍下的一张"当时哪些事务已提交"的名单，可见性全靠它判断 |
| 隔离级别 | 并发事务之间能看到彼此多少改动：读已提交、可重复读、可串行化 |
| 不可重复读 / 幻读 | 同一个事务里两次读同一行结果不同 / 两次按条件查询行数不同 |
| 丢失更新 lost update | 两个事务都"先读再写"，后提交的覆盖了先提交的结果 |
| VACUUM | 清理已经没有任何事务能看到的旧版本（死元组），回收空间 |
| SKIP LOCKED | 加行锁时跳过已被别人锁住的行，常用来做"多个 Worker 抢任务" |

**结论**：PostgreSQL 的 MVCC 是"**写新版本 + 按快照挑版本**"。每个行版本带 xmin / xmax，读的时候沿着版本链找"创建者对我已提交、删除者对我还没生效"的那个版本。隔离级别的区别只在于**快照什么时候拍**：Read Committed 每条语句拍一次，Repeatable Read 整个事务只拍一次。读不加锁，写同一行仍然要排队。

**1. 版本链和可见性（今天代码在模拟这个）**

```
UPDATE accounts SET balance = 80 WHERE id = 1;   -- 事务 102 执行
旧版本：balance=100  xmin=100  xmax=102   ← 打上删除标记，不擦掉
新版本：balance=80   xmin=102  xmax=空
```

判断一个版本对我是否可见：① xmin 已提交，并且在我的快照里不是"进行中"；② xmax 为空，或者 xmax 对我来说还没生效（没提交、在快照之后、或已回滚）。前端类比：像 **Immutable 数据**，setState 不改旧对象而是生成新对象，还在用旧引用的组件照样看到旧值；区别是数据库要靠 VACUUM 回收旧版本，前端靠 GC。

**2. 三种隔离级别在 PostgreSQL 里的表现**

| 级别 | 快照 | 不可重复读 | 幻读 | 并发改同一行 |
| --- | --- | --- | --- | --- |
| Read Committed（PG 默认） | 每条语句一张 | 会出现 | 会出现 | 等对方提交后，基于最新版本继续改 |
| Repeatable Read | 事务第一条语句时一张 | 不会 | PG 里也不会（比 SQL 标准更严） | 报错 `could not serialize access due to concurrent update`，要重试整个事务 |
| Serializable | 同 RR，再加 SSI 依赖检测 | 不会 | 不会 | 检测到读写依赖环就报 40001 错误，要重试 |

Read Uncommitted 在 PostgreSQL 里等同于 Read Committed，不存在脏读。**和 MySQL 对比**：InnoDB 默认是 Repeatable Read，旧版本放在 undo log 里，靠 ReadView 判断可见性，加锁读用间隙锁（next-key lock）防幻读；PostgreSQL 把旧版本直接留在表里，所以有"表膨胀"和 VACUUM 的问题。

**3. 丢失更新：今天代码里的 RC 场景**

T1 读到 100，T2 扣 20 提交成 80，T1 在 RC 下第二次读到 80，再扣 50 写成 30，这次结果是对的。但如果 T1 是"读一次到程序里算，再写回"（`balance = 100 - 50`），T2 的扣款就被覆盖了。四种解法：

```
-- ① 原子更新，让数据库算（最推荐）
UPDATE quotas SET remaining = remaining - 50 WHERE tenant_id = 7 AND remaining >= 50;
-- ② 悲观锁：先锁行再算
SELECT remaining FROM quotas WHERE tenant_id = 7 FOR UPDATE;
-- ③ 乐观锁：版本号对不上就重试
UPDATE runs SET status = 'running', version = version + 1 WHERE id = $1 AND version = $2;
-- ④ Repeatable Read / Serializable + 捕获 40001 自动重试整个事务
```

**4. 锁：读不阻塞写，但写和写要排队**

- **行锁**：`FOR UPDATE` 最强，`FOR NO KEY UPDATE` 是普通 UPDATE 自动加的（不挡外键检查），`FOR SHARE` 共享锁。
- **抢任务**：`SELECT id FROM runs WHERE status='pending' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED`，多个 Worker 各拿各的，不排队。M27 的"Worker 崩溃后由其他 Worker 接管"就是这么领任务的。
- **死锁**：两个事务按相反顺序锁两行。PostgreSQL 等 `deadlock_timeout`（默认 1 秒）后检测，回滚其中一个。预防：所有代码**按固定顺序加锁**（比如按 id 升序），事务尽量短。
- **DDL 锁**：`ALTER TABLE` 多数要拿 ACCESS EXCLUSIVE 锁，会把整张表的读写都挡住；迁移时先 `SET lock_timeout = '3s'`，建索引用 `CREATE INDEX CONCURRENTLY`。

**5. MVCC 的代价**：旧版本占空间，靠 autovacuum 清理；**长事务**会让它清不掉（还有人可能要看），表越来越大、查询越来越慢。所以不要在事务里调大模型、等人工审批。事务 ID 是 32 位的，VACUUM 还负责"冻结"老版本，防止 ID 回卷。

**在 YokeAgent 里**：任务领取用 SKIP LOCKED；配额扣减用原子 UPDATE 加条件；Run 状态机转换用 `WHERE status = 旧状态` 做乐观检查（影响 0 行就是非法转换或被别人改了）；Agent 调模型的那几十秒**不包在数据库事务里**，只在落 Step 时开短事务。

**面试这样答：**PostgreSQL 的 MVCC 是更新时写一个新行版本，旧版本标上 xmax 保留下来，每个事务按自己的快照沿版本链挑可见版本，所以读写不互相阻塞。隔离级别的区别是快照时机：默认的 Read Committed 每条语句一个快照，会有不可重复读；Repeatable Read 整个事务一个快照，并发改同一行会直接报序列化错误，需要业务重试；Serializable 再加 SSI 检测读写依赖。丢失更新我优先用原子 UPDATE，其次 FOR UPDATE 或版本号乐观锁。代价是旧版本要靠 VACUUM 清理，所以我在 YokeAgent 里避免长事务，调模型时不持有事务。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day267_mvcc.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 267        # 打开这一天
node study-days/day.js 267 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day267_mvcc.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `class Version` |
| 11 | `class Snapshot` |
| 15 | `class DB` |
| 16 | `def __init__()` |
| 22 | `def begin()` |
| 28 | `def commit()` |
| 32 | `def snapshot()` |
| 35 | `def _done()` |
| 41 | `def read()` |
| 47 | `def update()` |
| 56 | `def scenario()` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# MVCC 原理模拟：版本链 + 快照可见性，对比 Read Committed 和 Repeatable Read
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 4～8 行

```python
@dataclass
class Version:  # 一行数据的一个版本（PostgreSQL 里叫 tuple）
    value: int
    xmin: int  # 创建这个版本的事务 ID
    xmax: int | None = None  # 删除 / 覆盖这个版本的事务 ID
```

#### 第 3 段 · 原文件第 10～13 行

```python
@dataclass
class Snapshot:  # 拍快照那一刻：哪些事务还没提交
    next_xid: int  # 大于等于它的事务都"在未来"，看不见
    active: frozenset[int] = field(default_factory=frozenset)
```

#### 第 4 段 · 原文件第 15～20 行

```python
class DB:
    def __init__(self) -> None:
        self.next_xid = 100
        self.committed: set[int] = set()
        self.active: set[int] = set()
        self.chain: list[Version] = []  # 只有一行数据：账户余额
```

#### 第 5 段 · 原文件第 22～26 行

```python
    def begin(self) -> int:
        xid = self.next_xid
        self.next_xid += 1
        self.active.add(xid)
        return xid
```

#### 第 6 段 · 原文件第 28～30 行

```python
    def commit(self, xid: int) -> None:
        self.active.discard(xid)
        self.committed.add(xid)
```

#### 第 7 段 · 原文件第 32～33 行

```python
    def snapshot(self) -> Snapshot:
        return Snapshot(self.next_xid, frozenset(self.active))
```

#### 第 8 段 · 原文件第 35～39 行

```python
    def _done(self, xid: int, snap: Snapshot, me: int) -> bool:
        # 对"我"来说，事务 xid 的结果是否已生效
        if xid == me:
            return True
        return xid in self.committed and xid < snap.next_xid and xid not in snap.active
```

#### 第 9 段 · 原文件第 41～45 行

```python
    def read(self, snap: Snapshot, me: int) -> int:
        for v in self.chain:  # 沿版本链找第一个对我可见的版本
            if self._done(v.xmin, snap, me) and not (v.xmax and self._done(v.xmax, snap, me)):
                return v.value
        raise LookupError("没有可见版本")
```

#### 第 10 段 · 原文件第 47～54 行

```python
    def update(self, snap: Snapshot, me: int, new: int, level: str) -> None:
        head = self.chain[0]
        if head.xmax is None and head.xmin != me and not self._done(head.xmin, snap, me):
            # 最新版本是别人在我快照之后提交的：RR 下不能覆盖，否则就是丢失更新
            if level == "RR":
                raise RuntimeError("could not serialize access due to concurrent update")
        head.xmax = me  # 旧版本打上删除标记，不原地改
        self.chain.insert(0, Version(new, xmin=me))
```

#### 第 11 段 · 原文件第 56～71 行

```python
def scenario(level: str) -> None:
    db = DB()
    t0 = db.begin()
    db.chain.append(Version(100, xmin=t0))
    db.commit(t0)
    t1 = db.begin()  # T1：先读余额，过一会儿再读一次
    s1 = db.snapshot()
    print(f"[{level}] T1 第一次读: {db.read(s1, t1)}")
    t2 = db.begin()  # T2：扣 20 并提交
    db.update(db.snapshot(), t2, 80, level)
    db.commit(t2)
    s1 = db.snapshot() if level == "RC" else s1  # RC 每条语句重新拍快照，RR 沿用事务开始的快照
    print(f"[{level}] T1 第二次读: {db.read(s1, t1)}")
    try:
        db.update(s1, t1, db.read(s1, t1) - 50, level)  # T1 再扣 50
        db.commit(t1)
```

#### 第 12 段 · 原文件第 72～75 行

```python
        print(f"[{level}] T1 更新成功，最终余额: {db.read(db.snapshot(), 999)}")
    except RuntimeError as e:
        print(f"[{level}] T1 更新失败: {e}")
    print(f"[{level}] 版本链: " + " -> ".join(f"{v.value}(xmin={v.xmin},xmax={v.xmax})" for v in db.chain))
```

#### 第 13 段 · 原文件第 77～78 行

```python
scenario("RC")
scenario("RR")
```

### 参考输出（你的程序最后应该打印出这些）

```text
[RC] T1 第一次读: 100
[RC] T1 第二次读: 80
[RC] T1 更新成功，最终余额: 30
[RC] 版本链: 30(xmin=101,xmax=None) -> 80(xmin=102,xmax=101) -> 100(xmin=100,xmax=102)
[RR] T1 第一次读: 100
[RR] T1 第二次读: 100
[RR] T1 更新失败: could not serialize access due to concurrent update
[RR] 版本链: 80(xmin=102,xmax=None) -> 100(xmin=100,xmax=102)
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# Repeatable Read 下，T2 提交后 T1 第二次读到的余额是？
```

- A. 80
- B. 100
- C. 30

<details><summary>答案与解析</summary>

**正确答案：B**。RR 沿用事务第一次读时的快照，T2（xid=102）不在快照的已提交名单里，所以 T1 仍然看到 xmin=100 的旧版本 100。

</details>

### 2. 先作答

# 同一段代码，Repeatable Read 下 T1 再去扣 50 会怎样？

- A. 成功，余额 50
- B. 成功，余额 30
- C. 报错 could not serialize access due to concurrent update

<details><summary>答案与解析</summary>

**正确答案：C**。最新版本是 T1 快照之后才提交的事务写的，RR 不允许覆盖，否则就是丢失更新；业务要捕获错误并重试整个事务。

</details>

### 3. 先作答

PostgreSQL 的默认隔离级别是？

- A. Read Uncommitted
- B. Read Committed
- C. Repeatable Read

<details><summary>答案与解析</summary>

**正确答案：B**。PG 默认 Read Committed；MySQL InnoDB 默认 Repeatable Read。PG 的 Read Uncommitted 实际按 Read Committed 执行。

</details>

### 4. 先作答

多个 Worker 同时从 runs 表领 pending 任务，又不想互相排队，SQL 该怎么写？

- A. SELECT ... FOR UPDATE
- B. SELECT ... FOR UPDATE SKIP LOCKED
- C. LOCK TABLE runs

<details><summary>答案与解析</summary>

**正确答案：B**。SKIP LOCKED 跳过别人已经锁住的行，每个 Worker 拿到不同的任务。

</details>

### 5. 先作答

为什么不要在数据库事务里调用大模型？

- A. 大模型不支持事务
- B. 长事务让 VACUUM 清不掉旧版本，还长时间持有行锁
- C. PostgreSQL 会自动回滚超过 1 秒的事务

<details><summary>答案与解析</summary>

**正确答案：B**。事务开着，旧版本就可能还有人要看，表会膨胀；持有的行锁也会挡住其他写入。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. PostgreSQL 的 MVCC 怎么实现？</summary>

更新写新版本，旧版本标 xmax 保留；事务按快照沿版本链挑"创建者已提交、删除者未生效"的版本，读写不互斥，旧版本靠 VACUUM 回收。

</details>

<details><summary>2. RC 和 RR 在 PG 里的区别？</summary>

RC 每条语句一个快照，有不可重复读，并发改同一行会等待后基于新值继续；RR 整个事务一个快照，并发改同一行报序列化错误要重试。

</details>

<details><summary>3. 丢失更新怎么防？</summary>

原子 UPDATE（SET x = x - n WHERE x &gt;= n）优先，其次 SELECT FOR UPDATE 悲观锁或版本号乐观锁，或 RR / Serializable 加重试。

</details>

## 动手任务

运行今天的代码，然后：① 新增一个 `scenario("RC_LOST")`：T1 第一次读到 100 后直接写入 `100 - 50`（不重新读），打印最终余额，证明丢失更新（应该是 50 而不是 30）；② 给 `update()` 加一个 `expect_version` 参数实现乐观锁，版本不匹配时抛错；③ 在本机 PostgreSQL（没有就用 docker 起一个）开两个 psql 窗口，手动复现 RR 下的 `could not serialize access` 报错并截图。交付：改后的代码、两种场景的输出、截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 PostgreSQL 的 MVCC、隔离级别和锁（粘贴我的代码和笔记）。请你扮演数据库方向的面试官，从"MVCC 是怎么实现的"开始连环追问：版本链可见性、RC 和 RR 的区别、PG 和 MySQL 实现的差异、丢失更新怎么解决、SKIP LOCKED 和死锁。一次只问一个问题，我答完先指出不准确的地方再追问，不要直接给我标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 267 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day266](../Day266/README.md) ｜ [总目录](../INDEX.md) ｜ [Day268 →](../Day268/README.md)
