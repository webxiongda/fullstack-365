# Day 011 · 泛型类、泛型方法与类型擦除

> 第 2 周 · 面向对象与泛型 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2026-12-31（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会写泛型类和泛型方法，用 Result&lt;T&gt; 写出后端统一返回体

**为什么值得学**：Spring 项目里的统一返回体、分页对象、BaseMapper 全靠泛型；你熟悉 TS 泛型，这一课是最好迁移的一课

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
- `node study-days/day.js 11`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 11 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 11 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 11 天：泛型类、泛型方法与类型擦除」，阶段目标：会写泛型类和泛型方法，用 Result 写出后端统一返回体。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 泛型的作用？
2. 静态方法为什么不能用类的类型参数？
3. T extends Comparable<T> 是什么意思？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Function`<T, R>` | JDK 函数式接口，输入 T 返回 R，即 TS 的 (t: T) => R |
| String::length | 方法引用，等于 s -> s.length()，见第 15 天 |
| @SuppressWarnings | 注解，让编译器别报某类警告（如 unchecked），类似 eslint-disable |
| ResponseEntity | Spring 的 HTTP 响应包装，可设状态码和头，类似 new Response(body, init) |
| MyBatis-Plus / BaseMapper | Java 常用数据库框架，接口继承 BaseMapper 就自带增删改查；第 8 周学 |
| CRUD | 增删改查：Create / Read / Update / Delete |
| 类型擦除 | 编译后泛型参数被抹掉，运行时不知道 T 是什么；第 18 天细讲 |

**结论**：泛型就是"类型参数"，把类型错误从运行时提前到编译期，还省掉强制类型转换。语法和 TS 泛型几乎一样。

**1. 没有泛型的年代**：Java 5 之前，`List` 里存的都是 Object，什么都能放，取出来要强转，放错了只有运行时才抛 ClassCastException（示例最后一段）。泛型让编译器帮你检查。

**2. 泛型类**

```
// 统一返回体：后端每个接口都返回它
record Result<T>(int code, String msg, T data) {
    static <T> Result<T> ok(T data) { return new Result<>(0, "ok", data); }
}
Result<UserDTO> r = Result.ok(user);   // data() 的类型就是 UserDTO，不用强转
```

- 类型参数命名惯例：`T` 类型、`E` 元素、`K / V` 键值、`R` 返回值。
- `new ArrayList<>()` 的 `<>` 叫**菱形语法**，让编译器根据左边推断类型。

**3. 泛型方法**：类型参数写在**返回值前面**，和 TS 写在函数名后面不一样。

| TS | Java |
| --- | --- |
| `function first<T>(a: T[]): T` | `static <T> T first(List<T> a)` |
| `first<string>(arr)` | `Util.<String>first(list)`（一般靠推断，不用写） |
| `<T extends { id: number }>` | `<T extends HasId>` |

- **静态方法用不了类上的 T**：类的类型参数属于"某个对象"，static 方法不属于任何对象，所以 `Result.ok` 要自己再声明一个 ``。
- 示例里 `Result.fail("用户不存在")` 显式指定了 T，因为后面紧跟 `.map(String::length)`，编译器无法从上下文推断。

**4. 上界约束**

- `>`：T 必须能和自己比较大小，方法里才能调用 `compareTo`。这里的 extends 对接口也用 extends，不写 implements。
- 多个约束：`>`，类必须写在最前面。

**5. 三条限制（明天讲原因）**

- 类型参数只能是**引用类型**：没有 `List`，要写 `List`，所以会有自动装箱（回忆第 4 天）。
- 不能 `new T()`、不能 `new T[10]`。
- 不能 `obj instanceof List`。

**6. 后端项目里会天天见到的泛型**

```
Result<PageResult<UserDTO>> list(...)          // 统一返回体 + 分页
interface UserMapper extends BaseMapper<User> {}  // MyBatis-Plus：继承就有 CRUD
ResponseEntity<Result<Void>> delete(...)          // 没有 data 时用 Void
```

**面试这样答：**泛型是参数化类型，作用是把类型检查提前到编译期，并省去强制转换，Java 5 之前集合里都是 Object，类型错误只能在运行时暴露。泛型可以用在类、接口和方法上，泛型方法的类型参数写在返回值前面，静态方法不能使用类的类型参数。可以用 extends 设置上界，比如 T extends Comparable`<T>`。类型参数只能是引用类型，并且因为类型擦除，不能 new T 或对泛型类型做 instanceof。项目里最典型的用法是统一返回体 Result`<T>` 和 MyBatis-Plus 的 BaseMapper`<T>`。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `GenericDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 11        # 打开这一天
node study-days/day.js 11 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java GenericDemo.java
```

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.function.Function;
```

#### 第 2 段 · 原文件第 4～8 行

```java
public class GenericDemo {
    // ① 泛型类：后端统一返回体，T 是 data 的类型（Spring 项目里天天用）
    record Result<T>(int code, String msg, T data) {
        static <T> Result<T> ok(T data) { return new Result<>(0, "ok", data); }
        static <T> Result<T> fail(String msg) { return new Result<>(500, msg, null); }
```

#### 第 3 段 · 原文件第 10～14 行

```java
        // 把 data 从 T 转成 R，失败结果原样透传
        <R> Result<R> map(Function<T, R> fn) {
            return code == 0 ? ok(fn.apply(data)) : fail(msg);
        }
    }
```

#### 第 4 段 · 原文件第 16～17 行

```java
    // ② 两个类型参数
    record Pair<K, V>(K key, V value) {}
```

#### 第 5 段 · 原文件第 19～25 行

```java
    // ③ 泛型方法 + 上界：T 必须能比较大小
    static <T extends Comparable<T>> T max(List<T> list) {
        if (list.isEmpty()) throw new IllegalArgumentException("列表为空");
        T best = list.get(0);
        for (T x : list) if (x.compareTo(best) > 0) best = x;
        return best;
    }
```

#### 第 6 段 · 原文件第 27～32 行

```java
    // ④ 泛型方法：编译器根据参数推断 T
    static <T> List<T> repeat(T x, int n) {
        List<T> out = new ArrayList<>();
        for (int i = 0; i < n; i++) out.add(x);
        return out;
    }
```

#### 第 7 段 · 原文件第 34～38 行

```java
    @SuppressWarnings("unchecked") // raw 类型会有 unchecked 警告，演示用先压掉
    public static void main(String[] args) {
        Result<String> r = Result.ok("Bear");
        String name = r.data();                      // 不用强转，编译期就知道是 String
        System.out.println(r + " " + name.length());
```

#### 第 8 段 · 原文件第 40～41 行

```java
        Result<Integer> len = r.map(String::length);
        System.out.println(len.data() + 1);
```

#### 第 9 段 · 原文件第 43～44 行

```java
        Result<Integer> bad = Result.<String>fail("用户不存在").map(String::length);
        System.out.println(bad);
```

#### 第 10 段 · 原文件第 46～47 行

```java
        Pair<String, Long> p = new Pair<>("uid", 1001L);
        System.out.println(p.key() + "=" + p.value());
```

#### 第 11 段 · 原文件第 49～50 行

```java
        System.out.println(max(List.of(3, 9, 4)) + " " + max(List.of("apple", "pear", "fig")));
        System.out.println(repeat("ha", 3));
```

#### 第 12 段 · 原文件第 52～63 行

```java
        // 没有泛型的年代：raw List 什么都能放，取出来要强转，错了运行时才炸
        List raw = new ArrayList();
        raw.add("text");
        raw.add(42);
        try {
            String s = (String) raw.get(1);
        } catch (ClassCastException e) {
            System.out.println("ClassCastException: 运行时才发现类型错");
        }
        // List<int> 不允许：类型参数只能是引用类型，要写 List<Integer>
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
Result[code=0, msg=ok, data=Bear] 4
5
Result[code=500, msg=用户不存在, data=null]
uid=1001
9 pear
[ha, ha, ha]
ClassCastException: 运行时才发现类型错
```

## 自测题（先作答，再点开答案）

### 1. 先作答

List&lt;int&gt; list = new ArrayList&lt;&gt;();

- A. 正常编译
- B. 编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。类型参数只能是引用类型，要写 List&lt;Integer&gt;。

</details>

### 2. 看代码，猜输出

```python
class Box<T> {
  static T empty() { return null; }
}
```

- A. 正常编译
- B. 编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。静态方法不能使用类的类型参数 T，要写成 static &lt;T&gt; T empty()。

</details>

### 3. 看代码，猜输出

```python
static <T extends Comparable<T>> T max(List<T> list)
// 能调用 max(List.of(new Object())) 吗？
```

- A. 能
- B. 不能，Object 没实现 Comparable

<details><summary>答案与解析</summary>

**正确答案：B**。上界约束要求 T 实现 Comparable，编译期就会拦住。

</details>

### 4. 先作答

Java 泛型方法的类型参数写在哪？

- A. 方法名后面：T max&lt;T&gt;(...)
- B. 返回值前面：&lt;T&gt; T max(...)

<details><summary>答案与解析</summary>

**正确答案：B**。和 TS 不同，Java 写在修饰符和返回值类型之间。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 泛型的作用？</summary>

把类型检查提前到编译期，避免 ClassCastException，并省去强制类型转换。

</details>

<details><summary>2. 静态方法为什么不能用类的类型参数？</summary>

类的类型参数属于具体对象，静态方法不属于任何对象，要自己声明 &lt;T&gt;。

</details>

<details><summary>3. T extends Comparable&lt;T&gt; 是什么意思？</summary>

上界约束：T 必须实现 Comparable，方法里才能调用 compareTo。

</details>

## 动手任务

写 `Page.java`：泛型 record `PageResult(List records, long total, int page, int size)`。① 写静态泛型方法 `static  PageResult of(List all, int page, int size)`，从全量列表里切出第 page 页（page 从 1 开始，越界返回空列表）；② 再写 ` PageResult map(Function fn)`，把 User 分页转成 UserDTO 分页。用 10 条数据测试第 1、4、5 页。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是 7 年 TS 开发，今天学了 Java 泛型类和泛型方法。请出 4 道题，每道给一段 TS 泛型代码，让我改写成等价的 Java 代码，涵盖泛型类、泛型方法、extends 约束、静态方法的泛型。我写完后你指出错误和不地道的地方，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 11 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day010](../Day010/README.md) ｜ [总目录](../INDEX.md) ｜ [Day012 →](../Day012/README.md)
