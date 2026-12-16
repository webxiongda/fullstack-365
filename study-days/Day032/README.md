# Day 032 · 请求参数、@RequestBody 与 DTO

> 第 5 周 · Java 工程化与 Spring Boot 入门 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-21（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：分清路径参数、查询参数、请求体的接收方式，会用 DTO / VO 隔离接口和数据库实体

**为什么值得学**：参数接收错是联调时最常见的 400 / 415；"为什么不直接用 Entity 接参数"、"Long 型 ID 返回前端精度丢失"是有经验的面试官爱问的点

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
- `node study-days/day.js 32`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 32 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 32 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 32 天：请求参数、@RequestBody 与 DTO」，阶段目标：分清路径参数、查询参数、请求体的接收方式，会用 DTO / VO 隔离接口和数据库实体。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. @RequestParam 和 @RequestBody 的区别？
2. 为什么要区分 DTO、VO 和 Entity？
3. Long 型 ID 返回前端有什么坑？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 雪花算法 | 生成 64 位唯一 ID 的算法：时间戳 + 机器号 + 序号 |
| MapStruct | 编译期生成对象转换代码的库，DTO 和 Entity 互转 |
| -parameters | 编译参数，让 .class 保留方法参数名，Spring 才能按名绑定 |
| ConversionService | Spring 的类型转换服务，把字符串 "2" 转成 int 2 |
| ToStringSerializer | Jackson 序列化器，把 Long 输出成字符串 |
| x-www-form-urlencoded | 表单格式请求体：a=1&b=2，不是 JSON |
| qs.stringify | 把对象转成 a=1&b=2 的表单字符串，axios 就会按表单格式发 |

#### 核心讲解

结论：**数据在哪儿，就用哪个注解接**；接口的入参、出参用 **DTO / VO**，不要直接用数据库实体。

| 数据位置 | 注解 | 例子 | 前端写法 |
| --- | --- | --- | --- |
| 路径 | `@PathVariable` | /users/**42** | 模板字符串拼路径 |
| 查询串 | `@RequestParam` | ?**page=2&size=10** | axios 的 params |
| JSON 请求体 | `@RequestBody` | {"name":"Bear"} | axios 的 data |
| 请求头 | `@RequestHeader` | Authorization | headers |
| 多个查询参数 | 不加注解，直接用对象接 | ?keyword=&page= | params 对象 |

```
@GetMapping("/search")
public PageVO<UserVO> search(@RequestParam String keyword,                 // 必填，缺了 400
                             @RequestParam(defaultValue = "1") int page,   // 有默认值就是可选
                             @RequestParam(required = false) String city) { ... }

@PostMapping
public UserVO create(@RequestBody CreateUserDTO dto) { ... }  // JSON → 对象，由 Jackson 完成

public record CreateUserDTO(String name, Integer age, String email) {}
public record UserVO(@JsonSerialize(using = ToStringSerializer.class) Long id,  // Long 转字符串给前端
                     String name) {}
```

**常见报错对照**：

- 缺少必填查询参数：400，`MissingServletRequestParameterException`。`@RequestParam` 默认必填，不管类型是 String 还是 int，没传都是 400；int 是基本类型，不能为 null，也不会自动变成 0。想可选，要么给 `defaultValue`，要么用 `Integer` 加 `required = false`。
- 类型转换失败（page=x）：400，`MethodArgumentTypeMismatchException`。
- JSON 格式错误：400，`HttpMessageNotReadableException`。
- 前端没设 `Content-Type: application/json`：415 Unsupported Media Type。表单提交的数据不能用 @RequestBody 接。
- 一个方法只能有一个 @RequestBody（请求体只能读一次）；GET 请求不要带请求体。
- 参数名丢失：Spring Boot 3.2 起要求编译时带 `-parameters`（用 spring-boot-starter-parent 默认已开），否则必须写 `@RequestParam("page")`。

**为什么要分 DTO、VO、Entity**：

| 对象 | 用途 | 前端类比 |
| --- | --- | --- |
| DTO | 接收前端入参，只放允许前端传的字段 | 请求参数的 TS 类型 |
| Entity | 和数据库表一一对应 | 数据库 schema |
| VO | 返回给前端的数据，按页面需要裁剪 | 接口响应的 TS 类型 |

- **安全**：直接用 Entity 接参数，前端多传一个 `"role":"admin"` 或 `"id":1` 就可能改掉不该改的字段（批量赋值漏洞）；直接返回 Entity，会把 `passwordHash` 暴露出去。
- **解耦**：表结构改了，接口可以不变。
- 转换：字段少的手写，字段多用 MapStruct（编译期生成转换代码，比反射快）。

**前端最熟的坑**：雪花算法生成的 ID 是 19 位 Long，超过 JS 的 `Number.MAX_SAFE_INTEGER`（2 的 53 次方减 1），前端 JSON.parse 后末尾几位会变。后端返回时要把 Long 序列化成字符串。

**面试这样答：**路径变量用 @PathVariable，查询参数用 @RequestParam，可以设 required 和 defaultValue，JSON 请求体用 @RequestBody，由 Jackson 反序列化，要求 Content-Type 是 application/json，否则 415。入参出参我用 DTO 和 VO，不直接暴露 Entity，一是防止批量赋值越权和敏感字段泄露，二是表结构和接口解耦。另外 Long 型 ID 返回前端要转字符串，避免 JS 精度丢失。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MiniBinder.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 32        # 打开这一天
node study-days/day.js 32 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MiniBinder.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```java
import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;
import java.util.regex.*;
```

#### 第 2 段 · 原文件第 6～7 行

```java
public class MiniBinder {
    @Retention(RetentionPolicy.RUNTIME) @interface RequestParam { String value(); String defaultValue() default ""; }
```

#### 第 3 段 · 原文件第 9～12 行

```java
    // DTO：前端传进来的数据（入参）；VO：返回给前端的数据（出参）；Entity：和数据库表一一对应
    record CreateUserDTO(String name, int age, boolean vip) {}
    record UserEntity(long id, String name, int age, boolean vip, String passwordHash) {}
    record UserVO(long id, String name, boolean vip) {} // 不含 passwordHash，敏感字段绝不出接口
```

#### 第 4 段 · 原文件第 14～18 行

```java
    static class UserController {
        public String search(@RequestParam("keyword") String kw, @RequestParam(value = "page", defaultValue = "1") int page) {
            return "搜索 " + kw + " 第 " + page + " 页";
        }
    }
```

#### 第 5 段 · 原文件第 20～25 行

```java
    // 字符串 → 目标类型（Spring 里由 ConversionService 负责）
    static Object convert(String raw, Class<?> type) {
        if (type == int.class) return Integer.parseInt(raw);
        if (type == boolean.class) return Boolean.parseBoolean(raw);
        return raw;
    }
```

#### 第 6 段 · 原文件第 27～41 行

```java
    // 模拟 @RequestParam 绑定：?keyword=java&page=2
    static Object[] bindQuery(Method m, String query) {
        Map<String, String> q = new HashMap<>();
        for (String kv : query.split("&")) if (kv.contains("=")) q.put(kv.split("=")[0], kv.split("=")[1]);
        Parameter[] ps = m.getParameters();
        Object[] args = new Object[ps.length];
        for (int i = 0; i < ps.length; i++) {
            RequestParam rp = ps[i].getAnnotation(RequestParam.class);
            String raw = q.getOrDefault(rp.value(), rp.defaultValue());
            if (raw.isEmpty()) throw new IllegalArgumentException("400 缺少参数 " + rp.value());
            try { args[i] = convert(raw, ps[i].getType()); }
            catch (NumberFormatException e) { throw new IllegalArgumentException("400 参数 " + rp.value() + "=" + raw + " 类型不对"); }
        }
        return args;
    }
```

#### 第 7 段 · 原文件第 43～57 行

```java
    // 模拟 @RequestBody：把扁平 JSON 按 record 的字段名和类型反序列化（Spring 里是 Jackson 干的）
    static <T extends Record> T bindBody(String json, Class<T> type) throws Exception {
        Map<String, String> kv = new HashMap<>();
        Matcher mt = Pattern.compile("\"(\\w+)\"\\s*:\\s*(\"([^\"]*)\"|[^,}\\s]+)").matcher(json);
        while (mt.find()) kv.put(mt.group(1), mt.group(3) != null ? mt.group(3) : mt.group(2));
        RecordComponent[] rcs = type.getRecordComponents();
        Object[] args = new Object[rcs.length];
        Class<?>[] types = new Class<?>[rcs.length];
        for (int i = 0; i < rcs.length; i++) {
            types[i] = rcs[i].getType();
            String raw = kv.get(rcs[i].getName()); // 多余的字段（如 passwordHash）直接忽略
            args[i] = raw == null ? (types[i] == int.class ? 0 : types[i] == boolean.class ? false : null) : convert(raw, types[i]);
        }
        return type.getDeclaredConstructor(types).newInstance(args);
    }
```

#### 第 8 段 · 原文件第 59～65 行

```java
    public static void main(String[] args) throws Exception {
        UserController c = new UserController();
        Method search = UserController.class.getMethod("search", String.class, int.class);
        for (String q : List.of("keyword=java&page=2", "keyword=java", "keyword=java&page=x", "page=3")) {
            try { System.out.println(q + " → " + search.invoke(c, bindQuery(search, q))); }
            catch (IllegalArgumentException e) { System.out.println(q + " → " + e.getMessage()); }
        }
```

#### 第 9 段 · 原文件第 67～74 行

```java
        String body = "{\"name\": \"Bear\", \"age\": 28, \"vip\": true, \"passwordHash\": \"hack\"}";
        CreateUserDTO dto = bindBody(body, CreateUserDTO.class);
        System.out.println("DTO: " + dto);
        UserEntity entity = new UserEntity(1001, dto.name(), dto.age(), dto.vip(), "bcrypt$xxx"); // Service 层转换
        UserVO vo = new UserVO(entity.id(), entity.name(), entity.vip());
        System.out.println("VO: " + vo);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
keyword=java&page=2 → 搜索 java 第 2 页
keyword=java → 搜索 java 第 1 页
keyword=java&page=x → 400 参数 page=x 类型不对
page=3 → 400 缺少参数 keyword
DTO: CreateUserDTO[name=Bear, age=28, vip=true]
VO: UserVO[id=1001, name=Bear, vip=true]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
@RequestParam int page
请求 /search?keyword=java（没传 page），结果？
```

- A. page = 0
- B. 400 缺少参数 page
- C. page = null

<details><summary>答案与解析</summary>

**正确答案：B**。@RequestParam 默认 required = true。要可选就写 defaultValue 或 required = false（且类型用包装类）。

</details>

### 2. 先作答

前端用 axios.post(url, qs.stringify(data)) 发表单格式，后端用 @RequestBody 接，返回？

- A. 200
- B. 415 Unsupported Media Type
- C. 404

<details><summary>答案与解析</summary>

**正确答案：B**。@RequestBody 只读 JSON 等消息体，Content-Type 是 application/x-www-form-urlencoded 时没有合适的转换器。

</details>

### 3. 先作答

后端返回 {"id": 1876543210987654321}，前端 JSON.parse 后 id 是？

- A. 完全一样
- B. 末尾几位变了

<details><summary>答案与解析</summary>

**正确答案：B**。超过 2 的 53 次方的整数在 JS 里会丢精度，后端应把 Long 序列化成字符串。

</details>

### 4. 先作答

直接用 UserEntity 接收注册请求，最大的风险是？

- A. 性能差
- B. 前端多传 role、id 等字段就能改掉不该改的数据
- C. 无法编译

<details><summary>答案与解析</summary>

**正确答案：B**。批量赋值（mass assignment）漏洞。DTO 只放允许前端传的字段。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. @RequestParam 和 @RequestBody 的区别？</summary>

@RequestParam 取查询串或表单里的单个参数；@RequestBody 把整个 JSON 请求体反序列化成对象，一个方法只能有一个。

</details>

<details><summary>2. 为什么要区分 DTO、VO 和 Entity？</summary>

防止批量赋值越权和敏感字段泄露；让接口和表结构解耦；每层只暴露需要的字段。

</details>

<details><summary>3. Long 型 ID 返回前端有什么坑？</summary>

超过 2^53 会丢精度，要用 ToStringSerializer 或全局配置把 Long 序列化成字符串。

</details>

## 动手任务

给昨天的 TodoController 加：① `GET /api/todos/search?keyword=&page=1&size=10`，page 和 size 有默认值；② POST 改成用 `CreateTodoDTO` record 接收，返回 `TodoVO`（不含内部字段 createdBy）；③ 用 curl 分别测：不传 keyword、page=abc、不带 Content-Type 发 JSON，记录三种错误的状态码。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我写了一组 Spring Boot 接口（贴在下面）。请你只从"参数接收和对象分层"角度 review：注解用对没有、必填和默认值是否合理、有没有直接暴露 Entity、Long 精度问题。每个问题只说位置和原因，让我自己改。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 32 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day031](../Day031/README.md) ｜ [总目录](../INDEX.md) ｜ [Day033 →](../Day033/README.md)
