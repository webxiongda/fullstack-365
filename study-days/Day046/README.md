# Day 046 · B+ 树索引与最左前缀

> 第 7 周 · MySQL 基础与索引 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-04（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会写 INNER JOIN、LEFT JOIN 和常见子查询，避开"LEFT JOIN 条件写在 WHERE"和 NOT IN 遇到 NULL 的坑

**为什么值得学**：多表查询是业务开发的日常；ON 和 WHERE 的区别、JOIN 的执行原理是面试中区分"会写"和"懂原理"的题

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
- `node study-days/day.js 46`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 46 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 46 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 46 天：B+ 树索引与最左前缀」，阶段目标：会写 INNER JOIN、LEFT JOIN 和常见子查询，避开"LEFT JOIN 条件写在 WHERE"和 NOT IN 遇到 NULL 的坑。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. LEFT JOIN 时条件写 ON 和写 WHERE 的区别？
2. 为什么排除用 NOT EXISTS 不用 NOT IN？
3. JOIN 慢一般怎么排查？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 驱动表 / 被驱动表 | JOIN 时外层循环的表叫驱动表，内层按它逐行去查的叫被驱动表 |
| UNION | 把两条查询的结果上下拼起来，UNION 会去重，UNION ALL 不去重 |
| 阿里规约 | 阿里巴巴《Java 开发手册》，国内常用的编码规范 |
| 冗余字段 | 故意在别的表多存一份数据，省掉 JOIN |

#### 核心讲解

先说结论：**INNER JOIN 只留两边都匹配的行，LEFT JOIN 保留左表所有行、右边没匹配补 NULL**。前端类比：两个数组按 userId 合并，嵌套循环找是 O(m×n)，先建 Map 再查是 O(m+n)。

```
-- 内连接：有订单的用户和订单
SELECT u.name, o.id FROM user u
INNER JOIN orders o ON o.user_id = u.id;

-- 左连接：所有用户，没订单的 o.id 为 NULL
SELECT u.name, o.amount FROM user u
LEFT JOIN orders o ON o.user_id = u.id;

-- 坑：右表条件写在 WHERE，NULL 行被过滤，变成了内连接
SELECT u.name, o.amount FROM user u
LEFT JOIN orders o ON o.user_id = u.id
WHERE o.amount >= 100;

-- 正确：右表条件写在 ON 里，左表的行一个不少
SELECT u.name, o.amount FROM user u
LEFT JOIN orders o ON o.user_id = u.id AND o.amount >= 100;

-- 子查询
SELECT name FROM user WHERE id IN (SELECT user_id FROM orders);
SELECT name FROM user u WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id);
SELECT id FROM orders WHERE amount > (SELECT AVG(amount) FROM orders);
```

- **RIGHT JOIN** 就是左右反过来的 LEFT JOIN，实际很少用。MySQL 没有 FULL OUTER JOIN，可以用 LEFT JOIN UNION RIGHT JOIN 模拟。
- **忘写 ON 条件**就是笛卡尔积：1 万行 × 1 万行 = 1 亿行。
- **NOT IN 的坑**：子查询结果里只要有一个 NULL，`NOT IN` 整体就是 UNKNOWN，一行都查不出来。用 `NOT EXISTS` 没有这个问题。

**JOIN 是怎么执行的**：

| 算法 | 做法 | 什么时候用 |
| --- | --- | --- |
| Index Nested-Loop | 驱动表每一行，到被驱动表的索引上查 | 被驱动表的关联字段有索引，最常见 |
| Hash Join | 小表建哈希表，大表逐行去查 | MySQL 8.0.18 起，关联字段没索引的等值连接 |

实践规则：**关联字段一定加索引**；小表驱动大表（优化器一般会自动选）；阿里规约要求超过三张表禁止 JOIN，复杂查询拆开在代码里组装，或者做冗余字段。

**面试这样答：**INNER JOIN 只返回两边都匹配的行，LEFT JOIN 保留左表全部行，右表没匹配时补 NULL。LEFT JOIN 时右表的过滤条件要写在 ON 里，写在 WHERE 会把 NULL 行过滤掉，退化成内连接。子查询里排除时我用 NOT EXISTS，因为 NOT IN 遇到 NULL 会一行都查不出。执行上 MySQL 主要用 Index Nested-Loop Join，所以被驱动表的关联字段必须有索引；8.0.18 以后无索引的等值连接会用 Hash Join。表多于三张时我会拆查询，在代码里组装。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `JoinDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 46        # 打开这一天
node study-days/day.js 46 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java JoinDemo.java
```

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.stream.*;
```

#### 第 2 段 · 原文件第 4～6 行

```java
public class JoinDemo {
    record User(int id, String name) {}
    record Order(int id, int userId, int amount) {}
```

#### 第 3 段 · 原文件第 8～10 行

```java
    static final List<User> USERS = List.of(new User(1, "bear"), new User(2, "panda"), new User(3, "koala"));
    static final List<Order> ORDERS = List.of(
            new Order(101, 1, 120), new Order(102, 1, 50), new Order(103, 2, 300), new Order(104, 9, 70));
```

#### 第 4 段 · 原文件第 12 行

```java
    static int compares = 0;
```

#### 第 5 段 · 原文件第 14～23 行

```java
    // INNER JOIN：嵌套循环，左表每一行去右表找匹配，找不到就丢掉
    static List<String> innerJoin() {
        List<String> out = new ArrayList<>();
        for (User u : USERS)
            for (Order o : ORDERS) {
                compares++;
                if (u.id() == o.userId()) out.add(u.name() + "-" + o.id());
            }
        return out;
    }
```

#### 第 6 段 · 原文件第 25～35 行

```java
    // LEFT JOIN：左表一行都不丢，右边没匹配就补 NULL。minAmount 是写在 ON 里的额外条件（o.amount >= ?）
    static List<String> leftJoin(int minAmount) {
        List<String> out = new ArrayList<>();
        for (User u : USERS) {
            boolean matched = false;
            for (Order o : ORDERS)
                if (u.id() == o.userId() && o.amount() >= minAmount) { out.add(u.name() + "-" + o.amount()); matched = true; }
            if (!matched) out.add(u.name() + "-NULL");
        }
        return out;
    }
```

#### 第 7 段 · 原文件第 37～38 行

```java
    public static void main(String[] args) {
        System.out.println("INNER JOIN        → " + innerJoin() + "，比较 " + compares + " 次");
```

#### 第 8 段 · 原文件第 40～44 行

```java
        // 被驱动表的关联字段有索引时，相当于用 Map 直接定位，不用每行都比
        Map<Integer, List<Order>> idx = ORDERS.stream().collect(Collectors.groupingBy(Order::userId));
        List<String> fast = USERS.stream()
                .flatMap(u -> idx.getOrDefault(u.id(), List.of()).stream().map(o -> u.name() + "-" + o.id())).toList();
        System.out.println("走索引的 JOIN     → " + fast + "，查找 " + USERS.size() + " 次");
```

#### 第 9 段 · 原文件第 46 行

```java
        System.out.println("LEFT JOIN         → " + leftJoin(0));
```

#### 第 10 段 · 原文件第 48～52 行

```java
        // 坑：右表条件写在 WHERE 里，NULL 行被过滤，LEFT JOIN 退化成 INNER JOIN
        List<String> inWhere = leftJoin(0).stream()
                .filter(s -> !s.endsWith("NULL") && Integer.parseInt(s.split("-")[1]) >= 100).toList();
        System.out.println("条件写 WHERE      → " + inWhere);
        System.out.println("条件写 ON         → " + leftJoin(100));
```

#### 第 11 段 · 原文件第 54～64 行

```java
        // 子查询：WHERE id IN (SELECT user_id FROM orders)
        Set<Integer> buyerIds = ORDERS.stream().map(Order::userId).collect(Collectors.toSet());
        System.out.println("IN 子查询         → " + USERS.stream().filter(u -> buyerIds.contains(u.id())).map(User::name).toList());
        // NOT EXISTS：没下过单的用户
        System.out.println("NOT EXISTS        → " + USERS.stream()
                .filter(u -> ORDERS.stream().noneMatch(o -> o.userId() == u.id())).map(User::name).toList());
        // 标量子查询：比平均金额高的订单
        double avg = ORDERS.stream().mapToInt(Order::amount).average().orElse(0);
        System.out.println("amount > (AVG=" + avg + ") → " + ORDERS.stream().filter(o -> o.amount() > avg).map(Order::id).toList());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
INNER JOIN        → [bear-101, bear-102, panda-103]，比较 12 次
走索引的 JOIN     → [bear-101, bear-102, panda-103]，查找 3 次
LEFT JOIN         → [bear-120, bear-50, panda-300, koala-NULL]
条件写 WHERE      → [bear-120, panda-300]
条件写 ON         → [bear-120, panda-300, koala-NULL]
IN 子查询         → [bear, panda]
NOT EXISTS        → [koala]
amount > (AVG=135.0) → [103]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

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

### 2. 看代码，猜输出

```python
SELECT name FROM user WHERE id NOT IN (SELECT user_id FROM orders);
orders.user_id 里有一行是 NULL，结果？
```

- A. 正常返回没下单的用户
- B. 一行都没有

<details><summary>答案与解析</summary>

**正确答案：B**。id NOT IN (1, 2, NULL) 等于 id != 1 AND id != 2 AND id != NULL，最后一项永远是 UNKNOWN。改用 NOT EXISTS。

</details>

### 3. 看代码，猜输出

```python
LEFT JOIN orders o ON ... WHERE o.amount >= 100
没有订单的用户会出现在结果里吗？
```

- A. 会，o.amount 是 NULL
- B. 不会，NULL &gt;= 100 不成立被过滤

<details><summary>答案与解析</summary>

**正确答案：B**。右表条件写在 WHERE 会让 LEFT JOIN 退化成 INNER JOIN，要写进 ON。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. LEFT JOIN 时条件写 ON 和写 WHERE 的区别？</summary>

ON 决定右表哪些行能匹配，左表行全保留；WHERE 在连接后过滤，会把右表为 NULL 的行去掉，变成内连接。

</details>

<details><summary>2. 为什么排除用 NOT EXISTS 不用 NOT IN？</summary>

子查询结果含 NULL 时，NOT IN 整体为 UNKNOWN，一行都查不到；NOT EXISTS 不受影响。

</details>

<details><summary>3. JOIN 慢一般怎么排查？</summary>

看被驱动表的关联字段有没有索引、类型和字符集是否一致（否则索引失效），表太多就拆查询。

</details>

## 动手任务

在示例上加一张 `Product(id, name)` 表，订单里加 `productId`。用 Java 模拟三表 JOIN 打印"用户名 - 商品名 - 金额"，再写出等价 SQL。最后用 SQL 写出"每个用户的订单数，没下过单的显示 0"（提示：LEFT JOIN + COUNT(o.id) + GROUP BY）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
请扮演数据库面试官，给我一个电商场景（用户、订单、商品三张表，给出表结构），出 3 道多表查询题，从简单到难，包含 LEFT JOIN 和子查询。我写完 SQL 后你指出错误和可以优化的地方，不要先给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 46 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day045](../Day045/README.md) ｜ [总目录](../INDEX.md) ｜ [Day047 →](../Day047/README.md)
