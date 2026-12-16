# Day 040 · Swagger / Knife4j 与接口契约

> 第 6 周 · Spring Boot 分层与接口规范 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-29（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 springdoc + Knife4j 给接口生成在线文档，理解它靠"反射读注解"的原理，并能让前端自动生成 TS 类型

**为什么值得学**：接口文档是前后端协作的契约；作为全栈，能从 OpenAPI 自动生成前端请求代码是很好的亮点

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
- `node study-days/day.js 40`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 40 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 40 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 40 天：Swagger / Knife4j 与接口契约」，阶段目标：能用 springdoc + Knife4j 给接口生成在线文档，理解它靠"反射读注解"的原理，并能让前端自动生成 TS 类型。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Swagger 文档是怎么生成的？
2. OpenAPI 文档对前端有什么用？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 注解 | 贴在类、方法上的标签，本身不做事，靠框架读出来才生效 |
| 反射 | 见第 30 天：运行时读取类的方法、注解并调用 |
| @Target | 元注解，规定这个注解能贴在哪：类、方法、字段 |
| @Retention | 元注解，规定注解保留到哪个阶段：源码、字节码、运行时 |
| getGenericReturnType | 反射拿方法返回值类型，连泛型一起，如 Result`<UserVO>` |
| pom 依赖 | 见第 29 天：在 pom.xml 里声明要用的 jar |

#### 核心讲解

先说结论：**OpenAPI 是描述接口的标准 JSON，Swagger UI / Knife4j 只是把这份 JSON 画成网页**。代码就是文档，改了接口文档自动更新。

| 名词 | 是什么 |
| --- | --- |
| OpenAPI 3 | 接口描述规范：路径、方法、参数、请求体、响应结构 |
| springdoc-openapi | Spring Boot 3 用的生成库。老的 springfox 已停止维护，不支持 Boot 3 |
| Swagger UI | 官方页面，地址 /swagger-ui.html，可以在线调接口 |
| Knife4j | 国内常用的增强版页面，地址 /doc.html，支持导出离线文档、全局参数 |

**原理**：启动时扫描所有 Controller，读到 `@GetMapping` 的路径、方法参数的类型，再读 `@Operation`、`@Schema` 这些注解里的说明，拼成 OpenAPI JSON，挂在 `/v3/api-docs`。今天的代码用反射把这个过程手写了一遍。注意 `getDeclaredMethods()` 返回的顺序不固定，要排序；record 的字段顺序是固定的。

```
<!-- pom.xml -->
<dependency>
  <groupId>com.github.xiaoymin</groupId>
  <artifactId>knife4j-openapi3-jakarta-spring-boot-starter</artifactId>
  <version>4.5.0</version>
</dependency>

@Tag(name = "用户管理")
@RestController
@RequestMapping("/users")
public class UserController {
    @Operation(summary = "查询用户详情")
    @GetMapping("/{id}")
    public Result<UserVO> get(@Parameter(description = "用户 ID") @PathVariable Long id) { ... }
}

public record UserCreateReq(
        @Schema(description = "用户名", example = "bear") @NotBlank String name,
        @Schema(description = "年龄") @Min(1) int age) {}

# application-prod.yml：生产环境关掉文档，避免暴露接口清单
springdoc:
  api-docs:
    enabled: false
  swagger-ui:
    enabled: false
```

**注解怎么被读到**：注解像 TS 装饰器的元数据，只是标签，要靠框架用反射读出来才生效。自定义注解时要加两个元注解：`@Target` 规定能贴在哪；`@Retention` 规定标签保留到哪一阶段：`SOURCE` 编译完就丢（如 @Override），`CLASS` 留在 .class 里但运行时反射读不到，`RUNTIME` 运行时能读到。**不写 @Retention 时默认是 CLASS**，所以下面代码里的每个自定义注解都加了 `@Retention(RUNTIME)`，否则 `getAnnotation` 拿到的是 null。Spring、springdoc 用到的注解都是 RUNTIME。

**生产环境**：文档等于把全部接口清单交给攻击者。要么用上面的配置直接关闭，要么给 `/doc.html`、`/v3/api-docs` 加登录鉴权（Knife4j 自带 Basic 认证开关，或在 Spring Security 里只放行内网 / 管理员），只给内部人员看。

**全栈加分项**：前端用 `openapi-typescript` 或 `orval` 读取 `/v3/api-docs`，自动生成 TS 类型和请求函数。后端改了字段，前端重新生成一次，TS 编译就会报错，联调问题提前暴露。

- **Code-first**：先写代码，注解生成文档。适合小团队。
- **Design-first**：先写 OpenAPI 文件评审，再按文件生成代码。适合多团队并行。
- 文档里的 `example` 和校验注解（`@NotBlank`、`@Min`）会一起显示，前端能看到约束。

**面试这样答：**我们用 springdoc-openapi 加 Knife4j 生成接口文档，原理是启动时扫描 Controller 的映射和参数类型，再反射读取 @Operation、@Schema 等注解，生成 OpenAPI 3 的 JSON，页面只是渲染这份 JSON。生产环境通过配置关闭文档，避免暴露接口。前端用 openapi-typescript 从这份 JSON 生成类型和请求函数，接口变更时 TS 编译就能发现不一致，减少联调成本。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ApiDoc.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 40        # 打开这一天
node study-days/day.js 40 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ApiDoc.java
```

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;
```

#### 第 2 段 · 原文件第 5～10 行

```java
public class ApiDoc {
    // 自己定义几个注解，模拟 Swagger 的 @Tag / @Operation / @Parameter / @Schema
    @Retention(RetentionPolicy.RUNTIME) @interface Tag { String value(); }
    @Retention(RetentionPolicy.RUNTIME) @interface Op { String method(); String path(); String summary(); }
    @Retention(RetentionPolicy.RUNTIME) @interface Param { String value(); boolean required() default true; }
    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.RECORD_COMPONENT) @interface Schema { String value(); }
```

#### 第 3 段 · 原文件第 12～13 行

```java
    record UserCreateReq(@Schema("用户名，2～20 个字") String name, @Schema("年龄") int age) {}
    record UserVO(@Schema("用户 ID") Long id, @Schema("用户名") String name) {}
```

#### 第 4 段 · 原文件第 15～18 行

```java
    @Tag("用户管理")
    static class UserController {
        @Op(method = "GET", path = "/users/{id}", summary = "查询用户详情")
        public UserVO get(@Param("用户 ID") Long id) { return null; }
```

#### 第 5 段 · 原文件第 20～21 行

```java
        @Op(method = "POST", path = "/users", summary = "创建用户")
        public UserVO create(UserCreateReq body) { return null; }
```

#### 第 6 段 · 原文件第 23～25 行

```java
        @Op(method = "GET", path = "/users", summary = "分页查询用户")
        public List<UserVO> page(@Param("页码") int page, @Param(value = "关键词", required = false) String kw) { return null; }
    }
```

#### 第 7 段 · 原文件第 27～42 行

```java
    // 扫描 Controller，靠反射读注解生成文档。springdoc 启动时做的就是这件事
    static void generate(Class<?> c) {
        System.out.println("## " + c.getAnnotation(Tag.class).value());
        Method[] ms = c.getDeclaredMethods();
        Arrays.sort(ms, Comparator.comparing(Method::getName)); // 反射返回的顺序不固定，先排序
        for (Method m : ms) {
            Op op = m.getAnnotation(Op.class);
            if (op == null) continue;
            System.out.println(op.method() + " " + op.path() + "  " + op.summary());
            for (Parameter p : m.getParameters()) {
                Param pa = p.getAnnotation(Param.class);
                if (pa != null) {
                    System.out.println("  query/path  " + p.getType().getSimpleName() + "  " + pa.value() + (pa.required() ? "（必填）" : "（选填）"));
                } else if (p.getType().isRecord()) {
                    System.out.println("  body " + p.getType().getSimpleName());
                    printSchema(p.getType());
```

#### 第 8 段 · 原文件第 43～48 行

```java
                }
            }
            // 泛型返回值 java.util.List<ApiDoc$UserVO> → List<UserVO>
            System.out.println("  返回 " + m.getGenericReturnType().getTypeName().replaceAll("[\\w.]*[.$]", ""));
        }
    }
```

#### 第 9 段 · 原文件第 50～56 行

```java
    // record 的字段顺序是固定的，直接按声明顺序输出字段说明
    static void printSchema(Class<?> rec) {
        for (RecordComponent rc : rec.getRecordComponents()) {
            Schema s = rc.getAnnotation(Schema.class);
            System.out.println("    " + rc.getName() + ": " + rc.getType().getSimpleName() + "  " + (s == null ? "-" : s.value()));
        }
    }
```

#### 第 10 段 · 原文件第 58～68 行

```java
    public static void main(String[] args) {
        String profile = args.length > 0 ? args[0] : "dev";
        if (profile.equals("prod")) {
            System.out.println("prod 环境：接口文档已关闭");
            return;
        }
        generate(UserController.class);
        System.out.println("UserVO 结构：");
        printSchema(UserVO.class);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
## 用户管理
POST /users  创建用户
  body UserCreateReq
    name: String  用户名，2～20 个字
    age: int  年龄
  返回 UserVO
GET /users/{id}  查询用户详情
  query/path  Long  用户 ID（必填）
  返回 UserVO
GET /users  分页查询用户
  query/path  int  页码（必填）
  query/path  String  关键词（选填）
  返回 List<UserVO>
UserVO 结构：
    id: Long  用户 ID
    name: String  用户名
```

## 自测题（先作答，再点开答案）

### 1. 先作答

Spring Boot 3 项目想生成 Swagger 文档，该选哪个库？

- A. springfox
- B. springdoc-openapi

<details><summary>答案与解析</summary>

**正确答案：B**。springfox 已停止维护，不支持 Spring Boot 3 的 jakarta 包名。

</details>

### 2. 先作答

自定义注解没加 @Retention(RetentionPolicy.RUNTIME)，运行时 m.getAnnotation(Op.class) 返回？

- A. 正常拿到注解
- B. null

<details><summary>答案与解析</summary>

**正确答案：B**。默认保留策略是 CLASS，注解在字节码里但运行时反射读不到。

</details>

### 3. 先作答

生产环境接口文档应该怎么处理？

- A. 保持开放，方便排查
- B. 通过配置关闭，或加鉴权

<details><summary>答案与解析</summary>

**正确答案：B**。文档等于把全部接口和参数告诉攻击者，生产一般关闭；确实要留着时给文档地址加登录鉴权，只对内部开放。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Swagger 文档是怎么生成的？</summary>

启动时扫描 Controller 映射和参数类型，反射读取 @Operation、@Schema 等注解，生成 OpenAPI JSON，UI 负责渲染。

</details>

<details><summary>2. OpenAPI 文档对前端有什么用？</summary>

可以用 openapi-typescript / orval 自动生成 TS 类型和请求函数，接口变更时编译期就能发现。

</details>

## 动手任务

在示例里加一个注解 `@Deprecated` 标记的接口 `DELETE /users/{id}`，让文档输出时在这条接口后面加上"（已废弃）"。再给 `@Schema` 加一个 `example` 属性，输出字段时把示例值也打印出来。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我想在全栈项目里实现"后端改接口，前端 TS 类型自动更新"。请先问我现在的前后端技术栈，再一步步提示我需要哪些工具和流程（不要一次性给完整方案），每一步让我先说思路，你再点评。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 40 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day039](../Day039/README.md) ｜ [总目录](../INDEX.md) ｜ [Day041 →](../Day041/README.md)
