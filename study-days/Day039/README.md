# Day 039 · 统一返回体与全局异常处理

> 第 6 周 · Spring Boot 分层与接口规范 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-28（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：设计统一返回体 Result，用 @RestControllerAdvice 把所有异常统一转成规范的响应

**为什么值得学**：统一返回体是前后端约定的基础，前端拦截器靠它统一弹错；"全局异常怎么处理"、"业务码和 HTTP 状态码怎么配合"是实际项目和面试都绕不开的题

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
- `node study-days/day.js 39`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 39 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 39 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 39 天：统一返回体与全局异常处理」，阶段目标：设计统一返回体 Result，用 @RestControllerAdvice 把所有异常统一转成规范的响应。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么要统一返回体？
2. 全局异常处理怎么做？
3. HTTP 状态码和业务码怎么配合？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| ResponseBodyAdvice | 在返回值写进响应前统一加工，类似 axios 响应拦截器 |
| StringHttpMessageConverter | 专门把 String 返回值写进响应的转换器 |
| @ResponseStatus | 给方法或异常指定返回的 HTTP 状态码 |
| 泛型静态方法 | static `<T>` Result`<T>` ok(T data)，前面的 `<T>` 声明类型参数 |
| 事务 | 一组数据库操作要么全成功，要么全撤销，第 54 天详讲 |

#### 核心讲解

结论：**接口永远返回同一种结构** `{ code, msg, data }`；**Controller 只写正常流程**，出错就抛异常，由全局异常处理器统一转成 Result。

前端视角最好理解：你在 axios 响应拦截器里写的 `if (res.data.code !== 0) message.error(res.data.msg)`，就依赖后端每个接口结构一致。

```
public record Result<T>(int code, String msg, T data) {
    public static <T> Result<T> ok(T data) { return new Result<>(0, "ok", data); }
    public static <T> Result<T> fail(ErrorCode ec) { return new Result<>(ec.getCode(), ec.getMsg(), null); }
}

public class BizException extends RuntimeException {      // 业务异常：可预期的失败
    private final ErrorCode errorCode;
    public BizException(ErrorCode ec) { super(ec.getMsg()); this.errorCode = ec; }
    public ErrorCode getErrorCode() { return errorCode; }
}

@Slf4j
@RestControllerAdvice                                      // 对所有 Controller 生效
public class GlobalExceptionHandler {
    @ExceptionHandler(BizException.class)
    public Result<Void> biz(BizException e) {
        log.warn("业务异常 code={} msg={}", e.getErrorCode().getCode(), e.getMessage());
        return Result.fail(e.getErrorCode());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)   // 第 33 天的参数校验失败
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Result<Void> invalid(MethodArgumentNotValidException e) { ... }

    @ExceptionHandler(Exception.class)                         // 兜底：未知异常
    @ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR)
    public Result<Void> unknown(Exception e) {
        log.error("系统异常", e);                               // 日志里记完整堆栈
        return Result.fail(ErrorCode.SYSTEM_ERROR);             // 前端只看到"系统繁忙"
    }
}
```

**异常分三类处理**：

| 类型 | 例子 | 日志 | 返回给前端 |
| --- | --- | --- | --- |
| 业务异常 | 余额不足、订单不存在 | WARN，不用堆栈 | 具体错误码和提示 |
| 参数异常 | 校验失败、类型错误 | WARN | 400 + 哪个字段错了 |
| 未知异常 | NPE、SQL 错误、下游超时 | **ERROR + 完整堆栈** | 500 + "系统繁忙"，**不暴露堆栈和 SQL** |

- **匹配规则**：有多个 @ExceptionHandler 都能处理时，选**继承关系最近**的。NotFoundException 继承 BizException，没有专门的处理器就走 BizException 那个，下面的代码沿父类链查找就是这个原理。
- **HTTP 状态码 vs 业务码**：常见两种做法。一种是全部返回 200，只看 code；另一种是 HTTP 状态码表达大类（400 参数错、401 未登录、403 无权限、404、500），code 细分具体原因。推荐后者，网关、监控、浏览器都能识别状态码。团队统一一种即可。
- **错误码设计**：用枚举 `ErrorCode` 集中管理，比如 5 位数"模块 + 序号"：40400 资源不存在、40901 余额不足、50000 系统异常。
- 不要在 Controller 里 try-catch 后返回错误 Result：既重复，又会吞掉异常，全局处理器和日志都看不到。
- **吞异常和事务**：`@Transactional` 加在 Service 方法上时，Spring 看到异常**抛出这个方法**才回滚。异常已经抛到 Controller，说明 Service 的事务已经回滚了，Controller 再 catch 不影响回滚；真正危险的是在**带事务的 Service 方法内部** catch 吞掉异常，Spring 看不到异常就正常提交，前半截写进去的数据留在库里。
- 也可以用 `ResponseBodyAdvice` 自动把返回值包成 Result，但返回 String 时会和 StringHttpMessageConverter 冲突导致类型转换异常；更直观的做法是 Controller 显式返回 `Result`。

**面试这样答：**我用统一的 Result 结构返回 code、msg、data，前端拦截器可以统一处理。Controller 只写正常流程，业务失败抛带错误码的 BizException，由 @RestControllerAdvice 加 @ExceptionHandler 统一转换。异常分三类：业务异常记 WARN 返回具体提示；参数异常返回 400 和字段错误；未知异常记 ERROR 和完整堆栈，对外只返回"系统繁忙"，不泄露内部信息。多个处理器都匹配时选继承关系最近的。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MiniAdvice.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 39        # 打开这一天
node study-days/day.js 39 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MiniAdvice.java
```

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.function.*;
```

#### 第 2 段 · 原文件第 4～13 行

```java
public class MiniAdvice {
    // 统一返回体：前端只认 code / msg / data 三个字段
    record Result<T>(int code, String msg, T data) {
        static <T> Result<T> ok(T data) { return new Result<>(0, "ok", data); }
        static <T> Result<T> fail(int code, String msg) { return new Result<>(code, msg, null); }
        String toJson() {
            String d = data == null ? "null" : data instanceof String s ? "\"" + s + "\"" : String.valueOf(data);
            return "{\"code\":" + code + ",\"msg\":\"" + msg + "\",\"data\":" + d + "}";
        }
    }
```

#### 第 3 段 · 原文件第 15～22 行

```java
    // 业务异常：带业务错误码，抛出来就是"可预期的失败"
    static class BizException extends RuntimeException {
        final int code;
        BizException(int code, String msg) { super(msg); this.code = code; }
    }
    static class NotFoundException extends BizException {
        NotFoundException(String what) { super(40400, what + "不存在"); }
    }
```

#### 第 4 段 · 原文件第 24～34 行

```java
    // 模拟 @RestControllerAdvice：异常类型 → 处理方法
    static final Map<Class<?>, Function<Throwable, Result<?>>> HANDLERS = new LinkedHashMap<>();
    static {
        HANDLERS.put(BizException.class, e -> Result.fail(((BizException) e).code, e.getMessage()));
        HANDLERS.put(IllegalArgumentException.class, e -> Result.fail(40000, "参数错误：" + e.getMessage()));
        HANDLERS.put(Exception.class, e -> {
            // 未知异常：日志里记完整信息，返回给前端的只说"系统繁忙"，不暴露堆栈和 SQL
            System.out.println("  [ERROR 日志] " + e.getClass().getSimpleName() + "，完整堆栈写进日志文件");
            return Result.fail(50000, "系统繁忙，请稍后再试");
        });
    }
```

#### 第 5 段 · 原文件第 36～43 行

```java
    // 沿着父类往上找最近的处理器：NotFoundException → BizException → ... → Exception
    static Result<?> handle(Throwable e) {
        for (Class<?> c = e.getClass(); c != null; c = c.getSuperclass()) {
            var h = HANDLERS.get(c);
            if (h != null) return h.apply(e);
        }
        throw new IllegalStateException("没有兜底处理器");
    }
```

#### 第 6 段 · 原文件第 45～53 行

```java
    // 模拟 DispatcherServlet：调用 Controller，成功包成 ok，异常交给全局处理器
    static String invoke(Supplier<Object> controller) {
        try {
            Object data = controller.get();
            return (data instanceof Result<?> r ? r : Result.ok(data)).toJson();
        } catch (Exception e) {
            return handle(e).toJson();
        }
    }
```

#### 第 7 段 · 原文件第 55 行

```java
    static final Map<Long, String> USERS = Map.of(1L, "Bear");
```

#### 第 8 段 · 原文件第 57～63 行

```java
    // Controller 只写正常流程，不写 try-catch
    static String getUser(long id) {
        if (id <= 0) throw new IllegalArgumentException("id 必须大于 0");
        String name = USERS.get(id);
        if (name == null) throw new NotFoundException("用户");
        return name;
    }
```

#### 第 9 段 · 原文件第 65～69 行

```java
    static int balance(long id) {
        if (id == 1) throw new BizException(40901, "余额不足");
        String vip = USERS.get(id);
        return vip.length(); // 模拟代码 bug：用户不存在时 NPE
    }
```

#### 第 10 段 · 原文件第 71～78 行

```java
    public static void main(String[] args) {
        System.out.println(invoke(() -> getUser(1)));
        System.out.println(invoke(() -> getUser(99)));
        System.out.println(invoke(() -> getUser(-1)));
        System.out.println(invoke(() -> balance(1)));
        System.out.println(invoke(() -> balance(2)));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
{"code":0,"msg":"ok","data":"Bear"}
{"code":40400,"msg":"用户不存在","data":null}
{"code":40000,"msg":"参数错误：id 必须大于 0","data":null}
{"code":40901,"msg":"余额不足","data":null}
  [ERROR 日志] NullPointerException，完整堆栈写进日志文件
{"code":50000,"msg":"系统繁忙，请稍后再试","data":null}
```

## 自测题（先作答，再点开答案）

### 1. 先作答

同时有 @ExceptionHandler(BizException.class) 和 @ExceptionHandler(Exception.class)，抛出 NotFoundException extends BizException，由哪个处理？

- A. Exception 那个
- B. BizException 那个
- C. 两个都执行

<details><summary>答案与解析</summary>

**正确答案：B**。选继承关系最近的处理器。

</details>

### 2. 先作答

未知异常时把 e.getMessage() 原样返回给前端，有什么问题？

- A. 没问题，方便排查
- B. 可能泄露 SQL、类名、内部地址等敏感信息

<details><summary>答案与解析</summary>

**正确答案：B**。对外统一"系统繁忙"，完整堆栈只写进日志，用 traceId 关联排查。

</details>

### 3. 看代码，猜输出

```python
@Transactional
public void pay(long id) {
  try { 扣库存(id); 扣余额(id); /* 扣余额抛异常 */ }
  catch (Exception e) { log.warn("支付失败", e); }
}
可能导致什么？
```

- A. 没影响
- B. 异常被吞掉，事务不回滚，脏数据入库
- C. 编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。Spring 事务靠异常抛出方法触发回滚。在事务方法内部吞掉异常，Spring 认为一切正常就提交，已扣的库存不会撤销（第 68 天会学事务失效场景）。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么要统一返回体？</summary>

前后端约定一种结构，前端拦截器统一处理成功和失败；错误码集中管理，便于排查和监控。

</details>

<details><summary>2. 全局异常处理怎么做？</summary>

@RestControllerAdvice + @ExceptionHandler 按异常类型处理，选继承最近的处理器；业务异常返回具体提示，未知异常记 ERROR 日志、对外只说系统繁忙。

</details>

<details><summary>3. HTTP 状态码和业务码怎么配合？</summary>

HTTP 状态码表达大类（400/401/403/404/500），业务码细分具体原因；团队统一一种规范。

</details>

## 动手任务

给你的项目加上：① `Result` record 和 `ErrorCode` 枚举（至少 4 个码）；② `BizException`；③ `GlobalExceptionHandler` 处理业务异常、参数类型错误、兜底异常。让 TodoController 的"查不到"改成抛 BizException。用 curl 验证三种情况的响应结构都是 `{code,msg,data}`，并确认 500 时响应里没有堆栈。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我设计了一套统一返回体和错误码（贴在下面）。请你站在前端同学和运维同学的角度各提 2 个问题：前端拦截器好不好处理、监控能不能按状态码报警、错误码有没有歧义。只提问题，让我自己改方案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 39 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day038](../Day038/README.md) ｜ [总目录](../INDEX.md) ｜ [Day040 →](../Day040/README.md)
