# Day 033 · 参数校验 Validation

> 第 5 周 · Java 工程化与 Spring Boot 入门 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-22（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 Bean Validation 注解给 DTO 加校验，失败时统一返回字段级错误信息，会写分组和自定义校验

**为什么值得学**：后端校验是防止脏数据和攻击的第一道门；"@Valid 和 @Validated 区别"、"@NotNull、@NotEmpty、@NotBlank 区别"是高频基础题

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
- `node study-days/day.js 33`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 33 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 33 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 33 天：参数校验 Validation」，阶段目标：用 Bean Validation 注解给 DTO 加校验，失败时统一返回字段级错误信息，会写分组和自定义校验。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. @NotNull、@NotEmpty、@NotBlank 的区别？
2. @Valid 和 @Validated 的区别？
3. 校验失败怎么返回给前端？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Jakarta | 见第 40 天：Java EE 改名后的包名 jakarta.* |
| Hibernate Validator | Bean Validation 规范的实现，@NotBlank 等由它执行 |
| ConstraintViolationException | 校验单个参数（非对象）失败时抛的异常 |
| HandlerMethodValidationException | Spring 6.1 起方法参数校验失败抛的异常 |
| fail_fast | 遇到第一个校验错误就停，不再收集其余错误 |
| @Constraint | 自定义校验注解时用，指定由哪个校验器类执行 |
| curl | 命令行发 HTTP 请求的工具，类似 Postman 的命令行版 |

#### 核心讲解

结论：**前端校验是为了体验，后端校验是为了安全**。别人可以绕过页面直接用 curl 调接口，所以后端必须再校验一次。Spring 用注解声明规则，类比前端的 zod / yup / async-validator。

先加依赖 `spring-boot-starter-validation`（Spring Boot 2.3 起不再随 web 自动引入），它基于 Jakarta Bean Validation 规范，实现是 Hibernate Validator。

| 注解 | 含义 | null 时 |
| --- | --- | --- |
| `@NotNull` | 不能是 null | 失败 |
| `@NotEmpty` | 不能是 null，长度或大小大于 0（字符串、集合） | 失败 |
| `@NotBlank` | 字符串去掉空白后长度大于 0，`" "` 也不行 | 失败 |
| `@Size(min, max)` | 长度或集合大小范围 | **通过** |
| `@Min` / `@Max` / `@Positive` | 数值范围 | **通过** |
| `@Email` / `@Pattern` | 格式 | **通过** |

关键细节：除了 NotNull 这一族，**其他注解遇到 null 都算通过**。所以必填字段要再配一个 @NotNull 或 @NotBlank。下面的代码里 email 为 null 时没有报错，就是这个规则。

```
public record RegisterDTO(
        @NotBlank(message = "用户名不能为空") @Size(min = 3, max = 16) String username,
        @NotBlank @Size(min = 8, message = "密码至少 8 位") String password,
        @NotNull @Min(18) Integer age,
        @Email String email,
        @Valid @NotNull AddressDTO address) {}      // 嵌套对象要加 @Valid 才会往里校验

@RestController
@Validated                                          // 开启方法参数校验（@RequestParam 上的注解）
public class UserController {
    @PostMapping("/register")
    public Result<Long> register(@RequestBody @Valid RegisterDTO dto) { ... }

    @GetMapping("/users")
    public Result<List<UserVO>> list(@RequestParam @Min(1) int page) { ... }
}

// 在第 39 天的全局异常处理器里加上：把所有字段错误收集起来返回
@ExceptionHandler(MethodArgumentNotValidException.class)
public Result<List<String>> invalid(MethodArgumentNotValidException e) {
    List<String> errors = e.getBindingResult().getFieldErrors().stream()
            .map(f -> f.getField() + ": " + f.getDefaultMessage()).toList();
    return new Result<>(40000, "参数校验失败", errors);
}
```

- **请求体校验失败**抛 `MethodArgumentNotValidException`；**方法参数校验**（@RequestParam、@PathVariable 上的注解）失败抛 `ConstraintViolationException`，Spring 6.1 起内置方法校验时抛 `HandlerMethodValidationException`。全局处理器里都要接住，转成 400。
- 默认会**收集所有错误**一次返回，前端可以在每个表单项下面显示对应提示；配置 Hibernate Validator 的 fail_fast 可以遇到第一个错误就停。

**@Valid 和 @Validated 的区别**：

|  | @Valid | @Validated |
| --- | --- | --- |
| 来源 | Jakarta 标准 | Spring 提供 |
| 分组 groups | 不支持 | 支持 |
| 嵌套校验 | 可以加在字段上触发 | 不能加在字段上 |
| 常见用法 | 参数前、嵌套字段上 | 类上开启方法校验；参数前指定分组 |

**分组**：同一个 DTO 新增时 id 必须为空、修改时 id 必填。给注解写 `groups = Update.class`，Controller 参数上写 `@Validated(Update.class)`。**自定义约束**：写一个注解加 `@Constraint(validatedBy = PhoneValidator.class)`，再实现 `ConstraintValidator` 接口，例如校验手机号。

**面试这样答：**后端必须校验，因为前端校验可以被绕过。我在 DTO 字段上用 @NotBlank、@Size、@Min、@Email 等注解声明规则，Controller 参数加 @Valid 触发，失败抛 MethodArgumentNotValidException，在全局异常处理器里收集字段错误统一返回 400。要注意除 NotNull 族外的注解遇到 null 都会通过。@Valid 是标准注解，支持嵌套校验；@Validated 是 Spring 的，支持分组，加在类上还能校验 @RequestParam 这类方法参数。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MiniValidator.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 33        # 打开这一天
node study-days/day.js 33 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MiniValidator.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;
```

#### 第 2 段 · 原文件第 5～14 行

```java
public class MiniValidator {
    // 模拟 jakarta.validation 的约束注解，贴在 record 字段上
    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.RECORD_COMPONENT)
    @interface NotBlank { String message() default "不能为空"; }
    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.RECORD_COMPONENT)
    @interface Size { int min() default 0; int max() default Integer.MAX_VALUE; String message(); }
    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.RECORD_COMPONENT)
    @interface Min { long value(); String message(); }
    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.RECORD_COMPONENT)
    @interface Email { String message() default "邮箱格式不正确"; }
```

#### 第 3 段 · 原文件第 16～20 行

```java
    record RegisterDTO(
            @NotBlank(message = "用户名不能为空") @Size(min = 3, max = 16, message = "用户名长度 3～16") String username,
            @NotBlank @Size(min = 8, message = "密码至少 8 位") String password,
            @Min(value = 18, message = "年龄不能小于 18") int age,
            @Email String email) {}
```

#### 第 4 段 · 原文件第 22～37 行

```java
    // 校验器：遍历每个字段的每个注解，把所有错误一次收集齐（不是遇到第一个就停）
    static List<String> validate(Record obj) throws Exception {
        List<String> errors = new ArrayList<>();
        for (RecordComponent rc : obj.getClass().getRecordComponents()) {
            Object v = rc.getAccessor().invoke(obj);
            String name = rc.getName();
            if (rc.getAnnotation(NotBlank.class) instanceof NotBlank nb && (v == null || v.toString().isBlank())) {
                errors.add(name + ": " + nb.message());
                continue; // 已经是空的，后面的长度、格式校验就不必再报
            }
            if (rc.getAnnotation(Size.class) instanceof Size s && v instanceof String str
                    && (str.length() < s.min() || str.length() > s.max())) errors.add(name + ": " + s.message());
            if (rc.getAnnotation(Min.class) instanceof Min m && ((Number) v).longValue() < m.value())
                errors.add(name + ": " + m.message());
            if (rc.getAnnotation(Email.class) instanceof Email e && v != null
                    && !v.toString().matches("^[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+$")) errors.add(name + ": " + e.message());
```

#### 第 5 段 · 原文件第 38～40 行

```java
        }
        return errors;
    }
```

#### 第 6 段 · 原文件第 42～47 行

```java
    // 模拟 Controller 方法参数上的 @Valid：校验不过直接返回 400，根本进不了业务代码
    static String register(RegisterDTO dto) throws Exception {
        List<String> errors = validate(dto);
        if (!errors.isEmpty()) return "{\"code\":40000,\"msg\":\"参数校验失败\",\"errors\":" + errors + "}";
        return "{\"code\":0,\"msg\":\"注册成功 " + dto.username() + "\"}";
    }
```

#### 第 7 段 · 原文件第 49～54 行

```java
    public static void main(String[] args) throws Exception {
        System.out.println(register(new RegisterDTO("bear", "12345678", 28, "bear@qq.com")));
        System.out.println(register(new RegisterDTO("  ", "123", 16, "bear#qq.com")));
        System.out.println(register(new RegisterDTO("bearbearbearbearbear", null, 20, null)));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
{"code":0,"msg":"注册成功 bear"}
{"code":40000,"msg":"参数校验失败","errors":[username: 用户名不能为空, password: 密码至少 8 位, age: 年龄不能小于 18, email: 邮箱格式不正确]}
{"code":40000,"msg":"参数校验失败","errors":[username: 用户名长度 3～16, password: 不能为空]}
```

## 自测题（先作答，再点开答案）

### 1. 先作答

字段 @NotEmpty String name，传入 "   "（3 个空格），校验结果？

- A. 通过
- B. 失败

<details><summary>答案与解析</summary>

**正确答案：A**。@NotEmpty 只要求长度大于 0；要拦住全空白字符串用 @NotBlank。

</details>

### 2. 先作答

字段只写了 @Email String email，前端没传 email（null），结果？

- A. 校验失败：邮箱格式不正确
- B. 校验通过

<details><summary>答案与解析</summary>

**正确答案：B**。除 NotNull 族外的约束遇到 null 都视为通过，必填要再加 @NotBlank。

</details>

### 3. 先作答

DTO 里有 AddressDTO address 字段，AddressDTO 内部字段加了 @NotBlank，但 address 字段上什么都没加。内部规则会生效吗？

- A. 会
- B. 不会，要在 address 字段上加 @Valid

<details><summary>答案与解析</summary>

**正确答案：B**。嵌套对象需要 @Valid 才会级联校验。

</details>

### 4. 先作答

新增和修改共用一个 DTO，修改时 id 必填、新增时 id 必须为空，用什么？

- A. 写两套 if 判断
- B. 校验分组 groups + @Validated(Update.class)
- C. @Valid 就能区分

<details><summary>答案与解析</summary>

**正确答案：B**。@Validated 支持分组，@Valid 不支持。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. @NotNull、@NotEmpty、@NotBlank 的区别？</summary>

NotNull 只要求非 null；NotEmpty 还要求长度或大小大于 0；NotBlank 只用于字符串，去掉空白后长度大于 0。

</details>

<details><summary>2. @Valid 和 @Validated 的区别？</summary>

@Valid 是 Jakarta 标准，支持嵌套校验；@Validated 是 Spring 的，支持分组，加在类上开启方法参数校验。

</details>

<details><summary>3. 校验失败怎么返回给前端？</summary>

全局异常处理器接 MethodArgumentNotValidException，收集所有字段错误，返回 400 和字段级错误列表。

</details>

## 动手任务

给你的 `CreateTodoDTO` 加校验：title 必填且 1～50 字，priority 在 1～5 之间，dueDate 必须是将来（`@Future`）。在全局异常处理器里返回字段级错误列表。用 curl 发一个三个字段都不合法的请求，确认一次返回 3 条错误。加分项：写一个 `@Phone` 自定义注解。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是前端，熟悉 zod。请出 4 道"这个 DTO 的校验注解写得对不对"的找错题（包括 null 通过、NotEmpty 和 NotBlank 混用、嵌套没加 @Valid、分组用错），一次一道，我说出问题后你再揭晓，不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 33 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day032](../Day032/README.md) ｜ [总目录](../INDEX.md) ｜ [Day034 →](../Day034/README.md)
