# Day 025 · Stream：map / filter / collect

> 第 4 周 · 异常、Lambda 与 Stream ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-14（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 Stream 的 filter / map / sorted / flatMap / collect 写数据处理，理解惰性求值和短路

**为什么值得学**：后端代码里列表转换、过滤、汇总几乎都用 Stream 写；"Stream 的执行顺序和惰性求值"是面试常见追问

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
- `node study-days/day.js 25`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 25 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 25 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 25 天：Stream：map / filter / collect」，阶段目标：会用 Stream 的 filter / map / sorted / flatMap / collect 写数据处理，理解惰性求值和短路。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Stream 的惰性求值是什么意思？
2. Stream 和 JS 数组链式调用的区别？
3. Stream.toList() 和 Collectors.toList() 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 装箱 | 见第 4 天 |
| 有状态操作 | 要看完所有元素才能输出的操作，如 sorted、distinct |
| summaryStatistics | 一次算出 count / sum / min / max / average |
| ForkJoinPool | JDK 的公共线程池，并行流默认用它，整个 JVM 共享一个 |

#### 核心讲解

Stream 就是 Java 版的数组链式调用 `arr.filter().map()`，但执行方式完全不同。

```
orders.stream()                         // 1. 数据源
      .filter(o -> o.cents() >= 5000)   // 2. 中间操作（惰性，返回新 Stream）
      .map(Order::user)
      .toList();                        // 3. 终止操作（触发执行，返回结果）
```

|  | JS 数组链 | Java Stream |
| --- | --- | --- |
| 执行时机 | 每一步立刻执行 | **惰性**：没有终止操作，什么都不执行 |
| 执行方式 | 横向：filter 全部跑完生成新数组，再 map 全部 | **纵向**：每个元素走完整条流水线，再处理下一个 |
| 中间数组 | 每步都生成一个 | 不生成 |
| 短路 | 只有 find / some 等少数方法 | limit、findFirst、anyMatch 拿到结果就停 |
| 复用 | 数组可以反复用 | **只能消费一次**，再用抛 IllegalStateException |

**常用操作**：

- 中间操作：`filter`、`map`、`flatMap`（一对多后拍平）、`distinct`、`sorted`、`limit / skip`、`peek`（调试用）。
- 终止操作：`toList()`、`collect(...)`、`count`、`anyMatch / allMatch / noneMatch`、`findFirst`、`min / max`、`reduce`、`forEach`。
- 数值流：`mapToInt / mapToLong` 之后能直接 `sum()`、`average()`、`summaryStatistics()`，避免装箱。
- `sorted`、`distinct` 是**有状态**操作，要看到所有元素才能输出，不能短路。

**几个坑**：

- `Stream.toList()`（Java 16+）返回**不可变**列表；`Collectors.toList()` 目前返回 ArrayList，但规范不保证可变。要改就 `new ArrayList<>(...)`。
- 不要在 `map / filter` 里修改外部状态，结果难以预测，并行时还会出错。
- `parallelStream()` 用的是公共 ForkJoinPool，Web 服务里处理 IO 任务会把公共线程池占满，数据量小时还更慢。默认别用。
- `peek` 只用于调试。`count()` 在能直接算出数量时会跳过 peek / map：比如 `list.stream().peek(...).count()`，中间没有 filter 这类会改变个数的操作，Java 9+ 直接返回 list 的大小，peek 一次都不执行；加了 filter 才会逐个走流水线。所以不要依赖它们的副作用。

**面试这样答：**Stream 由数据源、中间操作和终止操作组成。中间操作是惰性的，只有调用终止操作才执行，而且是每个元素依次走完整条流水线，不像 JS 数组链那样每步生成中间数组；limit、findFirst、anyMatch 这类短路操作拿到结果就停。Stream 只能消费一次。我日常用 filter、map、flatMap、sorted 加 toList 或 collect，数值汇总用 mapToLong 避免装箱，不在 Lambda 里改外部状态，并行流在 Web 服务里一般不用。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `StreamDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 25        # 打开这一天
node study-days/day.js 25 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java StreamDemo.java
```

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.stream.*;
```

#### 第 2 段 · 原文件第 4～5 行

```java
public class StreamDemo {
    record Order(String user, String city, long cents, List<String> items) {}
```

#### 第 3 段 · 原文件第 7～12 行

```java
    public static void main(String[] args) {
        List<Order> orders = List.of(
                new Order("bear", "深圳", 12900, List.of("键盘", "鼠标")),
                new Order("panda", "北京", 5900, List.of("鼠标")),
                new Order("cat", "深圳", 39900, List.of("显示器", "键盘")),
                new Order("dog", "上海", 800, List.of("贴纸")));
```

#### 第 4 段 · 原文件第 14～20 行

```java
        // 1. filter + sorted + map + toList：金额 >= 50 元的用户，按金额从高到低
        List<String> big = orders.stream()
                .filter(o -> o.cents() >= 5000)
                .sorted(Comparator.comparingLong(Order::cents).reversed())
                .map(Order::user)
                .toList();
        System.out.println(big);
```

#### 第 5 段 · 原文件第 22～24 行

```java
        // 2. mapToLong：数值流，直接 sum / average / max
        LongSummaryStatistics st = orders.stream().mapToLong(Order::cents).summaryStatistics();
        System.out.println("总额 " + st.getSum() + " 分，平均 " + st.getAverage() + "，最大 " + st.getMax());
```

#### 第 6 段 · 原文件第 26～28 行

```java
        // 3. flatMap：把每个订单的商品列表"拍平"成一条流，再去重排序
        List<String> items = orders.stream().flatMap(o -> o.items().stream()).distinct().sorted().toList();
        System.out.println(items);
```

#### 第 7 段 · 原文件第 30～31 行

```java
        // 4. Collectors.joining：拼字符串
        System.out.println(orders.stream().map(Order::city).distinct().collect(Collectors.joining("、", "城市：", "")));
```

#### 第 8 段 · 原文件第 33～34 行

```java
        // 5. 匹配：anyMatch / allMatch / noneMatch
        System.out.println(orders.stream().anyMatch(o -> o.cents() > 30000) + " " + orders.stream().allMatch(o -> o.cents() > 1000));
```

#### 第 9 段 · 原文件第 36～42 行

```java
        // 6. 惰性求值：没有终止操作，中间操作一行都不执行
        Stream<Integer> s = Stream.of(1, 2, 3).map(x -> {
            System.out.println("map " + x);
            return x * 10;
        });
        System.out.println("还没执行");
        System.out.println(s.toList());
```

#### 第 10 段 · 原文件第 44～49 行

```java
        // 7. 流只能消费一次
        try {
            s.toList();
        } catch (IllegalStateException e) {
            System.out.println("第二次使用: " + e.getMessage());
        }
```

#### 第 11 段 · 原文件第 51～57 行

```java
        // 8. 短路 + 逐个处理：每个元素走完整条流水线，找到第一个偶数就停
        List<Integer> firstEven = Stream.of(1, 3, 4, 5, 6)
                .peek(x -> System.out.println("处理 " + x))
                .filter(x -> x % 2 == 0)
                .limit(1)
                .toList();
        System.out.println(firstEven);
```

#### 第 12 段 · 原文件第 59～66 行

```java
        // 9. Stream.toList() 返回不可变列表；要可变用 Collectors.toList() 或 new ArrayList<>(...)
        try {
            big.add("x");
        } catch (UnsupportedOperationException e) {
            System.out.println("toList() 结果不可修改");
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
[cat, bear, panda]
总额 59500 分，平均 14875.0，最大 39900
[显示器, 贴纸, 键盘, 鼠标]
城市：深圳、北京、上海
true false
还没执行
map 1
map 2
map 3
[10, 20, 30]
第二次使用: stream has already been operated upon or closed
处理 1
处理 3
处理 4
[4]
toList() 结果不可修改
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
Stream.of(1, 2, 3).filter(x -> {
  System.out.print(x);
  return x > 1;
});
// 后面没有任何终止操作
```

- A. 打印 123
- B. 什么都不打印
- C. 打印 23

<details><summary>答案与解析</summary>

**正确答案：B**。中间操作是惰性的，没有终止操作就不会执行。

</details>

### 2. 看代码，猜输出

```python
List<Integer> r = Stream.of(3, 1, 2).sorted().map(x -> x * 2).toList();
System.out.println(r);
```

- A. [6, 2, 4]
- B. [2, 4, 6]
- C. [1, 2, 3]

<details><summary>答案与解析</summary>

**正确答案：B**。先排序成 1 2 3，再各乘 2。

</details>

### 3. 看代码，猜输出

```python
List<String> l = Stream.of("a").toList();
l.add("b");
```

- A. [a, b]
- B. UnsupportedOperationException

<details><summary>答案与解析</summary>

**正确答案：B**。Stream.toList() 返回不可变列表。

</details>

### 4. 看代码，猜输出

```python
Stream.of(1, 2, 3, 4)
  .peek(x -> System.out.print(x))
  .anyMatch(x -> x == 2);
```

- A. 1234
- B. 12
- C. 2

<details><summary>答案与解析</summary>

**正确答案：B**。纵向执行 + 短路：1 不匹配，2 匹配后立刻停止，3 和 4 不会进入流水线。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Stream 的惰性求值是什么意思？</summary>

中间操作只是记录，直到调用终止操作才真正执行；执行时每个元素依次走完整条流水线。

</details>

<details><summary>2. Stream 和 JS 数组链式调用的区别？</summary>

JS 每一步立刻执行并生成新数组；Stream 惰性、纵向逐个处理、不生成中间集合、支持短路，且只能消费一次。

</details>

<details><summary>3. Stream.toList() 和 Collectors.toList() 的区别？</summary>

Stream.toList() 返回不可变列表；Collectors.toList() 目前返回 ArrayList，但规范不保证可变性。

</details>

## 动手任务

写 `Report.java`：定义 `record Employee(String name, String dept, int salary, List skills)`，造 6 条数据。用 Stream 完成：① 工资 ≥ 15000 的人名，按工资降序 ② 全公司工资总和和平均值 ③ 所有人的技能去重后按字母排序 ④ 是否有人会 "Java"。每一问都只用一条 Stream 链。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学了 Java Stream API（filter / map / flatMap / sorted / collect）。请给我一段用 for 循环写的、20 行左右的数据处理代码（比如订单统计），让我改写成 Stream。我写完后你点评可读性和性能问题（比如重复遍历、装箱），不要直接给改写答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 25 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day024](../Day024/README.md) ｜ [总目录](../INDEX.md) ｜ [Day026 →](../Day026/README.md)
