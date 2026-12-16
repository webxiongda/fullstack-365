# Day 052 · MyBatis-Plus CRUD 与分页插件

> 第 8 周 · MyBatis 与事务 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-10（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 MyBatis-Plus 的 BaseMapper 完成单表 CRUD，用条件构造器写动态查询

**为什么值得学**：大厂和外包项目里单表增删改查基本都用 MyBatis-Plus；面试会问它和 MyBatis 的关系、Wrapper 的坑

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
- `node study-days/day.js 52`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 52 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 52 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 52 天：MyBatis-Plus CRUD 与分页插件」，阶段目标：会用 MyBatis-Plus 的 BaseMapper 完成单表 CRUD，用条件构造器写动态查询。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. MyBatis-Plus 和 MyBatis 的关系？
2. 为什么推荐 LambdaQueryWrapper？
3. Wrapper 使用中最危险的坑？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 方法引用 | User::getName 把方法当值传，类似 JS 传 u => u.name |
| 泛型 BaseMapper`<T>` | T 是实体类型，写 BaseMapper`<User>` 就得到操作 User 的全套方法 |
| 雪花算法 | 见第 32 天：时间戳 + 机器号 + 序号生成的 64 位 ID |
| IService / ServiceImpl | MP 提供的通用 Service 接口和默认实现，继承即用 |
| saveBatch | 批量插入，一次提交多条，比循环 insert 快 |

**结论**：MyBatis-Plus（MP）是 MyBatis 的增强包，**单表 CRUD 不用写 SQL**，继承 `BaseMapper` 就有 insert、selectById、updateById、deleteById、selectList 等方法；复杂条件用 Wrapper 链式拼；多表 Join 和复杂报表还是回到 XML 手写。

```
@TableName("user")
public class User {
    @TableId(type = IdType.ASSIGN_ID)   // 雪花算法生成 id
    private Long id;
    private String name;                // 默认驼峰转下划线
    private Integer age;
    private String city;
}

public interface UserMapper extends BaseMapper<User> {}

// 推荐 Lambda 写法：字段名写错编译期就能发现
List<User> list = userMapper.selectList(
    new LambdaQueryWrapper<User>()
        .eq(city != null, User::getCity, city)        // 第一个参数是条件开关
        .like(StringUtils.hasText(kw), User::getName, kw)
        .ge(User::getAge, 20)
        .orderByDesc(User::getAge));
// SELECT ... FROM user WHERE city = ? AND age >= ? ORDER BY age DESC
```

| 方法 | SQL |
| --- | --- |
| eq / ne | = / <> |
| gt / ge / lt / le | > / >= / < / <= |
| like / likeRight | LIKE '%x%' / LIKE 'x%'（后者能走索引） |
| in / between | IN (...) / BETWEEN a AND b |
| orderByDesc / select | ORDER BY ... DESC / 只查部分列 |
| or / and(嵌套) | OR / 括号分组 |

- **QueryWrapper vs LambdaQueryWrapper**：前者写字符串列名，拼错只能运行时发现；后者用方法引用 `User::getName`，重构安全，优先用。
- **条件开关**：`eq(boolean condition, ...)` 为 false 时整条忽略，代替一堆 if，相当于 XML 里的 ``。
- **坑 1：空条件 = 全表**。所有条件都没生效时，`update(entity, wrapper)`、`delete(wrapper)` 会作用于全表。可以开 MP 的防全表更新删除插件 BlockAttackInnerInterceptor。
- **坑 2：updateById 默认忽略 null 字段**。想把某个字段改成 null，要用 `LambdaUpdateWrapper.set(User::getCity, null)`。
- **坑 3：or 的优先级**。`.eq(a).or().eq(b).eq(c)` 生成 `a OR b AND c`，需要分组时用 `.and(w -> w.eq(a).or().eq(b))`。
- Service 层可以继承 `IService / ServiceImpl`，多了 saveBatch、lambdaQuery() 等便捷方法。

**面试这样答：**MyBatis-Plus 在 MyBatis 上做增强，不改原有功能。单表 CRUD 继承 BaseMapper 直接用，动态条件用 LambdaQueryWrapper，靠方法引用拿列名，写错编译期就报错；每个条件方法都有 boolean 开关，代替 XML 里的 if。复杂多表查询我仍然写 XML。用的时候注意三点：空条件会变成全表操作，所以开防全表插件；updateById 忽略 null；or 要用 and 嵌套分组。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MiniWrapper.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 52        # 打开这一天
node study-days/day.js 52 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MiniWrapper.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.function.*;
```

#### 第 2 段 · 原文件第 4～5 行

```java
public class MiniWrapper {
    record User(long id, String name, int age, String city) {}
```

#### 第 3 段 · 原文件第 7～13 行

```java
    // 模拟 MyBatis-Plus 的 QueryWrapper：链式调用，同时生成 SQL 片段和内存过滤条件
    static class Query {
        final List<String> sql = new ArrayList<>();
        final List<Object> params = new ArrayList<>();
        Predicate<User> filter = u -> true;
        Comparator<User> order = null;
        String orderSql = "";
```

#### 第 4 段 · 原文件第 15～30 行

```java
        // condition 为 false 时整条忽略，对应 MP 的 eq(boolean condition, column, val)
        Query eq(boolean condition, String col, Function<User, Object> getter, Object val) {
            if (!condition) return this;
            sql.add(col + " = ?"); params.add(val);
            filter = filter.and(u -> Objects.equals(getter.apply(u), val));
            return this;
        }
        Query ge(String col, ToIntFunction<User> getter, int val) {
            sql.add(col + " >= ?"); params.add(val);
            filter = filter.and(u -> getter.applyAsInt(u) >= val);
            return this;
        }
        Query like(boolean condition, String col, Function<User, String> getter, String val) {
            if (!condition) return this;
            sql.add(col + " LIKE ?"); params.add("%" + val + "%");   // MP 会自动帮你加 %
            filter = filter.and(u -> getter.apply(u).contains(val));
```

#### 第 5 段 · 原文件第 31～46 行

```java
            return this;
        }
        Query orderByDesc(String col, ToIntFunction<User> getter) {
            orderSql = " ORDER BY " + col + " DESC";
            order = Comparator.comparingInt(getter).reversed();
            return this;
        }
        String toSql() {
            String where = sql.isEmpty() ? "" : " WHERE " + String.join(" AND ", sql);
            return "SELECT * FROM user" + where + orderSql + "  " + params;
        }
        List<User> run(List<User> table) {                         // 模拟 userMapper.selectList(wrapper)
            var s = table.stream().filter(filter);
            return (order == null ? s : s.sorted(order)).toList();
        }
    }
```

#### 第 6 段 · 原文件第 48～51 行

```java
    public static void main(String[] args) {
        List<User> table = List.of(
                new User(1, "bear", 30, "深圳"), new User(2, "panda", 25, "北京"),
                new User(3, "bearkid", 19, "深圳"), new User(4, "fox", 35, "深圳"));
```

#### 第 7 段 · 原文件第 53～61 行

```java
        String city = "深圳", keyword = "bear";
        String emptyName = "";                                     // 前端没填的搜索框
        Query q = new Query()
                .eq(city != null, "city", User::city, city)
                .like(!emptyName.isEmpty(), "name", User::name, emptyName) // 条件不成立，被跳过
                .ge("age", User::age, 20)
                .orderByDesc("age", User::age);
        System.out.println(q.toSql());
        q.run(table).forEach(u -> System.out.println("  " + u.name() + " " + u.age()));
```

#### 第 8 段 · 原文件第 63～67 行

```java
        Query q2 = new Query().like(!keyword.isEmpty(), "name", User::name, keyword);
        System.out.println(q2.toSql());
        System.out.println("  命中 " + q2.run(table).size() + " 条");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
SELECT * FROM user WHERE city = ? AND age >= ? ORDER BY age DESC  [深圳, 20]
  fox 35
  bear 30
SELECT * FROM user WHERE name LIKE ?  [%bear%]
  命中 2 条
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
new LambdaQueryWrapper<User>()
  .eq(false, User::getCity, "深圳")
  .ge(User::getAge, 18)
// 生成的 WHERE？
```

- A. WHERE city = ? AND age &gt;= ?
- B. WHERE age &gt;= ?
- C. WHERE city = ?

<details><summary>答案与解析</summary>

**正确答案：B**。第一个参数 false，eq 整条被跳过。

</details>

### 2. 看代码，猜输出

```python
// 项目没有开防全表插件 BlockAttackInnerInterceptor
String kw = request.getKeyword(); // 前端没传，是 null
userMapper.delete(new LambdaQueryWrapper<User>()
  .eq(kw != null, User::getName, kw));
// 会删掉多少行？
```

- A. 0 行
- B. 整张表
- C. 抛异常

<details><summary>答案与解析</summary>

**正确答案：B**。条件全部失效，变成 DELETE FROM user。开了 BlockAttackInnerInterceptor 才会被拦截报错，所以要开防全表删除插件或先校验参数。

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

LambdaQueryWrapper 相比 QueryWrapper 最大的好处？

- A. 执行更快
- B. 列名用方法引用，写错编译期就能发现
- C. 自动分页

<details><summary>答案与解析</summary>

**正确答案：B**。性能一样，区别在类型安全和重构友好。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. MyBatis-Plus 和 MyBatis 的关系？</summary>

MP 是 MyBatis 的增强，只做增强不做改变：单表 CRUD 免 SQL，Wrapper 拼条件，分页、逻辑删除等插件；复杂 SQL 仍写 XML。

</details>

<details><summary>2. 为什么推荐 LambdaQueryWrapper？</summary>

用 User::getName 方法引用代替字符串列名，写错编译期报错，改字段名时 IDE 能一起重构。

</details>

<details><summary>3. Wrapper 使用中最危险的坑？</summary>

条件全部为 false 时 update / delete 变成全表操作，要开 BlockAttackInnerInterceptor 或先校验参数。

</details>

## 动手任务

在 `MiniWrapper.java` 的 Query 里加一个 `in(String col, Function getter, Collection vals)`，生成 `col IN (?, ?)`；再加一个防护：`delete()` 方法在没有任何条件时抛 `IllegalStateException("禁止全表删除")`。打印正常和被拦截两种情况。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在学 MyBatis-Plus 的条件构造器。请你出 3 道"写出生成的 SQL"的题目（包含条件开关、or 优先级、空条件），一次给一道，我写完 SQL 你再判断对错并解释。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 52 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day051](../Day051/README.md) ｜ [总目录](../INDEX.md) ｜ [Day053 →](../Day053/README.md)
