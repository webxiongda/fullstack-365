# Day 047 · EXPLAIN 与慢 SQL 定位

> 第 7 周 · MySQL 基础与索引 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-05（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：理解 B+ 树索引、聚簇索引和回表，会用最左前缀规则判断索引能不能用上，看懂 EXPLAIN 的关键字段

**为什么值得学**：索引是 MySQL 面试的核心，几乎必问"为什么用 B+ 树""索引什么时候失效"；慢查询排查第一步就是 EXPLAIN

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
- `node study-days/day.js 47`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 47 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 47 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 47 天：EXPLAIN 与慢 SQL 定位」，阶段目标：理解 B+ 树索引、聚簇索引和回表，会用最左前缀规则判断索引能不能用上，看懂 EXPLAIN 的关键字段。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. MySQL 为什么用 B+ 树做索引？
2. 什么是回表？怎么避免？
3. 索引失效的常见情况？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 区分度 | 一列不同值的占比，性别区分度低，手机号高 |
| 索引下推 | 在索引里先用后面的列过滤，减少回表，Extra 显示 Using index condition |
| key_len | EXPLAIN 里用到的索引字节数，能推出用了联合索引几列 |
| eq_ref / const | 按主键或唯一键等值查，最多一行，最快的访问类型 |
| filesort | 查出来后再额外排序，没能利用索引的顺序 |
| 红黑树 | 一种自平衡二叉查找树，Java 的 TreeMap 用它，代码里拿它模拟有序索引 |

#### 核心讲解

先说结论：**索引就是一份排好序的目录，查询时用二分的方式跳着找，不用一行行翻**。前端类比：在数组里 `find` 是全表扫描，用 Map 按 key 取就是走索引。

**为什么是 B+ 树**：

- 数据在磁盘上，读一次磁盘比读内存慢很多，所以要让**树尽量矮**。B+ 树一个节点是一页（16KB），能放上千个 key，3 层就能存约 2000 万行，最多 3 次磁盘读。
- 非叶子节点只放 key 和指针，不放数据，所以一页能放更多 key。
- 叶子节点之间用链表连起来，**范围查询**找到起点后顺着链表往后读就行。哈希索引做不到范围查询。

| 概念 | 说明 |
| --- | --- |
| 聚簇索引（主键索引） | 叶子节点存整行数据，一张表只有一个 |
| 二级索引 | 叶子节点存的是主键值，查其他列要拿主键再去聚簇索引找，叫**回表** |
| 覆盖索引 | 要查的列都在索引里，不用回表，EXPLAIN 显示 Using index |
| 联合索引 (a, b, c) | 先按 a 排，a 相同按 b 排。**最左前缀**：从 a 开始连续的那几列才能用来定位。`a=? AND c=?` 跳过了 b，只用上 a 一列，c 不参与定位，但这条查询仍然算用上了索引。**只看条件里有没有这些列，和 WHERE 里的书写顺序无关**，`b=? AND a=?` 优化器会自动调整 |

**联合索引 idx(city, age, name) 的使用情况**：`city=? AND age=?` 用到两列；`age=?` 用不上（缺最左列）；`city=? AND age>? AND name=?` 只用到 city、age，范围条件右边的列失效。MySQL 8 的索引下推（Using index condition）可以在索引里先过滤 name，减少回表次数，但 name 不参与定位。

**常见索引失效**：列上用函数或计算（`WHERE YEAR(create_time)=2026`）；隐式类型转换（phone 是 VARCHAR 却写 `phone=138...` 数字）；`LIKE '%xx'`；OR 的一边没有索引；区分度太低，优化器认为全表扫描更快。

```
CREATE INDEX idx_city_age_name ON user (city, age, name);
EXPLAIN SELECT id, age FROM user WHERE city = '北京' AND age > 30;

-- 重点看这几列
-- type ：ALL 全表 < index 全索引 < range 范围 < ref 等值 < eq_ref < const，至少要到 range
-- key  ：实际用了哪个索引，NULL 就是没用上
-- key_len：用了索引的多少字节，可以推算用到了联合索引的几列
-- rows ：预估要扫描的行数
-- Extra：Using index 覆盖索引；Using filesort 额外排序；Using temporary 用了临时表
```

**建索引的原则**：经常出现在 WHERE、JOIN、ORDER BY 里的列；区分度高的放前面；能用联合索引覆盖查询就不建多个单列索引；索引不是越多越好，每次写入都要维护所有索引。

**面试这样答：**InnoDB 用 B+ 树做索引，因为它矮胖，3 层能存两千万行，查询最多 3 次磁盘读；非叶子节点不存数据，能放更多 key；叶子节点有链表，适合范围查询。主键是聚簇索引，叶子存整行；二级索引叶子存主键，查别的列要回表，查询列都在索引里就是覆盖索引。联合索引遵循最左前缀，遇到范围查询后面的列就用不上定位了。函数、隐式转换、左模糊会让索引失效。排查慢查询我先看 EXPLAIN 的 type、key、rows 和 Extra。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `IndexDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 47        # 打开这一天
node study-days/day.js 47 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java IndexDemo.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class IndexDemo {
    record User(int id, String city, int age, String name) {}
```

#### 第 3 段 · 原文件第 6～7 行

```java
    // 模拟 EXPLAIN：联合索引 idx(city, age, name)，按最左前缀规则判断能用上几列
    static final List<String> IDX = List.of("city", "age", "name");
```

#### 第 4 段 · 原文件第 9～24 行

```java
    static String explain(String sql, Set<String> eq, String range, boolean funcOnCol, Set<String> selectCols) {
        if (funcOnCol) return String.format("%-40s type=ALL  key=NULL  （列上用了函数，索引失效）", sql);
        List<String> used = new ArrayList<>();
        for (String col : IDX) {
            if (eq.contains(col)) used.add(col);                  // 等值条件：用上这一列，继续往右
            else if (col.equals(range)) { used.add(col); break; } // 范围条件：用上这一列，右边的列失效
            else break;                                           // 中间断了：右边全部用不上
        }
        if (used.isEmpty()) return String.format("%-40s type=ALL  key=NULL  （没有命中最左列）", sql);
        // 要查的列都在索引里（加上主键 id），就不用回表，Extra 显示 Using index
        Set<String> inIndex = new HashSet<>(IDX);
        inIndex.add("id");
        String extra = inIndex.containsAll(selectCols) ? "Using index（覆盖索引）" : "需要回表";
        String type = range != null && used.contains(range) ? "range" : "ref";
        return String.format("%-40s type=%-5s key=idx 用到%s  %s", sql, type, used, extra);
    }
```

#### 第 5 段 · 原文件第 26～30 行

```java
    public static void main(String[] args) {
        // 造 10 万行数据，city 循环取 5 个值，age 在 18～67 之间
        String[] cities = {"北京", "上海", "深圳", "杭州", "成都"};
        List<User> table = new ArrayList<>();
        for (int i = 1; i <= 100_000; i++) table.add(new User(i, cities[i % 5], 18 + i % 50, "u" + i));
```

#### 第 6 段 · 原文件第 32～35 行

```java
        // 没索引：全表扫描，每一行都要看
        int scanned = 0, found = 0;
        for (User u : table) { scanned++; if (u.id() == 99_999) found++; }
        System.out.println("全表扫描找 id=99999：检查 " + scanned + " 行，找到 " + found + " 行");
```

#### 第 7 段 · 原文件第 37～42 行

```java
        // 有索引：B+ 树是有序的，这里用 TreeMap（红黑树）模拟，按 key 直接定位
        TreeMap<Integer, User> pk = new TreeMap<>();
        table.forEach(u -> pk.put(u.id(), u));
        int depth = (int) Math.ceil(Math.log(table.size()) / Math.log(2));
        System.out.println("主键索引找 id=99999：找到 " + pk.get(99_999).name() + "，二叉树约比较 " + depth + " 次，B+ 树只要 3 层");
        System.out.println("范围查询 id BETWEEN 100 AND 104：" + pk.subMap(100, true, 104, true).keySet());
```

#### 第 8 段 · 原文件第 44～53 行

```java
        System.out.println("---- 联合索引 idx(city, age, name) ----");
        Set<String> all = Set.of("*", "id", "city", "age", "name", "phone");
        System.out.println(explain("WHERE city=? AND age=? AND name=?", Set.of("city", "age", "name"), null, false, all));
        System.out.println(explain("WHERE city=? AND age>? AND name=?", Set.of("city", "name"), "age", false, all));
        System.out.println(explain("WHERE age=? AND name=?", Set.of("age", "name"), null, false, all));
        System.out.println(explain("WHERE city=? AND name=?", Set.of("city", "name"), null, false, all));
        System.out.println(explain("SELECT id,age WHERE city=?", Set.of("city"), null, false, Set.of("id", "age")));
        System.out.println(explain("WHERE LEFT(city,1)='北'", Set.of(), null, true, all));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
全表扫描找 id=99999：检查 100000 行，找到 1 行
主键索引找 id=99999：找到 u99999，二叉树约比较 17 次，B+ 树只要 3 层
范围查询 id BETWEEN 100 AND 104：[100, 101, 102, 103, 104]
---- 联合索引 idx(city, age, name) ----
WHERE city=? AND age=? AND name=?        type=ref   key=idx 用到[city, age, name]  需要回表
WHERE city=? AND age>? AND name=?        type=range key=idx 用到[city, age]  需要回表
WHERE age=? AND name=?                   type=ALL  key=NULL  （没有命中最左列）
WHERE city=? AND name=?                  type=ref   key=idx 用到[city]  需要回表
SELECT id,age WHERE city=?               type=ref   key=idx 用到[city]  Using index（覆盖索引）
WHERE LEFT(city,1)='北'                   type=ALL  key=NULL  （列上用了函数，索引失效）
```

## 自测题（先作答，再点开答案）

### 1. 先作答

联合索引 idx(a, b, c)，哪个条件能用上索引？

- A. WHERE b = 1 AND c = 2
- B. WHERE a = 1 AND c = 2
- C. WHERE c = 2

<details><summary>答案与解析</summary>

**正确答案：B**。a = 1 满足最左前缀，能用上 a 这一列（c 因为跳过了 b 不参与定位，但查询仍然用上了索引）；另外两个都缺少最左列 a，完全用不上。

</details>

### 2. 看代码，猜输出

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

### 3. 先作答

二级索引 idx(city)，执行 SELECT id, city FROM user WHERE city = '北京'，需要回表吗？

- A. 需要
- B. 不需要，覆盖索引

<details><summary>答案与解析</summary>

**正确答案：B**。二级索引的叶子节点本来就存了主键 id，city 和 id 都在索引里。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. MySQL 为什么用 B+ 树做索引？</summary>

树矮（3 层存约 2000 万行，最多 3 次磁盘读）；非叶子节点不存数据能放更多 key；叶子有链表，范围查询快。

</details>

<details><summary>2. 什么是回表？怎么避免？</summary>

二级索引只存主键，查其他列要拿主键去聚簇索引再查一次。让查询列都在索引里（覆盖索引）就不用回表。

</details>

<details><summary>3. 索引失效的常见情况？</summary>

列上用函数或计算、隐式类型转换、LIKE 以 % 开头、不满足最左前缀、OR 有一边没索引、区分度太低。

</details>

## 动手任务

在示例的 `explain` 里加两个判断：① `LIKE '%x'` 左模糊时返回 type=ALL；② 查询带 `ORDER BY` 时，如果排序列紧接在已用的等值列后面（比如 `city=? ORDER BY age`），Extra 不加 Using filesort，否则加上。写 3 条 SQL 测试并打印结果。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
请扮演字节跳动的数据库面试官，围绕 MySQL 索引连续追问我：从"为什么用 B+ 树"开始，根据我的回答往下深挖（比如为什么不用红黑树、哈希、B 树，页大小，回表，索引下推）。一次只问一个问题，我答完你打分并追问，不要主动给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 47 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day046](../Day046/README.md) ｜ [总目录](../INDEX.md) ｜ [Day048 →](../Day048/README.md)
