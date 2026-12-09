// 第 232～245 天（第 34～35 周：高并发实战、操作系统与 IO）
// 所有 verified: true 的代码都已在 JDK 21 实际运行，output 为真实输出。
Object.assign(window.DAYS, {
  232: {
    goal: "能画出秒杀系统的分层漏斗，并用\"Redis 原子预扣 + MQ 异步下单 + 数据库条件更新\"讲清怎么防超卖",
    why: "秒杀是高并发场景题里出现频率最高的一道，几乎每家大厂后端 / 全栈二面都会问\"库存怎么扣才不超卖\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Lua 脚本</td><td>Redis 内置的脚本语言，一段脚本整体执行、中途不被打断，所以是原子的</td></tr><tr><td>SISMEMBER / SADD</td><td>Redis 集合命令：判断某人是否在集合里 / 把某人加进集合（一人一单）</td></tr><tr><td>DECR</td><td>Redis 命令：把数字原子地减 1，并返回减后的值</td></tr><tr><td>CAS（compareAndSet）</td><td>比较并交换：当前值等于预期才改，否则失败重试，像乐观锁</td></tr><tr><td>CountDownLatch</td><td>倒数计数器，减到 0 时放行等待的线程；见第 223 天</td></tr><tr><td>延迟消息</td><td>发出后到指定时间才能被消费的消息；见第 215 天</td></tr></table>
<p><b>结论</b>：秒杀的本质是<b>瞬时流量远大于库存</b>。设计思路只有一句话：<b>层层过滤，让绝大多数请求在到达数据库之前就失败</b>，真正碰数据库的请求数约等于库存数。</p>
<table>
<tr><th>层</th><th>做什么</th><th>挡掉多少</th></tr>
<tr><td>前端</td><td>按钮未开始置灰、点击后 loading 禁用、倒计时用<b>服务端时间</b>、答题或滑块验证码把 1 秒的尖峰拉成 10 秒</td><td>重复点击、脚本</td></tr>
<tr><td>CDN / 静态化</td><td>商品详情页提前静态化放 CDN，秒杀接口地址开始前才下发（动态 URL）</td><td>大部分读流量</td></tr>
<tr><td>网关</td><td>令牌桶限流、按用户 / IP 限频、黑名单</td><td>超过系统容量的部分</td></tr>
<tr><td>Redis</td><td><b>Lua 脚本原子预扣库存</b> + 一人一单校验；本地内存记"已售罄"标记，售罄后连 Redis 都不访问</td><td>库存之外的全部请求</td></tr>
<tr><td>MQ</td><td>抢到资格的请求发消息，订单服务按自己的速度消费（削峰填谷），前端轮询结果</td><td>把尖峰拉平</td></tr>
<tr><td>数据库</td><td><code>UPDATE stock SET n = n - 1 WHERE id = ? AND n &gt; 0</code> 兜底；<code>(user_id, goods_id)</code> 唯一索引防重复下单</td><td>最后一道保险</td></tr>
</table>
<p><b>为什么"先查再扣"会超卖</b>：两个请求同时读到库存 1，都判断"有货"，都去扣，库存变成 -1。这叫 check-then-act 竞态。具体结果看扣减怎么写：写成 <code>UPDATE ... SET stock = stock - 1</code>（在当前值上减）两次都会执行，库存变 -1；写成 <code>setStock(s - 1)</code>（把读到的旧值减 1 写回）两次都写 0，库存显示 0 却卖了 2 件。两种都是超卖。解决办法是让"判断 + 扣减"变成<b>一个原子操作</b>：</p>
<ul>
<li><b>悲观锁</b>：<code>SELECT ... FOR UPDATE</code>，请求排队，安全但慢，秒杀扛不住。</li>
<li><b>条件更新 / 乐观锁</b>：<code>WHERE n &gt; 0</code> 或 <code>WHERE version = ?</code>，看影响行数是不是 1。数据库层兜底的标准写法。</li>
<li><b>Redis Lua</b>：Redis 单线程执行命令，一段 Lua 脚本整体原子，几万 QPS 没压力。秒杀的主力。</li>
</ul>
<pre>-- KEYS[1] 库存 key，KEYS[2] 已购用户集合，ARGV[1] 用户 ID
if redis.call('SISMEMBER', KEYS[2], ARGV[1]) == 1 then return 2 end  -- 重复
local stock = tonumber(redis.call('GET', KEYS[1]))
if stock &lt;= 0 then return 0 end                                      -- 售罄
redis.call('DECR', KEYS[1])
redis.call('SADD', KEYS[2], ARGV[1])
return 1                                                             -- 抢到</pre>
<p><b>超卖解决了，还要防少卖</b>：Redis 扣成功但 MQ 发送失败或订单创建失败，要<b>回补 Redis 库存</b>；用户下单不付款，用<b>延迟消息</b>（如 15 分钟）关单并回补。热点库存单 key 扛不住时，可以把 100 件拆成 10 个 key 各 10 件（分段库存），请求按用户 ID 路由。</p>
<p><b>示例代码</b>：1200 个请求（1000 个用户，200 人点了两次）抢 100 件，16 个线程并发。Redis 原子预扣后，抢到资格的永远是 100 个，数据库订单 100 条，剩余库存 0，加起来正好 100。</p>
<p><b>和前端的对比</b>：按钮防抖、loading 禁用就是第一层漏斗，但它只是体验优化，脚本可以绕过；真正的保证在服务端。就像表单前端校验不能代替后端校验。</p>
<p><b>面试这样答：</b>"秒杀的核心是层层削流，让落到数据库的请求接近库存数。前端做按钮控制和验证码削峰，详情页静态化放 CDN，网关按用户限流；库存放 Redis，用 Lua 脚本把'校验一人一单 + 判断库存 + 扣减'做成原子操作，售罄后在本地内存打标记直接返回；抢到资格的请求发 MQ 异步创建订单，数据库用 WHERE stock > 0 的条件更新和用户商品唯一索引兜底。另外要处理少卖：下单失败回补 Redis 库存，超时未支付用延迟消息关单回补。"</p>`,
    code: { file: "Seckill.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\nimport java.util.concurrent.atomic.*;\n\n// 秒杀模拟：Redis 预扣库存（原子脚本）+ 一人一单 + 异步下单队列 + 数据库乐观扣减\npublic class Seckill {\n    // 模拟 Redis：库存和已购用户集合，tryBuy 相当于一段 Lua 脚本，整体原子执行\n    static int redisStock = 100;\n    static final Set<Integer> bought = new HashSet<>();\n    static synchronized int tryBuy(int userId) {\n        if (bought.contains(userId)) return 2;   // 重复下单\n        if (redisStock <= 0) return 0;           // 售罄\n        redisStock--; bought.add(userId);\n        return 1;                                // 抢到资格\n    }\n\n    // 模拟数据库：UPDATE stock SET n = n - 1 WHERE id = ? AND n > 0\n    static final AtomicInteger dbStock = new AtomicInteger(100);\n    static boolean dbDeduct() {\n        while (true) {\n            int n = dbStock.get();\n            if (n <= 0) return false;\n            if (dbStock.compareAndSet(n, n - 1)) return true;\n        }\n    }\n\n    public static void main(String[] args) throws Exception {\n        // 反例：先查再扣（check-then-act），两个请求同时读到库存 1，都扣成功 → 超卖\n        int stock = 1;\n        int readByA = stock, readByB = stock;     // A、B 同时读\n        if (readByA > 0) stock = readByA - 1;     // A 扣\n        if (readByB > 0) stock = stock - 1;       // B 也扣（SQL 没带 n > 0 条件）\n        System.out.println(\"先查再扣：库存变成 \" + stock + \"（超卖）\");\n\n        BlockingQueue<Integer> orderQueue = new LinkedBlockingQueue<>(); // 模拟 MQ\n        AtomicInteger ok = new AtomicInteger(), fail = new AtomicInteger();\n        int requests = 1200;                      // 1000 个用户，其中 200 人点了两次\n        ExecutorService pool = Executors.newFixedThreadPool(16);\n        CountDownLatch done = new CountDownLatch(requests);\n        for (int i = 0; i < requests; i++) {\n            int userId = i % 1000;\n            pool.submit(() -> {\n                if (tryBuy(userId) == 1) { ok.incrementAndGet(); orderQueue.add(userId); }\n                else fail.incrementAndGet();\n                done.countDown();\n            });\n        }\n        done.await();\n        pool.shutdown();\n\n        // 消费者：异步创建订单，数据库层再兜底一次\n        Set<Integer> orders = new HashSet<>();\n        Integer uid;\n        while ((uid = orderQueue.poll()) != null) if (dbDeduct()) orders.add(uid);\n\n        System.out.println(\"总请求：\" + requests);\n        System.out.println(\"抢到资格：\" + ok.get());\n        System.out.println(\"失败（售罄或重复）：\" + fail.get());\n        System.out.println(\"Redis 剩余库存：\" + redisStock);\n        System.out.println(\"数据库订单数：\" + orders.size());\n        System.out.println(\"数据库剩余库存：\" + dbStock.get());\n        System.out.println(\"没有超卖：\" + (orders.size() + dbStock.get() == 100));\n    }\n}", run: "java Seckill.java", output: "先查再扣：库存变成 -1（超卖）\n总请求：1200\n抢到资格：100\n失败（售罄或重复）：1100\nRedis 剩余库存：0\n数据库订单数：100\n数据库剩余库存：0\n没有超卖：true" },
    quiz: [
      {"code":"两个请求同时执行：\nint s = getStock();   // 都读到 1\nif (s > 0) setStock(s - 1);\n最终库存和卖出件数？","opts":["库存 0，卖出 1 件","库存 0，卖出 2 件（超卖）","库存 -1，卖出 1 件"],"ans":1,"explain":"两个请求都判断有货，都执行 setStock(0)，库存显示 0 却卖了 2 件。这是 check-then-act 竞态，判断和扣减必须合成一个原子操作。"},
      {"code":"UPDATE goods SET stock = stock - 1 WHERE id = 1 AND stock > 0;\n库存已经是 0 时执行，结果？","opts":["库存变成 -1","影响行数 0，代码据此判断\"售罄\"","抛出数据库异常"],"ans":1,"explain":"条件不满足就不更新，影响行数为 0。业务代码看影响行数判断成功与否，这是数据库层防超卖的标准写法。"},
      {"code":"Redis 预扣库存成功后，发 MQ 失败了，应该怎么办？","opts":["不用管，反正没超卖","回补 Redis 库存，否则会少卖","直接在 Redis 里把库存设为 0"],"ans":1,"explain":"扣了 Redis 却没生成订单，这件商品就永远卖不出去（少卖）。失败要回补，超时未支付也要关单回补。"},
      {"code":"为什么秒杀库存扣减更推荐 Redis Lua，而不是 MySQL 的 SELECT ... FOR UPDATE？","opts":["Lua 更安全","FOR UPDATE 让请求在行锁上排队，单行热点扛不住高 QPS；Lua 在内存里原子执行，吞吐高得多","两者性能一样"],"ans":1,"explain":"单行行锁是串行的，每个事务还要走磁盘日志；Redis 单线程内存操作，一段脚本整体原子，适合扛尖峰，数据库只做兜底。"},
    ],
    recall: [
      ["秒杀怎么防超卖？","Redis Lua 原子执行\"一人一单校验 + 判断库存 + 扣减\"；数据库用 WHERE stock > 0 条件更新和 (user_id, goods_id) 唯一索引兜底。"],
      ["秒杀系统的分层思路？","前端按钮控制和验证码削峰 → CDN 静态化 → 网关限流 → Redis 预扣库存 → MQ 异步下单 → 数据库兜底，让落库请求约等于库存数。"],
      ["什么是少卖，怎么处理？","Redis 扣了但订单没生成或没支付，库存回不来。下单失败回补 Redis，未支付用延迟消息关单回补。"],
    ],
    task: "在示例代码基础上改造：① 把 <code>tryBuy</code> 拆成\"先查库存、再扣减\"两个不加锁的方法，多跑几次，记录是否出现超卖或数量对不上 ② 再改回原子版本 ③ 加一个 <code>soldOut</code> 的 <code>volatile boolean</code> 本地售罄标记，售罄后不再调用 <code>tryBuy</code>，统计调用次数少了多少。交付：代码 + 3 行观察记录。",
    ai: "我在准备\"设计一个秒杀系统\"这道面试题。请你扮演面试官，先让我讲整体方案，然后一次只问一个追问（比如超卖、少卖、热点 key、MQ 消息丢失、前端轮询结果），根据我的回答点评漏洞并给提示，不要直接给标准答案。",
  },

  233: {
    goal: "能设计\"本地缓存 + Redis + 数据库\"三级缓存，说清每一级的命中路径和数据一致性方案",
    why: "热点数据只靠 Redis 会遇到单分片瓶颈和网络开销；多级缓存和它的一致性问题是缓存类面试题的进阶追问",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Cache Aside</td><td>最常用的缓存模式：读先查缓存没有再查库回填；写先改库再删缓存</td></tr><tr><td>binlog</td><td>MySQL 记录所有改动的日志；见第 207 天</td></tr><tr><td>Canal</td><td>阿里开源工具，伪装成从库订阅 binlog，数据一变就通知你删缓存</td></tr><tr><td>序列化</td><td>把对象转成字节或字符串才能存进 Redis，像 JSON.stringify</td></tr><tr><td>分片</td><td>数据按 key 分散到多台 Redis，热点 key 会压垮其中一台</td></tr><tr><td>OOM</td><td>OutOfMemoryError，堆内存用完，程序直接报错崩溃</td></tr><tr><td>Full GC</td><td>对整个堆做垃圾回收，耗时长，期间程序暂停</td></tr></table>
<p><b>结论</b>：多级缓存就是<b>离用户越近越快，但越难保持一致</b>。读路径从近到远逐级找，找到后回填上一级；写路径要把每一级的旧数据清掉。</p>
<table>
<tr><th>级别</th><th>典型实现</th><th>耗时量级</th><th>特点</th></tr>
<tr><td>浏览器 / CDN</td><td>HTTP 缓存、CDN 边缘节点</td><td>0～几十 ms</td><td>只适合静态或公共数据</td></tr>
<tr><td>Nginx 本地</td><td>OpenResty lua_shared_dict</td><td>微秒级</td><td>京东、淘宝详情页常用</td></tr>
<tr><td><b>L1 进程内</b></td><td>Caffeine、Guava Cache</td><td>纳秒～微秒</td><td>每台实例各一份，不共享，容量受 JVM 堆限制</td></tr>
<tr><td><b>L2 分布式</b></td><td>Redis</td><td>0.2～1 ms（一次网络往返）</td><td>所有实例共享，容量大</td></tr>
<tr><td>数据源</td><td>MySQL</td><td>几～几十 ms</td><td>最终真相</td></tr>
</table>
<p><b>为什么有了 Redis 还要本地缓存</b>：① 热点 key（比如大促爆款）全打在 Redis 同一个分片上，单分片约十万 QPS 就到顶了；② 每次都走网络，序列化反序列化也有成本。本地缓存把最热的那一小撮数据放在 JVM 里，Redis 的压力降一个数量级。</p>
<p><b>一致性是难点</b>，每个实例的 L1 互相看不见：</p>
<ul>
<li><b>写操作</b>：先更新数据库，再删除 Redis（Cache Aside），然后通过 <b>Redis Pub/Sub 或 MQ 广播</b>，让所有实例删除本地缓存。更可靠的做法是用 Canal 订阅 binlog，统一由它删缓存。</li>
<li><b>兜底</b>：L1 设<b>短 TTL</b>（几秒到几十秒），广播丢了最多脏这么久；L2 的 TTL 可以长一些，并加随机值防雪崩。</li>
<li><b>容量</b>：L1 一定设 <code>maximumSize</code>，否则会把堆撑爆（缓存越积越多，先是频繁 Full GC，最后 OOM）；只放热点，不放全量。</li>
<li><b>适用场景</b>：读多写少、能容忍秒级不一致的数据（商品详情、配置、字典）。库存、余额这类强一致数据不要放 L1。</li>
</ul>
<pre>// Caffeine 本地缓存：容量上限 + 写入后 30 秒过期 + 统计命中率
Cache&lt;String, Product&gt; l1 = Caffeine.newBuilder()
    .maximumSize(10_000)
    .expireAfterWrite(Duration.ofSeconds(30))
    .recordStats()
    .build();

Product get(String id) {
    return l1.get(id, k -&gt; {                       // L1 没有才执行
        Product p = redis.get("product:" + k);       // 查 L2
        if (p == null) {
            p = productMapper.selectById(k);         // 查 DB
            redis.set("product:" + k, p, Duration.ofMinutes(10 + rand(5)));
        }
        return p;
    });
}

// 收到广播后删除本实例的 L1
@RedisListener(topic = "cache:evict")  // 伪代码：实际用 RedisMessageListenerContainer
void onEvict(String key) { l1.invalidate(key); }</pre>
<p><b>示例代码</b>用逻辑时钟模拟：L1 容量 2（LRU），p1 被挤出 L1 后从 L2 拿回来；更新 p2 后三级都清掉，下一次读到新值；时间到 20 后 Redis 过期，重新查库。示例只有一个实例，<code>update</code> 里直接删本实例的 L1 来代替"广播"；真实多实例部署时要发 Pub/Sub 消息，每个实例订阅后各自删自己的 L1（见上面的参考代码）。7 次请求只读了 5 次库，是因为样本太少，真实热点数据的 L1 命中率通常在 90% 以上。</p>
<p><b>和前端的对比</b>：L1 像 React Query / SWR 在内存里的缓存，L2 像 Service Worker 或 HTTP 缓存，数据库就是源站。React Query 的 staleTime 对应 L1 的短 TTL，invalidateQueries 对应广播失效。</p>
<p><b>面试这样答：</b>"我们做了两级缓存：Caffeine 本地缓存放热点数据，Redis 放全量缓存，读的时候 L1 → L2 → DB 逐级查找并回填。本地缓存解决热点 key 打爆 Redis 单分片和网络开销的问题。一致性上，写操作先更新数据库再删 Redis，同时通过 Pub/Sub 广播所有实例删除本地缓存；L1 设 30 秒短 TTL 兜底，容量设上限防止 OOM。只有读多写少、能容忍秒级不一致的数据才进 L1，库存这类强一致数据不进。"</p>`,
    code: { file: "MultiLevelCache.java", verified: true, src: "import java.util.*;\n\n// 多级缓存：L1 本地缓存（LRU，容量 2）→ L2 Redis（带 TTL）→ 数据库\n// 用逻辑时钟 now 代替真实时间，保证输出确定\npublic class MultiLevelCache {\n    static int now = 0;\n    static int dbReads = 0;\n    static final Map<String, String> db = new HashMap<>(Map.of(\"p1\", \"iPhone\", \"p2\", \"MacBook\", \"p3\", \"AirPods\"));\n    // LinkedHashMap 第三个参数 true = 按访问顺序排序，超过容量淘汰最久没用的\n    static final Map<String, String> l1 = new LinkedHashMap<>(16, 0.75f, true) {\n        protected boolean removeEldestEntry(Map.Entry<String, String> e) { return size() > 2; }\n    };\n    record Entry(String value, int expireAt) {}\n    static final Map<String, Entry> l2 = new HashMap<>();\n\n    static String get(String key) {\n        String v = l1.get(key);\n        if (v != null) return v + \" ← L1 本地\";\n        Entry e = l2.get(key);\n        if (e != null && e.expireAt() > now) { l1.put(key, e.value()); return e.value() + \" ← L2 Redis（回填 L1）\"; }\n        dbReads++;\n        v = db.get(key);\n        l2.put(key, new Entry(v, now + 10));     // Redis TTL = 10 个时间单位\n        l1.put(key, v);\n        return v + \" ← DB（回填 L2、L1）\";\n    }\n\n    // 更新：先写库，再删 Redis，再广播让所有实例删本地缓存（模拟 Redis Pub/Sub）\n    static void update(String key, String value) {\n        db.put(key, value);\n        l2.remove(key);\n        l1.remove(key);\n        System.out.println(\"[更新] \" + key + \" → \" + value + \"，已删 L2 并广播删除 L1\");\n    }\n\n    public static void main(String[] args) {\n        String[] reqs = {\"p1\", \"p1\", \"p2\", \"p3\", \"p1\"};\n        for (String k : reqs) { now++; System.out.println(\"t=\" + now + \" get \" + k + \" = \" + get(k)); }\n        update(\"p2\", \"MacBook Pro\");\n        now++; System.out.println(\"t=\" + now + \" get p2 = \" + get(\"p2\"));\n        now = 20;  // 时间流逝，Redis 里的数据过期，L1 也被清空（模拟本地缓存过期）\n        l1.clear();\n        System.out.println(\"t=\" + now + \" get p3 = \" + get(\"p3\"));\n        System.out.println(\"数据库共被读 \" + dbReads + \" 次，总请求 7 次\");\n    }\n}", run: "java MultiLevelCache.java", output: "t=1 get p1 = iPhone ← DB（回填 L2、L1）\nt=2 get p1 = iPhone ← L1 本地\nt=3 get p2 = MacBook ← DB（回填 L2、L1）\nt=4 get p3 = AirPods ← DB（回填 L2、L1）\nt=5 get p1 = iPhone ← L2 Redis（回填 L1）\n[更新] p2 → MacBook Pro，已删 L2 并广播删除 L1\nt=6 get p2 = MacBook Pro ← DB（回填 L2、L1）\nt=20 get p3 = AirPods ← DB（回填 L2、L1）\n数据库共被读 5 次，总请求 7 次" },
    quiz: [
      {"code":"L1 容量 2（LRU），依次访问 p1、p2、p3、p1。最后一次 p1 从哪里拿到？","opts":["L1 本地缓存","L2 Redis（p1 已被挤出 L1）","数据库"],"ans":1,"explain":"访问 p3 时 L1 已满，淘汰最久没用的 p1。p1 还在 Redis 里，所以从 L2 拿到并回填 L1。"},
      {"code":"服务部署了 4 台实例，都有本地缓存。更新商品后只删了 Redis，会怎样？","opts":["所有实例马上读到新值","其他实例的本地缓存还是旧值，直到 TTL 过期","Redis 会自动通知各实例"],"ans":1,"explain":"本地缓存是进程内的，Redis 不知道它的存在。要靠 Pub/Sub / MQ 广播删除，并用短 TTL 兜底。"},
      {"code":"下面哪种数据最不适合放进本地缓存？","opts":["商品详情","城市字典","账户余额"],"ans":2,"explain":"余额要求强一致，多实例的本地副本无法实时同步，读到旧余额会出资损。"},
      {"code":"本地缓存不设 maximumSize，最可能出什么问题？","opts":["命中率变低","缓存越积越多，最终 OOM 或频繁 Full GC","读到脏数据"],"ans":1,"explain":"本地缓存占用的是 JVM 堆，没有上限就会无限增长。一定要设容量上限和过期时间。"},
    ],
    recall: [
      ["为什么有 Redis 还要加本地缓存？","热点 key 会打爆 Redis 单分片，且每次都有网络和序列化开销；本地缓存放最热的数据，纳秒级访问，Redis 压力下降一个数量级。"],
      ["多级缓存怎么保证一致性？","先更新 DB 再删 Redis，再用 Pub/Sub / MQ（或 Canal 订阅 binlog）广播删除各实例本地缓存；本地缓存设短 TTL 兜底。"],
    ],
    task: "改造示例代码：① 把 L1 容量改成 3，预测并验证 7 次请求的数据库读取次数 ② 增加 <code>l1Hits / l2Hits</code> 两个计数器，最后打印各级命中率 ③ 模拟\"广播丢失\"：update 时不删 L1，观察读到的值，写一句话说明为什么要有短 TTL 兜底。",
    ai: "我在学多级缓存（Caffeine + Redis）。请你出 3 个场景题让我判断数据会不会不一致、脏多久、怎么修复，例如\"广播消息丢了\"\"先删缓存后更新数据库\"\"Redis 主从切换\"。一次一题，我答完你再点评，不要先给答案。",
  },

  234: {
    goal: "能说清接口重复请求的 6 种来源，并按场景选择 Token、唯一索引、状态机三种幂等方案",
    why: "支付、下单、MQ 消费都会遇到重复请求，\"接口幂等怎么做\"是后端面试必问题，答错一个点就可能被追问出资损",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Redisson</td><td>Java 的 Redis 客户端，封装好了分布式锁；见第 221 天</td></tr><tr><td>DuplicateKey</td><td>插入违反唯一索引时数据库报的错，Spring 里叫 DuplicateKeyException</td></tr><tr><td>拦截器</td><td>请求进 Controller 前统一执行的一段逻辑，像 axios 拦截器</td></tr></table>
<p><b>结论</b>：幂等就是<b>同一个请求执行一次和执行 N 次，结果一样</b>。分布式系统里重复请求是常态，不是意外，所以写接口要假设"它一定会被调用多次"。</p>
<p><b>重复从哪来</b>：用户连点、前端超时自动重试、网关 / Feign 重试、Nginx upstream 重试、MQ 至少一次投递、支付平台回调重复推送。</p>
<table>
<tr><th>方案</th><th>做法</th><th>适用场景</th></tr>
<tr><td><b>Token 机制</b></td><td>进页面先领 token 存 Redis，提交时带上；服务端<b>原子删除</b>，删成功才处理</td><td>表单提交、下单按钮</td></tr>
<tr><td><b>唯一索引</b></td><td>请求带业务唯一号（requestId、订单号），表上建唯一索引，重复插入报 DuplicateKey 就返回原结果</td><td>创建类接口、MQ 消费去重表</td></tr>
<tr><td><b>状态机</b></td><td><code>UPDATE ... SET status='PAID' WHERE id=? AND status='UNPAID'</code>，影响行数 0 说明处理过了</td><td>支付回调、订单流转</td></tr>
<tr><td>乐观锁</td><td><code>WHERE version = ?</code>，更新时 version+1</td><td>更新类接口</td></tr>
<tr><td>分布式锁</td><td>同一业务号加锁，防止<b>同时</b>处理</td><td>只解决并发，锁释放后再来一次仍会执行，要配合上面的方案</td></tr>
</table>
<p><b>三个最容易答错的点</b>：</p>
<ul>
<li><b>Token 的校验和删除必须原子</b>。先 GET 判断存在再 DEL，两个并发请求都会 GET 到。直接用 <code>DEL</code> 的返回值（1 才处理），或者用 Lua 脚本。</li>
<li><b>重复请求应该返回第一次的结果</b>，而不是报错。用户网络超时重试，看到"重复提交"错误会以为下单失败。</li>
<li><b>HTTP 方法的幂等是语义上的</b>：GET、PUT、DELETE 按规范应该幂等，POST 不是。但 <code>PUT /balance</code> 写成"余额 +100"就不幂等了，要看实现。</li>
</ul>
<pre>// 常见落地：自定义注解 + 拦截器，读请求头 Idempotency-Key（Stripe 的做法）
@PostMapping("/orders")
@Idempotent(expire = 600)   // 拦截器里：SET key "PROCESSING" NX EX 600，失败说明处理中或已处理
public OrderVO create(@RequestHeader("Idempotency-Key") String key, @RequestBody OrderReq req) {
    return orderService.create(req);   // 处理完把结果写回 key，重复请求直接返回这个结果
}

-- 订单表兜底
ALTER TABLE orders ADD UNIQUE KEY uk_request_id (request_id);</pre>
<p><b>两种 Token 写法的关系</b>：大图里是"服务端先发 token，提交时 DEL token，返回 1 才处理"，适合表单页；上面片段是"客户端自己生成 Idempotency-Key，服务端 SET NX 占位"，不用先取 token。两者本质相同：都靠 Redis 一条原子命令保证只有第一个请求通过。</p>
<p><b>示例代码</b>：10 个线程拿同一个 token 同时提交，只有 1 个处理成功；同一个 requestId 插入 3 次，后两次命中唯一索引；支付回调推送 3 次，只有第一次影响行数为 1。</p>
<p><b>和前端的对比</b>：按钮 loading 禁用、防抖是体验层的防重，挡不住接口重放和网关重试。前端能做的贡献是：生成 <code>Idempotency-Key</code>（比如 <code>crypto.randomUUID()</code>）并在重试时<b>复用同一个</b>，这样后端才能识别出是同一个请求。</p>
<p><b>面试这样答：</b>"幂等是指同一请求执行多次结果一致。重复来源包括用户连点、网关和 RPC 重试、MQ 至少一次投递和支付回调重推。我按场景选方案：提交类接口用 Token 机制，服务端用 DEL 返回值原子校验并删除；创建类用业务唯一号加唯一索引兜底；支付回调和订单流转用状态机条件更新，看影响行数。分布式锁只能防并发，不能替代幂等。重复请求要返回第一次的处理结果，而不是报错。"</p>`,
    code: { file: "Idempotent.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\nimport java.util.concurrent.atomic.*;\n\n// 接口幂等三板斧：Token 机制 / 唯一索引 / 状态机条件更新\npublic class Idempotent {\n    // ① Token：下单页先领 token，提交时原子删除，删成功的那一次才处理（模拟 Redis DEL 返回 1）\n    static final Map<String, Boolean> tokens = new ConcurrentHashMap<>();\n    static int seq = 0;\n    static String issueToken() { String t = \"tk-\" + (++seq); tokens.put(t, true); return t; }\n    static boolean consume(String token) { return tokens.remove(token) != null; }\n\n    // ② 唯一索引：订单表 request_id 唯一，重复插入报 DuplicateKey（模拟）\n    static final Map<String, String> orderTable = new ConcurrentHashMap<>();\n    static String insertOrder(String requestId) {\n        return orderTable.putIfAbsent(requestId, \"PAID\") == null ? \"插入成功\" : \"唯一索引冲突，返回原订单\";\n    }\n\n    // ③ 状态机：UPDATE orders SET status='PAID' WHERE id=? AND status='UNPAID'\n    static final Map<Long, String> status = new ConcurrentHashMap<>(Map.of(1L, \"UNPAID\"));\n    static int payCallback(long orderId) {\n        return status.replace(orderId, \"UNPAID\", \"PAID\") ? 1 : 0;  // 返回影响行数\n    }\n\n    public static void main(String[] args) throws Exception {\n        String token = issueToken();\n        // 用户手抖连点 10 次\"提交订单\"，10 个请求同时到达\n        AtomicInteger handled = new AtomicInteger(), rejected = new AtomicInteger();\n        ExecutorService pool = Executors.newFixedThreadPool(10);\n        CountDownLatch start = new CountDownLatch(1), done = new CountDownLatch(10);\n        for (int i = 0; i < 10; i++) {\n            pool.submit(() -> {\n                try { start.await(); } catch (InterruptedException e) { return; }\n                if (consume(token)) handled.incrementAndGet(); else rejected.incrementAndGet();\n                done.countDown();\n            });\n        }\n        start.countDown();   // 发令枪，10 个线程一起冲\n        done.await();\n        pool.shutdown();\n        System.out.println(\"Token 方案：处理 \" + handled.get() + \" 次，拒绝 \" + rejected.get() + \" 次\");\n\n        // 网关超时重试，同一个 requestId 发了 3 次\n        for (int i = 1; i <= 3; i++) System.out.println(\"第 \" + i + \" 次插入 req-42：\" + insertOrder(\"req-42\"));\n\n        // 支付平台回调通知会重复推送（至少一次投递），只有第一次能改状态\n        for (int i = 1; i <= 3; i++) System.out.println(\"第 \" + i + \" 次支付回调，影响行数 \" + payCallback(1L));\n        System.out.println(\"订单最终状态：\" + status.get(1L) + \"，订单表行数：\" + orderTable.size());\n    }\n}", run: "java Idempotent.java", output: "Token 方案：处理 1 次，拒绝 9 次\n第 1 次插入 req-42：插入成功\n第 2 次插入 req-42：唯一索引冲突，返回原订单\n第 3 次插入 req-42：唯一索引冲突，返回原订单\n第 1 次支付回调，影响行数 1\n第 2 次支付回调，影响行数 0\n第 3 次支付回调，影响行数 0\n订单最终状态：PAID，订单表行数：1" },
    quiz: [
      {"code":"Token 校验这样写有什么问题？\nif (redis.exists(token)) {\n    redis.del(token);\n    createOrder();\n}","opts":["没问题","判断和删除不是原子的，两个并发请求都能通过 exists","del 会抛异常"],"ans":1,"explain":"两个请求同时执行 exists 都返回 true，都会下单。要直接用 DEL 的返回值判断（1 才处理），或用 Lua 脚本。"},
      {"code":"支付回调第二次到达时执行：\nUPDATE orders SET status = 'PAID' WHERE id = 1 AND status = 'UNPAID'\n影响行数是？","opts":["1","0","报错"],"ans":1,"explain":"第一次已经把状态改成 PAID，条件 status = UNPAID 不再满足，影响行数 0，代码据此直接返回成功。"},
      {"code":"用 Redisson 分布式锁包住\"创建订单\"，能保证幂等吗？","opts":["能","不能，锁只防同一时刻并发，第一个请求释放锁后重复请求还会再执行一次"],"ans":1,"explain":"锁解决的是\"同时\"，幂等要解决的是\"先后多次\"。需要唯一索引或状态判断兜底。"},
      {"code":"前端请求超时后自动重试下单，Idempotency-Key 应该怎么处理？","opts":["每次重试重新生成","重试时复用第一次生成的 key","不需要 key"],"ans":1,"explain":"重新生成的 key 在后端看来是一个新请求，就会重复下单。同一次用户操作的所有重试必须用同一个 key。"},
    ],
    recall: [
      ["接口幂等有哪几种方案？","Token（原子删除）、唯一索引（业务唯一号）、状态机条件更新、乐观锁 version；分布式锁只防并发，要配合前面的方案。"],
      ["重复请求从哪里来？","用户连点、前端 / 网关 / RPC 超时重试、MQ 至少一次投递、支付平台回调重推。"],
      ["重复请求应该返回什么？","返回第一次的处理结果，而不是报\"重复提交\"错误，否则用户会误以为失败。"],
    ],
    task: "写 <code>MqDedup.java</code>：模拟 MQ 把同一批 5 条消息（messageId 有 2 条重复）投递两轮，用一个 <code>ConcurrentHashMap</code> 当\"去重表\"（putIfAbsent 模拟唯一索引），保证账户余额只加了 3 条不重复消息的金额。打印每条消息是\"处理\"还是\"跳过\"，以及最终余额。",
    ai: "我在学接口幂等。请你给我 4 个业务场景（例如：创建订单、支付回调、MQ 消费积分、修改收货地址），让我分别选择幂等方案并说理由。一次一个场景，我答完你点评有没有遗漏的并发或资损风险，不要直接给答案。",
  },

  235: {
    goal: "能解释服务雪崩是怎么发生的，并用超时、重试（指数退避）、隔离舱三件套阻止它扩散",
    why: "\"下游服务变慢，你的服务怎么不被拖垮\"是高可用面试的核心题；线上大部分事故都和没设超时、乱重试有关",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>P99</td><td>耗时从小到大排第 99% 位置的值，最慢 1% 的体验；第 236 天细讲</td></tr><tr><td>虚拟线程</td><td>JDK 21 的轻量线程，可开上万个；第 239 天细讲</td></tr><tr><td>Semaphore</td><td>信号量，限制同时进入的数量，像只有 N 个号的取号机</td></tr><tr><td>CompletableFuture</td><td>Java 的异步结果，类似 Promise；见第 230 天</td></tr></table>
<p><b>结论</b>：雪崩不是因为下游挂了，而是因为<b>下游变慢，上游一直等</b>。线程全卡在等待上，线程池满了，上游也不能服务了，再传给它的上游。三件套的分工是：<b>超时</b>让你不要一直等，<b>重试</b>处理偶发失败，<b>隔离舱</b>让一个下游的问题只影响自己那一块。</p>
<p><b>① 超时</b>：每一次远程调用（HTTP、RPC、数据库、Redis）都必须有超时，包括连接超时和读超时。</p>
<ul>
<li>取值参考下游的 P99，比如 P99 是 80ms，超时设 150～200ms。设成 10 秒等于没设。</li>
<li><b>超时预算</b>：入口接口总共 1 秒，调用链上每一跳的超时加起来不能超过它，越往下越短。</li>
</ul>
<p><b>② 重试</b>：用好了提高成功率，用错了就是自己 DDoS 自己。口径和第 228 天一致："重试 N 次"不含第一次调用，最多调用 N+1 次。</p>
<ul>
<li>只重试<b>幂等</b>操作和<b>可恢复</b>的错误（超时、连接失败、503、429）；4xx 参数错误重试多少次都没用。</li>
<li><b>指数退避 + 随机抖动</b>：等 100、200、400ms……再加随机值，避免所有客户端同一时刻一起重试。</li>
<li><b>重试放大</b>：调用链 A → B → C → D 有 3 跳，每一跳都"重试 2 次"（最多调用 3 次），D 彻底挂了时，A 的 1 个请求会让 D 收到 3×3×3 = 27 次调用。原则是<b>只在一层重试</b>，并设重试预算（重试请求不超过总量的 10%）。</li>
</ul>
<p><b>③ 隔离舱（Bulkhead）</b>：名字来自船舱隔板，一个舱进水船不沉。</p>
<table>
<tr><th></th><th>线程池隔离</th><th>信号量隔离</th></tr>
<tr><td>做法</td><td>每个下游一个独立线程池</td><td>每个下游一个计数器，限制同时调用数</td></tr>
<tr><td>能否超时中断</td><td>能，调用线程不被卡住</td><td>不能，靠下游自己的超时</td></tr>
<tr><td>开销</td><td>线程切换、线程数多</td><td>几乎为零</td></tr>
<tr><td>适合</td><td>慢、不可靠的外部调用</td><td>本地或快速调用；虚拟线程下首选</td></tr>
</table>
<p>三件套再加上<b>熔断</b>（失败率超过阈值直接快速失败，过一会儿放少量请求试探）和<b>降级</b>（返回缓存、默认值），就是完整的容错方案。Spring Cloud 里常用 Resilience4j：</p>
<pre>@CircuitBreaker(name = "recommend", fallbackMethod = "defaultList")
@Bulkhead(name = "recommend", type = Bulkhead.Type.SEMAPHORE)
@Retry(name = "recommend")
public List&lt;Item&gt; recommend(long userId) { return client.recommend(userId); }

# application.yml
resilience4j:
  retry.instances.recommend:
    max-attempts: 3
    wait-duration: 100ms
    enable-exponential-backoff: true
    enable-randomized-wait: true
  bulkhead.instances.recommend.max-concurrent-calls: 20
  timelimiter.instances.recommend.timeout-duration: 200ms</pre>
<p><b>示例代码</b>：下游要 500ms，我们只等 100ms 然后降级；一个不稳定的查询前两次失败，按 100ms、200ms 退避后第 3 次成功；推荐服务的信号量上限 2，5 个请求同时到达，放行 2 个，立刻拒绝 3 个。</p>
<p><b>和前端的对比</b>：超时就是 <code>AbortController</code> + <code>setTimeout</code>；重试就是 axios-retry 的指数退避；隔离舱像 p-limit 这类"并发请求池"，限制同一个接口最多同时发几个。</p>
<p><b>面试这样答：</b>"雪崩的根因是下游变慢、上游线程一直等待，最终资源耗尽层层传导。我会做三件事：所有远程调用都设超时，参考下游 P99 并按调用链做超时预算；重试只针对幂等操作和可恢复错误，用指数退避加随机抖动，并且只在一层重试，避免流量逐层放大；用隔离舱按下游拆分资源，慢的外部调用用线程池隔离，快的用信号量隔离。再配合熔断和降级，下游故障时快速失败并返回兜底数据。"</p>`,
    code: { file: "Resilience.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\nimport java.util.concurrent.atomic.*;\n\n// 高可用三件套：超时（不无限等）+ 重试（指数退避）+ 隔离舱（信号量限制并发）\npublic class Resilience {\n    // ① 超时：下游要 500ms，我们只等 100ms，超时就降级\n    static String callWithTimeout() {\n        return CompletableFuture.supplyAsync(() -> {\n                    try { Thread.sleep(500); } catch (InterruptedException e) { }\n                    return \"推荐结果\";\n                })\n                .completeOnTimeout(\"默认推荐（降级）\", 100, TimeUnit.MILLISECONDS)\n                .join();\n    }\n\n    // ② 重试：只重试幂等的读请求；退避时间 base * 2^(n-1)，封顶 cap\n    static final AtomicInteger calls = new AtomicInteger();\n    static String flakyQuery() {\n        if (calls.incrementAndGet() < 3) throw new RuntimeException(\"连接被重置\");\n        return \"查询成功\";\n    }\n    static String retry(int maxAttempts, long base, long cap) {\n        for (int i = 1; ; i++) {\n            try { return flakyQuery() + \"（第 \" + i + \" 次）\"; }\n            catch (RuntimeException e) {\n                if (i == maxAttempts) return \"放弃：\" + e.getMessage();\n                long backoff = Math.min(cap, base << (i - 1));  // 线上还要加随机抖动，防止重试风暴\n                System.out.println(\"  第 \" + i + \" 次失败：\" + e.getMessage() + \"，等 \" + backoff + \"ms 后重试\");\n                try { Thread.sleep(backoff / 10); } catch (InterruptedException ie) { } // 演示时缩短 10 倍\n            }\n        }\n    }\n\n    // ③ 隔离舱：推荐服务最多占 2 个并发，满了直接拒绝，不拖垮下单链路\n    static final Semaphore recommendSlots = new Semaphore(2);\n\n    public static void main(String[] args) throws Exception {\n        System.out.println(\"超时控制：\" + callWithTimeout());\n        System.out.println(\"重试：\");\n        System.out.println(\"  结果：\" + retry(4, 100, 1000));\n\n        int n = 5;\n        CountDownLatch tried = new CountDownLatch(n), release = new CountDownLatch(1);\n        AtomicInteger accepted = new AtomicInteger(), rejected = new AtomicInteger();\n        List<Thread> ts = new ArrayList<>();\n        for (int i = 0; i < n; i++) {\n            ts.add(Thread.ofVirtual().start(() -> {\n                if (recommendSlots.tryAcquire()) {        // 抢不到不排队，立刻失败\n                    accepted.incrementAndGet();\n                    tried.countDown();\n                    try { release.await(); } catch (InterruptedException e) { }\n                    recommendSlots.release();\n                } else { rejected.incrementAndGet(); tried.countDown(); }\n            }));\n        }\n        tried.await();       // 等 5 个请求都尝试过\n        release.countDown(); // 正在处理的 2 个请求完成\n        for (Thread t : ts) t.join();\n        System.out.println(\"隔离舱（上限 2）：放行 \" + accepted.get() + \"，拒绝 \" + rejected.get());\n        System.out.println(\"请求结束后空闲名额：\" + recommendSlots.availablePermits());\n    }\n}", run: "java Resilience.java", output: "超时控制：默认推荐（降级）\n重试：\n  第 1 次失败：连接被重置，等 100ms 后重试\n  第 2 次失败：连接被重置，等 200ms 后重试\n  结果：查询成功（第 3 次）\n隔离舱（上限 2）：放行 2，拒绝 3\n请求结束后空闲名额：2" },
    quiz: [
      {"code":"调用链 A → B → C，每一层都配置\"失败重试 2 次\"（最多调用 3 次）。C 彻底挂了，A 的 1 个请求会让 C 收到多少次调用？","opts":["3 次","6 次","9 次"],"ans":2,"explain":"B 每次被调都会调 C 3 次，A 又会调 B 3 次，3 × 3 = 9。层数越多放大越严重，所以只在一层重试。"},
      {"code":"以下哪个错误不应该重试？","opts":["连接超时","HTTP 503","HTTP 400 参数错误"],"ans":2,"explain":"400 是请求本身有问题，重试多少次结果都一样。只重试超时、连接失败、503、429 这类可能自己恢复的错误。"},
      {"code":"Semaphore(2)，5 个请求同时 tryAcquire()（不等待），且前两个还没 release。结果？","opts":["5 个都成功","2 个成功，3 个立刻失败","2 个成功，3 个排队等待"],"ans":1,"explain":"tryAcquire() 不阻塞，拿不到许可立即返回 false。这就是信号量隔离：满了直接拒绝，不让请求堆积。"},
      {"code":"为什么指数退避还要加\"随机抖动\"？","opts":["让日志更好看","避免大量客户端在同一时刻一起重试，形成新的流量尖峰","减少重试次数"],"ans":1,"explain":"下游恢复的那一刻，如果所有客户端都在第 200ms 整点重试，会再次把它打挂。抖动把重试时间打散。"},
    ],
    recall: [
      ["服务雪崩怎么发生的？","下游变慢，上游线程一直等待，线程池耗尽后上游也不可用，故障沿调用链向上传导。"],
      ["重试要注意什么？","只重试幂等操作和可恢复错误；指数退避加随机抖动；只在一层重试，设重试预算，防止流量逐层放大。"],
      ["线程池隔离和信号量隔离的区别？","线程池隔离每个下游独立线程池，能超时中断但开销大；信号量隔离只限制并发数，开销小但不能中断，适合快速调用。"],
    ],
    task: "给示例代码加一个最简熔断器 <code>CircuitBreaker</code>：连续失败 3 次进入 OPEN 状态，OPEN 时直接返回降级结果不调下游；调用 5 次后进入 HALF_OPEN 放 1 个请求试探，成功就回到 CLOSED。用一个固定的成功 / 失败序列驱动，打印每次调用时熔断器的状态。",
    ai: "我在学高可用的超时、重试、隔离舱和熔断。请你描述一个线上故障场景（例如\"推荐服务 P99 从 50ms 涨到 3s，下单接口也开始超时\"），让我一步步分析原因并给出改造方案。每次只追问一个点，指出我方案里的漏洞，不要直接给完整答案。",
  },

  236: {
    goal: "能从压测数据算出 QPS、P50 / P90 / P99 和错误率，用利特尔法则估算并发数，并按步骤定位性能瓶颈",
    why: "简历上写\"QPS 提升 X 倍\"一定会被追问\"怎么压的、P99 多少、瓶颈在哪\"；没有数据支撑的性能优化在面试里不可信",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>RT / TPS</td><td>RT 是单个请求的响应耗时；TPS 是每秒完成的事务数</td></tr><tr><td>jstack</td><td>JDK 命令，打印 Java 进程里所有线程在干什么</td></tr><tr><td>top -Hp</td><td>Linux 命令，按线程看某个进程里谁最耗 CPU</td></tr><tr><td>jstat</td><td>JDK 命令，实时看 GC 次数和各内存区占用</td></tr><tr><td>HikariCP</td><td>Spring Boot 默认的数据库连接池</td></tr><tr><td>火焰图</td><td>把 CPU 时间花在哪些函数画成一层层色块，越宽越耗时</td></tr><tr><td>EXPLAIN</td><td>MySQL 命令，查看一条 SQL 打算怎么走索引</td></tr><tr><td>回表</td><td>二级索引查到主键后，再回主键索引取整行，多一次查找</td></tr></table>
<p><b>结论</b>：压测要回答两个问题：<b>系统最多扛多少（容量）</b>和<b>扛不住时卡在哪（瓶颈）</b>。看指标时<b>看 P99 不看平均值</b>，因为平均值会被大量快请求"稀释"，掩盖少数很慢的请求。</p>
<table>
<tr><th>指标</th><th>含义</th><th>注意</th></tr>
<tr><td>QPS / TPS</td><td>每秒处理的请求 / 事务数</td><td>去掉开始的爬坡阶段，看稳态</td></tr>
<tr><td>RT 平均值</td><td>总耗时 ÷ 请求数</td><td>容易被少数慢请求拉高，也容易掩盖长尾</td></tr>
<tr><td><b>P50 / P90 / P99</b></td><td>把耗时从小到大排序，第 50% / 90% / 99% 位置的值。取位用最近排名法：取第 ceil(p% × N) 个，例如 10 个样本的 P50 取第 5 个，100 个样本的 P99 取第 99 个</td><td>P99 = 100 个用户里最慢的那 1 个的体验</td></tr>
<tr><td>错误率</td><td>失败请求占比</td><td>QPS 再高，错误率超过 0.1% 也不算通过</td></tr>
<tr><td>资源</td><td>CPU、内存、GC、线程数、连接池、磁盘 / 网络 IO</td><td>找到最先打满的那一个</td></tr>
</table>
<p><b>利特尔法则</b>：<code>并发数 = QPS × 平均耗时（秒）</code>。250 QPS、平均 69ms，系统里同时约有 17 个请求在处理。反过来用：200 个线程、每个请求 50ms，理论上限是 200 ÷ 0.05 = 4000 QPS。线程池、连接池该开多大，就用它估。</p>
<p><b>压测怎么做</b>：</p>
<ul>
<li><b>阶梯加压</b>：并发 50 → 100 → 200 → 400，每级稳定 1～3 分钟。找<b>拐点</b>：QPS 不再上升、RT 开始陡增的那一级，就是容量上限。</li>
<li><b>四类压测</b>：基准（单接口单用户）、负载（逐步加到预期）、压力（超过预期找极限）、稳定性（预期压力跑几小时，看内存泄漏）。</li>
<li><b>环境</b>：压测机和被测机分开；数据量接近生产；线上全链路压测要用<b>流量染色 + 影子表</b>，避免写脏真实数据。</li>
<li>工具：JMeter、wrk、Gatling，你熟 JS 可以直接用 <b>k6</b>：</li>
</ul>
<pre>// k6 run load.js
import http from 'k6/http';
export const options = {
  stages: [{ duration: '30s', target: 50 }, { duration: '1m', target: 200 }],
  thresholds: { http_req_duration: ['p(99)&lt;500'], http_req_failed: ['rate&lt;0.001'] },
};
export default function () { http.get('http://localhost:8080/api/goods/1'); }</pre>
<p><b>定位瓶颈的顺序</b>（看哪个资源先打满）：</p>
<ul>
<li><b>CPU 高</b>：<code>top -Hp &lt;pid&gt;</code> 找最忙的线程 → 转十六进制 → <code>jstack</code> 看在执行什么；更直观的是 async-profiler 生成火焰图。</li>
<li><b>CPU 低但 RT 高</b>：线程在等。jstack 看大量 BLOCKED（锁竞争）还是 WAITING（等连接池、等下游）；检查 HikariCP 的 active / pending 连接数。</li>
<li><b>GC 频繁</b>：<code>jstat -gcutil &lt;pid&gt; 1000</code> 看 Young GC 频率和 Full GC；dump 堆看大对象。</li>
<li><b>数据库</b>：慢查询日志 + <code>EXPLAIN</code>，看是否全表扫描、回表、锁等待。</li>
</ul>
<p><b>示例代码</b>：100 个固定样本里混入 3 个慢请求，平均 69.3ms 看起来还行，但 P50 只有 45ms，P99 是 950ms，说明有长尾，要查慢的那几个请求，而不是优化所有请求。</p>
<p><b>和前端的对比</b>：这和 Web Vitals 一样，Chrome 的 LCP、INP 也是看 P75，而不是平均值。前端用 Lighthouse 做"基准测试"，后端用 k6 / JMeter 做负载测试。</p>
<p><b>面试这样答：</b>"压测我用阶梯加压，每一级稳定几分钟，找到 QPS 不再上升、RT 陡增的拐点作为容量。指标看稳态 QPS、P99 和错误率，不看平均值，因为平均值会掩盖长尾。用利特尔法则估算线程池和连接池大小。定位瓶颈看哪个资源先打满：CPU 高用 top -Hp 加 jstack 或火焰图找热点代码；CPU 低 RT 高说明在等锁或等连接池，看 jstack 线程状态和连接池指标；GC 频繁用 jstat 和堆 dump；数据库看慢查询和 EXPLAIN。"</p>`,
    code: { file: "LoadReport.java", verified: true, src: "import java.util.*;\n\n// 压测报告计算：QPS、平均值、P50 / P90 / P99、错误率、利特尔法则\n// 样本是固定数据，代替 JMeter / wrk 导出的结果\npublic class LoadReport {\n    public static void main(String[] args) {\n        // 100 个请求的耗时（ms）：大部分 20～69ms，混入 3 个慢请求\n        long[] rt = new long[100];\n        for (int i = 0; i < 100; i++) rt[i] = 20 + (i * 37) % 50;\n        rt[17] = 480; rt[58] = 950; rt[91] = 1200;   // 慢 SQL、Full GC、下游抖动\n        boolean[] error = new boolean[100];\n        error[58] = true; error[91] = true;          // 其中 2 个超时报错\n\n        // 每秒完成的请求数（压测 10 秒，总共 2400 个请求）\n        int[] perSecond = {180, 230, 250, 255, 248, 252, 246, 250, 249, 240};\n        int total = Arrays.stream(perSecond).sum();\n        System.out.println(\"总请求：\" + total + \"，压测 \" + perSecond.length + \" 秒\");\n        System.out.println(\"平均 QPS：\" + total / perSecond.length);\n        System.out.println(\"稳态 QPS（去掉第 1 秒爬坡）：\" + Arrays.stream(perSecond).skip(1).sum() / (perSecond.length - 1));\n\n        long sum = Arrays.stream(rt).sum();\n        System.out.printf(\"平均耗时：%.1f ms%n\", sum / 100.0);\n        long[] sorted = rt.clone();\n        Arrays.sort(sorted);\n        for (int p : new int[]{50, 90, 99}) {\n            // 最近排名法：第 ceil(p% × N) 个\n            int rank = (int) Math.ceil(p / 100.0 * sorted.length);\n            System.out.println(\"P\" + p + \"：\" + sorted[rank - 1] + \" ms\");\n        }\n        System.out.println(\"最大值：\" + sorted[sorted.length - 1] + \" ms\");\n\n        long errors = 0;\n        for (boolean e : error) if (e) errors++;\n        System.out.printf(\"错误率：%.1f%%%n\", errors * 100.0 / error.length);\n\n        // 利特尔法则：系统里同时在处理的请求数 = QPS × 平均耗时（秒）\n        double avgSec = sum / 100.0 / 1000;\n        System.out.printf(\"需要的并发数 ≈ 250 × %.4f = %.1f%n\", avgSec, 250 * avgSec);\n        // 反推：200 个线程、平均 50ms，理论 QPS 上限\n        System.out.println(\"200 线程 × 平均 50ms 的理论 QPS 上限：\" + 200 * 1000 / 50);\n    }\n}", run: "java LoadReport.java", output: "总请求：2400，压测 10 秒\n平均 QPS：240\n稳态 QPS（去掉第 1 秒爬坡）：246\n平均耗时：69.3 ms\nP50：45 ms\nP90：65 ms\nP99：950 ms\n最大值：1200 ms\n错误率：2.0%\n需要的并发数 ≈ 250 × 0.0693 = 17.3\n200 线程 × 平均 50ms 的理论 QPS 上限：4000" },
    quiz: [
      {"code":"10 个请求耗时（已排序）：\n10 10 10 10 10 10 10 10 10 910 ms\n平均值和 P50 分别是？","opts":["平均 100ms，P50 10ms","平均 10ms，P50 10ms","平均 100ms，P50 100ms"],"ans":0,"explain":"总和 1000ms ÷ 10 = 100ms，但 9 个人都是 10ms。平均值被一个慢请求拉高 10 倍，分位数才反映真实分布。"},
      {"code":"接口 QPS 500，平均耗时 40ms。按利特尔法则，系统里同时在处理的请求约有多少个？","opts":["20","12.5","500"],"ans":0,"explain":"并发数 = QPS × 平均耗时 = 500 × 0.04 = 20。"},
      {"code":"压测时 CPU 只有 20%，但 RT 很高、QPS 上不去。最先该查什么？","opts":["优化算法降低 CPU","jstack 看线程是不是 BLOCKED / WAITING，以及数据库连接池是否耗尽","加机器"],"ans":1,"explain":"CPU 空闲说明线程在\"等\"：等锁、等连接池、等下游。先找等待点，盲目加机器可能把问题推给数据库。"},
      {"code":"阶梯加压时，什么现象说明到了\"拐点\"？","opts":["CPU 达到 50%","并发继续增加，QPS 不再上升而 RT 明显变长","出现第一个错误请求"],"ans":1,"explain":"拐点之后再加压只会让请求排队，RT 上升而吞吐不变，这一级的 QPS 就是系统容量。"},
    ],
    recall: [
      ["为什么看 P99 不看平均值？","平均值会被大量快请求稀释或被个别极端值拉偏，掩盖长尾；P99 反映最慢 1% 用户的真实体验。"],
      ["利特尔法则是什么？","并发数 = QPS × 平均耗时（秒）。可用来估算线程池 / 连接池大小，或反推理论 QPS 上限。"],
      ["CPU 低但 RT 高怎么查？","线程在等：jstack 看 BLOCKED / WAITING，检查连接池 active / pending、锁竞争和下游慢调用。"],
    ],
    task: "扩展示例代码：① 写一个 <code>percentile(long[] sorted, double p)</code> 方法，分别算 P75 和 P95 ② 把 3 个慢请求改成 70ms 再算一遍，对比平均值和 P99 的变化 ③ 如果目标是 1000 QPS、平均耗时 80ms，用利特尔法则算出至少需要多大的线程池，写在注释里。",
    ai: "我在准备简历上的性能优化项目。请扮演面试官，让我讲一次压测和优化的经历，然后追问：怎么压的、压测环境、P99 多少、瓶颈怎么定位、优化后数据怎么验证。每次只问一个问题，指出我回答里不可信或缺数据的地方，不要替我编数据。",
  },

  237: {
    goal: "项目日 M34：给 AI 知识库问答接口加上\"Caffeine + Redis 两级缓存 + 语义缓存\"，并统计命中率和节省的 Token",
    why: "大模型调用又慢又贵，缓存是 AI 应用最直接的降本手段；\"语义缓存阈值怎么定\"是 AI 应用岗的高频工程题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Embedding</td><td>把一段文字变成一串数字（向量），意思相近的向量也相近</td></tr><tr><td>向量库</td><td>专门存向量、按"最相似"查询的数据库</td></tr><tr><td>pgvector</td><td>PostgreSQL 的插件，让它能存向量、做相似度查询</td></tr><tr><td>余弦相似度</td><td>看两个向量夹角，越接近 1 表示意思越像</td></tr><tr><td>RAG</td><td>先检索相关文档片段，再连同问题一起交给大模型回答</td></tr><tr><td>大模型 Token</td><td>大模型按字词计费的用量单位，缓存命中就省下这部分钱</td></tr><tr><td>sha256</td><td>把任意文本算成固定长度指纹，同样内容指纹一定相同</td></tr><tr><td>Micrometer</td><td>Spring 的指标埋点库，统计命中率等数据给监控系统</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，按下面 7 步把缓存加到主线项目的问答接口上。整体链路：<b>L1 精确（Caffeine）→ L2 精确（Redis）→ 语义缓存（向量相似度）→ 检索 + 大模型</b>。</p>
<ol>
<li><b>设计缓存 key</b>：精确缓存的 key = <code>qa:v{知识库版本}:{模型}:{sha256(规范化后的问题)}</code>。规范化指去首尾空格、统一全半角和大小写、去掉末尾问号。<b>坑</b>：key 里不带知识库版本，文档更新后 key 不变，在缓存过期（TTL 到期）前会一直返回基于旧文档的答案。</li>
<li><b>接入两级缓存</b>：Caffeine 设 <code>maximumSize(5000)</code>、<code>expireAfterWrite(60s)</code>；Redis TTL 24 小时加随机值。用第 233 天的读路径：L1 → L2 → 下一层，命中后回填。</li>
<li><b>一致性方案</b>：知识库文档新增或修改时，知识库版本号 +1。L2 的 key 带版本号，旧 key 自然不再被访问、靠 TTL 过期；再通过 Redis Pub/Sub 发一条 <code>cache:evict</code>，各实例 <code>invalidateAll()</code> 清掉 L1。这样不需要逐个删 key。</li>
<li><b>语义缓存</b>：精确缓存没命中时，用问题的 Embedding 去向量库（pgvector 或 Redis Stack）查 top-1。相似度 ≥ 阈值就直接返回历史答案；否则走 RAG + 大模型，把（问题向量, 答案, 知识库版本）写回。查询时带上 <code>kb_version</code> 过滤条件。</li>
<li><b>阈值可配置</b>：<code>cache.semantic.threshold: 0.92</code> 放配置中心或 application.yml，用 <code>@ConfigurationProperties</code> 读取，支持不重启调整。</li>
<li><b>标定阈值</b>：准备 50 对问题，人工标注"答案能不能通用"。分别用 0.85 / 0.90 / 0.95 跑一遍，记录命中率和误命中数。<b>宁可少命中，不能答错</b>："重置登录密码"和"重置支付密码"字面非常像，答案却不同，误命中比不命中代价大得多。</li>
<li><b>不该缓存的</b>：带用户个人数据的问题、时效性问题（"今天的值班人是谁"）、多轮对话中依赖上下文的追问、大模型回答失败或被安全拦截的结果。</li>
<li><b>统计</b>：用 Micrometer 计数 <code>qa.cache{level=l1|l2|semantic|miss}</code>，节省 Token = 命中次数 × 平均每次消耗的 Token，在后台页面或 <code>/actuator/metrics</code> 展示。</li>
</ol>
<pre>// 语义缓存查询（pgvector，&lt;=&gt; 是余弦距离，相似度 = 1 - 距离）
SELECT answer, 1 - (q_embedding &lt;=&gt; :vec) AS score
FROM qa_semantic_cache
WHERE kb_version = :ver
ORDER BY q_embedding &lt;=&gt; :vec
LIMIT 1;
-- Java 里判断 score &gt;= properties.getThreshold()</pre>
<p><b>示例代码</b>用"字符频次向量"模拟 Embedding：阈值 0.85 时，"登录密码如何重置"命中语义缓存；"怎么重置登录密码？"相似度只有 0.750 没命中（漏命中）；"如何重置支付密码"相似度同样是 0.750。如果为了多命中把阈值降到 0.75，支付密码的问题就会拿到登录密码的答案。这就是阈值必须用标注数据来定的原因。真实 Embedding 理解语义，分数分布会不同，但取舍逻辑一样。</p>`,
    code: { file: "SemanticCache.java", verified: true, src: "import java.util.*;\n\n// M34：问答接口的三层缓存 —— L1 精确（本地）→ L2 精确（Redis）→ 语义缓存（向量相似度）→ 大模型\n// 向量用\"字符频次\"代替真实 Embedding，只为演示相似度阈值的效果\npublic class SemanticCache {\n    static final double THRESHOLD = 0.85;            // 相似度阈值，可配置\n    static final int TOKENS_PER_CALL = 800;          // 每次调用大模型约花 800 Token\n    static final Map<String, String> l1 = new HashMap<>(), l2 = new HashMap<>();\n    static final List<Map.Entry<Map<Character, Integer>, String>> semantic = new ArrayList<>();\n    static int llmCalls = 0, l1Hit = 0, l2Hit = 0, semHit = 0;\n\n    static Map<Character, Integer> embed(String s) {\n        Map<Character, Integer> v = new HashMap<>();\n        for (char c : s.toCharArray()) if (Character.isLetterOrDigit(c)) v.merge(c, 1, Integer::sum);\n        return v;\n    }\n    static double cosine(Map<Character, Integer> a, Map<Character, Integer> b) {\n        double dot = 0, na = 0, nb = 0;\n        for (var e : a.entrySet()) { dot += e.getValue() * b.getOrDefault(e.getKey(), 0); na += e.getValue() * e.getValue(); }\n        for (int x : b.values()) nb += x * x;\n        return dot / Math.sqrt(na * nb);\n    }\n\n    static String ask(String q, boolean sameInstance) {\n        if (sameInstance && l1.containsKey(q)) { l1Hit++; return \"L1 精确命中\"; }\n        if (l2.containsKey(q)) { l2Hit++; l1.put(q, l2.get(q)); return \"L2 精确命中\"; }\n        var v = embed(q);\n        double best = 0; String answer = null;\n        for (var e : semantic) { double s = cosine(v, e.getKey()); if (s > best) { best = s; answer = e.getValue(); } }\n        if (best >= THRESHOLD) { semHit++; return String.format(\"语义命中（相似度 %.3f）\", best); }\n        llmCalls++;\n        String a = \"答案:\" + q;\n        l1.put(q, a); l2.put(q, a); semantic.add(Map.entry(v, a));\n        return String.format(\"调用大模型（最高相似度 %.3f）\", best);\n    }\n\n    public static void main(String[] args) {\n        String[][] reqs = {\n            {\"如何重置登录密码\", \"A\"}, {\"如何重置登录密码\", \"A\"}, {\"如何重置登录密码\", \"B\"},\n            {\"登录密码如何重置\", \"A\"}, {\"怎么重置登录密码？\", \"A\"}, {\"如何修改收货地址\", \"A\"},\n            {\"如何重置支付密码\", \"A\"}, {\"收货地址如何修改\", \"B\"},\n        };\n        for (String[] r : reqs) System.out.println(\"[\" + r[1] + \"] \" + r[0] + \" → \" + ask(r[0], r[1].equals(\"A\")));\n        int total = reqs.length, hits = l1Hit + l2Hit + semHit;\n        System.out.printf(\"命中：L1=%d L2=%d 语义=%d，命中率 %.1f%%%n\", l1Hit, l2Hit, semHit, hits * 100.0 / total);\n        System.out.println(\"大模型调用 \" + llmCalls + \" 次，节省 Token ≈ \" + hits * TOKENS_PER_CALL);\n    }\n}", run: "java SemanticCache.java", output: "[A] 如何重置登录密码 → 调用大模型（最高相似度 0.000）\n[A] 如何重置登录密码 → L1 精确命中\n[B] 如何重置登录密码 → L2 精确命中\n[A] 登录密码如何重置 → 语义命中（相似度 1.000）\n[A] 怎么重置登录密码？ → 调用大模型（最高相似度 0.750）\n[A] 如何修改收货地址 → 调用大模型（最高相似度 0.250）\n[A] 如何重置支付密码 → 调用大模型（最高相似度 0.750）\n[B] 收货地址如何修改 → 语义命中（相似度 1.000）\n命中：L1=1 L2=1 语义=2，命中率 50.0%\n大模型调用 4 次，节省 Token ≈ 3200" },
    quiz: [
      {"code":"精确缓存的 key 只用了问题文本的 hash，没带知识库版本。管理员更新了文档后会怎样？","opts":["自动返回新答案","在缓存过期前，一直返回基于旧文档的答案","缓存全部失效"],"ans":1,"explain":"key 没变，缓存就一直命中旧结果。key 带上知识库版本号，版本变了自然换 key。"},
      {"code":"语义缓存阈值从 0.92 降到 0.80，最可能发生什么？","opts":["命中率上升，误命中（答非所问）也增加","命中率下降","没有影响"],"ans":0,"explain":"阈值越低，越多\"字面相似但意思不同\"的问题被判为相同。要用标注数据权衡命中率和准确率。"},
      {"code":"下面哪个问题最不应该进语义缓存？","opts":["如何申请年假？","我这个月还剩几天年假？","年假可以分几次休？"],"ans":1,"explain":"\"我还剩几天\"依赖用户个人数据，A 用户的答案给 B 用户就是数据泄露。"},
    ],
    recall: [
      ["AI 问答的缓存分几层？","L1 Caffeine 精确缓存 → L2 Redis 精确缓存 → 语义缓存（问题向量 top-1 相似度 ≥ 阈值）→ RAG + 大模型。"],
      ["语义缓存的阈值怎么定？","用标注好的问题对，在几个候选阈值下比较命中率和误命中数，宁可少命中也不能答错；阈值做成可配置。"],
    ],
    task: "① 在主线项目问答接口中实现两级精确缓存 + 语义缓存，key 带知识库版本 ② 阈值写进 <code>application.yml</code> 并用 <code>@ConfigurationProperties</code> 读取 ③ 准备至少 20 对标注问题，跑出 2 个阈值下的命中率和误命中数，写进 README ④ 用 Micrometer 统计各级命中次数和节省的 Token。到\"项目\"页填 M34 的仓库链接，勾选验收标准。",
    ai: "我给 AI 知识库问答加了两级缓存和语义缓存，下面是我的设计和关键代码（粘贴）。请你按大厂 Code Review 标准指出问题：缓存 key 设计、一致性、阈值选择、哪些问题不该缓存、并发下的缓存击穿。只指出问题和原因，给提示，不要直接给改好的代码。",
  },

  238: {
    goal: "闭卷复盘第 34 周：能把秒杀、多级缓存、幂等、高可用三件套、压测串成一道完整的系统设计题",
    why: "高并发题在面试里从不单独考，面试官会从\"设计秒杀\"一路追问到缓存一致性、重复下单、下游超时和压测数据",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷，画出秒杀系统从前端到数据库的完整链路，在每一层标出用了本周的哪个知识点。</li>
<li><b>15 分钟</b>：做下面 6 道周测，到"复习"页过一遍本周卡片。</li>
<li><b>15 分钟</b>：对照第 232～236 天，找出白纸上漏掉的点。</li>
<li><b>40 分钟</b>：到"面试"页选 <b>系统设计</b>，题目用"设计一个秒杀系统"；有余力再做一轮 <b>数据库与中间件</b>（缓存一致性、MQ 可靠性）。</li>
<li><b>10 分钟</b>：把错题和答不顺的追问记进错题本，写周复盘。</li>
</ol>
<table>
<tr><th>天</th><th>主题</th><th>必须能说出的关键词</th></tr>
<tr><td>232</td><td>秒杀</td><td>分层削流、Lua 原子预扣、MQ 异步下单、WHERE stock &gt; 0、唯一索引、少卖回补</td></tr>
<tr><td>233</td><td>多级缓存</td><td>Caffeine + Redis、热点 key、回填、Pub/Sub 广播失效、短 TTL 兜底、maximumSize</td></tr>
<tr><td>234</td><td>幂等</td><td>Token 原子删除、唯一索引、状态机条件更新、锁不等于幂等、返回首次结果</td></tr>
<tr><td>235</td><td>高可用</td><td>超时预算、指数退避 + 抖动、重试放大、线程池 vs 信号量隔离、熔断降级</td></tr>
<tr><td>236</td><td>压测</td><td>稳态 QPS、P99、错误率、利特尔法则、阶梯加压找拐点、CPU 高 / CPU 低 RT 高的排查</td></tr>
</table>
<p><b>串讲顺序</b>（系统设计面试用）：需求和量级估算（比如 100 万人抢 1000 件）→ 分层削流 → 库存扣减和防超卖 → 重复下单的幂等 → 订单服务慢了怎么办（超时、隔离、降级）→ 怎么证明扛得住（压测数据）。</p>`,
    quiz: [
      {"code":"秒杀中 Redis 预扣库存用 Lua 脚本，主要是为了？","opts":["让代码更短","把\"校验 + 判断库存 + 扣减\"变成原子操作，防止并发超卖","持久化库存"],"ans":1,"explain":"Redis 单线程执行一段 Lua 脚本时不会插入其他命令，避免 check-then-act 竞态。"},
      {"code":"更新商品后，只删除了 Redis，没有通知各实例的 Caffeine 缓存。用户可能读到旧数据多久？","opts":["不会读到","最长到本地缓存的 TTL 过期为止","永远"],"ans":1,"explain":"本地缓存只能靠广播删除或 TTL 过期，所以 L1 的 TTL 要短，它决定了最坏情况下的脏数据时间。"},
      {"code":"MQ 消费者给用户加积分，消息被重复投递了。最合适的防重方案？","opts":["消费者加 synchronized","用业务唯一号（如订单号 + 积分类型）写去重表（唯一索引），插入失败就跳过","关闭 MQ 重试"],"ans":1,"explain":"synchronized 只在单机、同一时刻有效；去重表用唯一索引保证同一笔业务只处理一次。去重键用业务唯一号而不是 messageId，因为生产者重发时 messageId 可能变（第 214 天）。"},
      {"code":"下游 P99 是 100ms，你给它设了 10 秒超时。下游卡住时会发生什么？","opts":["没影响","调用线程长时间被占住，线程池可能被耗尽，引发雪崩","请求会自动重试"],"ans":1,"explain":"超时太长等于没设。参考 P99 设置（比如 200ms），并配合隔离舱限制占用的资源。"},
      {"code":"压测结果：平均 RT 60ms，P99 2s，错误率 0.01%。下一步最该做什么？","opts":["宣布性能达标","找出长尾的慢请求（慢 SQL、GC、下游抖动）","增加机器"],"ans":1,"explain":"平均值正常但 P99 很高，说明有少量请求特别慢，要按链路追踪或日志定位这部分请求。"},
      {"code":"语义缓存中，\"重置登录密码\"和\"重置支付密码\"相似度很高，最稳妥的处理？","opts":["降低阈值多命中","提高阈值或用标注数据校准，宁可不命中也不答错","关闭精确缓存"],"ans":1,"explain":"误命中直接给出错误答案，代价远大于多调一次大模型。"},
    ],
    recall: [
      ["用一句话串起本周内容","秒杀靠分层削流和原子扣库存防超卖，缓存分级扛读流量，幂等防重复下单，超时重试隔离防下游拖垮，最后用 P99 和稳态 QPS 证明扛得住。"],
      ["本周最容易答错的 3 个点？","Token 校验和删除必须原子；分布式锁不等于幂等；多层重试会放大流量。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week34-review.md</code> 写周复盘：① 画一张秒杀系统架构图（可以用 Mermaid），每一层标注本周知识点 ② 周测和模拟面试中答错或卡住的问题及原因 ③ 用 5 句话写出\"设计秒杀系统\"的回答提纲 ④ 下周目标。push 到 GitHub。",
    ai: "请你扮演大厂系统设计面试官，题目是\"设计一个 100 万人抢 1000 台手机的秒杀系统\"。先让我做量级估算和整体方案，然后依次追问：防超卖、少卖、热点 key、重复下单、订单服务超时、怎么压测证明。每次只问一个问题，根据我的回答打分（1～5 分）并指出缺失点，不要直接给标准答案。最后给我一份薄弱点清单。",
  },

  239: {
    goal: "能对比进程、线程、协程在资源、切换成本、通信方式上的区别，并说清 Java 虚拟线程为什么能开到上万个",
    why: "\"进程和线程的区别\"是操作系统第一高频题；JDK 21 虚拟线程是近两年 Java 面试的新热点，常和 Go 协程、Node 事件循环对比着问",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>页表</td><td>每个进程一张"虚拟地址 → 物理内存"的对照表</td></tr><tr><td>TLB</td><td>CPU 里缓存最近地址翻译结果的小表，换进程就要作废；第 240 天细讲</td></tr><tr><td>内核态</td><td>CPU 执行操作系统代码的模式，线程切换、读写 IO 都要进来</td></tr><tr><td>ForkJoinPool</td><td>JDK 的工作窃取线程池，虚拟线程默认挂在它的线程上跑</td></tr><tr><td>ReentrantLock</td><td>JDK 的可重入锁对象；见第 221 天</td></tr><tr><td>ThreadLocal</td><td>每个线程各存一份的变量，线程之间互不可见</td></tr><tr><td>JEP</td><td>JDK 改进提案编号，JEP 491 就是某一项具体改动</td></tr></table>
<p><b>结论</b>：<b>进程是资源分配的单位，线程是 CPU 调度的单位，协程是用户态自己调度的"更轻的线程"</b>。越往后越轻，切换越便宜，但隔离性越弱。</p>
<table>
<tr><th></th><th>进程</th><th>线程</th><th>协程 / 虚拟线程</th></tr>
<tr><td>拥有什么</td><td>独立地址空间、文件描述符、页表</td><td>共享进程的堆、代码、文件；自己有栈、寄存器、程序计数器</td><td>栈在堆上按需增长，只保存少量上下文</td></tr>
<tr><td>谁来调度</td><td>操作系统</td><td>操作系统（Java 平台线程 1:1 对应内核线程）</td><td>用户态运行时（JVM、Go runtime）</td></tr>
<tr><td>切换成本</td><td>最高：要换页表，TLB 失效</td><td>中：要进内核态，保存寄存器，约微秒级</td><td>最低：不进内核，约百纳秒级</td></tr>
<tr><td>创建数量</td><td>几百～几千</td><td>几千（默认栈 1MB）</td><td>百万级</td></tr>
<tr><td>崩溃影响</td><td>只影响自己</td><td>一个线程崩溃可能拖垮整个进程</td><td>同线程</td></tr>
<tr><td>通信方式</td><td>管道、共享内存、消息队列、信号、Socket</td><td>直接读写共享变量，要加锁</td><td>共享变量或 Channel</td></tr>
</table>
<p><b>Java 虚拟线程（JDK 21 正式版）怎么工作</b>：</p>
<ul>
<li>平台线程和内核线程 1:1。虚拟线程是 <b>M:N</b>：大量虚拟线程挂在少量<b>载体线程</b>（一个 ForkJoinPool，默认数量约等于 CPU 核数）上运行。</li>
<li>虚拟线程遇到阻塞（sleep、Socket 读写、锁等待），JVM 把它的栈帧<b>卸载</b>（unmount）到堆上，载体线程马上去跑别的虚拟线程；数据到了再<b>挂载</b>回来继续。写法还是同步阻塞的，底层变成了非阻塞。</li>
<li><b>适合 IO 密集</b>（调数据库、调 HTTP、调大模型），<b>不适合 CPU 密集</b>，CPU 核数不会因此变多。</li>
<li><b>注意</b>：虚拟线程很便宜，<b>不要池化</b>，每个任务新建一个；要限制并发就用 Semaphore。JDK 21 在 <code>synchronized</code> 里阻塞会把载体线程"钉住"（pinning），JDK 24（JEP 491）已修复，21 上建议用 ReentrantLock。ThreadLocal 里别放大对象，因为线程数可能是百万级。</li>
</ul>
<pre>// Spring Boot 3.2+ 一行开启：Tomcat 每个请求用虚拟线程处理
spring.threads.virtual.enabled=true

// 手写
try (var exec = Executors.newVirtualThreadPerTaskExecutor()) {
    exec.submit(() -&gt; callLlm(prompt));
}
Thread.ofVirtual().name("worker-", 0).start(task);</pre>
<p><b>示例代码</b>：两个平台线程共享一个数组，加锁后累加到 2000；1 万个虚拟线程各睡 100ms，全部完成，理论耗时约 100ms，而 200 个平台线程的池子要排 50 轮约 5 秒；⑤ 再启动一个 JVM 子进程运行同一个文件，子进程把自己的 shared 改成 999，父进程打印的仍是 2000，证明进程之间内存隔离。</p>
<p><b>和前端的对比</b>：Chrome 是<b>多进程</b>架构，每个标签页一个渲染进程，一个页面崩了不影响其他页面；Web Worker 是<b>线程</b>，通过 postMessage 通信；JS 的 async/await 是<b>协程风格</b>，await 时让出执行权。Node.js 单线程 + 事件循环 + libuv 线程池，和虚拟线程要解决的是同一个问题：用少量线程处理大量 IO 等待。</p>
<p><b>面试这样答：</b>"进程是资源分配单位，有独立地址空间，隔离性好但创建和切换开销大，切换要换页表；线程是调度单位，共享进程的堆和文件描述符，只有自己的栈和寄存器，通信方便但要处理并发安全；协程在用户态调度，切换不进内核，非常轻。Java 21 的虚拟线程是 M:N 模型，大量虚拟线程跑在少数载体线程上，遇到阻塞 IO 时卸载到堆上让出载体线程，所以同步写法也能支撑上万并发。它适合 IO 密集任务，不要池化，限流用信号量，JDK 21 上要注意 synchronized 导致的 pinning。"</p>`,
    code: { file: "ThreadsVsVirtual.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\nimport java.util.concurrent.atomic.*;\n\n// 进程 / 线程 / 协程：线程共享进程内存；虚拟线程（Java 的\"协程\"）可以轻松开到上万个\npublic class ThreadsVsVirtual {\n    static int[] shared = new int[1];   // 堆上的数据，同一进程里的线程都能看到\n\n    public static void main(String[] args) throws Exception {\n        // 子进程入口：把自己那份 shared 改成 999 后打印退出（给 ⑤ 用）\n        if (args.length > 0 && args[0].equals(\"child\")) { shared[0] = 999; System.out.println(shared[0]); return; }\n        // ① 线程共享内存：两个线程各加 1000 次，加锁保证结果正确\n        Runnable add = () -> { for (int i = 0; i < 1000; i++) synchronized (shared) { shared[0]++; } };\n        Thread t1 = new Thread(add), t2 = new Thread(add);\n        t1.start(); t2.start(); t1.join(); t2.join();\n        System.out.println(\"两个平台线程共享计数：\" + shared[0]);\n\n        // ② 1 万个阻塞任务（每个睡 100ms，模拟等数据库 / 等 HTTP）\n        int n = 10_000;\n        AtomicInteger done = new AtomicInteger();\n        Set<Boolean> kinds = ConcurrentHashMap.newKeySet();\n        try (ExecutorService vt = Executors.newVirtualThreadPerTaskExecutor()) {\n            for (int i = 0; i < n; i++) {\n                vt.submit(() -> {\n                    kinds.add(Thread.currentThread().isVirtual());\n                    try { Thread.sleep(100); } catch (InterruptedException e) { }\n                    done.incrementAndGet();\n                });\n            }\n        } // try-with-resources 会等所有任务结束\n        System.out.println(\"虚拟线程完成任务：\" + done.get() + \"，全是虚拟线程：\" + kinds.equals(Set.of(true)));\n\n        // ③ 同样的任务用 200 个平台线程的池子：要排 n / 200 = 50 轮，理论耗时 50 × 100ms\n        System.out.println(\"200 平台线程理论耗时：\" + (n / 200) * 100 + \" ms\");\n        System.out.println(\"虚拟线程理论耗时：约 100 ms（睡眠时让出载体线程）\");\n\n        // ④ 粗略内存账：平台线程默认栈 1MB（预留），虚拟线程栈在堆上按需增长，初始约几百字节到几 KB\n        long platformMB = n * 1L;\n        System.out.printf(\"1 万个平台线程预留栈：%d MB ≈ %.1f GB（虚拟地址，不是立即占用物理内存）%n\", platformMB, platformMB / 1024.0);\n\n        // ⑤ 进程隔离：再启动一个 JVM 子进程运行本文件，它把自己的 shared 改成 999，父进程这份不受影响\n        String java = System.getProperty(\"java.home\") + \"/bin/java\";\n        Process p = new ProcessBuilder(java, \"ThreadsVsVirtual.java\", \"child\").start();\n        String childValue = new String(p.getInputStream().readAllBytes()).trim();\n        System.out.println(\"子进程退出码：\" + p.waitFor() + \"，子进程里 shared=\" + childValue + \"，父进程计数仍是：\" + shared[0]);\n    }\n}", run: "java ThreadsVsVirtual.java", output: "两个平台线程共享计数：2000\n虚拟线程完成任务：10000，全是虚拟线程：true\n200 平台线程理论耗时：5000 ms\n虚拟线程理论耗时：约 100 ms（睡眠时让出载体线程）\n1 万个平台线程预留栈：10000 MB ≈ 9.8 GB（虚拟地址，不是立即占用物理内存）\n子进程退出码：0，子进程里 shared=999，父进程计数仍是：2000" },
    quiz: [
      {"code":"同一个进程里的两个线程，下面哪个是各自独有的？","opts":["堆内存","打开的文件描述符","栈和程序计数器"],"ans":2,"explain":"线程共享进程的堆、代码段、文件描述符；每个线程有自己的栈、寄存器和程序计数器。"},
      {"code":"1 万个任务，每个都是 sleep(100)。用虚拟线程执行，总耗时最接近？","opts":["约 100ms","约 1 秒","约 1000 秒"],"ans":0,"explain":"虚拟线程睡眠时会卸载，不占载体线程，1 万个可以同时等待，总耗时约等于一个任务的耗时。"},
      {"code":"下面哪种做法用错了虚拟线程？","opts":["用 newVirtualThreadPerTaskExecutor 处理 HTTP 请求","建一个固定 100 个虚拟线程的线程池反复复用","用 Semaphore 限制同时调用下游的数量"],"ans":1,"explain":"虚拟线程创建成本极低，设计上就是一个任务一个线程，池化没有意义。要限流用信号量。"},
      {"code":"为什么进程切换比线程切换更慢？","opts":["进程的代码更多","进程切换要切换地址空间（页表），导致 TLB 失效，缓存命中率下降","进程优先级更低"],"ans":1,"explain":"同进程的线程共享地址空间，不用换页表；进程切换后 TLB 里的地址翻译缓存全部作废，要重新加载。"},
    ],
    recall: [
      ["进程和线程的区别？","进程是资源分配单位，地址空间独立，切换要换页表，开销大；线程是调度单位，共享进程的堆和文件，只有自己的栈和寄存器，切换便宜但要处理并发安全。"],
      ["虚拟线程为什么能开很多？","M:N 模型，栈在堆上按需增长；阻塞时卸载到堆上让出载体线程，所以大量 IO 等待不占内核线程。"],
      ["虚拟线程的注意事项？","适合 IO 密集不适合 CPU 密集；不要池化，限流用 Semaphore；JDK 21 中 synchronized 内阻塞会 pinning，用 ReentrantLock。"],
    ],
    task: "写 <code>Pinning.java</code>：① 用 <code>Executors.newFixedThreadPool(10)</code> 和 <code>newVirtualThreadPerTaskExecutor()</code> 分别执行 1000 个 <code>sleep(50)</code> 任务，各自打印\"是否在 1 秒内完成\"（只打印 true / false）② 写一句注释说明：如果把 sleep 放进 <code>synchronized</code> 块，JDK 21 上虚拟线程会发生什么。",
    ai: "我在学进程、线程、协程和 Java 虚拟线程。请你用对比的方式出 3 道追问题考我，例如\"虚拟线程和 Go 协程有什么不同\"\"Node.js 为什么单线程也能扛高并发\"\"什么场景虚拟线程没有帮助\"。一次一题，我答完你点评并给提示，不要直接给答案。",
  },

  240: {
    goal: "能手算\"虚拟地址 → 页号 + 偏移 → 物理地址\"，说清缺页中断和 LRU 置换，并解释 -Xmx、RSS、swap 对 Java 服务的影响",
    why: "虚拟内存是操作系统必考题；线上 Java 容器被 OOMKilled、GC 突然变慢，根因经常在虚拟内存和 swap 上",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>cgroup</td><td>Linux 限制进程能用多少 CPU / 内存的机制，容器靠它限额</td></tr><tr><td>元空间</td><td>JVM 存类信息的内存区，在堆外</td></tr><tr><td>直接内存</td><td>Java 在堆外直接申请的内存，Netty、NIO 常用</td></tr><tr><td>JIT</td><td>运行时把热点字节码编译成机器码，类似 V8 优化热点函数</td></tr><tr><td>Belady 异常</td><td>FIFO 置换时给更多页框，缺页次数反而变多的反常现象</td></tr></table>
<p><b>结论</b>：每个进程都以为自己独占一大片连续内存（虚拟地址），其实是操作系统用<b>页表</b>把它一页一页映射到物理内存里零散的页框上，不常用的页还可以暂时放到磁盘。</p>
<p><b>为什么要虚拟内存</b>：① <b>隔离</b>：进程 A 访问不到进程 B 的内存 ② <b>连续</b>：每个进程看到从 0 开始的完整地址空间，编译链接简单 ③ <b>超量</b>：虚拟内存可以比物理内存大，只把用到的页放进内存 ④ <b>共享</b>：动态库、mmap 文件可以多个进程映射同一份物理页。</p>
<p><b>地址翻译</b>（页大小 4KB = 2^12）：</p>
<ul>
<li>虚拟地址拆两段：<b>页号 = 地址 ÷ 4096</b>（高位），<b>页内偏移 = 地址 % 4096</b>（低 12 位）。</li>
<li>查页表：页号 → 物理页框号。物理地址 = 页框号 × 4096 + 偏移。偏移不变。</li>
<li>十六进制怎么拆：1 位十六进制 = 4 个二进制位，4096 = 2^12 正好是最后 3 位十六进制。所以把地址最后 3 位切下来就是偏移，前面剩下的就是页号，不用做除法。</li>
<li>例：虚拟 0x01ABC → 页 1、偏移 0xABC；页 1 映射到页框 2 → 物理 0x02ABC。</li>
<li>这件事由 CPU 里的 <b>MMU</b> 硬件完成；最近用过的翻译结果缓存在 <b>TLB</b> 里。64 位系统用 4 级页表，每次 TLB 没命中要查 4 次内存，所以 TLB 命中率很重要。</li>
</ul>
<p><b>缺页中断</b>：页表里没有这个页，CPU 触发缺页中断，操作系统找一个空闲页框，从磁盘（swap 或文件）把页读进来，更新页表，再重新执行那条指令。内存满了就按置换算法踢掉一页：</p>
<table>
<tr><th>算法</th><th>踢谁</th><th>特点</th></tr>
<tr><td>FIFO</td><td>最早进来的</td><td>简单，可能踢掉常用页；有 Belady 异常（页框多了缺页反而多）</td></tr>
<tr><td>LRU</td><td>最久没被访问的</td><td>效果好，精确实现成本高（和 LeetCode 146 LRU 缓存是同一道题）</td></tr>
<tr><td>Clock</td><td>近似 LRU，用访问位转圈找</td><td>Linux 实际用的是它的变种（活跃 / 不活跃链表）</td></tr>
</table>
<p><b>和 Java 的关系</b>（面试加分点）：</p>
<ul>
<li><code>-Xmx4g</code> 只是<b>预留虚拟地址</b>，真正用到才分配物理页。看真实占用要看 <b>RSS</b>（常驻物理内存），容器被 OOMKilled 是 RSS 超过了 cgroup 限制。</li>
<li>RSS = 堆 + 元空间 + 线程栈 + 直接内存（DirectByteBuffer、Netty）+ JIT 代码缓存 + GC 自身结构，所以容器内存要给堆留出 25% 以上余量。</li>
<li><b>swap 对 GC 是灾难</b>：GC 要扫描整个堆，被换到磁盘的页要一页页读回来，几十毫秒的 GC 会变成几秒。服务器通常关闭 swap 或把 <code>vm.swappiness</code> 调低。</li>
<li>堆很大时可以开大页（<code>-XX:+UseLargePages</code>，2MB 一页），减少页表项和 TLB 未命中。</li>
</ul>
<p><b>示例代码</b>：8 次地址访问，3 个页框，缺页 6 次；访问页 3 时页框满了，踢掉最久没用的页 1。经典引用串 7,0,1,2,0,3,0,4,2,3,0,3,2 在 3 个页框下，FIFO 缺页 10 次，LRU 缺页 9 次。</p>
<p><b>和前端的对比</b>：Chrome 任务管理器里的"内存占用"接近 RSS，而 DevTools 里的 JS 堆大小只是其中一部分；DOM、图片解码、GPU 内存都不在 JS 堆里。和 Java 进程"堆不大但 RSS 很高"是一个道理。</p>
<p><b>面试这样答：</b>"虚拟内存让每个进程拥有独立、连续的地址空间，由 MMU 通过页表把虚拟页映射到物理页框，TLB 缓存最近的翻译结果。地址分成页号和页内偏移，查页表得到页框号后拼上偏移就是物理地址。访问的页不在内存时触发缺页中断，操作系统从磁盘调入，内存不够就按 LRU 或 Clock 算法置换。落到 Java 上，-Xmx 只是虚拟地址预留，容器 OOMKilled 看的是 RSS，它还包含元空间、线程栈和直接内存；服务器要关 swap 或调低 swappiness，否则 GC 扫到被换出的页会变得很慢。"</p>`,
    code: { file: "VirtualMemory.java", verified: true, src: "import java.util.*;\n\n// 虚拟内存：虚拟地址 = 页号 + 页内偏移；查页表得到物理页框；页不在内存就缺页，按 LRU 换出\npublic class VirtualMemory {\n    static final int PAGE_SIZE = 4096;                 // 4KB 一页，偏移占低 12 位\n    static final int FRAMES = 3;                       // 物理内存只有 3 个页框\n    // 页表：虚拟页号 → 物理页框号；accessOrder=true 让它同时记录最近使用顺序\n    static final LinkedHashMap<Integer, Integer> pageTable = new LinkedHashMap<>(16, 0.75f, true);\n    static int faults = 0;\n    static final Deque<Integer> freeFrames = new ArrayDeque<>(List.of(5, 2, 7));\n\n    static long translate(long vaddr) {\n        int vpn = (int) (vaddr / PAGE_SIZE);           // 等价于 vaddr >> 12\n        long offset = vaddr % PAGE_SIZE;               // 等价于 vaddr & 0xFFF\n        Integer pfn = pageTable.get(vpn);\n        String note = \"命中\";\n        if (pfn == null) {                             // 缺页中断：操作系统从磁盘把页调进来\n            faults++;\n            if (freeFrames.isEmpty()) {\n                int victim = pageTable.keySet().iterator().next();   // 最久没用的页\n                freeFrames.add(pageTable.remove(victim));\n                note = \"缺页，换出页 \" + victim;\n            } else note = \"缺页，用空闲页框\";\n            pfn = freeFrames.poll();\n            pageTable.put(vpn, pfn);\n        }\n        long paddr = (long) pfn * PAGE_SIZE + offset;\n        System.out.printf(\"虚拟 0x%05X → 页 %d 偏移 0x%03X → 页框 %d → 物理 0x%05X（%s）%n\", vaddr, vpn, offset, pfn, paddr, note);\n        return paddr;\n    }\n\n    public static void main(String[] args) {\n        long[] addrs = {0x00010, 0x01ABC, 0x00FFF, 0x02004, 0x03000, 0x00123, 0x04008, 0x01000};\n        for (long a : addrs) translate(a);\n        System.out.println(\"访问 \" + addrs.length + \" 次，缺页 \" + faults + \" 次\");\n\n        // 经典页面置换题：引用串 + 3 个页框，比较 FIFO 和 LRU 的缺页次数\n        int[] refs = {7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2};\n        System.out.println(\"FIFO 缺页：\" + simulate(refs, false) + \" 次\");\n        System.out.println(\"LRU  缺页：\" + simulate(refs, true) + \" 次\");\n    }\n\n    static int simulate(int[] refs, boolean lru) {\n        LinkedHashMap<Integer, Boolean> frames = new LinkedHashMap<>(16, 0.75f, lru);\n        int miss = 0;\n        for (int p : refs) {\n            if (frames.get(p) != null) continue;       // get 在 LRU 模式下会刷新顺序\n            miss++;\n            if (frames.size() == FRAMES) frames.remove(frames.keySet().iterator().next());\n            frames.put(p, true);\n        }\n        return miss;\n    }\n}", run: "java VirtualMemory.java", output: "虚拟 0x00010 → 页 0 偏移 0x010 → 页框 5 → 物理 0x05010（缺页，用空闲页框）\n虚拟 0x01ABC → 页 1 偏移 0xABC → 页框 2 → 物理 0x02ABC（缺页，用空闲页框）\n虚拟 0x00FFF → 页 0 偏移 0xFFF → 页框 5 → 物理 0x05FFF（命中）\n虚拟 0x02004 → 页 2 偏移 0x004 → 页框 7 → 物理 0x07004（缺页，用空闲页框）\n虚拟 0x03000 → 页 3 偏移 0x000 → 页框 2 → 物理 0x02000（缺页，换出页 1）\n虚拟 0x00123 → 页 0 偏移 0x123 → 页框 5 → 物理 0x05123（命中）\n虚拟 0x04008 → 页 4 偏移 0x008 → 页框 7 → 物理 0x07008（缺页，换出页 2）\n虚拟 0x01000 → 页 1 偏移 0x000 → 页框 2 → 物理 0x02000（缺页，换出页 3）\n访问 8 次，缺页 6 次\nFIFO 缺页：10 次\nLRU  缺页：9 次" },
    quiz: [
      {"code":"页大小 4KB。虚拟地址 0x03A10 的页号和页内偏移是？","opts":["页 3，偏移 0xA10","页 0x3A，偏移 0x10","页 58，偏移 0x10"],"ans":0,"explain":"4KB = 0x1000，低 12 位（3 个十六进制位）是偏移 0xA10，剩下的 0x3 是页号。"},
      {"code":"3 个页框，用 LRU，依次访问页 1 2 3 1 4。访问页 4 时踢掉哪一页？","opts":["页 1","页 2","页 3"],"ans":1,"explain":"访问 4 前的使用顺序（旧 → 新）是 2、3、1。页 1 刚被访问过，最久没用的是页 2。"},
      {"code":"容器限制 4GB，JVM 设置 -Xmx4g，最可能出现什么？","opts":["完全安全","堆之外还有元空间、线程栈、直接内存，RSS 超过 4GB 被 OOMKilled","JVM 启动失败"],"ans":1,"explain":"-Xmx 只限制堆。容器里一般让堆占容器内存的 60%～75%，或用 -XX:MaxRAMPercentage。"},
      {"code":"为什么 Java 服务器一般要关闭 swap 或调低 swappiness？","opts":["swap 会占用 CPU","GC 要扫描整个堆，被换出的页要从磁盘读回，GC 停顿会从毫秒级变成秒级","swap 会导致内存泄漏"],"ans":1,"explain":"磁盘比内存慢几个数量级，GC 遍历堆时会触发大量缺页，停顿时间暴涨。"},
    ],
    recall: [
      ["虚拟地址怎么转成物理地址？","拆成页号和页内偏移，MMU 用页号查页表（先查 TLB）得到物理页框号，页框号 × 页大小 + 偏移 = 物理地址。"],
      ["什么是缺页中断？","访问的页不在物理内存，CPU 触发中断，操作系统从磁盘调入并更新页表，内存满时按 LRU / Clock 置换，然后重新执行指令。"],
      ["-Xmx 和 RSS 的区别？","-Xmx 是堆的虚拟地址上限；RSS 是进程实际占用的物理内存，还包含元空间、线程栈、直接内存等，容器 OOMKilled 看的是 RSS。"],
    ],
    task: "修改示例代码：① 把页框数改成 4，预测并验证 FIFO 和 LRU 的缺页次数 ② 试一试引用串 1,2,3,4,1,2,5,1,2,3,4,5 在 FIFO 下分别用 3 个和 4 个页框的缺页次数，验证 Belady 异常（页框多了缺页反而多）③ 用一句话写下这个异常为什么不会出现在 LRU 上。",
    ai: "我在学虚拟内存和页面置换。请你给我 3 道手算题：一道地址翻译（给页表和虚拟地址）、一道 LRU / FIFO 缺页计数、一道\"Java 容器 RSS 超限\"的排查场景。一次一题，我算完你再核对并指出错误步骤，不要先给答案。",
  },

  241: {
    goal: "能讲清 5 种 IO 模型和 select / poll / epoll 的区别，并用 Java NIO 的 Selector 写出单线程管理多连接的回显服务",
    why: "IO 多路复用是 Netty、Redis、Nginx、Node.js 高性能的共同基础，\"epoll 为什么快\"是后端面试必问题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>fd</td><td>文件描述符：进程打开的文件 / 连接的编号，像一个句柄 id</td></tr><tr><td>系统调用</td><td>程序请操作系统帮忙做事的入口，如 read、epoll_wait</td></tr><tr><td>内核态 / 用户态</td><td>见第 212、239 天</td></tr><tr><td>红黑树</td><td>一种自平衡二叉查找树，增删查都是 O(log n)</td></tr><tr><td>EAGAIN</td><td>非阻塞读时"现在没数据，稍后再试"的错误码</td></tr><tr><td>position / limit</td><td>Buffer 的两个指针：下一次读写的位置 / 这次能读写到哪</td></tr></table>
<p><b>结论</b>：一次网络读要经过两个阶段：<b>① 等数据到达内核</b>、<b>② 把数据从内核拷到用户空间</b>。各种 IO 模型的区别就在于这两个阶段线程是不是被卡住。</p>
<table>
<tr><th>模型</th><th>阶段 ① 等数据</th><th>阶段 ② 拷数据</th><th>Java 对应</th></tr>
<tr><td>阻塞 IO（BIO）</td><td>线程阻塞</td><td>阻塞</td><td>ServerSocket，一个连接一个线程</td></tr>
<tr><td>非阻塞 IO</td><td>立即返回，要自己反复轮询</td><td>阻塞</td><td>configureBlocking(false)</td></tr>
<tr><td><b>IO 多路复用</b></td><td>一个线程同时等很多连接，有就绪的才返回</td><td>阻塞</td><td><b>NIO Selector</b>（Linux 上是 epoll）</td></tr>
<tr><td>信号驱动</td><td>内核发信号通知</td><td>阻塞</td><td>很少用</td></tr>
<tr><td>异步 IO（AIO）</td><td>不阻塞</td><td>内核拷好再通知</td><td>AsynchronousSocketChannel；Linux 上新方案是 io_uring</td></tr>
</table>
<p><b>非阻塞 IO 和多路复用的关系</b>：Java NIO 里两者配合使用，通道先设成非阻塞（<code>configureBlocking(false)</code>），再注册到 Selector 做多路复用。按模型分类它属于 <b>IO 多路复用</b>，阶段 ② 还要自己调 read 拷数据，所以仍是<b>同步 IO</b>。</p>
<p>前四种都是<b>同步 IO</b>（第 ② 步要自己读），只有 AIO 是真正的异步。</p>
<p><b>select、poll、epoll 对比</b>：</p>
<table>
<tr><th></th><th>select</th><th>poll</th><th>epoll</th></tr>
<tr><td>连接数上限</td><td>1024（FD_SETSIZE）</td><td>无上限</td><td>无上限</td></tr>
<tr><td>每次调用</td><td>把全部 fd 集合从用户态拷到内核</td><td>同 select</td><td><code>epoll_ctl</code> 注册一次，内核用红黑树保存</td></tr>
<tr><td>找就绪连接</td><td>内核和用户都要遍历全部 fd，O(n)</td><td>O(n)</td><td>数据到达时回调把 fd 放进<b>就绪链表</b>，<code>epoll_wait</code> 只返回就绪的</td></tr>
<tr><td>触发方式</td><td>水平触发</td><td>水平触发</td><td>水平触发 LT（默认）+ 边缘触发 ET</td></tr>
</table>
<p>10 万个连接里只有 100 个活跃时，select / poll 每次都要扫 10 万个，epoll 只处理 100 个。<b>LT</b>：只要缓冲区还有数据就一直通知；<b>ET</b>：只在状态变化时通知一次，必须一次读到 EAGAIN，否则剩下的数据不会再提醒（Nginx 用 ET，Java NIO 用 LT）。</p>
<p><b>Java NIO 三件套</b>：<b>Channel</b>（双向通道）、<b>Buffer</b>（读写都经过它，写完要 <code>flip()</code> 切到读模式，读完 <code>clear()</code>。它有两个指针：position 是下一次读写的位置，limit 是这次能读写到哪。allocate(16) 后写入 3 字节，position=3、limit=16；flip() 把 limit 设成 3、position 归 0，变成"从头读 3 个"。忘了 flip 就会从 3 读到 16，写出 13 个空字节）、<b>Selector</b>（多路复用器）。两个常见坑：<code>selectedKeys()</code> 处理完要 <code>remove()</code>，否则下次还会出现；<code>read</code> 返回 -1 表示对端关闭，要 <code>cancel</code> 并关闭通道。</p>
<p><b>示例代码</b>：1 个服务端线程 + 1 个 Selector，同时服务 3 个阻塞式客户端，3 个都收到原样回显，共回显 16 字节（hello、nio、epoll 加 3 个换行）。</p>
<p><b>虚拟线程会不会让 NIO 过时</b>：对业务代码来说，虚拟线程 + 阻塞写法已经能撑住大量连接，因为 JDK 底层把阻塞 Socket 换成了"非阻塞 + 事件通知"。但做网关、RPC 框架、IM 长连接这类基础设施时，Netty 的事件驱动模型依然是主流。</p>
<p><b>和前端的对比</b>：你天天在用 IO 多路复用。Node.js 的事件循环底层是 libuv，Linux 上就是 epoll：一个 JS 线程注册很多 Socket，数据就绪后回调被放进队列执行。<code>fs</code> 文件操作走的是 libuv 线程池，因为普通文件不支持 epoll。</p>
<p><b>面试这样答：</b>"一次读分为等待数据和拷贝数据两个阶段。BIO 两个阶段都阻塞，一个连接一个线程；IO 多路复用让一个线程同时等待多个连接，Java NIO 的 Selector 在 Linux 上就是 epoll。epoll 比 select / poll 快在三点：fd 通过 epoll_ctl 只注册一次，存在内核红黑树里，不用每次全量拷贝；数据到达时通过回调放进就绪链表，epoll_wait 只返回就绪的连接，不用遍历；没有 1024 的连接上限。它支持水平触发和边缘触发，边缘触发要一次读完。Redis、Nginx、Netty、Node.js 都基于这个模型。"</p>`,
    code: { file: "NioEcho.java", verified: true, src: "import java.io.*;\nimport java.net.*;\nimport java.nio.ByteBuffer;\nimport java.nio.channels.*;\nimport java.nio.charset.StandardCharsets;\nimport java.util.*;\n\n// NIO 回显：1 个线程 + 1 个 Selector 同时管理多个连接（Linux 上底层就是 epoll）\npublic class NioEcho {\n    public static void main(String[] args) throws Exception {\n        Selector selector = Selector.open();\n        ServerSocketChannel server = ServerSocketChannel.open();\n        server.bind(new InetSocketAddress(\"127.0.0.1\", 0));      // 端口 0 = 系统分配空闲端口\n        server.configureBlocking(false);                          // 非阻塞，才能注册到 Selector\n        server.register(selector, SelectionKey.OP_ACCEPT);\n        int port = ((InetSocketAddress) server.getLocalAddress()).getPort();\n\n        // 3 个 BIO 客户端：阻塞式 Socket，发一行、读一行\n        String[] msgs = {\"hello\", \"nio\", \"epoll\"};\n        String[] replies = new String[msgs.length];\n        List<Thread> clients = new ArrayList<>();\n        for (int i = 0; i < msgs.length; i++) {\n            int idx = i;\n            clients.add(Thread.ofPlatform().start(() -> {\n                try (Socket s = new Socket(\"127.0.0.1\", port)) {\n                    s.getOutputStream().write((msgs[idx] + \"\\n\").getBytes(StandardCharsets.UTF_8));\n                    replies[idx] = new BufferedReader(new InputStreamReader(s.getInputStream())).readLine();\n                } catch (IOException e) { replies[idx] = \"ERR \" + e.getMessage(); }\n            }));\n        }\n\n        // 事件循环：只有\"有事发生\"的连接才会被 select 出来\n        int accepted = 0, closed = 0, echoedBytes = 0;\n        ByteBuffer buf = ByteBuffer.allocate(1024);\n        while (closed < msgs.length) {\n            selector.select();\n            Iterator<SelectionKey> it = selector.selectedKeys().iterator();\n            while (it.hasNext()) {\n                SelectionKey key = it.next();\n                it.remove();                                      // 必须手动移除，否则下次还在\n                if (key.isAcceptable()) {\n                    SocketChannel ch = server.accept();\n                    ch.configureBlocking(false);\n                    ch.register(selector, SelectionKey.OP_READ);\n                    accepted++;\n                } else if (key.isReadable()) {\n                    SocketChannel ch = (SocketChannel) key.channel();\n                    buf.clear();\n                    int n = ch.read(buf);\n                    if (n == -1) { key.cancel(); ch.close(); closed++; continue; }  // 客户端关闭\n                    buf.flip();                                   // 写模式切到读模式\n                    while (buf.hasRemaining()) ch.write(buf);     // 原样写回\n                    echoedBytes += n;\n                }\n            }\n        }\n        for (Thread t : clients) t.join();\n        server.close(); selector.close();\n        for (int i = 0; i < msgs.length; i++) System.out.println(\"客户端 \" + i + \" 收到回显：\" + replies[i]);\n        System.out.println(\"服务端线程数：1，接受连接 \" + accepted + \" 个，回显字节 \" + echoedBytes);\n    }\n}", run: "java NioEcho.java", output: "客户端 0 收到回显：hello\n客户端 1 收到回显：nio\n客户端 2 收到回显：epoll\n服务端线程数：1，接受连接 3 个，回显字节 16" },
    quiz: [
      {"code":"ByteBuffer buf = ByteBuffer.allocate(16);\nbuf.put(\"abc\".getBytes());\n// 忘了 buf.flip()\nchannel.write(buf);\n会写出什么？","opts":["abc","写出 position 到 limit 之间的 13 个空字节","抛异常"],"ans":1,"explain":"写完 position = 3、limit = 16。不 flip 直接读，读的是 3～16 这段未写入的空间。flip 会把 limit 设为 3、position 设为 0。"},
      {"code":"10 万个长连接，只有 50 个活跃。为什么 epoll 比 select 快得多？","opts":["epoll 用了多线程","epoll 只返回就绪的 50 个，select 每次要把 10 万个 fd 拷进内核并遍历","epoll 不需要系统调用"],"ans":1,"explain":"select 是 O(全部连接)，epoll_wait 是 O(就绪连接)。另外 select 有 1024 的上限。"},
      {"code":"处理完 selector.selectedKeys() 里的 key 却没有 it.remove()，会怎样？","opts":["没有影响","下一次 select 后这个 key 还在集合里，会被重复处理","Selector 自动关闭"],"ans":1,"explain":"Selector 只往 selectedKeys 里加，不会自动删除，处理完要手动 remove。"},
      {"code":"Java NIO 属于哪种 IO 模型？","opts":["异步 IO","IO 多路复用（属于同步 IO）","信号驱动 IO"],"ans":1,"explain":"Selector 告诉你哪个通道可读，数据还要你自己调用 read 去拷贝，所以是同步 IO。"},
    ],
    recall: [
      ["epoll 为什么比 select 快？","fd 用 epoll_ctl 注册一次存在内核红黑树里，不用每次全量拷贝；就绪的 fd 放进就绪链表，epoll_wait 只返回就绪的；没有 1024 上限。"],
      ["5 种 IO 模型？","阻塞 IO、非阻塞 IO、IO 多路复用、信号驱动 IO、异步 IO；前四种第二阶段都要自己拷数据，属于同步 IO。"],
      ["LT 和 ET 的区别？","水平触发只要缓冲区有数据就持续通知；边缘触发只在状态变化时通知一次，必须循环读到 EAGAIN。"],
    ],
    task: "改造示例代码：① 让服务端把收到的内容转成大写再回显 ② 增加第 4 个客户端，一次发送两行 <code>\"a\\nb\\n\"</code>，观察客户端只读一行时收到什么，用一句话解释这就是\"粘包\"③ 在注释里写出：如果改用 BIO，服务端要几个线程才能同时服务这 4 个客户端。",
    ai: "我在学 IO 模型和 epoll。请你扮演面试官，从\"BIO 和 NIO 的区别\"开始，逐步追问到 select / poll / epoll、LT 和 ET、Redis 为什么单线程也快、Node.js 事件循环和 epoll 的关系。每次只问一个问题，指出我回答中的错误或模糊之处，不要直接给答案。",
  },

  242: {
    goal: "能说出 Netty 的核心组件（EventLoopGroup、Channel、Pipeline、Handler、ByteBuf），写出 ServerBootstrap 模板，并解决 TCP 粘包拆包",
    why: "Dubbo、gRPC-Java、RocketMQ、Elasticsearch、Spring WebFlux 都跑在 Netty 上；\"粘包拆包怎么解决\"\"Netty 线程模型\"是中间件方向的高频题",
    theory: "\n<table class=\"terms\"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>引用计数</td><td>每多一个使用者计数 +1，用完 -1，到 0 就释放，ByteBuf 靠它回收</td></tr><tr><td>堆外内存</td><td>不在 JVM 堆里的内存，GC 不管，要手动释放</td></tr><tr><td>epoll 空轮询 bug</td><td>JDK 老版本 Selector 没事件也一直被唤醒，CPU 飙到 100%</td></tr><tr><td>Dubbo</td><td>阿里开源的 RPC 框架，网络层用 Netty</td></tr><tr><td>RocketMQ</td><td>阿里开源的消息队列；见第 211 天</td></tr><tr><td>jdbcTemplate</td><td>Spring 里同步查数据库的工具类，调用时线程会阻塞等结果</td></tr></table>\n<p><b>结论</b>：Netty 是对 Java NIO 的封装，帮你处理了原生 NIO 最难的部分：<b>线程模型、粘包拆包、内存管理、断线重连</b>。你只需要往 Pipeline 里按顺序放 Handler，写业务逻辑。</p>\n<p><b>为什么不直接用原生 NIO</b>：API 繁琐（flip、selectedKeys 要手动 remove）；Linux 上有 epoll 空轮询 bug（select 立即返回导致 CPU 100%，Netty 检测到后会重建 Selector）；半包、粘包、心跳、重连都要自己写。</p>\n<table>\n<tr><th>组件</th><th>是什么</th><th>前端类比</th></tr>\n<tr><td>EventLoopGroup</td><td>一组 EventLoop。boss 组负责接连接，worker 组负责读写</td><td>-</td></tr>\n<tr><td><b>EventLoop</b></td><td>一个线程 + 一个 Selector + 一个任务队列，死循环处理 IO 事件和普通任务</td><td>Node 的事件循环</td></tr>\n<tr><td>Channel</td><td>一个连接。<b>一个 Channel 一辈子只绑定一个 EventLoop</b></td><td>一个 WebSocket 连接</td></tr>\n<tr><td><b>ChannelPipeline</b></td><td>Handler 组成的双向链表，入站事件从头到尾，出站从尾到头</td><td>Koa / Express 中间件</td></tr>\n<tr><td>ChannelHandler</td><td>Inbound 处理读，Outbound 处理写；编解码器也是 Handler</td><td>单个中间件</td></tr>\n<tr><td>ByteBuf</td><td>读写两个指针不用 flip，支持池化和堆外内存，用引用计数释放</td><td>ArrayBuffer</td></tr>\n<tr><td>ChannelFuture</td><td>所有 IO 操作都是异步的，返回 Future 加监听器</td><td>Promise</td></tr>\n</table>\n<p><b>线程模型的关键</b>：一个 Channel 的所有事件都在同一个 EventLoop 线程里串行执行，所以 Handler 里<b>不用加锁</b>。代价是<b>绝对不能在 Handler 里做阻塞操作</b>（查数据库、调 HTTP），否则这个 EventLoop 上的几千个连接都会卡住。耗时业务要丢到单独的业务线程池。</p>\n<p><b>粘包拆包</b>：TCP 是<b>字节流</b>，没有\"消息\"的边界。发送方连发两条，接收方可能一次收到（粘包），也可能一条被拆成两次收到（半包）。解决方法是在应用层约定边界：</p>\n<ul>\n<li><b>固定长度</b>：FixedLengthFrameDecoder，浪费空间，少用。</li>\n<li><b>分隔符</b>：LineBasedFrameDecoder（换行）、DelimiterBasedFrameDecoder，适合文本协议。</li>\n<li><b>长度字段</b>：LengthFieldBasedFrameDecoder，消息头写明消息体长度，<b>二进制协议最常用</b>（Dubbo、RocketMQ 都是这种）。</li>\n</ul>\n<pre>EventLoopGroup boss = new NioEventLoopGroup(1);\nEventLoopGroup worker = new NioEventLoopGroup();   // 默认 CPU 核数 × 2\ntry {\n    new ServerBootstrap()\n        .group(boss, worker)\n        .channel(NioServerSocketChannel.class)\n        .childHandler(new ChannelInitializer&lt;SocketChannel&gt;() {\n            protected void initChannel(SocketChannel ch) {\n                ch.pipeline()\n                  .addLast(new LineBasedFrameDecoder(1024))          // 按换行切帧，解决粘包拆包\n                  .addLast(new StringDecoder(CharsetUtil.UTF_8))\n                  .addLast(new StringEncoder(CharsetUtil.UTF_8))\n                  .addLast(new SimpleChannelInboundHandler&lt;String&gt;() {  // 自动释放 ByteBuf\n                      protected void channelRead0(ChannelHandlerContext ctx, String msg) {\n                          ctx.writeAndFlush(\"ECHO:\" + msg.toUpperCase() + \"\\n\");\n                      }\n                  });\n            }\n        })\n        .bind(8080).sync().channel().closeFuture().sync();\n} finally {\n    boss.shutdownGracefully();\n    worker.shutdownGracefully();\n}</pre>\n<p><b>示例代码</b>用纯 JDK 模拟了 Netty 的结构：boss 把 3 个连接轮询分给 2 个 worker；每个连接的数据都投递到自己绑定的 worker 上执行；\"hel\"、\"lo\\nwor\"、\"ld\\n\" 三个包被解码器拼成 HELLO、WORLD 两条消息，\"a\\nb\\n\" 一个包被拆成两条。</p>\n<p><b>ByteBuf 泄漏</b>：池化的 ByteBuf 用完必须 <code>release()</code>。继承 SimpleChannelInboundHandler 会自动释放；自己继承 ChannelInboundHandlerAdapter 时要手动 <code>ReferenceCountUtil.release(msg)</code>。开发期用 <code>-Dio.netty.leakDetection.level=paranoid</code> 检测。</p>\n<p><b>面试这样答：</b>\"Netty 是基于 NIO 的事件驱动网络框架。boss EventLoopGroup 负责 accept，把新连接注册到 worker 组的某个 EventLoop 上，每个 EventLoop 是一个线程加一个 Selector，一个 Channel 终身绑定一个 EventLoop，所以 Handler 内部无锁串行，但不能做阻塞操作，耗时业务要交给业务线程池。数据处理通过 ChannelPipeline 里的 Handler 链完成，入站从头到尾，出站从尾到头。TCP 是字节流会粘包拆包，Netty 提供了定长、分隔符和长度字段三类解码器，二进制协议一般用 LengthFieldBasedFrameDecoder。另外 ByteBuf 有池化和引用计数，用完要释放。\"</p>",
    code: { file: "MiniNetty.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\nimport java.util.function.*;\n\n// 纯 JDK 模拟 Netty 的三个核心概念：EventLoop（单线程事件循环）、Channel 绑定、Pipeline（处理器链）\npublic class MiniNetty {\n    // 一个 EventLoop = 一个线程 + 一个任务队列；同一个 Channel 的事件永远在同一个 EventLoop 上执行\n    static class EventLoop {\n        final String name; final ExecutorService thread = Executors.newSingleThreadExecutor();\n        EventLoop(String name) { this.name = name; }\n    }\n\n    // 处理器链：解码 → 业务 → 编码，像前端的中间件（Koa / Express）\n    static class Channel {\n        final int id; final EventLoop loop;\n        final StringBuilder cumulation = new StringBuilder();     // 累积缓冲区，处理拆包\n        final List<String> out = new ArrayList<>();\n        final List<Function<String, String>> handlers = List.of(\n                s -> s.trim(),                                    // 解码后的清洗\n                s -> \"ECHO:\" + s.toUpperCase(),                   // 业务处理器\n                s -> s + \"\\n\");                                   // 编码器：补上分隔符\n        Channel(int id, EventLoop loop) { this.id = id; this.loop = loop; }\n\n        // 收到一段字节：先拼进缓冲区，按换行切出完整的帧（LineBasedFrameDecoder 做的事）\n        void onRead(String bytes) {\n            cumulation.append(bytes);\n            int idx;\n            while ((idx = cumulation.indexOf(\"\\n\")) >= 0) {\n                String frame = cumulation.substring(0, idx);\n                cumulation.delete(0, idx + 1);\n                String msg = frame;\n                for (var h : handlers) msg = h.apply(msg);\n                out.add(msg.replace(\"\\n\", \"\\\\n\") + \" @\" + loop.name);\n            }\n        }\n    }\n\n    public static void main(String[] args) throws Exception {\n        EventLoop boss = new EventLoop(\"boss\");                   // 只负责接连接\n        EventLoop[] workers = {new EventLoop(\"worker-0\"), new EventLoop(\"worker-1\")};\n        List<Channel> channels = new ArrayList<>();\n        // boss 接受 3 个连接，轮询分给 worker（Netty 默认的 next() 策略）\n        boss.thread.submit(() -> {\n            for (int i = 0; i < 3; i++) channels.add(new Channel(i, workers[i % workers.length]));\n        }).get();\n\n        // 网络上真实到达的数据：有半包（hel / lo），也有粘包（a\\nb\\n 一次到）\n        String[][] packets = {{\"hel\", \"lo\\nwor\", \"ld\\n\"}, {\"a\\nb\\n\"}, {\"ne\", \"tty\\n\"}};\n        List<Future<?>> fs = new ArrayList<>();\n        for (Channel ch : channels)\n            for (String p : packets[ch.id]) fs.add(ch.loop.thread.submit(() -> ch.onRead(p)));  // 投递到它自己的 EventLoop\n        for (Future<?> f : fs) f.get();\n\n        for (Channel ch : channels) System.out.println(\"channel-\" + ch.id + \" 收到 \" + packets[ch.id].length + \" 个包，解出 \" + ch.out);\n        boss.thread.shutdown();\n        for (EventLoop w : workers) w.thread.shutdown();\n        System.out.println(\"线程数：boss 1 + worker \" + workers.length + \"，连接 \" + channels.size() + \" 个\");\n    }\n}", run: "java MiniNetty.java", output: "channel-0 收到 3 个包，解出 [ECHO:HELLO\\n @worker-0, ECHO:WORLD\\n @worker-0]\nchannel-1 收到 1 个包，解出 [ECHO:A\\n @worker-1, ECHO:B\\n @worker-1]\nchannel-2 收到 2 个包，解出 [ECHO:NETTY\\n @worker-0]\n线程数：boss 1 + worker 2，连接 3 个" },
    quiz: [
      {"code":"客户端连续发送 \"hello\\n\" 和 \"world\\n\"，服务端一次 read 收到 \"hello\\nwor\"。这叫什么？","opts":["只有粘包","粘包 + 半包同时出现","丢包"],"ans":1,"explain":"第一条完整 + 第二条的一部分粘在一起，第二条被拆成两次到达。用 LineBasedFrameDecoder 按换行切分就能还原。"},
      {"code":"在 Netty 的 channelRead 里直接调用 jdbcTemplate.query(...)，会有什么问题？","opts":["没问题","阻塞 EventLoop 线程，绑定在它上面的所有连接都无法处理","会抛 IllegalStateException"],"ans":1,"explain":"一个 EventLoop 服务成百上千个 Channel。阻塞调用要提交到业务线程池，完成后再 ctx.writeAndFlush。"},
      {"code":"为什么 Netty 里同一个 Channel 的 Handler 通常不需要加锁？","opts":["Netty 会自动给方法加 synchronized","一个 Channel 终身绑定一个 EventLoop，它的所有事件都在同一个线程里串行执行","Handler 是不可变的"],"ans":1,"explain":"这是 Netty 线程模型的核心设计：无锁串行化。注意 Handler 实例如果被多个 Channel 共享（@Sharable），共享状态仍要保证线程安全。"},
      {"code":"Dubbo、RocketMQ 这类二进制协议，一般用哪种解码器解决粘包？","opts":["FixedLengthFrameDecoder","LineBasedFrameDecoder","LengthFieldBasedFrameDecoder"],"ans":2,"explain":"消息头里写明消息体长度，解码器读够长度再交给下一个 Handler，不依赖分隔符，二进制内容里也不会误判。"},
    ],
    recall: [
      ["Netty 的线程模型？","boss 组 accept 连接，注册到 worker 组某个 EventLoop；EventLoop = 线程 + Selector + 任务队列；一个 Channel 终身绑定一个 EventLoop，无锁串行，Handler 里不能阻塞。"],
      ["TCP 粘包拆包怎么解决？","TCP 是字节流无边界，要在应用层约定边界：定长、分隔符、长度字段（LengthFieldBasedFrameDecoder，最常用）。"],
    ],
    task: "在示例代码中新增一个\"长度字段解码器\"：消息格式为\"2 位数字长度 + 内容\"，例如 <code>05hello03abc</code>。用包 <code>\"05hel\"</code>、<code>\"lo03a\"</code>、<code>\"bc\"</code> 测试，确认解出 <code>hello</code> 和 <code>abc</code> 两条消息，打印结果。交付代码和真实输出。",
    ai: "我在学 Netty。请你出 3 道面试追问：Netty 线程模型、粘包拆包、ByteBuf 内存泄漏各一道。我先口述回答，你指出不准确的地方，再追问一层（例如\"EventLoop 里的普通任务和 IO 事件怎么分配时间\"）。一次一题，不要直接给答案。",
  },

  243: {
    goal: "能数清传统 IO、mmap、sendfile 各自的拷贝次数和上下文切换次数，用 transferTo 做零拷贝，并画出三种 Reactor 模型",
    why: "\"Kafka 为什么快\"必答零拷贝，\"Netty / Redis / Nginx 的线程模型\"必答 Reactor，两个都是中间件面试的固定题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>DMA</td><td>专门搬数据的硬件，磁盘 / 网卡和内存之间拷贝不用 CPU 动手</td></tr><tr><td>SG-DMA</td><td>能按地址列表一次搬多段内存的 DMA，省掉最后一次 CPU 拷贝</td></tr><tr><td>页缓存</td><td>操作系统缓存文件内容的内存，即 page cache；见第 212 天</td></tr><tr><td>上下文切换</td><td>用户态和内核态之间来回切换，每次都要保存和恢复现场</td></tr><tr><td>TLS 与 HTTPS</td><td>TLS 是加密协议，HTTPS = HTTP 跑在 TLS 上</td></tr><tr><td>CRC32</td><td>一种快速校验算法，算出一个数字用来检查数据有没有传坏</td></tr></table>
<p><b>结论</b>：零拷贝不是"一次都不拷"，而是<b>不让 CPU 在内核态和用户态之间来回搬数据</b>。Reactor 是"一个线程监听事件，把事件分发给处理者"的模式，Netty、Redis、Nginx 都是它的变种。</p>
<p><b>把一个文件发到网卡，不同方式的成本</b>：</p>
<table>
<tr><th>方式</th><th>数据拷贝</th><th>CPU 拷贝</th><th>上下文切换</th><th>Java 写法</th></tr>
<tr><td>read + write</td><td>4 次：磁盘→内核缓冲（DMA）→用户 byte[]（CPU）→socket 缓冲（CPU）→网卡（DMA）</td><td>2</td><td>4</td><td>InputStream / OutputStream</td></tr>
<tr><td>mmap + write</td><td>3 次：用户空间和内核共享页缓存，省掉一次 CPU 拷贝</td><td>1</td><td>4</td><td>MappedByteBuffer</td></tr>
<tr><td>sendfile</td><td>3 次：数据不经过用户空间</td><td>1</td><td>2</td><td>FileChannel.transferTo</td></tr>
<tr><td>sendfile + SG-DMA</td><td>2 次：网卡直接从页缓存收集数据</td><td><b>0</b></td><td>2</td><td>同上（Linux 2.4+ 且网卡支持）</td></tr>
</table>
<ul>
<li><b>谁在用</b>：Kafka 把日志发给消费者用 sendfile；RocketMQ 的 CommitLog 用 mmap；Nginx 配 <code>sendfile on</code>；Netty 的 FileRegion 底层是 transferTo。</li>
<li><b>限制</b>：数据不经过用户态，就<b>不能在中途修改</b>。开了 TLS 加密，sendfile 通常就失效了（除非用内核 TLS）。transferTo 单次传输有上限（Linux 约 2GB），要循环调用。</li>
<li><b>Netty 的用户态"零拷贝"</b>是另一回事：CompositeByteBuf 把多个 ByteBuf 逻辑合并、slice 切片共享底层内存，避免 Java 层的数组复制；DirectByteBuf 用堆外内存，省掉堆内到堆外的那次复制。</li>
</ul>
<p><b>三种 Reactor 模型</b>：</p>
<table>
<tr><th>模型</th><th>结构</th><th>代表</th><th>问题</th></tr>
<tr><td>单 Reactor 单线程</td><td>一个线程负责 accept、读写和业务</td><td>Redis 6 之前</td><td>业务一慢全卡；只用一个核</td></tr>
<tr><td>单 Reactor 多线程</td><td>一个线程负责所有 IO，业务交给线程池</td><td>-</td><td>连接很多时单个 Reactor 成为瓶颈</td></tr>
<tr><td><b>主从 Reactor 多线程</b></td><td>主 Reactor 只 accept，从 Reactor（多个）负责读写，业务可再交给线程池</td><td>Netty（boss + worker）、Memcached</td><td>实现复杂，但最常用</td></tr>
</table>
<p>Redis 6 加了 IO 多线程，但<b>执行命令仍是单线程</b>，只是把网络读写和协议解析并行化了。<b>Proactor</b> 和 Reactor 的区别：Reactor 通知"可以读了"，你自己去读；Proactor 通知"已经读好了"（Windows IOCP、Linux io_uring）。</p>
<pre>// Netty 发送文件的零拷贝写法
RandomAccessFile raf = new RandomAccessFile(file, "r");
ctx.writeAndFlush(new DefaultFileRegion(raf.getChannel(), 0, raf.length()));

// Netty 主从 Reactor：boss 1 个线程，worker 默认 CPU 核数 × 2
new ServerBootstrap().group(new NioEventLoopGroup(1), new NioEventLoopGroup());</pre>
<p><b>示例代码</b>：3MB 文件用传统方式拷贝，用户态缓冲区搬了 48 轮（每轮 64KB）；transferTo 一共传了 3145728 字节，Java 堆里没有数据副本；mmap 像读数组一样读文件。三份文件 CRC32 都是 C1BDFF98，内容一致。</p>
<p><b>和前端的对比</b>：Node.js 是单 Reactor（事件循环）+ libuv 线程池（处理文件 IO、DNS、加密）。<code>fs.createReadStream().pipe(res)</code> 只是流式传输，数据仍会经过用户态 Buffer，不是零拷贝。Nginx 托管前端静态资源快，有一部分就是 sendfile 的功劳。</p>
<p><b>面试这样答：</b>"传统 read 加 write 发送文件要 4 次拷贝、4 次上下文切换，其中 2 次是 CPU 在内核态和用户态之间搬数据。mmap 让用户空间和内核共享页缓存，省掉一次 CPU 拷贝；sendfile 让数据完全不经过用户态，切换降到 2 次，配合网卡的 SG-DMA 可以做到 0 次 CPU 拷贝，Java 里对应 FileChannel.transferTo，Kafka 给消费者发消息就是这样做的。Reactor 是事件分发模式，Netty 用的是主从 Reactor：boss 线程只负责 accept，worker 线程各自用 Selector 处理读写，耗时业务再交给业务线程池。Redis 6 之前是单 Reactor 单线程，6.0 之后网络 IO 多线程，命令执行仍是单线程。"</p>`,
    code: { file: "ZeroCopy.java", verified: true, src: "import java.io.*;\nimport java.nio.*;\nimport java.nio.channels.FileChannel;\nimport java.nio.file.*;\nimport java.util.zip.CRC32;\n\n// 零拷贝：传统 read/write 要把数据搬进用户态 byte[] 再写出去；\n// FileChannel.transferTo 让内核直接搬（Linux 上是 sendfile），数据不经过 Java 堆\npublic class ZeroCopy {\n    static long crc(Path p) throws IOException {\n        CRC32 c = new CRC32();\n        c.update(Files.readAllBytes(p));\n        return c.getValue();\n    }\n\n    public static void main(String[] args) throws IOException {\n        Path dir = Files.createTempDirectory(\"zc\");\n        Path src = dir.resolve(\"src.bin\"), a = dir.resolve(\"copy-io.bin\"), b = dir.resolve(\"copy-zero.bin\");\n        // 造一个 3MB 的确定内容文件\n        byte[] data = new byte[3 * 1024 * 1024];\n        for (int i = 0; i < data.length; i++) data[i] = (byte) (i * 31 + 7);\n        Files.write(src, data);\n\n        // ① 传统拷贝：磁盘 → 内核缓冲 → 用户 byte[] → 内核 socket/文件缓冲 → 目标\n        int rounds = 0;\n        try (InputStream in = Files.newInputStream(src); OutputStream out = Files.newOutputStream(a)) {\n            byte[] buf = new byte[64 * 1024];\n            int n;\n            while ((n = in.read(buf)) != -1) { out.write(buf, 0, n); rounds++; }\n        }\n        System.out.println(\"传统拷贝：用户态缓冲区搬运 \" + rounds + \" 轮（每轮 64KB）\");\n\n        // ② 零拷贝：transferTo 一次可能传不完（单次有上限），要循环到 position == size\n        long moved = 0;\n        try (FileChannel in = FileChannel.open(src, StandardOpenOption.READ);\n             FileChannel out = FileChannel.open(b, StandardOpenOption.CREATE, StandardOpenOption.WRITE)) {\n            long size = in.size();\n            while (moved < size) { moved += in.transferTo(moved, size - moved, out); }\n        }\n        System.out.println(\"零拷贝：transferTo 传输 \" + moved + \" 字节，Java 堆里没有出现数据副本\");\n\n        // ③ mmap：把文件映射进进程地址空间，按内存一样读（Kafka 索引、RocketMQ CommitLog 用它）\n        try (FileChannel ch = FileChannel.open(src, StandardOpenOption.READ)) {\n            MappedByteBuffer mm = ch.map(FileChannel.MapMode.READ_ONLY, 0, ch.size());\n            System.out.println(\"mmap 读第 1000 个字节：\" + mm.get(1000) + \"，原数组：\" + data[1000]);\n        }\n\n        long c0 = crc(src), c1 = crc(a), c2 = crc(b);\n        System.out.printf(\"CRC32 源文件=%08X 传统=%08X 零拷贝=%08X%n\", c0, c1, c2);\n        System.out.println(\"三份内容一致：\" + (c0 == c1 && c1 == c2) + \"，大小 \" + Files.size(b) + \" 字节\");\n        for (Path p : new Path[]{src, a, b}) Files.delete(p);\n        Files.delete(dir);\n    }\n}", run: "java ZeroCopy.java", output: "传统拷贝：用户态缓冲区搬运 48 轮（每轮 64KB）\n零拷贝：transferTo 传输 3145728 字节，Java 堆里没有出现数据副本\nmmap 读第 1000 个字节：31，原数组：31\nCRC32 源文件=C1BDFF98 传统=C1BDFF98 零拷贝=C1BDFF98\n三份内容一致：true，大小 3145728 字节" },
    quiz: [
      {"code":"用 sendfile（不带 SG-DMA）发送文件，数据拷贝和上下文切换各几次？","opts":["4 次拷贝，4 次切换","3 次拷贝，2 次切换","2 次拷贝，4 次切换"],"ans":1,"explain":"磁盘→页缓存（DMA）、页缓存→socket 缓冲（CPU）、socket 缓冲→网卡（DMA），一次系统调用对应 2 次切换。"},
      {"code":"为什么开启 HTTPS 后，Nginx 的 sendfile 优化通常就失效了？","opts":["HTTPS 不支持文件","数据要在用户态加密后才能发送，而 sendfile 让数据不经过用户态","HTTPS 必须用 UDP"],"ans":1,"explain":"零拷贝的前提是数据不需要修改。加密要读到用户态处理，除非用内核 TLS（kTLS）。"},
      {"code":"Netty 的 boss 和 worker 两个 EventLoopGroup 对应哪种 Reactor 模型？","opts":["单 Reactor 单线程","单 Reactor 多线程","主从 Reactor 多线程"],"ans":2,"explain":"boss 是主 Reactor 只负责 accept，worker 是多个从 Reactor 负责已建立连接的读写。"},
      {"code":"Redis 6.0 引入多线程后，执行 SET / GET 命令是多线程的吗？","opts":["是，命令并行执行","不是，多线程只负责网络读写和协议解析，命令执行仍是单线程","Redis 6 完全改成了多进程"],"ans":1,"explain":"所以 Redis 的单命令原子性没变，Lua 脚本依然原子执行。"},
    ],
    recall: [
      ["什么是零拷贝？","避免 CPU 在内核态和用户态之间复制数据。sendfile（Java transferTo）让数据不经过用户态，配合 SG-DMA 可做到 0 次 CPU 拷贝、2 次上下文切换。"],
      ["三种 Reactor 模型？","单 Reactor 单线程（Redis 6 前）、单 Reactor 多线程（业务交给线程池）、主从 Reactor 多线程（Netty boss + worker）。"],
      ["Kafka 为什么快？","顺序写磁盘、页缓存、sendfile 零拷贝发给消费者、批量发送和压缩、分区并行。"],
    ],
    task: "扩展示例代码：把 transferTo 的目标从文件换成 <code>SocketChannel</code>：在 127.0.0.1 上起一个 <code>ServerSocketChannel</code>，客户端用 transferTo 把 3MB 文件发过去，服务端接收后计算 CRC32，打印\"收到字节数\"和\"CRC 是否一致\"。只打印确定的结果，不打印耗时和端口号。",
    ai: "我在学零拷贝和 Reactor 模型。请你出 3 道面试题：① 让我画出 read + write 的 4 次拷贝过程 ② 问我 Kafka 和 RocketMQ 分别用了哪种零拷贝、为什么不同 ③ 让我比较 Netty 和 Redis 的线程模型。一次一题，我答完你点评、追问一层，不要直接给答案。",
  },

  244: {
    goal: "项目日 M35：批量 Embedding 入库从串行改为\"虚拟线程 + 信号量限流\"，对比三种方式耗时，并保证异常不丢失",
    why: "知识库导入是 AI 应用最常见的性能瓶颈；\"怎么并发调用大模型又不触发限流\"是 AI 应用岗面试官很喜欢问的工程题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>RPM / TPM</td><td>大模型接口的限额：每分钟请求数 / 每分钟 Token 数</td></tr><tr><td>CallerRunsPolicy</td><td>线程池满了时让提交任务的线程自己执行，自然拖慢提交速度</td></tr><tr><td>反压</td><td>下游处理不过来时让上游放慢，像流的 backpressure</td></tr><tr><td>JDBC batch</td><td>把多条 SQL 攒起来一次发给数据库，减少网络往返</td></tr><tr><td>CompletionException</td><td>CompletableFuture 里异步任务出错时包在外面的异常</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，对知识库导入流程做并发改造。Embedding 调用是典型的 <b>IO 密集</b>任务：大部分时间在等网络，CPU 几乎空闲，正是虚拟线程最适合的场景。</p>
<ol>
<li><b>先测基线</b>：准备 1000 个切片，串行调用，记录总耗时、单次调用的 P50 / P99（用第 236 天的方法）。查清上游的限流规则：每分钟请求数（RPM）、每分钟 Token 数（TPM）、最大并发数。<b>坑</b>：没有基线就没法在简历上写"从 X 降到 Y"。</li>
<li><b>方案 A：固定线程池</b>：<code>new ThreadPoolExecutor(8, 8, 0, SECONDS, new ArrayBlockingQueue&lt;&gt;(200), new CallerRunsPolicy())</code>。线程数就是并发上限，有界队列防止任务堆积撑爆内存，满了让提交线程自己执行，起到反压作用。</li>
<li><b>方案 B：虚拟线程 + Semaphore</b>：每个切片一个虚拟线程，用 <code>Semaphore(8)</code> 控制同时在途的请求数。<b>坑</b>：<code>release()</code> 必须放在 finally 里，否则一次异常就永久少一个许可，最后全部卡死。</li>
<li><b>方案 C：批量接口</b>：多数厂商的 Embedding 接口支持一次传多条文本（如 <code>input</code> 是数组）。每批 32～64 条，请求数直接降到原来的 1/32～1/64，也就是减少几十倍，通常比单纯加并发更省。最终方案一般是"批量 + 有限并发"。</li>
<li><b>异常不丢</b>：每个 CompletableFuture 用 <code>exceptionally</code> 或 <code>handle</code> 把失败的切片 ID 和原因收集起来，<code>allOf().join()</code> 之后统一处理：可重试的（超时、429）放进重试队列，不可重试的（文本超长）记录下来并告警。<b>坑</b>：<code>thenApply</code> 链上没有处理异常，又没人 join 这个 future，异常就悄悄消失了。</li>
<li><b>处理 429 限流</b>：收到 429 时读 <code>Retry-After</code> 响应头，按指数退避加抖动重试（第 235 天），最多 3 次；连续出现 429 时自动降低信号量许可数。</li>
<li><b>批量入库</b>：向量写入用 JDBC batch（如每 500 条一次 <code>executeBatch</code>），不要一条一个事务。</li>
<li><b>对比并写进 README</b>：三种方式的总耗时、峰值并发、429 次数、失败切片数做成一张表，配上你的面试讲法。</li>
</ol>
<pre>// 方案 B 核心代码
Semaphore permits = new Semaphore(props.getMaxConcurrency());
try (var exec = Executors.newVirtualThreadPerTaskExecutor()) {
    List&lt;CompletableFuture&lt;Void&gt;&gt; fs = chunks.stream()
        .map(c -&gt; CompletableFuture.runAsync(() -&gt; {
            permits.acquireUninterruptibly();
            try { vectorStore.save(c.id(), embeddingClient.embed(c.text())); }
            finally { permits.release(); }
        }, exec).exceptionally(ex -&gt; { failed.put(c.id(), ex.getCause().getMessage()); return null; }))
        .toList();
    CompletableFuture.allOf(fs.toArray(CompletableFuture[]::new)).join();
}
retryQueue.addAll(failed.keySet());</pre>
<p><b>示例代码</b>：20 个切片，每次调用 30ms。串行理论耗时 600ms；并发上限 4 时理论耗时 150ms，实测也明显快于串行；峰值并发没有超过 4；第 13 号切片报错，被准确记录下来。为了输出稳定，示例只打印理论耗时和布尔结论，你在项目里要打印真实耗时。</p>`,
    code: { file: "BatchEmbed.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\nimport java.util.concurrent.atomic.*;\n\n// M35：批量 Embedding 入库提速 —— 串行 vs 虚拟线程 + 信号量限流，异常一个都不丢\npublic class BatchEmbed {\n    static final int LIMIT = 4;                          // 上游限流：最多 4 个并发\n    static final Semaphore permits = new Semaphore(LIMIT);\n    static final AtomicInteger inFlight = new AtomicInteger(), peak = new AtomicInteger();\n\n    // 模拟调用 Embedding 接口：每次 30ms，第 13 号切片内容非法会报错\n    static float[] embed(int chunkId) throws InterruptedException {\n        Thread.sleep(30);\n        if (chunkId == 13) throw new IllegalArgumentException(\"切片 13 超过 8192 Token\");\n        return new float[]{chunkId, chunkId * 0.5f};\n    }\n\n    // 带限流的调用：拿到许可才发请求，finally 里一定归还\n    static float[] limitedEmbed(int chunkId) throws InterruptedException {\n        permits.acquire();\n        try {\n            peak.accumulateAndGet(inFlight.incrementAndGet(), Math::max);\n            return embed(chunkId);\n        } finally { inFlight.decrementAndGet(); permits.release(); }\n    }\n\n    public static void main(String[] args) throws Exception {\n        int n = 20;\n        long t0 = System.nanoTime();\n        int serialOk = 0;\n        for (int i = 0; i < n; i++) { try { embed(i); serialOk++; } catch (IllegalArgumentException e) { } }\n        long serialMs = (System.nanoTime() - t0) / 1_000_000;\n\n        long t1 = System.nanoTime();\n        Map<Integer, String> errors = new ConcurrentSkipListMap<>();\n        List<CompletableFuture<float[]>> fs = new ArrayList<>();\n        try (ExecutorService vt = Executors.newVirtualThreadPerTaskExecutor()) {\n            for (int i = 0; i < n; i++) {\n                int id = i;\n                fs.add(CompletableFuture.supplyAsync(() -> {\n                    try { return limitedEmbed(id); }\n                    catch (InterruptedException e) { throw new CompletionException(e); }\n                }, vt).exceptionally(ex -> {                 // 异常不吞：记下切片号和原因，后续重试\n                    errors.put(id, ex.getCause().getMessage());\n                    return null;\n                }));\n            }\n            CompletableFuture.allOf(fs.toArray(new CompletableFuture[0])).join();\n        }\n        long parallelMs = (System.nanoTime() - t1) / 1_000_000;\n        long ok = fs.stream().map(CompletableFuture::join).filter(Objects::nonNull).count();\n\n        System.out.println(\"串行：成功 \" + serialOk + \" / \" + n + \"，理论耗时 \" + n * 30 + \" ms\");\n        System.out.println(\"并发（上限 \" + LIMIT + \"）：成功 \" + ok + \" / \" + n + \"，理论耗时 \" + (n + LIMIT - 1) / LIMIT * 30 + \" ms\");\n        System.out.println(\"峰值并发不超过上限：\" + (peak.get() <= LIMIT));\n        System.out.println(\"失败切片：\" + errors);\n        System.out.println(\"实测并发比串行快：\" + (parallelMs * 2 < serialMs));\n    }\n}", run: "java BatchEmbed.java", output: "串行：成功 19 / 20，理论耗时 600 ms\n并发（上限 4）：成功 19 / 20，理论耗时 150 ms\n峰值并发不超过上限：true\n失败切片：{13=切片 13 超过 8192 Token}\n实测并发比串行快：true" },
    quiz: [
      {"code":"用 Semaphore 限流，代码写成：\npermits.acquire();\nembed(chunk);\npermits.release();\nembed 偶尔抛异常，长时间运行后会怎样？","opts":["正常","每次异常都少归还一个许可，并发越来越低，最终全部阻塞","Semaphore 会自动归还"],"ans":1,"explain":"release 必须写在 finally 里，保证无论成功失败都归还许可。"},
      {"code":"上游限制最多 10 个并发。改成虚拟线程后，1000 个切片同时提交，不加任何限制会怎样？","opts":["虚拟线程会自动限流","瞬间发出接近 1000 个请求，大量 429 甚至被封 Key","只会发出 CPU 核数个请求"],"ans":1,"explain":"虚拟线程让创建线程不再受限，并发控制要自己做，用 Semaphore 或限流器。"},
      {"code":"Embedding 接口支持一次传 64 条文本。和\"每条单独调用 + 8 并发\"相比，批量调用的主要好处？","opts":["向量质量更高","请求数减少几十倍，更不容易触发 RPM 限流，网络开销也更少","不需要处理异常"],"ans":1,"explain":"限流通常按请求数和 Token 数计算，批量能大幅降低请求数。实际一般是\"批量 + 少量并发\"组合。"},
    ],
    recall: [
      ["并发调用大模型怎么避免触发限流？","用 Semaphore 或线程池大小控制在途并发数，优先用批量接口；遇到 429 读 Retry-After 指数退避重试，必要时自动降并发。"],
      ["CompletableFuture 怎么保证异常不丢？","每个 future 用 exceptionally / handle 收集失败信息，allOf().join() 之后统一检查，可重试的放进重试队列。"],
    ],
    task: "① 在主线项目的知识库导入服务中实现串行、固定线程池、虚拟线程 + Semaphore 三种方式，用同一批 200 个以上切片测出总耗时 ② 并发上限写进配置项 ③ 失败切片写入重试表，重跑后成功率达到 100% ④ README 中给出三种方式的对比表和面试讲法。到\"项目\"页填 M35 的仓库链接，勾选验收标准。",
    ai: "我把知识库导入改成了虚拟线程 + Semaphore 并发调用 Embedding，下面是我的代码和压测数据（粘贴）。请你按大厂 Code Review 标准指出问题：许可是否一定归还、异常是否会丢、429 处理、内存占用、批量入库的事务大小。只指出问题和原因，给提示，不要直接给改好的代码。",
  },

  245: {
    goal: "闭卷复盘第 35 周：能从\"一个请求到达网卡\"讲到\"线程被唤醒、数据拷到用户态、Netty Handler 处理\"",
    why: "操作系统和 IO 题在面试里常被串起来问，比如\"Redis 为什么快\"\"Kafka 为什么快\"\"虚拟线程和 Netty 怎么选\"，单点记忆答不好这类题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>newCachedThreadPool</td><td>来一个任务就可能新建一个线程、没有上限的线程池，高并发易耗尽内存</td></tr></table>
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷，画出"客户端发消息 → 网卡 → 内核缓冲 → epoll 通知 → EventLoop 读数据 → Pipeline 解码 → 业务处理 → 写回"的完整链路，标出每一步涉及本周哪个知识点。</li>
<li><b>15 分钟</b>：做下面 6 道周测，到"复习"页过一遍本周卡片。</li>
<li><b>15 分钟</b>：对照第 239～243 天找漏。</li>
<li><b>40 分钟</b>：到"面试"页选 <b>Java 后端八股</b>，重点问操作系统和网络 IO；有余力再做一轮 <b>项目深挖</b>，让面试官追问 M35 的并发改造。</li>
<li><b>10 分钟</b>：记错题，写周复盘。</li>
</ol>
<table>
<tr><th>天</th><th>主题</th><th>必须能说出的关键词</th></tr>
<tr><td>239</td><td>进程 / 线程 / 协程</td><td>资源单位 vs 调度单位、页表切换、M:N、载体线程、卸载、不要池化、pinning</td></tr>
<tr><td>240</td><td>虚拟内存</td><td>页号 + 偏移、MMU、TLB、缺页中断、LRU / FIFO、RSS vs -Xmx、关 swap</td></tr>
<tr><td>241</td><td>IO 模型</td><td>两个阶段、5 种模型、epoll 红黑树 + 就绪链表、LT / ET、flip、selectedKeys remove</td></tr>
<tr><td>242</td><td>Netty</td><td>EventLoop、Channel 绑定、Pipeline、不能阻塞、粘包拆包三种解码器、ByteBuf 引用计数</td></tr>
<tr><td>243</td><td>零拷贝与 Reactor</td><td>4 次拷贝、mmap、sendfile、SG-DMA、transferTo、三种 Reactor、Proactor</td></tr>
</table>
<p><b>三道常见的串联题</b>，各准备 1 分钟回答：① Redis 为什么单线程还这么快（内存操作 + epoll 多路复用 + 单线程无锁 + 高效数据结构）② Kafka 为什么快（顺序写 + 页缓存 + sendfile + 批量 + 分区，见第 212 天）③ 有了虚拟线程还要不要 Netty（业务服务用虚拟线程 + 阻塞写法更简单；网关、RPC、长连接这类基础设施仍然用 Netty）。</p>`,
    quiz: [
      {"code":"下面哪一项是线程私有、不和同进程其他线程共享的？","opts":["堆","栈","打开的文件"],"ans":1,"explain":"每个线程有自己的栈、寄存器和程序计数器，堆和文件描述符是整个进程共享的。"},
      {"code":"页大小 4KB，虚拟地址 0x05123，页 5 映射到页框 9。物理地址是？","opts":["0x09123","0x05129","0x14123"],"ans":0,"explain":"偏移是低 12 位 0x123 保持不变，页框 9 × 0x1000 = 0x09000，加起来 0x09123。"},
      {"code":"epoll_wait 返回的是？","opts":["所有注册过的 fd","只有已就绪的 fd","最近一次新建的连接"],"ans":1,"explain":"数据到达时内核把 fd 放进就绪链表，epoll_wait 只返回这些，复杂度与就绪数相关，和总连接数无关。"},
      {"code":"Netty 的某个 Handler 里同步调用了一个要 2 秒的 HTTP 接口，影响范围是？","opts":["只影响当前请求","同一个 EventLoop 上的所有 Channel 都会卡 2 秒","整个 Netty 服务停止"],"ans":1,"explain":"一个 EventLoop 线程服务多个 Channel，阻塞它就阻塞了它负责的所有连接。耗时操作要交给业务线程池。"},
      {"code":"FileChannel.transferTo 在 Linux 上底层对应的系统调用是？","opts":["mmap","sendfile","epoll_ctl"],"ans":1,"explain":"transferTo 映射到 sendfile，数据不经过用户空间；MappedByteBuffer 才对应 mmap。"},
      {"code":"1000 个切片调 Embedding，上游最大并发 8。下面哪个方案最合理？","opts":["newCachedThreadPool 全部同时提交","虚拟线程 + Semaphore(8)，配合批量接口，失败的放进重试队列","串行调用最安全"],"ans":1,"explain":"IO 密集用虚拟线程，信号量控制在途数不超过上游限制，批量减少请求数，异常收集后重试。"},
    ],
    recall: [
      ["用一句话串起本周内容","线程被 epoll 唤醒去读内核缓冲区，Netty 用主从 Reactor 让少量线程管理海量连接，零拷贝减少内核态和用户态之间的搬运，虚拟线程让阻塞写法也能扛住 IO 并发。"],
      ["Redis 为什么单线程还快？","纯内存操作、IO 多路复用、单线程执行命令没有锁和切换开销、数据结构高效；Redis 6 起网络读写多线程。"],
    ],
    task: "在 <code>java-365/week35-review.md</code> 写周复盘：① 用 Mermaid 画出\"请求从网卡到 Netty Handler\"的链路图 ② 周测和模拟面试中答错的问题及原因 ③ 写出\"Redis 为什么快\"\"Kafka 为什么快\"两道题各 5 句话的回答 ④ 记录 M35 的对比数据 ⑤ 下周目标。push 到 GitHub。",
    ai: "请你扮演大厂后端面试官，围绕操作系统与 IO 进行一轮模拟面试：从\"进程和线程的区别\"开始，逐步追问到虚拟线程、虚拟内存和 RSS、epoll、Netty 线程模型、零拷贝，最后问\"有了虚拟线程还需要 Netty 吗\"。每次只问一个问题，根据我的回答打分（1～5 分）并指出缺失点，不要直接给标准答案。最后给我一份薄弱点清单。",
  },
});

Object.assign(window.VISUALS, {
  232: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">秒杀就是<b>层层设卡</b>：100 万人进门，只有 <b>100 人</b>能走到数据库</div></div>
<div class="meta"><div class="emo">🎫</div><div class="txt">像演唱会抢票：门口先查票（前端和网关），再到检票口<b>一人一张、卖完关门</b>（Redis），最后才去窗口慢慢出票（MQ 异步下单）。</div></div>
<h4 class="vt">请求一路往下，每层挡掉一大批</h4>
<div class="gates">
  <div class="gt g-in"><b>前端 + 网关</b>按钮置灰、验证码、按用户限流<span>挡掉重复点击和脚本</span></div>
  <div class="gt g-chk"><b>Redis Lua 原子预扣</b>一人一单 + 判断库存 + 扣减，一步完成<span>库存之外的请求全部在这里失败</span></div>
  <div class="gt g-safe"><b>MQ → 数据库</b>异步下单，WHERE stock &gt; 0 + 唯一索引兜底<span>真正写库的请求 ≈ 库存数</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 先查再扣</b>两个请求都读到库存 1<br>都扣一次 → 库存 -1，超卖</div>
  <div class="box right"><b>✅ 判断和扣减合成一步</b>Lua 脚本 / 条件更新<br>看返回值或影响行数</div></div>
<div class="traps">
  <div class="trap ok"><code>1200 个请求</code><b>成功 100</b><span>和并发顺序无关，永远是 100</span></div>
  <div class="trap"><code>扣了 Redis 没下单</code><b>少卖</b><span>要回补库存，未支付用延迟消息关单</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>卖出的比库存多</td><td>超卖</td><td>-</td></tr>
  <tr><td>先看再改，中间被插队</td><td>check-then-act 竞态</td><td>两个 setState 基于同一个旧值</td></tr>
  <tr><td>一段不会被打断的脚本</td><td>Redis Lua 原子执行</td><td>-</td></tr>
  <tr><td>先排队，慢慢处理</td><td>MQ 削峰填谷</td><td>请求队列</td></tr>
  <tr><td>按钮点了就锁住</td><td>前端防重</td><td>loading 禁用</td></tr></table>`,

  233: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">缓存分几级，<b>越近越快、越难同步</b>；读时逐级找，写时逐级删</div></div>
<div class="meta"><div class="emo">🧊</div><div class="txt">像家里的零食：<b>抽屉</b>（本地缓存）伸手就拿，<b>冰箱</b>（Redis）走几步，<b>超市</b>（数据库）要出门。抽屉里放最常吃的几样就够。</div></div>
<h4 class="vt">一次读请求的命中路径</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#3ecf8e">L1</div><b>Caffeine</b><span>纳秒级 · 每台实例一份</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">L2</div><b>Redis</b><span>约 0.5ms · 所有实例共享</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">DB</div><b>MySQL</b><span>几 ms 起 · 最终真相</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">↩</div><b>回填</b><span>DB → L2 → L1</span></div>
</div>
<h4 class="vt">各级的速度和一致性</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">L1</span><i style="width:95%;--c:#3ecf8e"></i><em>最快 · 实例之间不同步，靠广播 + 短 TTL</em></div>
  <div class="cup"><span class="cup-n">L2</span><i style="width:65%;--c:#6c8cff"></i><em>较快 · 热点 key 会打爆单分片</em></div>
  <div class="cup"><span class="cup-n">DB</span><i style="width:20%;--c:#f5b94a"></i><em>最慢 · 一定是对的</em></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 更新后只删 Redis</b>其他实例的本地缓存还是旧值</div>
  <div class="box right"><b>✅ 删 Redis + 广播删 L1</b>Pub/Sub 通知所有实例<br>L1 设 30 秒 TTL 兜底</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>JVM 里的小抽屉</td><td>本地缓存 Caffeine</td><td>React Query 内存缓存</td></tr>
  <tr><td>大家共用的冰箱</td><td>分布式缓存 Redis</td><td>CDN / HTTP 缓存</td></tr>
  <tr><td>拿到后顺手放回近处</td><td>回填</td><td>-</td></tr>
  <tr><td>喊一声让大家都扔掉</td><td>广播失效 Pub/Sub</td><td>invalidateQueries</td></tr>
  <tr><td>被所有人疯抢的那个数据</td><td>热点 key</td><td>-</td></tr></table>`,

  234: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">幂等就是<b>按一次和按十次，结果一样</b>；重复请求是常态，不是意外</div></div>
<div class="meta"><div class="emo">🛗</div><div class="txt">像<b>电梯按钮</b>：着急按了十下，电梯也只来一趟。接口也要这样，用户连点、网关重试，订单只生成一笔。</div></div>
<h4 class="vt">Token 方案：领号 → 交号 → 号作废</h4>
<div class="steps">
  <div class="st"><b>1</b>打开下单页，服务端发一个 token，存进 Redis</div>
  <div class="st"><b>2</b>提交时带上 token（请求头 Idempotency-Key）</div>
  <div class="st"><b>3</b>服务端执行 DEL token，返回 1 才处理，返回 0 说明处理过了</div>
  <div class="st ok"><b>4</b>重复请求返回第一次的结果，而不是报错</div>
</div>
<div class="traps">
  <div class="trap ok"><code>10 次连点</code><b>处理 1 次</b><span>DEL 是原子的，只有一个人删成功</span></div>
  <div class="trap ok"><code>同一 requestId 插 3 次</code><b>1 行</b><span>唯一索引挡住后两次</span></div>
  <div class="trap ok"><code>支付回调推 3 次</code><b>影响行数 1、0、0</b><span>WHERE status = 'UNPAID'</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 先 EXISTS 再 DEL</b>两个请求同时通过判断，下单两次</div>
  <div class="box right"><b>✅ 直接看 DEL 的返回值</b>判断和删除一步完成</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>按多少次都一样</td><td>幂等 idempotent</td><td>PUT 设置值 vs push 追加</td></tr>
  <tr><td>一次性的号码牌</td><td>幂等 Token</td><td>crypto.randomUUID()</td></tr>
  <tr><td>同一个号只能登记一次</td><td>唯一索引</td><td>Set 去重</td></tr>
  <tr><td>只有"待支付"才能变"已支付"</td><td>状态机条件更新</td><td>reducer 里校验当前状态</td></tr>
  <tr><td>至少送到一次，可能多次</td><td>至少一次投递</td><td>-</td></tr></table>`,

  235: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">下游变慢时：<b>别一直等</b>（超时）、<b>别瞎重试</b>（退避）、<b>别全员陪葬</b>（隔离舱）</div></div>
<div class="meta"><div class="emo">🚢</div><div class="txt">轮船底部隔成很多小舱。一个舱进水，关上门，<b>船照样开</b>。推荐服务挂了，只影响推荐那几个座位，下单照常。</div></div>
<h4 class="vt">雪崩是这样一层层传上来的</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#f5b94a">🐢</div><b>下游变慢</b><span>P99 50ms → 3s</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">⏳</div><b>上游一直等</b><span>没设超时</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">🈵</div><b>线程池满</b><span>新请求进不来</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#8b91a5">💥</div><b>上游也挂</b><span>继续往上传</span></div>
</div>
<div class="traps">
  <div class="trap ok"><code>等 500ms 的下游</code><b>100ms 后降级</b><span>超时：返回默认推荐</span></div>
  <div class="trap ok"><code>失败、失败、成功</code><b>第 3 次成功</b><span>重试：等 100ms、200ms，只重试幂等操作</span></div>
  <div class="trap"><code>3 跳各重试 2 次</code><b>27 倍流量</b><span>每跳最多调 3 次，3×3×3；只在一层重试</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🧵 线程池隔离</h4><div class="sr">每个下游一个线程池</div><div class="sr ok">超时能中断，调用方不被卡住</div><div class="sr bad">线程多，切换开销大</div></div>
  <div class="side b"><h4>🎟 信号量隔离</h4><div class="sr">每个下游一个计数器</div><div class="sr ok">几乎零开销</div><div class="sr bad">不能中断，要靠下游超时</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>等太久就不等了</td><td>超时 timeout</td><td>AbortController</td></tr>
  <tr><td>越等越久再试</td><td>指数退避 + 抖动</td><td>axios-retry</td></tr>
  <tr><td>按下游分舱</td><td>隔离舱 Bulkhead</td><td>p-limit 并发池</td></tr>
  <tr><td>坏了先别调，过会儿再试</td><td>熔断 Circuit Breaker</td><td>-</td></tr>
  <tr><td>给个凑合能用的结果</td><td>降级 fallback</td><td>骨架屏 / 默认数据</td></tr></table>`,

  236: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">压测看 <b>P99 不看平均</b>：平均 69ms 看着不错，最慢的 1% 却要 950ms</div></div>
<div class="meta"><div class="emo">🏃</div><div class="txt">一个班平均跑 100 米用 15 秒，听起来不错。但排到第 99 名的同学用了 40 秒，<b>他就是 P99</b>，用户投诉的都是他。</div></div>
<h4 class="vt">把耗时从小到大排好，按位置取数</h4>
<div class="arr"><span class="al">ms</span><i>20</i><i>32</i><i>45</i><i>58</i><i>65</i><i>69</i><i class="z">480</i><i class="z">950</i><i class="z">1200</i></div>
<div class="arr"><span class="al">位置</span><i>最快</i><i>…</i><i>P50</i><i>…</i><i>P90</i><i>…</i><i>…</i><i>P99</i><i>最大</i></div>
<h4 class="vt">同一份数据，不同指标的样子</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">P50</span><i style="width:5%;--c:#3ecf8e"></i><em>45 ms · 一半请求比它快</em></div>
  <div class="cup"><span class="cup-n">平均</span><i style="width:6%;--c:#6c8cff"></i><em>69.3 ms · 被 3 个慢请求拉高，又掩盖了长尾</em></div>
  <div class="cup"><span class="cup-n">P90</span><i style="width:6%;--c:#b18cff"></i><em>65 ms</em></div>
  <div class="cup"><span class="cup-n">P99</span><i style="width:80%;--c:#ff6b6b"></i><em>950 ms · 要优化的是它</em></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ CPU 才 20% 就加机器</b>线程在等锁、等连接池，加机器没用</div>
  <div class="box right"><b>✅ 先看谁先打满</b>CPU 高看火焰图，CPU 低 RT 高看 jstack 和连接池</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>每秒处理几个请求</td><td>QPS / TPS</td><td>-</td></tr>
  <tr><td>最慢那 1% 的耗时</td><td>P99 分位数</td><td>Web Vitals 看 P75</td></tr>
  <tr><td>同时在处理几个</td><td>利特尔法则 L = λW</td><td>-</td></tr>
  <tr><td>再加压也不涨了</td><td>拐点 / 容量</td><td>-</td></tr>
  <tr><td>CPU 花在哪的图</td><td>火焰图</td><td>Performance 面板</td></tr></table>`,

  237: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：问答先查<b>一模一样的</b>，再查<b>意思差不多的</b>，都没有才花钱问大模型</div></div>
<div class="meta"><div class="emo">📒</div><div class="txt">客服的<b>常见问题本</b>：先翻有没有原题；没有就找意思相近的；真没见过才去请教专家，并把答案记进本子。</div></div>
<h4 class="vt">一个问题进来，依次走这几层</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#3ecf8e">L1</div><b>本地精确</b><span>Caffeine</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">L2</div><b>Redis 精确</b><span>key 带知识库版本</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">≈</div><b>语义缓存</b><span>相似度 ≥ 阈值</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🤖</div><b>RAG + 大模型</b><span>答完写回三层</span></div>
</div>
<div class="traps">
  <div class="trap ok"><code>登录密码如何重置</code><b>1.000 命中</b><span>和"如何重置登录密码"用词相同</span></div>
  <div class="trap"><code>怎么重置登录密码？</code><b>0.750 未命中</b><span>漏命中：多花一次钱，但答案没错</span></div>
  <div class="trap"><code>如何重置支付密码</code><b>0.750</b><span>阈值降到 0.75 就会答错，这才是大问题</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 为了命中率降低阈值</b>支付密码拿到登录密码的答案</div>
  <div class="box right"><b>✅ 用标注数据定阈值</b>宁可少命中，不能答错；阈值做成配置项</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>意思差不多就算同一题</td><td>语义缓存</td><td>模糊搜索</td></tr>
  <tr><td>两句话有多像</td><td>余弦相似度</td><td>-</td></tr>
  <tr><td>多像才算像</td><td>相似度阈值</td><td>-</td></tr>
  <tr><td>文档一改，号码就变</td><td>知识库版本号</td><td>文件名带 hash</td></tr></table>`,

  238: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：把本周 5 天<b>串成一道"设计秒杀系统"</b>，从扛流量讲到拿数据证明</div></div>
<div class="meta"><div class="emo">🏗</div><div class="txt">像盖楼验收：<b>地基</b>是压测数据，往上是防护、防重、缓存，<b>楼顶</b>是秒杀整体方案。哪层没讲清，楼就站不住。</div></div>
<h4 class="vt">本周知识像一栋楼，从下往上搭</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>秒杀</b>第 232 天</div><div class="fl-r">分层削流、Lua 原子预扣、MQ 异步下单<em>考点：超卖和少卖</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>多级缓存</b>第 233 天</div><div class="fl-r">Caffeine + Redis、回填、广播失效<em>考点：本地缓存一致性</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>幂等</b>第 234 天</div><div class="fl-r">Token、唯一索引、状态机<em>考点：锁为什么不等于幂等</em></div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>高可用</b>第 235 天</div><div class="fl-r">超时预算、退避重试、隔离舱<em>考点：重试放大</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>压测</b>第 236 天</div><div class="fl-r">P99、利特尔法则、找拐点<em>考点：CPU 低 RT 高怎么查</em></div></div>
<div class="base"></div></div>
<h4 class="vt">今天约 2 小时</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸画链路</b><span>秒杀全流程</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>6 道题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>第 232～236 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">40'</div><b>模拟面试</b><span>系统设计</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">10'</div><b>记错题</b><span>写周复盘</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>卖多了</td><td>超卖</td></tr>
  <tr><td>按十次和按一次一样</td><td>幂等</td></tr>
  <tr><td>一个舱进水不沉船</td><td>隔离舱</td></tr>
  <tr><td>最慢 1% 的耗时</td><td>P99</td></tr>
  <tr><td>再加压也不涨</td><td>拐点</td></tr></table>`,

  239: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>进程</b>是一套房子，<b>线程</b>是房子里干活的人，<b>虚拟线程</b>是排班表上的任务，人等待时就换下一个</div></div>
<div class="meta"><div class="emo">🏠</div><div class="txt">一套房（进程）里的家具大家共用（堆）。每人有自己的笔记本（栈）。<b>虚拟线程</b>像外卖单：骑手等餐时先去送别的单，几个骑手能跑上万单。</div></div>
<div class="nest"><div class="nb n1"><div class="nl"><b>进程</b>独立地址空间、页表、文件描述符<i>≈ Chrome 的一个标签页进程</i></div>
  <div class="nb n2"><div class="nl"><b>平台线程</b>共享堆，自己有栈和寄存器；1:1 对应内核线程<i>≈ Web Worker</i></div>
    <div class="nb n3"><div class="nl"><b>虚拟线程</b>M:N 跑在载体线程上，阻塞时卸载到堆上<i>≈ async/await 的协程风格</i></div></div></div></div></div>
<h4 class="vt">1 万个"睡 100ms"的任务</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">200 线程池</span><i style="width:100%;--c:#ff6b6b"></i><em>排 50 轮 ≈ 5000 ms</em></div>
  <div class="cup"><span class="cup-n">虚拟线程</span><i style="width:2%;--c:#3ecf8e"></i><em>同时等待 ≈ 100 ms</em></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 把虚拟线程放进线程池复用</b>它本来就便宜，池化反而限制了并发</div>
  <div class="box right"><b>✅ 一个任务一个虚拟线程</b>要限制并发就用 Semaphore</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一套房子</td><td>进程 process</td><td>浏览器标签页进程</td></tr>
  <tr><td>干活的人</td><td>线程 thread</td><td>Web Worker</td></tr>
  <tr><td>自己调度的轻量任务</td><td>协程 / 虚拟线程</td><td>async 函数</td></tr>
  <tr><td>真正扛活的那几个线程</td><td>载体线程 carrier</td><td>-</td></tr>
  <tr><td>被钉住走不开</td><td>pinning</td><td>-</td></tr></table>`,

  240: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">程序看到的是<b>虚拟地址</b>，查<b>页表</b>才知道数据在物理内存的哪一格</div></div>
<div class="meta"><div class="emo">🏨</div><div class="txt">像酒店：你记的是<b>"我的 1 号房"</b>（虚拟页），前台的登记本（页表）记着它其实是<b>"3 楼 2 号"</b>（物理页框）。房满了，就请最久没回来的客人先搬去仓库（磁盘）。</div></div>
<h4 class="vt">虚拟 0x01ABC 是怎么找到的</h4>
<div class="mem">
  <div class="mrow"><div class="vars"><span class="var">页 1</span><span class="var">0xABC</span></div><div class="ma">查页表</div>
    <div class="mo pool"><span class="zl">高位是页号，低 12 位是偏移，偏移原样保留</span><span class="obj">页 1 → 页框 2</span></div></div>
  <div class="mrow"><div class="vars"><span class="var">物理</span></div><div class="ma">拼起来</div>
    <div class="mo heap"><span class="zl">页框号 × 4096 + 偏移</span><span class="obj">0x02ABC</span></div></div>
</div>
<h4 class="vt">3 个页框，LRU：访问页 3 时踢掉最久没用的页 1</h4>
<div class="arr"><span class="al">访问</span><i>0</i><i>1</i><i>0</i><i>2</i><i class="z">3</i><i>0</i><i class="z">4</i><i class="z">1</i></div>
<div class="arr"><span class="al">结果</span><i>缺</i><i>缺</i><i>中</i><i>缺</i><i>踢1</i><i>中</i><i>踢2</i><i>踢3</i></div>
<div class="traps">
  <div class="trap"><code>-Xmx4g 放进 4G 容器</code><b>OOMKilled</b><span>RSS 还有元空间、线程栈、直接内存</span></div>
  <div class="trap"><code>开着 swap 跑 Java</code><b>GC 变成秒级</b><span>扫描堆时大量缺页读磁盘</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>程序以为的地址</td><td>虚拟地址</td><td>-</td></tr>
  <tr><td>前台登记本</td><td>页表 + MMU</td><td>路由表</td></tr>
  <tr><td>登记本的速查小卡片</td><td>TLB</td><td>缓存</td></tr>
  <tr><td>要的页不在内存</td><td>缺页中断</td><td>懒加载 chunk</td></tr>
  <tr><td>实际占的物理内存</td><td>RSS</td><td>任务管理器里的内存</td></tr></table>`,

  241: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>BIO</b> 一个连接派一个人守着；<b>NIO / epoll</b> 一个人看着所有连接，<b>谁有数据就处理谁</b></div></div>
<div class="meta"><div class="emo">🍜</div><div class="txt">BIO 像每桌配一个服务员站着等点菜。epoll 像<b>扫码点餐</b>：一个服务员看后台，哪桌下单了才过去。100 桌只用 1 个人。</div></div>
<div class="duo">
  <div class="side a"><h4>🧍 BIO 阻塞 IO</h4><div class="sr">一个连接一个线程</div><div class="sr">没数据时线程干等</div><div class="sr bad">1 万连接 = 1 万线程</div><div class="sr">写法最简单</div></div>
  <div class="side b"><h4>👀 NIO + Selector</h4><div class="sr">一个线程管所有连接</div><div class="sr">只处理就绪的连接</div><div class="sr ok">示例：1 个线程服务 3 个客户端</div><div class="sr">Linux 底层是 epoll</div></div>
</div>
<h4 class="vt">epoll 的三步</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">①</div><b>epoll_create</b><span>建一个红黑树</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">②</div><b>epoll_ctl</b><span>注册一次连接</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">📨</div><b>数据到达</b><span>放进就绪链表</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">③</div><b>epoll_wait</b><span>只返回就绪的</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ select</b>每次把全部连接拷进内核再挨个检查<br>最多 1024 个</div>
  <div class="box right"><b>✅ epoll</b>注册一次，只拿就绪的<br>10 万连接也不怕</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一个人看所有连接</td><td>IO 多路复用</td><td>Node 事件循环</td></tr>
  <tr><td>看后台的服务员</td><td>Selector / epoll</td><td>libuv</td></tr>
  <tr><td>读写都要经过的盒子</td><td>Buffer（记得 flip）</td><td>ArrayBuffer</td></tr>
  <tr><td>有数据就一直提醒</td><td>水平触发 LT</td><td>-</td></tr>
  <tr><td>只提醒一次</td><td>边缘触发 ET</td><td>-</td></tr></table>`,

  242: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">Netty = <b>boss 接客</b> + <b>worker 招待</b> + 每个连接一条<b>处理流水线</b></div></div>\n<div class=\"meta\"><div class=\"emo\">🏪</div><div class=\"txt\">门口迎宾（boss）只负责领客人入座，把每桌<b>固定分给</b>一个服务员（worker）。这桌的事永远找同一个人，所以不会抢着干。</div></div>\n<div class=\"tree\">\n  <div class=\"tn top\">🚪 boss EventLoop<i>只做 accept，轮询分配连接</i></div>\n  <div class=\"tk\">\n    <div class=\"tn\">🧑‍🍳 worker-0<i>channel-0、channel-2</i></div>\n    <div class=\"tn\">🧑‍🍳 worker-1<i>channel-1</i></div>\n    <div class=\"tn shared\">📋 规则<i>一个 Channel 终身绑定一个 EventLoop</i></div>\n  </div>\n</div>\n<h4 class=\"vt\">数据在 Pipeline 里依次经过每个 Handler</h4>\n<div class=\"pipe\">\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#6c8cff\">📦</div><b>字节到达</b><span>\"hel\" \"lo\\nwor\" \"ld\\n\"</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#b18cff\">✂</div><b>帧解码器</b><span>按换行拼 / 切</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#f5b94a\">⚙</div><b>业务 Handler</b><span>转大写</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#3ecf8e\">📤</div><b>编码器</b><span>HELLO、WORLD</span></div>\n</div>\n<div class=\"pair\"><div class=\"box wrong\"><b>❌ Handler 里查数据库</b>阻塞 EventLoop，同一线程上的连接全卡住</div>\n  <div class=\"box right\"><b>✅ 耗时操作丢给业务线程池</b>完成后 ctx.writeAndFlush 写回</div></div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>一个线程循环处理事件</td><td>EventLoop</td><td>事件循环</td></tr>\n  <tr><td>处理器排成一条流水线</td><td>ChannelPipeline</td><td>Koa 中间件</td></tr>\n  <tr><td>两条消息粘在一起 / 一条被切开</td><td>粘包 / 拆包</td><td>流式 SSE 的半行</td></tr>\n  <tr><td>头部写明后面有多长</td><td>LengthFieldBasedFrameDecoder</td><td>Content-Length</td></tr>\n  <tr><td>用完要还的内存</td><td>ByteBuf 引用计数</td><td>-</td></tr></table>",

  243: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">零拷贝：数据<b>不进用户态</b>，内核直接从磁盘送到网卡；Reactor：<b>一个人听铃，分给别人干活</b></div></div>
<div class="meta"><div class="emo">📦</div><div class="txt">传统方式像快递先送到你家，你拆开再打包寄出去。<b>零拷贝</b>是让快递站直接转寄，包裹根本不经过你家。</div></div>
<h4 class="vt">发一个文件，CPU 要搬几次</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">read+write</span><i style="width:100%;--c:#ff6b6b"></i><em>4 次拷贝（CPU 2 次）· 4 次切换</em></div>
  <div class="cup"><span class="cup-n">mmap</span><i style="width:75%;--c:#f5b94a"></i><em>3 次拷贝（CPU 1 次）· 4 次切换 · RocketMQ</em></div>
  <div class="cup"><span class="cup-n">sendfile</span><i style="width:60%;--c:#6c8cff"></i><em>3 次拷贝（CPU 1 次）· 2 次切换 · transferTo</em></div>
  <div class="cup"><span class="cup-n">+SG-DMA</span><i style="width:40%;--c:#3ecf8e"></i><em>2 次拷贝（CPU 0 次）· 2 次切换 · Kafka</em></div>
</div>
<h4 class="vt">三种 Reactor，从简单到常用</h4>
<div class="steps">
  <div class="st"><b>1</b>单 Reactor 单线程：一个线程 accept + 读写 + 业务（Redis 6 之前）</div>
  <div class="st"><b>2</b>单 Reactor 多线程：一个线程管 IO，业务交给线程池</div>
  <div class="st ok"><b>3</b>主从 Reactor：主线程只 accept，多个从线程各管一批连接（Netty boss + worker）</div>
</div>
<div class="traps">
  <div class="trap ok"><code>3MB 文件三种方式复制</code><b>CRC 都是 C1BDFF98</b><span>内容完全一致</span></div>
  <div class="trap"><code>开了 HTTPS</code><b>sendfile 失效</b><span>加密要在用户态改数据</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>不让 CPU 来回搬</td><td>零拷贝 zero-copy</td><td>-</td></tr>
  <tr><td>内核直接转寄</td><td>sendfile / transferTo</td><td>Nginx sendfile on</td></tr>
  <tr><td>文件当内存用</td><td>mmap / MappedByteBuffer</td><td>-</td></tr>
  <tr><td>听铃分活</td><td>Reactor</td><td>事件循环</td></tr>
  <tr><td>活干完再通知你</td><td>Proactor / io_uring</td><td>Promise resolve</td></tr></table>`,

  244: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：Embedding 是<b>等网络</b>的活，用虚拟线程并发跑，但用<b>信号量</b>卡住上游的并发上限</div></div>
<div class="meta"><div class="emo">🚦</div><div class="txt">高速收费站只有 4 个口（上游限流）。车再多也只能 4 辆同时过，其余排队；<b>坏车拖到路边登记</b>（异常记录），不能让它消失。</div></div>
<h4 class="vt">20 个切片，每次 30ms</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">串行</span><i style="width:100%;--c:#ff6b6b"></i><em>理论 600 ms</em></div>
  <div class="cup"><span class="cup-n">并发 4</span><i style="width:25%;--c:#3ecf8e"></i><em>理论 150 ms · 峰值并发 ≤ 4</em></div>
</div>
<h4 class="vt">改造步骤</h4>
<div class="steps">
  <div class="st"><b>1</b>测基线：串行总耗时、单次 P99、上游 RPM / 并发上限</div>
  <div class="st"><b>2</b>虚拟线程 + Semaphore，release 一定写在 finally</div>
  <div class="st"><b>3</b>能批量就批量：一次传 32～64 条，请求数降一个数量级</div>
  <div class="st"><b>4</b>exceptionally 收集失败切片，429 按 Retry-After 退避重试</div>
  <div class="st ok"><b>5</b>三种方式的耗时对比表写进 README</div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 1000 个虚拟线程直接冲</b>瞬间 1000 个请求，满屏 429</div>
  <div class="box right"><b>✅ Semaphore(8) 卡住</b>在途请求永远不超过 8 个</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>同时最多几个</td><td>信号量 Semaphore</td><td>p-limit</td></tr>
  <tr><td>上游说你太快了</td><td>HTTP 429</td><td>同左</td></tr>
  <tr><td>出错了记下来别丢</td><td>exceptionally / handle</td><td>Promise.allSettled</td></tr>
  <tr><td>等所有任务结束</td><td>allOf().join()</td><td>Promise.all</td></tr></table>`,

  245: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：从<b>网卡收到数据</b>一路讲到<b>Handler 处理完写回</b>，本周 5 天正好是这条链上的 5 站</div></div>
<div class="meta"><div class="emo">🚇</div><div class="txt">像坐地铁报站：进程线程是<b>车厢和乘客</b>，虚拟内存是<b>座位号</b>，epoll 是<b>调度中心</b>，Netty 是<b>线路</b>，零拷贝是<b>直达快车</b>。</div></div>
<h4 class="vt">本周知识像一栋楼，从下往上搭</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>零拷贝与 Reactor</b>第 243 天</div><div class="fl-r">sendfile、mmap、主从 Reactor<em>考点：Kafka 为什么快</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>Netty</b>第 242 天</div><div class="fl-r">EventLoop、Pipeline、粘包拆包<em>考点：Handler 里为什么不能阻塞</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>IO 模型</b>第 241 天</div><div class="fl-r">BIO / NIO / epoll、LT / ET<em>考点：epoll 为什么快</em></div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>虚拟内存</b>第 240 天</div><div class="fl-r">页表、TLB、缺页、LRU、RSS<em>考点：容器 OOMKilled</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>进程线程协程</b>第 239 天</div><div class="fl-r">M:N、载体线程、pinning<em>考点：虚拟线程适合什么</em></div></div>
<div class="base"></div></div>
<h4 class="vt">今天约 2 小时</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸画链路</b><span>网卡到 Handler</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>6 道题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>第 239～243 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">40'</div><b>模拟面试</b><span>Java 后端八股</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">10'</div><b>记错题</b><span>写周复盘</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>Java 里的协程</td><td>虚拟线程</td></tr>
  <tr><td>地址翻译的速查卡</td><td>TLB</td></tr>
  <tr><td>只返回有数据的连接</td><td>epoll_wait</td></tr>
  <tr><td>消息的边界被打乱</td><td>粘包拆包</td></tr>
  <tr><td>数据不进用户态</td><td>零拷贝</td></tr></table>`,
});
