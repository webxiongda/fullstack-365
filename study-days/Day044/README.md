# Day 044 · CRUD、聚合与分页

> 第 7 周 · MySQL 基础与索引 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-02（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：熟练写增删改查和各种 WHERE 条件，掌握 NULL 的三值逻辑和 AND / OR 优先级

**为什么值得学**：条件写错不会报错，只会悄悄查错数据；"忘写 WHERE 的 UPDATE"是最经典的生产事故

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
- `node study-days/day.js 44`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 44 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 44 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 44 天：CRUD、聚合与分页」，阶段目标：熟练写增删改查和各种 WHERE 条件，掌握 NULL 的三值逻辑和 AND / OR 优先级。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么 WHERE age = NULL 查不到数据？
2. 怎么防止误操作 UPDATE 全表？
3. MyBatis 的 #{} 和 ${} 区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 索引 | 帮数据库快速定位行的目录，第 47 天详讲 |
| 事务 / COMMIT | 一组 SQL 要么全成功要么全撤销，COMMIT 是确认提交，第 54 天详讲 |
| ON DUPLICATE KEY UPDATE | 插入撞上唯一键时改为更新那一行 |
| MyBatis | Java 里写 SQL 的框架，第 51 天学 |

#### 核心讲解

先说结论：**和 NULL 比较的结果永远是"未知"，WHERE 只保留结果为真的行；UPDATE / DELETE 先写 WHERE 再写 SET**。前端类比：WHERE 就是 `array.filter` 的回调函数。

```
-- 增：一次插入多行比循环插入快得多
INSERT INTO user (nickname, phone, age) VALUES ('熊大', '13800000001', 28), ('熊二', '13800000002', 35);

-- 插入或更新：唯一键冲突时改为更新
INSERT INTO user (phone, nickname) VALUES ('13800000001', '熊大大')
  ON DUPLICATE KEY UPDATE nickname = VALUES(nickname);

-- 查：只查需要的列，不要 SELECT *
SELECT id, nickname FROM user WHERE age BETWEEN 19 AND 35 AND is_deleted = 0;
SELECT id FROM user WHERE city IN ('北京', '深圳');
SELECT id FROM user WHERE nickname LIKE '熊%';     -- 前缀匹配，能用索引
SELECT id FROM user WHERE nickname LIKE '%熊';     -- 前面有 %，用不了索引
SELECT id FROM user WHERE age IS NULL;             -- 判断 NULL 必须用 IS NULL

-- 改：先确认 WHERE 能查出几行，再执行
UPDATE user SET city = '杭州' WHERE id = 3;

-- 删：业务数据一般逻辑删除
UPDATE user SET is_deleted = 1 WHERE id = 3;
```

**三个必须记住的规则**：

| 写法 | 结果 | 原因 |
| --- | --- | --- |
| age = NULL | 一行都查不到 | 和 NULL 比较结果是 UNKNOWN，不是 TRUE |
| age != 28 | age 为 NULL 的行也查不到 | NULL != 28 也是 UNKNOWN |
| a OR b AND c | 等于 a OR (b AND c) | AND 优先级比 OR 高，混用一定加括号 |

- **安全更新模式**：`SET sql_safe_updates = 1` 后，没有带索引列条件的 UPDATE / DELETE 会被拒绝。很多公司的数据库平台默认开启。
- **改数据前先 SELECT**：把 UPDATE 的 WHERE 拿去 SELECT COUNT(*)，行数对了再执行；重要操作放在事务里，确认后再 COMMIT。
- **防 SQL 注入**：永远用参数化查询。MyBatis 里 `#{}` 是预编译参数，安全；`${}` 是字符串拼接，只能用于表名、排序字段这类无法参数化的地方，而且要做白名单校验。

今天的代码用 List 模拟表，把每种 WHERE 写法翻译成 Java 条件，重点看 NULL 那几行的输出。

**面试这样答：**写条件查询时我注意三点：一是 NULL 的三值逻辑，和 NULL 用等号比较结果是未知，必须用 IS NULL，而且不等于条件会漏掉 NULL 行；二是 AND 优先级高于 OR，混用时一定加括号；三是 LIKE 以百分号开头用不了索引。改数据时先用同样的 WHERE 查一遍行数，开启 sql_safe_updates 防止忘写 WHERE，业务数据用逻辑删除。所有参数都用预编译，MyBatis 用 #{} 防注入。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `SqlWhere.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 44        # 打开这一天
node study-days/day.js 44 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java SqlWhere.java
```

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.function.Predicate;
```

#### 第 2 段 · 原文件第 4～6 行

```java
public class SqlWhere {
    // 用 List 模拟一张 user 表；age 可以是 NULL，所以用 Integer
    record User(int id, String name, Integer age, String city, boolean deleted) {}
```

#### 第 3 段 · 原文件第 8～13 行

```java
    static List<User> table = new ArrayList<>(List.of(
            new User(1, "熊大", 28, "北京", false),
            new User(2, "熊二", 35, "上海", false),
            new User(3, "小熊", null, "上海", false),
            new User(4, "熊猫", 42, "深圳", false),
            new User(5, "白熊", 19, "北京", true)));
```

#### 第 4 段 · 原文件第 15～18 行

```java
    // SELECT id FROM user WHERE ...
    static List<Integer> select(Predicate<User> where) {
        return table.stream().filter(where).map(User::id).toList();
    }
```

#### 第 5 段 · 原文件第 20～23 行

```java
    // SQL 的 LIKE 转成正则：% 任意多个字符，_ 一个字符
    static boolean like(String v, String pattern) {
        return v.matches(pattern.replace("%", ".*").replace("_", "."));
    }
```

#### 第 6 段 · 原文件第 25～29 行

```java
    // SQL 的三值逻辑：和 NULL 比较结果是 UNKNOWN，WHERE 只保留 TRUE 的行
    static Boolean eq(Integer a, Integer b) {
        if (a == null || b == null) return null; // UNKNOWN
        return a.equals(b);
    }
```

#### 第 7 段 · 原文件第 31～42 行

```java
    // UPDATE user SET city = ? WHERE ...，返回受影响行数
    static int update(Predicate<User> where, String city) {
        int affected = 0;
        for (int i = 0; i < table.size(); i++) {
            User u = table.get(i);
            if (where.test(u)) {
                table.set(i, new User(u.id(), u.name(), u.age(), city, u.deleted()));
                affected++;
            }
        }
        return affected;
    }
```

#### 第 8 段 · 原文件第 44～53 行

```java
    public static void main(String[] args) {
        Predicate<User> alive = u -> !u.deleted(); // 逻辑删除：deleted = 0 才算存在
        System.out.println("age > 30                   → " + select(u -> u.age() != null && u.age() > 30));
        System.out.println("age BETWEEN 19 AND 35      → " + select(u -> u.age() != null && u.age() >= 19 && u.age() <= 35));
        System.out.println("city IN ('北京','深圳')     → " + select(u -> List.of("北京", "深圳").contains(u.city())));
        System.out.println("name LIKE '熊%'            → " + select(u -> like(u.name(), "熊%")));
        System.out.println("name LIKE '%熊'            → " + select(u -> like(u.name(), "%熊")));
        System.out.println("age = NULL                 → " + select(u -> Boolean.TRUE.equals(eq(u.age(), null))));
        System.out.println("age IS NULL                → " + select(u -> u.age() == null));
        System.out.println("age != 28（NULL 行会丢）   → " + select(u -> Boolean.FALSE.equals(eq(u.age(), 28))));
```

#### 第 9 段 · 原文件第 55～59 行

```java
        // AND 优先级高于 OR：不加括号等于 city='北京' OR (city='上海' AND age>30)
        Predicate<User> sh30 = u -> u.city().equals("上海") && u.age() != null && u.age() > 30;
        System.out.println("北京 OR 上海 AND age>30     → " + select(u -> u.city().equals("北京") || sh30.test(u)));
        System.out.println("(北京 OR 上海) AND age>30   → " + select(u -> (u.city().equals("北京") || u.city().equals("上海")) && u.age() != null && u.age() > 30));
        System.out.println("北京 AND deleted = 0       → " + select(alive.and(u -> u.city().equals("北京"))));
```

#### 第 10 段 · 原文件第 61～64 行

```java
        System.out.println("UPDATE ... WHERE id = 3    → 影响 " + update(u -> u.id() == 3, "杭州") + " 行");
        System.out.println("UPDATE 忘写 WHERE          → 影响 " + update(u -> true, "广州") + " 行");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
age > 30                   → [2, 4]
age BETWEEN 19 AND 35      → [1, 2, 5]
city IN ('北京','深圳')     → [1, 4, 5]
name LIKE '熊%'            → [1, 2, 4]
name LIKE '%熊'            → [3, 5]
age = NULL                 → []
age IS NULL                → [3]
age != 28（NULL 行会丢）   → [2, 4, 5]
北京 OR 上海 AND age>30     → [1, 2, 5]
(北京 OR 上海) AND age>30   → [2]
北京 AND deleted = 0       → [1]
UPDATE ... WHERE id = 3    → 影响 1 行
UPDATE 忘写 WHERE          → 影响 5 行
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
user 表有 5 行，其中 1 行 age 为 NULL，其他 age 都不是 28。
SELECT COUNT(*) FROM user WHERE age != 28;
```

- A. 5
- B. 4
- C. 0

<details><summary>答案与解析</summary>

**正确答案：B**。NULL != 28 的结果是 UNKNOWN，那一行被过滤掉。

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

MyBatis 里 ORDER BY 字段由前端传入，用 ${sort} 拼接，最需要做的是？

- A. 什么都不用做
- B. 对 sort 做白名单校验，只允许固定的几个列名
- C. 改成 #{sort} 就行

<details><summary>答案与解析</summary>

**正确答案：B**。${} 是字符串拼接，有注入风险；ORDER BY 的列名不能用 #{} 预编译（会变成字符串常量），只能白名单。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么 WHERE age = NULL 查不到数据？</summary>

SQL 是三值逻辑，和 NULL 比较结果是 UNKNOWN，WHERE 只保留 TRUE 的行，要用 IS NULL。

</details>

<details><summary>2. 怎么防止误操作 UPDATE 全表？</summary>

先用同样的 WHERE 做 SELECT COUNT(*)；开启 sql_safe_updates；在事务里执行，确认后再提交。

</details>

<details><summary>3. MyBatis 的 #{} 和 ${} 区别？</summary>

#{} 预编译成 ? 参数，防注入；${} 直接拼接字符串，只用于表名、排序列，且要白名单校验。

</details>

## 动手任务

在示例基础上实现 `delete(Predicate where)` 做逻辑删除（把 deleted 改成 true），并让所有 `select` 默认只查 deleted 为 false 的行。再写一个 `safeUpdate`：如果条件匹配的行数超过表的一半，拒绝执行并打印"疑似全表更新，已拦截"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
请出 5 道 SQL 条件查询的"猜结果"题，重点考 NULL 的三值逻辑、AND / OR 优先级、LIKE 和 IN。每次给我一张小表和一条 SQL，让我说出结果行，我答完你再揭晓并解释，不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 44 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day043](../Day043/README.md) ｜ [总目录](../INDEX.md) ｜ [Day045 →](../Day045/README.md)
