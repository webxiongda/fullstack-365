# Day 023 · try-with-resources 与自定义异常

> 第 4 周 · 异常、Lambda 与 Stream ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-12（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 try-with-resources 自动关闭资源，会设计带错误码的业务异常和统一异常处理

**为什么值得学**：忘记关闭连接是连接池耗尽的常见原因；统一异常处理是每个 Spring Boot 项目第一天就要搭的基础设施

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
- `node study-days/day.js 23`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 23 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 23 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 23 天：try-with-resources 与自定义异常」，阶段目标：会用 try-with-resources 自动关闭资源，会设计带错误码的业务异常和统一异常处理。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. try-with-resources 的关闭顺序和异常处理？
2. 自定义业务异常怎么设计？
3. 全局异常处理器对未知异常怎么处理？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| effectively final | 见第 16 天：赋值后再没改过的变量 |
| Connection / PreparedStatement / ds | JDBC 的数据库连接 / 预编译 SQL 语句 / 数据源（连接池）；第 8 周细讲 |
| log | 日志对象，一般由 SLF4J 创建；第 38 天细讲 |
| Result.fail | 第 11 天统一返回体 Result 的"失败"工厂方法 |
| @RestControllerAdvice | Spring 注解，全局拦截 Controller 抛出的异常；第 5 周实现 |

**try-with-resources**（Java 7+）：资源写在 `try (...)` 括号里，块结束时自动调用 `close()`，不管有没有异常。资源类只要实现 `AutoCloseable` 接口。

```
// 老写法：finally 里关，还得判空、再 try 一层
Connection conn = null;
try { conn = ds.getConnection(); ... }
finally { if (conn != null) try { conn.close(); } catch (SQLException e) { ... } }

// 新写法：一行搞定
try (Connection conn = ds.getConnection();
     PreparedStatement ps = conn.prepareStatement(sql)) {
    ...
}
```

- 多个资源按**声明的相反顺序**关闭：先关语句，再关连接。
- try 块抛了异常、close 又抛了异常时，**主异常保留**，close 的异常挂在 `e.getSuppressed()` 里，不会互相覆盖。老写法里 finally 的异常会把主异常盖掉。
- Java 9 起可以直接写已有的 effectively final 变量：`try (conn) { ... }`。

**前端类比**：TS 5.2 的 `using` 声明（显式资源管理提案）就是照着这个设计的，离开作用域自动调用 `Symbol.dispose`。

**自定义业务异常**：

- 继承 **RuntimeException**，调用链上不用到处写 throws。
- 带上**错误码**，前端靠错误码判断展示什么，不靠解析中文消息。
- 按类型细分（NotFound、Forbidden、参数错误），全局处理器按类型映射 HTTP 状态码。
- 构造器保留 `(String msg, Throwable cause)` 版本，包装底层异常时不丢根因。

**统一异常处理**（第 5 周会在 Spring Boot 里实现，先看写法）：

```
@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler(BizException.class)
    public Result<Void> biz(BizException e) {
        return Result.fail(e.getCode(), e.getMessage());
    }
    @ExceptionHandler(Exception.class)
    public Result<Void> unknown(Exception e) {
        log.error("未知异常", e);          // 完整堆栈只进日志
        return Result.fail(500, "系统繁忙"); // 不把堆栈返回给前端
    }
}
```

今天的示例代码用一个 `handle()` 方法模拟了这个处理器。

**面试这样答：**try-with-resources 会在 try 块结束时按声明的相反顺序自动调用资源的 close，资源要实现 AutoCloseable；如果业务代码和 close 都抛异常，主异常保留，close 的异常作为 suppressed 附加上去，不会像 finally 那样把主异常覆盖。业务异常我会继承 RuntimeException 并带错误码，按类型细分，再用 @RestControllerAdvice 统一转换成标准返回体，未知异常只返回"系统繁忙"，完整堆栈记日志。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `TwrDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 23        # 打开这一天
node study-days/day.js 23 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java TwrDemo.java
```

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```java
public class TwrDemo {
    // 模拟一个用完必须关闭的资源（数据库连接、文件流、HTTP 连接）
    static class Res implements AutoCloseable {
        private final String name;
        private final boolean failOnClose;
```

#### 第 2 段 · 原文件第 7～11 行

```java
        Res(String name, boolean failOnClose) {
            this.name = name;
            this.failOnClose = failOnClose;
            System.out.println("打开 " + name);
        }
```

#### 第 3 段 · 原文件第 13～18 行

```java
        @Override
        public void close() {
            System.out.println("关闭 " + name);
            if (failOnClose) throw new IllegalStateException(name + " 关闭失败");
        }
    }
```

#### 第 4 段 · 原文件第 20～22 行

```java
    // 自定义业务异常：带错误码；继承 RuntimeException，调用链上不用到处写 throws
    static class BizException extends RuntimeException {
        private final int code;
```

#### 第 5 段 · 原文件第 24～27 行

```java
        BizException(int code, String msg) {
            super(msg);
            this.code = code;
        }
```

#### 第 6 段 · 原文件第 29～30 行

```java
        int code() { return code; }
    }
```

#### 第 7 段 · 原文件第 32～35 行

```java
    // 细分的子类，方便按类型处理
    static class NotFoundException extends BizException {
        NotFoundException(String what) { super(404, what + " 不存在"); }
    }
```

#### 第 8 段 · 原文件第 37～42 行

```java
    // 模拟 Service：查会话
    static String findSession(long userId, long sessionId) {
        if (sessionId == 404) throw new NotFoundException("会话 " + sessionId);
        if (userId != 1) throw new BizException(403, "无权访问");
        return "会话#" + sessionId;
    }
```

#### 第 9 段 · 原文件第 44～54 行

```java
    // 模拟全局异常处理器：把异常翻译成统一返回体，未知异常不暴露细节
    static String handle(Runnable r) {
        try {
            r.run();
            return "{code:0, msg:'ok'}";
        } catch (BizException e) {
            return "{code:" + e.code() + ", msg:'" + e.getMessage() + "'}";
        } catch (Exception e) {
            return "{code:500, msg:'系统繁忙'}";
        }
    }
```

#### 第 10 段 · 原文件第 56～60 行

```java
    public static void main(String[] args) {
        // 1. 多个资源：按声明的相反顺序自动关闭
        try (Res conn = new Res("连接", false); Res stmt = new Res("语句", false)) {
            System.out.println("执行 SQL");
        }
```

#### 第 11 段 · 原文件第 62～68 行

```java
        // 2. 业务异常 + 关闭异常同时发生：主异常保留，关闭异常挂在 suppressed 里
        try (Res f = new Res("文件", true)) {
            throw new IllegalArgumentException("读取失败");
        } catch (Exception e) {
            System.out.println("主异常: " + e.getMessage());
            for (Throwable s : e.getSuppressed()) System.out.println("被抑制: " + s.getMessage());
        }
```

#### 第 12 段 · 原文件第 70～76 行

```java
        // 3. 自定义异常 + 统一处理
        System.out.println(handle(() -> findSession(1, 7)));
        System.out.println(handle(() -> findSession(2, 7)));
        System.out.println(handle(() -> findSession(1, 404)));
        System.out.println(handle(() -> Integer.parseInt("not-a-number")));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
打开 连接
打开 语句
执行 SQL
关闭 语句
关闭 连接
打开 文件
关闭 文件
主异常: 读取失败
被抑制: 文件 关闭失败
{code:0, msg:'ok'}
{code:403, msg:'无权访问'}
{code:404, msg:'会话 404 不存在'}
{code:500, msg:'系统繁忙'}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
// Res 就是示例里的类：第二个参数 false 表示 close 时不抛异常
try (Res a = new Res("A", false); Res b = new Res("B", false)) {}
// close() 会打印自己的名字，输出顺序是？
```

- A. A B
- B. B A

<details><summary>答案与解析</summary>

**正确答案：B**。按声明的相反顺序关闭，后打开的先关。

</details>

### 2. 先作答

try 块里抛了异常 E1，close() 又抛了异常 E2，最终 catch 到的是？

- A. E2，E1 丢失
- B. E1，E2 在 getSuppressed() 里
- C. 两个都会被抛出

<details><summary>答案与解析</summary>

**正确答案：B**。try-with-resources 保留主异常，把 close 的异常作为 suppressed 附加上去。

</details>

### 3. 先作答

项目里自定义的业务异常，一般继承谁？

- A. Exception（受检）
- B. RuntimeException
- C. Error

<details><summary>答案与解析</summary>

**正确答案：B**。继承 RuntimeException 不用在整条调用链上写 throws，由全局异常处理器统一处理。

</details>

### 4. 看代码，猜输出

```python
catch (SQLException e) {
  throw new RuntimeException("保存失败");
}
// 这样写有什么问题？
```

- A. 没问题
- B. 丢了原始异常 e，应写成 new RuntimeException("保存失败", e)

<details><summary>答案与解析</summary>

**正确答案：B**。不传 cause，日志里看不到是哪条 SQL、什么原因失败的。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. try-with-resources 的关闭顺序和异常处理？</summary>

按声明的相反顺序关闭；try 块和 close 都抛异常时保留主异常，close 的异常放进 suppressed。

</details>

<details><summary>2. 自定义业务异常怎么设计？</summary>

继承 RuntimeException，带错误码，按类型细分，保留 cause 构造器，由全局异常处理器统一转成返回体。

</details>

<details><summary>3. 全局异常处理器对未知异常怎么处理？</summary>

完整堆栈记日志，给前端只返回通用的"系统繁忙"和错误码，不暴露内部细节。

</details>

## 动手任务

写 `Transfer.java`：定义 `BizException(int code, String msg)` 和两个子类 `InsufficientBalanceException`（错误码 4001）、`AccountNotFoundException`（4004）。实现 `transfer(from, to, cents)`，用 `Map` 存余额。再写一个实现 AutoCloseable 的 `TxLog`，在 close 时打印"日志已保存"。用 try-with-resources 包住转账，测试成功、余额不足、账户不存在三种情况。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在设计一个 Spring Boot 项目的异常体系（业务异常基类、错误码、全局异常处理器）。我先描述我的方案，请你按大厂代码规范 review：错误码怎么分段、哪些信息不能返回给前端、日志打在哪一层。只提问题和改进方向，不要直接给代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 23 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day022](../Day022/README.md) ｜ [总目录](../INDEX.md) ｜ [Day024 →](../Day024/README.md)
