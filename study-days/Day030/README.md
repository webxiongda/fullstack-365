# Day 030 · JUnit 5 + Mockito 单测

> 第 5 周 · Java 工程化与 Spring Boot 入门 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-19（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 JUnit 5 写单元测试：断言、异常断言、边界值、参数化，并理解测试框架的原理

**为什么值得学**：大厂代码合入要求单测覆盖；"怎么保证代码质量"、"单测怎么写"在面试和 Code Review 中都会被问到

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
- `node study-days/day.js 30`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 30 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 30 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 30 天：JUnit 5 + Mockito 单测」，阶段目标：会用 JUnit 5 写单元测试：断言、异常断言、边界值、参数化，并理解测试框架的原理。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. JUnit 5 的常用注解？
2. 单元测试里依赖数据库怎么办？
3. 为什么不是所有测试都用 @SpringBootTest？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 反射 | 运行时读取类的方法、注解并调用，类似 JS 遍历对象属性再调用 |
| InvocationTargetException | 反射调用的方法内部抛了异常，被包了一层 |
| @Mock / @InjectMocks | @Mock 造假依赖，@InjectMocks 把假依赖注入被测对象 |
| verify / never() | 断言某个 mock 方法被调用过几次，never() 表示一次都没调 |
| JaCoCo | 见第 37 天：测试覆盖率统计工具 |
| @WebMvcTest | 只启动 Web 层（Controller）的测试，比整个容器快 |

结论：**JUnit 5 ≈ Jest / Vitest**。概念几乎一一对应，差别在于 Java 用注解标记测试方法。

| JUnit 5 | Jest / Vitest | 说明 |
| --- | --- | --- |
| `@Test` | `test()` | 一个测试用例 |
| `@BeforeEach` / `@AfterEach` | `beforeEach` | 每个用例前后执行 |
| `@BeforeAll`（static） | `beforeAll` | 整个类只执行一次 |
| `assertEquals(期望, 实际)` | `expect(实际).toBe(期望)` | 注意 JUnit 是**期望值在前**。写反后失败信息会变成"expected: 实际值 but was: 期望值"，排查的人会以为代码算出了期望值，去改错地方 |
| `assertThrows` | `toThrow` | 断言抛出异常 |
| `@ParameterizedTest` | `test.each` | 一组数据跑同一个用例 |
| Mockito `mock()` | `vi.fn()` / `jest.mock` | 替换依赖 |

**框架原理**（下面的代码就是这么做的）：

- 用反射扫描测试类里带 `@Test` 的方法，逐个调用。
- **每个测试方法都会新建一个测试类实例**（默认 PER_METHOD 生命周期），所以用例之间的字段互不影响。
- 断言失败就是抛出 `AssertionError`，框架捕获到异常就判定失败；没抛异常就算通过。

**怎么写好单测**：

- **AAA 结构**：Arrange 准备数据，Act 调用被测方法，Assert 断言结果。
- **边界值**：0、负数、刚好等于阈值、null、空集合。下面的代码里"刚好 100 元"这个用例就抓到了 `>` 应该是 `>=` 的 bug。
- 测试代码放 `src/test/java`，类名以 `Test` 结尾，`mvn test` 时由 surefire 插件执行；只跑一个类用 `mvn test -Dtest=PriceCalculatorTest`。
- 依赖数据库、远程接口的类用 **Mockito** 模拟，让单测快且稳定。

```
class PriceCalculatorTest {
    private PriceCalculator calc;

    @BeforeEach
    void setUp() { calc = new PriceCalculator(); }

    @ParameterizedTest(name = "{0} 分应付 {1} 分")
    @CsvSource({"9900, 9900", "10000, 9000", "20000, 19000"})
    void pay(long input, long expected) {
        assertEquals(expected, calc.pay(input));
    }

    @Test
    @DisplayName("负数金额抛异常")
    void negative() {
        var e = assertThrows(IllegalArgumentException.class, () -> calc.pay(-1));
        assertEquals("金额不能为负", e.getMessage());
    }
}

// Mockito：模拟依赖，只测 Service 自己的逻辑
@ExtendWith(MockitoExtension.class)
class OrderServiceTest {
    @Mock OrderMapper mapper;
    @InjectMocks OrderService service;

    @Test
    void notFound() {
        when(mapper.findById(1L)).thenReturn(null);
        assertThrows(BizException.class, () -> service.pay(1L));
        verify(mapper, never()).updateStatus(anyLong(), anyInt());
    }
}
```

在 Spring Boot 里，`@SpringBootTest` 会启动整个容器，很慢，适合少量集成测试；业务逻辑优先写纯 Java + Mockito 的单元测试，Controller 层用 `@WebMvcTest` 只加载 Web 层。覆盖率用 JaCoCo 统计，但覆盖率高不代表没有 bug，关键是边界用例。

**面试这样答：**我用 JUnit 5 加 Mockito 写单测，按 Arrange、Act、Assert 组织，重点覆盖边界值和异常分支，外部依赖用 Mockito 模拟，保证单测快且稳定。JUnit 的原理是反射找到 @Test 方法逐个执行，每个方法新建测试实例保证隔离，断言失败本质是抛 AssertionError。集成测试才用 @SpringBootTest，因为它要启动整个容器。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MiniJUnit.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 30        # 打开这一天
node study-days/day.js 30 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MiniJUnit.java
```

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;
```

#### 第 2 段 · 原文件第 5～8 行

```java
public class MiniJUnit {
    // 自己定义两个注解，模拟 JUnit 5 的 @Test 和 @BeforeEach
    @Retention(RetentionPolicy.RUNTIME) @interface Test { String value() default ""; }
    @Retention(RetentionPolicy.RUNTIME) @interface BeforeEach {}
```

#### 第 3 段 · 原文件第 10～14 行

```java
    // 迷你断言：失败就抛 AssertionError，测试框架靠"有没有抛异常"判断成败
    static void assertEquals(Object expected, Object actual) {
        if (!Objects.equals(expected, actual))
            throw new AssertionError("expected: <" + expected + "> but was: <" + actual + ">");
    }
```

#### 第 4 段 · 原文件第 16～22 行

```java
    static <T extends Throwable> T assertThrows(Class<T> type, Runnable r) {
        try { r.run(); } catch (Throwable t) {
            if (type.isInstance(t)) return type.cast(t);
            throw new AssertionError("期望抛 " + type.getSimpleName() + "，实际抛 " + t.getClass().getSimpleName());
        }
        throw new AssertionError("期望抛 " + type.getSimpleName() + "，但什么都没抛");
    }
```

#### 第 5 段 · 原文件第 24～30 行

```java
    // 被测代码：满 100 元减 10 元，单位是分（这里故意留了一个边界 bug）
    static class PriceCalculator {
        long pay(long cents) {
            if (cents < 0) throw new IllegalArgumentException("金额不能为负");
            return cents > 100_00 ? cents - 10_00 : cents; // bug：应该是 >=
        }
    }
```

#### 第 6 段 · 原文件第 32～35 行

```java
    // 测试类：每个测试方法都会 new 一个新实例，测试之间互不影响
    static class PriceCalculatorTest {
        PriceCalculator calc;
        int counter = 0;
```

#### 第 7 段 · 原文件第 37 行

```java
        @BeforeEach void setUp() { calc = new PriceCalculator(); counter++; }
```

#### 第 8 段 · 原文件第 39～47 行

```java
        @Test("不满 100 不减") void t1_notEnough() { assertEquals(99_00L, calc.pay(99_00)); }
        @Test("满 200 减 10") void t2_enough() { assertEquals(190_00L, calc.pay(200_00)); }
        @Test("刚好 100 也要减") void t3_boundary() { assertEquals(90_00L, calc.pay(100_00)); }
        @Test("负数抛异常") void t4_negative() {
            var e = assertThrows(IllegalArgumentException.class, () -> calc.pay(-1));
            assertEquals("金额不能为负", e.getMessage());
        }
        @Test("每个测试都是新实例") void t5_fresh() { assertEquals(1, counter); }
    }
```

#### 第 9 段 · 原文件第 49～64 行

```java
    // 迷你测试运行器：反射找到所有 @Test 方法，逐个执行并统计
    static void run(Class<?> clazz) throws Exception {
        List<Method> tests = new ArrayList<>();
        Method before = null;
        for (Method m : clazz.getDeclaredMethods()) {
            if (m.isAnnotationPresent(Test.class)) tests.add(m);
            if (m.isAnnotationPresent(BeforeEach.class)) before = m;
        }
        tests.sort(Comparator.comparing(Method::getName)); // 反射返回的顺序不固定，排序保证输出稳定
        int pass = 0;
        for (Method m : tests) {
            Object instance = clazz.getDeclaredConstructor().newInstance();
            String name = m.getAnnotation(Test.class).value();
            try {
                if (before != null) before.invoke(instance);
                m.invoke(instance);
```

#### 第 10 段 · 原文件第 65～72 行

```java
                pass++;
                System.out.println("✅ " + name);
            } catch (InvocationTargetException e) { // 测试方法里抛出的异常被包了一层
                System.out.println("❌ " + name + " → " + e.getCause().getMessage());
            }
        }
        System.out.printf("测试 %d 个，通过 %d，失败 %d%n", tests.size(), pass, tests.size() - pass);
    }
```

#### 第 11 段 · 原文件第 74～77 行

```java
    public static void main(String[] args) throws Exception {
        run(PriceCalculatorTest.class);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
✅ 不满 100 不减
✅ 满 200 减 10
❌ 刚好 100 也要减 → expected: <9000> but was: <10000>
✅ 负数抛异常
✅ 每个测试都是新实例
测试 5 个，通过 4，失败 1
```

## 自测题（先作答，再点开答案）

### 1. 先作答

JUnit 5 默认情况下，同一个测试类里的两个 @Test 方法用的是同一个实例吗？

- A. 是同一个
- B. 每个方法新建一个实例

<details><summary>答案与解析</summary>

**正确答案：B**。默认生命周期是 PER_METHOD，保证用例之间互不影响。

</details>

### 2. 看代码，猜输出

```python
assertEquals(calc.pay(100), 90);
这行有什么不规范？
```

- A. 没问题
- B. 期望值和实际值写反了，失败信息会误导人
- C. 必须用 assertTrue

<details><summary>答案与解析</summary>

**正确答案：B**。JUnit 的签名是 assertEquals(expected, actual)。写反后失败提示会显示"expected: 程序算出的值 but was: 你写的期望值"，看报错的人会把两者理解反，去改错地方。

</details>

### 3. 先作答

满 100 减 10 的规则，下面哪组用例最能发现 &gt; 和 &gt;= 写错的 bug？

- A. 50、200
- B. 99、100、101
- C. 1000、2000

<details><summary>答案与解析</summary>

**正确答案：B**。边界值测试：阈值本身和它两侧的值。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. JUnit 5 的常用注解？</summary>

@Test、@BeforeEach / @AfterEach、@BeforeAll / @AfterAll（static）、@DisplayName、@ParameterizedTest。

</details>

<details><summary>2. 单元测试里依赖数据库怎么办？</summary>

用 Mockito mock 掉 Mapper / 远程客户端，只测当前类的逻辑；真的要连库放到集成测试。

</details>

<details><summary>3. 为什么不是所有测试都用 @SpringBootTest？</summary>

它要启动整个 Spring 容器，慢；单测优先纯 Java + Mockito，Web 层用 @WebMvcTest 切片。

</details>

## 动手任务

在 `~/java-365/day39/` 给第 4 天的 `Stock.take` 写测试：用 MiniJUnit 的写法（或者有 Maven 的话用真正的 JUnit 5）写至少 5 个用例：正常扣减、库存刚好够、库存不足、商品不存在、数量为 0 或负数。先跑出失败，再修代码让全部通过。交付：测试代码和最终输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我写了一个方法和它的单元测试（贴在下面）。请你只做一件事：找出我漏掉的边界用例和异常分支，按"输入 → 期望结果 → 为什么要测"列出来，不要帮我写测试代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 30 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day029](../Day029/README.md) ｜ [总目录](../INDEX.md) ｜ [Day031 →](../Day031/README.md)
