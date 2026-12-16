# Day 220 · 索引、EXPLAIN 与慢查询

> 第 32 周 · PostgreSQL 与 ORM ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-28（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会建联合索引，能读懂执行计划，说出索引失效的常见原因和慢查询排查步骤

**为什么值得学**：Step 表是 YokeAgent 增长最快的表，回放、分页都靠索引；"索引为什么没生效"是数据库面试必问题

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：python，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `uv --version`，没有就 `brew install uv`
- 第三方库由 `check` 按固定版本自动安装，不用手动 pip
- 在仓库根目录运行命令

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 220`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 220 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 220 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `ModuleNotFoundError` | 用 `uv run` 或课程的 `check` 运行；不要用系统 python3 |
| `IndentationError` | 统一 4 个空格，不要 Tab 和空格混用 |
| `SyntaxError: invalid character` | 检查中文引号、全角空格、全角冒号 |
| `AttributeError` | 先 `print(type(x))` 看对象类型，再核对库版本和 API |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 220 天：索引、EXPLAIN 与慢查询」，阶段目标：会建联合索引，能读懂执行计划，说出索引失效的常见原因和慢查询排查步骤。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 联合索引的最左前缀是什么意思？
2. 索引失效的常见原因？
3. 慢查询怎么排查？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 索引 | 按某些列排好序的"目录"，查找时不用翻全表 |
| B-Tree | 最常用的索引结构，适合等值、范围和排序查询 |
| 联合索引 | 多列一起建的索引，先按第一列排，第一列相同再按第二列排 |
| 最左前缀 | 联合索引只有从最左边的列开始用才有效 |
| 覆盖索引 | 要查的列都在索引里，不用回表读整行 |
| 执行计划 | 数据库打算怎么执行这条 SQL：全表扫描还是走索引、要不要额外排序 |

**先说结论**：索引就是一本书的目录。`(run_id, seq)` 联合索引相当于"先按章、再按节"排好的目录：查"第 42 章的所有节，按节排序"直接翻到位；只查"所有章的第 3 节"，目录帮不上忙。判断索引有没有用，不靠猜，看执行计划。

#### 今天输出的执行计划怎么读

| SQLite 输出 | 意思 | PG 里对应 |
| --- | --- | --- |
| SCAN steps | 全表扫描，2 万行都看一遍 | Seq Scan |
| USE TEMP B-TREE FOR ORDER BY | 查完再额外排一次序 | Sort |
| SEARCH ... USING INDEX | 走索引直接定位 | Index Scan |
| USING COVERING INDEX | 只读索引就够了，不回表 | Index Only Scan |

加了 `(run_id, seq)` 之后，① 的全表扫描和额外排序都消失了，因为索引里同一个 run_id 下的 seq 本来就是排好序的。

#### PG 的 EXPLAIN ANALYZE（示例）

```
EXPLAIN ANALYZE SELECT seq, action FROM steps WHERE run_id = 42 ORDER BY seq;

-- 加索引前（示例，数字随机器和数据量变化）
Sort  (cost=377.03..377.08 rows=20 width=12) (actual time=2.1..2.1 rows=20 loops=1)
  Sort Key: seq
  ->  Seq Scan on steps  (cost=0.00..376.60 rows=20 width=12) (actual time=0.02..2.0 rows=20 loops=1)
        Filter: (run_id = 42)
        Rows Removed by Filter: 19980
-- 加索引后
Index Scan using idx_steps_run_seq on steps  (cost=0.29..8.64 rows=20 width=12) (actual time=0.01..0.02 rows=20 loops=1)
  Index Cond: (run_id = 42)
```

- `EXPLAIN` 只给估算；`EXPLAIN ANALYZE` 会**真的执行**，给出实际耗时和行数。对 UPDATE / DELETE 用 ANALYZE 要包在 `BEGIN; ... ROLLBACK;` 里。
- 重点看三样：有没有 Seq Scan 扫大表、`Rows Removed by Filter` 是不是很大、估算 rows 和实际 rows 差得多不多（差很多就跑一次 `ANALYZE steps` 更新统计信息）。

#### 索引失效的常见原因

| 写法 | 为什么用不上 | 改法 |
| --- | --- | --- |
| WHERE seq = 3（索引是 run_id, seq） | 跳过了最左列 | 单独给 seq 建索引，或调整列顺序 |
| WHERE run_id + 0 = 42、WHERE lower(name) = 'x' | 对索引列做了运算，目录里没有运算后的值 | 把运算挪到等号右边，或建表达式索引 |
| WHERE name LIKE '%bot' | 前面是通配符，没法按目录顺序找 | 前缀匹配 'bot%'，或用全文检索 / pg_trgm |
| 列是 text，条件传了数字 | 隐式类型转换 | 参数类型和列类型一致 |
| WHERE status = 'succeeded'，九成都是这个值 | 区分度太低，优化器认为全表扫更快 | 不一定是坏事；可以用部分索引 WHERE status = 'failed' |

#### 慢查询怎么排查

1. 打开慢日志：`log_min_duration_statement = 200`（毫秒），或者装 `pg_stat_statements` 看总耗时排名。
2. 拿到 SQL，`EXPLAIN (ANALYZE, BUFFERS)` 看计划。
3. 对症处理：缺索引就加；深分页 `OFFSET 100000` 改成游标分页 `WHERE id < 上一页最后一个 id`；ORM 的 N+1 改成预加载（明天讲）。
4. 线上大表建索引用 `CREATE INDEX CONCURRENTLY`，不锁写入。

索引不是越多越好：每次写入都要更新所有索引，Step 表这种写多的表只建真正用得上的。

**面试这样答：**索引是按列排好序的 B-Tree，联合索引遵循最左前缀，先按第一列排、再按第二列排，所以 (run_id, seq) 能同时满足按 run_id 过滤和按 seq 排序。判断索引是否生效看 EXPLAIN，PG 里用 EXPLAIN ANALYZE 看实际行数和耗时。常见失效原因有：跳过最左列、对索引列做运算或函数、前导通配符 LIKE、隐式类型转换、区分度太低。排查慢查询我会先用 pg_stat_statements 找出最耗时的 SQL，再看执行计划，对症加索引、改游标分页或消除 N+1。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day38_index_explain.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 220        # 打开这一天
node study-days/day.js 220 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day38_index_explain.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `def plan()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
"""索引与 EXPLAIN：同一条查询，加索引前后执行计划的变化"""
import sqlite3
```

#### 第 2 段 · 原文件第 4～12 行

```python
conn = sqlite3.connect(":memory:")
conn.execute("""CREATE TABLE steps (
    id INTEGER PRIMARY KEY, run_id INTEGER NOT NULL, seq INTEGER NOT NULL,
    action TEXT NOT NULL)""")
# 造 1000 个 run，每个 20 步，共 2 万行
conn.executemany(
    "INSERT INTO steps (run_id, seq, action) VALUES (?, ?, ?)",
    [(r, s, "tool" if s % 2 else "llm") for r in range(1, 1001) for s in range(1, 21)],
)
```

#### 第 3 段 · 原文件第 15～17 行

```python
def plan(title: str, sql: str) -> None:
    rows = conn.execute("EXPLAIN QUERY PLAN " + sql).fetchall()
    print(f"{title}\n  " + "\n  ".join(r[3] for r in rows))
```

#### 第 4 段 · 原文件第 20～21 行

```python
REPLAY = "SELECT seq, action FROM steps WHERE run_id = 42 ORDER BY seq"
plan("① 回放某个 run（无索引）", REPLAY)
```

#### 第 5 段 · 原文件第 23～28 行

```python
conn.execute("CREATE INDEX idx_steps_run_seq ON steps (run_id, seq)")
plan("② 加联合索引 (run_id, seq) 后", REPLAY)
plan("③ 只查索引里有的列：覆盖索引", "SELECT seq FROM steps WHERE run_id = 42")
plan("④ 跳过最左列，只按 seq 查", "SELECT * FROM steps WHERE seq = 3")
plan("⑤ 对索引列做运算", "SELECT * FROM steps WHERE run_id + 0 = 42")
plan("⑥ 范围查询", "SELECT * FROM steps WHERE run_id BETWEEN 10 AND 12")
```

#### 第 6 段 · 原文件第 30～31 行

```python
print("回放结果前 3 步:", conn.execute(REPLAY).fetchall()[:3])
print("总行数:", conn.execute("SELECT count(*) FROM steps").fetchone()[0])
```

### 参考输出（你的程序最后应该打印出这些）

```text
① 回放某个 run（无索引）
  SCAN steps
  USE TEMP B-TREE FOR ORDER BY
② 加联合索引 (run_id, seq) 后
  SEARCH steps USING INDEX idx_steps_run_seq (run_id=?)
③ 只查索引里有的列：覆盖索引
  SEARCH steps USING COVERING INDEX idx_steps_run_seq (run_id=?)
④ 跳过最左列，只按 seq 查
  SCAN steps
⑤ 对索引列做运算
  SCAN steps
⑥ 范围查询
  SEARCH steps USING INDEX idx_steps_run_seq (run_id>? AND run_id<?)
回放结果前 3 步: [(1, 'tool'), (2, 'llm'), (3, 'tool')]
总行数: 20000
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
只有联合索引 (run_id, seq)
SELECT * FROM steps WHERE seq = 3
执行计划是？
```

- A. SEARCH ... USING INDEX
- B. SCAN steps（全表扫描）

<details><summary>答案与解析</summary>

**正确答案：B**。跳过了最左列 run_id，违反最左前缀。今天的输出 ④ 是 SCAN steps。

</details>

### 2. 先作答

WHERE run_id + 0 = 42 能用上 run_id 的索引吗？

- A. 能
- B. 不能

<details><summary>答案与解析</summary>

**正确答案：B**。对索引列做运算后，目录里没有运算结果，只能全表扫描。今天的输出 ⑤ 是 SCAN steps。

</details>

### 3. 看代码，猜输出

```python
SELECT seq FROM steps WHERE run_id = 42
为什么计划里出现 COVERING INDEX？
```

- A. 因为数据量小
- B. 要查的 seq 和条件 run_id 都在索引里，不用回表

<details><summary>答案与解析</summary>

**正确答案：B**。覆盖索引只读索引就能返回结果，PG 里叫 Index Only Scan。

</details>

### 4. 先作答

对一条 DELETE 语句直接执行 EXPLAIN ANALYZE 会怎样？

- A. 只显示计划，不删除
- B. 真的会删除数据

<details><summary>答案与解析</summary>

**正确答案：B**。EXPLAIN ANALYZE 会实际执行语句。要在 BEGIN; ... ROLLBACK; 里执行。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 联合索引的最左前缀是什么意思？</summary>

索引先按第一列排、再按第二列排，所以必须从最左列开始用；只用第二列时索引无效。

</details>

<details><summary>2. 索引失效的常见原因？</summary>

跳过最左列、对索引列做运算或函数、前导通配符 LIKE、隐式类型转换、区分度太低。

</details>

<details><summary>3. 慢查询怎么排查？</summary>

pg_stat_statements 或慢日志找 SQL，EXPLAIN ANALYZE 看计划，对症加索引、改游标分页、消除 N+1。

</details>

## 动手任务

在今天的脚本里加一个 `created_at` 列和两条查询：① "某个 run 最近 5 步"（ORDER BY seq DESC LIMIT 5）；② "某天所有失败的 step"。先看无索引的执行计划，再设计索引让两条都变成 SEARCH，写下你选择的列顺序和理由。交付：脚本 + 前后执行计划对比。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学数据库索引和执行计划。请你扮演面试官，给我 3 条有问题的 SQL 和表上已有的索引（Agent 平台的 steps 表），让我判断每条能不能走索引、为什么、怎么改。一次一条，等我回答后追问一个相关原理（比如 B-Tree 结构或回表），最后再点评，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 220 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day219](../Day219/README.md) ｜ [总目录](../INDEX.md) ｜ [Day221 →](../Day221/README.md)
