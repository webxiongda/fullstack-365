# Day 042 · 复盘日：PostgreSQL 与 ORM（闭卷 + 模拟面试）

> 第 6 周 · PostgreSQL 与 ORM ｜ 阶段 P1 · Python 后端基本盘
> 日期：2027-01-24（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 6 周 PostgreSQL 与 ORM：能讲清建表约束、JOIN 与窗口函数、索引失效、异步 ORM 和迁移事务

**为什么值得学**：数据库是后端面试的第二大块；这周的内容直接支撑 M6 项目讲述，复盘日用模拟面试检验能不能讲清楚

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 用一句话讲清 M6 的数据设计
2. 本周最容易错的 3 个点？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（约 2 小时）**，**先不要翻笔记**：

1. **10 分钟**：白纸闭卷写出 YokeAgent 的 runs、steps 两张表的 DDL（类型、约束、索引），再写一条"每个 Agent 最近一次运行"的 SQL。
2. **15 分钟**：做下面的周测，再到"复习"页过一遍本周卡片。
3. **15 分钟**：对照第 36～40 天和知识地图找漏。
4. **30 分钟**：到"面试"页选 **数据库与中间件**做一轮模拟面试，要求面试官围绕 M6 追问。
5. **10 分钟**：写周复盘，把错题记进错题本。

#### 本周知识地图

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 36 | 两层校验；timestamptz / identity / numeric / jsonb；JSONB 和普通列怎么选；-> 和 ->> | SQLite 忘开外键；把要筛选的字段塞进 JSONB |
| 37 | SQL 执行顺序；LEFT JOIN 防丢行；WHERE vs HAVING；row_number / rank / dense_rank | LEFT JOIN 后用 count(*)；在 WHERE 里用窗口函数结果 |
| 38 | B-Tree、联合索引最左前缀、覆盖索引；读执行计划；慢查询排查 | 对索引列做运算；EXPLAIN ANALYZE 直接跑 DELETE |
| 39 | select() + Session；工作单元；selectinload；raise_on_sql；Session 生命周期 | 异步里懒加载报 MissingGreenlet；漏装 sqlalchemy[asyncio]；跨协程共享 Session |
| 40 | alembic_version 和版本链；autogenerate 要人工检查；大表加列三步走；事务与保存点 | 改列名被生成 drop + add；事务里调用大模型 |
| 41 | JSONB variant；(run_id, seq) 唯一索引；分页；UNIQUE 兜底并发 | 只靠先查再插防重复；密码写进 compose 文件 |

#### M6 一分钟讲法（白纸写完对照）

```
数据层用 PostgreSQL + SQLAlchemy 2.0 异步 + Alembic。
Run 和 Step 一对多：Step 的输入输出因工具而异，用 JSONB 整块存；
按 (run_id, seq) 建唯一联合索引，回放时走索引顺序读，同时防止重复序号。
状态等要筛选的字段是普通列加 CHECK 约束。
repository 实现同一个 Protocol，内存版换 PG 版时 router 和 service 没改。
迁移都经过人工检查，本地验证 upgrade / downgrade 可来回。
```

#### 怎么判断自己真的掌握了

- 周测 6 题对 5 题以上，错题能说清原因。
- 能不看资料写出"每组取最新一条"的两种写法（窗口函数、DISTINCT ON）。
- 能讲出 3 种索引失效原因并各举一个 YokeAgent 里的例子。

#### 模拟面试建议

去"面试"页选 **数据库与中间件**。本周重点练"场景 → 方案 → 取舍"的答法：比如被问"Step 表很大回放变慢怎么办"，先说看执行计划，再说索引设计，最后说分区或归档的取舍。答不出的题记成"知识点：正确答案"，会自动变成复习卡。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 先作答

Run 的 status 和 Step 的工具输出，分别应该怎么存？

- A. 都放 JSONB
- B. status 普通列 + CHECK，工具输出 JSONB
- C. 都拆成普通列

<details><summary>答案与解析</summary>

**正确答案：B**。第 36 天：要筛选和约束的字段建普通列；结构不固定、整块读写的数据用 JSONB。

</details>

### 2. 先作答

agents LEFT JOIN runs 统计每个 Agent 的运行次数，应该用？

- A. count(*)
- B. count(r.id)

<details><summary>答案与解析</summary>

**正确答案：B**。第 37 天：没有 run 的 Agent 会补一行 NULL，count(*) 会数成 1。

</details>

### 3. 先作答

联合索引 (run_id, seq)，下面哪条查询能用上？

- A. WHERE seq = 3
- B. WHERE run_id = 42 ORDER BY seq
- C. WHERE run_id + 0 = 42

<details><summary>答案与解析</summary>

**正确答案：B**。第 38 天：最左前缀；对列做运算也会失效。

</details>

### 4. 先作答

异步 SQLAlchemy 里查列表后要用每个 run 的 steps，正确做法？

- A. 直接访问 run.steps
- B. select(Run).options(selectinload(Run.steps))

<details><summary>答案与解析</summary>

**正确答案：B**。第 39 天：异步不能懒加载，要显式预加载。

</details>

### 5. 先作答

改了模型里的列名，autogenerate 生成的迁移要怎么处理？

- A. 直接 upgrade
- B. 人工改成 alter_column 改名，否则会丢数据

<details><summary>答案与解析</summary>

**正确答案：B**。第 40 天：autogenerate 会把改名识别成删列 + 加列。

</details>

### 6. 先作答

事务里先写 run，再调用大模型（10 秒），再写 step。问题是？

- A. 没问题
- B. 事务长时间占着连接和锁，应先调模型再开短事务

<details><summary>答案与解析</summary>

**正确答案：B**。第 40 天：事务要短，慢的外部调用放在事务外面。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 用一句话讲清 M6 的数据设计</summary>

Run 与 Step 一对多，Step 输入输出用 JSONB，(run_id, seq) 唯一联合索引支撑回放和防重复，表结构由 Alembic 管理。

</details>

<details><summary>2. 本周最容易错的 3 个点？</summary>

LEFT JOIN 后用 count(*)、异步 ORM 懒加载报错、autogenerate 把改名生成删列加列。（写出你自己的版本）

</details>

## 动手任务

在 YokeAgent 仓库写 `docs/weekly/week06.md`：① 本周掌握了什么（附 runs / steps 的 DDL 和 ER 图）；② 周测和模拟面试错题及原因；③ M6 完成情况；④ 下周目标：JWT、RBAC 和 Redis。push 到 GitHub。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位武汉大厂的后端面试官，专门考察数据库。我是前端转 AI 全栈，刚用 PostgreSQL + SQLAlchemy 2.0 异步 + Alembic 给 Agent 平台做了数据层（runs / steps 表，steps 用 JSONB 存工具输入输出）。请对我做 20 分钟模拟面试：先让我 1 分钟讲数据设计，然后围绕约束与 JSONB、JOIN 和窗口函数、索引与执行计划、ORM 的 N+1 和异步懒加载、迁移和事务追问，每次只问一个问题，至少追问两层。结束后按"准确性、深度、表达"各打 10 分制分数，指出最弱的 3 个点，面试过程中不要给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day041](../Day041/README.md) ｜ [总目录](../INDEX.md) ｜ [Day043 →](../Day043/README.md)
