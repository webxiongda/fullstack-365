# Day 086 · 数据模型与索引设计

> 第 13 周 · Java 业务全栈闭环 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-03-16（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：根据真实查询模式设计联合索引，能用 EXPLAIN 证明走索引，并说清深分页和索引失效的坑

**为什么值得学**：后端最容易出事故的地方就是数据库；大厂面试必问 B+ 树、最左前缀、回表和慢 SQL 优化

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 联合索引的最左前缀原则是什么？
2. 什么是回表和覆盖索引？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| B+ 树 | InnoDB 的索引结构，非叶子节点只存键，叶子节点存数据并用链表相连 |
| 聚簇索引 | 主键索引的叶子节点就是整行数据，一张表只有一个 |
| 回表 | 普通索引查到主键后，再回主键索引取整行 |
| 覆盖索引 | 查询需要的列都在索引里，不用回表 |
| 最左前缀 | 联合索引 (a,b,c) 只能从 a 开始用，跳过 a 用不了 |

**结论**：索引不是越多越好，而是**按查询模式建**。先看 WHERE、ORDER BY、JOIN 的列，再看区分度，最后用 EXPLAIN 验证；每个索引都要算写入成本和存储成本。

#### 1. 从查询反推索引

高频查询是 `WHERE user_id = ? AND status = ? ORDER BY created_at DESC`，联合索引就应该是 `(user_id, status, created_at)`：等值列在前，排序列在后，范围列最后。这样能同时吃到过滤和排序，避免 filesort。

#### 2. EXPLAIN 看什么

- `type`：从 ALL 全表扫描变成 ref / range 才算用上索引。
- `key`：实际用了哪个索引；`rows`：预估扫描行数。
- `Extra`：出现 `Using filesort` 或 `Using temporary` 要警惕。
- `filtered`：过滤后剩余比例，太低说明区分度不够。

#### 3. 深分页

`LIMIT 1000000, 20` 会先扫 100 万行再丢掉。改成游标：`WHERE id < last_id ORDER BY id DESC LIMIT 20`；或者延迟关联：先用覆盖索引查出主键，再回表取 20 行。

#### 4. 索引失效的常见原因

对索引列做函数、隐式类型转换、前导模糊 `%xx`、OR 连接非索引列、联合索引跳过最左列、区分度极低的列单独建索引。写 SQL 时先想“这条能不能走索引”，再看 EXPLAIN。

**面试这样答：**我先按查询模式设计联合索引，等值列在前、排序列在后、范围列最后；用 EXPLAIN 看 type、key、rows 和 Extra，确认从全表扫描变成 range/ref 且没有 filesort。深分页用游标或延迟关联，避免 LIMIT 大偏移。索引不是越多越好，要算写入和存储成本。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day86Index.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 86        # 打开这一天
node study-days/day.js 86 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day86Index.java
```

### 分段参考（共 2 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～10 行

```java
public class Day86Index {
    static String recommend(String where, String orderBy) {
        if (where.contains("user_id") && where.contains("status") && orderBy.equals("created_at"))
            return "idx_user_status_created(user_id, status, created_at)";
        if (where.contains("tenant_id") && where.contains("created_at"))
            return "idx_tenant_created(tenant_id, created_at)";
        if (where.contains("order_no"))
            return "uk_order_no(order_no)";
        return "no index: 先补查询条件，避免全表扫描";
    }
```

#### 第 2 段 · 原文件第 12～18 行

```java
    public static void main(String[] args) {
        System.out.println("Q1 user_id + status ORDER BY created_at -> " + recommend("user_id = ? AND status = ?", "created_at"));
        System.out.println("Q2 tenant_id + created_at range -> " + recommend("tenant_id = ? AND created_at >= ?", "created_at"));
        System.out.println("Q3 order_no lookup -> " + recommend("order_no = ?", ""));
        System.out.println("deep page: WHERE id < ? ORDER BY id DESC LIMIT 20  -- 游标翻页");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
Q1 user_id + status ORDER BY created_at -> idx_user_status_created(user_id, status, created_at)
Q2 tenant_id + created_at range -> idx_tenant_created(tenant_id, created_at)
Q3 order_no lookup -> uk_order_no(order_no)
deep page: WHERE id < ? ORDER BY id DESC LIMIT 20  -- 游标翻页
```

## 自测题（先作答，再点开答案）

### 1. 先作答

联合索引 (user_id, status, created_at)，下面哪个查询用不上它？

- A. WHERE user_id = ? AND status = ?
- B. WHERE status = ? AND created_at &gt; ?
- C. WHERE user_id = ? ORDER BY created_at

<details><summary>答案与解析</summary>

**正确答案：B**。跳过最左列 user_id，联合索引用不了；这是最左前缀原则。

</details>

### 2. 先作答

EXPLAIN 的 type 是 ALL，说明什么？

- A. 用了覆盖索引
- B. 全表扫描
- C. 走了主键点查

<details><summary>答案与解析</summary>

**正确答案：B**。ALL 表示全表扫描，通常需要补索引或改查询。

</details>

### 3. 先作答

深分页 LIMIT 1000000, 20 最推荐的优化是？

- A. 加大 MySQL 内存
- B. 改成游标 WHERE id &lt; last_id 或延迟关联
- C. 把 LIMIT 改成 1000020

<details><summary>答案与解析</summary>

**正确答案：B**。游标或延迟关联避免扫大量无用行；单纯调大 LIMIT 没用。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 联合索引的最左前缀原则是什么？</summary>

联合索引 (a,b,c) 必须从 a 开始用；跳过 a 或对 a 做函数/隐式转换会导致索引失效。

</details>

<details><summary>2. 什么是回表和覆盖索引？</summary>

普通索引查到主键后再回主键索引取整行叫回表；查询列都在索引里、不用回表叫覆盖索引。

</details>

## 动手任务

1. 找一个你负责的慢查询，贴出 SQL 和 EXPLAIN。
2. 按查询模式设计一个联合索引，写清楚列顺序和理由。
3. 给出优化前后 RT 或扫描行数对比；如果没有环境，用今天代码的规则表模拟。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 MySQL 面试官。我给你一条 SQL 和 EXPLAIN（粘贴），一次只问一个问题：为什么没走索引、联合索引该怎么建、深分页怎么优化、索引的写入成本是什么。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 86 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day085](../Day085/README.md) ｜ [总目录](../INDEX.md) ｜ [Day087 →](../Day087/README.md)
