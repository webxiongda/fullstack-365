# Day 008 · 类、封装、static 与构造器

> 第 2 周 · 面向对象与泛型 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2026-12-28（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：学会定义类：字段、构造器、封装、this、static

**为什么值得学**：Spring 里的 Entity、DTO、Service 全是类；封装是面向对象三大特性之一，面试必问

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
- `node study-days/day.js 8`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 8 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 8 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 8 天：类、封装、static 与构造器」，阶段目标：学会定义类：字段、构造器、封装、this、static。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 面向对象三大特性？
2. 封装的好处？
3. static 方法里能直接访问普通字段吗？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| static class 嵌套类 | 写在另一个类里面的类，示例为了单文件运行才这么写；第 16 天细讲 |
| 包 package | 类所在的目录 / 命名空间，类似前端按文件夹分模块；第 11 天细讲 |
| throw / 异常 | throw new XxxException("原因") 抛出错误，同 JS 的 throw new Error() |
| IllegalArgumentException | JDK 自带的"参数不合法"异常，校验入参时最常用 |

和 TS 的 class 很像，区别在于 Java 更强调**封装**：

- 字段一般写成 `private`，通过方法访问，外部不能直接改。
- 构造器名字和类名相同，没有返回值。不写时编译器生成一个无参构造器。
- `this` 指当前对象，用来区分同名的参数和字段。
- `static` 字段属于类，所有对象共享一份，例如计数器。
- `final` 字段只能在构造器里赋值一次。
- 对象变量存的是引用：`Account c = a;` 之后 a 和 c 是同一个对象。

**为什么要封装**：把校验逻辑放在方法里（比如存款金额必须大于 0），任何调用方都绕不过去，数据始终合法。

#### 一个对象创建时，代码按什么顺序执行

面试常考"初始化顺序"。规则是：**类第一次被用到时**先做静态部分（只做一次），之后**每次 new** 再做实例部分。

```
static int n = init("静态字段");
static { System.out.println("静态代码块"); }
int a = init("实例字段");
F() { System.out.println("构造器"); }

// 第一次 new F() 时输出：
// 静态字段 → 静态代码块 → 实例字段 → 构造器
// 再 new 一次只输出：实例字段 → 构造器
```

同类型的按代码书写顺序执行；有父类时先父后子（父静态 → 子静态 → 父实例 + 父构造 → 子实例 + 子构造）。

#### 访问修饰符

| 修饰符 | 谁能访问 | TS 类比 |
| --- | --- | --- |
| private | 只有本类 | private / #field |
| （不写） | 同一个包 | 无 |
| protected | 同包 + 子类 | protected |
| public | 所有人 | public |

#### getter / setter 不是必须的

只读字段用 `final` + getter，不提供 setter；需要校验的修改写成有业务含义的方法（`deposit`、`withdraw`），而不是 `setBalance`。后面学的 record 和 Lombok 会帮你省掉样板代码，但封装的思路不变。

#### this 的三种用法

- `this.owner = owner`：区分同名字段和参数。
- `this(...)`：在构造器第一行调用另一个构造器，减少重复。
- `return this`：链式调用，比如 StringBuilder 的 `append`。

**面试这样答：**封装就是把字段设成 private，只通过方法访问，把校验逻辑放在方法里，保证数据始终合法。static 成员属于类，所有对象共享一份；static 方法里没有 this，不能直接访问实例字段。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Bank.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 8        # 打开这一天
node study-days/day.js 8 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Bank.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```java
public class Bank {
    static class Account {
        private static int count = 0;
        private final String owner;
        private long balanceCents;
```

#### 第 2 段 · 原文件第 7～10 行

```java
        Account(String owner) {
            this.owner = owner;
            count++;
        }
```

#### 第 3 段 · 原文件第 12～15 行

```java
        void deposit(long cents) {
            if (cents <= 0) throw new IllegalArgumentException("金额必须大于 0");
            balanceCents += cents;
        }
```

#### 第 4 段 · 原文件第 17～21 行

```java
        boolean withdraw(long cents) {
            if (cents > balanceCents) return false;
            balanceCents -= cents;
            return true;
        }
```

#### 第 5 段 · 原文件第 23～26 行

```java
        long getBalanceCents() { return balanceCents; }
        String getOwner() { return owner; }
        static int getCount() { return count; }
    }
```

#### 第 6 段 · 原文件第 28～43 行

```java
    public static void main(String[] args) {
        Account a = new Account("Bear");
        Account b = new Account("Panda");
        a.deposit(10_000);
        System.out.println(a.withdraw(3_000) + " " + a.getBalanceCents());
        System.out.println(a.withdraw(99_999) + " " + a.getBalanceCents());
        System.out.println(Account.getCount());
        Account c = a;
        c.deposit(1);
        System.out.println(a.getBalanceCents());
        try {
            b.deposit(-5);
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }
    }
```

#### 第 7 段 · 原文件第 44 行

```java
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
true 7000
false 7000
2
7001
金额必须大于 0
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
Account c = a;
c.deposit(1);
// a 的余额会变吗？
```

- A. 会
- B. 不会

<details><summary>答案与解析</summary>

**正确答案：A**。c 和 a 指向同一个对象。

</details>

### 2. 先作答

static 字段 count 被几个对象共享？

- A. 每个对象一份
- B. 所有对象共享一份

<details><summary>答案与解析</summary>

**正确答案：B**。static 属于类本身。

</details>

### 3. 看代码，猜输出

```python
private final String owner;
// 能在 deposit 方法里给 owner 赋值吗？
```

- A. 能
- B. 不能，编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。final 字段只能在声明或构造器中赋值一次。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 面向对象三大特性？</summary>

封装、继承、多态。

</details>

<details><summary>2. 封装的好处？</summary>

隐藏内部状态，所有修改必须经过方法，校验逻辑集中，数据始终合法。

</details>

<details><summary>3. static 方法里能直接访问普通字段吗？</summary>

不能。static 方法属于类，没有 this，不知道是哪个对象的字段。

</details>

## 动手任务

写 `Cart.java`：购物车类，私有字段存商品数量和总价（分），提供 `add(long priceCents, int qty)`、`clear()`、`getTotalCents()`。qty ≤ 0 时抛 IllegalArgumentException。在 main 里测试正常和异常两种情况。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是前端，熟悉 TS 的 class。请对比 TS class 和 Java class 的 5 个关键差异（访问修饰符、构造器、static、getter 等），用表格展示，每行一句话。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 8 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day007](../Day007/README.md) ｜ [总目录](../INDEX.md) ｜ [Day009 →](../Day009/README.md)
