# Day 002 · 基本类型、String 与 equals

> 第 1 周 · Java 语法速通（对照 TS） ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2026-12-22（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握 8 种基本类型，踩一遍整数除法、溢出、浮点精度的坑

**为什么值得学**：金额、时间戳、ID 的类型选错是线上事故高发区；面试常考基本类型和精度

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
- `node study-days/day.js 2`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 2 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 2 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 2 天：基本类型、String 与 equals」，阶段目标：掌握 8 种基本类型，踩一遍整数除法、溢出、浮点精度的坑。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Java 的 8 种基本类型？
2. 金额为什么不能用 double？怎么存？
3. Integer.MAX_VALUE + 1 等于多少？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 类型 | 大小 | 常用场景 |
| --- | --- | --- |
| **int** | 4 字节，约 ±21 亿 | 数量、状态码 |
| **long** | 8 字节，字面量加 L | ID、时间戳、金额（分） |
| **double** | 8 字节 | 科学计算，**不能用于金额** |
| **boolean** | - | 开关 |
| char | 2 字节，单引号 | 单个字符 |
| byte / short / float | 1 / 2 / 4 字节 | 很少用 |

- 两个 int 相除结果还是 int：`5 / 2 == 2`。
- int 和 double 混合运算时，int 先提升为 double，结果是 double：`2 * 2.0` 得 `4.0`，打印时带 .0。
- int 溢出**不报错**，静默变成负数。
- **先算右边，再赋值**：`long t = 2147483647 + 1;` 右边两个都是 int，先按 int 算并溢出成 -2147483648，再存进 long，赋给 long 救不回来。要写成 `2147483647L + 1`，让右边按 long 算。
- **char 参与运算会提升为 int**：char 本质是字符编码数字，`'a'` 是 97、`'A'` 是 65，所以 `'a' + 1` 得 98 而不是 "b"；想要字符要强转 `(char) ('a' + 1)`。JS 里 `'a' + 1` 是字符串拼接 "a1"，别混。
- `var` 只是类型推断，推断完类型固定，和 JS 的 var 无关。
- `final` 相当于 const：变量不能再赋值；如果它指向数组或对象，里面的内容仍然能改（和 JS 的 const 一样）。

#### 类型转换：小转大自动，大转小要强转

| 写法 | 结果 | 说明 |
| --- | --- | --- |
| `long x = 5;` | 5 | int 自动变 long，不会丢数据 |
| `(int) 3.9` | 3 | 直接砍掉小数，不是四舍五入 |
| `(int) -3.9` | -3 | 向 0 截断 |
| `(byte) 200` | -56 | 超出 byte 范围，只保留低 8 位 |
| `-10 % 3` | -1 | 取余的正负跟被除数走 |
| `7 / -2` | -3 | 整数除法向 0 截断，JS 的 Math.floor 会得到 -4 |

#### 溢出怎么防

- 可能超过 21 亿的值直接用 long：订单金额（分）、毫秒时间戳、自增 ID。
- 需要发现溢出时用 `Math.addExact(a, b)`，溢出会抛 `ArithmeticException: integer overflow`，不会悄悄变负数。
- 金额用 `BigDecimal` 时**一定用字符串构造**：`new BigDecimal("0.1")` 是精确的 0.1，`new BigDecimal(0.1)` 得到的是 0.1000000000000000055…

和 JS 对比：JS 只有一种 number（64 位浮点），整数超过 253 才丢精度；Java 把整数和小数分成不同类型，换来性能和明确性，代价是你要自己选对类型。

**面试这样答：**Java 有 8 种基本类型：byte、short、int、long、float、double、boolean、char。整数默认 int，两个 int 相除会截断小数，超出范围会静默溢出；金额不能用 double，要用 BigDecimal 或 long 存分。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Basics.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 2        # 打开这一天
node study-days/day.js 2 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Basics.java
```

### 分段参考（共 2 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～16 行

```java
public class Basics {
    public static void main(String[] args) {
        System.out.println(5 / 2);
        System.out.println(5 / 2.0);
        int max = Integer.MAX_VALUE;
        System.out.println(max + 1);
        long big = 3_000_000_000L;
        System.out.println(big);
        System.out.println(0.1 + 0.2);
        char c = 'A';
        System.out.println(c + 1);
        System.out.println((char) (c + 1));
        var name = "Bear";
        var age = 28;
        System.out.println(name + " " + age);
    }
```

#### 第 2 段 · 原文件第 17 行

```java
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
2
2.5
-2147483648
3000000000
0.30000000000000004
66
B
Bear 28
```

## 自测题（先作答，再点开答案）

### 1. 先作答

System.out.println(7 / 2);

- A. 3.5
- B. 3
- C. 4

<details><summary>答案与解析</summary>

**正确答案：B**。整数除法直接截断小数。

</details>

### 2. 看代码，猜输出

```python
long t = 2147483647 + 1;
System.out.println(t);
```

- A. 2147483648
- B. -2147483648
- C. 编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。右边先按 int 计算并溢出，再赋给 long。要写成 2147483647L + 1。

</details>

### 3. 看代码，猜输出

```python
char c = 'a';
System.out.println(c + 1);
```

- A. b
- B. 98
- C. a1

<details><summary>答案与解析</summary>

**正确答案：B**。char 参与运算会提升为 int，'a' 是 97。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Java 的 8 种基本类型？</summary>

byte、short、int、long、float、double、boolean、char。

</details>

<details><summary>2. 金额为什么不能用 double？怎么存？</summary>

浮点有精度误差（0.1+0.2≠0.3）。用 BigDecimal（字符串构造）或 long 存分。

</details>

<details><summary>3. Integer.MAX_VALUE + 1 等于多少？</summary>

-2147483648，静默溢出不报错。

</details>

## 动手任务

写 `Price.java`：商品单价 19.9 元，买 3 件，分别用 double 和 long（分）计算总价并打印，观察差别。再用 `new java.math.BigDecimal("19.9")` 算一遍。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Java 基本类型。请出 3 道"猜输出"题考我（涉及溢出、整数除法、类型转换），一次一道，我答完你再揭晓答案并解释。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 2 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day001](../Day001/README.md) ｜ [总目录](../INDEX.md) ｜ [Day003 →](../Day003/README.md)
