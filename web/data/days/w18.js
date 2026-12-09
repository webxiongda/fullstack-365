// 第 120～133 天（第 18～19 周：Spring 原理（下）、并发（上））
// 所有 verified: true 的代码都已在 JDK 21 实际运行，output 为真实输出（并发示例只打印 join 之后的确定结论）。
Object.assign(window.DAYS, {
  120: {
    goal: "能说清 Spring Boot 启动时怎么从上百个候选自动配置里挑出该生效的那几个，并用纯 JDK 模拟三种条件注解",
    why: "\"自动装配原理\"是 Spring 面试前三名的高频题；线上\"这个 Bean 怎么没生效 / 怎么被覆盖了\"也全靠它来排查",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>classpath</td><td>运行时去哪些目录和 jar 里找类，像 node_modules 查找范围</td></tr><tr><td>字节码</td><td>.class 文件里给 JVM 执行的指令，类似 JS 打包后的产物</td></tr><tr><td>ASM</td><td>直接读写字节码的库，能只读注解不加载类，像只解析 AST 不执行代码</td></tr><tr><td>DeferredImportSelector</td><td>“延后执行”的导入器：等用户配置都处理完，才导入自动配置类</td></tr><tr><td>actuator</td><td>Boot 的运维端点，如 /actuator/health，像调试面板</td></tr></table>
<p><b>结论</b>：自动装配就三件事。启动时读一份<b>候选清单</b>，逐个用<b>条件注解</b>筛一遍，<b>用户自己定义的 Bean 优先</b>，自动配置只在用户没定义时补位。</p>
<p><b>入口在哪</b>：<code>@SpringBootApplication</code> 是三个注解的组合：</p>
<table>
<tr><th>注解</th><th>作用</th></tr>
<tr><td>@SpringBootConfiguration</td><td>就是 @Configuration，主类本身是配置类</td></tr>
<tr><td>@ComponentScan</td><td>扫描主类所在包及子包的 @Component / @Service 等</td></tr>
<tr><td><b>@EnableAutoConfiguration</b></td><td>通过 <code>@Import(AutoConfigurationImportSelector.class)</code> 导入自动配置类</td></tr>
</table>
<p><b>完整流程</b>：</p>
<ol>
<li><code>AutoConfigurationImportSelector</code> 读取所有 jar 里的 <code>META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports</code>，每行一个类名（Boot 2.7 引入，3.0 起不再从 <code>spring.factories</code> 读自动配置）。</li>
<li>去重，去掉 <code>exclude</code> 指定的类。</li>
<li>用条件注解过滤，先做一轮<b>不加载类</b>的快速过滤（<code>AutoConfigurationImportFilter</code>），剩下的再在注册 Bean 定义时逐个判断。</li>
<li>满足条件的配置类里的 <code>@Bean</code> 方法被注册进容器。</li>
</ol>
<table>
<tr><th>条件注解</th><th>什么时候生效</th><th>典型用途</th></tr>
<tr><td>@ConditionalOnClass</td><td>classpath 上有某个类</td><td>引了 HikariCP 依赖才配数据源</td></tr>
<tr><td>@ConditionalOnMissingBean</td><td>容器里还没有这个类型的 Bean</td><td>用户自己配了就让路</td></tr>
<tr><td>@ConditionalOnProperty</td><td>配置项等于某个值</td><td><code>ai.enabled=true</code> 才开启</td></tr>
<tr><td>@ConditionalOnBean</td><td>容器里已经有某个 Bean</td><td>有 DataSource 才配 JdbcTemplate</td></tr>
<tr><td>@ConditionalOnWebApplication</td><td>当前是 Web 应用</td><td>只在 Web 环境配 MVC</td></tr>
</table>
<pre>// 真实的自动配置类长这样（参考）
@AutoConfiguration
@ConditionalOnClass({ DataSource.class, EmbeddedDatabaseType.class })
@EnableConfigurationProperties(DataSourceProperties.class)
public class DataSourceAutoConfiguration {
    @Bean
    @ConditionalOnMissingBean
    public DataSource dataSource(DataSourceProperties props) { ... }
}</pre>
<ul>
<li><b>为什么类不存在也不报错</b>：<code>@ConditionalOnClass</code> 里写的类没在 classpath 上，按理加载注解就会 ClassNotFoundException。Spring 读配置类时用 ASM 直接解析字节码里的注解元数据，拿到的是类名字符串，不会真去加载那个类。人话：Spring 只是把注解里的类名当成字符串读出来看一眼，像用 AST 读 import 语句却不真的执行 import，所以类不存在也不会抛异常。本例用 <code>Class.forName</code> 判断，思路一样。</li>
<li><b>为什么用户的 Bean 一定优先</b>：<code>AutoConfigurationImportSelector</code> 是 <code>DeferredImportSelector</code>，等用户所有配置类都处理完才处理自动配置，这时 <code>@ConditionalOnMissingBean</code> 已经能看到用户的 Bean。</li>
<li><b>怎么排查</b>：启动加 <code>--debug</code> 或配置 <code>debug=true</code>，日志里会打印 CONDITIONS EVALUATION REPORT，分 Positive matches（生效）和 Negative matches（没生效及原因）。也可以看 <code>/actuator/conditions</code>。</li>
<li><b>前端类比</b>：像 <code>@babel/preset-env</code> 根据 browserslist 决定加哪些 polyfill，或者 Nuxt 检测到装了某个模块就自动注册。区别是 Spring 的判断条件写在注解上，而且允许你随时覆盖。</li>
</ul>
<p><b>面试这样答：</b>@SpringBootApplication 里的 @EnableAutoConfiguration 通过 @Import 引入 AutoConfigurationImportSelector，它读取各个 jar 里 AutoConfiguration.imports 文件列出的候选配置类，去重和排除后，用 @ConditionalOnClass、@ConditionalOnMissingBean、@ConditionalOnProperty 等条件注解过滤，满足条件的才注册 Bean。因为它是 DeferredImportSelector，在用户配置之后处理，所以用户自定义的 Bean 优先。排查时开 debug 看条件评估报告。</p>`,
    code: { file: "AutoConfigDemo.java", verified: true, src: "import java.lang.annotation.*;\nimport java.util.*;\n\npublic class AutoConfigDemo {\n    // 模拟 Spring Boot 的三个条件注解：运行时保留，启动时用反射读取\n    @Retention(RetentionPolicy.RUNTIME) @interface ConditionalOnClass { String value(); }\n    @Retention(RetentionPolicy.RUNTIME) @interface ConditionalOnMissingBean { String value(); }\n    @Retention(RetentionPolicy.RUNTIME) @interface ConditionalOnProperty { String name(); String havingValue(); }\n\n    // 候选自动配置类：真实项目里写在 AutoConfiguration.imports 文件里\n    @ConditionalOnClass(\"javax.sql.DataSource\") @ConditionalOnMissingBean(\"dataSource\")\n    static class DataSourceAutoConfig { String bean() { return \"dataSource\"; } }\n\n    @ConditionalOnClass(\"redis.clients.jedis.Jedis\")\n    static class RedisAutoConfig { String bean() { return \"redisTemplate\"; } }\n\n    @ConditionalOnClass(\"java.net.http.HttpClient\") @ConditionalOnProperty(name = \"ai.enabled\", havingValue = \"true\")\n    static class AiAutoConfig { String bean() { return \"chatClient\"; } }\n\n    @ConditionalOnClass(\"java.util.concurrent.Executor\") @ConditionalOnMissingBean(\"taskExecutor\")\n    static class ExecutorAutoConfig { String bean() { return \"taskExecutor\"; } }\n\n    // 检查 classpath 上有没有这个类，有才说明引入了对应依赖\n    static boolean onClasspath(String cls) {\n        try { Class.forName(cls, false, AutoConfigDemo.class.getClassLoader()); return true; }\n        catch (ClassNotFoundException e) { return false; }\n    }\n\n    // 按顺序判断条件，返回 null 表示全部满足，否则返回不满足的原因\n    static String check(Class<?> c, Set<String> beans, Map<String, String> props) {\n        var oc = c.getAnnotation(ConditionalOnClass.class);\n        if (oc != null && !onClasspath(oc.value())) return \"缺少类 \" + oc.value();\n        var op = c.getAnnotation(ConditionalOnProperty.class);\n        if (op != null && !op.havingValue().equals(props.get(op.name()))) return \"配置 \" + op.name() + \" 不是 \" + op.havingValue();\n        var mb = c.getAnnotation(ConditionalOnMissingBean.class);\n        if (mb != null && beans.contains(mb.value())) return \"用户已定义 \" + mb.value();\n        return null;\n    }\n\n    public static void main(String[] args) throws Exception {\n        // 用户自己写的 @Bean 先注册，所以自动配置要\"让路\"\n        Set<String> beans = new LinkedHashSet<>(List.of(\"taskExecutor\"));\n        Map<String, String> props = Map.of(\"ai.enabled\", \"false\"); // 相当于 application.yml\n        List<Class<?>> candidates = List.of(DataSourceAutoConfig.class, RedisAutoConfig.class,\n                AiAutoConfig.class, ExecutorAutoConfig.class);\n        for (Class<?> c : candidates) {\n            String reason = check(c, beans, props);\n            if (reason == null) {\n                Object cfg = c.getDeclaredConstructor().newInstance();\n                String bean = (String) c.getDeclaredMethod(\"bean\").invoke(cfg);\n                beans.add(bean);\n                System.out.println(\"✅ \" + c.getSimpleName() + \" 生效，注册 \" + bean);\n            } else {\n                System.out.println(\"⏭ \" + c.getSimpleName() + \" 跳过：\" + reason);\n            }\n        }\n        System.out.println(\"最终容器里的 Bean：\" + beans);\n    }\n}", run: "java AutoConfigDemo.java", output: "✅ DataSourceAutoConfig 生效，注册 dataSource\n⏭ RedisAutoConfig 跳过：缺少类 redis.clients.jedis.Jedis\n⏭ AiAutoConfig 跳过：配置 ai.enabled 不是 true\n⏭ ExecutorAutoConfig 跳过：用户已定义 taskExecutor\n最终容器里的 Bean：[taskExecutor, dataSource]" },
    quiz: [
      { code: "项目里没引 Redis 依赖，RedisAutoConfiguration 上有 @ConditionalOnClass(RedisOperations.class)。启动时会怎样？", opts: ["抛 ClassNotFoundException 启动失败","这个自动配置被跳过，正常启动","自动下载 Redis 依赖"], ans: 1, explain: "Spring 用 ASM 读注解元数据，拿到的是类名字符串，类不存在就判定条件不满足，跳过。" },
      { code: "你自己写了一个 @Bean DataSource，Spring Boot 还会再创建默认的 HikariDataSource 吗？", opts: ["会，容器里有两个 DataSource","不会，@ConditionalOnMissingBean 发现已有就让路","启动报错 Bean 重复"], ans: 1, explain: "自动配置在用户配置之后处理，条件注解能看到你的 Bean。" },
      { code: "Spring Boot 3.x 从哪里读取自动配置类清单？", opts: ["META-INF/spring.factories 的 EnableAutoConfiguration 键","META-INF/spring/...AutoConfiguration.imports","application.yml"], ans: 1, explain: "2.7 引入 imports 文件，3.0 起自动配置只从 imports 文件读。spring.factories 仍用于其他扩展点。" },
      { code: "想知道某个自动配置为什么没生效，最快的办法？", opts: ["在源码里打断点一个个看","配置 debug=true 看 CONDITIONS EVALUATION REPORT","重装依赖"], ans: 1, explain: "报告里 Negative matches 会写清是哪个条件没满足。" },
    ],
    recall: [
      ["Spring Boot 自动装配原理（一句话）？","@EnableAutoConfiguration 导入 AutoConfigurationImportSelector，读 AutoConfiguration.imports 里的候选类，按条件注解筛选后注册 Bean。"],
      ["为什么用户自定义的 Bean 能覆盖自动配置？","自动配置是 DeferredImportSelector，在用户配置之后处理；配合 @ConditionalOnMissingBean，发现已有就不再创建。"],
      ["@ConditionalOnClass 的类不在 classpath 上为什么不报错？","Spring 用 ASM 读字节码里的注解元数据，只拿类名字符串，不会真的加载这个类。"],
    ],
    task: "在 <code>AutoConfigDemo.java</code> 上改：① 新增 <code>@ConditionalOnBean</code> 注解和一个 <code>JdbcTemplateAutoConfig</code>，要求容器里已有 <code>dataSource</code> 才生效；② 把它放在候选列表<b>第一个</b>，运行看结果，再放到 DataSourceAutoConfig 后面运行一次。用一句话写下你发现的\"顺序问题\"，以及 Spring 是怎么用 <code>@AutoConfigureAfter</code> 解决的。",
    ai: "我刚学了 Spring Boot 自动装配。请扮演面试官，从\"@SpringBootApplication 做了什么\"开始，一层层追问到 DeferredImportSelector、条件注解的判断时机、怎么排查自动配置没生效。一次只问一个问题，我答完你再点评和追问，不要直接给答案。",
  },

  121: {
    goal: "能独立写出一个自定义 Starter：配置属性类、自动配置类、imports 清单，并理解它和 JDK SPI 的关系",
    why: "大厂内部的日志、鉴权、监控组件基本都做成 Starter；面试问\"自动装配\"后常追问\"你自己写过 Starter 吗\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>pom</td><td>pom.xml，Maven 的项目和依赖清单，相当于 package.json</td></tr><tr><td>Maven 模块</td><td>一个 pom.xml 一个模块，多模块像 pnpm workspace 子包</td></tr><tr><td>&lt;optional&gt;</td><td>可选依赖：自己编译时用，不会传递给使用方，使用方要用得自己引</td></tr><tr><td>类名里的 $</td><td>写法是“外部类$嵌套类”，JVM 给嵌套类起的真实名字</td></tr><tr><td>JDBC</td><td>Java 访问数据库的标准接口，各数据库厂商提供驱动 jar 实现它</td></tr></table>
<p><b>结论</b>：Starter 就是"<b>引一个依赖，零代码就能用</b>"的打包方式。里面放三样东西：<b>配置属性类</b>（读 yml）、<b>自动配置类</b>（带条件地注册 Bean）、<b>imports 清单</b>（告诉 Spring Boot 有哪些自动配置类）。</p>
<p><b>模块结构</b>（官方推荐拆两个模块，小项目合成一个也行）：</p>
<pre>bear-sms-spring-boot-starter/          ← 空壳，只在 pom 里聚合依赖
bear-sms-spring-boot-autoconfigure/
  src/main/java/.../SmsProperties.java
  src/main/java/.../SmsAutoConfiguration.java
  src/main/resources/META-INF/spring/
      org.springframework.boot.autoconfigure.AutoConfiguration.imports</pre>
<p>命名约定：官方叫 <code>spring-boot-starter-xxx</code>，第三方叫 <code>xxx-spring-boot-starter</code>，不要占用官方前缀。</p>
<pre>@ConfigurationProperties(prefix = "bear.sms")
public class SmsProperties {
    private String sign = "默认签名";      // 默认值直接写在字段上
    private int timeoutMs = 3000;
    // getter / setter
}

@AutoConfiguration
@EnableConfigurationProperties(SmsProperties.class)
@ConditionalOnProperty(prefix = "bear.sms", name = "enabled", havingValue = "true", matchIfMissing = true)
public class SmsAutoConfiguration {
    @Bean
    @ConditionalOnMissingBean            // 用户自己定义了就让路
    public SmsClient smsClient(SmsProperties p) { return new DefaultSmsClient(p); }
}

# AutoConfiguration.imports 文件内容，一行一个
com.bear.sms.SmsAutoConfiguration</pre>
<p><b>和 JDK SPI 的关系</b>：SPI（Service Provider Interface）是"接口在 A 包定义，实现由别的 jar 提供，运行时按约定的文件去发现"。JDK 的 <code>ServiceLoader</code> 读 <code>META-INF/services/接口全名</code>，JDBC 驱动就是这样被发现的：从 JDBC 4.0（JDK 6）起，驱动 jar 里带一个 <code>META-INF/services/java.sql.Driver</code> 文件，内容是驱动类名，<code>DriverManager</code> 初始化时用 ServiceLoader 读到它并自动注册，所以不用再手写 <code>Class.forName("com.mysql.cj.jdbc.Driver")</code>。Spring Boot 的 imports 文件是同一个思路，多了条件筛选。</p>
<table>
<tr><th></th><th>JDK ServiceLoader</th><th>Spring Boot imports</th></tr>
<tr><td>清单位置</td><td>META-INF/services/接口全名</td><td>META-INF/spring/...AutoConfiguration.imports</td></tr>
<tr><td>加载方式</td><td>遍历时逐个实例化全部实现</td><td>先按条件筛选，只注册满足的</td></tr>
<tr><td>能否覆盖</td><td>不能，全部加载</td><td>@ConditionalOnMissingBean 让用户覆盖</td></tr>
<tr><td>典型例子</td><td>JDBC Driver、SLF4J 绑定</td><td>所有 spring-boot-starter-*</td></tr>
</table>
<ul>
<li><b>自动配置类不要被 @ComponentScan 扫到</b>：否则它会被当成普通配置类提前处理，用户 Bean 还没注册，<code>@ConditionalOnMissingBean</code> 判断就不准。所以包名不要放在使用方的扫描路径下。</li>
<li><b>IDE 提示</b>：加 <code>spring-boot-configuration-processor</code> 依赖，编译时生成 <code>spring-configuration-metadata.json</code>，使用方写 yml 时就有补全。</li>
<li><b>依赖要克制</b>：可选的第三方库标 <code>&lt;optional&gt;true&lt;/optional&gt;</code>，配合 <code>@ConditionalOnClass</code>，不强塞给使用方。</li>
<li><b>前端类比</b>：像 <code>eslint-config-xxx</code> 这种共享配置包，装上就生效，项目里写同名规则就覆盖它。</li>
</ul>
<p><b>面试这样答：</b>我写过一个短信 Starter。拆成 starter 和 autoconfigure 两个模块：配置属性类用 @ConfigurationProperties 绑定 bear.sms 前缀并给默认值；自动配置类用 @AutoConfiguration 加条件注解，Bean 方法上加 @ConditionalOnMissingBean 让使用方能覆盖；最后在 META-INF/spring 下的 AutoConfiguration.imports 里登记类名。它和 JDK SPI 是同一个思路，都是按约定文件发现实现，区别是 Spring 多了条件筛选和可覆盖。</p>`,
    code: { file: "StarterDemo.java", verified: true, src: "import java.util.*;\n\npublic class StarterDemo {\n    // ===== starter 里提供的东西 =====\n    // 配置属性类：相当于 @ConfigurationProperties(prefix = \"bear.sms\")，带默认值\n    record SmsProperties(String sign, int timeoutMs, boolean enabled) {\n        static SmsProperties bind(Map<String, String> env) {\n            return new SmsProperties(\n                    env.getOrDefault(\"bear.sms.sign\", \"默认签名\"),\n                    Integer.parseInt(env.getOrDefault(\"bear.sms.timeout-ms\", \"3000\")),\n                    Boolean.parseBoolean(env.getOrDefault(\"bear.sms.enabled\", \"true\")));\n        }\n    }\n    interface SmsClient { String send(String phone, String text); }\n\n    // starter 默认提供的实现\n    static class DefaultSmsClient implements SmsClient {\n        final SmsProperties p;\n        DefaultSmsClient(SmsProperties p) { this.p = p; }\n        public String send(String phone, String text) {\n            return \"【\" + p.sign() + \"】\" + text + \" -> \" + phone + \"（超时 \" + p.timeoutMs() + \"ms）\";\n        }\n    }\n\n    // 自动配置类：enabled=true 且用户没自己定义 SmsClient 时才注册默认实现\n    public static class SmsAutoConfiguration {\n        void register(Map<String, Object> ctx, Map<String, String> env) {\n            SmsProperties p = SmsProperties.bind(env);\n            if (!p.enabled()) { System.out.println(\"  bear.sms.enabled=false，不装配\"); return; }\n            if (ctx.containsKey(\"smsClient\")) { System.out.println(\"  用户已定义 smsClient，默认实现让路\"); return; }\n            ctx.put(\"smsClient\", new DefaultSmsClient(p));\n            System.out.println(\"  注册默认 smsClient，签名=\" + p.sign());\n        }\n    }\n\n    // starter jar 里的 META-INF/spring/...AutoConfiguration.imports 文件内容（一行一个类名）\n    static final String IMPORTS_FILE = \"# 自动配置清单\\nStarterDemo$SmsAutoConfiguration\\n\";\n\n    // ===== Spring Boot 启动时做的事：读清单 → 按类名反射加载 → 执行装配 =====\n    static Map<String, Object> boot(Map<String, Object> userBeans, Map<String, String> env) throws Exception {\n        Map<String, Object> ctx = new LinkedHashMap<>(userBeans); // 用户 Bean 先注册\n        for (String line : IMPORTS_FILE.split(\"\\n\")) {\n            if (line.isBlank() || line.startsWith(\"#\")) continue;\n            Class<?> c = Class.forName(line.trim());               // 和 ServiceLoader 一样按名字加载\n            Object cfg = c.getDeclaredConstructor().newInstance();\n            System.out.println(\"加载自动配置 \" + c.getSimpleName());\n            ((SmsAutoConfiguration) cfg).register(ctx, env);\n        }\n        return ctx;\n    }\n\n    public static void main(String[] args) throws Exception {\n        System.out.println(\"场景 1：只引入依赖，配了签名\");\n        var ctx1 = boot(Map.of(), Map.of(\"bear.sms.sign\", \"白熊科技\"));\n        System.out.println(((SmsClient) ctx1.get(\"smsClient\")).send(\"138****5678\", \"验证码 1234\"));\n\n        System.out.println(\"场景 2：用户自己写了 SmsClient\");\n        SmsClient mine = (phone, text) -> \"自定义通道发送：\" + text;\n        var ctx2 = boot(Map.of(\"smsClient\", mine), Map.of());\n        System.out.println(((SmsClient) ctx2.get(\"smsClient\")).send(\"138****5678\", \"验证码 5678\"));\n\n        System.out.println(\"场景 3：配置关闭\");\n        var ctx3 = boot(Map.of(), Map.of(\"bear.sms.enabled\", \"false\"));\n        System.out.println(\"容器里有 smsClient：\" + ctx3.containsKey(\"smsClient\"));\n    }\n}", run: "java StarterDemo.java", output: "场景 1：只引入依赖，配了签名\n加载自动配置 SmsAutoConfiguration\n  注册默认 smsClient，签名=白熊科技\n【白熊科技】验证码 1234 -> 138****5678（超时 3000ms）\n场景 2：用户自己写了 SmsClient\n加载自动配置 SmsAutoConfiguration\n  用户已定义 smsClient，默认实现让路\n自定义通道发送：验证码 5678\n场景 3：配置关闭\n加载自动配置 SmsAutoConfiguration\n  bear.sms.enabled=false，不装配\n容器里有 smsClient：false" },
    quiz: [
      { code: "第三方 Starter 应该怎么命名？", opts: ["spring-boot-starter-sms","sms-spring-boot-starter","starter-sms-spring"], ans: 1, explain: "spring-boot-starter-* 前缀留给官方，第三方把名字放前面。" },
      { code: "Starter 的自动配置类放在了使用方 @ComponentScan 能扫到的包里，会有什么问题？", opts: ["没影响","被当成普通配置类提前处理，@ConditionalOnMissingBean 可能判断不准","启动直接报错"], ans: 1, explain: "自动配置要在用户配置之后处理，被扫描就打乱了顺序。" },
      { code: "JDBC 4.0 之后不用写 Class.forName(\"com.mysql.cj.jdbc.Driver\") 也能连数据库，靠的是？", opts: ["Spring 自动装配","JDK SPI：DriverManager 用 ServiceLoader 读 META-INF/services/java.sql.Driver","JVM 内置了 MySQL 驱动"], ans: 1, explain: "驱动 jar 里登记了实现类，DriverManager 初始化时自动发现。" },
      { code: "使用方的 yml 写了 bear.sms.sign: 白熊科技，但没写 timeout-ms，SmsProperties.timeoutMs 是多少？", opts: ["0","3000（字段默认值）","null"], ans: 1, explain: "没配置的属性保留字段上的默认值，这也是 Starter \"开箱即用\"的关键。" },
    ],
    recall: [
      ["一个 Starter 里有哪几样东西？","配置属性类（@ConfigurationProperties）、自动配置类（@AutoConfiguration + 条件注解）、META-INF/spring 下的 AutoConfiguration.imports 清单。"],
      ["Spring Boot 自动配置和 JDK SPI 的区别？","都是按约定文件发现实现类；SPI 会加载全部实现，Spring Boot 先按条件筛选，并允许用户用自己的 Bean 覆盖。"],
    ],
    task: "在 <code>StarterDemo.java</code> 上加一个 <code>bear.sms.channel</code> 配置：值为 <code>aliyun</code> 时注册 <code>AliyunSmsClient</code>，值为 <code>tencent</code> 时注册 <code>TencentSmsClient</code>，不配时默认阿里云。写 3 个场景验证，并在注释里写出真实 Starter 里你会用哪个条件注解实现（提示：<code>havingValue</code> + <code>matchIfMissing</code>）。",
    ai: "我准备在面试里讲\"我写过一个短信 Starter\"。请扮演面试官深挖：为什么拆两个模块、怎么让使用方覆盖、配置提示怎么做、和 JDK SPI 有什么区别、版本冲突怎么处理。一次只问一个，我回答后你点评哪里讲得不够具体，不要替我回答。",
  },

  122: {
    goal: "能画出一个 HTTP 请求在 Spring MVC 里从 DispatcherServlet 到返回 JSON 的完整流程，分清过滤器和拦截器",
    why: "MVC 流程是 Spring 面试必考的流程题；鉴权、日志、traceId 放在哪一层，靠的就是这张流程图",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Servlet</td><td>Java 处理 HTTP 请求的标准接口，像 Node 的请求处理函数</td></tr><tr><td>Tomcat</td><td>实现 Servlet 规范的 Web 服务器，Spring Boot 默认内嵌</td></tr><tr><td>JSP</td><td>老式的服务端 HTML 模板，类似 EJS，前后端分离后基本不用</td></tr><tr><td>ViewResolver</td><td>把 Controller 返回的视图名解析成模板文件，返回 JSON 时用不到</td></tr></table>
<p><b>结论</b>：所有请求都先进 <b>DispatcherServlet</b>（前端控制器），它自己不干活，只负责调度：找处理器、找适配器、调拦截器、处理异常、写响应。</p>
<p><b>一次请求的完整流程</b>（前后端分离、返回 JSON 的场景）：</p>
<table>
<tr><th>步骤</th><th>组件</th><th>做什么</th></tr>
<tr><td>0</td><td>Filter 链</td><td>Servlet 容器（Tomcat）层面，进 DispatcherServlet 之前，如 CORS、编码、Spring Security</td></tr>
<tr><td>1</td><td>HandlerMapping</td><td>按 URL 和请求方法找到 Controller 方法，返回 HandlerExecutionChain（处理器 + 拦截器列表）</td></tr>
<tr><td>2</td><td>HandlerAdapter</td><td>找一个能调用这个处理器的适配器，注解方法用 RequestMappingHandlerAdapter</td></tr>
<tr><td>3</td><td>Interceptor.preHandle</td><td>按顺序执行，返回 false 就直接结束（常用于登录校验）</td></tr>
<tr><td>4</td><td>ArgumentResolver</td><td>解析参数：@RequestParam、@PathVariable，@RequestBody 用 HttpMessageConverter 把 JSON 转成对象</td></tr>
<tr><td>5</td><td>调用 Controller</td><td>执行业务方法</td></tr>
<tr><td>6</td><td>ReturnValueHandler</td><td>@ResponseBody 的返回值交给 Jackson（MappingJackson2HttpMessageConverter）写成 JSON</td></tr>
<tr><td>7</td><td>Interceptor.postHandle</td><td>倒序执行，只在没有异常时调用</td></tr>
<tr><td>8</td><td>HandlerExceptionResolver</td><td>出异常时处理，@ControllerAdvice + @ExceptionHandler 就在这里生效</td></tr>
<tr><td>9</td><td>Interceptor.afterCompletion</td><td>倒序执行，无论成败都执行，适合清理 ThreadLocal</td></tr>
</table>
<p>传统 JSP 项目在第 7 步后还有 ViewResolver 解析视图、渲染页面，前后端分离时这一步跳过。</p>
<pre>// 核心源码骨架（DispatcherServlet.doDispatch，简化）
HandlerExecutionChain chain = getHandler(request);          // 1
HandlerAdapter ha = getHandlerAdapter(chain.getHandler());  // 2
if (!chain.applyPreHandle(request, response)) return;       // 3
mv = ha.handle(request, response, chain.getHandler());      // 4 5 6
chain.applyPostHandle(request, response, mv);               // 7
processDispatchResult(...);  // 8 异常处理 + 9 afterCompletion</pre>
<table>
<tr><th></th><th>Filter 过滤器</th><th>Interceptor 拦截器</th></tr>
<tr><td>属于</td><td>Servlet 规范，Tomcat 管</td><td>Spring MVC，Spring 管</td></tr>
<tr><td>位置</td><td>DispatcherServlet 之外</td><td>DispatcherServlet 之内</td></tr>
<tr><td>能拿到</td><td>原始 request / response</td><td>还能拿到要执行的 Handler 方法</td></tr>
<tr><td>典型用途</td><td>CORS、编码、Spring Security</td><td>登录校验、接口权限注解、耗时统计</td></tr>
</table>
<ul>
<li><b>常见坑</b>：想在 postHandle 里改 JSON 响应体，发现改不了。因为第 6 步已经把 JSON 写进响应了。要改响应体用 <code>ResponseBodyAdvice</code>，统一返回体就是这么做的。</li>
<li><b>为什么要适配器</b>：处理器有多种形态（注解方法、实现 Controller 接口的类、HttpRequestHandler），DispatcherServlet 不想写一堆 if-else，就让适配器负责"怎么调用"。</li>
<li><b>前端类比</b>：Filter 像 Nginx 层的规则，Interceptor 像 Koa / Express 的中间件，HandlerMapping 像前端路由表，ArgumentResolver 像 <code>express.json()</code> 解析 body。</li>
</ul>
<p><b>preHandle 返回 false 是什么样</b>：示例代码里 preHandle 只记了个名字。真实的登录拦截器这样拦下请求：</p>
<pre>public class LoginInterceptor implements HandlerInterceptor {
    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse resp, Object handler) {
        if (req.getHeader("Authorization") == null) {
            resp.setStatus(401);   // 自己写好响应
            return false;          // 拦下：Controller、postHandle 都不执行
        }
        return true;               // 放行，继续下一个拦截器
    }
}</pre>
<p>返回 false 后，排在它前面、已经放行的拦截器仍会倒序执行 afterCompletion，方便它们清理资源。</p>
<p><b>面试这样答：</b>请求先经过 Tomcat 的 Filter 链，进入 DispatcherServlet。它先用 HandlerMapping 按 URL 找到处理器和拦截器链，再找到对应的 HandlerAdapter；执行拦截器 preHandle 后，适配器用参数解析器解析参数、调用 Controller，返回值通过 HttpMessageConverter 写成 JSON；然后执行 postHandle，出异常时由 HandlerExceptionResolver 处理，也就是 @ControllerAdvice，最后无论成败都执行 afterCompletion。Filter 在 Servlet 层，拦截器在 Spring 层，能拿到处理器方法。</p>`,
    code: { file: "MiniDispatcher.java", verified: true, src: "import java.lang.annotation.*;\nimport java.lang.reflect.*;\nimport java.util.*;\n\npublic class MiniDispatcher {\n    @Retention(RetentionPolicy.RUNTIME) @interface GetMapping { String value(); }\n    record Request(String path, Map<String, String> params) {}\n\n    // 业务 Controller：和 Spring 写法一样，只管业务\n    public static class UserController {\n        @GetMapping(\"/user\") public Map<String, Object> get(Integer id) {\n            if (id == 404) throw new NoSuchElementException(\"用户不存在\");\n            return Map.of(\"id\", id, \"name\", \"Bear\");\n        }\n        @GetMapping(\"/ping\") public String ping() { return \"pong\"; }\n    }\n\n    // HandlerMapping：启动时扫描注解，建立 路径 -> 方法 的映射表\n    static final Map<String, Method> mapping = new TreeMap<>();\n    static final Object controller = new UserController();\n    static {\n        for (Method m : UserController.class.getDeclaredMethods()) {\n            GetMapping gm = m.getAnnotation(GetMapping.class);\n            if (gm != null) mapping.put(gm.value(), m);\n        }\n    }\n\n    // HandlerAdapter：把请求参数转换成方法需要的类型（真实 Spring 用 ArgumentResolver）\n    static Object[] resolveArgs(Method m, Request req) {\n        Parameter[] ps = m.getParameters();\n        Object[] args = new Object[ps.length];\n        for (int i = 0; i < ps.length; i++) {\n            String raw = req.params().get(\"id\");                       // 演示：只解析 id 参数\n            if (raw == null) throw new IllegalArgumentException(\"缺少参数 id\");\n            args[i] = Integer.valueOf(raw);                             // 转换失败抛 NumberFormatException\n        }\n        return args;\n    }\n\n    // DispatcherServlet.doDispatch：所有请求都走这一个入口\n    static String dispatch(Request req) {\n        Method handler = mapping.get(req.path());                         // 1. HandlerMapping 找 Handler\n        if (handler == null) return \"404 Not Found\";\n        List<String> trace = new ArrayList<>(List.of(\"preHandle\"));      // 2. 拦截器前置（返回 false 可直接拦下）\n        String resp;\n        try {\n            Object result = handler.invoke(controller, resolveArgs(handler, req)); // 3. 适配器解析参数并调用\n            trace.add(\"postHandle\");                                      // 4. 拦截器后置（只有成功才执行）\n            resp = \"200 \" + toJson(result);                               // 5. 消息转换器写 JSON\n        } catch (InvocationTargetException e) {                           // 6. 异常解析器统一处理\n            resp = \"500 \" + e.getCause().getMessage();\n        } catch (IllegalArgumentException e) {\n            resp = \"400 参数错误：\" + e.getMessage();\n        } catch (IllegalAccessException e) {\n            resp = \"500 \" + e.getMessage();\n        } finally {\n            trace.add(\"afterCompletion\");                                  // 无论成败都执行，适合清理 ThreadLocal\n        }\n        return resp + \" \" + trace;\n    }\n\n    // 简化版 Jackson：Map 转 JSON，字段按字母排序保证输出稳定\n    static String toJson(Object o) {\n        if (!(o instanceof Map<?, ?> m)) return \"\\\"\" + o + \"\\\"\";\n        StringJoiner sj = new StringJoiner(\",\", \"{\", \"}\");\n        new TreeMap<>(m).forEach((k, v) -> sj.add(\"\\\"\" + k + \"\\\":\" + (v instanceof String ? \"\\\"\" + v + \"\\\"\" : v)));\n        return sj.toString();\n    }\n\n    public static void main(String[] args) {\n        System.out.println(\"映射表：\" + mapping.keySet());\n        System.out.println(dispatch(new Request(\"/user\", Map.of(\"id\", \"7\"))));\n        System.out.println(dispatch(new Request(\"/ping\", Map.of())));\n        System.out.println(dispatch(new Request(\"/user\", Map.of(\"id\", \"abc\"))));\n        System.out.println(dispatch(new Request(\"/user\", Map.of(\"id\", \"404\"))));\n        System.out.println(dispatch(new Request(\"/order\", Map.of())));\n    }\n}", run: "java MiniDispatcher.java", output: "映射表：[/ping, /user]\n200 {\"id\":7,\"name\":\"Bear\"} [preHandle, postHandle, afterCompletion]\n200 \"pong\" [preHandle, postHandle, afterCompletion]\n400 参数错误：For input string: \"abc\" [preHandle, afterCompletion]\n500 用户不存在 [preHandle, afterCompletion]\n404 Not Found" },
    quiz: [
      { code: "preHandle 返回 false，Controller 方法还会执行吗？", opts: ["会","不会，请求直接结束","会，但不写响应"], ans: 1, explain: "preHandle 返回 false 表示拦下，后面的处理器都不执行，一般会自己写 401 响应。" },
      { code: "Controller 抛了异常，下面哪个拦截器方法一定不会执行？", opts: ["preHandle","postHandle","afterCompletion"], ans: 1, explain: "postHandle 只在正常返回时执行；afterCompletion 无论成败都执行。" },
      { code: "想给所有接口的 JSON 响应统一包一层 {code, data, msg}，应该用？", opts: ["Interceptor.postHandle","ResponseBodyAdvice","Filter 里改 response"], ans: 1, explain: "@ResponseBody 的内容在 postHandle 之前就写出去了，ResponseBodyAdvice 在写出之前调用。" },
      { code: "Spring Security 的鉴权逻辑在哪一层？", opts: ["HandlerInterceptor","Servlet Filter 链","HandlerAdapter"], ans: 1, explain: "Spring Security 是一组 Filter，通过 DelegatingFilterProxy 挂进 Servlet 容器，在 DispatcherServlet 之前执行。" },
    ],
    recall: [
      ["Spring MVC 处理一个请求的主要步骤？","Filter → DispatcherServlet → HandlerMapping 找处理器 → HandlerAdapter → preHandle → 参数解析 → Controller → 消息转换器写 JSON → postHandle → 异常处理 → afterCompletion。"],
      ["Filter 和 Interceptor 的区别？","Filter 属于 Servlet 规范，在 DispatcherServlet 外面；Interceptor 属于 Spring MVC，在里面，能拿到要执行的处理器方法。"],
      ["为什么 postHandle 改不了 JSON 响应体？","@ResponseBody 的返回值在 postHandle 之前已经被消息转换器写入响应，要改用 ResponseBodyAdvice。"],
    ],
    task: "在 <code>MiniDispatcher.java</code> 上加一个\"登录拦截器\"：请求参数里没有 <code>token</code> 时 preHandle 返回 false，响应 <code>401 未登录</code>，而且不执行 Controller。再加一个 <code>/user</code> 请求不带 token 的测试用例，确认 trace 里只有 preHandle 和 afterCompletion 吗？（想想真实 Spring 里 preHandle 返回 false 时 afterCompletion 会不会执行，查源码 <code>applyPreHandle</code> 确认。）",
    ai: "我在学 Spring MVC 的请求处理流程。请给我一个场景：一个带 @RequestBody 的 POST 接口返回了 400，让我按 DispatcherServlet 的流程推理可能卡在哪一步。你一次给一条线索（日志、配置、代码片段），我说出判断后你再点评，不要直接告诉我答案。",
  },

  123: {
    goal: "能说出 Spring 里至少 6 种设计模式分别用在哪、解决什么问题，并能在项目里用\"策略 + Map 注入\"消灭 if-else",
    why: "\"Spring 用了哪些设计模式\"是高频题，答得好能体现你读过源码；策略模式也是业务代码里最实用的重构手段",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>SqlSessionFactory</td><td>MyBatis 的会话工厂，用它开数据库会话，由 FactoryBean 生产</td></tr><tr><td>HttpServletRequestWrapper</td><td>包住原始 request 的装饰器，可以改参数、改请求头</td></tr><tr><td>TransactionAwareCacheDecorator</td><td>包住缓存的装饰器：事务提交后才真正写缓存</td></tr><tr><td>BeanDefinitionBuilder</td><td>分步拼出一个 Bean 定义的建造者</td></tr><tr><td>UriComponentsBuilder</td><td>链式拼 URL 的建造者，像 new URL() 加 searchParams</td></tr></table>
<p><b>结论</b>：不要背 23 种模式的定义，面试只要能说出"<b>Spring 哪里用了、为什么用</b>"。下面这张表就是标准答案。</p>
<table>
<tr><th>模式</th><th>Spring 里的位置</th><th>解决什么问题</th></tr>
<tr><td>工厂</td><td>BeanFactory、FactoryBean</td><td>对象怎么创建由容器决定，调用方只要名字或类型</td></tr>
<tr><td>单例</td><td>默认的 singleton 作用域（单例注册表）</td><td>无状态 Service 全局一份，省内存</td></tr>
<tr><td>代理</td><td>AOP、@Transactional、@Async</td><td>不改业务代码加横切逻辑</td></tr>
<tr><td>模板方法</td><td>JdbcTemplate、RestTemplate、refresh()</td><td>固定流程写在父类，可变步骤留给你</td></tr>
<tr><td>观察者</td><td>ApplicationEvent + @EventListener</td><td>下单后发积分、发短信，互不依赖</td></tr>
<tr><td>策略</td><td>InstantiationStrategy、Resource</td><td>同一件事多种做法，运行时选</td></tr>
<tr><td>适配器</td><td>HandlerAdapter、AdvisorAdapter</td><td>用统一方式调用不同形态的对象</td></tr>
<tr><td>责任链</td><td>Filter 链、拦截器链、Security 过滤器链</td><td>一个请求依次经过多个处理者</td></tr>
<tr><td>装饰器</td><td>HttpServletRequestWrapper、TransactionAwareCacheDecorator</td><td>在原对象外包一层增加功能</td></tr>
<tr><td>建造者</td><td>BeanDefinitionBuilder、UriComponentsBuilder</td><td>参数多的对象分步构建</td></tr>
</table>
<ul>
<li><b>Spring 的单例和"单例模式"不一样</b>：单例模式是私有构造器 + 静态实例，一个 JVM 一份；Spring 单例是<b>每个容器</b>里同名 Bean 只有一份，你仍然可以 new。</li>
<li><b>BeanFactory 和 FactoryBean</b>：BeanFactory 是容器本身；FactoryBean 是一个特殊的 Bean，容器调它的 <code>getObject()</code> 拿到真正的对象。MyBatis 的 Mapper 代理就是 MapperFactoryBean 生产的。同理，容器里名叫 <code>sqlSessionFactory</code> 的其实是 <code>SqlSessionFactoryBean</code>（一个 FactoryBean）：<code>getBean("sqlSessionFactory")</code> 拿到它生产的 SqlSessionFactory，<code>getBean("&amp;sqlSessionFactory")</code> 拿到 SqlSessionFactoryBean 本身。要拿 FactoryBean 本身，名字前加 <code>&amp;</code>。</li>
<li><b>代理和装饰器的区别</b>：结构几乎一样，意图不同。代理侧重<b>控制访问</b>（要不要调、调之前开事务），装饰器侧重<b>增强功能</b>，而且通常可以层层叠加。</li>
<li><b>观察者默认是同步的</b>：@EventListener 和发布者在同一个线程、同一个事务里执行，监听者抛异常会影响发布方。要异步加 @Async，要"事务提交后再执行"用 @TransactionalEventListener。</li>
</ul>
<p><b>项目里最实用的：策略 + Map 注入</b>。Spring 会把同一接口的所有实现自动注入成 <code>Map&lt;Bean 名, 实现&gt;</code>，新增一种支付方式只要加一个类，不改老代码（开闭原则）：</p>
<pre>public interface PayStrategy { String pay(long cents); }

@Component("wechat") class WechatPay implements PayStrategy { ... }
@Component("alipay") class AliPay implements PayStrategy { ... }

@Service
public class PayService {
    private final Map&lt;String, PayStrategy&gt; strategies;   // Spring 自动注入全部实现
    public PayService(Map&lt;String, PayStrategy&gt; strategies) { this.strategies = strategies; }
    public String pay(String channel, long cents) {
        PayStrategy s = strategies.get(channel);
        if (s == null) throw new IllegalArgumentException("不支持的支付方式：" + channel);
        return s.pay(cents);
    }
}</pre>
<p><b>前端类比</b>：观察者就是 EventEmitter / mitt；代理就是 JS 的 <code>Proxy</code>；策略就是"用对象查表代替 switch"；责任链就是 Koa 的洋葱中间件。</p>
<p><b>面试这样答：</b>Spring 用得最多的是工厂、单例、代理和模板方法：BeanFactory 负责创建对象，默认单例作用域，AOP 和事务基于动态代理，JdbcTemplate 和容器启动的 refresh 用模板方法固定流程。另外事件机制是观察者，HandlerAdapter 是适配器，Filter 链和拦截器链是责任链。我在项目里用策略模式加 Spring 的 Map 注入处理多种支付方式，新增渠道只加类不改老代码。</p>`,
    code: { file: "PatternsDemo.java", verified: true, src: "import java.lang.reflect.Proxy;\nimport java.util.*;\nimport java.util.function.Consumer;\n\npublic class PatternsDemo {\n    // 1. 工厂 + 单例：BeanFactory 按名字给对象，默认单例（同一个名字永远返回同一个）\n    static class BeanFactory {\n        private final Map<String, Object> singletons = new HashMap<>();\n        Object getBean(String name) { return singletons.computeIfAbsent(name, n -> new StringBuilder(n)); }\n    }\n\n    // 2. 模板方法：JdbcTemplate 固定\"借连接-执行-还连接\"，只把变化的部分交给你\n    static String query(String sql, java.util.function.Function<String, String> mapper) {\n        List<String> steps = new ArrayList<>(List.of(\"借连接\"));\n        try { steps.add(mapper.apply(\"执行[\" + sql + \"]\")); }\n        finally { steps.add(\"还连接\"); }                         // 不管成败都会还，调用方不用操心\n        return String.join(\" → \", steps);\n    }\n\n    // 3. 代理：AOP 在不改原方法的情况下加横切逻辑（事务、日志）\n    interface OrderService { String create(String sku); }\n\n    // 4. 观察者：ApplicationEventPublisher 发事件，监听者解耦\n    static final Map<Class<?>, List<Consumer<Object>>> listeners = new LinkedHashMap<>();\n    record OrderCreated(String sku) {}\n    static void publish(Object event) { listeners.getOrDefault(event.getClass(), List.of()).forEach(l -> l.accept(event)); }\n\n    // 5. 策略：同一个接口多种实现，按条件选一个（Resource、InstantiationStrategy）\n    interface Pay { String pay(int cents); }\n    static final Map<String, Pay> strategies = new TreeMap<>(Map.of(\n            \"wechat\", c -> \"微信支付 \" + c + \" 分\",\n            \"alipay\", c -> \"支付宝支付 \" + c + \" 分\"));\n\n    // 6. 适配器：HandlerAdapter 让 DispatcherServlet 用同一种方式调用各种不同的 Handler\n    interface HandlerAdapter { boolean supports(Object h); String handle(Object h); }\n    static final List<HandlerAdapter> adapters = List.of(\n            new HandlerAdapter() { public boolean supports(Object h) { return h instanceof Runnable; }\n                public String handle(Object h) { ((Runnable) h).run(); return \"Runnable 型 Handler 已执行\"; } },\n            new HandlerAdapter() { public boolean supports(Object h) { return h instanceof java.util.function.Supplier<?>; }\n                public String handle(Object h) { return \"Supplier 型 Handler 返回 \" + ((java.util.function.Supplier<?>) h).get(); } });\n\n    public static void main(String[] args) {\n        BeanFactory f = new BeanFactory();\n        System.out.println(\"1 工厂+单例：两次 getBean 是同一个对象 \" + (f.getBean(\"userService\") == f.getBean(\"userService\")));\n\n        System.out.println(\"2 模板方法：\" + query(\"SELECT 1\", s -> s + \" 并映射结果\"));\n\n        OrderService target = sku -> \"下单 \" + sku;\n        OrderService proxy = (OrderService) Proxy.newProxyInstance(OrderService.class.getClassLoader(),\n                new Class<?>[]{OrderService.class},\n                (p, m, a) -> \"开启事务 | \" + m.invoke(target, a) + \" | 提交事务\");\n        System.out.println(\"3 代理：\" + proxy.create(\"SKU-1\"));\n\n        listeners.computeIfAbsent(OrderCreated.class, k -> new ArrayList<>()).add(e -> System.out.println(\"4 观察者：积分服务收到 \" + e));\n        listeners.get(OrderCreated.class).add(e -> System.out.println(\"4 观察者：短信服务收到 \" + e));\n        publish(new OrderCreated(\"SKU-1\"));\n\n        System.out.println(\"5 策略：\" + strategies.get(\"alipay\").pay(1990));\n\n        Object[] handlers = { (Runnable) () -> {}, (java.util.function.Supplier<String>) () -> \"ok\" };\n        for (Object h : handlers)\n            for (HandlerAdapter ad : adapters)\n                if (ad.supports(h)) System.out.println(\"6 适配器：\" + ad.handle(h));\n    }\n}", run: "java PatternsDemo.java", output: "1 工厂+单例：两次 getBean 是同一个对象 true\n2 模板方法：借连接 → 执行[SELECT 1] 并映射结果 → 还连接\n3 代理：开启事务 | 下单 SKU-1 | 提交事务\n4 观察者：积分服务收到 OrderCreated[sku=SKU-1]\n4 观察者：短信服务收到 OrderCreated[sku=SKU-1]\n5 策略：支付宝支付 1990 分\n6 适配器：Runnable 型 Handler 已执行\n6 适配器：Supplier 型 Handler 返回 ok" },
    quiz: [
      { code: "@Autowired private Map<String, PayStrategy> map; 这个 Map 里装的是什么？", opts: ["空 Map，需要自己 put","key 是 Bean 名称，value 是所有 PayStrategy 实现","编译错误"], ans: 1, explain: "Spring 会把同一类型的所有 Bean 注入成 Map 或 List，这是策略模式的常用写法。" },
      { code: "context.getBean(\"&sqlSessionFactory\") 拿到的是什么？", opts: ["SqlSessionFactory 对象","生产它的 FactoryBean 本身","报错"], ans: 1, explain: "名字前加 & 拿 FactoryBean 本身，不加拿 getObject() 的结果。" },
      { code: "@EventListener 监听者里抛了异常，发布事件的方法会受影响吗？", opts: ["不会，事件是异步的","会，默认同步执行，异常会传回发布方","事件会自动重试"], ans: 1, explain: "默认同步、同线程。要隔离用 @Async 或 @TransactionalEventListener。" },
      { code: "JdbcTemplate 帮你自动处理了\"借连接、执行、异常转换、还连接\"，你只写 SQL 和结果映射。这是？", opts: ["策略模式","模板方法模式","建造者模式"], ans: 1, explain: "固定流程由模板控制，可变的部分以回调（RowMapper）传入。" },
    ],
    recall: [
      ["Spring 用了哪些设计模式？","工厂（BeanFactory）、单例（单例作用域）、代理（AOP、事务）、模板方法（JdbcTemplate、refresh）、观察者（事件）、适配器（HandlerAdapter）、责任链（Filter / 拦截器链）、策略。"],
      ["BeanFactory 和 FactoryBean 的区别？","BeanFactory 是容器，负责管理所有 Bean；FactoryBean 是一个能生产对象的特殊 Bean，容器取它时返回 getObject() 的结果。"],
    ],
    task: "把下面这段 if-else 用\"策略 + Map\"重构成纯 JDK 代码（模拟 Spring 注入 Map）：根据会员等级 <code>normal / vip / svip</code> 计算折扣（100%、90%、80%），未知等级抛异常。要求新增 <code>blackgold</code> 等级时<b>不改</b>计算方法本身。交付 <code>Discount.java</code> 和运行输出。",
    ai: "我在复习\"Spring 中的设计模式\"。请每次给我一段 Spring 源码或配置片段（比如 JdbcTemplate.execute、AbstractApplicationContext.refresh、HandlerAdapter.supports），让我说出用了什么模式、为什么这样设计。我答完你再点评，一共 5 轮，不要提前给答案。",
  },

  124: {
    goal: "用 refresh() 这一条主线，把第 17、18 周的 Spring 原理串成一个能连续讲 5 分钟的完整故事",
    why: "面试官问 Spring 很少只问一题，而是从一个点不断追问；只有串成主线，才不会在第三层追问时卡住",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>@Resource</td><td>JDK 自带的注入注解，先按名字找；@Autowired 先按类型找</td></tr><tr><td>ConfigurationClassPostProcessor</td><td>启动时解析各种配置类注解（如 @Import）的处理器</td></tr><tr><td>AopContext.currentProxy()</td><td>拿到当前对象的代理，需开 exposeProxy，可绕开自调用失效</td></tr><tr><td>线程安全</td><td>多线程同时用也不出错；单例 Bean 有可变字段就不安全，第 19 周讲</td></tr></table>
<p><b>结论</b>：Spring 的所有原理题，都能挂在容器启动 <code>refresh()</code> 和一次方法调用这两条线上。先讲启动，再讲调用，追问到哪就展开到哪。</p>
<p><b>主线 1：启动（refresh 的关键步骤）</b></p>
<ol>
<li><b>加载 BeanDefinition</b>：扫描 @Component、解析 @Configuration、处理 @Import 和自动配置（第 120 天）。此时只有"图纸"，没有对象。</li>
<li><b>BeanFactoryPostProcessor</b>：修改图纸，比如解析 <code>&#36;{}</code> 占位符。ConfigurationClassPostProcessor 也在这一步干活。</li>
<li><b>注册 BeanPostProcessor</b>：AOP、@Autowired 处理器都是 BPP。</li>
<li><b>实例化单例 Bean</b>：实例化 → 属性填充 → Aware 回调 → BPP 前置 → 初始化（@PostConstruct、afterPropertiesSet）→ BPP 后置（<b>AOP 在这里生成代理</b>）→ 放进一级缓存。</li>
<li>循环依赖靠三级缓存在第 4 步中间解决。</li>
<li><b>发布 ContextRefreshedEvent</b>（观察者），内嵌 Tomcat 启动完成。</li>
</ol>
<p><b>主线 2：一次调用</b>：请求 → Filter → DispatcherServlet（第 122 天）→ Controller → Service <b>代理对象</b> → 事务拦截器开事务 → 目标方法 → 提交或回滚。</p>
<table>
<tr><th>高频题</th><th>一句话答案</th></tr>
<tr><td>IoC 和 DI</td><td>对象的创建和依赖关系交给容器管，DI 是实现方式；好处是解耦和便于替换、测试</td></tr>
<tr><td>Bean 生命周期</td><td>实例化、属性填充、Aware、BPP 前置、初始化、BPP 后置、使用、销毁</td></tr>
<tr><td>三级缓存为什么要三级</td><td>第三级存 ObjectFactory，只有发生循环依赖时才提前生成代理，保证注入的是代理而不是原对象</td></tr>
<tr><td>构造器注入的循环依赖</td><td>解决不了，因为对象还没创建出来，没法提前暴露；Boot 2.6 起默认禁止循环依赖</td></tr>
<tr><td>JDK 代理和 CGLIB</td><td>JDK 基于接口，CGLIB 生成子类；Boot 2.x 起默认 proxyTargetClass=true，统一用 CGLIB</td></tr>
<tr><td>事务失效场景</td><td>自调用、方法非 public、异常被 catch 吞掉、抛 checked 异常没配 rollbackFor、在新线程里操作数据库</td></tr>
<tr><td>REQUIRED 和 REQUIRES_NEW</td><td>前者加入已有事务，后者挂起外层另开新事务，内层提交不受外层回滚影响</td></tr>
<tr><td>单例 Bean 线程安全吗</td><td>Spring 不保证；无状态就安全，有可变成员变量就要自己处理（第 19 周并发会讲）</td></tr>
<tr><td>@Autowired 和 @Resource</td><td>前者按类型，多个再按名称，配合 @Qualifier；后者是 JDK 注解，默认按名称</td></tr>
<tr><td>自动装配原理</td><td>imports 清单 + 条件注解 + 用户 Bean 优先</td></tr>
</table>
<p><b>事务自调用为什么失效</b>（代码里最后一行就是）：外部调用 <code>payTwice()</code> 进了代理，开了一次事务；但 <code>payTwice</code> 内部的 <code>pay()</code> 是 <code>this.pay()</code>，this 是原始对象，不经过代理。如果内层 pay 标了 <code>REQUIRES_NEW</code>，它也不会开新事务。解决办法：</p>
<pre>// 1. 推荐：把需要独立事务的方法拆到另一个 Bean
// 2. 注入自己（@Lazy 避免循环依赖报错）
@Lazy @Autowired private PayService self;
public void payTwice() { self.pay(); self.pay(); }
// 3. AopContext.currentProxy()，需要 @EnableAspectJAutoProxy(exposeProxy = true)</pre>
<p><b>面试这样答：</b>我按两条线讲 Spring。启动线是 refresh：先加载 BeanDefinition，包括自动配置；BeanFactoryPostProcessor 修改定义；然后实例化单例，经过属性填充、Aware、初始化，在 BeanPostProcessor 后置阶段生成 AOP 代理，循环依赖用三级缓存在这个过程中解决。调用线是请求经过 DispatcherServlet 到 Controller，再调用 Service 代理，事务拦截器开事务。所以事务自调用会失效，因为 this 调用绕过了代理。</p>`,
    code: { file: "MiniRefresh.java", verified: true, src: "import java.lang.reflect.Proxy;\nimport java.util.*;\nimport java.util.function.Supplier;\n\npublic class MiniRefresh {\n    interface PayService { String pay(); String payTwice(); }\n\n    // 业务类：payTwice 内部用 this 调 pay，绕过了代理\n    static class PayServiceImpl implements PayService {\n        String name;\n        public String pay() { return \"扣款\"; }\n        public String payTwice() { return pay() + \"+\" + pay(); }\n    }\n\n    record BeanDefinition(String name, Supplier<Object> creator, boolean needTx) {}\n\n    static final List<String> log = new ArrayList<>();\n\n    // 简化版 AbstractApplicationContext.refresh()\n    static Map<String, Object> refresh(List<BeanDefinition> defs, Map<String, String> props) {\n        Map<String, Object> singletons = new LinkedHashMap<>();\n        log.add(\"1 读取 BeanDefinition \" + defs.size() + \" 个\");          // 扫描 @Component / 自动配置\n        log.add(\"2 BeanFactoryPostProcessor：解析占位符 pay.name=\" + props.get(\"pay.name\"));\n        for (BeanDefinition d : defs) {\n            Object bean = d.creator().get();                                // 3 实例化（反射调构造器）\n            log.add(\"3 实例化 \" + d.name());\n            ((PayServiceImpl) bean).name = props.get(\"pay.name\");           // 4 属性填充（@Autowired / @Value）\n            log.add(\"4 属性填充 name=\" + ((PayServiceImpl) bean).name);\n            log.add(\"5 Aware 回调 + BPP 前置 + @PostConstruct\");\n            Object exposed = bean;\n            if (d.needTx()) {                                               // 6 BPP 后置：需要 AOP 就换成代理\n                PayService target = (PayService) bean;\n                exposed = Proxy.newProxyInstance(PayService.class.getClassLoader(), new Class<?>[]{PayService.class},\n                        (p, m, a) -> \"[开事务]\" + m.invoke(target, a) + \"[提交]\");\n                log.add(\"6 BPP 后置：生成 JDK 代理\");\n            }\n            singletons.put(d.name(), exposed);                              // 7 放进一级缓存\n        }\n        log.add(\"7 发布 ContextRefreshedEvent，启动完成\");\n        return singletons;\n    }\n\n    public static void main(String[] args) {\n        var ctx = refresh(List.of(new BeanDefinition(\"payService\", PayServiceImpl::new, true)),\n                Map.of(\"pay.name\", \"wechat\"));\n        log.forEach(System.out::println);\n\n        PayService ps = (PayService) ctx.get(\"payService\");\n        System.out.println(\"拿到的是代理：\" + Proxy.isProxyClass(ps.getClass()));\n        System.out.println(\"调用 pay：\" + ps.pay());\n        // 自调用：外层进了代理，内层两次 pay() 走的是 this，没有事务增强\n        System.out.println(\"调用 payTwice：\" + ps.payTwice());\n    }\n}", run: "java MiniRefresh.java", output: "1 读取 BeanDefinition 1 个\n2 BeanFactoryPostProcessor：解析占位符 pay.name=wechat\n3 实例化 payService\n4 属性填充 name=wechat\n5 Aware 回调 + BPP 前置 + @PostConstruct\n6 BPP 后置：生成 JDK 代理\n7 发布 ContextRefreshedEvent，启动完成\n拿到的是代理：true\n调用 pay：[开事务]扣款[提交]\n调用 payTwice：[开事务]扣款+扣款[提交]" },
    quiz: [
      { code: "AOP 代理是在 Bean 生命周期的哪一步生成的（没有循环依赖时）？", opts: ["实例化之前","BeanPostProcessor 后置处理（初始化之后）","属性填充时"], ans: 1, explain: "AbstractAutoProxyCreator 是一个 BPP，在 postProcessAfterInitialization 里返回代理。有循环依赖时会通过三级缓存提前生成。" },
      { code: "两个 Bean 通过构造器互相依赖，Spring Boot 3 默认会怎样？", opts: ["三级缓存自动解决","启动失败，报循环依赖","随机注入 null"], ans: 1, explain: "构造器注入没法提前暴露半成品对象；而且 Boot 2.6 起默认连字段注入的循环依赖也禁止。" },
      { code: "@Transactional 方法里 catch (Exception e) { log.error(...); } 没有再抛出，数据会？", opts: ["回滚","提交，代理没看到异常","部分回滚"], ans: 1, explain: "事务拦截器靠捕获异常决定回滚。吞掉异常要手动 setRollbackOnly。" },
      { code: "单例 Bean 里有个 private int count 字段，每个请求都 count++。这样安全吗？", opts: ["安全，Spring 帮你加了锁","不安全，所有请求线程共享同一个对象","安全，每个请求一个 Bean"], ans: 1, explain: "单例在容器里只有一份，被所有线程共享。要么做成无状态，要么用原子类或锁。" },
    ],
    recall: [
      ["用 30 秒讲 refresh() 的主要步骤","加载 BeanDefinition → BeanFactoryPostProcessor 改定义 → 注册 BeanPostProcessor → 实例化单例（填充、初始化、BPP 后置生成代理）→ 发布刷新完成事件。"],
      ["事务失效最常见的 5 种情况？","自调用、非 public 方法、异常被吞、checked 异常没配 rollbackFor、在新线程里操作数据库。"],
      ["为什么需要第三级缓存？","第三级存的是 ObjectFactory，只在发生循环依赖时才调用它提前生成代理，让别人注入的是代理而不是原始对象。"],
    ],
    task: "不看资料，在白纸上画出两条线：① refresh 启动线（至少 6 步）；② 一次 HTTP 请求调到 @Transactional Service 的调用线。然后用手机录一段 3 分钟的口述，回放时标出卡住或说\"嗯…\"的地方，把这些点写进 <code>week18-weak.md</code>。",
    ai: "请扮演字节跳动的后端面试官，从\"讲讲 Spring 的 IoC\"开始连续追问至少 6 层（例如：BeanDefinition → 生命周期 → 循环依赖 → 为什么三级 → AOP 什么时候生成代理 → 事务为什么失效）。一次只问一个，根据我的回答决定往哪个方向追，最后给我一个 1～10 分的评分和最薄弱的两个点。不要提前给答案。",
  },

  125: {
    goal: "项目日 M18：把检索、融合、拼 Prompt、生成整条 RAG 链路迁到 Java，用同一份测试集证明效果不低于 TS 版",
    why: "\"把 TS 服务迁到 Java\"是很好的项目亮点，面试官会问你怎么保证迁移不掉效果；回归测试集就是答案",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Rerank</td><td>重排：用专门的模型给候选切片重新打相关度分并排序</td></tr><tr><td>filterExpression</td><td>向量检索时的元数据过滤条件，作用类似 SQL 的 WHERE</td></tr><tr><td>JdbcTemplate</td><td>Spring 的 JDBC 封装：直接写 SQL 查库，不用 ORM</td></tr><tr><td>M10 评估脚本</td><td>第 69 天写的脚本：跑固定测试集，统计命中率、正确率、延迟</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>。目标是 project 页的 <b>M18：RAG 链路迁到 Java</b>：检索、重排、拼 Prompt、生成全部在 Java 侧完成，Node 只做转发。按下面 7 步走：</p>
<ol>
<li><b>先跑基线（15 分钟）</b>：用第 69 天 M10 的评估脚本对当前 TS 版跑一遍，把命中率、正确率、延迟存成 <code>eval/results/before-java.csv</code>。<br>常见坑：迁移完才想起来没留基线，就没法证明"不低于 TS 版"。</li>
<li><b>接入 VectorStore（30 分钟）</b>：加 <code>spring-ai-starter-vector-store-pgvector</code>，复用 TS 版已有的表。<br>关键点：<code>dimensions</code> 要和 Embedding 模型一致；表已经存在就保持 <code>initialize-schema: false</code>（默认就是 false）；列名不同用 <code>content-field-name</code> 等属性映射。
<pre>spring:
  ai:
    vectorstore:
      pgvector:
        index-type: HNSW
        distance-type: COSINE_DISTANCE
        dimensions: 1536
        initialize-schema: false</pre></li>
<li><b>向量检索（20 分钟）</b>：
<pre>List&lt;Document&gt; docs = vectorStore.similaritySearch(SearchRequest.builder()
    .query(question).topK(8).similarityThreshold(0.75)
    .filterExpression("kbId == '" + kbId + "'")   // kbId 必须是服务端校验过的值
    .build());</pre>
常见坑：过滤条件用字符串拼接时，kbId 一定要来自服务端校验，不能直接用前端传的值。</li>
<li><b>关键词检索 + RRF 融合（40 分钟）</b>：关键词那一路用 PostgreSQL 全文检索（<code>to_tsvector</code> / <code>ts_rank</code>），通过 JdbcTemplate 查。两路结果用 RRF 合并：<code>score = Σ 1/(60 + 名次)</code>。下面的代码就是这一步和下一步的纯 JDK 版本，逻辑和 TS 版一一对应，先在这里跑通再搬进 Service。<br>关键点：RRF 只看名次，不用管两路分数尺度不同。</li>
<li><b>重排 + 拒答（20 分钟）</b>：融合后取前 N 条调 Rerank 模型（今天的示例代码为了零依赖没接 Rerank，RRF 结果直接进 Prompt；真实项目在 rrf() 之后加这一步）；两路都没召回或重排分数低于阈值时直接返回"知识库里没有相关内容"，<b>不调大模型</b>，既省钱又防幻觉。</li>
<li><b>拼 Prompt + 生成（30 分钟）</b>：用 ChatClient 生成，资料带编号，要求用 [编号] 引用。
<pre>String answer = chatClient.prompt()
    .system(RAG_SYSTEM_PROMPT)                 // 只依据资料回答，没有就说不知道
    .user(buildPrompt(question, hits))
    .call().content();</pre>
引用列表（来源、段落）跟答案一起返回给 BFF，前端照旧渲染。</li>
<li><b>回归对比（25 分钟）</b>：BFF 切到 Java 接口，跑同一份测试集，存成 <code>after-java.csv</code>，逐条对比由对变错的用例。<br>常见坑：Java 和 TS 的分词、切片参数不一致，命中率会悄悄下降，要逐个对齐 topK、阈值、RRF 常数。</li>
</ol>`,
    code: { file: "RagPipeline.java", verified: true, src: "import java.util.*;\nimport java.util.stream.*;\n\npublic class RagPipeline {\n    // 切片：文本 + 来源 + 预先算好的向量（真实项目由 Embedding 模型生成，存在 pgvector）\n    record Chunk(String id, String source, String text, double[] vec) {}\n    record Hit(Chunk chunk, double score) {}\n\n    static final List<Chunk> store = List.of(\n            new Chunk(\"c1\", \"pool.md#2\", \"HikariCP 默认最大连接数是 10\", new double[]{0.9, 0.1, 0.0}),\n            new Chunk(\"c2\", \"tx.md#1\", \"事务自调用会失效，因为绕过了代理\", new double[]{0.1, 0.9, 0.1}),\n            new Chunk(\"c3\", \"aop.md#3\", \"Spring AOP 默认对接口用 JDK 代理\", new double[]{0.2, 0.8, 0.2}),\n            new Chunk(\"c4\", \"err.md#5\", \"错误码 E1024 表示 Token 过期\", new double[]{0.0, 0.2, 0.9}));\n\n    static double cosine(double[] a, double[] b) {\n        double dot = 0, na = 0, nb = 0;\n        for (int i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }\n        return dot / Math.sqrt(na * nb);\n    }\n\n    // 第 1 路：向量检索（语义相近），相似度低于阈值的不要，这是拒答的依据\n    static List<Hit> vectorSearch(double[] q, int k) {\n        return store.stream().map(c -> new Hit(c, cosine(q, c.vec()))).filter(h -> h.score() >= 0.8)\n                .sorted(Comparator.comparingDouble(Hit::score).reversed()).limit(k).toList();\n    }\n\n    // 第 2 路：关键词检索（专有名词、编号），这里用\"命中词数\"代替 BM25\n    static List<Hit> keywordSearch(List<String> words, int k) {\n        return store.stream().map(c -> new Hit(c, words.stream().filter(c.text()::contains).count()))\n                .filter(h -> h.score() > 0)\n                .sorted(Comparator.comparingDouble(Hit::score).reversed()).limit(k).toList();\n    }\n\n    // RRF 融合：score = Σ 1 / (60 + 排名)，只看名次，不用统一两路的分数尺度\n    static List<Hit> rrf(List<List<Hit>> lists) {\n        Map<String, Double> score = new HashMap<>();\n        Map<String, Chunk> byId = new HashMap<>();\n        for (List<Hit> list : lists)\n            for (int r = 0; r < list.size(); r++) {\n                Chunk c = list.get(r).chunk();\n                score.merge(c.id(), 1.0 / (60 + r + 1), Double::sum);\n                byId.put(c.id(), c);\n            }\n        return score.entrySet().stream()\n                .sorted(Map.Entry.<String, Double>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))\n                .map(e -> new Hit(byId.get(e.getKey()), e.getValue())).toList();\n    }\n\n    // 拼 Prompt：资料用编号包起来，要求只依据资料回答，并标注引用\n    static String buildPrompt(String question, List<Hit> hits) {\n        String ctx = IntStream.range(0, hits.size())\n                .mapToObj(i -> \"[\" + (i + 1) + \"] \" + hits.get(i).chunk().text() + \"（\" + hits.get(i).chunk().source() + \"）\")\n                .collect(Collectors.joining(\"\\n\"));\n        return \"只依据资料回答，并用 [编号] 标注引用；资料里没有就回答\\\"不知道\\\"。\\n\" + ctx + \"\\n问题：\" + question;\n    }\n\n    static void ask(String q, double[] qVec, List<String> words) {\n        List<Hit> vec = vectorSearch(qVec, 2), kw = keywordSearch(words, 2);\n        List<Hit> fused = rrf(List.of(vec, kw));\n        System.out.println(\"== \" + q);\n        System.out.println(\"  向量路 \" + vec.stream().map(h -> h.chunk().id()).toList() + \"，关键词路 \" + kw.stream().map(h -> h.chunk().id()).toList());\n        if (fused.isEmpty()) { System.out.println(\"两路都没召回，直接拒答：知识库里没有相关内容\"); return; }\n        fused.forEach(h -> System.out.printf(\"  %s RRF=%.4f%n\", h.chunk().id(), h.score()));\n        System.out.println(buildPrompt(q, fused.subList(0, Math.min(2, fused.size()))));\n    }\n\n    public static void main(String[] args) {\n        ask(\"为什么 @Transactional 自调用不生效？\", new double[]{0.15, 0.9, 0.1}, List.of(\"自调用\", \"事务\"));\n        ask(\"E1024 是什么错误？\", new double[]{0.6, 0.6, 0.3}, List.of(\"E1024\"));\n        ask(\"公司年假有几天？\", new double[]{-0.5, 0.1, -0.6}, List.of(\"年假\"));\n    }\n}", run: "java RagPipeline.java", output: "== 为什么 @Transactional 自调用不生效？\n  向量路 [c2, c3]，关键词路 [c2]\n  c2 RRF=0.0328\n  c3 RRF=0.0161\n只依据资料回答，并用 [编号] 标注引用；资料里没有就回答\"不知道\"。\n[1] 事务自调用会失效，因为绕过了代理（tx.md#1）\n[2] Spring AOP 默认对接口用 JDK 代理（aop.md#3）\n问题：为什么 @Transactional 自调用不生效？\n== E1024 是什么错误？\n  向量路 [c3]，关键词路 [c4]\n  c3 RRF=0.0164\n  c4 RRF=0.0164\n只依据资料回答，并用 [编号] 标注引用；资料里没有就回答\"不知道\"。\n[1] Spring AOP 默认对接口用 JDK 代理（aop.md#3）\n[2] 错误码 E1024 表示 Token 过期（err.md#5）\n问题：E1024 是什么错误？\n== 公司年假有几天？\n  向量路 []，关键词路 []\n两路都没召回，直接拒答：知识库里没有相关内容" },
    quiz: [
      { code: "向量检索 Top3 是 [A, B, C]，关键词检索 Top3 是 [C, D, A]，RRF（k=60）后 A 和 C 的分数是什么关系？", opts: ["A 的分数更高","C 的分数更高","两者分数完全相等"], ans: 2, explain: "A 是第 1 名和第 3 名：1/61 + 1/63；C 是第 3 名和第 1 名：1/63 + 1/61，分数完全相等。谁展示在前不由分数决定，要靠额外的并列规则（示例代码按 id 字母序，所以 A 在前）。" },
      { code: "两路检索都没召回任何切片时，最合理的做法？", opts: ["照样调大模型，让它自由发挥","直接返回\"知识库里没有相关内容\"，不调大模型","降低阈值重试直到有结果"], ans: 1, explain: "没有依据还让模型回答就是制造幻觉，而且白花 Token。" },
      { code: "迁移后命中率从 83% 降到 77%，最先该查什么？", opts: ["换一个更大的模型","对比 Java 和 TS 的 topK、阈值、切片和 RRF 参数是否一致","加机器"], ans: 1, explain: "同样的数据和模型，指标下降大多是参数没对齐。" },
    ],
    recall: [
      ["迁移 RAG 链路怎么保证效果不下降？","迁移前用固定测试集跑基线，迁移后跑同一份测试集，逐条对比由对变错的用例，对齐 topK、阈值、切片等参数。"],
      ["RRF 为什么适合融合向量检索和关键词检索？","它只看名次不看分数，两路分数尺度不同也能直接合并，公式是 Σ 1/(k + 名次)，k 通常取 60。"],
    ],
    task: "完成 M18：① Java 侧 <code>RagService</code> 实现向量检索 + 关键词检索 + RRF + 拒答 + 生成，返回答案和引用；② BFF 切换到 Java 接口，前端无感；③ 跑同一份测试集，README 里放迁移前后对比表（命中率、正确率、平均延迟）；④ 指标下降的用例写出原因。到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我把 RAG 问答链路从 Node/TS 迁移到了 Spring Boot + Spring AI。下面是我的 RagService 代码和迁移前后的评估结果（粘贴）。请按大厂 Code Review 标准提问：过滤条件有没有注入风险、阈值怎么定的、并列名次怎么处理、为什么某几条用例变差。只提问题和指出风险，不要直接给我改好的代码。",
  },

  126: {
    goal: "闭卷复盘第 18 周：自动装配、Starter、MVC 流程、设计模式、Spring 串讲，能连续讲出不卡壳",
    why: "Spring 原理两周学完，这是 Java 后端八股里分量最重的一块；复盘日用自测和模拟面试检验能不能讲出来",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>DeferredImportSelector</td><td>见第 120 天：等用户配置处理完才导入自动配置</td></tr><tr><td>SPI</td><td>见第 121 天：接口和实现分离，运行时按约定文件发现实现</td></tr><tr><td>HandlerMapping</td><td>见第 122 天：按 URL 找到处理器，像前端路由表</td></tr><tr><td>RRF</td><td>见第 125 天：按名次融合多路检索结果</td></tr><tr><td>VectorStore</td><td>见第 125 天：Spring AI 的向量库统一接口</td></tr><tr><td>M18</td><td>见第 125 天：本周项目里程碑“RAG 链路迁到 Java”</td></tr></table>
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷画出两张图：Spring Boot 自动装配的流程（从 @SpringBootApplication 到 Bean 注册），和一次请求经过 DispatcherServlet 的流程。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 120～124 天，找出白纸上漏掉的和测验错的。</li>
<li><b>30 分钟</b>：到"面试"页选 <b>Java 后端八股</b>做一轮模拟面试，重点让面试官追问自动装配和事务失效；时间充裕再选 <b>项目深挖</b>，讲 M18 的 RAG 迁移怎么保证效果不下降。</li>
<li><b>5 分钟</b>：把错的记进错题本，写周复盘。</li>
</ol>
<p><b>本周知识地图</b>：</p>
<table>
<tr><th>主题</th><th>关键知识</th><th>最常考的问题</th></tr>
<tr><td>自动装配</td><td>AutoConfigurationImportSelector、imports 清单、条件注解、DeferredImportSelector</td><td>自动装配原理？用户 Bean 为什么优先？</td></tr>
<tr><td>Starter</td><td>@ConfigurationProperties、@AutoConfiguration、SPI</td><td>你写过 Starter 吗？和 JDK SPI 的区别？</td></tr>
<tr><td>MVC 流程</td><td>HandlerMapping、HandlerAdapter、拦截器三个方法、消息转换器、异常解析器</td><td>请求处理流程？Filter 和 Interceptor 的区别？</td></tr>
<tr><td>设计模式</td><td>工厂、单例、代理、模板方法、观察者、适配器、责任链、策略</td><td>Spring 用了哪些模式？BeanFactory 和 FactoryBean？</td></tr>
<tr><td>串讲</td><td>refresh 启动线 + 一次调用线</td><td>生命周期、三级缓存、事务失效</td></tr>
<tr><td>项目 M18</td><td>VectorStore、RRF、拒答、回归测试集</td><td>迁移怎么保证效果不降？</td></tr>
</table>
<p>按"自动装配 → Bean 创建 → 代理 → 请求进来 → 事务"的顺序把这张表讲一遍，控制在 5 分钟内，就是"讲讲你对 Spring 的理解"的完整回答。</p>
<p><b>周测前必记</b>（忘了就回对应那天看原文）：</p>
<table>
<tr><th>考点</th><th>一句话</th><th>出处</th></tr>
<tr><td>@ConditionalOnMissingBean</td><td>容器里还没有这个类型的 Bean 才注册；自动配置最后处理，所以用户自己的 Bean 优先</td><td>第 120 天</td></tr>
<tr><td>imports 清单路径</td><td><code>META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports</code>，每行一个类名</td><td>第 120、121 天</td></tr>
<tr><td>多个拦截器顺序</td><td>preHandle 按注册顺序；postHandle、afterCompletion 倒序，像洋葱</td><td>第 122 天</td></tr>
<tr><td>HandlerAdapter</td><td>适配器模式：用统一方式调用不同形态的处理器</td><td>第 122、123 天</td></tr>
<tr><td>事务自调用</td><td>同类里 this.b() 不经过代理，b 上的 @Transactional 全部失效；REQUIRES_NEW 是“挂起当前事务、另开一个新事务”</td><td>第 124 天</td></tr>
<tr><td>RRF 公式</td><td>score = Σ 1/(k + 名次)，k 常取 60，作用是让第 1 名和第 2 名的差距别太大</td><td>第 125 天</td></tr>
</table>
`,
    quiz: [
      { code: "用户自定义了 ObjectMapper 的 @Bean，Spring Boot 的 JacksonAutoConfiguration 会？", opts: ["再建一个，容器里有两个","因为 @ConditionalOnMissingBean 跳过默认的","启动报错"], ans: 1, explain: "自动配置在用户配置之后处理，发现已有就让路。" },
      { code: "自定义 Starter 的自动配置类要登记在哪里（Boot 3）？", opts: ["application.yml","META-INF/spring/...AutoConfiguration.imports","主类上加 @Import"], ans: 1, explain: "登记在 imports 清单里，使用方引入依赖就能被发现，不需要改代码。" },
      { code: "拦截器 A、B 依次注册，正常请求时 postHandle 的执行顺序？", opts: ["A → B","B → A","并行执行"], ans: 1, explain: "preHandle 正序，postHandle 和 afterCompletion 倒序，像洋葱模型。" },
      { code: "DispatcherServlet 用 HandlerAdapter 调用处理器，这是什么模式？", opts: ["装饰器","适配器","观察者"], ans: 1, explain: "处理器形态各异，用适配器统一调用方式。" },
      { code: "Service 里 a() 调用同类的 b()，b() 上标了 @Transactional(propagation = REQUIRES_NEW)，外部调用 a()（a 没有事务注解），b 会开新事务吗？", opts: ["会","不会，this.b() 绕过了代理","会，但不提交"], ans: 1, explain: "自调用不经过代理，b 上的事务注解完全不起作用。" },
      { code: "RRF 融合时，一个切片只在向量路排第 1，另一个切片在两路都排第 2，谁分数高（k=60）？", opts: ["只在一路排第 1 的","两路都排第 2 的","一样高"], ans: 1, explain: "1/61 ≈ 0.0164，2/62 ≈ 0.0323。两路都靠前的结果更可信。" },
    ],
    recall: [
      ["用一段话串起本周 Spring 知识","启动时自动装配按条件注册 Bean，容器创建 Bean 并在 BPP 后置阶段生成代理；请求经 DispatcherServlet 找到 Controller，调用 Service 代理，事务拦截器开事务。Starter 是把自动配置打包复用，背后是 SPI 思想。"],
      ["本周最容易错的 3 个点？","postHandle 改不了 JSON 响应体、自调用让事务和 AOP 失效、自动配置类被 @ComponentScan 扫到导致条件判断不准。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week18-review.md</code> 写周复盘：① 两张流程图（自动装配、MVC 请求）拍照或用 Mermaid 画；② 周测和模拟面试里答错、卡住的题及原因；③ M18 迁移前后的指标对比；④ 下周（并发）目标。push 到 GitHub。",
    ai: "请扮演阿里的 Java 后端面试官，针对 Spring 原理做一轮 20 分钟模拟面试：覆盖 Spring Boot 自动装配、自定义 Starter、Spring MVC 请求流程、Spring 中的设计模式、事务失效。每次只问一个问题，根据我的回答追问到第三层；结束后按\"准确性、深度、表达\"三项各打 1～10 分，列出最需要补的 3 个知识点。不要提前给答案。",
  },

  127: {
    goal: "会用 4 种方式启动线程，能说清线程的 6 种状态和它们之间怎么转换",
    why: "并发是大厂 Java 面试的必考大块，线程状态和 sleep / wait 区别是第一道题；后面的线程池、锁全建立在这之上",
    theory: `
<p><b>结论</b>：Java 里真正启动线程的只有一种办法：<code>Thread.start()</code>。Runnable、Callable、线程池都只是"给线程准备任务"的不同写法。</p>
<p><b>和 JS 的根本区别</b>：JS 主线程只有一个，靠事件循环轮流执行回调，同一时刻只有一段 JS 在跑；Web Worker 之间默认不共享内存，靠 postMessage 传消息。Java 的多个线程<b>共享同一个堆</b>，可以同时读写同一个对象，并发问题就是从这里来的。</p>
<table>
<tr><th>写法</th><th>特点</th><th>什么时候用</th></tr>
<tr><td>继承 Thread</td><td>占用了唯一的继承名额，任务和线程绑死</td><td>基本不用</td></tr>
<tr><td>实现 Runnable</td><td>任务和线程分离，没有返回值</td><td>简单后台任务</td></tr>
<tr><td>Callable + FutureTask</td><td>有返回值，能抛受检异常，<code>get()</code> 阻塞等结果</td><td>要拿结果的任务</td></tr>
<tr><td>线程池 ExecutorService</td><td>复用线程，控制并发数</td><td><b>生产环境的标准做法</b>（第 21 周细讲）</td></tr>
<tr><td>虚拟线程（Java 21）</td><td>JVM 调度的轻量线程，可以开几十万个</td><td>大量 IO 等待的任务</td></tr>
</table>
<p><b>start 和 run 的区别</b>：<code>start()</code> 让 JVM 新建一个操作系统线程，再在新线程里调 <code>run()</code>；直接调 <code>run()</code> 只是普通方法调用，还在当前线程执行（代码里打印的是 main）。同一个 Thread 对象 start 两次会抛 <code>IllegalThreadStateException</code>。</p>
<p><b>6 种状态</b>（<code>Thread.State</code> 枚举）：</p>
<table>
<tr><th>状态</th><th>什么时候进入</th></tr>
<tr><td>NEW</td><td>new 出来还没 start</td></tr>
<tr><td>RUNNABLE</td><td>start 之后。包含操作系统层面的"就绪"和"运行中"，<b>阻塞在 Socket IO 上也显示 RUNNABLE</b></td></tr>
<tr><td>BLOCKED</td><td>等 synchronized 的锁</td></tr>
<tr><td>WAITING</td><td>无限期等待：<code>wait()</code>、<code>join()</code>、<code>LockSupport.park()</code></td></tr>
<tr><td>TIMED_WAITING</td><td>有超时的等待：<code>sleep(n)</code>、<code>wait(n)</code>、<code>join(n)</code></td></tr>
<tr><td>TERMINATED</td><td>run 执行完或抛出异常</td></tr>
</table>
<ul>
<li><b>sleep 和 wait</b>：sleep 是 Thread 的静态方法，<b>不释放锁</b>，到时间自己醒；wait 是 Object 的方法，必须在 synchronized 里调用，<b>会释放锁</b>，要等 notify 或超时，醒来后还要重新抢锁。</li>
<li><b>BLOCKED 和 WAITING</b>：BLOCKED 是"想进门但门锁着"；WAITING 是"进过门了，主动出来等通知"。用 ReentrantLock 等锁时显示的是 WAITING，不是 BLOCKED，因为它底层用的是 park。</li>
<li><b>中断</b>：<code>interrupt()</code> 只是设置一个标志，礼貌地请求停止。线程在 sleep / wait / join 时会立刻抛 <code>InterruptedException</code> 并清除标志。catch 住之后要么退出，要么调用 <code>Thread.currentThread().interrupt()</code> 恢复标志，<b>不要空 catch</b>。</li>
<li><b>不要用 stop()</b>：它会强行释放所有锁，对象可能停在一半的状态，已经被废弃。</li>
</ul>
<p><b>jstack 是什么</b>：JDK 自带的命令，<code>jstack &lt;pid&gt;</code> 打印这个 Java 进程里所有线程的调用栈和状态（叫“线程快照”），线上卡住、CPU 飙高时先用它看线程在干什么。注意它显示的是 Java 层面的状态，所以等 socket 数据的线程也显示 RUNNABLE。第 145 天会细讲排查流程。</p>
<p><b>面试这样答：</b>创建线程本质只有 Thread.start 一种，Runnable、Callable 是定义任务的方式，Callable 能拿返回值；生产中用线程池，Java 21 的 IO 密集场景可以用虚拟线程。线程有 6 种状态：NEW、RUNNABLE、BLOCKED、WAITING、TIMED_WAITING、TERMINATED。等 synchronized 锁是 BLOCKED，wait、join、park 是 WAITING，带超时的是 TIMED_WAITING。sleep 不释放锁，wait 释放锁而且必须在 synchronized 里调用。停止线程用 interrupt 配合检查标志，不用 stop。</p>`,
    code: { file: "ThreadLifecycle.java", verified: true, src: "import java.util.concurrent.*;\n\npublic class ThreadLifecycle {\n    // 自旋等待：直到线程真的进入目标状态再打印，保证输出确定\n    static void waitState(Thread t, Thread.State s) {\n        while (t.getState() != s) Thread.onSpinWait();\n        System.out.println(t.getName() + \" 现在是 \" + s);\n    }\n\n    public static void main(String[] args) throws Exception {\n        // 方式 1：Runnable（最常用，任务和线程分离）\n        int[] box = new int[1];\n        Thread t1 = new Thread(() -> box[0] = 1 + 2, \"runnable-线程\");\n        System.out.println(t1.getName() + \" 刚 new 出来是 \" + t1.getState());\n        t1.start();\n        t1.join();                                            // 等它跑完再读结果\n        System.out.println(\"t1 结果 = \" + box[0] + \"，状态 \" + t1.getState());\n\n        // 方式 2：Callable + FutureTask，能拿返回值、能抛异常\n        FutureTask<Integer> task = new FutureTask<>(() -> 10 * 10);\n        new Thread(task, \"callable-线程\").start();\n        System.out.println(\"Callable 返回 = \" + task.get()); // get 会阻塞到结果出来\n\n        // 方式 3：Java 21 虚拟线程，写法和普通线程一样\n        Thread vt = Thread.ofVirtual().name(\"虚拟线程\").start(() -> box[0] = 42);\n        vt.join();\n        System.out.println(vt.getName() + \" 是虚拟线程 \" + vt.isVirtual() + \"，结果 = \" + box[0]);\n\n        // run() 和 start() 的区别：run 只是普通方法调用，在当前线程执行\n        Thread t2 = new Thread(() -> System.out.println(\"run() 里当前线程是 \" + Thread.currentThread().getName()), \"t2\");\n        t2.run();\n\n        // 演示 BLOCKED / WAITING / TIMED_WAITING 三种等待状态\n        Object lock = new Object();\n        Thread blocked = new Thread(() -> { synchronized (lock) { } }, \"抢锁线程\");\n        Thread waiting = new Thread(() -> {\n            synchronized (lock) { try { lock.wait(); } catch (InterruptedException ignored) { } }\n        }, \"wait线程\");\n        Thread sleeping = new Thread(() -> {\n            try { Thread.sleep(60_000); } catch (InterruptedException e) { System.out.println(\"sleep线程 被中断，提前醒来\"); }\n        }, \"sleep线程\");\n\n        waiting.start();\n        waitState(waiting, Thread.State.WAITING);             // wait() 会释放锁\n        synchronized (lock) {\n            blocked.start();\n            waitState(blocked, Thread.State.BLOCKED);         // main 拿着锁，它只能排队\n            lock.notifyAll();                                 // 唤醒 wait线程，它要等 main 释放锁\n        }\n        sleeping.start();\n        waitState(sleeping, Thread.State.TIMED_WAITING);\n        sleeping.interrupt();                                 // 中断是\"礼貌地请求停止\"\n        for (Thread t : new Thread[]{blocked, waiting, sleeping}) t.join();\n        System.out.println(\"全部结束：\" + blocked.getState() + \" \" + waiting.getState() + \" \" + sleeping.getState());\n    }\n}", run: "java ThreadLifecycle.java", output: "runnable-线程 刚 new 出来是 NEW\nt1 结果 = 3，状态 TERMINATED\nCallable 返回 = 100\n虚拟线程 是虚拟线程 true，结果 = 42\nrun() 里当前线程是 main\nwait线程 现在是 WAITING\n抢锁线程 现在是 BLOCKED\nsleep线程 现在是 TIMED_WAITING\nsleep线程 被中断，提前醒来\n全部结束：TERMINATED TERMINATED TERMINATED" },
    quiz: [
      { code: "Thread t = new Thread(() -> System.out.println(Thread.currentThread().getName()), \"worker\");\nt.run();", opts: ["worker","main","Thread-0"], ans: 1, explain: "run() 只是普通方法调用，在当前线程（main）执行。" },
      { code: "Thread t = new Thread(() -> {});\nt.start();\nt.start();", opts: ["正常运行两次","抛 IllegalThreadStateException","第二次被忽略"], ans: 1, explain: "线程只能启动一次，状态不是 NEW 就不能再 start。" },
      { code: "线程 A 在 synchronized(lock) 里调用了 Thread.sleep(5000)，线程 B 想进入 synchronized(lock)，B 处于什么状态？", opts: ["TIMED_WAITING","BLOCKED","RUNNABLE"], ans: 1, explain: "sleep 不释放锁，B 在等锁，所以是 BLOCKED。A 才是 TIMED_WAITING。" },
      { code: "线程正在 socket.read() 上等对方发数据，jstack 里看到的状态是？", opts: ["BLOCKED","WAITING","RUNNABLE"], ans: 2, explain: "Java 的 RUNNABLE 包含了操作系统层面的 IO 阻塞，这是排查线上问题时常见的误判点。" },
    ],
    recall: [
      ["线程有哪 6 种状态？","NEW、RUNNABLE、BLOCKED（等 synchronized 锁）、WAITING（wait / join / park）、TIMED_WAITING（带超时的等待）、TERMINATED。"],
      ["sleep 和 wait 的区别？","sleep 是 Thread 的静态方法，不释放锁；wait 是 Object 的方法，必须在 synchronized 里调用，会释放锁，被 notify 后要重新抢锁。"],
      ["怎么正确停止一个线程？","调用 interrupt() 设置中断标志，线程里检查标志或在 InterruptedException 中退出；不要用已废弃的 stop()。"],
    ],
    task: "写 <code>Download.java</code>：用 Callable 模拟下载 3 个文件（每个任务返回文件名和\"大小\"，大小写死），分别用 3 个线程执行，最后按文件名顺序打印结果和总大小。再加一个\"取消下载\"：第 3 个任务里用 <code>while (!Thread.currentThread().isInterrupted())</code> 循环，main 调用 interrupt 后它要打印\"已取消\"并退出。输出必须每次一样。",
    ai: "我刚学了 Java 线程的创建和 6 种状态。请给我 5 个代码片段，每段让我说出某个线程在某一时刻的状态（NEW / RUNNABLE / BLOCKED / WAITING / TIMED_WAITING / TERMINATED）。一次给一段，我回答后你再讲对错和原因，不要提前给答案。",
  },

  128: {
    goal: "会用 synchronized 的三种写法，能讲清它锁的是什么、Monitor 怎么工作、锁升级的过程",
    why: "\"synchronized 原理和锁升级\"是并发面试最高频的题之一；用错锁对象是线上超卖、余额错乱的常见原因",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>CAS</td><td>比较并交换：值等于预期才改，CPU 一条指令完成，第 130 天细讲</td></tr><tr><td>JIT</td><td>即时编译器：把热点字节码编译成机器码，像 V8 的 TurboFan</td></tr><tr><td>逃逸分析</td><td>JIT 判断对象会不会被别的线程拿到，不会就能去掉锁</td></tr><tr><td>载体线程</td><td>真正在 CPU 上跑虚拟线程的平台线程，第 144 天细讲</td></tr><tr><td>pinning</td><td>虚拟线程被“钉”在载体线程上让不出去，阻塞时连真线程一起卡住</td></tr></table>
<p><b>结论</b>：synchronized 锁的永远是<b>一个对象</b>。同一时刻只有一个线程能持有这个对象的锁，所以被它包住的代码同时具备<b>原子性、可见性、有序性</b>。</p>
<p><b>为什么 count++ 会出错</b>：它是三步：读出 count、加 1、写回去。两个线程都读到 5，各自加 1 写回 6，结果少加了一次。代码里不加锁的结果只能保证 ≤ 20000，加锁后一定是 20000。</p>
<table>
<tr><th>写法</th><th>锁的对象</th><th>注意</th></tr>
<tr><td>修饰实例方法</td><td>this（当前实例）</td><td>两个实例之间互不影响</td></tr>
<tr><td>修饰 static 方法</td><td>类对象 Xxx.class</td><td>和实例锁不是同一把锁</td></tr>
<tr><td>代码块 <code>synchronized (obj)</code></td><td>括号里的对象</td><td>推荐，锁的范围最小；锁对象用 private final</td></tr>
</table>
<p><b>底层原理</b>：</p>
<ul>
<li>代码块编译成 <code>monitorenter</code> / <code>monitorexit</code> 两条字节码，异常路径还有一条 monitorexit，保证抛异常也会释放锁；方法上则是一个 <code>ACC_SYNCHRONIZED</code> 标志。</li>
<li>每个对象的<b>对象头</b>里有一段 Mark Word，记录锁状态。竞争激烈时会关联一个 <b>Monitor</b>（HotSpot 里叫 ObjectMonitor）：<code>owner</code> 是持有锁的线程，<code>EntryList</code> 是排队抢锁的线程（BLOCKED），<code>WaitSet</code> 是调用了 wait 的线程（WAITING），<code>recursions</code> 是重入次数。</li>
<li><b>可重入</b>：持有锁的线程再次进入同一把锁，只是计数 +1，所以代码里 <code>withdrawTwice</code> 调 <code>withdraw</code> 不会把自己锁死。</li>
</ul>
<p><b>锁升级</b>：为了让"没什么竞争"的场景足够快，JVM 会按竞争程度逐步升级：</p>
<table>
<tr><th>状态</th><th>怎么实现</th><th>适合</th></tr>
<tr><td>无锁</td><td>-</td><td>没有线程加锁</td></tr>
<tr><td>偏向锁</td><td>Mark Word 记下线程 ID，同一线程再来不做任何同步操作</td><td>始终只有一个线程</td></tr>
<tr><td>轻量级锁</td><td>在线程栈里放 Lock Record，用 CAS 把 Mark Word 指向它；失败就自旋一会儿</td><td>多线程交替执行，几乎不同时抢</td></tr>
<tr><td>重量级锁</td><td>膨胀成 Monitor，抢不到的线程挂起，靠操作系统唤醒</td><td>真正激烈的竞争</td></tr>
</table>
<p><b>加分点</b>：偏向锁在 JDK 15 默认关闭（JEP 374），JDK 18 起相关参数被移除，所以 JDK 21 实际是<b>无锁 → 轻量级锁 → 重量级锁</b>。面试先讲经典四级，再补这一句，能体现你跟进了新版本。另外 JIT 还有<b>锁消除</b>（逃逸分析发现对象不会被别的线程访问就去掉锁）和<b>锁粗化</b>（循环里反复加解锁合并成一次）。</p>
<p><b>虚拟线程的坑</b>：JDK 21 里虚拟线程在 synchronized 块里做阻塞 IO，会把底层的载体线程一起卡住（pinning），JDK 24 的 JEP 491 才解决。所以 JDK 21 上配合虚拟线程时，长时间持锁的地方建议用 ReentrantLock。</p>
<p><b>面试这样答：</b>synchronized 锁的是对象，实例方法锁 this，静态方法锁 Class 对象，代码块锁括号里的对象。它通过 monitorenter 和 monitorexit 实现，竞争时对象关联一个 Monitor，里面有持有者、等锁队列和等待队列，支持重入。为了降低开销，锁会按竞争程度从无锁升级到偏向锁、轻量级锁、重量级锁；JDK 15 以后偏向锁默认关闭，JDK 21 上实际是无锁、轻量级、重量级三级。它能保证原子性、可见性和有序性。</p>`,
    code: { file: "SyncDemo.java", verified: true, src: "public class SyncDemo {\n    static int unsafeCount = 0;   // 不加锁\n    static int safeCount = 0;     // 加锁\n    static final Object LOCK = new Object();\n\n    // 两个线程各加 n 次，join 等它们都结束\n    static void runTwice(Runnable r) throws InterruptedException {\n        Thread a = new Thread(r), b = new Thread(r);\n        a.start(); b.start();\n        a.join(); b.join();\n    }\n\n    // synchronized 修饰实例方法：锁的是 this\n    static class Account {\n        private int balance = 100;\n        synchronized boolean withdraw(int n) {\n            if (balance < n) return false;\n            balance -= n;\n            return true;\n        }\n        // 可重入：已经持有 this 锁，再调另一个 synchronized 方法不会把自己锁死\n        synchronized boolean withdrawTwice(int n) { return withdraw(n) && withdraw(n); }\n        synchronized int balance() { return balance; }\n    }\n\n    public static void main(String[] args) throws InterruptedException {\n        int n = 10_000;\n        // count++ 是\"读-改-写\"三步，不是原子操作\n        runTwice(() -> { for (int i = 0; i < n; i++) unsafeCount++; });\n        runTwice(() -> { for (int i = 0; i < n; i++) synchronized (LOCK) { safeCount++; } });\n\n        // 不加锁的值每次可能不同，所以只打印确定的结论\n        System.out.println(\"不加锁结果 ≤ 20000：\" + (unsafeCount <= 2 * n));\n        System.out.println(\"加锁后结果 = \" + safeCount);\n\n        Account acc = new Account();\n        System.out.println(\"可重入：连续取两次 30 成功 \" + acc.withdrawTwice(30) + \"，余额 \" + acc.balance());\n\n        // 10 个线程同时抢着取 10 元，余额 40 只够 4 次\n        int[] ok = new int[1];\n        Thread[] ts = new Thread[10];\n        for (int i = 0; i < ts.length; i++) {\n            ts[i] = new Thread(() -> { if (acc.withdraw(10)) synchronized (ok) { ok[0]++; } });\n            ts[i].start();\n        }\n        for (Thread t : ts) t.join();\n        System.out.println(\"成功取款 \" + ok[0] + \" 次，余额 \" + acc.balance() + \"，没有扣成负数：\" + (acc.balance() >= 0));\n    }\n}", run: "java SyncDemo.java", output: "不加锁结果 ≤ 20000：true\n加锁后结果 = 20000\n可重入：连续取两次 30 成功 true，余额 40\n成功取款 4 次，余额 0，没有扣成负数：true" },
    quiz: [
      { code: "class A {\n  synchronized void f() {}\n  static synchronized void g() {}\n}\n线程 1 调 a.f()，线程 2 同时调 A.g()，会互相阻塞吗？", opts: ["会，都是 A 的锁","不会，一个锁 this，一个锁 A.class","取决于 JVM"], ans: 1, explain: "实例锁和类锁是两把不同的锁。" },
      { code: "synchronized (new Object()) { count++; }\n多个线程执行，count 安全吗？", opts: ["安全","不安全，每次锁的都是新对象，等于没加锁"], ans: 1, explain: "锁对象必须是所有线程共享的同一个对象，一般用 private final Object lock。" },
      { code: "同一个线程在 synchronized 方法里调用同一对象的另一个 synchronized 方法，会怎样？", opts: ["死锁","正常执行，synchronized 可重入","抛异常"], ans: 1, explain: "Monitor 记录持有者和重入次数，同一线程再次进入只是计数 +1。" },
      { code: "在 JDK 21 默认配置下，synchronized 的锁状态会经过偏向锁吗？", opts: ["会，经典四级都有","不会，偏向锁 JDK 15 起默认关闭，JDK 18 起相关参数已移除"], ans: 1, explain: "实际是无锁 → 轻量级锁 → 重量级锁。" },
    ],
    recall: [
      ["synchronized 锁的是什么？","一个对象：实例方法锁 this，静态方法锁 Class 对象，代码块锁括号里指定的对象。"],
      ["讲一下锁升级","无锁 → 偏向锁（记录线程 ID）→ 轻量级锁（CAS + 自旋）→ 重量级锁（Monitor，线程挂起）；JDK 15 起偏向锁默认关闭。"],
      ["Monitor 里有哪些关键结构？","owner（持有锁的线程）、EntryList（等锁的线程）、WaitSet（调用 wait 的线程）、recursions（重入次数）。"],
    ],
    task: "写 <code>Ticket.java</code>：3 个窗口（线程）同时卖 100 张票，每卖一张记一次。要求：① 用 synchronized 代码块保证不超卖，最后打印\"共卖出 100 张，是否超卖：false\"；② 再写一个故意锁错对象的版本（每个窗口锁自己的 this），只打印\"卖出张数 ≥ 100：true\"这类确定的结论，并在注释里解释为什么锁错了。",
    ai: "我学了 synchronized 和锁升级。请扮演面试官，从\"synchronized 和 ReentrantLock 有什么区别\"开始追问，逐步深入到对象头、Monitor、锁升级、JDK 新版本的变化。一次只问一个，我答完你指出不准确的地方再追问，不要直接给答案。",
  },

  129: {
    goal: "能说清 JMM 的三大问题、volatile 能管什么不能管什么，以及双重检查单例为什么必须加 volatile",
    why: "\"volatile 的作用和原理\"、\"DCL 为什么要 volatile\"是并发八股必考；状态标志没加 volatile 会导致线程永远停不下来",
    theory: `
<p><b>结论</b>：volatile 只管两件事：<b>可见性</b>（一个线程改了，别的线程马上能看到）和<b>有序性</b>（禁止它前后的指令被重排）。它<b>不保证原子性</b>，count++ 照样会丢。</p>
<p><b>JMM（Java 内存模型）是什么</b>：它是一套规则，规定一个线程的写什么时候对另一个线程可见。可以把它理解成：每个线程有自己的<b>工作内存</b>（对应 CPU 缓存、寄存器），共享变量在<b>主内存</b>。线程先在自己的工作内存里改，什么时候写回、别人什么时候重新读，不加约束就不确定。</p>
<table>
<tr><th>问题</th><th>原因</th><th>谁能解决</th></tr>
<tr><td>原子性</td><td>count++ 分三步，中间可能被打断</td><td>synchronized、Lock、原子类</td></tr>
<tr><td>可见性</td><td>改动停在 CPU 缓存里，别的线程读旧值</td><td>volatile、synchronized、final</td></tr>
<tr><td>有序性</td><td>编译器和 CPU 为了性能重排指令</td><td>volatile、synchronized</td></tr>
</table>
<p><b>volatile 怎么实现</b>：JVM 在 volatile 读写前后插入<b>内存屏障</b>。写 volatile 时，前面所有的写都会先刷出去；读 volatile 时，后面的读都要重新从内存拿。在 x86 上，volatile 写会带一条 <code>lock</code> 前缀指令，它会让其他 CPU 缓存里的这行数据失效。</p>
<p><b>happens-before 规则</b>（面试说出 4 条就够）：</p>
<ul>
<li>程序顺序：同一线程里，前面的操作对后面可见。</li>
<li>锁：解锁 happens-before 之后对同一把锁的加锁。</li>
<li><b>volatile</b>：对 volatile 变量的写 happens-before 之后对它的读。代码里写 <code>data = 42</code> 再写 <code>ready = true</code>，读到 ready 为 true 的线程一定能看到 data 是 42。</li>
<li>线程：<code>start()</code> 之前的操作对新线程可见；线程里的操作对 <code>join()</code> 返回后的线程可见。</li>
<li>传递性：A 先于 B，B 先于 C，则 A 先于 C。</li>
</ul>
<p><b>双重检查单例为什么要 volatile</b>：<code>instance = new Config()</code> 实际分三步：① 分配内存 ② 执行构造器初始化 ③ 把引用赋给 instance。② 和 ③ 可能被重排成 ①③②。线程 A 执行完 ③ 还没执行 ②，线程 B 在外层检查看到 instance 不为 null，直接拿去用，用到的是<b>还没初始化完的对象</b>。加 volatile 禁止这种重排。</p>
<pre>// 状态标志：最典型的 volatile 用法
private volatile boolean running = true;
public void stop() { running = false; }        // 一个线程写
public void loop() { while (running) { ... } } // 另一个线程读
// 不加 volatile，JIT 可能把 running 提到循环外只读一次，变成死循环</pre>
<ul>
<li><b>适合 volatile</b>：一写多读的状态标志、DCL 单例、发布一个不可变的配置对象。</li>
<li><b>不适合</b>：计数器、"先检查再修改"这类复合操作，要用原子类或锁。</li>
<li><b>前端类比</b>：JS 单线程，基本遇不到这个问题；只有 <code>SharedArrayBuffer</code> 多个 Worker 共享内存时，才需要用 <code>Atomics</code> 保证可见性和顺序。</li>
</ul>
<p><b>面试这样答：</b>JMM 定义了线程之间共享变量的可见性规则，要解决原子性、可见性、有序性三个问题。volatile 通过内存屏障保证可见性和禁止重排，但不保证原子性，所以 count++ 用 volatile 还是会丢。它的核心规则是对 volatile 的写 happens-before 之后对它的读。典型用法是状态标志和双重检查单例：new 对象可能被重排成先赋引用再初始化，别的线程会拿到半初始化的对象，加 volatile 能禁止这种重排。</p>`,
    code: { file: "VolatileDemo.java", verified: true, src: "import java.util.concurrent.CountDownLatch;\nimport java.util.concurrent.atomic.AtomicInteger;\n\npublic class VolatileDemo {\n    // 1. 可见性：volatile 保证 main 改了 stop，worker 一定能看到\n    static volatile boolean stop = false;\n\n    // 2. 有序性：写 ready（volatile）之前的普通写，对读到 ready=true 的线程都可见\n    static int data = 0;\n    static volatile boolean ready = false;\n\n    // 3. 不保证原子性\n    static volatile int volatileCount = 0;\n\n    // 4. 双重检查单例：instance 必须是 volatile，防止拿到\"半初始化\"的对象\n    static class Config {\n        private static volatile Config instance;\n        final String url;\n        private Config() { url = \"jdbc:mysql://localhost/demo\"; }\n        static Config get() {\n            if (instance == null) {\n                synchronized (Config.class) {\n                    if (instance == null) instance = new Config();\n                }\n            }\n            return instance;\n        }\n    }\n\n    public static void main(String[] args) throws Exception {\n        CountDownLatch started = new CountDownLatch(1);\n        Thread worker = new Thread(() -> {\n            started.countDown();\n            long loops = 0;\n            while (!stop) loops++;              // 如果 stop 不是 volatile，这里可能永远读缓存里的 false\n        });\n        worker.start();\n        started.await();\n        stop = true;\n        worker.join(3000);\n        System.out.println(\"worker 已退出：\" + !worker.isAlive());\n\n        Thread reader = new Thread(() -> {\n            while (!ready) Thread.onSpinWait();\n            System.out.println(\"读到 ready=true 后，data = \" + data);\n        });\n        reader.start();\n        data = 42;                              // 普通写\n        ready = true;                           // volatile 写：把前面的写一起\"发布\"出去\n        reader.join();\n\n        AtomicInteger atomicCount = new AtomicInteger();\n        Runnable add = () -> { for (int i = 0; i < 10_000; i++) { volatileCount++; atomicCount.incrementAndGet(); } };\n        Thread a = new Thread(add), b = new Thread(add);\n        a.start(); b.start(); a.join(); b.join();\n        System.out.println(\"volatile 计数 ≤ 20000：\" + (volatileCount <= 20_000) + \"（++ 不是原子操作，可能丢失更新）\");\n        System.out.println(\"AtomicInteger 计数 = \" + atomicCount.get());\n\n        Config[] got = new Config[2];\n        Thread c1 = new Thread(() -> got[0] = Config.get()), c2 = new Thread(() -> got[1] = Config.get());\n        c1.start(); c2.start(); c1.join(); c2.join();\n        System.out.println(\"两个线程拿到同一个单例：\" + (got[0] == got[1]) + \"，url 已初始化：\" + (got[0].url != null));\n    }\n}", run: "java VolatileDemo.java", output: "worker 已退出：true\n读到 ready=true 后，data = 42\nvolatile 计数 ≤ 20000：true（++ 不是原子操作，可能丢失更新）\nAtomicInteger 计数 = 20000\n两个线程拿到同一个单例：true，url 已初始化：true" },
    quiz: [
      { code: "static volatile int count = 0;\n// 两个线程各执行 10000 次 count++\n最终 count 一定是 20000 吗？", opts: ["一定是","不一定，volatile 不保证原子性"], ans: 1, explain: "count++ 是读-改-写三步，volatile 只保证每次读到最新值，挡不住两个线程同时读到同一个值。" },
      { code: "双重检查单例里 instance 不加 volatile，最可能出现的问题是？", opts: ["创建出两个实例","别的线程拿到还没初始化完的对象","死锁"], ans: 1, explain: "synchronized 保证只创建一次；问题出在赋值和初始化被重排，外层检查不在锁里。" },
      { code: "int data = 0; volatile boolean ready = false;\n线程 A：data = 42; ready = true;\n线程 B：if (ready) print(data);\n如果 B 打印了，打印出的值可能是？", opts: ["只可能是 42","可能是 0 或 42"], ans: 0, explain: "volatile 写之前的普通写，对读到这个 volatile 值的线程都可见（happens-before）。B 读到 ready 为 true 时才会打印，打印的一定是 42。" },
      { code: "下面哪个不能保证可见性？", opts: ["volatile","synchronized","普通 static 变量"], ans: 2, explain: "普通变量的修改什么时候对其他线程可见是不确定的。" },
    ],
    recall: [
      ["volatile 能保证什么、不能保证什么？","保证可见性和有序性（禁止重排），不保证原子性。"],
      ["DCL 单例为什么要加 volatile？","new 对象分为分配内存、初始化、赋引用三步，后两步可能重排，别的线程会拿到半初始化的对象；volatile 禁止这种重排。"],
      ["说几条 happens-before 规则","程序顺序规则、锁规则（解锁先于后续加锁）、volatile 规则（写先于后续读）、线程 start / join 规则、传递性。"],
    ],
    task: "写 <code>Config.java</code>：一个线程每隔一会儿\"重新加载配置\"（创建一个新的不可变 record 对象并赋给 <code>volatile</code> 字段），另外 3 个线程循环读取配置，读够 5 次后退出。要求：① 只打印确定的结论，比如\"3 个读线程全部退出：true\"\"读到的配置都不是 null：true\"；② 在注释里说明为什么这里用 volatile 就够了，不需要 synchronized。",
    ai: "我在学 JMM 和 volatile。请用苏格拉底式提问帮我理解\"为什么 DCL 单例要加 volatile\"：不要直接讲答案，从\"new 一个对象分几步\"开始一步步引导，让我自己推出重排会导致什么问题。",
  },

  130: {
    goal: "能手写 CAS 自旋，说清 CAS 的三大问题（ABA、自旋开销、只能管一个变量）和各自的解决办法",
    why: "原子类、AQS、ConcurrentHashMap 底层都靠 CAS；\"乐观锁和悲观锁\"、\"ABA 问题\"是高频题，数据库 version 乐观锁也是同一个思想",
    theory: `
<p><b>结论</b>：CAS（Compare And Swap）是 CPU 提供的一条原子指令："<b>如果内存里的值还是我上次看到的 A，就把它改成 B，否则什么都不做并告诉我失败了</b>"。失败了就重读再试，这就是自旋。不加锁也能保证原子性。</p>
<pre>// AtomicInteger.incrementAndGet 的思路（就是代码里的 casIncrement）
while (true) {
    int old = value;                       // 1. 读
    if (compareAndSet(old, old + 1)) break; // 2. 比较并交换，失败就重来
}</pre>
<ul>
<li><b>硬件层</b>：x86 上是 <code>lock cmpxchg</code> 指令，lock 前缀保证这条指令执行期间别的 CPU 不能改这块内存。</li>
<li><b>Java 层</b>：以前靠 <code>Unsafe.compareAndSwapInt</code>，JDK 9 起推荐 <code>VarHandle</code>。AtomicInteger 的 <code>getAndAdd</code> 在 x86 上会被 JIT 直接编译成 <code>lock xadd</code>，连自旋都省了。</li>
<li><b>和 volatile 的关系</b>：原子类内部的 value 是 volatile 的，保证读到最新值；CAS 保证"读-改-写"不被打断。两者合起来才完整。</li>
</ul>
<table>
<tr><th>CAS 的问题</th><th>怎么回事</th><th>解决办法</th></tr>
<tr><td>ABA</td><td>值从 A 变 B 又变回 A，CAS 以为没人动过</td><td><code>AtomicStampedReference</code> 加版本号；数据库里用 version 字段</td></tr>
<tr><td>自旋开销</td><td>竞争激烈时大量线程反复失败重试，CPU 空转</td><td><code>LongAdder</code> 把热点分散到多个 Cell；竞争太激烈就改用锁</td></tr>
<tr><td>只能管一个变量</td><td>CAS 一次只能原子地改一个值</td><td>把多个值包进一个不可变对象，用 <code>AtomicReference</code>；或者加锁</td></tr>
</table>
<p><b>ABA 什么时候真的有害</b>：数值计数一般无所谓，A 就是 A。有害的是<b>引用</b>的场景，比如无锁栈：线程 1 看到栈顶是节点 A，准备把栈顶改成 A.next；这期间别人弹出 A、弹出 B、又把 A 压回去，A.next 已经变了，线程 1 的 CAS 却成功了，栈结构被破坏。</p>
<p><b>LongAdder 为什么快</b>：AtomicLong 所有线程抢一个变量；LongAdder 有一个 base 和一个 Cell 数组，竞争时每个线程按哈希落到不同的 Cell 上各加各的，<code>sum()</code> 时再把它们加起来。代价是 sum 不是一个精确的瞬时快照，适合统计 QPS、计数这种"最终准确就行"的场景。</p>
<table>
<tr><th></th><th>悲观锁（synchronized、Lock）</th><th>乐观锁（CAS）</th></tr>
<tr><td>想法</td><td>肯定有人抢，先锁上再改</td><td>大概没人抢，改的时候检查一下</td></tr>
<tr><td>失败时</td><td>线程挂起排队</td><td>重试（自旋）</td></tr>
<tr><td>适合</td><td>竞争激烈、临界区长</td><td>竞争少、操作很短</td></tr>
<tr><td>数据库里</td><td>SELECT ... FOR UPDATE</td><td>UPDATE ... SET v = v + 1 WHERE id = ? AND version = ?</td></tr>
</table>
<p><b>前端类比</b>：乐观锁像前端表单提交带上 <code>updatedAt</code> 或 ETag（<code>If-Match</code>），服务端发现数据已被别人改过就返回 409，让用户刷新重试。</p>
<p><b>影响行数</b>：UPDATE 执行后数据库会返回“影响了几行”。WHERE 条件一行都没匹配上就返回 0，不报错。乐观锁更新返回 0，说明 version 已经被别人改掉了，要重新读最新数据再试（或提示用户）。</p>
<p><b>面试这样答：</b>CAS 是比较并交换，CPU 用一条原子指令完成"值等于期望值才更新"，Java 的原子类通过 volatile 加 CAS 自旋实现无锁的原子操作，属于乐观锁。它有三个问题：ABA 问题用 AtomicStampedReference 加版本号解决；竞争激烈时自旋浪费 CPU，可以用 LongAdder 分散热点或者改用锁；只能保证一个变量，多个变量用 AtomicReference 包成一个对象。数据库的 version 乐观锁也是同样的思路。</p>`,
    code: { file: "CasDemo.java", verified: true, src: "import java.util.concurrent.atomic.*;\n\npublic class CasDemo {\n    // 手写自旋 CAS：读旧值 → 算新值 → 比较并交换，失败就重试\n    static final AtomicInteger counter = new AtomicInteger();\n\n    static void casIncrement() {\n        while (true) {\n            int old = counter.get();\n            if (counter.compareAndSet(old, old + 1)) return;     // 期间没人改过，交换成功\n            Thread.onSpinWait();                                  // 被别人抢先了，提示 CPU 后重来\n        }\n    }\n\n    static void runThreads(int threads, Runnable r) throws InterruptedException {\n        Thread[] ts = new Thread[threads];\n        for (int i = 0; i < threads; i++) { ts[i] = new Thread(r); ts[i].start(); }\n        for (Thread t : ts) t.join();\n    }\n\n    public static void main(String[] args) throws InterruptedException {\n        // 1. CAS 的语义：只有当前值等于期望值时才更新\n        AtomicInteger x = new AtomicInteger(0);\n        System.out.println(\"CAS(0→1) 成功：\" + x.compareAndSet(0, 1) + \"，当前 \" + x.get());\n        System.out.println(\"CAS(0→2) 成功：\" + x.compareAndSet(0, 2) + \"，当前 \" + x.get());\n\n        // 2. 4 个线程各自增 5000 次，不加锁也正确\n        runThreads(4, () -> { for (int i = 0; i < 5000; i++) casIncrement(); });\n        System.out.println(\"手写 CAS 自增结果 = \" + counter.get());\n\n        // 3. LongAdder：高并发计数更快（分散到多个 cell，最后求和）\n        LongAdder adder = new LongAdder();\n        runThreads(4, () -> { for (int i = 0; i < 5000; i++) adder.increment(); });\n        System.out.println(\"LongAdder 结果 = \" + adder.sum());\n\n        // 4. ABA 问题：值从 A 变 B 又变回 A，普通 CAS 发现不了\n        AtomicReference<String> ref = new AtomicReference<>(\"A\");\n        String seen = ref.get();                 // 线程 1 读到 A，准备改成 C\n        ref.set(\"B\"); ref.set(\"A\");             // 期间线程 2 把它改成 B 又改回 A\n        System.out.println(\"普通 CAS 没发现 ABA，更新成功：\" + ref.compareAndSet(seen, \"C\"));\n\n        // 解决：带版本号的 AtomicStampedReference，每改一次版本 +1\n        AtomicStampedReference<String> sref = new AtomicStampedReference<>(\"A\", 0);\n        int seenStamp = sref.getStamp();         // 线程 1 记下版本 0\n        sref.compareAndSet(\"A\", \"B\", 0, 1);\n        sref.compareAndSet(\"B\", \"A\", 1, 2);\n        boolean ok = sref.compareAndSet(\"A\", \"C\", seenStamp, seenStamp + 1);\n        System.out.println(\"带版本号的 CAS 发现被改过，更新成功：\" + ok + \"，当前版本 \" + sref.getStamp());\n    }\n}", run: "java CasDemo.java", output: "CAS(0→1) 成功：true，当前 1\nCAS(0→2) 成功：false，当前 1\n手写 CAS 自增结果 = 20000\nLongAdder 结果 = 20000\n普通 CAS 没发现 ABA，更新成功：true\n带版本号的 CAS 发现被改过，更新成功：false，当前版本 2" },
    quiz: [
      { code: "AtomicInteger x = new AtomicInteger(5);\nSystem.out.println(x.compareAndSet(4, 10) + \" \" + x.get());", opts: ["true 10","false 5","false 10"], ans: 1, explain: "当前值是 5 不等于期望值 4，CAS 失败，值不变。" },
      { code: "统计接口 QPS，几百个线程同时 +1，用哪个最合适？", opts: ["synchronized 包住 long","AtomicLong","LongAdder"], ans: 2, explain: "高并发写多读少的计数，LongAdder 把竞争分散到多个 Cell，吞吐量更高。" },
      { code: "下面哪种场景 ABA 问题会造成实际错误？", opts: ["计数器从 5 变 6 又变回 5","无锁栈的栈顶节点被弹出又压回","布尔开关从 true 变 false 再变 true"], ans: 1, explain: "引用相同但关联的数据（next 指针）已经变了，CAS 却成功了。" },
      { code: "UPDATE stock SET num = num - 1, version = version + 1 WHERE id = 1 AND version = 7;\n已知 id=1 的记录存在，返回影响行数 0，说明？", opts: ["SQL 写错了","别人已经先改过（version 不是 7 了），需要重读重试","库存为 0"], ans: 1, explain: "这就是数据库里的 CAS：版本号不匹配就不更新。" },
    ],
    recall: [
      ["什么是 CAS？","比较并交换：只有当内存值等于期望值时才更新为新值，由 CPU 一条原子指令完成，失败就重试。"],
      ["CAS 有哪三个问题，怎么解决？","ABA（加版本号 AtomicStampedReference）、自旋开销大（LongAdder 分散热点或改用锁）、只能管一个变量（AtomicReference 包对象或加锁）。"],
      ["LongAdder 为什么比 AtomicLong 快？","竞争时把累加分散到多个 Cell，各线程加各自的 Cell，sum 时再汇总，减少了对同一个变量的 CAS 冲突。"],
    ],
    task: "写 <code>Inventory.java</code>：用 <code>AtomicInteger</code> 实现库存扣减 <code>boolean deduct(int n)</code>，库存不够返回 false，<b>不允许用锁</b>，必须用 CAS 循环（先检查够不够，再 compareAndSet）。初始库存 100，10 个线程各扣 15 次、每次 1 件，最后打印\"扣减成功 100 次，剩余 0，是否扣成负数：false\"。",
    ai: "我在学 CAS 和原子类。请给我出 4 道场景选择题（比如计数、库存、单例、配置刷新），每题让我选用 synchronized、volatile、AtomicXxx、LongAdder 中的哪一个，并说出理由。一次一道，我回答后你点评，不要提前给答案。",
  },

  131: {
    goal: "能画出 Thread → ThreadLocalMap → Entry 的结构，说清 ThreadLocal 内存泄漏和线程池\"串号\"是怎么发生的、怎么防",
    why: "用户上下文、traceId、事务连接都靠 ThreadLocal；线程池里忘记 remove 导致 A 用户看到 B 用户数据，是真实的线上事故",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>GC</td><td>垃圾回收：JVM 自动回收没人引用的对象，像 JS 引擎的 GC</td></tr><tr><td>开放地址法</td><td>哈希冲突时不挂链表，顺着数组往后找空位放</td></tr><tr><td>MDC</td><td>日志里按线程存的上下文，常放 traceId，底层是 ThreadLocal</td></tr><tr><td>Spring Security</td><td>Spring 的登录鉴权框架，当前登录用户默认存在 ThreadLocal 里</td></tr><tr><td>0x61c88647</td><td>黄金分割数 0x9E3779B9 的相反数，按它递增哈希最分散</td></tr></table>
<p><b>结论</b>：ThreadLocal 让每个线程有一份<b>自己的变量副本</b>，线程之间互不干扰。用法铁律：<b>set 之后一定要在 finally 里 remove</b>，否则线程池复用线程时会读到上一个请求的数据。</p>
<p><b>数据到底存在哪</b>：不是存在 ThreadLocal 里，而是存在<b>每个 Thread 对象</b>的 <code>threadLocals</code> 字段里，它是一个 <code>ThreadLocalMap</code>：</p>
<pre>Thread 对象
 └─ threadLocals : ThreadLocalMap
     └─ Entry[] table
         ├─ Entry( key = 弱引用 → ThreadLocal 对象 USER, value = 强引用 → "user-1001" )
         └─ Entry( key = 弱引用 → ThreadLocal 对象 TRACE, value = "trace-abc" )</pre>
<p><code>USER.get()</code> 的过程：拿到当前线程 → 拿它的 ThreadLocalMap → 用 USER 这个 ThreadLocal 对象作为 key 去查。所以同一个 USER，在不同线程里查的是不同的 Map。</p>
<ul>
<li><b>哈希冲突</b>：ThreadLocalMap 没用链表，用的是<b>开放地址法</b>（线性探测，冲突就往后找空位）。每个 ThreadLocal 的哈希值每次递增 <code>0x61c88647</code>，这个数和黄金分割有关，能让哈希值在 2 的幂长度的数组里分布得很均匀。</li>
</ul>
<p><b>内存泄漏是怎么来的</b>：</p>
<ol>
<li>Entry 的 key 是<b>弱引用</b>，value 是<b>强引用</b>。</li>
<li>如果外面已经没人引用这个 ThreadLocal 对象，GC 后 key 变成 null。</li>
<li>但 value 还被 <code>Thread → ThreadLocalMap → Entry → value</code> 这条强引用链抓着。</li>
<li>线程池里的线程一直不结束，这个 value 就一直回收不了。</li>
</ol>
<p><b>为什么 key 要用弱引用</b>：如果 key 是强引用，连 ThreadLocal 对象本身也回收不了，泄漏更严重。用弱引用至少 key 能回收，而且 get / set / remove 时会顺手清理 key 为 null 的 Entry。但这种清理是"顺手"的，不保证及时，所以还是要手动 remove。</p>
<p><b>比泄漏更常见的问题：串号</b>。代码里线程池只有 1 个线程，请求 1 设置了 user-1001 没清理，请求 2 根本没登录，却读到了 user-1001。真实项目里就是"A 用户看到了 B 用户的订单"。</p>
<pre>// Spring 项目里的标准写法：拦截器里 set，afterCompletion 里 remove
public boolean preHandle(...) { UserContext.set(parseToken(req)); return true; }
public void afterCompletion(...) { UserContext.remove(); }   // 无论成败都会执行</pre>
<table>
<tr><th>场景</th><th>谁在用 ThreadLocal</th></tr>
<tr><td>用户上下文</td><td>Spring Security 的 SecurityContextHolder（默认策略）</td></tr>
<tr><td>日志 traceId</td><td>SLF4J 的 MDC</td></tr>
<tr><td>事务</td><td>TransactionSynchronizationManager 把数据库连接绑定到当前线程。所以 <b>@Transactional 方法里新开线程操作数据库，不在同一个事务里</b></td></tr>
<tr><td>线程不安全的工具类</td><td>每个线程一个 SimpleDateFormat（现在更推荐用不可变的 DateTimeFormatter）</td></tr>
</table>
<ul>
<li><b>传给子线程</b>：<code>InheritableThreadLocal</code> 只在<b>创建</b>子线程时复制一次。线程池里的线程是提前建好、反复复用的，拿到的是创建时的旧值，所以线程池场景要用阿里开源的 TransmittableThreadLocal，或者提交任务时手动把上下文带过去。</li>
<li><b>虚拟线程</b>：支持 ThreadLocal，但开几十万个虚拟线程时每个都存一份，内存开销大。JDK 21 引入了预览特性 ScopedValue，作用域结束自动失效，不需要 remove。</li>
<li><b>前端类比</b>：有点像 React 的 Context：组件树里每个 Provider 下面拿到的值不同。区别是 ThreadLocal 按线程隔离，而且要你自己清理。</li>
</ul>
<p><b>面试这样答：</b>ThreadLocal 的值存在每个线程自己的 ThreadLocalMap 里，key 是 ThreadLocal 的弱引用，value 是强引用。ThreadLocal 外部引用没了以后 key 会被回收，但 value 还被线程引用着，线程池线程长期存活就会泄漏；更常见的问题是线程复用导致读到上一个请求的数据。所以要在 finally 或拦截器的 afterCompletion 里 remove。需要传给线程池里的子任务时，InheritableThreadLocal 不可靠，要用 TransmittableThreadLocal 或手动传递。</p>`,
    code: { file: "ThreadLocalDemo.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\n\npublic class ThreadLocalDemo {\n    // 用户上下文：每个线程一份，互不干扰（类似 Spring Security 的 SecurityContextHolder）\n    static final ThreadLocal<String> USER = new ThreadLocal<>();\n\n    // 模拟一次请求：拦截器 set → 业务读 → finally remove\n    static String handle(String token, boolean cleanUp) {\n        String before = USER.get();                      // 进来时线程里残留的值\n        try {\n            if (token != null) USER.set(\"user-\" + token);\n            return \"进来时残留=\" + before + \"，当前用户=\" + USER.get();\n        } finally {\n            if (cleanUp) USER.remove();                  // 线程池的线程会复用，不清理就串号\n        }\n    }\n\n    public static void main(String[] args) throws Exception {\n        // 1. 线程隔离：两个线程各 set 各的，结果收集后排序打印，保证顺序稳定\n        Map<String, String> seen = new ConcurrentSkipListMap<>();\n        Thread a = new Thread(() -> { USER.set(\"alice\"); seen.put(\"线程A\", USER.get()); }, \"A\");\n        Thread b = new Thread(() -> { USER.set(\"bob\"); seen.put(\"线程B\", USER.get()); }, \"B\");\n        a.start(); b.start(); a.join(); b.join();\n        System.out.println(\"各线程看到的值：\" + seen + \"，main 看到：\" + USER.get());\n\n        // 2. 线程池 + 不 remove：只有 1 个线程，第二个请求读到上一个请求的用户\n        ExecutorService pool = Executors.newSingleThreadExecutor();\n        System.out.println(\"不清理 请求1：\" + pool.submit(() -> handle(\"1001\", false)).get());\n        System.out.println(\"不清理 请求2：\" + pool.submit(() -> handle(null, false)).get());\n        pool.submit(() -> USER.remove()).get();          // 把残留清掉，开始下一组演示\n\n        // 3. finally 里 remove：每次请求都干干净净\n        System.out.println(\"有清理 请求1：\" + pool.submit(() -> handle(\"1001\", true)).get());\n        System.out.println(\"有清理 请求2：\" + pool.submit(() -> handle(null, true)).get());\n        pool.shutdown();\n\n        // 4. InheritableThreadLocal：new 子线程时把父线程的值复制过去（线程池里不可靠）\n        InheritableThreadLocal<String> traceId = new InheritableThreadLocal<>();\n        traceId.set(\"trace-abc\");\n        String[] child = new String[2];\n        Thread t = new Thread(() -> { child[0] = traceId.get(); child[1] = USER.get(); });\n        t.start(); t.join();\n        System.out.println(\"子线程拿到 traceId=\" + child[0] + \"，普通 ThreadLocal=\" + child[1]);\n    }\n}", run: "java ThreadLocalDemo.java", output: "各线程看到的值：{线程A=alice, 线程B=bob}，main 看到：null\n不清理 请求1：进来时残留=null，当前用户=user-1001\n不清理 请求2：进来时残留=user-1001，当前用户=user-1001\n有清理 请求1：进来时残留=null，当前用户=user-1001\n有清理 请求2：进来时残留=null，当前用户=null\n子线程拿到 traceId=trace-abc，普通 ThreadLocal=null" },
    quiz: [
      { code: "ThreadLocal 的值实际存在哪里？", opts: ["ThreadLocal 对象内部的 Map","每个 Thread 对象的 threadLocals 字段（ThreadLocalMap）","堆里一个全局的 ConcurrentHashMap"], ans: 1, explain: "每个线程持有自己的 Map，key 是 ThreadLocal 对象。" },
      { code: "ThreadLocalMap 的 Entry 里，哪个是弱引用？", opts: ["key（ThreadLocal）","value","都是弱引用"], ans: 0, explain: "key 是弱引用，value 是强引用，所以 key 被回收后 value 可能泄漏。" },
      { code: "Tomcat 线程池处理请求，拦截器里 set 了用户信息但从不 remove，最直接的后果是？", opts: ["马上 OOM","后面复用这个线程的请求可能读到别人的用户信息","没有影响，请求结束会自动清空"], ans: 1, explain: "线程不会结束，ThreadLocal 里的值一直在，下一个请求读到的就是上一个的。" },
      { code: "@Transactional 方法里用 new Thread 去执行一条 INSERT，主方法抛异常回滚，这条 INSERT 会？", opts: ["一起回滚","不回滚，子线程拿不到绑定在主线程上的连接，不在同一个事务里"], ans: 1, explain: "Spring 用 ThreadLocal 把连接绑定在当前线程，换了线程就是另一个连接。" },
    ],
    recall: [
      ["ThreadLocal 为什么会内存泄漏？","Entry 的 key 是弱引用会被回收，value 是强引用还被线程引用着；线程池线程不结束，value 就一直回收不了。"],
      ["ThreadLocal 的正确用法？","用 static final 声明，set 之后在 finally（或拦截器 afterCompletion）里 remove。"],
      ["InheritableThreadLocal 在线程池里为什么不可靠？","它只在创建子线程时复制一次，线程池的线程是复用的，拿到的是旧值；要用 TransmittableThreadLocal 或手动传递。"],
    ],
    task: "写 <code>TraceContext.java</code>：模拟一个只有 2 个线程的线程池处理 6 个请求，每个请求带一个 traceId，业务代码通过 ThreadLocal 读取 traceId 并记录到结果里。要求：① 先写一个忘记 remove 的版本，打印\"是否出现串号：true\"（让偶数号请求不传 traceId）；② 再写 try/finally remove 的版本，打印\"是否出现串号：false\"。结果收集到 Map 里按请求号排序后再打印，保证每次输出一样。",
    ai: "我学了 ThreadLocal。请扮演面试官，从\"ThreadLocal 的原理\"开始追问，依次深入到：数据存在哪、为什么 key 是弱引用、内存泄漏的完整引用链、线程池里怎么传递上下文、虚拟线程下有什么问题。一次只问一个，我答完你点评再追问，不要直接给答案。",
  },

  132: {
    goal: "项目日 M19：流式回答从 Java 经过 BFF 到浏览器全程不缓冲，用户点\"停止生成\"时 Java 侧的大模型请求也能中断",
    why: "流式输出是 AI 应用的基本体验，多层代理下\"卡一下才出来一大段\"是最常见的问题；取消传不到上游会白白烧 Token，面试常问",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Flux</td><td>0 到 N 个元素的异步流，像 RxJS 的 Observable</td></tr><tr><td>Reactor</td><td>响应式流库，WebFlux 和 Spring AI 流式接口都基于它</td></tr><tr><td>ServerSentEvent</td><td>Spring 对 SSE 一帧的封装，可设 data、event、id</td></tr><tr><td>Spring AI</td><td>Spring 官方的大模型接入框架，用 ChatClient 调模型</td></tr><tr><td>BFF</td><td>专门给前端定制的中间层服务，本项目里就是 Next.js</td></tr><tr><td>背压</td><td>下游处理不过来时，让上游放慢或暂停生产</td></tr><tr><td>SynchronousQueue</td><td>容量为 0 的队列：put 必须等别人 take，一手交一手</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，目标是 project 页的 <b>M19：SSE 全链路流式</b>：Java 用 SseEmitter 或 Flux 输出，BFF 原样透传不缓冲，前端取消时 Java 侧的上游请求也能中断。链路是：<b>大模型 → Spring Boot → Next.js BFF → Nginx → 浏览器</b>，任何一层攒着不发，用户就看到"卡住然后一大段蹦出来"。下面的代码用 SynchronousQueue 模拟了"缓冲 vs 流式 vs 取消"三种情况，结论都是确定的布尔值。按 7 步走：</p>
<ol>
<li><b>选型（10 分钟）</b>：Spring AI 的 <code>stream().content()</code> 返回 <code>Flux&lt;String&gt;</code>，Controller 直接返回 Flux 最省事；如果项目是传统 MVC 不想引 Reactor 的写法，也可以用 <code>SseEmitter</code> 手动 send。本项目选 Flux。</li>
<li><b>Java 端接口（30 分钟）</b>：
<pre>@GetMapping(value = "/api/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
public Flux&lt;ServerSentEvent&lt;String&gt;&gt; stream(@RequestParam String q) {
    return chatClient.prompt().user(q).stream().content()
        .map(t -&gt; ServerSentEvent.builder(t).build())
        .concatWith(Flux.just(ServerSentEvent.builder("[DONE]").build()))
        .doOnCancel(() -&gt; log.info("客户端断开，取消上游"));
}</pre>
关键点：客户端断开时 Reactor 会向上游传递 cancel 信号，Spring AI 底层的 HTTP 请求随之取消。常见坑：在 map 里做阻塞操作（查库），会拖慢整条流。</li>
<li><b>用 curl 验证 Java 端（10 分钟）</b>：<code>curl -N http://localhost:8080/api/chat/stream?q=hi</code>，<code>-N</code> 关闭 curl 自己的缓冲，应该一行行地出现。</li>
<li><b>BFF 透传（30 分钟）</b>：Next.js Route Handler 里不要 <code>await res.text()</code>，直接把上游的 body 流交给 Response：
<pre>export async function GET(req: Request) {
  const upstream = await fetch(JAVA_URL + '?q=' + encodeURIComponent(q), {
    signal: req.signal,            // 浏览器断开 → 取消对 Java 的请求
  })
  return new Response(upstream.body, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' },
  })
}</pre>
常见坑：中间加了 gzip 或某个中间件把 body 读完再返回。</li>
<li><b>Nginx（20 分钟）</b>：对流式路径关闭缓冲：<code>proxy_buffering off;</code>、<code>proxy_http_version 1.1;</code>、<code>proxy_read_timeout 300s;</code>，并关闭这个路径的 gzip。BFF 返回的 <code>X-Accel-Buffering: no</code> 也能让 Nginx 对这个响应不缓冲。</li>
<li><b>取消链路（40 分钟）</b>：浏览器 <code>AbortController.abort()</code> → BFF 的 <code>req.signal</code> 触发 → fetch Java 的连接断开 → Java 端 Flux 收到 cancel → 大模型请求中断。<br>cancel 怎么传上去：Flux 是一条“订阅链”，每个操作符都订阅了它的上一级。浏览器断开后 Spring 对最下游的订阅调 cancel()，每一级收到后再取消自己对上一级的订阅，一直传到最上游的大模型请求，像 RxJS 里 unsubscribe 会一路清理到数据源。<br>验证方法：Java 日志里出现"客户端断开，取消上游"，并且这次调用记录的输出 Token 数明显少于完整回答。</li>
<li><b>心跳和超时（20 分钟）</b>：模型思考时间长时，每 15 秒发一条 SSE 注释行 <code>: ping</code>（以冒号开头的行是注释，浏览器 EventSource 直接忽略，不会触发 onmessage），防止中间代理因空闲断开连接；整体设置超时，超时后给前端发一条错误事件再结束。</li>
</ol>`,
    code: { file: "SseRelay.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\n\npublic class SseRelay {\n    static final String DONE = \"[DONE]\";\n    static final List<String> TOKENS = List.of(\"Spring\", \" AI\", \" 支持\", \" 流式\", \" 输出\");\n\n    // 上游大模型：一个一个吐 token。SynchronousQueue 没人取就阻塞，天然有背压\n    static class Upstream implements Runnable {\n        final SynchronousQueue<String> ch = new SynchronousQueue<>();\n        volatile int generated = 0;      // 已生成的 token 数\n        volatile boolean cancelled = false;\n        public void run() {\n            try {\n                for (String t : TOKENS) { generated++; ch.put(t); }\n                ch.put(DONE);\n            } catch (InterruptedException e) {\n                cancelled = true;        // 浏览器断开 → BFF 取消 → 这里中断上游请求，停止计费\n            }\n        }\n    }\n\n    // SSE 帧格式：data: 内容 + 空行\n    static String frame(String data) { return \"data: \" + data + \"\\n\\n\"; }\n\n    // BFF 转发：buffered=true 模拟\"攒齐再发\"（比如 Nginx 开了 proxy_buffering）\n    static void relay(String title, boolean buffered, int cancelAfter) throws Exception {\n        System.out.println(\"== \" + title);\n        ExecutorService pool = Executors.newSingleThreadExecutor();\n        Upstream up = new Upstream();\n        Future<?> f = pool.submit(up);\n        List<String> pending = new ArrayList<>();\n        StringBuilder browser = new StringBuilder();   // 浏览器收到的原始字节流\n        int received = 0;\n        while (true) {\n            String t = up.ch.take();\n            pending.add(t);\n            if (buffered && !DONE.equals(t)) continue;  // 缓冲模式：没到结尾就先攒着\n            if (received == 0) System.out.println(\"首帧到达时上游已全部生成：\" + (up.generated == TOKENS.size()));\n            for (String p : pending) { browser.append(frame(p)); received++; }\n            pending.clear();\n            if (DONE.equals(t)) break;\n            if (received == cancelAfter) {              // 用户点了\"停止生成\"\n                f.cancel(true);                         // 把取消传到上游\n                break;\n            }\n        }\n        pool.shutdown();\n        pool.awaitTermination(3, TimeUnit.SECONDS);\n        String raw = browser.toString().replace(\"\\n\\n\", \" | \");\n        System.out.println(raw.substring(0, raw.length() - 3));   // 去掉末尾多余的分隔符\n        System.out.println(\"浏览器收到 \" + received + \" 帧，上游被取消：\" + up.cancelled\n                + \"，上游少生成了 token：\" + (up.generated < TOKENS.size()));\n    }\n\n    public static void main(String[] args) throws Exception {\n        relay(\"缓冲转发（错误做法）\", true, -1);\n        relay(\"流式转发\", false, -1);\n        relay(\"流式转发 + 收到 2 帧后停止生成\", false, 2);\n    }\n}", run: "java SseRelay.java", output: "== 缓冲转发（错误做法）\n首帧到达时上游已全部生成：true\ndata: Spring | data:  AI | data:  支持 | data:  流式 | data:  输出 | data: [DONE]\n浏览器收到 6 帧，上游被取消：false，上游少生成了 token：false\n== 流式转发\n首帧到达时上游已全部生成：false\ndata: Spring | data:  AI | data:  支持 | data:  流式 | data:  输出 | data: [DONE]\n浏览器收到 6 帧，上游被取消：false，上游少生成了 token：false\n== 流式转发 + 收到 2 帧后停止生成\n首帧到达时上游已全部生成：false\ndata: Spring | data:  AI\n浏览器收到 2 帧，上游被取消：true，上游少生成了 token：true" },
    quiz: [
      { code: "浏览器 3 秒后才一次性收到整段回答，curl -N 直连 Java 是逐字出来的。最可能的原因？", opts: ["大模型变慢了","BFF 或 Nginx 在缓冲（proxy_buffering、gzip、读完再返回）","浏览器不支持 SSE"], ans: 1, explain: "Java 端正常说明问题在中间层，逐层用 curl -N 排查。" },
      { code: "用户点了\"停止生成\"，前端已经调用了 AbortController.abort()、界面也停了，但 Java 日志显示大模型照样生成完了全部内容。缺了什么？", opts: ["前端没 abort","取消信号没有传到上游：BFF 没把 req.signal 传给 fetch，或 Java 没响应 cancel","模型不支持取消"], ans: 1, explain: "取消要逐层传递，任何一层断了，上游就会继续生成、继续计费。" },
      { code: "SSE 里一行 \": ping\" 的作用是？", opts: ["给前端显示的内容","注释行，浏览器 EventSource 会忽略，用来保持连接不被中间代理判定为空闲而断开","结束信号"], ans: 1, explain: "以冒号开头的行是 SSE 注释，常用作心跳。" },
    ],
    recall: [
      ["流式输出经过多层代理时卡顿怎么排查？","用 curl -N 从最里层（Java）逐层往外测，找到开始缓冲的那一层；常见是 Nginx proxy_buffering、gzip、BFF 读完再返回。"],
      ["前端停止生成怎么让上游大模型也停下？","浏览器 AbortController → BFF 把 req.signal 传给 fetch → Java 端 Flux 收到 cancel 或 SseEmitter 完成回调 → 取消对大模型的请求。"],
    ],
    task: "完成 M19：① Java 端 <code>/api/chat/stream</code> 返回 SSE，<code>curl -N</code> 能逐字看到；② BFF 原样透传，Nginx 关闭该路径缓冲，浏览器里首字时间和直连 Java 相差不超过 200ms（README 记录实测数据）；③ 点\"停止生成\"后 Java 日志出现取消记录，Token 统计显示本次输出被截断；④ 加 15 秒心跳。到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我在做 AI 对话的全链路流式输出：大模型 → Spring Boot（Flux）→ Next.js BFF → Nginx → 浏览器。下面是我各层的关键代码和 Nginx 配置（粘贴）。请逐层检查哪里可能产生缓冲、哪里取消信号会断掉，只指出问题和原因、告诉我该怎么验证，不要直接给我改好的代码。",
  },

  133: {
    goal: "闭卷复盘第 19 周：线程状态、synchronized、volatile、CAS、ThreadLocal 能连起来讲，并发题能判断出该用哪个工具",
    why: "并发是区分\"会写 CRUD\"和\"高级工程师\"的分水岭；下周的 AQS、ConcurrentHashMap 都建立在本周的 CAS 和 volatile 之上",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷画三张小图：线程 6 种状态的转换图、synchronized 的锁升级过程、Thread → ThreadLocalMap → Entry 的引用链（标出哪个是弱引用）。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 127～131 天，找出白纸上漏掉的和测验错的。</li>
<li><b>30 分钟</b>：到"面试"页选 <b>Java 后端八股</b>做一轮模拟面试，重点让面试官追问 volatile 和 DCL、CAS 的 ABA；时间充裕再选 <b>项目深挖</b>，讲 M19 的流式链路和取消传递。</li>
<li><b>5 分钟</b>：把错的记进错题本，写周复盘。</li>
</ol>
<p><b>本周知识地图</b>：</p>
<table>
<tr><th>主题</th><th>解决什么</th><th>最常考的问题</th></tr>
<tr><td>线程与状态</td><td>怎么启动、怎么停、处在什么状态</td><td>6 种状态？sleep 和 wait？怎么停止线程？</td></tr>
<tr><td>synchronized</td><td>原子性 + 可见性 + 有序性，悲观锁</td><td>锁的是什么？Monitor？锁升级？</td></tr>
<tr><td>volatile + JMM</td><td>可见性 + 有序性，不管原子性</td><td>DCL 为什么要 volatile？happens-before？</td></tr>
<tr><td>CAS + 原子类</td><td>无锁原子操作，乐观锁</td><td>ABA？LongAdder 为什么快？</td></tr>
<tr><td>ThreadLocal</td><td>线程隔离，不共享就没有竞争</td><td>内存泄漏？线程池里怎么传递？</td></tr>
<tr><td>项目 M19</td><td>流式链路不缓冲、取消能传到上游</td><td>多层代理卡顿怎么查？</td></tr>
</table>
<p><b>选工具的口诀</b>：要原子地改一个数用原子类；要改多个变量或一段逻辑用 synchronized；只是一写多读的标志用 volatile；数据根本不需要共享就用 ThreadLocal 或局部变量。</p>`,
    quiz: [
      { code: "线程调用 lock.wait() 之后处于什么状态？锁还在它手里吗？", opts: ["BLOCKED，锁还在","WAITING，锁已释放","TIMED_WAITING，锁已释放"], ans: 1, explain: "wait() 不带超时是 WAITING，并且会释放锁，被唤醒后要重新抢锁。" },
      { code: "synchronized 修饰 static 方法，锁的是？", opts: ["this","类对象 Xxx.class","方法本身"], ans: 1, explain: "静态方法属于类，锁的是 Class 对象。" },
      { code: "一个线程写、多个线程读的\"服务是否暂停\"标志，最合适的是？", opts: ["普通 boolean","volatile boolean","AtomicBoolean 加 synchronized"], ans: 1, explain: "只需要可见性，没有复合操作，volatile 最轻量。" },
      { code: "AtomicInteger 的 incrementAndGet 为什么不加锁也线程安全？", opts: ["内部用了 synchronized","volatile 保证读到最新值 + CAS 保证读改写原子","JVM 对它特殊处理成单线程"], ans: 1, explain: "两者结合：可见性靠 volatile，原子性靠 CAS（或 lock xadd）。" },
      { code: "ThreadLocal 内存泄漏，泄漏的是什么？", opts: ["ThreadLocal 对象本身","Entry 里的 value","Thread 对象"], ans: 1, explain: "key 是弱引用会被回收，value 被线程强引用着回收不了。" },
      { code: "下面哪个组合能保证\"两个线程各加 10000 次，结果一定是 20000\"？", opts: ["volatile int + count++","synchronized 包住 count++","普通 int + Thread.yield()"], ans: 1, explain: "volatile 不保证原子性；synchronized 或 AtomicInteger 才行。" },
    ],
    recall: [
      ["用一句话分清 synchronized、volatile、CAS","synchronized 是悲观锁，三性都保证；volatile 只保证可见性和有序性；CAS 是乐观的无锁原子更新，配合 volatile 使用。"],
      ["本周最容易错的 3 个点？","volatile 不保证原子性、锁对象每次 new 等于没加锁、线程池里 ThreadLocal 不 remove 导致串号。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week19-review.md</code> 写周复盘：① 三张小图（线程状态、锁升级、ThreadLocal 引用链）；② 周测和模拟面试里答错、卡住的题及原因；③ 一张\"并发工具怎么选\"的对照表（场景 → 用什么 → 为什么）；④ M19 实测的首字时间和取消验证结果。push 到 GitHub。",
    ai: "请扮演美团的 Java 后端面试官，针对 Java 并发基础做一轮 20 分钟模拟面试：覆盖线程状态、synchronized 原理与锁升级、volatile 与 JMM、CAS 与 ABA、ThreadLocal 内存泄漏。至少出 2 道\"看代码说结果\"的题和 1 道场景题（例如\"库存扣减怎么保证不超卖\"）。每次只问一个问题，追问到第三层；结束后按\"准确性、深度、表达\"三项各打 1～10 分，列出最需要补的 3 个知识点。不要提前给答案。",
  },

});

Object.assign(window.VISUALS, {
  120: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Spring Boot 拿着一份<b>候选清单</b>挨个问"条件满足吗"，满足才装上，<b>你自己配的优先</b></div></div>
<div class="meta"><div class="emo">🏨</div><div class="txt">像酒店<b>房间里的默认用品</b>：有吹风机插座才放吹风机（OnClass），客人自己带了就不再放（OnMissingBean），客人勾了"要枕头"才送（OnProperty）。</div></div>
<h4 class="vt">每个候选配置都要过三道检查</h4>
<div class="gates">
  <div class="gt g-in"><b>候选清单</b>AutoConfiguration.imports<span>上百个自动配置类</span></div>
  <div class="gt g-chk"><b>@ConditionalOnClass</b>classpath 上有这个类吗？<span>没引依赖 → 跳过</span></div>
  <div class="gt g-chk"><b>@ConditionalOnProperty</b>配置开关打开了吗？<span>ai.enabled=false → 跳过</span></div>
  <div class="gt g-chk"><b>@ConditionalOnMissingBean</b>用户自己配过吗？<span>配过 → 让路</span></div>
  <div class="gt g-safe"><b>注册 Bean</b>dataSource<span>三关都过才装上</span></div>
</div>
<h4 class="vt">示例代码里被跳过的三种原因</h4>
<div class="traps">
  <div class="trap"><code>RedisAutoConfig</code><b>缺少类</b><span>没引 Jedis 依赖</span></div>
  <div class="trap"><code>AiAutoConfig</code><b>开关没开</b><span>ai.enabled 不是 true</span></div>
  <div class="trap ok"><code>ExecutorAutoConfig</code><b>用户优先</b><span>你已经定义了 taskExecutor</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>开启自动装配</td><td>@EnableAutoConfiguration</td><td>-</td></tr>
  <tr><td>候选清单</td><td>AutoConfiguration.imports</td><td>插件列表</td></tr>
  <tr><td>按条件决定装不装</td><td>条件注解 @Conditional*</td><td>preset-env 按 browserslist 加 polyfill</td></tr>
  <tr><td>等你配完再补位</td><td>DeferredImportSelector</td><td>-</td></tr>
  <tr><td>看谁生效谁没生效</td><td>条件评估报告 debug=true</td><td>webpack stats</td></tr></table>`,

  121: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Starter = <b>配置类</b> + <b>自动配置</b> + <b>登记清单</b>，使用方<b>引个依赖</b>就能用</div></div>
<div class="meta"><div class="emo">🧳</div><div class="txt">像<b>拎包入住</b>的精装房：家具都配好了（默认 Bean），想换沙发自己搬一个来，原来的就撤走（用户覆盖）。</div></div>
<h4 class="vt">一个 Starter 包里装了什么</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>bear-sms-spring-boot-starter</b>空壳，只聚合依赖<i>≈ 一个 meta 包</i></div>
  <div class="nb n2"><div class="nl"><b>autoconfigure 模块</b>真正的代码<i>SmsProperties + SmsAutoConfiguration</i></div>
    <div class="nb n3"><div class="nl"><b>AutoConfiguration.imports</b>登记清单，一行一个类名<i>≈ package.json 的入口声明</i></div></div></div></div></div>
<h4 class="vt">启动时 Spring Boot 怎么用它</h4>
<div class="steps">
  <div class="st"><b>1</b><span>扫描所有 jar 的 META-INF/spring/...imports，读到 SmsAutoConfiguration</span></div>
  <div class="st"><b>2</b><span>按类名反射加载，和 JDK ServiceLoader 一个思路</span></div>
  <div class="st"><b>3</b><span>把 yml 里 bear.sms.* 绑定到 SmsProperties，没配的用默认值</span></div>
  <div class="st"><b>4</b><span>开关关了不装；用户自己定义了 SmsClient 就让路</span></div>
  <div class="st ok"><b>✓</b><span>注册默认 smsClient，业务代码直接注入使用</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>引依赖就能用的包</td><td>Starter</td><td>eslint-config-xxx</td></tr>
  <tr><td>把 yml 读成对象</td><td>@ConfigurationProperties</td><td>读取 .env 成 config 对象</td></tr>
  <tr><td>按约定文件找实现</td><td>SPI / ServiceLoader</td><td>-</td></tr>
  <tr><td>写 yml 时有提示</td><td>configuration-processor</td><td>JSON Schema 补全</td></tr></table>`,

  122: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">所有请求先到 <b>DispatcherServlet</b>，它只<b>派活</b>：找人、调人、收尾</div></div>
<div class="meta"><div class="emo">🛎</div><div class="txt">像<b>酒店前台</b>：客人（请求）进门先过保安（Filter），前台查登记表找到负责的部门（HandlerMapping），再按部门的规矩去叫人（HandlerAdapter）。</div></div>
<h4 class="vt">一次请求走 6 站</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#8b91a5">🛡</div><b>Filter 链</b><span>Tomcat 层</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">🗺</div><b>找处理器</b><span>HandlerMapping</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🚪</div><b>拦截器前置</b><span>preHandle</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔌</div><b>解析参数并调用</b><span>HandlerAdapter</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">📝</div><b>写 JSON</b><span>MessageConverter</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">🧹</div><b>收尾</b><span>afterCompletion</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🛡 Filter 过滤器</h4><div class="sr">Servlet 规范，Tomcat 管</div><div class="sr">在 DispatcherServlet 外面</div><div class="sr">CORS、编码、Spring Security</div></div>
  <div class="side b"><h4>🚪 Interceptor 拦截器</h4><div class="sr">Spring MVC 管</div><div class="sr">在 DispatcherServlet 里面</div><div class="sr">能拿到要执行的 Controller 方法</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 在 postHandle 里改 JSON</b>响应已经写出去了，改了没用</div>
  <div class="box right"><b>✅ 用 ResponseBodyAdvice</b>在写出 JSON 之前统一包装返回体</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>总前台</td><td>DispatcherServlet</td><td>-</td></tr>
  <tr><td>登记表：哪个地址找谁</td><td>HandlerMapping</td><td>前端路由表</td></tr>
  <tr><td>按规矩叫人</td><td>HandlerAdapter</td><td>-</td></tr>
  <tr><td>门口检查</td><td>HandlerInterceptor</td><td>Koa 中间件</td></tr>
  <tr><td>对象和 JSON 互转</td><td>HttpMessageConverter</td><td>JSON.parse / stringify</td></tr>
  <tr><td>统一处理异常</td><td>@ControllerAdvice</td><td>全局 errorHandler</td></tr></table>`,

  123: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">面试不背定义，只答 <b>Spring 哪里用了</b>、<b>解决了什么</b></div></div>
<div class="meta"><div class="emo">🧰</div><div class="txt">设计模式像<b>工具箱</b>里的工具。Spring 是一个熟练的木匠，你要能指着他的作品说：这里用了锯子，因为要切直线。</div></div>
<h4 class="vt">Spring 里最常被问的 6 个</h4>
<div class="tree">
  <div class="tn top">🌱 Spring<i>一个框架用了十几种模式</i></div>
  <div class="tk">
    <div class="tn">🏭 工厂<i>BeanFactory</i></div>
    <div class="tn">🪞 代理<i>AOP / 事务</i></div>
    <div class="tn">📐 模板方法<i>JdbcTemplate</i></div>
    <div class="tn">📣 观察者<i>@EventListener</i></div>
    <div class="tn">🔌 适配器<i>HandlerAdapter</i></div>
    <div class="tn shared">♟ 策略<i>Map 注入多实现</i></div>
  </div>
</div>
<h4 class="vt">项目里最实用：策略 + Map 注入</h4>
<div class="rec">
  <code>public PayService(Map&lt;String, PayStrategy&gt; strategies)</code>
  <div class="chips"><span>wechat → WechatPay</span><span>alipay → AliPay</span><span>新增渠道只加一个类</span><span class="lock">🔒 老代码不用改</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ if-else 一长串</b>if ("wechat".equals(c)) ... else if ...<br>每加一种都要改这里</div>
  <div class="box right"><b>✅ 查表</b>strategies.get(channel).pay(cents)<br>开闭原则：对扩展开放，对修改关闭</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>造对象的工厂</td><td>BeanFactory</td><td>-</td></tr>
  <tr><td>能生产对象的特殊 Bean</td><td>FactoryBean</td><td>-</td></tr>
  <tr><td>替身，先办手续再办事</td><td>代理 Proxy</td><td>JS Proxy</td></tr>
  <tr><td>流程固定，细节你填</td><td>模板方法</td><td>React 生命周期</td></tr>
  <tr><td>发通知，谁关心谁听</td><td>观察者</td><td>EventEmitter</td></tr>
  <tr><td>按情况换做法</td><td>策略</td><td>对象查表代替 switch</td></tr></table>`,

  124: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Spring 所有原理题，挂在<b>启动 refresh()</b> 和<b>一次调用</b>这两条线上</div></div>
<div class="meta"><div class="emo">🧵</div><div class="txt">像<b>穿珠子</b>：知识点是一颗颗珠子，refresh 是那根线。面试官从哪颗问起，你都能顺着线讲到前后的珠子。</div></div>
<h4 class="vt">启动线：从图纸到可用的代理对象</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>1 读图纸</b>BeanDefinition</div><div class="fl-r">扫描注解、处理自动配置<em>考点：自动装配原理</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>2 改图纸</b>BeanFactoryPostProcessor</div><div class="fl-r">解析占位符、处理配置类<em>考点：BFPP 和 BPP 的区别</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>3 造对象</b>实例化 + 填充</div><div class="fl-r">反射创建、注入依赖<em>考点：三级缓存、构造器循环依赖</em></div></div>
  <div class="fl" style="--c:#ff7eb6"><div class="fl-l"><b>4 初始化</b>Aware + init</div><div class="fl-r">@PostConstruct、afterPropertiesSet<em>考点：生命周期顺序</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>5 换成代理</b>BPP 后置</div><div class="fl-r">AOP、事务在这里生成代理<em>考点：JDK 和 CGLIB</em></div></div>
<div class="base"></div></div>
<h4 class="vt">调用线上最常见的坑：事务失效</h4>
<div class="traps">
  <div class="trap"><code>this.pay()</code><b>自调用</b><span>绕过代理，注解不生效</span></div>
  <div class="trap"><code>catch 不抛出</code><b>吞异常</b><span>代理看不到异常，照常提交</span></div>
  <div class="trap"><code>throws IOException</code><b>checked 异常</b><span>默认不回滚，要配 rollbackFor</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>容器启动主流程</td><td>refresh()</td><td>应用初始化</td></tr>
  <tr><td>Bean 的图纸</td><td>BeanDefinition</td><td>组件定义</td></tr>
  <tr><td>改图纸的钩子</td><td>BeanFactoryPostProcessor</td><td>构建插件</td></tr>
  <tr><td>改对象的钩子</td><td>BeanPostProcessor</td><td>高阶组件包装</td></tr>
  <tr><td>自己调自己</td><td>自调用 self-invocation</td><td>-</td></tr></table>`,

  125: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：RAG 链路<b>整条搬到 Java</b>，用<b>同一份考卷</b>证明没变差</div></div>
<div class="meta"><div class="emo">🚚</div><div class="txt">像<b>搬家</b>：搬之前给每件家具拍照（基线），搬完逐件对照（回归测试），少了哪件、坏了哪件一清二楚。</div></div>
<h4 class="vt">Java 侧的 RAG 走 5 步</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🧭</div><b>向量检索</b><span>VectorStore</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🔤</div><b>关键词检索</b><span>全文检索</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔀</div><b>RRF 融合</b><span>Σ 1/(60+名次)</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">🚫</div><b>没召回就拒答</b><span>不调模型</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">✍</div><b>生成 + 引用</b><span>ChatClient</span></div>
</div>
<h4 class="vt">示例里第一个问题的 RRF 分数</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">c2</span><i style="width:90%;--c:#3ecf8e"></i><em>两路都排第 1 · 0.0328</em></div>
  <div class="cup"><span class="cup-n">c3</span><i style="width:44%;--c:#6c8cff"></i><em>只在向量路排第 2 · 0.0161</em></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 迁完再说</b>没留基线，"感觉差不多"</div>
  <div class="box right"><b>✅ 先跑基线</b>before.csv 和 after.csv 逐条对比</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>存向量的仓库</td><td>VectorStore / pgvector</td><td>-</td></tr>
  <tr><td>按名次合并两份榜单</td><td>RRF 融合</td><td>-</td></tr>
  <tr><td>不够相似就不要</td><td>similarityThreshold</td><td>-</td></tr>
  <tr><td>改完重考一遍</td><td>回归测试</td><td>快照测试</td></tr></table>`,

  126: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：把<b>自动装配</b>和<b>请求流程</b>两张图闭卷画出来，再讲给 AI 面试官听</div></div>
<div class="meta"><div class="emo">🗺</div><div class="txt">像出门前<b>不看导航</b>自己画一遍路线：画得出来，面试时被问到哪条路都不会迷路。</div></div>
<h4 class="vt">本周 5 个主题的关系</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>Spring Boot 启动</b>自动装配 + 自定义 Starter<i>决定容器里有哪些 Bean</i></div>
  <div class="nb n2"><div class="nl"><b>Bean 创建</b>生命周期 + 代理<i>设计模式在这里最集中</i></div>
    <div class="nb n3"><div class="nl"><b>请求进来</b>DispatcherServlet → Controller → Service 代理<i>MVC 流程 + 事务</i></div></div></div></div></div>
<h4 class="vt">今天约 2 小时</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸画两张图</b><span>不看资料</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>6 道题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>第 120～124 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">30'</div><b>模拟面试</b><span>Java 后端八股</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">5'</div><b>记错题</b><span>周复盘</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>自动装上需要的组件</td><td>自动装配</td><td>按依赖自动启用插件</td></tr>
  <tr><td>引依赖即可用的包</td><td>Starter</td><td>共享配置包</td></tr>
  <tr><td>请求总入口</td><td>DispatcherServlet</td><td>-</td></tr>
  <tr><td>闭卷回忆</td><td>检索练习</td><td>-</td></tr></table>`,

  127: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">启动线程只有 <b>start()</b> 一种，线程一辈子会在 <b>6 种状态</b>之间切换</div></div>
<div class="meta"><div class="emo">🏃</div><div class="txt">线程像<b>赛跑选手</b>：报了名（NEW）、上跑道（RUNNABLE）、在门口等钥匙（BLOCKED）、坐下等裁判喊（WAITING）、定闹钟小睡（TIMED_WAITING）、跑完（TERMINATED）。</div></div>
<h4 class="vt">一个线程从生到死</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#8b91a5">🆕</div><b>NEW</b><span>new Thread()</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">▶</div><b>RUNNABLE</b><span>start()</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">🔒</div><b>BLOCKED</b><span>等 synchronized</span></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">⏸</div><b>WAITING</b><span>wait / join / park</span></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">⏰</div><b>TIMED_WAITING</b><span>sleep(n)</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">🏁</div><b>TERMINATED</b><span>run 结束</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>😴 sleep(n)</h4><div class="sr">Thread 的静态方法</div><div class="sr bad">不释放锁</div><div class="sr">到时间自己醒</div><div class="sr">哪里都能调</div></div>
  <div class="side b"><h4>🙋 wait()</h4><div class="sr">Object 的方法</div><div class="sr ok">释放锁</div><div class="sr">等 notify 唤醒</div><div class="sr">必须在 synchronized 里</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ t.run()</b>只是普通方法调用，还在 main 线程</div>
  <div class="box right"><b>✅ t.start()</b>新开一个线程，在新线程里执行 run</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>真正的执行者</td><td>线程 Thread</td><td>Web Worker（但 Java 共享内存）</td></tr>
  <tr><td>要干的活</td><td>Runnable / Callable</td><td>回调函数</td></tr>
  <tr><td>等结果的凭证</td><td>Future</td><td>Promise</td></tr>
  <tr><td>等它干完</td><td>join()</td><td>await</td></tr>
  <tr><td>礼貌地喊停</td><td>interrupt()</td><td>AbortController.abort()</td></tr>
  <tr><td>轻量的线程</td><td>虚拟线程</td><td>-</td></tr></table>`,

  128: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">synchronized 锁的是<b>一个对象</b>，竞争越激烈，锁就<b>升级</b>得越重</div></div>
<div class="meta"><div class="emo">🚻</div><div class="txt">像<b>单人卫生间</b>：门锁挂在门上（对象），进去的人锁门，外面的人排队。没人抢时贴个名字条就行，人多了才需要管理员叫号。</div></div>
<h4 class="vt">锁升级：竞争越激烈，开销越大</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">无锁</span><i style="width:6%;--c:#3ecf8e"></i><em>没人加锁</em></div>
  <div class="cup"><span class="cup-n">偏向锁</span><i style="width:18%;--c:#8b91a5"></i><em>贴名字条 · JDK 15 起默认关闭</em></div>
  <div class="cup"><span class="cup-n">轻量级</span><i style="width:45%;--c:#f5b94a"></i><em>CAS + 自旋，交替使用不排队</em></div>
  <div class="cup"><span class="cup-n">重量级</span><i style="width:90%;--c:#ff6b6b"></i><em>Monitor 排队，线程挂起</em></div>
</div>
<h4 class="vt">重量级锁的 Monitor 里有什么</h4>
<div class="mem">
  <div class="mrow"><div class="vars"><span class="var">T1</span></div><div class="ma">持有</div>
    <div class="mo pool"><span class="zl">owner：当前持锁线程，recursions 记重入次数</span><span class="obj">lock</span></div></div>
  <div class="mrow"><div class="vars"><span class="var">T2</span><span class="var">T3</span></div><div class="ma">排队</div>
    <div class="mo heap"><span class="zl">EntryList：等锁的线程，状态 BLOCKED</span><span class="obj">等锁</span></div></div>
  <div class="mrow"><div class="vars"><span class="var">T4</span></div><div class="ma">等通知</div>
    <div class="mo heap"><span class="zl">WaitSet：调用了 wait() 的线程，状态 WAITING</span><span class="obj">等 notify</span></div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ synchronized (new Object())</b>每次锁一个新对象，等于没加锁</div>
  <div class="box right"><b>✅ private final Object lock</b>所有线程抢同一把锁</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>门锁</td><td>synchronized</td><td>-</td></tr>
  <tr><td>管理员和排队名单</td><td>Monitor</td><td>-</td></tr>
  <tr><td>对象身上记锁状态的地方</td><td>对象头 Mark Word</td><td>-</td></tr>
  <tr><td>自己能再进自己的门</td><td>可重入</td><td>-</td></tr>
  <tr><td>原地转圈等一会儿</td><td>自旋</td><td>轮询</td></tr></table>`,

  129: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">volatile 管<b>看得见</b>和<b>不乱序</b>，<b>不管</b> count++ 这种原子性</div></div>
<div class="meta"><div class="emo">📋</div><div class="txt">每个线程有自己的<b>草稿纸</b>（CPU 缓存），共享变量在<b>黑板</b>上（主内存）。volatile 规定：写完马上抄到黑板，读之前必须先看黑板。</div></div>
<h4 class="vt">线程看到的可能是自己草稿纸上的旧值</h4>
<div class="mem">
  <div class="mrow"><div class="vars"><span class="var">T1</span></div><div class="ma">写</div>
    <div class="mo heap"><span class="zl">T1 工作内存：stop = true（还没写回）</span><span class="obj">true</span></div></div>
  <div class="mrow"><div class="vars"><span class="var">T2</span></div><div class="ma">读</div>
    <div class="mo heap"><span class="zl">T2 工作内存：stop = false（旧值）→ 停不下来</span><span class="obj">false</span></div></div>
  <div class="mrow"><div class="vars"><span class="var">主</span></div><div class="ma">volatile</div>
    <div class="mo pool"><span class="zl">加 volatile：写立刻刷回主内存，读强制重新读</span><span class="obj">stop</span></div></div>
</div>
<div class="traps">
  <div class="trap ok"><code>volatile stop</code><b>可见性 ✓</b><span>状态标志立刻生效</span></div>
  <div class="trap ok"><code>DCL + volatile</code><b>禁止重排 ✓</b><span>不会拿到半初始化对象</span></div>
  <div class="trap"><code>volatile count++</code><b>原子性 ✗</b><span>照样丢更新，要用原子类</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>线程之间看见彼此改动的规则</td><td>JMM 内存模型</td><td>-</td></tr>
  <tr><td>改了别人马上看得到</td><td>可见性</td><td>-</td></tr>
  <tr><td>CPU 偷偷调整执行顺序</td><td>指令重排</td><td>-</td></tr>
  <tr><td>禁止越过的分隔线</td><td>内存屏障</td><td>-</td></tr>
  <tr><td>"先发生"的保证</td><td>happens-before</td><td>-</td></tr>
  <tr><td>多线程共享内存的原子操作</td><td>-</td><td>SharedArrayBuffer + Atomics</td></tr></table>`,

  130: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">CAS：<b>值还是我看到的那个</b>才改，不是就<b>重新来</b>，全程不加锁</div></div>
<div class="meta"><div class="emo">🎫</div><div class="txt">像<b>抢演唱会座位</b>：你看到 A12 空着，下单时系统再确认一次"还空着吗"，空着就成交，被人抢了就重新选座，不用排队等锁。</div></div>
<h4 class="vt">CAS 自旋一次循环</h4>
<div class="steps">
  <div class="st"><b>1</b><span>读出当前值 old = 5</span></div>
  <div class="st"><b>2</b><span>算出新值 new = 6</span></div>
  <div class="st"><b>3</b><span>compareAndSet(5, 6)：内存里还是 5 吗？</span></div>
  <div class="st"><b>✗</b><span>不是（被别人改成 6 了）→ 回到第 1 步重来</span></div>
  <div class="st ok"><b>✓</b><span>是 → 原子地改成 6，结束</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🔒 悲观锁</h4><div class="sr">synchronized / Lock</div><div class="sr">先锁再改</div><div class="sr">抢不到就挂起排队</div><div class="sr">适合竞争激烈</div></div>
  <div class="side b"><h4>🎯 乐观锁</h4><div class="sr">CAS / 原子类 / version 字段</div><div class="sr">改的时候再检查</div><div class="sr">失败就重试</div><div class="sr">适合竞争少、操作短</div></div>
</div>
<div class="traps">
  <div class="trap"><code>A → B → A</code><b>ABA</b><span>加版本号 AtomicStampedReference</span></div>
  <div class="trap"><code>大量失败重试</code><b>CPU 空转</b><span>LongAdder 分散热点</span></div>
  <div class="trap"><code>两个变量</code><b>只能管一个</b><span>AtomicReference 包成对象</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>确认没变再改</td><td>CAS 比较并交换</td><td>ETag + If-Match</td></tr>
  <tr><td>失败了原地重试</td><td>自旋</td><td>重试循环</td></tr>
  <tr><td>改回原样骗过检查</td><td>ABA 问题</td><td>-</td></tr>
  <tr><td>分摊到多个小计数器</td><td>LongAdder</td><td>-</td></tr>
  <tr><td>数据库里的版本号</td><td>乐观锁 version</td><td>表单提交带 updatedAt</td></tr></table>`,

  131: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">ThreadLocal 给每个线程<b>一个私人抽屉</b>，用完<b>一定要清空</b>，否则下一个人会拿到你的东西</div></div>
<div class="meta"><div class="emo">🗄</div><div class="txt">像健身房<b>储物柜</b>：每人一个（线程隔离）。线程池的线程就是反复租给不同客人的柜子，上一个客人不清空，下一个客人就拿到了别人的东西（串号）。</div></div>
<h4 class="vt">值存在哪：在线程身上，不在 ThreadLocal 里</h4>
<div class="tree">
  <div class="tn top">🧵 Thread 对象<i>threadLocals 字段</i></div>
  <div class="tk">
    <div class="tn">🗂 ThreadLocalMap<i>开放地址法的数组</i></div>
    <div class="tn shared">🔑 key → ThreadLocal<i>弱引用，GC 可回收</i></div>
    <div class="tn">📦 value → "user-1001"<i>强引用，线程活着就不回收</i></div>
  </div>
</div>
<h4 class="vt">线程池里忘记 remove 会怎样</h4>
<div class="gates">
  <div class="gt g-in"><b>请求 1</b>set("user-1001")<span>处理完没清理</span></div>
  <div class="gt g-chk"><b>请求 2（同一个线程）</b>没登录，get()<span>❌ 读到 user-1001，串号</span></div>
  <div class="gt g-safe"><b>finally 里 remove()</b>每个请求结束都清空<span>✅ 下一个请求读到 null</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>每个线程一份</td><td>ThreadLocal</td><td>React Context（按线程隔离）</td></tr>
  <tr><td>线程身上的抽屉柜</td><td>ThreadLocalMap</td><td>-</td></tr>
  <tr><td>GC 时可以回收的引用</td><td>弱引用 WeakReference</td><td>WeakMap 的 key</td></tr>
  <tr><td>读到别人的数据</td><td>串号 / 脏数据</td><td>全局变量没重置</td></tr>
  <tr><td>新建子线程时复制一份</td><td>InheritableThreadLocal</td><td>-</td></tr></table>`,

  132: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：5 层链路<b>每一层都不能攒着</b>，"停止生成"要<b>一路传到大模型</b></div></div>
<div class="meta"><div class="emo">🚰</div><div class="txt">像<b>接力水管</b>：任何一节装了水箱（缓冲），水就要等箱子满了才出来。关水龙头也要从最末端一路传到水源，不然水源还在白白放水（烧 Token）。</div></div>
<h4 class="vt">流式数据从左往右，取消信号从右往左</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#b18cff">🤖</div><b>大模型</b><span>stream: true</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">☕</div><b>Spring Boot</b><span>Flux / SseEmitter</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🟩</div><b>Next.js BFF</b><span>透传 body</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🌐</div><b>Nginx</b><span>proxy_buffering off</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">🖥</div><b>浏览器</b><span>AbortController</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 缓冲转发</b>首帧到达时上游已全部生成：true<br>用户干等，然后一大段蹦出来</div>
  <div class="box right"><b>✅ 流式转发</b>首帧到达时上游已全部生成：false<br>生成一个转发一个</div></div>
<div class="traps">
  <div class="trap"><code>await res.text()</code><b>BFF 读完再发</b><span>直接 new Response(upstream.body)</span></div>
  <div class="trap"><code>gzip on</code><b>压缩攒数据</b><span>流式路径关掉</span></div>
  <div class="trap"><code>没传 signal</code><b>取消断在半路</b><span>上游继续生成、继续计费</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>服务端一段段推送</td><td>SSE text/event-stream</td><td>EventSource</td></tr>
  <tr><td>Java 的响应式流</td><td>Flux</td><td>RxJS Observable</td></tr>
  <tr><td>中间攒着不发</td><td>缓冲 buffering</td><td>-</td></tr>
  <tr><td>取消信号</td><td>cancel / abort</td><td>AbortSignal</td></tr>
  <tr><td>保持连接的空消息</td><td>心跳 : ping</td><td>WebSocket ping</td></tr></table>`,

  133: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：分清 <b>synchronized、volatile、CAS、ThreadLocal</b> 各管什么，遇到题能<b>选对工具</b></div></div>
<div class="meta"><div class="emo">🧰</div><div class="txt">并发工具像<b>四把不同的锁具</b>：防盗门（synchronized）、玻璃窗（volatile 只让你看见）、密码锁（CAS 对上才开）、私人柜（ThreadLocal 根本不共享）。</div></div>
<h4 class="vt">本周 5 个主题，从下往上搭起来</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#ff7eb6"><div class="fl-l"><b>ThreadLocal</b>不共享</div><div class="fl-r">每个线程一份，没有竞争<em>考点：内存泄漏、串号</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>CAS + 原子类</b>乐观锁</div><div class="fl-r">比较并交换，失败重试<em>考点：ABA、LongAdder</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>volatile + JMM</b>可见 + 有序</div><div class="fl-r">内存屏障，happens-before<em>考点：DCL 为什么要 volatile</em></div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>synchronized</b>悲观锁</div><div class="fl-r">Monitor，锁升级<em>考点：锁的是什么</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>线程</b>地基</div><div class="fl-r">创建方式、6 种状态<em>考点：sleep 和 wait</em></div></div>
<div class="base"></div></div>
<h4 class="vt">今天约 2 小时</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸画三张图</b><span>不看资料</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>6 道题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>第 127～131 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">30'</div><b>模拟面试</b><span>Java 后端八股</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>先锁上再改</td><td>悲观锁</td><td>-</td></tr>
  <tr><td>改的时候再检查</td><td>乐观锁</td><td>ETag 校验</td></tr>
  <tr><td>改了大家马上看见</td><td>可见性</td><td>-</td></tr>
  <tr><td>不被打断地一次做完</td><td>原子性</td><td>-</td></tr></table>`,

});
