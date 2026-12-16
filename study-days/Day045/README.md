# Day 045 · 多表 Join 与子查询

> 第 7 周 · MySQL 基础与索引 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-03（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会写聚合、分组、HAVING、排序、分页，能说出 SQL 的执行顺序，知道深分页为什么慢、怎么优化

**为什么值得学**：报表、排行榜、后台列表全靠这些语句；"WHERE 和 HAVING 的区别""深分页怎么优化"是数据库面试高频题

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
- `node study-days/day.js 45`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 45 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 45 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 45 天：多表 Join 与子查询」，阶段目标：会写聚合、分组、HAVING、排序、分页，能说出 SQL 的执行顺序，知道深分页为什么慢、怎么优化。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. SQL 的执行顺序？
2. WHERE 和 HAVING 的区别？
3. 深分页怎么优化？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 回表 | 二级索引只存主键，拿主键回主键索引取整行，第 47 天详讲 |
| 延迟关联 | 先在索引上查出 id，再 JOIN 回原表取整行 |

#### 核心讲解

先说结论：**SQL 不是按书写顺序执行的**，执行顺序决定了哪里能用别名、哪里能用聚合函数。前端类比：一条链式调用 `filter → groupBy → filter → map → sort → slice`。

```
SELECT user_id, COUNT(*) AS cnt, SUM(amount) AS total    -- ⑤ 选列、算聚合
FROM orders                                               -- ① 取表
WHERE status = 'PAID'                                     -- ② 过滤行
GROUP BY user_id                                          -- ③ 分组
HAVING SUM(amount) >= 100                                 -- ④ 过滤组（标准写法不用别名）
ORDER BY total DESC, user_id                              -- ⑥ 排序
LIMIT 0, 10;                                              -- ⑦ 分页
```

| 对比 | WHERE | HAVING |
| --- | --- | --- |
| 过滤对象 | 分组前的每一行 | 分组后的每一组 |
| 能用聚合函数吗 | 不能 | 能 |
| 性能 | 先过滤，后面处理的行少 | 能放 WHERE 的条件不要放 HAVING |

**别名能在哪用**：按标准执行顺序，SELECT 在第 ⑤ 步才起别名，所以 WHERE、GROUP BY、HAVING 执行时还没有 `total`，标准 SQL 里 HAVING 要写 `SUM(amount)`；聚合值在分组时就能算出，不依赖 SELECT。ORDER BY 在 SELECT 之后，所以能用别名。**MySQL 的扩展**：MySQL 额外允许 HAVING 引用 SELECT 的别名（写 `HAVING total >= 100` 能跑），这是它提前解析了别名，不代表 HAVING 在 SELECT 后执行；WHERE 里用别名在 MySQL 里照样报错。为了可移植，统一写 `HAVING SUM(amount)`。

- **COUNT 的区别**：`COUNT(*)` 和 `COUNT(1)` 都数行数，InnoDB 处理方式相同；`COUNT(列)` 不数 NULL；`COUNT(DISTINCT 列)` 去重。
- **ONLY_FULL_GROUP_BY**（8.0 默认开）：SELECT 里不在 GROUP BY 中的列必须用聚合函数包起来，否则报错。
- **排序要唯一**：只按 total 排序时，total 相同的行顺序不确定，翻页时会出现重复或漏掉。加上 id 作为第二排序字段。
- **分页公式**：`LIMIT (页码 - 1) * 每页条数, 每页条数`。

**深分页为什么慢**：`LIMIT 1000000, 10` 要先找出 1000010 行，再扔掉前 100 万行。两种优化：

```
-- 方案 1：游标分页（推荐，适合"加载更多"）。记住上一页最后一个 id
SELECT id, title FROM article WHERE id > 1000000 ORDER BY id LIMIT 10;

-- 方案 2：延迟关联。先在索引上只查 id，再回表取完整数据
SELECT a.* FROM article a
JOIN (SELECT id FROM article ORDER BY id LIMIT 1000000, 10) t ON a.id = t.id;
```

游标分页不能直接跳到第 N 页，但前端的无限滚动正好不需要跳页。很多产品的列表只给前 100 页，也是同样的考虑。

**面试这样答：**SQL 的逻辑执行顺序是 FROM、WHERE、GROUP BY、HAVING、SELECT、ORDER BY、LIMIT，所以 WHERE 不能用 SELECT 别名，ORDER BY 可以；MySQL 额外允许 HAVING 用别名，但标准写法是 HAVING 里直接写聚合函数。WHERE 在分组前过滤行，不能用聚合函数；HAVING 在分组后过滤组，能放 WHERE 的条件尽量放 WHERE。COUNT(*) 和 COUNT(1) 一样，COUNT(列) 不统计 NULL。排序字段要保证唯一，否则分页会重复。深分页慢是因为 LIMIT 要扫描 offset 加 size 行再丢弃，我会用游标分页，按上一页最后一个 id 往后查；必须跳页时用延迟关联，先在索引上查出 id 再回表。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `GroupBy.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 45        # 打开这一天
node study-days/day.js 45 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java GroupBy.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.stream.*;
```

#### 第 2 段 · 原文件第 4～6 行

```java
public class GroupBy {
    // orders 表：coupon 可以是 NULL（没用优惠券）
    record Order(int id, String user, String status, int amount, String coupon) {}
```

#### 第 3 段 · 原文件第 8～15 行

```java
    static final List<Order> ORDERS = List.of(
            new Order(1, "bear", "PAID", 120, "C10"),
            new Order(2, "bear", "PAID", 80, null),
            new Order(3, "panda", "PAID", 300, null),
            new Order(4, "panda", "CANCEL", 999, "C20"),
            new Order(5, "koala", "PAID", 60, "C10"),
            new Order(6, "koala", "PAID", 30, null),
            new Order(7, "tiger", "PAID", 150, null));
```

#### 第 4 段 · 原文件第 17 行

```java
    record Row(String user, long cnt, int total) {}
```

#### 第 5 段 · 原文件第 19～20 行

```java
    // 聚合函数 SUM(amount)：分组时就能对每组算出来
    static int sum(List<Order> group) { return group.stream().mapToInt(Order::amount).sum(); }
```

#### 第 6 段 · 原文件第 22～26 行

```java
    public static void main(String[] args) {
        // COUNT(*) 数行数；COUNT(coupon) 只数非 NULL；COUNT(DISTINCT coupon) 去重
        System.out.println("COUNT(*)=" + ORDERS.size()
                + " COUNT(coupon)=" + ORDERS.stream().filter(o -> o.coupon() != null).count()
                + " COUNT(DISTINCT coupon)=" + ORDERS.stream().map(Order::coupon).filter(Objects::nonNull).distinct().count());
```

#### 第 7 段 · 原文件第 28～42 行

```java
        // SELECT user, COUNT(*) cnt, SUM(amount) total FROM orders
        // WHERE status = 'PAID' GROUP BY user HAVING SUM(amount) >= 100
        // ORDER BY total DESC LIMIT 2
        // 按标准执行顺序一步步模拟：FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT
        Stream<Order> from = ORDERS.stream();                                          // ① FROM 取表
        Stream<Order> where = from.filter(o -> o.status().equals("PAID"));           // ② WHERE 先过滤行
        Map<String, List<Order>> groups = where.collect(Collectors.groupingBy(Order::user, TreeMap::new, Collectors.toList()));
        System.out.println("GROUP BY 后分成 " + groups.size() + " 组：" + groups.keySet()); // ③ 分组
        List<Row> rows = groups.entrySet().stream()
                .filter(e -> sum(e.getValue()) >= 100)                                // ④ HAVING：按组过滤，此时还没有别名 total
                .map(e -> new Row(e.getKey(), e.getValue().size(), sum(e.getValue()))) // ⑤ SELECT：组装输出列，起别名 cnt、total
                .sorted(Comparator.comparingInt(Row::total).reversed())               // ⑥ ORDER BY：在 SELECT 之后，能用别名
                .limit(2)                                                             // ⑦ LIMIT
                .toList();
        rows.forEach(r -> System.out.println("  " + r.user() + " cnt=" + r.cnt() + " total=" + r.total()));
```

#### 第 8 段 · 原文件第 44～50 行

```java
        // 分页：LIMIT offset, size，offset = (页码 - 1) × 每页条数
        List<Integer> ids = IntStream.rangeClosed(1, 23).boxed().toList();
        for (int page : new int[]{1, 3, 4}) {
            int size = 10, offset = (page - 1) * size;
            List<Integer> data = ids.stream().skip(offset).limit(size).toList();
            System.out.println("第 " + page + " 页 LIMIT " + offset + ", " + size + " → " + data);
        }
```

#### 第 9 段 · 原文件第 52～60 行

```java
        // 深分页的代价：MySQL 要先读出 offset + size 行，再丢掉前 offset 行
        for (int offset : new int[]{0, 10_000, 1_000_000}) {
            System.out.println("LIMIT " + offset + ", 10 需要扫描 " + (offset + 10) + " 行");
        }
        // 游标分页：记住上一页最后一个 id，下一页 WHERE id > lastId LIMIT 10，只扫 10 行
        int lastId = 20;
        System.out.println("WHERE id > " + lastId + " LIMIT 10 → " + ids.stream().filter(i -> i > lastId).limit(10).toList());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
COUNT(*)=7 COUNT(coupon)=3 COUNT(DISTINCT coupon)=2
GROUP BY 后分成 4 组：[bear, koala, panda, tiger]
  panda cnt=1 total=300
  bear cnt=2 total=200
第 1 页 LIMIT 0, 10 → [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
第 3 页 LIMIT 20, 10 → [21, 22, 23]
第 4 页 LIMIT 30, 10 → []
LIMIT 0, 10 需要扫描 10 行
LIMIT 10000, 10 需要扫描 10010 行
LIMIT 1000000, 10 需要扫描 1000010 行
WHERE id > 20 LIMIT 10 → [21, 22, 23]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
SELECT user_id, SUM(amount) AS total FROM orders
WHERE total > 100 GROUP BY user_id;
```

- A. 正常执行
- B. 报错：WHERE 里不能用 SELECT 的别名和聚合结果

<details><summary>答案与解析</summary>

**正确答案：B**。WHERE 在 SELECT 之前执行，那时还没有 total。分组后过滤要用 HAVING SUM(amount) &gt; 100。

</details>

### 2. 看代码，猜输出

```python
表里 7 行，coupon 列有 4 行是 NULL。
SELECT COUNT(*), COUNT(coupon) FROM orders;
```

- A. 7, 7
- B. 7, 3
- C. 3, 3

<details><summary>答案与解析</summary>

**正确答案：B**。COUNT(列) 不统计 NULL。

</details>

### 3. 先作答

每页 10 条，第 5 页的 LIMIT 怎么写？

- A. LIMIT 5, 10
- B. LIMIT 40, 10
- C. LIMIT 50, 10

<details><summary>答案与解析</summary>

**正确答案：B**。offset = (5 - 1) × 10 = 40。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. SQL 的执行顺序？</summary>

FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT。

</details>

<details><summary>2. WHERE 和 HAVING 的区别？</summary>

WHERE 分组前过滤行，不能用聚合函数；HAVING 分组后过滤组，可以用聚合函数。

</details>

<details><summary>3. 深分页怎么优化？</summary>

游标分页：WHERE id &gt; 上一页最后 id LIMIT n；或延迟关联：子查询先在索引上取 id 再回表。

</details>

## 动手任务

在示例的订单数据上写出 3 条统计（Java 模拟和 SQL 各写一份）：① 每种状态的订单数和总金额；② 消费总额前 3 名的用户，金额相同按用户名排序；③ 用过优惠券的订单占比（结果保留 1 位小数）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在准备数据库面试。请围绕"分组统计和分页"给我出 3 个真实业务需求（比如销售排行榜、每日新增用户、评论列表翻页），让我写 SQL。我写完后你检查语法、执行顺序和性能问题，只指出问题，不要直接给正确 SQL。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 45 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day044](../Day044/README.md) ｜ [总目录](../INDEX.md) ｜ [Day046 →](../Day046/README.md)
