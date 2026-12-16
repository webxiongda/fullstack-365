# Day 051 · 动态 SQL 与 # / $ 注入风险

> 第 8 周 · MyBatis 与事务 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-09（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会写 MyBatis 的 Mapper 和动态 SQL，彻底分清 #{} 和 ${}，知道 SQL 注入怎么来的

**为什么值得学**：MyBatis 是国内大厂 Java 后端最常用的持久层框架；#{} 和 ${} 的区别几乎是必考题

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：java，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `java -version`，确认是 21.x（不是 8/11/17）
- 在仓库根目录运行命令，路径才对
- 这段代码只用 JDK 标准库，不用装依赖

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 51`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 51 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 51 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `错误: 找不到或无法加载主类` | 运行时写类名，不写 .class；public class 名必须和文件名一致 |
| `错误: 需要 class, interface 或 enum` | 检查大括号是否配对、行尾是否少了分号、引号是不是中文引号 |
| `NullPointerException` | 看堆栈第一行自己的文件，检查对象有没有 new / 是否为 null |
| `UnsupportedClassVersionError` | 编译和运行用的 JDK 版本不一致，统一用 JDK 21 |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 51 天：动态 SQL 与 # / $ 注入风险」，阶段目标：会写 MyBatis 的 Mapper 和动态 SQL，彻底分清 #{} 和 ${}，知道 SQL 注入怎么来的。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. #{} 和 ${} 的区别？
2. MyBatis 常用的动态 SQL 标签？
3. Mapper 接口没有实现类，为什么能调用？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| JDK 动态代理 | 运行时凭接口造出一个实现对象，类似 JS 的 Proxy |
| Mapper 代理 | MyBatis 用动态代理给 Mapper 接口生成的实现，调用时去找 SQL |
| BoundSql | MyBatis 拼好的最终 SQL 和参数列表 |
| map-underscore-to-camel-case | 配置开关：列名 user_name 自动对应字段 userName |

**结论**：MyBatis 让你自己写 SQL，再把结果自动映射成 Java 对象。参数一律用 `#{}`（预编译占位符），只有表名、排序字段这种不能用占位符的地方才用 `${}`，而且必须走白名单。

**三件套**：Mapper 接口 + XML（或注解）里的 SQL + 结果映射。Spring Boot 启动时为接口生成代理，你调 `userMapper.selectById(1)`，代理找到对应 SQL 去执行。前端类比：像写好的一组 API 函数，签名在接口里，实现由框架生成。

**接口和 XML 怎么对上**：生成代理用的是 **JDK 动态代理**（运行时凭接口造出实现对象）。调用方法时，代理拿"接口全名 + 方法名"去找 SQL，所以 XML 的 `namespace` 必须写接口全名（如 `com.bear.mapper.UserMapper`），`` 必须等于方法名。XML 一般放在 `src/main/resources/mapper/`，再配 `mybatis.mapper-locations: classpath:mapper/*.xml` 告诉 MyBatis 去哪扫描。

```
public interface UserMapper {
    User selectById(Long id);
    List<User> search(UserQuery q);
}
```

```
<select id="search" resultMap="userMap">
  SELECT id, user_name, age FROM user
  <where>
    <if test="name != null">AND user_name = #{name}</if>
    <if test="minAge != null">AND age >= #{minAge}</if>
    <if test="ids != null and ids.size() > 0">
      AND id IN
      <foreach collection="ids" item="id" open="(" separator="," close=")">#{id}</foreach>
    </if>
  </where>
</select>
<resultMap id="userMap" type="User">
  <id column="id" property="id"/>
  <result column="user_name" property="name"/>
</resultMap>
```

| 标签 | 作用 |
| --- | --- |
| `<if>` | 条件成立才拼这一段，相当于 JSX 里的 `cond && ...` |
| `<where>` | 有条件才加 WHERE，并去掉开头多余的 AND / OR |
| `<set>` | UPDATE 时用，去掉末尾多余的逗号 |
| `<foreach>` | 遍历集合生成 IN (?, ?, ?) 或批量插入 |
| resultMap | 列名和字段名不一致时手动映射；简单场景开 `map-underscore-to-camel-case`；也可以在 SQL 里给列起别名 `SELECT user_name AS name`，列名和字段名一致就能自动映射 |

**#{} 和 ${} 的区别**：

- `#{}`：生成 `?` 占位符，值通过 PreparedStatement 单独发给数据库，数据库只把它当数据，不会当 SQL 执行。
- `${}`：直接把字符串拼进 SQL 文本。用户输入 `x' OR '1'='1`，WHERE 条件就变成恒为真，整张表被查出来；更恶劣的能拼出 DROP、UNION 读别的表。
- 排序字段、动态表名不能用占位符，只能 `${}`，这时必须用白名单校验，不在名单里就用默认值。硬用 `#{sort}` 会生成 `ORDER BY ?`，传入 age 后等于 `ORDER BY 'age'`：按一个字符串常量排序，每行的排序值都一样，等于没排序，而且不报错。

**面试这样答：**#{} 会被替换成问号占位符，走 PreparedStatement 预编译，参数只当数据处理，能防 SQL 注入；${} 是字符串直接拼接，用户输入能改变 SQL 结构。所以参数一律用 #{}，只有 ORDER BY 字段、表名这类没法用占位符的地方用 ${}，并且用白名单校验。动态 SQL 我常用 where、if、foreach，where 标签会自动处理多余的 AND。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `DynamicSql.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 51        # 打开这一天
node study-days/day.js 51 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java DynamicSql.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～5 行

```java
public class DynamicSql {
    // 查询条件：null 表示前端没传，对应 MyBatis 的 <if test="name != null">
    record UserQuery(String name, Integer minAge, List<Long> ids) {}
```

#### 第 3 段 · 原文件第 7～8 行

```java
    // 拼好的 SQL + 按顺序排好的参数，相当于 MyBatis 的 BoundSql
    record BoundSql(String sql, List<Object> params) {}
```

#### 第 4 段 · 原文件第 10～24 行

```java
    // ✅ 模拟 #{}：值不进 SQL 文本，只放占位符 ?，交给 PreparedStatement 绑定
    static BoundSql build(UserQuery q) {
        StringBuilder sql = new StringBuilder("SELECT id, name, age FROM user");
        List<String> where = new ArrayList<>();
        List<Object> params = new ArrayList<>();
        if (q.name() != null) { where.add("name = ?"); params.add(q.name()); }
        if (q.minAge() != null) { where.add("age >= ?"); params.add(q.minAge()); }
        if (q.ids() != null && !q.ids().isEmpty()) {              // <foreach> 生成 IN (?, ?, ?)
            where.add("id IN (" + String.join(", ", Collections.nCopies(q.ids().size(), "?")) + ")");
            params.addAll(q.ids());
        }
        // <where> 标签的作用：有条件才加 WHERE，并自动去掉多余的 AND
        if (!where.isEmpty()) sql.append(" WHERE ").append(String.join(" AND ", where));
        return new BoundSql(sql.toString(), params);
    }
```

#### 第 5 段 · 原文件第 26～29 行

```java
    // ❌ 模拟 ${}：直接把用户输入拼进 SQL 文本
    static String concat(String name) {
        return "SELECT id, name, age FROM user WHERE name = '" + name + "'";
    }
```

#### 第 6 段 · 原文件第 31～34 行

```java
    public static void main(String[] args) {
        System.out.println(build(new UserQuery(null, null, null)));
        System.out.println(build(new UserQuery("bear", 18, null)));
        System.out.println(build(new UserQuery(null, 20, List.of(1L, 2L, 3L))));
```

#### 第 7 段 · 原文件第 36～39 行

```java
        String evil = "x' OR '1'='1";                              // 攻击者在搜索框输入的内容
        System.out.println("拼接：" + concat(evil));                // 条件恒为真，整表被查出
        BoundSql safe = build(new UserQuery(evil, null, null));
        System.out.println("参数化：" + safe.sql() + "  参数=" + safe.params());
```

#### 第 8 段 · 原文件第 41～48 行

```java
        // 排序字段只能用 ${}，必须用白名单兜底
        Set<String> allowed = Set.of("id", "age", "created_at");
        for (String sort : List.of("age", "age; DROP TABLE user")) {
            String col = allowed.contains(sort) ? sort : "id";
            System.out.println("ORDER BY " + col);
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
BoundSql[sql=SELECT id, name, age FROM user, params=[]]
BoundSql[sql=SELECT id, name, age FROM user WHERE name = ? AND age >= ?, params=[bear, 18]]
BoundSql[sql=SELECT id, name, age FROM user WHERE age >= ? AND id IN (?, ?, ?), params=[20, 1, 2, 3]]
拼接：SELECT id, name, age FROM user WHERE name = 'x' OR '1'='1'
参数化：SELECT id, name, age FROM user WHERE name = ?  参数=[x' OR '1'='1]
ORDER BY age
ORDER BY id
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
<select id="find">
  SELECT * FROM user WHERE name = ${name}
</select>
// name 传入 "1 OR 1=1"
```

- A. 只查出名字是 "1 OR 1=1" 的人
- B. 查出整张表
- C. 编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。${} 直接拼接，SQL 变成 WHERE name = 1 OR 1=1，条件恒为真。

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

### 3. 先作答

按前端传来的字段排序 ORDER BY ?，用 #{sort} 会怎样？

- A. 正常按该字段排序
- B. 变成按一个字符串常量排序，排序失效
- C. 报 SQL 注入错误

<details><summary>答案与解析</summary>

**正确答案：B**。占位符只能代表值，ORDER BY 'age' 是按常量排序。排序字段要用 ${} + 白名单。

</details>

### 4. 先作答

数据库列 user_name，Java 字段 name，查出来 name 是 null，怎么修？

- A. 把 #{} 换成 ${}
- B. 用 resultMap 或给列起别名 AS name
- C. 加 @Transactional

<details><summary>答案与解析</summary>

**正确答案：B**。列名和属性名对不上就映射不上，用 resultMap 或别名解决。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. #{} 和 ${} 的区别？</summary>

#{} 是预编译占位符，参数只当数据，防注入；${} 是字符串拼接，用于表名 / 排序字段，必须白名单校验。

</details>

<details><summary>2. MyBatis 常用的动态 SQL 标签？</summary>

if、where（去多余 AND）、set（去多余逗号）、foreach（IN 和批量插入）、choose/when/otherwise。

</details>

<details><summary>3. Mapper 接口没有实现类，为什么能调用？</summary>

MyBatis 启动时用 JDK 动态代理为接口生成实现，按"接口全名 + 方法名"找到对应 SQL 执行。

</details>

## 动手任务

给 `DynamicSql.java` 增加一个 `buildUpdate(long id, String name, Integer age)`：模拟 `` 标签，只更新非 null 字段，生成 `UPDATE user SET name = ?, age = ? WHERE id = ?`，字段全为 null 时抛异常。打印 3 种情况的 SQL 和参数。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 MyBatis 的 #{} 和 ${}。请你给我 3 段 MyBatis XML，让我判断每段有没有 SQL 注入风险、为什么、怎么改。一段一段给，我答完你再点评，不要先公布答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 51 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day050](../Day050/README.md) ｜ [总目录](../INDEX.md) ｜ [Day052 →](../Day052/README.md)
