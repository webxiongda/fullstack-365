# Day 037 · Controller / Service / Manager / Mapper 分层

> 第 6 周 · Spring Boot 分层与接口规范 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-26（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能按 Controller / Service / Mapper 三层组织代码，分清 Entity、DTO、VO，用全局异常处理统一返回格式

**为什么值得学**：面试官看项目代码第一眼就看分层；"为什么要分层""DTO 和 VO 的区别"是一面常见问题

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
- `node study-days/day.js 37`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 37 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 37 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 37 天：Controller / Service / Manager / Mapper 分层」，阶段目标：能按 Controller / Service / Mapper 三层组织代码，分清 Entity、DTO、VO，用全局异常处理统一返回格式。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么要分层？
2. Entity、DTO、VO 的区别？
3. 为什么推荐构造器注入？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Lombok | 见第 31 天：编译期生成 getter、构造器等样板代码 |
| 事务 / @Transactional | 一组 SQL 要么全成功要么全撤销，注解加在 Service 方法上，第 54 天详讲 |
| record | 见第 8 天：只装数据的不可变类，类似 TS 的 readonly 类型 |
| Supplier | 无参数、返回一个值的函数接口，类似 () => T |
| 循环依赖 | A 依赖 B、B 又依赖 A，容器不知道先建谁 |

#### 核心讲解

先说结论：**每一层只做一件事，上层只依赖下层的接口**。前端类比：页面组件只管展示，hooks / store 管业务逻辑，api 文件夹只管发请求。

| 层 | 只做什么 | 不能做什么 | 前端类比 |
| --- | --- | --- | --- |
| **Controller** | 接参数、校验格式、调 Service、包装返回值 | 写业务判断、直接写 SQL | 页面组件 |
| **Service** | 业务规则、事务、组合多个 Mapper | 依赖 HttpServletRequest | hooks / store |
| **Mapper / DAO** | 一个方法对应一条 SQL | 业务判断、调用 Service | api 请求函数 |

**三种对象别混用**：

- **Entity**（也叫 DO）：和表字段一一对应，含密码哈希、逻辑删除标记等内部字段。
- **DTO**：接口入参，比如 `UserCreateReq`，只放前端允许传的字段，防止前端偷偷传 `role=admin`。
- **VO**：返回给前端的视图，手机号脱敏、不含密码。直接把 Entity 返回给前端，是最常见的数据泄露方式。

**统一返回 + 全局异常**：所有接口返回 `{code, msg, data}`。Service 发现业务错误就抛 `BizException`，由 `@RestControllerAdvice` 统一翻译，Controller 里不用写 try-catch。未知异常只返回"系统繁忙"，堆栈记日志，不给前端看。

```
@RestController
@RequestMapping("/users")
@RequiredArgsConstructor                 // Lombok 生成构造器，实现构造器注入
public class UserController {
    private final UserService userService;

    @GetMapping("/{id}")
    public Result<UserVO> get(@PathVariable Long id) {
        return Result.ok(userService.getUser(id));
    }
}

@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {
    private final UserMapper userMapper;
    @Transactional(rollbackFor = Exception.class)   // 事务放在 Service 层
    public void register(UserCreateReq req) { ... }
}

@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler(BizException.class)
    public Result<Void> biz(BizException e) { return Result.fail(e.getCode(), e.getMessage()); }
}
```

**为什么推荐构造器注入**：字段可以是 final，依赖不可变；单元测试时直接 new 并传入假实现，不用启动 Spring；循环依赖在启动时就暴露出来。

**面试这样答：**我按 Controller、Service、Mapper 三层组织代码。Controller 只做参数接收和校验，Service 写业务规则和事务，Mapper 只管 SQL，上层依赖下层接口，用构造器注入。入参用 DTO、出参用 VO，Entity 不直接返回，避免泄露密码等字段。业务异常统一抛 BizException，由 @RestControllerAdvice 转成统一的 code、msg、data 结构。这样每层职责单一，好测试，换实现也不影响上层。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Layered.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 37        # 打开这一天
node study-days/day.js 37 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Layered.java
```

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.function.Supplier;
```

#### 第 2 段 · 原文件第 4～6 行

```java
public class Layered {
    record UserEntity(Long id, String name, String phone, String pwdHash) {} // 数据库里的一行
    record UserVO(Long id, String name, String phone) {}                     // 返回给前端的视图对象
```

#### 第 3 段 · 原文件第 8～12 行

```java
    // 统一返回体：前端只认 code / msg / data
    record Result<T>(int code, String msg, T data) {
        static <T> Result<T> ok(T d) { return new Result<>(0, "ok", d); }
        static <T> Result<T> fail(int c, String m) { return new Result<>(c, m, null); }
    }
```

#### 第 4 段 · 原文件第 14～17 行

```java
    static class BizException extends RuntimeException {
        final int code;
        BizException(int code, String msg) { super(msg); this.code = code; }
    }
```

#### 第 5 段 · 原文件第 19～20 行

```java
    // Mapper 层：只管和数据库打交道，没有业务判断
    interface UserMapper { UserEntity selectById(Long id); }
```

#### 第 6 段 · 原文件第 22～29 行

```java
    static class FakeUserMapper implements UserMapper {
        private final Map<Long, UserEntity> table = Map.of(
                1L, new UserEntity(1L, "Bear", "13812345678", "$2a$10$abc"));
        public UserEntity selectById(Long id) {
            System.out.println("    [Mapper] SELECT * FROM user WHERE id = " + id);
            return table.get(id);
        }
    }
```

#### 第 7 段 · 原文件第 31～42 行

```java
    // Service 层：业务规则都在这里，依赖的是 Mapper 接口
    static class UserService {
        private final UserMapper mapper;
        UserService(UserMapper mapper) { this.mapper = mapper; } // 构造器注入
        UserVO getUser(long id) {
            System.out.println("  [Service] 查询用户并脱敏");
            UserEntity e = mapper.selectById(id);
            if (e == null) throw new BizException(404, "用户不存在");
            String masked = e.phone().substring(0, 3) + "****" + e.phone().substring(7);
            return new UserVO(e.id(), e.name(), masked); // Entity → VO，密码哈希不出 Service
        }
    }
```

#### 第 8 段 · 原文件第 44～53 行

```java
    // Controller 层：只做参数解析和调用，不写业务
    static class UserController {
        private final UserService service;
        UserController(UserService service) { this.service = service; }
        Result<UserVO> get(String idParam) {
            System.out.println("[Controller] GET /users/" + idParam);
            if (!idParam.matches("\\d+")) throw new BizException(400, "id 必须是数字");
            return Result.ok(service.getUser(Long.parseLong(idParam)));
        }
    }
```

#### 第 9 段 · 原文件第 55～64 行

```java
    // 模拟 @RestControllerAdvice：异常统一翻译成 Result，Controller 不用写 try-catch
    static Result<?> advice(Supplier<Result<?>> call) {
        try {
            return call.get();
        } catch (BizException e) {
            return Result.fail(e.code, e.getMessage());
        } catch (RuntimeException e) {
            return Result.fail(500, "系统繁忙"); // 未知异常不把堆栈暴露给前端
        }
    }
```

#### 第 10 段 · 原文件第 66～73 行

```java
    public static void main(String[] args) {
        // 手动组装依赖，Spring 容器替你做的就是这件事
        UserController c = new UserController(new UserService(new FakeUserMapper()));
        System.out.println(advice(() -> c.get("1")));
        System.out.println(advice(() -> c.get("2")));
        System.out.println(advice(() -> c.get("abc")));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
[Controller] GET /users/1
  [Service] 查询用户并脱敏
    [Mapper] SELECT * FROM user WHERE id = 1
Result[code=0, msg=ok, data=UserVO[id=1, name=Bear, phone=138****5678]]
[Controller] GET /users/2
  [Service] 查询用户并脱敏
    [Mapper] SELECT * FROM user WHERE id = 2
Result[code=404, msg=用户不存在, data=null]
[Controller] GET /users/abc
Result[code=400, msg=id 必须是数字, data=null]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

"用户余额不足时不允许下单"这条规则应该写在哪一层？

- A. Controller
- B. Service
- C. Mapper

<details><summary>答案与解析</summary>

**正确答案：B**。业务规则放在 Service。Controller 只校验参数格式，Mapper 只执行 SQL。

</details>

### 2. 看代码，猜输出

```python
@GetMapping("/{id}")
public UserEntity get(...) { return mapper.selectById(id); }
// 这样写最大的问题是？
```

- A. 性能差
- B. 把密码哈希等内部字段直接返回给前端
- C. 编译不通过

<details><summary>答案与解析</summary>

**正确答案：B**。Entity 和表字段一一对应，含敏感字段。应该转成 VO 再返回。

</details>

### 3. 先作答

项目里已经用 @RestControllerAdvice 配好了全局异常处理。Service 抛出 BizException(404, "用户不存在")，Controller 没写 try-catch，前端收到什么？

- A. 500 和一大段堆栈
- B. {code:404, msg:"用户不存在"}
- C. 空响应

<details><summary>答案与解析</summary>

**正确答案：B**。@RestControllerAdvice 会拦截异常并转成统一结构，这是它存在的意义。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么要分层？</summary>

职责单一、方便测试和复用，换数据库或换接口形式时只改一层，上层依赖下层接口。

</details>

<details><summary>2. Entity、DTO、VO 的区别？</summary>

Entity 对应表结构；DTO 是接口入参，只收允许的字段；VO 是返回给前端的视图，脱敏、去掉内部字段。

</details>

<details><summary>3. 为什么推荐构造器注入？</summary>

依赖可以是 final；测试时直接 new 传假实现；循环依赖启动时就暴露。

</details>

## 动手任务

在示例基础上给 `UserService` 加一个 `register(String name, String phone)`：手机号不是 11 位数字抛 `BizException(400, ...)`，手机号已存在抛 `BizException(409, ...)`，成功返回 VO。Mapper 改成用 `HashMap` 存数据并加 `insert` 方法。在 main 里用 `advice` 包住，测试成功、格式错、重复三种情况。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我按三层架构写了一段 Java 代码（粘贴在下面）。请按大厂 Code Review 的标准，只指出分层是否越界、对象是否混用、异常处理是否合理，每个问题说明原因，不要直接给出改好的代码：
（粘贴代码）
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 37 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day036](../Day036/README.md) ｜ [总目录](../INDEX.md) ｜ [Day038 →](../Day038/README.md)
