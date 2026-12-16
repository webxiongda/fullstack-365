# Day 026 · Stream：groupingBy / Optional / 并行流

> 第 4 周 · 异常、Lambda 与 Stream ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-15（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 groupingBy / partitioningBy / toMap 做分组统计，会用 Optional 安全地处理"可能没有值"

**为什么值得学**：报表、看板、按维度汇总都是 groupingBy；Optional 用得对能消灭一大类 NPE，用错了反而更乱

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
- `node study-days/day.js 26`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 26 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 26 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 26 天：Stream：groupingBy / Optional / 并行流」，阶段目标：会用 groupingBy / partitioningBy / toMap 做分组统计，会用 Optional 安全地处理"可能没有值"。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. groupingBy 的三个参数分别是什么？
2. toMap 有什么坑？
3. orElse 和 orElseGet 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 下游收集器 | 分组后对每组再做的汇总，如 counting()，类似 SQL 里的 COUNT(*) |
| Map 工厂 | TreeMap::new 这类构造器引用，指定结果用哪种 Map |
| toCollection | 收集到指定集合，如 toCollection(TreeSet::new) |
| TreeSet | 按元素排序的 Set；见第 18 天 |
| import static | 见第 11 天：导入后直接写 counting()，不用写 Collectors.counting() |

**groupingBy：SQL 的 GROUP BY 搬进 Java**

```
// SELECT city, COUNT(*) FROM orders GROUP BY city
groupingBy(Order::city, TreeMap::new, counting())
//         分组依据      结果用什么 Map   每组怎么汇总（下游收集器）
```

- 只传第一个参数时，结果是 `HashMap>`，**顺序不确定**。要有序就传 `TreeMap::new` 或 `LinkedHashMap::new`。
- 常用下游收集器：`counting()`、`summingLong(...)`、`averagingInt(...)`、`mapping(f, toList())`（每组只取某个字段）、`maxBy(...)`、`toSet()`。
- `partitioningBy(条件)`：只分 true / false 两组，结果里两个 key 一定都在；它用一个专门的两键 Map，打印时**固定 false 在前**：`{false=[1, 2], true=[3, 4]}`。
- `toMap(k, v)`：**重复 key 直接抛 IllegalStateException**（消息原文：`Duplicate key a (attempted merging values 1 and 1)`），要传第三个参数合并函数，如 `Long::sum`；value 为 null 时抛 NPE。

**拼字符串用 joining**：`joining()` 直接连在一起（"ba"）；`joining("-")` 用分隔符连接（"b-a"），等于 JS 的 `arr.join("-")`；`joining(",", "[", "]")` 再加前后缀（"[b,a]"）。

**前端类比**：ES2024 的 `Object.groupBy(arr, fn)`、lodash 的 `groupBy / countBy / keyBy`。

**Optional：一个可能为空的盒子**

| 操作 | 作用 | JS 对照 |
| --- | --- | --- |
| `Optional.ofNullable(x)` | x 可能是 null 时用；`Optional.of(null)` 直接 NPE | - |
| `map(User::email)` | 有值就转换，null 结果自动变空 | `user?.email` |
| `orElse(默认值)` | 为空时给默认值，**参数总会先求值** | `?? 默认值` |
| `orElseGet(() -> ...)` | 为空时才调用，适合默认值计算代价大（查库） | - |
| `orElseThrow(() -> ...)` | 必须有值，没有就抛业务异常 | - |
| `ifPresent / ifPresentOrElse` | 有值时执行 | `if (x != null)` |

**Optional 的使用规范**：

- 只用作**方法返回值**，表示"可能查不到"，比如 Spring Data 的 `findById`。
- 不要用作字段、方法参数、集合元素；集合为空就返回空集合，不要返回 `Optional`。
- 不要 `if (opt.isPresent()) opt.get()`，这和判 null 没区别；直接 `get()` 更不行。

**面试这样答：**分组统计我用 Collectors.groupingBy，第一个参数是分组依据，可以传 Map 工厂控制顺序，再传 counting、summingLong、mapping 这类下游收集器做每组的汇总；二分用 partitioningBy；toMap 遇到重复 key 会抛 IllegalStateException，要给合并函数。Optional 用来表达返回值可能为空，配合 map 链式取值、orElseGet 惰性给默认值、orElseThrow 抛业务异常；注意 orElse 的参数总会被求值，Optional 不用作字段和参数。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `GroupDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 26        # 打开这一天
node study-days/day.js 26 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java GroupDemo.java
```

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import static java.util.stream.Collectors.*;
```

#### 第 2 段 · 原文件第 4～6 行

```java
public class GroupDemo {
    record Order(String user, String city, long amount) {}
    record User(String name, String email) {}
```

#### 第 3 段 · 原文件第 8～13 行

```java
    // 模拟查库：查不到返回 Optional.empty()，而不是 null
    static Optional<User> findUser(String name) {
        if ("bear".equals(name)) return Optional.of(new User("bear", "bear@x.com"));
        if ("ghost".equals(name)) return Optional.of(new User("ghost", null));
        return Optional.empty();
    }
```

#### 第 4 段 · 原文件第 15～18 行

```java
    static String queryDb() {
        System.out.println("  （查了一次库）");
        return "db";
    }
```

#### 第 5 段 · 原文件第 20～22 行

```java
    public static void main(String[] args) {
        List<Order> orders = List.of(new Order("bear", "深圳", 129), new Order("panda", "北京", 59),
                new Order("cat", "深圳", 399), new Order("bear", "深圳", 20), new Order("dog", "上海", 8));
```

#### 第 6 段 · 原文件第 24～36 行

```java
        // 1. 分组计数；传 TreeMap::new 让结果按 key 有序（默认是 HashMap，顺序不确定）
        Map<String, Long> cnt = orders.stream().collect(groupingBy(Order::city, TreeMap::new, counting()));
        System.out.println(cnt);
        // 2. 分组求和
        Map<String, Long> sum = orders.stream().collect(groupingBy(Order::city, TreeMap::new, summingLong(Order::amount)));
        System.out.println(sum);
        // 3. 分组后只要用户名，并去重排序（下游收集器 mapping）
        Map<String, Set<String>> users = orders.stream()
                .collect(groupingBy(Order::city, TreeMap::new, mapping(Order::user, toCollection(TreeSet::new))));
        System.out.println(users);
        // 4. partitioningBy：按条件一分为二，false 组和 true 组
        Map<Boolean, List<Long>> parts = orders.stream().collect(partitioningBy(o -> o.amount() >= 100, mapping(Order::amount, toList())));
        System.out.println(parts);
```

#### 第 7 段 · 原文件第 38～45 行

```java
        // 5. toMap 遇到重复 key 直接抛异常，要传合并函数
        try {
            orders.stream().collect(toMap(Order::user, Order::amount));
        } catch (IllegalStateException e) {
            System.out.println("toMap 报错: " + e.getMessage().split(" \\(")[0]);
        }
        Map<String, Long> byUser = orders.stream().collect(toMap(Order::user, Order::amount, Long::sum, TreeMap::new));
        System.out.println(byUser);
```

#### 第 8 段 · 原文件第 47～49 行

```java
        // 6. max 返回 Optional：集合可能为空
        orders.stream().max(Comparator.comparingLong(Order::amount))
                .ifPresent(o -> System.out.println("最大单 " + o.user() + " " + o.amount()));
```

#### 第 9 段 · 原文件第 51～55 行

```java
        // 7. Optional 链式取值：代替一层层判 null
        for (String n : List.of("bear", "ghost", "nobody")) {
            String email = findUser(n).map(User::email).map(String::toUpperCase).orElse("无邮箱");
            System.out.println(n + " -> " + email);
        }
```

#### 第 10 段 · 原文件第 57～59 行

```java
        // 8. orElse 的参数一定会先算出来；orElseGet 只在为空时才调用
        System.out.println("orElse: " + Optional.of("cache").orElse(queryDb()));
        System.out.println("orElseGet: " + Optional.of("cache").orElseGet(GroupDemo::queryDb));
```

#### 第 11 段 · 原文件第 61～68 行

```java
        // 9. 必须有值的场景用 orElseThrow，抛出明确的业务异常
        try {
            findUser("nobody").orElseThrow(() -> new NoSuchElementException("用户 nobody 不存在"));
        } catch (NoSuchElementException e) {
            System.out.println(e.getMessage());
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
{上海=1, 北京=1, 深圳=3}
{上海=8, 北京=59, 深圳=548}
{上海=[dog], 北京=[panda], 深圳=[bear, cat]}
{false=[59, 20, 8], true=[129, 399]}
toMap 报错: Duplicate key bear
{bear=149, cat=399, dog=8, panda=59}
最大单 cat 399
bear -> BEAR@X.COM
ghost -> 无邮箱
nobody -> 无邮箱
  （查了一次库）
orElse: cache
orElseGet: cache
用户 nobody 不存在
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
Map<Boolean, List<Integer>> m = Stream.of(1, 2, 3, 4)
  .collect(Collectors.partitioningBy(x -> x > 2));
System.out.println(m);
```

- A. {false=[1, 2], true=[3, 4]}
- B. {true=[3, 4], false=[1, 2]}
- C. [[1, 2], [3, 4]]

<details><summary>答案与解析</summary>

**正确答案：A**。partitioningBy 返回的 Map 固定先 false 后 true，两个 key 一定都在。

</details>

### 2. 看代码，猜输出

```python
Stream.of("a", "b", "a")
  .collect(Collectors.toMap(s -> s, s -> 1));
```

- A. {a=1, b=1}
- B. IllegalStateException: Duplicate key a
- C. {a=2, b=1}

<details><summary>答案与解析</summary>

**正确答案：B**。toMap 默认不允许重复 key。要累加写 toMap(s -&gt; s, s -&gt; 1, Integer::sum)。

</details>

### 3. 看代码，猜输出

```python
Object r = Optional.ofNullable(null)
  .map(Object::toString)
  .orElse("空");
System.out.println(r);
```

- A. null
- B. 空
- C. NullPointerException

<details><summary>答案与解析</summary>

**正确答案：B**。ofNullable(null) 得到空 Optional，map 不执行，orElse 返回默认值。

</details>

### 4. 看代码，猜输出

```python
String v = Optional.of("A").orElse(load());
// load() 会被调用吗？
```

- A. 不会，有值就不调用
- B. 会，orElse 的参数总是先求值

<details><summary>答案与解析</summary>

**正确答案：B**。orElse 是普通方法调用，参数在调用前就算好了。只在为空时才执行要用 orElseGet(() -&gt; load())。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. groupingBy 的三个参数分别是什么？</summary>

分组依据（classifier）、结果 Map 的工厂（如 TreeMap::new）、每组的下游收集器（counting、summingLong、mapping 等）。

</details>

<details><summary>2. toMap 有什么坑？</summary>

重复 key 抛 IllegalStateException，要传合并函数；value 为 null 时抛 NPE；默认 HashMap 无序。

</details>

<details><summary>3. orElse 和 orElseGet 的区别？</summary>

orElse 的参数总会先求值；orElseGet 传 Supplier，只有为空时才调用，默认值代价大时用它。

</details>

## 动手任务

写 `Dashboard.java`：用 `record Msg(String user, String model, int tokens)` 造 8 条 AI 对话记录。用一条条 Stream 输出：① 每个模型的调用次数（按模型名排序）② 每个用户消耗的 token 总数 ③ token ≥ 1000 和 < 1000 的记录分两组 ④ 写一个 `Optional maxOf(String user)` 返回该用户 token 最多的一条，查不到时打印"无记录"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学完 Collectors.groupingBy 和 Optional。请给我 3 个"把 SQL 翻译成 Stream"的练习（GROUP BY + COUNT、GROUP BY + SUM、带 HAVING 条件），一次一个，我写完你检查正确性和结果顺序是否确定，再出下一题。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 26 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day025](../Day025/README.md) ｜ [总目录](../INDEX.md) ｜ [Day027 →](../Day027/README.md)
