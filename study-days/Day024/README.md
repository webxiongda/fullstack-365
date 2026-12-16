# Day 024 · Lambda 与函数式接口

> 第 4 周 · 异常、Lambda 与 Stream ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-13（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：理解函数式接口和 Lambda 的关系，会用 Function / Predicate / Supplier / Consumer 和四种方法引用

**为什么值得学**：Stream、CompletableFuture、Spring 的各种回调全建立在 Lambda 上；看不懂方法引用就读不懂现代 Java 代码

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
- `node study-days/day.js 24`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 24 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 24 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 24 天：Lambda 与函数式接口」，阶段目标：理解函数式接口和 Lambda 的关系，会用 Function / Predicate / Supplier / Consumer 和四种方法引用。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 什么是函数式接口？Lambda 和它什么关系？
2. 方法引用有哪四种？
3. Lambda 为什么只能捕获 effectively final 变量？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 装箱 | 见第 4 天：int 自动包成 Integer，有对象开销 |
| 匿名内部类 | 见第 16 天 |
| AtomicInteger | 见第 16 天 |
| 策略模式 | 见第 15 天 |
| invokedynamic | 见第 16 天 |
| LambdaMetafactory | JDK 内部工厂类，运行时为 lambda 生成实现对象 |

JS 里函数是一等公民，可以直接传来传去。Java 没有独立的函数类型，它的办法是：**Lambda 是"函数式接口"的一个实现**。

- **函数式接口**：有且只有一个抽象方法的接口（可以有 default / static 方法）。`@FunctionalInterface` 注解让编译器帮你检查。JDK 里的 `Runnable`（只有 run）、`Callable`（只有 call）、`Comparator`（只有 compare，它声明的 equals 来自 Object，不算）都是函数式接口；`List`、`Map` 这类集合接口有几十个抽象方法，不是。
- `s -> s.isBlank()` 本身没有类型，赋给哪个接口，它就是那个接口的实现。

| 接口 | 方法 | 用途 | TS 类型对照 |
| --- | --- | --- | --- |
| `Function<T, R>` | `R apply(T)` | 转换 | `(t: T) => R` |
| `Predicate<T>` | `boolean test(T)` | 判断、过滤 | `(t: T) => boolean` |
| `Supplier<T>` | `T get()` | 延迟创建 | `() => T` |
| `Consumer<T>` | `void accept(T)` | 消费、副作用 | `(t: T) => void` |
| `BiFunction / UnaryOperator / BinaryOperator` | 两个参数 / 入参出参同类型 | - | - |

基本类型有专门版本：`IntPredicate`、`IntUnaryOperator`、`ToLongFunction` 等，避免装箱开销。

**方法引用**是 Lambda 的简写，四种形式：

| 形式 | 例子 | 等价 Lambda |
| --- | --- | --- |
| 类::静态方法 | `Integer::parseInt` | `s -> Integer.parseInt(s)` |
| 类::实例方法 | `String::length` | `s -> s.length()`（第一个参数当调用者） |
| 对象::实例方法 | `prefix::concat` | `s -> prefix.concat(s)` |
| 构造器 | `ArrayList::new` | `() -> new ArrayList<>()` |

**和 JS 闭包的两个关键区别**：

- **捕获的局部变量必须是 effectively final**（赋值后不再改）。JS 闭包捕获的是变量本身，外面改了里面能看到；Java 捕获的是值的拷贝，为了不让人误以为能看到后续修改，干脆禁止修改。要累加就用 `AtomicInteger` 或者改用 Stream 的 sum。
- Lambda 里的 `this` 指外层对象，和 JS 箭头函数一样；匿名内部类里的 `this` 指匿名类自己。

**组合**：`f.andThen(g)` 先 f 后 g，`f.compose(g)` 先 g 后 f；`Predicate` 有 `and / or / negate`；`Comparator.comparing(...).thenComparing(...).reversed()`。

**底层实现**（加分项）：Lambda 不会像匿名内部类那样生成一个 .class 文件，而是编译成 `invokedynamic` 指令，运行时由 `LambdaMetafactory` 生成实现。

**面试这样答：**Lambda 是函数式接口的实例，函数式接口就是只有一个抽象方法的接口，JDK 内置了 Function、Predicate、Supplier、Consumer 等。方法引用是 Lambda 的简写，有静态方法、类的实例方法、对象的实例方法、构造器四种。Lambda 捕获的局部变量必须是 effectively final，因为捕获的是值的拷贝；Lambda 里的 this 指外层对象。底层通过 invokedynamic 在运行时生成实现，不会生成匿名类文件。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `LambdaDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 24        # 打开这一天
node study-days/day.js 24 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java LambdaDemo.java
```

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.function.*;
```

#### 第 2 段 · 原文件第 4～9 行

```java
public class LambdaDemo {
    // 自定义函数式接口：有且只有一个抽象方法
    @FunctionalInterface
    interface Validator {
        boolean check(String s);
    }
```

#### 第 3 段 · 原文件第 11 行

```java
    record User(String name, int age) {}
```

#### 第 4 段 · 原文件第 13～16 行

```java
    public static void main(String[] args) {
        // 1. Lambda = 函数式接口的匿名实现
        Validator notBlank = s -> s != null && !s.isBlank();
        System.out.println(notBlank.check(" ") + " " + notBlank.check("bear"));
```

#### 第 5 段 · 原文件第 18～26 行

```java
        // 2. 四大核心函数式接口
        Function<String, Integer> len = String::length;          // 有入参，有返回
        Predicate<Integer> isAdult = age -> age >= 18;           // 有入参，返回 boolean
        Supplier<List<String>> newList = ArrayList::new;         // 无入参，有返回
        Consumer<String> printer = s -> System.out.println("> " + s); // 有入参，无返回
        List<String> l = newList.get();
        l.add("x");
        System.out.println(len.apply("spring") + " " + isAdult.test(16));
        printer.accept("consumer 收到 " + l);
```

#### 第 6 段 · 原文件第 28～33 行

```java
        // 3. 组合：andThen 先自己后对方，compose 先对方后自己
        Function<Integer, Integer> plus1 = x -> x + 1;
        Function<Integer, Integer> times2 = x -> x * 2;
        System.out.println(plus1.andThen(times2).apply(3) + " " + plus1.compose(times2).apply(3));
        Predicate<Integer> teen = isAdult.negate().and(a -> a >= 13);
        System.out.println(teen.test(15) + " " + teen.test(20));
```

#### 第 7 段 · 原文件第 35～41 行

```java
        // 4. 方法引用的四种形式
        Function<String, Integer> parse = Integer::parseInt;      // 类::静态方法
        BiFunction<String, String, Boolean> eq = String::equals;  // 类::实例方法（第一个参数当调用者）
        String prefix = "ID-";
        Function<String, String> addPrefix = prefix::concat;     // 对象::实例方法
        BiFunction<String, Integer, User> create = User::new;    // 构造器引用
        System.out.println(parse.apply("42") + " " + eq.apply("a", "a") + " " + addPrefix.apply("7") + " " + create.apply("Bear", 28));
```

#### 第 8 段 · 原文件第 43～46 行

```java
        // 5. Comparator 也是函数式接口：按年龄，再按名字
        List<User> users = new ArrayList<>(List.of(new User("panda", 30), new User("cat", 28), new User("bear", 28)));
        users.sort(Comparator.comparingInt(User::age).thenComparing(User::name));
        System.out.println(users);
```

#### 第 9 段 · 原文件第 48～52 行

```java
        // 6. 捕获的局部变量必须是 effectively final（赋值后不再改）
        int base = 10;
        // base++;  // 打开这行，下面的 Lambda 就编译失败
        IntUnaryOperator addBase = x -> x + base;
        System.out.println(addBase.applyAsInt(5));
```

#### 第 10 段 · 原文件第 54～63 行

```java
        // 7. 用 Map + Lambda 代替一长串 if-else（策略模式）
        Map<String, BinaryOperator<Integer>> ops = new LinkedHashMap<>();
        ops.put("+", Integer::sum);
        ops.put("*", (a, b) -> a * b);
        ops.put("max", Math::max);
        StringJoiner sj = new StringJoiner(" ");
        ops.forEach((k, op) -> sj.add(k + "=" + op.apply(6, 7)));
        System.out.println(sj);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
false true
6 false
> consumer 收到 [x]
8 7
true false
42 true ID-7 User[name=Bear, age=28]
[User[name=bear, age=28], User[name=cat, age=28], User[name=panda, age=30]]
15
+=13 *=42 max=7
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
Function<Integer, Integer> f = x -> x + 1, g = x -> x * 10;
System.out.println(f.andThen(g).apply(2));
```

- A. 30
- B. 21
- C. 12

<details><summary>答案与解析</summary>

**正确答案：A**。andThen 先执行 f：2 + 1 = 3，再执行 g：3 × 10 = 30。compose 才是反过来。

</details>

### 2. 看代码，猜输出

```python
int n = 1;
Runnable r = () -> System.out.println(n);
n = 2;
```

- A. 运行 r 打印 2
- B. 运行 r 打印 1
- C. 编译错误

<details><summary>答案与解析</summary>

**正确答案：C**。n 被 Lambda 捕获，后面又被修改，不再是 effectively final，编译失败。

</details>

### 3. 先作答

下面哪个不是函数式接口？

- A. Runnable
- B. Comparator
- C. List

<details><summary>答案与解析</summary>

**正确答案：C**。Runnable 只有 run，Comparator 只有 compare（equals 来自 Object，不算）。List 有很多抽象方法。

</details>

### 4. 先作答

Supplier&lt;T&gt; 的抽象方法签名是？

- A. T get()
- B. void accept(T t)
- C. boolean test(T t)

<details><summary>答案与解析</summary>

**正确答案：A**。Supplier 无入参有返回；accept 是 Consumer，test 是 Predicate。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 什么是函数式接口？Lambda 和它什么关系？</summary>

只有一个抽象方法的接口；Lambda 就是这个接口的一个实现，赋给哪个接口就是哪个接口的实例。

</details>

<details><summary>2. 方法引用有哪四种？</summary>

类::静态方法、类::实例方法（第一个参数当调用者）、对象::实例方法、类::new 构造器引用。

</details>

<details><summary>3. Lambda 为什么只能捕获 effectively final 变量？</summary>

Lambda 捕获的是局部变量值的拷贝，可能在别的线程或稍后执行，允许修改会造成"看起来共享其实不同步"的误解。

</details>

## 动手任务

写 `Rules.java`：用 `Predicate` 定义三条密码规则（长度 ≥ 8、包含数字、包含大写字母），用 `and` 组合成一条总规则；再用 `Map>`（LinkedHashMap）存"规则名 → 规则"，对 3 个测试密码逐条检查，打印没通过的规则名。至少用一次方法引用。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是前端，熟悉 JS 的箭头函数和闭包。请你用对比的方式考我 Java Lambda：每次给一段 JS 代码，让我改写成等价的 Java（需要选对函数式接口、处理 effectively final 限制），我写完你点评，指出类型选择和写法上的问题，不要先给答案。一共 3 题。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 24 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day023](../Day023/README.md) ｜ [总目录](../INDEX.md) ｜ [Day025 →](../Day025/README.md)
