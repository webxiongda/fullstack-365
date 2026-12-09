// 第 162～175 天（第 24～25 周：设计模式与代码质量、DevOps）
// 所有 verified: true 的代码都已在 JDK 21 / Node 24 实际运行，output 为真实输出。
Object.assign(window.DAYS, {
  162: {
    goal: "能写出线程安全的单例，用\"注册表工厂\"替代 if-else，用建造者构造多参数对象，并说出它们在 Spring 和前端里的对应物",
    why: "\"Spring 用了哪些设计模式\"是大厂 Java 面试高频题；创建型模式决定对象怎么造出来，直接影响代码能不能扩展、能不能单测",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>JIT</td><td>即时编译器：把热点字节码编译成机器码，类似 V8 的 TurboFan</td></tr><tr><td>指令重排</td><td>编译器 / CPU 为了快，调换没有依赖关系的指令顺序</td></tr><tr><td>ClassLoader</td><td>类加载器：第一次用到某个类时把 .class 读进内存</td></tr><tr><td>反射 / 反序列化破坏单例</td><td>反射能强行调 private 构造器，反序列化会新建对象，都能造出第二个实例</td></tr><tr><td>synchronized</td><td>Java 内置锁，同一时刻只让一个线程进入代码块</td></tr><tr><td>开闭原则</td><td>对扩展开放、对修改关闭：加功能靠加类，不改老代码</td></tr><tr><td>GoF</td><td>《设计模式》四位作者，书里归纳了 23 种经典模式</td></tr><tr><td>Supplier / record / Lombok</td><td>Supplier 是无参返回值的函数接口；record 是不可变数据类；Lombok 用注解生成样板代码</td></tr></table>
<p>结论先行：创建型模式只解决一件事——<b>对象怎么造出来</b>。23 种模式不用全背，项目和面试里真正高频的是<b>单例、工厂、建造者</b>，原型知道是什么就行。</p>
<table>
<tr><th>模式</th><th>解决什么</th><th>Spring 里</th><th>前端里</th></tr>
<tr><td><b>单例</b></td><td>全局只要一个实例</td><td>Bean 默认 singleton 作用域</td><td>ES Module 导出的实例、Pinia store</td></tr>
<tr><td><b>工厂</b></td><td>调用方不关心具体是哪个类</td><td><code>BeanFactory.getBean()</code>、<code>FactoryBean</code></td><td><code>axios.create()</code>、<code>React.createElement()</code></td></tr>
<tr><td><b>建造者</b></td><td>参数多、大多可选</td><td><code>RestClient.builder()</code>、<code>UriComponentsBuilder</code>、Lombok <code>@Builder</code></td><td>Prisma / Knex 链式查询</td></tr>
<tr><td>原型</td><td>基于已有对象复制</td><td>prototype 作用域（每次 getBean 新建）</td><td><code>structuredClone</code>、<code>{...obj}</code></td></tr>
</table>
<p><b>单例的几种写法</b>（面试常让你手写）：</p>
<table>
<tr><th>写法</th><th>线程安全</th><th>懒加载</th><th>点评</th></tr>
<tr><td>饿汉 <code>static final X I = new X()</code></td><td>是</td><td>否</td><td>最简单，类加载就创建</td></tr>
<tr><td>方法上加 synchronized</td><td>是</td><td>是</td><td>每次调用都加锁，慢</td></tr>
<tr><td>双重检查 DCL</td><td>要加 <b>volatile</b></td><td>是</td><td>面试最爱问</td></tr>
<tr><td>静态内部类 Holder</td><td>是</td><td>是</td><td>靠类加载机制保证，推荐</td></tr>
<tr><td>枚举</td><td>是</td><td>否</td><td>还能防反射、防反序列化，《Effective Java》推荐</td></tr>
</table>
<pre>class Single {
    private static volatile Single instance;      // 没有 volatile 会出问题
    static Single get() {
        if (instance == null) {                   // 第一次检查：已创建就不加锁
            synchronized (Single.class) {
                if (instance == null) instance = new Single(); // 第二次检查：防止重复创建
            }
        }
        return instance;
    }
}</pre>
<p><b>为什么 DCL 必须 volatile</b>：<code>new Single()</code> 分三步：分配内存、初始化、把地址赋给变量。JIT 可能把后两步重排序，另一个线程在第一次检查时看到"地址不为空但还没初始化完"的对象。volatile 禁止这种重排序。</p>
<p><b>Spring 单例和 GoF 单例不是一回事</b>：GoF 单例是"一个 ClassLoader 里只有一个"，靠私有构造器保证；Spring 单例是"一个容器里只有一个"，你照样可以自己 new。Spring 单例 Bean 会被多个请求线程同时调用，所以<b>不要在单例 Bean 里放可变的成员变量</b>（比如把当前用户存成字段），这是线上串号事故的常见原因。</p>
<p><b>工厂</b>：if-else 工厂每加一种类型就要改工厂代码，违反开闭原则。Spring 里更常见的写法是让容器帮你收集实现：</p>
<pre>@Service("oss")   class OssStorage implements Storage { ... }
@Service("local") class LocalStorage implements Storage { ... }

@Service
class FileService {
    private final Map&lt;String, Storage&gt; storages;   // key 是 Bean 名，Spring 自动注入全部实现
    FileService(Map&lt;String, Storage&gt; storages) { this.storages = storages; }
    String upload(String type, String name) { return storages.get(type).save(name); }
}</pre>
<p><b>建造者</b>：JS 用对象字面量传参 <code>{ model, temperature }</code> 就能"按名字传、可省略"；Java 没有命名参数，构造器参数一多就成了 <code>new Req("m", 0.7, 1024, null, true)</code>，没人看得懂第 4 个是什么。建造者用链式方法按名字设置，最后在 <code>build()</code> 里统一校验，产物可以做成不可变对象。</p>
<p><b>面试这样答：</b>创建型模式解决对象怎么创建。单例我会用静态内部类或枚举写，DCL 写法必须加 volatile 防止指令重排拿到半初始化对象；Spring 的单例是容器级别的，单例 Bean 要保持无状态。工厂用来隐藏具体实现，在 Spring 里我直接注入 Map&lt;String, 接口&gt; 按名字取实现，新增类型不改老代码。参数多且可选时用建造者，build 时统一校验，比如 RestClient.builder 和 Lombok 的 @Builder。</p>`,
    code: {
      file: "Creational.java",
      verified: true,
      src: "import java.util.*;\nimport java.util.function.Supplier;\n\npublic class Creational {\n    // 1. 单例（枚举写法）：JVM 保证全局只有一个实例，还能防反射和反序列化破坏\n    enum IdGen {\n        INSTANCE;\n        private long next = 1000;\n        synchronized long nextId() { return next++; }\n    }\n\n    // 2. 单例（静态内部类）：第一次调用 get() 才加载 Holder，类加载机制保证线程安全\n    static class Config {\n        private Config() { System.out.println(\"Config 初始化（只会打印一次）\"); }\n        private static class Holder { static final Config I = new Config(); }\n        static Config get() { return Holder.I; }\n    }\n\n    // 3. 工厂：用注册表代替 if-else，新增存储类型只加一行注册（类比 Spring 按名字取 Bean）\n    interface Storage { String save(String name); }\n    static final Map<String, Supplier<Storage>> REGISTRY = new LinkedHashMap<>();\n    static {\n        REGISTRY.put(\"local\", () -> n -> \"/data/\" + n);\n        REGISTRY.put(\"oss\", () -> n -> \"https://oss.example.com/\" + n);\n    }\n    static Storage create(String type) {\n        Supplier<Storage> s = REGISTRY.get(type);\n        if (s == null) throw new IllegalArgumentException(\"未知存储类型: \" + type);\n        return s.get();\n    }\n\n    // 4. 建造者：参数多、大多可选时用；build() 时统一校验，产物不可变（类比 Lombok @Builder）\n    record ChatRequest(String model, double temperature, int maxTokens, List<String> stop) {\n        static Builder builder() { return new Builder(); }\n        static class Builder {\n            private String model = \"deepseek-chat\";\n            private double temperature = 0.7;\n            private int maxTokens = 1024;\n            private final List<String> stop = new ArrayList<>();\n            Builder model(String m) { model = m; return this; }\n            Builder temperature(double t) { temperature = t; return this; }\n            Builder maxTokens(int n) { maxTokens = n; return this; }\n            Builder stop(String s) { stop.add(s); return this; }\n            ChatRequest build() {\n                if (temperature < 0 || temperature > 2) throw new IllegalStateException(\"temperature 必须在 0～2 之间\");\n                return new ChatRequest(model, temperature, maxTokens, List.copyOf(stop));\n            }\n        }\n        // 5. 原型思路：基于已有对象复制一份再改一个字段，原对象不受影响\n        ChatRequest withModel(String m) { return new ChatRequest(m, temperature, maxTokens, stop); }\n    }\n\n    public static void main(String[] args) {\n        System.out.println(\"id: \" + IdGen.INSTANCE.nextId() + \", \" + IdGen.INSTANCE.nextId());\n        System.out.println(\"还没用到 Config\");\n        System.out.println(\"同一个 Config: \" + (Config.get() == Config.get()));\n\n        System.out.println(create(\"local\").save(\"a.pdf\"));\n        System.out.println(create(\"oss\").save(\"a.pdf\"));\n        try { create(\"ftp\"); } catch (IllegalArgumentException e) { System.out.println(e.getMessage()); }\n\n        ChatRequest r = ChatRequest.builder().temperature(0.2).stop(\"END\").build();\n        System.out.println(r);\n        try { ChatRequest.builder().temperature(3).build(); }\n        catch (IllegalStateException e) { System.out.println(e.getMessage()); }\n\n        ChatRequest copy = r.withModel(\"qwen-max\");\n        System.out.println(r.model() + \" -> \" + copy.model());\n    }\n}",
      run: "java Creational.java",
      output: "id: 1000, 1001\n还没用到 Config\nConfig 初始化（只会打印一次）\n同一个 Config: true\n/data/a.pdf\nhttps://oss.example.com/a.pdf\n未知存储类型: ftp\nChatRequest[model=deepseek-chat, temperature=0.2, maxTokens=1024, stop=[END]]\ntemperature 必须在 0～2 之间\ndeepseek-chat -> qwen-max",
    },
    quiz: [
      {"code":"DCL 单例里，instance 字段不加 volatile 可能出现什么问题？","opts":["创建出两个实例","别的线程拿到还没初始化完的对象","死锁"],"ans":1,"explain":"new 的\"初始化\"和\"赋值引用\"可能被重排序，第一次检查不加锁，会看到半初始化对象。两次检查 + 锁已经防止了重复创建。"},
      {"code":"class Config {\n  private static class Holder { static final Config I = new Config(); } // Holder 是 Config 的静态内部类\n  static Config get() { return Holder.I; }\n}\n第一次调用 Config.get() 之前，Config 构造器执行了吗？","opts":["执行了，外部类加载时就执行","没执行，用到 Holder 时才加载","每次 get() 都执行"],"ans":1,"explain":"静态内部类在第一次被访问时才加载，所以既懒加载又线程安全，今天代码里\"还没用到 Config\"先打印就是证明。"},
      {"code":"一个 Spring 单例 Service 里有字段 private User currentUser，每个请求进来先赋值再使用。会怎样？","opts":["没问题，每个请求一个 Service","并发时用户 A 可能读到用户 B 的数据","启动报错"],"ans":1,"explain":"单例 Bean 被所有请求线程共享，可变成员变量就是共享状态。当前用户要放方法参数、ThreadLocal 或请求作用域里。"},
      {"code":"下面哪种情况最适合用建造者模式？","opts":["只有 2 个必填参数","有 8 个参数，其中 6 个可选，还要做组合校验","全局只需要一个对象"],"ans":1,"explain":"参数多、可选多、需要统一校验时用建造者。参数少直接构造器或 record 就行，别为了模式而模式。"},
    ],
    recall: [
      ["手写一个线程安全的懒加载单例，推荐哪种？","静态内部类 Holder：第一次访问才加载，类加载机制保证线程安全；要防反射和反序列化就用枚举。"],
      ["DCL 为什么要 volatile？","防止 new 对象时\"初始化\"和\"赋值引用\"重排序，导致其他线程拿到半初始化对象。"],
      ["Spring 里怎么用工厂思想去掉 if-else？","每种实现注册成 Bean，注入 Map<String, 接口>，按名字取；新增实现只加类，不改调用方。"],
    ],
    task: "写 <code>NotifierFactory.java</code>：定义接口 <code>Notifier { String send(String to, String msg); }</code>，用注册表工厂支持 <code>sms</code>、<code>email</code> 两种；再写一个 <code>Message</code> 的建造者（to 必填，title、priority、retry 可选，retry 超过 5 次在 build() 时报错）。main 里各调用一次并打印结果，然后加一个 <code>wechat</code> 实现，确认工厂方法本身一行没改。",
    ai: "我今天学了创建型设计模式（单例、工厂、建造者）。请你扮演面试官，先让我手写一个线程安全的单例，然后追问 volatile、反射破坏单例、Spring 单例 Bean 的线程安全问题。每次只问一个问题，我答完再点评哪里不准确并给提示，不要直接给标准答案。",
  },

  163: {
    goal: "分清适配器、装饰器、代理三种结构型模式，能用 JDK 动态代理手写一个\"事务\"切面，讲清 Spring AOP 的原理",
    why: "Spring AOP、@Transactional、MyBatis Mapper 都建立在代理之上；\"@Transactional 为什么失效\"是 Java 面试必考题，答案就在代理",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>AOP / 横切逻辑</td><td>面向切面：日志、事务这类到处都要的逻辑，统一织入，像 axios 拦截器</td></tr><tr><td>受检异常</td><td>编译器强制 catch 或 throws 的异常，如 IOException；RuntimeException 不强制</td></tr><tr><td>DispatcherServlet</td><td>Spring MVC 的总入口，所有请求先到它再分发给 Controller</td></tr><tr><td>HandlerAdapter</td><td>DispatcherServlet 用来统一调用各种 Controller 写法的适配器</td></tr><tr><td>SLF4J 门面</td><td>日志 API 门面，底层可换 logback / log4j2，业务代码不用改</td></tr><tr><td>MyBatis Mapper</td><td>只写接口不写实现，MyBatis 运行时生成代理对象去执行 SQL</td></tr><tr><td>InvocationHandler</td><td>JDK 动态代理的回调：代理对象的每次方法调用都进它的 invoke</td></tr><tr><td>proxyTargetClass</td><td>Spring 配置：true 时强制用 CGLIB 子类代理，而不是 JDK 接口代理</td></tr></table>
<p>结论先行：结构型模式解决<b>对象之间怎么组合</b>。最重要的三个：<b>适配器</b>转接口、<b>装饰器</b>加功能、<b>代理</b>控制访问。三者都是"包一层"，区别在意图。</p>
<table>
<tr><th>模式</th><th>意图</th><th>Java / Spring 里</th><th>前端里</th></tr>
<tr><td><b>适配器</b></td><td>接口对不上，转一下</td><td><code>HandlerAdapter</code>（DispatcherServlet 用它统一调用不同写法的 Controller）、Spring AI 各厂商的 ChatModel</td><td>axios 的 adapter（浏览器用 xhr、Node 用 http）</td></tr>
<tr><td><b>装饰器</b></td><td>不改原类，叠加功能</td><td><code>new BufferedReader(new InputStreamReader(in))</code>：外层 BufferedReader 加缓冲是装饰器；里层 InputStreamReader 把字节流转成字符流，是适配器</td><td>React 高阶组件 <code>withAuth(withLog(Page))</code></td></tr>
<tr><td><b>代理</b></td><td>控制访问、加横切逻辑</td><td>Spring AOP、<code>@Transactional</code>、MyBatis 的 Mapper 接口</td><td>Vue3 <code>reactive()</code> 用的 Proxy</td></tr>
<tr><td>外观</td><td>复杂子系统给一个简单入口</td><td>SLF4J 日志门面</td><td>封装好的 SDK 入口</td></tr>
<tr><td>组合</td><td>树形结构统一处理</td><td>菜单树、组织架构树</td><td>React 组件树</td></tr>
</table>
<p><b>装饰器和代理长得几乎一样</b>（都实现同一接口、持有被包装对象），面试要说清区别：</p>
<ul>
<li>装饰器由<b>调用方主动</b>一层层包，目的是增强功能，可以随意叠加和调整顺序。</li>
<li>代理通常对调用方<b>透明</b>，调用方以为拿到的是原对象（Spring 注入给你的就是代理），目的是控制访问：事务、权限、缓存、懒加载、远程调用。</li>
</ul>
<p><b>Spring AOP 怎么生成代理</b>：</p>
<table>
<tr><th></th><th>JDK 动态代理</th><th>CGLIB</th></tr>
<tr><td>原理</td><td>运行时生成一个<b>实现接口</b>的类</td><td>运行时生成目标类的<b>子类</b></td></tr>
<tr><td>要求</td><td>目标必须有接口</td><td>类和方法不能是 final</td></tr>
<tr><td>Spring Boot 默认</td><td colspan="2">2.x 起默认 <code>proxyTargetClass=true</code>，即使有接口也优先用 CGLIB</td></tr>
</table>
<p><b>@Transactional 失效的经典场景</b>，本质都是"没经过代理"或"代理管不到"：</p>
<ul>
<li><b>同类自调用</b>：<code>this.save()</code> 调的是原对象，不是代理，事务不生效。解决：拆到另一个 Bean，或注入自己的代理。</li>
<li>方法是 private / final：代理覆盖不了。</li>
<li>异常被 catch 吞掉，或抛的是受检异常（默认只回滚 RuntimeException 和 Error，要用 <code>rollbackFor = Exception.class</code>）。</li>
<li>对象是自己 new 的，不是从容器拿的。</li>
</ul>
<pre>@Service
class OrderService {
    public void batch() {
        save();          // ❌ this 调用，绕过代理，事务不生效
    }
    @Transactional
    public void save() { ... }
}</pre>
<p>今天的代码把三种模式放在一起：通义 SDK 经适配器变成 <code>ChatModel</code>，外面套两层装饰器（去空格、缓存）；订单服务用 <code>Proxy.newProxyInstance</code> 生成代理，只给 <code>pay</code> 加 begin / commit / rollback，这就是 Spring 事务切面做的事。</p>
<p><b>面试这样答：</b>适配器解决接口不兼容，比如 DispatcherServlet 通过 HandlerAdapter 调用不同类型的处理器；装饰器在不改原类的前提下叠加功能，典型是 Java IO 流；代理控制对目标的访问，Spring AOP 和事务都基于代理，有接口可以用 JDK 动态代理，没有接口用 CGLIB 生成子类，Spring Boot 默认用 CGLIB。所以 @Transactional 在同类自调用、private 方法、异常被吞时会失效，因为调用没经过代理。</p>`,
    code: {
      file: "Structural.java",
      verified: true,
      src: "import java.lang.reflect.*;\nimport java.util.*;\n\npublic class Structural {\n    // 我们系统统一的模型接口\n    interface ChatModel { String chat(String q); }\n\n    // 第三方 SDK：方法名、入参出参都和我们不一样，而且改不了它的代码\n    static class QwenSdk {\n        Map<String, String> generate(Map<String, String> input) { return Map.of(\"output_text\", \"通义答：\" + input.get(\"prompt\")); }\n    }\n\n    // 1. 适配器：把第三方接口\"转接\"成我们的接口，业务代码只认 ChatModel\n    static class QwenAdapter implements ChatModel {\n        private final QwenSdk sdk = new QwenSdk();\n        public String chat(String q) { return sdk.generate(Map.of(\"prompt\", q)).get(\"output_text\"); }\n    }\n\n    // 2. 装饰器：实现同一个接口、包住原对象，在前后加功能；可以一层套一层\n    static class CacheDecorator implements ChatModel {\n        private final ChatModel inner;\n        private final Map<String, String> cache = new HashMap<>();\n        CacheDecorator(ChatModel inner) { this.inner = inner; }\n        public String chat(String q) {\n            if (cache.containsKey(q)) return cache.get(q) + \"（命中缓存）\";\n            String a = inner.chat(q);\n            cache.put(q, a);\n            return a;\n        }\n    }\n    static class TrimDecorator implements ChatModel {\n        private final ChatModel inner;\n        TrimDecorator(ChatModel inner) { this.inner = inner; }\n        public String chat(String q) { return inner.chat(q.strip()); } // 先去掉首尾空格，提高缓存命中\n    }\n\n    // 3. 代理：JDK 动态代理在运行时生成实现类，统一加\"事务\"逻辑，这就是 Spring AOP 的底层原理之一\n    interface OrderService { String pay(long id); String query(long id); }\n    static class OrderServiceImpl implements OrderService {\n        public String pay(long id) {\n            if (id < 0) throw new IllegalArgumentException(\"非法订单号\");\n            return \"订单\" + id + \"已支付\";\n        }\n        public String query(long id) { return \"订单\" + id + \"状态正常\"; }\n    }\n    @SuppressWarnings(\"unchecked\")\n    static <T> T txProxy(T target, Class<T> type) {\n        InvocationHandler h = (proxy, method, a) -> {\n            if (!method.getName().equals(\"pay\")) return method.invoke(target, a); // 只给写方法加事务\n            System.out.println(\"  [tx] begin\");\n            try {\n                Object r = method.invoke(target, a);\n                System.out.println(\"  [tx] commit\");\n                return r;\n            } catch (InvocationTargetException e) {\n                System.out.println(\"  [tx] rollback: \" + e.getCause().getMessage());\n                throw e.getCause(); // 把真实异常抛给调用方\n            }\n        };\n        return (T) Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[]{type}, h);\n    }\n\n    public static void main(String[] args) {\n        ChatModel m = new TrimDecorator(new CacheDecorator(new QwenAdapter()));\n        System.out.println(m.chat(\"  什么是 RAG \"));\n        System.out.println(m.chat(\"什么是 RAG\"));\n\n        OrderService s = txProxy(new OrderServiceImpl(), OrderService.class);\n        System.out.println(s.query(1));\n        System.out.println(s.pay(1));\n        try { s.pay(-1); } catch (IllegalArgumentException e) { System.out.println(\"调用方收到: \" + e.getMessage()); }\n        System.out.println(\"s 是运行时生成的代理类: \" + Proxy.isProxyClass(s.getClass()));\n    }\n}",
      run: "java Structural.java",
      output: "通义答：什么是 RAG\n通义答：什么是 RAG（命中缓存）\n订单1状态正常\n  [tx] begin\n  [tx] commit\n订单1已支付\n  [tx] begin\n  [tx] rollback: 非法订单号\n调用方收到: 非法订单号\ns 是运行时生成的代理类: true",
    },
    quiz: [
      {"code":"@Service class A {\n  public void outer() { inner(); }\n  @Transactional public void inner() { ... }\n}\n外部调用 a.outer()，inner 有事务吗？","opts":["有","没有，this 调用绕过了代理","启动报错"],"ans":1,"explain":"事务由代理对象织入，outer 里的 inner() 等于 this.inner()，this 是原对象。"},
      {"code":"目标类被声明为 final class，Spring 想用 CGLIB 给它加切面，会怎样？","opts":["正常代理","无法生成子类，代理失败","自动改用装饰器"],"ans":1,"explain":"CGLIB 靠继承生成子类，final 类不能被继承，final 方法不能被覆盖。"},
      {"code":"new BufferedReader(new InputStreamReader(System.in)) 用的是哪种模式？","opts":["适配器 + 装饰器","单例","责任链"],"ans":0,"explain":"InputStreamReader 把字节流适配成字符流（适配器），BufferedReader 在字符流外加缓冲（装饰器）。"},
      {"code":"@Transactional 方法里 throw new IOException()（受检异常），默认会回滚吗？","opts":["会","不会，默认只回滚 RuntimeException 和 Error"],"ans":1,"explain":"要回滚受检异常需写 @Transactional(rollbackFor = Exception.class)。"},
    ],
    recall: [
      ["装饰器和代理的区别？","结构相同，意图不同：装饰器由调用方主动叠加功能；代理对调用方透明，用来控制访问（事务、权限、远程调用）。"],
      ["JDK 动态代理和 CGLIB 的区别？","JDK 代理生成实现接口的类，要求有接口；CGLIB 生成子类，final 类和方法代理不了。Spring Boot 默认 CGLIB。"],
      ["@Transactional 失效的常见原因？","同类自调用绕过代理、private/final 方法、异常被吞或抛受检异常、对象不是容器管理的。"],
    ],
    task: "在今天代码基础上加一个 <code>LogDecorator</code>，打印\"调用模型，问题长度 N\"，套在最外层，观察三层装饰器的执行顺序；再给代理加一个规则：方法名以 <code>query</code> 开头的走\"只读事务\"（打印 <code>[tx] readOnly</code>）。最后用一句话写下：为什么把 <code>pay</code> 改成在 <code>query</code> 里用 <code>this.pay()</code> 调用时，事务日志不会出现。",
    ai: "我今天学了适配器、装饰器、代理模式，并用 JDK 动态代理模拟了 Spring 事务。请你出 3 道场景题考我：给出一段 Spring 代码，让我判断 @Transactional 是否生效并说明原因。一次一道，我答完再点评，答错时只给提示，不要直接给答案。",
  },

  164: {
    goal: "会用策略、观察者、模板方法、责任链四种行为型模式改写业务代码，并能对应到 Spring 的 Filter、事件、JdbcTemplate",
    why: "业务里大量 if-else 和\"做完 A 还要通知 B、C、D\"的代码，都靠行为型模式解耦；面试问\"你项目里用过什么设计模式\"，这几个最好讲",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>RowMapper</td><td>Spring JDBC 回调：把查询结果的一行转成一个 Java 对象</td></tr><tr><td>rs.getLong</td><td>从 JDBC 结果集当前行按列名取 long 值</td></tr><tr><td>@Async</td><td>让方法在线程池里异步执行，调用方不等结果</td></tr><tr><td>TransactionPhase.AFTER_COMMIT</td><td>事务提交成功后才触发监听器，回滚就不触发</td></tr><tr><td>MQ</td><td>消息队列（Kafka / RocketMQ），跨服务异步传消息</td></tr><tr><td>ApplicationEventPublisher</td><td>Spring 的事件发布器，类似前端 EventEmitter.emit</td></tr><tr><td>AbstractApplicationContext.refresh()</td><td>Spring 容器启动主流程，按固定步骤创建所有 Bean，是模板方法</td></tr><tr><td>Function&lt;Map&lt;..&gt;, String&gt;</td><td>函数接口：输入一个 Map、返回 String，相当于 TS 的 (m: Map) =&gt; string</td></tr></table>
<p>结论先行：行为型模式解决<b>对象之间怎么分工协作</b>。最常用的四个：</p>
<table>
<tr><th>模式</th><th>一句话</th><th>Spring 里</th><th>前端里</th></tr>
<tr><td><b>策略</b></td><td>同一件事有多种算法，运行时选一个</td><td>注入 <code>Map&lt;String, 策略接口&gt;</code></td><td>表单校验规则表 <code>rules[type](value)</code></td></tr>
<tr><td><b>观察者</b></td><td>一件事发生，通知所有关心它的人</td><td><code>ApplicationEventPublisher</code> + <code>@EventListener</code></td><td>EventEmitter、DOM 事件、Vue <code>watch</code></td></tr>
<tr><td><b>模板方法</b></td><td>父类定流程，子类填步骤</td><td><code>JdbcTemplate</code>、<code>AbstractApplicationContext.refresh()</code></td><td>组件生命周期钩子</td></tr>
<tr><td><b>责任链</b></td><td>请求沿链传递，每节决定处理还是放行</td><td>Servlet Filter、Spring Security FilterChain、<code>HandlerInterceptor</code></td><td>Koa / Express 中间件、axios 拦截器</td></tr>
</table>
<p><b>策略：什么时候该把 if-else 换掉</b>。两三个分支、以后也不会变，if-else 就挺好；分支多、经常新增、每个分支逻辑很长，才换成策略。Java 里策略接口只有一个方法时，直接用 lambda 放进 Map，代码量和 JS 的查表差不多。</p>
<p><b>观察者：小心"同步"两个字</b>。Spring 的 <code>@EventListener</code> 默认<b>同步</b>执行，在发布者的线程和事务里跑：</p>
<ul>
<li>某个监听器抛异常，会一路抛回发布者，可能导致下单事务回滚。</li>
<li>监听器慢（比如发短信要 2 秒），下单接口也跟着慢。</li>
<li>事务还没提交就发了通知，结果事务回滚了，短信已经发出去。</li>
</ul>
<pre>@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT) // 事务提交后才执行
@Async                                                             // 换到线程池异步执行
public void onPaid(OrderPaidEvent e) { smsService.send(e.userId(), "支付成功"); }</pre>
<p>跨服务、要求不丢消息时，进程内事件就不够了，要换成 MQ（后面的周会学）。</p>
<p><b>模板方法 vs 策略</b>：模板方法靠<b>继承</b>（子类重写抽象方法），策略靠<b>组合</b>（传一个对象或 lambda 进去）。组合更灵活，所以现代 Java 更常见"模板 + 回调"：<code>JdbcTemplate</code> 把获取连接、执行、关闭、异常转换这些固定流程写死，你只传一个 <code>RowMapper</code> lambda 进去。</p>
<pre>List&lt;User&gt; users = jdbcTemplate.query(
    "select id, name from user where age &gt; ?",
    (rs, i) -&gt; new User(rs.getLong("id"), rs.getString("name")),  // 只写变化的部分
    18);</pre>
<p><b>责任链</b>：今天代码里的 <code>runChain</code> 从后往前把处理器一层层包起来，和 Koa 的 <code>compose</code> 是同一个思路。每一节可以直接返回（拦截，比如 401），也可以调用 <code>next</code> 交给下一节。Spring Security 就是十几个 Filter 组成的链，顺序很重要：认证必须在授权前面。</p>
<p>另外几个了解即可：<b>命令</b>（把操作封装成对象，支持撤销 / 排队，类比 Redux action）、<b>状态</b>（订单状态机，每个状态一个类）、<b>迭代器</b>（for-each 背后的 Iterator）。</p>
<p><b>面试这样答：</b>我项目里用得最多的是策略和责任链。比如不同会员等级的折扣、不同文档格式的解析，我把每种算法写成一个实现，注入 Map 按类型取，新增类型不改老代码。鉴权、限流这类横切逻辑用责任链，和 Servlet Filter、Koa 中间件一样。业务解耦用 Spring 事件实现观察者，但它默认同步，我会用 TransactionalEventListener 保证事务提交后再执行，耗时的加 @Async，跨服务的改用 MQ。</p>`,
    code: {
      file: "Behavioral.java",
      verified: true,
      src: "import java.util.*;\nimport java.util.function.*;\n\npublic class Behavioral {\n    // 1. 策略：每种会员一个折扣算法，用 Map 查表代替 if-else，金额单位是分\n    interface Discount { long apply(long cents); }\n    static final Map<String, Discount> DISCOUNTS = Map.of(\n        \"normal\", c -> c,\n        \"vip\", c -> c * 9 / 10,\n        \"svip\", c -> Math.max(0, c * 8 / 10 - 500));\n\n    // 2. 观察者：发布者不认识订阅者，只管发事件（类比 Spring ApplicationEvent、Node EventEmitter）\n    static class EventBus {\n        private final Map<String, List<Consumer<String>>> subs = new LinkedHashMap<>();\n        void on(String topic, Consumer<String> fn) { subs.computeIfAbsent(topic, k -> new ArrayList<>()).add(fn); }\n        void emit(String topic, String data) { subs.getOrDefault(topic, List.of()).forEach(fn -> fn.accept(data)); }\n    }\n\n    // 3. 模板方法：父类把流程骨架定死，子类只实现变化的那一步（类比 JdbcTemplate）\n    static abstract class DocImporter {\n        final String importDoc(String raw) {              // final：流程不许子类改\n            String cleaned = parse(raw).strip().replaceAll(\"\\\\s+\", \" \");\n            return \"入库[\" + cleaned + \"] 共 \" + cleaned.length() + \" 字\";\n        }\n        protected abstract String parse(String raw);      // 变化点：不同格式解析方式不同\n    }\n    static class MarkdownImporter extends DocImporter { protected String parse(String raw) { return raw.replace(\"#\", \"\"); } }\n    static class HtmlImporter extends DocImporter { protected String parse(String raw) { return raw.replaceAll(\"<[^>]+>\", \" \"); } }\n\n    // 4. 责任链：每个处理器决定\"自己拦下\"还是\"交给下一个\"（类比 Servlet Filter、Koa 中间件）\n    interface Handler { String handle(Map<String, String> req, Function<Map<String, String>, String> next); }\n    static String runChain(List<Handler> chain, Map<String, String> req) {\n        Function<Map<String, String>, String> fn = r -> \"200 业务处理完成\";\n        for (int i = chain.size() - 1; i >= 0; i--) {     // 从后往前包，和 Koa compose 一样\n            Handler h = chain.get(i);\n            Function<Map<String, String>, String> next = fn;\n            fn = r -> h.handle(r, next);\n        }\n        return fn.apply(req);\n    }\n\n    public static void main(String[] args) {\n        for (String level : List.of(\"normal\", \"vip\", \"svip\"))\n            System.out.println(level + \" 应付 \" + DISCOUNTS.get(level).apply(10000) + \" 分\");\n\n        EventBus bus = new EventBus();\n        bus.on(\"order.paid\", id -> System.out.println(\"  积分服务: 订单 \" + id + \" 加积分\"));\n        bus.on(\"order.paid\", id -> System.out.println(\"  通知服务: 订单 \" + id + \" 发短信\"));\n        System.out.println(\"发布 order.paid\");\n        bus.emit(\"order.paid\", \"A100\");\n\n        System.out.println(new MarkdownImporter().importDoc(\"# 标题\\n  正文  内容 \"));\n        System.out.println(new HtmlImporter().importDoc(\"<h1>标题</h1><p>正文</p>\"));\n\n        List<Handler> chain = List.of(\n            (r, next) -> r.containsKey(\"token\") ? next.apply(r) : \"401 未登录\",\n            (r, next) -> \"admin\".equals(r.get(\"role\")) ? next.apply(r) : \"403 无权限\");\n        System.out.println(runChain(chain, Map.of()));\n        System.out.println(runChain(chain, Map.of(\"token\", \"t1\", \"role\", \"user\")));\n        System.out.println(runChain(chain, Map.of(\"token\", \"t1\", \"role\", \"admin\")));\n    }\n}",
      run: "java Behavioral.java",
      output: "normal 应付 10000 分\nvip 应付 9000 分\nsvip 应付 7500 分\n发布 order.paid\n  积分服务: 订单 A100 加积分\n  通知服务: 订单 A100 发短信\n入库[标题 正文 内容] 共 8 字\n入库[标题 正文] 共 5 字\n401 未登录\n403 无权限\n200 业务处理完成",
    },
    quiz: [
      {"code":"@EventListener 监听\"订单已支付\"事件去发短信，监听器里抛了 RuntimeException。默认情况下下单事务会怎样？","opts":["不受影响","异常抛回发布者，事务可能回滚","短信自动重试"],"ans":1,"explain":"@EventListener 默认同步执行，在发布者线程里，异常会传播回去。"},
      {"code":"Koa 中间件和 Spring Security 的 FilterChain 体现的是哪种模式？","opts":["观察者","责任链","单例"],"ans":1,"explain":"请求沿链传递，每节决定拦截还是调用 next 放行。"},
      {"code":"JdbcTemplate.query(sql, rowMapper) 中，哪部分是\"模板\"固定下来的？","opts":["把每一行转成对象","获取连接、执行 SQL、关闭资源、转换异常","SQL 语句本身"],"ans":1,"explain":"固定流程在模板里，变化的\"行怎么映射成对象\"由你传入的 RowMapper 提供。"},
      {"code":"只有 2 个分支、以后也基本不会新增的判断，要不要改成策略模式？","opts":["必须改，if-else 是坏味道","没必要，if-else 更直接"],"ans":1,"explain":"模式是为了应对变化。不会变化的地方硬套模式，只会增加类和跳转。"},
    ],
    recall: [
      ["策略模式在 Spring 里怎么落地？","每种算法实现同一接口并注册成 Bean，注入 Map<String, 接口>，按类型取用；新增算法只加类。"],
      ["Spring 事件有什么坑？怎么解决？","默认同步，异常和耗时会影响发布者；用 @TransactionalEventListener(AFTER_COMMIT) 等事务提交，加 @Async 异步，跨服务用 MQ。"],
      ["模板方法和策略的区别？","模板方法靠继承，父类定流程子类填步骤；策略靠组合，把算法对象传进去。现代 Java 多用\"模板 + 回调\"。"],
    ],
    task: "把下面的需求写成 <code>Pipeline.java</code>：用户提问在送给大模型之前要经过 3 个处理器——敏感词检查（命中直接返回\"包含敏感词\"）、长度检查（超过 200 字返回\"问题太长\"）、去首尾空格。用责任链实现，main 里用 3 个输入分别触发 3 种结果。再用观察者实现\"回答生成后\"通知两个订阅者：记录 Token 用量、写入对话历史。",
    ai: "我今天学了策略、观察者、模板方法、责任链四种行为型模式。我会贴一段带很多 if-else 的业务代码（粘贴），请你像资深同事一样问我：哪些部分会经常变？适合用哪种模式？改完类会变多多少？一步步引导我自己想出重构方案，不要直接给重构后的代码。",
  },

  165: {
    goal: "用自己的话讲清 SOLID 五个原则，能把一个\"什么都干\"的类按 SRP、OCP、DIP 拆开，并用测试替身验证",
    why: "设计模式背后的原理就是 SOLID；面试官让你\"评价一段代码\"或\"讲讲怎么重构\"时，用 SOLID 当框架讲最清楚",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>构造器注入</td><td>依赖从构造器参数传入：<code>Svc(Repo r) { this.r = r; }</code>，推荐</td></tr><tr><td>setter 注入</td><td>依赖通过 set 方法传入：<code>@Autowired void setRepo(Repo r)</code></td></tr><tr><td>字段注入</td><td>直接在字段上写 <code>@Autowired private Repo r;</code>，难单测，不推荐</td></tr><tr><td>前置条件</td><td>调用方法前必须满足的要求；子类不能比父类要求更严</td></tr><tr><td>后置条件</td><td>方法执行后保证的结果；子类不能比父类保证得更少</td></tr><tr><td>特征测试</td><td>重构前把老代码的现有输出记下来当期望值，第 166 天详细讲</td></tr></table>
<p>结论先行：SOLID 是五条让代码<b>好改、好测</b>的原则。设计模式是具体招式，SOLID 是招式背后的道理。</p>
<table>
<tr><th>原则</th><th>人话</th><th>违反的样子</th><th>前端类比</th></tr>
<tr><td><b>S</b> 单一职责</td><td>一个类只有一个改动的理由</td><td>OrderService 又算价、又写库、又发短信</td><td>一个组件又请求数据又管表单又画图表</td></tr>
<tr><td><b>O</b> 开闭</td><td>加功能靠新增代码，不靠改老代码</td><td>每加一种支付方式改一次 if-else</td><td>插件机制（Vite / Webpack 插件）</td></tr>
<tr><td><b>L</b> 里氏替换</td><td>子类放到父类的位置，程序照常工作</td><td>子类重写方法直接抛"不支持"</td><td>组件替换后 props 约定不能变</td></tr>
<tr><td><b>I</b> 接口隔离</td><td>接口小而专，不强迫实现用不到的方法</td><td>一个 UserService 接口 30 个方法</td><td>props 类型拆小，不传一个大对象</td></tr>
<tr><td><b>D</b> 依赖倒置</td><td>依赖抽象，不依赖具体实现</td><td>Service 里直接 <code>new MysqlRepo()</code></td><td>组件通过 props / Context 拿依赖</td></tr>
</table>
<p><b>DIP、IoC、DI 三个词别混</b>：</p>
<ul>
<li><b>依赖倒置 DIP</b> 是原则：高层模块和底层模块都依赖接口。</li>
<li><b>控制反转 IoC</b> 是思想：对象不自己创建依赖，交给外部（容器）。</li>
<li><b>依赖注入 DI</b> 是实现手段：通过构造器 / setter 把依赖传进来。Spring 推荐构造器注入，字段可以是 final，单测时直接 new 一个传入替身。</li>
</ul>
<p><b>LSP 经典反例</b>：正方形继承长方形。长方形的约定是"改宽不影响高"，正方形改宽必须同时改高，放进"把宽设成 5、高设成 4，期望面积 20"的代码里就错了。今天代码里的 <code>ReadOnlyRepo</code> 也一样：实现了 <code>save</code> 却直接抛异常，换进去程序就崩。判断标准：<b>子类不能加强前置条件、不能削弱后置条件</b>。</p>
<p><b>重构的安全做法</b>（Martin Fowler《重构》的核心）：</p>
<ol>
<li>先有测试兜底（没有就先补"特征测试"，记录现有行为）。</li>
<li>小步修改：一次只做一种重构，比如只提取一个方法。</li>
<li>每一步跑测试，绿了就提交，红了马上回退。</li>
<li>重构和加功能分开提交，Review 时才看得清。</li>
</ol>
<table>
<tr><th>常用重构手法</th><th>什么时候用</th></tr>
<tr><td>提取方法</td><td>一个方法超过一屏，或一段代码需要注释才看得懂</td></tr>
<tr><td>以多态取代条件</td><td>同一个 switch / if-else 在多处出现</td></tr>
<tr><td>引入参数对象</td><td>参数超过 3～4 个，或几个参数总是一起出现</td></tr>
<tr><td>提取接口 + 构造器注入</td><td>类里 new 了数据库、HTTP 客户端，没法单测</td></tr>
</table>
<p><b>别过度设计</b>：只有一种实现、短期也不会有第二种时，不用为了 DIP 硬抽接口（Spring 用 CGLIB 也能代理类）。经验是"三次法则"：同样的代码出现第三次再抽象。</p>
<p><b>面试这样答：</b>SOLID 是单一职责、开闭、里氏替换、接口隔离、依赖倒置。我重构过一个下单服务：原来一个方法里判断支付渠道、直接写 MySQL、发短信，加渠道要改老代码，也没法单测。我把支付渠道抽成接口，每个渠道一个实现，Service 通过构造器注入渠道列表、仓库和通知接口，加渠道只加类，单测时传内存替身。重构前先写特征测试，小步改，每步跑测试，不过度抽象。</p>`,
    code: {
      file: "Solid.java",
      verified: true,
      src: "import java.util.*;\n\npublic class Solid {\n    // ===== 重构前：一个类什么都干，加一种支付方式就要改这里（违反 SRP / OCP / DIP）=====\n    static class OrderServiceBefore {\n        String checkout(String channel, long cents) {\n            if (cents <= 0) return \"金额非法\";\n            String r;\n            if (channel.equals(\"wechat\")) r = \"微信支付 \" + cents;\n            else if (channel.equals(\"alipay\")) r = \"支付宝支付 \" + cents;\n            else return \"不支持的渠道 \" + channel;\n            System.out.println(\"  [MySQL] insert order \" + cents); // 写死了具体数据库，没法单测\n            System.out.println(\"  [SMS] 支付成功\");                  // 通知逻辑也塞在这里\n            return r;\n        }\n    }\n\n    // ===== 重构后 =====\n    // ISP：接口小而专，每个接口只关心一件事\n    interface PayChannel { String name(); String pay(long cents); }\n    interface OrderRepo { void save(long cents); }\n    interface Notifier { void send(String msg); }\n\n    // OCP：新增渠道 = 新增一个类，老代码一行不改\n    static class WechatPay implements PayChannel { public String name() { return \"wechat\"; } public String pay(long c) { return \"微信支付 \" + c; } }\n    static class AliPay implements PayChannel { public String name() { return \"alipay\"; } public String pay(long c) { return \"支付宝支付 \" + c; } }\n    static class UnionPay implements PayChannel { public String name() { return \"union\"; } public String pay(long c) { return \"云闪付支付 \" + c; } }\n\n    // SRP：OrderService 只负责编排流程；DIP：只依赖接口，具体实现由外部注入（Spring 构造器注入就是这样）\n    static class OrderService {\n        private final Map<String, PayChannel> channels = new HashMap<>();\n        private final OrderRepo repo;\n        private final Notifier notifier;\n        OrderService(List<PayChannel> list, OrderRepo repo, Notifier notifier) {\n            list.forEach(c -> channels.put(c.name(), c)); // Spring 可以直接注入 List<PayChannel>\n            this.repo = repo;\n            this.notifier = notifier;\n        }\n        String checkout(String channel, long cents) {\n            if (cents <= 0) return \"金额非法\";\n            PayChannel c = channels.get(channel);\n            if (c == null) return \"不支持的渠道 \" + channel;\n            String r = c.pay(cents);\n            repo.save(cents);\n            notifier.send(\"支付成功\");\n            return r;\n        }\n    }\n\n    // LSP 反例：实现了 OrderRepo，但一调用 save 就抛异常，替换进去程序就炸\n    static class ReadOnlyRepo implements OrderRepo {\n        public void save(long c) { throw new UnsupportedOperationException(\"只读仓库不能写入\"); }\n    }\n\n    public static void main(String[] args) {\n        System.out.println(\"== 重构前 ==\");\n        System.out.println(new OrderServiceBefore().checkout(\"wechat\", 990));\n\n        System.out.println(\"== 重构后 ==\");\n        List<String> db = new ArrayList<>();       // 测试替身：用内存列表代替 MySQL\n        List<PayChannel> all = List.of(new WechatPay(), new AliPay(), new UnionPay());\n        OrderService s = new OrderService(all, c -> db.add(\"order \" + c), m -> System.out.println(\"  [通知] \" + m));\n        System.out.println(s.checkout(\"wechat\", 990));\n        System.out.println(s.checkout(\"union\", 500));\n        System.out.println(s.checkout(\"paypal\", 100));\n        System.out.println(\"内存库里的数据: \" + db);\n\n        System.out.println(\"== LSP 反例 ==\");\n        OrderService bad = new OrderService(all, new ReadOnlyRepo(), m -> {});\n        try { bad.checkout(\"alipay\", 100); } catch (UnsupportedOperationException e) { System.out.println(\"替换后崩了: \" + e.getMessage()); }\n    }\n}",
      run: "java Solid.java",
      output: "== 重构前 ==\n  [MySQL] insert order 990\n  [SMS] 支付成功\n微信支付 990\n== 重构后 ==\n  [通知] 支付成功\n微信支付 990\n  [通知] 支付成功\n云闪付支付 500\n不支持的渠道 paypal\n内存库里的数据: [order 990, order 500]\n== LSP 反例 ==\n替换后崩了: 只读仓库不能写入",
    },
    quiz: [
      {"code":"class Service { private final Repo repo = new MysqlRepo(); }\n这段代码主要违反了哪个原则？","opts":["单一职责","依赖倒置","接口隔离"],"ans":1,"explain":"高层直接依赖具体实现并自己创建，换实现、写单测都要改代码。应依赖 Repo 接口并通过构造器注入。"},
      {"code":"子类重写父类方法后直接 throw new UnsupportedOperationException()，违反的是？","opts":["开闭原则","里氏替换原则","单一职责"],"ans":1,"explain":"子类放到父类的位置后程序出错，说明子类没有遵守父类的行为约定。"},
      {"code":"重构一段没有任何测试的老代码，第一步应该做什么？","opts":["直接按 SOLID 重写","先补测试记录现有行为","先改命名"],"ans":1,"explain":"没有测试兜底的重构就是赌博。先写特征测试把现有输出固定下来，再小步改。"},
      {"code":"Spring 推荐哪种注入方式？","opts":["字段上 @Autowired","构造器注入","setter 注入"],"ans":1,"explain":"构造器注入的依赖可以是 final，不会出现半初始化对象，单测时直接 new 传替身，循环依赖也能在启动时暴露。"},
    ],
    recall: [
      ["SOLID 分别是什么？","单一职责、开闭、里氏替换、接口隔离、依赖倒置。"],
      ["DIP、IoC、DI 的关系？","DIP 是依赖抽象的原则；IoC 是把创建依赖的控制权交给外部的思想；DI 是通过构造器等方式注入依赖的实现手段。"],
      ["怎么安全地重构？","先补特征测试，小步修改，每步跑测试，重构和加功能分开提交。"],
    ],
    task: "在今天代码上做两处扩展，验证 OCP 和 DIP：① 新增 <code>PaypalPay</code> 渠道，确认 <code>OrderService</code> 一行没改；② 写一个 <code>FakeNotifier</code> 把消息存进 List，用它断言\"支付失败时不发通知\"（<code>paypal</code> 之外再试一个不存在的渠道）。最后用 3 句话写出你对\"什么时候不该抽接口\"的理解。",
    ai: "我今天学了 SOLID 和重构。我会贴一个我自己项目里的类（粘贴），请你按 SOLID 逐条问我：这个类有几个改动的理由？加新功能要改哪里？能不能不连数据库写单测？用提问引导我自己找出问题和重构步骤，最后再点评我的方案有没有过度设计，不要直接写重构后的代码。",
  },

  166: {
    goal: "能在 Code Review 里快速找出 10 类常见坏味道，用特征测试保证重构前后行为一致，并写出对方愿意接受的评论",
    why: "大厂每个 PR 都要 Review，高级工程师的价值很大一部分体现在 Review 质量上；面试\"你怎么做 Code Review\"考的是工程素养",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>NPE</td><td>NullPointerException，对 null 调方法，类似 JS 的 Cannot read properties of null</td></tr><tr><td>Optional</td><td>"可能没有值"的盒子，强迫调用方处理空值，类似 TS 的 T | undefined</td></tr><tr><td>N+1</td><td>查 1 次列表再对每条各查 1 次，共 N+1 条 SQL，像循环里调接口</td></tr><tr><td>BigDecimal(String)</td><td>用字符串构造才精确；new BigDecimal(0.1) 会带上 double 的误差</td></tr><tr><td>RoundingMode.HALF_UP</td><td>四舍五入模式</td></tr><tr><td>Spotless / Checkstyle</td><td>格式化和代码规范检查，相当于 Prettier / ESLint</td></tr><tr><td>SpotBugs / SonarQube</td><td>静态分析找潜在 bug 和坏味道；SonarQube 带质量看板</td></tr><tr><td>越权 / SQL 注入</td><td>越权是改 ID 就能看别人数据；SQL 注入是拼接输入篡改 SQL</td></tr></table>
<p>结论先行：Code Review 先看<b>对不对、安不安全</b>，再看<b>好不好懂</b>，最后才是风格。风格问题交给 Prettier / Spotless 这类工具，不要人肉挑空格。</p>
<table>
<tr><th>优先级</th><th>看什么</th><th>例子</th></tr>
<tr><td>1 正确性</td><td>边界、空值、并发、事务</td><td>列表为空时会不会越界？两个请求同时来会不会超卖？</td></tr>
<tr><td>2 安全</td><td>注入、越权、敏感信息</td><td>SQL 拼字符串、没校验资源归属、日志打印手机号</td></tr>
<tr><td>3 可读 / 可维护</td><td>命名、结构、坏味道</td><td>见下表</td></tr>
<tr><td>4 性能</td><td>循环里查库、N+1、大对象</td><td>for 里调接口，改批量</td></tr>
<tr><td>5 测试</td><td>新逻辑有没有测试</td><td>修 bug 要带一个能复现它的用例</td></tr>
</table>
<p><b>常见坏味道</b>（今天代码里的 <code>calc</code> 一口气集齐了一半）：</p>
<table>
<tr><th>坏味道</th><th>问题</th><th>改法</th></tr>
<tr><td>箭头型嵌套</td><td>if 套 if，读到最里层已经忘了条件</td><td>卫语句：不满足就提前 return / throw</td></tr>
<tr><td>魔法数字</td><td><code>0.9</code>、<code>20</code> 是什么意思？</td><td>提取有名字的常量或配置</td></tr>
<tr><td>布尔参数 / 参数过长</td><td><code>calc("book", 2, 59.9, true, true)</code> 看不懂</td><td>引入参数对象（record）</td></tr>
<tr><td>吞异常</td><td><code>catch (Exception e) {}</code>，出错无声无息</td><td>要么处理，要么往上抛，至少带上下文记日志</td></tr>
<tr><td>返回 null 表示失败</td><td>调用方忘了判空就 NPE</td><td>抛明确异常，或返回 Optional</td></tr>
<tr><td>用 double 算钱</td><td>精度误差</td><td>BigDecimal（字符串构造）或 long 存分</td></tr>
<tr><td>重复代码</td><td>改一处漏一处</td><td>提取方法</td></tr>
<tr><td>上帝类 / 长方法</td><td>一个类几千行</td><td>按职责拆分</td></tr>
<tr><td>霰弹式修改</td><td>加一个字段要改 8 个文件</td><td>把相关逻辑收拢到一处</td></tr>
<tr><td>注释解释"做了什么"</td><td>代码改了注释没改</td><td>用命名表达"做什么"，注释只写"为什么"</td></tr>
</table>
<p><b>特征测试（Characterization Test）</b>：老代码没测试、又要重构时，先用一批输入跑老代码，把输出记录下来当"期望值"，重构后跑同一批输入逐条对比。今天代码就是这么做的：4 组输入新旧结果完全一致，才算"行为没变"。注意老代码在异常输入时悄悄返回 <code>null</code>，新代码改成明确抛异常，这是<b>有意的行为变更</b>，要在 PR 描述里写清楚，并确认调用方都处理了。</p>
<p><b>评论怎么写，别人才愿意改</b>：</p>
<ul>
<li>标清级别：<code>[必须]</code> 会出 bug 或安全问题；<code>[建议]</code> 可读性；<code>[nit]</code> 小问题，不改也能合。</li>
<li>说原因，别只下结论："这里 double 算钱会有精度误差，比如 0.1+0.2"比"别用 double"有用得多。</li>
<li>用提问代替命令："这里列表为空会怎样？"让作者自己发现。</li>
<li>对事不对人，好的写法也要夸。</li>
<li>PR 尽量小（几百行以内），太大的 PR 没人能认真看完，可以要求拆分。</li>
</ul>
<p><b>交给工具的部分</b>：格式化（Spotless / Prettier）、静态检查（Checkstyle、SpotBugs、SonarQube / ESLint）、阿里巴巴 Java 开发规约插件，在 CI 里跑，不过就不让合并，人只看工具看不出来的东西。</p>
<p><b>面试这样答：</b>我 Review 按优先级看：先正确性和边界，再安全，比如 SQL 注入和越权，然后是可读性和坏味道，比如深层嵌套、魔法数字、吞异常、返回 null，最后看性能和测试。格式问题交给 CI 里的格式化和静态检查。评论会标必须改和建议，并说明原因。重构没测试的老代码时，我先写特征测试把现有行为固定住，重构后逐条对比，有意的行为变更写进 PR 描述。</p>`,
    code: {
      file: "CodeReview.java",
      verified: true,
      src: "import java.math.BigDecimal;\nimport java.math.RoundingMode;\nimport java.util.*;\n\npublic class CodeReview {\n    // ===== 重构前：Review 时能挑出一串坏味道 =====\n    static String calc(String type, int n, double p, boolean vip, boolean coupon) { // 布尔参数多，调用处看不懂\n        String res = null;\n        try {\n            if (type != null) {                       // 箭头型嵌套\n                if (n > 0) {\n                    double t = n * p;                 // 用 double 算钱\n                    if (vip) { t = t * 0.9; }         // 魔法数字\n                    if (coupon) { if (t > 100) { t = t - 20; } }\n                    if (type.equals(\"book\")) { t = t * 0.95; }\n                    res = String.format(\"%.2f\", t);\n                }\n            }\n        } catch (Exception e) { }                     // 吞掉异常\n        return res;                                   // 出错时悄悄返回 null\n    }\n\n    // ===== 重构后：命名清楚、卫语句、常量有名字、金额用 BigDecimal、错误直接抛出 =====\n    record Order(String category, int quantity, BigDecimal unitPrice, boolean vip, boolean hasCoupon) {}\n    static final BigDecimal VIP_RATE = new BigDecimal(\"0.9\");\n    static final BigDecimal COUPON_THRESHOLD = new BigDecimal(\"100\");\n    static final BigDecimal COUPON_AMOUNT = new BigDecimal(\"20\");\n    static final BigDecimal BOOK_RATE = new BigDecimal(\"0.95\");\n\n    static BigDecimal payable(Order o) {\n        if (o.category() == null) throw new IllegalArgumentException(\"category 不能为空\");\n        if (o.quantity() <= 0) throw new IllegalArgumentException(\"quantity 必须大于 0，实际是 \" + o.quantity());\n        BigDecimal total = o.unitPrice().multiply(BigDecimal.valueOf(o.quantity()));\n        if (o.vip()) total = total.multiply(VIP_RATE);\n        if (o.hasCoupon() && total.compareTo(COUPON_THRESHOLD) > 0) total = total.subtract(COUPON_AMOUNT);\n        if (\"book\".equals(o.category())) total = total.multiply(BOOK_RATE);\n        return total.setScale(2, RoundingMode.HALF_UP);\n    }\n\n    public static void main(String[] args) {\n        // 特征测试：重构前先把老代码的行为记录下来，重构后逐条对比，保证\"行为不变\"\n        Object[][] cases = {\n            {\"book\", 2, \"59.9\", true, true},\n            {\"book\", 1, \"30\", false, true},\n            {\"toy\", 3, \"45.5\", true, false},\n            {\"toy\", 5, \"25\", false, true},\n        };\n        int same = 0;\n        for (Object[] c : cases) {\n            String before = calc((String) c[0], (int) c[1], Double.parseDouble((String) c[2]), (boolean) c[3], (boolean) c[4]);\n            String after = payable(new Order((String) c[0], (int) c[1], new BigDecimal((String) c[2]), (boolean) c[3], (boolean) c[4])).toPlainString();\n            boolean ok = before.equals(after);\n            if (ok) same++;\n            System.out.println(Arrays.toString(c) + \" 旧=\" + before + \" 新=\" + after + (ok ? \" 一致\" : \" 不一致\"));\n        }\n        System.out.println(\"特征测试 \" + same + \"/\" + cases.length + \" 通过\");\n\n        // 异常输入：旧代码悄悄返回 null，新代码明确告诉你哪里错了\n        System.out.println(\"旧代码 n=0: \" + calc(\"book\", 0, 10, false, false));\n        try { payable(new Order(\"book\", 0, BigDecimal.TEN, false, false)); }\n        catch (IllegalArgumentException e) { System.out.println(\"新代码 n=0: \" + e.getMessage()); }\n    }\n}",
      run: "java CodeReview.java",
      output: "[book, 2, 59.9, true, true] 旧=83.43 新=83.43 一致\n[book, 1, 30, false, true] 旧=28.50 新=28.50 一致\n[toy, 3, 45.5, true, false] 旧=122.85 新=122.85 一致\n[toy, 5, 25, false, true] 旧=105.00 新=105.00 一致\n特征测试 4/4 通过\n旧代码 n=0: null\n新代码 n=0: quantity 必须大于 0，实际是 0",
    },
    quiz: [
      {"code":"try { ... } catch (Exception e) { }\nReview 时这算什么问题？","opts":["风格问题，可以不管","吞异常，出错时没有任何痕迹","性能问题"],"ans":1,"explain":"吞异常会让线上问题无法排查，必须处理、上抛，或至少带上下文记录日志。"},
      {"code":"Review 时发现缩进不统一、import 顺序乱，最好的处理方式是？","opts":["逐行评论让作者改","在 CI 里接入格式化和静态检查，让工具管","无视"],"ans":1,"explain":"风格问题交给工具自动处理，人的注意力留给正确性、安全和设计。"},
      {"code":"重构后，老代码返回 null 的异常输入，新代码改为抛 IllegalArgumentException。特征测试应该怎么处理？","opts":["说明重构失败，必须改回去","这是有意的行为变更：把这条用例的期望值改成抛异常，并写进 PR 描述、确认调用方已处理","删掉这条用例"],"ans":1,"explain":"特征测试是为了发现行为变化。无意的变化是 bug，要改回去；有意的变化要更新这条用例的期望值，并在 PR 里说明、同步调用方。"},
      {"code":"下面哪条评论写得最好？","opts":["\"这写得不对\"","\"[必须] 这里用户 ID 取自请求参数，A 可以查 B 的订单，建议改成从登录态取\"","\"建议重写\""],"ans":1,"explain":"好评论标明级别、说清问题和原因、给出方向。"},
    ],
    recall: [
      ["Code Review 的优先级？","正确性 → 安全 → 可读性与坏味道 → 性能 → 测试；格式交给工具。"],
      ["什么是特征测试？","重构没测试的老代码前，用一批输入记录老代码的输出作为期望值，重构后逐条对比，保证行为不变。"],
      ["列举 5 个常见坏味道","箭头型嵌套、魔法数字、参数过长 / 布尔参数、吞异常、返回 null、重复代码、上帝类。"],
    ],
    task: "找一段你自己 3 个月以前写的代码（前端或 Java 都行），按今天的坏味道表做一次自我 Review：至少写出 5 条评论，每条标 <code>[必须]</code> / <code>[建议]</code> / <code>[nit]</code> 并说明原因。挑其中一处，先写 3 组特征测试，再重构，确认测试仍然通过。交付：评论清单 + 重构前后的代码对比。",
    ai: "我在练习 Code Review。下面是一段代码（粘贴）。请你不要直接告诉我问题在哪，而是先让我自己写出评论；然后你逐条评价我的评论：级别标得对不对、原因说清楚没有、有没有漏掉正确性和安全问题。漏掉的问题只给提示（比如\"看看第 12 行列表为空时\"），让我自己找。",
  },

  167: {
    goal: "项目日 M24：知识库支持分享，分只读 / 可编辑 / 管理员三种权限，检索时只召回有权限的文档，权限变更立即生效",
    why: "RAG 系统最容易出的安全事故是\"检索到了别人的私有文档\"；能讲清\"为什么权限要在检索层过滤\"是 AI 应用岗的加分项",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>pgvector</td><td>PostgreSQL 的向量扩展，让数据库能存向量、按相似度排序</td></tr><tr><td>embedding</td><td>把一段文字转成一串数字（向量），意思越近向量越近</td></tr><tr><td>&lt;=&gt;</td><td>pgvector 的余弦距离运算符，值越小越相似</td></tr><tr><td>topK / 召回</td><td>召回是从库里捞出候选片段；topK 是只取最相似的前 K 条</td></tr><tr><td>@perm / #kbId</td><td>SpEL 表达式：@perm 引用名为 perm 的 Bean，#kbId 引用方法参数</td></tr><tr><td>MultipartFile</td><td>Spring 接收上传文件的类型，对应前端 FormData 里的文件</td></tr><tr><td>第 14 周 JWT 用户表</td><td>第 97 天项目日 M14（鉴权迁到 Java）建的 user 表，今天在它上面加成员表</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>。目标：知识库可以分享给其他用户，权限分三档，并且<b>检索层就带权限过滤</b>。按下面 7 步走：</p>
<ol>
<li><b>表设计（30 分钟）</b>：在第 14 周 JWT 的用户表基础上，加角色、权限和"成员"表。关键是<b>资源级 RBAC</b>：角色是"某人在某个知识库上的角色"，不是全局角色。<br>常见坑：只做全局角色，结果一个人在 A 库是编辑者，就能编辑所有库。</li>
<li><b>权限服务（30 分钟）</b>：写 <code>PermissionService.can(userId, kbId, perm)</code>，Controller 用 <code>@PreAuthorize</code> 调用它。<br>常见坑：只在前端隐藏按钮。前端隐藏只是体验，后端必须校验，直接用 curl 调接口要能被 403 挡住。</li>
<li><b>分享接口（25 分钟）</b>：<code>POST /api/kb/{id}/members</code>，需要 SHARE 权限。规则：不能授予比自己更高的权限；不能移除最后一个管理员；不能分享给不存在的用户。</li>
<li><b>检索层过滤（40 分钟）</b>：文档切片表存 <code>kb_id</code>，检索时把"当前用户可读的知识库 ID 列表"作为过滤条件，在向量检索<b>内部</b>过滤，再取 topK。<br>常见坑：先召回 topK 再过滤，结果可能被过滤空（今天代码里 bob 拿到空列表），而且无权限的内容已经进过内存、日志甚至缓存。</li>
<li><b>权限立即生效（25 分钟）</b>：权限<b>不要放进 JWT</b>，JWT 签发后改不了。每次请求查库；觉得慢就放 Redis，key 为 <code>perm:{userId}</code>，授权 / 撤销时删除这个 key。</li>
<li><b>测试（30 分钟）</b>：按下面的用例表写 JUnit，加上"撤销后立即检索"的用例。</li>
<li><b>前端（20 分钟）</b>：分享弹窗（搜索用户 + 选权限），按权限显示编辑 / 删除按钮，遇到 403 给出友好提示。</li>
</ol>
<pre>create table kb_member (
  kb_id      bigint not null,
  user_id    bigint not null,
  role       varchar(16) not null,          -- VIEWER / EDITOR / ADMIN
  granted_by bigint not null,
  created_at datetime not null default current_timestamp,
  primary key (kb_id, user_id),
  key idx_user (user_id)                    -- 按用户查"我能看哪些库"
);
-- 切片表要冗余 kb_id，检索时才能过滤
alter table kb_chunk add column kb_id bigint not null, add key idx_kb (kb_id);</pre>
<pre>// pgvector 写法：权限条件和相似度排序在同一条 SQL 里
select id, content from kb_chunk
where kb_id = any(:kbIds)
order by embedding &lt;=&gt; :queryVec
limit 5;

// Controller：方法级权限校验
@PreAuthorize("@perm.can(authentication, #kbId, 'WRITE')")
@PostMapping("/api/kb/{kbId}/docs")
public Result upload(@PathVariable Long kbId, MultipartFile file) { ... }</pre>
<table>
<tr><th>用例</th><th>期望</th></tr>
<tr><td>VIEWER 读文档 / 上传文档</td><td>200 / 403</td></tr>
<tr><td>EDITOR 上传 / 分享</td><td>200 / 403</td></tr>
<tr><td>非成员访问知识库</td><td>404：不暴露库是否存在（403 也能拦住，但等于告诉对方"库存在、你没权限"）</td></tr>
<tr><td>EDITOR 把别人设为 ADMIN</td><td>403，不能越级授权</td></tr>
<tr><td>撤销后立即提问</td><td>检索结果里没有该库的片段</td></tr>
</table>
<p>下面的代码用纯 JDK 跑了一遍"角色 → 权限""先过滤还是先检索""升级和撤销立即生效"三件事。真实项目里 <code>MEMBERS</code> 换成 <code>kb_member</code> 表，<code>preFilter</code> 换成上面那条带 <code>kb_id</code> 条件的向量检索。</p>`,
    code: {
      file: "RbacCheck.java",
      verified: true,
      src: "import java.util.*;\nimport java.util.stream.*;\n\npublic class RbacCheck {\n    // 角色 → 权限：只读 / 可编辑 / 管理员\n    enum Perm { READ, WRITE, SHARE, DELETE }\n    enum Role {\n        VIEWER(EnumSet.of(Perm.READ)),\n        EDITOR(EnumSet.of(Perm.READ, Perm.WRITE)),\n        ADMIN(EnumSet.allOf(Perm.class));\n        final Set<Perm> perms;\n        Role(Set<Perm> p) { perms = p; }\n    }\n    record Chunk(String id, String kbId, double score) {}\n\n    // 资源级授权：知识库 → (用户 → 角色)，对应表 kb_member(kb_id, user_id, role)\n    static final Map<String, Map<String, Role>> MEMBERS = new HashMap<>();\n    static void grant(String kb, String user, Role r) { MEMBERS.computeIfAbsent(kb, k -> new HashMap<>()).put(user, r); }\n    static void revoke(String kb, String user) { MEMBERS.getOrDefault(kb, new HashMap<>()).remove(user); }\n\n    // 每次都查最新授权，不在本地缓存结果，权限变更立即生效\n    static boolean can(String user, String kb, Perm p) {\n        Role r = MEMBERS.getOrDefault(kb, Map.of()).get(user);\n        return r != null && r.perms.contains(p);\n    }\n    static Set<String> readableKbs(String user) {\n        return MEMBERS.entrySet().stream().filter(e -> can(user, e.getKey(), Perm.READ))\n            .map(Map.Entry::getKey).collect(Collectors.toCollection(TreeSet::new));\n    }\n\n    // 模拟向量库：按相似度排好序的全部片段\n    static final List<Chunk> INDEX = List.of(\n        new Chunk(\"c1\", \"kb-hr\", 0.95), new Chunk(\"c2\", \"kb-hr\", 0.93), new Chunk(\"c3\", \"kb-fin\", 0.91),\n        new Chunk(\"c4\", \"kb-tech\", 0.88), new Chunk(\"c5\", \"kb-tech\", 0.80), new Chunk(\"c6\", \"kb-tech\", 0.75));\n\n    // 错误做法：先取 topK，再过滤权限，结果可能被过滤空\n    static List<String> postFilter(String user, int k) {\n        Set<String> ok = readableKbs(user);\n        return INDEX.stream().limit(k).filter(c -> ok.contains(c.kbId())).map(Chunk::id).toList();\n    }\n    // 正确做法：把权限当检索条件（对应向量库的 filter: kb_id in [...]），再取 topK\n    static List<String> preFilter(String user, int k) {\n        Set<String> ok = readableKbs(user);\n        return INDEX.stream().filter(c -> ok.contains(c.kbId())).limit(k).map(Chunk::id).toList();\n    }\n\n    public static void main(String[] args) {\n        grant(\"kb-tech\", \"alice\", Role.ADMIN);\n        grant(\"kb-hr\", \"alice\", Role.ADMIN);\n        grant(\"kb-fin\", \"alice\", Role.ADMIN);\n        grant(\"kb-tech\", \"bob\", Role.VIEWER);   // alice 把技术库只读分享给 bob\n\n        String[][] cases = {{\"bob\", \"kb-tech\", \"READ\"}, {\"bob\", \"kb-tech\", \"WRITE\"}, {\"bob\", \"kb-hr\", \"READ\"}, {\"alice\", \"kb-hr\", \"DELETE\"}};\n        for (String[] c : cases)\n            System.out.println(c[0] + \" \" + c[2] + \" \" + c[1] + \" -> \" + (can(c[0], c[1], Perm.valueOf(c[2])) ? \"允许\" : \"拒绝\"));\n\n        System.out.println(\"bob 可读: \" + readableKbs(\"bob\"));\n        System.out.println(\"先检索后过滤 top3: \" + postFilter(\"bob\", 3));\n        System.out.println(\"带权限条件检索 top3: \" + preFilter(\"bob\", 3));\n\n        grant(\"kb-tech\", \"bob\", Role.EDITOR);   // 升级为可编辑\n        System.out.println(\"升级后 bob WRITE kb-tech -> \" + (can(\"bob\", \"kb-tech\", Perm.WRITE) ? \"允许\" : \"拒绝\"));\n        revoke(\"kb-tech\", \"bob\");               // 取消分享\n        System.out.println(\"撤销后 bob 检索 top3: \" + preFilter(\"bob\", 3));\n    }\n}",
      run: "java RbacCheck.java",
      output: "bob READ kb-tech -> 允许\nbob WRITE kb-tech -> 拒绝\nbob READ kb-hr -> 拒绝\nalice DELETE kb-hr -> 允许\nbob 可读: [kb-tech]\n先检索后过滤 top3: []\n带权限条件检索 top3: [c4, c5, c6]\n升级后 bob WRITE kb-tech -> 允许\n撤销后 bob 检索 top3: []",
    },
    quiz: [
      {"code":"向量检索 top5 后再按权限过滤，主要问题是？","opts":["速度慢","结果可能被过滤成空，且无权限内容已经被读出来","没有问题"],"ans":1,"explain":"topK 被别人的文档占满时，过滤后就没结果了；而且无权限数据已经进入内存和日志。权限要作为检索条件。"},
      {"code":"把用户在各知识库的角色写进 JWT，有什么问题？","opts":["JWT 太大","撤销权限后，旧 Token 过期前权限依然有效","没问题"],"ans":1,"explain":"JWT 签发后无法修改，权限变更不能立即生效。JWT 只放用户身份，权限每次查库或查可失效的缓存。"},
      {"code":"非成员访问私有知识库 /api/kb/123，从\"不暴露资源是否存在\"的角度，应该返回哪个？","opts":["403，明确告诉对方没权限","404 可以避免暴露\"这个库存在\"","200 空数据"],"ans":1,"explain":"对私有资源，返回 404 能防止攻击者枚举资源是否存在，GitHub 私有仓库就是这样。403 也能拦住访问，但会让对方知道\"这个库存在\"。"},
    ],
    recall: [
      ["RAG 系统的权限难点在哪？","在检索层：向量检索时要带上可读知识库的过滤条件，不能召回后再过滤。"],
      ["怎么保证权限变更立即生效？","权限不放 JWT，每次查库；用 Redis 缓存时，授权 / 撤销时主动删除缓存 key。"],
      ["资源级 RBAC 和全局 RBAC 的区别？","全局 RBAC 的角色对所有资源生效；资源级 RBAC 记录\"某用户在某资源上的角色\"，适合分享协作场景。"],
    ],
    task: "完成 M24：① 建 <code>kb_member</code> 表，实现 <code>PermissionService</code> 和分享 / 撤销接口；② 向量检索 SQL 加 <code>kb_id</code> 过滤，可读库列表从权限服务取；③ 权限用 Redis 缓存，授权和撤销时删 key；④ 按今天的用例表写 JUnit / MockMvc 测试，包括\"撤销后立即检索不到\"；⑤ 前端做分享弹窗，按权限显示按钮。到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我给知识库做了分享和 RBAC 权限，检索层带权限过滤。下面是我的表设计、PermissionService 和检索 SQL（粘贴）。请按大厂安全评审的标准提问：越级授权、最后一个管理员、缓存失效、检索过滤位置、错误码选择。每次只问一个问题，只指出问题和原因，不要直接给改好的代码。",
  },

  168: {
    goal: "闭卷复盘第 24 周：能讲清常用设计模式在 Spring 里的应用、SOLID 和 Code Review 方法，并在模拟面试里讲出来",
    why: "\"Spring 用了哪些设计模式\"\"你怎么做 Code Review\"是高级岗必问题，复盘日用自测和模拟面试检验能不能讲清楚",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>"复习"页 / "面试"页</td><td>本学习网站顶部导航里的页面：复习页按间隔推送回忆卡，面试页做模拟面试</td></tr><tr><td>RestTemplate</td><td>Spring 老牌的同步 HTTP 客户端，类似 axios，新项目用 RestClient</td></tr><tr><td>费曼学习法</td><td>用大白话把知识讲给外行听，讲不出来的地方就是没懂</td></tr><tr><td>间隔重复</td><td>按 1、3、7、15 天的间隔复习，在快忘时再记一次，记得最牢</td></tr></table>
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷写出"Spring 里用到的设计模式"，每个模式写一个具体的类或注解，至少写 8 个。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 162～167 天，找出白纸上漏掉的和测验错的。</li>
<li><b>30 分钟</b>：到"面试"页选 <b>Java 后端八股</b> 做一轮模拟面试，重点准备"手写单例""@Transactional 失效""Spring 用了哪些设计模式"三题；时间够再选一轮<b>项目深挖</b>，讲 M24 的权限设计。</li>
<li><b>5 分钟</b>：把错题记进错题本，写周复盘。</li>
</ol>
<p><b>本周知识地图</b>：</p>
<table>
<tr><th>天</th><th>主题</th><th>一句话</th><th>面试关键词</th></tr>
<tr><td>162</td><td>创建型</td><td>解决对象怎么造</td><td>DCL + volatile、静态内部类、注入 Map 做工厂、Builder</td></tr>
<tr><td>163</td><td>结构型</td><td>解决对象怎么组合</td><td>适配器、装饰器 vs 代理、JDK 代理 vs CGLIB、事务失效</td></tr>
<tr><td>164</td><td>行为型</td><td>解决对象怎么协作</td><td>策略、事件同步陷阱、JdbcTemplate、FilterChain</td></tr>
<tr><td>165</td><td>SOLID</td><td>好改、好测的五条原则</td><td>DIP / IoC / DI、LSP 反例、构造器注入</td></tr>
<tr><td>166</td><td>Code Review</td><td>先正确安全，后可读</td><td>坏味道、特征测试、评论分级</td></tr>
<tr><td>167</td><td>项目 M24</td><td>知识库分享与权限</td><td>资源级 RBAC、检索层过滤、权限立即生效</td></tr>
</table>
<p><b>串起来讲（"Spring 用了哪些设计模式"标准答法）</b>：BeanFactory 是工厂，Bean 默认单例；AOP 和事务是代理；DispatcherServlet 通过 HandlerAdapter 适配不同处理器；JdbcTemplate、RestTemplate 是模板方法；ApplicationEvent 是观察者；Filter 链和拦截器是责任链；各种 Builder 是建造者。能每个都举出具体类名，再补一句"我项目里用策略 + 注入 Map 去掉了 if-else"，这题就答满了。</p>`,
    quiz: [
      {"code":"DCL 单例中 volatile 的作用是？","opts":["保证原子性","禁止指令重排，避免拿到半初始化对象","让 synchronized 更快"],"ans":1,"explain":"new 对象的初始化和赋值引用可能重排序，volatile 禁止这种重排序并保证可见性。"},
      {"code":"同一个类里 public 方法 a() 调用带 @Transactional 的 b()，外部调用 a()，b 有事务吗？","opts":["有","没有"],"ans":1,"explain":"自调用走的是 this，不经过代理对象。"},
      {"code":"Spring 的 @EventListener 默认是同步还是异步？","opts":["同步，在发布者线程执行","异步，在线程池执行"],"ans":0,"explain":"默认同步，异常和耗时会影响发布者；需要 @Async 或 @TransactionalEventListener 配合。"},
      {"code":"子类重写方法时抛出 UnsupportedOperationException，违反了 SOLID 中哪一条？","opts":["S","L","D"],"ans":1,"explain":"里氏替换：子类必须能替换父类而不破坏程序。"},
      {"code":"重构没有测试的老代码，正确的顺序是？","opts":["先改结构再补测试","先写特征测试固定行为，再小步重构","直接重写"],"ans":1,"explain":"特征测试兜底，小步修改，每步跑测试。"},
      {"code":"RAG 检索时权限过滤应该放在哪里？","opts":["召回 topK 之后","作为向量检索的过滤条件","前端展示时"],"ans":1,"explain":"召回后再过滤会导致结果为空，且无权限数据已被读出。"},
    ],
    recall: [
      ["Spring 用了哪些设计模式？各举一例","工厂 BeanFactory、单例 Bean、代理 AOP/事务、适配器 HandlerAdapter、模板 JdbcTemplate、观察者 ApplicationEvent、责任链 FilterChain、建造者 RestClient.builder。"],
      ["本周最容易错的 3 个点？","DCL 的 volatile、@Transactional 自调用失效、Spring 事件默认同步。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week24-review.md</code> 写周复盘：① 列出 Spring 里至少 8 个设计模式的应用（模式 + 具体类）；② 周测错题和原因；③ 从你的 AI 知识库项目里挑一处用了设计模式的代码，写清\"用之前什么样、为什么用、用之后好在哪\"；④ 模拟面试答得最差的一题，写出改进后的 30 秒回答；⑤ 下周目标（DevOps）。push 到 GitHub。",
    ai: "你是阿里巴巴 Java 后端高级岗的面试官，我有 7 年前端经验，正在转全栈。请围绕设计模式和代码质量对我进行 20 分钟模拟面试：先让我口述手写线程安全单例，再追问\"Spring 用了哪些设计模式\"、@Transactional 失效场景、JDK 代理和 CGLIB 的区别、SOLID 在我项目里的体现、我怎么做 Code Review。每次只问一个问题，根据回答深挖，结束后按\"原理深度、项目结合、表达清晰度\"三项打分，并指出最需要补的点。",
  },

  169: {
    goal: "能写出多阶段构建、层顺序合理、非 root 运行的 Java / Node 镜像，并讲清 Docker 层缓存为什么能让重建从 3 分钟变成 30 秒",
    why: "Docker 是后端交付的基本功；\"镜像怎么瘦身\"\"构建为什么慢\"\"容器里 JVM 内存怎么设\"都是面试和线上常见问题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>SIGTERM / SIGKILL</td><td>SIGTERM 是"请退出"信号，进程可收尾；SIGKILL 即 kill -9，强杀不给收尾</td></tr><tr><td>优雅停机</td><td>收到 SIGTERM 后不接新请求，处理完手头请求再退出</td></tr><tr><td>musl / glibc</td><td>两种 C 标准库；alpine 用 musl，部分 JDK 或原生库只兼容 glibc</td></tr><tr><td>distroless</td><td>只含运行时、没有 shell 和包管理器的极简镜像，更小更安全</td></tr><tr><td>BuildKit</td><td>Docker 新构建引擎，支持并行构建和缓存挂载</td></tr><tr><td>corepack</td><td>Node 自带的包管理器版本管理工具，一键启用指定版本 pnpm</td></tr><tr><td>dependency:go-offline / mvn -o</td><td>先把依赖全下载缓存成一层；-o 是离线模式构建</td></tr><tr><td>堆外内存</td><td>JVM 堆之外的内存（元空间、线程栈、直接内存），也算进容器限额</td></tr></table>
<p>结论先行：镜像是<b>一层层只读文件系统叠起来</b>的，每条 RUN / COPY 生成一层；容器 = 镜像 + 一层可写层。写好 Dockerfile 就三件事：<b>层顺序</b>（缓存命中）、<b>多阶段</b>（体积）、<b>运行安全</b>（非 root、信号、内存）。</p>
<p><b>层缓存规则</b>：某条指令的缓存键 = 上一层 + 指令文本 + COPY 进来的文件内容。<b>一层失效，后面全部重来</b>。所以变化少的（依赖清单）放前面，变化多的（源码）放后面。今天的代码模拟了这条规则：先 <code>COPY . .</code> 的写法改一行代码要重下依赖（181 秒），先 <code>COPY pom.xml</code> 的写法只重新编译（31 秒）。和前端先 <code>COPY package.json pnpm-lock.yaml</code> 再 <code>pnpm install</code> 是一个道理。</p>
<pre># ---------- Java：多阶段构建 ----------
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline          # 依赖层：pom 不变就命中缓存
COPY src ./src
RUN mvn -q package -DskipTests -o

FROM eclipse-temurin:21-jre               # 运行阶段只要 JRE，不要 Maven 和 JDK
WORKDIR /app
RUN useradd -r -u 1001 app
COPY --from=build /app/target/app.jar app.jar
USER app                                  # 不用 root 运行
EXPOSE 8080
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"
ENTRYPOINT ["java", "-jar", "app.jar"]    # exec 形式，java 是 1 号进程，能收到 SIGTERM</pre>
<pre># ---------- Node（Next.js standalone） ----------
FROM node:24-alpine AS deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
FROM deps AS build
COPY . .
RUN pnpm build                            # next.config 里 output: 'standalone'
FROM node:24-alpine
WORKDIR /app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
USER node
CMD ["node", "server.js"]</pre>
<table>
<tr><th>最佳实践</th><th>为什么</th></tr>
<tr><td>多阶段构建</td><td>编译工具留在 build 阶段，最终镜像只带运行需要的东西，体积常常减半以上</td></tr>
<tr><td><code>.dockerignore</code></td><td>排除 <code>target/ node_modules/ .git .env</code>，构建上下文小、缓存稳，也不会把密钥打进镜像</td></tr>
<tr><td>固定版本 tag</td><td>不用 <code>latest</code>，否则今天和明天构建出来的不一样</td></tr>
<tr><td>非 root 用户</td><td>容器被攻破时，攻击者权限更小</td></tr>
<tr><td>ENTRYPOINT 用 exec 形式</td><td>shell 形式会让 sh 当 1 号进程，<code>docker stop</code> 的 SIGTERM 传不到 Java，优雅停机失效，10 秒后被 SIGKILL 强杀（等于 kill -9，进程来不及收尾）</td></tr>
<tr><td>JVM 按比例设内存</td><td>JDK 10+ 能识别容器内存限制，用 <code>MaxRAMPercentage</code> 比写死 <code>-Xmx</code> 更灵活，给堆外内存留余量</td></tr>
<tr><td>密钥不进镜像</td><td>ARG / ENV 会留在 <code>docker history</code> 里；构建期密钥用 BuildKit 的 <code>--mount=type=secret</code>，运行期密钥用环境变量注入</td></tr>
</table>
<p><b>基础镜像怎么选</b>：<code>eclipse-temurin:21-jre</code> 稳妥；<code>alpine</code> 小，但用的是 musl 而不是 glibc，个别原生库会出问题；distroless 没有 shell，最安全但不方便排查。先用 JRE 镜像，有需要再优化。</p>
<p><b>面试这样答：</b>我写 Dockerfile 主要做三件事：一是层顺序，先复制 pom 或 package.json 装依赖，再复制源码，改代码时依赖层命中缓存，重建从几分钟降到几十秒；二是多阶段构建，Maven 和 JDK 只在构建阶段，运行阶段用 JRE 镜像，体积明显变小；三是运行安全，非 root 用户、ENTRYPOINT 用 exec 形式让 Java 收到 SIGTERM 做优雅停机、用 MaxRAMPercentage 让 JVM 按容器内存设置堆。密钥不写进镜像，配 .dockerignore。</p>`,
    code: {
      file: "LayerCache.java",
      verified: true,
      src: "import java.util.*;\n\npublic class LayerCache {\n    // 一条 Dockerfile 指令：指令文本 + 它会复制进来的文件 + 执行耗时（秒，示意值）\n    record Step(String cmd, List<String> copies, int seconds) {}\n\n    // Docker 层缓存规则：缓存键 = 上一层的键 + 本条指令 + 复制进来的文件内容；有一层失效，后面全部失效\n    static int build(String title, List<Step> steps, Map<String, String> files, Set<String> cache) {\n        String key = \"\";\n        int total = 0;\n        boolean broken = false;\n        System.out.println(title);\n        for (Step s : steps) {\n            StringBuilder k = new StringBuilder(key).append('|').append(s.cmd());\n            for (String f : s.copies())\n                for (var e : new TreeMap<>(files).entrySet())\n                    if (f.equals(\".\") || e.getKey().startsWith(f)) k.append(e.getKey()).append('=').append(e.getValue());\n            key = k.toString();\n            boolean hit = !broken && cache.contains(key);\n            if (!hit) { broken = true; cache.add(key); total += s.seconds(); }\n            System.out.printf(\"  %-36s %s%n\", s.cmd(), hit ? \"CACHED\" : \"RUN \" + s.seconds() + \"s\");\n        }\n        System.out.println(\"  耗时 \" + total + \"s\");\n        return total;\n    }\n\n    public static void main(String[] args) {\n        // 反面：先 COPY 全部代码，改一行业务代码依赖也要重新下载\n        List<Step> bad = List.of(\n            new Step(\"FROM maven:3.9-eclipse-temurin-21\", List.of(), 0),\n            new Step(\"COPY . .\", List.of(\".\"), 1),\n            new Step(\"RUN mvn package\", List.of(), 180));\n        // 正面：先 COPY pom.xml 下载依赖（很少变），再 COPY 源码编译（经常变）\n        List<Step> good = List.of(\n            new Step(\"FROM maven:3.9-eclipse-temurin-21\", List.of(), 0),\n            new Step(\"COPY pom.xml .\", List.of(\"pom.xml\"), 1),\n            new Step(\"RUN mvn dependency:go-offline\", List.of(), 150),\n            new Step(\"COPY src ./src\", List.of(\"src/\"), 1),\n            new Step(\"RUN mvn package -o\", List.of(), 30));\n\n        Map<String, String> files = new HashMap<>(Map.of(\"pom.xml\", \"v1\", \"src/Main.java\", \"v1\"));\n        Set<String> badCache = new HashSet<>(), goodCache = new HashSet<>();\n        build(\"[反面] 第一次构建\", bad, files, badCache);\n        build(\"[正面] 第一次构建\", good, files, goodCache);\n\n        files.put(\"src/Main.java\", \"v2\"); // 只改了一行业务代码\n        int b = build(\"[反面] 改代码后重建\", bad, files, badCache);\n        int g = build(\"[正面] 改代码后重建\", good, files, goodCache);\n        System.out.println(\"改代码后重建：反面 \" + b + \"s，正面 \" + g + \"s\");\n\n        files.put(\"pom.xml\", \"v2\");       // 加了一个依赖\n        build(\"[正面] 改 pom.xml 后重建\", good, files, goodCache);\n    }\n}",
      run: "java LayerCache.java",
      output: "[反面] 第一次构建\n  FROM maven:3.9-eclipse-temurin-21    RUN 0s\n  COPY . .                             RUN 1s\n  RUN mvn package                      RUN 180s\n  耗时 181s\n[正面] 第一次构建\n  FROM maven:3.9-eclipse-temurin-21    RUN 0s\n  COPY pom.xml .                       RUN 1s\n  RUN mvn dependency:go-offline        RUN 150s\n  COPY src ./src                       RUN 1s\n  RUN mvn package -o                   RUN 30s\n  耗时 182s\n[反面] 改代码后重建\n  FROM maven:3.9-eclipse-temurin-21    CACHED\n  COPY . .                             RUN 1s\n  RUN mvn package                      RUN 180s\n  耗时 181s\n[正面] 改代码后重建\n  FROM maven:3.9-eclipse-temurin-21    CACHED\n  COPY pom.xml .                       CACHED\n  RUN mvn dependency:go-offline        CACHED\n  COPY src ./src                       RUN 1s\n  RUN mvn package -o                   RUN 30s\n  耗时 31s\n改代码后重建：反面 181s，正面 31s\n[正面] 改 pom.xml 后重建\n  FROM maven:3.9-eclipse-temurin-21    CACHED\n  COPY pom.xml .                       RUN 1s\n  RUN mvn dependency:go-offline        RUN 150s\n  COPY src ./src                       RUN 1s\n  RUN mvn package -o                   RUN 30s\n  耗时 182s",
    },
    quiz: [
      {"code":"FROM node:24-alpine\nCOPY . .\nRUN pnpm install\nRUN pnpm build\n只改了一个 .tsx 文件，重建时哪些步骤会重新执行？","opts":["只有 pnpm build","COPY . . 之后全部重新执行，包括 pnpm install","全部命中缓存"],"ans":1,"explain":"COPY 的文件内容变了，这层失效，后面所有层都失效。应先 COPY package.json 和 lockfile 再 install。"},
      {"code":"ENTRYPOINT java -jar app.jar（shell 形式），docker stop 时会怎样？","opts":["Java 正常收到 SIGTERM 优雅退出","sh 是 1 号进程，信号传不到 Java，超时后被 SIGKILL 强杀","容器无法停止"],"ans":1,"explain":"用 exec 形式 [\"java\",\"-jar\",\"app.jar\"]，Java 直接作为 1 号进程接收信号。"},
      {"code":"在 Dockerfile 里写 ENV DB_PASSWORD=xxx，有什么问题？","opts":["没问题","密码会留在镜像层和 docker history 里，拿到镜像的人都能看到","容器启动不了"],"ans":1,"explain":"运行期密钥用 docker run -e、compose 的 env_file 或 K8s Secret 注入，构建期密钥用 BuildKit secret。"},
      {"code":"多阶段构建最主要的好处是？","opts":["构建更快","最终镜像只带运行需要的东西，编译工具不进生产镜像","可以不写 FROM"],"ans":1,"explain":"编译环境留在前面的阶段，最终阶段只 COPY --from 产物，体积小、攻击面小。"},
    ],
    recall: [
      ["Docker 层缓存的规则？","缓存键由上一层、指令文本和复制的文件内容决定，一层失效后面全部失效；变化少的放前面。"],
      ["Java 镜像怎么瘦身？","多阶段构建，运行阶段用 JRE 镜像只复制 jar，配 .dockerignore。"],
      ["为什么 ENTRYPOINT 要用 exec 形式？","让 Java 成为 1 号进程，能收到 docker stop 的 SIGTERM，执行优雅停机。"],
    ],
    task: "给你的 Spring Boot 项目写 <code>Dockerfile</code> 和 <code>.dockerignore</code>：多阶段构建、非 root、exec 形式 ENTRYPOINT。分别用\"单阶段 + COPY . .\"和\"多阶段 + 先 COPY pom\"构建一次，记录两种写法的镜像体积（<code>docker images</code>）和\"改一行代码后重建\"的耗时，填进一张对比表。没装 Docker 的话，先把今天的 <code>LayerCache.java</code> 改成前端版本（package.json / src），跑出对比结果。",
    ai: "我写了一个 Spring Boot 项目的 Dockerfile（粘贴）。请按大厂上线评审的标准提问：层缓存是否合理、镜像体积、是否 root 运行、信号处理和优雅停机、JVM 内存设置、密钥是否泄露。每次只问一个问题，只指出问题和原因，不要直接给改好的 Dockerfile。",
  },

  170: {
    goal: "能写出 push 自动测试、main 分支自动构建镜像的 GitHub Actions 工作流，讲清 matrix、needs、缓存和 secrets 的规则",
    why: "CI/CD 是团队协作的底座，简历上写\"搭建了 CI\"面试官一定追问细节；前端同学通常只用过别人配好的流水线，今天自己写一遍",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>fork</td><td>把别人的仓库复制一份到自己账号下，再向原仓库提 PR</td></tr><tr><td>pull_request_target</td><td>以目标仓库身份运行的 PR 触发器，能拿到密钥，跑 fork 代码很危险</td></tr><tr><td>GITHUB_TOKEN</td><td>Actions 每次运行自动发放的临时令牌，权限由 permissions 控制</td></tr><tr><td>ghcr.io</td><td>GitHub 自带的镜像仓库地址，类似 npm registry 之于包</td></tr><tr><td>concurrency</td><td>同一分支新提交到来时取消还在跑的旧流水线</td></tr><tr><td>hashFiles</td><td>对文件内容算哈希，用作缓存 key，依赖文件变了缓存才失效</td></tr><tr><td>commit SHA</td><td>每次提交的唯一 ID（40 位哈希），git log 里看到的那串</td></tr><tr><td>分支保护</td><td>仓库 Settings → Branches 里配置的合并规则</td></tr></table>
<p>结论先行：GitHub Actions 就是"<b>某个事件发生时，在一台临时机器上按顺序跑命令</b>"。核心概念五个：</p>
<table>
<tr><th>概念</th><th>人话</th><th>要点</th></tr>
<tr><td>workflow</td><td>一个 yml 文件</td><td>放在 <code>.github/workflows/</code>，<code>on</code> 写触发条件</td></tr>
<tr><td>job</td><td>一台机器上的一组步骤</td><td>job 之间默认<b>并行</b>，用 <code>needs</code> 串起来</td></tr>
<tr><td>step</td><td>一条命令或一个 action</td><td>同一 job 的 step 共享文件系统</td></tr>
<tr><td>matrix</td><td>一个 job 按参数复制多份</td><td>比如同时测 Java 17 和 21</td></tr>
<tr><td>secrets</td><td>加密的密钥</td><td>日志里自动打码；fork 仓库的 PR 拿不到</td></tr>
</table>
<pre>name: ci
on:
  push: { branches: [main] }
  pull_request:
concurrency:                                  # 同一分支新提交来了，取消旧的运行
  group: ci-&#36;{{ github.ref }}
  cancel-in-progress: true
permissions: { contents: read }               # 默认最小权限
jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix: { java: [17, 21] }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: &#36;{{ matrix.java }}, cache: maven }
      - run: mvn -B verify
  image:
    needs: test                               # test 全部成功才执行
    if: github.ref == 'refs/heads/main'       # 只有 main 才构建推送
    runs-on: ubuntu-latest
    permissions: { contents: read, packages: write }
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with: { registry: ghcr.io, username: &#36;{{ github.actor }}, password: &#36;{{ secrets.GITHUB_TOKEN }} }
      - uses: docker/build-push-action@v6
        with: { push: true, tags: ghcr.io/&#36;{{ github.repository }}:&#36;{{ github.sha }} }</pre>
<p><b>几个容易被追问的规则</b>：</p>
<ul>
<li><b>needs 和失败传递</b>：上游失败，下游默认 skipped。matrix 里任意一个失败，整个 job 算失败；默认 <code>fail-fast: true</code> 会取消还在跑的其他组合。</li>
<li><b>缓存</b>：key 一般由依赖文件的哈希组成（<code>hashFiles('**/pom.xml')</code>），依赖不变就命中。作用域有限制：分支能读<b>默认分支</b>的缓存，main 读不到 feature 分支的缓存。今天代码先跑 main 再跑 feature 就是为了体现这一点。</li>
<li><b>secrets 安全</b>：别 <code>echo</code> 密钥；来自 fork 的 PR 默认拿不到 secrets，防止别人提 PR 偷密钥；<code>pull_request_target</code> 能拿到 secrets，用它时绝不能 checkout 并执行 PR 里的代码。</li>
<li><b>供应链</b>：第三方 action 固定版本，安全要求高时固定到 commit SHA；<code>permissions</code> 按需开。</li>
<li><b>镜像 tag 用 commit SHA</b>：能精确知道线上跑的是哪次提交，回滚就是换回上一个 tag。</li>
</ul>
<table>
<tr><th>CI 持续集成</th><th>CD 持续交付</th><th>CD 持续部署</th></tr>
<tr><td>每次提交自动构建 + 测试</td><td>自动产出可发布的产物，上线要人点</td><td>测试通过自动上线，没有人工环节</td></tr>
</table>
<p>配合 GitHub 的<b>分支保护</b>：main 设为"必须 PR + CI 通过 + 至少 1 人 Review 才能合并"，CI 才真正有约束力。</p>
<p><b>面试这样答：</b>我们用 GitHub Actions 做 CI：PR 和 push 触发，test job 用 matrix 同时测 Java 17 和 21，setup-java 按 pom 哈希缓存依赖；image job 通过 needs 依赖测试，只在 main 上构建镜像推到镜像仓库，tag 用 commit SHA 方便回滚。安全上 permissions 最小化、密钥放 secrets、fork 的 PR 拿不到密钥，第三方 action 固定版本。main 开了分支保护，CI 不过不能合并。</p>`,
    code: {
      file: "ci.mjs",
      verified: true,
      src: "// 用 Node 模拟 GitHub Actions 的三个核心机制：matrix 展开、needs 依赖、缓存 key\nimport { createHash } from 'node:crypto'\n\nconst workflow = {\n  lint: { steps: ['checkout', 'pnpm lint'] },\n  test: { matrix: { java: [17, 21] }, cache: true, steps: ['checkout', 'setup-java', 'mvn test'] },\n  build: { needs: ['lint', 'test'], steps: ['docker build', 'docker push'] },\n  deploy: { needs: ['build'], if: ctx => ctx.ref === 'refs/heads/main', steps: ['ssh deploy'] },\n}\n\n// matrix 展开：一个 job 按参数组合复制成多个并行 job\nfunction expand(wf) {\n  const jobs = []\n  for (const [name, job] of Object.entries(wf)) {\n    if (!job.matrix) { jobs.push({ id: name, group: name, ...job }); continue }\n    const [key, values] = Object.entries(job.matrix)[0]\n    for (const v of values) jobs.push({ id: `${name}(${key}=${v})`, group: name, ...job })\n  }\n  return jobs\n}\n\n// 缓存 key：依赖文件内容的哈希。pom.xml 不变，key 就不变，直接复用上次下载的依赖\nconst cacheKey = pom => 'maven-' + createHash('sha256').update(pom).digest('hex').slice(0, 8)\n\nfunction run(title, ctx, cache) {\n  console.log(`== ${title} ==`)\n  const jobs = expand(workflow)\n  const result = {} // job id -> success / failure / skipped\n  const groupOk = g => jobs.filter(j => j.group === g).every(j => result[j.id] === 'success')\n  while (Object.keys(result).length < jobs.length) {\n    // 所有 needs 都已结束的 job 组成一轮，同一轮并行执行\n    const ready = jobs.filter(j => !(j.id in result) &&\n      (j.needs ?? []).every(n => jobs.filter(x => x.group === n).every(x => x.id in result)))\n    console.log('  并行: ' + ready.map(j => j.id).join(', '))\n    const key = cacheKey(ctx.pom)\n    const hit = cache.has(key) // 同一轮并行的 job 看到的是同一份缓存状态\n    for (const j of ready) {\n      let note = ''\n      if (!(j.needs ?? []).every(groupOk)) result[j.id] = 'skipped'\n      else if (j.if && !j.if(ctx)) { result[j.id] = 'skipped'; note = '（if 不满足）' }\n      else {\n        result[j.id] = ctx.fail === j.id ? 'failure' : 'success'\n        if (j.cache) note = hit ? `（缓存 ${key} 命中）` : `（缓存 ${key} 未命中）`\n      }\n      if (result[j.id] === 'skipped' && !note) note = '（上游失败）'\n      console.log(`    ${j.id}: ${result[j.id]}${note}`)\n    }\n    if (ready.some(j => j.cache && result[j.id] === 'success')) cache.add(key) // job 成功结束后保存缓存\n  }\n}\n\nconst cache = new Set()\nrun('main 分支 push', { ref: 'refs/heads/main', pom: 'deps-v1' }, cache)\nrun('feature 分支 push（可以读 main 的缓存）', { ref: 'refs/heads/feat-a', pom: 'deps-v1' }, cache)\nrun('改了依赖，且 java=17 测试失败', { ref: 'refs/heads/main', pom: 'deps-v2', fail: 'test(java=17)' }, cache)",
      run: "node ci.mjs",
      output: "== main 分支 push ==\n  并行: lint, test(java=17), test(java=21)\n    lint: success\n    test(java=17): success（缓存 maven-48ce14ba 未命中）\n    test(java=21): success（缓存 maven-48ce14ba 未命中）\n  并行: build\n    build: success\n  并行: deploy\n    deploy: success\n== feature 分支 push（可以读 main 的缓存） ==\n  并行: lint, test(java=17), test(java=21)\n    lint: success\n    test(java=17): success（缓存 maven-48ce14ba 命中）\n    test(java=21): success（缓存 maven-48ce14ba 命中）\n  并行: build\n    build: success\n  并行: deploy\n    deploy: skipped（if 不满足）\n== 改了依赖，且 java=17 测试失败 ==\n  并行: lint, test(java=17), test(java=21)\n    lint: success\n    test(java=17): failure（缓存 maven-3e11e113 未命中）\n    test(java=21): success（缓存 maven-3e11e113 未命中）\n  并行: build\n    build: skipped（上游失败）\n  并行: deploy\n    deploy: skipped（上游失败）",
    },
    quiz: [
      {"code":"jobs:\n  lint: ...\n  test: ...\n  build: { needs: [lint, test] }\nlint 和 test 的执行关系是？","opts":["先 lint 后 test","并行执行","随机"],"ans":1,"explain":"job 默认并行，只有写了 needs 的才会等待。build 等两者都成功才执行。"},
      {"code":"matrix: { java: [17, 21] }，java=17 失败了，build（needs: test）会怎样？","opts":["照常执行","skipped","只用 21 的结果执行"],"ans":1,"explain":"matrix 任意组合失败，整个 test 算失败，下游默认跳过。"},
      {"code":"别人从 fork 仓库给你提 PR，触发 pull_request 工作流，能读到你的 secrets 吗？","opts":["能","默认不能"],"ans":1,"explain":"防止攻击者在 PR 里改工作流把密钥打印出来。"},
      {"code":"feature 分支跑 CI 存了缓存，之后 main 分支跑 CI，能命中这个缓存吗？","opts":["能","不能，main 读不到 feature 分支的缓存"],"ans":1,"explain":"分支可以读自己和默认分支的缓存，反过来不行。"},
    ],
    recall: [
      ["GitHub Actions 里 job 之间怎么排顺序？","默认并行，用 needs 声明依赖；上游失败下游默认跳过。"],
      ["CI 缓存 key 怎么设计？","用依赖文件的哈希，比如 hashFiles(pom.xml)，依赖不变就命中；注意分支只能读默认分支的缓存。"],
      ["CI 里的密钥怎么保证安全？","放 secrets 自动打码，permissions 最小化，fork PR 拿不到密钥，第三方 action 固定版本。"],
    ],
    task: "在你的项目仓库加 <code>.github/workflows/ci.yml</code>：PR 和 push 触发，Java 项目跑 <code>mvn -B verify</code>（matrix 17 / 21），Next.js 项目跑 <code>pnpm lint</code> 和 <code>pnpm build</code>，开启依赖缓存。故意提交一个失败的测试，确认 CI 变红、下游 job 被跳过；再修好。最后给 main 开分支保护，要求 CI 通过才能合并。",
    ai: "我写了一个 GitHub Actions 工作流（粘贴）。请你像 DevOps 工程师一样提问：触发条件合不合理、job 依赖和并行是否最优、缓存 key 会不会经常失效、secrets 和 permissions 有没有风险、失败时能不能快速定位。每次只问一个问题，只给提示，不要直接改写我的 yml。",
  },

  171: {
    goal: "能写出前端静态资源 + 后端反向代理 + HTTPS 的 Nginx 配置，讲清 location 匹配优先级和 proxy_pass 末尾斜杠的区别",
    why: "前后端分离项目上线都要过 Nginx；\"location 匹配顺序\"\"SPA 刷新 404\"\"SSE 流式输出被缓冲\"是面试和上线时最常踩的坑",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>master / worker 进程</td><td>Nginx 的 master 管配置和重启，worker 真正处理请求</td></tr><tr><td>epoll</td><td>Linux 的事件通知机制，一个线程同时盯上万个连接，类似事件循环</td></tr><tr><td>HTTPS 终止</td><td>Nginx 负责解密 HTTPS，转给后端时用普通 HTTP</td></tr><tr><td>证书链</td><td>网站证书 → 中间证书 → 根证书，缺中间证书部分客户端会报错</td></tr><tr><td>certbot</td><td>自动申请和续期 Let&#39;s Encrypt 免费证书的工具</td></tr><tr><td>X-Accel-Buffering</td><td>后端返回 no 时，Nginx 对这次响应关闭缓冲，SSE 才能逐字推送</td></tr><tr><td>server.forward-headers-strategy</td><td>Spring Boot 配置，让应用信任 X-Forwarded-* 头拿真实 IP 和协议</td></tr><tr><td>proxy_set_header Connection ""</td><td>清空 Connection 头，配合 keepalive 复用到后端的长连接</td></tr></table>
<p>结论先行：Nginx 在你的项目里干四件事：<b>托管前端静态文件</b>、<b>把 /api 转发给后端</b>（反向代理）、<b>HTTPS 终止</b>、<b>负载均衡</b>。它用 master + 多个 worker 进程、epoll 事件驱动，一个 worker 能同时扛上万个连接。</p>
<p><b>location 匹配优先级</b>（今天代码实现的就是这套规则）：</p>
<table>
<tr><th>顺序</th><th>写法</th><th>规则</th></tr>
<tr><td>1</td><td><code>location = /login</code></td><td>精确匹配，命中立即结束</td></tr>
<tr><td>2</td><td><code>location ^~ /static/</code></td><td>先找<b>最长前缀</b>；最长的那个带 ^~ 就立即结束，不看正则</td></tr>
<tr><td>3</td><td><code>location ~ / ~*</code></td><td>按<b>配置文件顺序</b>检查正则（~* 不区分大小写），第一个命中的胜出</td></tr>
<tr><td>4</td><td><code>location /api/</code></td><td>正则都没命中，才用第 2 步记住的最长普通前缀</td></tr>
</table>
<p>最反直觉的一条：<code>/api/report.js</code> 明明以 <code>/api/</code> 开头，却被 <code>~* \\.(js|css)$</code> 抢走，当成静态文件处理，后端收不到请求。想让前缀优先，就给前缀加 <code>^~</code>。</p>
<p><b>proxy_pass 末尾斜杠</b>（第二个高频坑）：</p>
<table>
<tr><th>配置</th><th>请求 /api/users 转发成</th></tr>
<tr><td><code>location /api/ { proxy_pass http://java:8080/; }</code></td><td><code>http://java:8080/users</code>（前缀被替换掉）</td></tr>
<tr><td><code>location /api/ { proxy_pass http://java:8080; }</code></td><td><code>http://java:8080/api/users</code>（原样拼接）</td></tr>
</table>
<pre>upstream java_api {
    server api1:8080;
    server api2:8080;                    # 默认轮询；可选 least_conn、ip_hash
    keepalive 32;                        # 和后端保持长连接
}
server {
    listen 80;
    server_name kb.example.com;
    return 301 https://$host$request_uri;        # HTTP 一律跳 HTTPS
}
server {
    listen 443 ssl;
    http2 on;
    server_name kb.example.com;
    ssl_certificate     /etc/nginx/certs/fullchain.pem;
    ssl_certificate_key /etc/nginx/certs/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    add_header Strict-Transport-Security "max-age=31536000" always;

    root /usr/share/nginx/html;
    location / {
        try_files $uri $uri/ /index.html;        # SPA：找不到文件就回退 index.html
    }
    location ^~ /assets/ {
        expires 1y;                              # 文件名带 hash，可以长缓存
    }
    location /api/ {
        proxy_pass http://java_api/;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    location /api/chat/stream {
        proxy_pass http://java_api/chat/stream;
        proxy_buffering off;                     # SSE 必须关缓冲，否则攒够一块才发
        proxy_read_timeout 300s;                 # 大模型生成慢，默认 60s 会断
    }
}</pre>
<ul>
<li><b>SPA 刷新 404</b>：前端路由 <code>/chat/123</code> 在服务器上没有对应文件，要用 <code>try_files</code> 回退到 index.html。另一种办法是前端改用 hash 模式（URL 变成 <code>/#/chat/123</code>，# 后面不会发给服务器，所以不会 404），但 URL 难看、不利于 SEO，一般优先用 try_files。</li>
<li><b>SSE 一次性吐出来</b>：Nginx 默认缓冲后端响应，流式输出要关 <code>proxy_buffering</code>，或者后端响应头加 <code>X-Accel-Buffering: no</code>。</li>
<li><b>后端拿不到真实 IP</b>：要传 <code>X-Forwarded-For</code>，Spring Boot 配 <code>server.forward-headers-strategy=native</code> 才会识别。</li>
<li><b>index.html 不要长缓存</b>，否则发版后用户拿不到新的 js 文件名。</li>
</ul>
<p><b>HTTPS 简述</b>：TLS 握手用非对称加密协商出对称密钥，之后用对称加密传数据；TLS 1.3 握手只要 1 个往返。证书证明"这个域名是我的"，浏览器沿证书链验证到受信任的根证书。免费证书用 Let's Encrypt + certbot，有效期 90 天，必须配自动续期。</p>
<p><b>面试这样答：</b>Nginx 在我们项目里托管前端静态文件、反向代理后端、做 HTTPS 终止和负载均衡。location 匹配先看精确匹配，再找最长前缀，带 ^~ 的直接用，否则按顺序匹配正则，正则没命中才用最长前缀。proxy_pass 末尾带斜杠会替换掉 location 前缀。上线时踩过几个坑：SPA 刷新 404 用 try_files 回退，SSE 流式输出要关 proxy_buffering 并加大读超时，后端要通过 X-Forwarded-For 拿真实 IP。</p>`,
    code: {
      file: "NginxLocation.java",
      verified: true,
      src: "import java.util.*;\nimport java.util.regex.*;\n\npublic class NginxLocation {\n    // 一条 location 配置：修饰符（= / ^~ / ~ / ~* / 空）、匹配串、去向\n    record Loc(String mod, String path, String target) {\n        boolean isRegex() { return mod.startsWith(\"~\"); }\n        String show() { return (\"location \" + mod + \" \" + path).replace(\"  \", \" \"); }\n    }\n\n    // 按 Nginx 官方规则选 location：\n    // 1. = 精确匹配，命中立即结束\n    // 2. 找最长的前缀匹配；如果它带 ^~，立即结束，不再看正则\n    // 3. 按配置文件顺序检查正则，第一个命中的胜出\n    // 4. 正则都没命中，用第 2 步记住的最长前缀\n    static Loc match(List<Loc> locs, String uri) {\n        for (Loc l : locs) if (l.mod().equals(\"=\") && l.path().equals(uri)) return l;\n        Loc longest = null;\n        for (Loc l : locs)\n            if ((l.mod().isEmpty() || l.mod().equals(\"^~\")) && uri.startsWith(l.path())\n                && (longest == null || l.path().length() > longest.path().length())) longest = l;\n        if (longest != null && longest.mod().equals(\"^~\")) return longest;\n        for (Loc l : locs) {\n            if (!l.isRegex()) continue;\n            int flags = l.mod().equals(\"~*\") ? Pattern.CASE_INSENSITIVE : 0;\n            if (Pattern.compile(l.path(), flags).matcher(uri).find()) return l;\n        }\n        return longest;\n    }\n\n    // proxy_pass 末尾有没有 \"/\" 决定转发路径：有 \"/\" 会把 location 前缀替换掉，没有就原样拼接\n    static String forward(Loc l, String uri) {\n        String up = l.target().substring(\"proxy \".length());\n        int slash = up.indexOf('/', \"http://\".length());\n        if (slash < 0) return up + uri;                        // proxy_pass http://node:3000\n        return up + uri.substring(l.path().length());          // proxy_pass http://java:8080/\n    }\n\n    public static void main(String[] args) {\n        List<Loc> conf = List.of(\n            new Loc(\"=\", \"/login\", \"static /login.html\"),\n            new Loc(\"\", \"/\", \"spa try_files -> /index.html\"),\n            new Loc(\"\", \"/api/\", \"proxy http://java:8080/\"),\n            new Loc(\"\", \"/ai/\", \"proxy http://node:3000\"),\n            new Loc(\"^~\", \"/static/\", \"static 本地文件，缓存 1 年\"),\n            new Loc(\"~*\", \"\\\\.(png|jpg|css|js)$\", \"static 图片脚本，缓存 7 天\"));\n\n        String[] uris = {\"/login\", \"/login/\", \"/about\", \"/api/users\", \"/ai/chat\",\n                         \"/static/logo.PNG\", \"/img/a.png\", \"/api/report.js\"};\n        for (String u : uris) {\n            Loc l = match(conf, u);\n            String to = l.target().startsWith(\"proxy \") ? \"转发 \" + forward(l, u) : l.target();\n            System.out.printf(\"%-17s => %-36s | %s%n\", u, l.show(), to);\n        }\n    }\n}",
      run: "java NginxLocation.java",
      output: "/login            => location = /login                    | static /login.html\n/login/           => location /                           | spa try_files -> /index.html\n/about            => location /                           | spa try_files -> /index.html\n/api/users        => location /api/                       | 转发 http://java:8080/users\n/ai/chat          => location /ai/                        | 转发 http://node:3000/ai/chat\n/static/logo.PNG  => location ^~ /static/                 | static 本地文件，缓存 1 年\n/img/a.png        => location ~* \\.(png|jpg|css|js)$      | static 图片脚本，缓存 7 天\n/api/report.js    => location ~* \\.(png|jpg|css|js)$      | static 图片脚本，缓存 7 天",
    },
    quiz: [
      {"code":"location /api/ { proxy_pass http://java:8080/; }\n请求 /api/users 会转发到？","opts":["http://java:8080/api/users","http://java:8080/users","http://java:8080/"],"ans":1,"explain":"proxy_pass 带 URI（末尾的 /）时，匹配到的 location 前缀会被替换掉。"},
      {"code":"同时有 location /api/ 和 location ~* \\.js$，请求 /api/report.js 由谁处理？","opts":["/api/，因为是前缀","正则 ~* \\.js$","报错"],"ans":1,"explain":"普通前缀命中后还会检查正则，正则命中就用正则。给 /api/ 加 ^~ 才能阻止。"},
      {"code":"Vue / React 单页应用部署后，在 /chat/123 页面刷新出现 404，怎么修？","opts":["改前端路由为 hash 模式是唯一办法","location / 里加 try_files $uri $uri/ /index.html","重启 Nginx"],"ans":1,"explain":"服务器上没有 /chat/123 这个文件，回退到 index.html 交给前端路由处理。"},
      {"code":"大模型流式回答经过 Nginx 后，前端过了很久才一次性收到全部内容，最可能的原因？","opts":["后端没开流式","Nginx 开着 proxy_buffering，把响应攒起来才发","浏览器不支持 SSE"],"ans":1,"explain":"SSE 路径要 proxy_buffering off，或响应头加 X-Accel-Buffering: no。"},
    ],
    recall: [
      ["Nginx location 的匹配优先级？","= 精确 → 最长前缀（带 ^~ 立即用）→ 按顺序匹配正则 → 都不中用最长普通前缀。"],
      ["proxy_pass 末尾有没有斜杠的区别？","有斜杠会把 location 前缀替换掉，没斜杠会把完整原始路径拼到后端地址后面。"],
      ["SSE 经过 Nginx 要注意什么？","关 proxy_buffering，加大 proxy_read_timeout，HTTP/1.1 长连接。"],
    ],
    task: "在今天代码的配置里加两条：<code>location ^~ /api/</code>（替换原来的 <code>/api/</code>）和 <code>location = /api/health</code>，先在纸上预测 <code>/api/report.js</code>、<code>/api/health</code>、<code>/api/health/x</code> 分别命中谁，再运行验证。有 Docker 的话用 <code>nginx:alpine</code> 起一个容器，把前端 dist 和今天的配置挂进去，验证 SPA 刷新不 404、<code>/api/</code> 转发正确。",
    ai: "我写了一份 Nginx 配置（粘贴），用来部署前端 SPA 和 Spring Boot 后端，还有一个 SSE 流式接口。请你出 5 个请求路径，让我说出每个会命中哪个 location、转发到哪里，我答完你再告诉我对错并解释。之后再追问 HTTPS 和 SSE 相关的配置问题，不要直接给我改好的配置。",
  },

  172: {
    goal: "能说清日志、指标、链路三者的分工，会用 Counter 和 Histogram 算错误率和 p99，写出带 for 防抖的告警规则",
    why: "大厂面试问\"线上接口变慢你怎么发现、怎么定位\"，答案就是监控告警体系；只会看日志说明没做过线上系统",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>ELK / Loki</td><td>日志收集检索系统；ELK = Elasticsearch + Logstash + Kibana</td></tr><tr><td>Grafana</td><td>画监控大盘的工具，从 Prometheus 等数据源取数</td></tr><tr><td>OpenTelemetry</td><td>链路、指标、日志的统一采集标准和 SDK</td></tr><tr><td>SLO</td><td>服务目标，比如"99% 的请求 300ms 内返回"</td></tr><tr><td>le</td><td>Histogram 桶的标签，less or equal，表示"耗时 ≤ 这个值"</td></tr><tr><td>MDC</td><td>日志上下文：把 traceId 放进去，同一请求每行日志自动带上</td></tr><tr><td>Alertmanager</td><td>接收 Prometheus 告警，负责分组、抑制、静默和发通知</td></tr><tr><td>基数</td><td>一个标签有多少种不同取值；取值越多，时间序列越多</td></tr></table>
<p>结论先行：可观测性有三根支柱，各管一件事：</p>
<table>
<tr><th></th><th>日志 Logs</th><th>指标 Metrics</th><th>链路 Traces</th></tr>
<tr><td>回答</td><td>这次请求发生了什么</td><td>系统整体健不健康</td><td>慢在哪一跳</td></tr>
<tr><td>工具</td><td>ELK、Loki</td><td>Prometheus + Grafana</td><td>OpenTelemetry、SkyWalking、Jaeger</td></tr>
<tr><td>前端类比</td><td>console.log 上报</td><td>Web Vitals 大盘</td><td>Performance 面板的瀑布图</td></tr>
</table>
<p>三者靠 <b>traceId</b> 串起来：告警（指标）发现错误率上升 → 看链路找到慢的服务 → 按 traceId 搜日志看具体报错。</p>
<p><b>Prometheus 怎么工作</b>：应用暴露一个 <code>/metrics</code>（Spring Boot 是 <code>/actuator/prometheus</code>，Node 用 prom-client），Prometheus 每隔 15 秒来<b>拉取</b>一次（pull 模型），存成时间序列：<code>指标名{标签} 值</code>。</p>
<table>
<tr><th>类型</th><th>特点</th><th>例子</th></tr>
<tr><td>Counter</td><td>只增不减，看的是增速</td><td>请求总数、错误总数</td></tr>
<tr><td>Gauge</td><td>可增可减的当前值</td><td>在线人数、连接池使用数、内存</td></tr>
<tr><td>Histogram</td><td>按耗时落桶，服务端能算分位数，可以跨实例聚合</td><td>接口耗时</td></tr>
<tr><td>Summary</td><td>客户端直接算好分位数，但<b>不能跨实例聚合</b></td><td>少用</td></tr>
</table>
<pre># 5xx 错误率（5 分钟窗口）
sum(rate(http_server_requests_seconds_count{status=~"5.."}[5m]))
  / sum(rate(http_server_requests_seconds_count[5m]))

# p99 耗时：先按 le 聚合各实例的桶，再算分位数
histogram_quantile(0.99, sum by (le) (rate(http_server_requests_seconds_bucket[5m])))</pre>
<ul>
<li><b>rate()</b>：区间内 Counter 的每秒增速，会自动处理应用重启导致的计数归零。</li>
<li><b>看分位数，别看平均</b>：今天代码里平均 0.214 秒很健康，但有 2% 的请求要 3 秒，p99 算出来正好是 3 秒。p99 才反映"最倒霉的那批用户"。</li>
<li><b>分位数是估算</b>：histogram_quantile 在桶内线性插值，桶边界决定精度（代码里真实 p95 是 0.8 秒，估算出 0.738 秒）。桶边界还决定能不能看见长尾：代码特意加了 5.0 这个桶；如果最大的有限边界只有 1.0，3 秒的请求全落进 +Inf 桶，p99 只能报 1.0 秒，长尾就被藏住了。桶要按你的 SLO 设计，比如 SLO 是 300ms，就要有 0.3 这个边界。</li>
<li><b>标签基数陷阱</b>：不要把 userId、带参数的完整 URL、traceId 放进标签，每个不同的值都会新建一条时间序列，Prometheus 内存直接爆掉。URL 要用路由模板 <code>/api/kb/{id}</code>。</li>
</ul>
<pre>groups:
- name: api
  rules:
  - alert: HighErrorRate
    expr: |
      sum(rate(http_server_requests_seconds_count{status=~"5.."}[5m]))
        / sum(rate(http_server_requests_seconds_count[5m])) &gt; 0.05
    for: 2m                    # 持续 2 分钟才告警，防抖
    labels: { severity: critical }
    annotations: { summary: "5xx 错误率超过 5%" }</pre>
<p><b>告警的状态机</b>：条件第一次满足进入 <b>pending</b>，持续满足超过 <code>for</code> 才变 <b>firing</b> 发给 Alertmanager；中途恢复就回到 inactive，不打扰人。Alertmanager 负责分组（100 台机器同时报只发一条）、抑制（机房断网时不再发每个服务的告警）、静默（发版期间暂停）。</p>
<p><b>告警原则</b>：对<b>症状</b>告警（错误率、延迟、可用性），不对原因告警（CPU 80% 不一定影响用户）。常用 RED 方法：Rate 请求量、Errors 错误、Duration 耗时。每条告警都要有人处理，否则大家很快会屏蔽它。</p>
<p><b>日志的要求</b>：结构化 JSON，带 traceId（Spring 用 MDC 放进每行日志），分级别，不打印密码、Token、手机号。</p>
<p><b>面试这样答：</b>我们的可观测性分三块：Prometheus 指标看整体健康，链路追踪定位慢在哪个服务，日志看具体错误，三者用 traceId 关联。指标上请求数和错误数用 Counter，用 rate 算错误率；耗时用 Histogram，用 histogram_quantile 算 p99，不看平均值。告警针对症状，比如 5xx 错误率超过 5% 持续 2 分钟，用 for 防抖，Alertmanager 负责分组和抑制。标签不放 userId 这类高基数字段。</p>`,
    code: {
      file: "Metrics.java",
      verified: true,
      src: "import java.util.*;\n\npublic class Metrics {\n    // Counter：只增不减的累计值，Prometheus 每 15 秒来抓一次（pull 模型）\n    static long total = 0, errors = 0;\n\n    // Histogram：按耗时落桶，桶是\"小于等于 le 的累计个数\"\n    static final double[] LE = {0.1, 0.3, 1.0, 5.0, Double.POSITIVE_INFINITY}; // 要有 5.0 桶，否则 3 秒长尾看不见\n    static final long[] BUCKET = new long[LE.length];\n    static void observe(double sec) { for (int i = 0; i < LE.length; i++) if (sec <= LE[i]) BUCKET[i]++; }\n\n    // histogram_quantile 的算法：找到排名所在的桶，在桶内线性插值\n    static double quantile(double q) {\n        double rank = q * BUCKET[LE.length - 1];\n        for (int i = 0; i < LE.length; i++) {\n            if (BUCKET[i] >= rank) {\n                double lo = i == 0 ? 0 : LE[i - 1], prev = i == 0 ? 0 : BUCKET[i - 1];\n                if (Double.isInfinite(LE[i])) return lo;  // 落在 +Inf 桶，只能返回上一个边界\n                return lo + (LE[i] - lo) * (rank - prev) / (BUCKET[i] - prev);\n            }\n        }\n        return Double.NaN;\n    }\n\n    public static void main(String[] args) {\n        // 1000 个请求的耗时分布：600 个很快，300 个一般，80 个慢，20 个超慢（2% 的长尾要 3 秒）\n        int[] counts = {600, 300, 80, 20};\n        double[] cost = {0.05, 0.2, 0.8, 3.0};\n        double sum = 0;\n        for (int i = 0; i < counts.length; i++) for (int k = 0; k < counts[i]; k++) { observe(cost[i]); sum += cost[i]; }\n        System.out.printf(\"平均耗时 %.3fs，p50 %.3fs，p95 %.3fs，p99 %.3fs%n\", sum / 1000, quantile(0.5), quantile(0.95), quantile(0.99));\n\n        // 告警规则：5xx 错误率 > 5% 持续 30s 才告警（for: 30s），每 15s 评估一次\n        long[] reqPer15s = {200, 200, 200, 200, 200, 200, 200};\n        long[] errPer15s = {2, 4, 16, 18, 20, 6, 2};\n        String state = \"inactive\";\n        int since = -1;\n        long prevTotal = 0, prevErr = 0;\n        for (int i = 0; i < reqPer15s.length; i++) {\n            total += reqPer15s[i]; errors += errPer15s[i];          // Counter 累计\n            int t = (i + 1) * 15;\n            // rate()：两次抓取的差值 / 时间间隔，算出每秒速率\n            double reqRate = (total - prevTotal) / 15.0, errRate = (errors - prevErr) / 15.0;\n            prevTotal = total; prevErr = errors;\n            double ratio = errRate / reqRate;\n            String before = state;\n            if (ratio > 0.05) {\n                if (state.equals(\"inactive\")) { state = \"pending\"; since = t; }\n                if (t - since >= 30) state = \"firing\";\n            } else state = \"inactive\";\n            String note = before.equals(\"firing\") && state.equals(\"inactive\") ? \" -> 发送恢复通知\" : state.equals(\"firing\") && !before.equals(\"firing\") ? \" -> 发送告警\" : \"\";\n            System.out.printf(\"t=%3ds 累计请求 %4d 错误率 %4.1f%% 状态 %s%s%n\", t, total, ratio * 100, state, note);\n        }\n    }\n}",
      run: "java Metrics.java",
      output: "平均耗时 0.214s，p50 0.083s，p95 0.738s，p99 3.000s\nt= 15s 累计请求  200 错误率  1.0% 状态 inactive\nt= 30s 累计请求  400 错误率  2.0% 状态 inactive\nt= 45s 累计请求  600 错误率  8.0% 状态 pending\nt= 60s 累计请求  800 错误率  9.0% 状态 pending\nt= 75s 累计请求 1000 错误率 10.0% 状态 firing -> 发送告警\nt= 90s 累计请求 1200 错误率  3.0% 状态 inactive -> 发送恢复通知\nt=105s 累计请求 1400 错误率  1.0% 状态 inactive",
    },
    quiz: [
      {"code":"\"请求总数\"应该用哪种指标类型？","opts":["Gauge","Counter","Summary"],"ans":1,"explain":"只增不减的累计值用 Counter，配合 rate() 看速率。"},
      {"code":"为什么接口耗时更推荐 Histogram 而不是 Summary？","opts":["Histogram 更精确","Histogram 的桶可以跨实例相加再算分位数，Summary 不能","Summary 不支持 Java"],"ans":1,"explain":"多实例部署时要看整体 p99，只有桶计数能相加聚合，分位数本身不能相加。"},
      {"code":"给 http_requests_total 加一个标签 user_id，会有什么后果？","opts":["更方便排查，推荐","每个用户一条时间序列，基数爆炸，Prometheus 内存撑不住","没有影响"],"ans":1,"explain":"标签值的组合数就是时间序列数，高基数字段要放日志或链路里。"},
      {"code":"告警规则写了 for: 2m，错误率超阈值 1 分钟后恢复了，会发告警吗？","opts":["会","不会，只进入过 pending"],"ans":1,"explain":"for 要求持续满足才 firing，用来过滤短暂抖动。"},
    ],
    recall: [
      ["日志、指标、链路分别解决什么？","指标看整体是否健康并告警，链路定位慢在哪一跳，日志看单次请求细节，用 traceId 串起来。"],
      ["怎么用 Prometheus 算 p99？","耗时用 Histogram，histogram_quantile(0.99, sum by (le)(rate(xxx_bucket[5m])))。"],
      ["告警的 for 有什么用？","条件持续满足超过 for 才从 pending 变 firing，避免短暂抖动误报。"],
    ],
    task: "给你的 Spring Boot 项目加 <code>spring-boot-starter-actuator</code> 和 <code>micrometer-registry-prometheus</code>，访问 <code>/actuator/prometheus</code> 找到 <code>http_server_requests_seconds</code> 指标；写出\"某个接口 p95 耗时\"和\"5xx 错误率\"两条 PromQL。没环境的话，把今天代码的告警阈值改成 p99 &gt; 0.5 秒持续 30 秒，构造一组数据让它从 pending 到 firing 再恢复。",
    ai: "我在学 Prometheus 监控告警。请你给我一个线上场景：\"知识库问答接口用户反馈很慢，但 CPU 和内存都正常\"。扮演值班老手，一步步问我：先看什么指标、PromQL 怎么写、怎么从指标跳到链路和日志、最后怎么加告警避免下次靠用户反馈。每次只问一步，我答完你点评，不要直接给完整排查过程。",
  },

  173: {
    goal: "讲清 Pod、Deployment、Service、Ingress 等核心对象，理解\"声明式 + 控制循环\"的工作方式，能配置探针和滚动更新参数",
    why: "大厂服务基本都跑在 K8s 上，后端面试常问\"滚动更新怎么保证不中断\"\"liveness 和 readiness 的区别\"\"Pod 为什么被 OOMKilled\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>控制面 / 节点</td><td>控制面是集群大脑，负责调度和管理；节点是真正跑容器的机器</td></tr><tr><td>api-server</td><td>控制面的统一入口，kubectl 和各组件都通过它读写集群状态</td></tr><tr><td>etcd</td><td>存整个集群状态的键值数据库</td></tr><tr><td>kubelet / kube-proxy</td><td>节点上的代理：kubelet 管容器启停，kube-proxy 管服务转发</td></tr><tr><td>cpu: 500m</td><td>m 是千分之一核，500m 就是半个 CPU 核</td></tr><tr><td>requests / limits</td><td>requests 是调度时预留的量，limits 是最多能用的上限</td></tr><tr><td>元空间 / 直接内存</td><td>JVM 堆外存类信息和 NIO 缓冲的区域，都占容器内存</td></tr><tr><td>HPA / StatefulSet</td><td>HPA 按 CPU 等指标自动加减副本；StatefulSet 管有状态服务</td></tr></table>
<p>结论先行：K8s 是<b>声明式</b>的：你写 yaml 描述"我要 3 个 v2 版本的副本"，控制器不停地<b>对比期望状态和实际状态</b>，差多少补多少。这和 React 一样：你描述 UI 应该长什么样，React diff 后去改 DOM，你不用自己写"先删这个节点再加那个"。</p>
<table>
<tr><th>对象</th><th>人话</th><th>前端 / 你熟悉的类比</th></tr>
<tr><td><b>Pod</b></td><td>最小调度单位，一个或几个容器，共享网络</td><td>一个运行中的进程</td></tr>
<tr><td><b>Deployment</b></td><td>管无状态应用：副本数、镜像版本、滚动更新</td><td>PM2 的 cluster 模式</td></tr>
<tr><td>ReplicaSet</td><td>Deployment 下面真正维持副本数的对象，每个版本一个</td><td>-</td></tr>
<tr><td><b>Service</b></td><td>给一组 Pod 一个固定的虚拟 IP 和 DNS 名，做负载均衡</td><td>Nginx upstream</td></tr>
<tr><td><b>Ingress</b></td><td>集群入口，按域名和路径转发到 Service</td><td>Nginx server + location</td></tr>
<tr><td>ConfigMap / Secret</td><td>配置和密钥，注入成环境变量或文件</td><td>.env</td></tr>
<tr><td>StatefulSet</td><td>有状态应用，Pod 名字和存储固定</td><td>数据库、MQ</td></tr>
<tr><td>HPA</td><td>按 CPU 或自定义指标自动扩缩容</td><td>-</td></tr>
</table>
<p><b>架构</b>：控制面有 api-server（唯一入口）、etcd（存所有状态）、scheduler（决定 Pod 放哪台机器）、controller-manager（跑各种控制循环）；每个节点上有 kubelet（负责拉起容器、跑探针）和 kube-proxy（实现 Service 转发）。</p>
<p><b>三种探针</b>，面试必问区别：</p>
<table>
<tr><th>探针</th><th>失败后</th><th>用途</th></tr>
<tr><td>readinessProbe</td><td>从 Service 摘掉，<b>不接流量</b>，不重启</td><td>启动中、依赖暂时不可用</td></tr>
<tr><td>livenessProbe</td><td><b>重启容器</b></td><td>进程卡死（比如死锁）</td></tr>
<tr><td>startupProbe</td><td>启动期间屏蔽另外两个探针</td><td>Java 启动慢，防止还没起来就被 liveness 杀掉</td></tr>
</table>
<p>常见坑：liveness 检查里连数据库。数据库抖一下，所有 Pod 同时被重启，小故障变成全站雪崩。liveness 只检查进程自己是否活着，依赖检查放 readiness。Spring Boot 提供了 <code>/actuator/health/liveness</code> 和 <code>/actuator/health/readiness</code> 两个端点。</p>
<pre>apiVersion: apps/v1
kind: Deployment
metadata: { name: kb-api }
spec:
  replicas: 3
  selector: { matchLabels: { app: kb-api } }
  strategy:
    rollingUpdate: { maxSurge: 1, maxUnavailable: 0 }   # 先加新的再删旧的，就绪数不降
  template:
    metadata: { labels: { app: kb-api } }
    spec:
      terminationGracePeriodSeconds: 30
      containers:
      - name: api
        image: ghcr.io/bear/kb-api:3f9c2a1            # 用 commit SHA，不用 latest
        ports: [{ containerPort: 8080 }]
        resources:
          requests: { cpu: 500m, memory: 1Gi }        # 调度依据
          limits:   { memory: 1Gi }                   # 超了就 OOMKilled
        env: [{ name: JAVA_TOOL_OPTIONS, value: "-XX:MaxRAMPercentage=75" }]
        readinessProbe: { httpGet: { path: /actuator/health/readiness, port: 8080 }, periodSeconds: 5 }
        livenessProbe:  { httpGet: { path: /actuator/health/liveness,  port: 8080 }, periodSeconds: 10 }
        startupProbe:   { httpGet: { path: /actuator/health/liveness,  port: 8080 }, failureThreshold: 30, periodSeconds: 2 }
        lifecycle: { preStop: { exec: { command: ["sleep", "5"] } } }
---
apiVersion: v1
kind: Service
metadata: { name: kb-api }
spec:
  selector: { app: kb-api }
  ports: [{ port: 80, targetPort: 8080 }]</pre>
<ul>
<li><b>滚动更新</b>：<code>maxSurge</code> 是最多比期望多几个，<code>maxUnavailable</code> 是最多少几个可用。今天代码用 1 / 0，每轮先建一个新 Pod，等它就绪再删一个旧的，就绪数始终是 5。出问题用 <code>kubectl rollout undo</code> 回滚到上一个 ReplicaSet。</li>
<li><b>优雅下线</b>：删 Pod 时，"从 Service 摘除"和"给容器发 SIGTERM"是<b>同时</b>开始的，摘除传播有延迟，所以 preStop 先 sleep 几秒，再让 Spring Boot 的 <code>server.shutdown=graceful</code> 处理完在途请求。</li>
<li><b>OOMKilled</b>：容器内存超过 limits 被内核杀掉。JVM 除了堆还有元空间、线程栈、直接内存，所以堆只设容器内存的 70%～75%。</li>
</ul>
<p><b>面试这样答：</b>K8s 是声明式的，控制器不断把实际状态调整到期望状态，Pod 挂了自动重建。无状态服务用 Deployment，Service 提供固定访问地址和负载均衡，Ingress 做域名和路径路由。探针上 readiness 失败只摘流量，liveness 失败会重启，Java 启动慢加 startupProbe，liveness 不检查数据库避免雪崩。滚动更新设 maxSurge 1、maxUnavailable 0 保证可用数不降，配合 preStop 和优雅停机做到发版不中断；内存 limits 和 MaxRAMPercentage 配合防止 OOMKilled。</p>`,
    code: {
      file: "Reconcile.java",
      verified: true,
      src: "import java.util.*;\n\npublic class Reconcile {\n    // Pod：名字、镜像版本、是否就绪（新建的 Pod 要过一轮 readinessProbe 才算就绪）\n    static class Pod { final String name, ver; boolean ready; Pod(String n, String v) { name = n; ver = v; } }\n\n    // 期望状态（相当于 Deployment 的 spec）\n    static int replicas = 3;\n    static String image = \"v1\";\n    static final int MAX_SURGE = 1, MAX_UNAVAILABLE = 0;\n\n    static final List<Pod> pods = new ArrayList<>(); // 实际状态\n    static int seq = 0;\n\n    // 控制循环的一轮：观察实际状态 → 和期望状态比较 → 只做一步能缩小差距的动作\n    static void reconcile(String event) {\n        List<String> acts = new ArrayList<>();\n        pods.forEach(p -> p.ready = true);           // 上一轮新建的 Pod 本轮探针通过\n        long ready = pods.size();\n        List<Pod> old = pods.stream().filter(p -> !p.ver.equals(image)).toList();\n        List<Pod> cur = new ArrayList<>(pods.stream().filter(p -> p.ver.equals(image)).toList());\n        // 1. 滚动更新删旧 Pod：删完后就绪数不能低于 replicas - maxUnavailable\n        for (Pod p : old) if (ready - 1 >= replicas - MAX_UNAVAILABLE) { pods.remove(p); ready--; acts.add(\"删 \" + p.name); }\n        // 2. 新版本不够就创建：总数不能超过 replicas + maxSurge\n        while (cur.size() < replicas && pods.size() < replicas + MAX_SURGE) {\n            Pod p = new Pod(\"pod-\" + (++seq) + \"-\" + image, image);\n            pods.add(p); cur.add(p); acts.add(\"建 \" + p.name);\n        }\n        // 3. 没有旧版本时，多出来的直接缩容\n        while (old.stream().noneMatch(pods::contains) && cur.size() > replicas) {\n            Pod p = cur.remove(cur.size() - 1); pods.remove(p); acts.add(\"删 \" + p.name);\n        }\n        long v1 = pods.stream().filter(p -> p.ver.equals(\"v1\")).count(), rd = pods.stream().filter(p -> p.ready).count();\n        System.out.printf(\"%-14s 动作 %-34s 实际 %d 个（v1=%d v2=%d 就绪 %d）%n\", event, acts.isEmpty() ? \"无\" : String.join(\", \", acts),\n            pods.size(), v1, pods.size() - v1, rd);\n    }\n\n    public static void main(String[] args) {\n        reconcile(\"创建 Deployment\");\n        reconcile(\"下一轮\");\n        pods.remove(1);                              // 模拟一个 Pod 所在节点宕机\n        reconcile(\"pod-2 挂了\");\n        replicas = 5;\n        reconcile(\"扩容到 5\");\n        reconcile(\"下一轮\");\n        image = \"v2\";                                // kubectl set image：触发滚动更新\n        for (int i = 1; i <= 6; i++) reconcile(\"滚动更新 \" + i);\n        replicas = 2;\n        reconcile(\"缩容到 2\");\n        reconcile(\"下一轮\");\n    }\n}",
      run: "java Reconcile.java",
      output: "创建 Deployment  动作 建 pod-1-v1, 建 pod-2-v1, 建 pod-3-v1 实际 3 个（v1=3 v2=0 就绪 0）\n下一轮            动作 无                                  实际 3 个（v1=3 v2=0 就绪 3）\npod-2 挂了       动作 建 pod-4-v1                         实际 3 个（v1=3 v2=0 就绪 2）\n扩容到 5          动作 建 pod-5-v1, 建 pod-6-v1             实际 5 个（v1=5 v2=0 就绪 3）\n下一轮            动作 无                                  实际 5 个（v1=5 v2=0 就绪 5）\n滚动更新 1         动作 建 pod-7-v2                         实际 6 个（v1=5 v2=1 就绪 5）\n滚动更新 2         动作 删 pod-1-v1, 建 pod-8-v2             实际 6 个（v1=4 v2=2 就绪 5）\n滚动更新 3         动作 删 pod-3-v1, 建 pod-9-v2             实际 6 个（v1=3 v2=3 就绪 5）\n滚动更新 4         动作 删 pod-4-v1, 建 pod-10-v2            实际 6 个（v1=2 v2=4 就绪 5）\n滚动更新 5         动作 删 pod-5-v1, 建 pod-11-v2            实际 6 个（v1=1 v2=5 就绪 5）\n滚动更新 6         动作 删 pod-6-v1                         实际 5 个（v1=0 v2=5 就绪 5）\n缩容到 2          动作 删 pod-11-v2, 删 pod-10-v2, 删 pod-9-v2 实际 2 个（v1=0 v2=2 就绪 2）\n下一轮            动作 无                                  实际 2 个（v1=0 v2=2 就绪 2）",
    },
    quiz: [
      {"code":"readinessProbe 连续失败，K8s 会做什么？","opts":["重启容器","把 Pod 从 Service 的后端列表里摘掉，不再转发流量","删除 Deployment"],"ans":1,"explain":"readiness 管\"能不能接流量\"，liveness 才管\"要不要重启\"。"},
      {"code":"livenessProbe 里检查了数据库连接。数据库抖动 30 秒，会发生什么？","opts":["没影响","所有 Pod 被判定不健康同时重启，引发雪崩","只影响一个 Pod"],"ans":1,"explain":"liveness 只检查进程自身，依赖检查放 readiness。"},
      {"code":"replicas: 4，maxSurge: 1，maxUnavailable: 0。滚动更新过程中，就绪 Pod 最少有几个？","opts":["3","4","5"],"ans":1,"explain":"maxUnavailable 为 0，就绪数不能低于期望副本数 4；最多同时存在 5 个 Pod。"},
      {"code":"容器 limits.memory 是 1Gi，JVM 写死 -Xmx1g，最可能出现什么问题？","opts":["启动变快","堆加上元空间、线程栈等超过 1Gi，被 OOMKilled","没问题"],"ans":1,"explain":"JVM 内存不只有堆，堆一般设成容器内存的 70%～75%，用 MaxRAMPercentage。"},
    ],
    recall: [
      ["liveness、readiness、startup 探针的区别？","readiness 失败摘流量不重启；liveness 失败重启容器；startup 在慢启动期间屏蔽前两者。"],
      ["K8s 怎么做到滚动更新不中断？","maxUnavailable 0 + maxSurge 1 保证就绪数不降，readiness 通过才接流量，preStop sleep + 优雅停机处理在途请求。"],
      ["什么是控制循环 reconcile？","控制器不断观察实际状态，和期望状态对比，执行动作缩小差距，Pod 挂了自动补上。"],
    ],
    task: "修改今天的 <code>Reconcile.java</code>：把滚动更新参数改成 <code>maxSurge=2, maxUnavailable=1</code>，先预测每一轮的动作和就绪数，再运行对比；再加一个\"v2 镜像有 bug，永远不就绪\"的场景，观察 v1 的就绪数会不会降到期望值以下（这就是 maxUnavailable=0 的保护作用）。有条件的话用 kind 或 minikube 部署今天的 Deployment，执行 <code>kubectl rollout status</code> 观察。",
    ai: "我在学 Kubernetes 核心概念。请你扮演面试官，从\"一个请求从浏览器到达 K8s 里的 Spring Boot Pod 经过了哪些组件\"开始问，然后追问探针区别、滚动更新参数、优雅下线、OOMKilled 排查。每次只问一个问题，根据我的回答深挖，答错时给提示，不要直接给标准答案。",
  },

  174: {
    goal: "项目日 M25：Java、Node、MySQL、Redis 用 docker compose 一键启动，健康检查保证启动顺序；push 代码自动跑测试并构建镜像",
    why: "\"新人 clone 下来一条命令跑起来\"\"提交就自动测试\"是工程化成熟度的直接体现；面试讲项目时这是很实在的亮点",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>mysqladmin ping</td><td>MySQL 自带命令，服务能接受连接就返回 alive</td></tr><tr><td>CMD / CMD-SHELL</td><td>healthcheck 写法：CMD 直接执行命令，CMD-SHELL 交给 sh 解析</td></tr><tr><td>restart: on-failure</td><td>容器异常退出（非 0）时自动重启</td></tr><tr><td>服务名当主机名</td><td>compose 给每个项目建内部网络和 DNS，服务名自动解析成容器 IP</td></tr><tr><td>services: mysql 的 options</td><td>CI 里传给 docker run 的参数，常用来配健康检查</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>。目标：<code>docker compose up -d --build</code> 一条命令拉起全部服务，并且 push 后 GitHub Actions 自动测试和构建。按下面 7 步走：</p>
<ol>
<li><b>Java 镜像（30 分钟）</b>：用第 169 天的多阶段 Dockerfile，加 <code>.dockerignore</code>。<br>关键点：先 COPY pom.xml 再 COPY src。常见坑：<code>target/</code> 没忽略，构建上下文几百 MB。</li>
<li><b>Node BFF 镜像（25 分钟）</b>：Next.js 配 <code>output: 'standalone'</code>，多阶段构建。<br>常见坑：standalone 不包含 <code>.next/static</code> 和 <code>public</code>，要单独 COPY，否则页面没样式。</li>
<li><b>compose 编排（40 分钟）</b>：MySQL、Redis、api、bff 四个服务，<b>健康检查 + condition: service_healthy</b>。<br>常见坑：只写 <code>depends_on: [mysql]</code> 只会等容器"启动"，不等 MySQL"可用"，api 启动时连不上库直接退出（今天代码里重启了 3 次）。</li>
<li><b>配置和密钥（15 分钟）</b>：密码放 <code>.env</code>（加进 .gitignore），提交一份 <code>.env.example</code> 只写变量名；服务之间用服务名访问（<code>jdbc:mysql://mysql:3306</code>），不要写 localhost。</li>
<li><b>记录体积（15 分钟）</b>：<code>docker images</code> 记下单阶段和多阶段的体积，填进 README，面试时有具体数字可讲。</li>
<li><b>GitHub Actions（40 分钟）</b>：test job 跑 <code>mvn verify</code> 和 <code>pnpm build</code>，集成测试需要数据库时用 <code>services: mysql</code> 或 Testcontainers；image job 只在 main 上构建推送。</li>
<li><b>验收（15 分钟）</b>：<code>docker compose down</code> 会停止并<b>删除容器和网络</b>（默认保留命名卷，加 <code>-v</code> 才删卷），没挂卷的数据随容器一起消失。先 <code>down -v</code> 删掉所有容器和数据卷，从零 <code>docker compose up -d --build</code>，<code>docker compose ps</code> 全部 healthy，浏览器能正常问答；写 README 的"快速开始"。</li>
</ol>
<pre>services:
  mysql:
    image: mysql:8.4
    environment:
      MYSQL_ROOT_PASSWORD: &#36;{MYSQL_ROOT_PASSWORD}     # 从 .env 读取，不写死
      MYSQL_DATABASE: kb
    volumes: [mysql-data:/var/lib/mysql]
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "127.0.0.1"]
      interval: 5s
      retries: 20
  redis:
    image: redis:7-alpine
    healthcheck: { test: ["CMD", "redis-cli", "ping"], interval: 5s }
  api:
    build: ./backend
    environment:
      SPRING_DATASOURCE_URL: jdbc:mysql://mysql:3306/kb
      SPRING_DATASOURCE_PASSWORD: &#36;{MYSQL_ROOT_PASSWORD}
      SPRING_DATA_REDIS_HOST: redis
    depends_on:
      mysql: { condition: service_healthy }
      redis: { condition: service_healthy }
    healthcheck:                                       # 镜像里要有 curl 或 wget
      test: ["CMD-SHELL", "wget -qO- http://localhost:8080/actuator/health || exit 1"]
      interval: 10s
      start_period: 40s                                # Java 启动慢，这段时间失败不计数
    restart: on-failure
  bff:
    build: ./web
    environment: { API_BASE_URL: "http://api:8080" }
    ports: ["3000:3000"]
    depends_on:
      api: { condition: service_healthy }
volumes:
  mysql-data:</pre>
<pre># .github/workflows/ci.yml 里的集成测试数据库
    services:
      mysql:
        image: mysql:8.4
        env: { MYSQL_ROOT_PASSWORD: test, MYSQL_DATABASE: kb }
        ports: ["3306:3306"]
        options: &gt;-
          --health-cmd="mysqladmin ping" --health-interval=5s --health-retries=20</pre>
<p>注意：compose 里的 <code>&#36;{VAR}</code> 是 compose 的变量替换语法，会从同目录的 <code>.env</code> 读取。下面的代码用纯 JDK 模拟了 compose 的启动过程，对比"只写 depends_on"和"等健康检查"两种写法。</p>`,
    code: {
      file: "ComposeUp.java",
      verified: true,
      src: "import java.util.*;\n\npublic class ComposeUp {\n    // 一个 compose 服务：依赖谁、启动后几秒健康检查才通过、是否启动时就要连数据库\n    record Svc(String name, List<String> deps, int healthyAfter, boolean needsDb) {}\n\n    static final List<Svc> SERVICES = List.of(\n        new Svc(\"mysql\", List.of(), 3, false),\n        new Svc(\"redis\", List.of(), 1, false),\n        new Svc(\"api\", List.of(\"mysql\", \"redis\"), 2, true),   // Spring Boot 启动时就连 MySQL\n        new Svc(\"bff\", List.of(\"api\"), 1, false));            // Next.js BFF\n\n    // waitHealthy=false 对应只写 depends_on: [mysql]（只等容器启动）\n    // waitHealthy=true  对应 depends_on: { mysql: { condition: service_healthy } }\n    static void up(boolean waitHealthy) {\n        System.out.println(waitHealthy ? \"== condition: service_healthy ==\" : \"== 只写 depends_on ==\");\n        Map<String, Integer> startedAt = new HashMap<>();\n        Set<String> healthy = new HashSet<>();\n        int restarts = 0;\n        for (int t = 0; healthy.size() < SERVICES.size() && t < 20; t++) {\n            List<String> log = new ArrayList<>();\n            // 1. 健康检查：启动满 healthyAfter 秒的服务变为 healthy\n            for (Svc s : SERVICES) {\n                Integer st = startedAt.get(s.name());\n                if (st != null && !healthy.contains(s.name()) && t - st >= s.healthyAfter()) { healthy.add(s.name()); log.add(s.name() + \" healthy\"); }\n            }\n            // 2. 启动依赖已满足的服务\n            for (Svc s : SERVICES) {\n                if (startedAt.containsKey(s.name())) continue;\n                boolean depsOk = s.deps().stream().allMatch(d -> waitHealthy ? healthy.contains(d) : startedAt.containsKey(d));\n                if (!depsOk) continue;\n                if (s.needsDb() && !healthy.contains(\"mysql\")) {  // MySQL 还在初始化，连不上\n                    restarts++;\n                    log.add(s.name() + \" 启动失败: Connection refused（restart: on-failure，第 \" + restarts + \" 次重启）\");\n                    continue;\n                }\n                startedAt.put(s.name(), t);\n                log.add(\"启动 \" + s.name());\n            }\n            if (!log.isEmpty()) System.out.println(\"  t=\" + t + \"s \" + String.join(\"；\", log));\n        }\n        System.out.println(\"  全部健康，api 重启 \" + restarts + \" 次\");\n    }\n\n    public static void main(String[] args) {\n        up(false);\n        up(true);\n    }\n}",
      run: "java ComposeUp.java",
      output: "== 只写 depends_on ==\n  t=0s 启动 mysql；启动 redis；api 启动失败: Connection refused（restart: on-failure，第 1 次重启）\n  t=1s redis healthy；api 启动失败: Connection refused（restart: on-failure，第 2 次重启）\n  t=2s api 启动失败: Connection refused（restart: on-failure，第 3 次重启）\n  t=3s mysql healthy；启动 api；启动 bff\n  t=4s bff healthy\n  t=5s api healthy\n  全部健康，api 重启 3 次\n== condition: service_healthy ==\n  t=0s 启动 mysql；启动 redis\n  t=1s redis healthy\n  t=3s mysql healthy；启动 api\n  t=5s api healthy；启动 bff\n  t=6s bff healthy\n  全部健康，api 重启 0 次",
    },
    quiz: [
      {"code":"depends_on: [mysql]（没写 condition），api 会在什么时候启动？","opts":["MySQL 能接受连接之后","MySQL 容器启动之后，不管它是否可用","随机"],"ans":1,"explain":"短写法只保证启动顺序，要等可用必须配 healthcheck + condition: service_healthy。"},
      {"code":"compose 里 api 连数据库的地址应该写？","opts":["jdbc:mysql://localhost:3306/kb","jdbc:mysql://mysql:3306/kb","宿主机的公网 IP"],"ans":1,"explain":"每个容器有自己的 localhost。同一个 compose 网络里用服务名访问，Docker 内置 DNS 会解析。"},
      {"code":"api 的 healthcheck 写了 start_period: 40s，有什么作用？","opts":["40 秒后才开始启动","启动后 40 秒内的检查失败不计入重试次数","40 秒检查一次"],"ans":1,"explain":"给 Java 这类慢启动应用留出启动时间，类似 K8s 的 startupProbe。"},
      {"code":"MySQL 的数据没有挂 volume，执行 docker compose down 再 up，数据会怎样？","opts":["保留","丢失，容器可写层随容器删除"],"ans":1,"explain":"数据要放命名卷或挂载目录；down -v 会连卷一起删，慎用。"},
    ],
    recall: [
      ["compose 怎么保证\"数据库可用后再启动后端\"？","数据库配 healthcheck，后端 depends_on 写 condition: service_healthy。"],
      ["容器之间怎么互相访问？","同一个 compose 网络里用服务名作为主机名，不用 localhost。"],
      ["镜像体积怎么讲成面试亮点？","多阶段构建 + JRE 基础镜像，给出前后体积数字，并说明层顺序让重建时间从几分钟降到几十秒。"],
    ],
    task: "完成 M25：① backend 和 web 各一个多阶段 Dockerfile + .dockerignore；② <code>docker-compose.yml</code> 编排 mysql、redis、api、bff，全部带健康检查和 <code>condition: service_healthy</code>；③ <code>.env.example</code> 只写变量名，真实 <code>.env</code> 不进 Git；④ README 写\"快速开始\"和单阶段 / 多阶段的镜像体积对比；⑤ <code>.github/workflows/ci.yml</code>：push 自动测试 + main 构建镜像。从零验证一遍 <code>docker compose up -d --build</code> 全部 healthy。到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我把 AI 知识库项目做了 Docker 化和 CI：两个 Dockerfile、一个 docker-compose.yml、一个 GitHub Actions 工作流（粘贴）。请按大厂上线评审的标准提问：镜像体积和缓存、启动顺序和健康检查、密钥管理、数据持久化、CI 失败定位和耗时。每次只问一个问题，只指出问题和原因，不要直接给改好的配置。",
  },

  175: {
    goal: "闭卷复盘第 25 周：能把\"代码提交 → CI → 镜像 → 部署 → 流量入口 → 监控告警\"整条链路讲清楚",
    why: "高级岗面试讲项目时，面试官常问\"你的服务是怎么上线的、出了问题怎么发现\"，能讲清整条链路说明你做过真实的线上系统",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷画出"git push 到用户访问"的完整链路：GitHub Actions → 镜像仓库 → K8s Deployment 滚动更新 → Service → Ingress / Nginx → 浏览器，再在旁边标出 Prometheus 拉指标和告警的位置。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 169～174 天，找出白纸上漏掉的和测验错的。</li>
<li><b>30 分钟</b>：到"面试"页选 <b>项目深挖</b> 做一轮模拟面试，让面试官追问 M25 的 Docker 化和 CI；时间够再做一轮<b>系统设计</b>，题目选"设计一个发版不中断、出问题 5 分钟内发现的部署方案"。</li>
<li><b>5 分钟</b>：把错题记进错题本，写周复盘。</li>
</ol>
<p><b>本周知识地图</b>：</p>
<table>
<tr><th>天</th><th>主题</th><th>一句话</th><th>面试关键词</th></tr>
<tr><td>169</td><td>Dockerfile</td><td>层顺序、多阶段、运行安全</td><td>层缓存、JRE 镜像、exec 形式、MaxRAMPercentage</td></tr>
<tr><td>170</td><td>GitHub Actions</td><td>事件触发、临时机器跑命令</td><td>needs、matrix、缓存作用域、secrets、SHA tag</td></tr>
<tr><td>171</td><td>Nginx</td><td>静态资源 + 反向代理 + HTTPS</td><td>location 优先级、proxy_pass 斜杠、try_files、SSE 缓冲</td></tr>
<tr><td>172</td><td>监控告警</td><td>指标、链路、日志三支柱</td><td>Counter / Histogram、rate、p99、for、高基数</td></tr>
<tr><td>173</td><td>K8s</td><td>声明式 + 控制循环</td><td>三种探针、maxSurge / maxUnavailable、优雅下线、OOMKilled</td></tr>
<tr><td>174</td><td>项目 M25</td><td>一键启动 + 自动 CI</td><td>service_healthy、服务名访问、.env、体积对比</td></tr>
</table>
<p><b>串起来讲</b>：开发提 PR → Actions 跑测试，分支保护要求通过才能合并 → 合并到 main 后多阶段构建镜像，tag 用 commit SHA 推到镜像仓库 → 更新 Deployment 镜像，maxUnavailable 0 滚动更新，readiness 通过才接流量，旧 Pod preStop + 优雅停机 → 流量经 Ingress / Nginx 的 HTTPS 进来 → Prometheus 拉取错误率和 p99，超阈值持续 2 分钟告警 → 有问题 <code>kubectl rollout undo</code> 回滚。能把这条链路讲完整，本周就过关了。</p>`,
    quiz: [
      {"code":"Dockerfile 里先 COPY . . 再 RUN mvn package，改一行代码重建慢，怎么改？","opts":["换更快的机器","先 COPY pom.xml 下载依赖，再 COPY src 编译","去掉多阶段构建"],"ans":1,"explain":"变化少的层放前面，依赖层就能命中缓存。"},
      {"code":"GitHub Actions 中 build job 写了 needs: [test]，test 的 matrix 有一个组合失败，build 会？","opts":["执行","跳过"],"ans":1,"explain":"matrix 任一失败整个 job 失败，下游默认跳过。"},
      {"code":"location /api/ { proxy_pass http://java:8080; }\n请求 /api/users 转发到？","opts":["http://java:8080/users","http://java:8080/api/users"],"ans":1,"explain":"proxy_pass 不带 URI 时，原始路径原样拼接。"},
      {"code":"多实例部署时要看整体 p99 耗时，应该用哪种指标类型？","opts":["Summary","Histogram","Gauge"],"ans":1,"explain":"Histogram 的桶可以跨实例相加后再用 histogram_quantile 计算。"},
      {"code":"K8s 中 livenessProbe 失败会怎样？","opts":["摘除流量","重启容器","什么也不做"],"ans":1,"explain":"liveness 失败重启，readiness 失败才是摘流量。"},
      {"code":"compose 里只写 depends_on: [mysql]，能保证 api 启动时 MySQL 已可连接吗？","opts":["能","不能，要配 healthcheck + condition: service_healthy"],"ans":1,"explain":"短写法只等容器启动，不等服务可用。"},
    ],
    recall: [
      ["从 git push 到用户访问经过哪些环节？","CI 测试 → 构建镜像推仓库（SHA tag）→ Deployment 滚动更新 → Service → Ingress/Nginx HTTPS → 用户；Prometheus 监控告警，出问题 rollout undo。"],
      ["本周最容易错的 3 个点？","proxy_pass 斜杠、liveness 和 readiness 的区别、depends_on 不等健康检查。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week25-review.md</code> 写周复盘：① 画出（或用文字写出）从 git push 到用户访问、再到告警回滚的完整链路；② 周测错题和原因；③ M25 的镜像体积和构建耗时数字；④ 模拟面试答得最差的一题，写出改进后的 30 秒回答；⑤ 下周目标。push 到 GitHub。",
    ai: "你是字节跳动后端高级岗的面试官，我有 7 年前端经验，正在转全栈，项目是 Docker 化部署的 AI 知识库（Spring Boot + Next.js）。请围绕 DevOps 对我进行 20 分钟模拟面试：从\"你的服务从提交代码到上线经过了哪些步骤\"开始，追问 Dockerfile 优化、CI 缓存和密钥、Nginx 配置坑、监控指标和告警规则、K8s 滚动更新和探针。每次只问一个问题，根据回答深挖，结束后按\"原理深度、工程经验、表达清晰度\"三项打分，并指出最需要补的点。",
  },

});

Object.assign(window.VISUALS, {
  162: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">创建型模式管<b>对象怎么造</b>：单例只造一个，工厂按名字造，建造者一项项填好再造</div></div>
<div class="meta"><div class="emo">🏭</div><div class="txt">像去<b>奶茶店</b>：店长全店只有一个（单例）；报出"珍珠奶茶"，后厨照单做（工厂）；甜度、冰量、加料一项项选，最后才封杯（建造者）。</div></div>
<h4 class="vt">工厂：注册表代替 if-else</h4>
<div class="tree">
  <div class="tn top">🏭 REGISTRY（Map&lt;String, Supplier&gt;）<i>create("oss")</i></div>
  <div class="tk">
    <div class="tn">💾 "local"<i>/data/a.pdf</i></div>
    <div class="tn">☁ "oss"<i>https://oss.example.com/a.pdf</i></div>
    <div class="tn shared">➕ 新增类型<i>只加一行注册，工厂不改</i></div>
  </div>
</div>
<h4 class="vt">单例的写法怎么选</h4>
<div class="traps">
  <div class="trap"><code>DCL 不加 volatile</code><b>半初始化</b><span>别的线程拿到还没初始化完的对象</span></div>
  <div class="trap ok"><code>静态内部类 Holder</code><b>推荐</b><span>用到才加载，类加载保证线程安全</span></div>
  <div class="trap ok"><code>enum INSTANCE</code><b>最稳</b><span>还能防反射、防反序列化</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 构造器参数太长</b>new Req("m", 0.7, 1024, null, true)<br>第 4 个参数是什么？</div>
  <div class="box right"><b>✅ 建造者</b>Req.builder().temperature(0.2).stop("END").build()<br>build() 里统一校验</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>全局只有一个</td><td>单例 Singleton</td><td>模块导出的实例</td></tr>
  <tr><td>按名字造对象</td><td>工厂 Factory</td><td>axios.create</td></tr>
  <tr><td>一项项填再封杯</td><td>建造者 Builder</td><td>链式查询构造器</td></tr>
  <tr><td>照着现有的复制</td><td>原型 Prototype</td><td>structuredClone</td></tr>
  <tr><td>禁止指令重排</td><td>volatile</td><td>-</td></tr></table>`,

  163: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">三种模式都是<b>包一层</b>：适配器<b>转接口</b>，装饰器<b>加功能</b>，代理<b>管访问</b></div></div>
<div class="meta"><div class="emo">🔌</div><div class="txt">出国旅行：<b>转换插头</b>让国内电器插上国外插座（适配器）；手机套壳再贴膜（装饰器）；找<b>中介</b>租房，房东见不到你（代理）。</div></div>
<h4 class="vt">今天代码的套娃：一层层往里调</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>TrimDecorator</b>先去掉首尾空格<i>装饰器</i></div>
  <div class="nb n2"><div class="nl"><b>CacheDecorator</b>问过的直接返回缓存<i>装饰器</i></div>
    <div class="nb n3"><div class="nl"><b>QwenAdapter</b>把通义 SDK 转成 ChatModel<i>适配器</i></div></div></div></div></div>
<div class="duo">
  <div class="side a"><h4>🎁 装饰器</h4><div class="sr">调用方主动一层层包</div><div class="sr">目的是增强功能</div><div class="sr">可以随意叠加</div><div class="sr">例：BufferedReader</div></div>
  <div class="side b"><h4>🕴 代理</h4><div class="sr">调用方看不出来</div><div class="sr">目的是控制访问</div><div class="sr">Spring 容器替你生成</div><div class="sr">例：@Transactional</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 同类自调用</b>this.save()<br>没经过代理，事务不生效</div>
  <div class="box right"><b>✅ 经过代理调用</b>拆到另一个 Bean<br>orderTxService.save()</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>转换插头</td><td>适配器 Adapter</td><td>axios adapter</td></tr>
  <tr><td>套壳贴膜</td><td>装饰器 Decorator</td><td>React 高阶组件</td></tr>
  <tr><td>中介</td><td>代理 Proxy</td><td>Vue3 reactive 的 Proxy</td></tr>
  <tr><td>运行时生成实现接口的类</td><td>JDK 动态代理</td><td>-</td></tr>
  <tr><td>运行时生成子类</td><td>CGLIB</td><td>-</td></tr></table>`,

  164: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">行为型模式管<b>谁来干、按什么顺序干</b>：策略选算法，观察者发通知，责任链层层把关</div></div>
<div class="meta"><div class="emo">🚇</div><div class="txt">进地铁站：先<b>安检</b>，再<b>刷卡</b>，任何一关不过就被拦下（责任链）。车到站<b>广播</b>一响，要下车的人自己动（观察者）。</div></div>
<h4 class="vt">责任链：请求一节一节往下走</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📥</div><b>请求</b><span>token + role</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔑</div><b>登录检查</b><span>没 token → 401</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🛡</div><b>角色检查</b><span>不是 admin → 403</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">✅</div><b>业务</b><span>200</span></div>
</div>
<h4 class="vt">策略：同一个插座，换不同算法</h4>
<div class="sock">
  <div class="sk-c">🔌 interface Discount<i>apply(cents)</i></div>
  <div class="sk-p">
    <div class="sk">normal：原价</div>
    <div class="sk">vip：9 折</div>
    <div class="sk future">svip：8 折再减 5 元<i>新增只加一行</i></div>
  </div>
</div>
<div class="pair"><div class="box wrong"><b>⚠ @EventListener 默认同步</b>监听器抛异常 / 变慢<br>下单接口跟着失败 / 变慢</div>
  <div class="box right"><b>✅ 提交后再异步执行</b>@TransactionalEventListener<br>+ @Async</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>多种算法选一个</td><td>策略 Strategy</td><td>校验规则表</td></tr>
  <tr><td>广播通知</td><td>观察者 Observer</td><td>EventEmitter</td></tr>
  <tr><td>流程定死，步骤可换</td><td>模板方法</td><td>生命周期钩子</td></tr>
  <tr><td>层层把关</td><td>责任链</td><td>Koa 中间件</td></tr></table>`,

  165: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">SOLID 五条原则只为一件事：<b>加功能不改老代码，写单测不连数据库</b></div></div>
<div class="meta"><div class="emo">🧱</div><div class="txt">像<b>乐高</b>：每块积木只干一件事，接口统一，换一块不用拆整栋楼。焊死在一起的模型，改一处就得全拆。</div></div>
<h4 class="vt">五层楼，从上往下读</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>S 单一职责</b>一个改动理由</div><div class="fl-r">OrderService 只编排流程<em>写库、通知各自拆出去</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>O 开闭</b>新增而不是修改</div><div class="fl-r">加云闪付 = 加一个 UnionPay 类<em>老代码一行不动</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>L 里氏替换</b>子类能顶替父类</div><div class="fl-r">ReadOnlyRepo 一 save 就抛异常<em>反例：替换进去就崩</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>I 接口隔离</b>接口小而专</div><div class="fl-r">PayChannel / OrderRepo / Notifier<em>不搞 30 个方法的大接口</em></div></div>
  <div class="fl" style="--c:#ff7eb6"><div class="fl-l"><b>D 依赖倒置</b>依赖接口</div><div class="fl-r">构造器注入，单测传内存替身<em>不在类里 new MysqlRepo</em></div></div>
<div class="base"></div></div>
<div class="pair"><div class="box wrong"><b>❌ 重构前</b>if wechat ... else if alipay ...<br>直接写 MySQL、发短信</div>
  <div class="box right"><b>✅ 重构后</b>Map&lt;String, PayChannel&gt; 查表<br>仓库和通知都是注入的接口</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>依赖抽象的原则</td><td>依赖倒置 DIP</td><td>依赖 props 而不是全局变量</td></tr>
  <tr><td>创建权交出去</td><td>控制反转 IoC</td><td>React Context 提供依赖</td></tr>
  <tr><td>从外面传进来</td><td>依赖注入 DI</td><td>通过 props 传入</td></tr>
  <tr><td>测试用的假对象</td><td>测试替身 Test Double</td><td>vi.fn() / msw mock</td></tr></table>`,

  166: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Review 先看<b>对不对、安不安全</b>，再看好不好懂；重构前先用<b>特征测试</b>把老行为钉住</div></div>
<div class="meta"><div class="emo">🩺</div><div class="txt">像<b>体检</b>：先查心脏血压（正确性、安全），再看体态（可读性）；发型乱不乱交给理发店（格式化工具）。</div></div>
<h4 class="vt">一次 Review 按这个顺序看</h4>
<div class="steps">
  <div class="st"><b>1</b><span>正确性：边界、空值、并发、事务</span></div>
  <div class="st"><b>2</b><span>安全：SQL 注入、越权、敏感信息进日志</span></div>
  <div class="st"><b>3</b><span>可读性：命名、嵌套、坏味道</span></div>
  <div class="st"><b>4</b><span>性能和测试：循环里查库？新逻辑有用例吗？</span></div>
  <div class="st ok"><b>✓</b><span>格式交给 Spotless / Prettier，CI 不过不许合</span></div>
</div>
<h4 class="vt">calc() 里藏着的坏味道</h4>
<div class="traps">
  <div class="trap"><code>catch (Exception e) {}</code><b>吞异常</b><span>出错没有任何痕迹</span></div>
  <div class="trap"><code>return null</code><b>埋雷</b><span>调用方忘判空就 NPE</span></div>
  <div class="trap"><code>t * 0.9</code><b>魔法数字</b><span>0.9 是什么？改成 VIP_RATE</span></div>
  <div class="trap"><code>calc(.., true, true)</code><b>布尔参数</b><span>调用处看不懂，改成参数对象</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>不满足就提前返回</td><td>卫语句 Guard Clause</td><td>early return</td></tr>
  <tr><td>先记下老代码的输出</td><td>特征测试</td><td>快照测试 toMatchSnapshot</td></tr>
  <tr><td>代码里让人不舒服的味道</td><td>坏味道 Code Smell</td><td>ESLint 警告</td></tr>
  <tr><td>小问题，不改也能合</td><td>nit</td><td>nit</td></tr></table>`,

  167: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：权限要在<b>检索时</b>就过滤，不能<b>先检索再过滤</b></div></div>
<div class="meta"><div class="emo">📚</div><div class="txt">像<b>图书馆</b>：你只有技术区的借书证，管理员应该只在技术区找书，而不是全馆挑出最好的 3 本，再发现你一本都不能借。</div></div>
<h4 class="vt">bob 只能读 kb-tech：两种做法的 top3</h4>
<div class="arr"><span class="al">相似度</span><i>c1 hr</i><i>c2 hr</i><i>c3 fin</i><i>c4 tech</i><i>c5 tech</i><i>c6 tech</i></div>
<div class="arr"><span class="al">后过滤</span><i class="z">c1 ✗</i><i class="z">c2 ✗</i><i class="z">c3 ✗</i></div>
<div class="arr"><span class="al">前过滤</span><i>c4</i><i>c5</i><i>c6</i></div>
<h4 class="vt">每次请求过三道门</h4>
<div class="gates">
  <div class="gt g-in"><b>请求</b>bob 上传文档到 kb-tech<span>带着 JWT（只有身份）</span></div>
  <div class="gt g-chk"><b>查 kb_member</b>bob 在 kb-tech 是 VIEWER<span>❌ 没有 WRITE，返回 403</span></div>
  <div class="gt g-safe"><b>执行</b>授权 / 撤销时删缓存 key<span>权限变更立即生效</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>按角色给权限</td><td>RBAC</td><td>路由 meta.roles</td></tr>
  <tr><td>某人在某个库上的角色</td><td>资源级授权</td><td>文档协作的分享设置</td></tr>
  <tr><td>检索时带条件</td><td>前置过滤 pre-filter</td><td>接口带查询参数</td></tr>
  <tr><td>方法上写权限表达式</td><td>@PreAuthorize</td><td>路由守卫</td></tr></table>`,

  168: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：能把 Spring 里的<b>每个设计模式</b>对上一个<b>具体的类</b>，这周就过关了</div></div>
<div class="meta"><div class="emo">🗺</div><div class="txt">像背<b>地铁图</b>：只记站名没用，要能说出每站换乘哪条线。只背模式名没用，要能说出它在 Spring 哪个类里。</div></div>
<h4 class="vt">今天约 2 小时，按顺序走</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸默写</b><span>Spring 里 8 个模式</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>做下面的题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>翻第 162～167 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">30'</div><b>模拟面试</b><span>Java 后端八股</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">5'</div><b>记错题</b><span>写周复盘</span></div>
</div>
<h4 class="vt">Spring 里的设计模式（条越长越常考）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">工厂</span><i style="width:80%;--c:#6c8cff"></i><em>BeanFactory</em></div>
  <div class="cup"><span class="cup-n">代理</span><i style="width:95%;--c:#b18cff"></i><em>AOP、@Transactional（最常考）</em></div>
  <div class="cup"><span class="cup-n">模板</span><i style="width:70%;--c:#f5b94a"></i><em>JdbcTemplate、RestTemplate</em></div>
  <div class="cup"><span class="cup-n">观察者</span><i style="width:60%;--c:#3ecf8e"></i><em>ApplicationEvent</em></div>
  <div class="cup"><span class="cup-n">责任链</span><i style="width:65%;--c:#ff7eb6"></i><em>FilterChain、拦截器</em></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>合上书自己回想</td><td>检索练习</td></tr>
  <tr><td>讲给别人听</td><td>费曼学习法</td></tr>
  <tr><td>隔几天再复习一次</td><td>间隔重复</td></tr></table>`,

  169: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">镜像是<b>一层层叠起来</b>的，<b>不常变的放下面</b>，改代码时只重做最上面几层</div></div>
<div class="meta"><div class="emo">🍰</div><div class="txt">像做<b>千层蛋糕</b>：底下的饼皮（依赖）很少换，上面的水果（代码）天天换。换水果只重做顶层，没必要连饼皮一起重烤。</div></div>
<h4 class="vt">正确的层顺序：从下往上叠</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>RUN mvn package</b>编译</div><div class="fl-r">每次改代码都要重做<em>约 30 秒</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>COPY src</b>源码</div><div class="fl-r">天天变<em>放在上面</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>RUN go-offline</b>下载依赖</div><div class="fl-r">pom 不变就命中缓存<em>省下约 150 秒</em></div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>COPY pom.xml</b>依赖清单</div><div class="fl-r">很少变<em>放在下面</em></div></div>
<div class="base"></div></div>
<div class="pair"><div class="box wrong"><b>❌ 先 COPY . .</b>改一行代码<br>依赖重新下载，181 秒</div>
  <div class="box right"><b>✅ 先 COPY pom.xml</b>改一行代码<br>只重新编译，31 秒</div></div>
<h4 class="vt">多阶段构建：最终镜像只带运行要的东西</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">单阶段</span><i style="width:90%;--c:#ff6b6b"></i><em>Maven + JDK + 依赖缓存 + 源码 + jar</em></div>
  <div class="cup"><span class="cup-n">多阶段</span><i style="width:40%;--c:#3ecf8e"></i><em>JRE + jar（体积以你实测为准）</em></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>只读的一层</td><td>镜像层 layer</td><td>一次 git commit</td></tr>
  <tr><td>上次做过就复用</td><td>层缓存</td><td>pnpm store 缓存</td></tr>
  <tr><td>分开编译和运行</td><td>多阶段构建</td><td>构建产物只上传 dist</td></tr>
  <tr><td>不打进镜像的文件</td><td>.dockerignore</td><td>.gitignore</td></tr>
  <tr><td>容器里的 1 号进程</td><td>PID 1</td><td>-</td></tr></table>`,

  170: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">CI 就是：<b>一 push</b>，GitHub 借你一台<b>临时机器</b>，按 yml 自动跑测试和构建</div></div>
<div class="meta"><div class="emo">🔍</div><div class="txt">像工厂<b>流水线质检</b>：每个零件（提交）进来都要过检测台，有一台检测不合格，后面的包装、发货全部停下。</div></div>
<h4 class="vt">一次 main 分支 push 走这条线</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📤</div><b>push</b><span>on: push</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🧪</div><b>lint + test</b><span>并行</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">📦</div><b>build</b><span>needs 都成功</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🚀</div><b>deploy</b><span>if: main</span></div>
</div>
<h4 class="vt">matrix：一个 job 复制成多份</h4>
<div class="tree">
  <div class="tn top">🧪 test<i>matrix: java [17, 21]</i></div>
  <div class="tk">
    <div class="tn">☕ test(java=17)<i>一台机器</i></div>
    <div class="tn">☕ test(java=21)<i>另一台机器，并行</i></div>
    <div class="tn shared">💾 缓存 maven-&lt;pom 哈希&gt;<i>pom 不变就命中</i></div>
  </div>
</div>
<div class="traps">
  <div class="trap"><code>任一组合失败</code><b>下游 skipped</b><span>build、deploy 都不跑</span></div>
  <div class="trap"><code>fork 来的 PR</code><b>拿不到 secrets</b><span>防止别人偷密钥</span></div>
  <div class="trap"><code>main 读 feature 缓存</code><b>读不到</b><span>只能读自己和默认分支的</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一份流水线配置</td><td>workflow</td><td>package.json 的 scripts</td></tr>
  <tr><td>一台机器上的一组步骤</td><td>job</td><td>-</td></tr>
  <tr><td>等别人做完再开始</td><td>needs</td><td>npm-run-all 的串行</td></tr>
  <tr><td>按参数复制多份</td><td>matrix</td><td>多浏览器兼容测试</td></tr>
  <tr><td>加密的密钥</td><td>secrets</td><td>Vercel 环境变量</td></tr></table>`,

  171: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Nginx 是项目的<b>大门</b>：静态文件自己发，<b>/api 转给后端</b>，选哪条规则有<b>固定优先级</b></div></div>
<div class="meta"><div class="emo">🏨</div><div class="txt">像酒店<b>前台</b>：报出准确房号直接领过去（=）；说"去 VIP 区"不再多问（^~）；其他客人先看有没有特殊要求（正则），没有就按最接近的楼层安排。</div></div>
<h4 class="vt">location 按这个顺序选</h4>
<div class="steps">
  <div class="st"><b>1</b><span>= 精确匹配：/login 命中就结束</span></div>
  <div class="st"><b>2</b><span>找最长前缀；如果它带 ^~，直接用，不看正则</span></div>
  <div class="st"><b>3</b><span>按配置顺序试正则 ~ / ~*，第一个命中的胜出</span></div>
  <div class="st ok"><b>4</b><span>正则都没中，用第 2 步的最长前缀</span></div>
</div>
<h4 class="vt">三个上线必踩的坑</h4>
<div class="traps">
  <div class="trap"><code>/api/report.js</code><b>被正则抢走</b><span>前缀加 ^~ 才不会被 ~* \\.js$ 截胡</span></div>
  <div class="trap"><code>proxy_pass http://java:8080/</code><b>前缀被替换</b><span>/api/users → /users；不带 / 则原样拼接</span></div>
  <div class="trap"><code>SSE 流式接口</code><b>一次性吐出</b><span>proxy_buffering off，读超时加大</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ SPA 刷新 /chat/123</b>服务器上没这个文件 → 404</div>
  <div class="box right"><b>✅ try_files</b>$uri $uri/ /index.html<br>交给前端路由</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>替后端接客</td><td>反向代理</td><td>Vite 的 server.proxy</td></tr>
  <tr><td>后端服务器组</td><td>upstream</td><td>-</td></tr>
  <tr><td>按路径选规则</td><td>location</td><td>路由表</td></tr>
  <tr><td>找不到就回退</td><td>try_files</td><td>history 模式的 fallback</td></tr>
  <tr><td>强制只走 HTTPS</td><td>HSTS</td><td>-</td></tr></table>`,

  172: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">看<b>p99</b> 别看平均；告警要<b>持续一段时间</b>才发，短暂抖动不吵人</div></div>
<div class="meta"><div class="emo">🌡</div><div class="txt">像<b>量体温</b>：全班平均 36.8℃ 看着正常，但有一个人 39℃。告警也一样，烧了 10 秒就退的不用叫医生，持续烧才叫。</div></div>
<h4 class="vt">1000 个请求落进耗时桶（今天代码的数据）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">≤0.1s</span><i style="width:60%;--c:#3ecf8e"></i><em>600 个</em></div>
  <div class="cup"><span class="cup-n">≤0.3s</span><i style="width:30%;--c:#6c8cff"></i><em>300 个</em></div>
  <div class="cup"><span class="cup-n">≤1s</span><i style="width:8%;--c:#f5b94a"></i><em>80 个</em></div>
  <div class="cup"><span class="cup-n">≤5s</span><i style="width:2%;--c:#ff6b6b"></i><em>20 个，3 秒，平均值看不出来</em></div>
</div>
<div class="duo">
  <div class="side a"><h4>📊 平均耗时</h4><div class="sr">0.214 秒</div><div class="sr ok">看着很健康</div><div class="sr bad">被大量快请求稀释</div></div>
  <div class="side b"><h4>🎯 p99 耗时</h4><div class="sr">3.0 秒（落在 1～5 秒桶）</div><div class="sr">把最慢那批用户暴露出来</div><div class="sr ok">告警和 SLO 看它</div></div>
</div>
<h4 class="vt">告警状态机：for: 30s，每 15 秒评估</h4>
<div class="traps">
  <div class="trap ok"><code>错误率 2%</code><b>inactive</b><span>没超阈值</span></div>
  <div class="trap"><code>8% → 9%</code><b>pending</b><span>超了，但还没持续 30 秒</span></div>
  <div class="trap"><code>10%</code><b>firing</b><span>持续够了，发告警</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>只增不减的计数</td><td>Counter</td><td>PV 累计</td></tr>
  <tr><td>当前值</td><td>Gauge</td><td>在线人数</td></tr>
  <tr><td>按耗时分桶</td><td>Histogram</td><td>Web Vitals 分布图</td></tr>
  <tr><td>最慢 1% 的耗时</td><td>p99</td><td>LCP 的 p75</td></tr>
  <tr><td>每秒增速</td><td>rate()</td><td>-</td></tr></table>`,

  173: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">K8s 只要你说<b>想要什么</b>，控制器<b>不停对比、自动补齐</b>，挂了也会自己拉起来</div></div>
<div class="meta"><div class="emo">❄</div><div class="txt">像<b>空调恒温</b>：你只设 26℃（期望状态），空调不停测室温（实际状态），高了制冷、低了停机。你不用自己按开关。</div></div>
<h4 class="vt">谁装着谁</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>Deployment</b>期望：5 个 v2 副本<i>≈ PM2 配置文件</i></div>
  <div class="nb n2"><div class="nl"><b>ReplicaSet</b>每个版本一个，负责维持数量<i>-</i></div>
    <div class="nb n3"><div class="nl"><b>Pod</b>真正跑容器的地方<i>≈ 一个 Node 进程</i></div></div></div></div></div>
<h4 class="vt">控制循环每一轮做三件事</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">👀</div><b>观察</b><span>实际有几个 Pod</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">⚖</div><b>对比</b><span>和 spec 差多少</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🔧</div><b>动作</b><span>建 / 删一步</span></div>
</div>
<h4 class="vt">滚动更新 maxSurge=1、maxUnavailable=0</h4>
<div class="arr"><span class="al">第1轮</span><i>v1</i><i>v1</i><i>v1</i><i>v1</i><i>v1</i><i class="z">v2 起</i></div>
<div class="arr"><span class="al">第3轮</span><i>v1</i><i>v1</i><i>v1</i><i>v2</i><i>v2</i><i class="z">v2 起</i></div>
<div class="arr"><span class="al">第6轮</span><i>v2</i><i>v2</i><i>v2</i><i>v2</i><i>v2</i></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>能不能接流量</td><td>readinessProbe</td><td>-</td></tr>
  <tr><td>要不要重启</td><td>livenessProbe</td><td>PM2 自动重启</td></tr>
  <tr><td>固定访问地址</td><td>Service</td><td>Nginx upstream</td></tr>
  <tr><td>集群大门</td><td>Ingress</td><td>Nginx server</td></tr>
  <tr><td>内存超限被杀</td><td>OOMKilled</td><td>浏览器标签页崩溃</td></tr></table>`,

  174: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：一条 <b>docker compose up</b> 拉起全部服务，<b>等数据库健康</b>了后端才启动</div></div>
<div class="meta"><div class="emo">🍽</div><div class="txt">像餐厅<b>开门营业</b>：厨房火还没点着（MySQL 在初始化）就让服务员接单，客人只会等到饿。要等厨房说"好了"再开门。</div></div>
<h4 class="vt">按健康检查依次启动</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🐬</div><b>mysql</b><span>3 秒后 healthy</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">⚡</div><b>redis</b><span>1 秒后 healthy</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">☕</div><b>api</b><span>两者都 healthy 才启动</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">▲</div><b>bff</b><span>api healthy 才启动</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ depends_on: [mysql]</b>只等容器启动<br>api 连不上库，重启 3 次</div>
  <div class="box right"><b>✅ condition: service_healthy</b>等 mysqladmin ping 通过<br>api 一次启动成功</div></div>
<div class="gates">
  <div class="gt g-in"><b>git push</b>触发 GitHub Actions<span>PR 和 main 都触发</span></div>
  <div class="gt g-chk"><b>test</b>mvn verify + pnpm build<span>❌ 失败就停，不构建镜像</span></div>
  <div class="gt g-safe"><b>image</b>只在 main 构建推送<span>tag 用 commit SHA</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>多个容器一起编排</td><td>docker compose</td><td>pnpm workspace 一键 dev</td></tr>
  <tr><td>服务可用了吗</td><td>healthcheck</td><td>-</td></tr>
  <tr><td>启动宽限期</td><td>start_period</td><td>-</td></tr>
  <tr><td>容器删了数据还在</td><td>volume 数据卷</td><td>localStorage 持久化</td></tr>
  <tr><td>密码放这里不进 Git</td><td>.env</td><td>.env.local</td></tr></table>`,

  175: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：能把 <b>git push → 上线 → 告警 → 回滚</b>一口气讲完，这周就过关了</div></div>
<div class="meta"><div class="emo">📮</div><div class="txt">像<b>寄快递</b>：打包（镜像）、过安检（CI）、运输（部署）、签收（流量进来）、全程追踪（监控），哪一站出问题都要能说清楚。</div></div>
<h4 class="vt">本周的完整链路</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🧪</div><b>CI</b><span>Actions 测试</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">📦</div><b>镜像</b><span>多阶段 + SHA tag</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">☸</div><b>K8s</b><span>滚动更新 + 探针</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🚪</div><b>Nginx</b><span>HTTPS + 反代</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">📈</div><b>监控</b><span>p99 + 告警</span></div>
</div>
<div class="traps">
  <div class="trap"><code>proxy_pass 末尾 /</code><b>路径变了</b><span>前缀被替换</span></div>
  <div class="trap"><code>liveness 查数据库</code><b>雪崩</b><span>依赖检查放 readiness</span></div>
  <div class="trap"><code>depends_on 短写法</code><b>不等健康</b><span>加 condition: service_healthy</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>合上书自己回想</td><td>检索练习</td></tr>
  <tr><td>讲给别人听</td><td>费曼学习法</td></tr>
  <tr><td>隔几天再复习一次</td><td>间隔重复</td></tr></table>`,

});
