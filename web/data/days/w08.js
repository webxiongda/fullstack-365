// 第 50～63 天（第 8～9 周：Spring Boot 进阶、MySQL 基础）
Object.assign(window.DAYS, {
  50: {
    goal: "会用 application.yml + Profile 切换 dev / prod，说清配置覆盖优先级，敏感配置走环境变量",
    why: "\"配置加载优先级\"是 Spring Boot 高频面试题；线上连错库、密码进 Git 都是配置问题引起的真实事故",
    theory: `
<p>先说结论：<b>Spring Boot 把所有配置源排成一摞，高优先级的同名配置覆盖低优先级的</b>。前端类比：Vite 的 <code>.env</code> 和 <code>.env.production</code>，后者覆盖前者。</p>
<ul>
<li><b>application.yml</b>：所有环境共用的默认值。YAML 靠缩进表示层级，<code>server.port</code> 写成两层。</li>
<li><b>application-{profile}.yml</b>：环境专属配置，只写和默认值不同的项。用 <code>spring.profiles.active=prod</code> 激活。</li>
<li><b>占位符</b>：<code>$&#123;DB_HOST:localhost&#125;</code> 表示读 DB_HOST，读不到用 localhost。没有默认值又读不到时，启动直接失败，这叫 fail fast。</li>
<li><b>宽松绑定</b>：环境变量 <code>SPRING_DATASOURCE_PASSWORD</code> 自动对应 <code>spring.datasource.password</code>（大写、下划线换成点）。Docker、K8s 部署都靠这个注入配置。</li>
</ul>
<table>
<tr><th>优先级（高 → 低）</th><th>例子</th><th>典型用途</th></tr>
<tr><td>1. 命令行参数</td><td>--server.port=9000</td><td>临时改一个值</td></tr>
<tr><td>2. Java 系统属性</td><td>-Dserver.port=9000</td><td>启动脚本</td></tr>
<tr><td>3. 环境变量</td><td>DB_PASSWORD=***</td><td>密码、密钥</td></tr>
<tr><td>4. application-prod.yml</td><td>jar 包外的优先于 jar 包内的</td><td>环境差异</td></tr>
<tr><td>5. application.yml</td><td>server.port: 8080</td><td>默认值</td></tr>
</table>
<pre># application.yml
server:
  port: 8080
spring:
  profiles:
    active: dev
  datasource:
    url: jdbc:mysql://$&#123;DB_HOST:localhost&#125;:3306/app
    password: $&#123;DB_PASSWORD&#125;      # 只写占位符，真实密码从环境变量来

# application-prod.yml（只写和默认值不同的）
server:
  port: 80
logging:
  level:
    root: warn

# 启动
java -jar app.jar --spring.profiles.active=prod</pre>
<p><b>读取配置的两种方式</b>：零散的一两个值用 <code>@Value("$&#123;app.name&#125;")</code>；一组相关配置用 <code>@ConfigurationProperties</code> 绑定成对象，类型安全、可以加 <code>@Validated</code> 校验、IDE 有提示。</p>
<pre>@Validated
@ConfigurationProperties(prefix = "app.upload")
public record UploadProps(@NotBlank String dir, @Max(50) int maxMb) {}
// 启动类上加 @ConfigurationPropertiesScan 才会被扫描</pre>
<p>今天的代码用纯 JDK 模拟了这套加载顺序：默认值 → profile 覆盖 → 环境变量 → 命令行，最后解析占位符，缺配置就启动失败。</p>
<p><b>面试这样答：</b>Spring Boot 的配置来源有优先级，从高到低大致是命令行参数、系统属性、环境变量、application-{profile}.yml、application.yml，同名配置高的覆盖低的。多环境用 Profile，公共配置写在 application.yml，差异写在 application-prod.yml。密码这类敏感配置不进 Git，yml 里只写占位符，由环境变量或配置中心注入。成组的配置我用 @ConfigurationProperties 绑定，加校验，缺配置启动就失败。</p>`,
    code: {"file":"ProfileConfig.java","verified":true,"src":"import java.util.*;\nimport java.util.regex.*;\n\npublic class ProfileConfig {\n    // 第 1 层：application.yml（所有环境共用的默认值）\n    static final Map<String, String> BASE = new LinkedHashMap<>(Map.of(\n            \"server.port\", \"8080\",\n            \"db.host\", \"localhost\",\n            \"db.url\", \"jdbc:mysql://${db.host}:3306/app\",\n            \"db.password\", \"${db.pwd:未配置}\",\n            \"log.level\", \"INFO\"));\n    // 第 2 层：application-{profile}.yml，只写和默认值不一样的\n    static final Map<String, Map<String, String>> PROFILES = Map.of(\n            \"dev\", Map.of(\"log.level\", \"DEBUG\"),\n            \"prod\", Map.of(\"db.host\", \"10.0.0.8\", \"server.port\", \"80\"));\n\n    // 模拟 Spring Boot 加载顺序：后加载的覆盖先加载的\n    static Map<String, String> load(String profile, Map<String, String> env, String... args) {\n        Map<String, String> m = new TreeMap<>(BASE);\n        m.putAll(PROFILES.getOrDefault(profile, Map.of()));\n        // 第 3 层：环境变量，宽松绑定 DB_HOST → db.host\n        env.forEach((k, v) -> m.put(k.toLowerCase().replace('_', '.'), v));\n        // 第 4 层：命令行参数 --server.port=9000，优先级最高\n        for (String a : args) {\n            String[] kv = a.substring(2).split(\"=\", 2);\n            m.put(kv[0], kv[1]);\n        }\n        m.replaceAll((k, v) -> resolve(v, m)); // 最后统一解析占位符\n        return m;\n    }\n\n    // 解析 ${key} 和 ${key:默认值}\n    static String resolve(String v, Map<String, String> m) {\n        Matcher mt = Pattern.compile(\"\\\\$\\\\{([^}:]+)(?::([^}]*))?}\").matcher(v);\n        StringBuilder sb = new StringBuilder();\n        while (mt.find()) {\n            String val = m.getOrDefault(mt.group(1), mt.group(2));\n            if (val == null) throw new IllegalStateException(\"缺少配置项 \" + mt.group(1));\n            mt.appendReplacement(sb, Matcher.quoteReplacement(val));\n        }\n        mt.appendTail(sb);\n        return sb.toString();\n    }\n\n    // 模拟 @ConfigurationProperties(prefix = \"db\")：按前缀绑定成一个对象\n    record DbProps(String host, String url, String password) {}\n\n    static DbProps bindDb(Map<String, String> m) {\n        return new DbProps(m.get(\"db.host\"), m.get(\"db.url\"), m.get(\"db.password\"));\n    }\n\n    public static void main(String[] args) {\n        Map<String, String> dev = load(\"dev\", Map.of());\n        System.out.println(\"dev  : port=\" + dev.get(\"server.port\") + \" log=\" + dev.get(\"log.level\"));\n        System.out.println(\"       \" + bindDb(dev));\n\n        Map<String, String> prod = load(\"prod\", Map.of());\n        System.out.println(\"prod : port=\" + prod.get(\"server.port\") + \" log=\" + prod.get(\"log.level\"));\n        System.out.println(\"       url=\" + prod.get(\"db.url\"));\n\n        // 线上真实做法：密码走环境变量，端口用命令行临时改\n        Map<String, String> real = load(\"prod\", Map.of(\"DB_HOST\", \"10.0.0.9\", \"DB_PWD\", \"***\"), \"--server.port=9000\");\n        System.out.println(\"prod+env+args : port=\" + real.get(\"server.port\"));\n        System.out.println(\"       \" + bindDb(real));\n\n        try {\n            resolve(\"jdbc:mysql://${db.port}/app\", dev);\n        } catch (IllegalStateException e) {\n            System.out.println(\"启动失败：\" + e.getMessage());\n        }\n    }\n}","run":"java ProfileConfig.java","output":"dev  : port=8080 log=DEBUG\n       DbProps[host=localhost, url=jdbc:mysql://localhost:3306/app, password=未配置]\nprod : port=80 log=INFO\n       url=jdbc:mysql://10.0.0.8:3306/app\nprod+env+args : port=9000\n       DbProps[host=10.0.0.9, url=jdbc:mysql://10.0.0.9:3306/app, password=***]\n启动失败：缺少配置项 db.port"},
    quiz: [
      {"code":"application.yml:      server.port: 8080\napplication-prod.yml: server.port: 80\n启动：java -jar app.jar --spring.profiles.active=prod --server.port=9000\n最终端口是？","opts":["8080","80","9000"],"ans":2,"explain":"命令行参数优先级最高，覆盖 profile 文件和默认文件。"},
      {"code":"@Value(\"${db.pwd:未配置}\")\nprivate String pwd;\n// 所有配置源里都没有 db.pwd","opts":["pwd 是 null","启动报错","pwd 是 \"未配置\""],"ans":2,"explain":"冒号后面是默认值。没有默认值又找不到配置时才会启动失败。"},
      {"code":"环境变量 SPRING_DATASOURCE_PASSWORD 会被绑定到哪个配置项？","opts":["不会生效，名字对不上","spring.datasource.password"],"ans":1,"explain":"宽松绑定：大写转小写、下划线转点。容器部署就靠这个注入密码。"},
    ],
    recall: [
      ["Spring Boot 配置加载优先级？","命令行参数 > 系统属性 > 环境变量 > application-{profile}.yml > application.yml，高的覆盖低的同名配置。"],
      ["@Value 和 @ConfigurationProperties 怎么选？","零散值用 @Value；一组配置用 @ConfigurationProperties，类型安全、能加校验、有 IDE 提示。"],
      ["数据库密码应该放在哪？","不进 Git。yml 只写占位符，用环境变量、配置中心或 K8s Secret 注入。"],
    ],
    task: "在示例基础上改出 <code>AppConfig.java</code>：① 加一个 <code>test</code> 环境，<code>db.host=test-db</code>、<code>log.level=WARN</code>；② 如果 profile 是 prod 且 <code>db.password</code> 等于\"未配置\"，直接抛异常提示\"生产环境必须配置密码\"（fail fast）；③ 依次打印 dev、test、prod 三个环境的加载结果。",
    ai: "我刚学了 Spring Boot 配置文件和 Profile。请扮演面试官，围绕\"配置优先级、多环境切换、敏感配置管理\"连续追问我 3 个问题，一次只问一个，等我回答后再点评并指出遗漏，不要提前给答案。",
  },

  51: {
    goal: "能按 Controller / Service / Mapper 三层组织代码，分清 Entity、DTO、VO，用全局异常处理统一返回格式",
    why: "面试官看项目代码第一眼就看分层；\"为什么要分层\"\"DTO 和 VO 的区别\"是一面常见问题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Lombok</td><td>见第 43 天：编译期生成 getter、构造器等样板代码</td></tr><tr><td>事务 / @Transactional</td><td>一组 SQL 要么全成功要么全撤销，注解加在 Service 方法上，第 68 天详讲</td></tr><tr><td>record</td><td>见第 8 天：只装数据的不可变类，类似 TS 的 readonly 类型</td></tr><tr><td>Supplier</td><td>无参数、返回一个值的函数接口，类似 () =&gt; T</td></tr><tr><td>循环依赖</td><td>A 依赖 B、B 又依赖 A，容器不知道先建谁</td></tr></table>
<p>先说结论：<b>每一层只做一件事，上层只依赖下层的接口</b>。前端类比：页面组件只管展示，hooks / store 管业务逻辑，api 文件夹只管发请求。</p>
<table>
<tr><th>层</th><th>只做什么</th><th>不能做什么</th><th>前端类比</th></tr>
<tr><td><b>Controller</b></td><td>接参数、校验格式、调 Service、包装返回值</td><td>写业务判断、直接写 SQL</td><td>页面组件</td></tr>
<tr><td><b>Service</b></td><td>业务规则、事务、组合多个 Mapper</td><td>依赖 HttpServletRequest</td><td>hooks / store</td></tr>
<tr><td><b>Mapper / DAO</b></td><td>一个方法对应一条 SQL</td><td>业务判断、调用 Service</td><td>api 请求函数</td></tr>
</table>
<p><b>三种对象别混用</b>：</p>
<ul>
<li><b>Entity</b>（也叫 DO）：和表字段一一对应，含密码哈希、逻辑删除标记等内部字段。</li>
<li><b>DTO</b>：接口入参，比如 <code>UserCreateReq</code>，只放前端允许传的字段，防止前端偷偷传 <code>role=admin</code>。</li>
<li><b>VO</b>：返回给前端的视图，手机号脱敏、不含密码。直接把 Entity 返回给前端，是最常见的数据泄露方式。</li>
</ul>
<p><b>统一返回 + 全局异常</b>：所有接口返回 <code>&#123;code, msg, data&#125;</code>。Service 发现业务错误就抛 <code>BizException</code>，由 <code>@RestControllerAdvice</code> 统一翻译，Controller 里不用写 try-catch。未知异常只返回"系统繁忙"，堆栈记日志，不给前端看。</p>
<pre>@RestController
@RequestMapping("/users")
@RequiredArgsConstructor                 // Lombok 生成构造器，实现构造器注入
public class UserController {
    private final UserService userService;

    @GetMapping("/{id}")
    public Result&lt;UserVO&gt; get(@PathVariable Long id) {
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
    public Result&lt;Void&gt; biz(BizException e) { return Result.fail(e.getCode(), e.getMessage()); }
}</pre>
<p><b>为什么推荐构造器注入</b>：字段可以是 final，依赖不可变；单元测试时直接 new 并传入假实现，不用启动 Spring；循环依赖在启动时就暴露出来。</p>
<p><b>面试这样答：</b>我按 Controller、Service、Mapper 三层组织代码。Controller 只做参数接收和校验，Service 写业务规则和事务，Mapper 只管 SQL，上层依赖下层接口，用构造器注入。入参用 DTO、出参用 VO，Entity 不直接返回，避免泄露密码等字段。业务异常统一抛 BizException，由 @RestControllerAdvice 转成统一的 code、msg、data 结构。这样每层职责单一，好测试，换实现也不影响上层。</p>`,
    code: {"file":"Layered.java","verified":true,"src":"import java.util.*;\nimport java.util.function.Supplier;\n\npublic class Layered {\n    record UserEntity(Long id, String name, String phone, String pwdHash) {} // 数据库里的一行\n    record UserVO(Long id, String name, String phone) {}                     // 返回给前端的视图对象\n\n    // 统一返回体：前端只认 code / msg / data\n    record Result<T>(int code, String msg, T data) {\n        static <T> Result<T> ok(T d) { return new Result<>(0, \"ok\", d); }\n        static <T> Result<T> fail(int c, String m) { return new Result<>(c, m, null); }\n    }\n\n    static class BizException extends RuntimeException {\n        final int code;\n        BizException(int code, String msg) { super(msg); this.code = code; }\n    }\n\n    // Mapper 层：只管和数据库打交道，没有业务判断\n    interface UserMapper { UserEntity selectById(Long id); }\n\n    static class FakeUserMapper implements UserMapper {\n        private final Map<Long, UserEntity> table = Map.of(\n                1L, new UserEntity(1L, \"Bear\", \"13812345678\", \"$2a$10$abc\"));\n        public UserEntity selectById(Long id) {\n            System.out.println(\"    [Mapper] SELECT * FROM user WHERE id = \" + id);\n            return table.get(id);\n        }\n    }\n\n    // Service 层：业务规则都在这里，依赖的是 Mapper 接口\n    static class UserService {\n        private final UserMapper mapper;\n        UserService(UserMapper mapper) { this.mapper = mapper; } // 构造器注入\n        UserVO getUser(long id) {\n            System.out.println(\"  [Service] 查询用户并脱敏\");\n            UserEntity e = mapper.selectById(id);\n            if (e == null) throw new BizException(404, \"用户不存在\");\n            String masked = e.phone().substring(0, 3) + \"****\" + e.phone().substring(7);\n            return new UserVO(e.id(), e.name(), masked); // Entity → VO，密码哈希不出 Service\n        }\n    }\n\n    // Controller 层：只做参数解析和调用，不写业务\n    static class UserController {\n        private final UserService service;\n        UserController(UserService service) { this.service = service; }\n        Result<UserVO> get(String idParam) {\n            System.out.println(\"[Controller] GET /users/\" + idParam);\n            if (!idParam.matches(\"\\\\d+\")) throw new BizException(400, \"id 必须是数字\");\n            return Result.ok(service.getUser(Long.parseLong(idParam)));\n        }\n    }\n\n    // 模拟 @RestControllerAdvice：异常统一翻译成 Result，Controller 不用写 try-catch\n    static Result<?> advice(Supplier<Result<?>> call) {\n        try {\n            return call.get();\n        } catch (BizException e) {\n            return Result.fail(e.code, e.getMessage());\n        } catch (RuntimeException e) {\n            return Result.fail(500, \"系统繁忙\"); // 未知异常不把堆栈暴露给前端\n        }\n    }\n\n    public static void main(String[] args) {\n        // 手动组装依赖，Spring 容器替你做的就是这件事\n        UserController c = new UserController(new UserService(new FakeUserMapper()));\n        System.out.println(advice(() -> c.get(\"1\")));\n        System.out.println(advice(() -> c.get(\"2\")));\n        System.out.println(advice(() -> c.get(\"abc\")));\n    }\n}","run":"java Layered.java","output":"[Controller] GET /users/1\n  [Service] 查询用户并脱敏\n    [Mapper] SELECT * FROM user WHERE id = 1\nResult[code=0, msg=ok, data=UserVO[id=1, name=Bear, phone=138****5678]]\n[Controller] GET /users/2\n  [Service] 查询用户并脱敏\n    [Mapper] SELECT * FROM user WHERE id = 2\nResult[code=404, msg=用户不存在, data=null]\n[Controller] GET /users/abc\nResult[code=400, msg=id 必须是数字, data=null]"},
    quiz: [
      {"code":"\"用户余额不足时不允许下单\"这条规则应该写在哪一层？","opts":["Controller","Service","Mapper"],"ans":1,"explain":"业务规则放在 Service。Controller 只校验参数格式，Mapper 只执行 SQL。"},
      {"code":"@GetMapping(\"/{id}\")\npublic UserEntity get(...) { return mapper.selectById(id); }\n// 这样写最大的问题是？","opts":["性能差","把密码哈希等内部字段直接返回给前端","编译不通过"],"ans":1,"explain":"Entity 和表字段一一对应，含敏感字段。应该转成 VO 再返回。"},
      {"code":"项目里已经用 @RestControllerAdvice 配好了全局异常处理。Service 抛出 BizException(404, \"用户不存在\")，Controller 没写 try-catch，前端收到什么？","opts":["500 和一大段堆栈","{code:404, msg:\"用户不存在\"}","空响应"],"ans":1,"explain":"@RestControllerAdvice 会拦截异常并转成统一结构，这是它存在的意义。"},
    ],
    recall: [
      ["为什么要分层？","职责单一、方便测试和复用，换数据库或换接口形式时只改一层，上层依赖下层接口。"],
      ["Entity、DTO、VO 的区别？","Entity 对应表结构；DTO 是接口入参，只收允许的字段；VO 是返回给前端的视图，脱敏、去掉内部字段。"],
      ["为什么推荐构造器注入？","依赖可以是 final；测试时直接 new 传假实现；循环依赖启动时就暴露。"],
    ],
    task: "在示例基础上给 <code>UserService</code> 加一个 <code>register(String name, String phone)</code>：手机号不是 11 位数字抛 <code>BizException(400, ...)</code>，手机号已存在抛 <code>BizException(409, ...)</code>，成功返回 VO。Mapper 改成用 <code>HashMap</code> 存数据并加 <code>insert</code> 方法。在 main 里用 <code>advice</code> 包住，测试成功、格式错、重复三种情况。",
    ai: "我按三层架构写了一段 Java 代码（粘贴在下面）。请按大厂 Code Review 的标准，只指出分层是否越界、对象是否混用、异常处理是否合理，每个问题说明原因，不要直接给出改好的代码：\n（粘贴代码）",
  },

  52: {
    goal: "分清过滤器和拦截器的执行顺序和用途，看懂 CORS 预检，能解释\"为什么接口报跨域错误\"",
    why: "\"过滤器和拦截器的区别\"是 Spring 必考题；前后端联调时 80% 的跨域问题出在预检请求被拦了",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Servlet</td><td>Java 处理 HTTP 请求的标准接口，Tomcat 按它调用你的代码</td></tr><tr><td>Tomcat</td><td>见第 43 天：Spring Boot 内嵌的 Web 服务器</td></tr><tr><td>DispatcherServlet</td><td>Spring MVC 的总入口 Servlet，把请求分发给 Controller</td></tr><tr><td>handler</td><td>这次请求要执行的那个 Controller 方法</td></tr><tr><td>AOP</td><td>面向切面：不改原方法，在它前后插入通用逻辑，类似包一层高阶函数</td></tr></table>
<p>先说结论：<b>请求先过 Filter，再进 DispatcherServlet，再过 Interceptor，最后才到 Controller</b>。前端类比：Koa 的洋葱模型中间件，进来时依次执行，出去时倒序执行。</p>
<pre>请求 → Filter1 → Filter2 → DispatcherServlet → Interceptor.preHandle → Controller
响应 ← Filter1 ← Filter2 ← afterCompletion（倒序）     ← postHandle      ←</pre>
<table>
<tr><th></th><th>Filter 过滤器</th><th>Interceptor 拦截器</th></tr>
<tr><td>属于谁</td><td>Servlet 规范，Tomcat 调用</td><td>Spring MVC，DispatcherServlet 调用</td></tr>
<tr><td>拦截范围</td><td>所有请求，包括静态资源</td><td>只拦进入 Spring MVC 的请求</td></tr>
<tr><td>能拿到什么</td><td>request / response</td><td>还能拿到要执行的 Controller 方法（handler）</td></tr>
<tr><td>典型用途</td><td>CORS、字符编码、请求日志、XSS 过滤</td><td>登录校验、权限判断、接口限流</td></tr>
</table>
<p>拦截器有三个钩子：<code>preHandle</code> 进 Controller 前，返回 false 就中断；<code>postHandle</code> 在 Controller 正常返回后、写响应前；<code>afterCompletion</code> 整个请求结束时收尾，出异常也会执行。多个拦截器时 preHandle 按注册顺序，postHandle 和 afterCompletion 倒序。<b>某个拦截器的 preHandle 返回 false</b>：它自己和后面的拦截器都不再执行，Controller 和所有 postHandle 都跳过，只有<b>前面已经返回 true 的拦截器</b>会倒序执行 afterCompletion。</p>
<p>如果要拿到方法参数的值、对方法做增强，用 AOP 切面，那是更靠里的一层。</p>
<p><b>CORS 跨域</b>：浏览器的同源策略要求协议、域名、端口都一样。前端 <code>localhost:5173</code> 调后端 <code>localhost:8080</code> 就是跨域。</p>
<ul>
<li><b>简单请求</b>（GET / POST + 普通 Content-Type + 没有自定义头）：直接发，浏览器看响应头里有没有 <code>Access-Control-Allow-Origin</code>。</li>
<li><b>预检请求</b>：带了 <code>Authorization</code> 头、<code>Content-Type: application/json</code>、用 PUT / DELETE 时，浏览器先发一个 <b>OPTIONS</b> 问服务器"允许吗"，服务器回 204 和允许的源、方法、头，才发正式请求。<code>Max-Age</code> 让浏览器缓存预检结果。</li>
<li><b>带 Cookie</b> 时 <code>Allow-Credentials: true</code>，而且 Allow-Origin 不能写 <code>*</code>，必须写具体域名。浏览器规范禁止这种组合；Spring 也会提前拦住：<code>allowCredentials(true)</code> 配 <code>allowedOrigins("*")</code> 时，处理跨域请求的那一刻抛 <code>IllegalArgumentException</code>（请求返回 500），需要多个域名时改用 <code>allowedOriginPatterns</code>。</li>
<li><b>最常见的坑</b>：登录拦截器把 OPTIONS 请求当成未登录返回 401，预检失败，前端控制台只显示"CORS error"。解决：CORS 放在最前面的 Filter 处理，或拦截器里放行 OPTIONS。</li>
</ul>
<pre>@Configuration
public class WebConfig implements WebMvcConfigurer {
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new AuthInterceptor())
                .addPathPatterns("/api/**").excludePathPatterns("/api/login");
    }
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("https://app.bear.com")
                .allowedMethods("GET", "POST", "PUT", "DELETE")
                .allowCredentials(true).maxAge(3600);
    }
}

public class AuthInterceptor implements HandlerInterceptor {
    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse resp, Object handler) {
        if ("OPTIONS".equals(req.getMethod())) return true;   // 预检请求放行
        if (req.getHeader("Authorization") == null) { resp.setStatus(401); return false; }
        return true;
    }
}</pre>
<p>下面的代码模拟了这条链路：拦截器 preHandle 放行后依次执行 Controller、postHandle、afterCompletion；preHandle 返回 false 时这三步都不执行。</p>
<p>开发期也可以用 Vite 的 <code>server.proxy</code> 把请求转发到后端，浏览器看到的是同源，就没有跨域问题；生产环境常在 Nginx 或网关统一处理。</p>
<p><b>面试这样答：</b>过滤器是 Servlet 规范的，在 DispatcherServlet 之前执行，拦所有请求，适合做 CORS、编码、日志；拦截器是 Spring MVC 的，在 DispatcherServlet 之后、Controller 之前执行，能拿到要执行的方法，适合做登录和权限校验。执行顺序是 Filter、preHandle、Controller、postHandle、afterCompletion，多个拦截器的 afterCompletion 倒序。跨域时浏览器会对带 Authorization 或 JSON 的请求先发 OPTIONS 预检，我会把 CORS 放在最前面处理，拦截器放行 OPTIONS，避免预检被拦成 401。</p>`,
    code: {"file":"WebChain.java","verified":true,"src":"import java.util.*;\n\npublic class WebChain {\n    record Req(String method, String path, Map<String, String> headers) {}\n\n    interface Chain { void next(Req r, List<String> log); }\n    interface Filter { void doFilter(Req r, List<String> log, Chain chain); }\n    interface Interceptor { boolean preHandle(Req r, List<String> log); void postHandle(List<String> log); void afterCompletion(List<String> log); }\n\n    static final Set<String> ALLOWED = Set.of(\"http://localhost:5173\", \"https://app.bear.com\");\n\n    // CORS 过滤器：必须排在最前面，预检请求在这里直接返回，不往后走\n    static Filter cors = (r, log, chain) -> {\n        String origin = r.headers().get(\"Origin\");\n        if (origin != null && !ALLOWED.contains(origin)) { log.add(\"CorsFilter: 403 不在白名单 \" + origin); return; }\n        boolean preflight = r.method().equals(\"OPTIONS\") && r.headers().containsKey(\"Access-Control-Request-Method\");\n        if (preflight) { log.add(\"CorsFilter: 预检 204，Allow-Origin=\" + origin + \"，Max-Age=3600\"); return; }\n        if (origin != null) log.add(\"CorsFilter: 加响应头 Allow-Origin=\" + origin);\n        chain.next(r, log);\n    };\n    // 日志过滤器：前后包住后面的所有逻辑，像洋葱\n    static Filter logging = (r, log, chain) -> {\n        log.add(\"LogFilter: 进入 \" + r.method() + \" \" + r.path());\n        chain.next(r, log);\n        log.add(\"LogFilter: 离开\");\n    };\n    // 登录拦截器：在 Spring MVC 里，能拿到要调用的 Controller 方法\n    static Interceptor auth = new Interceptor() {\n        public boolean preHandle(Req r, List<String> log) {\n            boolean ok = r.headers().containsKey(\"Authorization\");\n            log.add(\"AuthInterceptor.preHandle: \" + (ok ? \"放行\" : \"401 未登录\"));\n            return ok;\n        }\n        public void postHandle(List<String> log) { log.add(\"AuthInterceptor.postHandle: Controller 正常返回后\"); }\n        public void afterCompletion(List<String> log) { log.add(\"AuthInterceptor.afterCompletion: 收尾，出异常也会执行\"); }\n    };\n\n    // 模拟 DispatcherServlet：preHandle → Controller → postHandle → afterCompletion\n    static void dispatch(Req r, List<String> log) {\n        if (!auth.preHandle(r, log)) return; // preHandle 返回 false：Controller、postHandle 都不执行\n        log.add(\"OrderController.list() 执行业务\");\n        auth.postHandle(log);\n        auth.afterCompletion(log);\n    }\n\n    // 过滤器链：用下标递归，最后一个过滤器之后进入 DispatcherServlet\n    static void run(List<Filter> filters, Req r) {\n        List<String> log = new ArrayList<>();\n        Chain[] chain = new Chain[1];\n        int[] i = {0};\n        chain[0] = (req, l) -> {\n            if (i[0] < filters.size()) filters.get(i[0]++).doFilter(req, l, chain[0]);\n            else dispatch(req, l);\n        };\n        chain[0].next(r, log);\n        log.forEach(s -> System.out.println(\"  \" + s));\n    }\n\n    public static void main(String[] args) {\n        List<Filter> filters = List.of(cors, logging);\n        String web = \"http://localhost:5173\";\n        System.out.println(\"① 浏览器预检 OPTIONS\");\n        run(filters, new Req(\"OPTIONS\", \"/api/orders\", Map.of(\"Origin\", web, \"Access-Control-Request-Method\", \"POST\")));\n        System.out.println(\"② 带 token 的正式请求\");\n        run(filters, new Req(\"GET\", \"/api/orders\", Map.of(\"Origin\", web, \"Authorization\", \"Bearer t1\")));\n        System.out.println(\"③ 没带 token\");\n        run(filters, new Req(\"GET\", \"/api/orders\", Map.of(\"Origin\", web)));\n        System.out.println(\"④ 陌生域名\");\n        run(filters, new Req(\"GET\", \"/api/orders\", Map.of(\"Origin\", \"https://evil.com\")));\n    }\n}","run":"java WebChain.java","output":"① 浏览器预检 OPTIONS\n  CorsFilter: 预检 204，Allow-Origin=http://localhost:5173，Max-Age=3600\n② 带 token 的正式请求\n  CorsFilter: 加响应头 Allow-Origin=http://localhost:5173\n  LogFilter: 进入 GET /api/orders\n  AuthInterceptor.preHandle: 放行\n  OrderController.list() 执行业务\n  AuthInterceptor.postHandle: Controller 正常返回后\n  AuthInterceptor.afterCompletion: 收尾，出异常也会执行\n  LogFilter: 离开\n③ 没带 token\n  CorsFilter: 加响应头 Allow-Origin=http://localhost:5173\n  LogFilter: 进入 GET /api/orders\n  AuthInterceptor.preHandle: 401 未登录\n  LogFilter: 离开\n④ 陌生域名\n  CorsFilter: 403 不在白名单 https://evil.com"},
    quiz: [
      {"code":"前端 fetch 带了 Authorization 头请求跨域接口，浏览器会先发什么？","opts":["直接发 GET","先发 OPTIONS 预检","先发 HEAD"],"ans":1,"explain":"自定义请求头会触发预检，服务器同意后浏览器才发正式请求。"},
      {"code":"拦截器 A、B 依次注册，afterCompletion 的执行顺序是？","opts":["A → B","B → A","不确定"],"ans":1,"explain":"preHandle 按注册顺序，afterCompletion 倒序，和洋葱模型一样。"},
      {"code":"allowCredentials(true) 同时 allowedOrigins(\"*\")，会怎样？","opts":["所有域名都能带 Cookie 访问","Spring 处理跨域请求时抛 IllegalArgumentException，必须写具体域名或改用 allowedOriginPatterns"],"ans":1,"explain":"规范禁止带凭证时用通配符。Spring 在处理跨域请求、校验 CORS 配置时直接抛 IllegalArgumentException，请求返回 500，轮不到浏览器拒绝。需要多个域名时用 allowedOriginPatterns。"},
    ],
    recall: [
      ["过滤器和拦截器的区别？","过滤器属于 Servlet，在 DispatcherServlet 之前，拦所有请求；拦截器属于 Spring MVC，在 Controller 之前，能拿到 handler 方法。"],
      ["什么时候触发 CORS 预检？","非简单请求：PUT / DELETE、自定义头（如 Authorization）、Content-Type 为 application/json。"],
      ["接口报 CORS error 但后端配了跨域，常见原因？","预检 OPTIONS 被登录拦截器拦成 401；或带 Cookie 时 Allow-Origin 用了 *。"],
    ],
    task: "在示例基础上加一个 <code>RateLimitInterceptor</code>：同一个 token 在一次运行内最多访问 3 次，第 4 次返回\"429 请求太频繁\"。把它注册在 <code>AuthInterceptor</code> 之后，连续发 4 次带 token 的请求，打印日志，确认 afterCompletion 是倒序执行的。",
    ai: "我是前端，联调时经常遇到 CORS 报错。请你出 3 个跨域报错的场景（给出请求头和响应头），让我判断原因和修复方法。一次给一个场景，我回答后你再点评，不要提前给答案。",
  },

  53: {
    goal: "能写出安全的文件上传下载：大小和类型校验、防目录穿越、哈希命名、分块读写、Range 断点续传",
    why: "文件上传是安全漏洞高发点（上传 WebShell、覆盖文件）；大文件分片、秒传、断点续传是面试常考的工程题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>OOM</td><td>OutOfMemoryError，内存溢出：JVM 堆内存用光，程序崩溃</td></tr><tr><td>魔数</td><td>文件开头几个固定字节，用来认出真实格式</td></tr><tr><td>UUID</td><td>随机生成的全局唯一字符串，用来当文件名</td></tr><tr><td>哈希 / SHA-256</td><td>把内容算成固定长度的"指纹"，内容一样指纹就一样</td></tr><tr><td>OSS / S3</td><td>阿里云、AWS 的对象存储，专门存文件的云服务</td></tr><tr><td>预签名 URL</td><td>后端签发的临时上传地址，几分钟后失效</td></tr><tr><td>Content-Disposition</td><td>响应头，告诉浏览器下载保存，以及文件名</td></tr></table>
<p>先说结论：<b>永远不信任用户传来的文件名、扩展名和 Content-Type；文件按流一块一块处理，不整个读进内存</b>。</p>
<p><b>上传的安全检查清单</b>：</p>
<ul>
<li><b>限制大小</b>（防止大文件把内存或磁盘撑爆，内存用光会 OOM，即内存溢出）：<code>spring.servlet.multipart.max-file-size</code> 默认 1MB，<code>max-request-size</code> 默认 10MB，超了直接报错。</li>
<li><b>扩展名白名单</b>：只允许 png、jpg、pdf 这类，不用黑名单（黑名单总有漏网的）。</li>
<li><b>检查文件头</b>：PNG 文件开头是固定的 <code>89 50 4E 47</code>。改了扩展名的 exe 骗不过文件头检查。</li>
<li><b>重命名</b>：用 UUID 或内容哈希做存储名。用户传 <code>../../etc/passwd</code> 这种名字会跳出上传目录，叫<b>目录穿越</b>。</li>
<li><b>存储位置</b>：放在 Web 根目录之外，目录不给执行权限；生产环境一般用对象存储（OSS / S3）。</li>
</ul>
<p><b>大文件三件套</b>（前端用 <code>Blob.slice</code> 切片）：</p>
<table>
<tr><th>功能</th><th>做法</th></tr>
<tr><td>分片上传</td><td>每片 5MB 单独上传，带分片序号，全部到齐后服务端按序号合并</td></tr>
<tr><td>秒传</td><td>先传文件哈希，服务端已有相同内容就直接返回地址，不用再传</td></tr>
<tr><td>断点续传</td><td>上传前问服务端"已经收到哪些分片"，只传缺的；下载用 HTTP Range</td></tr>
</table>
<p><b>下载</b>：请求头 <code>Range: bytes=6-14</code> 表示只要第 6～14 字节，服务端返回 <b>206 Partial Content</b> 和 <code>Content-Range</code>；超出范围返回 416。中文文件名用 <code>filename*=UTF-8''编码后的名字</code>，否则会乱码。</p>
<pre>@PostMapping("/upload")
public Result&lt;String&gt; upload(@RequestParam("file") MultipartFile file) throws IOException {
    if (file.isEmpty()) throw new BizException(400, "文件为空");
    String ext = StringUtils.getFilenameExtension(file.getOriginalFilename());
    if (ext == null || !ALLOWED.contains(ext.toLowerCase())) throw new BizException(400, "类型不允许");
    Path target = uploadDir.resolve(UUID.randomUUID() + "." + ext);
    try (InputStream in = file.getInputStream()) {      // 流式拷贝，不调 getBytes()
        Files.copy(in, target);
    }
    return Result.ok("/files/" + target.getFileName());
}

@GetMapping("/files/{name}")
public ResponseEntity&lt;Resource&gt; download(@PathVariable String name) {
    Path p = uploadDir.resolve(name).normalize();
    if (!p.startsWith(uploadDir)) throw new BizException(400, "非法路径");   // 下载也要防穿越
    String encoded = URLEncoder.encode(name, StandardCharsets.UTF_8);
    return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename*=UTF-8''" + encoded)
            .body(new FileSystemResource(p));   // 返回 Resource 时 Spring MVC 会处理 Range 请求
}</pre>
<p>更进一步：<b>前端直传对象存储</b>。后端只生成一个有效期几分钟的预签名 URL，浏览器直接 PUT 到 OSS，文件流量不经过应用服务器。</p>
<p><b>面试这样答：</b>上传我会做四层校验：大小限制、扩展名白名单、文件头校验，再用 UUID 或哈希重命名，防止目录穿越和覆盖，存储目录不可执行。处理时用流和固定缓冲区，不把整个文件读进内存。大文件前端切片上传，服务端按序号合并；先传哈希可以实现秒传；上传前查询已收到的分片实现断点续传，下载用 Range 返回 206。生产上一般让前端用预签名 URL 直传对象存储，减轻应用服务器压力。</p>`,
    code: {"file":"FileTransfer.java","verified":true,"src":"import java.io.*;\nimport java.nio.charset.StandardCharsets;\nimport java.nio.file.Paths;\nimport java.security.MessageDigest;\nimport java.util.*;\n\npublic class FileTransfer {\n    static final long MAX_SIZE = 1024;                       // 上传上限（字节），真实项目一般是 10MB\n    static final Set<String> EXT = Set.of(\"png\", \"txt\");    // 扩展名白名单\n    static final Map<String, String> STORE = new HashMap<>(); // 模拟磁盘：哈希 → 存储路径\n\n    // 上传：校验 → 清洗文件名 → 算哈希 → 秒传或分块写入\n    static String upload(String rawName, byte[] data) throws Exception {\n        String name = Paths.get(rawName).getFileName().toString(); // 去掉 ../ 防目录穿越\n        String ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase();\n        if (data.length > MAX_SIZE) return \"拒绝：文件超过 \" + MAX_SIZE + \" 字节\";\n        if (!EXT.contains(ext)) return \"拒绝：不允许的类型 .\" + ext;\n        boolean pngHead = data.length >= 4 && (data[0] & 0xff) == 0x89 && data[1] == 'P' && data[2] == 'N' && data[3] == 'G';\n        if (ext.equals(\"png\") && !pngHead) return \"拒绝：\" + name + \" 内容不是 PNG（文件头不对）\";\n\n        String hash = sha256(data).substring(0, 12);\n        if (STORE.containsKey(hash)) return \"秒传：内容已存在 → \" + STORE.get(hash);\n\n        // 用固定大小的缓冲区一块一块地拷贝，内存占用和文件大小无关\n        InputStream in = new ByteArrayInputStream(data);\n        ByteArrayOutputStream disk = new ByteArrayOutputStream();\n        byte[] buf = new byte[8];\n        int n, chunks = 0;\n        while ((n = in.read(buf)) != -1) {\n            disk.write(buf, 0, n);\n            chunks++;\n        }\n        String path = \"/data/upload/\" + hash + \".\" + ext;    // 存储名用哈希，不用用户给的名字\n        STORE.put(hash, path);\n        return \"保存：\" + name + \" → \" + path + \"（\" + disk.size() + \" 字节，分 \" + chunks + \" 块）\";\n    }\n\n    static String sha256(byte[] data) throws Exception {\n        byte[] d = MessageDigest.getInstance(\"SHA-256\").digest(data);\n        return HexFormat.of().formatHex(d);\n    }\n\n    // 下载断点续传：解析 Range: bytes=start-end，返回 206 和对应片段\n    static String download(byte[] file, String range) {\n        if (range == null) return \"200 全量 \" + file.length + \" 字节\";\n        String[] se = range.replace(\"bytes=\", \"\").split(\"-\");\n        int start = Integer.parseInt(se[0]);\n        int end = se.length > 1 ? Integer.parseInt(se[1]) : file.length - 1;\n        if (start >= file.length) return \"416 Range 超出文件大小\";\n        end = Math.min(end, file.length - 1);\n        String part = new String(file, start, end - start + 1, StandardCharsets.UTF_8);\n        return \"206 Content-Range: bytes \" + start + \"-\" + end + \"/\" + file.length + \" 内容=\" + part;\n    }\n\n    public static void main(String[] args) throws Exception {\n        byte[] note = \"hello fullstack 365\".getBytes(StandardCharsets.UTF_8);\n        System.out.println(upload(\"note.txt\", note));\n        System.out.println(upload(\"副本.txt\", note));\n        System.out.println(upload(\"../../etc/passwd.txt\", \"root\".getBytes()));\n        System.out.println(upload(\"run.sh\", \"rm\".getBytes()));\n        System.out.println(upload(\"avatar.png\", \"MZ fake exe\".getBytes()));\n        System.out.println(upload(\"big.txt\", new byte[2048]));\n\n        System.out.println(download(note, null));\n        System.out.println(download(note, \"bytes=6-14\"));\n        System.out.println(download(note, \"bytes=16-\"));\n        System.out.println(download(note, \"bytes=99-\"));\n    }\n}","run":"java FileTransfer.java","output":"保存：note.txt → /data/upload/96d9d6251ccd.txt（19 字节，分 3 块）\n秒传：内容已存在 → /data/upload/96d9d6251ccd.txt\n保存：passwd.txt → /data/upload/4813494d137e.txt（4 字节，分 1 块）\n拒绝：不允许的类型 .sh\n拒绝：avatar.png 内容不是 PNG（文件头不对）\n拒绝：文件超过 1024 字节\n200 全量 19 字节\n206 Content-Range: bytes 6-14/19 内容=fullstack\n206 Content-Range: bytes 16-18/19 内容=365\n416 Range 超出文件大小"},
    quiz: [
      {"code":"用户上传文件名为 \"../../app/config.yml\"，后端直接 uploadDir.resolve(原始文件名) 保存，会怎样？","opts":["正常保存在上传目录","可能跳出上传目录，覆盖其他文件","自动报错"],"ans":1,"explain":"这就是目录穿越。要么取 getFileName() 去掉路径，要么干脆用 UUID 重命名，并检查 normalize 后仍在上传目录内。"},
      {"code":"文件总长 19 字节，请求头 Range: bytes=16-\n响应状态码和 Content-Range 是？","opts":["200，bytes 0-18/19","206，bytes 16-18/19","416"],"ans":1,"explain":"省略结束位置表示到文件末尾。起点超出文件长度才是 416。"},
      {"code":"把 1GB 的上传文件用 file.getBytes() 读成 byte[] 再保存，主要风险是？","opts":["文件名乱码","整个文件进内存，并发几个请求就可能 OOM","速度太快"],"ans":1,"explain":"应该用 getInputStream() 加固定缓冲区流式拷贝，内存占用和文件大小无关。"},
    ],
    recall: [
      ["文件上传要做哪些安全校验？","大小限制、扩展名白名单、文件头校验、重命名防目录穿越，存储目录放 Web 根目录外且不可执行。"],
      ["秒传和断点续传怎么实现？","秒传：先传文件哈希，已存在直接返回地址。断点续传：查询已收到的分片，只传缺的；下载用 Range 返回 206。"],
      ["大文件为什么要流式处理？","一次性读进内存会随文件大小和并发数线性增长，容易 OOM；流式加固定缓冲区内存是恒定的。"],
    ],
    task: "在示例基础上实现<b>分片上传合并</b>：写 <code>uploadChunk(String fileHash, int index, int total, byte[] data)</code>，把分片暂存在 <code>Map&lt;String, TreeMap&lt;Integer, byte[]&gt;&gt;</code> 里；分片到齐后按序号合并，校验合并后内容的哈希等于 fileHash 才算成功。故意打乱顺序上传 3 个分片，再测一次少传一片的情况。",
    ai: "我要在 AI 知识库项目里做\"上传 PDF 文档\"功能。请你扮演安全评审，先问我打算怎么做，然后针对我的方案逐条追问可能的安全漏洞和性能问题（目录穿越、伪造类型、大文件、并发）。一次只问一个问题，不要直接给方案。",
  },

  54: {
    goal: "能用 springdoc + Knife4j 给接口生成在线文档，理解它靠\"反射读注解\"的原理，并能让前端自动生成 TS 类型",
    why: "接口文档是前后端协作的契约；作为全栈，能从 OpenAPI 自动生成前端请求代码是很好的亮点",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>注解</td><td>贴在类、方法上的标签，本身不做事，靠框架读出来才生效</td></tr><tr><td>反射</td><td>见第 39 天：运行时读取类的方法、注解并调用</td></tr><tr><td>@Target</td><td>元注解，规定这个注解能贴在哪：类、方法、字段</td></tr><tr><td>@Retention</td><td>元注解，规定注解保留到哪个阶段：源码、字节码、运行时</td></tr><tr><td>getGenericReturnType</td><td>反射拿方法返回值类型，连泛型一起，如 Result&lt;UserVO&gt;</td></tr><tr><td>pom 依赖</td><td>见第 36 天：在 pom.xml 里声明要用的 jar</td></tr></table>
<p>先说结论：<b>OpenAPI 是描述接口的标准 JSON，Swagger UI / Knife4j 只是把这份 JSON 画成网页</b>。代码就是文档，改了接口文档自动更新。</p>
<table>
<tr><th>名词</th><th>是什么</th></tr>
<tr><td>OpenAPI 3</td><td>接口描述规范：路径、方法、参数、请求体、响应结构</td></tr>
<tr><td>springdoc-openapi</td><td>Spring Boot 3 用的生成库。老的 springfox 已停止维护，不支持 Boot 3</td></tr>
<tr><td>Swagger UI</td><td>官方页面，地址 /swagger-ui.html，可以在线调接口</td></tr>
<tr><td>Knife4j</td><td>国内常用的增强版页面，地址 /doc.html，支持导出离线文档、全局参数</td></tr>
</table>
<p><b>原理</b>：启动时扫描所有 Controller，读到 <code>@GetMapping</code> 的路径、方法参数的类型，再读 <code>@Operation</code>、<code>@Schema</code> 这些注解里的说明，拼成 OpenAPI JSON，挂在 <code>/v3/api-docs</code>。今天的代码用反射把这个过程手写了一遍。注意 <code>getDeclaredMethods()</code> 返回的顺序不固定，要排序；record 的字段顺序是固定的。</p>
<pre>&lt;!-- pom.xml --&gt;
&lt;dependency&gt;
  &lt;groupId&gt;com.github.xiaoymin&lt;/groupId&gt;
  &lt;artifactId&gt;knife4j-openapi3-jakarta-spring-boot-starter&lt;/artifactId&gt;
  &lt;version&gt;4.5.0&lt;/version&gt;
&lt;/dependency&gt;

@Tag(name = "用户管理")
@RestController
@RequestMapping("/users")
public class UserController {
    @Operation(summary = "查询用户详情")
    @GetMapping("/{id}")
    public Result&lt;UserVO&gt; get(@Parameter(description = "用户 ID") @PathVariable Long id) { ... }
}

public record UserCreateReq(
        @Schema(description = "用户名", example = "bear") @NotBlank String name,
        @Schema(description = "年龄") @Min(1) int age) {}

# application-prod.yml：生产环境关掉文档，避免暴露接口清单
springdoc:
  api-docs:
    enabled: false
  swagger-ui:
    enabled: false</pre>
<p><b>注解怎么被读到</b>：注解像 TS 装饰器的元数据，只是标签，要靠框架用反射读出来才生效。自定义注解时要加两个元注解：<code>@Target</code> 规定能贴在哪；<code>@Retention</code> 规定标签保留到哪一阶段：<code>SOURCE</code> 编译完就丢（如 @Override），<code>CLASS</code> 留在 .class 里但运行时反射读不到，<code>RUNTIME</code> 运行时能读到。<b>不写 @Retention 时默认是 CLASS</b>，所以下面代码里的每个自定义注解都加了 <code>@Retention(RUNTIME)</code>，否则 <code>getAnnotation</code> 拿到的是 null。Spring、springdoc 用到的注解都是 RUNTIME。</p>
<p><b>生产环境</b>：文档等于把全部接口清单交给攻击者。要么用上面的配置直接关闭，要么给 <code>/doc.html</code>、<code>/v3/api-docs</code> 加登录鉴权（Knife4j 自带 Basic 认证开关，或在 Spring Security 里只放行内网 / 管理员），只给内部人员看。</p>
<p><b>全栈加分项</b>：前端用 <code>openapi-typescript</code> 或 <code>orval</code> 读取 <code>/v3/api-docs</code>，自动生成 TS 类型和请求函数。后端改了字段，前端重新生成一次，TS 编译就会报错，联调问题提前暴露。</p>
<ul>
<li><b>Code-first</b>：先写代码，注解生成文档。适合小团队。</li>
<li><b>Design-first</b>：先写 OpenAPI 文件评审，再按文件生成代码。适合多团队并行。</li>
<li>文档里的 <code>example</code> 和校验注解（<code>@NotBlank</code>、<code>@Min</code>）会一起显示，前端能看到约束。</li>
</ul>
<p><b>面试这样答：</b>我们用 springdoc-openapi 加 Knife4j 生成接口文档，原理是启动时扫描 Controller 的映射和参数类型，再反射读取 @Operation、@Schema 等注解，生成 OpenAPI 3 的 JSON，页面只是渲染这份 JSON。生产环境通过配置关闭文档，避免暴露接口。前端用 openapi-typescript 从这份 JSON 生成类型和请求函数，接口变更时 TS 编译就能发现不一致，减少联调成本。</p>`,
    code: {"file":"ApiDoc.java","verified":true,"src":"import java.lang.annotation.*;\nimport java.lang.reflect.*;\nimport java.util.*;\n\npublic class ApiDoc {\n    // 自己定义几个注解，模拟 Swagger 的 @Tag / @Operation / @Parameter / @Schema\n    @Retention(RetentionPolicy.RUNTIME) @interface Tag { String value(); }\n    @Retention(RetentionPolicy.RUNTIME) @interface Op { String method(); String path(); String summary(); }\n    @Retention(RetentionPolicy.RUNTIME) @interface Param { String value(); boolean required() default true; }\n    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.RECORD_COMPONENT) @interface Schema { String value(); }\n\n    record UserCreateReq(@Schema(\"用户名，2～20 个字\") String name, @Schema(\"年龄\") int age) {}\n    record UserVO(@Schema(\"用户 ID\") Long id, @Schema(\"用户名\") String name) {}\n\n    @Tag(\"用户管理\")\n    static class UserController {\n        @Op(method = \"GET\", path = \"/users/{id}\", summary = \"查询用户详情\")\n        public UserVO get(@Param(\"用户 ID\") Long id) { return null; }\n\n        @Op(method = \"POST\", path = \"/users\", summary = \"创建用户\")\n        public UserVO create(UserCreateReq body) { return null; }\n\n        @Op(method = \"GET\", path = \"/users\", summary = \"分页查询用户\")\n        public List<UserVO> page(@Param(\"页码\") int page, @Param(value = \"关键词\", required = false) String kw) { return null; }\n    }\n\n    // 扫描 Controller，靠反射读注解生成文档。springdoc 启动时做的就是这件事\n    static void generate(Class<?> c) {\n        System.out.println(\"## \" + c.getAnnotation(Tag.class).value());\n        Method[] ms = c.getDeclaredMethods();\n        Arrays.sort(ms, Comparator.comparing(Method::getName)); // 反射返回的顺序不固定，先排序\n        for (Method m : ms) {\n            Op op = m.getAnnotation(Op.class);\n            if (op == null) continue;\n            System.out.println(op.method() + \" \" + op.path() + \"  \" + op.summary());\n            for (Parameter p : m.getParameters()) {\n                Param pa = p.getAnnotation(Param.class);\n                if (pa != null) {\n                    System.out.println(\"  query/path  \" + p.getType().getSimpleName() + \"  \" + pa.value() + (pa.required() ? \"（必填）\" : \"（选填）\"));\n                } else if (p.getType().isRecord()) {\n                    System.out.println(\"  body \" + p.getType().getSimpleName());\n                    printSchema(p.getType());\n                }\n            }\n            // 泛型返回值 java.util.List<ApiDoc$UserVO> → List<UserVO>\n            System.out.println(\"  返回 \" + m.getGenericReturnType().getTypeName().replaceAll(\"[\\\\w.]*[.$]\", \"\"));\n        }\n    }\n\n    // record 的字段顺序是固定的，直接按声明顺序输出字段说明\n    static void printSchema(Class<?> rec) {\n        for (RecordComponent rc : rec.getRecordComponents()) {\n            Schema s = rc.getAnnotation(Schema.class);\n            System.out.println(\"    \" + rc.getName() + \": \" + rc.getType().getSimpleName() + \"  \" + (s == null ? \"-\" : s.value()));\n        }\n    }\n\n    public static void main(String[] args) {\n        String profile = args.length > 0 ? args[0] : \"dev\";\n        if (profile.equals(\"prod\")) {\n            System.out.println(\"prod 环境：接口文档已关闭\");\n            return;\n        }\n        generate(UserController.class);\n        System.out.println(\"UserVO 结构：\");\n        printSchema(UserVO.class);\n    }\n}","run":"java ApiDoc.java\njava ApiDoc.java prod","output":"## 用户管理\nPOST /users  创建用户\n  body UserCreateReq\n    name: String  用户名，2～20 个字\n    age: int  年龄\n  返回 UserVO\nGET /users/{id}  查询用户详情\n  query/path  Long  用户 ID（必填）\n  返回 UserVO\nGET /users  分页查询用户\n  query/path  int  页码（必填）\n  query/path  String  关键词（选填）\n  返回 List<UserVO>\nUserVO 结构：\n    id: Long  用户 ID\n    name: String  用户名\nprod 环境：接口文档已关闭","checkOutput":"## 用户管理\nPOST /users  创建用户\n  body UserCreateReq\n    name: String  用户名，2～20 个字\n    age: int  年龄\n  返回 UserVO\nGET /users/{id}  查询用户详情\n  query/path  Long  用户 ID（必填）\n  返回 UserVO\nGET /users  分页查询用户\n  query/path  int  页码（必填）\n  query/path  String  关键词（选填）\n  返回 List<UserVO>\nUserVO 结构：\n    id: Long  用户 ID\n    name: String  用户名"},
    quiz: [
      {"code":"Spring Boot 3 项目想生成 Swagger 文档，该选哪个库？","opts":["springfox","springdoc-openapi"],"ans":1,"explain":"springfox 已停止维护，不支持 Spring Boot 3 的 jakarta 包名。"},
      {"code":"自定义注解没加 @Retention(RetentionPolicy.RUNTIME)，运行时 m.getAnnotation(Op.class) 返回？","opts":["正常拿到注解","null"],"ans":1,"explain":"默认保留策略是 CLASS，注解在字节码里但运行时反射读不到。"},
      {"code":"生产环境接口文档应该怎么处理？","opts":["保持开放，方便排查","通过配置关闭，或加鉴权"],"ans":1,"explain":"文档等于把全部接口和参数告诉攻击者，生产一般关闭；确实要留着时给文档地址加登录鉴权，只对内部开放。"},
    ],
    recall: [
      ["Swagger 文档是怎么生成的？","启动时扫描 Controller 映射和参数类型，反射读取 @Operation、@Schema 等注解，生成 OpenAPI JSON，UI 负责渲染。"],
      ["OpenAPI 文档对前端有什么用？","可以用 openapi-typescript / orval 自动生成 TS 类型和请求函数，接口变更时编译期就能发现。"],
    ],
    task: "在示例里加一个注解 <code>@Deprecated</code> 标记的接口 <code>DELETE /users/{id}</code>，让文档输出时在这条接口后面加上\"（已废弃）\"。再给 <code>@Schema</code> 加一个 <code>example</code> 属性，输出字段时把示例值也打印出来。",
    ai: "我想在全栈项目里实现\"后端改接口，前端 TS 类型自动更新\"。请先问我现在的前后端技术栈，再一步步提示我需要哪些工具和流程（不要一次性给完整方案），每一步让我先说思路，你再点评。",
  },

  55: {
    goal: "项目日 M8：给知识库加关键词检索，用 RRF 融合两路结果，再重排，用评测集证明命中率提升",
    why: "纯向量检索对编号、专有名词很弱，混合检索 + 重排是 RAG 面试必问的优化手段；用数据说话是项目深挖时最有说服力的部分",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>pgvector / Embedding</td><td>见第 41 天：存向量的 PG 插件 / 文字转成的向量</td></tr><tr><td>tsvector</td><td>PostgreSQL 的分词结果类型，全文检索查它</td></tr><tr><td>GIN</td><td>倒排索引：从"词"找到"包含它的行"，全文检索用它</td></tr><tr><td>BM25</td><td>经典关键词打分算法，词越稀有、出现越多分越高</td></tr><tr><td>Rerank</td><td>见第 48 天：用更准的模型给候选重新打分排序</td></tr><tr><td>RRF</td><td>倒数排名融合：按名次给分 1/(60+名次)，多路相加</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，在 M7 的 pgvector 向量检索上做优化。结论先行：<b>先建评测集量出基线，再加关键词检索、RRF 融合、重排，每一步都拿数字对比</b>。</p>
<ol>
<li><b>建评测集（30 分钟）</b>：写 20 个真实问题，每个标注标准答案所在的 chunk id，存成 <code>eval.json</code>。至少 5 个是编号、错误码、人名这类"精确词"问题。为什么向量检索答不准这类问题：Embedding 表示的是"意思"，E1023 和 E1024 字面只差一个字符、意思几乎一样（都是"某个错误码"），向量几乎重合，检索分不出来；关键词检索按字面精确匹配，正好补上。坑：只挑模型答得好的问题，结果没有参考价值。</li>
<li><b>测基线</b>：只用向量检索，算命中率@1 和@5（标准答案出现在前 1 / 前 5 条里的比例），记下来。</li>
<li><b>加全文检索</b>：给 chunks 表加 tsvector 列和 GIN 索引。中文没有空格，要先分词：应用侧用 nodejieba 分词后存一列，再用 simple 配置建索引；或者安装 zhparser 扩展。Postgres 自带的 ts_rank 不是严格的 BM25，但够用。</li>
<li><b>两路并行召回</b>：<code>Promise.all</code> 同时查向量和关键词，各取前 20 条。</li>
<li><b>RRF 融合</b>：每条结果在每一路的名次 r，得分 1 / (60 + r)，两路相加再排序。只看名次不看分数，所以不用处理"向量距离和 ts_rank 分数量纲不同"的问题。</li>
<li><b>重排</b>：把融合后的前 20 条和问题一起发给 Rerank 模型（如 bge-reranker 或厂商的 rerank 接口）打分，取前 5 条给大模型。没有 Rerank 接口时可以让大模型给每条打 0～10 分，但更慢更贵。</li>
<li><b>兜底</b>：重排设 2 秒超时，超时直接用 RRF 结果；任何一路检索失败，用另一路的结果继续。</li>
<li><b>出报告</b>：在 README 里放一张表：基线、+关键词、+RRF、+重排四列的命中率，以及平均耗时。</li>
</ol>
<pre>-- 应用侧分词后存进 content_seg，再建全文索引
ALTER TABLE chunks ADD COLUMN tsv tsvector
  GENERATED ALWAYS AS (to_tsvector('simple', content_seg)) STORED;
CREATE INDEX idx_chunks_tsv ON chunks USING GIN (tsv);

-- 关键词召回
SELECT id, ts_rank(tsv, plainto_tsquery('simple', $1)) AS score
FROM chunks WHERE tsv @@ plainto_tsquery('simple', $1)
ORDER BY score DESC LIMIT 20;

-- 向量召回（余弦距离）
SELECT id FROM chunks ORDER BY embedding &lt;=&gt; $1 LIMIT 20;</pre>
<p>下面的代码用写死的两路召回结果演示 RRF 和重排的逻辑，可以直接改成你的评测脚本。</p>`,
    code: {"file":"rrf.mjs","verified":true,"src":"// 混合检索：向量检索 + 关键词检索，用 RRF 融合，再重排。检索结果这里写死，模拟两路召回的输出\nconst DOCS = {\n  d1: '退款规则：订单签收 7 天内可申请退款',\n  d2: '错误码 E1024 表示支付渠道超时，需要重试',\n  d3: '售后政策总览：退换货、保修、发票',\n  d4: '错误码说明：E1000～E1999 属于支付类错误',\n  d5: '会员积分规则：每消费 1 元得 1 积分',\n}\n\n// 每个问题：标准答案 gold、向量召回 vec、关键词召回 bm25、重排用的关键词 terms\nconst CASES = [\n  { q: 'E1024 是什么错误', gold: 'd2', vec: ['d4', 'd2', 'd3'], bm25: ['d2', 'd3', 'd4'], terms: ['E1024', '错误'] },\n  { q: '买了东西不想要了怎么办', gold: 'd1', vec: ['d1', 'd3', 'd5'], bm25: [], terms: ['不想要'] },\n  { q: '积分怎么算', gold: 'd5', vec: ['d5', 'd1'], bm25: ['d5'], terms: ['积分'] },\n  { q: '签收后几天能退款', gold: 'd1', vec: ['d3', 'd1', 'd5'], bm25: ['d1', 'd5', 'd3'], terms: ['签收', '退款'] },\n  { q: 'E1000 到 E1999 是哪类错误', gold: 'd4', vec: ['d2', 'd3', 'd4'], bm25: ['d2', 'd4'], terms: ['E1000', 'E1999', '错误'] },\n]\n\n// RRF：每一路里排第 r 名（从 1 开始）的文档得 1 / (k + r)，各路相加。只看名次，不看原始分数\nfunction rrf(lists, k = 60) {\n  const score = new Map()\n  for (const list of lists) {\n    list.forEach((id, i) => score.set(id, (score.get(id) ?? 0) + 1 / (k + i + 1)))\n  }\n  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id)\n}\n\n// 模拟重排模型：真实项目里是 Rerank 模型给\"问题 + 文档\"打分，这里用关键词覆盖数代替\nfunction rerank(ids, terms, topN = 3) {\n  const scored = ids.slice(0, topN).map((id) => ({ id, s: terms.filter((t) => DOCS[id].includes(t)).length }))\n  return scored.sort((a, b) => b.s - a.s).map((x) => x.id) // sort 是稳定排序，同分保持 RRF 顺序\n}\n\nconst hits = { vec: 0, bm25: 0, rrf: 0, rerank: 0 }\nfor (const [i, c] of CASES.entries()) {\n  const fused = rrf([c.vec, c.bm25])\n  const top = { vec: c.vec[0], bm25: c.bm25[0] ?? '-', rrf: fused[0], rerank: rerank(fused, c.terms)[0] }\n  for (const k of Object.keys(hits)) if (top[k] === c.gold) hits[k]++\n  const mark = (k) => top[k] + (top[k] === c.gold ? '✓' : '✗')\n  console.log(`Q${i + 1} 向量 ${mark('vec')}  关键词 ${mark('bm25')}  RRF ${mark('rrf')}  重排 ${mark('rerank')}  | ${c.q}`)\n}\nconst pct = (n) => Math.round((n / CASES.length) * 100) + '%'\nconsole.log(`命中率@1：向量 ${pct(hits.vec)}，关键词 ${pct(hits.bm25)}，RRF ${pct(hits.rrf)}，RRF+重排 ${pct(hits.rerank)}`)","run":"node rrf.mjs","output":"Q1 向量 d4✗  关键词 d2✓  RRF d2✓  重排 d2✓  | E1024 是什么错误\nQ2 向量 d1✓  关键词 -✗  RRF d1✓  重排 d1✓  | 买了东西不想要了怎么办\nQ3 向量 d5✓  关键词 d5✓  RRF d5✓  重排 d5✓  | 积分怎么算\nQ4 向量 d3✗  关键词 d1✓  RRF d1✓  重排 d1✓  | 签收后几天能退款\nQ5 向量 d2✗  关键词 d2✗  RRF d2✗  重排 d4✓  | E1000 到 E1999 是哪类错误\n命中率@1：向量 40%，关键词 60%，RRF 80%，RRF+重排 100%"},
    quiz: [
      {"code":"文档 A 在向量检索排第 1、关键词检索排第 3；文档 B 只在关键词检索里排第 1。k=60 时谁的 RRF 分高？","opts":["A：1/61 + 1/63","B：1/61","一样高"],"ans":0,"explain":"A 两路都被召回，得分相加，高于只出现在一路的 B。这就是 RRF 偏向\"两路都认可\"的结果。"},
      {"code":"为什么 RRF 只用名次，不直接把向量相似度和 ts_rank 分数相加？","opts":["名次计算更快","两种分数量纲和分布不同，直接相加没有意义"],"ans":1,"explain":"余弦距离在 0～2，ts_rank 没有固定上限，直接相加会被其中一路主导。用名次可以避开归一化问题。"},
      {"code":"用户问\"错误码 E1024 是什么意思\"，纯向量检索效果差的主要原因？","opts":["向量维度太低","编号这类精确字符串在语义向量里区分度低，和 E1023 很接近"],"ans":1,"explain":"向量表示\"意思\"，E1024 和 E1023 只差一个字符、语义几乎一样，向量几乎重合，所以分不清。向量擅长语义相似，不擅长精确匹配，关键词检索正好补上这块。"},
    ],
    recall: [
      ["RRF 怎么算？","每一路里排第 r 名得 1/(k+r)，k 常取 60，各路相加后排序；只看名次，不用归一化分数。"],
      ["为什么要重排？","召回追求\"别漏\"，取的多但粗；重排模型同时看问题和文档，打分更准，把最相关的放到前面再给大模型。"],
      ["怎么证明检索优化有效？","建 20 个带标准答案的评测集，对比优化前后的命中率@1 / @5 和耗时。"],
    ],
    task: "① 建 <code>eval.json</code>（20 个问题 + 标准 chunk id），写评测脚本测出纯向量的命中率@1 / @5。② 给 chunks 表加全文索引，实现关键词召回。③ 实现 RRF 融合，接入一个 Rerank 接口或用大模型打分重排，加 2 秒超时兜底。④ 在 README 里放四种方案的命中率和耗时对比表。⑤ 到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我在给 RAG 知识库做混合检索优化（向量 + 关键词 + RRF + 重排）。请你扮演面试官做项目深挖：先让我介绍方案，然后追问为什么选 RRF、k 取多少、重排的延迟怎么控制、命中率是怎么测的。一次只问一个问题，我答完再点评，不要替我回答。",
  },

  56: {
    goal: "闭卷复盘第 8 周：配置、分层、过滤器拦截器、文件上传、接口文档，能连起来讲一个请求的完整旅程",
    why: "这一周的内容在面试里经常被串成一个问题：\"一个请求从浏览器到数据库，经过了哪些环节？\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>八股</td><td>面试里固定会问、有标准答案的基础题</td></tr><tr><td>检索练习</td><td>先闭卷回忆再对答案，比重读笔记记得牢</td></tr></table>
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷画出"一个带 token 的跨域 POST 请求"在 Spring Boot 里的完整路径：预检 → Filter → 拦截器 → Controller → Service → Mapper → 全局异常 → 统一返回。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 50～54 天，补上白纸上漏掉的环节，错题写清楚错在哪。</li>
<li><b>30 分钟</b>：到"面试"页选 <b>Java 后端八股</b>做一轮模拟面试，重点练过滤器与拦截器、配置优先级、文件上传安全；有余力再选<b>项目深挖</b>讲一遍 M8 的混合检索。</li>
<li><b>5 分钟</b>：错题进错题本，写周复盘。</li>
</ol>
<p><b>本周知识地图</b>：</p>
<table>
<tr><th>天</th><th>主题</th><th>一句话</th></tr>
<tr><td>50</td><td>配置与 Profile</td><td>命令行 > 环境变量 > profile 文件 > 默认文件，密码只写占位符</td></tr>
<tr><td>51</td><td>三层架构</td><td>Controller 接参、Service 写业务、Mapper 写 SQL；DTO 进、VO 出</td></tr>
<tr><td>52</td><td>过滤器 / 拦截器 / CORS</td><td>Filter 在 DispatcherServlet 前，拦截器在 Controller 前；预检 OPTIONS 要放行</td></tr>
<tr><td>53</td><td>文件上传下载</td><td>白名单 + 文件头 + 重命名，流式处理，Range 返回 206</td></tr>
<tr><td>54</td><td>接口文档</td><td>反射读注解生成 OpenAPI JSON，生产关闭，前端生成 TS 类型</td></tr>
<tr><td>55</td><td>项目 M8</td><td>向量 + 关键词两路召回，RRF 融合，重排，用评测集证明效果</td></tr>
</table>`,
    quiz: [
      {"code":"application.yml 里 log.level=INFO，application-dev.yml 里 log.level=DEBUG，激活 dev，且没有其他配置源。最终值？","opts":["INFO","DEBUG","启动报错，配置冲突"],"ans":1,"explain":"profile 文件覆盖默认文件的同名配置，不会冲突。"},
      {"code":"\"下单时校验库存是否充足\"应该写在？","opts":["Controller","Service","Mapper","拦截器"],"ans":1,"explain":"业务规则放 Service；拦截器只做登录、权限这类通用检查。"},
      {"code":"前端报 CORS error，后端日志显示 OPTIONS /api/orders 返回 401。最可能的原因？","opts":["后端没启动","登录拦截器把预检请求当成未登录拦了","前端端口写错"],"ans":1,"explain":"预检请求不带 token，被拦截器拦下，浏览器就报跨域错误。放行 OPTIONS 或把 CORS 放在 Filter 里处理。"},
      {"code":"上传接口只检查了扩展名是 .png，攻击者能怎么绕过？","opts":["没法绕过","把 exe 改名为 .png 上传","只能用 Range 绕过"],"ans":1,"explain":"扩展名可以随便改，还要检查文件头（PNG 是 89 50 4E 47），并且重命名、不给执行权限。"},
      {"code":"自定义注解要在运行时被反射读到，必须加？","opts":["@Target(ElementType.METHOD)","@Retention(RetentionPolicy.RUNTIME)","@Documented"],"ans":1,"explain":"Retention 决定注解保留到什么阶段，只有 RUNTIME 能在运行时读到。"},
      {"code":"多个拦截器 A、B、C 依次注册，B 的 preHandle 返回 false，哪些 afterCompletion 会执行？","opts":["A、B、C","只有 A","都不执行"],"ans":1,"explain":"只有 preHandle 返回 true 的拦截器才会执行 afterCompletion。A 通过了，B 拦截了，C 没执行到。"},
    ],
    recall: [
      ["一个跨域 POST 请求在 Spring Boot 里经过哪些环节？","浏览器先发 OPTIONS 预检 → Filter（CORS）→ DispatcherServlet → 拦截器 preHandle → Controller → Service → Mapper，异常由全局异常处理转成统一返回。"],
      ["本周最容易混的 3 个点？","过滤器和拦截器的位置、配置优先级顺序、DTO 和 VO 的区别。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week08-review.md</code> 写周复盘：① 画出一个请求从浏览器到数据库的完整链路图（文字或 Mermaid 都行）；② 周测错题和原因；③ M8 混合检索的优化前后数据；④ 下周 MySQL 的学习目标。push 到 GitHub。",
    ai: "请你扮演阿里 Java 后端一面面试官，围绕 Spring Boot 进阶出题：配置优先级、三层架构与 DTO/VO、过滤器与拦截器的区别和执行顺序、CORS 预检、文件上传安全、Swagger 原理。规则：1) 一次只问一个问题；2) 我回答后先打分（1～5 分）并指出遗漏，再根据我的回答追问一层；3) 共问 6 个问题，最后总结我的薄弱点和需要复习的内容；4) 全程不要主动给出标准答案，除非我说\"看答案\"。",
  },

  57: {
    goal: "能写出符合规范的建库建表语句，为每个字段选对类型，知道 utf8mb4、DECIMAL、DATETIME 的坑",
    why: "表结构一旦上线很难改，类型选错（金额用 DOUBLE、昵称存不了 emoji）是真实线上问题；建表规范是面试和代码评审的基本功",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>InnoDB</td><td>MySQL 默认存储引擎，支持事务和行锁</td></tr><tr><td>COLLATE utf8mb4_0900_ai_ci</td><td>排序比较规则：ai 不区分重音，ci 不区分大小写</td></tr><tr><td>AUTO_INCREMENT</td><td>插入时自动 +1 的主键</td></tr><tr><td>UNIQUE KEY</td><td>唯一约束，这一列不能出现重复值</td></tr><tr><td>雪花 ID</td><td>见第 45 天：时间戳 + 机器号 + 序号拼成的 64 位 ID</td></tr><tr><td>codePoint</td><td>Unicode 码点，一个字符的编号，emoji 超出 3 字节范围</td></tr></table>
<p>先说结论：<b>字符集一律 utf8mb4，金额用 DECIMAL，主键用 BIGINT，每个字段 NOT NULL 加默认值和注释</b>。前端类比：建表就是给后端数据写 TS 类型，只是类型更细，还管着存储空间。</p>
<table>
<tr><th>场景</th><th>类型</th><th>说明</th></tr>
<tr><td>主键 / ID</td><td>BIGINT UNSIGNED</td><td>8 字节。INT 最大约 21 亿，订单表几年就用完</td></tr>
<tr><td>状态、年龄</td><td>TINYINT</td><td>1 字节，-128～127，加 UNSIGNED 是 0～255</td></tr>
<tr><td>金额</td><td>DECIMAL(10,2)</td><td>精确小数，总 10 位、小数 2 位。DOUBLE 有精度误差</td></tr>
<tr><td>手机号</td><td>CHAR(11)</td><td>定长；数字开头的 0 不会丢，不要用 INT 存</td></tr>
<tr><td>昵称、标题</td><td>VARCHAR(n)</td><td>变长，<b>n 是字符数</b>不是字节数</td></tr>
<tr><td>文章正文</td><td>TEXT</td><td>大文本，不参与常用查询，尽量拆到单独的表</td></tr>
<tr><td>时间</td><td>DATETIME</td><td>范围到 9999 年，不随时区变。TIMESTAMP 只到 2038 年，会按会话时区转换</td></tr>
</table>
<ul>
<li><b>utf8 不是真的 UTF-8</b>：MySQL 的 utf8 是 utf8mb3 的别名，每个字符最多 3 字节，emoji 要 4 字节，插入会报 Incorrect string value。MySQL 8 默认已经是 utf8mb4。</li>
<li><b>INT(11) 的 11 只是显示宽度</b>，不影响能存多大，8.0.17 起已废弃。</li>
<li><b>严格模式</b>（sql_mode 包含 STRICT_TRANS_TABLES，8.0 默认开启）：超长、越界直接报错。关掉后会静默截断，只给一个警告，更危险。注意 <b>DECIMAL 小数位多了不算越界</b>：19.995 存进 DECIMAL(10,2) 会四舍五入成 20.00，严格模式下也不报错，只产生一条 Note 级提示（SHOW WARNINGS 能看到）；整数部分超出范围才报错。</li>
<li><b>为什么 NOT NULL</b>：NULL 让比较和统计变复杂（下一课会看到 NULL 的坑），也会让索引和统计多一些特殊处理。</li>
</ul>
<pre>CREATE DATABASE IF NOT EXISTS fs365
  DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE fs365;

CREATE TABLE user (
  id          BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT COMMENT '主键',
  nickname    VARCHAR(32)      NOT NULL DEFAULT '' COMMENT '昵称',
  phone       CHAR(11)         NOT NULL COMMENT '手机号',
  age         TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '年龄',
  balance     DECIMAL(10,2)    NOT NULL DEFAULT 0.00 COMMENT '余额（元）',
  is_deleted  TINYINT          NOT NULL DEFAULT 0 COMMENT '逻辑删除 0 否 1 是',
  create_time DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  update_time DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_phone (phone)
) ENGINE=InnoDB COMMENT='用户表';

ALTER TABLE user ADD COLUMN avatar VARCHAR(255) NOT NULL DEFAULT '' COMMENT '头像' AFTER nickname;
SHOW CREATE TABLE user;</pre>
<p>今天的代码用 Java 模拟了严格模式下 MySQL 对每一列的检查，报错信息和 MySQL 的错误码一致，可以对照着记。</p>
<p><b>面试这样答：</b>建表时我会统一用 InnoDB 和 utf8mb4，因为 MySQL 的 utf8 只支持 3 字节，存不了 emoji。主键用 BIGINT 自增或雪花 ID，金额用 DECIMAL 避免精度问题，手机号用 CHAR 不用 INT，时间用 DATETIME 避免 2038 问题。字段尽量 NOT NULL 加默认值和注释，表里必备 create_time、update_time，删除用 is_deleted 逻辑删除。数据库开启严格模式，超长或越界直接报错，不让数据被静默截断。</p>`,
    code: {"file":"ColumnTypes.java","verified":true,"src":"import java.math.BigDecimal;\nimport java.math.RoundingMode;\nimport java.nio.charset.StandardCharsets;\nimport java.util.*;\n\npublic class ColumnTypes {\n    // 模拟 MySQL 严格模式（STRICT_TRANS_TABLES）下，INSERT 时对每一列的检查\n    record Column(String name, String type, int len, int scale, String charset) {}\n\n    static String check(Column c, Object v) {\n        switch (c.type()) {\n            case \"TINYINT_UNSIGNED\", \"INT\" -> {\n                long n = ((Number) v).longValue();\n                long min = c.type().equals(\"INT\") ? Integer.MIN_VALUE : 0;\n                long max = c.type().equals(\"INT\") ? Integer.MAX_VALUE : 255;\n                if (n < min || n > max) return \"ERROR 1264 Out of range value for column '\" + c.name() + \"'\";\n                return \"OK \" + n;\n            }\n            case \"VARCHAR\" -> {\n                String s = (String) v;\n                int chars = s.codePointCount(0, s.length()); // VARCHAR(n) 的 n 是字符数，不是字节数\n                if (chars > c.len()) return \"ERROR 1406 Data too long for column '\" + c.name() + \"'\";\n                // utf8（utf8mb3）每个字符最多 3 字节，存不下 4 字节的 emoji\n                boolean has4Byte = s.codePoints().anyMatch(cp -> cp > 0xFFFF);\n                if (c.charset().equals(\"utf8\") && has4Byte) return \"ERROR 1366 Incorrect string value for column '\" + c.name() + \"'\";\n                return \"OK \" + chars + \" 个字符 / \" + s.getBytes(StandardCharsets.UTF_8).length + \" 字节\";\n            }\n            case \"DECIMAL\" -> {\n                // DECIMAL(10,2)：总共 10 位，小数 2 位，多出的小数四舍五入，精确存储\n                BigDecimal d = new BigDecimal(v.toString()).setScale(c.scale(), RoundingMode.HALF_UP);\n                if (d.precision() - d.scale() > c.len() - c.scale()) return \"ERROR 1264 Out of range value for column '\" + c.name() + \"'\";\n                return \"OK \" + d.toPlainString();\n            }\n            default -> { return \"未知类型\"; }\n        }\n    }\n\n    public static void main(String[] args) {\n        Column age = new Column(\"age\", \"TINYINT_UNSIGNED\", 0, 0, \"\");\n        Column nick = new Column(\"nickname\", \"VARCHAR\", 4, 0, \"utf8mb4\");\n        Column oldNick = new Column(\"nickname\", \"VARCHAR\", 4, 0, \"utf8\");\n        Column price = new Column(\"price\", \"DECIMAL\", 10, 2, \"\");\n        Column views = new Column(\"views\", \"INT\", 0, 0, \"\");\n\n        System.out.println(\"age 18          → \" + check(age, 18));\n        System.out.println(\"age 300         → \" + check(age, 300));\n        System.out.println(\"age -1          → \" + check(age, -1));\n        System.out.println(\"nickname 张小明  → \" + check(nick, \"张小明\"));\n        System.out.println(\"nickname 小熊😀  → \" + check(nick, \"小熊😀\"));\n        System.out.println(\"utf8 表存 😀     → \" + check(oldNick, \"小熊😀\"));\n        System.out.println(\"nickname 太长了啊啊 → \" + check(nick, \"太长了啊啊\"));\n        System.out.println(\"price 19.995    → \" + check(price, 19.995));\n        System.out.println(\"price 123456789 → \" + check(price, 123456789));\n        System.out.println(\"views 30 亿     → \" + check(views, 3_000_000_000L));\n        System.out.println(\"对比 DOUBLE     → \" + (0.1 + 0.2));\n    }\n}","run":"java ColumnTypes.java","output":"age 18          → OK 18\nage 300         → ERROR 1264 Out of range value for column 'age'\nage -1          → ERROR 1264 Out of range value for column 'age'\nnickname 张小明  → OK 3 个字符 / 9 字节\nnickname 小熊😀  → OK 3 个字符 / 10 字节\nutf8 表存 😀     → ERROR 1366 Incorrect string value for column 'nickname'\nnickname 太长了啊啊 → ERROR 1406 Data too long for column 'nickname'\nprice 19.995    → OK 20.00\nprice 123456789 → ERROR 1264 Out of range value for column 'price'\nviews 30 亿     → ERROR 1264 Out of range value for column 'views'\n对比 DOUBLE     → 0.30000000000000004"},
    quiz: [
      {"code":"CREATE TABLE t (name VARCHAR(4)) CHARSET utf8mb4;\nINSERT INTO t VALUES ('张小明');\n严格模式下结果？","opts":["报错，3 个汉字是 9 字节，超过 4","成功，VARCHAR(4) 是 4 个字符"],"ans":1,"explain":"VARCHAR(n) 的 n 是字符数。3 个汉字是 3 个字符。"},
      {"code":"表的字符集是 utf8，插入昵称\"小熊😀\"","opts":["成功","Incorrect string value 报错","自动转成 utf8mb4"],"ans":1,"explain":"utf8 是 utf8mb3，最多 3 字节一个字符，emoji 需要 4 字节。"},
      {"code":"price DECIMAL(10,2) 插入 19.995，存进去的是？","opts":["19.99","20.00","19.995"],"ans":1,"explain":"小数位超出时四舍五入到 2 位，19.995 进位成 20.00。严格模式也不报错，只有一条 Note 提示；整数部分超出才报错。"},
    ],
    recall: [
      ["金额用什么类型？为什么？","DECIMAL(M,D)，精确存储；FLOAT / DOUBLE 是二进制浮点，有精度误差。也可以用 BIGINT 存分。"],
      ["utf8 和 utf8mb4 的区别？","MySQL 的 utf8 是 utf8mb3，最多 3 字节，存不了 emoji；utf8mb4 才是完整的 UTF-8。"],
      ["DATETIME 和 TIMESTAMP 怎么选？","DATETIME 范围到 9999 年、不随时区变；TIMESTAMP 4 字节只到 2038 年，按会话时区转换。一般用 DATETIME。"],
    ],
    task: "给 AI 知识库项目设计两张表：<code>document</code>（文档：标题、来源 URL、文件大小、状态、上传人）和 <code>chunk</code>（切片：所属文档 id、序号、内容、token 数）。写出完整的 CREATE TABLE 语句，每个字段说明为什么选这个类型。有 MySQL 的话执行一次 <code>SHOW CREATE TABLE</code> 确认。",
    ai: "我设计了两张 MySQL 表（粘贴在下面）。请按阿里巴巴 Java 开发手册的建表规约逐个字段检查：类型是否合适、是否该 NOT NULL、缺不缺必备字段、命名是否规范。只指出问题和原因，不要直接给我改好的 SQL：\n（粘贴 CREATE TABLE）",
  },

  58: {
    goal: "熟练写增删改查和各种 WHERE 条件，掌握 NULL 的三值逻辑和 AND / OR 优先级",
    why: "条件写错不会报错，只会悄悄查错数据；\"忘写 WHERE 的 UPDATE\"是最经典的生产事故",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>索引</td><td>帮数据库快速定位行的目录，第 61 天详讲</td></tr><tr><td>事务 / COMMIT</td><td>一组 SQL 要么全成功要么全撤销，COMMIT 是确认提交，第 68 天详讲</td></tr><tr><td>ON DUPLICATE KEY UPDATE</td><td>插入撞上唯一键时改为更新那一行</td></tr><tr><td>MyBatis</td><td>Java 里写 SQL 的框架，第 65 天学</td></tr></table>
<p>先说结论：<b>和 NULL 比较的结果永远是"未知"，WHERE 只保留结果为真的行；UPDATE / DELETE 先写 WHERE 再写 SET</b>。前端类比：WHERE 就是 <code>array.filter</code> 的回调函数。</p>
<pre>-- 增：一次插入多行比循环插入快得多
INSERT INTO user (nickname, phone, age) VALUES ('熊大', '13800000001', 28), ('熊二', '13800000002', 35);

-- 插入或更新：唯一键冲突时改为更新
INSERT INTO user (phone, nickname) VALUES ('13800000001', '熊大大')
  ON DUPLICATE KEY UPDATE nickname = VALUES(nickname);

-- 查：只查需要的列，不要 SELECT *
SELECT id, nickname FROM user WHERE age BETWEEN 19 AND 35 AND is_deleted = 0;
SELECT id FROM user WHERE city IN ('北京', '深圳');
SELECT id FROM user WHERE nickname LIKE '熊%';     -- 前缀匹配，能用索引
SELECT id FROM user WHERE nickname LIKE '%熊';     -- 前面有 %，用不了索引
SELECT id FROM user WHERE age IS NULL;             -- 判断 NULL 必须用 IS NULL

-- 改：先确认 WHERE 能查出几行，再执行
UPDATE user SET city = '杭州' WHERE id = 3;

-- 删：业务数据一般逻辑删除
UPDATE user SET is_deleted = 1 WHERE id = 3;</pre>
<p><b>三个必须记住的规则</b>：</p>
<table>
<tr><th>写法</th><th>结果</th><th>原因</th></tr>
<tr><td>age = NULL</td><td>一行都查不到</td><td>和 NULL 比较结果是 UNKNOWN，不是 TRUE</td></tr>
<tr><td>age != 28</td><td>age 为 NULL 的行也查不到</td><td>NULL != 28 也是 UNKNOWN</td></tr>
<tr><td>a OR b AND c</td><td>等于 a OR (b AND c)</td><td>AND 优先级比 OR 高，混用一定加括号</td></tr>
</table>
<ul>
<li><b>安全更新模式</b>：<code>SET sql_safe_updates = 1</code> 后，没有带索引列条件的 UPDATE / DELETE 会被拒绝。很多公司的数据库平台默认开启。</li>
<li><b>改数据前先 SELECT</b>：把 UPDATE 的 WHERE 拿去 SELECT COUNT(*)，行数对了再执行；重要操作放在事务里，确认后再 COMMIT。</li>
<li><b>防 SQL 注入</b>：永远用参数化查询。MyBatis 里 <code>#&#123;&#125;</code> 是预编译参数，安全；<code>$&#123;&#125;</code> 是字符串拼接，只能用于表名、排序字段这类无法参数化的地方，而且要做白名单校验。</li>
</ul>
<p>今天的代码用 List 模拟表，把每种 WHERE 写法翻译成 Java 条件，重点看 NULL 那几行的输出。</p>
<p><b>面试这样答：</b>写条件查询时我注意三点：一是 NULL 的三值逻辑，和 NULL 用等号比较结果是未知，必须用 IS NULL，而且不等于条件会漏掉 NULL 行；二是 AND 优先级高于 OR，混用时一定加括号；三是 LIKE 以百分号开头用不了索引。改数据时先用同样的 WHERE 查一遍行数，开启 sql_safe_updates 防止忘写 WHERE，业务数据用逻辑删除。所有参数都用预编译，MyBatis 用 #&#123;&#125; 防注入。</p>`,
    code: {"file":"SqlWhere.java","verified":true,"src":"import java.util.*;\nimport java.util.function.Predicate;\n\npublic class SqlWhere {\n    // 用 List 模拟一张 user 表；age 可以是 NULL，所以用 Integer\n    record User(int id, String name, Integer age, String city, boolean deleted) {}\n\n    static List<User> table = new ArrayList<>(List.of(\n            new User(1, \"熊大\", 28, \"北京\", false),\n            new User(2, \"熊二\", 35, \"上海\", false),\n            new User(3, \"小熊\", null, \"上海\", false),\n            new User(4, \"熊猫\", 42, \"深圳\", false),\n            new User(5, \"白熊\", 19, \"北京\", true)));\n\n    // SELECT id FROM user WHERE ...\n    static List<Integer> select(Predicate<User> where) {\n        return table.stream().filter(where).map(User::id).toList();\n    }\n\n    // SQL 的 LIKE 转成正则：% 任意多个字符，_ 一个字符\n    static boolean like(String v, String pattern) {\n        return v.matches(pattern.replace(\"%\", \".*\").replace(\"_\", \".\"));\n    }\n\n    // SQL 的三值逻辑：和 NULL 比较结果是 UNKNOWN，WHERE 只保留 TRUE 的行\n    static Boolean eq(Integer a, Integer b) {\n        if (a == null || b == null) return null; // UNKNOWN\n        return a.equals(b);\n    }\n\n    // UPDATE user SET city = ? WHERE ...，返回受影响行数\n    static int update(Predicate<User> where, String city) {\n        int affected = 0;\n        for (int i = 0; i < table.size(); i++) {\n            User u = table.get(i);\n            if (where.test(u)) {\n                table.set(i, new User(u.id(), u.name(), u.age(), city, u.deleted()));\n                affected++;\n            }\n        }\n        return affected;\n    }\n\n    public static void main(String[] args) {\n        Predicate<User> alive = u -> !u.deleted(); // 逻辑删除：deleted = 0 才算存在\n        System.out.println(\"age > 30                   → \" + select(u -> u.age() != null && u.age() > 30));\n        System.out.println(\"age BETWEEN 19 AND 35      → \" + select(u -> u.age() != null && u.age() >= 19 && u.age() <= 35));\n        System.out.println(\"city IN ('北京','深圳')     → \" + select(u -> List.of(\"北京\", \"深圳\").contains(u.city())));\n        System.out.println(\"name LIKE '熊%'            → \" + select(u -> like(u.name(), \"熊%\")));\n        System.out.println(\"name LIKE '%熊'            → \" + select(u -> like(u.name(), \"%熊\")));\n        System.out.println(\"age = NULL                 → \" + select(u -> Boolean.TRUE.equals(eq(u.age(), null))));\n        System.out.println(\"age IS NULL                → \" + select(u -> u.age() == null));\n        System.out.println(\"age != 28（NULL 行会丢）   → \" + select(u -> Boolean.FALSE.equals(eq(u.age(), 28))));\n\n        // AND 优先级高于 OR：不加括号等于 city='北京' OR (city='上海' AND age>30)\n        Predicate<User> sh30 = u -> u.city().equals(\"上海\") && u.age() != null && u.age() > 30;\n        System.out.println(\"北京 OR 上海 AND age>30     → \" + select(u -> u.city().equals(\"北京\") || sh30.test(u)));\n        System.out.println(\"(北京 OR 上海) AND age>30   → \" + select(u -> (u.city().equals(\"北京\") || u.city().equals(\"上海\")) && u.age() != null && u.age() > 30));\n        System.out.println(\"北京 AND deleted = 0       → \" + select(alive.and(u -> u.city().equals(\"北京\"))));\n\n        System.out.println(\"UPDATE ... WHERE id = 3    → 影响 \" + update(u -> u.id() == 3, \"杭州\") + \" 行\");\n        System.out.println(\"UPDATE 忘写 WHERE          → 影响 \" + update(u -> true, \"广州\") + \" 行\");\n    }\n}","run":"java SqlWhere.java","output":"age > 30                   → [2, 4]\nage BETWEEN 19 AND 35      → [1, 2, 5]\ncity IN ('北京','深圳')     → [1, 4, 5]\nname LIKE '熊%'            → [1, 2, 4]\nname LIKE '%熊'            → [3, 5]\nage = NULL                 → []\nage IS NULL                → [3]\nage != 28（NULL 行会丢）   → [2, 4, 5]\n北京 OR 上海 AND age>30     → [1, 2, 5]\n(北京 OR 上海) AND age>30   → [2]\n北京 AND deleted = 0       → [1]\nUPDATE ... WHERE id = 3    → 影响 1 行\nUPDATE 忘写 WHERE          → 影响 5 行"},
    quiz: [
      {"code":"user 表有 5 行，其中 1 行 age 为 NULL，其他 age 都不是 28。\nSELECT COUNT(*) FROM user WHERE age != 28;","opts":["5","4","0"],"ans":1,"explain":"NULL != 28 的结果是 UNKNOWN，那一行被过滤掉。"},
      {"code":"WHERE city = '北京' OR city = '上海' AND age > 30\n等价于？","opts":["(city = '北京' OR city = '上海') AND age > 30","city = '北京' OR (city = '上海' AND age > 30)"],"ans":1,"explain":"AND 优先级高于 OR，北京的人不管多大都会被查出来。"},
      {"code":"MyBatis 里 ORDER BY 字段由前端传入，用 ${sort} 拼接，最需要做的是？","opts":["什么都不用做","对 sort 做白名单校验，只允许固定的几个列名","改成 #{sort} 就行"],"ans":1,"explain":"${} 是字符串拼接，有注入风险；ORDER BY 的列名不能用 #{} 预编译（会变成字符串常量），只能白名单。"},
    ],
    recall: [
      ["为什么 WHERE age = NULL 查不到数据？","SQL 是三值逻辑，和 NULL 比较结果是 UNKNOWN，WHERE 只保留 TRUE 的行，要用 IS NULL。"],
      ["怎么防止误操作 UPDATE 全表？","先用同样的 WHERE 做 SELECT COUNT(*)；开启 sql_safe_updates；在事务里执行，确认后再提交。"],
      ["MyBatis 的 #{} 和 ${} 区别？","#{} 预编译成 ? 参数，防注入；${} 直接拼接字符串，只用于表名、排序列，且要白名单校验。"],
    ],
    task: "在示例基础上实现 <code>delete(Predicate&lt;User&gt; where)</code> 做逻辑删除（把 deleted 改成 true），并让所有 <code>select</code> 默认只查 deleted 为 false 的行。再写一个 <code>safeUpdate</code>：如果条件匹配的行数超过表的一半，拒绝执行并打印\"疑似全表更新，已拦截\"。",
    ai: "请出 5 道 SQL 条件查询的\"猜结果\"题，重点考 NULL 的三值逻辑、AND / OR 优先级、LIKE 和 IN。每次给我一张小表和一条 SQL，让我说出结果行，我答完你再揭晓并解释，不要提前给答案。",
  },

  59: {
    goal: "会写聚合、分组、HAVING、排序、分页，能说出 SQL 的执行顺序，知道深分页为什么慢、怎么优化",
    why: "报表、排行榜、后台列表全靠这些语句；\"WHERE 和 HAVING 的区别\"\"深分页怎么优化\"是数据库面试高频题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>回表</td><td>二级索引只存主键，拿主键回主键索引取整行，第 61 天详讲</td></tr><tr><td>延迟关联</td><td>先在索引上查出 id，再 JOIN 回原表取整行</td></tr></table>
<p>先说结论：<b>SQL 不是按书写顺序执行的</b>，执行顺序决定了哪里能用别名、哪里能用聚合函数。前端类比：一条链式调用 <code>filter → groupBy → filter → map → sort → slice</code>。</p>
<pre>SELECT user_id, COUNT(*) AS cnt, SUM(amount) AS total    -- ⑤ 选列、算聚合
FROM orders                                               -- ① 取表
WHERE status = 'PAID'                                     -- ② 过滤行
GROUP BY user_id                                          -- ③ 分组
HAVING SUM(amount) &gt;= 100                                 -- ④ 过滤组（标准写法不用别名）
ORDER BY total DESC, user_id                              -- ⑥ 排序
LIMIT 0, 10;                                              -- ⑦ 分页</pre>
<table>
<tr><th>对比</th><th>WHERE</th><th>HAVING</th></tr>
<tr><td>过滤对象</td><td>分组前的每一行</td><td>分组后的每一组</td></tr>
<tr><td>能用聚合函数吗</td><td>不能</td><td>能</td></tr>
<tr><td>性能</td><td>先过滤，后面处理的行少</td><td>能放 WHERE 的条件不要放 HAVING</td></tr>
</table>
<p><b>别名能在哪用</b>：按标准执行顺序，SELECT 在第 ⑤ 步才起别名，所以 WHERE、GROUP BY、HAVING 执行时还没有 <code>total</code>，标准 SQL 里 HAVING 要写 <code>SUM(amount)</code>；聚合值在分组时就能算出，不依赖 SELECT。ORDER BY 在 SELECT 之后，所以能用别名。<b>MySQL 的扩展</b>：MySQL 额外允许 HAVING 引用 SELECT 的别名（写 <code>HAVING total &gt;= 100</code> 能跑），这是它提前解析了别名，不代表 HAVING 在 SELECT 后执行；WHERE 里用别名在 MySQL 里照样报错。为了可移植，统一写 <code>HAVING SUM(amount)</code>。</p>
<ul>
<li><b>COUNT 的区别</b>：<code>COUNT(*)</code> 和 <code>COUNT(1)</code> 都数行数，InnoDB 处理方式相同；<code>COUNT(列)</code> 不数 NULL；<code>COUNT(DISTINCT 列)</code> 去重。</li>
<li><b>ONLY_FULL_GROUP_BY</b>（8.0 默认开）：SELECT 里不在 GROUP BY 中的列必须用聚合函数包起来，否则报错。</li>
<li><b>排序要唯一</b>：只按 total 排序时，total 相同的行顺序不确定，翻页时会出现重复或漏掉。加上 id 作为第二排序字段。</li>
<li><b>分页公式</b>：<code>LIMIT (页码 - 1) * 每页条数, 每页条数</code>。</li>
</ul>
<p><b>深分页为什么慢</b>：<code>LIMIT 1000000, 10</code> 要先找出 1000010 行，再扔掉前 100 万行。两种优化：</p>
<pre>-- 方案 1：游标分页（推荐，适合"加载更多"）。记住上一页最后一个 id
SELECT id, title FROM article WHERE id &gt; 1000000 ORDER BY id LIMIT 10;

-- 方案 2：延迟关联。先在索引上只查 id，再回表取完整数据
SELECT a.* FROM article a
JOIN (SELECT id FROM article ORDER BY id LIMIT 1000000, 10) t ON a.id = t.id;</pre>
<p>游标分页不能直接跳到第 N 页，但前端的无限滚动正好不需要跳页。很多产品的列表只给前 100 页，也是同样的考虑。</p>
<p><b>面试这样答：</b>SQL 的逻辑执行顺序是 FROM、WHERE、GROUP BY、HAVING、SELECT、ORDER BY、LIMIT，所以 WHERE 不能用 SELECT 别名，ORDER BY 可以；MySQL 额外允许 HAVING 用别名，但标准写法是 HAVING 里直接写聚合函数。WHERE 在分组前过滤行，不能用聚合函数；HAVING 在分组后过滤组，能放 WHERE 的条件尽量放 WHERE。COUNT(*) 和 COUNT(1) 一样，COUNT(列) 不统计 NULL。排序字段要保证唯一，否则分页会重复。深分页慢是因为 LIMIT 要扫描 offset 加 size 行再丢弃，我会用游标分页，按上一页最后一个 id 往后查；必须跳页时用延迟关联，先在索引上查出 id 再回表。</p>`,
    code: {"file":"GroupBy.java","verified":true,"src":"import java.util.*;\nimport java.util.stream.*;\n\npublic class GroupBy {\n    // orders 表：coupon 可以是 NULL（没用优惠券）\n    record Order(int id, String user, String status, int amount, String coupon) {}\n\n    static final List<Order> ORDERS = List.of(\n            new Order(1, \"bear\", \"PAID\", 120, \"C10\"),\n            new Order(2, \"bear\", \"PAID\", 80, null),\n            new Order(3, \"panda\", \"PAID\", 300, null),\n            new Order(4, \"panda\", \"CANCEL\", 999, \"C20\"),\n            new Order(5, \"koala\", \"PAID\", 60, \"C10\"),\n            new Order(6, \"koala\", \"PAID\", 30, null),\n            new Order(7, \"tiger\", \"PAID\", 150, null));\n\n    record Row(String user, long cnt, int total) {}\n\n    // 聚合函数 SUM(amount)：分组时就能对每组算出来\n    static int sum(List<Order> group) { return group.stream().mapToInt(Order::amount).sum(); }\n\n    public static void main(String[] args) {\n        // COUNT(*) 数行数；COUNT(coupon) 只数非 NULL；COUNT(DISTINCT coupon) 去重\n        System.out.println(\"COUNT(*)=\" + ORDERS.size()\n                + \" COUNT(coupon)=\" + ORDERS.stream().filter(o -> o.coupon() != null).count()\n                + \" COUNT(DISTINCT coupon)=\" + ORDERS.stream().map(Order::coupon).filter(Objects::nonNull).distinct().count());\n\n        // SELECT user, COUNT(*) cnt, SUM(amount) total FROM orders\n        // WHERE status = 'PAID' GROUP BY user HAVING SUM(amount) >= 100\n        // ORDER BY total DESC LIMIT 2\n        // 按标准执行顺序一步步模拟：FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT\n        Stream<Order> from = ORDERS.stream();                                          // ① FROM 取表\n        Stream<Order> where = from.filter(o -> o.status().equals(\"PAID\"));           // ② WHERE 先过滤行\n        Map<String, List<Order>> groups = where.collect(Collectors.groupingBy(Order::user, TreeMap::new, Collectors.toList()));\n        System.out.println(\"GROUP BY 后分成 \" + groups.size() + \" 组：\" + groups.keySet()); // ③ 分组\n        List<Row> rows = groups.entrySet().stream()\n                .filter(e -> sum(e.getValue()) >= 100)                                // ④ HAVING：按组过滤，此时还没有别名 total\n                .map(e -> new Row(e.getKey(), e.getValue().size(), sum(e.getValue()))) // ⑤ SELECT：组装输出列，起别名 cnt、total\n                .sorted(Comparator.comparingInt(Row::total).reversed())               // ⑥ ORDER BY：在 SELECT 之后，能用别名\n                .limit(2)                                                             // ⑦ LIMIT\n                .toList();\n        rows.forEach(r -> System.out.println(\"  \" + r.user() + \" cnt=\" + r.cnt() + \" total=\" + r.total()));\n\n        // 分页：LIMIT offset, size，offset = (页码 - 1) × 每页条数\n        List<Integer> ids = IntStream.rangeClosed(1, 23).boxed().toList();\n        for (int page : new int[]{1, 3, 4}) {\n            int size = 10, offset = (page - 1) * size;\n            List<Integer> data = ids.stream().skip(offset).limit(size).toList();\n            System.out.println(\"第 \" + page + \" 页 LIMIT \" + offset + \", \" + size + \" → \" + data);\n        }\n\n        // 深分页的代价：MySQL 要先读出 offset + size 行，再丢掉前 offset 行\n        for (int offset : new int[]{0, 10_000, 1_000_000}) {\n            System.out.println(\"LIMIT \" + offset + \", 10 需要扫描 \" + (offset + 10) + \" 行\");\n        }\n        // 游标分页：记住上一页最后一个 id，下一页 WHERE id > lastId LIMIT 10，只扫 10 行\n        int lastId = 20;\n        System.out.println(\"WHERE id > \" + lastId + \" LIMIT 10 → \" + ids.stream().filter(i -> i > lastId).limit(10).toList());\n    }\n}","run":"java GroupBy.java","output":"COUNT(*)=7 COUNT(coupon)=3 COUNT(DISTINCT coupon)=2\nGROUP BY 后分成 4 组：[bear, koala, panda, tiger]\n  panda cnt=1 total=300\n  bear cnt=2 total=200\n第 1 页 LIMIT 0, 10 → [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]\n第 3 页 LIMIT 20, 10 → [21, 22, 23]\n第 4 页 LIMIT 30, 10 → []\nLIMIT 0, 10 需要扫描 10 行\nLIMIT 10000, 10 需要扫描 10010 行\nLIMIT 1000000, 10 需要扫描 1000010 行\nWHERE id > 20 LIMIT 10 → [21, 22, 23]"},
    quiz: [
      {"code":"SELECT user_id, SUM(amount) AS total FROM orders\nWHERE total > 100 GROUP BY user_id;","opts":["正常执行","报错：WHERE 里不能用 SELECT 的别名和聚合结果"],"ans":1,"explain":"WHERE 在 SELECT 之前执行，那时还没有 total。分组后过滤要用 HAVING SUM(amount) > 100。"},
      {"code":"表里 7 行，coupon 列有 4 行是 NULL。\nSELECT COUNT(*), COUNT(coupon) FROM orders;","opts":["7, 7","7, 3","3, 3"],"ans":1,"explain":"COUNT(列) 不统计 NULL。"},
      {"code":"每页 10 条，第 5 页的 LIMIT 怎么写？","opts":["LIMIT 5, 10","LIMIT 40, 10","LIMIT 50, 10"],"ans":1,"explain":"offset = (5 - 1) × 10 = 40。"},
    ],
    recall: [
      ["SQL 的执行顺序？","FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT。"],
      ["WHERE 和 HAVING 的区别？","WHERE 分组前过滤行，不能用聚合函数；HAVING 分组后过滤组，可以用聚合函数。"],
      ["深分页怎么优化？","游标分页：WHERE id > 上一页最后 id LIMIT n；或延迟关联：子查询先在索引上取 id 再回表。"],
    ],
    task: "在示例的订单数据上写出 3 条统计（Java 模拟和 SQL 各写一份）：① 每种状态的订单数和总金额；② 消费总额前 3 名的用户，金额相同按用户名排序；③ 用过优惠券的订单占比（结果保留 1 位小数）。",
    ai: "我在准备数据库面试。请围绕\"分组统计和分页\"给我出 3 个真实业务需求（比如销售排行榜、每日新增用户、评论列表翻页），让我写 SQL。我写完后你检查语法、执行顺序和性能问题，只指出问题，不要直接给正确 SQL。",
  },

  60: {
    goal: "会写 INNER JOIN、LEFT JOIN 和常见子查询，避开\"LEFT JOIN 条件写在 WHERE\"和 NOT IN 遇到 NULL 的坑",
    why: "多表查询是业务开发的日常；ON 和 WHERE 的区别、JOIN 的执行原理是面试中区分\"会写\"和\"懂原理\"的题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>驱动表 / 被驱动表</td><td>JOIN 时外层循环的表叫驱动表，内层按它逐行去查的叫被驱动表</td></tr><tr><td>UNION</td><td>把两条查询的结果上下拼起来，UNION 会去重，UNION ALL 不去重</td></tr><tr><td>阿里规约</td><td>阿里巴巴《Java 开发手册》，国内常用的编码规范</td></tr><tr><td>冗余字段</td><td>故意在别的表多存一份数据，省掉 JOIN</td></tr></table>
<p>先说结论：<b>INNER JOIN 只留两边都匹配的行，LEFT JOIN 保留左表所有行、右边没匹配补 NULL</b>。前端类比：两个数组按 userId 合并，嵌套循环找是 O(m×n)，先建 Map 再查是 O(m+n)。</p>
<pre>-- 内连接：有订单的用户和订单
SELECT u.name, o.id FROM user u
INNER JOIN orders o ON o.user_id = u.id;

-- 左连接：所有用户，没订单的 o.id 为 NULL
SELECT u.name, o.amount FROM user u
LEFT JOIN orders o ON o.user_id = u.id;

-- 坑：右表条件写在 WHERE，NULL 行被过滤，变成了内连接
SELECT u.name, o.amount FROM user u
LEFT JOIN orders o ON o.user_id = u.id
WHERE o.amount &gt;= 100;

-- 正确：右表条件写在 ON 里，左表的行一个不少
SELECT u.name, o.amount FROM user u
LEFT JOIN orders o ON o.user_id = u.id AND o.amount &gt;= 100;

-- 子查询
SELECT name FROM user WHERE id IN (SELECT user_id FROM orders);
SELECT name FROM user u WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id);
SELECT id FROM orders WHERE amount &gt; (SELECT AVG(amount) FROM orders);</pre>
<ul>
<li><b>RIGHT JOIN</b> 就是左右反过来的 LEFT JOIN，实际很少用。MySQL 没有 FULL OUTER JOIN，可以用 LEFT JOIN UNION RIGHT JOIN 模拟。</li>
<li><b>忘写 ON 条件</b>就是笛卡尔积：1 万行 × 1 万行 = 1 亿行。</li>
<li><b>NOT IN 的坑</b>：子查询结果里只要有一个 NULL，<code>NOT IN</code> 整体就是 UNKNOWN，一行都查不出来。用 <code>NOT EXISTS</code> 没有这个问题。</li>
</ul>
<p><b>JOIN 是怎么执行的</b>：</p>
<table>
<tr><th>算法</th><th>做法</th><th>什么时候用</th></tr>
<tr><td>Index Nested-Loop</td><td>驱动表每一行，到被驱动表的索引上查</td><td>被驱动表的关联字段有索引，最常见</td></tr>
<tr><td>Hash Join</td><td>小表建哈希表，大表逐行去查</td><td>MySQL 8.0.18 起，关联字段没索引的等值连接</td></tr>
</table>
<p>实践规则：<b>关联字段一定加索引</b>；小表驱动大表（优化器一般会自动选）；阿里规约要求超过三张表禁止 JOIN，复杂查询拆开在代码里组装，或者做冗余字段。</p>
<p><b>面试这样答：</b>INNER JOIN 只返回两边都匹配的行，LEFT JOIN 保留左表全部行，右表没匹配时补 NULL。LEFT JOIN 时右表的过滤条件要写在 ON 里，写在 WHERE 会把 NULL 行过滤掉，退化成内连接。子查询里排除时我用 NOT EXISTS，因为 NOT IN 遇到 NULL 会一行都查不出。执行上 MySQL 主要用 Index Nested-Loop Join，所以被驱动表的关联字段必须有索引；8.0.18 以后无索引的等值连接会用 Hash Join。表多于三张时我会拆查询，在代码里组装。</p>`,
    code: {"file":"JoinDemo.java","verified":true,"src":"import java.util.*;\nimport java.util.stream.*;\n\npublic class JoinDemo {\n    record User(int id, String name) {}\n    record Order(int id, int userId, int amount) {}\n\n    static final List<User> USERS = List.of(new User(1, \"bear\"), new User(2, \"panda\"), new User(3, \"koala\"));\n    static final List<Order> ORDERS = List.of(\n            new Order(101, 1, 120), new Order(102, 1, 50), new Order(103, 2, 300), new Order(104, 9, 70));\n\n    static int compares = 0;\n\n    // INNER JOIN：嵌套循环，左表每一行去右表找匹配，找不到就丢掉\n    static List<String> innerJoin() {\n        List<String> out = new ArrayList<>();\n        for (User u : USERS)\n            for (Order o : ORDERS) {\n                compares++;\n                if (u.id() == o.userId()) out.add(u.name() + \"-\" + o.id());\n            }\n        return out;\n    }\n\n    // LEFT JOIN：左表一行都不丢，右边没匹配就补 NULL。minAmount 是写在 ON 里的额外条件（o.amount >= ?）\n    static List<String> leftJoin(int minAmount) {\n        List<String> out = new ArrayList<>();\n        for (User u : USERS) {\n            boolean matched = false;\n            for (Order o : ORDERS)\n                if (u.id() == o.userId() && o.amount() >= minAmount) { out.add(u.name() + \"-\" + o.amount()); matched = true; }\n            if (!matched) out.add(u.name() + \"-NULL\");\n        }\n        return out;\n    }\n\n    public static void main(String[] args) {\n        System.out.println(\"INNER JOIN        → \" + innerJoin() + \"，比较 \" + compares + \" 次\");\n\n        // 被驱动表的关联字段有索引时，相当于用 Map 直接定位，不用每行都比\n        Map<Integer, List<Order>> idx = ORDERS.stream().collect(Collectors.groupingBy(Order::userId));\n        List<String> fast = USERS.stream()\n                .flatMap(u -> idx.getOrDefault(u.id(), List.of()).stream().map(o -> u.name() + \"-\" + o.id())).toList();\n        System.out.println(\"走索引的 JOIN     → \" + fast + \"，查找 \" + USERS.size() + \" 次\");\n\n        System.out.println(\"LEFT JOIN         → \" + leftJoin(0));\n\n        // 坑：右表条件写在 WHERE 里，NULL 行被过滤，LEFT JOIN 退化成 INNER JOIN\n        List<String> inWhere = leftJoin(0).stream()\n                .filter(s -> !s.endsWith(\"NULL\") && Integer.parseInt(s.split(\"-\")[1]) >= 100).toList();\n        System.out.println(\"条件写 WHERE      → \" + inWhere);\n        System.out.println(\"条件写 ON         → \" + leftJoin(100));\n\n        // 子查询：WHERE id IN (SELECT user_id FROM orders)\n        Set<Integer> buyerIds = ORDERS.stream().map(Order::userId).collect(Collectors.toSet());\n        System.out.println(\"IN 子查询         → \" + USERS.stream().filter(u -> buyerIds.contains(u.id())).map(User::name).toList());\n        // NOT EXISTS：没下过单的用户\n        System.out.println(\"NOT EXISTS        → \" + USERS.stream()\n                .filter(u -> ORDERS.stream().noneMatch(o -> o.userId() == u.id())).map(User::name).toList());\n        // 标量子查询：比平均金额高的订单\n        double avg = ORDERS.stream().mapToInt(Order::amount).average().orElse(0);\n        System.out.println(\"amount > (AVG=\" + avg + \") → \" + ORDERS.stream().filter(o -> o.amount() > avg).map(Order::id).toList());\n    }\n}","run":"java JoinDemo.java","output":"INNER JOIN        → [bear-101, bear-102, panda-103]，比较 12 次\n走索引的 JOIN     → [bear-101, bear-102, panda-103]，查找 3 次\nLEFT JOIN         → [bear-120, bear-50, panda-300, koala-NULL]\n条件写 WHERE      → [bear-120, panda-300]\n条件写 ON         → [bear-120, panda-300, koala-NULL]\nIN 子查询         → [bear, panda]\nNOT EXISTS        → [koala]\namount > (AVG=135.0) → [103]"},
    quiz: [
      {"code":"user 有 3 行，orders 有 4 行，忘写 ON：\nSELECT * FROM user, orders;\n返回几行？","opts":["3","4","7","12"],"ans":3,"explain":"没有连接条件就是笛卡尔积，3 × 4 = 12 行。"},
      {"code":"SELECT name FROM user WHERE id NOT IN (SELECT user_id FROM orders);\norders.user_id 里有一行是 NULL，结果？","opts":["正常返回没下单的用户","一行都没有"],"ans":1,"explain":"id NOT IN (1, 2, NULL) 等于 id != 1 AND id != 2 AND id != NULL，最后一项永远是 UNKNOWN。改用 NOT EXISTS。"},
      {"code":"LEFT JOIN orders o ON ... WHERE o.amount >= 100\n没有订单的用户会出现在结果里吗？","opts":["会，o.amount 是 NULL","不会，NULL >= 100 不成立被过滤"],"ans":1,"explain":"右表条件写在 WHERE 会让 LEFT JOIN 退化成 INNER JOIN，要写进 ON。"},
    ],
    recall: [
      ["LEFT JOIN 时条件写 ON 和写 WHERE 的区别？","ON 决定右表哪些行能匹配，左表行全保留；WHERE 在连接后过滤，会把右表为 NULL 的行去掉，变成内连接。"],
      ["为什么排除用 NOT EXISTS 不用 NOT IN？","子查询结果含 NULL 时，NOT IN 整体为 UNKNOWN，一行都查不到；NOT EXISTS 不受影响。"],
      ["JOIN 慢一般怎么排查？","看被驱动表的关联字段有没有索引、类型和字符集是否一致（否则索引失效），表太多就拆查询。"],
    ],
    task: "在示例上加一张 <code>Product(id, name)</code> 表，订单里加 <code>productId</code>。用 Java 模拟三表 JOIN 打印\"用户名 - 商品名 - 金额\"，再写出等价 SQL。最后用 SQL 写出\"每个用户的订单数，没下过单的显示 0\"（提示：LEFT JOIN + COUNT(o.id) + GROUP BY）。",
    ai: "请扮演数据库面试官，给我一个电商场景（用户、订单、商品三张表，给出表结构），出 3 道多表查询题，从简单到难，包含 LEFT JOIN 和子查询。我写完 SQL 后你指出错误和可以优化的地方，不要先给答案。",
  },

  61: {
    goal: "理解 B+ 树索引、聚簇索引和回表，会用最左前缀规则判断索引能不能用上，看懂 EXPLAIN 的关键字段",
    why: "索引是 MySQL 面试的核心，几乎必问\"为什么用 B+ 树\"\"索引什么时候失效\"；慢查询排查第一步就是 EXPLAIN",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>区分度</td><td>一列不同值的占比，性别区分度低，手机号高</td></tr><tr><td>索引下推</td><td>在索引里先用后面的列过滤，减少回表，Extra 显示 Using index condition</td></tr><tr><td>key_len</td><td>EXPLAIN 里用到的索引字节数，能推出用了联合索引几列</td></tr><tr><td>eq_ref / const</td><td>按主键或唯一键等值查，最多一行，最快的访问类型</td></tr><tr><td>filesort</td><td>查出来后再额外排序，没能利用索引的顺序</td></tr><tr><td>红黑树</td><td>一种自平衡二叉查找树，Java 的 TreeMap 用它，代码里拿它模拟有序索引</td></tr></table>
<p>先说结论：<b>索引就是一份排好序的目录，查询时用二分的方式跳着找，不用一行行翻</b>。前端类比：在数组里 <code>find</code> 是全表扫描，用 Map 按 key 取就是走索引。</p>
<p><b>为什么是 B+ 树</b>：</p>
<ul>
<li>数据在磁盘上，读一次磁盘比读内存慢很多，所以要让<b>树尽量矮</b>。B+ 树一个节点是一页（16KB），能放上千个 key，3 层就能存约 2000 万行，最多 3 次磁盘读。</li>
<li>非叶子节点只放 key 和指针，不放数据，所以一页能放更多 key。</li>
<li>叶子节点之间用链表连起来，<b>范围查询</b>找到起点后顺着链表往后读就行。哈希索引做不到范围查询。</li>
</ul>
<table>
<tr><th>概念</th><th>说明</th></tr>
<tr><td>聚簇索引（主键索引）</td><td>叶子节点存整行数据，一张表只有一个</td></tr>
<tr><td>二级索引</td><td>叶子节点存的是主键值，查其他列要拿主键再去聚簇索引找，叫<b>回表</b></td></tr>
<tr><td>覆盖索引</td><td>要查的列都在索引里，不用回表，EXPLAIN 显示 Using index</td></tr>
<tr><td>联合索引 (a, b, c)</td><td>先按 a 排，a 相同按 b 排。<b>最左前缀</b>：从 a 开始连续的那几列才能用来定位。<code>a=? AND c=?</code> 跳过了 b，只用上 a 一列，c 不参与定位，但这条查询仍然算用上了索引。<b>只看条件里有没有这些列，和 WHERE 里的书写顺序无关</b>，<code>b=? AND a=?</code> 优化器会自动调整</td></tr>
</table>
<p><b>联合索引 idx(city, age, name) 的使用情况</b>：<code>city=? AND age=?</code> 用到两列；<code>age=?</code> 用不上（缺最左列）；<code>city=? AND age&gt;? AND name=?</code> 只用到 city、age，范围条件右边的列失效。MySQL 8 的索引下推（Using index condition）可以在索引里先过滤 name，减少回表次数，但 name 不参与定位。</p>
<p><b>常见索引失效</b>：列上用函数或计算（<code>WHERE YEAR(create_time)=2026</code>）；隐式类型转换（phone 是 VARCHAR 却写 <code>phone=138...</code> 数字）；<code>LIKE '%xx'</code>；OR 的一边没有索引；区分度太低，优化器认为全表扫描更快。</p>
<pre>CREATE INDEX idx_city_age_name ON user (city, age, name);
EXPLAIN SELECT id, age FROM user WHERE city = '北京' AND age &gt; 30;

-- 重点看这几列
-- type ：ALL 全表 &lt; index 全索引 &lt; range 范围 &lt; ref 等值 &lt; eq_ref &lt; const，至少要到 range
-- key  ：实际用了哪个索引，NULL 就是没用上
-- key_len：用了索引的多少字节，可以推算用到了联合索引的几列
-- rows ：预估要扫描的行数
-- Extra：Using index 覆盖索引；Using filesort 额外排序；Using temporary 用了临时表</pre>
<p><b>建索引的原则</b>：经常出现在 WHERE、JOIN、ORDER BY 里的列；区分度高的放前面；能用联合索引覆盖查询就不建多个单列索引；索引不是越多越好，每次写入都要维护所有索引。</p>
<p><b>面试这样答：</b>InnoDB 用 B+ 树做索引，因为它矮胖，3 层能存两千万行，查询最多 3 次磁盘读；非叶子节点不存数据，能放更多 key；叶子节点有链表，适合范围查询。主键是聚簇索引，叶子存整行；二级索引叶子存主键，查别的列要回表，查询列都在索引里就是覆盖索引。联合索引遵循最左前缀，遇到范围查询后面的列就用不上定位了。函数、隐式转换、左模糊会让索引失效。排查慢查询我先看 EXPLAIN 的 type、key、rows 和 Extra。</p>`,
    code: {"file":"IndexDemo.java","verified":true,"src":"import java.util.*;\n\npublic class IndexDemo {\n    record User(int id, String city, int age, String name) {}\n\n    // 模拟 EXPLAIN：联合索引 idx(city, age, name)，按最左前缀规则判断能用上几列\n    static final List<String> IDX = List.of(\"city\", \"age\", \"name\");\n\n    static String explain(String sql, Set<String> eq, String range, boolean funcOnCol, Set<String> selectCols) {\n        if (funcOnCol) return String.format(\"%-40s type=ALL  key=NULL  （列上用了函数，索引失效）\", sql);\n        List<String> used = new ArrayList<>();\n        for (String col : IDX) {\n            if (eq.contains(col)) used.add(col);                  // 等值条件：用上这一列，继续往右\n            else if (col.equals(range)) { used.add(col); break; } // 范围条件：用上这一列，右边的列失效\n            else break;                                           // 中间断了：右边全部用不上\n        }\n        if (used.isEmpty()) return String.format(\"%-40s type=ALL  key=NULL  （没有命中最左列）\", sql);\n        // 要查的列都在索引里（加上主键 id），就不用回表，Extra 显示 Using index\n        Set<String> inIndex = new HashSet<>(IDX);\n        inIndex.add(\"id\");\n        String extra = inIndex.containsAll(selectCols) ? \"Using index（覆盖索引）\" : \"需要回表\";\n        String type = range != null && used.contains(range) ? \"range\" : \"ref\";\n        return String.format(\"%-40s type=%-5s key=idx 用到%s  %s\", sql, type, used, extra);\n    }\n\n    public static void main(String[] args) {\n        // 造 10 万行数据，city 循环取 5 个值，age 在 18～67 之间\n        String[] cities = {\"北京\", \"上海\", \"深圳\", \"杭州\", \"成都\"};\n        List<User> table = new ArrayList<>();\n        for (int i = 1; i <= 100_000; i++) table.add(new User(i, cities[i % 5], 18 + i % 50, \"u\" + i));\n\n        // 没索引：全表扫描，每一行都要看\n        int scanned = 0, found = 0;\n        for (User u : table) { scanned++; if (u.id() == 99_999) found++; }\n        System.out.println(\"全表扫描找 id=99999：检查 \" + scanned + \" 行，找到 \" + found + \" 行\");\n\n        // 有索引：B+ 树是有序的，这里用 TreeMap（红黑树）模拟，按 key 直接定位\n        TreeMap<Integer, User> pk = new TreeMap<>();\n        table.forEach(u -> pk.put(u.id(), u));\n        int depth = (int) Math.ceil(Math.log(table.size()) / Math.log(2));\n        System.out.println(\"主键索引找 id=99999：找到 \" + pk.get(99_999).name() + \"，二叉树约比较 \" + depth + \" 次，B+ 树只要 3 层\");\n        System.out.println(\"范围查询 id BETWEEN 100 AND 104：\" + pk.subMap(100, true, 104, true).keySet());\n\n        System.out.println(\"---- 联合索引 idx(city, age, name) ----\");\n        Set<String> all = Set.of(\"*\", \"id\", \"city\", \"age\", \"name\", \"phone\");\n        System.out.println(explain(\"WHERE city=? AND age=? AND name=?\", Set.of(\"city\", \"age\", \"name\"), null, false, all));\n        System.out.println(explain(\"WHERE city=? AND age>? AND name=?\", Set.of(\"city\", \"name\"), \"age\", false, all));\n        System.out.println(explain(\"WHERE age=? AND name=?\", Set.of(\"age\", \"name\"), null, false, all));\n        System.out.println(explain(\"WHERE city=? AND name=?\", Set.of(\"city\", \"name\"), null, false, all));\n        System.out.println(explain(\"SELECT id,age WHERE city=?\", Set.of(\"city\"), null, false, Set.of(\"id\", \"age\")));\n        System.out.println(explain(\"WHERE LEFT(city,1)='北'\", Set.of(), null, true, all));\n    }\n}","run":"java IndexDemo.java","output":"全表扫描找 id=99999：检查 100000 行，找到 1 行\n主键索引找 id=99999：找到 u99999，二叉树约比较 17 次，B+ 树只要 3 层\n范围查询 id BETWEEN 100 AND 104：[100, 101, 102, 103, 104]\n---- 联合索引 idx(city, age, name) ----\nWHERE city=? AND age=? AND name=?        type=ref   key=idx 用到[city, age, name]  需要回表\nWHERE city=? AND age>? AND name=?        type=range key=idx 用到[city, age]  需要回表\nWHERE age=? AND name=?                   type=ALL  key=NULL  （没有命中最左列）\nWHERE city=? AND name=?                  type=ref   key=idx 用到[city]  需要回表\nSELECT id,age WHERE city=?               type=ref   key=idx 用到[city]  Using index（覆盖索引）\nWHERE LEFT(city,1)='北'                   type=ALL  key=NULL  （列上用了函数，索引失效）"},
    quiz: [
      {"code":"联合索引 idx(a, b, c)，哪个条件能用上索引？","opts":["WHERE b = 1 AND c = 2","WHERE a = 1 AND c = 2","WHERE c = 2"],"ans":1,"explain":"a = 1 满足最左前缀，能用上 a 这一列（c 因为跳过了 b 不参与定位，但查询仍然用上了索引）；另外两个都缺少最左列 a，完全用不上。"},
      {"code":"phone 是 VARCHAR 并且有索引：\nSELECT * FROM user WHERE phone = 13812345678;","opts":["走索引","索引失效","报错"],"ans":1,"explain":"字符串列和数字比较，MySQL 会把每行的 phone 转成数字再比，相当于列上用了函数，索引失效。要写成 '13812345678'。"},
      {"code":"二级索引 idx(city)，执行 SELECT id, city FROM user WHERE city = '北京'，需要回表吗？","opts":["需要","不需要，覆盖索引"],"ans":1,"explain":"二级索引的叶子节点本来就存了主键 id，city 和 id 都在索引里。"},
    ],
    recall: [
      ["MySQL 为什么用 B+ 树做索引？","树矮（3 层存约 2000 万行，最多 3 次磁盘读）；非叶子节点不存数据能放更多 key；叶子有链表，范围查询快。"],
      ["什么是回表？怎么避免？","二级索引只存主键，查其他列要拿主键去聚簇索引再查一次。让查询列都在索引里（覆盖索引）就不用回表。"],
      ["索引失效的常见情况？","列上用函数或计算、隐式类型转换、LIKE 以 % 开头、不满足最左前缀、OR 有一边没索引、区分度太低。"],
    ],
    task: "在示例的 <code>explain</code> 里加两个判断：① <code>LIKE '%x'</code> 左模糊时返回 type=ALL；② 查询带 <code>ORDER BY</code> 时，如果排序列紧接在已用的等值列后面（比如 <code>city=? ORDER BY age</code>），Extra 不加 Using filesort，否则加上。写 3 条 SQL 测试并打印结果。",
    ai: "请扮演字节跳动的数据库面试官，围绕 MySQL 索引连续追问我：从\"为什么用 B+ 树\"开始，根据我的回答往下深挖（比如为什么不用红黑树、哈希、B 树，页大小，回表，索引下推）。一次只问一个问题，我答完你打分并追问，不要主动给标准答案。",
  },

  62: {
    goal: "项目日 M9：让模型自己决定调用工具（查知识库、联网搜索、计算器），前端展示调用过程，有轮数上限防死循环",
    why: "Agent 是 AI 应用岗的核心考点；\"工具调用的循环怎么设计、怎么防死循环、参数错了怎么办\"是项目深挖必问",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>JSON Schema</td><td>用 JSON 描述参数结构和类型的标准，类似 TS 类型声明</td></tr><tr><td>zod / ajv</td><td>JS 里按 Schema 校验数据的库，zod 写法像 TS 类型</td></tr><tr><td>finish_reason</td><td>模型这次为什么停：stop 说完了，tool_calls 要调工具</td></tr><tr><td>tool_call_id</td><td>每次工具调用的编号，回填结果时用它对上是哪一次</td></tr><tr><td>SSE</td><td>见第 48 天：服务端单向流式推送</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>。结论先行：<b>Agent 就是一个循环：模型决定调用哪个工具 → 你执行 → 把结果塞回对话 → 模型再决定，直到它直接回答或达到上限</b>。模型自己不执行任何代码，执行的永远是你的程序。</p>
<ol>
<li><b>定义工具（30 分钟）</b>：至少 3 个：<code>search_kb</code>（复用 M7 / M8 的检索）、<code>web_search</code>、<code>calculator</code>。每个工具有 name、description、parameters（JSON Schema）。description 要写清楚"什么时候用"，模型就是靠它选工具的。</li>
<li><b>请求时带上 tools</b>：模型想调工具时，返回的 message 里有 <code>tool_calls</code> 数组，<code>finish_reason</code> 是 tool_calls。注意 <code>function.arguments</code> 是 JSON <b>字符串</b>，要 JSON.parse，而且可能解析失败。</li>
<li><b>校验并执行</b>：用 zod 或 ajv 按 Schema 校验参数；参数错了不要抛异常中断，把错误信息作为工具结果回填，模型通常会自己修正。每个工具设超时（比如 10 秒）。</li>
<li><b>回填结果</b>：先把模型那条带 tool_calls 的 assistant 消息原样放回 messages，再为每个调用追加一条 <code>role: 'tool'</code> 消息，带上对应的 <code>tool_call_id</code>。顺序错了接口会报错。</li>
<li><b>循环与上限</b>：最多 5 轮，总超时 60 秒。到上限就停止调用工具，让模型基于已有信息回答，或者返回兜底文案。</li>
<li><b>前端展示过程</b>：后端通过 SSE 推送事件 <code>tool_start</code>（显示"正在调用 search_kb…"）、<code>tool_end</code>、<code>delta</code>（最终回答的文字）。用户能看到模型在干什么，等待就没那么焦虑。</li>
<li><b>安全</b>：计算器绝不用 eval；工具只开放白名单；会修改数据的工具（下单、发邮件）执行前要用户确认。</li>
</ol>
<pre>const tools = [{
  type: 'function',
  function: {
    name: 'calculator',
    description: '计算四则运算表达式。涉及金额、数量计算时必须调用',
    parameters: { type: 'object', properties: { expression: { type: 'string' } }, required: ['expression'] },
  },
}]

const msg = data.choices[0].message
if (msg.tool_calls) {
  messages.push(msg)                                   // 1. 原样放回 assistant 消息
  for (const tc of msg.tool_calls) {
    const result = await runTool(tc.function.name, tc.function.arguments)
    messages.push({ role: 'tool', tool_call_id: tc.id, content: result })   // 2. 每个调用一条结果
  }
  // 3. 带着新 messages 再请求一次模型
}</pre>
<p>下面的代码把模型换成脚本，消息结构和上面的真实写法一致：模型返回的 <code>arguments</code> 是 JSON 字符串，先 JSON.parse；每轮先把 assistant 消息原样放回，再按 <code>tool_call_id</code> 追加 tool 消息。演示完整的循环、参数校验失败后自我修正、以及死循环被轮数上限拦住。</p>`,
    code: {"file":"agent.mjs","verified":true,"src":"// Agent 循环：模型决定 → 执行工具 → 结果回填 → 再决定。模型用脚本模拟，工具、校验、轮数上限都是真实逻辑\nconst TOOLS = {\n  search_kb: {\n    description: '查询内部知识库', parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },\n    run: ({ query }) => (query.includes('折扣') ? '规则：订单满 300 元打 9 折' : '没有找到相关内容'),\n  },\n  web_search: {\n    description: '联网搜索', parameters: { type: 'object', properties: { q: { type: 'string' } }, required: ['q'] },\n    run: ({ q }) => `搜索 \"${q}\"：结果不确定`,\n  },\n  calculator: {\n    description: '计算四则运算表达式', parameters: { type: 'object', properties: { expression: { type: 'string' } }, required: ['expression'] },\n    run: ({ expression }) => String(calc(expression)),\n  },\n}\n\n// 安全计算器：只认数字和 + - * / ( )，绝不把模型给的字符串交给 eval\nfunction calc(expr) {\n  if (/[^\\d.+\\-*/() ]/.test(expr)) throw new Error('表达式含非法字符')\n  const t = expr.match(/\\d+(\\.\\d+)?|[-+*/()]/g) ?? []\n  let i = 0\n  // 遇到括号：跳过 (，递归算括号里的表达式，再跳过 )\n  const num = () => { if (t[i] !== '(') return Number(t[i++]); i++; const v = add(); i++; return v }\n  const mul = () => { let v = num(); while (t[i] === '*' || t[i] === '/') v = t[i++] === '*' ? v * num() : v / num(); return v }\n  const add = () => { let v = mul(); while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + mul() : v - mul(); return v }\n  return Math.round(add() * 100) / 100\n}\n\n// 按 JSON Schema 校验参数：必填 + 类型。校验失败把错误回填给模型，让它自己改\nfunction validate(schema, args) {\n  for (const k of schema.required) if (!(k in args)) return `缺少必填参数 ${k}`\n  for (const [k, v] of Object.entries(args)) if (typeof v !== schema.properties[k]?.type) return `参数 ${k} 应为 ${schema.properties[k]?.type ?? '未定义'}`\n  return null\n}\n\nfunction runAgent(question, script, maxRounds = 5) {\n  console.log(`用户：${question}`)\n  const messages = [{ role: 'user', content: question }]\n  for (let round = 1; round <= maxRounds; round++) {\n    const reply = script(round, messages) // 真实项目里这里是调用大模型，带上 tools 定义\n    messages.push(reply) // 1. 模型那条 assistant 消息（含 tool_calls）原样放回\n    if (!reply.tool_calls) { console.log(`  AI：${reply.content}（共 ${round} 轮）`); return messages }\n    for (const tc of reply.tool_calls) {\n      const tool = TOOLS[tc.function.name]\n      let args = null, result\n      try { args = JSON.parse(tc.function.arguments) } catch { result = '参数错误：arguments 不是合法 JSON' } // arguments 是 JSON 字符串\n      const err = result ? null : tool ? validate(tool.parameters, args) : `不存在的工具 ${tc.function.name}`\n      if (err) result = `参数错误：${err}`\n      try { result ??= tool.run(args) } catch (e) { result = `执行失败：${e.message}` }\n      console.log(`  第 ${round} 轮 正在调用 ${tc.function.name} ${tc.function.arguments} → ${result}`)\n      messages.push({ role: 'tool', tool_call_id: tc.id, content: result }) // 2. 每个调用一条结果，用 id 对上\n    }\n  }\n  console.log(`  已达到 ${maxRounds} 轮上限，停止调用，返回兜底回答`)\n  return messages\n}\n\nlet seq = 0 // 模拟模型返回的 assistant 消息，结构和 OpenAI 兼容接口一致\nconst call = (name, args) => ({\n  role: 'assistant', content: null,\n  tool_calls: [{ id: `call_${++seq}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }],\n})\nconst answer = (content) => ({ role: 'assistant', content }), last = (m) => m.at(-1).content\n\n// 场景 1：先查规则，再计算，最后回答；打印 messages 看回填结构\nconst m1 = runAgent('买 2 件 199 元的商品要付多少？', (r, m) =>\n  r === 1 ? call('search_kb', { query: '折扣规则' })\n  : r === 2 ? call('calculator', { expression: '2 * 199 * 0.9' })\n  : answer(`满 300 打 9 折，应付 ${last(m)} 元`))\n\nconsole.log('  messages：' + m1.map((x) => x.role + (x.tool_call_id ? `(${x.tool_call_id})` : '')).join(' → '))\n\n// 场景 2：参数类型错了，模型看到错误信息后自己修正\nrunAgent('(12 + 8) / 4 等于几？', (r, m) =>\n  r === 1 ? call('calculator', { expression: 5 })\n  : r === 2 ? call('calculator', { expression: '(12 + 8) / 4' })\n  : answer(`结果是 ${last(m)}`))\n\n// 场景 3：模型一直搜索停不下来，靠轮数上限兜底\nrunAgent('明天会下雨吗？', () => call('web_search', { q: '明天天气' }))","run":"node agent.mjs","output":"用户：买 2 件 199 元的商品要付多少？\n  第 1 轮 正在调用 search_kb {\"query\":\"折扣规则\"} → 规则：订单满 300 元打 9 折\n  第 2 轮 正在调用 calculator {\"expression\":\"2 * 199 * 0.9\"} → 358.2\n  AI：满 300 打 9 折，应付 358.2 元（共 3 轮）\n  messages：user → assistant → tool(call_1) → assistant → tool(call_2) → assistant\n用户：(12 + 8) / 4 等于几？\n  第 1 轮 正在调用 calculator {\"expression\":5} → 参数错误：参数 expression 应为 string\n  第 2 轮 正在调用 calculator {\"expression\":\"(12 + 8) / 4\"} → 5\n  AI：结果是 5（共 3 轮）\n用户：明天会下雨吗？\n  第 1 轮 正在调用 web_search {\"q\":\"明天天气\"} → 搜索 \"明天天气\"：结果不确定\n  第 2 轮 正在调用 web_search {\"q\":\"明天天气\"} → 搜索 \"明天天气\"：结果不确定\n  第 3 轮 正在调用 web_search {\"q\":\"明天天气\"} → 搜索 \"明天天气\"：结果不确定\n  第 4 轮 正在调用 web_search {\"q\":\"明天天气\"} → 搜索 \"明天天气\"：结果不确定\n  第 5 轮 正在调用 web_search {\"q\":\"明天天气\"} → 搜索 \"明天天气\"：结果不确定\n  已达到 5 轮上限，停止调用，返回兜底回答"},
    quiz: [
      {"code":"模型返回了 tool_calls，calculator 是谁执行的？","opts":["大模型服务端执行","你的后端程序执行，再把结果发回给模型"],"ans":1,"explain":"模型只负责\"决定调用什么、参数是什么\"，执行永远在你这边，所以权限和安全也由你控制。"},
      {"code":"tc.function.arguments 的类型是？","opts":["对象，直接用","JSON 字符串，需要 JSON.parse，而且可能解析失败"],"ans":1,"explain":"模型生成的 JSON 偶尔会不合法，要 try-catch，失败时把错误回填给模型。"},
      {"code":"模型反复调用 web_search 停不下来，最直接的兜底是？","opts":["调高 temperature","设置最大轮数和总超时，到上限就停止调用并兜底回答","删掉 web_search"],"ans":1,"explain":"轮数上限 + 超时是 Agent 的标配，防止死循环烧钱和用户无限等待。"},
    ],
    recall: [
      ["Agent 的工具调用循环是怎样的？","模型决定调用工具 → 程序校验参数并执行 → 结果以 tool 消息回填 → 再请求模型，直到直接回答或达到轮数上限。"],
      ["工具参数错了怎么处理？","不中断流程，把校验错误作为工具结果回填，让模型自己修正；同时限制重试轮数。"],
      ["Agent 怎么防死循环？","设最大轮数（如 5 轮）和总超时，到上限停止调用工具，基于已有信息回答或返回兜底文案。"],
    ],
    task: "① 在项目里实现至少 3 个工具，参数用 JSON Schema 描述，用 zod 或 ajv 校验。② 实现 Agent 循环，最多 5 轮、总超时 60 秒。③ 后端通过 SSE 推送 tool_start / tool_end / delta 事件，前端显示\"正在调用 xx 工具\"。④ 准备 3 个演示问题：只需查知识库的、需要先查再算的、模型不需要工具直接回答的。⑤ 到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我在 AI 知识库项目里实现了 Agent 工具调用（代码粘贴在下面）。请扮演面试官做项目深挖：追问工具选择失败、参数解析失败、工具超时、多个工具并行调用、死循环、费用控制这几种情况我是怎么处理的。一次只问一个，我答完再点评，不要直接给改进代码。\n（粘贴代码）",
  },

  63: {
    goal: "闭卷复盘第 9 周：建表、条件查询、分组分页、多表 JOIN、索引，能看着一条慢 SQL 说出问题在哪",
    why: "MySQL 基础是后端面试的必考模块，这周的内容是后面学事务、锁、MVCC 和调优的基础",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷写出：① 建表规范 5 条 ② SQL 执行顺序 ③ NULL 的 3 个坑 ④ 索引失效的 5 种情况。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 57～61 天补漏。有 MySQL 环境的话，把本周的 SQL 都真实执行一遍，用 EXPLAIN 看看索引有没有用上。</li>
<li><b>30 分钟</b>：到"面试"页选 <b>数据库与中间件</b>做一轮模拟面试，重点练索引原理和慢查询排查；有余力再选<b>AI 应用</b>讲一遍 M9 的 Agent 循环。</li>
<li><b>5 分钟</b>：错题进错题本，写周复盘。</li>
</ol>
<p><b>本周知识地图</b>：</p>
<table>
<tr><th>天</th><th>主题</th><th>一句话</th></tr>
<tr><td>57</td><td>建表与类型</td><td>utf8mb4、DECIMAL 存钱、BIGINT 主键、NOT NULL 加默认值</td></tr>
<tr><td>58</td><td>CRUD 与条件</td><td>NULL 用 IS NULL，AND 比 OR 优先，改数据先 SELECT</td></tr>
<tr><td>59</td><td>聚合分组分页</td><td>WHERE 过滤行、HAVING 过滤组，深分页用游标</td></tr>
<tr><td>60</td><td>JOIN 与子查询</td><td>LEFT JOIN 右表条件写 ON，排除用 NOT EXISTS</td></tr>
<tr><td>61</td><td>索引与 EXPLAIN</td><td>B+ 树、回表、覆盖索引、最左前缀，看 type / key / rows</td></tr>
<tr><td>62</td><td>项目 M9</td><td>模型决定 → 执行工具 → 回填 → 再决定，最多 5 轮</td></tr>
</table>
<p><b>综合练习</b>：下面这条 SQL 在 100 万行的表上很慢，试着找出所有问题：</p>
<pre>SELECT * FROM orders
WHERE DATE(create_time) = '2026-12-01' OR remark LIKE '%退款%'
ORDER BY amount
LIMIT 100000, 20;</pre>
<p>提示：至少有 4 个问题（SELECT *、列上用函数、左模糊加 OR、深分页、排序列没有索引）。先自己写，再看参考答案：</p>
<table>
<tr><th>问题</th><th>为什么慢</th><th>改法</th></tr>
<tr><td>SELECT *</td><td>多读无用列，也用不上覆盖索引</td><td>只查需要的列</td></tr>
<tr><td>DATE(create_time) = ...</td><td>列上用函数，索引失效</td><td>改成范围：create_time &gt;= '2026-12-01' AND create_time &lt; '2026-12-02'</td></tr>
<tr><td>OR remark LIKE '%退款%'</td><td>左模糊用不上索引，OR 一边不走索引整条全表扫描</td><td>拆成两条查询 UNION ALL；"含某个词"的需求用 MySQL 全文索引（FULLTEXT 加 ngram 分词，查询写 MATCH(remark) AGAINST('退款')）或交给 ES</td></tr>
<tr><td>ORDER BY amount</td><td>amount 没有索引，EXPLAIN 出现 Using filesort，查完再额外排序</td><td>建能覆盖条件和排序的联合索引，如 (create_time, amount)，或按业务改成按 id 排</td></tr>
<tr><td>LIMIT 100000, 20</td><td>深分页，要扫 100020 行再丢掉</td><td>游标分页或延迟关联（第 59 天）</td></tr>
</table>`,
    quiz: [
      {"code":"昵称字段要支持 emoji，表字符集应该用？","opts":["utf8","utf8mb4","latin1"],"ans":1,"explain":"MySQL 的 utf8 只支持 3 字节字符，emoji 要 4 字节。"},
      {"code":"SELECT COUNT(*) FROM user WHERE age = NULL;","opts":["返回 age 为 NULL 的行数","永远返回 0"],"ans":1,"explain":"和 NULL 比较结果是 UNKNOWN，要用 IS NULL。"},
      {"code":"按用户统计订单总额，只要总额超过 1000 的用户，过滤条件写在？","opts":["WHERE SUM(amount) > 1000","HAVING SUM(amount) > 1000"],"ans":1,"explain":"聚合结果只能在分组后的 HAVING 里过滤。"},
      {"code":"查\"所有用户及其金额 ≥ 100 的订单，没有这类订单的用户也要显示\"，金额条件写在？","opts":["WHERE o.amount >= 100","LEFT JOIN ... ON ... AND o.amount >= 100"],"ans":1,"explain":"写在 WHERE 会把没有订单的用户过滤掉。"},
      {"code":"联合索引 idx(city, age)，WHERE age = 30 AND city = '北京' 能用上索引吗？","opts":["不能，顺序反了","能，优化器会调整条件顺序"],"ans":1,"explain":"最左前缀看的是条件里有没有这些列，和书写顺序无关。"},
      {"code":"EXPLAIN 结果 type = ALL，key = NULL，rows = 980000，说明？","opts":["走了覆盖索引","全表扫描，没用上索引"],"ans":1,"explain":"ALL 是最差的访问类型，要检查条件列是否有索引、是否索引失效。"},
    ],
    recall: [
      ["一条 SQL 很慢，你怎么排查？","先 EXPLAIN 看 type、key、rows、Extra；检查是否没索引或索引失效（函数、隐式转换、左模糊、最左前缀）、是否回表太多、是否深分页或 filesort。"],
      ["本周最容易错的 3 个点？","NULL 的三值逻辑、LEFT JOIN 条件写在 WHERE、联合索引遇到范围条件后面的列失效。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week09-review.md</code> 写周复盘：① 本周 SQL 速查表（建表、CRUD、分组分页、JOIN、EXPLAIN 各一条典型写法）；② 综合练习那条慢 SQL 的所有问题和改写方案；③ 周测错题和原因；④ M9 Agent 的演示截图或录屏链接。push 到 GitHub。",
    ai: "请你扮演腾讯后端一面的数据库面试官，围绕 MySQL 基础出题：字段类型选择、NULL 的坑、WHERE 和 HAVING、深分页优化、LEFT JOIN 的 ON 和 WHERE、B+ 树、回表与覆盖索引、最左前缀、EXPLAIN。规则：1) 一次只问一个问题；2) 我回答后打分（1～5 分）并指出遗漏，再追问一层；3) 中间给我一条慢 SQL 让我现场分析；4) 共 7 个问题，最后总结薄弱点；5) 不要主动给标准答案，除非我说\"看答案\"。",
  },

});

Object.assign(window.VISUALS, {
  50: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">配置是<b>一摞叠起来的纸</b>，上面的盖住下面的同名项</div></div>
<div class="meta"><div class="emo">📋</div><div class="txt">像<b>菜单加贴纸</b>：总店菜单是默认价（application.yml），分店贴一张新价签（prod.yml），今天店长手写的特价（命令行）又贴在最上面。</div></div>
<h4 class="vt">优先级从高到低，越上面越说了算</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>① 命令行参数</b>--server.port=9000</div><div class="fl-r">启动时临时改一个值<em>优先级最高</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>② 环境变量</b>DB_PASSWORD=***</div><div class="fl-r">密码、密钥从这里注入<em>DB_HOST 自动对应 db.host</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>③ profile 文件</b>application-prod.yml</div><div class="fl-r">只写和默认值不一样的项</div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>④ 默认文件</b>application.yml</div><div class="fl-r">所有环境共用的默认值</div></div>
  <div class="base"></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 密码写死在 yml</b>password: 123456<br>一提交 Git 就泄露</div>
  <div class="box right"><b>✅ 只写占位符</b>password: $&#123;DB_PASSWORD&#125;<br>真实值从环境变量来</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>环境开关</td><td>Profile</td><td>Vite 的 mode</td></tr>
  <tr><td>默认配置文件</td><td>application.yml</td><td>.env</td></tr>
  <tr><td>环境专属配置</td><td>application-prod.yml</td><td>.env.production</td></tr>
  <tr><td>读不到就用默认值</td><td>占位符 $&#123;key:默认&#125;</td><td>process.env.X ?? 默认</td></tr>
  <tr><td>一组配置绑成对象</td><td>@ConfigurationProperties</td><td>带类型的 config 对象</td></tr></table>`,

  51: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">每一层<b>只干一件事</b>：前台接待、后厨做菜、仓库取货</div></div>
<div class="meta"><div class="emo">🍜</div><div class="txt">像<b>饭店</b>：服务员（Controller）只点单和上菜，厨师（Service）决定怎么做，仓管（Mapper）只负责去冷库拿食材。服务员不能自己进冷库。</div></div>
<h4 class="vt">一个请求从上往下走，结果从下往上回</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🧑‍💼</div><b>Controller</b><span>接参数、包结果</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">👨‍🍳</div><b>Service</b><span>业务规则、事务</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">📦</div><b>Mapper</b><span>只写 SQL</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🗄</div><b>数据库</b><span>MySQL</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>📥 Entity（表里的一行）</h4><div class="sr">id、name、phone</div><div class="sr bad">pwdHash 密码哈希</div><div class="sr bad">is_deleted 删除标记</div><div class="sr">只在 Service 以下流动</div></div>
  <div class="side b"><h4>📤 VO（给前端看的）</h4><div class="sr">id、name</div><div class="sr ok">phone 脱敏成 138****5678</div><div class="sr ok">没有密码字段</div><div class="sr">Controller 返回它</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 每个接口自己 try-catch</b>返回格式五花八门<br>堆栈直接甩给前端</div>
  <div class="box right"><b>✅ 全局异常处理</b>@RestControllerAdvice 统一翻译<br>前端只认 code / msg / data</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>前台接待</td><td>Controller</td><td>页面组件</td></tr>
  <tr><td>后厨</td><td>Service</td><td>hooks / store</td></tr>
  <tr><td>仓管</td><td>Mapper / DAO</td><td>api 请求函数</td></tr>
  <tr><td>接口入参</td><td>DTO</td><td>表单提交的数据</td></tr>
  <tr><td>接口出参</td><td>VO</td><td>接口返回的类型</td></tr>
  <tr><td>统一出错处理</td><td>@RestControllerAdvice</td><td>axios 响应拦截器</td></tr></table>`,

  52: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">请求要过<b>两道门</b>：大门口的 Filter，办公室门口的 Interceptor</div></div>
<div class="meta"><div class="emo">🏢</div><div class="txt">像进<b>写字楼</b>：大楼门禁（Filter）所有人都要过；到了公司门口，前台（拦截器）再查你的工牌，知道你要找哪个部门。</div></div>
<h4 class="vt">一个带 token 的请求，依次过这几关</h4>
<div class="gates">
  <div class="gt g-in"><b>CorsFilter</b>检查 Origin 白名单<span>预检 OPTIONS 在这里直接回 204</span></div>
  <div class="gt g-in"><b>LogFilter</b>记录进入和离开<span>像洋葱一样包住后面所有逻辑</span></div>
  <div class="gt g-chk"><b>AuthInterceptor</b>检查 Authorization 头<span>没有就 401，不进 Controller</span></div>
  <div class="gt g-safe"><b>Controller</b>执行业务<span>之后 afterCompletion 倒序执行</span></div>
</div>
<h4 class="vt">跨域三个常见坑</h4>
<div class="traps">
  <div class="trap"><code>OPTIONS → 401</code><b>预检被拦</b><span>拦截器没放行 OPTIONS，前端只看到 CORS error</span></div>
  <div class="trap"><code>Origin: *</code><b>带 Cookie 失败</b><span>Credentials 为 true 时必须写具体域名</span></div>
  <div class="trap ok"><code>Max-Age: 3600</code><b>少发预检</b><span>浏览器缓存预检结果一小时</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>大楼门禁</td><td>Filter 过滤器</td><td>Koa 中间件</td></tr>
  <tr><td>公司前台</td><td>Interceptor 拦截器</td><td>路由守卫 beforeEach</td></tr>
  <tr><td>先问一句"能进吗"</td><td>预检请求 OPTIONS</td><td>浏览器自动发</td></tr>
  <tr><td>来访者的地址</td><td>Origin 请求头</td><td>location.origin</td></tr>
  <tr><td>不同源</td><td>跨域 CORS</td><td>Vite proxy 能绕开</td></tr></table>`,

  53: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">上传的文件<b>一律当成可疑包裹</b>：先查再收，换上自己的标签</div></div>
<div class="meta"><div class="emo">📮</div><div class="txt">像<b>快递驿站</b>：先称重、看品类、开箱验货，再贴上驿站自己的编号入库。寄件人写的"收件地址"不能信，不然包裹会被放到别人家。</div></div>
<h4 class="vt">上传依次过这 5 关</h4>
<div class="steps">
  <div class="st"><b>1</b>大小：超过上限直接拒绝（Spring 默认单文件 1MB）</div>
  <div class="st"><b>2</b>扩展名：只认白名单 png / txt / pdf，不用黑名单</div>
  <div class="st"><b>3</b>文件头：PNG 开头必须是 89 50 4E 47，改名的 exe 骗不过</div>
  <div class="st"><b>4</b>文件名：去掉 ../ 路径，存储名用哈希或 UUID</div>
  <div class="st ok"><b>✓</b>哈希已存在就秒传，否则用 8 字节缓冲区分块写入</div>
</div>
<h4 class="vt">Range: bytes=6-14 只取中间一段，返回 206（上行是每个字节的内容，下行是它的下标，上下一一对齐；没变灰的 6～14 号字节就是返回的部分）</h4>
<div class="arr"><span class="al">字节</span><i class="z">h</i><i class="z">e</i><i class="z">…</i><i class="z">␣</i><i>f</i><i>u</i><i>…</i><i>c</i><i>k</i><i class="z">␣</i><i class="z">3</i></div>
<div class="arr"><span class="al">下标</span><i class="z">0</i><i class="z">1</i><i class="z">…</i><i class="z">5</i><i>6</i><i>7</i><i>…</i><i>13</i><i>14</i><i class="z">15</i><i class="z">16</i></div>
<div class="pair"><div class="box wrong"><b>❌ file.getBytes()</b>1GB 文件整个进内存<br>几个并发就 OOM</div>
  <div class="box right"><b>✅ 流 + 固定缓冲区</b>getInputStream() 一块一块拷<br>内存占用和文件大小无关</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>表单里带文件</td><td>multipart/form-data</td><td>FormData</td></tr>
  <tr><td>用 ../ 跳出目录</td><td>目录穿越</td><td>-</td></tr>
  <tr><td>文件开头的身份证</td><td>文件头 / 魔数</td><td>-</td></tr>
  <tr><td>切成小块上传</td><td>分片上传</td><td>Blob.slice</td></tr>
  <tr><td>只要其中一段</td><td>Range / 206</td><td>视频拖进度条</td></tr></table>`,

  54: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">在代码上<b>贴标签</b>，启动时自动把标签<b>抄成文档</b></div></div>
<div class="meta"><div class="emo">🏷</div><div class="txt">像<b>超市商品</b>：每件货贴好价签（注解），盘点员（springdoc）扫一遍货架，自动生成价目表（OpenAPI JSON），电子屏（Knife4j）负责展示。</div></div>
<h4 class="vt">一个接口上常贴的标签</h4>
<div class="rec">
  <code>@Operation(summary = "查询用户详情") @GetMapping("/users/{id}")</code>
  <div class="chips"><span>@Tag 分组</span><span>@Operation 接口说明</span><span>@Parameter 参数</span><span>@Schema 字段</span><span>@NotBlank 校验</span><span class="lock">🔒 prod 关闭</span></div>
</div>
<h4 class="vt">生成出来的文档长这样</h4>
<div class="tree">
  <div class="tn top">📘 /v3/api-docs<i>OpenAPI 3 的 JSON</i></div>
  <div class="tk">
    <div class="tn">GET /users/{id}<i>参数 id：Long，必填</i></div>
    <div class="tn">POST /users<i>body：UserCreateReq</i></div>
    <div class="tn shared">components.schemas<i>UserVO、UserCreateReq 字段说明</i></div>
  </div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 手写 Word 接口文档</b>改了代码忘了改文档<br>前端照着旧文档联调</div>
  <div class="box right"><b>✅ 从 JSON 生成 TS 类型</b>openapi-typescript 一键生成<br>字段变了 TS 直接报错</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>接口说明书的标准格式</td><td>OpenAPI 3</td><td>-</td></tr>
  <tr><td>扫描代码生成说明书</td><td>springdoc-openapi</td><td>-</td></tr>
  <tr><td>展示说明书的网页</td><td>Swagger UI / Knife4j</td><td>Storybook</td></tr>
  <tr><td>运行时读标签</td><td>反射 + 注解</td><td>装饰器元数据</td></tr>
  <tr><td>按说明书生成前端代码</td><td>代码生成</td><td>orval / openapi-typescript</td></tr></table>`,

  55: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>两路一起找</b>，按名次合并，再请"评委"<b>重新排一次</b></div></div>
<div class="meta"><div class="emo">🔎</div><div class="txt">像<b>找人</b>：一个人凭长相找（向量），一个人凭工号找（关键词）。两人都说是他，基本就是他；最后再让认识他的人（重排模型）确认一遍。</div></div>
<h4 class="vt">混合检索的流水线</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">❓</div><b>问题</b><span>E1024 是什么</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🧭</div><b>向量召回</b><span>top 20</span></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔤</div><b>关键词召回</b><span>top 20</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">➕</div><b>RRF 融合</b><span>1/(60+名次)</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">⚖</div><b>重排</b><span>取 top 5</span></div>
</div>
<h4 class="vt">示例评测集的命中率@1</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">向量</span><i style="width:40%;--c:#8b91a5"></i><em>40% · 编号、错误码类问题答不准</em></div>
  <div class="cup"><span class="cup-n">关键词</span><i style="width:60%;--c:#f5b94a"></i><em>60% · 换个说法就找不到</em></div>
  <div class="cup"><span class="cup-n">RRF</span><i style="width:80%;--c:#6c8cff"></i><em>80% · 两路互补</em></div>
  <div class="cup"><span class="cup-n">+重排</span><i style="width:100%;--c:#3ecf8e"></i><em>100% · 纠正融合排错的那一题</em></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 凭感觉说"效果变好了"</b>面试官追问数据就答不上</div>
  <div class="box right"><b>✅ 20 题评测集</b>每一步优化都记命中率和耗时</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>按意思找</td><td>向量检索</td><td>-</td></tr>
  <tr><td>按字面找</td><td>全文检索 / BM25</td><td>Ctrl+F</td></tr>
  <tr><td>按名次合并</td><td>RRF 倒数排名融合</td><td>-</td></tr>
  <tr><td>请评委重新打分</td><td>Rerank 重排</td><td>-</td></tr>
  <tr><td>答案在第一条的比例</td><td>命中率@1</td><td>-</td></tr></table>`,

  56: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">把这周的知识串成<b>一个请求的旅程</b>，能从头讲到尾才算会</div></div>
<div class="meta"><div class="emo">🧳</div><div class="txt">像<b>坐飞机</b>：值机（预检）、安检（Filter）、登机口查票（拦截器）、上飞机（Controller），每一站都能说出在查什么。</div></div>
<h4 class="vt">今天约 2 小时，按顺序走</h4>
<div class="steps">
  <div class="st"><b>10'</b>白纸画出跨域 POST 请求的完整链路</div>
  <div class="st"><b>15'</b>周测 + 复习卡</div>
  <div class="st"><b>15'</b>对照第 50～54 天补漏、记错因</div>
  <div class="st"><b>30'</b>模拟面试：Java 后端八股，有余力再练项目深挖</div>
  <div class="st ok"><b>5'</b>写周复盘，push 到 GitHub</div>
</div>
<h4 class="vt">本周知识地图</h4>
<div class="tree">
  <div class="tn top">🌱 Spring Boot 进阶</div>
  <div class="tk">
    <div class="tn">⚙ 配置<i>优先级、Profile、占位符</i></div>
    <div class="tn">🏗 分层<i>Controller / Service / Mapper</i></div>
    <div class="tn">🚪 两道门<i>Filter、拦截器、CORS</i></div>
    <div class="tn">📁 文件<i>校验、分块、Range</i></div>
    <div class="tn">📘 文档<i>注解 → OpenAPI</i></div>
    <div class="tn shared">🔎 M8<i>RRF + 重排</i></div>
  </div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>合上书自己回想</td><td>检索练习</td></tr>
  <tr><td>把知识串成一条线讲</td><td>请求链路</td></tr>
  <tr><td>面试官顺着你的回答往下问</td><td>追问</td></tr></table>`,

  57: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">建表就是给每一列<b>选对尺寸的格子</b>，选小了装不下，选错了算不准</div></div>
<div class="meta"><div class="emo">🗃</div><div class="txt">像<b>收纳盒</b>：年龄放小格（TINYINT），订单号放长条格（BIGINT），钱放带刻度的量杯（DECIMAL），不能用会"四舍五入"的估算杯（DOUBLE）。</div></div>
<h4 class="vt">常用类型占多大空间</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">TINYINT</span><i style="width:10%;--c:#3ecf8e"></i><em>1 字节 · 状态、年龄、逻辑删除</em></div>
  <div class="cup"><span class="cup-n">INT</span><i style="width:30%;--c:#6c8cff"></i><em>4 字节 · 约 ±21 亿，订单 ID 会不够</em></div>
  <div class="cup"><span class="cup-n">BIGINT</span><i style="width:60%;--c:#b18cff"></i><em>8 字节 · 主键、ID 首选</em></div>
  <div class="cup"><span class="cup-n">DECIMAL</span><i style="width:45%;--c:#f5b94a"></i><em>按位数算 · 金额，精确不丢分</em></div>
  <div class="cup"><span class="cup-n">VARCHAR</span><i style="width:80%;--c:#ff7eb6"></i><em>变长 · n 是字符数，utf8mb4 每字最多 4 字节</em></div>
</div>
<h4 class="vt">三个建表时就埋下的坑</h4>
<div class="traps">
  <div class="trap"><code>CHARSET utf8</code><b>存不了 😀</b><span>它其实是 utf8mb3，最多 3 字节</span></div>
  <div class="trap"><code>price DOUBLE</code><b>0.30000000000000004</b><span>钱要用 DECIMAL(10,2)</span></div>
  <div class="trap"><code>TIMESTAMP</code><b>2038 年</b><span>到期就溢出，一般用 DATETIME</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>格子的种类</td><td>数据类型</td><td>TS 类型</td></tr>
  <tr><td>字符怎么编码成字节</td><td>字符集 utf8mb4</td><td>UTF-8 编码</td></tr>
  <tr><td>精确小数</td><td>DECIMAL(M,D)</td><td>用整数存分</td></tr>
  <tr><td>不允许为空</td><td>NOT NULL</td><td>非可选属性</td></tr>
  <tr><td>超长就报错</td><td>严格模式 sql_mode</td><td>TS strict</td></tr></table>`,

  58: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">WHERE 只留<b>"确定为真"</b>的行，和 NULL 比较的结果是<b>"不知道"</b></div></div>
<div class="meta"><div class="emo">❓</div><div class="txt">像<b>问一个没填年龄的人</b>"你是 28 岁吗"：他没说，你答不了是，也答不了不是。SQL 就把他从两边的结果里都去掉了。</div></div>
<h4 class="vt">NULL 让人意外的三个结果</h4>
<div class="traps">
  <div class="trap"><code>age = NULL</code><b>[ ]</b><span>一行都查不到</span></div>
  <div class="trap ok"><code>age IS NULL</code><b>[3]</b><span>判断 NULL 只能这样写</span></div>
  <div class="trap"><code>age != 28</code><b>[2, 4, 5]</b><span>age 为 NULL 的 3 号也丢了</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>不加括号</h4><div class="sr">北京 OR 上海 AND age&gt;30</div><div class="sr">= 北京 OR (上海 AND age&gt;30)</div><div class="sr bad">结果 [1, 2, 5]，北京的小孩也查出来</div></div>
  <div class="side b"><h4>加括号</h4><div class="sr">(北京 OR 上海) AND age&gt;30</div><div class="sr">先算括号里的</div><div class="sr ok">结果 [2]，符合本意</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ UPDATE 忘写 WHERE</b>UPDATE user SET city='广州';<br>影响 5 行，全表都改了</div>
  <div class="box right"><b>✅ 先查再改</b>SELECT COUNT(*) ... WHERE id = 3;<br>确认 1 行再执行 UPDATE</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>筛选条件</td><td>WHERE</td><td>array.filter</td></tr>
  <tr><td>真 / 假 / 不知道</td><td>三值逻辑</td><td>-</td></tr>
  <tr><td>模糊匹配</td><td>LIKE '熊%'</td><td>startsWith</td></tr>
  <tr><td>标记删除不真删</td><td>逻辑删除 is_deleted</td><td>软删除</td></tr>
  <tr><td>参数和 SQL 分开发</td><td>预编译 #&#123;&#125;</td><td>不拼接 innerHTML</td></tr></table>`,

  59: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">SQL <b>先筛、再分组、最后排序翻页</b>，不是按书写顺序执行</div></div>
<div class="meta"><div class="emo">🧺</div><div class="txt">像<b>分拣快递</b>：先挑出已付款的（WHERE），按收件人分堆（GROUP BY），扔掉太轻的堆（HAVING），按重量排好（ORDER BY），只拿前两堆（LIMIT）。</div></div>
<h4 class="vt">真正的执行顺序</h4>
<div class="steps">
  <div class="st"><b>1</b>FROM orders：拿到 7 行</div>
  <div class="st"><b>2</b>WHERE status = 'PAID'：去掉取消的订单，剩 6 行</div>
  <div class="st"><b>3</b>GROUP BY user：分成 bear、koala、panda、tiger 4 组，每组的 SUM(amount) 这时就能算出</div>
  <div class="st"><b>4</b>HAVING SUM(amount) &gt;= 100：koala 只有 90，被去掉（还没有别名 total）</div>
  <div class="st"><b>5</b>SELECT：输出 user、cnt、total，到这一步才有别名</div>
  <div class="st ok"><b>6</b>ORDER BY total DESC LIMIT 2：在 SELECT 之后，能用别名，结果 panda 300、bear 200</div>
</div>
<h4 class="vt">23 条数据，每页 10 条</h4>
<div class="arr"><span class="al">第 1 页</span><i>1</i><i>2</i><i>…</i><i>10</i><i class="z">LIMIT 0,10</i></div>
<div class="arr"><span class="al">第 3 页</span><i>21</i><i>22</i><i>23</i><i class="z">-</i><i class="z">LIMIT 20,10</i></div>
<div class="pair"><div class="box wrong"><b>❌ LIMIT 1000000, 10</b>先读出 1000010 行<br>再扔掉前 100 万行</div>
  <div class="box right"><b>✅ 游标分页</b>WHERE id &gt; 上一页最后的 id LIMIT 10<br>只读 10 行</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>数个数、求和</td><td>聚合函数 COUNT / SUM</td><td>reduce</td></tr>
  <tr><td>按某列分堆</td><td>GROUP BY</td><td>lodash groupBy</td></tr>
  <tr><td>筛掉不要的堆</td><td>HAVING</td><td>分组后再 filter</td></tr>
  <tr><td>跳过几条取几条</td><td>LIMIT offset, size</td><td>slice</td></tr>
  <tr><td>记住上次看到哪</td><td>游标分页</td><td>无限滚动的 cursor</td></tr></table>`,

  60: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">INNER 只留<b>配上对的</b>，LEFT 让左表<b>一个都不少</b>，没配上的补 NULL</div></div>
<div class="meta"><div class="emo">💃</div><div class="txt">像<b>舞会配对</b>：INNER JOIN 只拍成对的合照；LEFT JOIN 给每个男生都拍一张，没舞伴的旁边留个空位（NULL）。</div></div>
<div class="duo">
  <div class="side a"><h4>INNER JOIN</h4><div class="sr">bear - 101</div><div class="sr">bear - 102</div><div class="sr">panda - 103</div><div class="sr bad">koala 没订单，不出现</div></div>
  <div class="side b"><h4>LEFT JOIN</h4><div class="sr">bear - 120、bear - 50</div><div class="sr">panda - 300</div><div class="sr ok">koala - NULL，保留</div><div class="sr">订单 104 的 user_id=9 找不到用户，不出现</div></div>
</div>
<h4 class="vt">只要金额 ≥ 100 的订单，条件写哪？</h4>
<div class="pair"><div class="box wrong"><b>❌ 写在 WHERE</b>结果 [bear-120, panda-300]<br>koala 被过滤，变成了内连接</div>
  <div class="box right"><b>✅ 写在 ON</b>结果 [bear-120, panda-300, koala-NULL]<br>左表一个不少</div></div>
<div class="traps">
  <div class="trap"><code>忘写 ON</code><b>3 × 4 = 12 行</b><span>笛卡尔积，大表直接卡死</span></div>
  <div class="trap"><code>NOT IN (1, NULL)</code><b>0 行</b><span>子查询有 NULL 就全军覆没，用 NOT EXISTS</span></div>
  <div class="trap ok"><code>关联字段有索引</code><b>12 次 → 3 次</b><span>每行直接到索引上定位</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>两边都有才要</td><td>INNER JOIN</td><td>两个数组取交集合并</td></tr>
  <tr><td>左边全要</td><td>LEFT JOIN</td><td>map 左数组，查不到给 null</td></tr>
  <tr><td>两两组合全列出来</td><td>笛卡尔积</td><td>双重 for 循环</td></tr>
  <tr><td>查询里套查询</td><td>子查询</td><td>先算一个结果再用</td></tr>
  <tr><td>判断"存不存在"</td><td>EXISTS</td><td>array.some</td></tr></table>`,

  61: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">索引是一本<b>排好序的目录</b>，查询从目录跳着找，不用一页页翻</div></div>
<div class="meta"><div class="emo">📖</div><div class="txt">像<b>字典</b>：先翻部首目录，再翻页码，三步找到字。没有目录就只能从第一页翻到最后一页（全表扫描）。</div></div>
<h4 class="vt">B+ 树：矮胖，3 层就能存约 2000 万行</h4>
<div class="tree">
  <div class="tn top">根节点<i>只放 key 和指针，一页能放上千个</i></div>
  <div class="tk">
    <div class="tn">非叶子节点<i>继续往下指</i></div>
    <div class="tn">非叶子节点<i>继续往下指</i></div>
    <div class="tn shared">叶子节点 ⇄ 叶子节点<i>存数据，链表相连，范围查询顺着读</i></div>
  </div>
</div>
<h4 class="vt">联合索引 idx(city, age, name)：从左往右，断了就停（✔ 参与定位，✘ 用不上）</h4>
<div class="arr"><span class="al">全等值</span><i>city ✔</i><i>age ✔</i><i>name ✔</i></div>
<div class="arr"><span class="al">age 范围</span><i>city ✔</i><i>age ✔</i><i class="z">name ✘</i></div>
<div class="arr"><span class="al">跳过 age</span><i>city ✔</i><i class="z">age ✘</i><i class="z">name ✘</i></div>
<div class="arr"><span class="al">没有 city</span><i class="z">city ✘</i><i class="z">age ✘</i><i class="z">name ✘</i></div>
<div class="traps">
  <div class="trap"><code>LEFT(city,1)='北'</code><b>type=ALL</b><span>列上用函数，索引失效</span></div>
  <div class="trap"><code>phone = 138...</code><b>type=ALL</b><span>字符串列和数字比较，隐式转换</span></div>
  <div class="trap ok"><code>SELECT id, age</code><b>Using index</b><span>列都在索引里，不用回表</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>排好序的目录</td><td>B+ 树索引</td><td>Map 按 key 取</td></tr>
  <tr><td>目录里直接夹着整页内容</td><td>聚簇索引（主键）</td><td>-</td></tr>
  <tr><td>拿着页码再翻一次</td><td>回表</td><td>先拿 id 再请求详情</td></tr>
  <tr><td>目录里就有答案</td><td>覆盖索引</td><td>列表接口已带所需字段</td></tr>
  <tr><td>查询计划</td><td>EXPLAIN</td><td>Performance 面板</td></tr></table>`,

  62: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">模型只<b>动嘴</b>决定用哪个工具，<b>动手</b>执行的永远是你的程序</div></div>
<div class="meta"><div class="emo">🧑‍🔧</div><div class="txt">像<b>师傅带徒弟</b>：师傅（模型）说"去量一下尺寸"，徒弟（你的代码）量完报回数字，师傅再说下一步。徒弟要防着师傅一直让他跑腿，最多跑 5 趟。</div></div>
<h4 class="vt">Agent 循环：一轮一轮转，直到直接回答</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🧠</div><b>模型决定</b><span>tool_calls</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">✅</div><b>校验参数</b><span>JSON Schema</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🔧</div><b>执行工具</b><span>加超时</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">📥</div><b>结果回填</b><span>role: tool</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">5</div><b>轮数上限</b><span>防死循环</span></div>
</div>
<div class="sock">
  <div class="sk-c">🔌 tools（JSON Schema 描述）<i>name · description · parameters</i></div>
  <div class="sk-p">
    <div class="sk">📚 search_kb<i>查知识库</i></div>
    <div class="sk">🌐 web_search<i>联网搜索</i></div>
    <div class="sk">🧮 calculator<i>安全计算，不用 eval</i></div>
  </div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 参数错了直接抛异常</b>整个对话中断<br>用户只看到"出错了"</div>
  <div class="box right"><b>✅ 把错误回填给模型</b>"参数 expression 应为 string"<br>下一轮模型自己改对</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>会自己用工具的模型</td><td>Agent</td><td>-</td></tr>
  <tr><td>模型说"我要调这个"</td><td>tool_calls</td><td>dispatch 一个 action</td></tr>
  <tr><td>工具的参数说明书</td><td>JSON Schema</td><td>zod schema</td></tr>
  <tr><td>工具结果塞回对话</td><td>role: tool 消息</td><td>-</td></tr>
  <tr><td>最多转几圈</td><td>max rounds</td><td>重试上限</td></tr></table>`,

  63: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">拿到一条慢 SQL，能<b>一眼说出</b>哪里会扫全表，才算学会了这周</div></div>
<div class="meta"><div class="emo">🩺</div><div class="txt">像<b>医生看片子</b>：EXPLAIN 就是 X 光片，type=ALL 是骨折，Using filesort 是发炎，要能对着片子说出病因和治法。</div></div>
<h4 class="vt">今天约 2 小时，按顺序走</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸回忆</b><span>4 个清单</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>6 道题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>补漏</b><span>有环境就真跑 SQL</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">30'</div><b>模拟面试</b><span>数据库与中间件</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">5'</div><b>记错题</b><span>写周复盘</span></div>
</div>
<h4 class="vt">本周知识地图</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>写对</b>建表规范、CRUD、NULL、AND / OR<i>第 57～58 天</i></div>
  <div class="nb n2"><div class="nl"><b>写全</b>分组、分页、JOIN、子查询<i>第 59～60 天</i></div>
    <div class="nb n3"><div class="nl"><b>写快</b>B+ 树、回表、最左前缀、EXPLAIN<i>第 61 天</i></div></div></div></div></div>
<div class="pair"><div class="box wrong"><b>❌ 慢 SQL</b>WHERE DATE(create_time) = ... OR remark LIKE '%退款%'<br>ORDER BY amount LIMIT 100000, 20</div>
  <div class="box right"><b>✅ 改写方向</b>create_time 用范围条件、去掉左模糊或走全文检索<br>只查需要的列，游标分页</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>合上书自己回想</td><td>检索练习</td></tr>
  <tr><td>SQL 的 X 光片</td><td>EXPLAIN</td></tr>
  <tr><td>额外做了一次排序</td><td>Using filesort</td></tr></table>`,

});
