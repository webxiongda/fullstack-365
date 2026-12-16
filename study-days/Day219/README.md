# Day 219 · SQL：Join、聚合与窗口函数

> 第 32 周 · PostgreSQL 与 ORM ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-27（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会写 JOIN、GROUP BY + HAVING，能用窗口函数做"每组取最新一条"和累计统计

**为什么值得学**：Agent 平台的用量看板、成功率统计、"每个 Agent 最近一次运行"全靠这几种 SQL；窗口函数是社招 SQL 面试题的高频考点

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
- `node study-days/day.js 219`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 219 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 219 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 219 天：SQL：Join、聚合与窗口函数」，阶段目标：会写 JOIN、GROUP BY + HAVING，能用窗口函数做"每组取最新一条"和累计统计。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. GROUP BY 和窗口函数的区别？
2. 怎么取每个 Agent 最近一次运行？
3. WHERE 和 HAVING 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| JOIN | 把两张表按条件拼成一张，像按 id 把两个数组合并 |
| LEFT JOIN | 左表全保留，右表没匹配上的填 NULL |
| GROUP BY | 按某列分组，再对每组做 count / sum / avg，相当于 lodash 的 groupBy + reduce |
| HAVING | 对分组后的结果再过滤 |
| 窗口函数 | 在不合并行的前提下，给每一行算一个"组内排名 / 累计值" |
| PARTITION BY | 窗口函数里的分组，相当于"每组各算各的" |

**先说结论**：GROUP BY 会把多行**压成一行**；窗口函数**保留每一行**，只是多算一列。要"每组一个汇总数"用 GROUP BY，要"每组里排第几、累计多少"用窗口函数。

#### SQL 的执行顺序（和书写顺序不同）

| 顺序 | 子句 | JS 类比 |
| --- | --- | --- |
| 1 | FROM / JOIN | 拿到数组，按 id 合并 |
| 2 | WHERE | .filter()：分组前过滤行 |
| 3 | GROUP BY | groupBy() |
| 4 | HAVING | 对每组结果 .filter() |
| 5 | SELECT（含窗口函数） | .map() |
| 6 | ORDER BY / LIMIT | .sort().slice() |

所以 WHERE 里不能用聚合函数（还没分组），也不能用 SELECT 里起的别名（还没算出来）。PG 的 HAVING 同样不认 SELECT 别名，要把表达式再写一遍；SQLite 和 MySQL 放宽了这条，别被它们带偏。

#### JOIN 的两个坑

- **INNER JOIN 会丢行**：没有任何 run 的 reviewer 直接消失。做"每个 Agent 的统计"时要用 LEFT JOIN，否则看板上少一个 Agent 都没人发现。
- **LEFT JOIN 后 count(*) 不等于 0**：reviewer 没有 run，但 LEFT JOIN 给它补了一行 NULL，`count(*)` 数行数得 1；`count(r.id)` 只数非 NULL 的值，得 0。`sum` 全是 NULL 时结果也是 NULL，要用 `coalesce(sum(...), 0)`。

#### 窗口函数四件套

| 函数 | 作用 | 并列时（5000, 5000, 1200） |
| --- | --- | --- |
| row_number() | 组内编号 1, 2, 3 | 1, 2, 3（并列也强行分先后） |
| rank() | 排名，并列后跳号 | 1, 1, 3 |
| dense_rank() | 排名，并列后不跳号 | 1, 1, 2 |
| sum() OVER (ORDER BY ...) | 累计值 | 逐行累加 |

**"每组取最新一条"**的标准写法：子查询里 `row_number() OVER (PARTITION BY agent_id ORDER BY id DESC)`，外层取 `rn = 1`。窗口函数不能直接写在 WHERE 里（执行顺序在 SELECT），所以必须套一层。

#### PG 的两个好用写法

```
-- FILTER：一条 SQL 同时算总数和失败数
SELECT agent_id, count(*) AS total,
       count(*) FILTER (WHERE status = 'failed') AS failed
FROM runs GROUP BY agent_id;

-- DISTINCT ON：PG 独有的"每组取第一条"
SELECT DISTINCT ON (agent_id) agent_id, id, status
FROM runs ORDER BY agent_id, id DESC;

-- LAG：和上一行比较，算两次运行之间的 token 变化
SELECT id, tokens, tokens - lag(tokens) OVER (ORDER BY id) AS diff FROM runs;
```

今天的代码用 SQLite 演示，窗口函数语法和 PG 一致。注意成功率我用的是 `avg(CASE WHEN ... THEN 1.0 ELSE 0 END)`，这种写法在 PG、MySQL、SQLite 都能跑。

#### 在 YokeAgent 里

第 19 周的用量统计、第 37 周的 token 成本看板，都是"按租户 / Agent / 天 GROUP BY"加"窗口函数算环比"。

**面试这样答：**SQL 的执行顺序是 FROM/JOIN、WHERE、GROUP BY、HAVING、SELECT、ORDER BY、LIMIT，所以 WHERE 不能用聚合，过滤分组结果要用 HAVING。统计每个实体时用 LEFT JOIN 防止丢行，并且用 count(列) 而不是 count(*)。窗口函数不合并行，用 PARTITION BY 分组、ORDER BY 排序，每组取最新一条就是 row_number 等于 1；rank 并列跳号，dense_rank 不跳号。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day37_join_window.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 219        # 打开这一天
node study-days/day.js 219 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day37_join_window.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 18 | `def show()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
"""Join、聚合与窗口函数：统计每个 Agent 的运行情况"""
import sqlite3
```

#### 第 2 段 · 原文件第 4～15 行

```python
conn = sqlite3.connect(":memory:")
conn.executescript("""
CREATE TABLE agents (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE runs (
    id INTEGER PRIMARY KEY, agent_id INTEGER NOT NULL,
    status TEXT NOT NULL, tokens INTEGER NOT NULL
);
INSERT INTO agents VALUES (1, 'planner'), (2, 'coder'), (3, 'reviewer');
INSERT INTO runs VALUES
    (1, 1, 'succeeded', 1200), (2, 1, 'failed', 300), (3, 2, 'succeeded', 5000),
    (4, 1, 'succeeded', 800), (5, 2, 'succeeded', 5000), (6, 2, 'succeeded', 100);
""")
```

#### 第 3 段 · 原文件第 18～21 行

```python
def show(title: str, sql: str) -> None:
    print(f"-- {title}")
    for row in conn.execute(sql):
        print("  ", row)
```

#### 第 4 段 · 原文件第 24～26 行

```python
show("INNER JOIN：没有 run 的 reviewer 消失了", """
SELECT a.name, count(*) FROM agents a JOIN runs r ON r.agent_id = a.id
GROUP BY a.id ORDER BY a.id""")
```

#### 第 5 段 · 原文件第 28～31 行

```python
show("LEFT JOIN：count(*) 和 count(r.id) 的区别", """
SELECT a.name, count(*) AS all_rows, count(r.id) AS runs, coalesce(sum(r.tokens), 0) AS tokens
FROM agents a LEFT JOIN runs r ON r.agent_id = a.id
GROUP BY a.id ORDER BY a.id""")
```

#### 第 6 段 · 原文件第 33～36 行

```python
show("HAVING：成功率低于 70% 的 Agent", """
SELECT a.name, round(avg(CASE WHEN r.status = 'succeeded' THEN 1.0 ELSE 0 END), 2)
FROM agents a JOIN runs r ON r.agent_id = a.id
GROUP BY a.id HAVING avg(CASE WHEN r.status = 'succeeded' THEN 1.0 ELSE 0 END) < 0.7""")
```

#### 第 7 段 · 原文件第 38～43 行

```python
show("ROW_NUMBER：每个 Agent 最近一次 run", """
SELECT name, run_id, status FROM (
    SELECT a.name, r.id AS run_id, r.status,
           row_number() OVER (PARTITION BY r.agent_id ORDER BY r.id DESC) AS rn
    FROM runs r JOIN agents a ON a.id = r.agent_id
) WHERE rn = 1 ORDER BY run_id""")
```

#### 第 8 段 · 原文件第 45～50 行

```python
show("RANK / DENSE_RANK / 累计 token", """
SELECT id, tokens,
       rank()       OVER (ORDER BY tokens DESC) AS rnk,
       dense_rank() OVER (ORDER BY tokens DESC) AS dense,
       sum(tokens)  OVER (ORDER BY id) AS running_total
FROM runs ORDER BY id""")
```

### 参考输出（你的程序最后应该打印出这些）

```text
-- INNER JOIN：没有 run 的 reviewer 消失了
   ('planner', 3)
   ('coder', 3)
-- LEFT JOIN：count(*) 和 count(r.id) 的区别
   ('planner', 3, 3, 2300)
   ('coder', 3, 3, 10100)
   ('reviewer', 1, 0, 0)
-- HAVING：成功率低于 70% 的 Agent
   ('planner', 0.67)
-- ROW_NUMBER：每个 Agent 最近一次 run
   ('planner', 4, 'succeeded')
   ('coder', 6, 'succeeded')
-- RANK / DENSE_RANK / 累计 token
   (1, 1200, 3, 2, 1200)
   (2, 300, 5, 4, 1500)
   (3, 5000, 1, 1, 6500)
   (4, 800, 4, 3, 7300)
   (5, 5000, 1, 1, 12300)
   (6, 100, 6, 5, 12400)
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
agents LEFT JOIN runs，reviewer 没有任何 run。
reviewer 那一组的 count(*) 和 count(r.id) 分别是？
```

- A. 0 和 0
- B. 1 和 0
- C. 1 和 1

<details><summary>答案与解析</summary>

**正确答案：B**。LEFT JOIN 补了一行 NULL：count(*) 数行得 1，count(r.id) 跳过 NULL 得 0。今天的输出是 ('reviewer', 1, 0, 0)。

</details>

### 2. 看代码，猜输出

```python
tokens 依次为 1200, 300, 5000, 800, 5000, 100
rank() OVER (ORDER BY tokens DESC) 里 1200 排第几？
```

- A. 2
- B. 3

<details><summary>答案与解析</summary>

**正确答案：B**。两个 5000 并列第 1，rank 跳号，1200 是第 3；dense_rank 不跳号，是第 2。

</details>

### 3. 先作答

想筛出"成功率低于 70% 的 Agent"，条件写在哪？

- A. WHERE
- B. HAVING

<details><summary>答案与解析</summary>

**正确答案：B**。成功率是分组后的聚合结果，只能在 HAVING 里过滤。

</details>

### 4. 看代码，猜输出

```python
SELECT ..., row_number() OVER (...) AS rn FROM runs WHERE rn = 1
这样写能取每组第一条吗？
```

- A. 能
- B. 不能，WHERE 执行时 rn 还没算出来

<details><summary>答案与解析</summary>

**正确答案：B**。窗口函数在 SELECT 阶段计算，晚于 WHERE，要套一层子查询再过滤 rn = 1。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. GROUP BY 和窗口函数的区别？</summary>

GROUP BY 把一组压成一行；窗口函数保留每一行，只是多算一列组内排名或累计值。

</details>

<details><summary>2. 怎么取每个 Agent 最近一次运行？</summary>

子查询里 row_number() OVER (PARTITION BY agent_id ORDER BY id DESC)，外层取 rn = 1；PG 也可以用 DISTINCT ON。

</details>

<details><summary>3. WHERE 和 HAVING 的区别？</summary>

WHERE 在分组前过滤行，不能用聚合函数；HAVING 在分组后过滤组。

</details>

## 动手任务

在今天的数据上再写 3 条 SQL 并贴出结果：① 每个 Agent 的总 token、失败次数（用 CASE WHEN 或 PG 的 FILTER）；② 每个 Agent token 最多的那次 run（用窗口函数）；③ 按 id 顺序，每次 run 比上一次多用了多少 token（用 lag）。交付：一个 `sql/day37.sql` 和运行结果。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在练 SQL 的 JOIN、聚合和窗口函数。请你给我出 3 道 Agent 平台场景的 SQL 题（表结构：agents、runs(agent_id, status, tokens, created_at)），难度递增，最后一道要用到窗口函数。一次给一道，我写完 SQL 你再点评：结果对不对、有没有丢行、写法在 PostgreSQL 里能不能跑，只给提示不直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 219 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day218](../Day218/README.md) ｜ [总目录](../INDEX.md) ｜ [Day220 →](../Day220/README.md)
