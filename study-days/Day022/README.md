# Day 022 · 异常体系与受检异常

> 第 4 周 · 异常、Lambda 与 Stream ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-11（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：分清 Error、受检异常、非受检异常，掌握 try / catch / finally 的执行顺序和异常链

**为什么值得学**："受检异常和非受检异常的区别"是 Java 基础必问题；异常处理写得好不好，直接决定线上排障效率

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
- `node study-days/day.js 22`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 22 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 22 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 22 天：异常体系与受检异常」，阶段目标：分清 Error、受检异常、非受检异常，掌握 try / catch / finally 的执行顺序和异常链。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 受检异常和非受检异常的区别？
2. finally 里 return 有什么问题？
3. 包装异常时要注意什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| System.exit | 立即结束整个 JVM 进程，类似 Node 的 process.exit |
| 堆栈 stack trace | 异常创建时记录的方法调用链；收集它要遍历调用栈，有开销 |
| @SuppressWarnings | 见第 11 天 |
| 全局异常处理器 | 框架层统一 catch 异常并转成标准返回，类似 Express 的错误中间件；第 5 周实现 |
| heap dump | 把 JVM 内存里的所有对象存成文件，用 MAT 等工具分析谁占满了内存 |

#### 核心讲解

JS 里 `throw` 什么都行，TS 也没法在类型上标注一个函数会抛什么。Java 不一样：异常是有继承体系的类，而且编译器会**强制你处理一部分异常**。

```
Throwable
├── Error                 JVM 级严重问题，不要 catch：OutOfMemoryError、StackOverflowError
└── Exception
    ├── RuntimeException  非受检：NPE、IllegalArgumentException、IllegalStateException、
    │                      IndexOutOfBoundsException（子类 ArrayIndexOutOfBoundsException）、
    │                      ClassCastException、ArithmeticException
    └── 其他               受检：IOException、SQLException、InterruptedException
```

|  | 受检异常 checked | 非受检异常 unchecked |
| --- | --- | --- |
| 范围 | Exception 中除 RuntimeException 以外的 | RuntimeException 及子类 |
| 编译器 | 必须 catch 或在方法上 `throws`，否则编译失败 | 不强制 |
| 含义 | 外部原因，调用方可能恢复（文件不存在、网络断了） | 多半是程序 bug（空指针、参数非法） |

**try / catch / finally 规则**：

- catch 按顺序匹配，**子类必须写在父类前面**，反过来编译报错（子类那个 catch 永远到不了）。
- 多个异常处理方式一样时用 `catch (A | B e)`。
- `finally` 一定执行（除非 `System.exit` 或 JVM 崩溃）。try 里 return 时，**返回值先存起来**，再执行 finally，所以 finally 里改变量不影响已经确定的返回值。
- **不要在 finally 里 return**：它会覆盖 try 的返回值，还会把异常吞掉。

**Error 怎么处理**：OutOfMemoryError 这类 Error 不要 catch 后硬撑，要保留现场排查。启动参数加 `-XX:+HeapDumpOnOutOfMemoryError`，OOM 时 JVM 自动导出 heap dump 文件；也可以用 `jmap -dump` 手动导出，再用 MAT 分析。

**异常链**：底层异常包装成业务异常时，一定把原异常作为 cause 传进去：`new RuntimeException("加载配置失败", e)`。不传的话日志里只有上层信息，根因丢了。

**受检异常的争议**：它让签名变啰嗦，而且和 Lambda 配合很差（`Function` 不能抛受检异常）。所以 Spring 把 `SQLException` 统一转成了非受检的 `DataAccessException`。业务代码里自定义异常基本都继承 RuntimeException（明天讲）。

**几条实践**：只 catch 你能处理的异常；不要 `catch (Exception e) {}` 空着吞掉；不要用异常控制正常流程（创建异常要收集堆栈，开销不小）；日志在边界层打一次，不要每层都打。

**面试这样答：**Java 异常都继承 Throwable，分 Error 和 Exception。Error 是 JVM 级的严重问题，比如 OOM，一般不捕获；Exception 里 RuntimeException 及子类是非受检异常，多是程序 bug，编译器不强制处理；其余是受检异常，比如 IOException，必须 catch 或 throws。finally 一定执行，但不要在里面 return，会吞异常；包装异常时要保留 cause。实际项目里业务异常一般继承 RuntimeException，由全局异常处理器统一处理。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ExDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 22        # 打开这一天
node study-days/day.js 22 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ExDemo.java
```

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.io.*;
import java.util.*;
```

#### 第 2 段 · 原文件第 4～9 行

```java
public class ExDemo {
    // 受检异常（checked）：方法签名必须写 throws，调用方必须 catch 或继续往上抛
    static String readConfig(String name) throws IOException {
        if (!name.endsWith(".yml")) throw new FileNotFoundException(name + " 不存在");
        return "port: 8080";
    }
```

#### 第 3 段 · 原文件第 11～14 行

```java
    // 非受检异常（unchecked）：RuntimeException 的子类，编译器不强制处理
    static int parsePort(String s) {
        return Integer.parseInt(s);
    }
```

#### 第 4 段 · 原文件第 16～25 行

```java
    // finally 一定会执行：return 的值先存起来，再执行 finally
    static int tryFinally() {
        int x = 1;
        try {
            return x;
        } finally {
            x = 2;
            System.out.println("finally 执行了, x=" + x);
        }
    }
```

#### 第 5 段 · 原文件第 27～35 行

```java
    // 反面教材：finally 里写 return，会把 try 里的异常吞掉
    @SuppressWarnings("finally")
    static int swallow() {
        try {
            throw new IllegalStateException("真正的错误");
        } finally {
            return -1;
        }
    }
```

#### 第 6 段 · 原文件第 37～47 行

```java
    public static void main(String[] args) {
        // 1. catch 顺序：子类在前，父类在后
        try {
            System.out.println(readConfig("app.yml"));
            readConfig("app.txt");
            System.out.println("这行不会执行");
        } catch (FileNotFoundException e) {
            System.out.println("子类先 catch: " + e.getMessage());
        } catch (IOException e) {
            System.out.println("父类兜底");
        }
```

#### 第 7 段 · 原文件第 49～56 行

```java
        // 2. 多异常合并 catch，用 | 连接
        for (String s : List.of("80", "abc")) {
            try {
                System.out.println("端口 " + parsePort(s));
            } catch (NumberFormatException | NullPointerException e) {
                System.out.println(e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        }
```

#### 第 8 段 · 原文件第 58～59 行

```java
        // 3. finally 执行顺序：返回的是 1，不是 2
        System.out.println("返回 " + tryFinally());
```

#### 第 9 段 · 原文件第 61～62 行

```java
        // 4. finally 里 return 吞异常
        System.out.println("swallow 返回 " + swallow() + "，异常不见了");
```

#### 第 10 段 · 原文件第 64～73 行

```java
        // 5. 异常链：包装成新异常时把原异常作为 cause 传进去，排查时才能找到根因
        try {
            try {
                readConfig("db.txt");
            } catch (IOException e) {
                throw new RuntimeException("加载配置失败", e);
            }
        } catch (RuntimeException e) {
            System.out.println(e.getMessage() + " <- 根因 " + e.getCause().getClass().getSimpleName());
        }
```

#### 第 11 段 · 原文件第 75～80 行

```java
        // 6. 继承关系：Throwable 下面分 Error 和 Exception
        System.out.println(new FileNotFoundException() instanceof IOException);
        System.out.println("RuntimeException 的父类: " + RuntimeException.class.getSuperclass().getSimpleName());
        System.out.println("Exception / Error 的父类: " + Exception.class.getSuperclass().getSimpleName() + " / " + Error.class.getSuperclass().getSimpleName());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
port: 8080
子类先 catch: app.txt 不存在
端口 80
NumberFormatException: For input string: "abc"
finally 执行了, x=2
返回 1
swallow 返回 -1，异常不见了
加载配置失败 <- 根因 FileNotFoundException
true
RuntimeException 的父类: Exception
Exception / Error 的父类: Throwable / Throwable
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
static int f() {
  try { return 1; }
  finally { System.out.print("F "); }
}
System.out.println(f());
```

- A. 1
- B. F 1
- C. 1 F

<details><summary>答案与解析</summary>

**正确答案：B**。f() 先执行完（包括 finally 打印 F），println 才拿到返回值 1 打印。

</details>

### 2. 先作答

IOException 属于哪一类？

- A. 受检异常，必须 catch 或 throws
- B. 非受检异常
- C. Error

<details><summary>答案与解析</summary>

**正确答案：A**。IOException 继承 Exception 但不是 RuntimeException，所以是受检异常。

</details>

### 3. 看代码，猜输出

```python
try { int[] a = new int[1]; a[2] = 1; }
catch (RuntimeException e) { System.out.println("R"); }
catch (ArrayIndexOutOfBoundsException e) { System.out.println("A"); }
```

- A. R
- B. A
- C. 编译错误

<details><summary>答案与解析</summary>

**正确答案：C**。父类 RuntimeException 写在前面，后面的子类 catch 永远到不了，编译器直接报错。

</details>

### 4. 先作答

线上出现 OutOfMemoryError，应该 catch 住让服务继续跑吗？

- A. 应该，防止服务挂掉
- B. 一般不应该，要 dump 内存排查根因

<details><summary>答案与解析</summary>

**正确答案：B**。Error 表示 JVM 已经处于不健康状态，硬撑着跑结果不可预期。正确做法是保留现场（heap dump）排查。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 受检异常和非受检异常的区别？</summary>

受检异常（Exception 中除 RuntimeException 外）编译器强制 catch 或 throws，表示可恢复的外部问题；非受检异常（RuntimeException 及子类）不强制，多是程序 bug。

</details>

<details><summary>2. finally 里 return 有什么问题？</summary>

会覆盖 try 里的返回值，还会吞掉 try 里抛出的异常，导致问题被掩盖。

</details>

<details><summary>3. 包装异常时要注意什么？</summary>

把原异常作为 cause 传进新异常，保留异常链，否则根因丢失，日志里查不到真正原因。

</details>

## 动手任务

写 `ParseAge.java`：实现 `static int parseAge(String s)`，s 为 null、不是数字、小于 0 或大于 150 时，统一抛 `IllegalArgumentException`，消息写清原因，不是数字的情况要把 `NumberFormatException` 作为 cause 传进去。在 main 里用 5 个输入测试，打印每个结果或异常消息，以及 cause 的类名。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学了 Java 异常体系。请给我 4 道"猜输出"题，覆盖 finally 执行顺序、finally 里 return、catch 顺序、异常链 cause。一次一道，我答完你再揭晓并解释，最后总结我哪类题最容易错。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 22 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day021](../Day021/README.md) ｜ [总目录](../INDEX.md) ｜ [Day023 →](../Day023/README.md)
