# Day 031 · IoC / DI 与第一个 Spring Boot 项目

> 第 5 周 · Java 工程化与 Spring Boot 入门 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-20（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：说清 IoC 和 DI 是什么、为什么推荐构造器注入，并跑起第一个 Spring Boot 项目

**为什么值得学**：Spring 的一切都建立在 IoC 容器上；"什么是 IoC / DI"、"@Autowired 和 @Resource 区别"、"为什么推荐构造器注入"几乎每场 Java 面试都会问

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
- `node study-days/day.js 31`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 31 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 31 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 31 天：IoC / DI 与第一个 Spring Boot 项目」，阶段目标：说清 IoC 和 DI 是什么、为什么推荐构造器注入，并跑起第一个 Spring Boot 项目。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 什么是 IoC 和 DI？
2. 为什么推荐构造器注入？
3. @Autowired 和 @Resource 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Tomcat | Java 的 Web 服务器，Spring Boot 把它内嵌在 jar 里 |
| start.spring.io | Spring 官方脚手架网站，类似 create-vite |
| @EnableAutoConfiguration | 按 classpath 里有哪些 jar 自动配置 Bean |
| RestClient | Spring 6.1 的同步 HTTP 客户端，类似 axios |
| @Resource 按名字找 | 先按字段名找同名 Bean，找不到再按类型 |
| Lombok | 编译期自动生成 getter、构造器等样板代码的库 |

结论：**IoC（控制反转）是把"创建对象、组装依赖"这件事从你的代码里交给容器**；**DI（依赖注入）是实现 IoC 的方式**：你只声明"我需要什么"，容器把它送进来。

|  | 不用 IoC | 用 IoC |
| --- | --- | --- |
| 写法 | `new UserService(new MysqlUserRepository())` | 构造器参数声明 `UserRepository repo` |
| 谁来 new | 调用方自己 | Spring 容器 |
| 换实现 | 所有 new 的地方都要改 | 换一个 @Component 实现类即可 |
| 写单测 | 很难替换依赖 | 构造器传一个 mock 进去 |

前端类比：React 的 Context / Vue 的 provide-inject 是"手动版"的依赖注入；NestJS、Angular 的 DI 和 Spring 几乎一样。

**Bean** 就是容器管理的对象。几个关键点：

- **注册方式**：自己写的类贴 `@Component`，或语义更明确的 `@Service`、`@Repository`、`@Controller`（本质相同，@Repository 还会把数据库异常转成 Spring 统一异常）；第三方库的类在 `@Configuration` 类里用 `@Bean` 方法注册。
- **默认单例**：整个应用只有一个实例，所有请求共享。所以 Service 里**不能放和请求相关的成员变量**，否则多线程互相覆盖。
- **按类型注入**：一个接口有多个实现时，用 `@Primary` 指定默认，或 `@Qualifier("名字")` 指定具体哪个。两者都不加时，Spring 会拿参数名或字段名当 Bean 名兜底匹配（Bean 默认名是类名首字母小写，如 wechatPay）；名字也对不上就**启动报错** `NoUniqueBeanDefinitionException`。
- `@Autowired` 是 Spring 的，先按类型找；`@Resource` 是 Java 标准注解，先按名字找。

**三种注入方式，推荐构造器注入**：

- 依赖可以声明成 `final`，对象创建完就是完整的，不会出现字段为 null 的半成品。
- 依赖一眼可见，构造器参数太多说明这个类职责太多，该拆了。
- 单测时直接 `new UserService(mockRepo)`，不需要启动容器。
- 只有一个构造器时可以省略 @Autowired（Spring 4.3+），配合 Lombok 的 `@RequiredArgsConstructor` 更简洁。字段上直接 `@Autowired` 不推荐。
- Spring Boot 2.6 起默认禁止循环依赖，启动时直接报错。构造器注入的循环依赖本来就无法解决，下面的迷你容器也会检测出来。

**第一个项目**：到 start.spring.io 选 Maven、Java 21、依赖勾 Spring Web，下载后执行 `mvn spring-boot:run`，内嵌 Tomcat 默认监听 8080。

```
@SpringBootApplication   // = @Configuration + @EnableAutoConfiguration + @ComponentScan
public class BearApplication {
    public static void main(String[] args) {
        SpringApplication.run(BearApplication.class, args);
    }
}

@Service
@RequiredArgsConstructor           // Lombok 为 final 字段生成构造器
public class UserService {
    private final UserRepository repo;   // 构造器注入，Spring 自动传入
    public String hello(long id) { return "Hello, " + repo.findName(id); }
}

@Configuration
public class HttpConfig {
    @Bean                              // 第三方类注册成 Bean
    public RestClient restClient() { return RestClient.create("https://api.example.com"); }
}
```

注意：`@ComponentScan` 默认只扫描**启动类所在包及子包**，所以启动类要放在根包（如 `com.bear`），否则别的包里的 @Service 不会被注册。

**面试这样答：**IoC 是把对象的创建和依赖组装交给容器，DI 是它的实现方式，类只声明需要什么，由容器注入。好处是解耦、方便替换实现和写单测。我推荐构造器注入：依赖可以是 final，对象创建完就完整，依赖关系清晰，也方便不启动容器直接 new 着测。Bean 默认单例，所以 Service 要设计成无状态。@Autowired 按类型注入，多个实现时用 @Primary 或 @Qualifier 区分。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MiniIoC.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 31        # 打开这一天
node study-days/day.js 31 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MiniIoC.java
```

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```java
import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;
```

#### 第 2 段 · 原文件第 5～7 行

```java
public class MiniIoC {
    // 模拟 Spring 的 @Component：贴了它的类交给容器管理
    @Retention(RetentionPolicy.RUNTIME) @interface Component {}
```

#### 第 3 段 · 原文件第 9～13 行

```java
    // 迷你容器：登记类 → 按类型找实现 → 构造器注入 → 单例缓存
    static class Container {
        private final List<Class<?>> registry = new ArrayList<>();
        private final Map<Class<?>, Object> singletons = new HashMap<>();
        private final LinkedHashSet<Class<?>> creating = new LinkedHashSet<>(); // 正在创建的，用来发现循环依赖
```

#### 第 4 段 · 原文件第 15～17 行

```java
        Container(Class<?>... classes) {
            for (Class<?> c : classes) if (c.isAnnotationPresent(Component.class)) registry.add(c);
        }
```

#### 第 5 段 · 原文件第 19～34 行

```java
        @SuppressWarnings("unchecked")
        <T> T getBean(Class<T> type) {
            // 按类型找：接口也能找到它唯一的实现类
            List<Class<?>> found = registry.stream().filter(type::isAssignableFrom).toList();
            if (found.isEmpty()) throw new IllegalStateException("找不到 Bean: " + type.getSimpleName());
            if (found.size() > 1) throw new IllegalStateException("有 " + found.size() + " 个实现，不知道注入哪个: " + type.getSimpleName());
            Class<?> impl = found.get(0);
            if (singletons.containsKey(impl)) return (T) singletons.get(impl);
            if (!creating.add(impl)) {
                List<String> chain = new ArrayList<>(creating.stream().map(Class::getSimpleName).toList());
                chain.add(impl.getSimpleName());
                throw new IllegalStateException("循环依赖: " + String.join(" -> ", chain));
            }
            try {
                Constructor<?> ctor = impl.getDeclaredConstructors()[0];
                // 构造器要什么参数，就先去容器里拿什么（递归）
```

#### 第 6 段 · 原文件第 35～46 行

```java
                Object[] deps = Arrays.stream(ctor.getParameterTypes()).map(this::getBean).toArray();
                Object bean = ctor.newInstance(deps);
                singletons.put(impl, bean);
                System.out.println("创建 Bean: " + impl.getSimpleName());
                return (T) bean;
            } catch (ReflectiveOperationException e) {
                throw new IllegalStateException(e);
            } finally {
                creating.remove(impl);
            }
        }
    }
```

#### 第 7 段 · 原文件第 48 行

```java
    interface UserRepository { String findName(long id); }
```

#### 第 8 段 · 原文件第 50～52 行

```java
    @Component static class MemoryUserRepository implements UserRepository {
        public String findName(long id) { return id == 1 ? "Bear" : "游客"; }
    }
```

#### 第 9 段 · 原文件第 54～58 行

```java
    @Component static class UserService {
        private final UserRepository repo; // 只依赖接口，不关心具体实现
        UserService(UserRepository repo) { this.repo = repo; }
        String hello(long id) { return "Hello, " + repo.findName(id); }
    }
```

#### 第 10 段 · 原文件第 60～64 行

```java
    @Component static class UserController {
        private final UserService service;
        UserController(UserService service) { this.service = service; }
        String get(long id) { return service.hello(id); }
    }
```

#### 第 11 段 · 原文件第 66～67 行

```java
    @Component static class A { A(B b) {} }
    @Component static class B { B(A a) {} }
```

#### 第 12 段 · 原文件第 69～80 行

```java
    public static void main(String[] args) {
        Container ctx = new Container(UserController.class, UserService.class, MemoryUserRepository.class);
        UserController controller = ctx.getBean(UserController.class);
        System.out.println(controller.get(1));
        System.out.println("单例: " + (ctx.getBean(UserService.class) == controller.service));
        try {
            new Container(A.class, B.class).getBean(A.class);
        } catch (IllegalStateException e) {
            System.out.println(e.getMessage());
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
创建 Bean: MemoryUserRepository
创建 Bean: UserService
创建 Bean: UserController
Hello, Bear
单例: true
循环依赖: A -> B -> A
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
@Service 默认是单例。下面的写法有什么问题？
@Service class OrderService {
  private Long currentUserId;
  void handle(Long uid) { currentUserId = uid; ... }
}
```

- A. 没问题
- B. 多个请求共享同一个实例，currentUserId 会被互相覆盖

<details><summary>答案与解析</summary>

**正确答案：B**。单例 Bean 要无状态，请求相关数据放方法参数或局部变量。

</details>

### 2. 先作答

接口 PayService 有两个实现 WechatPay 和 AliPay，都贴了 @Service（默认 Bean 名是 wechatPay、aliPay）。构造器注入 private final PayService pay; 会怎样？

- A. 随机注入一个
- B. 启动报错：找到 2 个候选 Bean
- C. 注入先扫描到的

<details><summary>答案与解析</summary>

**正确答案：B**。按类型找到 2 个实现，字段名 pay 又和 Bean 名 wechatPay、aliPay 都对不上，启动报 NoUniqueBeanDefinitionException。用 @Primary 或 @Qualifier 指定。

</details>

### 3. 先作答

启动类在 com.bear.app，UserService 在 com.bear.service。UserService 会被扫描到吗？

- A. 会
- B. 不会

<details><summary>答案与解析</summary>

**正确答案：B**。@ComponentScan 默认只扫描启动类所在包 com.bear.app 及其子包。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 什么是 IoC 和 DI？</summary>

IoC 是把对象创建和依赖组装交给容器；DI 是实现方式，类只声明需要的依赖，由容器注入。

</details>

<details><summary>2. 为什么推荐构造器注入？</summary>

依赖可声明为 final、对象创建即完整、依赖清晰、不启动容器也能 new 着测试，循环依赖启动时就暴露。

</details>

<details><summary>3. @Autowired 和 @Resource 的区别？</summary>

@Autowired 是 Spring 注解，先按类型；@Resource 是 Java 标准注解，先按名称。

</details>

## 动手任务

① 到 start.spring.io 生成项目（Maven、Java 21、Spring Web），`mvn spring-boot:run` 跑起来。② 写 `UserRepository` 接口和一个内存实现、`UserService`（构造器注入），在启动类里用 `CommandLineRunner` 打印 `userService.hello(1)`。③ 再加一个实现类，观察启动报错，用 @Primary 修好。交付：报错信息截图和修复后的输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是前端，刚学 Spring 的 IoC / DI。请先让我用 React Context 或 Vue provide-inject 做类比解释 IoC，然后你指出我类比里不准确的地方（比如单例、生命周期、按类型注入），一次指出一个，让我自己修正说法，不要直接给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 31 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day030](../Day030/README.md) ｜ [总目录](../INDEX.md) ｜ [Day032 →](../Day032/README.md)
