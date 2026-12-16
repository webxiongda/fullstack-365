# Day 053 · 分页插件、逻辑删除与深分页

> 第 8 周 · MyBatis 与事务 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-11（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 MyBatis-Plus 分页插件和逻辑删除，知道深分页为什么慢、怎么优化

**为什么值得学**：列表页分页是每个后台必做的功能；"深分页优化"和"逻辑删除的唯一索引冲突"是面试常考的工程题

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
- `node study-days/day.js 53`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 53 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 53 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 53 天：分页插件、逻辑删除与深分页」，阶段目标：会用 MyBatis-Plus 分页插件和逻辑删除，知道深分页为什么慢、怎么优化。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. MP 分页插件的原理？
2. 深分页怎么优化？
3. 逻辑删除有什么坑？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| @Bean | 见第 31 天：在配置类里把方法返回的对象注册给容器 |
| MyBatis 拦截器 | SQL 执行前后插入逻辑的扩展点，分页插件靠它改写 SQL |

**结论**：分页插件做的事就是把一条查询改写成两条：先 `COUNT` 出总数，再拼上 `LIMIT offset, size` 查当前页。逻辑删除插件把 DELETE 改写成 `UPDATE ... SET deleted = 1`，并在所有查询后面自动加 `deleted = 0`。

```
@Configuration
public class MybatisPlusConfig {
    @Bean
    public MybatisPlusInterceptor mybatisPlusInterceptor() {
        MybatisPlusInterceptor i = new MybatisPlusInterceptor();
        i.addInnerInterceptor(new PaginationInnerInterceptor(DbType.MYSQL));
        return i;
    }
}
// 使用：current 从 1 开始
Page<Article> page = articleMapper.selectPage(new Page<>(3, 10),
        new LambdaQueryWrapper<Article>().orderByDesc(Article::getId));
page.getRecords(); page.getTotal(); page.getPages();
```

```
# application.yml 开启逻辑删除
mybatis-plus:
  global-config:
    db-config:
      logic-delete-field: deleted
      logic-delete-value: 1
      logic-not-delete-value: 0
```

**分页插件原理**：它是 MyBatis 的拦截器，在 SQL 执行前拦下来改写。`offset = (current - 1) × size`，总页数 = total ÷ size 向上取整。前端类比：和 axios 拦截器统一加 header 是一个思路。

**深分页为什么慢**：`LIMIT 1000000, 10` 要先扫过前 100 万行再丢掉，只留 10 行。页数越深越慢。优化办法：

| 方案 | 做法 | 适用 |
| --- | --- | --- |
| 游标分页 | `WHERE id > 上一页最后的 id ORDER BY id LIMIT 10` | 信息流、"加载更多"，不能跳页。按新到旧展示（`ORDER BY id DESC`）时方向反过来：`WHERE id < 上一页最后的 id ORDER BY id DESC LIMIT 10` |
| 延迟关联 | 先在索引上查出 10 个 id，再 JOIN 回表取整行 | 必须支持跳页的后台 |
| 限制最大页数 | 只允许翻前 100 页，再往后引导用搜索 | 搜索结果页 |
| 不查总数 | `page.setSearchCount(false)` | 大表 COUNT 很慢时 |

**逻辑删除的利弊**：

- 好处：数据可恢复、可审计，订单、用户这类数据一般不允许物理删除。
- 坑 1：**唯一索引冲突**。用户名 bear 删除后再注册 bear，唯一索引 `(username)` 冲突。做法是把删除标记改成删除时间或 id，唯一索引建在 `(username, deleted)` 上，删除时 `deleted = id`。和上面的全局配置怎么配合：未删除值仍是 0，查询条件 `deleted = 0` 不变；只是已删除值从 1 换成 id。全局 `logic-delete-value: 1` 给普通表用，需要唯一索引的表在实体字段上用 `@TableLogic(value = "0", delval = "id")` 单独覆盖，接入后看一眼 SQL 日志，确认生成的是 `SET deleted = id`。
- 坑 2：自己写的 XML SQL **不会**自动加 deleted = 0，要手动加。
- 坑 3：表越来越大，要定期归档冷数据。

**面试这样答：**MP 的分页插件是 MyBatis 拦截器，执行前把 SQL 改写成 COUNT 和 LIMIT 两条。深分页慢是因为 LIMIT 大 offset 要先扫描再丢弃前面的行，我会优先用 id 游标分页，必须跳页时用延迟关联先查 id，再限制最大页数。逻辑删除把 DELETE 改成 UPDATE 标记，查询自动带 deleted = 0；要注意唯一索引冲突，可以把删除标记存成 id 并建联合唯一索引，手写 XML 也要记得加条件。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `PageDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 53        # 打开这一天
node study-days/day.js 53 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java PageDemo.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.stream.*;
```

#### 第 2 段 · 原文件第 4～6 行

```java
public class PageDemo {
    record Row(long id, String title, int deleted) {}
    record Page(long current, long size, long total, long pages, List<Long> ids) {}
```

#### 第 3 段 · 原文件第 8 行

```java
    static List<Row> table = new ArrayList<>();
```

#### 第 4 段 · 原文件第 10～11 行

```java
    // 模拟逻辑删除插件：所有查询自动拼上 deleted = 0
    static String withLogicDelete(String sql) { return sql + " WHERE deleted = 0"; }
```

#### 第 5 段 · 原文件第 13～26 行

```java
    // 模拟分页插件：一条 SQL 拆成 count 查询 + LIMIT 查询
    static Page selectPage(String sql, long current, long size) {
        String real = withLogicDelete(sql);
        String countSql = "SELECT COUNT(*) FROM (" + real + ") t";
        long offset = (current - 1) * size;                       // 第 3 页、每页 10 条 → 跳过 20 条
        String pageSql = real + " LIMIT " + offset + ", " + size;
        System.out.println(countSql);
        System.out.println(pageSql);
        List<Row> alive = table.stream().filter(r -> r.deleted() == 0).toList();
        long total = alive.size();
        List<Long> ids = alive.stream().skip(offset).limit(size).map(Row::id).toList();
        long pages = (total + size - 1) / size;                   // 向上取整
        return new Page(current, size, total, pages, ids);
    }
```

#### 第 6 段 · 原文件第 28～32 行

```java
    // 模拟逻辑删除：deleteById 实际执行的是 UPDATE
    static void deleteById(long id) {
        System.out.println("UPDATE article SET deleted = 1 WHERE id = " + id + " AND deleted = 0");
        table.replaceAll(r -> r.id() == id ? new Row(r.id(), r.title(), 1) : r);
    }
```

#### 第 7 段 · 原文件第 34～39 行

```java
    // 游标分页：记住上一页最后一条 id，用 WHERE id > ? 代替大 offset
    static List<Long> nextPage(long lastId, int size) {
        System.out.println("SELECT * FROM article WHERE deleted = 0 AND id > " + lastId + " ORDER BY id LIMIT " + size);
        return table.stream().filter(r -> r.deleted() == 0 && r.id() > lastId)
                .limit(size).map(Row::id).toList();
    }
```

#### 第 8 段 · 原文件第 41～50 行

```java
    public static void main(String[] args) {
        IntStream.rangeClosed(1, 23).forEach(i -> table.add(new Row(i, "文章" + i, 0)));
        System.out.println(selectPage("SELECT * FROM article", 3, 10));
        deleteById(21);
        Page p = selectPage("SELECT * FROM article", 3, 10);
        System.out.println("删除后：total=" + p.total() + " 第 3 页=" + p.ids());
        System.out.println("数据库里还剩 " + table.size() + " 行（只是打了删除标记）");
        System.out.println(nextPage(20, 10));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
SELECT COUNT(*) FROM (SELECT * FROM article WHERE deleted = 0) t
SELECT * FROM article WHERE deleted = 0 LIMIT 20, 10
Page[current=3, size=10, total=23, pages=3, ids=[21, 22, 23]]
UPDATE article SET deleted = 1 WHERE id = 21 AND deleted = 0
SELECT COUNT(*) FROM (SELECT * FROM article WHERE deleted = 0) t
SELECT * FROM article WHERE deleted = 0 LIMIT 20, 10
删除后：total=22 第 3 页=[22, 23]
数据库里还剩 23 行（只是打了删除标记）
SELECT * FROM article WHERE deleted = 0 AND id > 20 ORDER BY id LIMIT 10
[22, 23]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

一共 23 条数据，size = 10，查第 3 页，LIMIT 的写法是？

- A. LIMIT 30, 10
- B. LIMIT 20, 10
- C. LIMIT 3, 10

<details><summary>答案与解析</summary>

**正确答案：B**。offset = (3 - 1) × 10 = 20。

</details>

### 2. 先作答

total = 23，size = 10，pages 等于多少？

- A. 2
- B. 3
- C. 2.3

<details><summary>答案与解析</summary>

**正确答案：B**。向上取整：(23 + 10 - 1) / 10 = 3。

</details>

### 3. 先作答

开启逻辑删除后，调用 articleMapper.deleteById(21) 实际执行的 SQL？

- A. DELETE FROM article WHERE id = 21
- B. UPDATE article SET deleted = 1 WHERE id = 21 AND deleted = 0
- C. 什么都不执行

<details><summary>答案与解析</summary>

**正确答案：B**。逻辑删除插件把 DELETE 改写成 UPDATE 删除标记。

</details>

### 4. 先作答

App 信息流"加载更多"，翻到很深之后接口越来越慢，最合适的优化？

- A. 加大连接池
- B. 改成 WHERE id &lt; 上一页最后 id 的游标分页
- C. 把 size 改成 1000

<details><summary>答案与解析</summary>

**正确答案：B**。游标分页每次都能从索引直接定位，不用扫描丢弃前面的行。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. MP 分页插件的原理？</summary>

它是 MyBatis 拦截器，执行前把 SQL 改写成 COUNT 查询和带 LIMIT offset, size 的分页查询。

</details>

<details><summary>2. 深分页怎么优化？</summary>

游标分页（WHERE id &gt; lastId）、延迟关联（先查 id 再回表）、限制最大页数、大表不查总数。

</details>

<details><summary>3. 逻辑删除有什么坑？</summary>

唯一索引冲突（删除标记存 id + 联合唯一索引）、手写 XML 不会自动加 deleted = 0、表持续膨胀要归档。

</details>

## 动手任务

在 `PageDemo.java` 里实现 `restore(long id)`（恢复逻辑删除的数据），再模拟唯一索引冲突：表里有一行 username = bear 被逻辑删除，再插入 bear 时检查 `(username, deleted)` 是否重复。分别打印 deleted 存 1 和存 id 两种方案的结果。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我学了 MyBatis-Plus 分页和逻辑删除。请扮演面试官问我："一张 5000 万行的订单表，运营后台要支持按时间倒序翻页，怎么设计分页接口？"根据我的回答继续追问 3 轮，最后再给出评价和改进点。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 53 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day052](../Day052/README.md) ｜ [总目录](../INDEX.md) ｜ [Day054 →](../Day054/README.md)
