# Day 043 · 建表、数据类型与约束

> 第 7 周 · MySQL 基础与索引 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-01（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能写出符合规范的建库建表语句，为每个字段选对类型，知道 utf8mb4、DECIMAL、DATETIME 的坑

**为什么值得学**：表结构一旦上线很难改，类型选错（金额用 DOUBLE、昵称存不了 emoji）是真实线上问题；建表规范是面试和代码评审的基本功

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
- `node study-days/day.js 43`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 43 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 43 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 43 天：建表、数据类型与约束」，阶段目标：能写出符合规范的建库建表语句，为每个字段选对类型，知道 utf8mb4、DECIMAL、DATETIME 的坑。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 金额用什么类型？为什么？
2. utf8 和 utf8mb4 的区别？
3. DATETIME 和 TIMESTAMP 怎么选？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| InnoDB | MySQL 默认存储引擎，支持事务和行锁 |
| COLLATE utf8mb4_0900_ai_ci | 排序比较规则：ai 不区分重音，ci 不区分大小写 |
| AUTO_INCREMENT | 插入时自动 +1 的主键 |
| UNIQUE KEY | 唯一约束，这一列不能出现重复值 |
| 雪花 ID | 见第 32 天：时间戳 + 机器号 + 序号拼成的 64 位 ID |
| codePoint | Unicode 码点，一个字符的编号，emoji 超出 3 字节范围 |

#### 核心讲解

先说结论：**字符集一律 utf8mb4，金额用 DECIMAL，主键用 BIGINT，每个字段 NOT NULL 加默认值和注释**。前端类比：建表就是给后端数据写 TS 类型，只是类型更细，还管着存储空间。

| 场景 | 类型 | 说明 |
| --- | --- | --- |
| 主键 / ID | BIGINT UNSIGNED | 8 字节。INT 最大约 21 亿，订单表几年就用完 |
| 状态、年龄 | TINYINT | 1 字节，-128～127，加 UNSIGNED 是 0～255 |
| 金额 | DECIMAL(10,2) | 精确小数，总 10 位、小数 2 位。DOUBLE 有精度误差 |
| 手机号 | CHAR(11) | 定长；数字开头的 0 不会丢，不要用 INT 存 |
| 昵称、标题 | VARCHAR(n) | 变长，**n 是字符数**不是字节数 |
| 文章正文 | TEXT | 大文本，不参与常用查询，尽量拆到单独的表 |
| 时间 | DATETIME | 范围到 9999 年，不随时区变。TIMESTAMP 只到 2038 年，会按会话时区转换 |

- **utf8 不是真的 UTF-8**：MySQL 的 utf8 是 utf8mb3 的别名，每个字符最多 3 字节，emoji 要 4 字节，插入会报 Incorrect string value。MySQL 8 默认已经是 utf8mb4。
- **INT(11) 的 11 只是显示宽度**，不影响能存多大，8.0.17 起已废弃。
- **严格模式**（sql_mode 包含 STRICT_TRANS_TABLES，8.0 默认开启）：超长、越界直接报错。关掉后会静默截断，只给一个警告，更危险。注意 **DECIMAL 小数位多了不算越界**：19.995 存进 DECIMAL(10,2) 会四舍五入成 20.00，严格模式下也不报错，只产生一条 Note 级提示（SHOW WARNINGS 能看到）；整数部分超出范围才报错。
- **为什么 NOT NULL**：NULL 让比较和统计变复杂（下一课会看到 NULL 的坑），也会让索引和统计多一些特殊处理。

```
CREATE DATABASE IF NOT EXISTS fs365
  DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE fs365;

CREATE TABLE user (
  id          BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT COMMENT '主键',
  nickname    VARCHAR(32)      NOT NULL DEFAULT '' COMMENT '昵称',
  phone       CHAR(11)         NOT NULL COMMENT '手机号',
  age         TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '年龄',
  balance     DECIMAL(10,2)    NOT NULL DEFAULT 0.00 COMMENT '余额（元）',
  is_deleted  TINYINT          NOT NULL DEFAULT 0 COMMENT '逻辑删除 0 否 1 是',
  create_time DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  update_time DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_phone (phone)
) ENGINE=InnoDB COMMENT='用户表';

ALTER TABLE user ADD COLUMN avatar VARCHAR(255) NOT NULL DEFAULT '' COMMENT '头像' AFTER nickname;
SHOW CREATE TABLE user;
```

今天的代码用 Java 模拟了严格模式下 MySQL 对每一列的检查，报错信息和 MySQL 的错误码一致，可以对照着记。

**面试这样答：**建表时我会统一用 InnoDB 和 utf8mb4，因为 MySQL 的 utf8 只支持 3 字节，存不了 emoji。主键用 BIGINT 自增或雪花 ID，金额用 DECIMAL 避免精度问题，手机号用 CHAR 不用 INT，时间用 DATETIME 避免 2038 问题。字段尽量 NOT NULL 加默认值和注释，表里必备 create_time、update_time，删除用 is_deleted 逻辑删除。数据库开启严格模式，超长或越界直接报错，不让数据被静默截断。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ColumnTypes.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 43        # 打开这一天
node study-days/day.js 43 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ColumnTypes.java
```

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```java
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.util.*;
```

#### 第 2 段 · 原文件第 6～8 行

```java
public class ColumnTypes {
    // 模拟 MySQL 严格模式（STRICT_TRANS_TABLES）下，INSERT 时对每一列的检查
    record Column(String name, String type, int len, int scale, String charset) {}
```

#### 第 3 段 · 原文件第 10～25 行

```java
    static String check(Column c, Object v) {
        switch (c.type()) {
            case "TINYINT_UNSIGNED", "INT" -> {
                long n = ((Number) v).longValue();
                long min = c.type().equals("INT") ? Integer.MIN_VALUE : 0;
                long max = c.type().equals("INT") ? Integer.MAX_VALUE : 255;
                if (n < min || n > max) return "ERROR 1264 Out of range value for column '" + c.name() + "'";
                return "OK " + n;
            }
            case "VARCHAR" -> {
                String s = (String) v;
                int chars = s.codePointCount(0, s.length()); // VARCHAR(n) 的 n 是字符数，不是字节数
                if (chars > c.len()) return "ERROR 1406 Data too long for column '" + c.name() + "'";
                // utf8（utf8mb3）每个字符最多 3 字节，存不下 4 字节的 emoji
                boolean has4Byte = s.codePoints().anyMatch(cp -> cp > 0xFFFF);
                if (c.charset().equals("utf8") && has4Byte) return "ERROR 1366 Incorrect string value for column '" + c.name() + "'";
```

#### 第 4 段 · 原文件第 26～36 行

```java
                return "OK " + chars + " 个字符 / " + s.getBytes(StandardCharsets.UTF_8).length + " 字节";
            }
            case "DECIMAL" -> {
                // DECIMAL(10,2)：总共 10 位，小数 2 位，多出的小数四舍五入，精确存储
                BigDecimal d = new BigDecimal(v.toString()).setScale(c.scale(), RoundingMode.HALF_UP);
                if (d.precision() - d.scale() > c.len() - c.scale()) return "ERROR 1264 Out of range value for column '" + c.name() + "'";
                return "OK " + d.toPlainString();
            }
            default -> { return "未知类型"; }
        }
    }
```

#### 第 5 段 · 原文件第 38～43 行

```java
    public static void main(String[] args) {
        Column age = new Column("age", "TINYINT_UNSIGNED", 0, 0, "");
        Column nick = new Column("nickname", "VARCHAR", 4, 0, "utf8mb4");
        Column oldNick = new Column("nickname", "VARCHAR", 4, 0, "utf8");
        Column price = new Column("price", "DECIMAL", 10, 2, "");
        Column views = new Column("views", "INT", 0, 0, "");
```

#### 第 6 段 · 原文件第 45～57 行

```java
        System.out.println("age 18          → " + check(age, 18));
        System.out.println("age 300         → " + check(age, 300));
        System.out.println("age -1          → " + check(age, -1));
        System.out.println("nickname 张小明  → " + check(nick, "张小明"));
        System.out.println("nickname 小熊😀  → " + check(nick, "小熊😀"));
        System.out.println("utf8 表存 😀     → " + check(oldNick, "小熊😀"));
        System.out.println("nickname 太长了啊啊 → " + check(nick, "太长了啊啊"));
        System.out.println("price 19.995    → " + check(price, 19.995));
        System.out.println("price 123456789 → " + check(price, 123456789));
        System.out.println("views 30 亿     → " + check(views, 3_000_000_000L));
        System.out.println("对比 DOUBLE     → " + (0.1 + 0.2));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
age 18          → OK 18
age 300         → ERROR 1264 Out of range value for column 'age'
age -1          → ERROR 1264 Out of range value for column 'age'
nickname 张小明  → OK 3 个字符 / 9 字节
nickname 小熊😀  → OK 3 个字符 / 10 字节
utf8 表存 😀     → ERROR 1366 Incorrect string value for column 'nickname'
nickname 太长了啊啊 → ERROR 1406 Data too long for column 'nickname'
price 19.995    → OK 20.00
price 123456789 → ERROR 1264 Out of range value for column 'price'
views 30 亿     → ERROR 1264 Out of range value for column 'views'
对比 DOUBLE     → 0.30000000000000004
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
CREATE TABLE t (name VARCHAR(4)) CHARSET utf8mb4;
INSERT INTO t VALUES ('张小明');
严格模式下结果？
```

- A. 报错，3 个汉字是 9 字节，超过 4
- B. 成功，VARCHAR(4) 是 4 个字符

<details><summary>答案与解析</summary>

**正确答案：B**。VARCHAR(n) 的 n 是字符数。3 个汉字是 3 个字符。

</details>

### 2. 先作答

表的字符集是 utf8，插入昵称"小熊😀"

- A. 成功
- B. Incorrect string value 报错
- C. 自动转成 utf8mb4

<details><summary>答案与解析</summary>

**正确答案：B**。utf8 是 utf8mb3，最多 3 字节一个字符，emoji 需要 4 字节。

</details>

### 3. 先作答

price DECIMAL(10,2) 插入 19.995，存进去的是？

- A. 19.99
- B. 20.00
- C. 19.995

<details><summary>答案与解析</summary>

**正确答案：B**。小数位超出时四舍五入到 2 位，19.995 进位成 20.00。严格模式也不报错，只有一条 Note 提示；整数部分超出才报错。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 金额用什么类型？为什么？</summary>

DECIMAL(M,D)，精确存储；FLOAT / DOUBLE 是二进制浮点，有精度误差。也可以用 BIGINT 存分。

</details>

<details><summary>2. utf8 和 utf8mb4 的区别？</summary>

MySQL 的 utf8 是 utf8mb3，最多 3 字节，存不了 emoji；utf8mb4 才是完整的 UTF-8。

</details>

<details><summary>3. DATETIME 和 TIMESTAMP 怎么选？</summary>

DATETIME 范围到 9999 年、不随时区变；TIMESTAMP 4 字节只到 2038 年，按会话时区转换。一般用 DATETIME。

</details>

## 动手任务

给 140 万用户业务项目设计两张表：`document`（文档：标题、来源 URL、文件大小、状态、上传人）和 `chunk`（切片：所属文档 id、序号、内容、token 数）。写出完整的 CREATE TABLE 语句，每个字段说明为什么选这个类型。有 MySQL 的话执行一次 `SHOW CREATE TABLE` 确认。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我设计了两张 MySQL 表（粘贴在下面）。请按阿里巴巴 Java 开发手册的建表规约逐个字段检查：类型是否合适、是否该 NOT NULL、缺不缺必备字段、命名是否规范。只指出问题和原因，不要直接给我改好的 SQL：
（粘贴 CREATE TABLE）
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 43 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day042](../Day042/README.md) ｜ [总目录](../INDEX.md) ｜ [Day044 →](../Day044/README.md)
