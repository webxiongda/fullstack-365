// 第 11～21 天（第 2～3 周）。所有 verified: true 的代码在 JDK 21 / Node 24 上实际运行过，output 为真实输出。
Object.assign(window.DAYS, {
  11: {
    goal: "能按包组织代码，说清 4 种访问修饰符的可见范围，会用 import / import static",
    why: "Spring 项目靠包结构分层（controller / service / mapper）；\"protected 和默认权限的区别\"是一面常考的细节题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>反射</td><td>程序运行时查看、操作类的字段和方法，类似 JS 的 Object.keys + Reflect</td></tr>
<tr><td>throws Exception</td><td>声明方法可能抛出受检异常，调用方必须处理；第 29 天细讲</td></tr>
<tr><td>Spring / Bean</td><td>Java 后端主流框架；Bean 是它帮你创建并管理的对象，第 7 周开始学</td></tr>
<tr><td>Bean 扫描</td><td>Spring 启动时按包路径找带注解的类并自动创建，类似 Next.js 按目录扫路由</td></tr>
<tr><td>module-info / exports</td><td>Java 9 的模块声明，exports 决定哪些包对外可见，类似 package.json 的 exports</td></tr>
</table>
<p><b>结论</b>：包（package）是 Java 的命名空间 + 目录结构；访问修饰符决定"谁能看见"；import 只是让你少写包名，<b>不会加载或打包任何东西</b>。</p>
<p><b>1. 包</b></p>
<ul>
<li>写在文件第一行：<code>package com.bear.shop;</code>，按惯例用<b>倒置域名</b>，避免和别人重名。</li>
<li>包名必须和目录对应：<code>com/bear/shop/Order.java</code>。类的<b>全限定名</b>是 <code>com.bear.shop.Order</code>。</li>
<li>前端类比：包 ≈ npm scope + 文件夹路径，全限定名 ≈ <code>@bear/shop/Order</code>。</li>
</ul>
<p><b>2. import 和 ES import 完全不是一回事</b></p>
<table>
<tr><th></th><th>Java import</th><th>ES import</th></tr>
<tr><td>作用</td><td>编译期的"简写"，告诉编译器 Order 指哪个类</td><td>运行时加载模块、执行模块代码</td></tr>
<tr><td>副作用</td><td>没有</td><td>有（模块顶层代码会执行）</td></tr>
<tr><td>默认导入</td><td><code>java.lang</code> 包（String、Math、Integer）</td><td>无</td></tr>
</table>
<ul>
<li><code>import java.util.*;</code> 只导入 java.util 下的类，<b>不包含子包</b>（java.util.concurrent 还要单独导）。</li>
<li><code>import static java.lang.Math.max;</code> 静态导入，之后直接写 <code>max(3, 7)</code>。测试里常见：<code>import static org.junit.jupiter.api.Assertions.*;</code>。</li>
<li>两个包里有同名类（<code>java.util.Date</code> 和 <code>java.sql.Date</code>）同时要用时，只能 import 一个，另一个写全名。</li>
</ul>
<p><b>3. 四种访问修饰符</b>（从宽到窄）</p>
<table>
<tr><th>修饰符</th><th>同一个类</th><th>同一个包</th><th>不同包的子类</th><th>任何地方</th></tr>
<tr><td><b>public</b></td><td>✅</td><td>✅</td><td>✅</td><td>✅</td></tr>
<tr><td><b>protected</b></td><td>✅</td><td>✅</td><td>✅</td><td>❌</td></tr>
<tr><td>不写（default / 包私有）</td><td>✅</td><td>✅</td><td>❌</td><td>❌</td></tr>
<tr><td><b>private</b></td><td>✅</td><td>❌</td><td>❌</td><td>❌</td></tr>
</table>
<ul>
<li><b>坑 1</b>：Java 的 protected <b>同包也能访问</b>，比 TS 的 protected 宽。</li>
<li><b>坑 2</b>：不写修饰符不等于 public，而是"包私有"。TS 里不写默认是 public。</li>
<li>顶层类只能是 public 或包私有；一个 .java 文件最多一个 public 类，且必须和文件名相同。</li>
<li>经验做法：字段一律 private，对外的方法 public，只给本包用的工具类用包私有，把"可见范围"压到最小。</li>
</ul>
<p><b>4. Spring 项目里的包结构</b></p>
<pre>com.bear.kb
├── controller   // 接收请求
├── service      // 业务逻辑
├── mapper       // 数据库访问
├── entity / dto // 数据对象
└── KbApplication.java  // 启动类放在最外层，Spring 只扫描它所在包及子包</pre>
<p>启动类放错位置导致 Bean 扫描不到，是 Spring 新手最常见的坑之一，原因就是这里的包规则。Spring 第 7 周才学，今天先记住"只扫描启动类所在包及子包"这条规则即可。</p>
<p><b>补充</b>：Java 9 的模块系统（module-info.java）在包之上又加了一层：public 类所在的包没有 <code>exports</code>，别的模块照样访问不了。日常业务开发很少用到，知道有这回事即可。</p>
<p><b>面试这样答：</b>Java 有 4 种访问级别：private 只在本类可见；不写修饰符是包私有，同包可见；protected 在包私有基础上再加上不同包的子类；public 处处可见。设计时遵循最小可见原则，字段 private、通过方法暴露。包是命名空间，按倒置域名命名并和目录对应；import 只是编译期的名字简写，不会加载类，java.lang 默认导入。</p>`,
    code: { file: "Access.java", verified: true, src: "// 单文件也能声明包：类的全名就变成 com.bear.shop.Access\npackage com.bear.shop;\n\nimport java.lang.reflect.Modifier;\nimport java.util.*;                       // 通配导入：只导入 java.util 下的类，不含子包\nimport static java.lang.Math.max;         // 静态导入：直接写 max(...)\n\npublic class Access {\n    public static void main(String[] args) throws Exception {\n        Product p = new Product();\n        System.out.println(p.name + \" 库存 \" + p.stock + \" 售价 \" + p.priceCents);\n        // System.out.println(p.costCents); // 编译错误：costCents has private access in Product\n        System.out.println(\"毛利 \" + p.profitCents());\n\n        // 类的全限定名 = 包名 + 类名\n        System.out.println(Access.class.getName());\n        System.out.println(Product.class.getPackageName());\n\n        // 用反射把 4 个字段的修饰符打印出来（包私有打印为空，这里补成 default）\n        for (String f : List.of(\"name\", \"stock\", \"priceCents\", \"costCents\")) {\n            String m = Modifier.toString(Product.class.getDeclaredField(f).getModifiers());\n            System.out.println(f + \" -> \" + (m.isEmpty() ? \"default\" : m));\n        }\n\n        // 两个包里都有 Date：同时用时 import 只能导一个，另一个必须写全名\n        System.out.println(java.util.Date.class.getName() + \" vs \" + java.sql.Date.class.getName());\n        System.out.println(max(3, 7));\n    }\n}\n\n// 同一个文件里的非 public 顶层类 = 同一个包里的另一个类\n// 注意：java Xxx.java 运行时会找文件里第一个类的 main，所以 public 类要放最前面\nclass Product {\n    public String name = \"键盘\";          // 任何地方都能访问\n    protected int stock = 5;              // 同包 + 子类\n    long priceCents = 19_900;             // 不写修饰符 = 包私有（同包可见）\n    private long costCents = 12_000;      // 只有 Product 自己能访问\n\n    // 对外只暴露\"毛利\"，成本价这种敏感数据藏起来\n    public long profitCents() { return priceCents - costCents; }\n}", run: "java Access.java", output: "键盘 库存 5 售价 19900\n毛利 7900\ncom.bear.shop.Access\ncom.bear.shop\nname -> public\nstock -> protected\npriceCents -> default\ncostCents -> private\njava.util.Date vs java.sql.Date\n7" },
    quiz: [
      { code: "// 都在包 com.bear.shop 里\nclass Product { protected int stock = 5; }\n// 同包的 Access 类里写：\nSystem.out.println(new Product().stock);", opts: ["编译错误，protected 只有子类能访问","正常输出 5"], ans: 1, explain: "Java 的 protected 包含同包访问权限，这一点和 TS 不一样。" },
      { code: "class A { int x; }\n// 字段 x 不写修饰符，不同包的类能访问 x 吗？", opts: ["能，默认就是 public","不能，默认是包私有","只有子类能"], ans: 1, explain: "不写修饰符是包私有（default），只有同一个包里的类能访问。" },
      { code: "import java.util.*;\n// 下面这行能直接用吗？\nConcurrentHashMap<String, Integer> m = new ConcurrentHashMap<>();", opts: ["能，* 包含所有子包","不能，还要 import java.util.concurrent.*"], ans: 1, explain: "通配导入只到当前包这一层，不包含子包。" },
      { code: "一个 Order.java 文件里能写两个 public class 吗？", opts: ["能","不能，最多一个且名字必须是 Order"], ans: 1, explain: "一个源文件最多一个 public 顶层类，且类名和文件名一致。" },
    ],
    recall: [
      ["4 种访问修饰符的可见范围？","private 本类；default 同包；protected 同包 + 不同包子类；public 所有地方。"],
      ["Java 的 import 和 JS 的 import 有什么不同？","Java import 只是编译期的名字简写，不加载、不执行任何代码；java.lang 默认导入。"],
      ["Spring Boot 启动类为什么要放在最外层包？","默认只扫描启动类所在包及其子包，放在里层会导致其他包的 Bean 扫描不到。"],
    ],
    task: `在 <code>~/java-365/day11/</code> 按目录建 <code>com/bear/bank/Account.java</code>（第 8 天的账户类，加上 package 声明）和 <code>com/bear/app/Main.java</code>。① Main 里调用 Account 的 public 方法；② 故意访问一个包私有字段，记下编译器报错原文；③ 在项目根目录执行 <code>javac -d out com/bear/bank/Account.java com/bear/app/Main.java</code> 和 <code>java -cp out com.bear.app.Main</code> 跑通。交付：两个文件 + 报错截图。`,
    ai: "我今天学了 Java 的包和访问修饰符。请你扮演面试官，给我 3 段\"不同包、不同修饰符\"的代码片段，让我判断能不能编译通过并说原因。一次给一段，我答完你再点评，不要提前公布答案。",
  },

  12: {
    goal: "会正确重写 equals / hashCode / toString，说清\"为什么必须一起重写\"",
    why: "对象放进 HashMap / HashSet 的行为全靠这两个方法；\"重写 equals 为什么要重写 hashCode\"是 Java 面试前 10 的高频题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>桶 bucket</td><td>HashMap 内部数组的一个格子；用 hashCode 算出下标决定放哪格，同格元素串成链表</td></tr>
<tr><td>哈希冲突</td><td>不同对象算出同一个桶，正常现象，桶里再用 equals 逐个比</td></tr>
<tr><td>getClass()</td><td>返回对象运行时的真实类，类似 obj.constructor</td></tr>
<tr><td>Lombok</td><td>编译期自动生成 getter、equals 等样板代码的注解库</td></tr>
</table>
<p><b>结论</b>：equals 判断"内容是否相等"，hashCode 决定"放进哪个桶"。两个相等的对象必须有相同的 hashCode，否则 HashMap / HashSet 会找错桶。</p>
<p><b>1. Object 是所有类的祖先</b>，每个对象都有这些方法：</p>
<table>
<tr><th>方法</th><th>默认行为</th><th>是否常重写</th></tr>
<tr><td><code>equals(Object)</code></td><td>就是 <code>==</code>，比地址</td><td>值对象要重写</td></tr>
<tr><td><code>hashCode()</code></td><td>根据对象身份生成，每个对象一般不同</td><td>和 equals 一起重写</td></tr>
<tr><td><code>toString()</code></td><td><code>类名@十六进制哈希</code></td><td>为了日志好看，常重写</td></tr>
<tr><td><code>getClass()</code></td><td>返回运行时类型</td><td>final，不能重写</td></tr>
<tr><td><code>wait / notify</code></td><td>线程协作（第 19 周讲）</td><td>final</td></tr>
<tr><td><code>clone / finalize</code></td><td>浅拷贝 / 回收前回调</td><td>基本不用，finalize 已废弃</td></tr>
</table>
<p><b>2. equals 的约定</b>（违反了集合类就会出怪 bug）</p>
<ul>
<li>自反：<code>x.equals(x)</code> 为 true；对称：x 等于 y，则 y 等于 x；传递：x=y、y=z，则 x=z。</li>
<li>一致：对象没变，多次调用结果不变；非空：<code>x.equals(null)</code> 必须返回 false，不能抛异常。</li>
</ul>
<p><b>3. hashCode 的约定</b></p>
<ul>
<li>equals 为 true 的两个对象，hashCode <b>必须相同</b>。</li>
<li>hashCode 相同，equals 不一定为 true（这叫哈希冲突，正常现象）。</li>
</ul>
<p><b>4. 为什么必须一起重写</b>：HashMap 查找分两步，<b>先用 hashCode 定位桶，再在桶里用 equals 逐个比</b>。只重写 equals 时，两个"相等"的对象 hashCode 不同，落到不同的桶，第二步根本走不到。示例里 <code>half.contains(new HalfUser(1))</code> 返回 false 就是这个原因。</p>
<p><b>5. 标准写法</b></p>
<pre>@Override public boolean equals(Object o) {
    if (this == o) return true;
    if (o == null || getClass() != o.getClass()) return false;
    User u = (User) o;
    return id == u.id &amp;&amp; Objects.equals(name, u.name);
}
@Override public int hashCode() { return Objects.hash(id, name); }</pre>
<ul>
<li>equals 和 hashCode <b>用同一组字段</b>。</li>
<li><code>getClass() !=</code> 比 <code>instanceof</code> 更严格，能避免父子类之间的对称性问题：instanceof 对子类也返回 true，于是 <code>父.equals(子)</code> 可能为 true，而子类重写的 equals 要求对方也是子类，<code>子.equals(父)</code> 为 false，违反"对称"。类是 final 或 record 时没有子类，用 instanceof 也没问题。</li>
<li>实际项目里交给 IDE 生成、用 record，或 Lombok 的 <code>@EqualsAndHashCode</code> / <code>@Data</code>。</li>
</ul>
<p><b>6. 两个线上坑</b></p>
<ul>
<li><b>可变字段当 key</b>：对象放进 HashSet 后又改了参与 hashCode 的字段，再也 <code>contains</code> 不到，也 remove 不掉，相当于内存泄漏。做 key 的对象最好不可变（第 19 天）。</li>
<li><b>toString 打印敏感信息</b>：密码、手机号、Token 进了日志。toString 里要脱敏或排除。</li>
</ul>
<p><b>前端类比</b>：JS 的 Map / Set 只按引用判断 key，没有 equals 协议，所以 <code>new Set([{id:1},{id:1}]).size</code> 是 2；想按内容比要自己转成字符串 key 或用 lodash 的 isEqual。Java 把"按内容比较"做成了语言约定。</p>
<p><b>面试这样答：</b>Object 默认的 equals 就是 == 比地址。重写 equals 必须同时重写 hashCode，因为约定要求 equals 相等的对象 hashCode 必须相同。HashMap 先按 hashCode 找桶、再用 equals 比较，只重写 equals 会让相等的对象落进不同的桶，导致 get / contains 找不到、Set 去重失效。写法上两者用同一组字段，用 Objects.equals 和 Objects.hash，做 key 的对象最好不可变。</p>`,
    code: { file: "ObjectDemo.java", verified: true, src: "import java.util.*;\n\npublic class ObjectDemo {\n    // ① 什么都不重写：equals 比地址，toString 是\"类名@哈希\"\n    static class RawUser {\n        final long id; final String name;\n        RawUser(long id, String name) { this.id = id; this.name = name; }\n    }\n\n    // ② 只重写 equals，忘了 hashCode：HashSet / HashMap 会出错\n    static class HalfUser {\n        final long id;\n        HalfUser(long id) { this.id = id; }\n        @Override public boolean equals(Object o) {\n            return o instanceof HalfUser h && h.id == id;\n        }\n    }\n\n    // ③ 正确写法：equals + hashCode + toString 一起重写，用同一组字段\n    static class User {\n        final long id; final String name;\n        User(long id, String name) { this.id = id; this.name = name; }\n        @Override public boolean equals(Object o) {\n            if (this == o) return true;                       // 同一个对象，直接相等\n            if (o == null || getClass() != o.getClass()) return false;\n            User u = (User) o;\n            return id == u.id && Objects.equals(name, u.name); // name 可能为 null，用 Objects.equals\n        }\n        @Override public int hashCode() { return Objects.hash(id, name); }\n        @Override public String toString() { return \"User{id=\" + id + \", name=\" + name + \"}\"; }\n    }\n\n    public static void main(String[] args) {\n        RawUser r1 = new RawUser(1, \"Bear\"), r2 = new RawUser(1, \"Bear\");\n        String s = r1.toString();\n        System.out.println(s.substring(0, s.indexOf('@')) + \"@...\");  // 哈希值每次不同，只打印前缀\n        System.out.println(r1.equals(r2));\n\n        Set<HalfUser> half = new HashSet<>(List.of(new HalfUser(1)));\n        System.out.println(new HalfUser(1).equals(new HalfUser(1)));\n        System.out.println(half.contains(new HalfUser(1)));          // hashCode 不同，找错了桶\n\n        User u1 = new User(1, \"Bear\"), u2 = new User(1, \"Bear\");\n        System.out.println(u1.equals(u2) + \" \" + (u1.hashCode() == u2.hashCode()));\n        Set<User> set = new HashSet<>(List.of(u1));\n        set.add(u2);\n        System.out.println(set.size() + \" \" + set);\n\n        Map<User, String> roles = new HashMap<>();\n        roles.put(u1, \"admin\");\n        System.out.println(roles.get(new User(1, \"Bear\")));\n        System.out.println(u1.equals(null) + \" \" + Objects.equals(null, null));\n    }\n}", run: "java ObjectDemo.java", output: "ObjectDemo$RawUser@...\nfalse\ntrue\nfalse\ntrue true\n1 [User{id=1, name=Bear}]\nadmin\nfalse true" },
    quiz: [
      { code: "class P { int x; P(int x){this.x=x;} }   // 没重写任何方法\nSystem.out.println(new P(1).equals(new P(1)));", opts: ["true","false"], ans: 1, explain: "没重写时 equals 就是 ==，两个 new 出来的对象地址不同。" },
      { code: "两个对象 hashCode 相同，equals 一定为 true 吗？", opts: ["一定","不一定，可能是哈希冲突"], ans: 1, explain: "约定只要求\"equals 相等 → hashCode 相等\"，反过来不成立。" },
      { code: "// 这里的 User 是可变版本：name 没有 final，可以修改\n// User 正确重写了 equals/hashCode，字段 name 参与计算\n// 下面通常输出什么？\nSet<User> set = new HashSet<>();\nUser u = new User(1, \"Bear\");\nset.add(u);\nu.name = \"Panda\";\nSystem.out.println(set.contains(u));", opts: ["true","false"], ans: 1, explain: "改了参与 hashCode 的字段，hashCode 变了，去新桶里找不到原来那个元素。只有新旧 hashCode 碰巧完全相同时才可能找到，概率极低，所以说\"通常\"是 false。" },
      { code: "x.equals(null) 按约定应该怎样？", opts: ["返回 false","抛出 NullPointerException","返回 true"], ans: 0, explain: "非空性约定：任何非 null 的 x，x.equals(null) 都返回 false。" },
    ],
    recall: [
      ["为什么重写 equals 必须重写 hashCode？","HashMap 先用 hashCode 找桶再用 equals 比；只重写 equals，相等对象落进不同桶，查找和去重都失效。"],
      ["equals 和 hashCode 的约定？","equals 相等则 hashCode 必须相等；hashCode 相等 equals 不一定相等。"],
      ["Object 默认的 toString 输出什么？","类名@十六进制哈希码，没有业务含义，所以一般重写。"],
    ],
    task: `写 <code>Sku.java</code>：类 <code>Sku</code> 有 <code>String code</code> 和 <code>String color</code>，规定 code 和 color 都相同才算同一个商品。① 先只重写 equals，放进 <code>HashSet</code> 两个内容相同的对象，打印 size；② 再补上 hashCode，重新打印；③ 重写 toString，输出 <code>Sku{code=..., color=...}</code>。交付：代码 + 两次 size 的输出。`,
    ai: "我今天学了 equals 和 hashCode。请用追问的方式考我：先问我\"HashMap 的 get 是怎么找到元素的\"，再根据我的回答一步步追问到\"为什么必须一起重写\"和\"可变对象做 key 的问题\"。每次只问一个问题，不要直接给答案。",
  },

  13: {
    goal: "项目日 M2：用 Next.js 做出对话页面，支持流式渲染、停止生成和 Markdown 显示",
    why: "这是能拿出来演示的第一个页面；\"流式输出怎么做、怎么取消\"是 AI 应用岗必问的工程题，你的前端经验在这里是加分项",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Token</td><td>大模型计量文本的单位，一个汉字约 1～2 个 token，按输入 + 输出 token 数计费</td></tr>
<tr><td>提示注入</td><td>Prompt Injection：在输入或网页里藏指令诱导模型干坏事，类似 SQL 注入</td></tr>
<tr><td>TransformStream</td><td>Web Streams 里"边读边改"的管道，读进一块、加工后写出一块</td></tr>
<tr><td>AbortController</td><td>取消异步请求的开关，abort() 后传了它 signal 的 fetch 会中断</td></tr>
</table>
<p>今天是<b>项目日（3 小时）</b>，把 M1 的命令行脚本变成 Web 页面。架构是：<b>浏览器 → Next.js Route Handler → 大模型</b>，Key 只在服务端。</p>
<p><b>第 1 步：建项目（15 分钟）</b></p>
<ul>
<li><code>npx create-next-app@latest ai-kb --ts --app</code>，或者直接在 M1 的仓库里初始化。</li>
<li>把 M1 的 SSE 解析逻辑抽到 <code>lib/sse.ts</code>，后面服务端复用。</li>
<li>坑：Next.js 版本迭代快，写代码前先看 <code>node_modules/next/dist/docs/</code> 里的 Route Handler 文档。</li>
</ul>
<p><b>第 2 步：Route Handler 转发流（40 分钟）</b></p>
<pre>// app/api/chat/route.ts
export async function POST(req: Request) {
  const { messages } = await req.json()
  const upstream = await fetch(process.env.LLM_BASE_URL + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.LLM_API_KEY },
    body: JSON.stringify({ model: process.env.LLM_MODEL, messages, stream: true }),
    signal: req.signal, // 浏览器断开 → 上游请求也取消
  })
  if (!upstream.ok || !upstream.body) return new Response('上游错误', { status: 502 })
  return new Response(upstream.body.pipeThrough(sseToText()), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' },
  })
}</pre>
<ul>
<li>关键点：<b>直接返回流</b>，不要 <code>await upstream.text()</code>，否则就变成等全部生成完才返回。</li>
<li><code>sseToText()</code> 是一个 TransformStream：按行拼接、解析 <code>data:</code>、只往下游写文本增量（见下方代码 Demo）。</li>
<li>坑：Key 只能用不带 <code>NEXT_PUBLIC_</code> 前缀的环境变量，带了会被打包进前端。</li>
</ul>
<p><b>第 3 步：前端逐块渲染（40 分钟）</b></p>
<ul>
<li>页面加 <code>'use client'</code>，<code>fetch('/api/chat')</code> 后用 <code>res.body.getReader()</code> 循环 <code>read()</code>，用 <code>TextDecoder</code> 的 <code>stream: true</code> 解码。</li>
<li>更新最后一条助手消息时用<b>函数式更新</b> <code>setMessages(prev =&gt; ...)</code>，避免闭包拿到旧的 state。</li>
<li>坑：每个字都 setState 会很频繁，可以用 <code>requestAnimationFrame</code> 合并成每帧一次。</li>
</ul>
<p><b>第 4 步：停止生成（30 分钟）</b></p>
<ul>
<li><code>const ctrlRef = useRef&lt;AbortController | null&gt;(null)</code>，发请求时 <code>new AbortController()</code> 并把 <code>signal</code> 传给 fetch，点"停止"时 <code>abort()</code>。</li>
<li><code>abort()</code> 不传参数时，fetch / read 抛出名为 <code>AbortError</code> 的 DOMException；传了原因（如下方 Demo 的 <code>abort(new Error('用户停止'))</code>），抛出的就是这个原因对象本身。所以判断"是不是用户停止"最稳的是看 <code>ctrl.signal.aborted</code>，不要只比较 <code>e.name</code>。这是<b>用户主动行为</b>，不能当成错误弹窗，已生成的文字要保留。</li>
<li>服务端因为把 <code>req.signal</code> 传给了上游 fetch，上游也会停止，不再消耗 Token。</li>
</ul>
<p><b>第 5 步：Markdown 渲染 + 防 XSS（30 分钟）</b></p>
<ul>
<li>用 <code>react-markdown</code> + <code>remark-gfm</code>，代码块用 <code>rehype-highlight</code> 或 Shiki。</li>
<li>react-markdown 默认不渲染原始 HTML，<b>不要</b>为了方便加 <code>rehype-raw</code>，更不要用 <code>dangerouslySetInnerHTML</code>：模型输出等同于用户输入，可能被提示注入塞进 <code>&lt;img onerror&gt;</code>。</li>
</ul>
<p><b>第 6 步：交互细节（20 分钟）</b></p>
<ul>
<li>生成中禁用发送按钮，防止连点出两个请求；空输入不提交；新内容到来时自动滚到底部（用户手动上滑时暂停自动滚动）。</li>
<li>错误兜底：502、网络断开、超过 60 秒无数据时显示"生成失败，点击重试"。</li>
</ul>
<p><b>第 7 步：自测（15 分钟）</b>：空输入、快速双击发送、生成到一半点停止、生成中刷新页面、断网、让模型输出带 <code>&lt;script&gt;</code> 的文本，确认页面都不出错。</p>
<p>面试讲法：前端用 ReadableStream 逐块读取，停止生成用 AbortController，同时取消前端读取和服务端上游请求；模型输出按不可信内容处理，Markdown 渲染时禁用原始 HTML。</p>`,
    code: { file: "stop.mjs", verified: true, src: "// 本地模拟 M2 的完整链路：上游大模型(SSE) → Route Handler(转成纯文本流) → 前端逐块渲染 + 停止生成\n// 零依赖：node stop.mjs\nconst enc = new TextEncoder()\n\n// ① 假的上游大模型：SSE 数据被故意切成半行，模拟网络分包；监听 signal 实现取消\nfunction fakeLLM(signal) {\n  const text = '流式输出用SSE协议，停止生成用AbortController。'\n  const lines = [...text].map(ch => 'data: ' + JSON.stringify({ choices: [{ delta: { content: ch } }] }) + '\\n\\n')\n  const raw = lines.join('') + 'data: [DONE]\\n\\n'\n  const chunks = raw.match(/[\\s\\S]{1,23}/g) // 每 23 个字符一块，必然切断 JSON\n  let i = 0\n  return new ReadableStream({\n    start(c) { signal.addEventListener('abort', () => { console.log('[上游] 收到 abort，停止计费'); c.error(signal.reason) }) },\n    pull(c) { i < chunks.length ? c.enqueue(enc.encode(chunks[i++])) : c.close() },\n  })\n}\n\n// ② Route Handler：Key 只在服务端；把上游 SSE 解析成纯文本增量再流给浏览器\nasync function POST(req) {\n  const upstream = fakeLLM(req.signal) // 真实代码：fetch(url, { signal: req.signal, ... }).body\n  const dec = new TextDecoder()\n  let buf = ''\n  const toText = new TransformStream({\n    transform(chunk, c) {\n      buf += dec.decode(chunk, { stream: true })\n      const parts = buf.split('\\n')\n      buf = parts.pop() ?? '' // 半行留到下一块\n      for (const line of parts) {\n        if (!line.startsWith('data:')) continue\n        const data = line.slice(5).trim()\n        if (data === '[DONE]') continue\n        const delta = JSON.parse(data).choices?.[0]?.delta?.content\n        if (delta) c.enqueue(enc.encode(delta))\n      }\n    },\n  })\n  return new Response(upstream.pipeThrough(toText), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })\n}\n\n// ③ 前端：reader 逐块读取，收到 12 个字后用户点\"停止生成\"\nasync function client(stopAt) {\n  const ctrl = new AbortController()\n  const res = await POST(new Request('http://localhost/api/chat', { method: 'POST', body: '{}', signal: ctrl.signal }))\n  const reader = res.body.getReader()\n  const dec = new TextDecoder()\n  let shown = ''\n  try {\n    while (true) {\n      const { done, value } = await reader.read()\n      if (done) break\n      shown += dec.decode(value, { stream: true })\n      if (stopAt && shown.length >= stopAt) {\n        ctrl.abort(new Error('用户停止')) // 通知服务端 → 服务端再取消上游\n        await reader.cancel().catch(() => {}) // 同时停止前端读取\n        break\n      }\n    }\n  } catch (e) {\n    console.log('[前端] 读取中断：' + e.message)\n  }\n  return shown\n}\n\nconsole.log('完整：' + (await client(0)))\nconst partial = await client(12)\nconsole.log('停止后保留：' + partial + '（' + partial.length + ' 字）')", run: "node stop.mjs", output: "完整：流式输出用SSE协议，停止生成用AbortController。\n[上游] 收到 abort，停止计费\n停止后保留：流式输出用SSE协议，停（12 字）" },
    quiz: [
      { code: "Route Handler 里写 const text = await upstream.text(); return new Response(text)\n前端会看到什么？", opts: ["一个字一个字地流出来","等全部生成完才一次性出现"], ans: 1, explain: "text() 会等流结束才返回，流式效果就没了。要直接把 body（或 pipeThrough 后的流）交给 Response。" },
      { code: "用户点了\"停止生成\"，fetch 抛出 AbortError，前端应该怎么处理？", opts: ["弹窗提示\"请求失败\"","当作正常结束，保留已生成内容","自动重试"], ans: 1, explain: "AbortError 是用户主动取消，不是错误。" },
      { code: "把 API Key 放在 NEXT_PUBLIC_LLM_KEY 里会怎样？", opts: ["和普通环境变量一样安全","会被打包进前端 JS，任何人都能看到"], ans: 1, explain: "NEXT_PUBLIC_ 前缀的变量会内联到客户端代码里。" },
      { code: "为了显示模型返回的 HTML 表格，开启 rehype-raw 有什么风险？", opts: ["没有风险","XSS：模型输出里的恶意标签会被执行"], ans: 1, explain: "模型输出可能被提示注入控制，要按用户输入一样对待。" },
    ],
    recall: [
      ["Web 端停止生成怎么实现？","前端 AbortController 取消 fetch；服务端把 req.signal 传给上游 fetch，上游请求一起取消，不再消耗 Token。"],
      ["Route Handler 怎么做到流式转发？","不读完整响应，把上游 body 经过 TransformStream 解析后直接作为 Response 返回。"],
      ["渲染模型输出要注意什么安全问题？","模型输出是不可信内容，Markdown 渲染时禁用原始 HTML，不用 dangerouslySetInnerHTML，防 XSS。"],
    ],
    task: `按 3 小时安排：① 完成上面 7 步，页面能流式显示、能停止、Markdown 和代码块正常；② 先跑一遍下方的 <code>stop.mjs</code>，搞懂上游 → Route Handler → 前端三段流和取消信号怎么传；③ 录一个 30 秒的 GIF（流式 + 停止）放进 README；④ 提交代码。最后到"项目"页填 M2 的仓库链接，逐条勾选验收标准（Key 只在服务端、AbortController 停止、Markdown 防 XSS）。`,
    ai: "我在用 Next.js 做 AI 对话页面，实现了流式渲染和停止生成。下面是我的 route.ts 和页面组件（粘贴）。请按大厂 Code Review 标准检查：流是否真的没被缓冲、取消信号是否传到上游、AbortError 处理、setState 闭包问题、XSS 风险。只指出问题和原因，给提示但不要直接给改好的代码。",
  },

  14: {
    goal: "闭卷复盘第 2 周：讲清封装、继承、多态、接口、访问修饰符和 equals / hashCode",
    why: "面向对象是所有后端框架的地基，一面基本都会从这里开始问；能讲出来才算真会",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，顺序和上周一样：<b>先考，再看笔记</b>。</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷画一张"面向对象"思维导图：类与对象 → 封装 → 继承 → 多态 → 接口 / 抽象类 / record → 包与访问修饰符 → Object 的方法。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页过一遍第 8～12 天的卡片。</li>
<li><b>15 分钟</b>：对照第 8～12 天，用红笔补上白纸上漏掉的点。</li>
<li><b>30 分钟</b>：到"面试"页选 <b>Java 后端八股 · 一面（基础）</b>做一轮模拟面试，重点让它问面向对象；时间够再选一轮<b>项目深挖</b>，讲 M2 的流式和停止生成。</li>
<li><b>10 分钟</b>：错题进错题本，写周复盘。</li>
</ol>
<p><b>本周知识地图</b></p>
<table>
<tr><th>天</th><th>核心点</th><th>一定要能回答的面试题</th></tr>
<tr><td>第 8 天</td><td>类、构造器、this、static、封装</td><td>封装的好处？static 方法为什么不能访问普通字段？</td></tr>
<tr><td>第 9 天</td><td>继承、重写、super、多态、抽象类</td><td>重载和重写的区别？字段有多态吗？</td></tr>
<tr><td>第 10 天</td><td>接口、default 方法、record</td><td>抽象类和接口怎么选？record 自动生成了什么？</td></tr>
<tr><td>第 11 天</td><td>包、import、4 种访问修饰符</td><td>protected 和默认权限的区别？</td></tr>
<tr><td>第 12 天</td><td>Object、equals、hashCode、toString</td><td>为什么重写 equals 必须重写 hashCode？</td></tr>
<tr><td>第 13 天</td><td>M2：流式渲染 + 停止生成</td><td>停止生成怎么同时取消上游？</td></tr>
</table>
<p><b>串起来的一句话</b>：类把数据和行为<b>封装</b>在一起；子类<b>继承</b>父类并<b>重写</b>方法；父类或接口类型的变量在运行时调用实际对象的方法，就是<b>多态</b>；接口定义能力，让调用方依赖抽象；访问修饰符控制可见范围；Object 的 equals / hashCode 决定对象在集合里怎么比较。</p>`,
    quiz: [
      { code: "static int count = 0;\nint id;\nstatic void f() { System.out.println(id); }", opts: ["正常编译","编译错误"], ans: 1, explain: "第 8 天：static 方法没有 this，不能直接访问实例字段 id。" },
      { code: "class A { String name = \"A\"; String who() { return \"A\"; } }\nclass B extends A { String name = \"B\"; String who() { return \"B\"; } }\nA x = new B();\nSystem.out.println(x.name + x.who());", opts: ["AA","AB","BB","BA"], ans: 1, explain: "第 9 天：字段按声明类型 A 取，方法按实际对象 B 执行。" },
      { code: "void f(int a) {}\nint f(int b) { return 0; }\n// 同一个类里，这算重载吗？", opts: ["算","不算，编译错误"], ans: 1, explain: "第 5、9 天：参数列表相同、只有返回值不同，不构成重载。两个方法签名完全一样，等于同一个方法定义了两次，编译报错 method f(int) is already defined。" },
      { code: "record Point(int x, int y) {}\nSystem.out.println(new Point(1, 2));", opts: ["Point@1b6d3586","Point[x=1, y=2]","{x:1, y:2}"], ans: 1, explain: "第 10 天：record 自动生成 toString，格式是 类名[字段=值, ...]。" },
      { code: "不同包的类（不是子类）能访问 protected 方法吗？", opts: ["能","不能"], ans: 1, explain: "第 11 天：protected = 同包 + 子类，不同包的非子类访问不了。" },
      { code: "只重写了 equals 的类，放进 HashSet 两个\"相等\"的对象，size 通常是？", opts: ["1","2"], ans: 1, explain: "第 12 天：hashCode 没重写，两个对象落在不同的桶，去重失效。" },
    ],
    recall: [
      ["用一分钟讲清面向对象三大特性","封装隐藏内部状态、通过方法访问；继承复用父类代码；多态让父类引用在运行时调用子类实现。"],
      ["本周最容易混的 3 组概念？","重载 vs 重写、抽象类 vs 接口、protected vs 默认权限。（写出你自己的版本）"],
    ],
    task: `在 <code>java-365/week02-review.md</code> 写周复盘：① 白纸思维导图拍照或截图贴进去；② 周测错题和原因；③ 用自己的话写"为什么重写 equals 必须重写 hashCode"（不超过 100 字）；④ M2 做到哪一步了、卡在哪；⑤ 下周目标。push 到 GitHub。`,
    ai: "请你扮演字节跳动后端一面的面试官，围绕 Java 面向对象考我：封装、继承与多态、重载与重写、抽象类与接口、访问修饰符、equals 与 hashCode。规则：1) 一次只问一个问题；2) 根据我的回答连续追问 2～3 层（例如从多态追问到\"字段为什么没有多态\"）；3) 我答错时只提示方向，不直接给答案；4) 问完 6 个主问题后，按\"准确性、深度、表达\"三项打分，并列出我最该补的 3 个点。",
  },

  15: {
    goal: "会用 enum 表示订单状态这类固定取值，给枚举加字段、方法，写出简单的状态机",
    why: "订单状态、支付渠道、错误码在后端全是枚举；\"枚举为什么适合做单例\"\"数据库能不能存 ordinal\"是常见追问",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Integer::sum</td><td>方法引用，等于 (a, b) -&gt; Integer.sum(a, b)；第 31 天细讲</td></tr>
<tr><td>Enum&lt;Status&gt;</td><td>尖括号是泛型，意思是"Status 的枚举父类"；泛型第 17 天细讲</td></tr>
<tr><td>类加载</td><td>JVM 第一次用到某个类时把 .class 读进内存并初始化，只做一次</td></tr>
<tr><td>反射</td><td>见第 11 天</td></tr>
<tr><td>反序列化</td><td>把字节或 JSON 还原成对象，类似 JSON.parse</td></tr>
<tr><td>策略模式</td><td>同一接口多个实现，按需切换算法，类似给函数传不同的回调</td></tr>
<tr><td>单例</td><td>整个程序只有一个实例的对象，类似 ES 模块导出的同一个实例</td></tr>
</table>
<p><b>结论</b>：Java 的 enum 是一个<b>完整的类</b>，每个常量是这个类唯一的实例，可以带字段、构造器、方法，甚至每个常量有自己的实现。比 TS 的 enum 强很多。</p>
<p><b>1. 为什么要用枚举</b>：用 <code>int status = 20</code> 表示"已支付"，写错成 21 编译器不报错，读代码也要查文档。换成 <code>Status.PAID</code> 后，类型错了直接编译失败，含义一眼能看懂。</p>
<p><b>2. 枚举的本质</b></p>
<pre>enum Status { CREATED, PAID }
// 编译后大致相当于：
final class Status extends java.lang.Enum&lt;Status&gt; {
    public static final Status CREATED = new Status("CREATED", 0);
    public static final Status PAID = new Status("PAID", 1);
    private Status(String name, int ordinal) { ... }
}</pre>
<ul>
<li>常量在<b>类加载时创建</b>，每个只有一个实例，所以可以用 <code>==</code> 比较，也天然线程安全。</li>
<li>构造器只能是 private（不写也是），外面没法 new。</li>
<li>隐式继承了 <code>java.lang.Enum</code>，所以不能再 extends 别的类，但可以 implements 接口。</li>
</ul>
<p><b>3. 常用 API</b></p>
<table>
<tr><th>方法</th><th>作用</th><th>注意</th></tr>
<tr><td><code>values()</code></td><td>按声明顺序返回所有常量</td><td>编译器生成，每次返回新数组</td></tr>
<tr><td><code>valueOf("PAID")</code></td><td>按<b>名字</b>找常量</td><td>大小写敏感，找不到抛 IllegalArgumentException</td></tr>
<tr><td><code>name()</code></td><td>常量名字符串</td><td>和 toString 默认一样</td></tr>
<tr><td><code>ordinal()</code></td><td>声明顺序下标，从 0 开始</td><td><b>不要存进数据库</b></td></tr>
</table>
<p><b>4. 两个线上坑</b></p>
<ul>
<li><b>存 ordinal</b>：有人在中间插了一个新状态，后面所有常量的下标都变了，库里的老数据全部对不上。应该存自定义的 <code>code</code> 或 <code>name()</code>，读出来用 <code>of(code)</code> 转回枚举。</li>
<li><b>valueOf 不做兜底</b>：前端传来 <code>"paid"</code> 小写，直接 500。接收外部输入时要 try-catch 或自己写查找方法，返回友好的错误。</li>
</ul>
<p><b>5. 进阶用法</b></p>
<ul>
<li><b>switch 表达式</b>：对枚举写 switch 表达式且覆盖了所有常量时可以不写 default；以后新增常量忘了处理，<b>编译器会报错</b>，比 if-else 安全。</li>
<li><b>常量自带实现</b>：示例里的 <code>Op.ADD / Op.MUL</code> 各自实现 <code>apply</code>，就是一个迷你的策略模式。</li>
<li><b>EnumMap / EnumSet</b>：内部用数组和位运算实现，比 HashMap 更快，遍历按声明顺序。</li>
<li><b>枚举单例</b>：<code>enum IdGen { INSTANCE; long next() {...} }</code>。《Effective Java》推荐的单例写法，能防反射和反序列化创建第二个实例。</li>
</ul>
<p><b>6. 和 TS 的对比</b></p>
<table>
<tr><th></th><th>TS enum</th><th>Java enum</th></tr>
<tr><td>本质</td><td>编译成一个普通对象（数字枚举还有反向映射）</td><td>一个类，常量是单例对象</td></tr>
<tr><td>能带方法吗</td><td>不能</td><td>能，还能有字段、构造器、抽象方法</td></tr>
<tr><td>类型安全</td><td>数字枚举可以赋任意数字</td><td>只能是声明过的常量</td></tr>
</table>
<p>实际项目里：MyBatis-Plus 用 <code>@EnumValue</code> 指定存库的字段，Jackson 用 <code>@JsonValue</code> 指定返回给前端的值，第 10 周会用到。</p>
<p><b>面试这样答：</b>Java 枚举本质是继承了 java.lang.Enum 的 final 类，每个常量是类加载时创建的单例，构造器私有，所以可以用 == 比较且线程安全。它可以有字段、方法、实现接口，适合表示状态、类型这类固定取值，配合 switch 表达式还能在漏处理分支时编译报错。数据库不要存 ordinal，因为调整常量顺序会导致数据错乱，应该存自定义 code 或 name。枚举也是推荐的单例实现方式，能防反射和序列化破坏。</p>`,
    code: { file: "OrderStatus.java", verified: true, src: "import java.util.*;\n\npublic class OrderStatus {\n    // 订单状态：每个常量带自己的数据（code、中文名），构造器只能是 private\n    enum Status {\n        CREATED(10, \"待支付\"), PAID(20, \"已支付\"), SHIPPED(30, \"已发货\"),\n        DONE(40, \"已完成\"), CANCELLED(-1, \"已取消\");\n\n        private final int code;\n        private final String label;\n        Status(int code, String label) { this.code = code; this.label = label; }\n\n        // 状态机：当前状态允许流转到哪些状态\n        boolean canGo(Status next) {\n            return switch (this) {\n                case CREATED -> next == PAID || next == CANCELLED;\n                case PAID -> next == SHIPPED || next == CANCELLED;\n                case SHIPPED -> next == DONE;\n                case DONE, CANCELLED -> false;\n            };\n        }\n\n        // 数据库里存的是 code，读出来要转回枚举\n        static Status of(int code) {\n            for (Status s : values()) if (s.code == code) return s;\n            throw new IllegalArgumentException(\"未知状态码 \" + code);\n        }\n    }\n\n    // 带抽象方法的枚举：每个常量自己实现，相当于策略模式\n    enum Op {\n        ADD { long apply(long a, long b) { return a + b; } },\n        MUL { long apply(long a, long b) { return a * b; } };\n        abstract long apply(long a, long b);\n    }\n\n    public static void main(String[] args) {\n        Status s = Status.valueOf(\"PAID\");                 // 字符串转枚举，按名字\n        System.out.println(s + \" \" + s.label + \" \" + s.code + \" ordinal=\" + s.ordinal());\n        System.out.println(Status.of(30).label);\n        System.out.println(s.canGo(Status.SHIPPED) + \" \" + s.canGo(Status.CREATED));\n        System.out.println(s == Status.PAID);              // 枚举是单例，可以用 == 比较\n\n        EnumMap<Status, Integer> count = new EnumMap<>(Status.class);\n        for (int code : new int[]{10, 20, 20, 40, -1, 20}) count.merge(Status.of(code), 1, Integer::sum);\n        System.out.println(count);                         // 按声明顺序输出\n\n        System.out.println(Op.ADD.apply(3, 4) + \" \" + Op.MUL.apply(3, 4));\n        System.out.println(Arrays.toString(Status.values()));\n        try {\n            Status.valueOf(\"paid\");                        // 大小写敏感\n        } catch (IllegalArgumentException e) {\n            System.out.println(\"valueOf 失败: \" + e.getMessage());\n        }\n    }\n}", run: "java OrderStatus.java", output: "PAID 已支付 20 ordinal=1\n已发货\ntrue false\ntrue\n{CREATED=1, PAID=3, DONE=1, CANCELLED=1}\n7 12\n[CREATED, PAID, SHIPPED, DONE, CANCELLED]\nvalueOf 失败: No enum constant OrderStatus.Status.paid" },
    quiz: [
      { code: "enum Color { RED, GREEN, BLUE }\nSystem.out.println(Color.BLUE.ordinal());", opts: ["3","2","BLUE"], ans: 1, explain: "ordinal 从 0 开始，BLUE 是第 3 个，下标 2。" },
      { code: "enum Color { RED, GREEN }\nColor.valueOf(\"red\");", opts: ["返回 RED","返回 null","抛 IllegalArgumentException"], ans: 2, explain: "valueOf 按名字精确匹配，大小写敏感，找不到直接抛异常。" },
      { code: "Color a = Color.RED;\nColor b = Color.valueOf(\"RED\");\nSystem.out.println(a == b);", opts: ["true","false"], ans: 0, explain: "每个枚举常量只有一个实例，== 比较是安全的。" },
      { code: "订单状态存数据库，下面哪种最稳妥？", opts: ["存 ordinal()","存自定义 code 或 name()","存 toString()，它可能被重写"], ans: 1, explain: "ordinal 会因调整顺序而改变；toString 可能被重写；code / name 稳定。" },
    ],
    recall: [
      ["Java 枚举的本质是什么？","继承 java.lang.Enum 的 final 类，每个常量是类加载时创建的单例，构造器私有。"],
      ["数据库为什么不能存枚举的 ordinal？","在中间插入或调整常量顺序，ordinal 会变，已有数据全部错位。存 code 或 name。"],
      ["为什么说枚举是最好的单例写法？","JVM 保证每个常量只创建一次，线程安全，还能防反射和反序列化创建新实例。"],
    ],
    task: `写 <code>PayChannel.java</code>：枚举 <code>PayChannel</code> 有 WECHAT、ALIPAY、BALANCE 三个常量，每个带 <code>code</code>（字符串，如 "wx"）和费率（千分之几，long）。① 写 <code>static PayChannel of(String code)</code>，找不到时抛带中文提示的异常；② 写 <code>long fee(long amountCents)</code>；③ 用 switch 表达式实现 <code>boolean supportRefund()</code>（余额支付不支持）。在 main 里测试三种渠道和一个非法 code。`,
    ai: "我今天学了 Java 枚举。请给我一个电商场景（比如退款单的状态流转），让我自己用 enum 设计状态和允许的流转关系。我写完后你帮我找漏掉的状态和不合理的流转，只给提示，不要先给参考答案。",
  },

  16: {
    goal: "分清静态嵌套类、成员内部类、局部类、匿名类，知道 lambda 和匿名类的区别",
    why: "Builder、HashMap.Node、迭代器都是内部类；\"内部类导致内存泄漏\"\"lambda 为什么只能捕获 final 变量\"是面试常见追问",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>栈</td><td>方法调用时存局部变量的内存区，方法返回就清掉，类似 JS 调用栈</td></tr>
<tr><td>垃圾回收 GC</td><td>JVM 自动回收没人引用的对象，和 V8 的 GC 一样；JVM 专题细讲</td></tr>
<tr><td>线程池</td><td>预先建好一批线程循环执行任务，避免反复创建；并发专题细讲</td></tr>
<tr><td>监听器</td><td>事件发生时被回调的对象，同 addEventListener 的回调</td></tr>
<tr><td>AtomicInteger</td><td>线程安全的可变整数，lambda 里要计数时可以用它</td></tr>
<tr><td>Stream</td><td>Java 8 的集合链式 API，类似数组的 map / filter；第 32 天细讲</td></tr>
<tr><td>Supplier / Comparator</td><td>JDK 自带接口：Supplier 是 () =&gt; T，Comparator 是 sort 的比较函数</td></tr>
<tr><td>invokedynamic</td><td>JVM 的一条字节码指令，lambda 靠它在运行时才生成实现</td></tr>
</table>
<p><b>结论</b>：类里面还能定义类。<b>首选 static 嵌套类</b>；成员内部类会偷偷持有外部对象的引用；能用 lambda 就不用匿名类。</p>
<p><b>1. 四种内部类</b></p>
<table>
<tr><th>种类</th><th>写法</th><th>持有外部对象？</th><th>典型用途</th></tr>
<tr><td><b>静态嵌套类</b></td><td><code>static class Node</code></td><td>否</td><td>HashMap.Node、Builder、DTO</td></tr>
<tr><td>成员内部类</td><td><code>class Clerk</code>（不加 static）</td><td><b>是</b>，<code>Outer.this</code></td><td>ArrayList 的迭代器 Itr</td></tr>
<tr><td>局部类</td><td>方法里定义的 class</td><td>在实例方法里定义时是</td><td>很少用</td></tr>
<tr><td>匿名类</td><td><code>new Comparator&lt;&gt;() {...}</code></td><td>在实例方法里定义时是</td><td>一次性的接口实现</td></tr>
</table>
<ul>
<li>创建成员内部类必须先有外部对象：<code>demo.new Clerk("小熊")</code>，因为它要绑定一个具体的外部对象。</li>
<li>内部类可以访问外部类的 private 成员，反过来也行（Java 11 起 JVM 直接支持，叫 nestmates，同一"巢"里的类互相可见）。</li>
<li>前面几天的示例都用 <code>static class</code> 写在 main 所在类里面，就是静态嵌套类，和写成独立的类基本一样。</li>
</ul>
<p><b>2. 内存泄漏</b>：成员内部类 / 匿名类的对象里藏着一个指向外部对象的引用。如果内部类对象被长期持有（放进静态集合、交给线程池、注册成监听器），外部对象就一直不能被回收，哪怕它很大。</p>
<p>前端类比：和 JS 闭包一样，回调函数被全局事件总线持有，它引用的整个组件实例就释放不了。解决办法也一样：能 static 就 static，不再使用时及时注销。</p>
<p><b>3. 匿名类 vs Lambda</b></p>
<table>
<tr><th></th><th>匿名类</th><th>Lambda</th></tr>
<tr><td>适用范围</td><td>任何接口、抽象类、普通类</td><td>只能是<b>函数式接口</b>（只有一个抽象方法）</td></tr>
<tr><td><code>this</code> 指向</td><td>匿名类自己</td><td><b>外部对象</b>（和 JS 箭头函数一样）</td></tr>
<tr><td>编译产物</td><td>生成单独的 <code>Outer$1.class</code></td><td>不生成单独的 class 文件，运行时用 invokedynamic 生成</td></tr>
<tr><td>能有状态吗</td><td>能有自己的字段</td><td>不能</td></tr>
</table>
<p><b>4. 为什么只能捕获"事实上的 final"变量</b></p>
<ul>
<li>lambda 和匿名类捕获局部变量时，拿到的是一份<b>值的拷贝</b>。局部变量在栈上，方法结束就没了，而 lambda 可能活得更久（比如交给另一个线程）。</li>
<li>如果允许修改，外面改了里面看不到，会造成"两份变量不同步"的错觉，所以 Java 干脆规定：被捕获的变量赋值后不能再改。</li>
<li>JS 闭包捕获的是<b>变量本身</b>，所以 JS 里可以改。这是两门语言的真实差异。</li>
<li>需要在 lambda 里累加计数时，用 <code>AtomicInteger</code> 或长度为 1 的数组，或者换成 Stream 的 <code>count()</code>。</li>
</ul>
<p><b>5. 实战里的例子</b></p>
<pre>// Builder 模式：静态嵌套类
User u = new User.Builder().name("Bear").age(28).build();
// Spring 里常见的匿名内部类写法（现在多改成 lambda）
jdbcTemplate.query(sql, (rs, i) -&gt; rs.getString("name"));</pre>
<p><b>面试这样答：</b>Java 内部类分四种：静态嵌套类、成员内部类、局部类和匿名类。成员内部类和实例方法里的匿名类会隐式持有外部类对象的引用，如果被长生命周期的对象持有，会导致外部对象无法回收，所以优先用静态嵌套类。lambda 只能用于函数式接口，this 指向外部对象，不生成单独的 class 文件。lambda 和匿名类捕获的局部变量必须是 effectively final，因为捕获的是值拷贝，禁止修改可以避免内外不一致。</p>`,
    code: { file: "InnerDemo.java", verified: true, src: "import java.util.*;\nimport java.util.function.Supplier;\n\npublic class InnerDemo {\n    private String shop = \"白熊小店\";\n\n    // ① 静态嵌套类：不依赖外部对象，最常用（Builder、DTO、Node）\n    static class Node {\n        final int val; Node next;\n        Node(int val) { this.val = val; }\n    }\n\n    // ② 成员内部类：每个实例都偷偷持有外部对象的引用 InnerDemo.this\n    class Clerk {\n        String name;\n        Clerk(String name) { this.name = name; }\n        String hello() { return shop + \" 的店员 \" + name; }   // 直接读外部类的 private 字段\n    }\n\n    Runnable anon() {\n        // ③ 匿名类：这里的 this 是匿名类自己\n        return new Runnable() {\n            @Override public void run() { System.out.println(\"匿名类里 this = \" + this.getClass().getName()); }\n        };\n    }\n\n    Runnable lambda() {\n        // ④ Lambda：没有自己的 this，this 就是外部的 InnerDemo\n        return () -> System.out.println(\"lambda 里 this = \" + this.getClass().getName());\n    }\n\n    public static void main(String[] args) {\n        Node head = new Node(1);\n        head.next = new Node(2);\n        System.out.println(head.val + \" -> \" + head.next.val);\n\n        InnerDemo demo = new InnerDemo();\n        InnerDemo.Clerk c = demo.new Clerk(\"小熊\");        // 必须先有外部对象\n        System.out.println(c.hello());\n        demo.shop = \"白熊旗舰店\";\n        System.out.println(c.hello());                     // 内部类看到的是同一个外部对象\n\n        // 匿名类实现 Comparator：按价格升序，价格相同按名字\n        List<String[]> goods = new ArrayList<>(List.of(\n                new String[]{\"鼠标\", \"99\"}, new String[]{\"键盘\", \"199\"}, new String[]{\"耳机\", \"99\"}));\n        goods.sort(new Comparator<String[]>() {\n            @Override public int compare(String[] a, String[] b) {\n                int byPrice = Integer.compare(Integer.parseInt(a[1]), Integer.parseInt(b[1]));\n                return byPrice != 0 ? byPrice : a[0].compareTo(b[0]);\n            }\n        });\n        goods.forEach(g -> System.out.print(g[0] + g[1] + \" \"));\n        System.out.println();\n\n        demo.anon().run();\n        demo.lambda().run();\n\n        // ⑤ 局部类 / lambda 捕获的局部变量必须是\"事实上的 final\"\n        int base = 100;\n        Supplier<Integer> plus = () -> base + 1;\n        // base++;  // 一旦修改，上面那行就编译错误：local variables referenced from a lambda must be final\n        System.out.println(plus.get());\n    }\n}", run: "java InnerDemo.java", output: "1 -> 2\n白熊小店 的店员 小熊\n白熊旗舰店 的店员 小熊\n耳机99 鼠标99 键盘199 \n匿名类里 this = InnerDemo$1\nlambda 里 this = InnerDemo\n101" },
    quiz: [
      { code: "class Outer {\n  class Inner {}\n  static void f() { Inner i = new Inner(); }\n}", opts: ["正常编译","编译错误"], ans: 1, explain: "成员内部类必须绑定一个外部对象，static 方法里没有 this，所以不能直接 new Inner()。" },
      { code: "int n = 0;\nRunnable r = () -> n++;", opts: ["正常编译","编译错误"], ans: 1, explain: "lambda 捕获的局部变量必须是 effectively final，不能修改。" },
      { code: "在实例方法里写的 lambda，里面的 this 指向谁？", opts: ["lambda 自己","外部类的当前对象","null"], ans: 1, explain: "lambda 没有自己的 this，和 JS 箭头函数一样指向外层。匿名类的 this 才是它自己。" },
      { code: "下面哪种内部类不会持有外部对象的引用？", opts: ["成员内部类","静态嵌套类","实例方法里的匿名类"], ans: 1, explain: "static 嵌套类和外部对象无关，不会引起这类内存泄漏。" },
    ],
    recall: [
      ["静态嵌套类和成员内部类的区别？","成员内部类隐式持有外部对象引用，必须先有外部对象才能创建；静态嵌套类不持有，可直接创建。优先用 static。"],
      ["lambda 和匿名类的区别？","lambda 只能实现函数式接口、this 指向外部、不生成单独 class 文件；匿名类 this 指向自己，可以有字段。"],
      ["lambda 为什么只能捕获 effectively final 的变量？","捕获的是值的拷贝，lambda 可能比方法活得久，允许修改会造成内外不一致。"],
    ],
    task: `写 <code>Pizza.java</code>，用<b>静态嵌套类</b>实现 Builder 模式：<code>new Pizza.Builder().size(9).cheese(true).topping("培根").build()</code>，size 不在 6～12 之间时 build() 抛异常。再用匿名类和 lambda 各写一个 <code>Comparator&lt;Pizza&gt;</code>（按 size 排序），在两个比较器里分别打印 <code>this.getClass().getName()</code> 观察区别。`,
    ai: "我今天学了 Java 内部类和 lambda。请出 3 道\"能不能编译 / 输出是什么\"的题，分别考察：成员内部类的创建、lambda 捕获变量、匿名类和 lambda 中 this 的区别。一次一道，我答完再讲解，不要提前给答案。",
  },

  17: {
    goal: "会写泛型类和泛型方法，用 Result<T> 写出后端统一返回体",
    why: "Spring 项目里的统一返回体、分页对象、BaseMapper 全靠泛型；你熟悉 TS 泛型，这一课是最好迁移的一课",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Function&lt;T, R&gt;</td><td>JDK 函数式接口，输入 T 返回 R，即 TS 的 (t: T) =&gt; R</td></tr>
<tr><td>String::length</td><td>方法引用，等于 s -&gt; s.length()，见第 15 天</td></tr>
<tr><td>@SuppressWarnings</td><td>注解，让编译器别报某类警告（如 unchecked），类似 eslint-disable</td></tr>
<tr><td>ResponseEntity</td><td>Spring 的 HTTP 响应包装，可设状态码和头，类似 new Response(body, init)</td></tr>
<tr><td>MyBatis-Plus / BaseMapper</td><td>Java 常用数据库框架，接口继承 BaseMapper 就自带增删改查；第 10 周学</td></tr>
<tr><td>CRUD</td><td>增删改查：Create / Read / Update / Delete</td></tr>
<tr><td>类型擦除</td><td>编译后泛型参数被抹掉，运行时不知道 T 是什么；第 18 天细讲</td></tr>
</table>
<p><b>结论</b>：泛型就是"类型参数"，把类型错误从运行时提前到编译期，还省掉强制类型转换。语法和 TS 泛型几乎一样。</p>
<p><b>1. 没有泛型的年代</b>：Java 5 之前，<code>List</code> 里存的都是 Object，什么都能放，取出来要强转，放错了只有运行时才抛 ClassCastException（示例最后一段）。泛型让编译器帮你检查。</p>
<p><b>2. 泛型类</b></p>
<pre>// 统一返回体：后端每个接口都返回它
record Result&lt;T&gt;(int code, String msg, T data) {
    static &lt;T&gt; Result&lt;T&gt; ok(T data) { return new Result&lt;&gt;(0, "ok", data); }
}
Result&lt;UserDTO&gt; r = Result.ok(user);   // data() 的类型就是 UserDTO，不用强转</pre>
<ul>
<li>类型参数命名惯例：<code>T</code> 类型、<code>E</code> 元素、<code>K / V</code> 键值、<code>R</code> 返回值。</li>
<li><code>new ArrayList&lt;&gt;()</code> 的 <code>&lt;&gt;</code> 叫<b>菱形语法</b>，让编译器根据左边推断类型。</li>
</ul>
<p><b>3. 泛型方法</b>：类型参数写在<b>返回值前面</b>，和 TS 写在函数名后面不一样。</p>
<table>
<tr><th>TS</th><th>Java</th></tr>
<tr><td><code>function first&lt;T&gt;(a: T[]): T</code></td><td><code>static &lt;T&gt; T first(List&lt;T&gt; a)</code></td></tr>
<tr><td><code>first&lt;string&gt;(arr)</code></td><td><code>Util.&lt;String&gt;first(list)</code>（一般靠推断，不用写）</td></tr>
<tr><td><code>&lt;T extends { id: number }&gt;</code></td><td><code>&lt;T extends HasId&gt;</code></td></tr>
</table>
<ul>
<li><b>静态方法用不了类上的 T</b>：类的类型参数属于"某个对象"，static 方法不属于任何对象，所以 <code>Result.ok</code> 要自己再声明一个 <code>&lt;T&gt;</code>。</li>
<li>示例里 <code>Result.&lt;String&gt;fail("用户不存在")</code> 显式指定了 T，因为后面紧跟 <code>.map(String::length)</code>，编译器无法从上下文推断。</li>
</ul>
<p><b>4. 上界约束</b></p>
<ul>
<li><code>&lt;T extends Comparable&lt;T&gt;&gt;</code>：T 必须能和自己比较大小，方法里才能调用 <code>compareTo</code>。这里的 extends 对接口也用 extends，不写 implements。</li>
<li>多个约束：<code>&lt;T extends Number &amp; Comparable&lt;T&gt;&gt;</code>，类必须写在最前面。</li>
</ul>
<p><b>5. 三条限制（明天讲原因）</b></p>
<ul>
<li>类型参数只能是<b>引用类型</b>：没有 <code>List&lt;int&gt;</code>，要写 <code>List&lt;Integer&gt;</code>，所以会有自动装箱（回忆第 4 天）。</li>
<li>不能 <code>new T()</code>、不能 <code>new T[10]</code>。</li>
<li>不能 <code>obj instanceof List&lt;String&gt;</code>。</li>
</ul>
<p><b>6. 后端项目里会天天见到的泛型</b></p>
<pre>Result&lt;PageResult&lt;UserDTO&gt;&gt; list(...)          // 统一返回体 + 分页
interface UserMapper extends BaseMapper&lt;User&gt; {}  // MyBatis-Plus：继承就有 CRUD
ResponseEntity&lt;Result&lt;Void&gt;&gt; delete(...)          // 没有 data 时用 Void</pre>
<p><b>面试这样答：</b>泛型是参数化类型，作用是把类型检查提前到编译期，并省去强制转换，Java 5 之前集合里都是 Object，类型错误只能在运行时暴露。泛型可以用在类、接口和方法上，泛型方法的类型参数写在返回值前面，静态方法不能使用类的类型参数。可以用 extends 设置上界，比如 T extends Comparable&lt;T&gt;。类型参数只能是引用类型，并且因为类型擦除，不能 new T 或对泛型类型做 instanceof。项目里最典型的用法是统一返回体 Result&lt;T&gt; 和 MyBatis-Plus 的 BaseMapper&lt;T&gt;。</p>`,
    code: { file: "GenericDemo.java", verified: true, src: "import java.util.*;\nimport java.util.function.Function;\n\npublic class GenericDemo {\n    // ① 泛型类：后端统一返回体，T 是 data 的类型（Spring 项目里天天用）\n    record Result<T>(int code, String msg, T data) {\n        static <T> Result<T> ok(T data) { return new Result<>(0, \"ok\", data); }\n        static <T> Result<T> fail(String msg) { return new Result<>(500, msg, null); }\n\n        // 把 data 从 T 转成 R，失败结果原样透传\n        <R> Result<R> map(Function<T, R> fn) {\n            return code == 0 ? ok(fn.apply(data)) : fail(msg);\n        }\n    }\n\n    // ② 两个类型参数\n    record Pair<K, V>(K key, V value) {}\n\n    // ③ 泛型方法 + 上界：T 必须能比较大小\n    static <T extends Comparable<T>> T max(List<T> list) {\n        if (list.isEmpty()) throw new IllegalArgumentException(\"列表为空\");\n        T best = list.get(0);\n        for (T x : list) if (x.compareTo(best) > 0) best = x;\n        return best;\n    }\n\n    // ④ 泛型方法：编译器根据参数推断 T\n    static <T> List<T> repeat(T x, int n) {\n        List<T> out = new ArrayList<>();\n        for (int i = 0; i < n; i++) out.add(x);\n        return out;\n    }\n\n    @SuppressWarnings(\"unchecked\") // raw 类型会有 unchecked 警告，演示用先压掉\n    public static void main(String[] args) {\n        Result<String> r = Result.ok(\"Bear\");\n        String name = r.data();                      // 不用强转，编译期就知道是 String\n        System.out.println(r + \" \" + name.length());\n\n        Result<Integer> len = r.map(String::length);\n        System.out.println(len.data() + 1);\n\n        Result<Integer> bad = Result.<String>fail(\"用户不存在\").map(String::length);\n        System.out.println(bad);\n\n        Pair<String, Long> p = new Pair<>(\"uid\", 1001L);\n        System.out.println(p.key() + \"=\" + p.value());\n\n        System.out.println(max(List.of(3, 9, 4)) + \" \" + max(List.of(\"apple\", \"pear\", \"fig\")));\n        System.out.println(repeat(\"ha\", 3));\n\n        // 没有泛型的年代：raw List 什么都能放，取出来要强转，错了运行时才炸\n        List raw = new ArrayList();\n        raw.add(\"text\");\n        raw.add(42);\n        try {\n            String s = (String) raw.get(1);\n        } catch (ClassCastException e) {\n            System.out.println(\"ClassCastException: 运行时才发现类型错\");\n        }\n        // List<int> 不允许：类型参数只能是引用类型，要写 List<Integer>\n    }\n}", run: "java GenericDemo.java", output: "Result[code=0, msg=ok, data=Bear] 4\n5\nResult[code=500, msg=用户不存在, data=null]\nuid=1001\n9 pear\n[ha, ha, ha]\nClassCastException: 运行时才发现类型错" },
    quiz: [
      { code: "List<int> list = new ArrayList<>();", opts: ["正常编译","编译错误"], ans: 1, explain: "类型参数只能是引用类型，要写 List<Integer>。" },
      { code: "class Box<T> {\n  static T empty() { return null; }\n}", opts: ["正常编译","编译错误"], ans: 1, explain: "静态方法不能使用类的类型参数 T，要写成 static <T> T empty()。" },
      { code: "static <T extends Comparable<T>> T max(List<T> list)\n// 能调用 max(List.of(new Object())) 吗？", opts: ["能","不能，Object 没实现 Comparable"], ans: 1, explain: "上界约束要求 T 实现 Comparable，编译期就会拦住。" },
      { code: "Java 泛型方法的类型参数写在哪？", opts: ["方法名后面：T max<T>(...)","返回值前面：<T> T max(...)"], ans: 1, explain: "和 TS 不同，Java 写在修饰符和返回值类型之间。" },
    ],
    recall: [
      ["泛型的作用？","把类型检查提前到编译期，避免 ClassCastException，并省去强制类型转换。"],
      ["静态方法为什么不能用类的类型参数？","类的类型参数属于具体对象，静态方法不属于任何对象，要自己声明 <T>。"],
      ["T extends Comparable<T> 是什么意思？","上界约束：T 必须实现 Comparable，方法里才能调用 compareTo。"],
    ],
    task: `写 <code>Page.java</code>：泛型 record <code>PageResult&lt;T&gt;(List&lt;T&gt; records, long total, int page, int size)</code>。① 写静态泛型方法 <code>static &lt;T&gt; PageResult&lt;T&gt; of(List&lt;T&gt; all, int page, int size)</code>，从全量列表里切出第 page 页（page 从 1 开始，越界返回空列表）；② 再写 <code>&lt;R&gt; PageResult&lt;R&gt; map(Function&lt;T, R&gt; fn)</code>，把 User 分页转成 UserDTO 分页。用 10 条数据测试第 1、4、5 页。`,
    ai: "我是 7 年 TS 开发，今天学了 Java 泛型类和泛型方法。请出 4 道题，每道给一段 TS 泛型代码，让我改写成等价的 Java 代码，涵盖泛型类、泛型方法、extends 约束、静态方法的泛型。我写完后你指出错误和不地道的地方，不要直接给答案。",
  },

  18: {
    goal: "会用 ? extends / ? super（PECS），能解释类型擦除和它带来的限制",
    why: "\"什么是类型擦除\"\"PECS 原则\"是 Java 二面高频题；Jackson 的 TypeReference 就是绕开擦除的经典技巧",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>协变</td><td>Integer 是 Number 的子类时，容器 A&lt;Integer&gt; 也算 A&lt;Number&gt; 的子类</td></tr>
<tr><td>ArrayStoreException</td><td>往数组里存了类型不符的元素时抛出的运行时异常</td></tr>
<tr><td>Throwable</td><td>所有异常和错误的父类，地位类似 JS 的 Error</td></tr>
<tr><td>raw 类型</td><td>不写尖括号的泛型类型，如 List，等于关闭泛型检查，类似 any</td></tr>
<tr><td>ParameterizedType</td><td>反射里"带泛型参数的类型"，如 List&lt;User&gt;，能取出 User</td></tr>
<tr><td>Jackson / Gson</td><td>Java 的 JSON 库，相当于 JSON.parse / stringify 的增强版</td></tr>
<tr><td>超级类型令牌</td><td>用匿名子类把完整泛型写进父类声明，再用反射读出来，绕开擦除</td></tr>
</table>
<p><b>结论</b>：泛型<b>不协变</b>，<code>List&lt;Integer&gt;</code> 不是 <code>List&lt;Number&gt;</code>；要放宽就用通配符：<b>只读用 extends，只写用 super</b>。Java 泛型在编译后会被<b>擦除</b>，运行时基本不知道 T 是什么。</p>
<p><b>1. 为什么泛型不协变</b></p>
<pre>List&lt;Integer&gt; ints = new ArrayList&lt;&gt;();
List&lt;Number&gt; nums = ints;   // 假设允许
nums.add(3.14);              // 往"整数列表"里塞了 Double
Integer x = ints.get(0);     // 炸了</pre>
<p>所以编译器直接禁止第 2 行。数组却是协变的（<code>Number[] arr = new Integer[1]</code> 能编译），代价是运行时可能抛 ArrayStoreException。这也是"优先用 List 而不是数组"的原因之一。</p>
<p><b>2. 通配符与 PECS</b>（Producer Extends, Consumer Super）</p>
<table>
<tr><th>写法</th><th>能接收</th><th>读</th><th>写</th><th>场景</th></tr>
<tr><td><code>List&lt;? extends Number&gt;</code></td><td>List&lt;Integer&gt;、List&lt;Double&gt;…</td><td>✅ 读出 Number</td><td>❌ 不能 add（null 除外）</td><td>集合是<b>生产者</b>，只往外拿</td></tr>
<tr><td><code>List&lt;? super Integer&gt;</code></td><td>List&lt;Integer&gt;、List&lt;Number&gt;、List&lt;Object&gt;</td><td>⚠️ 只能读成 Object</td><td>✅ 能 add Integer</td><td>集合是<b>消费者</b>，只往里放</td></tr>
<tr><td><code>List&lt;?&gt;</code></td><td>任何 List</td><td>读成 Object</td><td>❌</td><td>只关心 size 之类</td></tr>
</table>
<p>JDK 里的标准例子：<code>Collections.copy(List&lt;? super T&gt; dest, List&lt;? extends T&gt; src)</code>，从 src 读、往 dest 写。</p>
<p><b>3. 类型擦除</b></p>
<ul>
<li>编译器检查完类型后，把 <code>T</code> 替换成它的上界（没写就是 Object），在取值的地方自动插入强转。字节码里 <code>List&lt;String&gt;</code> 和 <code>List&lt;Integer&gt;</code> 是同一个 <code>List</code>。</li>
<li>为什么这样设计：Java 5 才加泛型，为了让老代码和老的 class 文件不用改就能继续运行（向后兼容）。</li>
<li>前端类比：TS 的类型在编译后<b>全部消失</b>，运行时一点都不剩；Java 是"半擦除"，下面会讲还剩了什么。</li>
</ul>
<p><b>4. 擦除带来的限制</b></p>
<ul>
<li>不能 <code>new T()</code>：运行时不知道 T 是什么。解决：把 <code>Class&lt;T&gt;</code> 传进来，用反射创建（示例里的 <code>create</code>）。</li>
<li>不能 <code>instanceof List&lt;String&gt;</code>，只能 <code>instanceof List&lt;?&gt;</code>。</li>
<li>不能重载 <code>f(List&lt;String&gt;)</code> 和 <code>f(List&lt;Integer&gt;)</code>：擦除后签名一样，编译报错。</li>
<li>static 字段不能是 T 类型；泛型类不能继承 Throwable，catch 也不能捕获类型参数。</li>
<li><b>堆污染</b>：用 raw 类型绕过编译检查，往 <code>List&lt;String&gt;</code> 里塞了 Integer，添加时不报错，到 <code>get</code> 插入的强转那一行才抛 ClassCastException，排查起来很难。编译器的 unchecked 警告不要忽略。</li>
</ul>
<p><b>5. 没被擦干净的部分</b>：类的声明、字段类型、方法签名里写死的泛型，会作为 Signature 信息保留在 class 文件里，反射能读到。利用这点就有了"超级类型令牌"：</p>
<pre>// 匿名子类把 List&lt;User&gt; 写进了自己的父类声明里
List&lt;User&gt; users = mapper.readValue(json, new TypeReference&lt;List&lt;User&gt;&gt;() {});</pre>
<p>Jackson 的 <code>TypeReference</code>、Gson 的 <code>TypeToken</code>、Spring 的 <code>ParameterizedTypeReference</code> 都是这个原理，示例最后一行打印出了完整的 <code>Map&lt;String, List&lt;Integer&gt;&gt;</code>。</p>
<p><b>大白话</b>：擦除擦的是"变量和对象身上的 T"，但写死在类声明里的类型（<code>class X extends TypeReference&lt;List&lt;User&gt;&gt;</code>）会留在 class 文件里。<code>new TypeReference&lt;List&lt;User&gt;&gt;() {}</code> 末尾的 <code>{}</code> 就是当场造了一个这样的匿名子类，Jackson 再用反射读它的父类声明，拿到 List&lt;User&gt;。看不懂原理也没关系，先记住"反序列化泛型集合要用 TypeReference"。</p>
<p><b>面试这样答：</b>Java 泛型是通过类型擦除实现的：编译期做类型检查，编译后把类型参数替换为上界或 Object，并在取值处插入强转，这样做是为了兼容 Java 5 之前的代码。因此运行时 List&lt;String&gt; 和 List&lt;Integer&gt; 是同一个类，不能 new T、不能对泛型做 instanceof、擦除后签名相同的方法不能重载。泛型不协变，需要灵活性时用通配符，遵循 PECS：只读的生产者用 ? extends，只写的消费者用 ? super。类和方法签名上的泛型信息会保留，Jackson 的 TypeReference 就是用匿名子类加反射拿到完整泛型类型。</p>`,
    code: { file: "Erasure.java", verified: true, src: "import java.lang.reflect.*;\nimport java.util.*;\n\npublic class Erasure {\n    // ? extends Number：只读（生产者 Producer），能传 List<Integer>、List<Double>\n    static double sum(List<? extends Number> nums) {\n        double s = 0;\n        for (Number n : nums) s += n.doubleValue();\n        // nums.add(1);  // 编译错误：不知道具体是哪种 Number，不让写\n        return s;\n    }\n\n    // ? super Integer：只写（消费者 Consumer），能传 List<Integer>、List<Number>、List<Object>\n    static void fill(List<? super Integer> box, int n) {\n        for (int i = 1; i <= n; i++) box.add(i);\n        Object first = box.get(0);  // 读出来只能当 Object\n    }\n\n    // 擦除后 T 变成 Object，所以 new T() 不行，要把 Class 传进来\n    static <T> T create(Class<T> type) throws Exception {\n        return type.getDeclaredConstructor().newInstance();\n    }\n\n    // \"超级类型令牌\"：匿名子类会把泛型实参记在 class 文件里（Jackson TypeReference 原理）\n    static abstract class TypeRef<T> {\n        Type type() { return ((ParameterizedType) getClass().getGenericSuperclass()).getActualTypeArguments()[0]; }\n    }\n\n    @SuppressWarnings(\"unchecked\") // 下面故意用 raw 类型制造\"堆污染\"\n    public static void main(String[] args) throws Exception {\n        System.out.println(sum(List.of(1, 2, 3)) + \" \" + sum(List.of(1.5, 2.5)));\n\n        List<Number> numbers = new ArrayList<>();\n        fill(numbers, 3);\n        System.out.println(numbers);\n\n        // List<Integer> 不是 List<Number> 的子类型（泛型不协变）\n        // List<Number> bad = new ArrayList<Integer>();  // 编译错误\n\n        // 擦除：运行时两个 List 是同一个类\n        List<String> a = new ArrayList<>();\n        List<Integer> b = new ArrayList<>();\n        System.out.println(a.getClass() == b.getClass());\n        System.out.println(a.getClass().getName());\n\n        // 堆污染：绕过编译检查塞进 Integer，到取出来强转时才炸\n        List raw = a;\n        raw.add(42);\n        System.out.println(\"size=\" + a.size());\n        try {\n            String s = a.get(0);\n        } catch (ClassCastException e) {\n            System.out.println(\"ClassCastException at get\");\n        }\n\n        StringBuilder sb = create(StringBuilder.class);\n        System.out.println(sb.append(\"by Class<T>\"));\n\n        Type t = new TypeRef<Map<String, List<Integer>>>() {}.type();\n        System.out.println(t);\n    }\n}", run: "java Erasure.java", output: "6.0 4.0\n[1, 2, 3]\ntrue\njava.util.ArrayList\nsize=1\nClassCastException at get\nby Class<T>\njava.util.Map<java.lang.String, java.util.List<java.lang.Integer>>" },
    quiz: [
      { code: "List<Number> nums = new ArrayList<Integer>();", opts: ["正常编译","编译错误"], ans: 1, explain: "泛型不协变，List<Integer> 不是 List<Number> 的子类型。" },
      { code: "List<? extends Number> list = new ArrayList<Integer>();\nlist.add(1);", opts: ["正常编译","编译错误"], ans: 1, explain: "编译器只知道是\"某种 Number\"，不能确定能放 Integer，所以禁止 add。" },
      { code: "List<String> a = new ArrayList<>();\nList<Integer> b = new ArrayList<>();\nSystem.out.println(a.getClass() == b.getClass());", opts: ["true","false"], ans: 0, explain: "类型擦除后运行时都是 ArrayList。" },
      { code: "void f(List<String> x) {}\nvoid f(List<Integer> x) {}\n// 同一个类里这样重载", opts: ["正常编译","编译错误"], ans: 1, explain: "擦除后两个方法签名都是 f(List)，冲突。" },
      { code: "要写一个方法把 1～10 加进集合，参数类型最灵活的是？", opts: ["List<Integer>","List<? extends Integer>","List<? super Integer>"], ans: 2, explain: "往里写数据，集合是消费者，用 ? super Integer，List<Number>、List<Object> 都能传。" },
    ],
    recall: [
      ["什么是类型擦除？为什么这么设计？","编译后把类型参数替换为上界（默认 Object）并插入强转，运行时不保留 T；为了兼容 Java 5 之前的代码。"],
      ["PECS 是什么？","Producer Extends, Consumer Super：只读取用 ? extends T，只写入用 ? super T。"],
      ["擦除了为什么 Jackson 还能拿到 List<User>？","类和方法签名上的泛型会保留在 class 文件里，TypeReference 用匿名子类把类型写进父类声明，再用反射读取。"],
    ],
    task: `写 <code>Pecs.java</code>：① 实现 <code>static &lt;T&gt; void copy(List&lt;? super T&gt; dest, List&lt;? extends T&gt; src)</code>，把 src 的元素追加到 dest；② 用它把 <code>List&lt;Integer&gt;</code> 复制进 <code>List&lt;Number&gt;</code> 和 <code>List&lt;Object&gt;</code>；③ 故意把两个通配符写反，记下编译器的报错原文，在注释里用自己的话解释原因。`,
    ai: "我今天学了 Java 泛型通配符和类型擦除。请扮演阿里二面面试官，从\"List<Integer> 能不能赋给 List<Number>\"开始，逐步追问到 PECS、类型擦除的原因和限制、Jackson TypeReference 的原理。每次只问一个问题，我答得不完整时追问，不要直接告诉我答案，最后给我打分。",
  },

  19: {
    goal: "分清 final 修饰变量、方法、类的含义，能写出真正的不可变类",
    why: "不可变对象天然线程安全，是并发编程和缓存 key 的基础；\"String 为什么是 final\"\"怎么设计不可变类\"是高频题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>模板方法</td><td>父类用 final 方法定好流程骨架，子类只填其中几步</td></tr>
<tr><td>加锁</td><td>用 synchronized 等让同一时间只有一个线程执行某段代码；第 19 周细讲</td></tr>
<tr><td>JMM</td><td>Java 内存模型，规定一个线程写的值什么时候对其他线程可见</td></tr>
<tr><td>volatile</td><td>修饰字段，一个线程改了其他线程马上能看到；第 19 周细讲</td></tr>
<tr><td>安全发布</td><td>对象构造完整后再让其他线程看到，它们读到的字段值不会是半成品</td></tr>
</table>
<p><b>结论</b>：<code>final</code> 只保证"<b>引用不能换</b>"，不保证"<b>对象内容不能改</b>"。真正的不可变类要靠 5 条规则一起做到。</p>
<p><b>1. final 的三种用法</b></p>
<table>
<tr><th>修饰</th><th>含义</th><th>例子</th></tr>
<tr><td>变量 / 字段</td><td>只能赋值一次</td><td><code>final List&lt;String&gt; src</code>：不能指向新 list，但能 add</td></tr>
<tr><td>方法</td><td>子类不能重写</td><td>模板方法里的固定流程</td></tr>
<tr><td>类</td><td>不能被继承</td><td>String、Integer、所有 record</td></tr>
</table>
<p>和 JS 的 <code>const</code> 一模一样：<code>const arr = []</code> 之后照样能 <code>arr.push(1)</code>。</p>
<p><b>2. 不可变类的 5 条规则</b></p>
<ol>
<li>类声明为 <code>final</code>，防止子类重写方法、暴露可变状态。</li>
<li>所有字段 <code>private final</code>。</li>
<li>不提供 setter。想"修改"就返回一个新对象（<code>withItem</code>），旧对象不变。</li>
<li>构造器里对可变参数做<b>防御性拷贝</b>：<code>this.items = List.copyOf(items)</code>。不拷贝的话，调用方手里还握着原 list，改一下你的对象就变了（示例里 src 加了"显示器"，o1 没受影响）。</li>
<li>getter 不能把内部可变对象直接交出去：返回只读集合或拷贝。</li>
</ol>
<p><b>3. 三种"只读集合"的区别</b></p>
<table>
<tr><th>写法</th><th>能改吗</th><th>原集合变了会跟着变吗</th><th>允许 null 吗</th></tr>
<tr><td><code>List.of(...)</code></td><td>不能</td><td>没有原集合</td><td>不允许</td></tr>
<tr><td><code>List.copyOf(list)</code></td><td>不能</td><td><b>不会</b>，是拷贝</td><td>不允许</td></tr>
<tr><td><code>Collections.unmodifiableList(list)</code></td><td>不能通过它改</td><td><b>会</b>，它只是视图</td><td>允许</td></tr>
</table>
<p>改这些集合会抛 <code>UnsupportedOperationException</code>；往 <code>List.of</code> / <code>List.copyOf</code> 里传 null 元素，创建时就直接抛 <code>NullPointerException</code>。注意它们都是<b>浅</b>不可变：元素本身如果是可变对象，还是能改元素的字段。</p>
<p><b>4. 不可变的好处</b></p>
<ul>
<li><b>线程安全</b>：没有人能改，多个线程随便读，不用加锁。</li>
<li><b>可以安全地做 HashMap 的 key</b>：hashCode 不会变（回忆第 12 天的坑）。</li>
<li><b>可以缓存和共享</b>：字符串常量池、Integer 缓存都建立在不可变之上。</li>
<li><b>好推理</b>：对象创建后状态固定，排查 bug 不用追"谁在哪里改了它"。React 要求 state 不可变更新，也是为了能用引用比较快速判断"变没变"。</li>
</ul>
<p>代价是每次修改都要新建对象，频繁修改的场景（大量字符串拼接）用可变的 StringBuilder 或 Builder 来组装，最后再生成不可变对象。</p>
<p><b>5. 加分点：final 字段的并发语义</b>：JMM（Java 内存模型）保证，对象构造完成后，其他线程看到这个对象时，一定能看到 final 字段被正确赋值的值；普通字段没有这个保证。这叫 final 的"安全发布"，第 19 周（并发专题，不是第 19 天）学 volatile 时会再提。</p>
<p><b>6. record 是浅不可变</b>：record 的字段是 final 的，但如果字段类型是 List，外面依然能改 list 内容。要在紧凑构造器里写 <code>items = List.copyOf(items);</code>。</p>
<p><b>面试这样答：</b>final 修饰变量表示只能赋值一次，修饰引用时只是引用不能变，对象内容仍可修改；修饰方法表示不能被重写，修饰类表示不能被继承，比如 String。设计不可变类要做到：类 final、字段 private final、不提供 setter、构造时对可变参数防御性拷贝、对外不暴露内部可变对象，需要修改时返回新对象。不可变对象天然线程安全，适合做 HashMap 的 key 和缓存，JMM 还保证 final 字段在构造完成后对其他线程可见。</p>`,
    code: { file: "Immutable.java", verified: true, src: "import java.util.*;\n\npublic class Immutable {\n    // 不可变类 5 步：final 类、private final 字段、不提供 setter、构造时防御性拷贝、对外返回只读视图\n    static final class Order {\n        private final String id;\n        private final List<String> items;\n        private final long totalCents;\n\n        Order(String id, List<String> items, long totalCents) {\n            this.id = id;\n            this.items = List.copyOf(items);      // 防御性拷贝：外面再改原 list 也影响不到我\n            this.totalCents = totalCents;\n        }\n\n        List<String> items() { return items; }   // List.copyOf 的结果本身就不可修改\n        long totalCents() { return totalCents; }\n\n        // 想\"修改\"就返回一个新对象，旧对象不变（和 React 的 setState({...state}) 一个思路）\n        Order withItem(String item, long priceCents) {\n            List<String> next = new ArrayList<>(items);\n            next.add(item);\n            return new Order(id, next, totalCents + priceCents);\n        }\n\n        @Override public String toString() { return id + items + totalCents; }\n    }\n\n    // final 方法不能被重写，final 类不能被继承（String、Integer 都是 final 类）\n    // static class Hack extends Order {}   // 编译错误：cannot inherit from final Order\n\n    public static void main(String[] args) {\n        final List<String> src = new ArrayList<>(List.of(\"键盘\"));\n        src.add(\"鼠标\");                         // final 只锁引用，内容照样能改\n        // src = new ArrayList<>();              // 编译错误：cannot assign a value to final variable src\n\n        Order o1 = new Order(\"A1\", src, 29_800);\n        src.add(\"显示器\");                        // 改原 list\n        System.out.println(o1);                  // o1 不受影响\n\n        Order o2 = o1.withItem(\"耳机\", 9_900);\n        System.out.println(o1 + \" | \" + o2);\n\n        try {\n            o1.items().add(\"偷偷加\");\n        } catch (UnsupportedOperationException e) {\n            System.out.println(\"UnsupportedOperationException: items 只读\");\n        }\n\n        // unmodifiableList 只是\"只读视图\"：原 list 变了，视图跟着变\n        List<String> base = new ArrayList<>(List.of(\"x\"));\n        List<String> view = Collections.unmodifiableList(base);\n        List<String> copy = List.copyOf(base);\n        base.add(\"y\");\n        System.out.println(view + \" \" + copy);\n\n        // String 也是不可变的：concat 返回新对象\n        String s = \"Java\";\n        String t = s.concat(\"21\");\n        System.out.println(s + \" \" + t);\n    }\n}", run: "java Immutable.java", output: "A1[键盘, 鼠标]29800\nA1[键盘, 鼠标]29800 | A1[键盘, 鼠标, 耳机]39700\nUnsupportedOperationException: items 只读\n[x, y] [x]\nJava Java21" },
    quiz: [
      { code: "final List<String> list = new ArrayList<>();\nlist.add(\"a\");\nSystem.out.println(list.size());", opts: ["1","编译错误","UnsupportedOperationException"], ans: 0, explain: "final 只锁住引用，不锁对象内容，add 正常。" },
      { code: "List<String> base = new ArrayList<>(List.of(\"x\"));\nList<String> view = Collections.unmodifiableList(base);\nbase.add(\"y\");\nSystem.out.println(view.size());", opts: ["1","2","UnsupportedOperationException"], ans: 1, explain: "unmodifiableList 只是只读视图，原集合变了它跟着变。" },
      { code: "List.of(\"a\", null);", opts: ["正常创建","NullPointerException"], ans: 1, explain: "List.of / List.copyOf 不允许 null 元素，创建时直接抛 NullPointerException。" },
      { code: "final class A {}\nclass B extends A {}", opts: ["正常编译","编译错误"], ans: 1, explain: "final 类不能被继承。" },
    ],
    recall: [
      ["final 修饰变量、方法、类分别是什么意思？","变量只能赋值一次（引用不能换，内容能改）；方法不能被重写；类不能被继承。"],
      ["怎么设计一个不可变类？","final 类、private final 字段、无 setter、构造时防御性拷贝、不暴露内部可变对象，修改返回新对象。"],
      ["List.copyOf 和 Collections.unmodifiableList 的区别？","copyOf 是独立拷贝，原集合变了不受影响；unmodifiableList 是只读视图，原集合变了会跟着变。"],
    ],
    task: `写 <code>Money.java</code>：不可变类 <code>Money(long cents, String currency)</code>。① 构造时校验 currency 只能是 CNY / USD，cents 不能为负；② 提供 <code>plus(Money other)</code>，币种不同抛异常，返回新对象；③ 正确重写 equals / hashCode / toString；④ 在 main 里证明：plus 之后原对象不变，把 Money 当 HashMap 的 key 能正常取值。可以用 record 实现，也可以用普通 final 类。`,
    ai: "我今天学了 final 和不可变对象。下面是我写的 Money 类（粘贴）。请你检查它是否真的不可变：有没有可以从外部修改状态的路径、有没有缺防御性拷贝、equals/hashCode 是否正确。只指出问题和原因，不要直接给改好的代码。",
  },

  20: {
    goal: "项目日 M3：用 Docker 起 PostgreSQL，通过 Prisma 把会话和消息存库，刷新页面不丢",
    why: "有了持久化才算真正的应用；\"中断时怎么保存已生成的内容\"\"消息表的索引怎么建\"是面试官顺着项目问的典型问题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Docker / compose</td><td>把数据库等服务装进容器一条命令启动，不用本机安装</td></tr>
<tr><td>volume</td><td>容器外的持久化目录，容器删了数据还在</td></tr>
<tr><td>ORM / Prisma</td><td>用代码对象操作数据库表，不手写 SQL；Prisma 是 TS 生态的 ORM</td></tr>
<tr><td>迁移 migration</td><td>记录表结构变更的脚本，按顺序执行，像数据库的 git commit</td></tr>
<tr><td>索引 / 联合索引</td><td>数据库给列建的有序目录，查询不用全表扫；第 9 周细讲</td></tr>
<tr><td>OFFSET 深分页</td><td>OFFSET 10000 要先数过前 1 万行再丢掉，越往后越慢</td></tr>
<tr><td>EXPLAIN</td><td>让数据库打印执行计划，看查询有没有走索引</td></tr>
<tr><td>cuid / Cascade</td><td>cuid 生成全局唯一字符串 ID；onDelete: Cascade 指删会话时连带删消息</td></tr>
</table>
<p>今天是<b>项目日（3 小时）</b>，在 M2 页面的基础上加数据库。数据流：<b>用户发送 → 存用户消息 → 流式生成 → 结束或中断时存助手消息</b>。</p>
<p><b>第 1 步：Docker 起数据库（20 分钟）</b></p>
<pre># docker-compose.yml
services:
  db:
    image: postgres:16
    env_file: .env    # POSTGRES_USER / POSTGRES_PASSWORD / POSTGRES_DB 写在 .env，不进 Git
    ports: ["5432:5432"]
    volumes: ["pgdata:/var/lib/postgresql/data"]
volumes:
  pgdata:</pre>
<ul>
<li><code>docker compose up -d</code> 一条命令起库。一定要挂 <b>volume</b>，否则容器删掉数据就没了。</li>
<li><code>.env</code> 里写 <code>DATABASE_URL</code>，<code>.env</code> 加进 .gitignore，仓库里只放 <code>.env.example</code>（不含真实密码）。</li>
</ul>
<p><b>第 2 步：设计表（30 分钟）</b></p>
<pre>// prisma/schema.prisma
model Conversation {
  id        String    @id @default(cuid())
  title     String
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  messages  Message[]
}
model Message {
  id             String       @id @default(cuid())
  conversationId String
  conversation   Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  role           String       // user / assistant / system
  content        String
  status         String       @default("done") // done / aborted / error
  createdAt      DateTime     @default(now())
  @@index([conversationId, createdAt])
}</pre>
<ul>
<li>关键点：<code>@@index([conversationId, createdAt])</code> 联合索引，"按会话查消息并按时间排序"这个最高频的查询能直接走索引，不用额外排序。</li>
<li><code>status</code> 字段记录这条回答是正常结束、用户中断还是出错，前端可以据此显示"已停止"标记。</li>
<li>M4 要做登录，可以先预留 <code>userId</code> 字段。</li>
</ul>
<p><b>第 3 步：迁移 + Prisma Client（20 分钟）</b></p>
<ul>
<li><code>npx prisma migrate dev --name init</code> 生成迁移文件并建表，迁移文件要提交到 Git。</li>
<li>坑：Next.js 开发模式热更新会反复 new PrismaClient，连接数被打满。要把实例挂在 <code>globalThis</code> 上复用（Prisma 文档里有标准写法）。</li>
</ul>
<p><b>第 4 步：接口（40 分钟）</b></p>
<ul>
<li><code>POST /api/conversations</code> 新建会话；<code>GET /api/conversations</code> 会话列表按 updatedAt 倒序。</li>
<li><code>GET /api/conversations/[id]/messages?before=时间&amp;limit=20</code>：用<b>游标分页</b>，不用 OFFSET，会话很长时也不会越翻越慢。</li>
<li>对话接口改为传 <code>conversationId</code>，服务端从库里取最近 N 条历史拼给模型，不再信任前端传来的完整历史。</li>
</ul>
<p><b>第 5 步：流式结束后再落库，中断也要存（40 分钟）</b></p>
<pre>let answer = '', status = 'done'
const tap = new TransformStream({
  transform(chunk, c) { answer += decoder.decode(chunk, { stream: true }); c.enqueue(chunk) },
  async flush() { await save(answer, status) },          // 正常结束
})
req.signal.addEventListener('abort', () =&gt; save(answer, 'aborted'))  // 用户停止 / 刷新</pre>
<ul>
<li>为什么不每个字写一次库：一次回答几百个增量，每次都写会把数据库打满。累积在内存里，结束时写一次。</li>
<li>坑：正常结束和中断两个分支可能都触发，<code>save</code> 里要用标志位保证<b>只写一次</b>。</li>
<li>上游报错时用 <code>status = 'error'</code> 保存已生成的部分，前端显示"生成失败，可重试"。</li>
<li>和下方代码 Demo 的对应关系：Demo 为了零依赖，用 for 循环模拟流，用 <code>try / catch / finally</code> 收口，finally 里统一保存一次；真实 Route Handler 里流是异步推过来的，没法包一个 try，所以拆成 <code>flush</code>（正常结束）+ abort 监听（中断）+ 上游错误回调（出错）三处，目的相同：三种情况都保存，且只保存一次。</li>
</ul>
<p><b>第 6 步：前端接入（20 分钟）</b>：进入页面先请求消息列表渲染历史；左侧简单的会话列表，点击切换；新会话的标题先用第一句话的前 20 个字。</p>
<p><b>第 7 步：验证（10 分钟）</b>：刷新页面历史还在；生成到一半点停止再刷新，能看到带"已停止"标记的半截回答；<code>docker compose down</code> 再 <code>up</code>，数据还在；在 psql 里执行 <code>EXPLAIN SELECT ... WHERE "conversationId" = ... ORDER BY "createdAt"</code>，确认用上了索引。</p>
<p>面试讲法：消息表按 (conversation_id, created_at) 建联合索引，保证按会话分页查询走索引；流式内容累积在内存里，正常结束、用户中断、上游出错三种情况都会落库并记录状态，且保证只写一次。</p>`,
    code: { file: "persist.mjs", verified: true, src: "// 本地模拟 M3：会话 / 消息落库 + 流式结束后保存（中断也保存已生成部分）\n// 用内存数组代替 PostgreSQL，用\"按 (conversationId, createdAt) 排好序的桶\"模拟联合索引\nlet clock = 1000 // 假时钟，保证输出确定\nconst now = () => clock++\nconst db = { conversations: [], messages: [], idx: new Map() } // idx: conversationId → 已按时间排序的消息\n\nfunction createConversation(userId, title) {\n  const c = { id: 'c' + (db.conversations.length + 1), userId, title, createdAt: now() }\n  db.conversations.push(c)\n  return c\n}\n\nfunction insertMessage(conversationId, role, content, status = 'done') {\n  const m = { id: db.messages.length + 1, conversationId, role, content, status, createdAt: now() }\n  db.messages.push(m)\n  if (!db.idx.has(conversationId)) db.idx.set(conversationId, [])\n  db.idx.get(conversationId).push(m) // createdAt 单调递增，追加即有序\n  return m\n}\n\n// 分页：走\"索引\"直接定位到会话的桶，再用游标 before 往前翻，避免 OFFSET 深分页\nfunction listMessages(conversationId, { before = Infinity, limit = 2 } = {}) {\n  const bucket = db.idx.get(conversationId) ?? []\n  return bucket.filter(m => m.createdAt < before).slice(-limit)\n}\n\n// 一轮对话：先存用户消息 → 流式生成 → finally 里保存助手消息（完整 / 中断 / 出错都存）\nasync function chatTurn(conversationId, question, tokens, { abortAt = -1, failAt = -1 } = {}) {\n  insertMessage(conversationId, 'user', question)\n  let answer = '', status = 'done'\n  try {\n    for (let i = 0; i < tokens.length; i++) {\n      if (i === abortAt) { status = 'aborted'; break } // 用户点了停止\n      if (i === failAt) throw new Error('上游超时')\n      answer += tokens[i]\n      await null // 模拟异步到达\n    }\n  } catch (e) {\n    status = 'error'\n  } finally {\n    if (answer || status !== 'done') insertMessage(conversationId, 'assistant', answer, status)\n  }\n  return status\n}\n\nconst c = createConversation('u1', '学 Java')\nconsole.log(await chatTurn(c.id, '什么是 JVM', ['执行', '字节码', '的', '虚拟机']))\nconsole.log(await chatTurn(c.id, '讲讲 GC', ['GC', '会', '自动', '回收', '内存'], { abortAt: 2 }))\nconsole.log(await chatTurn(c.id, '讲讲 JIT', ['JIT', '把', '热点'], { failAt: 1 }))\n\nfor (const m of db.messages) console.log(m.id, m.role.padEnd(9), m.status.padEnd(7), m.content)\nconst page1 = listMessages(c.id)\nconst page2 = listMessages(c.id, { before: page1[0].createdAt })\nconsole.log('第 1 页', page1.map(m => m.id), '第 2 页', page2.map(m => m.id))\n// 越权防护（M4 细做）：查询会话时必须带 userId\nconst mine = db.conversations.filter(x => x.id === c.id && x.userId === 'u2')\nconsole.log('u2 访问 c1：', mine.length ? '200' : '404')", run: "node persist.mjs", output: "done\naborted\nerror\n1 user      done    什么是 JVM\n2 assistant done    执行字节码的虚拟机\n3 user      done    讲讲 GC\n4 assistant aborted GC会\n5 user      done    讲讲 JIT\n6 assistant error   JIT\n第 1 页 [ 5, 6 ] 第 2 页 [ 3, 4 ]\nu2 访问 c1： 404" },
    quiz: [
      { code: "消息表最常见的查询是\"某个会话的消息按时间排序分页\"，索引怎么建？", opts: ["只给 createdAt 建索引","(conversationId, createdAt) 联合索引","给 content 建索引"], ans: 1, explain: "等值条件在前、排序字段在后的联合索引，过滤和排序都能用上。" },
      { code: "流式回答为什么不每收到一个字就 UPDATE 一次数据库？", opts: ["Prisma 不支持","写入次数太多，会把数据库压垮","会丢字"], ans: 1, explain: "一次回答几百个增量，应该在内存累积，结束或中断时写一次。" },
      { code: "docker compose down 再 up 后数据没了，最可能的原因？", opts: ["PostgreSQL 不支持持久化","没有挂载 volume","Prisma 迁移失败"], ans: 1, explain: "没挂 volume 时数据在容器的可写层里，容器删除数据就没了。" },
      { code: "会话有 5000 条消息，往前翻页用哪种方式更稳定？", opts: ["OFFSET 4980 LIMIT 20","游标：createdAt < 上一页最早时间 LIMIT 20"], ans: 1, explain: "OFFSET 要先扫过前面所有行，越往后越慢；游标分页直接从索引定位。" },
    ],
    recall: [
      ["流式回答怎么落库？中断了怎么办？","内容在内存累积，正常结束（flush）、用户中断（abort）、上游出错三种情况都保存并记录 status，用标志位保证只写一次。"],
      ["消息表的索引怎么设计？","按 (conversation_id, created_at) 建联合索引，按会话查询和按时间排序都走索引，分页用游标。"],
      ["Next.js 开发环境 Prisma 连接数打满的原因？","热更新反复创建 PrismaClient，每个实例都有连接池；把实例挂在 globalThis 上复用。"],
    ],
    task: `按 3 小时安排：① 完成上面 7 步；② 先跑一遍下方 <code>persist.mjs</code>，理解"先存用户消息 → 结束 / 中断 / 出错都存助手消息"的流程；③ 写一个 <code>docs/db.md</code>，放表结构和索引说明，以及一张 EXPLAIN 截图；④ README 里加"本地启动"三行命令（docker compose up、prisma migrate、pnpm dev）。最后到"项目"页填 M3 的仓库链接，逐条勾选验收标准（一条命令起库、表设计有索引、中断也保存已生成部分）。`,
    ai: "我在给 AI 对话应用做会话持久化（PostgreSQL + Prisma）。下面是我的 schema.prisma 和保存消息的代码（粘贴）。请站在大厂后端面试官的角度追问我：索引为什么这样建、流式中断时会不会重复写或漏写、会话很长时分页怎么做、以后多实例部署会不会有问题。一次问一个，我回答后再点评，不要直接给标准答案。",
  },

  21: {
    goal: "闭卷复盘第 3 周：讲清枚举、内部类与 lambda、泛型与类型擦除、不可变对象",
    why: "泛型擦除和不可变对象是从\"会写 Java\"到\"懂 Java\"的分水岭，二面经常从这里往深处追问",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，继续<b>先考再看</b>。</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷写出本周 5 个主题各自的 3 个关键词，再各写一道你觉得面试会问的题。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页过一遍第 15～19 天的卡片（第 8～12 天的卡片如果到期也一起做）。</li>
<li><b>15 分钟</b>：对照第 15～19 天的内容，补上漏掉的点。重点检查泛型那两天，这是本周最难的部分。</li>
<li><b>30 分钟</b>：到"面试"页选 <b>Java 后端八股 · 二面（深度）</b>做一轮，让它重点追问类型擦除和不可变对象；觉得吃力就先做一面。时间够再做一轮<b>项目深挖</b>，讲 M3 的消息表设计和中断保存。</li>
<li><b>10 分钟</b>：错题进错题本，写周复盘，规划下周（集合框架）。</li>
</ol>
<p><b>本周知识地图</b></p>
<table>
<tr><th>天</th><th>核心点</th><th>一定要能回答的面试题</th></tr>
<tr><td>第 15 天</td><td>enum 本质、字段与方法、switch 穷尽、EnumMap</td><td>枚举为什么适合做单例？为什么不能存 ordinal？</td></tr>
<tr><td>第 16 天</td><td>四种内部类、Outer.this、lambda vs 匿名类</td><td>内部类为什么可能内存泄漏？lambda 为什么只能捕获 final 变量？</td></tr>
<tr><td>第 17 天</td><td>泛型类、泛型方法、上界、Result&lt;T&gt;</td><td>泛型解决了什么问题？静态方法为什么不能用类的 T？</td></tr>
<tr><td>第 18 天</td><td>不协变、PECS、类型擦除、TypeReference</td><td>什么是类型擦除？带来哪些限制？</td></tr>
<tr><td>第 19 天</td><td>final 三种用法、不可变类 5 条、只读集合</td><td>怎么设计不可变类？String 为什么是 final？</td></tr>
<tr><td>第 20 天</td><td>M3：PostgreSQL + Prisma，中断也落库</td><td>消息表索引怎么建？中断时怎么保证只写一次？</td></tr>
</table>
<p><b>和下周的衔接</b>：下周学集合框架，会用到本周的三样东西：HashMap 的 key 依赖 equals / hashCode 和不可变性；集合 API 全是泛型和通配符（<code>addAll(Collection&lt;? extends E&gt;)</code>）；ArrayList 的迭代器就是成员内部类。</p>`,
    quiz: [
      { code: "enum Level { LOW, HIGH }\n// 下面哪个说法是错的？", opts: ["Level 隐式继承了 java.lang.Enum","Level 可以再 extends 一个别的类","Level 可以 implements 接口"], ans: 1, explain: "第 15 天：枚举已经隐式继承 Enum，Java 单继承，不能再 extends。" },
      { code: "class Page {\n  int size = 10;\n  Runnable r = new Runnable() {\n    int size = 20;\n    public void run() { System.out.println(this.size); }\n  };\n}\n// 调用 new Page().r.run() 输出？", opts: ["10","20"], ans: 1, explain: "第 16 天：匿名类里的 this 是匿名类自己。如果换成 lambda，就不能定义字段，this.size 会是 10。" },
      { code: "static <T> T first(List<T> list) { return list.get(0); }\nString s = first(List.of(\"a\", \"b\"));\n// 需要强转吗？", opts: ["需要 (String)","不需要，T 被推断为 String"], ans: 1, explain: "第 17 天：编译器根据参数推断 T，并在擦除后自动插入强转。" },
      { code: "Object obj = List.of(\"a\");\nSystem.out.println(obj instanceof List<String>);", opts: ["正常编译","编译错误"], ans: 1, explain: "第 18 天：类型擦除后运行时没有 String 这个信息，只能写 List<?>。" },
      { code: "record Cart(List<String> items) {}\nList<String> src = new ArrayList<>();\nCart c = new Cart(src);\nsrc.add(\"键盘\");\nSystem.out.println(c.items().size());", opts: ["0","1","UnsupportedOperationException"], ans: 1, explain: "第 19 天：record 是浅不可变，没有做防御性拷贝，外面改原 list 会影响到它。" },
      { code: "往集合里写入 Integer，参数用 List<? extends Number> 还是 List<? super Integer>？", opts: ["? extends Number","? super Integer"], ans: 1, explain: "第 18 天 PECS：写入是消费者，用 super。" },
    ],
    recall: [
      ["用一句话讲清类型擦除","编译期检查泛型，编译后把类型参数替换为上界并插入强转，运行时不保留具体类型，为了兼容老代码。"],
      ["本周最容易错的 3 个点？","枚举存 ordinal、lambda 捕获变量必须 final、final 只锁引用不锁内容。（写出你自己的版本）"],
    ],
    task: `在 <code>java-365/week03-review.md</code> 写周复盘：① 白纸上的 5 个主题关键词；② 周测错题和原因；③ 用不超过 150 字讲清"类型擦除是什么、为什么、有什么限制"；④ M3 的完成情况和一个你踩过的坑；⑤ 下周目标。push 到 GitHub。`,
    ai: "请你扮演阿里巴巴 Java 后端二面的面试官，考察第 3 周内容：枚举、内部类与 lambda、泛型类与泛型方法、通配符与类型擦除、final 与不可变对象。规则：1) 一次只问一个问题；2) 每个主题至少追问到底层原理一层，例如从\"怎么用通配符\"追问到\"为什么泛型不协变\"、从\"不可变类怎么写\"追问到\"final 字段的并发语义\"；3) 我答错时给提示，不直接给答案；4) 最后按\"准确性、深度、表达\"打分，列出我最该补的 3 个知识点。",
  },

});

Object.assign(window.VISUALS, {
  11: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>包</b>是门牌地址，<b>访问修饰符</b>是门禁等级</div></div>
<div class="meta"><div class="emo">🏢</div><div class="txt">像住小区：包名是<b>地址</b>（com.bear.shop = 熊家小区 shop 栋）。private 是卧室，只有自己进；default 是单元门，同楼的人能进；public 是小区广场，谁都能来。</div></div>
<h4 class="vt">包名就是一层层的文件夹</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>com.bear</b>公司（倒置域名）<i>≈ npm 的 @bear</i></div>
  <div class="nb n2"><div class="nl"><b>shop</b>业务模块<i>≈ packages/shop</i></div>
    <div class="nb n3"><div class="nl"><b>Product.java</b>全名 com.bear.shop.Product<i>≈ @bear/shop/Product</i></div></div></div></div></div>
<h4 class="vt">4 种门禁，谁能看见（条越长，能看见的人越多）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">public</span><i style="width:100%;--c:#3ecf8e"></i><em>所有地方</em></div>
  <div class="cup"><span class="cup-n">protected</span><i style="width:70%;--c:#6c8cff"></i><em>同包 + 别的包里的子类</em></div>
  <div class="cup"><span class="cup-n">default</span><i style="width:45%;--c:#f5b94a"></i><em>不写修饰符 · 只有同包</em></div>
  <div class="cup"><span class="cup-n">private</span><i style="width:18%;--c:#ff6b6b"></i><em>只有自己这个类</em></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ TS 习惯</b>不写修饰符 = public<br>protected 只给子类</div>
  <div class="box right"><b>✅ Java 规则</b>不写修饰符 = 包私有<br>protected 同包也能用</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>门牌地址</td><td>包 package</td><td>npm scope + 目录</td></tr>
  <tr><td>完整地址</td><td>全限定名</td><td>@bear/shop/Product</td></tr>
  <tr><td>名字简写</td><td>import</td><td>路径别名 @/（但不加载代码）</td></tr>
  <tr><td>直接用静态方法</td><td>import static</td><td>import { max } from</td></tr>
  <tr><td>同楼可进</td><td>包私有 default</td><td>-</td></tr></table>`,

  12: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>hashCode</b> 决定去哪个柜子找，<b>equals</b> 决定是不是要找的那个</div></div>
<div class="meta"><div class="emo">🗄️</div><div class="txt">像快递柜：先按<b>手机尾号</b>（hashCode）找到柜子，再核对<b>取件码</b>（equals）。尾号算错了，取件码再对也打不开别人的柜子。</div></div>
<h4 class="vt">HashMap.get(key) 分两关</h4>
<div class="gates">
  <div class="gt g-in"><b>① 算 hashCode</b>key.hashCode()<span>决定去哪个桶</span></div>
  <div class="gt g-chk"><b>② 桶里比 equals</b>key.equals(已有的 key)<span>决定是不是同一个</span></div>
  <div class="gt g-safe"><b>③ 命中</b>返回对应的 value<span>两关都过才算找到</span></div>
</div>
<h4 class="vt">三种写法的结果</h4>
<div class="traps">
  <div class="trap"><code>都不重写</code><b>equals=false</b><span>比的是地址，内容一样也不相等</span></div>
  <div class="trap"><code>只重写 equals</code><b>contains=false</b><span>hashCode 不同，去错了桶</span></div>
  <div class="trap ok"><code>两个一起重写</code><b>size=1</b><span>Set 去重、Map 查找都正常</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 可变字段做 key</b>放进 Set 后改 name<br>→ 再也找不到、删不掉</div>
  <div class="box right"><b>✅ key 用不可变对象</b>record / final 字段<br>放进去后不会变</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>所有类的祖宗</td><td>Object</td><td>Object.prototype</td></tr>
  <tr><td>内容是否相等</td><td>equals</td><td>lodash isEqual</td></tr>
  <tr><td>柜子编号</td><td>hashCode</td><td>-</td></tr>
  <tr><td>两个不同对象编号撞了</td><td>哈希冲突</td><td>-</td></tr>
  <tr><td>打印成文字</td><td>toString</td><td>toString / JSON.stringify</td></tr></table>`,

  13: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：浏览器 → <b>Route Handler</b> → 大模型，一条流<b>边收边显示</b>，随时能<b>停</b></div></div>
<div class="meta"><div class="emo">🚿</div><div class="txt">像<b>花洒</b>：水从总阀（大模型）经过家里的水管（Route Handler）流到花洒（页面）。关掉花洒的同时要<b>关总阀</b>，不然水（Token）白白流走。</div></div>
<h4 class="vt">正向：文字一路流过来</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🖥️</div><b>页面</b><span>getReader()</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🧩</div><b>Route Handler</b><span>Key 只在这里</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔁</div><b>SSE 转文本</b><span>TransformStream</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🤖</div><b>大模型</b><span>stream: true</span></div>
</div>
<h4 class="vt">反向：点停止，取消信号一路传回去</h4>
<div class="steps">
  <div class="st"><b>1</b><span>用户点"停止" → ctrl.abort()，前端 fetch 中断</span></div>
  <div class="st"><b>2</b><span>浏览器断开连接 → 服务端 req.signal 触发 abort</span></div>
  <div class="st"><b>3</b><span>上游 fetch 带着 req.signal → 大模型请求被取消</span></div>
  <div class="st ok"><b>✓</b><span>已生成的文字保留在页面上，不再消耗 Token</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 危险写法</b>dangerouslySetInnerHTML<br>渲染模型输出 → XSS</div>
  <div class="box right"><b>✅ 安全写法</b>react-markdown 默认模式<br>不渲染原始 HTML</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>服务端接口文件</td><td>Route Handler</td><td>app/api/xx/route.ts</td></tr>
  <tr><td>一块一块地读</td><td>ReadableStream reader</td><td>-</td></tr>
  <tr><td>边流边加工</td><td>TransformStream</td><td>管道 pipe</td></tr>
  <tr><td>取消按钮</td><td>AbortController</td><td>AbortController</td></tr>
  <tr><td>不可信内容注入脚本</td><td>XSS</td><td>XSS</td></tr></table>`,

  14: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">第 2 周复盘：能把<b>封装 → 继承 → 多态 → 接口</b>串成一段话讲出来</div></div>
<div class="meta"><div class="emo">🧱</div><div class="txt">面向对象像<b>搭积木</b>：类是积木块，接口是积木的<b>凸点规格</b>，规格对上就能拼。今天检查每块积木你能不能闭着眼说出用途。</div></div>
<h4 class="vt">本周知识地图</h4>
<div class="tree">
  <div class="tn top">🧱 面向对象（上）<i>第 8～12 天</i></div>
  <div class="tk">
    <div class="tn">封装<i>private + 方法校验</i></div>
    <div class="tn">继承 / 多态<i>方法看实际对象</i></div>
    <div class="tn">接口 / record<i>面向接口编程</i></div>
    <div class="tn">包与修饰符<i>最小可见原则</i></div>
    <div class="tn shared">Object<i>equals + hashCode 一起改</i></div>
  </div>
</div>
<h4 class="vt">本周最容易混的 3 组</h4>
<div class="traps">
  <div class="trap"><code>重载 vs 重写</code><b>编译期 vs 运行期</b><span>只有返回值不同不算重载</span></div>
  <div class="trap"><code>抽象类 vs 接口</code><b>是什么 vs 能做什么</b><span>单继承，多实现，优先接口</span></div>
  <div class="trap"><code>protected vs default</code><b>多了子类</b><span>两者同包都能访问</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>把数据锁起来</td><td>封装</td><td>闭包私有变量</td></tr>
  <tr><td>一个遥控器管多台机器</td><td>多态</td><td>-</td></tr>
  <tr><td>插座标准</td><td>接口</td><td>TS interface</td></tr>
  <tr><td>合上书自己回想</td><td>检索练习</td><td>-</td></tr></table>`,

  15: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>枚举</b>是一张写死的<b>选项清单</b>，每个选项都是独一无二的对象</div></div>
<div class="meta"><div class="emo">🚦</div><div class="txt">像<b>红绿灯</b>：只有红黄绿三种，不会出现"紫灯"。每种灯还能自带说明（code、中文名），规定好下一步能切到哪个灯。</div></div>
<h4 class="vt">订单状态机：只能沿箭头走</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#8b91a5">10</div><b>CREATED</b><span>待支付</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">20</div><b>PAID</b><span>已支付</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">30</div><b>SHIPPED</b><span>已发货</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">40</div><b>DONE</b><span>已完成</span></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">-1</div><b>CANCELLED</b><span>待支付 / 已支付可取消</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 魔法数字 + 存 ordinal</b>int status = 21; // 写错不报错<br>插入新状态后 ordinal 全错位</div>
  <div class="box right"><b>✅ 枚举 + 存 code</b>Status.PAID<br>读库时 Status.of(20)</div></div>
<div class="duo">
  <div class="side a"><h4>TS enum</h4><div class="sr">编译成普通对象</div><div class="sr">不能带方法</div><div class="sr bad">数字枚举能赋任意数字</div></div>
  <div class="side b"><h4>Java enum</h4><div class="sr">是一个类，常量是单例</div><div class="sr">能带字段、构造器、方法</div><div class="sr ok">只能是声明过的常量</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>选项清单</td><td>enum</td><td>字面量联合类型</td></tr>
  <tr><td>按名字找选项</td><td>valueOf</td><td>Status["PAID"]</td></tr>
  <tr><td>第几个选项</td><td>ordinal</td><td>数组下标</td></tr>
  <tr><td>键只能是枚举的 Map</td><td>EnumMap</td><td>Record&lt;Status, number&gt;</td></tr>
  <tr><td>规定能切到哪</td><td>状态机</td><td>XState</td></tr></table>`,

  16: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">内部类会偷偷<b>攥着外部对象</b>不放，所以能 <b>static</b> 就 static</div></div>
<div class="meta"><div class="emo">🎒</div><div class="txt">像<b>店员背着整家店</b>出门：成员内部类（店员）身上带着一根绳子拴着外部对象（店）。店员一直不回来，店就永远拆不掉。</div></div>
<h4 class="vt">成员内部类对象里藏着什么</h4>
<div class="mem">
  <div class="mrow"><div class="vars"><span class="var">c</span></div><div class="ma">指向</div>
    <div class="mo heap"><span class="zl">Clerk 对象：name + 隐藏的 InnerDemo.this</span><span class="obj">"小熊" + 🔗</span></div></div>
  <div class="mrow"><div class="vars"><span class="var">🔗</span></div><div class="ma">指向</div>
    <div class="mo pool"><span class="zl">外部对象 InnerDemo：店员在，它就回收不了</span><span class="obj">shop = "白熊旗舰店"</span></div></div>
</div>
<div class="duo">
  <div class="side a"><h4>匿名类 new Runnable(){}</h4><div class="sr">this = 匿名类自己</div><div class="sr">生成 InnerDemo$1.class</div><div class="sr">任何接口、类都能用</div><div class="sr">可以有字段</div></div>
  <div class="side b"><h4>Lambda () -&gt; {}</h4><div class="sr">this = 外部对象</div><div class="sr">不生成单独的 class 文件</div><div class="sr">只能用于函数式接口</div><div class="sr">没有自己的状态</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ lambda 里改外部变量</b>int n = 0;<br>list.forEach(x -&gt; n++); // 编译错误</div>
  <div class="box right"><b>✅ 换一种写法</b>long n = list.stream().count();<br>或 AtomicInteger</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>类里的独立小类</td><td>静态嵌套类</td><td>模块内部的类</td></tr>
  <tr><td>拴着外部对象的类</td><td>成员内部类</td><td>闭包</td></tr>
  <tr><td>用完即扔的实现</td><td>匿名类</td><td>匿名函数</td></tr>
  <tr><td>只能有一个抽象方法</td><td>函数式接口</td><td>函数类型 () =&gt; void</td></tr>
  <tr><td>赋值后没再改过</td><td>effectively final</td><td>-</td></tr></table>`,

  17: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>泛型</b>是给盒子贴<b>类型标签</b>，放错东西编译时就报错</div></div>
<div class="meta"><div class="emo">🏷️</div><div class="txt">像<b>贴了标签的收纳盒</b>：标"袜子"的盒子塞不进衣服。没标签的盒子（raw List）啥都能塞，拿出来才发现不对。</div></div>
<h4 class="vt">一个 Result&lt;T&gt;，能装任何类型的 data</h4>
<div class="sock">
  <div class="sk-c">📦 record Result&lt;T&gt;(int code, String msg, T data)<i>后端统一返回体</i></div>
  <div class="sk-p">
    <div class="sk">Result&lt;String&gt;<i>data 是 String</i></div>
    <div class="sk">Result&lt;UserDTO&gt;<i>data 是 UserDTO</i></div>
    <div class="sk future">Result&lt;PageResult&lt;T&gt;&gt;<i>分页，第 8 周用</i></div>
  </div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 没有标签（raw List）</b>raw.add(42);<br>(String) raw.get(1) → 运行时炸</div>
  <div class="box right"><b>✅ 贴了标签</b>List&lt;String&gt; list;<br>list.add(42) → 编译就报错</div></div>
<h4 class="vt">TS 和 Java 写法对照</h4>
<div class="duo">
  <div class="side a"><h4>TS</h4><div class="sr">function max&lt;T&gt;(a: T[]): T</div><div class="sr">T extends { id: number }</div><div class="sr">Array&lt;number&gt;</div></div>
  <div class="side b"><h4>Java</h4><div class="sr">static &lt;T&gt; T max(List&lt;T&gt; a)</div><div class="sr">T extends Comparable&lt;T&gt;</div><div class="sr bad">List&lt;int&gt; 不行 → List&lt;Integer&gt;</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>类型标签</td><td>类型参数 T</td><td>TS 泛型 T</td></tr>
  <tr><td>带标签的类</td><td>泛型类</td><td>class Box&lt;T&gt;</td></tr>
  <tr><td>带标签的方法</td><td>泛型方法</td><td>泛型函数</td></tr>
  <tr><td>标签要满足的条件</td><td>上界 extends</td><td>T extends ...</td></tr>
  <tr><td>右边省略类型</td><td>菱形语法 &lt;&gt;</td><td>类型推断</td></tr></table>`,

  18: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">泛型标签只在<b>编译时</b>检查，编译完就被<b>撕掉</b>了</div></div>
<div class="meta"><div class="emo">🛃</div><div class="txt">像<b>海关安检</b>：入关（编译）时逐个查标签，查完就把标签撕了。进了国内（运行时），箱子看起来都一样，只剩少量写在<b>报关单</b>（类签名）上的信息。</div></div>
<h4 class="vt">类型擦除：编译前后对比</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📝</div><b>源码</b><span>List&lt;String&gt;</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🛃</div><b>编译检查</b><span>类型对不对</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">✂️</div><b>擦除</b><span>T → Object</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">📦</div><b>字节码</b><span>List + 自动强转</span></div>
</div>
<h4 class="vt">PECS：读用 extends，写用 super</h4>
<div class="duo">
  <div class="side a"><h4>📤 ? extends Number（生产者）</h4><div class="sr">能传 List&lt;Integer&gt; / List&lt;Double&gt;</div><div class="sr ok">读：拿出来是 Number</div><div class="sr bad">写：不能 add</div></div>
  <div class="side b"><h4>📥 ? super Integer（消费者）</h4><div class="sr">能传 List&lt;Integer&gt; / List&lt;Number&gt; / List&lt;Object&gt;</div><div class="sr ok">写：能 add Integer</div><div class="sr bad">读：只能当 Object</div></div>
</div>
<h4 class="vt">擦除带来的 3 个限制</h4>
<div class="traps">
  <div class="trap"><code>new T()</code><b>编译错误</b><span>运行时不知道 T，传 Class&lt;T&gt; 进来</span></div>
  <div class="trap"><code>instanceof List&lt;String&gt;</code><b>编译错误</b><span>只能写 List&lt;?&gt;</span></div>
  <div class="trap ok"><code>TypeReference</code><b>能拿到类型</b><span>签名上的泛型没被擦掉</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>标签被撕掉</td><td>类型擦除</td><td>TS 编译后类型全没</td></tr>
  <tr><td>只往外拿</td><td>? extends 上界通配符</td><td>readonly 数组</td></tr>
  <tr><td>只往里放</td><td>? super 下界通配符</td><td>-</td></tr>
  <tr><td>子类盒子不能当父类盒子用</td><td>泛型不协变</td><td>TS 数组是协变的</td></tr>
  <tr><td>绕过检查塞错东西</td><td>堆污染</td><td>as any</td></tr></table>`,

  19: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>final</b> 只锁住<b>地址</b>，不可变对象要连<b>内容</b>一起锁</div></div>
<div class="meta"><div class="emo">🔏</div><div class="txt">final 像把<b>门牌号焊死</b>：房子不能换，但屋里的家具照样能搬。不可变对象是<b>整栋楼封存</b>，想改只能照着盖一栋新的。</div></div>
<h4 class="vt">final 的三种用法</h4>
<div class="traps">
  <div class="trap ok"><code>final 变量</code><b>只赋值一次</b><span>引用不能换，内容还能改，同 JS const</span></div>
  <div class="trap ok"><code>final 方法</code><b>不能重写</b><span>固定流程不让子类改</span></div>
  <div class="trap ok"><code>final 类</code><b>不能继承</b><span>String、Integer、record</span></div>
</div>
<h4 class="vt">不可变类 5 步</h4>
<div class="steps">
  <div class="st"><b>1</b><span>类加 final，不让子类捣乱</span></div>
  <div class="st"><b>2</b><span>字段全部 private final</span></div>
  <div class="st"><b>3</b><span>不写 setter，"修改"返回新对象（withItem）</span></div>
  <div class="st"><b>4</b><span>构造器里防御性拷贝：List.copyOf(items)</span></div>
  <div class="st ok"><b>5</b><span>getter 不交出内部可变对象</span></div>
</div>
<div class="pair"><div class="box wrong"><b>⚠️ 只读视图</b>Collections.unmodifiableList(base)<br>base 变了，视图跟着变</div>
  <div class="box right"><b>✅ 独立拷贝</b>List.copyOf(base)<br>base 怎么变都不影响</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>门牌焊死</td><td>final</td><td>const</td></tr>
  <tr><td>整栋楼封存</td><td>不可变对象</td><td>Object.freeze（但它是浅的）</td></tr>
  <tr><td>收到东西先复印一份</td><td>防御性拷贝</td><td>[...arr]</td></tr>
  <tr><td>改就返回新的</td><td>with 方法</td><td>setState({...state})</td></tr>
  <tr><td>改只读集合报的错</td><td>UnsupportedOperationException</td><td>严格模式下改 frozen 对象报错</td></tr></table>`,

  20: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：消息<b>存进 PostgreSQL</b>，流式回答<b>结束或中断时写一次</b>，刷新不丢</div></div>
<div class="meta"><div class="emo">📒</div><div class="txt">像<b>会议记录员</b>：发言时先在草稿纸上记（内存），散会或被打断时一次性誊到正式本子（数据库），并注明"中途结束"。</div></div>
<h4 class="vt">M3 的四层结构</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>页面</b>React 客户端组件</div><div class="fl-r">进入时加载历史消息，左侧会话列表<em>停止的回答显示"已停止"</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>Route Handler</b>app/api/...</div><div class="fl-r">先存用户消息 → 流式转发 → flush / abort 时存助手消息<em>标志位保证只写一次</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>Prisma</b>ORM</div><div class="fl-r">schema.prisma 定义表，migrate 生成迁移<em>PrismaClient 挂 globalThis 复用</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>PostgreSQL</b>Docker</div><div class="fl-r">docker compose up -d 一条命令起库<em>挂 volume，容器删了数据还在</em></div></div>
  <div class="base"></div>
</div>
<h4 class="vt">一条助手消息的三种结局，都要落库</h4>
<div class="gates">
  <div class="gt g-safe"><b>正常结束</b>status = done<span>TransformStream flush()</span></div>
  <div class="gt g-in"><b>用户停止 / 刷新</b>status = aborted<span>req.signal 触发 abort</span></div>
  <div class="gt g-chk"><b>上游出错</b>status = error<span>保存已生成部分，前端可重试</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一条命令起数据库</td><td>docker compose</td><td>pnpm dev</td></tr>
  <tr><td>容器外的数据盘</td><td>volume</td><td>-</td></tr>
  <tr><td>用对象操作数据库</td><td>ORM / Prisma</td><td>-</td></tr>
  <tr><td>按会话 + 时间排好的目录</td><td>联合索引</td><td>-</td></tr>
  <tr><td>记住上次翻到哪</td><td>游标分页</td><td>无限滚动的 cursor</td></tr></table>`,

  21: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">第 3 周复盘：能讲清<b>枚举、内部类、泛型擦除、不可变</b>背后的"为什么"</div></div>
<div class="meta"><div class="emo">🔭</div><div class="txt">上周学会<b>用积木</b>，这周看<b>积木内部的结构</b>。面试官二面最爱问"为什么这样设计"，今天就练这个。</div></div>
<h4 class="vt">今天约 2 小时，按顺序走</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸回忆</b><span>5 个主题关键词</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>做下面的题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>重点看泛型</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">30'</div><b>模拟面试</b><span>Java 八股 · 二面</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">10'</div><b>记错题</b><span>week03-review</span></div>
</div>
<h4 class="vt">每个主题背后的"为什么"</h4>
<div class="arr"><span class="al">枚举</span><i>单例</i><i>加载</i><i>==</i><i class="z">序号</i></div>
<div class="arr"><span class="al">内部类</span><i>外部</i><i>this</i><i>泄漏</i><i class="z">捕获</i></div>
<div class="arr"><span class="al">泛型</span><i>编译</i><i>擦除</i><i>PECS</i><i class="z">new</i></div>
<div class="arr"><span class="al">不可变</span><i>锁定</i><i>拷贝</i><i>线程</i><i class="z">视图</i></div>
<div class="pair"><div class="box wrong"><b>灰色格子 = 本周的坑</b>存 ordinal 序号、改捕获的变量、new T()、把只读视图当拷贝</div>
  <div class="box right"><b>蓝色格子 = 原理关键词</b>单例、外部引用、擦除、防御性拷贝……每个词都要能展开说 30 秒</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>标签被撕掉</td><td>类型擦除</td><td>TS 编译后类型全没</td></tr>
  <tr><td>读用 extends，写用 super</td><td>PECS</td><td>-</td></tr>
  <tr><td>收到东西先复印一份</td><td>防御性拷贝</td><td>[...arr]</td></tr>
  <tr><td>合上书自己回想</td><td>检索练习</td><td>-</td></tr></table>`,

});
