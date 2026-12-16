# Day 005 · Java 17/21 新特性：record、switch、文本块

> 第 1 周 · Java 语法速通（对照 TS） ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2026-12-25（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握 Java 的控制流、数组、方法重载，确认"Java 只有值传递"

**为什么值得学**："Java 是值传递还是引用传递"是经典面试题；switch 表达式和模式匹配是现代 Java 写法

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
- `node study-days/day.js 5`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 5 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 5 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 5 天：Java 17/21 新特性：record、switch、文本块」，阶段目标：掌握 Java 的控制流、数组、方法重载，确认"Java 只有值传递"。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Java 是值传递还是引用传递？
2. 什么是方法重载？
3. switch 表达式和传统 switch 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Object | 所有类的祖宗类型，什么对象都能装，类似 TS 的 unknown |
| instanceof | 判断对象是不是某类型，和 JS 的 instanceof 一样 |
| int... 可变参数 | 调用时可传任意个 int，方法里当数组用，类似 JS 的 ...rest |
| Arrays | 操作数组的工具类，需要 import java.util.Arrays |

- `if` 条件必须是 boolean，没有 truthy / falsy。
- 增强 for：`for (int x : arr)`，类似 for...of。
- switch 表达式（Java 14+）用 `->`，不穿透，可以直接返回值。
- 模式匹配：`if (obj instanceof String s)`，判断和转换一步完成。在 `&&` 右边也能直接用 s：只有左边为 true（已确认是 String 并绑定好 s）才会执行右边。
- 数组定长，`arr.length` 是属性；打印用 `Arrays.toString`。`new int[3]` 会把每个元素填成默认值：数字 0、boolean false、引用类型 null，不会是 undefined。合法下标是 0～length-1，越界直接抛异常。
- **重载**：同名方法、参数列表不同。只有返回值不同不算重载，而且两个方法签名重复，会直接编译报错（already defined）。
- **只有值传递**：引用类型传的是地址的副本。能改对象内容，但让参数指向新对象不影响外面。和 JS 一样。

#### 方法重载怎么选：先精确，再放大，再装箱，最后可变参数

有 `f(long)`、`f(Integer)`、`f(int...)` 三个重载，调用 `f(1)` 会选 **f(long)**：编译器优先做基本类型放大（int→long），其次才考虑装箱（int→Integer），可变参数排最后。面试偶尔会考这个顺序。

#### 带标签的 break / continue

多层循环想直接跳出外层，用标签。JS 也有这个语法，只是很少用。

```
outer:
for (int i = 0; i < 3; i++)
    for (int j = 0; j < 3; j++) {
        if (j == 1) continue outer;   // 直接进入外层下一轮
        if (i == 2) break outer;      // 直接结束两层循环
        System.out.print(i + "" + j + " ");
    }
// 输出：00 10
```

#### 数组常用工具

| 需求 | Java |
| --- | --- |
| 打印 | `Arrays.toString(arr)` |
| 排序 | `Arrays.sort(arr)`（原地） |
| 复制 / 扩容 | `Arrays.copyOf(arr, newLen)` |
| 填充 | `Arrays.fill(arr, 0)` |
| 比较内容 | `Arrays.equals(a, b)`，`a.equals(b)` 比的是地址 |
| 二维数组 | `int[][] g = new int[3][4];`，`g.length` 是行数 |

#### 值传递再强调一次

"能改到外面"只有一种情况：通过参数里的地址去**修改对象内容**（`arr[0] = 100`、`user.setName()`）。给参数重新赋值（`arr = new int[]{}`、`s = "x"`）永远只影响方法内部。String 不可变，所以传 String 进方法，外面一定不会变。

**面试这样答：**Java 只有值传递。基本类型传的是值的副本；引用类型传的是地址的副本，所以方法里能改对象内容，但让参数指向新对象不影响外面。重载是同一个类里方法名相同、参数列表不同，编译期决定调用哪个。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `FlowDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 5        # 打开这一天
node study-days/day.js 5 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java FlowDemo.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.Arrays;
```

#### 第 2 段 · 原文件第 3～6 行

```java
public class FlowDemo {
    static int add(int a, int b) { return a + b; }
    static double add(double a, double b) { return a + b; }
    static String add(String a, String b) { return a + b; }
```

#### 第 3 段 · 原文件第 8～15 行

```java
    static String level(int score) {
        return switch (score / 10) {
            case 10, 9 -> "A";
            case 8 -> "B";
            case 7, 6 -> "C";
            default -> "D";
        };
    }
```

#### 第 4 段 · 原文件第 17～20 行

```java
    static void change(int num, int[] arr) {
        num = 100;
        arr[0] = 100;
    }
```

#### 第 5 段 · 原文件第 22～25 行

```java
    public static void main(String[] args) {
        System.out.println(add(1, 2));
        System.out.println(add(1.5, 2.5));
        System.out.println(add("1", "2"));
```

#### 第 6 段 · 原文件第 27～31 行

```java
        int[] scores = {95, 82, 67, 40};
        for (int s : scores) {
            System.out.print(level(s) + " ");
        }
        System.out.println();
```

#### 第 7 段 · 原文件第 33～36 行

```java
        int num = 1;
        int[] arr = {1, 2, 3};
        change(num, arr);
        System.out.println(num + " " + Arrays.toString(arr));
```

#### 第 8 段 · 原文件第 38～43 行

```java
        Object obj = "I am a String";
        if (obj instanceof String str && str.length() > 5) {
            System.out.println(str.toUpperCase());
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
3
4.0
12
A B C D
1 [100, 2, 3]
I AM A STRING
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
static void f(int[] a) { a = new int[]{9}; }
int[] arr = {1};
f(arr);
System.out.println(arr[0]);
```

- A. 9
- B. 1

<details><summary>答案与解析</summary>

**正确答案：B**。参数 a 指向了新数组，外面的 arr 不受影响。

</details>

### 2. 看代码，猜输出

```python
int n = 0;
if (n) { System.out.println("yes"); }
```

- A. 输出 yes
- B. 不输出
- C. 编译错误

<details><summary>答案与解析</summary>

**正确答案：C**。if 条件必须是 boolean。

</details>

### 3. 看代码，猜输出

```python
int[] a = new int[3];
System.out.println(a[3]);
```

- A. 0
- B. undefined
- C. ArrayIndexOutOfBoundsException

<details><summary>答案与解析</summary>

**正确答案：C**。Java 数组越界直接抛异常。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Java 是值传递还是引用传递？</summary>

只有值传递。引用类型传的是地址的副本。

</details>

<details><summary>2. 什么是方法重载？</summary>

同一个类中方法名相同、参数列表不同。只有返回值不同不算。

</details>

<details><summary>3. switch 表达式和传统 switch 的区别？</summary>

箭头语法不穿透，不用写 break，可以直接作为表达式返回值。

</details>

## 动手任务

写 `Fizz.java`：打印 1～30，3 的倍数打印 Fizz，5 的倍数打印 Buzz，同时满足打印 FizzBuzz。判断逻辑放进 `static String fizz(int n)`，用 switch 表达式或 if 都行，不看任何资料完成。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
请用 3 句话以内解释"Java 只有值传递"，然后给我一段新代码让我预测输出，我答完你再判断对错。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 5 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day004](../Day004/README.md) ｜ [总目录](../INDEX.md) ｜ [Day006 →](../Day006/README.md)
