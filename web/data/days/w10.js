// 第 64～77 天（第 10～11 周：持久层、鉴权与安全）
// 所有 verified: true 的代码都已在 JDK 21 / Node 24 实际运行，output 为真实输出。
Object.assign(window.DAYS, {
  64: {
    goal: "看懂 JDBC 的标准写法，理解连接池为什么必须有，能说清 HikariCP 的核心参数",
    why: "线上\"接口突然全部超时\"很多是连接池打满或连接泄漏；面试常问连接池原理和参数怎么配",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>TCP 三次握手</td><td>建立网络连接前客户端和服务端来回确认 3 次，要花时间</td></tr><tr><td>wait_timeout</td><td>MySQL 参数：连接空闲超过这么久，服务端主动断开（默认 8 小时）</td></tr><tr><td>线程</td><td>程序里同时干活的执行单位，每个请求通常占一个线程</td></tr><tr><td>锁竞争</td><td>多个线程抢同一把锁，抢不到就排队，越多越慢</td></tr><tr><td>CAS</td><td>比较并交换：值没被别人改过才写入，不加锁的并发更新</td></tr><tr><td>ConcurrentBag</td><td>HikariCP 自己写的连接容器，用 CAS 减少锁竞争</td></tr></table>
<p><b>结论</b>：数据库连接很贵，不能每个请求都新建。连接池提前建好一批连接，请求来了<b>借</b>，用完<b>还</b>，到上限就<b>排队等</b>，等太久就报超时。</p>
<p><b>JDBC 是什么</b>：Java 访问数据库的标准接口，MySQL、PostgreSQL 各自提供驱动去实现它。MyBatis、JPA 底层都是 JDBC。标准写法如下（参考，需要 MySQL）：</p>
<pre>try (Connection conn = dataSource.getConnection();
     PreparedStatement ps = conn.prepareStatement(
         "SELECT id, name FROM user WHERE id = ?")) {
    ps.setLong(1, 1001L);              // 参数绑定，防 SQL 注入
    try (ResultSet rs = ps.executeQuery()) {
        while (rs.next()) System.out.println(rs.getString("name"));
    }
}   // try-with-resources 自动 close：池化连接的 close 是"还回池子"</pre>
<p><b>为什么要连接池</b>：新建一条连接要 TCP 三次握手、MySQL 认证、初始化会话，耗时是毫秒级，而一条简单查询可能只要零点几毫秒。前端类比：HTTP 的 keep-alive，或者 Prisma 的 <code>connection_limit</code>。</p>
<table>
<tr><th>HikariCP 参数</th><th>默认值</th><th>说明</th></tr>
<tr><td>maximum-pool-size</td><td>10</td><td>最大连接数。不是越大越好，MySQL 线程切换也有成本</td></tr>
<tr><td>minimum-idle</td><td>等于最大值</td><td>官方建议不设，做成固定大小的池</td></tr>
<tr><td>connection-timeout</td><td>30 秒</td><td>借不到连接最多等多久，线上一般调到 3 秒左右，快速失败</td></tr>
<tr><td>max-lifetime</td><td>30 分钟</td><td>连接最长存活时间，要比 MySQL 的 wait_timeout 短，否则会拿到已被服务端断开的连接</td></tr>
<tr><td>leak-detection-threshold</td><td>0（关闭）</td><td>借出超过这个时间没还就打日志，用来查连接泄漏</td></tr>
</table>
<pre>spring:
  datasource:
    url: jdbc:mysql://localhost:3306/demo
    username: &#36;{DB_USER}
    password: &#36;{DB_PASSWORD}      # 从环境变量读，不写死
    hikari:
      maximum-pool-size: 10
      connection-timeout: 3000</pre>
<ul>
<li><b>池子开多大</b>：HikariCP 文档给的经验公式是 <code>CPU 核数 × 2 + 磁盘数</code>，大多数服务 10～20 就够。慢 SQL 不解决，加连接只会把数据库压垮。</li>
<li><b>连接泄漏</b>：借了不还（没 close、异常路径没关。比如把 <code>conn.close()</code> 写在 try 块最后一行，中途抛异常就跳过了这一行），池子很快被借光，所有请求卡在 connection-timeout。所以一律用 try-with-resources。</li>
<li><b>HikariCP 为什么快</b>：用 ConcurrentBag 管理连接（优先从当前线程用过的连接里取，减少锁竞争），自己实现的 FastList 去掉了范围检查，代码路径很短。</li>
</ul>
<p><b>面试这样答：</b>建连接要握手和认证，成本远高于一次查询，所以用连接池复用。HikariCP 是 Spring Boot 默认的池，借连接时先拿空闲的，没有就在上限内新建，到上限就排队，超过 connection-timeout 抛异常。我会把超时调短做快速失败，max-lifetime 设得比 MySQL wait_timeout 短，再开泄漏检测；池子大小按核数估算，不靠加连接掩盖慢 SQL。</p>`,
    code: { file: "MiniPool.java", verified: true, src: "import java.util.concurrent.*;\nimport java.util.concurrent.atomic.AtomicInteger;\n\npublic class MiniPool {\n    // 模拟一条物理连接：真实场景是 TCP + MySQL 握手 + 认证，创建很贵\n    record RealConn(int id) {}\n\n    // 借出去的\"代理连接\"：业务调 close() 时不是真关闭，而是还回池子\n    static class PooledConn implements AutoCloseable {\n        final RealConn real; final MiniPool pool; boolean closed;\n        PooledConn(RealConn real, MiniPool pool) { this.real = real; this.pool = pool; }\n        String query(String sql) { return \"conn-\" + real.id() + \" 执行 \" + sql; }\n        @Override public void close() {\n            if (closed) return;          // 防止重复归还\n            closed = true;\n            pool.idle.offer(real);       // 还回空闲队列\n        }\n    }\n\n    final BlockingQueue<RealConn> idle = new LinkedBlockingQueue<>();\n    final AtomicInteger created = new AtomicInteger();\n    final int maxSize; final long timeoutMs;\n\n    MiniPool(int maxSize, long timeoutMs) { this.maxSize = maxSize; this.timeoutMs = timeoutMs; }\n\n    PooledConn borrow() throws InterruptedException {\n        RealConn c = idle.poll();                            // 1. 先拿空闲的\n        if (c == null && created.get() < maxSize) {          // 2. 没空闲且没到上限，新建（演示版，HikariCP 用 CAS 保证并发安全）\n            c = new RealConn(created.incrementAndGet());\n            System.out.println(\"新建物理连接 conn-\" + c.id());\n        }\n        if (c == null) c = idle.poll(timeoutMs, TimeUnit.MILLISECONDS); // 3. 到上限就排队等\n        if (c == null) throw new IllegalStateException(\"获取连接超时：池已满 \" + maxSize + \" 个\");\n        return new PooledConn(c, this);\n    }\n\n    public static void main(String[] args) throws Exception {\n        MiniPool pool = new MiniPool(2, 100);\n        // try-with-resources：用完自动 close，也就是自动归还\n        try (PooledConn a = pool.borrow()) {\n            System.out.println(a.query(\"SELECT 1\"));\n        }\n        try (PooledConn b = pool.borrow()) {\n            System.out.println(b.query(\"SELECT 2\") + \"（复用，没有新建）\");\n        }\n        PooledConn x = pool.borrow();\n        PooledConn y = pool.borrow();\n        System.out.println(\"借出 2 个，空闲 \" + pool.idle.size());\n        try {\n            pool.borrow();                                   // 第 3 个：超过 maxSize\n        } catch (IllegalStateException e) {\n            System.out.println(e.getMessage());\n        }\n        x.close(); y.close(); x.close();                     // 重复 close 不会重复归还\n        System.out.println(\"归还后空闲 \" + pool.idle.size() + \"，累计创建 \" + pool.created.get());\n    }\n}", run: "java MiniPool.java", output: "新建物理连接 conn-1\nconn-1 执行 SELECT 1\nconn-1 执行 SELECT 2（复用，没有新建）\n新建物理连接 conn-2\n借出 2 个，空闲 0\n获取连接超时：池已满 2 个\n归还后空闲 2，累计创建 2" },
    quiz: [
      { code: "Connection conn = dataSource.getConnection();\n// ... 查询 ...\nconn.close();\n// 用的是 HikariCP，close 之后物理连接怎样了？", opts: ["被真正断开","还回连接池，等下一个请求复用"], ans: 1, explain: "池给你的是代理连接，close 被改写成\"归还\"。" },
      { code: "maximum-pool-size=10，10 个连接都被慢 SQL 占着，第 11 个请求会怎样？", opts: ["立刻新建第 11 个连接","排队等待，超过 connection-timeout 抛异常","直接复用别人正在用的连接"], ans: 1, explain: "到上限后只能等别人归还，等超时就报 Connection is not available。" },
      { code: "下面哪种写法最容易造成连接泄漏？", opts: ["try-with-resources 包住 Connection","try 里 getConnection，close 写在 try 的最后一行","交给 MyBatis 管理连接"], ans: 1, explain: "try 里中途抛异常，最后一行的 close 就执行不到。" },
      { code: "线上接口偶发报\"连接已关闭\"，最可能要调哪个参数？", opts: ["maximum-pool-size","max-lifetime 要小于 MySQL 的 wait_timeout","minimum-idle"], ans: 1, explain: "MySQL 会主动断开空闲太久的连接，池里的连接要在那之前自己退休。" },
    ],
    recall: [
      ["为什么要用连接池？","建连接要 TCP 握手、认证、初始化会话，成本远高于一次查询；连接池复用连接并限制总数，保护数据库。"],
      ["HikariCP 最重要的几个参数？","maximum-pool-size（上限，默认 10）、connection-timeout（借不到等多久）、max-lifetime（要小于 wait_timeout）、leak-detection-threshold（查泄漏）。"],
      ["连接池打满了怎么排查？","看是否有慢 SQL 或长事务占着连接、是否有连接泄漏（开泄漏检测），而不是先调大池子。"],
    ],
    task: "在 <code>MiniPool.java</code> 基础上改：① 加一个 <code>activeCount()</code> 方法返回当前借出数；② 模拟\"忘记 close\"：借 2 个都不还，第 3 次借时打印\"疑似连接泄漏\"并给出借出数。提交代码和运行截图。",
    ai: "我刚学了 JDBC 和 HikariCP 连接池。请你扮演面试官，围绕\"线上接口突然全部超时，日志里是 Connection is not available\"这个场景追问我排查思路，一次只问一个问题，我答完再点评，不要直接给答案。",
  },

  65: {
    goal: "会写 MyBatis 的 Mapper 和动态 SQL，彻底分清 #{} 和 ${}，知道 SQL 注入怎么来的",
    why: "MyBatis 是国内大厂 Java 后端最常用的持久层框架；#{} 和 ${} 的区别几乎是必考题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>JDK 动态代理</td><td>运行时凭接口造出一个实现对象，类似 JS 的 Proxy</td></tr><tr><td>Mapper 代理</td><td>MyBatis 用动态代理给 Mapper 接口生成的实现，调用时去找 SQL</td></tr><tr><td>BoundSql</td><td>MyBatis 拼好的最终 SQL 和参数列表</td></tr><tr><td>map-underscore-to-camel-case</td><td>配置开关：列名 user_name 自动对应字段 userName</td></tr></table>
<p><b>结论</b>：MyBatis 让你自己写 SQL，再把结果自动映射成 Java 对象。参数一律用 <code>#{}</code>（预编译占位符），只有表名、排序字段这种不能用占位符的地方才用 <code>&#36;{}</code>，而且必须走白名单。</p>
<p><b>三件套</b>：Mapper 接口 + XML（或注解）里的 SQL + 结果映射。Spring Boot 启动时为接口生成代理，你调 <code>userMapper.selectById(1)</code>，代理找到对应 SQL 去执行。前端类比：像写好的一组 API 函数，签名在接口里，实现由框架生成。</p>
<p><b>接口和 XML 怎么对上</b>：生成代理用的是 <b>JDK 动态代理</b>（运行时凭接口造出实现对象）。调用方法时，代理拿"接口全名 + 方法名"去找 SQL，所以 XML 的 <code>namespace</code> 必须写接口全名（如 <code>com.bear.mapper.UserMapper</code>），<code>&lt;select id&gt;</code> 必须等于方法名。XML 一般放在 <code>src/main/resources/mapper/</code>，再配 <code>mybatis.mapper-locations: classpath:mapper/*.xml</code> 告诉 MyBatis 去哪扫描。</p>
<pre>public interface UserMapper {
    User selectById(Long id);
    List&lt;User&gt; search(UserQuery q);
}</pre>
<pre>&lt;select id="search" resultMap="userMap"&gt;
  SELECT id, user_name, age FROM user
  &lt;where&gt;
    &lt;if test="name != null"&gt;AND user_name = #{name}&lt;/if&gt;
    &lt;if test="minAge != null"&gt;AND age &gt;= #{minAge}&lt;/if&gt;
    &lt;if test="ids != null and ids.size() &gt; 0"&gt;
      AND id IN
      &lt;foreach collection="ids" item="id" open="(" separator="," close=")"&gt;#{id}&lt;/foreach&gt;
    &lt;/if&gt;
  &lt;/where&gt;
&lt;/select&gt;
&lt;resultMap id="userMap" type="User"&gt;
  &lt;id column="id" property="id"/&gt;
  &lt;result column="user_name" property="name"/&gt;
&lt;/resultMap&gt;</pre>
<table>
<tr><th>标签</th><th>作用</th></tr>
<tr><td>&lt;if&gt;</td><td>条件成立才拼这一段，相当于 JSX 里的 <code>cond &amp;&amp; ...</code></td></tr>
<tr><td>&lt;where&gt;</td><td>有条件才加 WHERE，并去掉开头多余的 AND / OR</td></tr>
<tr><td>&lt;set&gt;</td><td>UPDATE 时用，去掉末尾多余的逗号</td></tr>
<tr><td>&lt;foreach&gt;</td><td>遍历集合生成 IN (?, ?, ?) 或批量插入</td></tr>
<tr><td>resultMap</td><td>列名和字段名不一致时手动映射；简单场景开 <code>map-underscore-to-camel-case</code>；也可以在 SQL 里给列起别名 <code>SELECT user_name AS name</code>，列名和字段名一致就能自动映射</td></tr>
</table>
<p><b>#{} 和 &#36;{} 的区别</b>：</p>
<ul>
<li><code>#{}</code>：生成 <code>?</code> 占位符，值通过 PreparedStatement 单独发给数据库，数据库只把它当数据，不会当 SQL 执行。</li>
<li><code>&#36;{}</code>：直接把字符串拼进 SQL 文本。用户输入 <code>x' OR '1'='1</code>，WHERE 条件就变成恒为真，整张表被查出来；更恶劣的能拼出 DROP、UNION 读别的表。</li>
<li>排序字段、动态表名不能用占位符，只能 <code>&#36;{}</code>，这时必须用白名单校验，不在名单里就用默认值。硬用 <code>#{sort}</code> 会生成 <code>ORDER BY ?</code>，传入 age 后等于 <code>ORDER BY 'age'</code>：按一个字符串常量排序，每行的排序值都一样，等于没排序，而且不报错。</li>
</ul>
<p><b>面试这样答：</b>#{} 会被替换成问号占位符，走 PreparedStatement 预编译，参数只当数据处理，能防 SQL 注入；&#36;{} 是字符串直接拼接，用户输入能改变 SQL 结构。所以参数一律用 #{}，只有 ORDER BY 字段、表名这类没法用占位符的地方用 &#36;{}，并且用白名单校验。动态 SQL 我常用 where、if、foreach，where 标签会自动处理多余的 AND。</p>`,
    code: { file: "DynamicSql.java", verified: true, src: "import java.util.*;\n\npublic class DynamicSql {\n    // 查询条件：null 表示前端没传，对应 MyBatis 的 <if test=\"name != null\">\n    record UserQuery(String name, Integer minAge, List<Long> ids) {}\n\n    // 拼好的 SQL + 按顺序排好的参数，相当于 MyBatis 的 BoundSql\n    record BoundSql(String sql, List<Object> params) {}\n\n    // ✅ 模拟 #{}：值不进 SQL 文本，只放占位符 ?，交给 PreparedStatement 绑定\n    static BoundSql build(UserQuery q) {\n        StringBuilder sql = new StringBuilder(\"SELECT id, name, age FROM user\");\n        List<String> where = new ArrayList<>();\n        List<Object> params = new ArrayList<>();\n        if (q.name() != null) { where.add(\"name = ?\"); params.add(q.name()); }\n        if (q.minAge() != null) { where.add(\"age >= ?\"); params.add(q.minAge()); }\n        if (q.ids() != null && !q.ids().isEmpty()) {              // <foreach> 生成 IN (?, ?, ?)\n            where.add(\"id IN (\" + String.join(\", \", Collections.nCopies(q.ids().size(), \"?\")) + \")\");\n            params.addAll(q.ids());\n        }\n        // <where> 标签的作用：有条件才加 WHERE，并自动去掉多余的 AND\n        if (!where.isEmpty()) sql.append(\" WHERE \").append(String.join(\" AND \", where));\n        return new BoundSql(sql.toString(), params);\n    }\n\n    // ❌ 模拟 ${}：直接把用户输入拼进 SQL 文本\n    static String concat(String name) {\n        return \"SELECT id, name, age FROM user WHERE name = '\" + name + \"'\";\n    }\n\n    public static void main(String[] args) {\n        System.out.println(build(new UserQuery(null, null, null)));\n        System.out.println(build(new UserQuery(\"bear\", 18, null)));\n        System.out.println(build(new UserQuery(null, 20, List.of(1L, 2L, 3L))));\n\n        String evil = \"x' OR '1'='1\";                              // 攻击者在搜索框输入的内容\n        System.out.println(\"拼接：\" + concat(evil));                // 条件恒为真，整表被查出\n        BoundSql safe = build(new UserQuery(evil, null, null));\n        System.out.println(\"参数化：\" + safe.sql() + \"  参数=\" + safe.params());\n\n        // 排序字段只能用 ${}，必须用白名单兜底\n        Set<String> allowed = Set.of(\"id\", \"age\", \"created_at\");\n        for (String sort : List.of(\"age\", \"age; DROP TABLE user\")) {\n            String col = allowed.contains(sort) ? sort : \"id\";\n            System.out.println(\"ORDER BY \" + col);\n        }\n    }\n}", run: "java DynamicSql.java", output: "BoundSql[sql=SELECT id, name, age FROM user, params=[]]\nBoundSql[sql=SELECT id, name, age FROM user WHERE name = ? AND age >= ?, params=[bear, 18]]\nBoundSql[sql=SELECT id, name, age FROM user WHERE age >= ? AND id IN (?, ?, ?), params=[20, 1, 2, 3]]\n拼接：SELECT id, name, age FROM user WHERE name = 'x' OR '1'='1'\n参数化：SELECT id, name, age FROM user WHERE name = ?  参数=[x' OR '1'='1]\nORDER BY age\nORDER BY id" },
    quiz: [
      { code: "<select id=\"find\">\n  SELECT * FROM user WHERE name = ${name}\n</select>\n// name 传入 \"1 OR 1=1\"", opts: ["只查出名字是 \"1 OR 1=1\" 的人","查出整张表","编译错误"], ans: 1, explain: "${} 直接拼接，SQL 变成 WHERE name = 1 OR 1=1，条件恒为真。" },
      { code: "<where>\n  <if test=\"name != null\">AND name = #{name}</if>\n  <if test=\"age != null\">AND age = #{age}</if>\n</where>\n// name、age 都是 null，生成的 SQL？", opts: ["SELECT ... WHERE","SELECT ...（没有 WHERE）","SELECT ... WHERE AND"], ans: 1, explain: "<where> 在里面没有内容时不输出 WHERE。" },
      { code: "按前端传来的字段排序 ORDER BY ?，用 #{sort} 会怎样？", opts: ["正常按该字段排序","变成按一个字符串常量排序，排序失效","报 SQL 注入错误"], ans: 1, explain: "占位符只能代表值，ORDER BY 'age' 是按常量排序。排序字段要用 ${} + 白名单。" },
      { code: "数据库列 user_name，Java 字段 name，查出来 name 是 null，怎么修？", opts: ["把 #{} 换成 ${}","用 resultMap 或给列起别名 AS name","加 @Transactional"], ans: 1, explain: "列名和属性名对不上就映射不上，用 resultMap 或别名解决。" },
    ],
    recall: [
      ["#{} 和 ${} 的区别？","#{} 是预编译占位符，参数只当数据，防注入；${} 是字符串拼接，用于表名 / 排序字段，必须白名单校验。"],
      ["MyBatis 常用的动态 SQL 标签？","if、where（去多余 AND）、set（去多余逗号）、foreach（IN 和批量插入）、choose/when/otherwise。"],
      ["Mapper 接口没有实现类，为什么能调用？","MyBatis 启动时用 JDK 动态代理为接口生成实现，按\"接口全名 + 方法名\"找到对应 SQL 执行。"],
    ],
    task: "给 <code>DynamicSql.java</code> 增加一个 <code>buildUpdate(long id, String name, Integer age)</code>：模拟 <code>&lt;set&gt;</code> 标签，只更新非 null 字段，生成 <code>UPDATE user SET name = ?, age = ? WHERE id = ?</code>，字段全为 null 时抛异常。打印 3 种情况的 SQL 和参数。",
    ai: "我在学 MyBatis 的 #{} 和 ${}。请你给我 3 段 MyBatis XML，让我判断每段有没有 SQL 注入风险、为什么、怎么改。一段一段给，我答完你再点评，不要先公布答案。",
  },

  66: {
    goal: "会用 MyBatis-Plus 的 BaseMapper 完成单表 CRUD，用条件构造器写动态查询",
    why: "大厂和外包项目里单表增删改查基本都用 MyBatis-Plus；面试会问它和 MyBatis 的关系、Wrapper 的坑",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>方法引用</td><td>User::getName 把方法当值传，类似 JS 传 u =&gt; u.name</td></tr><tr><td>泛型 BaseMapper&lt;T&gt;</td><td>T 是实体类型，写 BaseMapper&lt;User&gt; 就得到操作 User 的全套方法</td></tr><tr><td>雪花算法</td><td>见第 45 天：时间戳 + 机器号 + 序号生成的 64 位 ID</td></tr><tr><td>IService / ServiceImpl</td><td>MP 提供的通用 Service 接口和默认实现，继承即用</td></tr><tr><td>saveBatch</td><td>批量插入，一次提交多条，比循环 insert 快</td></tr></table>
<p><b>结论</b>：MyBatis-Plus（MP）是 MyBatis 的增强包，<b>单表 CRUD 不用写 SQL</b>，继承 <code>BaseMapper&lt;T&gt;</code> 就有 insert、selectById、updateById、deleteById、selectList 等方法；复杂条件用 Wrapper 链式拼；多表 Join 和复杂报表还是回到 XML 手写。</p>
<pre>@TableName("user")
public class User {
    @TableId(type = IdType.ASSIGN_ID)   // 雪花算法生成 id
    private Long id;
    private String name;                // 默认驼峰转下划线
    private Integer age;
    private String city;
}

public interface UserMapper extends BaseMapper&lt;User&gt; {}

// 推荐 Lambda 写法：字段名写错编译期就能发现
List&lt;User&gt; list = userMapper.selectList(
    new LambdaQueryWrapper&lt;User&gt;()
        .eq(city != null, User::getCity, city)        // 第一个参数是条件开关
        .like(StringUtils.hasText(kw), User::getName, kw)
        .ge(User::getAge, 20)
        .orderByDesc(User::getAge));
// SELECT ... FROM user WHERE city = ? AND age &gt;= ? ORDER BY age DESC</pre>
<table>
<tr><th>方法</th><th>SQL</th></tr>
<tr><td>eq / ne</td><td>= / &lt;&gt;</td></tr>
<tr><td>gt / ge / lt / le</td><td>&gt; / &gt;= / &lt; / &lt;=</td></tr>
<tr><td>like / likeRight</td><td>LIKE '%x%' / LIKE 'x%'（后者能走索引）</td></tr>
<tr><td>in / between</td><td>IN (...) / BETWEEN a AND b</td></tr>
<tr><td>orderByDesc / select</td><td>ORDER BY ... DESC / 只查部分列</td></tr>
<tr><td>or / and(嵌套)</td><td>OR / 括号分组</td></tr>
</table>
<ul>
<li><b>QueryWrapper vs LambdaQueryWrapper</b>：前者写字符串列名，拼错只能运行时发现；后者用方法引用 <code>User::getName</code>，重构安全，优先用。</li>
<li><b>条件开关</b>：<code>eq(boolean condition, ...)</code> 为 false 时整条忽略，代替一堆 if，相当于 XML 里的 <code>&lt;if&gt;</code>。</li>
<li><b>坑 1：空条件 = 全表</b>。所有条件都没生效时，<code>update(entity, wrapper)</code>、<code>delete(wrapper)</code> 会作用于全表。可以开 MP 的防全表更新删除插件 BlockAttackInnerInterceptor。</li>
<li><b>坑 2：updateById 默认忽略 null 字段</b>。想把某个字段改成 null，要用 <code>LambdaUpdateWrapper.set(User::getCity, null)</code>。</li>
<li><b>坑 3：or 的优先级</b>。<code>.eq(a).or().eq(b).eq(c)</code> 生成 <code>a OR b AND c</code>，需要分组时用 <code>.and(w -&gt; w.eq(a).or().eq(b))</code>。</li>
<li>Service 层可以继承 <code>IService / ServiceImpl</code>，多了 saveBatch、lambdaQuery() 等便捷方法。</li>
</ul>
<p><b>面试这样答：</b>MyBatis-Plus 在 MyBatis 上做增强，不改原有功能。单表 CRUD 继承 BaseMapper 直接用，动态条件用 LambdaQueryWrapper，靠方法引用拿列名，写错编译期就报错；每个条件方法都有 boolean 开关，代替 XML 里的 if。复杂多表查询我仍然写 XML。用的时候注意三点：空条件会变成全表操作，所以开防全表插件；updateById 忽略 null；or 要用 and 嵌套分组。</p>`,
    code: { file: "MiniWrapper.java", verified: true, src: "import java.util.*;\nimport java.util.function.*;\n\npublic class MiniWrapper {\n    record User(long id, String name, int age, String city) {}\n\n    // 模拟 MyBatis-Plus 的 QueryWrapper：链式调用，同时生成 SQL 片段和内存过滤条件\n    static class Query {\n        final List<String> sql = new ArrayList<>();\n        final List<Object> params = new ArrayList<>();\n        Predicate<User> filter = u -> true;\n        Comparator<User> order = null;\n        String orderSql = \"\";\n\n        // condition 为 false 时整条忽略，对应 MP 的 eq(boolean condition, column, val)\n        Query eq(boolean condition, String col, Function<User, Object> getter, Object val) {\n            if (!condition) return this;\n            sql.add(col + \" = ?\"); params.add(val);\n            filter = filter.and(u -> Objects.equals(getter.apply(u), val));\n            return this;\n        }\n        Query ge(String col, ToIntFunction<User> getter, int val) {\n            sql.add(col + \" >= ?\"); params.add(val);\n            filter = filter.and(u -> getter.applyAsInt(u) >= val);\n            return this;\n        }\n        Query like(boolean condition, String col, Function<User, String> getter, String val) {\n            if (!condition) return this;\n            sql.add(col + \" LIKE ?\"); params.add(\"%\" + val + \"%\");   // MP 会自动帮你加 %\n            filter = filter.and(u -> getter.apply(u).contains(val));\n            return this;\n        }\n        Query orderByDesc(String col, ToIntFunction<User> getter) {\n            orderSql = \" ORDER BY \" + col + \" DESC\";\n            order = Comparator.comparingInt(getter).reversed();\n            return this;\n        }\n        String toSql() {\n            String where = sql.isEmpty() ? \"\" : \" WHERE \" + String.join(\" AND \", sql);\n            return \"SELECT * FROM user\" + where + orderSql + \"  \" + params;\n        }\n        List<User> run(List<User> table) {                         // 模拟 userMapper.selectList(wrapper)\n            var s = table.stream().filter(filter);\n            return (order == null ? s : s.sorted(order)).toList();\n        }\n    }\n\n    public static void main(String[] args) {\n        List<User> table = List.of(\n                new User(1, \"bear\", 30, \"深圳\"), new User(2, \"panda\", 25, \"北京\"),\n                new User(3, \"bearkid\", 19, \"深圳\"), new User(4, \"fox\", 35, \"深圳\"));\n\n        String city = \"深圳\", keyword = \"bear\";\n        String emptyName = \"\";                                     // 前端没填的搜索框\n        Query q = new Query()\n                .eq(city != null, \"city\", User::city, city)\n                .like(!emptyName.isEmpty(), \"name\", User::name, emptyName) // 条件不成立，被跳过\n                .ge(\"age\", User::age, 20)\n                .orderByDesc(\"age\", User::age);\n        System.out.println(q.toSql());\n        q.run(table).forEach(u -> System.out.println(\"  \" + u.name() + \" \" + u.age()));\n\n        Query q2 = new Query().like(!keyword.isEmpty(), \"name\", User::name, keyword);\n        System.out.println(q2.toSql());\n        System.out.println(\"  命中 \" + q2.run(table).size() + \" 条\");\n    }\n}", run: "java MiniWrapper.java", output: "SELECT * FROM user WHERE city = ? AND age >= ? ORDER BY age DESC  [深圳, 20]\n  fox 35\n  bear 30\nSELECT * FROM user WHERE name LIKE ?  [%bear%]\n  命中 2 条" },
    quiz: [
      { code: "new LambdaQueryWrapper<User>()\n  .eq(false, User::getCity, \"深圳\")\n  .ge(User::getAge, 18)\n// 生成的 WHERE？", opts: ["WHERE city = ? AND age >= ?","WHERE age >= ?","WHERE city = ?"], ans: 1, explain: "第一个参数 false，eq 整条被跳过。" },
      { code: "// 项目没有开防全表插件 BlockAttackInnerInterceptor\nString kw = request.getKeyword(); // 前端没传，是 null\nuserMapper.delete(new LambdaQueryWrapper<User>()\n  .eq(kw != null, User::getName, kw));\n// 会删掉多少行？", opts: ["0 行","整张表","抛异常"], ans: 1, explain: "条件全部失效，变成 DELETE FROM user。开了 BlockAttackInnerInterceptor 才会被拦截报错，所以要开防全表删除插件或先校验参数。" },
      { code: "user.setCity(null);\nuserMapper.updateById(user);\n// 数据库里 city 会变成 NULL 吗？", opts: ["会","不会，默认策略忽略 null 字段"], ans: 1, explain: "默认字段策略是 NOT_NULL，null 字段不参与 UPDATE。要用 UpdateWrapper.set 显式置空。" },
      { code: "LambdaQueryWrapper 相比 QueryWrapper 最大的好处？", opts: ["执行更快","列名用方法引用，写错编译期就能发现","自动分页"], ans: 1, explain: "性能一样，区别在类型安全和重构友好。" },
    ],
    recall: [
      ["MyBatis-Plus 和 MyBatis 的关系？","MP 是 MyBatis 的增强，只做增强不做改变：单表 CRUD 免 SQL，Wrapper 拼条件，分页、逻辑删除等插件；复杂 SQL 仍写 XML。"],
      ["为什么推荐 LambdaQueryWrapper？","用 User::getName 方法引用代替字符串列名，写错编译期报错，改字段名时 IDE 能一起重构。"],
      ["Wrapper 使用中最危险的坑？","条件全部为 false 时 update / delete 变成全表操作，要开 BlockAttackInnerInterceptor 或先校验参数。"],
    ],
    task: "在 <code>MiniWrapper.java</code> 的 Query 里加一个 <code>in(String col, Function&lt;User,Object&gt; getter, Collection&lt;?&gt; vals)</code>，生成 <code>col IN (?, ?)</code>；再加一个防护：<code>delete()</code> 方法在没有任何条件时抛 <code>IllegalStateException(\"禁止全表删除\")</code>。打印正常和被拦截两种情况。",
    ai: "我在学 MyBatis-Plus 的条件构造器。请你出 3 道\"写出生成的 SQL\"的题目（包含条件开关、or 优先级、空条件），一次给一道，我写完 SQL 你再判断对错并解释。",
  },

  67: {
    goal: "会用 MyBatis-Plus 分页插件和逻辑删除，知道深分页为什么慢、怎么优化",
    why: "列表页分页是每个后台必做的功能；\"深分页优化\"和\"逻辑删除的唯一索引冲突\"是面试常考的工程题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>@Bean</td><td>见第 43 天：在配置类里把方法返回的对象注册给容器</td></tr><tr><td>MyBatis 拦截器</td><td>SQL 执行前后插入逻辑的扩展点，分页插件靠它改写 SQL</td></tr></table>
<p><b>结论</b>：分页插件做的事就是把一条查询改写成两条：先 <code>COUNT</code> 出总数，再拼上 <code>LIMIT offset, size</code> 查当前页。逻辑删除插件把 DELETE 改写成 <code>UPDATE ... SET deleted = 1</code>，并在所有查询后面自动加 <code>deleted = 0</code>。</p>
<pre>@Configuration
public class MybatisPlusConfig {
    @Bean
    public MybatisPlusInterceptor mybatisPlusInterceptor() {
        MybatisPlusInterceptor i = new MybatisPlusInterceptor();
        i.addInnerInterceptor(new PaginationInnerInterceptor(DbType.MYSQL));
        return i;
    }
}
// 使用：current 从 1 开始
Page&lt;Article&gt; page = articleMapper.selectPage(new Page&lt;&gt;(3, 10),
        new LambdaQueryWrapper&lt;Article&gt;().orderByDesc(Article::getId));
page.getRecords(); page.getTotal(); page.getPages();</pre>
<pre># application.yml 开启逻辑删除
mybatis-plus:
  global-config:
    db-config:
      logic-delete-field: deleted
      logic-delete-value: 1
      logic-not-delete-value: 0</pre>
<p><b>分页插件原理</b>：它是 MyBatis 的拦截器，在 SQL 执行前拦下来改写。<code>offset = (current - 1) × size</code>，总页数 = total ÷ size 向上取整。前端类比：和 axios 拦截器统一加 header 是一个思路。</p>
<p><b>深分页为什么慢</b>：<code>LIMIT 1000000, 10</code> 要先扫过前 100 万行再丢掉，只留 10 行。页数越深越慢。优化办法：</p>
<table>
<tr><th>方案</th><th>做法</th><th>适用</th></tr>
<tr><td>游标分页</td><td><code>WHERE id &gt; 上一页最后的 id ORDER BY id LIMIT 10</code></td><td>信息流、"加载更多"，不能跳页。按新到旧展示（<code>ORDER BY id DESC</code>）时方向反过来：<code>WHERE id &lt; 上一页最后的 id ORDER BY id DESC LIMIT 10</code></td></tr>
<tr><td>延迟关联</td><td>先在索引上查出 10 个 id，再 JOIN 回表取整行</td><td>必须支持跳页的后台</td></tr>
<tr><td>限制最大页数</td><td>只允许翻前 100 页，再往后引导用搜索</td><td>搜索结果页</td></tr>
<tr><td>不查总数</td><td><code>page.setSearchCount(false)</code></td><td>大表 COUNT 很慢时</td></tr>
</table>
<p><b>逻辑删除的利弊</b>：</p>
<ul>
<li>好处：数据可恢复、可审计，订单、用户这类数据一般不允许物理删除。</li>
<li>坑 1：<b>唯一索引冲突</b>。用户名 bear 删除后再注册 bear，唯一索引 <code>(username)</code> 冲突。做法是把删除标记改成删除时间或 id，唯一索引建在 <code>(username, deleted)</code> 上，删除时 <code>deleted = id</code>。和上面的全局配置怎么配合：未删除值仍是 0，查询条件 <code>deleted = 0</code> 不变；只是已删除值从 1 换成 id。全局 <code>logic-delete-value: 1</code> 给普通表用，需要唯一索引的表在实体字段上用 <code>@TableLogic(value = "0", delval = "id")</code> 单独覆盖，接入后看一眼 SQL 日志，确认生成的是 <code>SET deleted = id</code>。</li>
<li>坑 2：自己写的 XML SQL <b>不会</b>自动加 deleted = 0，要手动加。</li>
<li>坑 3：表越来越大，要定期归档冷数据。</li>
</ul>
<p><b>面试这样答：</b>MP 的分页插件是 MyBatis 拦截器，执行前把 SQL 改写成 COUNT 和 LIMIT 两条。深分页慢是因为 LIMIT 大 offset 要先扫描再丢弃前面的行，我会优先用 id 游标分页，必须跳页时用延迟关联先查 id，再限制最大页数。逻辑删除把 DELETE 改成 UPDATE 标记，查询自动带 deleted = 0；要注意唯一索引冲突，可以把删除标记存成 id 并建联合唯一索引，手写 XML 也要记得加条件。</p>`,
    code: { file: "PageDemo.java", verified: true, src: "import java.util.*;\nimport java.util.stream.*;\n\npublic class PageDemo {\n    record Row(long id, String title, int deleted) {}\n    record Page(long current, long size, long total, long pages, List<Long> ids) {}\n\n    static List<Row> table = new ArrayList<>();\n\n    // 模拟逻辑删除插件：所有查询自动拼上 deleted = 0\n    static String withLogicDelete(String sql) { return sql + \" WHERE deleted = 0\"; }\n\n    // 模拟分页插件：一条 SQL 拆成 count 查询 + LIMIT 查询\n    static Page selectPage(String sql, long current, long size) {\n        String real = withLogicDelete(sql);\n        String countSql = \"SELECT COUNT(*) FROM (\" + real + \") t\";\n        long offset = (current - 1) * size;                       // 第 3 页、每页 10 条 → 跳过 20 条\n        String pageSql = real + \" LIMIT \" + offset + \", \" + size;\n        System.out.println(countSql);\n        System.out.println(pageSql);\n        List<Row> alive = table.stream().filter(r -> r.deleted() == 0).toList();\n        long total = alive.size();\n        List<Long> ids = alive.stream().skip(offset).limit(size).map(Row::id).toList();\n        long pages = (total + size - 1) / size;                   // 向上取整\n        return new Page(current, size, total, pages, ids);\n    }\n\n    // 模拟逻辑删除：deleteById 实际执行的是 UPDATE\n    static void deleteById(long id) {\n        System.out.println(\"UPDATE article SET deleted = 1 WHERE id = \" + id + \" AND deleted = 0\");\n        table.replaceAll(r -> r.id() == id ? new Row(r.id(), r.title(), 1) : r);\n    }\n\n    // 游标分页：记住上一页最后一条 id，用 WHERE id > ? 代替大 offset\n    static List<Long> nextPage(long lastId, int size) {\n        System.out.println(\"SELECT * FROM article WHERE deleted = 0 AND id > \" + lastId + \" ORDER BY id LIMIT \" + size);\n        return table.stream().filter(r -> r.deleted() == 0 && r.id() > lastId)\n                .limit(size).map(Row::id).toList();\n    }\n\n    public static void main(String[] args) {\n        IntStream.rangeClosed(1, 23).forEach(i -> table.add(new Row(i, \"文章\" + i, 0)));\n        System.out.println(selectPage(\"SELECT * FROM article\", 3, 10));\n        deleteById(21);\n        Page p = selectPage(\"SELECT * FROM article\", 3, 10);\n        System.out.println(\"删除后：total=\" + p.total() + \" 第 3 页=\" + p.ids());\n        System.out.println(\"数据库里还剩 \" + table.size() + \" 行（只是打了删除标记）\");\n        System.out.println(nextPage(20, 10));\n    }\n}", run: "java PageDemo.java", output: "SELECT COUNT(*) FROM (SELECT * FROM article WHERE deleted = 0) t\nSELECT * FROM article WHERE deleted = 0 LIMIT 20, 10\nPage[current=3, size=10, total=23, pages=3, ids=[21, 22, 23]]\nUPDATE article SET deleted = 1 WHERE id = 21 AND deleted = 0\nSELECT COUNT(*) FROM (SELECT * FROM article WHERE deleted = 0) t\nSELECT * FROM article WHERE deleted = 0 LIMIT 20, 10\n删除后：total=22 第 3 页=[22, 23]\n数据库里还剩 23 行（只是打了删除标记）\nSELECT * FROM article WHERE deleted = 0 AND id > 20 ORDER BY id LIMIT 10\n[22, 23]" },
    quiz: [
      { code: "一共 23 条数据，size = 10，查第 3 页，LIMIT 的写法是？", opts: ["LIMIT 30, 10","LIMIT 20, 10","LIMIT 3, 10"], ans: 1, explain: "offset = (3 - 1) × 10 = 20。" },
      { code: "total = 23，size = 10，pages 等于多少？", opts: ["2","3","2.3"], ans: 1, explain: "向上取整：(23 + 10 - 1) / 10 = 3。" },
      { code: "开启逻辑删除后，调用 articleMapper.deleteById(21) 实际执行的 SQL？", opts: ["DELETE FROM article WHERE id = 21","UPDATE article SET deleted = 1 WHERE id = 21 AND deleted = 0","什么都不执行"], ans: 1, explain: "逻辑删除插件把 DELETE 改写成 UPDATE 删除标记。" },
      { code: "App 信息流\"加载更多\"，翻到很深之后接口越来越慢，最合适的优化？", opts: ["加大连接池","改成 WHERE id < 上一页最后 id 的游标分页","把 size 改成 1000"], ans: 1, explain: "游标分页每次都能从索引直接定位，不用扫描丢弃前面的行。" },
    ],
    recall: [
      ["MP 分页插件的原理？","它是 MyBatis 拦截器，执行前把 SQL 改写成 COUNT 查询和带 LIMIT offset, size 的分页查询。"],
      ["深分页怎么优化？","游标分页（WHERE id > lastId）、延迟关联（先查 id 再回表）、限制最大页数、大表不查总数。"],
      ["逻辑删除有什么坑？","唯一索引冲突（删除标记存 id + 联合唯一索引）、手写 XML 不会自动加 deleted = 0、表持续膨胀要归档。"],
    ],
    task: "在 <code>PageDemo.java</code> 里实现 <code>restore(long id)</code>（恢复逻辑删除的数据），再模拟唯一索引冲突：表里有一行 username = bear 被逻辑删除，再插入 bear 时检查 <code>(username, deleted)</code> 是否重复。分别打印 deleted 存 1 和存 id 两种方案的结果。",
    ai: "我学了 MyBatis-Plus 分页和逻辑删除。请扮演面试官问我：\"一张 5000 万行的订单表，运营后台要支持按时间倒序翻页，怎么设计分页接口？\"根据我的回答继续追问 3 轮，最后再给出评价和改进点。",
  },

  68: {
    goal: "会用 @Transactional，能说清它靠代理实现，并解释 6 种常见失效场景",
    why: "\"事务为什么没回滚\"是真实线上事故，也是 Spring 面试必问题，答出代理原理是加分点",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>受检异常</td><td>见第 29 天：编译器强制你 catch 或声明的异常，如 IOException</td></tr><tr><td>Bean</td><td>见第 43 天：交给 Spring 容器管理的对象</td></tr><tr><td>AopContext</td><td>拿到当前对象代理的工具类，用来解决自调用</td></tr><tr><td>setRollbackOnly</td><td>手动把当前事务标记为"只能回滚"，不抛异常也回滚</td></tr><tr><td>MQ</td><td>消息队列：把任务发出去由别的服务异步处理</td></tr><tr><td>ThreadLocal</td><td>见第 38 天：每个线程各存一份的变量</td></tr></table>
<p><b>结论</b>：<code>@Transactional</code> 不是魔法，是 Spring 给你的 Bean 套了一层<b>代理</b>。调用先进代理：开事务 → 调真实方法 → 正常就提交，抛异常就回滚。<b>凡是绕过代理的调用，事务都不生效</b>。</p>
<pre>@Service
public class OrderService {
    @Transactional(rollbackFor = Exception.class)
    public void createOrder(OrderDTO dto) {
        orderMapper.insert(toOrder(dto));      // 1. 写订单
        stockMapper.deduct(dto.getSkuId());    // 2. 扣库存，失败就整体回滚
    }
}</pre>
<p><b>代理的执行过程</b>（今天的代码就是在模拟这个）：</p>
<pre>调用方 → 代理对象 → TransactionInterceptor
                      ├─ 从连接池拿连接，setAutoCommit(false)
                      ├─ 调用真实对象的 createOrder
                      ├─ 正常返回 → commit
                      └─ 抛出异常 → 判断是否需要回滚 → rollback</pre>
<p>前端类比：像给函数包了一层高阶函数 <code>withTransaction(fn)</code>。你在 fn 里面直接调另一个内部函数，外面的包装管不到它。</p>
<table>
<tr><th>失效场景</th><th>原因</th><th>怎么改</th></tr>
<tr><td>同类方法自调用 <code>this.inner()</code></td><td>this 是原始对象，没经过代理</td><td>拆到另一个 Bean，或注入自己 / AopContext.currentProxy()</td></tr>
<tr><td>方法不是 public</td><td>Spring 默认只代理 public 方法</td><td>改成 public</td></tr>
<tr><td>抛出受检异常（如 IOException）</td><td>默认只对 RuntimeException 和 Error 回滚</td><td><code>rollbackFor = Exception.class</code></td></tr>
<tr><td>异常被自己 catch 吞掉</td><td>代理看不到异常，以为成功</td><td>catch 后重新抛出，或 setRollbackOnly</td></tr>
<tr><td>类没被 Spring 管理</td><td>自己 new 出来的对象没有代理</td><td>用注入的 Bean</td></tr>
<tr><td>多线程里操作数据库</td><td>事务绑定在当前线程的连接上</td><td>不要在事务里开新线程写库</td></tr>
</table>
<ul>
<li><b>传播行为</b>：默认 REQUIRED（有事务就加入，没有就新建）；REQUIRES_NEW 挂起外层、新开一个独立事务，常用于"不管主流程成败都要记日志"。</li>
<li><b>大事务问题</b>：事务里调 HTTP、调大模型、发 MQ，会长时间占着数据库连接，连接池很快被打满。事务里只放数据库操作，远程调用移到事务外面。</li>
<li>只读查询可以加 <code>@Transactional(readOnly = true)</code>，部分数据库会做优化。</li>
</ul>
<p><b>面试这样答：</b>@Transactional 基于 AOP 代理实现，调用经过代理时由 TransactionInterceptor 开启事务，方法正常返回就提交，抛出 RuntimeException 就回滚。所以绕过代理就会失效，最典型的是同类里 this 自调用，此外还有非 public 方法、受检异常默认不回滚、异常被 catch 吞掉、对象不归 Spring 管、多线程。实际项目里我统一写 rollbackFor = Exception.class，并且不在事务里做远程调用，避免大事务占满连接池。</p>`,
    code: { file: "TxProxy.java", verified: true, src: "import java.lang.annotation.*;\nimport java.lang.reflect.*;\nimport java.util.*;\n\npublic class TxProxy {\n    @Retention(RetentionPolicy.RUNTIME) @interface Tx {}         // 模拟 @Transactional\n\n    static List<String> db = new ArrayList<>();                   // 模拟数据库里的订单表\n\n    interface OrderService { void createOrder(String no); void batch(); }\n\n    static class OrderServiceImpl implements OrderService {\n        @Tx public void createOrder(String no) {\n            db.add(no);                                           // 第 1 步：写订单\n            if (no.startsWith(\"BAD\")) throw new RuntimeException(\"扣库存失败\");  // 第 2 步失败\n        }\n        public void batch() {                                     // 没有 @Tx 的方法\n            this.createOrder(\"BAD-2\");                            // 自调用：this 是原始对象，不是代理\n        }\n    }\n\n    // 模拟 Spring 的事务代理：调用前开事务，异常回滚，正常提交\n    static OrderService proxy(OrderService target) {\n        return (OrderService) Proxy.newProxyInstance(\n                OrderService.class.getClassLoader(), new Class<?>[]{OrderService.class},\n                (p, m, args) -> {\n                    Method impl = target.getClass().getMethod(m.getName(), m.getParameterTypes());\n                    if (!impl.isAnnotationPresent(Tx.class)) {    // 没有 @Tx：直接放行，不开事务\n                        try { return m.invoke(target, args); } catch (InvocationTargetException e) { throw e.getCause(); }\n                    }\n                    List<String> snapshot = new ArrayList<>(db);  // begin：记下事务开始前的状态\n                    System.out.println(\"  [代理] 开启事务 \" + m.getName());\n                    try {\n                        Object r = m.invoke(target, args);\n                        System.out.println(\"  [代理] 提交\");\n                        return r;\n                    } catch (InvocationTargetException e) {\n                        db = snapshot;                            // rollback\n                        System.out.println(\"  [代理] 回滚：\" + e.getCause().getMessage());\n                        throw e.getCause();\n                    }\n                });\n    }\n\n    static void call(String title, Runnable r) {\n        System.out.println(title);\n        try { r.run(); } catch (RuntimeException e) { System.out.println(\"  调用方收到异常：\" + e.getMessage()); }\n        System.out.println(\"  订单表 = \" + db);\n    }\n\n    public static void main(String[] args) {\n        OrderService service = proxy(new OrderServiceImpl());    // Spring 注入给你的就是这个代理\n        call(\"① 通过代理调用，成功\", () -> service.createOrder(\"OK-1\"));\n        call(\"② 通过代理调用，失败\", () -> service.createOrder(\"BAD-1\"));\n        call(\"③ 自调用 this.createOrder，失败\", service::batch);\n    }\n}", run: "java TxProxy.java", output: "① 通过代理调用，成功\n  [代理] 开启事务 createOrder\n  [代理] 提交\n  订单表 = [OK-1]\n② 通过代理调用，失败\n  [代理] 开启事务 createOrder\n  [代理] 回滚：扣库存失败\n  调用方收到异常：扣库存失败\n  订单表 = [OK-1]\n③ 自调用 this.createOrder，失败\n  调用方收到异常：扣库存失败\n  订单表 = [OK-1, BAD-2]" },
    quiz: [
      { code: "@Service class A {\n  public void outer() { this.inner(); }\n  @Transactional public void inner() { insert(); throw new RuntimeException(); }\n}\n// 外部调用 a.outer()，insert 的数据会回滚吗？", opts: ["会回滚","不会，自调用没经过代理"], ans: 1, explain: "this.inner() 直接调原始对象，TransactionInterceptor 没机会介入。" },
      { code: "@Transactional\npublic void save() throws IOException {\n  insert();\n  throw new IOException(\"文件写失败\");\n}\n// 会回滚吗？", opts: ["会","不会，默认只回滚 RuntimeException 和 Error"], ans: 1, explain: "IOException 是受检异常，要写 rollbackFor = Exception.class。" },
      { code: "@Transactional\npublic void pay() {\n  try { deduct(); } catch (Exception e) { log.error(\"扣款失败\", e); }\n}\n// deduct 抛异常时会回滚吗？", opts: ["会","不会，异常被吞掉了，代理认为方法成功"], ans: 1, explain: "代理只能看到方法有没有抛出异常。" },
      { code: "下单事务里要调大模型生成商品文案（耗时 5 秒），放在哪更合适？", opts: ["放在 @Transactional 方法里，保证一致","放在事务外面，事务里只做数据库操作"], ans: 1, explain: "远程调用会长时间占着数据库连接，并发一高连接池就被打满。" },
    ],
    recall: [
      ["@Transactional 的实现原理？","基于 AOP 代理，调用经过代理时由 TransactionInterceptor 开事务，正常返回提交，抛 RuntimeException 回滚。"],
      ["@Transactional 失效的常见场景？","同类自调用、非 public、受检异常未配 rollbackFor、异常被 catch 吞掉、对象不归 Spring 管理、多线程。"],
      ["REQUIRED 和 REQUIRES_NEW 的区别？","REQUIRED 有事务就加入、没有就新建；REQUIRES_NEW 挂起外层，开一个独立事务，各自提交回滚。"],
    ],
    task: "在 <code>TxProxy.java</code> 里加两个实验：① 给 <code>@Tx</code> 加 <code>rollbackFor</code> 的概念，让 <code>createOrder</code> 抛一个受检异常（自定义 <code>class BizException extends Exception</code>），默认不回滚、配置后回滚；② 把 <code>batch()</code> 改成通过代理调用（给 Impl 注入代理自身），证明事务恢复生效。打印前后订单表。",
    ai: "我刚学了 @Transactional 的代理原理和失效场景。请你给我 4 段 Spring 代码，每段问我\"事务会不会生效、为什么\"，一段一段来，我回答后你再点评，答错时只给提示让我再想一次。",
  },

  69: {
    goal: "项目日 M10：给知识库问答建一个 30 条的测试集，一个命令跑出命中率、正确率、延迟、Token 四项指标",
    why: "没有评估数据，\"我优化了检索\"就只是感觉；面试官问\"效果提升了多少\"时，你需要拿得出基线和对比数字",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>RAG</td><td>见第 48 天：先检索资料，再让模型根据资料回答</td></tr><tr><td>限流</td><td>限制单位时间内的请求数，超了返回 429</td></tr><tr><td>基线</td><td>第一次跑出的指标，后面每次改动都和它比</td></tr><tr><td>裁判模型</td><td>用另一个大模型判断回答对不对</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，继续用 Node + TS 做主线项目的效果评估，不学新 Java 语法。按下面 7 步走：</p>
<ol>
<li><b>定指标（15 分钟）</b>：检索命中率（标准答案所在的文档是否出现在 Top3）、回答正确率、平均延迟、平均 Token。<br>关键点：先把每个指标的计算口径写进 README，比如"命中 = Top3 里有期望文档"。<br>常见坑：口径中途改了，前后数据就没法比。</li>
<li><b>建测试集（45 分钟）</b>：写 30 条 <code>eval/testset.json</code>，每条有问题、期望文档、标准答案要点。覆盖三类：直接能查到的、需要多段拼起来的、知识库里没有的（期望回答"不知道"）。<br>常见坑：全是简单题，指标好看但没意义。</li>
<li><b>写运行器（30 分钟）</b>：逐条调用你自己的问答接口，记下检索结果、回答、耗时、Token 用量。<br>关键点：并发控制在 2～3，避免触发限流；失败要记录下来，不能让脚本中断。</li>
<li><b>大模型当裁判（30 分钟）</b>：把"问题 + 标准要点 + 模型回答"发给裁判模型，让它只输出 JSON：<code>{"correct": true, "reason": "..."}</code>。<br>关键点：裁判用 temperature 0，Prompt 里给评分标准。<br>常见坑：裁判和被测用同一个模型，会偏向自己。</li>
<li><b>人工抽查（20 分钟）</b>：随机抽 10 条看裁判判得对不对，记录一致率。一致率太低就改裁判 Prompt。</li>
<li><b>输出结果（20 分钟）</b>：打印汇总，并把每条明细存成 <code>eval/results/日期.csv</code>，这就是<b>基线</b>。</li>
<li><b>接入流程（20 分钟）</b>：在 package.json 加 <code>"eval": "node eval/run.mjs"</code>（下面的示例是 .mjs，零配置直接跑；Node 24 也能直接 <code>node run.ts</code>，会自动去掉类型注解，前提是只用普通类型语法），以后每次改 Prompt 或检索策略都跑一遍对比。</li>
</ol>
<p>下面的代码是运行器和指标计算的骨架，用固定的模拟数据跑通了计算逻辑。接入真实接口时，把 <code>runOne</code> 换成调用你的问答接口，把 <code>judge</code> 换成调用裁判模型。</p>
<p><b>怎么判断真的变好了</b>：30 条样本里 1 条就是 3.3 个百分点，被测模型和裁判模型的输出本身都有随机波动，差 1～2 条可能只是运气。做法：同一配置连跑 3 次看波动范围，提升超过波动才算数；再逐条对比哪些题由错变对、哪些由对变错；样本越多结论越稳。</p>
<pre>// 裁判 Prompt 示例
你是严格的阅卷老师。根据【标准要点】判断【回答】是否正确。
只输出 JSON：{"correct": true 或 false, "reason": "一句话理由"}
【问题】... 【标准要点】... 【回答】...</pre>`,
    code: { file: "eval.mjs", verified: true, src: "// 效果评估脚本骨架：真实项目里 runOne 会调你的 RAG 接口，judge 会调大模型裁判\n// 这里用固定的模拟数据，保证每次运行结果一样，方便先把指标计算写对\nconst testSet = [\n  { id: 1, q: 'HikariCP 默认最大连接数？', expectDoc: 'pool.md', expect: '10' },\n  { id: 2, q: '#{} 和 ${} 区别？', expectDoc: 'mybatis.md', expect: '预编译' },\n  { id: 3, q: '事务自调用为什么失效？', expectDoc: 'tx.md', expect: '代理' },\n  { id: 4, q: '深分页怎么优化？', expectDoc: 'page.md', expect: '游标' },\n]\n\n// 模拟一次问答：返回检索到的文档、回答、耗时、Token 用量\nconst fake = {\n  1: { docs: ['pool.md', 'jdbc.md'], answer: '默认 maximumPoolSize 是 10', ms: 820, inTok: 900, outTok: 60 },\n  2: { docs: ['mybatis.md'], answer: '#{} 走预编译占位符', ms: 1040, inTok: 1100, outTok: 80 },\n  3: { docs: ['aop.md', 'bean.md'], answer: '因为没有加注解', ms: 1500, inTok: 1300, outTok: 90 },\n  4: { docs: ['page.md'], answer: '用 id 游标代替 offset', ms: 960, inTok: 1000, outTok: 70 },\n}\nconst runOne = async (c) => fake[c.id]\n\n// 裁判：真实项目里换成大模型打分（0/1 + 理由），这里用关键词匹配代替\nconst judge = (c, r) => r.answer.includes(c.expect)\n\nconst rows = []\nfor (const c of testSet) {\n  const r = await runOne(c)\n  rows.push({\n    id: c.id,\n    hit: r.docs.slice(0, 3).includes(c.expectDoc), // 命中率按 Top3 计算\n    correct: judge(c, r),\n    ms: r.ms,\n    tokens: r.inTok + r.outTok,\n  })\n}\n\nconst avg = (k) => Math.round(rows.reduce((s, r) => s + Number(r[k]), 0) / rows.length)\nconst pct = (k) => ((rows.filter((r) => r[k]).length / rows.length) * 100).toFixed(1) + '%'\n\nconsole.log('id | 命中 | 正确 | 耗时ms | Token')\nfor (const r of rows) console.log([r.id, r.hit ? '✓' : '✗', r.correct ? '✓' : '✗', r.ms, r.tokens].join(' | '))\nconsole.log(`检索命中率 ${pct('hit')}，回答正确率 ${pct('correct')}`)\nconsole.log(`平均延迟 ${avg('ms')} ms，平均 Token ${avg('tokens')}`)\nconsole.log('失败用例：', rows.filter((r) => !r.correct).map((r) => r.id).join(', '))", run: "node eval.mjs", output: "id | 命中 | 正确 | 耗时ms | Token\n1 | ✓ | ✓ | 820 | 960\n2 | ✓ | ✓ | 1040 | 1180\n3 | ✗ | ✗ | 1500 | 1390\n4 | ✓ | ✓ | 960 | 1070\n检索命中率 75.0%，回答正确率 75.0%\n平均延迟 1080 ms，平均 Token 1150\n失败用例： 3" },
    quiz: [
      { code: "期望文档是 tx.md，检索 Top3 返回 [aop.md, bean.md, tx.md]，按\"Top3 命中\"口径，这条算命中吗？", opts: ["算","不算，只有第 1 名才算"], ans: 0, explain: "口径是 Top3 里出现即命中。口径要事先写清楚并保持不变。" },
      { code: "为什么不建议裁判模型和被测模型用同一个？", opts: ["会更贵","模型会偏向认可和自己风格一致的回答","接口不兼容"], ans: 1, explain: "自我偏好会让分数虚高，所以还要人工抽查。" },
      { code: "测试集里要不要放\"知识库里根本没有答案\"的问题？", opts: ["不要，会拉低正确率","要，用来检验模型会不会老实说不知道"], ans: 1, explain: "拒答能力是 RAG 控制幻觉的关键指标之一。" },
      { code: "改了切片策略后正确率从 70.0% 到 73.3%（30 条里多对了 1 条），能直接下结论说\"变好了\"吗？", opts: ["能，数字涨了","不能确定，只差 1 条，可能是波动，要看具体变化的用例"], ans: 1, explain: "只多对 1 条可能是模型输出的随机波动。要看哪些用例由错变对、哪些由对变错，最好多跑几次取平均。" },
    ],
    recall: [
      ["RAG 效果评估常用哪些指标？","检索命中率（Top-K）、回答正确率、拒答准确率、平均延迟、平均 Token 和成本。"],
      ["用大模型当裁判要注意什么？","temperature 0、给明确评分标准、只输出 JSON、裁判和被测模型分开，并人工抽查一致率。"],
    ],
    task: "完成 M10：① <code>eval/testset.json</code> 30 条，覆盖直接查到、多段拼接、知识库没有三类；② <code>npm run eval</code> 一条命令跑完，输出四项指标；③ 裁判打分 + 人工抽查 10 条，在 README 写一致率；④ 结果存成 csv 作为基线。到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我在给 RAG 知识库问答做效果评估。下面是我的测试集样例和指标口径（粘贴）。请按大厂算法工程评审的标准指出问题：测试集覆盖度、指标口径、裁判偏差、统计显著性，只指出问题和原因，不要直接帮我重写。",
  },

  70: {
    goal: "闭卷复盘第 10 周持久层：连接池、MyBatis、MyBatis-Plus、分页、事务一次串起来",
    why: "持久层是 Java 后端面试的重灾区，八股和场景题都多；复盘日用自测和模拟面试检验能不能讲出来",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷画出一次查询从 Controller 到 MySQL 的完整链路，标出连接池、MyBatis 代理、事务代理分别在哪一层。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 64～68 天，找出白纸上漏掉的和测验错的。</li>
<li><b>30 分钟</b>：到"面试"页选 <b>Java 后端八股</b>做一轮模拟面试，重点让面试官追问事务失效和 #{} / &#36;{}；时间充裕再选 <b>数据库与中间件</b>练深分页。</li>
<li><b>5 分钟</b>：把错的记进错题本，写周复盘。</li>
</ol>
<p><b>本周知识地图</b>（从上往下就是一次请求经过的层）：</p>
<table>
<tr><th>层</th><th>关键知识</th><th>最常考的问题</th></tr>
<tr><td>Service + @Transactional</td><td>AOP 代理、传播行为、rollbackFor</td><td>事务为什么失效？自调用怎么解决？</td></tr>
<tr><td>MyBatis-Plus</td><td>BaseMapper、LambdaQueryWrapper、分页插件、逻辑删除</td><td>空条件全表更新？深分页怎么优化？</td></tr>
<tr><td>MyBatis</td><td>Mapper 代理、动态 SQL、resultMap</td><td>#{} 和 &#36;{} 的区别？</td></tr>
<tr><td>连接池 HikariCP</td><td>借还、上限、超时、max-lifetime</td><td>连接池打满怎么排查？</td></tr>
<tr><td>JDBC</td><td>PreparedStatement、ResultSet</td><td>PreparedStatement 为什么能防注入？</td></tr>
</table>
<p>把这张表从上往下讲一遍（和请求进来的方向一致，楼层比喻也是从顶楼往下），每层控制在 30 秒以内，就是"讲讲你项目里的持久层"的标准回答。</p>`,
    quiz: [
      { code: "HikariCP 池满后，新的 getConnection() 会？", opts: ["无限等待","等待 connection-timeout 后抛异常","自动扩容到 2 倍"], ans: 1, explain: "默认 30 秒，线上一般调短做快速失败。" },
      { code: "ORDER BY 后面的字段来自前端参数，正确做法？", opts: ["#{sort}","${sort} 直接用","${sort} + 白名单校验"], ans: 2, explain: "占位符不能代表列名，只能拼接，所以必须白名单。" },
      { code: "项目没有开防全表插件 BlockAttackInnerInterceptor。LambdaQueryWrapper 所有条件都是 false，再调用 update(entity, wrapper)？", opts: ["不更新任何行","更新整张表","编译错误"], ans: 1, explain: "没有 WHERE 就是全表更新。开了防全表插件才会被拦截报错，所以要开。" },
      { code: "LIMIT 1000000, 10 慢的根本原因？", opts: ["返回数据太多","要先扫描并丢弃前 100 万行","没开分页插件"], ans: 1, explain: "优化用游标分页或延迟关联。" },
      { code: "@Transactional 方法里 catch 住异常只打日志，结果？", opts: ["照样回滚","不回滚，代理看不到异常"], ans: 1, explain: "要么重新抛出，要么手动 setRollbackOnly。" },
      { code: "MyBatis 的 Mapper 接口没有实现类，靠什么执行？", opts: ["编译时生成实现类","JDK 动态代理","每次调用时把 XML 临时编译成一个 Java 类"], ans: 1, explain: "第 65 天：启动时用 JDK 动态代理为每个 Mapper 接口生成实现对象，调用时按\"接口全名 + 方法名\"找到对应 SQL。代理内部会用到反射的 Method 对象，但执行靠的是动态代理。" },
    ],
    recall: [
      ["用一段话讲清一次查询经过的持久层组件","Service 事务代理开事务 → Mapper 代理找到 SQL → 从 HikariCP 借连接 → PreparedStatement 执行 → 结果映射成对象 → 提交并还连接。"],
      ["本周最容易错的 3 个点？","${} 注入与白名单、空条件全表操作、事务自调用失效。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week10-review.md</code> 写周复盘：① 画出本周知识地图（可以照抄上表再补充）；② 周测错题和原因；③ 用 200 字写\"我项目里事务是怎么用的、踩过什么坑\"；④ 下周目标。push 到 GitHub。",
    ai: "请你扮演阿里 Java 后端一面面试官，围绕\"持久层\"对我做 20 分钟模拟面试：从连接池开始，依次追问 MyBatis #{} 和 ${}、MyBatis-Plus 条件构造器的坑、深分页优化、@Transactional 失效场景。每次只问一个问题，根据我的回答追问细节，结束后按\"原理深度、工程经验、表达清晰\"三项各打 1～5 分并给改进建议。",
  },

  71: {
    goal: "分清 Session 和 Token 两种登录态方案，能手写 JWT 的签发和校验",
    why: "登录鉴权是每个系统的地基；\"Session 和 JWT 的区别\"\"JWT 怎么做退出登录\"是全栈面试高频题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Redis</td><td>内存键值数据库，速度快，常用来存 Session、缓存、黑名单</td></tr><tr><td>HMAC</td><td>带密钥的哈希签名：同样内容 + 同一密钥才算得出同样签名</td></tr><tr><td>Base64URL</td><td>把字节转成可见字符的编码，任何人都能解码，不是加密</td></tr><tr><td>CSRF</td><td>跨站请求伪造：钓鱼网站借你浏览器自动带的 Cookie 发请求</td></tr><tr><td>XSS</td><td>用户输入被当成脚本执行，可以偷 Token</td></tr><tr><td>密钥轮换</td><td>定期换新密钥，旧密钥过渡一段时间后作废</td></tr><tr><td>refresh token</td><td>有效期长、只用来换新 access token 的令牌</td></tr></table>
<p><b>结论</b>：登录态要么存在<b>服务端</b>（Session，浏览器只拿一个 sessionId），要么存在<b>客户端</b>（Token，服务端只负责验签）。JWT 是一种自带签名的 Token：内容谁都能看，但没有密钥就<b>改不了</b>。</p>
<table>
<tr><th></th><th>Session + Cookie</th><th>JWT</th></tr>
<tr><td>状态存哪</td><td>服务端（内存 / Redis）</td><td>Token 自己携带</td></tr>
<tr><td>多台服务器</td><td>要共享 Session（一般放 Redis）</td><td>任何一台有密钥就能验</td></tr>
<tr><td>主动踢人下线</td><td>删掉 Session 即可</td><td>难，Token 在过期前一直有效</td></tr>
<tr><td>跨域 / App</td><td>Cookie 受同源策略限制</td><td>放 Authorization 头，App、小程序都方便</td></tr>
<tr><td>主要风险</td><td>CSRF</td><td>泄露后无法撤销、XSS 偷 Token</td></tr>
</table>
<p><b>JWT 长什么样</b>：三段 Base64URL 用点连接，<code>header.payload.signature</code>。</p>
<ul>
<li><b>header</b>：<code>{"alg":"HS256","typ":"JWT"}</code>，说明签名算法。</li>
<li><b>payload</b>：业务声明，常用 <code>sub</code>（用户 id）、<code>exp</code>（过期时间，单位秒）、<code>iat</code>（签发时间）。<b>只是编码不是加密</b>，前端 <code>atob</code> 就能看到，不能放密码、手机号。</li>
<li><b>signature</b>：<code>HMAC-SHA256(header + "." + payload, 密钥)</code>。改了 payload 一个字，签名就对不上。</li>
</ul>
<p><b>校验顺序</b>：拆成三段 → 用自己的密钥重算签名并<b>常量时间比较</b> → 签名通过后才解析 payload → 检查 exp。还要固定只接受 HS256，拒绝 <code>alg: none</code>，这是历史上真实出现过的绕过漏洞。下面的代码第一步就检查 header 里的算法，⑤ 演示了 alg:none 的 Token 被拒。</p>
<p><b>JWT 的硬伤和对策</b>：</p>
<ul>
<li>无法主动失效 → access token 设短（15 分钟），配 refresh token；需要踢人时在 Redis 存黑名单或用户的 token 版本号（第 73 天会实现）。</li>
<li>密钥泄露等于所有人都能伪造 → 密钥放环境变量或密钥管理服务，至少 32 字节，定期轮换。</li>
</ul>
<pre>// 真实项目用库，不要自己写加密（参考，需要 jjwt 依赖）
String token = Jwts.builder().subject("1001")
        .expiration(new Date(System.currentTimeMillis() + 15 * 60_000))
        .signWith(Keys.hmacShaKeyFor(secretFromEnv)).compact();
Claims c = Jwts.parser().verifyWith(Keys.hmacShaKeyFor(secretFromEnv)).build()
        .parseSignedClaims(token).getPayload();</pre>
<p><b>面试这样答：</b>Session 把状态放在服务端，浏览器只存 sessionId，好处是能随时踢人，集群时要用 Redis 共享；JWT 把用户信息和过期时间放进 Token，用 HMAC 签名防篡改，服务端无状态、天然适合集群和 App。JWT 的 payload 只是 Base64 编码，不能放敏感信息；它的问题是无法主动失效，所以我用短期 access token 加 refresh token，再配合 Redis 里的 token 版本号实现退出登录。</p>`,
    code: { file: "JwtDemo.java", verified: true, src: "import javax.crypto.Mac;\nimport javax.crypto.spec.SecretKeySpec;\nimport java.nio.charset.StandardCharsets;\nimport java.security.MessageDigest;\nimport java.util.Base64;\n\npublic class JwtDemo {\n    // 示例密钥：真实项目从环境变量读取，至少 32 字节，绝不写进代码\n    static final byte[] SECRET = \"demo-secret-only-for-learning-32b!\".getBytes(StandardCharsets.UTF_8);\n    static final Base64.Encoder ENC = Base64.getUrlEncoder().withoutPadding();  // JWT 用 Base64URL、去掉 =\n    static final Base64.Decoder DEC = Base64.getUrlDecoder();\n\n    static String b64(String s) { return ENC.encodeToString(s.getBytes(StandardCharsets.UTF_8)); }\n\n    static String hmac(String data) throws Exception {\n        Mac mac = Mac.getInstance(\"HmacSHA256\");\n        mac.init(new SecretKeySpec(SECRET, \"HmacSHA256\"));\n        return ENC.encodeToString(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));\n    }\n\n    // 签发：header.payload.signature\n    static String sign(String userId, long expSeconds) throws Exception {\n        String header = b64(\"{\\\"alg\\\":\\\"HS256\\\",\\\"typ\\\":\\\"JWT\\\"}\");\n        String payload = b64(\"{\\\"sub\\\":\\\"\" + userId + \"\\\",\\\"exp\\\":\" + expSeconds + \"}\");\n        return header + \".\" + payload + \".\" + hmac(header + \".\" + payload);\n    }\n\n    // 校验：先看算法，再验签名，最后验过期；now 由调用方传入，方便测试\n    static String verify(String token, long now) throws Exception {\n        String[] p = token.split(\"\\\\.\", -1);                   // -1：保留末尾空段，alg:none 的 token 签名是空的\n        if (p.length != 3) return \"格式错误\";\n        String header = new String(DEC.decode(p[0]), StandardCharsets.UTF_8);\n        if (!header.contains(\"\\\"alg\\\":\\\"HS256\\\"\")) return \"算法不被接受（只认 HS256）：\" + header; // 拒绝 alg:none\n        byte[] expect = hmac(p[0] + \".\" + p[1]).getBytes(StandardCharsets.UTF_8);\n        // 常量时间比较，防止按耗时猜签名\n        if (!MessageDigest.isEqual(expect, p[2].getBytes(StandardCharsets.UTF_8))) return \"签名无效，可能被篡改\";\n        String json = new String(DEC.decode(p[1]), StandardCharsets.UTF_8);\n        long exp = Long.parseLong(json.replaceAll(\".*\\\"exp\\\":(\\\\d+).*\", \"$1\"));\n        if (now >= exp) return \"已过期\";\n        return \"通过 \" + json;\n    }\n\n    public static void main(String[] args) throws Exception {\n        long now = 1_700_000_000L;                               // 固定\"当前时间\"，输出才稳定\n        String token = sign(\"1001\", now + 900);                  // 15 分钟有效\n        String[] parts = token.split(\"\\\\.\");\n        System.out.println(\"header  = \" + parts[0]);\n        System.out.println(\"payload = \" + parts[1]);\n        System.out.println(\"payload 解码 = \" + new String(DEC.decode(parts[1]), StandardCharsets.UTF_8));\n        System.out.println(\"① 正常校验：\" + verify(token, now));\n\n        // 攻击者把 sub 改成 1（管理员），但没有密钥，签不出新签名\n        String forged = parts[0] + \".\" + b64(\"{\\\"sub\\\":\\\"1\\\",\\\"exp\\\":\" + (now + 900) + \"}\") + \".\" + parts[2];\n        System.out.println(\"② 篡改 payload：\" + verify(forged, now));\n        System.out.println(\"③ 16 分钟后：\" + verify(token, now + 960));\n        System.out.println(\"④ 乱传：\" + verify(\"abc\", now));\n        // alg:none 攻击：把算法改成 none、签名留空，指望服务端跳过验签\n        String none = b64(\"{\\\"alg\\\":\\\"none\\\",\\\"typ\\\":\\\"JWT\\\"}\") + \".\" + b64(\"{\\\"sub\\\":\\\"1\\\",\\\"exp\\\":\" + (now + 900) + \"}\") + \".\";\n        System.out.println(\"⑤ alg:none：\" + verify(none, now));\n    }\n}", run: "java JwtDemo.java", output: "header  = eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\npayload = eyJzdWIiOiIxMDAxIiwiZXhwIjoxNzAwMDAwOTAwfQ\npayload 解码 = {\"sub\":\"1001\",\"exp\":1700000900}\n① 正常校验：通过 {\"sub\":\"1001\",\"exp\":1700000900}\n② 篡改 payload：签名无效，可能被篡改\n③ 16 分钟后：已过期\n④ 乱传：格式错误\n⑤ alg:none：算法不被接受（只认 HS256）：{\"alg\":\"none\",\"typ\":\"JWT\"}" },
    quiz: [
      { code: "JWT 的 payload 能被前端直接看到吗？", opts: ["不能，它是加密的","能，只是 Base64URL 编码"], ans: 1, explain: "签名只防篡改，不防查看，所以不能放敏感信息。" },
      { code: "攻击者把 payload 里的 sub 从 1001 改成 1，签名原样保留，服务端校验结果？", opts: ["通过，sub 变成 1","签名不匹配，校验失败"], ans: 1, explain: "签名是对 header.payload 算的 HMAC，没有密钥签不出新签名。" },
      { code: "服务端没有做黑名单，也没有 token 版本号（第 73 天才加）。用户点\"退出登录\"，前端删掉了 localStorage 里的 JWT。被人提前复制走的那份 Token 还能用吗？", opts: ["不能了","能，直到 exp 过期"], ans: 1, explain: "JWT 无状态，服务端不知道你退出了。需要黑名单或 token 版本号。" },
      { code: "校验签名时为什么用 MessageDigest.isEqual 而不是 String.equals？", opts: ["更快","常量时间比较，防止通过响应耗时一位位猜出签名","能忽略大小写"], ans: 1, explain: "equals 遇到第一个不同字符就返回，耗时会泄露信息。" },
    ],
    recall: [
      ["Session 和 JWT 的区别？","Session 状态在服务端，可随时踢人，集群需共享；JWT 状态在 Token 里，无状态易扩展，但无法主动失效。"],
      ["JWT 由哪三部分组成？","header（算法）.payload（声明，如 sub、exp）.signature（HMAC(header.payload, 密钥)），都用 Base64URL 编码。"],
      ["JWT 怎么实现退出登录？","短期 access + refresh token；服务端在 Redis 存黑名单或用户 token 版本号，校验时比对。"],
    ],
    task: "在 <code>JwtDemo.java</code> 里补两个校验：① 解析 header，<code>alg</code> 不是 <code>HS256</code> 一律拒绝（构造一个 <code>alg: none</code> 的 Token 测试）；② payload 增加 <code>iat</code>，签发时间晚于当前时间的 Token 拒绝。打印 4 种情况的校验结果。",
    ai: "我是前端，刚学了 Session 和 JWT。请你扮演面试官，从\"你们项目登录态是怎么做的\"开始追问，重点追问 JWT 的安全问题（存储位置、泄露、退出登录、续期），一次一个问题，我答完你点评，最后告诉我回答里哪里不够专业。",
  },

  72: {
    goal: "理解 Spring Security 是一条过滤器链，知道一个请求从进来到 401 / 403 / 200 经过了哪些环节",
    why: "Spring Security 配置出问题时，不懂过滤器链就只能乱试；面试会问它的认证授权流程",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>ThreadLocal</td><td>见第 38 天：每个线程各存一份的变量，请求之间互不干扰</td></tr><tr><td>SecurityContext</td><td>存"当前登录用户"的地方，类似全局 store 里的 user</td></tr><tr><td>STATELESS</td><td>会话策略：不创建 Session，每个请求自带 Token</td></tr></table>
<p><b>结论</b>：Spring Security 本质是一串 <b>Servlet 过滤器</b>，请求到达 Controller 之前要一关一关过。每一关只做一件事：解析身份、判断权限、把异常翻译成 401 / 403。</p>
<p>前端类比：和 Express / Koa 的中间件、Next.js 的 middleware 是一回事，每个过滤器决定"调 <code>next()</code> 放行"还是"直接返回"。</p>
<table>
<tr><th>顺序</th><th>过滤器</th><th>做什么</th></tr>
<tr><td>1</td><td>CorsFilter</td><td>处理跨域预检</td></tr>
<tr><td>2</td><td>CsrfFilter</td><td>校验 CSRF Token（纯 JWT 接口一般关掉）</td></tr>
<tr><td>3</td><td>你自定义的 JwtAuthenticationFilter</td><td>从请求头取 Token：没带就不设置用户、放行；带了但验签失败直接返回 401；通过就把用户放进 SecurityContext</td></tr>
<tr><td>4</td><td>ExceptionTranslationFilter</td><td>包住排在它后面的过滤器（主要是授权），捕获它们抛的异常：未登录 → 401，没权限 → 403。它不在最外层，管不到排在前面的 JWT 过滤器</td></tr>
<tr><td>5</td><td>AuthorizationFilter</td><td>按配置判断当前用户能不能访问这个路径</td></tr>
</table>
<p><b>几个核心概念</b>：</p>
<ul>
<li><b>SecurityContextHolder</b>：存当前登录用户，默认用 ThreadLocal，所以同一个请求线程里任何地方都能取到。</li>
<li><b>认证（Authentication）</b>：你是谁。<b>授权（Authorization）</b>：你能做什么。401 是没认证，403 是认证了但没权限。</li>
<li><b>无状态</b>：JWT 方案要设置 <code>SessionCreationPolicy.STATELESS</code>，不创建 Session。</li>
</ul>
<pre>@Configuration
@EnableWebSecurity
public class SecurityConfig {
    @Bean
    SecurityFilterChain chain(HttpSecurity http, JwtAuthenticationFilter jwt) throws Exception {
        return http
            .csrf(c -&gt; c.disable())                       // 纯 Header 传 Token 的 API
            .sessionManagement(s -&gt; s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -&gt; a
                .requestMatchers("/public/**", "/auth/login").permitAll()
                .requestMatchers("/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated())
            .addFilterBefore(jwt, UsernamePasswordAuthenticationFilter.class)
            .build();
    }
}</pre>
<ul>
<li><b>常见坑 1</b>：自定义 JWT 过滤器在 Token 无效时直接抛异常，结果返回 500，因为 JWT 过滤器排在 ExceptionTranslationFilter 前面，异常没人翻译。正确做法分两种情况：<b>请求没带 Token</b>，不设置用户、继续放行，白名单接口照常访问，受保护接口由授权环节返回 401；<b>带了 Token 但验签失败或过期</b>，在过滤器里直接写 401 响应、不再往后走，前端拦截器看到 401 就去续期。这和 Spring 官方的 BearerTokenAuthenticationFilter 行为一致。</li>
<li><b>常见坑 2</b>：<code>requestMatchers</code> 按顺序匹配，<code>anyRequest()</code> 必须放最后。</li>
<li><b>常见坑 3</b>：<code>hasRole("ADMIN")</code> 实际匹配的是权限字符串 <code>ROLE_ADMIN</code>。</li>
</ul>
<p><b>面试这样答：</b>Spring Security 是一条过滤器链，请求在到达 Controller 之前依次经过 CORS、CSRF、认证、异常翻译、授权等过滤器。JWT 方案里我自定义一个过滤器，从 Authorization 头取 Token 验签，成功就把用户放进 SecurityContextHolder；没带 Token 就不设置用户继续放行，带了但验签失败直接返回 401。后面的 AuthorizationFilter 按路径规则判断，排在它前面的 ExceptionTranslationFilter 把它抛的未登录转成 401、无权限转成 403。会话策略设成 STATELESS。</p>`,
    code: { file: "FilterChainDemo.java", verified: true, src: "import java.util.*;\n\npublic class FilterChainDemo {\n    record Request(String path, String token) {}\n    static class Response { int status = 200; String body = \"\"; }\n    static class AuthException extends RuntimeException { AuthException(String m) { super(m); } }\n\n    interface Filter { void doFilter(Request req, Response res, Chain chain); }\n\n    // 责任链：每个过滤器决定\"放行给下一个\"还是\"直接拦下\"\n    static class Chain {\n        private final List<Filter> filters; private int pos = 0;\n        private final Map<String, Object> context = new HashMap<>();   // 模拟 SecurityContextHolder\n        Chain(List<Filter> filters) { this.filters = filters; }\n        void next(Request req, Response res) {\n            if (pos < filters.size()) filters.get(pos++).doFilter(req, res, this);\n            else { res.body = \"Controller 处理 \" + req.path() + \"，当前用户 \" + context.get(\"user\"); }\n        }\n    }\n\n    // ① 解析 Token（对应自定义 JwtAuthenticationFilter，排在最前）\n    static final Map<String, String> TOKENS = Map.of(\"Bearer token-bear\", \"bear\", \"Bearer token-admin\", \"admin\"); // 模拟验签结果\n    static Filter jwtFilter = (req, res, chain) -> {\n        if (req.token() == null) { chain.next(req, res); return; }   // 没带 Token：不设置用户，放行，由授权决定\n        String user = TOKENS.get(req.token());\n        if (user == null) { res.status = 401; res.body = \"Token 无效或已过期\"; return; } // 带了但验签失败：直接 401\n        chain.context.put(\"user\", user);                              // 验签通过：放进上下文\n        chain.next(req, res);\n    };\n\n    // ② 异常翻译（对应 ExceptionTranslationFilter）：只兜住排在它后面的授权过滤器抛出的异常\n    static Filter exceptionFilter = (req, res, chain) -> {\n        try { chain.next(req, res); }\n        catch (AuthException e) { res.status = e.getMessage().equals(\"未登录\") ? 401 : 403; res.body = e.getMessage(); }\n    };\n\n    // ③ 授权：白名单直接放行；/admin/** 只允许 admin；其余要求已登录\n    static Filter authorizationFilter = (req, res, chain) -> {\n        Object user = chain.context.get(\"user\");\n        boolean isPublic = req.path().startsWith(\"/public\");\n        if (!isPublic && user == null) throw new AuthException(\"未登录\");\n        if (req.path().startsWith(\"/admin\") && !\"admin\".equals(user)) throw new AuthException(\"无权限\");\n        chain.next(req, res);\n    };\n\n    static void handle(Request req) {\n        Response res = new Response();\n        // 每个请求一条新链，顺序和 Spring Security 一致：认证 → 异常翻译 → 授权\n        new Chain(List.of(jwtFilter, exceptionFilter, authorizationFilter)).next(req, res);\n        System.out.println(req.path() + \" token=\" + req.token() + \" → \" + res.status + \" \" + res.body);\n    }\n\n    public static void main(String[] args) {\n        handle(new Request(\"/public/login\", null));\n        handle(new Request(\"/api/orders\", null));\n        handle(new Request(\"/api/orders\", \"Bearer forged\"));\n        handle(new Request(\"/api/orders\", \"Bearer token-bear\"));\n        handle(new Request(\"/admin/users\", \"Bearer token-bear\"));\n        handle(new Request(\"/admin/users\", \"Bearer token-admin\"));\n    }\n}", run: "java FilterChainDemo.java", output: "/public/login token=null → 200 Controller 处理 /public/login，当前用户 null\n/api/orders token=null → 401 未登录\n/api/orders token=Bearer forged → 401 Token 无效或已过期\n/api/orders token=Bearer token-bear → 200 Controller 处理 /api/orders，当前用户 bear\n/admin/users token=Bearer token-bear → 403 无权限\n/admin/users token=Bearer token-admin → 200 Controller 处理 /admin/users，当前用户 admin" },
    quiz: [
      { code: "用户已登录，访问只有管理员能进的 /admin/users，应该返回？", opts: ["401","403","404"], ans: 1, explain: "401 是没认证（不知道你是谁），403 是知道你是谁但没权限。" },
      { code: "JWT 过滤器发现 Token 过期，最合适的处理？", opts: ["直接 throw RuntimeException","在过滤器里直接返回 401（写好响应后不再调用后续过滤器），不要抛异常","返回 200，在响应体里写\"Token 过期\""], ans: 1, explain: "请求带了 Token 但已过期，属于\"验签失败\"：直接返回 401，前端拦截器按状态码统一续期。直接抛异常往往变成 500（JWT 过滤器在异常翻译过滤器前面）；返回 200 会让前端拦截器没法按状态码处理。只有完全没带 Token 时才不设置用户、继续放行。" },
      { code: "SecurityContextHolder 默认用什么保存当前用户？", opts: ["全局静态变量","ThreadLocal","Session"], ans: 1, explain: "每个请求线程一份，所以异步线程里默认拿不到。" },
      { code: ".anyRequest().authenticated()\n.requestMatchers(\"/public/**\").permitAll()\n// 这样写会怎样？", opts: ["正常，/public 放行","启动报错：anyRequest 之后不能再配置 requestMatchers，必须放最后"], ans: 1, explain: "Spring Security 6 启动时直接抛 IllegalStateException（Can't configure requestMatchers after anyRequest）。原因是规则按顺序匹配，anyRequest 放前面会吞掉所有请求，后面的规则永远不生效。" },
    ],
    recall: [
      ["Spring Security 的核心原理？","一条 Servlet 过滤器链，请求依次经过认证、异常翻译、授权等过滤器；当前用户存在 ThreadLocal 的 SecurityContextHolder。"],
      ["401 和 403 的区别？","401 未认证（没登录或 Token 无效）；403 已认证但没有权限。"],
      ["JWT 接入 Spring Security 要做哪几件事？","自定义过滤器验签并设置 SecurityContext、addFilterBefore 加入链、会话策略 STATELESS、配置路径授权规则。"],
    ],
    task: "在 <code>FilterChainDemo.java</code> 里加一个 <code>RateLimitFilter</code>：同一个 token 连续第 4 次请求返回 429。思考并验证：它放在 jwtFilter 前面和后面有什么区别？把两种顺序的输出都打印出来，并在注释里写结论。",
    ai: "我在学 Spring Security 过滤器链，我会用自己的话描述\"一个带 JWT 的请求从进入到返回的全过程\"。请你：1) 指出我漏掉或说错的环节 2) 追问我两个细节问题 3) 帮我改成面试时 1 分钟的回答。我的描述是：（写在这里）",
  },

  73: {
    goal: "把注册、登录、访问、续期、退出登录串成一套完整的 JWT 方案",
    why: "面试官问\"登录怎么做的\"时，期望听到完整链路和安全细节，而不只是\"用了 JWT\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>彩虹表</td><td>预先算好"常见密码 → 哈希"的大表，没加盐的哈希一查就破</td></tr><tr><td>撞库</td><td>拿别处泄露的账号密码批量来你这里试登录</td></tr><tr><td>HttpOnly / Secure / SameSite</td><td>Cookie 属性：JS 读不到 / 只走 HTTPS / 限制跨站携带，第 75 天细讲</td></tr><tr><td>@Valid</td><td>见第 47 天：触发 DTO 上的校验注解</td></tr><tr><td>BCrypt / PBKDF2</td><td>两种加盐慢哈希：BCrypt 自带盐和成本因子，PBKDF2 靠迭代次数变慢</td></tr></table>
<p><b>结论</b>：完整方案 = 密码<b>加盐慢哈希</b>存储 + 登录发<b>短 access + 长 refresh</b> + 每个请求验 access + 过期用 refresh 换新 + 退出时让旧 Token <b>作废</b>。</p>
<p><b>第一步：密码怎么存</b></p>
<ul>
<li>绝不存明文，也不能只用 MD5 / SHA256：速度太快，显卡一秒能算几十亿次，彩虹表一查就破。</li>
<li>用<b>慢哈希 + 随机盐</b>：BCrypt、PBKDF2、Argon2。盐让相同密码的哈希不同，慢让暴力破解成本变高。Spring 里直接用 <code>BCryptPasswordEncoder</code>，盐自动存在哈希串里。</li>
</ul>
<p><b>第二步：双 Token</b></p>
<table>
<tr><th></th><th>access token</th><th>refresh token</th></tr>
<tr><td>有效期</td><td>15 分钟左右</td><td>7～30 天</td></tr>
<tr><td>用途</td><td>每个接口都带</td><td>只用来换新的 access</td></tr>
<tr><td>存放（Web）</td><td>内存变量</td><td>HttpOnly + Secure + SameSite Cookie</td></tr>
<tr><td>泄露影响</td><td>最多 15 分钟</td><td>大，所以要能撤销、最好每次刷新都换新（轮换）</td></tr>
</table>
<p>两种 Token 要在 payload 里写明类型，防止拿 refresh 直接当 access 用。</p>
<p><b>第三步：退出登录 / 改密码</b>：每个用户在 Redis 存一个 token 版本号，签发时写进 Token；退出或改密码时版本号 +1，校验时版本号对不上就拒绝。比"把每个 Token 加黑名单"占用空间小。</p>
<p><b>前端怎么配合</b>（你的强项）：axios 响应拦截器收到 401 → 用 refresh 换新 access → 重放原请求；多个请求同时 401 时只发<b>一次</b>刷新，其余排队等结果，否则 refresh 轮换会互相把对方挤掉。</p>
<pre>// Spring 里的登录接口（参考）
@PostMapping("/auth/login")
public TokenPair login(@RequestBody @Valid LoginReq req) {
    User u = userMapper.selectByUsername(req.username());
    if (u == null || !passwordEncoder.matches(req.password(), u.getPasswordHash()))
        throw new BizException(401, "用户名或密码错误");   // 不区分账号不存在和密码错误
    int ver = tokenVersionService.current(u.getId());     // Redis
    return new TokenPair(jwt.access(u.getId(), ver), jwt.refresh(u.getId(), ver));
}</pre>
<p>其他细节：登录失败次数限制 + 验证码防撞库；用户不存在和密码错误返回同一句话，防止账号被枚举。</p>
<p><b>面试这样答：</b>密码用 BCrypt 加盐慢哈希存储。登录成功后签发两个 Token：15 分钟的 access 放在内存里每次请求带上，7 天的 refresh 放 HttpOnly Cookie 只用来续期，payload 里区分类型。前端拦截器遇到 401 用 refresh 换新 access 并重放请求，并发刷新只发一次。退出登录和改密码时把 Redis 里的用户 token 版本号加 1，旧 Token 全部失效。另外做了登录限流和统一错误提示，防撞库和账号枚举。</p>`,
    code: { file: "LoginFlow.java", verified: true, src: "import javax.crypto.*;\nimport javax.crypto.spec.*;\nimport java.nio.charset.StandardCharsets;\nimport java.security.*;\nimport java.util.*;\nimport java.util.concurrent.Callable;\n\npublic class LoginFlow {\n    static final byte[] SECRET = \"demo-secret-only-for-learning-32b!\".getBytes(StandardCharsets.UTF_8); // 示例值\n    static final Base64.Encoder ENC = Base64.getUrlEncoder().withoutPadding();\n    record User(String name, byte[] salt, byte[] hash) {}\n    static Map<String, User> users = new HashMap<>();\n    static Map<String, Integer> tokenVersion = new HashMap<>();   // 退出登录 / 改密码时 +1，旧 token 全部作废\n\n    // 密码加盐慢哈希：PBKDF2，迭代 10 万次，让暴力破解变慢（Spring 里用 BCryptPasswordEncoder）\n    static byte[] pbkdf2(String pwd, byte[] salt) throws Exception {\n        var spec = new PBEKeySpec(pwd.toCharArray(), salt, 100_000, 256);\n        return SecretKeyFactory.getInstance(\"PBKDF2WithHmacSHA256\").generateSecret(spec).getEncoded();\n    }\n    static void register(String name, String pwd) throws Exception {\n        byte[] salt = new byte[16];\n        new SecureRandom().nextBytes(salt);                        // 每个用户一份随机盐\n        users.put(name, new User(name, salt, pbkdf2(pwd, salt)));\n        tokenVersion.put(name, 0);\n    }\n\n    // 简化版 JWT：payload = 用户|类型|版本号|过期时间\n    static String sign(String payload) throws Exception {\n        Mac mac = Mac.getInstance(\"HmacSHA256\");\n        mac.init(new SecretKeySpec(SECRET, \"HmacSHA256\"));\n        String body = ENC.encodeToString(payload.getBytes(StandardCharsets.UTF_8));\n        return body + \".\" + ENC.encodeToString(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));\n    }\n    static String[] verify(String token, String type, long now) throws Exception {\n        String payload = new String(Base64.getUrlDecoder().decode(token.split(\"\\\\.\")[0]), StandardCharsets.UTF_8);\n        // 用同一个密钥重新签一次，和传进来的 token 做常量时间比较\n        if (!MessageDigest.isEqual(sign(payload).getBytes(StandardCharsets.UTF_8), token.getBytes(StandardCharsets.UTF_8)))\n            throw new SecurityException(\"签名无效\");\n        String[] p = payload.split(\"\\\\|\");\n        if (!p[1].equals(type)) throw new SecurityException(\"token 类型不对\");\n        if (Integer.parseInt(p[2]) != tokenVersion.get(p[0])) throw new SecurityException(\"已退出登录\");\n        if (now >= Long.parseLong(p[3])) throw new SecurityException(type + \" 已过期\");\n        return p;\n    }\n\n    // 登录：验密码 → 发短期 access（15 分钟）+ 长期 refresh（7 天）\n    static String[] login(String name, String pwd, long now) throws Exception {\n        User u = users.get(name);\n        // 用户不存在和密码错误返回同一句话，防止被枚举账号\n        if (u == null || !MessageDigest.isEqual(u.hash(), pbkdf2(pwd, u.salt()))) throw new SecurityException(\"用户名或密码错误\");\n        int v = tokenVersion.get(name);\n        return new String[]{sign(name + \"|access|\" + v + \"|\" + (now + 900)), sign(name + \"|refresh|\" + v + \"|\" + (now + 604800))};\n    }\n\n    static void tryRun(String title, Callable<String> c) {\n        try { System.out.println(title + \"：\" + c.call()); }\n        catch (Exception e) { System.out.println(title + \"：失败，\" + e.getMessage()); }\n    }\n\n    public static void main(String[] args) throws Exception {\n        long now = 1_700_000_000L;\n        register(\"bear\", \"Passw0rd!\");\n        tryRun(\"密码错误\", () -> login(\"bear\", \"123456\", now)[0]);\n        String[] t = login(\"bear\", \"Passw0rd!\", now);\n        tryRun(\"带 access 访问\", () -> \"用户 \" + verify(t[0], \"access\", now)[0]);\n        tryRun(\"拿 refresh 当 access\", () -> verify(t[1], \"access\", now)[0]);\n        tryRun(\"20 分钟后访问\", () -> verify(t[0], \"access\", now + 1200)[0]);\n        tryRun(\"用 refresh 换新 access\", () -> {\n            String[] p = verify(t[1], \"refresh\", now + 1200);\n            String fresh = sign(p[0] + \"|access|\" + p[2] + \"|\" + (now + 1200 + 900));\n            return \"用户 \" + verify(fresh, \"access\", now + 1200)[0];\n        });\n        tokenVersion.merge(\"bear\", 1, Integer::sum);               // 退出登录\n        tryRun(\"退出后再用 refresh\", () -> verify(t[1], \"refresh\", now + 1300)[0]);\n    }\n}", run: "java LoginFlow.java", output: "密码错误：失败，用户名或密码错误\n带 access 访问：用户 bear\n拿 refresh 当 access：失败，token 类型不对\n20 分钟后访问：失败，access 已过期\n用 refresh 换新 access：用户 bear\n退出后再用 refresh：失败，已退出登录" },
    quiz: [
      { code: "密码存储用 SHA-256(password) 有什么问题？", opts: ["没问题，SHA-256 不可逆","太快且没有盐，可以被彩虹表和暴力破解","SHA-256 已经被破解"], ans: 1, explain: "要用 BCrypt / PBKDF2 / Argon2 这种加盐的慢哈希。" },
      { code: "页面同时发出 5 个请求都收到 401，前端最好怎么做？", opts: ["5 个请求各自去刷新一次","只发一次刷新请求，其他请求等它的结果后重放","直接跳登录页"], ans: 1, explain: "refresh 轮换时并发刷新会让后发的请求拿着已作废的 refresh。" },
      { code: "用户改了密码，怎么只让他本人在其他设备上的旧 Token 立即失效，不影响其他用户？", opts: ["等它自然过期","用户 token 版本号 +1，校验时比对","换一个 JWT 密钥"], ans: 1, explain: "换全局密钥也能让旧 Token 失效，但会让所有用户一起掉线，不满足\"只影响他本人\"；版本号只影响这一个人。" },
      { code: "登录接口对\"账号不存在\"返回\"账号不存在\"，对\"密码错误\"返回\"密码错误\"，有什么问题？", opts: ["没问题，提示更友好","攻击者能据此枚举出哪些账号已注册"], ans: 1, explain: "统一返回\"用户名或密码错误\"。" },
    ],
    recall: [
      ["密码应该怎么存？","加随机盐的慢哈希（BCrypt / PBKDF2 / Argon2），不能明文，也不能用 MD5、SHA256 直接算。"],
      ["为什么要 access + refresh 双 Token？","access 短期降低泄露影响，refresh 长期保证体验，只用于续期且可撤销、可轮换。"],
      ["JWT 怎么实现退出登录和改密码后失效？","Redis 存用户 token 版本号写入 Token，退出或改密时 +1，校验时版本号不一致就拒绝。"],
    ],
    task: "给 <code>LoginFlow.java</code> 增加 <b>refresh 轮换</b>：每次用 refresh 换 access 时同时签发新的 refresh，并让旧 refresh 失效（提示：给 refresh 加一个 jti，用 Set 记录已使用的 jti）。打印\"旧 refresh 第二次使用被拒绝\"的结果。",
    ai: "我实现了一套 JWT 登录（注册、登录、双 Token、刷新、退出）。下面是我的方案描述（粘贴）。请你按大厂安全评审的标准逐条挑问题：密码存储、Token 存放位置、续期、撤销、并发刷新、撞库防护。只指出风险和原因，不要直接给完整方案。",
  },

  74: {
    goal: "能设计 RBAC 的 5 张表，在代码里实现\"用户 → 角色 → 权限\"的判断",
    why: "中后台系统几乎都要做权限管理；面试常让你现场设计权限表结构，并追问按钮级和数据级权限",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>@EnableMethodSecurity</td><td>开启方法级鉴权，@PreAuthorize 才会生效</td></tr><tr><td>hasAuthority / hasRole</td><td>hasAuthority 比对完整权限码；hasRole("X") 自动补前缀比对 ROLE_X</td></tr><tr><td>ABAC</td><td>基于属性的访问控制：按用户、资源、时间等属性写规则</td></tr></table>
<p><b>结论</b>：RBAC（基于角色的访问控制）不直接给人授权，而是<b>给角色授权，再把角色分给人</b>。人员变动只调角色，权限调整只改角色，维护量小很多。</p>
<pre>user            user_role           role            role_permission        permission
-----           ---------           -----           ---------------        ----------
id              user_id             id              role_id                id
username   1:N  role_id    N:1      code(editor)    permission_id   N:1    code(article:update)
                                    name                                   type(菜单/按钮/接口)</pre>
<ul>
<li><b>权限码</b>用"资源:动作"格式，比如 <code>article:read</code>、<code>article:update</code>，支持 <code>article:*</code> 通配。</li>
<li><b>菜单 / 按钮 / 接口</b>都可以是权限：前端按权限码决定显示哪些菜单和按钮，<b>后端必须再校验一次</b>，前端隐藏不等于安全。</li>
<li><b>什么时候算权限</b>：登录时查出用户的全部权限码，缓存到 Redis（或写进 Token），请求时只做集合查找。权限变更后要清缓存。如果权限写进了 Token，Token 过期前它不会自己变，要么等短期 access token 过期后重新签发，要么用第 73 天的版本号让旧 Token 立即失效。</li>
</ul>
<pre>// Spring Security 方法级鉴权（参考）
@EnableMethodSecurity
public class SecurityConfig { }

@PreAuthorize("hasAuthority('article:publish')")
@PostMapping("/articles/{id}/publish")
public void publish(@PathVariable Long id) { ... }</pre>
<p>前端类比：Vue 里的 <code>v-permission="'article:publish'"</code> 指令、React 里的 <code>&lt;Auth code="..."&gt;</code> 组件，你在中后台大概率写过，那是前半段；今天学的是后端那一半。</p>
<table>
<tr><th>模型</th><th>思路</th><th>适用</th></tr>
<tr><td>ACL</td><td>直接给人授权</td><td>用户很少的小系统</td></tr>
<tr><td>RBAC</td><td>人 → 角色 → 权限</td><td>绝大多数中后台</td></tr>
<tr><td>RBAC + 数据权限</td><td>角色再加数据范围：本人 / 本部门 / 全部</td><td>多部门企业系统</td></tr>
<tr><td>ABAC</td><td>按属性规则判断（时间、地点、部门）</td><td>规则复杂的金融、政企</td></tr>
</table>
<p><b>功能权限和数据权限是两回事</b>：<code>order:read</code> 只说明你能进订单页；能看到哪些订单（只看自己的 / 本部门的）是数据权限，要落到 SQL 的 WHERE 条件上，这也是第 75 天"越权"要讲的内容。</p>
<p><b>面试这样答：</b>我用 RBAC，五张表：用户、角色、权限，加用户角色和角色权限两张关联表。权限码按"资源:动作"命名，菜单、按钮、接口都是权限。登录时算出用户的权限集合缓存到 Redis，接口用 @PreAuthorize 校验，前端用指令控制按钮显示，但以后端校验为准。功能权限之外还有数据权限，按角色配置数据范围，最终落到 SQL 的条件上。</p>`,
    code: { file: "RbacDemo.java", verified: true, src: "import java.util.*;\nimport java.util.stream.*;\n\npublic class RbacDemo {\n    // 三张核心表 + 两张关联表：user —< user_role >— role —< role_permission >— permission\n    static Map<String, Set<String>> userRoles = Map.of(\n            \"bear\", Set.of(\"editor\"),\n            \"panda\", Set.of(\"viewer\", \"auditor\"),\n            \"boss\", Set.of(\"admin\"));\n    static Map<String, Set<String>> rolePerms = Map.of(\n            \"viewer\", Set.of(\"article:read\"),\n            \"editor\", Set.of(\"article:read\", \"article:create\", \"article:update\"),\n            \"auditor\", Set.of(\"article:publish\"),\n            \"admin\", Set.of(\"*\"));                                  // 超级管理员：通配所有权限\n\n    // 登录时算一次用户的权限集合，放进 token 或缓存，之后每个请求只查集合\n    static Set<String> permsOf(String user) {\n        return userRoles.getOrDefault(user, Set.of()).stream()\n                .flatMap(r -> rolePerms.getOrDefault(r, Set.of()).stream())\n                .collect(Collectors.toCollection(TreeSet::new));    // TreeSet 让打印顺序固定\n    }\n\n    // 权限判断：精确匹配，或 \"article:*\" 这种资源级通配，或 \"*\" 全通配\n    static boolean hasPerm(String user, String need) {\n        Set<String> perms = permsOf(user);\n        String resource = need.split(\":\")[0];\n        return perms.contains(\"*\") || perms.contains(need) || perms.contains(resource + \":*\");\n    }\n\n    // 模拟 @PreAuthorize(\"hasAuthority('article:delete')\")：方法执行前先检查\n    static String call(String user, String need, String action) {\n        return hasPerm(user, need) ? user + \" \" + action + \" ✅\" : user + \" \" + action + \" ❌ 403\";\n    }\n\n    public static void main(String[] args) {\n        for (String u : List.of(\"bear\", \"panda\", \"boss\", \"stranger\")) {\n            System.out.println(u + \" 的权限 = \" + permsOf(u));\n        }\n        System.out.println(call(\"bear\", \"article:update\", \"改文章\"));\n        System.out.println(call(\"bear\", \"article:publish\", \"发布文章\"));\n        System.out.println(call(\"panda\", \"article:publish\", \"发布文章\"));\n        System.out.println(call(\"boss\", \"user:delete\", \"删用户\"));\n        System.out.println(call(\"stranger\", \"article:read\", \"看文章\"));\n\n        // 给角色加权限后，所有拥有该角色的用户自动生效，这就是 RBAC 比\"直接给人授权\"好维护的原因\n        Map<String, Set<String>> changed = new HashMap<>(rolePerms);\n        changed.put(\"editor\", Set.of(\"article:*\"));\n        rolePerms = changed;\n        System.out.println(\"editor 改成 article:* 之后：\");\n        System.out.println(call(\"bear\", \"article:publish\", \"发布文章\"));\n        System.out.println(call(\"bear\", \"user:delete\", \"删用户\"));\n    }\n}", run: "java RbacDemo.java", output: "bear 的权限 = [article:create, article:read, article:update]\npanda 的权限 = [article:publish, article:read]\nboss 的权限 = [*]\nstranger 的权限 = []\nbear 改文章 ✅\nbear 发布文章 ❌ 403\npanda 发布文章 ✅\nboss 删用户 ✅\nstranger 看文章 ❌ 403\neditor 改成 article:* 之后：\nbear 发布文章 ✅\nbear 删用户 ❌ 403" },
    quiz: [
      { code: "前端已经根据权限把\"删除\"按钮隐藏了，后端接口还需要校验权限吗？", opts: ["不需要，用户看不到按钮","需要，接口可以被直接调用"], ans: 1, explain: "用 curl 或改前端代码就能绕过，前端隐藏只是体验。" },
      { code: "用户拥有角色 viewer（article:read）和 auditor（article:publish），他能 article:update 吗？", opts: ["能","不能"], ans: 1, explain: "权限是所有角色权限的并集，两个角色都没有 update。" },
      { code: "用户和角色、角色和权限都是多对多（一个人可有多个角色），标准 RBAC 最少需要几张表？", opts: ["3 张","5 张（用户、角色、权限 + 两张关联表）","1 张"], ans: 1, explain: "用户和角色、角色和权限都是多对多，需要关联表。" },
      { code: "\"销售只能看自己的客户，经理能看全部门的客户\"属于？", opts: ["功能权限","数据权限"], ans: 1, explain: "能不能进客户页是功能权限，能看到哪些行是数据权限。" },
    ],
    recall: [
      ["什么是 RBAC？为什么比直接给人授权好？","用户 → 角色 → 权限。人员变动只改用户角色，权限调整只改角色，维护量小、好审计。"],
      ["RBAC 的表怎么设计？","用户、角色、权限三张主表 + 用户角色、角色权限两张关联表；权限码用\"资源:动作\"。"],
      ["功能权限和数据权限的区别？","功能权限决定能不能调这个接口；数据权限决定能看到哪些数据，要落到 SQL 条件上。"],
    ],
    task: "在 <code>RbacDemo.java</code> 里加<b>数据权限</b>：给角色加数据范围 <code>SELF / DEPT / ALL</code>，实现 <code>List&lt;Order&gt; listOrders(String user)</code>，销售只能看自己的、经理看本部门、admin 看全部。构造 6 条订单数据，打印三种角色看到的订单 id。",
    ai: "请你扮演字节的面试官，让我现场设计一个\"多租户 SaaS 后台\"的权限系统：先让我画表结构，再追问按钮权限怎么下发前端、数据权限怎么实现、权限变更后怎么让已登录用户生效。一次问一个，我答完你再追问。",
  },

  75: {
    goal: "能讲清 XSS、CSRF、SQL 注入、越权四类漏洞的原理，并在代码里各写一个防御",
    why: "安全题在大厂面试里几乎必出，前端出身讲 XSS、CSRF 有天然优势，越权是后端最常见的真实漏洞",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>CSP</td><td>响应头规定页面只能加载哪些来源的脚本，挡住注入的脚本</td></tr><tr><td>DOMPurify</td><td>前端富文本过滤库，按白名单去掉危险标签和属性</td></tr><tr><td>Referer</td><td>请求头，表示请求从哪个页面发起</td></tr><tr><td>SecurityUtils.currentUserId</td><td>项目里自己封装的工具方法，从 SecurityContext 取当前用户 id</td></tr></table>
<p><b>结论</b>：四类漏洞的根源只有两个：<b>把用户输入当成了代码</b>（XSS、SQL 注入），或者<b>没确认这个请求是谁、能不能做</b>（CSRF、越权）。</p>
<table>
<tr><th>漏洞</th><th>原理</th><th>防御</th></tr>
<tr><td>XSS</td><td>用户输入被浏览器当成 HTML / JS 执行，可以偷 Token、冒充用户操作</td><td>输出时按上下文转义；React / Vue 默认转义文本，危险的是 <code>dangerouslySetInnerHTML</code>、<code>v-html</code>；富文本用白名单过滤（DOMPurify）；加 CSP；敏感 Cookie 设 HttpOnly</td></tr>
<tr><td>CSRF</td><td>你登录了银行，再打开钓鱼网站，它偷偷向银行发请求，浏览器自动带上银行的 Cookie</td><td>Cookie 设 <code>SameSite=Lax/Strict</code>；改数据的请求校验 CSRF Token；校验 Origin / Referer。Token 放 Authorization 头的接口天然不受影响</td></tr>
<tr><td>SQL 注入</td><td>用户输入被拼进 SQL，改变了语句结构</td><td>一律参数化（#{}、PreparedStatement）；动态列名用白名单；数据库账号最小权限</td></tr>
<tr><td>越权</td><td>只校验了"登录了"，没校验"这条数据是不是你的"。改 URL 里的 id 就能看别人订单</td><td>数据访问层统一带 <code>user_id = 当前用户</code>；后台管理用数据权限；id 不可预测（雪花 / UUID）只是辅助</td></tr>
</table>
<p><b>XSS 的三种类型</b>：存储型（恶意内容存进数据库，所有访问者中招，危害最大）、反射型（藏在 URL 参数里，诱导点击）、DOM 型（前端 JS 直接把 location.hash 等写进页面）。</p>
<p><b>转义要看输出位置</b>：放在 HTML 正文里转义 <code>&lt; &gt; &amp; " '</code>；放在 HTML 属性里要加引号再转义；放进 <code>href</code> 还要拦截 <code>javascript&#58;</code> 协议；放进 JS 字符串要用 JSON 序列化。</p>
<p><b>越权的两种</b>：</p>
<ul>
<li><b>水平越权</b>：同级用户互看数据（用户 A 改 id 看用户 B 的订单）。防御写法：</li>
</ul>
<pre>// ❌ 只按 id 查
Order o = orderMapper.selectById(id);
// ✅ 带上当前用户，查不到就返回 404，不暴露"这条数据存在"
Order o = orderMapper.selectOne(new LambdaQueryWrapper&lt;Order&gt;()
        .eq(Order::getId, id).eq(Order::getUserId, SecurityUtils.currentUserId()));</pre>
<ul>
<li><b>垂直越权</b>：普通用户调到管理员接口。防御靠第 74 天的 RBAC 接口级校验。</li>
</ul>
<p><b>面试这样答：</b>XSS 是用户输入被当成脚本执行，我在输出时按上下文转义，富文本用白名单过滤，再加 CSP 和 HttpOnly Cookie。CSRF 利用浏览器自动带 Cookie，用 SameSite、CSRF Token 和 Origin 校验防御，用 Authorization 头传 Token 的接口天然免疫。SQL 注入一律参数化，动态列名走白名单。越权是只验登录不验归属，我在数据访问层统一加 user_id 条件，查不到返回 404，管理接口再用 RBAC 校验。</p>`,
    code: { file: "WebSecurity.java", verified: true, src: "import java.nio.charset.StandardCharsets;\nimport java.security.MessageDigest;\nimport java.util.*;\n\npublic class WebSecurity {\n    // ① XSS：把用户输入输出到 HTML 前做转义，浏览器就只会当文字显示\n    static String escapeHtml(String s) {\n        StringBuilder sb = new StringBuilder();\n        for (char c : s.toCharArray()) {\n            switch (c) {\n                case '<' -> sb.append(\"&lt;\");\n                case '>' -> sb.append(\"&gt;\");\n                case '&' -> sb.append(\"&amp;\");\n                case '\"' -> sb.append(\"&quot;\");\n                case '\\'' -> sb.append(\"&#39;\");\n                default -> sb.append(c);\n            }\n        }\n        return sb.toString();\n    }\n\n    // ② 越权（IDOR）：只校验\"登录了\"不够，还要校验\"这条数据是不是你的\"\n    record Order(long id, long ownerId, String item) {}\n    static Map<Long, Order> orders = Map.of(\n            1L, new Order(1, 1001, \"键盘\"),\n            2L, new Order(2, 1002, \"显示器\"));\n\n    static String getOrderUnsafe(long currentUser, long orderId) {      // ❌ 只按 id 查\n        return \"200 \" + orders.get(orderId).item();\n    }\n    static String getOrderSafe(long currentUser, long orderId) {        // ✅ 相当于 WHERE id = ? AND user_id = ?\n        Order o = orders.get(orderId);\n        if (o == null || o.ownerId() != currentUser) return \"404 订单不存在\";  // 不暴露\"别人的订单存在\"\n        return \"200 \" + o.item();\n    }\n\n    // ③ CSRF：表单 / 请求头里必须带上和 Session 里一致的随机 token，第三方网站拿不到它\n    static boolean checkCsrf(String sessionToken, String headerToken) {\n        if (headerToken == null) return false;\n        return MessageDigest.isEqual(sessionToken.getBytes(StandardCharsets.UTF_8),\n                headerToken.getBytes(StandardCharsets.UTF_8));\n    }\n\n    // ④ SQL 注入：对比拼接和参数化（详见第 65 天）\n    static String sqlConcat(String kw) { return \"SELECT * FROM goods WHERE name = '\" + kw + \"'\"; }\n\n    public static void main(String[] args) {\n        String comment = \"<img src=x onerror=\\\"alert('xss')\\\">\";\n        System.out.println(\"原样输出：\" + comment);\n        System.out.println(\"转义输出：\" + escapeHtml(comment));\n\n        System.out.println(\"用户 1001 看订单 2（不安全）：\" + getOrderUnsafe(1001, 2));\n        System.out.println(\"用户 1001 看订单 2（安全）：\" + getOrderSafe(1001, 2));\n        System.out.println(\"用户 1001 看订单 1（安全）：\" + getOrderSafe(1001, 1));\n\n        String csrf = \"demo-csrf-token-abc123\";                       // 示例值，真实场景用 SecureRandom 生成\n        System.out.println(\"CSRF 正确 token：\" + checkCsrf(csrf, csrf));\n        System.out.println(\"CSRF 钓鱼站请求（没带 token）：\" + checkCsrf(csrf, null));\n\n        System.out.println(\"拼接 SQL：\" + sqlConcat(\"' OR 1=1 -- \"));\n        System.out.println(\"参数化 SQL：SELECT * FROM goods WHERE name = ?  参数=[' OR 1=1 -- ]\");\n    }\n}", run: "java WebSecurity.java", output: "原样输出：<img src=x onerror=\"alert('xss')\">\n转义输出：&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;\n用户 1001 看订单 2（不安全）：200 显示器\n用户 1001 看订单 2（安全）：404 订单不存在\n用户 1001 看订单 1（安全）：200 键盘\nCSRF 正确 token：true\nCSRF 钓鱼站请求（没带 token）：false\n拼接 SQL：SELECT * FROM goods WHERE name = '' OR 1=1 -- '\n参数化 SQL：SELECT * FROM goods WHERE name = ?  参数=[' OR 1=1 -- ]" },
    quiz: [
      { code: "React 里 <div>{userInput}</div>，userInput 是 \"<img src=x>\"，会被当成图片标签渲染吗？", opts: ["会","不会，React 默认把文本转义"], ans: 1, explain: "危险的是 dangerouslySetInnerHTML 和 Vue 的 v-html。" },
      { code: "接口用 Authorization: Bearer <token> 鉴权，Token 存在内存里，需要担心 CSRF 吗？", opts: ["需要，和 Cookie 一样","基本不用，钓鱼网站没法让浏览器自动带上这个头"], ans: 1, explain: "CSRF 依赖浏览器自动携带 Cookie。但这种方案要更注意 XSS。" },
      { code: "GET /api/orders/10086，后端只校验了用户已登录，就按 id 返回订单。这是什么漏洞？", opts: ["XSS","CSRF","水平越权（IDOR）"], ans: 2, explain: "要校验订单归属当前用户。" },
      { code: "越权访问别人的订单时，如果目标是不让攻击者探测出这个订单 id 是否存在，返回 403 还是 404 更好？", opts: ["403，说明没权限","404，不暴露这条数据是否存在"], ans: 1, explain: "403 等于告诉攻击者\"这个 id 有数据\"，可以被用来探测。" },
      { code: "存储型 XSS 和反射型 XSS 哪个危害更大？", opts: ["反射型","存储型，所有打开页面的人都会中招"], ans: 1, explain: "反射型需要诱导点击特定链接。" },
    ],
    recall: [
      ["XSS 怎么防？","输出按上下文转义、富文本白名单过滤、CSP、敏感 Cookie 设 HttpOnly；避免 v-html / dangerouslySetInnerHTML 直接渲染用户内容。"],
      ["CSRF 原理和防御？","利用浏览器自动携带 Cookie 跨站发请求；用 SameSite Cookie、CSRF Token、校验 Origin 防御。"],
      ["越权漏洞怎么防？","水平越权：数据访问统一带当前用户条件，查不到返回 404；垂直越权：接口级 RBAC 校验。"],
    ],
    task: "在 <code>WebSecurity.java</code> 里补一个 <code>safeHref(String url)</code>：只允许 <code>http://</code>、<code>https://</code> 和以 <code>/</code> 开头的相对路径，<code>javascript&#58;</code>（注意大小写和前后空格）一律返回 <code>#</code>。写 5 个测试输入并打印结果。",
    ai: "我是前端，XSS 和 CSRF 比较熟，后端安全刚学。请你扮演安全方向的面试官，给我一个\"用户评论 + 订单详情\"的接口设计，让我找出其中所有可能的安全漏洞并说防御方案。我答完后你告诉我漏了哪些，再追问一个越权的细节。",
  },

  76: {
    goal: "项目日 M11：给 AI 问答接口加上用户级限流、超时重试兜底、Token 成本统计",
    why: "大模型接口慢、贵、不稳定，能把这三件事做好才算\"生产级 AI 应用\"，面试时这是区分 Demo 和真项目的关键",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>AbortSignal.timeout</td><td>浏览器 / Node 自带：到时间自动取消 fetch</td></tr><tr><td>首字超时</td><td>流式接口多久没收到第一个字就判定超时</td></tr><tr><td>随机抖动</td><td>见第 41 天：重试等待时间加点随机，避免一起重试</td></tr><tr><td>stream_options.include_usage</td><td>流式请求参数，让最后一块数据带上 Token 用量</td></tr><tr><td>BIGSERIAL / NUMERIC / TIMESTAMPTZ</td><td>PG 类型：自增大整数 / 精确小数 / 带时区时间</td></tr><tr><td>索引</td><td>见第 61 天：按 (user_id, created_at) 查统计更快</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，在 Node + TS 的主线项目里做工程化。按下面 7 步走：</p>
<ol>
<li><b>用户级限流（40 分钟）</b>：按 userId 做令牌桶（容量 3、每秒补 1 个，可以按需调）。超限返回 HTTP 429 和友好文案"提问太快了，请稍等几秒"。<br>关键点：限流 key 用用户 id，未登录用 IP。<br>常见坑：限流状态放在内存里，部署多实例时各算各的，N 个实例总限额最多变成 N 倍（具体多少看负载均衡把同一用户的请求分到几台），后面要迁到 Redis（第 12 周学 Redis 时再改）。</li>
<li><b>超时控制（20 分钟）</b>：调大模型时用 <code>AbortSignal.timeout(30000)</code>，流式接口额外设置"首字超时"，比如 10 秒内没收到第一个字就中断。</li>
<li><b>指数退避重试（30 分钟）</b>：只重试超时、429、5xx；400、401 这类参数或鉴权错误重试也没用。等待时间 500ms、1s、2s，再加随机抖动，最多 3 次。<br>常见坑：流式输出已经开始返回内容后不能再<b>静默自动重试</b>，否则用户会看到重复内容。可以做的是让用户感知到的重来：前端清空已显示的半截回答后整个重新请求，或者提示用户点"重试"。</li>
<li><b>前端兜底（30 分钟）</b>：错误分类展示：限流 → 倒计时后可重试；超时 → "响应超时"加重试按钮；其他 → 通用错误文案。保留用户输入，不要让他重打一遍。</li>
<li><b>成本统计（30 分钟）</b>：每次调用记录输入和输出 Token（从接口返回的 usage 里取，流式接口要开 <code>stream_options.include_usage</code>），按单价换算费用，存进数据库的 usage 表。</li>
<li><b>统计页（20 分钟）</b>：每个用户今日 / 本月的调用次数、Token、费用，管理员能看全部用户。</li>
<li><b>验证（10 分钟）</b>：用脚本连发 10 次验证限流；把超时改成 1ms 验证兜底；对一下统计页的数字和接口返回的 usage。</li>
</ol>
<p>下面的代码把限流、重试、成本统计三块逻辑放在一个文件里，用假时钟和模拟的大模型调用跑通。接入项目时把时间换成 <code>Date.now()</code>，把 fakeLLM 换成真实调用。</p>
<pre>// usage 表（PostgreSQL）
CREATE TABLE llm_usage (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INT NOT NULL,
  output_tokens INT NOT NULL,
  cost_yuan NUMERIC(10, 6) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_usage_user_time ON llm_usage (user_id, created_at);</pre>`,
    code: { file: "guard.mjs", verified: true, src: "// M11 工程化三件套：用户级限流 + 超时重试兜底 + Token 成本统计\n// 用假时钟和假的大模型调用，保证输出稳定；接入项目时把 now() 换成 Date.now()\n\n// ① 令牌桶限流：每个用户一个桶，容量 3，每秒补 1 个\nconst buckets = new Map()\nfunction allow(userId, nowMs, capacity = 3, ratePerSec = 1) {\n  const b = buckets.get(userId) ?? { tokens: capacity, last: nowMs }\n  b.tokens = Math.min(capacity, b.tokens + ((nowMs - b.last) / 1000) * ratePerSec) // 按时间差补令牌\n  b.last = nowMs\n  const ok = b.tokens >= 1\n  if (ok) b.tokens -= 1\n  buckets.set(userId, b)\n  return ok\n}\n\n// ② 指数退避重试：只重试超时 / 429 / 5xx 这类临时错误，4xx 参数错误不重试\nasync function withRetry(fn, { retries = 3, base = 500, sleep }) {\n  for (let i = 0; ; i++) {\n    try {\n      return await fn(i)\n    } catch (e) {\n      const retryable = e.code === 'TIMEOUT' || e.status === 429 || e.status >= 500\n      if (!retryable || i >= retries) throw e\n      const wait = base * 2 ** i // 500、1000、2000……真实项目再加随机抖动\n      console.log(`  第 ${i + 1} 次失败(${e.code ?? e.status})，${wait}ms 后重试`)\n      await sleep(wait)\n    }\n  }\n}\n\n// ③ 成本统计：单价按\"元 / 百万 Token\"，示例价格，按你用的厂商改\nconst PRICE = { input: 2, output: 8 }\nconst usage = new Map()\nfunction record(userId, inTok, outTok) {\n  const u = usage.get(userId) ?? { calls: 0, inTok: 0, outTok: 0 }\n  u.calls++, (u.inTok += inTok), (u.outTok += outTok)\n  usage.set(userId, u)\n}\nconst cost = (u) => ((u.inTok * PRICE.input + u.outTok * PRICE.output) / 1e6).toFixed(4)\n\n// —— 演示 ——\nconsole.log('限流：bear 在同一时刻连发 5 次，1.5 秒后再发 2 次')\nconst hits = [0, 0, 0, 0, 0, 1500, 1500].map((t) => (allow('bear', t) ? '✓' : '✗'))\nconsole.log('  ' + hits.join(' '), '| panda 不受影响：', allow('panda', 0) ? '✓' : '✗')\n\nconsole.log('重试：前两次超时，第三次成功')\nconst fakeLLM = async (i) => {\n  if (i < 2) throw Object.assign(new Error('timeout'), { code: 'TIMEOUT' })\n  return { text: '回答内容', inTok: 1200, outTok: 300 }\n}\nconst r = await withRetry(fakeLLM, { sleep: async () => {} }) // 假 sleep，演示时不真等\nrecord('bear', r.inTok, r.outTok)\nconsole.log('  拿到结果：' + r.text)\n\nconsole.log('兜底：参数错误(400) 不重试，直接给前端友好提示')\ntry {\n  await withRetry(async () => { throw Object.assign(new Error('bad'), { status: 400 }) }, { sleep: async () => {} })\n} catch (e) {\n  console.log('  返回前端：{ code: ' + e.status + ', msg: \"请求有误，请修改后重试\" }')\n}\n\nrecord('bear', 800, 200)\nfor (const [id, u] of usage) console.log(`成本：${id} 调用 ${u.calls} 次，输入 ${u.inTok}，输出 ${u.outTok}，费用 ¥${cost(u)}`)", run: "node guard.mjs", output: "限流：bear 在同一时刻连发 5 次，1.5 秒后再发 2 次\n  ✓ ✓ ✓ ✗ ✗ ✓ ✗ | panda 不受影响： ✓\n重试：前两次超时，第三次成功\n  第 1 次失败(TIMEOUT)，500ms 后重试\n  第 2 次失败(TIMEOUT)，1000ms 后重试\n  拿到结果：回答内容\n兜底：参数错误(400) 不重试，直接给前端友好提示\n  返回前端：{ code: 400, msg: \"请求有误，请修改后重试\" }\n成本：bear 调用 2 次，输入 2000，输出 500，费用 ¥0.0080" },
    quiz: [
      { code: "大模型接口返回 400（参数错误），要不要自动重试？", opts: ["要，多试几次可能成功","不要，参数不改重试也一样失败"], ans: 1, explain: "只重试超时、429、5xx 这类临时错误。" },
      { code: "令牌桶容量 3，每秒补 1 个。同一时刻连发 5 次，几次通过？", opts: ["5 次","3 次","1 次"], ans: 1, explain: "桶里一开始有 3 个令牌，后两次被拒。" },
      { code: "流式回答已经输出了一半，连接断开了，直接自动重试有什么问题？", opts: ["没问题","用户会看到前半段重复的内容，要么从头清空重来，要么提示用户手动重试"], ans: 1, explain: "已经开始输出的流不能静默重试。" },
      { code: "服务部署了 3 个实例，限流状态放在各自的内存 Map 里，实际限额会怎样？", opts: ["正好是配置值","最多变成配置值的 3 倍","变成 1/3"], ans: 1, explain: "请求被负载均衡打散，各实例各算各的。同一用户的请求如果分到全部 3 台，总限额就是 3 倍；只分到其中 1～2 台就少一些，所以是\"最多\"。要用 Redis 做集中限流。" },
    ],
    recall: [
      ["AI 接口的工程化兜底要做哪几件事？","用户级限流（429）、超时控制（含首字超时）、只对临时错误做指数退避重试、前端分类展示错误并保留输入、记录 Token 成本。"],
      ["为什么重试要用指数退避加抖动？","固定间隔重试会在故障时持续打满下游；指数退避拉开间隔，抖动避免大量客户端同时重试。"],
    ],
    task: "完成 M11：① 问答接口按用户限流，超限返回 429 和友好文案；② 大模型调用有超时和指数退避重试，前端有兜底文案和重试按钮；③ 每次调用写入 llm_usage 表，做一个用户 Token 用量统计页；④ README 补一段\"稳定性与成本\"说明。到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我给 AI 问答接口做了限流、超时重试和成本统计，下面是核心代码（粘贴）。请按大厂线上服务的标准 review：限流算法和 key 的选择、哪些错误不该重试、流式场景的重试问题、多实例部署、成本统计的准确性。只指出问题和原因，不要直接给改好的代码。",
  },

  77: {
    goal: "闭卷复盘第 11 周鉴权与安全：从登录、过滤器链、权限到四类漏洞串成一条完整防线",
    why: "安全和鉴权是全栈岗面试官最喜欢深挖的方向，前端经验 + 后端实现能讲成你的差异化优势",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Base64 编码</td><td>见第 71 天：JWT payload 只是编码，任何人都能解开</td></tr><tr><td>版本号退出</td><td>见第 73 天：Redis 存用户 token 版本号，+1 后旧 Token 全失效</td></tr><tr><td>RBAC 五张表</td><td>见第 74 天：用户、角色、权限 + 用户角色、角色权限两张关联表</td></tr><tr><td>v-html</td><td>Vue 把字符串当 HTML 渲染的指令，类似 dangerouslySetInnerHTML</td></tr><tr><td>存储型 XSS</td><td>恶意脚本存进数据库，每个打开页面的人都会中招</td></tr></table>
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷写出"一个带 JWT 的请求，从浏览器发出到拿到订单数据"经过的所有安全检查。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 71～75 天，找出漏掉的和测验错的。</li>
<li><b>30 分钟</b>：到"面试"页选 <b>项目深挖</b>，让面试官围绕"你的项目登录和权限怎么做的"追问；时间充裕再做一轮 <b>前端深度</b>，练 XSS 和 Token 存储。</li>
<li><b>5 分钟</b>：把错的记进错题本，写周复盘。</li>
</ol>
<p><b>本周知识地图</b>：一个请求要过四道关，每一关挡不同的攻击。</p>
<table>
<tr><th>关卡</th><th>解决什么</th><th>本周知识点</th></tr>
<tr><td>① 身份认证</td><td>你是谁</td><td>Session vs JWT、签名校验、双 Token、版本号退出</td></tr>
<tr><td>② 过滤器链</td><td>请求能不能进来</td><td>JWT 过滤器（没带 Token 放行、带了但验签失败直接 401）、401 / 403、STATELESS</td></tr>
<tr><td>③ 功能权限</td><td>能不能调这个接口</td><td>RBAC 五张表、@PreAuthorize、权限码</td></tr>
<tr><td>④ 数据权限</td><td>能不能碰这条数据</td><td>水平越权、user_id 条件、返回 404</td></tr>
<tr><td>贯穿全程</td><td>输入不能变成代码</td><td>XSS 转义、SQL 参数化、CSRF Token</td></tr>
</table>
<p>面试时把这张表从上往下讲，每一关说一个你实际做过的点，比背八股更有说服力。</p>`,
    quiz: [
      { code: "JWT 的 payload 里可以放用户手机号吗？", opts: ["可以，签名保护了它","不可以，payload 只是编码，谁都能解开看"], ans: 1, explain: "签名防篡改，不防查看。" },
      { code: "请求带了 Token，自定义 JWT 过滤器验签失败（签名不对或已过期），正确做法？", opts: ["抛异常返回 500","直接返回 401，不再往后执行"], ans: 1, explain: "分两种情况（和第 72、97 天口径一致）：没带 Token 时，不设置用户、继续放行，白名单接口照常访问，受保护接口由后面的授权环节返回 401；带了 Token 但验签失败，在过滤器里直接返回 401，不能当成匿名请求放过去。抛异常不行，JWT 过滤器在 ExceptionTranslationFilter 前面，异常没人翻译会变成 500。" },
      { code: "用户改密码后，让他本人的所有旧 Token 失效、不影响其他用户，最合适的做法？", opts: ["更换全局 JWT 密钥","用户 token 版本号 +1","让用户清缓存"], ans: 1, explain: "第 73 天：版本号 +1 只影响这一个人；换全局密钥也能让旧 Token 失效，但所有用户都会掉线。" },
      { code: "RBAC 中给 editor 角色增加一个权限后？", opts: ["要逐个给编辑人员授权","所有拥有 editor 角色的用户都获得该权限（清缓存后生效）"], ans: 1, explain: "第 74 天：权限是给角色的，改角色就影响所有拥有它的人。\"清缓存\"指登录时算好、存在 Redis 里的用户权限集合，清掉后下次请求重新计算才生效。" },
      { code: "把用户评论用 v-html 渲染，最可能导致？", opts: ["CSRF","存储型 XSS","SQL 注入"], ans: 1, explain: "第 75 天：v-html 把字符串当 HTML 渲染，评论里的脚本会执行；评论存在数据库里，每个看评论的人都中招，所以是存储型 XSS。要么用文本插值，要么先用 DOMPurify 白名单过滤。" },
      { code: "用户 A 把 URL 里的订单 id 改成 B 的订单 id 就能查看，修复方式？", opts: ["前端隐藏订单 id","查询时加上 user_id = 当前用户，查不到返回 404","把 id 改成 Base64"], ans: 1, explain: "这是水平越权，必须在后端按归属校验。" },
    ],
    recall: [
      ["一个请求要过哪几道安全关？","身份认证（JWT 验签）→ 过滤器链（401 / 403）→ 功能权限（RBAC）→ 数据权限（归属校验），全程防 XSS、注入、CSRF。"],
      ["本周最容易错的 3 个点？","JWT payload 不是加密、401 和 403 的区别、越权只验登录不验归属。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week11-review.md</code> 写周复盘：① 画出\"四道关\"知识地图并补充你自己的理解；② 周测错题和原因；③ 用 300 字写\"我的 AI 知识库项目登录和权限是怎么设计的\"，要包含 Token 存放位置和越权防护；④ 下周目标。push 到 GitHub。",
    ai: "请你扮演腾讯高级全栈岗的面试官，围绕\"鉴权与安全\"对我做 20 分钟项目深挖：从\"你的项目登录怎么做的\"开始，依次追问 JWT 存储与续期、退出登录、Spring Security 过滤器链、RBAC 表设计、越权和 XSS 防护。每次只问一个问题，根据我的回答追问细节；结束后按\"安全意识、方案完整性、表达清晰\"三项各打 1～5 分，并指出最需要补的一块。",
  },
});

Object.assign(window.VISUALS, {
  64: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">数据库连接很贵，提前建好一池子，<b>借了要还</b>，借光了就<b>排队</b></div></div>
<div class="meta"><div class="emo">🚲</div><div class="txt">像小区门口的<b>共享单车</b>：车就那么几辆，骑完要锁回去（close 是归还）。有人骑走不还，后面的人只能干等，等太久就放弃（超时）。</div></div>
<h4 class="vt">池子最多 4 个连接。每行是同一个池子在不同时刻的样子，前两行的格子就是那 4 个连接</h4>
<div class="arr"><span class="al">① 此刻</span><i>借</i><i>借</i><i>借</i><i class="z">闲</i></div>
<div class="arr"><span class="al">② 再借 1 个</span><i>借</i><i>借</i><i>借</i><i>借</i></div>
<div class="arr"><span class="al">③ 第 5 个请求</span><i class="z">排队等</i><i class="z">等</i><i class="z">超时报错</i></div>
<h4 class="vt">一次借还走 4 步</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🔍</div><b>找空闲</b><span>idle.poll()</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">➕</div><b>没有就新建</b><span>不超过上限</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">⏳</div><b>到上限就等</b><span>connection-timeout</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">↩</div><b>用完归还</b><span>close()</span></div>
</div>
<div class="traps">
  <div class="trap"><code>忘记 close</code><b>连接泄漏</b><span>池子被借光，全部请求超时</span></div>
  <div class="trap"><code>池子开 500</code><b>压垮数据库</b><span>慢 SQL 不解决，加连接没用</span></div>
  <div class="trap"><code>max-lifetime 太长</code><b>连接已关闭</b><span>MySQL 先把它断了</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>Java 连数据库的标准插座</td><td>JDBC</td><td>fetch 标准</td></tr>
  <tr><td>一池子现成的连接</td><td>连接池 HikariCP</td><td>HTTP keep-alive</td></tr>
  <tr><td>最多几辆车</td><td>maximum-pool-size</td><td>Prisma connection_limit</td></tr>
  <tr><td>最多等多久</td><td>connection-timeout</td><td>请求超时</td></tr>
  <tr><td>借了不还</td><td>连接泄漏</td><td>事件监听忘了移除</td></tr></table>`,

  65: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">SQL 自己写，参数用 <b>#{} 填空</b>，千万别用 <b>&#36;{} 拼接</b>用户输入</div></div>
<div class="meta"><div class="emo">📝</div><div class="txt">#{} 像<b>填表格</b>：用户写什么都只是格子里的内容。&#36;{} 像让用户<b>直接改合同原文</b>，他能顺手加一句"以上条款全部作废"。</div></div>
<div class="pair"><div class="box wrong"><b>❌ &#36;{} 拼接</b>WHERE name = 'x' OR '1'='1'<br>→ 条件恒真，整表泄露</div>
  <div class="box right"><b>✅ #{} 占位符</b>WHERE name = ?<br>参数 = [x' OR '1'='1]，只当普通文字</div></div>
<h4 class="vt">动态 SQL 是怎么一步步拼出来的</h4>
<div class="steps">
  <div class="st"><b>1</b><span>固定开头：SELECT id, name, age FROM user</span></div>
  <div class="st"><b>2</b><span>&lt;if&gt; name 不为空 → 加一段 AND name = ?</span></div>
  <div class="st"><b>3</b><span>&lt;foreach&gt; ids 有 3 个 → 加一段 AND id IN (?, ?, ?)</span></div>
  <div class="st"><b>4</b><span>&lt;where&gt; 有内容才加 WHERE，并去掉开头多余的 AND</span></div>
  <div class="st ok"><b>✓</b><span>最终 SQL + 按顺序排好的参数，交给 PreparedStatement</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>只写接口，框架生成实现</td><td>Mapper 代理</td><td>API 函数签名</td></tr>
  <tr><td>填空式参数</td><td>#{} 预编译</td><td>参数化查询</td></tr>
  <tr><td>直接拼字符串</td><td>&#36;{}</td><td>innerHTML 拼接</td></tr>
  <tr><td>条件成立才拼</td><td>&lt;if&gt;</td><td>cond &amp;&amp; 渲染</td></tr>
  <tr><td>列名对字段名</td><td>resultMap</td><td>接口数据转换层</td></tr></table>`,

  66: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">单表增删改查<b>不用写 SQL</b>，查询条件像<b>点菜</b>一样一个个加</div></div>
<div class="meta"><div class="emo">🍜</div><div class="txt">BaseMapper 是<b>套餐</b>，常用的菜都配好了。Wrapper 是<b>加料单</b>：要辣就勾上，没选的那项厨房直接忽略。</div></div>
<h4 class="vt">一个 Wrapper 能加的"料"</h4>
<div class="rec">
  <code>new LambdaQueryWrapper&lt;User&gt;()</code>
  <div class="chips"><span>eq 等于</span><span>ge 大于等于</span><span>like 模糊</span><span>in 包含</span><span>orderByDesc 倒序</span><span>select 只查部分列</span><span class="lock">⚠ 条件全空 = 全表</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>QueryWrapper</h4><div class="sr">列名写字符串 "user_name"</div><div class="sr bad">拼错了运行才报错</div><div class="sr">改字段名要全局搜索</div></div>
  <div class="side b"><h4>LambdaQueryWrapper</h4><div class="sr">列名写 User::getName</div><div class="sr ok">拼错了编译就报错</div><div class="sr ok">IDE 一键重构</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 条件全没生效就删除</b>delete(wrapper)<br>→ DELETE FROM user</div>
  <div class="box right"><b>✅ 开防全表插件</b>BlockAttackInnerInterceptor<br>没有 WHERE 直接拦下</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>自带增删改查的套餐</td><td>BaseMapper</td><td>封装好的 CRUD hooks</td></tr>
  <tr><td>链式加条件</td><td>条件构造器 Wrapper</td><td>链式 query builder</td></tr>
  <tr><td>用方法名代替列名</td><td>方法引用 User::getName</td><td>keyof 约束</td></tr>
  <tr><td>勾选才生效</td><td>condition 开关</td><td>可选参数</td></tr></table>`,

  67: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">分页 = <b>先数总数，再跳过前面</b>；删除 = <b>打个标记</b>，数据还在</div></div>
<div class="meta"><div class="emo">📚</div><div class="txt">翻书看第 3 页，要先数过前 2 页。翻到第 10 万页就很慢；记住<b>书签</b>（上一页最后的 id），下次直接从书签往后看。</div></div>
<h4 class="vt">23 条数据，每页 10 条</h4>
<div class="arr"><span class="al">第 1 页</span><i>1</i><i>2</i><i>…</i><i>10</i></div>
<div class="arr"><span class="al">第 2 页</span><i>11</i><i>12</i><i>…</i><i>20</i></div>
<div class="arr"><span class="al">第 3 页</span><i>21</i><i>22</i><i>23</i><i class="z">空</i></div>
<div class="traps">
  <div class="trap ok"><code>LIMIT 20, 10</code><b>很快</b><span>只跳过 20 行</span></div>
  <div class="trap"><code>LIMIT 1000000, 10</code><b>很慢</b><span>扫 100 万行再丢掉</span></div>
  <div class="trap ok"><code>WHERE id &gt; 20</code><b>很快</b><span>游标分页，索引直接定位</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 物理删除</b>DELETE FROM article<br>删错了找不回来</div>
  <div class="box right"><b>✅ 逻辑删除</b>UPDATE SET deleted = 1<br>查询自动带 deleted = 0</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>跳过多少条</td><td>offset</td><td>(page - 1) * size</td></tr>
  <tr><td>自动改写 SQL</td><td>分页插件 / 拦截器</td><td>axios 拦截器</td></tr>
  <tr><td>翻得太深变慢</td><td>深分页</td><td>-</td></tr>
  <tr><td>用书签翻页</td><td>游标分页</td><td>无限滚动 cursor</td></tr>
  <tr><td>打删除标记</td><td>逻辑删除</td><td>软删除 isDeleted</td></tr></table>`,

  68: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">事务是外面套的一层<b>代理</b>，<b>绕过代理</b>的调用，事务就不管了</div></div>
<div class="meta"><div class="emo">🛡</div><div class="txt">像<b>前台</b>帮你登记：经过前台办的事出错能撤销。你在办公室里直接喊同事办事（this 自调用），前台根本不知道，出错也撤不回来。</div></div>
<h4 class="vt">Spring 注入给你的，是一层套一层的代理</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>代理对象</b>Spring 注入的就是它<i>≈ 高阶函数包装</i></div>
  <div class="nb n2"><div class="nl"><b>事务拦截器</b>开事务 → 调用 → 提交 / 回滚<i>TransactionInterceptor</i></div>
    <div class="nb n3"><div class="nl"><b>真实对象</b>你写的 OrderServiceImpl<i>this 指向这里</i></div></div></div></div></div>
<h4 class="vt">最常见的 3 种失效</h4>
<div class="traps">
  <div class="trap"><code>this.inner()</code><b>自调用</b><span>没经过代理</span></div>
  <div class="trap"><code>throws IOException</code><b>受检异常</b><span>默认不回滚，要写 rollbackFor</span></div>
  <div class="trap"><code>catch 后只打日志</code><b>异常被吞</b><span>代理以为成功了</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 事务里调大模型</b>占着连接 5 秒<br>并发一高，连接池被打满</div>
  <div class="box right"><b>✅ 事务只包数据库操作</b>远程调用放到事务外面</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>要么全成功要么全撤销</td><td>事务</td><td>-</td></tr>
  <tr><td>外面包一层</td><td>AOP 代理</td><td>高阶函数 / 装饰器</td></tr>
  <tr><td>撤销</td><td>回滚 rollback</td><td>乐观更新失败后还原</td></tr>
  <tr><td>自己调自己</td><td>自调用</td><td>内部直接调原函数</td></tr>
  <tr><td>嵌套时怎么处理</td><td>传播行为 propagation</td><td>-</td></tr></table>`,

  69: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：建一套<b>考卷</b>，每次改动都考一遍，用<b>分数</b>说话</div></div>
<div class="meta"><div class="emo">📋</div><div class="txt">像给模型办<b>月考</b>：题目固定（测试集），阅卷老师固定（裁判），每次改完 Prompt 都考一次，分数涨了才算真进步。</div></div>
<h4 class="vt">一次评估走 5 步</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📝</div><b>测试集</b><span>30 条</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🏃</div><b>逐条跑</b><span>runOne</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">⚖</div><b>裁判打分</b><span>LLM judge</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">👀</div><b>人工抽查</b><span>10 条</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">📊</div><b>存基线</b><span>results.csv</span></div>
</div>
<h4 class="vt">四项指标</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">命中率</span><i style="width:75%;--c:#6c8cff"></i><em>Top3 里有没有正确文档</em></div>
  <div class="cup"><span class="cup-n">正确率</span><i style="width:75%;--c:#3ecf8e"></i><em>裁判判定回答正确的比例</em></div>
  <div class="cup"><span class="cup-n">延迟</span><i style="width:40%;--c:#f5b94a"></i><em>平均每条耗时</em></div>
  <div class="cup"><span class="cup-n">Token</span><i style="width:55%;--c:#b18cff"></i><em>平均用量，决定成本</em></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 凭感觉</b>"改完之后好像回答更准了"</div>
  <div class="box right"><b>✅ 拿数据</b>"正确率从 70% 到 83%，第 3、7 题由错变对"</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>固定考卷</td><td>测试集 / eval set</td><td>E2E 用例</td></tr>
  <tr><td>阅卷老师</td><td>LLM as judge</td><td>-</td></tr>
  <tr><td>上次的成绩</td><td>基线 baseline</td><td>性能基准</td></tr>
  <tr><td>前 3 名里有没有</td><td>Top-K 命中率</td><td>-</td></tr></table>`,

  70: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：把一次查询<b>从上到下</b>经过的 5 层，<b>闭卷</b>讲一遍</div></div>
<div class="meta"><div class="emo">🏢</div><div class="txt">持久层像一栋<b>楼</b>：请求从顶楼（Service）坐电梯往下，每层有人办一件事，到地下室（MySQL）取数据再原路返回。</div></div>
<h4 class="vt">一次查询经过的楼层</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>Service</b>@Transactional</div><div class="fl-r">代理开事务、提交、回滚<em>考点：自调用失效</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>MyBatis-Plus</b>Wrapper · 插件</div><div class="fl-r">拼条件、分页改写、逻辑删除<em>考点：空条件全表、深分页</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>MyBatis</b>Mapper 代理</div><div class="fl-r">找到 SQL、绑定参数、映射结果<em>考点：#{} 和 &#36;{}</em></div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>HikariCP</b>连接池</div><div class="fl-r">借连接、还连接、排队超时<em>考点：池满排查</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>JDBC</b>驱动</div><div class="fl-r">PreparedStatement 发给 MySQL<em>考点：为什么防注入</em></div></div>
<div class="base"></div></div>
<h4 class="vt">今天约 2 小时</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸画链路</b><span>不看资料</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>6 道题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>第 64～68 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">30'</div><b>模拟面试</b><span>Java 后端八股</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>和数据库打交道的那几层</td><td>持久层 DAO</td><td>API 请求层</td></tr>
  <tr><td>闭卷回忆</td><td>检索练习</td><td>-</td></tr>
  <tr><td>按层讲清楚</td><td>分层架构</td><td>组件 → hooks → service</td></tr></table>`,

  71: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Session 是<b>存包柜的号码牌</b>，JWT 是<b>盖了章的通行证</b>：内容谁都能看，但没章改不了</div></div>
<div class="meta"><div class="emo">🎫</div><div class="txt">Session 像存包：你拿号码牌，东西在柜台。JWT 像<b>盖了公章的介绍信</b>：信上写着你是谁，门卫只验章，不用打电话回单位。</div></div>
<div class="duo">
  <div class="side a"><h4>🗄 Session</h4><div class="sr">状态存在服务端</div><div class="sr">浏览器只拿 sessionId</div><div class="sr ok">删掉就能踢人下线</div><div class="sr bad">多台服务器要共享</div></div>
  <div class="side b"><h4>🎫 JWT</h4><div class="sr">状态写在 Token 里</div><div class="sr">服务端只验签名</div><div class="sr ok">无状态，天然适合集群</div><div class="sr bad">过期前没法主动作废</div></div>
</div>
<h4 class="vt">一个 JWT 由三段组成</h4>
<div class="rec">
  <code>header.payload.signature</code>
  <div class="chips"><span>header：算法 HS256</span><span>payload：sub 用户 id</span><span>payload：exp 过期时间</span><span>signature：HMAC(前两段, 密钥)</span><span class="lock">🔓 payload 只是编码，不是加密</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 改 payload 冒充管理员</b>sub: 1001 → 1<br>签名对不上，校验失败</div>
  <div class="box right"><b>✅ 签名防篡改</b>没有密钥就签不出新签名</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>号码牌</td><td>sessionId</td><td>Cookie</td></tr>
  <tr><td>盖章的通行证</td><td>JWT</td><td>localStorage 里那串 token</td></tr>
  <tr><td>公章</td><td>签名 signature</td><td>-</td></tr>
  <tr><td>谁都能读的编码</td><td>Base64URL</td><td>atob / btoa</td></tr>
  <tr><td>什么时候失效</td><td>exp</td><td>过期时间戳</td></tr></table>`,

  72: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Spring Security 是一排<b>安检门</b>，请求<b>一道一道过</b>，过不去就返回 401 / 403</div></div>
<div class="meta"><div class="emo">🛂</div><div class="txt">像<b>机场安检</b>：先查身份证（认证），再看登机牌能不能进这个登机口（授权）。没证件是 401，证件对但走错口是 403。</div></div>
<h4 class="vt">一个请求依次经过的关卡</h4>
<div class="gates">
  <div class="gt g-in"><b>请求进来</b>GET /admin/users<span>Authorization: Bearer xxx</span></div>
  <div class="gt g-chk"><b>JWT 过滤器</b>验签成功就把用户放进上下文<span>没带 Token 放行；带了但无效直接 401</span></div>
  <div class="gt g-chk"><b>异常翻译</b>排在授权前面，兜住授权抛的异常<span>未登录 → 401，无权限 → 403</span></div>
  <div class="gt g-chk"><b>授权过滤器</b>按路径规则判断<span>/admin/** 只给 ADMIN</span></div>
  <div class="gt g-safe"><b>Controller</b>到这里一定是合法请求<span>200</span></div>
</div>
<div class="traps">
  <div class="trap"><code>没带 Token</code><b>401</b><span>不知道你是谁</span></div>
  <div class="trap"><code>普通用户进 /admin</code><b>403</b><span>知道你是谁，但没权限</span></div>
  <div class="trap ok"><code>管理员进 /admin</code><b>200</b><span>全部关卡通过</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一排安检门</td><td>过滤器链 FilterChain</td><td>Express / Koa 中间件</td></tr>
  <tr><td>你是谁</td><td>认证 Authentication</td><td>登录</td></tr>
  <tr><td>你能做什么</td><td>授权 Authorization</td><td>路由守卫</td></tr>
  <tr><td>当前用户放哪</td><td>SecurityContextHolder</td><td>全局 store 里的 user</td></tr>
  <tr><td>放行给下一个</td><td>chain.doFilter</td><td>next()</td></tr></table>`,

  73: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">密码<b>加盐慢哈希</b>，登录发<b>一短一长</b>两张票，退出时让旧票<b>作废</b></div></div>
<div class="meta"><div class="emo">🎟</div><div class="txt">像游乐园：<b>当日票</b>（access）每个项目都要出示，丢了损失小；<b>年卡</b>（refresh）只在窗口换当日票，挂失后旧年卡立刻作废。</div></div>
<h4 class="vt">一次完整的登录生命周期</h4>
<div class="steps">
  <div class="st"><b>1</b><span>注册：密码 + 随机盐 → 慢哈希（BCrypt / PBKDF2）存库</span></div>
  <div class="st"><b>2</b><span>登录：校验密码，签发 access（15 分钟）+ refresh（7 天）</span></div>
  <div class="st"><b>3</b><span>访问接口：带 access，验签名、类型、版本号、过期时间</span></div>
  <div class="st"><b>4</b><span>access 过期返回 401：前端用 refresh 换新 access，重放原请求</span></div>
  <div class="st"><b>5</b><span>退出 / 改密码：Redis 里的 token 版本号 +1，旧票全部作废</span></div>
  <div class="st ok"><b>✓</b><span>泄露 access 最多影响 15 分钟，refresh 可撤销</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 密码用 MD5 / SHA256</b>太快、没盐<br>显卡一秒算几十亿次</div>
  <div class="box right"><b>✅ BCrypt 加盐慢哈希</b>每个用户盐不同<br>暴力破解成本高</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>当日票</td><td>access token</td><td>请求头里的 token</td></tr>
  <tr><td>年卡</td><td>refresh token</td><td>HttpOnly Cookie</td></tr>
  <tr><td>每人一份的随机调料</td><td>盐 salt</td><td>-</td></tr>
  <tr><td>故意算得很慢的加密</td><td>慢哈希 BCrypt</td><td>-</td></tr>
  <tr><td>401 后自动续期</td><td>无感刷新</td><td>axios 响应拦截器</td></tr></table>`,

  74: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">不直接给人发钥匙，而是<b>给岗位配钥匙</b>，人<b>上岗</b>就自动有</div></div>
<div class="meta"><div class="emo">🔑</div><div class="txt">公司不给每个员工单独配钥匙，而是规定"<b>编辑岗</b>能开资料室"。新人上岗分配岗位就行，换岗时钥匙自动跟着变。</div></div>
<h4 class="vt">用户 → 角色 → 权限</h4>
<div class="tree">
  <div class="tn top">👤 bear<i>用户</i></div>
  <div class="tk">
    <div class="tn">🧑‍💼 editor<i>角色</i></div>
    <div class="tn shared">🧑‍⚖ auditor<i>角色（可以有多个）</i></div>
  </div>
  <div class="tk">
    <div class="tn">article:read</div>
    <div class="tn">article:create</div>
    <div class="tn">article:update</div>
    <div class="tn shared">article:publish</div>
  </div>
</div>
<div class="duo">
  <div class="side a"><h4>功能权限</h4><div class="sr">能不能调这个接口</div><div class="sr">@PreAuthorize 校验</div><div class="sr">前端控制按钮显示</div></div>
  <div class="side b"><h4>数据权限</h4><div class="sr">能看到哪些数据</div><div class="sr">本人 / 本部门 / 全部</div><div class="sr">落到 SQL 的 WHERE</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 只在前端隐藏按钮</b>curl 直接调接口照样能删</div>
  <div class="box right"><b>✅ 后端接口再校验一次</b>@PreAuthorize("hasAuthority('article:delete')")</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>岗位</td><td>角色 role</td><td>-</td></tr>
  <tr><td>钥匙</td><td>权限码 permission</td><td>v-permission 的值</td></tr>
  <tr><td>按岗位发钥匙</td><td>RBAC</td><td>-</td></tr>
  <tr><td>方法执行前检查</td><td>@PreAuthorize</td><td>路由守卫 beforeEach</td></tr>
  <tr><td>能看哪些行</td><td>数据权限</td><td>列表接口的过滤条件</td></tr></table>`,

  75: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">四类漏洞两个根源：<b>把输入当成代码</b>，或者<b>没问清是谁、能不能做</b></div></div>
<div class="meta"><div class="emo">🏦</div><div class="txt">像银行柜台：客户填的单子只能当<b>文字</b>看（防 XSS、注入）；办业务要核对<b>本人</b>（防 CSRF）；只能取<b>自己账户</b>的钱（防越权）。</div></div>
<h4 class="vt">四类漏洞一张表</h4>
<div class="traps">
  <div class="trap"><code>XSS</code><b>输入变脚本</b><span>输出时转义，富文本白名单，CSP</span></div>
  <div class="trap"><code>SQL 注入</code><b>输入变 SQL</b><span>一律参数化，列名白名单</span></div>
  <div class="trap"><code>CSRF</code><b>借你的 Cookie</b><span>SameSite、CSRF Token、校验 Origin</span></div>
</div>
<div class="traps">
  <div class="trap"><code>水平越权</code><b>改 id 看别人的</b><span>查询带 user_id = 当前用户</span></div>
  <div class="trap"><code>垂直越权</code><b>普通人调管理接口</b><span>接口级 RBAC 校验</span></div>
  <div class="trap ok"><code>查不到</code><b>返回 404</b><span>不暴露数据是否存在</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 原样输出评论</b>&lt;img src=x ...&gt;<br>浏览器当成标签执行</div>
  <div class="box right"><b>✅ 转义后输出</b>&amp;lt;img src=x ...&amp;gt;<br>只显示成文字</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>评论里藏脚本</td><td>XSS 跨站脚本</td><td>v-html 的坑</td></tr>
  <tr><td>钓鱼站借你的登录态</td><td>CSRF 跨站请求伪造</td><td>-</td></tr>
  <tr><td>搜索框里写 SQL</td><td>SQL 注入</td><td>-</td></tr>
  <tr><td>改 id 看别人的数据</td><td>越权 IDOR</td><td>-</td></tr>
  <tr><td>只允许加载哪些脚本</td><td>CSP</td><td>Content-Security-Policy 头</td></tr></table>`,

  76: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：给 AI 接口装上<b>限流阀</b>、<b>备用方案</b>和<b>电表</b></div></div>
<div class="meta"><div class="emo">🚦</div><div class="txt">像小区<b>水电管理</b>：每户水龙头有限流阀（限流），停水时有提示和备用水（兜底），每户装电表按度收费（成本统计）。</div></div>
<h4 class="vt">令牌桶：bear 的桶里还剩几个令牌</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">开始</span><i style="width:100%;--c:#3ecf8e"></i><em>3 个，同一时刻能连发 3 次</em></div>
  <div class="cup"><span class="cup-n">连发 3 次</span><i style="width:4%;--c:#ff6b6b"></i><em>0 个，第 4、5 次返回 429</em></div>
  <div class="cup"><span class="cup-n">1.5 秒后</span><i style="width:50%;--c:#f5b94a"></i><em>按时间连续补，允许是小数：补回 1.5 个，放行 1 次后剩 0.5 个</em></div>
</div>
<h4 class="vt">失败了怎么办</h4>
<div class="steps">
  <div class="st"><b>1</b><span>判断能不能重试：超时、429、5xx 可以；400、401 不行</span></div>
  <div class="st"><b>2</b><span>指数退避：等 500ms → 1s → 2s，再加一点随机抖动</span></div>
  <div class="st"><b>3</b><span>最多 3 次，还失败就给前端分类文案 + 重试按钮</span></div>
  <div class="st ok"><b>✓</b><span>每次成功调用记录输入 / 输出 Token 和费用</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>限流阀</td><td>令牌桶 token bucket</td><td>节流 throttle</td></tr>
  <tr><td>太快了</td><td>HTTP 429</td><td>-</td></tr>
  <tr><td>越等越久再试</td><td>指数退避 backoff</td><td>重连间隔递增</td></tr>
  <tr><td>出错后的备用方案</td><td>兜底 fallback</td><td>ErrorBoundary</td></tr>
  <tr><td>电表</td><td>Token 用量统计</td><td>埋点上报</td></tr></table>`,

  77: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：一个请求要过<b>四道关</b>，每一关挡<b>不同的攻击</b></div></div>
<div class="meta"><div class="emo">🏰</div><div class="txt">像进<b>城堡</b>：城门验通行证，内城看你的身份，进房间看你有没有钥匙，打开柜子还要核对是不是你的东西。</div></div>
<h4 class="vt">四道关，一层比一层细</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>身份认证</b>JWT 验签、双 Token、版本号退出<i>你是谁</i></div>
  <div class="nb n2"><div class="nl"><b>过滤器链 + 功能权限</b>401 / 403、RBAC、@PreAuthorize<i>能不能调这个接口</i></div>
    <div class="nb n3"><div class="nl"><b>数据权限</b>user_id = 当前用户，查不到返回 404<i>能不能碰这条数据</i></div></div></div></div></div>
<div class="pair"><div class="box wrong"><b>❌ 只做了第一关</b>登录了就什么都能看</div>
  <div class="box right"><b>✅ 四关都做</b>输入全程转义、参数化</div></div>
<h4 class="vt">今天约 2 小时</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸写关卡</b><span>不看资料</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>6 道题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>第 71～75 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">30'</div><b>模拟面试</b><span>项目深挖</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>多层防线</td><td>纵深防御</td><td>前端校验 + 后端校验</td></tr>
  <tr><td>你是谁</td><td>认证</td><td>登录态</td></tr>
  <tr><td>你能做什么</td><td>授权</td><td>权限指令</td></tr>
  <tr><td>只给必要的权限</td><td>最小权限原则</td><td>-</td></tr></table>`,
});
