# Day 054 · @Transactional 与事务失效场景

> 第 8 周 · MyBatis 与事务 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-02-12（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 @Transactional，能说清它靠代理实现，并解释 6 种常见失效场景

**为什么值得学**："事务为什么没回滚"是真实线上事故，也是 Spring 面试必问题，答出代理原理是加分点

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
- `node study-days/day.js 54`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 54 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 54 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 54 天：@Transactional 与事务失效场景」，阶段目标：会用 @Transactional，能说清它靠代理实现，并解释 6 种常见失效场景。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. @Transactional 的实现原理？
2. @Transactional 失效的常见场景？
3. REQUIRED 和 REQUIRES_NEW 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 受检异常 | 见第 22 天：编译器强制你 catch 或声明的异常，如 IOException |
| Bean | 见第 31 天：交给 Spring 容器管理的对象 |
| AopContext | 拿到当前对象代理的工具类，用来解决自调用 |
| setRollbackOnly | 手动把当前事务标记为"只能回滚"，不抛异常也回滚 |
| MQ | 消息队列：把任务发出去由别的服务异步处理 |
| ThreadLocal | 见第 38 天：每个线程各存一份的变量 |

**结论**：`@Transactional` 不是魔法，是 Spring 给你的 Bean 套了一层**代理**。调用先进代理：开事务 → 调真实方法 → 正常就提交，抛异常就回滚。**凡是绕过代理的调用，事务都不生效**。

```
@Service
public class OrderService {
    @Transactional(rollbackFor = Exception.class)
    public void createOrder(OrderDTO dto) {
        orderMapper.insert(toOrder(dto));      // 1. 写订单
        stockMapper.deduct(dto.getSkuId());    // 2. 扣库存，失败就整体回滚
    }
}
```

**代理的执行过程**（今天的代码就是在模拟这个）：

```
调用方 → 代理对象 → TransactionInterceptor
                      ├─ 从连接池拿连接，setAutoCommit(false)
                      ├─ 调用真实对象的 createOrder
                      ├─ 正常返回 → commit
                      └─ 抛出异常 → 判断是否需要回滚 → rollback
```

前端类比：像给函数包了一层高阶函数 `withTransaction(fn)`。你在 fn 里面直接调另一个内部函数，外面的包装管不到它。

| 失效场景 | 原因 | 怎么改 |
| --- | --- | --- |
| 同类方法自调用 `this.inner()` | this 是原始对象，没经过代理 | 拆到另一个 Bean，或注入自己 / AopContext.currentProxy() |
| 方法不是 public | Spring 默认只代理 public 方法 | 改成 public |
| 抛出受检异常（如 IOException） | 默认只对 RuntimeException 和 Error 回滚 | `rollbackFor = Exception.class` |
| 异常被自己 catch 吞掉 | 代理看不到异常，以为成功 | catch 后重新抛出，或 setRollbackOnly |
| 类没被 Spring 管理 | 自己 new 出来的对象没有代理 | 用注入的 Bean |
| 多线程里操作数据库 | 事务绑定在当前线程的连接上 | 不要在事务里开新线程写库 |

- **传播行为**：默认 REQUIRED（有事务就加入，没有就新建）；REQUIRES_NEW 挂起外层、新开一个独立事务，常用于"不管主流程成败都要记日志"。
- **大事务问题**：事务里调 HTTP、调大模型、发 MQ，会长时间占着数据库连接，连接池很快被打满。事务里只放数据库操作，远程调用移到事务外面。
- 只读查询可以加 `@Transactional(readOnly = true)`，部分数据库会做优化。

**面试这样答：**@Transactional 基于 AOP 代理实现，调用经过代理时由 TransactionInterceptor 开启事务，方法正常返回就提交，抛出 RuntimeException 就回滚。所以绕过代理就会失效，最典型的是同类里 this 自调用，此外还有非 public 方法、受检异常默认不回滚、异常被 catch 吞掉、对象不归 Spring 管、多线程。实际项目里我统一写 rollbackFor = Exception.class，并且不在事务里做远程调用，避免大事务占满连接池。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `TxProxy.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 54        # 打开这一天
node study-days/day.js 54 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java TxProxy.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;
```

#### 第 2 段 · 原文件第 5～6 行

```java
public class TxProxy {
    @Retention(RetentionPolicy.RUNTIME) @interface Tx {}         // 模拟 @Transactional
```

#### 第 3 段 · 原文件第 8 行

```java
    static List<String> db = new ArrayList<>();                   // 模拟数据库里的订单表
```

#### 第 4 段 · 原文件第 10 行

```java
    interface OrderService { void createOrder(String no); void batch(); }
```

#### 第 5 段 · 原文件第 12～20 行

```java
    static class OrderServiceImpl implements OrderService {
        @Tx public void createOrder(String no) {
            db.add(no);                                           // 第 1 步：写订单
            if (no.startsWith("BAD")) throw new RuntimeException("扣库存失败");  // 第 2 步失败
        }
        public void batch() {                                     // 没有 @Tx 的方法
            this.createOrder("BAD-2");                            // 自调用：this 是原始对象，不是代理
        }
    }
```

#### 第 6 段 · 原文件第 22～37 行

```java
    // 模拟 Spring 的事务代理：调用前开事务，异常回滚，正常提交
    static OrderService proxy(OrderService target) {
        return (OrderService) Proxy.newProxyInstance(
                OrderService.class.getClassLoader(), new Class<?>[]{OrderService.class},
                (p, m, args) -> {
                    Method impl = target.getClass().getMethod(m.getName(), m.getParameterTypes());
                    if (!impl.isAnnotationPresent(Tx.class)) {    // 没有 @Tx：直接放行，不开事务
                        try { return m.invoke(target, args); } catch (InvocationTargetException e) { throw e.getCause(); }
                    }
                    List<String> snapshot = new ArrayList<>(db);  // begin：记下事务开始前的状态
                    System.out.println("  [代理] 开启事务 " + m.getName());
                    try {
                        Object r = m.invoke(target, args);
                        System.out.println("  [代理] 提交");
                        return r;
                    } catch (InvocationTargetException e) {
```

#### 第 7 段 · 原文件第 38～43 行

```java
                        db = snapshot;                            // rollback
                        System.out.println("  [代理] 回滚：" + e.getCause().getMessage());
                        throw e.getCause();
                    }
                });
    }
```

#### 第 8 段 · 原文件第 45～49 行

```java
    static void call(String title, Runnable r) {
        System.out.println(title);
        try { r.run(); } catch (RuntimeException e) { System.out.println("  调用方收到异常：" + e.getMessage()); }
        System.out.println("  订单表 = " + db);
    }
```

#### 第 9 段 · 原文件第 51～57 行

```java
    public static void main(String[] args) {
        OrderService service = proxy(new OrderServiceImpl());    // Spring 注入给你的就是这个代理
        call("① 通过代理调用，成功", () -> service.createOrder("OK-1"));
        call("② 通过代理调用，失败", () -> service.createOrder("BAD-1"));
        call("③ 自调用 this.createOrder，失败", service::batch);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
① 通过代理调用，成功
  [代理] 开启事务 createOrder
  [代理] 提交
  订单表 = [OK-1]
② 通过代理调用，失败
  [代理] 开启事务 createOrder
  [代理] 回滚：扣库存失败
  调用方收到异常：扣库存失败
  订单表 = [OK-1]
③ 自调用 this.createOrder，失败
  调用方收到异常：扣库存失败
  订单表 = [OK-1, BAD-2]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
@Service class A {
  public void outer() { this.inner(); }
  @Transactional public void inner() { insert(); throw new RuntimeException(); }
}
// 外部调用 a.outer()，insert 的数据会回滚吗？
```

- A. 会回滚
- B. 不会，自调用没经过代理

<details><summary>答案与解析</summary>

**正确答案：B**。this.inner() 直接调原始对象，TransactionInterceptor 没机会介入。

</details>

### 2. 看代码，猜输出

```python
@Transactional
public void save() throws IOException {
  insert();
  throw new IOException("文件写失败");
}
// 会回滚吗？
```

- A. 会
- B. 不会，默认只回滚 RuntimeException 和 Error

<details><summary>答案与解析</summary>

**正确答案：B**。IOException 是受检异常，要写 rollbackFor = Exception.class。

</details>

### 3. 看代码，猜输出

```python
@Transactional
public void pay() {
  try { deduct(); } catch (Exception e) { log.error("扣款失败", e); }
}
// deduct 抛异常时会回滚吗？
```

- A. 会
- B. 不会，异常被吞掉了，代理认为方法成功

<details><summary>答案与解析</summary>

**正确答案：B**。代理只能看到方法有没有抛出异常。

</details>

### 4. 先作答

下单事务里要调大模型生成商品文案（耗时 5 秒），放在哪更合适？

- A. 放在 @Transactional 方法里，保证一致
- B. 放在事务外面，事务里只做数据库操作

<details><summary>答案与解析</summary>

**正确答案：B**。远程调用会长时间占着数据库连接，并发一高连接池就被打满。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. @Transactional 的实现原理？</summary>

基于 AOP 代理，调用经过代理时由 TransactionInterceptor 开事务，正常返回提交，抛 RuntimeException 回滚。

</details>

<details><summary>2. @Transactional 失效的常见场景？</summary>

同类自调用、非 public、受检异常未配 rollbackFor、异常被 catch 吞掉、对象不归 Spring 管理、多线程。

</details>

<details><summary>3. REQUIRED 和 REQUIRES_NEW 的区别？</summary>

REQUIRED 有事务就加入、没有就新建；REQUIRES_NEW 挂起外层，开一个独立事务，各自提交回滚。

</details>

## 动手任务

在 `TxProxy.java` 里加两个实验：① 给 `@Tx` 加 `rollbackFor` 的概念，让 `createOrder` 抛一个受检异常（自定义 `class BizException extends Exception`），默认不回滚、配置后回滚；② 把 `batch()` 改成通过代理调用（给 Impl 注入代理自身），证明事务恢复生效。打印前后订单表。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学了 @Transactional 的代理原理和失效场景。请你给我 4 段 Spring 代码，每段问我"事务会不会生效、为什么"，一段一段来，我回答后你再点评，答错时只给提示让我再想一次。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 54 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day053](../Day053/README.md) ｜ [总目录](../INDEX.md) ｜ [Day055 →](../Day055/README.md)
