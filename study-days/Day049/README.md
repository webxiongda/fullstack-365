# Day 049 · 复盘日：MySQL 基础与索引（闭卷 + 模拟面试）

> 第 7 周 · MySQL 基础与索引 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-07（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 7 周「MySQL 基础与索引」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. 金额用什么类型？为什么？
2. utf8 和 utf8mb4 的区别？
3. DATETIME 和 TIMESTAMP 怎么选？
4. 为什么 WHERE age = NULL 查不到数据？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 7 周「MySQL 基础与索引」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. 建表、数据类型与约束
2. CRUD、聚合与分页
3. 多表 Join 与子查询
4. B+ 树索引与最左前缀
5. EXPLAIN 与慢 SQL 定位

#### 闭卷三问（先作答，再看回忆卡）

1. 金额用什么类型？为什么？
2. utf8 和 utf8mb4 的区别？
3. DATETIME 和 TIMESTAMP 怎么选？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「MyBatis 与事务」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「MySQL 基础与索引」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
CREATE TABLE t (name VARCHAR(4)) CHARSET utf8mb4;
INSERT INTO t VALUES ('张小明');
严格模式下结果？
```

- A. 报错，3 个汉字是 9 字节，超过 4
- B. 成功，VARCHAR(4) 是 4 个字符

<details><summary>答案与解析</summary>

**正确答案：B**。VARCHAR(n) 的 n 是字符数。3 个汉字是 3 个字符。

</details>

### 2. 看代码，猜输出

```python
WHERE city = '北京' OR city = '上海' AND age > 30
等价于？
```

- A. (city = '北京' OR city = '上海') AND age &gt; 30
- B. city = '北京' OR (city = '上海' AND age &gt; 30)

<details><summary>答案与解析</summary>

**正确答案：B**。AND 优先级高于 OR，北京的人不管多大都会被查出来。

</details>

### 3. 先作答

每页 10 条，第 5 页的 LIMIT 怎么写？

- A. LIMIT 5, 10
- B. LIMIT 40, 10
- C. LIMIT 50, 10

<details><summary>答案与解析</summary>

**正确答案：B**。offset = (5 - 1) × 10 = 40。

</details>

### 4. 看代码，猜输出

```python
user 有 3 行，orders 有 4 行，忘写 ON：
SELECT * FROM user, orders;
返回几行？
```

- A. 3
- B. 4
- C. 7
- D. 12

<details><summary>答案与解析</summary>

**正确答案：D**。没有连接条件就是笛卡尔积，3 × 4 = 12 行。

</details>

### 5. 看代码，猜输出

```python
phone 是 VARCHAR 并且有索引：
SELECT * FROM user WHERE phone = 13812345678;
```

- A. 走索引
- B. 索引失效
- C. 报错

<details><summary>答案与解析</summary>

**正确答案：B**。字符串列和数字比较，MySQL 会把每行的 phone 转成数字再比，相当于列上用了函数，索引失效。要写成 '13812345678'。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 金额用什么类型？为什么？</summary>

DECIMAL(M,D)，精确存储；FLOAT / DOUBLE 是二进制浮点，有精度误差。也可以用 BIGINT 存分。

</details>

<details><summary>2. utf8 和 utf8mb4 的区别？</summary>

MySQL 的 utf8 是 utf8mb3，最多 3 字节，存不了 emoji；utf8mb4 才是完整的 UTF-8。

</details>

<details><summary>3. DATETIME 和 TIMESTAMP 怎么选？</summary>

DATETIME 范围到 9999 年、不随时区变；TIMESTAMP 4 字节只到 2038 年，按会话时区转换。一般用 DATETIME。

</details>

<details><summary>4. 为什么 WHERE age = NULL 查不到数据？</summary>

SQL 是三值逻辑，和 NULL 比较结果是 UNKNOWN，WHERE 只保留 TRUE 的行，要用 IS NULL。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M7 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 7 周「MySQL 基础与索引」，范围是：建表、数据类型与约束；CRUD、聚合与分页；多表 Join 与子查询；B+ 树索引与最左前缀；EXPLAIN 与慢 SQL 定位。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day048](../Day048/README.md) ｜ [总目录](../INDEX.md) ｜ [Day050 →](../Day050/README.md)
