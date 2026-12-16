# Day 003 · 包装类、自动装箱与 NPE

> 第 1 周 · Java 语法速通（对照 TS） ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2026-12-23（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：彻底分清 == 和 equals，理解 String 不可变和 StringBuilder

**为什么值得学**：字符串比较写错是后端新人最常见的 bug；"String 为什么不可变"是面试高频题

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
- `node study-days/day.js 3`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 3 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 3 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 3 天：包装类、自动装箱与 NPE」，阶段目标：彻底分清 == 和 equals，理解 String 不可变和 StringBuilder。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. == 和 equals 的区别？
2. String 为什么设计成不可变？
3. String / StringBuilder / StringBuffer 区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| NPE | NullPointerException，对 null 调方法时抛出，类似 JS 的 Cannot read properties of null |
| 常量池 | JVM 存字符串字面量的公共区域，相同字面量只存一份 |
| 文本块 """ | Java 15+ 的多行字符串，类似 JS 的模板字符串但不能插值 |
| formatted / %s %d | 按占位符填值，%s 填字符串、%d 填整数，类似 util.format |
| 线程安全 | 多个线程同时用也不会出错；JS 单线程基本不用操心 |
| hashCode | 对象算出的一个整数"指纹"，HashMap 靠它快速定位；第 12 天细讲 |
| HashMap | 键值对容器，相当于 JS 的 Map；第 4 天会用到 |

- `==`：基本类型比值，引用类型比**地址**。
- `equals()`：比内容。字符串比较一律用 equals。
- 字符串字面量放在**常量池**，相同字面量共用一个对象；`new String()` 一定创建新对象。
- String 不可变：`s.toUpperCase()` 返回新字符串，s 本身不变。`trim()`、`strip()`、`replace()`、`substring()` 等所有"修改"方法都一样，必须写 `s = s.trim()` 接住返回值。
- **+ 从左到右算，遇到字符串后变拼接**：`1 + 2 + "3"` 先算 1+2=3 再拼成 "33"；`"3" + 1 + 2` 是 "312"。想先算数字就加括号：`"3" + (1 + 2)` 得 "33"。规则和 JS 一样。
- 循环拼接用 `StringBuilder`，避免每次拼接都创建新对象。
- 防 NPE 写法：`"admin".equals(role)`，常量放前面。

**String 为什么不可变**：常量池复用省内存；天然线程安全；hashCode 可缓存，适合做 HashMap 的 key；作为类名、URL、密码参数时不会被篡改。

#### String 常用方法（对照 JS）

| Java | JS | 注意 |
| --- | --- | --- |
| `s.length()` | `s.length` | Java 是方法，要加括号 |
| `s.charAt(0)` | `s[0]` | 返回 char，不是 String |
| `s.substring(1, 3)` | `s.slice(1, 3)` | 左闭右开，不支持负数下标 |
| `s.contains("a")` | `s.includes("a")` |  |
| `s.strip()` | `s.trim()` | Java 11+，能去掉全角空格；老的 trim 只去 ASCII 空白 |
| `s.isBlank()` | `!s.trim()` | 全是空白返回 true |
| `"ab".repeat(2)` | `"ab".repeat(2)` | 一样 |
| `"a,b,,c".split(",")` | 同 | 结果长度 4；但**末尾**的空串会被丢掉 |
| `String.join("-", list)` | `arr.join("-")` |  |

#### 为什么 == 有时也"碰巧对"

字面量 `"hello"` 在编译期就放进常量池，两个变量拿到同一个对象，所以 `==` 为 true。但从数据库、接口、用户输入拿到的字符串都是运行时新建的对象，`==` 必然是 false。**测试时能过、线上出错**，这就是它危险的地方。

#### 比较时防 NPE

- `"admin".equals(role)`：常量放前面，role 为 null 也安全。
- `Objects.equals(a, b)`：两边都可能为 null 时用它，`Objects.equals(null, null)` 为 true。

**面试这样答：**== 对引用类型比较的是地址，equals 比较内容，String 重写了 equals。字面量在常量池里复用，new String 一定创建新对象。String 不可变，好处是常量池复用、线程安全、hashCode 可缓存，适合做 HashMap 的 key。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `StringDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 3        # 打开这一天
node study-days/day.js 3 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java StringDemo.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～8 行

```java
public class StringDemo {
    public static void main(String[] args) {
        String a = "hello";
        String b = "hello";
        String c = new String("hello");
        System.out.println(a == b);
        System.out.println(a == c);
        System.out.println(a.equals(c));
```

#### 第 2 段 · 原文件第 10～14 行

```java
        String s = "Java";
        s.toUpperCase();
        System.out.println(s);
        s = s.toUpperCase();
        System.out.println(s);
```

#### 第 3 段 · 原文件第 16～20 行

```java
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 3; i++) {
            sb.append(i).append(",");
        }
        System.out.println(sb.toString());
```

#### 第 4 段 · 原文件第 22～27 行

```java
        String json = """
                {"name": "%s", "age": %d}
                """.formatted("Bear", 28);
        System.out.print(json);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
true
false
true
Java
JAVA
0,1,2,
{"name": "Bear", "age": 28}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
String a = "hi";
String b = new String("hi");
System.out.println(a == b);
```

- A. true
- B. false

<details><summary>答案与解析</summary>

**正确答案：B**。new 一定创建新对象，== 比较地址。

</details>

### 2. 看代码，猜输出

```python
String s = " java ";
s.trim();
System.out.println("[" + s + "]");
```

- A. [java]
- B. [ java ]

<details><summary>答案与解析</summary>

**正确答案：B**。String 不可变，trim 的返回值没接收。

</details>

### 3. 先作答

System.out.println(1 + 2 + "3" + 4 + 5);

- A. 12345
- B. 3345
- C. 339
- D. 15

<details><summary>答案与解析</summary>

**正确答案：B**。从左到右：1+2=3，3+"3"="33"，之后都是字符串拼接。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. == 和 equals 的区别？</summary>

== 对引用类型比地址；equals 比内容（String 已重写）。

</details>

<details><summary>2. String 为什么设计成不可变？</summary>

常量池复用、线程安全、hashCode 可缓存、安全性。

</details>

<details><summary>3. String / StringBuilder / StringBuffer 区别？</summary>

String 不可变；StringBuilder 可变、非线程安全、快；StringBuffer 方法加了 synchronized，线程安全、慢。

</details>

## 动手任务

写 `Mask.java`：实现 `static String maskPhone(String phone)`，把 13812345678 变成 138****5678。phone 为 null 或长度不是 11 时原样返回。用 StringBuilder 或 substring 都行。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
请用"苏格拉底式提问"帮我理解 Java 字符串常量池：不要直接讲答案，通过一连串问题引导我自己说出 a == b 为 true、a == c 为 false 的原因。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 3 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day002](../Day002/README.md) ｜ [总目录](../INDEX.md) ｜ [Day004 →](../Day004/README.md)
