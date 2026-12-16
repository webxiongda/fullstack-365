# Day 224 · 复盘日：PostgreSQL 与 ORM（闭卷 + 模拟面试）

> 第 32 周 · PostgreSQL 与 ORM ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-01（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 32 周「PostgreSQL 与 ORM」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. 已经有 Pydantic 校验了，为什么还要数据库约束？
2. JSON 和 JSONB 的区别？
3. 什么数据适合放 JSONB？
4. GROUP BY 和窗口函数的区别？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 32 周「PostgreSQL 与 ORM」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. PostgreSQL：建表、约束与 JSONB
2. SQL：Join、聚合与窗口函数
3. 索引、EXPLAIN 与慢查询
4. SQLAlchemy 2.0 异步 ORM
5. Alembic 迁移与事务

#### 闭卷三问（先作答，再看回忆卡）

1. 已经有 Pydantic 校验了，为什么还要数据库约束？
2. JSON 和 JSONB 的区别？
3. 什么数据适合放 JSONB？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「鉴权与 Redis」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「PostgreSQL 与 ORM」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
SQLite 里建了 REFERENCES agents(id) 的外键，
没有执行 PRAGMA foreign_keys = ON，
插入 agent_id = 999（不存在）会怎样？
```

- A. 报 FOREIGN KEY constraint failed
- B. 插入成功

<details><summary>答案与解析</summary>

**正确答案：B**。SQLite 默认不检查外键，我实际运行插入成功、count 为 1。PostgreSQL 默认检查，会直接报错。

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

一个 AsyncSession 能不能在 asyncio.gather 的多个协程里同时用？

- A. 可以，它是线程安全的
- B. 不可以，每个并发任务用自己的 Session

<details><summary>答案与解析</summary>

**正确答案：B**。Session 不是并发安全的，同时用会出现状态错乱，要每个任务各开一个。

</details>

### 5. 看代码，猜输出

```python
with engine.begin() as conn:
    插入 planner
    插入 name=None（违反 NOT NULL）
之后表里有几行？
```

- A. 1 行
- B. 0 行

<details><summary>答案与解析</summary>

**正确答案：B**。同一个事务里第二条失败，整个事务回滚，planner 也没了。今天的输出"回滚后行数: 0"。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 已经有 Pydantic 校验了，为什么还要数据库约束？</summary>

后台任务、脚本、并发写入会绕过接口；约束是最后一道防线，比如 UNIQUE 能防止并发下重复创建。

</details>

<details><summary>2. JSON 和 JSONB 的区别？</summary>

json 存原文本，jsonb 存解析后的二进制，查询更快、能建 GIN 索引，不保留键顺序。几乎都用 jsonb。

</details>

<details><summary>3. 什么数据适合放 JSONB？</summary>

结构不固定、主要整块读写的数据，如 Agent 每一步的工具输入输出；要筛选和关联的字段建普通列。

</details>

<details><summary>4. GROUP BY 和窗口函数的区别？</summary>

GROUP BY 把一组压成一行；窗口函数保留每一行，只是多算一列组内排名或累计值。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M32 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 32 周「PostgreSQL 与 ORM」，范围是：PostgreSQL：建表、约束与 JSONB；SQL：Join、聚合与窗口函数；索引、EXPLAIN 与慢查询；SQLAlchemy 2.0 异步 ORM；Alembic 迁移与事务。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day223](../Day223/README.md) ｜ [总目录](../INDEX.md) ｜ [Day225 →](../Day225/README.md)
