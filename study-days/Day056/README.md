# Day 056 · 复盘日：MyBatis 与事务（闭卷 + 模拟面试）

> 第 8 周 · MyBatis 与事务 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-14（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 8 周「MyBatis 与事务」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. 为什么要用连接池？
2. HikariCP 最重要的几个参数？
3. 连接池打满了怎么排查？
4. #{} 和 ${} 的区别？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 8 周「MyBatis 与事务」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. JDBC、连接池与 MyBatis 映射
2. 动态 SQL 与 # / $ 注入风险
3. MyBatis-Plus CRUD 与分页插件
4. 分页插件、逻辑删除与深分页
5. @Transactional 与事务失效场景

#### 闭卷三问（先作答，再看回忆卡）

1. 为什么要用连接池？
2. HikariCP 最重要的几个参数？
3. 连接池打满了怎么排查？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「鉴权、安全与 Redis」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「MyBatis 与事务」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
Connection conn = dataSource.getConnection();
// ... 查询 ...
conn.close();
// 用的是 HikariCP，close 之后物理连接怎样了？
```

- A. 被真正断开
- B. 还回连接池，等下一个请求复用

<details><summary>答案与解析</summary>

**正确答案：B**。池给你的是代理连接，close 被改写成"归还"。

</details>

### 2. 看代码，猜输出

```python
<where>
  <if test="name != null">AND name = #{name}</if>
  <if test="age != null">AND age = #{age}</if>
</where>
// name、age 都是 null，生成的 SQL？
```

- A. SELECT ... WHERE
- B. SELECT ...（没有 WHERE）
- C. SELECT ... WHERE AND

<details><summary>答案与解析</summary>

**正确答案：B**。&lt;where&gt; 在里面没有内容时不输出 WHERE。

</details>

### 3. 看代码，猜输出

```python
user.setCity(null);
userMapper.updateById(user);
// 数据库里 city 会变成 NULL 吗？
```

- A. 会
- B. 不会，默认策略忽略 null 字段

<details><summary>答案与解析</summary>

**正确答案：B**。默认字段策略是 NOT_NULL，null 字段不参与 UPDATE。要用 UpdateWrapper.set 显式置空。

</details>

### 4. 先作答

App 信息流"加载更多"，翻到很深之后接口越来越慢，最合适的优化？

- A. 加大连接池
- B. 改成 WHERE id &lt; 上一页最后 id 的游标分页
- C. 把 size 改成 1000

<details><summary>答案与解析</summary>

**正确答案：B**。游标分页每次都能从索引直接定位，不用扫描丢弃前面的行。

</details>

### 5. 看代码，猜输出

```python
@Service class A {
  public void outer() { this.inner(); }
  @Transactional public void inner() { insert(); throw new RuntimeException(); }
}
// 外部调用 a.outer()，insert 的数据会回滚吗？
```

- A. 会回滚
- B. 不会，自调用没经过代理

<details><summary>答案与解析</summary>

**正确答案：B**。this.inner() 直接调原始对象，TransactionInterceptor 没机会介入。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么要用连接池？</summary>

建连接要 TCP 握手、认证、初始化会话，成本远高于一次查询；连接池复用连接并限制总数，保护数据库。

</details>

<details><summary>2. HikariCP 最重要的几个参数？</summary>

maximum-pool-size（上限，默认 10）、connection-timeout（借不到等多久）、max-lifetime（要小于 wait_timeout）、leak-detection-threshold（查泄漏）。

</details>

<details><summary>3. 连接池打满了怎么排查？</summary>

看是否有慢 SQL 或长事务占着连接、是否有连接泄漏（开泄漏检测），而不是先调大池子。

</details>

<details><summary>4. #{} 和 ${} 的区别？</summary>

#{} 是预编译占位符，参数只当数据，防注入；${} 是字符串拼接，用于表名 / 排序字段，必须白名单校验。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M8 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 8 周「MyBatis 与事务」，范围是：JDBC、连接池与 MyBatis 映射；动态 SQL 与 # / $ 注入风险；MyBatis-Plus CRUD 与分页插件；分页插件、逻辑删除与深分页；@Transactional 与事务失效场景。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day055](../Day055/README.md) ｜ [总目录](../INDEX.md) ｜ [Day057 →](../Day057/README.md)
