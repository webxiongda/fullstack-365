# Day 334 · 薄弱点补强（二）

> 第 48 周 · 投递与面试（一） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-11-19（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：补强 MySQL 索引与事务：说清回表、覆盖索引和索引失效，用版本链 + ReadView 模拟 RR 快照读，并演示“先读后写”为什么会丢更新

**为什么值得学**：MySQL 是数据库题里占比最大的一块，扣库存、改余额这类场景题几乎每场都有。答错丢失更新，面试官会直接怀疑你写过的业务代码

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
- `node study-days/day.js 334`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 334 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 334 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 334 天：薄弱点补强（二）」，阶段目标：补强 MySQL 索引与事务：说清回表、覆盖索引和索引失效，用版本链 + ReadView 模拟 RR 快照读，并演示“先读后写”为什么会丢更新。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. RC 和 RR 生成 ReadView 的时机？
2. 什么是丢失更新？怎么避免？
3. 索引失效的常见原因？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

先说结论：**普通 SELECT 是快照读，UPDATE 是当前读**。在 Java 里“先查出来、算好再写回”，两个事务会读到同一个旧值，后写的覆盖先写的，这就是丢失更新。

**索引部分：五句要能闭卷说出来**

| 问题 | 一句话答案 |
| --- | --- |
| 为什么用 B+ 树 | 矮胖，三层能存千万级数据，一次查询 3 次 IO；叶子节点有序且相连，范围查询快 |
| 聚簇索引和二级索引 | 聚簇索引叶子存整行；二级索引叶子存主键，查其他列要回表 |
| 覆盖索引 | 要查的列都在索引里，不用回表，EXPLAIN 的 Extra 显示 Using index |
| 最左前缀 | 联合索引 (a,b,c) 按 a、b、c 排序；遇到范围条件，后面的列不能再定位，只能靠索引下推过滤 |
| 索引失效常见原因 | 对列用函数、隐式类型转换（varchar 列传数字）、like 前导 %、OR 里有一边没索引、优化器估算全表扫更快 |

**为什么 varchar 列不加引号会失效**：字符串和数字比较时，MySQL 按数字比较，要把每一行的 phone 都转成数字再比，相当于写了 `WHERE CAST(phone AS 数字) = 13812345678`。索引里存的是按字符串排好序的原值，转换后的值没有索引可用，只能全表逐行转换。反过来，数字列传字符串参数，转换的是参数这一侧，索引照常能用。

排查慢 SQL 看 EXPLAIN 的四列：`type`（ALL 是全表扫）、`key`（实际用了哪个索引）、`rows`（预估扫描行数）、`Extra`（Using filesort、Using temporary 要警惕）。

**事务部分**：ACID 各靠什么保证——原子性靠 undo log 回滚；持久性靠 redo log；隔离性靠锁和 MVCC；一致性是目标，由前三者共同保证。

**MVCC 怎么工作**：每行数据有一条版本链，每个版本记着是哪个事务改的。读的时候拿一个 ReadView（快照：当时有哪些事务还没提交），沿版本链找第一个“对我可见”的版本。

- RC（读已提交）：**每次 SELECT** 都生成新的 ReadView，所以能读到别人刚提交的数据。
- RR（可重复读，MySQL 默认）：**事务里第一次 SELECT** 时生成，之后复用，所以前后读到的一样。

**扣库存的三种写法**（今天的代码逐一模拟）

| 写法 | 结果 | 原因 |
| --- | --- | --- |
| SELECT stock，Java 里减 1，UPDATE SET stock = 9 | 卖 2 件只扣 1 件 | 两个事务快照读都读到 10，后写覆盖先写 |
| UPDATE SET stock = stock - 1 WHERE id = ? AND stock > 0 | 正确 | UPDATE 是当前读并加行锁，第二个事务等第一个提交后读到 9 |
| 乐观锁：UPDATE ... SET version = version + 1 WHERE version = ? | 后到的影响 0 行 | 看影响行数，0 行就重试或提示 |

前端类比：两个标签页同时打开同一份表单，都基于旧数据修改，后保存的覆盖先保存的。乐观锁就是保存时带上版本号，版本对不上就提示“数据已被修改”。

**死锁**：两个事务按相反顺序锁两行。预防：固定加锁顺序（比如按 id 升序）、事务尽量短、批量更新前先排序。出现后 InnoDB 会回滚代价小的那个，业务要能重试。

**面试这样答：**（“扣库存怎么保证不出错”）“不能先 SELECT 再在代码里算好写回，因为 RR 下普通 SELECT 是快照读，两个事务会读到同一个库存，后写的覆盖先写的。我用的是一条原子 SQL：UPDATE 库存减一，WHERE 带上库存大于零，UPDATE 是当前读并加行锁，然后看影响行数，0 行就是库存不足。并发特别高的商品会先在 Redis 里预扣，再异步落库，数据库这条条件更新作为最后一道兜底。”

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MvccLostUpdate.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 334        # 打开这一天
node study-days/day.js 334 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MvccLostUpdate.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～7 行

```java
// MySQL 补强：用版本链 + ReadView 模拟 RR 下的快照读，再看"先读后写"为什么会丢更新
public class MvccLostUpdate {
    record Version(int value, int trxId) {}                    // 每次修改留一个版本，记下是哪个事务改的
    static final Deque<Version> chain = new ArrayDeque<>();    // 版本链，头部最新
    static final Set<Integer> active = new HashSet<>();        // 还没提交的事务
```

#### 第 3 段 · 原文件第 9～15 行

```java
    record ReadView(Set<Integer> activeIds, int maxId) {       // 快照：创建时有哪些事务没提交
        boolean visible(int trxId, int self) {
            return trxId == self || (trxId < maxId && !activeIds.contains(trxId));
        }
    }
    static int nextTrx = 100;
    static ReadView view() { return new ReadView(new HashSet<>(active), nextTrx); }
```

#### 第 4 段 · 原文件第 17～22 行

```java
    static int snapshotRead(ReadView rv, int self) {           // 普通 SELECT：沿版本链找第一个可见的
        for (Version v : chain) if (rv.visible(v.trxId, self)) return v.value;
        throw new IllegalStateException("无可见版本");
    }
    static int currentRead() { return chain.peekFirst().value; } // UPDATE / FOR UPDATE：读最新已提交值（真实 MySQL 还会加锁等待）
    static void write(int value, int trxId) { chain.addFirst(new Version(value, trxId)); }
```

#### 第 5 段 · 原文件第 24～28 行

```java
    public static void main(String[] args) {
        write(10, 1);                                          // 初始库存 10
        int a = nextTrx++, b = nextTrx++;                      // 事务 A=100、B=101 同时开始
        active.add(a); active.add(b);
        ReadView rvA = view(), rvB = view();                   // RR：第一次读时生成 ReadView，整个事务复用
```

#### 第 6 段 · 原文件第 30～35 行

```java
        // 写法一：先 SELECT 再 UPDATE stock = ?（在 Java 里算好再写回）
        int readA = snapshotRead(rvA, a), readB = snapshotRead(rvB, b);
        write(readA - 1, a); active.remove(a);                 // A 写 9 并提交
        System.out.println("A 提交后，B 的快照读仍是：" + snapshotRead(rvB, b));
        write(readB - 1, b); active.remove(b);                 // B 也写 9
        System.out.println("写法一 卖出 2 件，库存 = " + currentRead() + "（丢了一次更新）");
```

#### 第 7 段 · 原文件第 37～43 行

```java
        // 写法二：UPDATE stock = stock - 1 WHERE stock > 0，用的是当前读
        chain.clear(); write(10, 1);
        int c = nextTrx++, d = nextTrx++;
        active.add(c); active.add(d);
        write(currentRead() - 1, c); active.remove(c);
        write(currentRead() - 1, d); active.remove(d);
        System.out.println("写法二 卖出 2 件，库存 = " + currentRead());
```

#### 第 8 段 · 原文件第 45～52 行

```java
        // 写法三：乐观锁 UPDATE ... SET stock=?, version=version+1 WHERE version=?，看影响行数
        int stock = 10, version = 0;
        int vA = version, vB = version;                       // A、B 读到同一个版本 0
        int rowsA = (vA == version) ? 1 : 0; if (rowsA == 1) { stock--; version++; }
        int rowsB = (vB == version) ? 1 : 0; if (rowsB == 1) { stock--; version++; }
        System.out.println("写法三 A 影响 " + rowsA + " 行，B 影响 " + rowsB + " 行（B 需要重试），库存 = " + stock);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
A 提交后，B 的快照读仍是：10
写法一 卖出 2 件，库存 = 9（丢了一次更新）
写法二 卖出 2 件，库存 = 8
写法三 A 影响 1 行，B 影响 0 行（B 需要重试），库存 = 9
```

## 自测题（先作答，再点开答案）

### 1. 先作答

RR 隔离级别下，事务 B 第一次 SELECT 读到 stock=10；随后事务 A 把它改成 9 并提交。B 再普通 SELECT 一次，读到？

- A. 9
- B. 10
- C. 报错

<details><summary>答案与解析</summary>

**正确答案：B**。RR 在第一次读时生成 ReadView 并复用，A 的版本对 B 不可见。如果是 RC 就会读到 9。

</details>

### 2. 先作答

接着上题，B 执行 UPDATE t SET stock = stock - 1 WHERE id = 1，结果 stock 是？

- A. 9
- B. 8
- C. 不变

<details><summary>答案与解析</summary>

**正确答案：B**。UPDATE 是当前读，读的是最新已提交的 9，减 1 得 8。这就是“快照读和当前读结果不一致”。

</details>

### 3. 先作答

phone 是 varchar 列且有索引，WHERE phone = 13812345678（不加引号）会怎样？

- A. 正常走索引
- B. 发生隐式类型转换，对列做了转换，索引失效
- C. 语法错误

<details><summary>答案与解析</summary>

**正确答案：B**。MySQL 把字符串列转成数字再比较，等于对列用了函数。传参要和列类型一致。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. RC 和 RR 生成 ReadView 的时机？</summary>

RC 每次 SELECT 生成新的；RR 在事务第一次 SELECT 时生成并一直复用。

</details>

<details><summary>2. 什么是丢失更新？怎么避免？</summary>

两个事务读到同一旧值，各自算好写回，后写覆盖先写。用 SET n = n - 1 的原子更新（当前读 + 行锁）或乐观锁版本号。

</details>

<details><summary>3. 索引失效的常见原因？</summary>

对列用函数、隐式类型转换、like 前导 %、OR 一边无索引、不满足最左前缀。

</details>

## 动手任务

① 运行 `MvccLostUpdate.java`，再加一段：把隔离级别改成 RC（B 每次读都重新生成 ReadView），预测“A 提交后 B 的快照读”会变成多少。② 在本地 MySQL 开两个终端各起一个事务，亲手复现写法一的丢失更新（没有 MySQL 环境就写出两个终端的执行顺序）。③ 检查你项目里所有改金额 / 库存的 SQL，标出有没有“先查后写”的写法。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是百度的数据库面试官。请围绕“下单扣库存”出题：先问我怎么写 SQL，然后依次追问 MVCC、快照读和当前读的区别、乐观锁和悲观锁怎么选、死锁怎么预防。每次只问一个问题，我答错时只提示我该从哪个方向想，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 334 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day333](../Day333/README.md) ｜ [总目录](../INDEX.md) ｜ [Day335 →](../Day335/README.md)
