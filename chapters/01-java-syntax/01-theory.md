# 01 Java 语法速通 理论文档

> 写给有 JS/TS 经验的人。你已经会编程，这一章只学"Java 和 JS 不一样的地方"。
> 预计 8 小时（约 8 天）。环境：本机 JDK 21 + Maven 已装好。

## 核心概念

### 1. Java 是怎么跑起来的

```
Hello.java  --javac 编译-->  Hello.class（字节码）  --JVM 执行-->  结果
```

| 名词 | 是什么 | 前端类比 |
|------|-------|---------|
| JVM | Java 虚拟机，执行字节码 | V8 引擎 |
| JRE | JVM + 运行时标准库 | Node.js 运行时 |
| JDK | JRE + 编译器 javac + 调试等工具 | Node.js + tsc + 各种 CLI |

关键差异：JS 是边解释边 JIT，类型错误运行时才暴露；Java **先编译**，类型错误编译期就报出来，类似开了 `strict` 的 TypeScript，而且不能用 `any` 绕过。

### 2. 一切代码都在类里

```java
public class Hello {                              // 文件名必须叫 Hello.java
    public static void main(String[] args) {      // 程序入口
        System.out.println("Hello Java");         // 相当于 console.log
    }
}
```

- `public class` 的类名必须和文件名一致。
- 没有"顶层函数"，函数叫**方法**，必须写在类里。
- `static` 表示属于类本身，不需要 `new` 就能调用，类似 JS 的 `static` 方法。

### 3. 类型系统：基本类型 vs 引用类型

**8 种基本类型**（存的是值本身）：

| 类型 | 大小 | 范围 / 说明 | JS 对应 |
|------|-----|-----------|--------|
| byte | 1 字节 | -128 ~ 127 | - |
| short | 2 字节 | 约 ±3.2 万 | - |
| **int** | 4 字节 | 约 ±21 亿，最常用 | number |
| **long** | 8 字节 | 超大整数，字面量加 `L` | number / bigint |
| float | 4 字节 | 单精度，加 `f` | - |
| **double** | 8 字节 | 双精度，和 JS number 精度一样 | number |
| **boolean** | - | true / false | boolean |
| char | 2 字节 | 单个字符，用单引号 `'A'` | - |

**引用类型**：String、数组、所有类的对象。变量里存的是"对象的地址"，和 JS 的对象引用一样。

每个基本类型都有对应的**包装类**：`int → Integer`、`long → Long`、`double → Double`、`boolean → Boolean`、`char → Character`。集合（List、Map）里只能放包装类，基本类型和包装类之间会**自动装箱 / 拆箱**。

### 4. 变量声明

```java
int age = 28;              // 显式类型
var name = "Bear";         // 类型推断（Java 10+），只能用于局部变量，类似 TS 的类型推断
final int MAX = 100;       // 不可重新赋值，类似 const
```

- `var` 不是 JS 的 `var`。它只是让编译器推断类型，推断后类型就固定了，不能再赋其他类型的值。
- `final` 和 `const` 一样：引用不能变，但引用指向的对象内容可以变。

### 5. 没有 undefined，只有 null

- 基本类型不能为 null，有默认值（int 是 0，boolean 是 false）。
- 引用类型可以为 null，调用 null 的方法会抛 `NullPointerException`（NPE），相当于 JS 的 `Cannot read properties of null`。
- Java 没有 `?.` 可选链，后面会学 `Optional` 来处理。

### 6. String 是不可变的

```java
String s = "Java";
s.toUpperCase();           // 返回新字符串，s 本身没变
s = s.toUpperCase();       // 必须重新赋值
```

- 和 JS 字符串一样不可变。
- 大量拼接时用 `StringBuilder`，避免每次拼接都创建新对象。
- 多行字符串用文本块 `"""`（Java 15+），类似模板字符串，但插值要用 `.formatted()`。

### 7. 数组长度固定

```java
int[] nums = {1, 2, 3};
int[] empty = new int[5];   // 长度 5，默认全是 0
nums.length;                // 是属性，不是方法
```

- 数组创建后**长度不能变**，没有 push / pop。需要动态数组用 `ArrayList`（第 03 章）。
- 打印数组要用 `Arrays.toString(nums)`，直接打印会输出地址。

### 8. 控制流

`if / for / while / do-while / break / continue` 和 JS 几乎一样。不一样的：

```java
for (int n : nums) { }                  // 增强 for，类似 for...of

String level = switch (score / 10) {    // switch 表达式（Java 14+），不会穿透
    case 10, 9 -> "A";
    case 8 -> "B";
    default -> "D";
};

if (obj instanceof String str) {        // 模式匹配（Java 16+），判断 + 转换一步完成
    str.length();
}
```

- `if` 条件必须是 boolean。JS 里 `if (0)`、`if ("")` 的写法在 Java 里编译不通过，没有 truthy / falsy。

### 9. 方法重载

同一个类里可以有多个**同名、参数不同**的方法，编译器按参数类型选择。JS 没有这个机制（TS 的函数重载只是类型声明）。

```java
static int add(int a, int b)
static double add(double a, double b)
static String add(String a, String b)
```

## 使用场景

- 这一章是后面所有内容的地基：Spring Boot 的 Controller、Service 都是类和方法。
- `==` 和 `equals`、`int` 和 `Integer`、NPE 是你写后端业务时最常见的 bug 来源。

## 工作原理

### Java 只有值传递

方法调用时，参数永远是**复制一份值**传进去：
- 基本类型：复制数值，方法里改了不影响外面。
- 引用类型：复制的是**地址**，方法里通过地址修改对象内容，外面能看到；但让参数指向新对象，外面不受影响。

这和 JS 完全一样。面试官问"Java 是值传递还是引用传递"，答案是**只有值传递**。

### `==` 比较的是什么

- 基本类型：比较值。
- 引用类型：比较**地址是不是同一个**。
- 比较字符串内容、对象内容，用 `equals()`。

```java
String a = "hello";
String b = "hello";              // 字符串字面量放在常量池，a 和 b 指向同一个对象
String c = new String("hello");  // new 一定创建新对象
a == b       // true
a == c       // false
a.equals(c)  // true
```

### Integer 缓存

`Integer` 对 **-128 ~ 127** 做了缓存，这个范围内自动装箱会复用同一个对象，超出就创建新对象：

```java
Integer x = 127, y = 127;   x == y   // true
Integer m = 128, n = 128;   m == n   // false
```

结论：**包装类比较一律用 `equals`**。这是真实线上 bug 的高发区，比如两个 `Long` 类型的用户 ID 用 `==` 比较，测试环境 ID 小时正常，生产环境 ID 大了就出错。

## 常见问题

| 坑 | 现象 | 正确做法 |
|----|-----|---------|
| 整数除法 | `5 / 2` 结果是 `2` | 至少一边写成 double：`5 / 2.0` |
| int 溢出 | `Integer.MAX_VALUE + 1` 变成负数，不报错 | 可能超 21 亿的用 long，如订单金额(分)、时间戳 |
| 字符串比较 | 用 `==` 比较内容 | 用 `equals`，常量写前面：`"admin".equals(role)` 可避免 NPE |
| 忘记接收返回值 | `s.trim();` 后 s 没变 | `s = s.trim();` |
| 数组越界 | `ArrayIndexOutOfBoundsException` | JS 越界返回 undefined，Java 直接抛异常 |
| 金额用 double | `0.1 + 0.2 = 0.30000000000000004` | 金额用 `BigDecimal` 或用 long 存"分" |

## 底层逻辑

Java 设计目标是**大型团队长期维护的工程**。所以它选择了：
- 静态类型 + 编译期检查：几百人协作时，错误越早发现成本越低。
- 一切皆类：强制代码组织方式统一。
- 基本类型保留：性能考虑，避免所有数字都是对象。

你写 TS 时追求的类型安全，Java 是默认强制的。

## 与其他技术的对比

| 特性 | JavaScript / TypeScript | Java |
|------|------------------------|------|
| 执行 | 解释 + JIT | 编译成字节码 + JVM JIT |
| 类型 | 动态 / TS 可选静态 | 强制静态 |
| 数字 | 只有 number（+ bigint） | int、long、double 等分开 |
| 空值 | null + undefined | 只有 null |
| 条件判断 | truthy / falsy | 必须是 boolean |
| 字符串比较 | `===` 比内容 | `equals` 比内容，`==` 比地址 |
| 数组 | 动态长度 | 固定长度，动态用 ArrayList |
| 函数 | 一等公民，可独立存在 | 方法必须在类里（Lambda 在第 04 章） |
| 重载 | 不支持 | 支持 |
| 参数传递 | 值传递（对象传引用的副本） | 同左 |

## 面试高频问题

1. JDK、JRE、JVM 的区别？
2. Java 有哪些基本数据类型？int 和 Integer 有什么区别？
3. `==` 和 `equals` 的区别？重写 `equals` 为什么还要重写 `hashCode`？（hashCode 第 03 章详讲）
4. Java 是值传递还是引用传递？
5. String 为什么设计成不可变的？
6. String、StringBuilder、StringBuffer 的区别？
7. `Integer a = 128, b = 128; a == b` 结果是什么？为什么？
8. 自动装箱和拆箱是什么？有什么坑？（提示：`Integer` 为 null 时拆箱会 NPE）

> 这些题现在不用背答案。学完本章后的验收会考到其中一部分。
