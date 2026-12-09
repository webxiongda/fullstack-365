// 第 218～231 天（第 32～33 周：分布式、微服务）
// 所有 verified: true 的代码都已在 JDK 21 实际运行，output 为真实输出。
Object.assign(window.DAYS, {
  218: {
    goal: "能用 CAP 讲清\"网络断了以后保一致还是保可用\"，并说出 BASE 和最终一致性怎么落地",
    why: "分布式面试的开场题；注册中心选型（ZooKeeper 还是 Nacos）、缓存和数据库一致性、订单状态设计都要用 CAP 讲取舍",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>线性一致</td><td>写成功后，任何节点、任何人再读都一定读到这个新值</td></tr><tr><td>ZAB</td><td>ZooKeeper 的一致性协议：选一个主，写入要多数节点确认</td></tr><tr><td>Raft</td><td>etcd、Consul 用的一致性协议，思路同 ZAB：选主 + 多数派写</td></tr><tr><td>向量时钟</td><td>每个节点记一组版本号，用来判断两次修改谁先谁后、是否冲突</td></tr><tr><td>反熵</td><td>节点之间定期对比数据、互相补齐差异，最终达到一致</td></tr><tr><td>Nacos 临时实例</td><td>靠心跳续命，断了就剔除，走 AP，适合普通微服务</td></tr><tr><td>Nacos 持久实例</td><td>注册信息持久保存，宕机只标不健康不删除，走 CP</td></tr></table>
<p><b>结论</b>：分布式系统一定会遇到网络分区（P），所以 CAP 不是"三选二"，而是<b>分区发生时，在一致性 C 和可用性 A 之间二选一</b>。网络正常的时候，C 和 A 可以同时满足。</p>
<table>
<tr><th>字母</th><th>人话</th><th>前端类比</th></tr>
<tr><td><b>C</b> 一致性</td><td>任何节点读到的都是最新写入的值（线性一致）</td><td>多个 tab 共享登录态，一个 tab 退出，其他 tab 立刻变成未登录</td></tr>
<tr><td><b>A</b> 可用性</td><td>每个请求都能在合理时间内拿到非错误的响应，但不保证是最新值</td><td>离线也能打开的 PWA，显示的是缓存数据</td></tr>
<tr><td><b>P</b> 分区容错</td><td>节点之间网络断了，系统还要继续工作</td><td>-</td></tr>
</table>
<p><b>示例代码</b>模拟 3 个副本，网络被切成 {A,B} 和 {C} 两半：</p>
<ul>
<li><b>CP 模式</b>：写入必须拿到多数派（3 个里至少 2 个）确认。A 那边有 2 个节点，写 v2 成功；C 只有自己，写 v3 被拒绝。数据始终一致，代价是 C 这一侧<b>不可用</b>。</li>
<li><b>AP 模式</b>：谁能联系上就写谁，C 写 v4 立刻返回成功。此时从 A 读到 v2，从 C 读到 v4，<b>数据不一致</b>，但两边都能用。</li>
<li><b>恢复后合并</b>：按版本号"最后写入者胜"（LWW），三个副本都变成 v4。注意 A 那边的 v2 被覆盖了，这就是 LWW 的代价。要保住两边的修改，得用向量时钟或业务合并（比如购物车取并集）。</li>
</ul>
<table>
<tr><th>系统</th><th>偏向</th><th>原因</th></tr>
<tr><td>ZooKeeper / etcd / Consul</td><td>CP</td><td>ZAB / Raft 多数派写，选主期间不能写</td></tr>
<tr><td>Nacos 临时实例 / Eureka</td><td>AP</td><td>各节点互相同步，挂一半也能注册、能查</td></tr>
<tr><td>Nacos 持久实例</td><td>CP</td><td>走 Raft</td></tr>
<tr><td>Redis 主从</td><td>偏 AP</td><td>异步复制，主节点挂了可能丢最近的写</td></tr>
</table>
<p><b>BASE</b> 是 AP 路线的落地方法，和单机数据库的 ACID 相对：</p>
<ul>
<li><b>Basically Available 基本可用</b>：出故障时保核心功能，比如大促时关掉推荐、评论，只保下单。</li>
<li><b>Soft state 软状态</b>：允许中间状态存在，比如订单的"支付中"。</li>
<li><b>Eventually consistent 最终一致</b>：靠 MQ 重试、定时对账，过一段时间数据一定对上。</li>
</ul>
<p><b>和前端的对比</b>：React Query 的乐观更新就是 AP + 最终一致：先把点赞数 +1 显示给用户，请求失败再回滚。</p>
<p><b>追问准备</b>：PACELC 是 CAP 的补充：没有分区（Else）时，还要在延迟 L 和一致性 C 之间权衡。比如 MySQL 半同步复制，等从库确认就更一致，但每次写入都更慢。</p>
<p><b>面试这样答：</b>"CAP 说的是网络分区时，一致性和可用性只能保一个。分区在分布式系统里一定会发生，所以真正的选择是 CP 还是 AP。CP 的例子是 ZooKeeper，少数派节点直接拒绝服务；AP 的例子是 Nacos 临时实例和 Eureka，宁可读到旧地址也要能用。业务上多数场景选 AP + BASE：先保证可用，再通过 MQ 重试和对账做到最终一致。但涉及钱的环节，比如扣配额、扣余额，我会用数据库事务或多数派写来保证强一致。"</p>`,
    code: { file: "CapDemo.java", verified: true, src: "import java.util.*;\n\n// 模拟 3 个副本在网络分区时的取舍：CP 拒绝少数派写入，AP 照写不误、恢复后再合并\npublic class CapDemo {\n    static class Node {\n        final String name; String value = \"v0\"; long version = 0; // version 用逻辑时钟，越大越新\n        Node(String name) { this.name = name; }\n    }\n\n    static final List<Node> nodes = List.of(new Node(\"A\"), new Node(\"B\"), new Node(\"C\"));\n    static Set<String> partitionA = Set.of(\"A\", \"B\"), partitionB = Set.of(\"C\"); // A、B 能互通，C 被隔离\n    static boolean partitioned = false;\n    static long clock = 0;\n\n    // 从 from 节点出发，能联系到的副本\n    static List<Node> reachable(String from) {\n        if (!partitioned) return nodes;\n        Set<String> side = partitionA.contains(from) ? partitionA : partitionB;\n        return nodes.stream().filter(n -> side.contains(n.name)).toList();\n    }\n\n    // CP：必须拿到多数派（3 个里至少 2 个）确认才算写成功，否则拒绝 —— 牺牲可用性\n    static String writeCP(String from, String v) {\n        List<Node> rs = reachable(from);\n        if (rs.size() < nodes.size() / 2 + 1) return \"CP 写 \" + from + \" 失败：只联系到 \" + rs.size() + \" 个副本，不够多数派\";\n        clock++;\n        for (Node n : rs) { n.value = v; n.version = clock; }\n        return \"CP 写 \" + from + \" 成功：\" + v + \"（同步到 \" + rs.size() + \" 个副本）\";\n    }\n\n    // AP：能联系到谁就写谁，立刻返回成功 —— 牺牲一致性\n    static String writeAP(String from, String v) {\n        clock++;\n        for (Node n : reachable(from)) { n.value = v; n.version = clock; }\n        return \"AP 写 \" + from + \" 成功：\" + v;\n    }\n\n    static String snapshot() {\n        StringBuilder sb = new StringBuilder();\n        for (Node n : nodes) sb.append(n.name).append('=').append(n.value).append(\"@\").append(n.version).append(' ');\n        return sb.toString().trim();\n    }\n\n    // 分区恢复：反熵合并，版本号大的覆盖小的（最后写入者胜 LWW）—— BASE 里的最终一致\n    static void heal() {\n        partitioned = false;\n        Node newest = nodes.stream().max(Comparator.comparingLong(n -> n.version)).orElseThrow();\n        for (Node n : nodes) { n.value = newest.value; n.version = newest.version; }\n    }\n\n    public static void main(String[] args) {\n        System.out.println(writeCP(\"A\", \"v1\"));\n        partitioned = true;\n        System.out.println(\"--- 网络分区：{A,B} | {C} ---\");\n        System.out.println(writeCP(\"A\", \"v2\"));\n        System.out.println(writeCP(\"C\", \"v3\"));\n        System.out.println(\"CP 分区中：\" + snapshot());\n        System.out.println(writeAP(\"C\", \"v4\"));\n        System.out.println(\"AP 分区中：\" + snapshot() + \"（A 读到 v2，C 读到 v4，不一致）\");\n        heal();\n        System.out.println(\"恢复后合并：\" + snapshot());\n    }\n}", run: "java CapDemo.java", output: "CP 写 A 成功：v1（同步到 3 个副本）\n--- 网络分区：{A,B} | {C} ---\nCP 写 A 成功：v2（同步到 2 个副本）\nCP 写 C 失败：只联系到 1 个副本，不够多数派\nCP 分区中：A=v2@2 B=v2@2 C=v1@1\nAP 写 C 成功：v4\nAP 分区中：A=v2@2 B=v2@2 C=v4@3（A 读到 v2，C 读到 v4，不一致）\n恢复后合并：A=v4@3 B=v4@3 C=v4@3" },
    quiz: [
      { code: "网络分区时，ZooKeeper 的少数派节点收到写请求，会怎样？", opts: ["先写本地，恢复后再同步","拒绝服务，保证不出现两份不同的数据","写入成功并通知客户端"], ans: 1, explain: "ZooKeeper 是 CP：拿不到多数派就不能写，少数派一侧暂时不可用。" },
      { code: "示例代码 AP 模式恢复后，A 那边写入的 v2 去哪了？", opts: ["被 v4 覆盖，丢了","和 v4 合并成 v2v4","两个版本都保留，等人工选择"], ans: 0, explain: "LWW 只留版本号最大的值。想保留双方修改，要用向量时钟或业务合并。" },
      { code: "CAP 的正确理解是？", opts: ["三个随便选两个，可以选 CA","分区一定会发生，分区时在 C 和 A 之间取舍","只有单机数据库才需要考虑 CAP"], ans: 1, explain: "分布式系统放弃 P 等于假设网络永远不断，不现实。CA 只存在于单机。" },
      { code: "订单表里的\"支付中\"状态，对应 BASE 的哪一项？", opts: ["基本可用","软状态","最终一致"], ans: 1, explain: "软状态指允许存在中间状态，等回调或对账后再变成\"已支付\"或\"已关闭\"。" },
    ],
    recall: [
      ["CAP 是什么？为什么不能三个都要？","一致性、可用性、分区容错。分区一定会发生，分区时要么拒绝请求保一致（CP），要么返回旧数据保可用（AP）。"],
      ["BASE 是什么？","基本可用、软状态、最终一致。先保证能用，允许中间状态，靠重试和对账让数据最终对上。"],
      ["ZooKeeper 和 Eureka 分别是 CP 还是 AP？","ZooKeeper 是 CP（多数派写，选主时不可用）；Eureka 是 AP（节点互相复制，挂一半也能用）。"],
    ],
    task: "在 <code>CapDemo</code> 里加两个读方法：<code>readCP(from)</code> 联系不到多数派就抛异常，<code>readAP(from)</code> 直接返回本地值。打印分区期间分别从 A、C 读的结果。再写 3 句话：你的 AI 知识库项目里\"聊天记录\"和\"提问配额扣减\"分别该选 CP 还是 AP，为什么。",
    ai: "我今天学了 CAP 和 BASE。请你扮演面试官，先问我\"注册中心为什么多数选 AP\"，根据我的回答连续追问 3 次（比如 Nacos 的临时实例和持久实例、PACELC、LWW 丢数据）。每次只问一个问题，我答完再点评，不要提前给答案。",
  },

  219: {
    goal: "能比较 5 种分布式 ID 方案，手写雪花算法，并处理时钟回拨和 JS 精度丢失",
    why: "分库分表后数据库自增 ID 不能用了；\"雪花算法怎么处理时钟回拨\"是高频追问，ID 传给前端丢精度是真实线上 bug",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>NTP</td><td>网络校时协议，服务器定期和时间服务器对表，可能把时钟往回拨</td></tr><tr><td>K8s Pod</td><td>Kubernetes 里最小的运行单元，可理解为一个容器实例，重启会换 IP</td></tr><tr><td>Jackson</td><td>Java 最常用的 JSON 库，相当于 JSON.stringify / parse</td></tr><tr><td>@JsonSerialize</td><td>Jackson 注解，指定某字段转 JSON 时怎么转，比如 long 转字符串</td></tr><tr><td>位运算 &lt;&lt; | &amp;</td><td>&lt;&lt; 左移腾出低位，| 把各段拼起来，&amp; 截取低几位，和 JS 一样</td></tr></table>
<p><b>结论</b>：分布式 ID 要满足<b>全局唯一、趋势递增、高可用、不暴露业务量</b>。大多数公司用<b>雪花算法</b>或<b>号段模式</b>（美团 Leaf、百度 UidGenerator 都是这两种的工程化版本）。</p>
<table>
<tr><th>方案</th><th>做法</th><th>优点</th><th>缺点</th></tr>
<tr><td>数据库自增</td><td>AUTO_INCREMENT，多库用不同起点和步长</td><td>简单</td><td>单点瓶颈，扩容要改步长，暴露订单量</td></tr>
<tr><td>UUID</td><td>本地随机生成 128 位</td><td>零依赖</td><td>36 个字符太长；无序插入让 B+ 树频繁页分裂</td></tr>
<tr><td>Redis INCR</td><td>原子自增</td><td>性能好、有序</td><td>依赖 Redis 持久化，重启可能重复</td></tr>
<tr><td><b>号段模式</b></td><td>一次从数据库领 1000 个号，在内存里发</td><td>数据库压力降到千分之一</td><td>重启浪费号段；要双缓冲避免领号时卡顿</td></tr>
<tr><td><b>雪花算法</b></td><td>时间戳 + 机器号 + 序列号拼成 long</td><td>本地生成、趋势递增、不依赖网络</td><td>依赖时钟；机器号要分配</td></tr>
</table>
<p><b>雪花 ID 的 64 位</b>：1 位符号（固定 0）+ 41 位毫秒时间戳（约 69 年）+ 10 位机器号（1024 台）+ 12 位序列号（每毫秒 4096 个）。单机每秒最多约 409 万个。</p>
<p><b>示例代码</b>用固定时间戳演示：同一毫秒内序列号递增；不同机器号的 ID 不会撞；一毫秒发完 4096 个，第 4097 个借用下一毫秒；时间往回走就拒绝发号。反解函数能从 ID 里拆出生成时间和机器，排查问题很有用。</p>
<p><b>四个坑</b>：</p>
<ul>
<li><b>时钟回拨</b>：NTP 校时可能让系统时间倒退。生产代码通常回拨几毫秒就等一等、回拨太多才报错（今天的示例为了演示简单，回拨一律直接报错），或者换一个备用机器号。美团 Leaf 会把上次的时间写进 ZooKeeper，启动时比对。</li>
<li><b>机器号分配</b>：K8s 里 Pod 重启后 IP 会变，不能用 IP 末位当机器号。常用做法是启动时去 Redis 或 ZooKeeper 领一个号，带过期时间定期续约。</li>
<li><b>JS 精度丢失</b>：雪花 ID 一般是 18～19 位数字，超过 <code>Number.MAX_SAFE_INTEGER</code>（9007199254740991）。后端直接返回数字，前端 <code>JSON.parse</code> 后末几位会变。示例最后一行打印 false 就是这个原因。解决：后端把 Long 序列化成字符串。</li>
<li><b>分片不均匀</b>：并发低时序列号几乎总是 0，用 <code>id % 4</code> 分库会全部落到同一个库。分片键要用用户 ID 等业务字段，或者对 ID 先做哈希。</li>
</ul>
<pre>// Jackson：Long 类型的 ID 返回给前端时转成字符串
@JsonSerialize(using = ToStringSerializer.class)
private Long id;</pre>
<p><b>和前端的对比</b>：雪花 ID 像 <code>Date.now() + 机器号 + 计数器</code> 拼成的字符串，只是压进了一个 long 里，所以既能比大小又省空间。</p>
<p><b>面试这样答：</b>"分布式 ID 我会优先选雪花算法或号段模式。雪花是 41 位毫秒时间戳加 10 位机器号加 12 位序列号，本地生成、趋势递增，对 B+ 树索引友好。它有两个工程问题：一是时钟回拨，小回拨就等待，大回拨就拒绝发号或换备用机器号；二是机器号分配，容器环境下启动时去 ZooKeeper 或 Redis 领号。另外雪花 ID 超过 JS 的安全整数，接口要转成字符串返回，否则前端会丢精度，这是我做前端时踩过的坑。"</p>`,
    code: { file: "Snowflake.java", verified: true, src: "// 雪花算法：1 位符号 + 41 位毫秒时间戳 + 10 位机器号 + 12 位序列号 = 64 位 long\n// 为了输出确定，时间由外部传入（真实代码用 System.currentTimeMillis()）\npublic class Snowflake {\n    static final long EPOCH = 1704067200000L;   // 自定义纪元 2024-01-01，能用约 69 年\n    static final int WORKER_BITS = 10, SEQ_BITS = 12;\n    static final long MAX_SEQ = (1L << SEQ_BITS) - 1; // 4095\n\n    private final long workerId;\n    private long lastTs = -1, seq = 0;\n\n    Snowflake(long workerId) {\n        if (workerId < 0 || workerId >= (1L << WORKER_BITS)) throw new IllegalArgumentException(\"机器号超出 0~1023\");\n        this.workerId = workerId;\n    }\n\n    // 同一毫秒内序列号 +1；序列号用完就等下一毫秒；时钟回拨直接拒绝\n    synchronized long nextId(long now) {\n        if (now < lastTs) throw new IllegalStateException(\"时钟回拨 \" + (lastTs - now) + \"ms，拒绝发号\");\n        if (now == lastTs) {\n            seq = (seq + 1) & MAX_SEQ;\n            if (seq == 0) now = lastTs + 1; // 本毫秒 4096 个号发完，借用下一毫秒（真实代码是自旋等待）\n        } else {\n            seq = 0;\n        }\n        lastTs = now;\n        return ((now - EPOCH) << (WORKER_BITS + SEQ_BITS)) | (workerId << SEQ_BITS) | seq;\n    }\n\n    // 反解：从 ID 里拆出时间、机器、序列号，排查问题时很有用\n    static String parse(long id) {\n        long seq = id & MAX_SEQ;\n        long worker = (id >> SEQ_BITS) & ((1L << WORKER_BITS) - 1);\n        long ts = (id >> (WORKER_BITS + SEQ_BITS)) + EPOCH;\n        return \"ts=\" + ts + \" worker=\" + worker + \" seq=\" + seq;\n    }\n\n    public static void main(String[] args) {\n        long t = 1735689600000L; // 固定时间 2025-01-01 00:00:00 UTC\n        Snowflake a = new Snowflake(1), b = new Snowflake(2);\n        long id1 = a.nextId(t), id2 = a.nextId(t), id3 = b.nextId(t), id4 = a.nextId(t + 1);\n        System.out.println(\"A 同一毫秒：\" + id1 + \" \" + id2);\n        System.out.println(\"B 同一毫秒：\" + id3);\n        System.out.println(\"A 下一毫秒：\" + id4);\n        System.out.println(\"趋势递增：\" + (id1 < id2 && id2 < id4));\n        System.out.println(\"反解 id2：\" + parse(id2));\n        System.out.println(\"反解 id3：\" + parse(id3));\n        System.out.println(\"二进制位数：\" + Long.toBinaryString(id4).length());\n        // 一毫秒内发 4097 个号：第 4097 个会进到下一毫秒\n        Snowflake c = new Snowflake(3);\n        long last = 0;\n        for (int i = 0; i < 4097; i++) last = c.nextId(t);\n        System.out.println(\"第 4097 个：\" + parse(last));\n        try {\n            a.nextId(t - 5);\n        } catch (IllegalStateException e) {\n            System.out.println(e.getMessage());\n        }\n        System.out.println(\"JS 安全整数内：\" + (id4 <= 9007199254740991L));\n    }\n}", run: "java Snowflake.java", output: "A 同一毫秒：132633958809604096 132633958809604097\nB 同一毫秒：132633958809608192\nA 下一毫秒：132633958813798400\n趋势递增：true\n反解 id2：ts=1735689600000 worker=1 seq=1\n反解 id3：ts=1735689600000 worker=2 seq=0\n二进制位数：57\n第 4097 个：ts=1735689600001 worker=3 seq=0\n时钟回拨 6ms，拒绝发号\nJS 安全整数内：false" },
    quiz: [
      { code: "后端把雪花 ID 132633958813798400 当数字返回，前端 JSON.parse 后会怎样？", opts: ["完全正常","超过 Number.MAX_SAFE_INTEGER，末几位可能变掉","前端直接报错"], ans: 1, explain: "JS 的 number 是双精度浮点，只能精确表示 2^53-1 以内的整数。ID 要转成字符串返回。" },
      { code: "雪花算法 12 位序列号，单机每毫秒最多发多少个 ID？", opts: ["1024 个","4096 个","65536 个"], ans: 1, explain: "2^12 = 4096，序列号从 0 到 4095。" },
      { code: "为什么不建议用 UUID 做 MySQL 主键？", opts: ["无序插入导致 B+ 树页分裂，而且 36 个字符占空间","UUID 一定会重复","MySQL 不支持字符串主键"], ans: 0, explain: "聚簇索引按主键顺序存储，随机主键插入要频繁挪数据；二级索引里也都存一份主键。" },
      { code: "示例中 A 在 t+1 发过号后，又用 t-5 调用 nextId，结果是？", opts: ["返回一个更小的 ID","抛出\"时钟回拨 6ms\"异常","自动等待 6 毫秒后发号"], ans: 1, explain: "代码选择直接拒绝。生产代码通常是回拨几毫秒就等待，回拨太多才报错。" },
    ],
    recall: [
      ["雪花算法的结构？","1 位符号 + 41 位毫秒时间戳 + 10 位机器号 + 12 位序列号，本地生成、趋势递增。"],
      ["雪花算法时钟回拨怎么办？","小回拨等待追上；大回拨拒绝发号或切换备用机器号；Leaf 会把上次时间存到 ZooKeeper 启动时校验。"],
      ["Long 型 ID 传给前端有什么坑？","超过 2^53-1 会丢精度，后端要把 Long 序列化成字符串返回。"],
    ],
    task: "写 <code>SegmentId.java</code> 实现号段模式：用一个 <code>long dbMax</code> 模拟数据库，每次 <code>fetch()</code> 让 dbMax 加 1000 并返回这一段；<code>nextId()</code> 在内存里发号，用完自动领下一段。连续发 2500 个号，打印第 1、1000、1001、2500 个号和 fetch 的次数（应该是 3 次）。",
    ai: "我今天学了分布式 ID。请你出一道系统设计小题：日均 1 亿订单，要设计订单号（要求趋势递增、不暴露日订单量、能看出下单时间）。你先听我的方案，然后追问时钟回拨、机器号分配、前端精度三个点，每次只问一个，不要直接给答案。",
  },

  220: {
    goal: "能说清 2PC、TCC、Saga、本地消息表在某一步失败时怎么收场，并按场景选方案",
    why: "拆成微服务后，\"下单扣库存扣余额\"跨了多个数据库；分布式事务是阿里、字节后端面试的必考题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>协调者</td><td>分布式事务里的"总指挥"，问大家能不能提交，再统一下令</td></tr><tr><td>参与者</td><td>真正执行本地事务的各个服务或数据库，听协调者指挥</td></tr><tr><td>XA</td><td>数据库厂商都支持的 2PC 标准接口，数据库自己当参与者</td></tr><tr><td>Seata AT 模式</td><td>Seata 自动记录改前数据，失败时自动生成反向 SQL 回滚</td></tr><tr><td>@GlobalTransactional</td><td>Seata 注解，加在入口方法上，里面跨服务的调用算一个全局事务</td></tr></table>
<p><b>结论</b>：跨服务没法用一个数据库事务包住。方案按一致性从强到弱排：<b>2PC 强一致但慢 → TCC 业务自己预留资源 → Saga 先提交、失败再补偿 → 本地消息表 / 事务消息异步最终一致</b>。实际项目里用得最多的是后两种。</p>
<table>
<tr><th>方案</th><th>失败时怎么办</th><th>优点</th><th>缺点</th><th>适用</th></tr>
<tr><td><b>2PC / XA</b></td><td>准备阶段有人投 NO，协调者通知全部回滚</td><td>强一致，业务无感</td><td>准备后一直锁资源；协调者挂了参与者会卡住</td><td>库内、低并发</td></tr>
<tr><td><b>TCC</b></td><td>Try 失败就调所有参与者的 Cancel，释放预留</td><td>不长时间锁库，隔离性好</td><td>每个接口写三个方法，侵入大</td><td>资金、库存</td></tr>
<tr><td><b>Saga</b></td><td>按相反顺序执行已提交步骤的补偿动作</td><td>适合长流程，每步本地提交</td><td>没有隔离，别人能看到中间状态</td><td>跨多个系统的长流程</td></tr>
<tr><td><b>本地消息表</b></td><td>不回滚，定时任务一直重试投递直到成功</td><td>可靠、简单</td><td>只能"往前推"，下游必须最终能成功</td><td>发券、加积分、通知</td></tr>
</table>
<p><b>示例代码</b>用同一个下单场景演示：2PC 里优惠券服务投了 NO，全部回滚；TCC 先冻结 30 元，优惠券 Try 失败后 Cancel 解冻；Saga 第 3 步失败，先退余额再加回库存（倒序）；本地消息表前两次投递超时，第 3 次成功，重复投递时消费方按消息 ID 去重。</p>
<p><b>TCC 的三个坑</b>（面试常追问）：</p>
<ul>
<li><b>空回滚</b>：Try 请求丢了没执行，却收到了 Cancel。Cancel 要能识别"没 Try 过"，直接返回成功。</li>
<li><b>幂等</b>：Confirm、Cancel 会被重试，执行多次结果要一样。</li>
<li><b>悬挂</b>：Cancel 先到，Try 因为网络延迟后到，又把资源冻住了且永远没人释放。Try 执行前要检查"这个事务已经 Cancel 过"。</li>
</ul>
<p>三个坑的统一解法：建一张事务控制表，按全局事务 ID 记录每个分支的状态。</p>
<p><b>本地消息表的关键</b>：业务数据和消息写在<b>同一个本地事务</b>里，所以"订单写成功但消息丢了"不会发生。RocketMQ 的事务消息是同一个思路：先发半消息，本地事务提交后再确认，Broker 没收到确认会回查。</p>
<p><b>Seata</b> 是阿里开源的分布式事务框架，默认 AT 模式：自动记录修改前的数据（undo_log），失败时生成反向 SQL 回滚，业务代码只加一个注解。</p>
<pre>@GlobalTransactional(name = "create-order", rollbackFor = Exception.class)
public void createOrder(OrderDTO dto) {
    stockClient.deduct(dto.getSku(), dto.getQty());       // 远程分支事务 1
    accountClient.debit(dto.getUserId(), dto.getAmount()); // 远程分支事务 2
    orderMapper.insert(dto.toEntity());                    // 本地分支
}</pre>
<p><b>和前端的对比</b>：Saga 的补偿就像编辑器的撤销栈，做过的操作按相反顺序一个个 undo。</p>
<p><b>面试这样答：</b>"分布式事务我按一致性要求选方案。强一致且并发低用 2PC 或 Seata AT；涉及钱、库存这类需要隔离的用 TCC，Try 阶段只冻结资源，要处理空回滚、幂等和悬挂；跨多个系统的长流程用 Saga，失败时倒序补偿。像下单后发券、加积分这种下游一定能成功的，我用本地消息表或 RocketMQ 事务消息，业务和消息在一个本地事务里写入，定时重试投递，消费方按消息 ID 做幂等。大部分业务能接受最终一致，就不要上 2PC。"</p>`,
    code: { file: "TxPatterns.java", verified: true, src: "import java.util.*;\n\n// 下单 = 扣库存 + 扣余额 + 发优惠券。模拟某一步失败时，四种分布式事务方案各自怎么收场\npublic class TxPatterns {\n    static Map<String, Integer> db = new LinkedHashMap<>();\n    static { db.put(\"余额\", 100); db.put(\"冻结余额\", 0); } // 用 LinkedHashMap 保证打印顺序固定\n    static void log(String s) { System.out.println(\"  \" + s); }\n\n    // 1) 2PC：协调者先问所有参与者\"能不能提交\"，有一个说不行就全部回滚\n    static void twoPC(boolean couponOk) {\n        System.out.println(\"[2PC]\");\n        Map<String, Boolean> votes = new LinkedHashMap<>();\n        votes.put(\"库存服务\", true); votes.put(\"账户服务\", true); votes.put(\"优惠券服务\", couponOk);\n        votes.forEach((k, v) -> log(\"prepare \" + k + \" → \" + (v ? \"YES（锁住资源等待）\" : \"NO\")));\n        boolean all = votes.values().stream().allMatch(b -> b);\n        log(all ? \"全部 YES → commit\" : \"有人 NO → 全部 rollback，资源锁到此刻才释放\");\n    }\n\n    // 2) TCC：Try 预留资源，Confirm 真正扣，Cancel 释放预留；业务自己写三个方法\n    static void tcc(boolean couponOk) {\n        System.out.println(\"[TCC]\");\n        db.merge(\"余额\", -30, Integer::sum); db.merge(\"冻结余额\", 30, Integer::sum);\n        log(\"Try 账户：冻结 30 → \" + db);\n        if (!couponOk) {\n            log(\"Try 优惠券失败 → 调 Cancel\");\n            db.merge(\"余额\", 30, Integer::sum); db.merge(\"冻结余额\", -30, Integer::sum);\n            log(\"Cancel 账户：解冻 30 → \" + db);\n        }\n    }\n\n    // 3) Saga：每步直接提交，失败时按相反顺序执行补偿动作\n    static void saga(int failAt) {\n        System.out.println(\"[Saga]\");\n        List<String> steps = List.of(\"扣库存\", \"扣余额\", \"发优惠券\");\n        List<String> undo = List.of(\"加回库存\", \"退回余额\", \"收回优惠券\");\n        Deque<Integer> done = new ArrayDeque<>();\n        for (int i = 0; i < steps.size(); i++) {\n            if (i == failAt) { log(steps.get(i) + \" 失败，开始补偿\"); break; }\n            log(steps.get(i) + \" 已提交\"); done.push(i);\n        }\n        while (!done.isEmpty()) log(\"补偿：\" + undo.get(done.pop()));\n    }\n\n    // 4) 本地消息表：订单和消息在同一个本地事务里写入，定时任务反复投递，消费方按消息 ID 去重\n    static void localMessage() {\n        System.out.println(\"[本地消息表]\");\n        Map<String, String> msgTable = new LinkedHashMap<>();\n        msgTable.put(\"msg-1\", \"待发送\");\n        log(\"本地事务：插入订单 + 插入 msg-1，一起提交\");\n        Set<String> consumed = new HashSet<>();\n        int[] failTimes = {2}; // 前 2 次投递网络超时\n        for (int round = 1; msgTable.containsValue(\"待发送\"); round++) {\n            if (failTimes[0]-- > 0) { log(\"第 \" + round + \" 次投递超时，稍后重试\"); continue; }\n            boolean first = consumed.add(\"msg-1\");\n            log(\"第 \" + round + \" 次投递成功，消费方\" + (first ? \"发券\" : \"已处理过，跳过\"));\n            msgTable.put(\"msg-1\", \"已发送\");\n        }\n        log(\"重复投递一次：\" + (consumed.add(\"msg-1\") ? \"又发了券（错误）\" : \"去重，不重复发券\"));\n    }\n\n    public static void main(String[] args) {\n        twoPC(false);\n        tcc(false);\n        saga(2);\n        localMessage();\n    }\n}", run: "java TxPatterns.java", output: "[2PC]\n  prepare 库存服务 → YES（锁住资源等待）\n  prepare 账户服务 → YES（锁住资源等待）\n  prepare 优惠券服务 → NO\n  有人 NO → 全部 rollback，资源锁到此刻才释放\n[TCC]\n  Try 账户：冻结 30 → {余额=70, 冻结余额=30}\n  Try 优惠券失败 → 调 Cancel\n  Cancel 账户：解冻 30 → {余额=100, 冻结余额=0}\n[Saga]\n  扣库存 已提交\n  扣余额 已提交\n  发优惠券 失败，开始补偿\n  补偿：退回余额\n  补偿：加回库存\n[本地消息表]\n  本地事务：插入订单 + 插入 msg-1，一起提交\n  第 1 次投递超时，稍后重试\n  第 2 次投递超时，稍后重试\n  第 3 次投递成功，消费方发券\n  重复投递一次：去重，不重复发券" },
    quiz: [
      { code: "Saga 依次执行 A、B、C，C 失败了，补偿顺序是？", opts: ["补偿 A → 补偿 B","补偿 B → 补偿 A","补偿 A、B、C"], ans: 1, explain: "只补偿已经提交的步骤，而且按相反顺序，和撤销栈一样。" },
      { code: "TCC 中，Try 请求因网络丢失没执行，却收到了 Cancel，这叫什么？", opts: ["悬挂","空回滚","脏读"], ans: 1, explain: "空回滚：Cancel 要能识别没 Try 过，直接返回成功，不能报错。" },
      { code: "本地消息表为什么能保证\"订单成功了消息一定不丢\"？", opts: ["消息发了两次","订单和消息写在同一个本地数据库事务里","用了 2PC"], ans: 1, explain: "同一个本地事务，要么都写入要么都不写，之后靠定时任务重试投递。" },
      { code: "2PC 最大的问题是？", opts: ["不能保证一致性","准备阶段后一直锁着资源，协调者挂了参与者会卡住","必须写三个方法"], ans: 1, explain: "2PC 是同步阻塞的，性能差，协调者是单点。写三个方法是 TCC 的特点。" },
    ],
    recall: [
      ["2PC、TCC、Saga、本地消息表怎么选？","强一致低并发用 2PC / Seata AT；资金库存用 TCC；长流程用 Saga 补偿；下游一定能成功的用本地消息表或事务消息。"],
      ["TCC 的空回滚、幂等、悬挂分别是什么？","空回滚：没 Try 就 Cancel；幂等：Confirm / Cancel 重试结果一样；悬挂：Cancel 先到 Try 后到。靠事务控制表记录状态解决。"],
      ["RocketMQ 事务消息的流程？","先发半消息 → 执行本地事务 → 提交或回滚半消息；Broker 没收到结果就回查本地事务状态。"],
    ],
    task: "改造示例里的 <code>saga</code> 方法：让\"退回余额\"这个补偿动作第一次执行时失败，加上最多 3 次重试，3 次都失败就打印\"转人工处理\"。再给每个补偿动作加一个已执行标记，证明重复执行补偿不会多退钱。",
    ai: "我在学分布式事务。请给我一个真实场景：AI 知识库用户充值会员（扣支付 → 开通会员 → 加提问配额 → 发通知），让我选方案并说明每一步失败怎么办。我说完后你指出漏掉的失败场景，追问 TCC 的空回滚和悬挂，不要先给参考答案。",
  },

  221: {
    goal: "能对比 MySQL、Redis、Redisson、ZooKeeper 四种分布式锁，说出锁过期、误删、主从切换丢锁的解法",
    why: "多实例部署后 synchronized 管不住；\"Redis 锁过期了业务还没执行完怎么办\"几乎每场后端面试都会问",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>JVM</td><td>Java 虚拟机，一个 Java 进程，类比一个 Node 进程</td></tr><tr><td>synchronized</td><td>Java 关键字，同一时刻只让一个线程进代码块，只在本进程有效</td></tr><tr><td>ReentrantLock</td><td>JDK 提供的可重入锁对象，比 synchronized 多了超时等功能</td></tr><tr><td>GC 停顿</td><td>垃圾回收时程序整个暂停，长的能到秒级，锁可能趁机过期</td></tr><tr><td>RedLock</td><td>向 5 个独立 Redis 同时加锁，过半成功才算拿到锁</td></tr><tr><td>etcd revision</td><td>etcd 每次写入全局递增的版本号，可直接当 fencing token</td></tr></table>
<p><b>结论</b>：单机锁（synchronized、ReentrantLock）只管一个 JVM，服务部署多台就要用分布式锁。日常首选 <b>Redisson</b>；对正确性要求极高时用 <b>ZooKeeper / etcd + fencing token</b>，并且<b>数据库层还要有兜底约束</b>。</p>
<p>一把合格的分布式锁要满足：互斥、不会死锁（有过期时间）、只能自己释放、最好可重入、锁服务本身高可用。</p>
<table>
<tr><th>方案</th><th>做法</th><th>优点</th><th>缺点</th></tr>
<tr><td>MySQL</td><td>唯一索引插入一行，或 <code>SELECT ... FOR UPDATE</code></td><td>不用额外组件</td><td>性能差，没有自动过期</td></tr>
<tr><td>Redis 原生</td><td><code>SET key uuid NX PX 30000</code> + Lua 释放</td><td>快</td><td>续期、可重入要自己写；主从切换可能丢锁</td></tr>
<tr><td><b>Redisson</b></td><td>Hash 结构存"线程 ID → 重入次数"，看门狗自动续期</td><td>可重入、自动续期、开箱即用</td><td>仍有主从切换丢锁的问题</td></tr>
<tr><td>ZooKeeper</td><td>创建临时顺序节点，序号最小的拿到锁，其他人监听前一个节点</td><td>会话断开锁自动释放；没有惊群；CP 更可靠</td><td>性能比 Redis 低，要多维护一套集群</td></tr>
</table>
<p><b>示例代码</b>用逻辑时钟重现三个坑：</p>
<ul>
<li><b>不设过期</b>：持有者进程崩了，锁永远不释放。所以加锁和设过期时间必须是一条命令（<code>SET NX PX</code>），不能先 SETNX 再 EXPIRE。</li>
<li><b>误删别人的锁</b>：A 的业务跑了 31 秒，锁 30 秒就过期了，B 拿到锁；A 干完直接 DEL，删掉的是 B 的锁，C 又进来了。解法：value 存唯一标识，释放时用 Lua 脚本"先比较再删除"。</li>
<li><b>锁过期但业务没跑完</b>：Redisson 的看门狗每 10 秒（默认租期 30 秒的 1/3）把过期时间重置回 30 秒，持有者活着就一直续，进程挂了自然停止续期。注意：<b>调用 tryLock 时传了 leaseTime 就不会启用看门狗</b>。参数顺序是 <code>tryLock(waitTime, leaseTime, unit)</code>：第 1 个是最多等多久，第 2 个就是 leaseTime（锁多久自动过期）；只传两个参数 <code>tryLock(3, SECONDS)</code> 时表示只设等待时间、不设租期。</li>
</ul>
<pre>-- 释放锁的 Lua 脚本：比较和删除在 Redis 里一步完成
if redis.call('get', KEYS[1]) == ARGV[1] then
  return redis.call('del', KEYS[1])
else
  return 0
end</pre>
<pre>RLock lock = redissonClient.getLock("lock:quota:" + userId);
if (lock.tryLock(3, TimeUnit.SECONDS)) {   // 最多等 3 秒，不传 leaseTime 才有看门狗
    try { deductQuota(userId); }
    finally { if (lock.isHeldByCurrentThread()) lock.unlock(); }
}</pre>
<p><b>主从切换丢锁</b>：锁写到了 Redis 主节点，还没同步到从节点主节点就挂了，从节点升级为主，锁没了。RedLock 想用 5 个独立 Redis 多数派解决，但它依赖时钟，业界争议很大。更稳的思路是 <b>fencing token</b>：每次加锁拿一个递增编号，写数据时存储层拒绝比上次小的编号（示例最后一段）。A 因为 GC 停顿醒来，带着过期的 33 号去写库，会被拒绝。</p>
<p><b>高级回答的关键</b>：锁主要用来提高效率、减少冲突，<b>正确性最后要靠数据库</b>：唯一索引、<code>WHERE remain &gt; 0</code> 条件更新、乐观锁版本号。锁的粒度要细，按用户 ID 或订单 ID 加锁，不要一把全局锁。</p>
<p><b>面试这样答：</b>"分布式锁我一般用 Redisson。它底层是 SET NX 加过期时间，释放时用 Lua 比较 value 再删，防止误删别人的锁；锁过期业务还没跑完的问题靠看门狗，默认每 10 秒续期到 30 秒，前提是不传 leaseTime。Redis 主从切换可能丢锁，对正确性要求特别高的场景我会用 ZooKeeper 临时顺序节点，或者配合 fencing token。而且我不会只依赖锁，扣配额这种操作数据库里还会用条件更新兜底。"</p>`,
    code: { file: "LockDemo.java", verified: true, src: "import java.util.*;\n\n// 用逻辑时钟模拟 Redis 锁的三个坑：不设过期 → 死锁；误删别人的锁；锁过期了业务还没完（看门狗 + fencing token）\npublic class LockDemo {\n    static long now = 0; // 逻辑时间（毫秒），保证输出确定\n    record Entry(String owner, long expireAt) {}\n    static final Map<String, Entry> redis = new HashMap<>();\n\n    // SET key owner NX PX ttl：不存在或已过期才能加锁\n    static boolean setNx(String key, String owner, long ttl) {\n        Entry e = redis.get(key);\n        if (e != null && e.expireAt > now) return false;\n        redis.put(key, new Entry(owner, ttl < 0 ? Long.MAX_VALUE : now + ttl));\n        return true;\n    }\n    // 错误释放：不看是谁的锁，直接 DEL\n    static void unsafeDel(String key) { redis.remove(key); }\n    // 正确释放：Lua 脚本里\"比较 owner + 删除\"一步完成\n    static boolean safeDel(String key, String owner) {\n        Entry e = redis.get(key);\n        if (e != null && e.owner.equals(owner)) { redis.remove(key); return true; }\n        return false;\n    }\n    // 看门狗：持有者还活着，就每隔 ttl/3 把过期时间重置为 ttl\n    static void renew(String key, String owner, long ttl) {\n        Entry e = redis.get(key);\n        if (e != null && e.owner.equals(owner)) redis.put(key, new Entry(owner, now + ttl));\n    }\n\n    public static void main(String[] args) {\n        System.out.println(\"坑 1：不设过期\");\n        setNx(\"lock:order\", \"A\", -1);\n        now = 60_000; // A 进程崩了，一分钟过去\n        System.out.println(\"  B 抢锁：\" + setNx(\"lock:order\", \"B\", 30_000) + \"（A 崩溃，锁永远不释放）\");\n\n        redis.clear(); now = 0;\n        System.out.println(\"坑 2：锁过期后误删别人的锁\");\n        setNx(\"lock:order\", \"A\", 30_000);\n        now = 31_000; // A 的业务跑了 31 秒，锁已过期\n        System.out.println(\"  B 抢锁：\" + setNx(\"lock:order\", \"B\", 30_000));\n        unsafeDel(\"lock:order\"); // A 干完活直接 DEL\n        System.out.println(\"  A 直接 DEL 后，C 抢锁：\" + setNx(\"lock:order\", \"C\", 30_000) + \"（B、C 同时持有，锁失效）\");\n\n        redis.clear(); now = 0;\n        System.out.println(\"修复：owner 校验 + 看门狗续期\");\n        setNx(\"lock:order\", \"A\", 30_000);\n        for (now = 10_000; now <= 40_000; now += 10_000) renew(\"lock:order\", \"A\", 30_000); // 每 10 秒续一次\n        now = 45_000;\n        System.out.println(\"  45 秒时 B 抢锁：\" + setNx(\"lock:order\", \"B\", 30_000) + \"（A 一直在续期）\");\n        System.out.println(\"  B 误释放 A 的锁：\" + safeDel(\"lock:order\", \"B\"));\n        System.out.println(\"  A 释放自己的锁：\" + safeDel(\"lock:order\", \"A\"));\n\n        // fencing token：每次加锁发一个递增号，存储层只接受比上次更大的号（ZooKeeper 顺序节点 / etcd revision）\n        System.out.println(\"兜底：fencing token\");\n        long[] lastToken = {0};\n        Map<String, Long> tokens = new LinkedHashMap<>();\n        tokens.put(\"A（GC 停顿后醒来）\", 33L);\n        tokens.put(\"B（新持有者）\", 34L);\n        List<String> order = List.of(\"B（新持有者）\", \"A（GC 停顿后醒来）\"); // B 先写，A 的旧请求后到\n        for (String who : order) {\n            long t = tokens.get(who);\n            boolean ok = t > lastToken[0];\n            if (ok) lastToken[0] = t;\n            System.out.println(\"  \" + who + \" token=\" + t + \" 写库：\" + (ok ? \"接受\" : \"拒绝，token 过期\"));\n        }\n    }\n}", run: "java LockDemo.java", output: "坑 1：不设过期\n  B 抢锁：false（A 崩溃，锁永远不释放）\n坑 2：锁过期后误删别人的锁\n  B 抢锁：true\n  A 直接 DEL 后，C 抢锁：true（B、C 同时持有，锁失效）\n修复：owner 校验 + 看门狗续期\n  45 秒时 B 抢锁：false（A 一直在续期）\n  B 误释放 A 的锁：false\n  A 释放自己的锁：true\n兜底：fencing token\n  B（新持有者） token=34 写库：接受\n  A（GC 停顿后醒来） token=33 写库：拒绝，token 过期" },
    quiz: [
      { code: "SETNX lock 1\nEXPIRE lock 30\n// 这样加锁有什么问题？", opts: ["没有问题","两条命令不是原子的，SETNX 后进程崩了锁就永远不过期","EXPIRE 的单位错了"], ans: 1, explain: "要用一条命令 SET key value NX PX 30000，加锁和过期同时生效。" },
      { code: "Redisson 调用 lock.tryLock(3, 10, TimeUnit.SECONDS)，业务执行了 15 秒，会怎样？", opts: ["看门狗自动续期，没问题","传了 leaseTime=10 秒，不启用看门狗，锁 10 秒就过期","抛出异常"], ans: 1, explain: "看门狗只在没有指定租期时启用。指定了 leaseTime 就按它过期。" },
      { code: "ZooKeeper 分布式锁为什么每个节点只监听\"前一个\"节点？", opts: ["省内存","避免惊群：锁释放时只唤醒下一个，而不是所有等待者","ZooKeeper 只支持监听一个节点"], ans: 1, explain: "如果都监听锁节点本身，释放时所有客户端一起被唤醒去抢，造成羊群效应。" },
      { code: "为什么释放锁要用 Lua 脚本？", opts: ["Lua 更快","\"判断 value 是不是自己的\"和\"删除\"必须原子，否则中间锁可能过期被别人拿走","Redis 不支持 DEL 命令"], ans: 1, explain: "GET 和 DEL 分两步执行，中间锁过期、B 加锁成功，A 再 DEL 就删掉了 B 的锁。" },
    ],
    recall: [
      ["Redis 锁过期了业务还没执行完怎么办？","用 Redisson 看门狗，默认每 10 秒续期到 30 秒，持有者挂了自动停止续期；前提是不指定 leaseTime。"],
      ["怎么防止误删别人的锁？","value 存唯一标识（UUID + 线程 ID），释放时用 Lua 脚本先比较再删除。"],
      ["Redis 锁和 ZooKeeper 锁怎么选？","Redis 性能高，主从切换可能丢锁；ZooKeeper 是 CP，会话断开自动释放、无惊群，但性能低。正确性要求高就选 ZooKeeper，并用数据库约束兜底。"],
    ],
    task: "在 <code>LockDemo</code> 里实现可重入锁：value 改成 <code>owner + \":\" + 重入次数</code>，同一个 owner 再次加锁时次数 +1，释放时次数 -1，减到 0 才真正删除。测试：A 加锁 2 次、释放 1 次后 B 抢锁失败；A 再释放 1 次后 B 抢锁成功。",
    ai: "我今天学了分布式锁。请你扮演字节的面试官，从\"你项目里哪里用了分布式锁\"开始，连续追问：锁过期、误删、看门狗原理、主从切换丢锁、为什么还需要数据库兜底。一次只问一个问题，我答完你点评哪里说得不准确，不要提前给答案。",
  },

  222: {
    goal: "能手写一致性哈希加虚拟节点，用数字说明扩容时它比取模少搬多少数据",
    why: "缓存集群、分库分表扩容、网关按用户粘性路由都会用到；还常和 Redis Cluster 的哈希槽放在一起对比提问",
    theory: `
<p><b>结论</b>：取模分片 <code>hash(key) % N</code> 在 N 变化时几乎所有数据都要换位置；一致性哈希把机器和 key 都放到一个环上，<b>加一台机器只影响环上相邻的一段</b>；再加上<b>虚拟节点</b>解决分布不均。</p>
<p><b>示例代码</b>用 10000 个 key，从 3 台扩到 4 台，理想情况下只需要搬 1/4（25%）：</p>
<table>
<tr><th>方案</th><th>要搬的数据</th><th>扩容后分布（最多 / 最少）</th></tr>
<tr><td>取模</td><td>74.8%</td><td>2574 / 2429，均匀但几乎全搬</td></tr>
<tr><td>一致性哈希，每台 1 个点</td><td>30.2%</td><td>4399 / 811，非常不均</td></tr>
<tr><td>一致性哈希，每台 160 个虚拟点</td><td>20.2%</td><td>2977 / 2018，比较均匀</td></tr>
</table>
<p>3 到 4 台时取模要搬约 3/4 的 key，因为只有 hash 值模 3 和模 4 结果相同的 key 留在原地。虚拟节点那一行的 20.2% 是统计波动，量越大越接近 25%。另外一行输出说明<b>老机器之间没有互相搬数据</b>，所有迁移都是从老机器搬到新机器。</p>
<p><b>怎么实现</b>：</p>
<ul>
<li>哈希空间是 0 到 2^32-1 首尾相连的环。每台机器按 <code>机器名#编号</code> 算哈希，放 100～200 个虚拟点（Ketama 算法用 160 个）。</li>
<li>key 算出哈希后<b>顺时针</b>找第一个虚拟点，它属于哪台机器，key 就去哪台。Java 用 <code>TreeMap.ceilingEntry</code>，O(log n)；找不到就绕回 <code>firstEntry</code>。</li>
<li>哈希函数要分布均匀：示例用 MD5 取前 4 字节。<code>String.hashCode</code> 分布太差，不要直接用。</li>
<li>机器配置不同时，按权重分配虚拟点数量，配置高的放更多点。</li>
<li>有机器下线时，它的数据会分散到多台机器上，而不是全部压到下一台。</li>
</ul>
<p><b>Redis Cluster 用的不是一致性哈希</b>，这是常见追问。它用 <b>16384 个哈希槽</b>：<code>CRC16(key) % 16384</code> 算出槽号，槽再分配给节点。扩容时手动把一部分槽迁到新节点。好处是迁移范围可控、可以按槽做精细调度。</p>
<p><b>扩容的副作用</b>：被搬走的那 25% key 在新机器上一开始是缓存未命中，会直接打到数据库。缓存集群扩容要在低峰期做，或者提前预热。</p>
<p><b>用在哪</b>：Memcached 客户端分片、Nginx 的 <code>hash $key consistent</code>、Dubbo 的一致性哈希负载均衡（同一用户的请求总是落到同一台，方便利用本地缓存）。</p>
<p><b>和前端的对比</b>：TreeMap 顺时针找节点，相当于在排好序的数组上做二分查找，找第一个大于等于目标的元素。</p>
<p><b>面试这样答：</b>"取模分片在节点数变化时几乎要全量迁移，3 台扩到 4 台约 75% 的数据会换位置。一致性哈希把节点和 key 映射到 0 到 2^32 的环上，key 顺时针找第一个节点，扩容只影响新节点和它逆时针方向前一个节点之间那一段（这段 key 原本顺时针会找到下一个节点，现在先遇到新节点），理论上只搬 1/(N+1)。节点少时分布会很不均，所以每台物理机放一两百个虚拟节点。实现上用 TreeMap 的 ceilingEntry。另外 Redis Cluster 用的是 16384 个哈希槽，不是一致性哈希，迁移的是槽。"</p>`,
    code: { file: "ConsistentHash.java", verified: true, src: "import java.nio.charset.StandardCharsets;\nimport java.security.MessageDigest;\nimport java.util.*;\n\n// 对比：取模分片 vs 一致性哈希（有 / 无虚拟节点），加一台机器时要搬多少数据、分布是否均匀\npublic class ConsistentHash {\n    // MD5 取前 4 字节当 32 位哈希值：结果固定，分布均匀（Ketama 算法同款）\n    static long hash(String s) {\n        try {\n            byte[] d = MessageDigest.getInstance(\"MD5\").digest(s.getBytes(StandardCharsets.UTF_8));\n            return ((long) (d[3] & 0xFF) << 24) | ((d[2] & 0xFF) << 16) | ((d[1] & 0xFF) << 8) | (d[0] & 0xFF);\n        } catch (Exception e) { throw new RuntimeException(e); }\n    }\n\n    static class Ring {\n        final TreeMap<Long, String> ring = new TreeMap<>();\n        Ring(List<String> nodes, int vnodes) {\n            for (String n : nodes) for (int i = 0; i < vnodes; i++) ring.put(hash(n + \"#\" + i), n); // 每台机器在环上放 vnodes 个点\n        }\n        // 顺时针找第一个点，走到头就绕回起点\n        String route(String key) {\n            Map.Entry<Long, String> e = ring.ceilingEntry(hash(key));\n            return (e != null ? e : ring.firstEntry()).getValue();\n        }\n    }\n\n    static final int KEYS = 10000;\n\n    static String report(String title, java.util.function.Function<String, String> before, java.util.function.Function<String, String> after) {\n        int moved = 0;\n        Map<String, Integer> count = new TreeMap<>();\n        for (int i = 0; i < KEYS; i++) {\n            String k = \"user:\" + i;\n            if (!before.apply(k).equals(after.apply(k))) moved++;\n            count.merge(after.apply(k), 1, Integer::sum);\n        }\n        int max = Collections.max(count.values()), min = Collections.min(count.values());\n        return String.format(\"%s：迁移 %.1f%%，扩容后最多 %d / 最少 %d 个 key\", title, moved * 100.0 / KEYS, max, min);\n    }\n\n    public static void main(String[] args) {\n        List<String> three = List.of(\"cache-1\", \"cache-2\", \"cache-3\");\n        List<String> four = List.of(\"cache-1\", \"cache-2\", \"cache-3\", \"cache-4\");\n        System.out.println(\"10000 个 key，从 3 台扩到 4 台（理想迁移比例 25.0%）\");\n        // 取模：hash % N，N 一变几乎全部重新分配\n        System.out.println(report(\"取模 hash%N\", k -> three.get((int) (hash(k) % 3)), k -> four.get((int) (hash(k) % 4))));\n        Ring r1 = new Ring(three, 1), r1b = new Ring(four, 1);\n        System.out.println(report(\"一致性哈希 1 点\", r1::route, r1b::route));\n        Ring r2 = new Ring(three, 160), r2b = new Ring(four, 160);\n        System.out.println(report(\"虚拟节点 160 点\", r2::route, r2b::route));\n        // 只从老机器搬到新机器，老机器之间不互相搬\n        int wrong = 0;\n        for (int i = 0; i < KEYS; i++) {\n            String k = \"user:\" + i, a = r2.route(k), b = r2b.route(k);\n            if (!a.equals(b) && !b.equals(\"cache-4\")) wrong++;\n        }\n        System.out.println(\"老机器之间互相搬的 key：\" + wrong);\n        for (int i = 0; ; i++) { // 找第一个被搬走的 key 看看去哪了\n            String k = \"user:\" + i;\n            if (!r2.route(k).equals(r2b.route(k))) { System.out.println(k + \"：\" + r2.route(k) + \" → \" + r2b.route(k)); break; }\n        }\n    }\n}", run: "java ConsistentHash.java", output: "10000 个 key，从 3 台扩到 4 台（理想迁移比例 25.0%）\n取模 hash%N：迁移 74.8%，扩容后最多 2574 / 最少 2429 个 key\n一致性哈希 1 点：迁移 30.2%，扩容后最多 4399 / 最少 811 个 key\n虚拟节点 160 点：迁移 20.2%，扩容后最多 2977 / 最少 2018 个 key\n老机器之间互相搬的 key：0\nuser:0：cache-2 → cache-4" },
    quiz: [
      { code: "用 hash % N 分片，从 3 台扩到 4 台，大约多少比例的 key 要换机器？", opts: ["25%","约 75%","100%"], ans: 1, explain: "只有模 3 和模 4 结果相同的 key 不动，大约只有 1/4。示例实测 74.8%。" },
      { code: "一致性哈希为什么要加虚拟节点？", opts: ["让哈希计算更快","节点少时在环上分布不均，虚拟节点让数据和下线后的压力都更均匀","为了支持更多 key"], ans: 1, explain: "示例中每台 1 个点时最多 4399、最少 811 个 key，加到 160 个点后变成 2977 / 2018。" },
      { code: "Redis Cluster 怎么决定 key 放在哪个节点？", opts: ["一致性哈希环","CRC16(key) % 16384 算出哈希槽，槽再分配给节点","随机分配"], ans: 1, explain: "Redis Cluster 用固定 16384 个槽，扩容迁移的是槽。" },
      { code: "Java 里实现\"顺时针找第一个节点\"最合适的数据结构是？", opts: ["HashMap","TreeMap 的 ceilingEntry","ArrayList 线性扫描"], ans: 1, explain: "TreeMap 是红黑树，ceilingEntry 返回大于等于给定值的最小键，O(log n)。" },
    ],
    recall: [
      ["一致性哈希解决了什么问题？","节点增减时只迁移环上相邻一段数据（约 1/(N+1)），而取模要几乎全量迁移。"],
      ["虚拟节点的作用？","每台物理机在环上放上百个点，让数据分布均匀，节点下线时压力分散到多台。"],
      ["Redis Cluster 用一致性哈希吗？","不用，用 16384 个哈希槽：CRC16(key) % 16384，扩容时迁移槽。"],
    ],
    task: "在 <code>ConsistentHash</code> 里加一个\"下线 cache-2\"的实验：对比下线前后，统计 cache-2 原来的 key 分别被分到了哪几台机器、各多少个。分别用 1 个点和 160 个虚拟点各跑一次，写一句话说明为什么虚拟节点能防止\"一台挂了把下一台压垮\"。",
    ai: "我今天学了一致性哈希。请出 3 道递进的面试题：先问原理，再问虚拟节点数量怎么定，最后问 Redis Cluster 为什么用哈希槽而不是一致性哈希。一次一道，我答完你再点评和追问，不要先给答案。",
  },

  223: {
    goal: "项目日 M32：给知识库加上幂等 Token、上传去重和 Redisson 分布式锁，并用并发测试证明不会重复",
    why: "重复提交、重复扣费是线上最常见的事故；能拿出\"100 并发只成功 50 次\"的测试截图，面试讲分布式锁就有了真实证据",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>幂等 Token</td><td>本课第 2 步的一次性随机串（Idempotency-Key），用来防重复提交</td></tr><tr><td>大模型 Token</td><td>大模型按字词计费的用量单位，和幂等 Token 毫无关系</td></tr><tr><td>ExecutorService</td><td>Java 线程池，提交任务给它跑，类似前端的任务队列 + worker</td></tr><tr><td>CountDownLatch</td><td>倒数计数器，减到 0 时放行等待的线程，类似 Promise.all</td></tr><tr><td>AtomicInteger</td><td>线程安全的整数，自增不会被并发打乱</td></tr><tr><td>ConcurrentHashMap</td><td>线程安全的 HashMap，多线程同时读写不出错</td></tr><tr><td>Thread.onSpinWait</td><td>告诉 CPU"我在空转等待"，循环等待时更省资源</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>。目标：防止三类重复，<b>重复上传、重复提交、并发超扣提问配额</b>。先跑一遍示例代码，看清三种手段各自防什么，再按步骤落到项目里。</p>
<p><b>注意两种 Token</b>：今天的"幂等 Token"是防重复提交的一次性随机串；"浪费 Token"里的 Token 是大模型按字数计费的用量单位。下文凡是说大模型的都会写全"大模型 Token"。</p>
<p><b>第 1 步：列出要保护的接口（15 分钟）</b>。幂等的定义：同一个操作执行一次和执行多次，结果一样。查询和删除天然幂等；"创建订单""扣配额""上传文档"不是。在 README 里列一张表：接口、重复来源（用户连点、前端重试、网关重试、MQ 重投）、用什么手段防。</p>
<p><b>第 2 步：幂等 Token（40 分钟）</b>。前端进入表单页先调 <code>GET /api/idem-token</code>，后端生成 UUID 存进 Redis（过期 10 分钟）；提交时放在请求头 <code>Idempotency-Key</code>。后端写一个 <code>@Idempotent</code> 注解 + 拦截器，用 <b>DEL 的返回值</b>判断：删成功说明是第一次，删失败直接返回"请勿重复提交"。坑：先 GET 判断再 DEL 不是原子的，两个请求可能同时通过。</p>
<pre>Boolean first = redisTemplate.delete("idem:" + token); // DEL 是原子的
if (!Boolean.TRUE.equals(first)) throw new BizException(409, "请勿重复提交");</pre>
<p><b>第 3 步：上传去重（20 分钟）</b>。前端用 Web Crypto 算文件 SHA-256（这是你的前端优势），后端 <code>documents</code> 表加唯一索引 <code>(user_id, sha256)</code>。插入时捕获 <code>DuplicateKeyException</code>，直接返回已有文档。坑：不要"先查有没有再插入"，并发时两个请求都会查到没有。</p>
<p><b>第 4 步：Redisson 锁保护配额（40 分钟）</b>。引入 <code>redisson-spring-boot-starter</code>，锁的 key 是 <code>lock:quota:{userId}</code>，按用户加锁而不是全局锁。<code>tryLock(3, TimeUnit.SECONDS)</code> 不传 leaseTime，让看门狗续期。坑：<b>锁要包在事务外面</b>。如果在 <code>@Transactional</code> 方法里面加锁，锁释放时事务还没提交，下一个请求读到的还是旧配额。时间线：A 加锁 → A 扣减（事务未提交）→ A 释放锁 → B 加锁读配额，读到 A 提交前的旧值 → A 提交。示例代码只模拟锁和配额、没有模拟事务，这个坑要在项目里用 <code>@Transactional</code> 方法外层加锁来避免。</p>
<pre>spring:
  data:
    redis:
      host: localhost
      port: 6379
      password: &#36;{REDIS_PASSWORD}</pre>
<p><b>第 5 步：数据库兜底（15 分钟）</b>。扣减 SQL 写成 <code>UPDATE user_quota SET remain = remain - 1 WHERE user_id = ? AND remain &gt; 0</code>，影响行数为 0 就是配额不足。单这一条 SQL 就能防超扣；锁用来保护"检查配额 → 调大模型 → 扣减"这种多步流程，避免同一用户并发调模型白白浪费大模型 Token（也就是钱）。</p>
<p><b>第 6 步：并发测试（30 分钟）</b>。JUnit 里用线程池 + <code>CountDownLatch</code> 让 100 个线程同时扣配额（初始 50），断言成功 50 次、剩余 0；再让 20 个线程带同一个 token 提交，断言只成功 1 次。和示例代码的输出对照。</p>
<p><b>第 7 步：验证看门狗（15 分钟）</b>。在加锁后的业务里 sleep 40 秒，另开终端执行 <code>redis-cli TTL lock:quota:1001</code>，能看到 TTL 降到 20 左右又跳回 30。截图放进 README。</p>
<p><b>第 8 步：写面试讲法（10 分钟）</b>。按"场景 → 方案 → 坑 → 测试数据"写 4 句话，参考下面的回忆卡。</p>`,
    code: { file: "IdempotentDemo.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\nimport java.util.concurrent.atomic.*;\n\n// M32 原理验证：幂等 Token 防重复提交 + 分布式锁防超扣配额 + 唯一键防重复上传\n// 用 ConcurrentHashMap 模拟 Redis：remove ≈ DEL（原子），putIfAbsent ≈ SET NX\npublic class IdempotentDemo {\n    static final ConcurrentHashMap<String, String> redis = new ConcurrentHashMap<>();\n\n    // 1) 幂等 Token：进页面先领 token，提交时原子删除，删成功的那一次才执行业务\n    static String issueToken(String user) { String t = \"idem:\" + user + \":1\"; redis.put(t, \"1\"); return t; }\n    static boolean consumeToken(String t) { return redis.remove(t) != null; }\n\n    // 2) 分布式锁：SET NX 抢锁，value 存持有者，释放时比较 owner 再删\n    static boolean tryLock(String key, String owner) { return redis.putIfAbsent(key, owner) == null; }\n    static void unlock(String key, String owner) { redis.remove(key, owner); }\n\n    static int quota = 50; // 用户本月剩余提问配额，故意不用原子类，靠锁保护\n\n    static void runConcurrently(int n, Runnable task) throws InterruptedException {\n        ExecutorService pool = Executors.newFixedThreadPool(16);\n        CountDownLatch start = new CountDownLatch(1), done = new CountDownLatch(n);\n        for (int i = 0; i < n; i++) pool.submit(() -> {\n            try { start.await(); task.run(); } catch (InterruptedException ignored) { } finally { done.countDown(); }\n        });\n        start.countDown(); // 所有线程同时起跑，制造并发\n        done.await();\n        pool.shutdown();\n    }\n\n    public static void main(String[] args) throws InterruptedException {\n        // 场景 1：用户狂点 20 次\"提交\"，带的是同一个 token\n        String token = issueToken(\"bear\");\n        AtomicInteger created = new AtomicInteger(), rejected = new AtomicInteger();\n        runConcurrently(20, () -> { if (consumeToken(token)) created.incrementAndGet(); else rejected.incrementAndGet(); });\n        System.out.println(\"重复提交 20 次：创建订单 \" + created + \" 次，拦截 \" + rejected + \" 次\");\n\n        // 场景 2：100 个请求同时扣配额，配额只有 50\n        AtomicInteger ok = new AtomicInteger(), fail = new AtomicInteger(), seq = new AtomicInteger();\n        runConcurrently(100, () -> {\n            String owner = \"req-\" + seq.incrementAndGet();\n            while (!tryLock(\"lock:quota:bear\", owner)) Thread.onSpinWait(); // 真实场景用 Redisson tryLock(等待时间, 租期)\n            try {\n                if (quota > 0) { quota--; ok.incrementAndGet(); } else fail.incrementAndGet();\n            } finally { unlock(\"lock:quota:bear\", owner); }\n        });\n        System.out.println(\"并发扣配额 100 次：成功 \" + ok + \"，配额不足 \" + fail + \"，剩余 \" + quota);\n\n        // 场景 3：同一文件上传 5 次，用文件哈希做唯一键（数据库唯一索引的效果）\n        Set<String> uploaded = ConcurrentHashMap.newKeySet();\n        AtomicInteger stored = new AtomicInteger();\n        runConcurrently(5, () -> { if (uploaded.add(\"sha256:abc123\")) stored.incrementAndGet(); });\n        System.out.println(\"同一文件上传 5 次：实际入库 \" + stored + \" 次\");\n        System.out.println(\"锁已释放：\" + !redis.containsKey(\"lock:quota:bear\"));\n    }\n}", run: "java IdempotentDemo.java", output: "重复提交 20 次：创建订单 1 次，拦截 19 次\n并发扣配额 100 次：成功 50，配额不足 50，剩余 0\n同一文件上传 5 次：实际入库 1 次\n锁已释放：true" },
    quiz: [
      { code: "幂等 Token 校验写成：if (redis.get(token) != null) { redis.del(token); 执行业务; }\n有什么问题？", opts: ["没有问题","GET 和 DEL 不是原子的，两个并发请求可能都通过判断","token 会泄露"], ans: 1, explain: "直接用 DEL 的返回值判断，或用 Lua 脚本把判断和删除合成一步。" },
      { code: "在 @Transactional 方法内部加锁、finally 里释放，会出什么问题？", opts: ["不会有问题","锁先释放、事务后提交，下一个请求读到未提交前的旧数据","锁永远不会释放"], ans: 1, explain: "锁要放在事务的外层，等事务提交后再释放。" },
      { code: "已经有 UPDATE ... WHERE remain > 0 条件更新了，为什么还要加分布式锁？", opts: ["完全没必要加","条件更新只保护扣减这一步；锁保护\"检查 → 调大模型 → 扣减\"整个流程，避免并发调模型浪费大模型 Token（费用）","因为 SQL 不可靠"], ans: 1, explain: "数据库约束保正确性，锁减少无效的并发工作。两者是配合关系。" },
    ],
    recall: [
      ["接口幂等有哪些做法？","幂等 Token（DEL 原子判断）、数据库唯一索引、条件更新 / 乐观锁版本号、状态机（只允许从指定状态流转）。"],
      ["项目里分布式锁怎么讲？","按用户 ID 加 Redisson 锁保护扣配额流程，不传 leaseTime 让看门狗续期，锁包在事务外层；数据库条件更新兜底；100 并发测试成功次数等于配额。"],
    ],
    task: "① 按第 1～7 步实现幂等 Token、上传去重、Redisson 锁和条件更新 ② 并发测试截图：20 次重复提交只成功 1 次，100 并发扣配额只成功 50 次 ③ 看门狗 TTL 续期截图 ④ README 写清接口保护表和面试讲法。⑤ 到\"项目\"页填仓库链接，勾选 M32 的验收标准。",
    ai: "我在 AI 知识库项目里实现了幂等 Token、上传去重和 Redisson 分布式锁（粘贴代码和并发测试结果）。请按大厂 Code Review 标准检查：锁和事务的顺序、锁粒度、异常时 token 是否该恢复、看门狗是否生效、测试能否真的证明不重复。只指出问题和原因，不要直接给改好的代码。",
  },

  224: {
    goal: "闭卷复盘第 32 周：把 CAP、分布式 ID、分布式事务、分布式锁、一致性哈希串成一张图，能连续回答追问",
    why: "分布式这一块题目之间是连着问的（锁 → 幂等 → 事务 → 一致性），只会单点背诵扛不住面试官连续追问",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷画出本周知识地图：CAP / BASE、5 种 ID 方案、4 种事务方案、4 种锁方案、一致性哈希和哈希槽。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 218～223 天找出漏掉和答错的，重点核对数字：41 / 10 / 12 位、看门狗 30 秒和 10 秒、16384 个槽。</li>
<li><b>30 分钟</b>：到"面试"页做一轮<b>系统设计</b>模拟面试（题目可以选"设计一个秒杀扣库存"），时间够再做一轮 <b>Java 后端八股</b>，专问分布式锁和分布式事务。</li>
<li><b>5 分钟</b>：把错题记进错题本，规划下周（微服务）。</li>
</ol>
<table>
<tr><th>知识点</th><th>一句话</th><th>最常见追问</th></tr>
<tr><td>CAP / BASE</td><td>分区时 C 和 A 二选一；BASE 是 AP 的落地方法</td><td>ZooKeeper 和 Nacos 各是什么</td></tr>
<tr><td>分布式 ID</td><td>雪花 = 时间戳 + 机器号 + 序列号</td><td>时钟回拨、前端精度丢失</td></tr>
<tr><td>分布式事务</td><td>2PC 强一致，TCC 预留，Saga 补偿，消息表重试</td><td>TCC 空回滚和悬挂</td></tr>
<tr><td>分布式锁</td><td>SET NX PX + Lua 释放 + 看门狗续期</td><td>主从切换丢锁、fencing token</td></tr>
<tr><td>一致性哈希</td><td>环 + 顺时针找节点 + 虚拟节点；新节点只接管它和逆时针方向前一个节点之间的 key</td><td>Redis Cluster 为什么用哈希槽</td></tr>
<tr><td>幂等（M32）</td><td>Token、唯一索引、条件更新、状态机</td><td>锁和事务谁在外层</td></tr>
</table>
<p><b>本周的主线</b>：分布式的根本问题是"网络不可靠、时钟不可靠、进程会挂"。CAP 讲网络断了怎么办，雪花 ID 怕时钟回拨，分布式锁怕进程挂和锁过期，分布式事务怕某一步失败，最后都要靠<b>幂等 + 重试 + 兜底约束</b>收场。</p>`,
    quiz: [
      { code: "注册中心挂了一半节点，仍然要求能注册和发现服务，应该选哪类？", opts: ["CP，比如 ZooKeeper","AP，比如 Nacos 临时实例或 Eureka","都不行"], ans: 1, explain: "服务发现宁可拿到旧地址也要可用，所以多数选 AP。" },
      { code: "雪花 ID 中 41 位时间戳的单位和可用年限是？", opts: ["秒，约 69 年","毫秒，约 69 年","毫秒，约 690 年"], ans: 1, explain: "2^41 毫秒 ≈ 69.7 年，所以要自定义一个较近的起始纪元。" },
      { code: "下单后要给用户发优惠券，下游一定能成功，最合适的方案是？", opts: ["2PC","本地消息表或 RocketMQ 事务消息","TCC"], ans: 1, explain: "只需要最终一致，而且不需要回滚，用可靠消息 + 消费方幂等最简单。" },
      { code: "Redisson 看门狗默认多久续期一次，续到多少？", opts: ["每 30 秒续到 60 秒","每 10 秒续到 30 秒","每 1 秒续到 10 秒"], ans: 1, explain: "默认租期 30 秒，每隔 1/3 租期（10 秒）续期一次。" },
      { code: "一致性哈希中，加入一台新机器后，哪些 key 会迁移？", opts: ["所有 key","新节点和逆时针方向前一个节点之间那一段的 key","随机一半的 key"], ans: 1, explain: "只有落在新节点\"负责区间\"内的 key 换到新机器，老机器之间不互相搬。" },
      { code: "同一个文件被并发上传 5 次，下面哪种做法最可靠？", opts: ["先查有没有，没有再插入","(user_id, sha256) 唯一索引，插入冲突时返回已有记录","前端按钮加防抖就够了"], ans: 1, explain: "先查后插有并发窗口；前端防抖挡不住重试和多端。唯一索引由数据库保证。" },
    ],
    recall: [
      ["用一句话串起本周内容","网络、时钟、进程都不可靠：CAP 管网络分区，雪花 ID 怕时钟回拨，锁怕进程挂和过期，事务怕某步失败，最后都靠幂等 + 重试 + 数据库约束兜底。"],
      ["本周最容易答错的 3 个点？","TCC 空回滚和悬挂的区别、传了 leaseTime 看门狗不生效、Redis Cluster 用的是哈希槽。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week32-review.md</code> 写周复盘：① 画出本周知识地图（可以用上面的表扩展）② 周测和模拟面试里答错的点及原因 ③ 用 5 句话讲清 M32 的幂等和分布式锁方案，带上并发测试数据 ④ 下周目标。push 到 GitHub。",
    ai: "请你扮演阿里的后端面试官，围绕\"分布式\"做一场 20 分钟的模拟面试。从我的项目切入：\"你的 AI 知识库怎么防止并发超扣提问配额？\"然后按 分布式锁 → 锁过期 → 主从切换丢锁 → 幂等 → 分布式事务 → CAP 的顺序追问。一次只问一个问题，等我回答后点评，最后按 1～5 分给每个知识点打分并指出最薄弱的两个。",
  },

  225: {
    goal: "能判断一个系统该不该拆、按什么拆，并用\"数据归属、循环依赖、调用链深度\"三条检查一个拆分方案",
    why: "面试问微服务，第一问往往是\"你们为什么拆、怎么拆的\"；拆错了比不拆更糟，会变成\"分布式单体\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>DDD</td><td>领域驱动设计：先按业务概念划边界，再决定代码和服务怎么拆</td></tr><tr><td>限界上下文</td><td>DDD 里一块业务边界，同一个词在边界内含义唯一</td></tr><tr><td>JWT</td><td>登录后签发的带签名令牌，服务端验签就知道你是谁，不用查会话</td></tr><tr><td>限流 / 熔断</td><td>限流是限制每秒请求数；熔断是下游故障时暂时不调它；第 229 天细讲</td></tr><tr><td>宽表</td><td>把多张表常用字段冗余进一张大表，查询不用 join</td></tr><tr><td>qiankun</td><td>蚂蚁开源的微前端框架，把多个前端应用拼进一个页面</td></tr></table>
<p><b>结论</b>：拆服务的理由是<b>团队太大互相阻塞、模块需要独立发布或独立扩容</b>，不是因为微服务时髦。推荐路线：单体 → 模块化单体（包和数据先分清）→ 按业务能力拆成服务。</p>
<p><b>拆分原则</b>：</p>
<ul>
<li><b>按业务能力 / 限界上下文拆</b>（DDD）：用户、文档、问答、计费各是一块，同一个词在不同上下文含义不同（"订单"在计费里是账单，在问答里不存在）。</li>
<li><b>数据自治</b>：每个服务有自己的库，别的服务只能调接口或订阅消息，不能直接读写它的表。一张表被两个服务写，拆了等于没拆。</li>
<li><b>高内聚低耦合</b>：经常一起改的代码放在一个服务里。如果改一个需求总要同时发布三个服务，说明拆错了。</li>
<li><b>没有循环依赖</b>：A 调 B、B 又调 A，两个服务就没法独立发布。解法是抽出公共部分，或把一个方向改成发消息。</li>
<li><b>同步调用链别太深</b>：每个服务可用性 99.9%，同步串 5 个，整体只剩约 99.5%。能异步的用 MQ。</li>
<li><b>康威定律</b>：系统结构会长得像组织结构。一个服务最好由一个小团队负责（"两个披萨团队"）。</li>
</ul>
<p><b>示例代码</b>给两个方案做体检：方案 A 按技术层拆，查出 3 个问题：quota 表被两个服务同时写、订单服务和 AI 服务循环依赖、从网关出发同步调用 4 层；方案 B 按业务能力拆，配额只归计费服务，AI 服务单向调用计费和用户服务，全部通过。</p>
<table>
<tr><th>反模式</th><th>表现</th></tr>
<tr><td>分布式单体</td><td>拆成了多个服务，但必须一起发布、一起回滚</td></tr>
<tr><td>按技术层拆</td><td>controller、service、dao 各拆一个服务，每个请求都跨网络</td></tr>
<tr><td>共享数据库</td><td>多个服务读写同一批表，改表结构要所有人一起改</td></tr>
<tr><td>拆得过细</td><td>一个服务只有一两个接口，运维成本远超收益</td></tr>
</table>
<p><b>拆了以后的代价</b>：分布式事务、链路追踪、接口版本管理、部署运维、跨服务没法 join（要冗余数据或做宽表）。所以小团队、业务还在快速变化时，模块化单体往往更合适。</p>
<p><b>你的 AI 知识库可以这样拆</b>：网关 → 用户服务（注册登录、JWT）、文档服务（上传、切片、向量化，CPU 重，要单独扩容）、问答服务（检索 + 调大模型，要限流熔断）、计费服务（配额、充值）。文档入库完成后发 MQ 消息通知问答服务，而不是同步调用。</p>
<p><b>和前端的对比</b>：微前端（qiankun、Module Federation）也是康威定律的产物，代价也一样：共享依赖、应用间通信、样式隔离。</p>
<p><b>面试这样答：</b>"我拆服务先看动机：团队规模和独立发布、独立扩容的需求，没有这些就先做模块化单体。拆的时候按业务能力和限界上下文拆，每个服务独占自己的数据，别人只能走接口或消息。拆完我会检查三件事：有没有表被多个服务写，有没有循环依赖，同步调用链是不是太深。以我的知识库为例，文档入库是 CPU 密集需要单独扩容，问答依赖外部大模型需要单独限流熔断，所以这两块先拆出来，配额统一归计费服务管。"</p>`,
    code: { file: "SplitCheck.java", verified: true, src: "import java.util.*;\n\n// 拆分方案体检：每张表只能归一个服务写（数据自治）、服务之间不能循环依赖、同步调用链不能太深\npublic class SplitCheck {\n    record Plan(String name, Map<String, List<String>> writes, Map<String, List<String>> calls) {}\n\n    static List<String> check(Plan p) {\n        List<String> issues = new ArrayList<>();\n        // 1. 数据归属：一张表被多个服务写 = 共享数据库，拆了等于没拆\n        Map<String, List<String>> owners = new TreeMap<>();\n        new TreeMap<>(p.writes).forEach((svc, tables) -> tables.forEach(t -> owners.computeIfAbsent(t, k -> new ArrayList<>()).add(svc)));\n        owners.forEach((t, svcs) -> { if (svcs.size() > 1) issues.add(\"表 \" + t + \" 被 \" + svcs + \" 同时写\"); });\n        // 2. 循环依赖：DFS 找环，有环就没法独立发布\n        Set<String> visiting = new HashSet<>(), visited = new HashSet<>();\n        for (String s : new TreeSet<>(p.calls.keySet())) dfs(s, p.calls, visiting, visited, new ArrayDeque<>(), issues);\n        // 3. 调用链深度：同步链路越长，可用性越差（每跳 99.9% 时 5 跳只剩约 99.5%）\n        for (String s : new TreeSet<>(p.calls.keySet())) {\n            int d = depth(s, p.calls, new HashSet<>());\n            if (d > 3) issues.add(\"从 \" + s + \" 出发同步调用 \" + d + \" 层\");\n        }\n        return issues;\n    }\n\n    static void dfs(String s, Map<String, List<String>> g, Set<String> visiting, Set<String> visited, Deque<String> path, List<String> issues) {\n        if (visited.contains(s)) return;\n        if (visiting.contains(s)) {\n            List<String> cycle = new ArrayList<>(path); Collections.reverse(cycle);\n            issues.add(\"循环依赖：\" + String.join(\" → \", cycle.subList(cycle.indexOf(s), cycle.size())) + \" → \" + s);\n            return;\n        }\n        visiting.add(s); path.push(s);\n        for (String n : g.getOrDefault(s, List.of())) dfs(n, g, visiting, visited, path, issues);\n        path.pop(); visiting.remove(s); visited.add(s);\n    }\n\n    static int depth(String s, Map<String, List<String>> g, Set<String> seen) {\n        if (!seen.add(s)) return 0; // 遇到环就停，环已经在上面报过\n        int max = 0;\n        for (String n : g.getOrDefault(s, List.of())) max = Math.max(max, depth(n, g, new HashSet<>(seen)));\n        return max + 1;\n    }\n\n    public static void main(String[] args) {\n        // 方案 A：按技术分层拆（错误示范）\n        Plan a = new Plan(\"按技术分层拆\",\n            Map.of(\"用户服务\", List.of(\"user\"), \"订单服务\", List.of(\"order\", \"quota\"), \"AI 服务\", List.of(\"quota\", \"chat_log\")),\n            Map.of(\"网关\", List.of(\"订单服务\"), \"订单服务\", List.of(\"AI 服务\"), \"AI 服务\", List.of(\"用户服务\", \"订单服务\"), \"用户服务\", List.of()));\n        // 方案 B：按业务能力拆，配额归计费服务，AI 服务通过 MQ 异步上报用量\n        Plan b = new Plan(\"按业务能力拆\",\n            Map.of(\"用户服务\", List.of(\"user\"), \"计费服务\", List.of(\"quota\", \"order\"), \"AI 服务\", List.of(\"chat_log\")),\n            Map.of(\"网关\", List.of(\"AI 服务\"), \"AI 服务\", List.of(\"计费服务\", \"用户服务\"), \"计费服务\", List.of(), \"用户服务\", List.of()));\n        for (Plan p : List.of(a, b)) {\n            List<String> issues = check(p);\n            System.out.println(p.name() + \"：\" + (issues.isEmpty() ? \"通过\" : issues.size() + \" 个问题\"));\n            issues.forEach(i -> System.out.println(\"  - \" + i));\n        }\n    }\n}", run: "java SplitCheck.java", output: "按技术分层拆：3 个问题\n  - 表 quota 被 [AI 服务, 订单服务] 同时写\n  - 循环依赖：AI 服务 → 订单服务 → AI 服务\n  - 从 网关 出发同步调用 4 层\n按业务能力拆：通过" },
    quiz: [
      { code: "订单服务和 AI 服务都直接 UPDATE quota 表，这属于哪种问题？", opts: ["循环依赖","共享数据库，违反数据自治","调用链太深"], ans: 1, explain: "一张表只能归一个服务写，其他服务通过接口或消息来改。" },
      { code: "每个服务可用性 99.9%，同步串联 5 个服务，整体可用性大约是？", opts: ["99.9%","约 99.5%","约 95%"], ans: 1, explain: "0.999 的 5 次方约等于 0.995，串得越多越低。" },
      { code: "改一个需求每次都要同时发布 3 个服务，说明什么？", opts: ["服务拆得很好","可能拆成了分布式单体，经常一起改的代码被拆散了","要再多拆几个服务"], ans: 1, explain: "高内聚原则：经常一起变化的代码应该放在同一个服务里。" },
      { code: "什么情况下最不建议马上拆微服务？", opts: ["团队 5 个人，业务方向每周都在变","团队 80 人，经常互相阻塞发布","某个模块要单独扩容到 50 台"], ans: 0, explain: "小团队、业务不稳定时，拆分的代价大于收益，先做模块化单体。" },
    ],
    recall: [
      ["服务拆分的原则？","按业务能力 / 限界上下文拆；数据自治；高内聚低耦合；无循环依赖；同步调用链要短。"],
      ["什么是分布式单体？","拆成了多个服务，却必须一起发布、共享数据库，既有分布式的复杂度又没有独立性。"],
      ["康威定律是什么？","系统的架构会反映组织的沟通结构，服务边界最好和团队边界对齐。"],
    ],
    task: "在 <code>SplitCheck</code> 里加第 4 条检查：一个服务被超过 3 个服务同步依赖时，提示\"核心服务，要重点做高可用\"。然后按今天讲的思路，把你的 AI 知识库画成方案 C（至少 4 个服务），写进 main 里跑一遍体检，直到全部通过。",
    ai: "我是前端转全栈，正在把 AI 知识库从单体拆成微服务。我会描述我的拆分方案（服务列表、各自的表、调用关系）。请你扮演架构评审：指出数据归属、循环依赖、同步调用过深、拆得过细的问题，并追问\"为什么这个模块值得单独拆\"。只提问和指出问题，不要直接给你的拆分方案。",
  },

  226: {
    goal: "能讲清服务注册、心跳、健康检查剔除的完整流程，以及配置中心怎么做到改配置不重启",
    why: "Nacos 是国内微服务的标配；\"服务下线了消费方多久能感知\"\"配置怎么动态刷新\"是阿里系面试常问",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>CAP / AP / CP</td><td>AP 断网时保可用，CP 断网时保一致；见第 218 天</td></tr><tr><td>元数据</td><td>描述实例的附加信息，比如版本号、机房、权重</td></tr><tr><td>gRPC</td><td>Google 的高性能 RPC 框架，基于 HTTP/2 长连接</td></tr><tr><td>MD5</td><td>把任意内容算成一串固定长度指纹，内容变指纹就变</td></tr><tr><td>Bean</td><td>Spring 容器创建和管理的对象，类似依赖注入容器里的实例</td></tr><tr><td>Spring Cloud Alibaba</td><td>阿里的一套微服务组件，Nacos、Sentinel 都在里面</td></tr></table>
<p><b>结论</b>：注册中心解决"服务地址会变"的问题，扩缩容、重启都会换 IP，消费方不能写死地址。配置中心解决"改配置要重新发版"的问题。<b>Nacos</b> 两样都做。</p>
<p><b>注册发现的流程</b>：</p>
<ol>
<li>服务启动时把自己的 IP、端口、元数据注册到 Nacos。</li>
<li>临时实例每 5 秒发一次心跳。</li>
<li>服务端 15 秒没收到心跳就标记为不健康，30 秒没收到就直接删除。（这组 5 / 15 / 30 秒是 Nacos 1.x HTTP 心跳的默认规则，面试最常问，本课题目都按它算。）</li>
<li>消费方订阅服务列表，缓存在本地。即使 Nacos 整个挂了，消费方还能用本地缓存的地址继续调用。</li>
</ol>
<p><b>示例代码</b>按这个规则跑：10.0.0.2 注册后就宕机，t=20 秒时它从健康列表里消失（超过 15 秒），t=35 秒时从注册表里删除（超过 30 秒）。也就是说，宕机后要<b>超过 15 秒</b>才从健康列表消失（示例里 t=20 秒才看不到），再加上消费方本地缓存更新的延迟，大约 <b>15～20 秒</b>内消费方还可能调到它，这段时间要靠<b>超时 + 重试其他实例</b>兜底（第 228 天）。Nacos 2.x 改用 gRPC 长连接，连接断开就能立刻感知，比 HTTP 心跳快得多。</p>
<table>
<tr><th></th><th>Nacos</th><th>Eureka</th><th>ZooKeeper</th><th>Consul</th></tr>
<tr><td>CAP</td><td>临时实例 AP，持久实例 CP</td><td>AP</td><td>CP</td><td>CP</td></tr>
<tr><td>健康检查</td><td>客户端心跳 / 服务端探测</td><td>客户端心跳</td><td>会话断开</td><td>服务端探测</td></tr>
<tr><td>配置中心</td><td>有</td><td>无</td><td>能做但不好用</td><td>有 KV</td></tr>
<tr><td>现状</td><td>国内主流</td><td>2.x 停更</td><td>多用于 Kafka 等中间件</td><td>海外常见</td></tr>
</table>
<p><b>配置中心</b>：配置按 <code>namespace（环境）/ group / dataId</code> 三层组织。Nacos 1.x 用<b>长轮询</b>：客户端带着本地配置的 MD5 去问服务端，没变化就让请求挂住最多 30 秒，一有变化立刻返回；2.x 改为 gRPC 推送。示例中发布相同内容不会触发推送，发布 qps=20 后两个实例都收到了，不需要重启。</p>
<p><b>Spring Cloud Alibaba 写法</b>：</p>
<pre>spring:
  application:
    name: ai-service
  cloud:
    nacos:
      discovery:
        server-addr: 127.0.0.1:8848
      config:
        server-addr: 127.0.0.1:8848
        file-extension: yaml
  config:
    import: nacos:ai-service.yaml</pre>
<pre>@RefreshScope          // 配置变更后重建这个 Bean，拿到新值
@RestController
public class LimitController {
    @Value("&#36;{ai.qps:100}")
    private int qps;
}</pre>
<p><b>@RefreshScope 为什么能拿到新值</b>：加了它的 Bean 实际注入的是一个代理。配置变更时 Spring 把真正的实例销毁，下次有人调用代理，就用最新配置重新创建实例，<code>@Value</code> 在创建时重新注入，于是拿到新值。类似前端 key 变了让组件重新挂载。</p>
<p><b>常见坑</b>：用 <code>@Value</code> 注入的值不加 <code>@RefreshScope</code> 不会刷新（<code>@ConfigurationProperties</code> 会自动刷新）；数据库密码、大模型 Key 这类敏感配置不要明文放配置中心，要加密或放密钥管理服务；改配置也要灰度，先推给一台实例（Nacos 的 Beta 发布）观察再全量。</p>
<p><b>和前端的对比</b>：配置中心就是后端的远程 Feature Flag；长轮询和前端用 long polling 等消息是同一个技巧。</p>
<p><b>面试这样答：</b>"服务启动时把地址注册到 Nacos，临时实例每 5 秒发心跳，15 秒没心跳标记不健康，30 秒删除；消费方订阅服务列表并缓存在本地，所以 Nacos 挂了也不影响已有调用。实例宕机到被剔除之间有十几秒的窗口，靠调用方的超时和重试兜底。Nacos 临时实例是 AP，持久实例是 CP。配置中心用长轮询或 gRPC 推送，客户端比对 MD5，有变化才拉新内容，配合 @RefreshScope 做到不重启生效。"</p>`,
    code: { file: "MiniNacos.java", verified: true, src: "import java.util.*;\nimport java.util.function.Consumer;\n\n// 迷你 Nacos：服务注册 + 心跳 + 健康检查剔除，配置中心 + 变更推送\n// 规则同 Nacos 临时实例：5 秒一次心跳，15 秒没心跳标记不健康，30 秒没心跳直接删除\npublic class MiniNacos {\n    static long now = 0; // 逻辑时钟（秒）\n\n    static class Instance {\n        final String ip; long lastBeat; boolean healthy = true;\n        Instance(String ip) { this.ip = ip; this.lastBeat = now; }\n    }\n    static final Map<String, Map<String, Instance>> registry = new TreeMap<>();\n\n    static void register(String svc, String ip) { registry.computeIfAbsent(svc, k -> new TreeMap<>()).put(ip, new Instance(ip)); }\n    static void beat(String svc, String ip) {\n        Instance i = registry.get(svc).get(ip);\n        if (i != null) { i.lastBeat = now; i.healthy = true; }\n    }\n    // 服务端定时任务：扫描所有实例\n    static void healthCheck() {\n        for (Map<String, Instance> m : registry.values()) {\n            m.values().removeIf(i -> now - i.lastBeat > 30);\n            m.values().forEach(i -> { if (now - i.lastBeat > 15) i.healthy = false; });\n        }\n    }\n    // 消费方拉取：只返回健康实例\n    static List<String> discover(String svc) {\n        return registry.getOrDefault(svc, Map.of()).values().stream().filter(i -> i.healthy).map(i -> i.ip).toList();\n    }\n\n    // 配置中心：客户端带着本地 MD5 去问，不一样才推新内容（真实 Nacos 用长轮询，最长挂 30 秒）\n    static final Map<String, String> configs = new HashMap<>();\n    static final Map<String, List<Consumer<String>>> listeners = new HashMap<>();\n    static String md5(String s) { return Integer.toHexString(s.hashCode()); } // 演示用 hashCode 当摘要，Nacos 真实用 MD5\n    static void publish(String dataId, String content) {\n        String old = configs.put(dataId, content);\n        if (old != null && md5(old).equals(md5(content))) return; // 内容没变不推\n        listeners.getOrDefault(dataId, List.of()).forEach(l -> l.accept(content));\n    }\n    static void listen(String dataId, Consumer<String> l) { listeners.computeIfAbsent(dataId, k -> new ArrayList<>()).add(l); }\n\n    public static void main(String[] args) {\n        register(\"ai-service\", \"10.0.0.1:8080\");\n        register(\"ai-service\", \"10.0.0.2:8080\");\n        System.out.println(\"t=0  实例：\" + discover(\"ai-service\"));\n        // 10.0.0.2 注册后就宕机了，再也没有心跳；10.0.0.1 每 5 秒正常心跳\n        for (now = 5; now <= 35; now += 5) {\n            beat(\"ai-service\", \"10.0.0.1:8080\");\n            healthCheck();\n            int total = registry.get(\"ai-service\").size();\n            System.out.println(\"t=\" + now + (now < 10 ? \"  \" : \" \") + \"健康：\" + discover(\"ai-service\") + \"，注册表里共 \" + total + \" 个\");\n        }\n\n        // 配置中心：两台应用监听同一份限流配置\n        String[] local = {\"qps=100\", \"qps=100\"};\n        listen(\"ai-service.yaml\", c -> { local[0] = c; System.out.println(\"  实例 1 收到推送：\" + c); });\n        listen(\"ai-service.yaml\", c -> { local[1] = c; System.out.println(\"  实例 2 收到推送：\" + c); });\n        configs.put(\"ai-service.yaml\", \"qps=100\");\n        System.out.println(\"发布相同配置 qps=100：\");\n        publish(\"ai-service.yaml\", \"qps=100\");\n        System.out.println(\"发布新配置 qps=20：\");\n        publish(\"ai-service.yaml\", \"qps=20\");\n        System.out.println(\"不重启生效：\" + Arrays.toString(local));\n    }\n}", run: "java MiniNacos.java", output: "t=0  实例：[10.0.0.1:8080, 10.0.0.2:8080]\nt=5  健康：[10.0.0.1:8080, 10.0.0.2:8080]，注册表里共 2 个\nt=10 健康：[10.0.0.1:8080, 10.0.0.2:8080]，注册表里共 2 个\nt=15 健康：[10.0.0.1:8080, 10.0.0.2:8080]，注册表里共 2 个\nt=20 健康：[10.0.0.1:8080]，注册表里共 2 个\nt=25 健康：[10.0.0.1:8080]，注册表里共 2 个\nt=30 健康：[10.0.0.1:8080]，注册表里共 2 个\nt=35 健康：[10.0.0.1:8080]，注册表里共 1 个\n发布相同配置 qps=100：\n发布新配置 qps=20：\n  实例 1 收到推送：qps=20\n  实例 2 收到推送：qps=20\n不重启生效：[qps=20, qps=20]" },
    quiz: [
      { code: "Nacos 临时实例宕机后，按 1.x HTTP 心跳的默认规则（每 5 秒一次心跳），多久会被标记为不健康？", opts: ["5 秒","超过 15 秒","超过 30 秒"], ans: 1, explain: "15 秒没心跳标记不健康、不再返回给消费方；30 秒没心跳从注册表删除。" },
      { code: "Nacos 集群全部宕机，正在运行的服务之间还能互相调用吗？", opts: ["不能，立刻全部失败","能，消费方本地缓存了服务列表","只能调用一次"], ans: 1, explain: "客户端有本地缓存（还会落盘），注册中心挂了只影响新注册和列表更新。" },
      { code: "@Value(\"${ai.qps}\") 注入的字段，在 Nacos 改了配置后没有变化，最可能缺了什么？", opts: ["@RefreshScope","@Autowired","@Transactional"], ans: 0, explain: "@Value 默认只在 Bean 创建时注入一次，加 @RefreshScope 后配置变更会重建 Bean。" },
      { code: "配置中心长轮询的意思是？", opts: ["客户端每秒请求一次","请求在服务端挂住，配置有变化才立刻返回，最多等 30 秒","服务端主动建 TCP 连接到客户端"], ans: 1, explain: "比普通轮询请求少、比定时拉取更及时。Nacos 2.x 改用 gRPC 长连接推送。" },
    ],
    recall: [
      ["Nacos 临时实例的心跳和剔除规则？","每 5 秒心跳，15 秒没心跳标记不健康，30 秒没心跳删除；2.x 用 gRPC 长连接，断开即感知。"],
      ["注册中心挂了服务还能调用吗？","能，消费方本地缓存了服务列表，只是无法感知新的上下线。"],
      ["配置中心怎么做到动态刷新？","客户端带 MD5 长轮询（2.x 是 gRPC 推送），有变化拉新内容并触发监听器，配合 @RefreshScope 或 @ConfigurationProperties 生效。"],
    ],
    task: "给 <code>MiniNacos</code> 加两个功能：① 实例注册时带权重，<code>discover</code> 返回\"ip:权重\"；② 实例主动下线方法 <code>deregister</code>，下线后立即从列表消失，不用等 30 秒。在 main 里演示\"优雅下线\"：先 deregister、等 5 秒再停进程，期间消费方不会再拿到这台实例。",
    ai: "我今天学了 Nacos 注册中心和配置中心。请你扮演面试官，从\"服务实例宕机后，调用方多久不会再调到它？中间这段时间怎么办？\"开始追问，再问 AP / CP、配置刷新原理、敏感配置怎么存。一次一个问题，我答完你点评，不要提前给答案。",
  },

  227: {
    goal: "能讲清网关的路由、断言、过滤器三个概念，写出统一鉴权并防止伪造用户 ID",
    why: "网关是所有外部流量的入口，鉴权、限流、跨域都在这里做；\"网关鉴权怎么把用户信息传给下游\"是高频题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>WebFlux</td><td>Spring 的非阻塞 Web 框架，Gateway 基于它，思路像 Node 事件驱动</td></tr><tr><td>Netty</td><td>Java 高性能网络库，WebFlux 底层用它收发请求</td></tr><tr><td>事件循环线程</td><td>少量线程轮流处理所有请求，阻塞一个就卡一片，同 Node 事件循环</td></tr><tr><td>Mono</td><td>WebFlux 里"将来会有 0 或 1 个结果"的对象，类似 Promise</td></tr><tr><td>JWT</td><td>带签名的登录令牌；见第 225 天</td></tr></table>
<p><b>结论</b>：网关是微服务的统一入口，负责<b>路由转发 + 横切逻辑</b>（鉴权、限流、跨域、日志、灰度）。Spring Cloud Gateway 由三个概念组成：<b>Route 路由、Predicate 断言、Filter 过滤器</b>。</p>
<table>
<tr><th>概念</th><th>是什么</th><th>例子</th></tr>
<tr><td>Route</td><td>一条转发规则：id + 目标 uri + 断言 + 过滤器</td><td><code>lb://ai-service</code>，lb 表示从注册中心找实例并负载均衡</td></tr>
<tr><td>Predicate</td><td>什么请求匹配这条路由</td><td>Path、Method、Header、Weight（按权重灰度）</td></tr>
<tr><td>Filter</td><td>转发前后要做的事</td><td>StripPrefix、AddRequestHeader、限流；GlobalFilter 对所有路由生效</td></tr>
</table>
<p><b>示例代码</b>模拟一次请求：先匹配路由，再按 order 从小到大执行过滤器链，最后去掉前缀转发。6 个请求分别演示：白名单登录直接放行；没带 token 返回 401；token 不合法返回 401；合法 token 解析出用户 ID 1001 写进 <code>X-User-Id</code>；客户端自己伪造的 <code>X-User-Id: 1</code> 先被 STRIP_FAKE 从转发头里删掉，再由鉴权过滤器写入解析出的 1001；没有匹配的路由返回 404。</p>
<pre>spring:
  cloud:
    gateway:
      routes:
        - id: ai
          uri: lb://ai-service
          predicates:
            - Path=/api/ai/**
          filters:
            - StripPrefix=2</pre>
<pre>@Component
public class AuthFilter implements GlobalFilter, Ordered {
    public Mono&lt;Void&gt; filter(ServerWebExchange ex, GatewayFilterChain chain) {
        String path = ex.getRequest().getPath().value();
        if (WHITELIST.contains(path)) return chain.filter(ex);
        String uid = jwtService.parseUserId(ex.getRequest().getHeaders().getFirst("Authorization"));
        if (uid == null) {
            ex.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
            return ex.getResponse().setComplete();
        }
        ServerHttpRequest req = ex.getRequest().mutate()
            .headers(h -&gt; { h.remove("X-User-Id"); h.add("X-User-Id", uid); }) // 先删客户端带的，再写网关解析的
            .build();
        return chain.filter(ex.mutate().request(req).build());
    }
    public int getOrder() { return -100; } // 越小越先执行
}</pre>
<p><b>关键点和坑</b>：</p>
<ul>
<li><b>网关是响应式的</b>：基于 WebFlux + Netty，少量线程处理大量连接。过滤器里不能写阻塞代码（JDBC 查库、同步 HTTP 调用），否则会卡住事件循环。这和 Node.js 里不能写同步阻塞代码是一个道理。</li>
<li><b>防伪造</b>：下游服务信任 <code>X-User-Id</code>，所以网关必须先删掉客户端带来的同名请求头。下游服务的端口也不能对公网开放，否则可以绕过网关直接调用。</li>
<li><b>鉴权分层</b>：网关只做粗粒度鉴权（有没有登录、token 是否有效）；细粒度权限（这篇文档你能不能看）放在业务服务里，因为只有业务服务知道数据归属。</li>
<li><b>网关自身要高可用</b>：多实例部署，前面再挂 Nginx 或云负载均衡。跨域也在网关统一配置，业务服务不用各配一遍。</li>
</ul>
<p><b>和前端的对比</b>：网关相当于 Next.js 的 middleware 或 Express 的中间件链，过滤器 order 就是中间件的注册顺序；BFF 是更贴近前端的网关。</p>
<p><b>面试这样答：</b>"我们用 Spring Cloud Gateway 做统一入口。路由按 Path 断言匹配，uri 用 lb 协议从 Nacos 找实例。鉴权写在 GlobalFilter 里：白名单直接放行，其余请求解析 JWT，失败返回 401，成功就把用户 ID 写进 X-User-Id 请求头传给下游，写之前先删掉客户端自己带的同名头，防止伪造。网关只做登录校验这种粗粒度鉴权，数据权限在业务服务里判断。网关基于 WebFlux，过滤器里不能写阻塞代码，下游服务端口也不对公网开放。"</p>`,
    code: { file: "MiniGateway.java", verified: true, src: "import java.util.*;\n\n// 迷你网关：按路径匹配路由 → 依次执行过滤器链（鉴权、去前缀、加请求头）→ 转发到下游服务\npublic class MiniGateway {\n    record Request(String path, Map<String, String> headers) {}\n    record Route(String id, String prefix, String uri, int stripPrefix) {}\n    interface Filter { int order(); String apply(Request req, Map<String, String> ctx); } // 返回 null 表示放行\n\n    static final Set<String> WHITELIST = Set.of(\"/api/user/login\", \"/api/user/register\");\n    static final Map<String, String> TOKENS = Map.of(\"tk-bear\", \"1001\"); // 模拟已签发的 JWT → 用户 ID\n\n    // 全局过滤器 1：鉴权。白名单放行；其余必须带合法 Bearer token，否则 401\n    static final Filter AUTH = new Filter() {\n        public int order() { return -100; } // 数字越小越先执行\n        public String apply(Request r, Map<String, String> ctx) {\n            if (WHITELIST.contains(r.path())) return null;\n            String h = r.headers().getOrDefault(\"Authorization\", \"\");\n            String uid = h.startsWith(\"Bearer \") ? TOKENS.get(h.substring(7)) : null;\n            if (uid == null) return \"401 未登录\";\n            ctx.put(\"X-User-Id\", uid); // 下游服务直接读请求头，不用再解析 token\n            return null;\n        }\n    };\n    // 全局过滤器 2：防伪造。先从转发头里真正删掉客户端带来的 X-User-Id，之后只信 AUTH 写入的\n    static final Filter STRIP_FAKE = new Filter() {\n        public int order() { return -200; } // 比 AUTH 更早执行：先删再写\n        public String apply(Request r, Map<String, String> ctx) {\n            String fake = ctx.remove(\"X-User-Id\");\n            if (fake != null) ctx.put(\"_note\", \"已删除客户端伪造的 X-User-Id=\" + fake);\n            return null;\n        }\n    };\n\n    static final List<Route> ROUTES = List.of(\n        new Route(\"ai\", \"/api/ai/\", \"lb://ai-service\", 2),\n        new Route(\"user\", \"/api/user/\", \"lb://user-service\", 2));\n\n    static String handle(Request req) {\n        Route route = ROUTES.stream().filter(r -> req.path().startsWith(r.prefix())).findFirst().orElse(null);\n        if (route == null) return \"404 没有匹配的路由\";\n        Map<String, String> ctx = new TreeMap<>(req.headers()); // 要转发给下游的请求头副本\n        List<Filter> chain = new ArrayList<>(List.of(AUTH, STRIP_FAKE));\n        chain.sort(Comparator.comparingInt(Filter::order));\n        for (Filter f : chain) {\n            String reject = f.apply(req, ctx);\n            if (reject != null) return reject;\n        }\n        // StripPrefix=2：/api/ai/chat → /chat\n        String[] parts = req.path().split(\"/\");\n        String downstream = \"/\" + String.join(\"/\", Arrays.copyOfRange(parts, 1 + route.stripPrefix(), parts.length));\n        String extra = ctx.containsKey(\"_note\") ? \"（\" + ctx.get(\"_note\") + \"）\" : \"\";\n        String uid = ctx.containsKey(\"X-User-Id\") ? \" X-User-Id=\" + ctx.get(\"X-User-Id\") : \"\";\n        return \"200 → \" + route.uri() + downstream + uid + extra;\n    }\n\n    public static void main(String[] args) {\n        List<Request> reqs = List.of(\n            new Request(\"/api/user/login\", Map.of()),\n            new Request(\"/api/ai/chat\", Map.of()),\n            new Request(\"/api/ai/chat\", Map.of(\"Authorization\", \"Bearer tk-hacker\")),\n            new Request(\"/api/ai/chat\", Map.of(\"Authorization\", \"Bearer tk-bear\")),\n            new Request(\"/api/ai/chat\", Map.of(\"Authorization\", \"Bearer tk-bear\", \"X-User-Id\", \"1\")),\n            new Request(\"/admin/users\", Map.of()));\n        for (Request r : reqs) System.out.println(r.path() + \" \" + r.headers().keySet().stream().sorted().toList() + \" => \" + handle(r));\n    }\n}", run: "java MiniGateway.java", output: "/api/user/login [] => 200 → lb://user-service/login\n/api/ai/chat [] => 401 未登录\n/api/ai/chat [Authorization] => 401 未登录\n/api/ai/chat [Authorization] => 200 → lb://ai-service/chat X-User-Id=1001\n/api/ai/chat [Authorization, X-User-Id] => 200 → lb://ai-service/chat X-User-Id=1001（已删除客户端伪造的 X-User-Id=1）\n/admin/users [] => 404 没有匹配的路由" },
    quiz: [
      { code: "下游服务直接信任请求头 X-User-Id，网关鉴权通过后只是 add 这个头，有什么风险？", opts: ["没有风险","客户端可以自己带一个 X-User-Id 冒充别人，网关要先删除再写入","请求头太大"], ans: 1, explain: "示例代码第 5 个请求演示了丢弃伪造的请求头。" },
      { code: "在 Gateway 的 GlobalFilter 里用 JDBC 查数据库校验用户，会怎样？", opts: ["没问题","阻塞 Netty 的事件循环线程，高并发下整个网关变慢","编译报错"], ans: 1, explain: "Gateway 基于 WebFlux，线程很少。要用响应式客户端（如 R2DBC、WebClient、ReactiveRedis），或者把校验做成无状态的 JWT 验签。" },
      { code: "uri: lb://ai-service 中的 lb 表示？", opts: ["load balance：从注册中心取 ai-service 的实例并负载均衡","本地文件","长连接"], ans: 0, explain: "lb 协议会交给 Spring Cloud LoadBalancer 按服务名选实例。" },
      { code: "\"用户能不能查看这篇文档\"这种权限判断，放在哪里更合适？", opts: ["网关","文档服务","前端"], ans: 1, explain: "网关做粗粒度鉴权；数据级权限需要知道数据归属，放在业务服务里。" },
    ],
    recall: [
      ["Gateway 的三个核心概念？","Route（转发规则）、Predicate（匹配条件，如 Path）、Filter（转发前后的处理，GlobalFilter 全局生效，order 越小越先执行）。"],
      ["网关鉴权后怎么把用户信息传给下游？","解析 JWT 得到用户 ID，删除客户端带来的同名头后写入 X-User-Id；下游端口不对公网开放。"],
      ["Gateway 过滤器里为什么不能写阻塞代码？","它基于 WebFlux + Netty，少量事件循环线程处理所有请求，阻塞一个线程会拖慢大量请求。"],
    ],
    task: "给 <code>MiniGateway</code> 加一个 order 为 -50 的限流过滤器：同一个用户 ID 连续请求超过 3 次返回 \"429 请求太频繁\"（用 Map 计数即可，不用考虑时间窗口）。想清楚它应该放在鉴权之前还是之后，在代码注释里写出理由，再用 5 个请求验证。",
    ai: "我今天学了 Spring Cloud Gateway。请给我出一道设计题：\"AI 知识库的网关要支持 JWT 鉴权、按用户限流、灰度 10% 流量到新版问答服务\"，让我说出路由、断言和过滤器怎么配、顺序怎么排。我答完后你追问防伪造和阻塞代码的问题，不要先给参考答案。",
  },

  228: {
    goal: "能讲清 OpenFeign 用动态代理把接口变成 HTTP 调用的过程，会写轮询和平滑加权轮询，知道什么请求能重试",
    why: "服务间调用天天用 Feign；\"Feign 原理\"\"负载均衡策略\"\"超时和重试怎么配\"是 Spring Cloud 面试三连",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>幂等</td><td>同一操作做一次和做多次结果一样；见第 214、223 天</td></tr><tr><td>ErrorDecoder</td><td>Feign 的错误解码器，把下游 4xx / 5xx 响应转成你定义的异常</td></tr><tr><td>懒加载</td><td>用到时才创建，像前端路由懒加载组件</td></tr><tr><td>fallbackFactory</td><td>Feign 降级工厂：调用失败时返回兜底结果，还能拿到异常原因</td></tr><tr><td>Ribbon</td><td>Netflix 老的客户端负载均衡组件，已被 Spring Cloud LoadBalancer 取代</td></tr></table>
<p><b>结论</b>：OpenFeign 是声明式 HTTP 客户端。你只写接口和注解，启动时 Spring 用 <b>JDK 动态代理</b>生成实现类；调用时代理解析注解拼出请求，交给 <b>Spring Cloud LoadBalancer</b> 从注册中心的实例列表里选一台，再发 HTTP。</p>
<pre>@FeignClient(name = "quota-service", fallbackFactory = QuotaFallback.class)
public interface QuotaClient {
    @GetMapping("/quota/{uid}")
    QuotaDTO remain(@PathVariable("uid") Long uid);
}</pre>
<pre>spring:
  cloud:
    openfeign:
      client:
        config:
          default:
            connect-timeout: 1000
            read-timeout: 3000</pre>
<p><b>示例代码</b>用 <code>Proxy.newProxyInstance</code> 自己实现了这个过程：读 <code>@Client</code> 拿到服务名、读 <code>@Get</code> 拼路径、负载均衡选实例；10.0.0.2 宕机后自动换下一台重试。最后一行证明 <code>rr</code> 是运行时生成的代理类，这就是 Feign 接口没有实现类也能调用的原因。</p>
<table>
<tr><th>策略</th><th>做法</th><th>适用</th></tr>
<tr><td>轮询</td><td>计数器对实例数取模</td><td>实例配置一样（Spring Cloud LoadBalancer 默认）</td></tr>
<tr><td>随机</td><td>随机选一台</td><td>实例多时效果接近轮询</td></tr>
<tr><td><b>平滑加权轮询</b></td><td>每轮 current += weight，选最大的，再减去总权重</td><td>机器配置不同；Nginx 同款，不会连续压一台</td></tr>
<tr><td>最少活跃</td><td>选正在处理请求数最少的</td><td>响应时间差异大（Dubbo 有）</td></tr>
<tr><td>一致性哈希</td><td>同一个参数总落到同一台</td><td>要用本地缓存、会话粘性</td></tr>
</table>
<p>示例中权重 5:1:1 跑 7 次，结果是 <code>1 1 2 1 3 1 1</code>：1 号机拿到 5 次，而且被 2、3 号机穿插开，不是连续 5 次。Nacos 提供 <code>NacosLoadBalancer</code>，按控制台配置的权重选实例，并优先选同集群的实例。Ribbon 已经停更，Spring Cloud 2020 起被移除。</p>
<p><b>客户端负载均衡 vs 服务端负载均衡</b>：Feign 是客户端从注册中心拿列表自己选，少走一跳；Nginx 是服务端集中转发，客户端不需要知道有哪些实例。</p>
<p><b>重试的规矩</b>：</p>
<ul>
<li><b>只重试幂等请求</b>。GET 查询可以重试；POST 扣配额重试可能扣两次，除非带了幂等 Token（第 223 天）。</li>
<li><b>超时预算</b>：本课程说"重试 N 次"都<b>不含第一次调用</b>，即最多调用 N+1 次。上游给你 3 秒，你的 read-timeout 2 秒、重试 2 次，最多调用 3 次，最坏要 2 × 3 = 6 秒，上游早就超时了。（首次 + 重试次数）× 单次超时要小于上游的超时。</li>
<li>连接失败（连不上）比读超时（对方可能已经处理了）更适合重试。</li>
</ul>
<p><b>Feign 常见坑</b>：token、traceId 这类请求头不会自动往下传，要写 <code>RequestInterceptor</code>；第一次调用慢，因为客户端是懒加载的，可以启动时预热；下游返回 4xx / 5xx 要用 <code>ErrorDecoder</code> 转成业务异常；默认超时偏长，一定要显式配置。</p>
<p><b>和前端的对比</b>：Feign 接口就像用 OpenAPI 生成的 axios 客户端或 tRPC，调用方只看到函数，不用关心 URL 拼接。</p>
<p><b>面试这样答：</b>"OpenFeign 在启动时扫描 @FeignClient 接口，用 JDK 动态代理生成实现。调用方法时，代理根据 Spring MVC 注解拼出请求，通过 Spring Cloud LoadBalancer 按服务名从 Nacos 取实例列表，默认轮询选一台，再用 HTTP 客户端发出去。负载均衡还可以按权重、最少活跃或一致性哈希。我会显式配置连接超时和读超时，只对幂等请求重试，并保证重试次数乘超时不超过上游的超时预算；token 和 traceId 用 RequestInterceptor 往下传。"</p>`,
    code: { file: "MiniFeign.java", verified: true, src: "import java.lang.annotation.*;\nimport java.lang.reflect.*;\nimport java.util.*;\n\n// 迷你 OpenFeign：接口 + 注解 → 动态代理生成实现 → 负载均衡选实例 → 失败换下一台重试\npublic class MiniFeign {\n    @Retention(RetentionPolicy.RUNTIME) @interface Client { String value(); }\n    @Retention(RetentionPolicy.RUNTIME) @interface Get { String value(); }\n\n    @Client(\"quota-service\")\n    interface QuotaClient { @Get(\"/quota/{uid}\") String remain(String uid); }\n\n    interface LoadBalancer { String choose(List<String> ins); }\n\n    // 轮询：一个计数器对实例数取模\n    static class RoundRobin implements LoadBalancer {\n        int pos = 0;\n        public String choose(List<String> ins) { return ins.get(pos++ % ins.size()); }\n    }\n    // 平滑加权轮询（Nginx 同款）：每轮 current += weight，选最大的，再减去总权重；不会连续扎堆打一台\n    static class SmoothWeighted implements LoadBalancer {\n        final Map<String, Integer> weight, current = new HashMap<>();\n        SmoothWeighted(Map<String, Integer> w) { weight = w; }\n        public String choose(List<String> ins) {\n            int total = 0; String best = null;\n            for (String i : ins) {\n                int w = weight.get(i); total += w;\n                current.merge(i, w, Integer::sum);\n                if (best == null || current.get(i) > current.get(best)) best = i;\n            }\n            current.merge(best, -total, Integer::sum);\n            return best;\n        }\n    }\n\n    static final Set<String> DOWN = new HashSet<>(); // 模拟宕机实例\n\n    // 动态代理：调用接口方法时，拼 URL、选实例、发请求（这里用字符串模拟 HTTP）\n    @SuppressWarnings(\"unchecked\")\n    static <T> T create(Class<T> api, List<String> instances, LoadBalancer lb, int retries) {\n        String svc = api.getAnnotation(Client.class).value();\n        return (T) Proxy.newProxyInstance(api.getClassLoader(), new Class<?>[]{api}, (proxy, m, args) -> {\n            String path = m.getAnnotation(Get.class).value().replace(\"{uid}\", (String) args[0]);\n            for (int attempt = 0; attempt <= retries; attempt++) {\n                String ins = lb.choose(instances);\n                if (DOWN.contains(ins)) { System.out.println(\"    \" + ins + \" 连接失败，换一台重试\"); continue; }\n                return \"GET http://\" + ins + path + \" (\" + svc + \")\";\n            }\n            throw new IllegalStateException(svc + \" 重试 \" + retries + \" 次后仍失败\");\n        });\n    }\n\n    public static void main(String[] args) {\n        List<String> ins = List.of(\"10.0.0.1\", \"10.0.0.2\", \"10.0.0.3\");\n        QuotaClient rr = create(QuotaClient.class, ins, new RoundRobin(), 1);\n        System.out.println(\"轮询：\");\n        for (int i = 0; i < 4; i++) System.out.println(\"  \" + rr.remain(\"1001\"));\n\n        SmoothWeighted sw = new SmoothWeighted(Map.of(\"10.0.0.1\", 5, \"10.0.0.2\", 1, \"10.0.0.3\", 1));\n        StringBuilder seq = new StringBuilder();\n        for (int i = 0; i < 7; i++) seq.append(sw.choose(ins).substring(7)).append(' ');\n        System.out.println(\"加权 5:1:1，7 次选择（只看末位）：\" + seq.toString().trim());\n\n        DOWN.add(\"10.0.0.2\");\n        System.out.println(\"10.0.0.2 宕机后轮询：\");\n        for (int i = 0; i < 2; i++) System.out.println(\"  \" + rr.remain(\"1002\"));\n        System.out.println(\"代理类是 JDK 动态生成的：\" + Proxy.isProxyClass(rr.getClass()));\n    }\n}", run: "java MiniFeign.java", output: "轮询：\n  GET http://10.0.0.1/quota/1001 (quota-service)\n  GET http://10.0.0.2/quota/1001 (quota-service)\n  GET http://10.0.0.3/quota/1001 (quota-service)\n  GET http://10.0.0.1/quota/1001 (quota-service)\n加权 5:1:1，7 次选择（只看末位）：1 1 2 1 3 1 1\n10.0.0.2 宕机后轮询：\n    10.0.0.2 连接失败，换一台重试\n  GET http://10.0.0.3/quota/1002 (quota-service)\n  GET http://10.0.0.1/quota/1002 (quota-service)\n代理类是 JDK 动态生成的：true" },
    quiz: [
      { code: "Feign 接口没有写实现类，为什么能被注入和调用？", opts: ["Spring 在编译期生成了实现类","启动时用 JDK 动态代理在运行期生成了实现","接口本身就能执行"], ans: 1, explain: "Proxy.newProxyInstance 生成代理类，方法调用都进入 InvocationHandler。" },
      { code: "权重 5:1:1 的平滑加权轮询，前 7 次的选择序列是？", opts: ["1 1 1 1 1 2 3","1 1 2 1 3 1 1","1 2 3 1 2 3 1"], ans: 1, explain: "平滑加权会把高权重实例打散，避免连续压在同一台上。" },
      { code: "\"扣减配额\"的 POST 请求读超时了，能不能直接让 Feign 重试？", opts: ["可以，超时就该重试","不行，对方可能已经扣了，重试会重复扣；除非接口幂等","只能重试一次就没问题"], ans: 1, explain: "读超时不代表对方没处理。非幂等请求重试要配合幂等 Token。" },
      { code: "上游超时 3 秒，你的 Feign read-timeout 设 2 秒、重试 2 次，问题是？", opts: ["没问题","最坏要 6 秒，超过上游预算，重试白做还占资源","重试次数太少"], ans: 1, explain: "重试 2 次不含首次，最多调用 3 次，2 秒 × 3 = 6 秒。超时预算：（首次 + 重试次数）× 单次超时要小于上游给的总时间。" },
    ],
    recall: [
      ["OpenFeign 的原理？","扫描 @FeignClient 接口，JDK 动态代理生成实现；调用时解析注解拼请求，LoadBalancer 按服务名选实例，再发 HTTP。"],
      ["常见负载均衡策略？","轮询（默认）、随机、平滑加权轮询、最少活跃、一致性哈希；Nacos 提供按权重和同集群优先的策略。"],
      ["服务调用重试要注意什么？","只重试幂等请求；重试次数 × 超时不能超过上游超时预算；连接失败比读超时更适合重试。"],
    ],
    task: "在 <code>MiniFeign</code> 里实现\"最少活跃数\"策略 <code>LeastActive</code>：用 <code>Map&lt;String,Integer&gt;</code> 记录每台实例正在处理的请求数，选数量最少的（相同就按列表顺序）。手动设置 10.0.0.1 活跃 3、10.0.0.2 活跃 0、10.0.0.3 活跃 1，连续选 3 次并在每次选中后把该实例的活跃数 +1，打印结果。",
    ai: "我今天学了 OpenFeign 和负载均衡。请你扮演面试官，让我先用 1 分钟讲 Feign 的调用链路，然后追问：动态代理是 JDK 还是 CGLIB、为什么；平滑加权轮询怎么算；超时和重试怎么配才不会放大故障。一次一个问题，答完再点评，不要提前给答案。",
  },

  229: {
    goal: "能分清限流、熔断、降级，手写滑动窗口限流和熔断器的三态状态机",
    why: "大模型这种慢且贵的依赖最容易拖垮系统；\"熔断器有哪几个状态、怎么切换\"和\"限流算法对比\"是必考题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>QPS</td><td>每秒请求数；见第 208 天</td></tr><tr><td>LeapArray</td><td>Sentinel 内部的环形数组，每格是一个时间小窗口，用来做滑动窗口统计</td></tr><tr><td>BlockException</td><td>Sentinel 限流或熔断拦下请求时抛出的异常，降级方法会收到它</td></tr></table>
<p><b>结论</b>：三个词各管一件事。<b>限流</b>在入口保护自己，请求太多就拒绝；<b>熔断</b>在出口保护自己，下游一直出错就暂时别调了；<b>降级</b>是被限流或熔断后返回什么，比如缓存、默认值、备用服务。</p>
<table>
<tr><th>限流算法</th><th>做法</th><th>特点</th></tr>
<tr><td>固定窗口</td><td>每秒一个计数器，到点清零</td><td>简单；窗口交界处可能瞬间放过 2 倍流量</td></tr>
<tr><td><b>滑动窗口</b></td><td>1 秒拆成多个小格，统计最近 1 秒所有小格之和</td><td>平滑，Sentinel 的 LeapArray 就是这个</td></tr>
<tr><td>漏桶</td><td>请求进桶，按固定速率流出</td><td>输出绝对平稳，不允许突发</td></tr>
<tr><td>令牌桶</td><td>按速率往桶里放令牌，拿到令牌才能过</td><td>允许一定突发（Guava RateLimiter）</td></tr>
</table>
<p><b>示例代码的限流部分</b>：QPS 上限 5，1 秒拆成 4 个 250ms 的小格。0～600ms 放过 5 个，900ms 时最近 1 秒内已经有 5 个，被拒绝；到 1000ms 时，0ms 那一格已经滑出窗口，又能放行了。</p>
<p><b>熔断器状态机</b>：</p>
<ul>
<li><b>关闭 CLOSED</b>：正常调用，同时统计错误率。请求数达到最小值（示例是 5 个）且错误率<b>严格大于</b>阈值 50% 就切到打开，正好 50% 不打开（和 Sentinel 的规则一致，示例代码也用 &gt;）。</li>
<li><b>打开 OPEN</b>：不调下游，直接走降级。等待熔断时长（示例 5 秒）。</li>
<li><b>半开 HALF_OPEN</b>：放一个探测请求过去。成功就回到关闭，失败就再次打开，重新计时。</li>
</ul>
<p>示例中 t=400ms 时 5 个请求错了 4 个，熔断打开；t=5400 第一次探测失败，重新打开；t=10400 下游恢复，探测成功回到关闭。设置"最小请求数"是为了避免只来 1 个请求、错了 1 个就被判定为 100% 错误率。</p>
<p>Sentinel 支持三种熔断策略：<b>慢调用比例</b>（大模型最常用，超过 3 秒算慢）、<b>异常比例</b>、<b>异常数</b>。</p>
<pre>@SentinelResource(value = "askModel", blockHandler = "onBlock", fallback = "onError")
public String ask(String q) { return modelClient.chat(q); }

// 被限流或熔断时调用（参数多一个 BlockException）
public String onBlock(String q, BlockException e) { return "当前提问人数过多，请稍后再试"; }
// 业务方法抛异常时调用
public String onError(String q, Throwable t) { return cache.getOrDefault(q, "AI 服务繁忙"); }</pre>
<pre>DegradeRule rule = new DegradeRule("askModel")
    .setGrade(CircuitBreakerStrategy.ERROR_RATIO.getType())
    .setCount(0.5)            // 错误率阈值 50%，超过才熔断
    .setMinRequestAmount(5)   // 至少 5 个请求才判断
    .setStatIntervalMs(1000)  // 统计窗口 1 秒
    .setTimeWindow(5);        // 熔断 5 秒
DegradeRuleManager.loadRules(List.of(rule));</pre>
<table>
<tr><th></th><th>Sentinel</th><th>Resilience4j</th><th>Hystrix</th></tr>
<tr><td>状态</td><td>阿里开源，国内主流</td><td>Spring Cloud 官方推荐</td><td>已停更</td></tr>
<tr><td>特点</td><td>控制台、热点参数限流、集群限流</td><td>轻量、函数式组合</td><td>线程池隔离</td></tr>
</table>
<p><b>常见坑</b>：Sentinel 规则默认存在内存里，重启就没了，要持久化到 Nacos；<code>blockHandler</code> 只处理限流和熔断，业务异常要配 <code>fallback</code>；按用户限流用热点参数规则，否则一个用户刷接口会把所有人的额度用光。</p>
<p><b>和前端的对比</b>：限流像节流 throttle；熔断像前端请求连续失败后停止自动重试、显示"服务异常"，过一会儿再试一次。</p>
<p><b>面试这样答：</b>"限流保护自己不被打爆，熔断防止下游故障拖垮自己，降级决定出问题时返回什么。限流我用滑动窗口或令牌桶，Sentinel 内部用 LeapArray 把一秒拆成多个小格。熔断器有三个状态：关闭时统计错误率或慢调用比例，达到最小请求数且超过阈值就打开；打开期间直接降级，过了熔断时长进入半开，放一个探测请求，成功关闭、失败重新打开。我们调大模型用慢调用比例熔断，降级到备用模型或缓存答案，规则持久化在 Nacos。"</p>`,
    code: { file: "MiniSentinel.java", verified: true, src: "import java.util.*;\n\n// 迷你 Sentinel：滑动窗口限流（1 秒拆成 4 个 250ms 小格）+ 熔断器状态机（关闭 → 打开 → 半开）\npublic class MiniSentinel {\n    // 滑动窗口：每个小格记录所属时间段的起点和计数，过期的小格复用前清零（Sentinel 的 LeapArray）\n    static class SlidingWindow {\n        final int buckets = 4, span = 250; final long[] start = new long[4]; final int[] count = new int[4];\n        int sum(long now) {\n            int s = 0;\n            for (int i = 0; i < buckets; i++) if (now - start[i] < buckets * span) s += count[i];\n            return s;\n        }\n        boolean tryPass(long now, int limit) {\n            int idx = (int) (now / span % buckets); long bs = now - now % span;\n            if (start[idx] != bs) { start[idx] = bs; count[idx] = 0; } // 旧格子过期，清零复用\n            if (sum(now) >= limit) return false;\n            count[idx]++;\n            return true;\n        }\n    }\n\n    enum State { CLOSED, OPEN, HALF_OPEN }\n    // 熔断器：统计最近调用的错误率，超过阈值就打开；打开一段时间后放一个探测请求\n    static class Breaker {\n        State state = State.CLOSED; long openedAt; int total, errors;\n        final int minCalls = 5; final double ratio = 0.5; final long waitMs = 5000;\n        boolean allow(long now) {\n            if (state == State.OPEN && now - openedAt >= waitMs) state = State.HALF_OPEN; // 冷却结束，放行一个探测请求\n            return state != State.OPEN;\n        }\n        void record(long now, boolean ok) {\n            if (state == State.HALF_OPEN) { // 探测成功就恢复，失败就继续熔断\n                if (ok) { state = State.CLOSED; total = errors = 0; } else { state = State.OPEN; openedAt = now; }\n                return;\n            }\n            total++; if (!ok) errors++;\n            if (total >= minCalls && (double) errors / total > ratio) { state = State.OPEN; openedAt = now; } // 错误率严格大于 50% 才打开，和 Sentinel 一致\n        }\n    }\n\n    public static void main(String[] args) {\n        SlidingWindow w = new SlidingWindow();\n        int[] times = {0, 100, 200, 300, 600, 900, 1000, 1100, 1300};\n        StringBuilder sb = new StringBuilder(\"限流 QPS=5：\");\n        for (int t : times) sb.append(t).append(\"ms\").append(w.tryPass(t, 5) ? \"✓ \" : \"✗ \");\n        System.out.println(sb.toString().trim());\n\n        Breaker b = new Breaker();\n        // 下游大模型服务：100ms～9000ms 之间一直超时，之后恢复\n        for (long now : new long[]{0, 100, 200, 300, 400, 500, 3000, 5400, 8000, 10400, 10500}) {\n            if (!b.allow(now)) { System.out.println(\"t=\" + now + \" 熔断中 → 降级：返回缓存答案\"); continue; }\n            State before = b.state;\n            boolean ok = now < 100 || now >= 9000;\n            b.record(now, ok);\n            System.out.println(\"t=\" + now + \" [\" + before + \"] 调用\" + (ok ? \"成功\" : \"超时\") + \" → \" + b.state);\n        }\n    }\n}", run: "java MiniSentinel.java", output: "限流 QPS=5：0ms✓ 100ms✓ 200ms✓ 300ms✓ 600ms✓ 900ms✗ 1000ms✓ 1100ms✓ 1300ms✓\nt=0 [CLOSED] 调用成功 → CLOSED\nt=100 [CLOSED] 调用超时 → CLOSED\nt=200 [CLOSED] 调用超时 → CLOSED\nt=300 [CLOSED] 调用超时 → CLOSED\nt=400 [CLOSED] 调用超时 → OPEN\nt=500 熔断中 → 降级：返回缓存答案\nt=3000 熔断中 → 降级：返回缓存答案\nt=5400 [HALF_OPEN] 调用超时 → OPEN\nt=8000 熔断中 → 降级：返回缓存答案\nt=10400 [HALF_OPEN] 调用成功 → CLOSED\nt=10500 [CLOSED] 调用成功 → CLOSED" },
    quiz: [
      { code: "固定窗口限流每秒 100 个，0.9 秒来了 100 个，1.1 秒又来了 100 个，会怎样？", opts: ["只放过 100 个","0.2 秒内放过了 200 个，这是固定窗口的临界问题","全部拒绝"], ans: 1, explain: "两个请求批次落在不同窗口里，都通过了。滑动窗口能解决。" },
      { code: "熔断器处于 OPEN 状态，熔断时长到了以后会进入？", opts: ["CLOSED","HALF_OPEN，放探测请求","一直 OPEN"], ans: 1, explain: "半开状态下探测成功才关闭，失败重新打开。" },
      { code: "为什么熔断规则要设置\"最小请求数\"？", opts: ["提高性能","避免请求太少时误判，比如只有 1 个请求失败就算 100% 错误率","Sentinel 必须配置"], ans: 1, explain: "样本太少统计不可靠。示例中至少 5 个请求才判断。" },
      { code: "@SentinelResource 中 blockHandler 和 fallback 的区别？", opts: ["没有区别","blockHandler 处理限流 / 熔断抛出的 BlockException，fallback 处理业务异常","fallback 只处理限流"], ans: 1, explain: "两者分开配，限流时提示\"稍后再试\"，业务异常时返回缓存答案。" },
    ],
    recall: [
      ["限流、熔断、降级的区别？","限流在入口拒绝过多请求保护自己；熔断在出口停止调用故障的下游；降级是被限流或熔断后返回缓存、默认值或备用服务。"],
      ["熔断器的三个状态怎么切换？","CLOSED 统计错误率，超过阈值（且达到最小请求数）→ OPEN；熔断时长到 → HALF_OPEN 放探测；成功 → CLOSED，失败 → OPEN。"],
      ["常见限流算法？","固定窗口（临界突刺）、滑动窗口（Sentinel）、漏桶（匀速）、令牌桶（允许突发，Guava RateLimiter）。"],
    ],
    task: "给 <code>MiniSentinel</code> 加一个令牌桶 <code>TokenBucket(capacity=5, ratePerSec=2)</code>：用逻辑时间按速率补令牌。用同样的请求时间点 <code>0,100,200,300,600,900,1000,1100,1300</code> 跑一遍，和滑动窗口的结果对比，写一句话说明两者对突发流量的处理有什么不同。",
    ai: "我今天学了 Sentinel 限流熔断。请你出一道场景题：\"AI 问答接口依赖外部大模型，平时 P99 是 2 秒，某天大模型变慢到 30 秒\"，让我说出限流、超时、熔断、降级分别怎么配，阈值怎么定。我答完后你追问半开状态和规则持久化，不要先给答案。",
  },

  230: {
    goal: "项目日 M33：给大模型调用加上超时、熔断、降级三件套，模拟上游故障证明系统不雪崩",
    why: "大模型是最慢、最不稳定的依赖；能讲清\"大模型挂了我的系统怎么办\"并拿出压测数据，是 AI 应用岗最有说服力的工程亮点",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>CompletableFuture</td><td>Java 的异步结果对象，类似 Promise，可 then / catch</td></tr><tr><td>信号量</td><td>限制同时进入的数量，像只有 50 个号的取号机</td></tr><tr><td>WireMock</td><td>模拟 HTTP 接口的工具，像前端的 Mock Service Worker</td></tr><tr><td>JMeter</td><td>压测工具，模拟很多用户同时发请求</td></tr><tr><td>P99</td><td>把耗时从小到大排，第 99% 位置的值，代表最慢那 1% 的体验</td></tr><tr><td>Actuator</td><td>Spring Boot 自带的监控端点，能看健康状态和指标</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>。目标：主模型故障时，请求<b>快速失败或切到备用模型</b>，线程池不被占满，前端有明确提示。先跑示例代码，看清降级链怎么一层层兜底，以及不设超时为什么会雪崩。</p>
<p><b>第 1 步：定超时预算（15 分钟）</b>。用户能接受的首字等待约 3 秒。主模型首字超时 3 秒，备用模型也 3 秒，网关总超时设 10 秒。示例最后三行算了一笔账：200 个线程的池子，50 QPS 打到一个挂 30 秒的上游，需要 1500 个线程，4 秒就耗尽；设了 3 秒超时需要 150 个线程；熔断打开后主模型占用 0 个线程。</p>
<p><b>第 2 步：超时（30 分钟）</b>。调大模型的 WebClient / OkHttp 设置连接超时 1 秒、首字超时 3 秒。流式接口还要设"两段数据之间的空闲超时"，防止模型吐了几个字就卡住。坑：只设了总超时，流式回答一长就被误杀。</p>
<p><b>第 3 步：熔断（40 分钟）</b>。用 Resilience4j（或 Sentinel）按慢调用比例熔断：超过 3 秒算慢，最近 10 次里慢调用超过 50% 且至少 5 次就打开，10 秒后半开放 1 个探测请求。注意：示例代码为了短，用了更简单的"连续失败 3 次就打开 10 秒"规则；项目里按上面的慢调用比例配置。两者流程相同：达到条件 → 打开 → 等一段时间 → 半开探测。</p>
<pre>resilience4j:
  circuitbreaker:
    instances:
      mainModel:
        sliding-window-size: 10
        minimum-number-of-calls: 5
        failure-rate-threshold: 50
        slow-call-duration-threshold: 3s
        slow-call-rate-threshold: 50
        wait-duration-in-open-state: 10s
        permitted-number-of-calls-in-half-open-state: 1
  timelimiter:
    instances:
      mainModel:
        timeout-duration: 3s</pre>
<pre>@CircuitBreaker(name = "mainModel", fallbackMethod = "useBackup")
@TimeLimiter(name = "mainModel")
public CompletableFuture&lt;Reply&gt; ask(String q) {
    return CompletableFuture.supplyAsync(() -&gt; mainModel.chat(q), modelPool);
}
// 降级方法：参数和原方法一样，最后多一个异常参数
public CompletableFuture&lt;Reply&gt; useBackup(String q, Throwable t) { ... }</pre>
<p><b>第 4 步：降级链（30 分钟）</b>。备用模型 → 缓存答案（精确匹配或语义缓存）→ 固定文案。响应里带 <code>source</code> 和 <code>degraded</code> 字段，方便前端展示和排查。示例输出覆盖了每一层：主模型超时走备用；熔断中不再调主模型；备用也挂了走缓存；缓存没有就返回兜底文案。</p>
<p><b>第 5 步：线程隔离（20 分钟）</b>。调大模型用独立线程池或信号量（Resilience4j Bulkhead），比如最多 50 个并发。坑：和其他接口共用 Tomcat 线程池，大模型一慢，登录、上传接口也跟着卡死，这就是雪崩。</p>
<p><b>第 6 步：前端提示（20 分钟）</b>。<code>degraded=true</code> 时在回答上方显示黄色提示条"主模型繁忙，当前为备用模型回答"；收到 429 时禁用发送按钮并倒计时。这一步是你的强项，做得细一点。</p>
<p><b>第 7 步：故障演练（35 分钟）</b>。用 WireMock 或一个本地 mock 服务让主模型 sleep 30 秒或返回 500；JMeter 50 并发压 2 分钟。记录：熔断打开的时间点、P99 响应时间、模型线程池活跃数（Actuator <code>/actuator/metrics</code>），同时访问登录接口证明它不受影响。</p>
<p><b>第 8 步：写面试讲法（10 分钟）</b>。按"问题 → 三件套 → 降级链 → 演练数据"写 4 句话。</p>`,
    code: { file: "ModelFallback.java", verified: true, src: "import java.util.*;\n\n// M33 原理验证：调大模型的\"超时 + 熔断 + 降级\"三件套，用逻辑时间模拟，输出确定\npublic class ModelFallback {\n    record Reply(String text, String source, boolean degraded) {} // degraded=true 时前端要显示\"当前为备用回答\"\n\n    // 模拟上游：主模型在 [1000, 20000) 故障，请求挂 30 秒不回；备用模型在 [14000, 17000) 也挂了\n    static long latencyOf(String model, long now) {\n        if (model.equals(\"主模型\") && now >= 1000 && now < 20000) return 30_000;\n        if (model.equals(\"备用模型\") && now >= 14000 && now < 17000) return 30_000;\n        return model.equals(\"主模型\") ? 800 : 1200;\n    }\n\n    static final long TIMEOUT = 3000;                // 超时：最多等 3 秒\n    static int fails = 0; static long openUntil = -1; // 熔断：连续失败 3 次，打开 10 秒\n    static final Map<String, String> cache = new HashMap<>(Map.of(\"什么是 RAG\", \"RAG = 先检索资料再让模型回答（缓存）\"));\n\n    static Reply ask(String q, long now) {\n        boolean open = now < openUntil;\n        if (!open) {\n            if (latencyOf(\"主模型\", now) <= TIMEOUT) { fails = 0; return new Reply(\"主模型回答：\" + q, \"主模型\", false); }\n            fails++;\n            if (fails >= 3) { openUntil = now + 10_000; fails = 0; }\n        }\n        // 降级第 1 层：备用模型（也要设超时）\n        if (latencyOf(\"备用模型\", now) <= TIMEOUT) return new Reply(\"备用模型回答：\" + q, \"备用模型\" + (open ? \"（熔断中，没调主模型）\" : \"（主模型超时）\"), true);\n        // 降级第 2 层：缓存答案；第 3 层：固定提示\n        String c = cache.get(q);\n        return c != null ? new Reply(c, \"缓存\", true) : new Reply(\"AI 服务繁忙，请稍后再试\", \"兜底文案\", true);\n    }\n\n    public static void main(String[] args) {\n        long[] times = {0, 1000, 4000, 7000, 10000, 15000, 16000, 18000, 21000};\n        for (long t : times) {\n            Reply r = ask(t == 16000 ? \"怎么部署\" : \"什么是 RAG\", t); // 16000ms 问一个缓存里没有的问题\n            System.out.printf(\"t=%5dms 来源=%s 降级=%s%n\", t, r.source(), r.degraded());\n        }\n        // 算一笔线程账：200 个线程的池子，50 QPS 打到故障的主模型\n        int pool = 200, qps = 50;\n        System.out.println(\"不设超时：每个请求占线程 30 秒，需要 \" + qps * 30 + \" 个线程，\" + pool / qps + \" 秒后线程池耗尽\");\n        System.out.println(\"超时 3 秒：需要 \" + qps * 3 + \" 个线程，池子扛得住，但每个用户白等 3 秒\");\n        System.out.println(\"熔断打开：直接走备用模型，主模型占用 0 个线程，响应 1.2 秒\");\n    }\n}", run: "java ModelFallback.java", output: "t=    0ms 来源=主模型 降级=false\nt= 1000ms 来源=备用模型（主模型超时） 降级=true\nt= 4000ms 来源=备用模型（主模型超时） 降级=true\nt= 7000ms 来源=备用模型（主模型超时） 降级=true\nt=10000ms 来源=备用模型（熔断中，没调主模型） 降级=true\nt=15000ms 来源=缓存 降级=true\nt=16000ms 来源=兜底文案 降级=true\nt=18000ms 来源=备用模型（主模型超时） 降级=true\nt=21000ms 来源=主模型 降级=false\n不设超时：每个请求占线程 30 秒，需要 1500 个线程，4 秒后线程池耗尽\n超时 3 秒：需要 150 个线程，池子扛得住，但每个用户白等 3 秒\n熔断打开：直接走备用模型，主模型占用 0 个线程，响应 1.2 秒" },
    quiz: [
      { code: "大模型接口不设超时，上游卡 30 秒，最直接的后果是？", opts: ["只是这个接口慢一点","线程被长时间占住，线程池耗尽，其他接口也不可用（雪崩）","大模型会自动断开"], ans: 1, explain: "示例算出 50 QPS 下 4 秒就能把 200 个线程耗尽。" },
      { code: "熔断器打开期间，示例代码怎么处理请求？", opts: ["照常调主模型","不调主模型，直接走备用模型，备用不行再走缓存和兜底文案","直接返回 500"], ans: 1, explain: "t=10000 和 t=15000 两个请求都没有调用主模型。" },
      { code: "为什么调大模型要用独立的线程池或信号量（舱壁隔离）？", opts: ["让大模型回答更快","大模型变慢时只占满自己的池子，不影响登录、上传等其他接口","节省内存"], ans: 1, explain: "舱壁隔离把故障限制在一个区域内，像船舱分隔防止整船进水。" },
    ],
    recall: [
      ["大模型服务挂了，你的系统怎么办？","3 秒超时快速失败；按慢调用比例熔断，打开后不再调主模型；降级到备用模型 → 缓存答案 → 兜底文案；独立线程池隔离；前端显示降级提示。"],
      ["为什么不设超时会雪崩？","慢请求长时间占住线程，线程池很快耗尽，所有接口排队，故障从一个依赖扩散到整个系统。"],
    ],
    task: "① 按第 1～5 步给问答服务加上超时、熔断、降级链和线程隔离 ② 前端实现降级提示条和 429 倒计时 ③ 故障演练：mock 主模型故障，JMeter 50 并发压 2 分钟，截图熔断打开时间、P99、线程池活跃数，并证明登录接口正常 ④ README 写清降级链和演练数据。⑤ 到\"项目\"页填仓库链接，勾选 M33 的验收标准。",
    ai: "我给 AI 知识库的大模型调用加了超时、熔断和降级（粘贴配置、代码和演练数据）。请按大厂 Code Review 标准检查：超时预算是否合理、流式接口的超时设置、熔断阈值、降级链是否有遗漏、线程隔离是否到位、演练能否证明不雪崩。只指出问题和原因，不要直接给改好的代码。",
  },

  231: {
    goal: "闭卷复盘第 33 周：把服务拆分、注册配置、网关、Feign、限流熔断串成一次请求的完整链路",
    why: "微服务题面试官喜欢让你\"讲一次请求从进来到返回经过了什么\"，能把各组件串起来才算真懂",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷画出"用户提问"这一次请求的完整链路：浏览器 → 网关（鉴权、限流）→ 问答服务 → Feign 调计费服务（Nacos 发现、负载均衡）→ 调大模型（超时、熔断、降级）→ 返回。每个节点标出用到的组件。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 225～230 天找漏，重点核对数字：心跳 5 / 15 / 30 秒、熔断三态的切换条件、超时预算。</li>
<li><b>30 分钟</b>：到"面试"页做一轮<b>系统设计</b>模拟面试（题目：设计一个高可用的 AI 问答服务），时间够再做一轮<b>项目深挖</b>，让面试官追问 M33。</li>
<li><b>5 分钟</b>：把错题记进错题本，规划下周。</li>
</ol>
<table>
<tr><th>知识点</th><th>一句话</th><th>最常见追问</th></tr>
<tr><td>服务拆分</td><td>按业务能力拆，数据自治，无循环依赖</td><td>什么情况下不该拆</td></tr>
<tr><td>注册中心</td><td>注册 → 心跳 → 剔除，消费方本地缓存</td><td>宕机后多久感知，中间怎么办</td></tr>
<tr><td>配置中心</td><td>长轮询 / gRPC 推送，比对 MD5</td><td>@RefreshScope 原理</td></tr>
<tr><td>网关</td><td>Route + Predicate + Filter</td><td>鉴权后怎么防伪造用户 ID</td></tr>
<tr><td>Feign</td><td>动态代理 + LoadBalancer</td><td>重试和超时预算</td></tr>
<tr><td>Sentinel</td><td>滑动窗口限流 + 三态熔断</td><td>半开状态怎么切换</td></tr>
<tr><td>M33</td><td>超时 + 熔断 + 降级 + 线程隔离</td><td>大模型挂了系统怎么办</td></tr>
</table>
<p><b>本周的主线</b>：微服务把一个进程拆成很多个，于是"找到对方"（注册中心）、"统一入口"（网关）、"互相调用"（Feign）、"对方出问题时保护自己"（限流熔断）都成了必须解决的问题。上周学的幂等、分布式事务就是在这些调用之上保证数据正确。</p>`,
    quiz: [
      { code: "用户 A 改一个需求，要同时发布用户、订单、计费三个服务，最可能的原因是？", opts: ["服务拆得刚好","拆分边界不对，变成了分布式单体","发布工具有问题"], ans: 1, explain: "经常一起改的代码被拆到了不同服务，违反高内聚。" },
      { code: "Nacos 临时实例宕机后，要超过 15 秒才从健康列表剔除，这十几秒里调用方可能还会调到它，靠什么兜底？", opts: ["重启 Nacos","调用方的超时 + 重试其他实例","什么都不用做"], ans: 1, explain: "剔除有延迟，调用方要设置合理超时并对幂等请求换实例重试。" },
      { code: "网关的 GlobalFilter 里，鉴权过滤器的 order 应该？", opts: ["越大越好，最后执行","比较小，尽早执行，没登录的请求不进入后面的过滤器","无所谓"], ans: 1, explain: "order 越小越先执行，鉴权失败尽早返回 401。" },
      { code: "OpenFeign 接口的实现类是怎么来的？", opts: ["手写","JDK 动态代理在运行时生成","编译期注解处理器生成"], ans: 1, explain: "Proxy.newProxyInstance 生成代理，调用进入 InvocationHandler。" },
      { code: "熔断器 HALF_OPEN 状态下，探测请求失败，会进入？", opts: ["CLOSED","OPEN，重新计时","HALF_OPEN 继续探测"], ans: 1, explain: "探测失败说明下游还没恢复，回到打开状态等待下一个熔断时长。" },
      { code: "大模型调用和登录接口共用一个线程池，大模型变慢时会怎样？", opts: ["只有问答变慢","线程被占满，登录也卡住","大模型会自动限速"], ans: 1, explain: "要用独立线程池或信号量做舱壁隔离。" },
    ],
    recall: [
      ["讲一次请求经过的微服务组件","网关鉴权限流 → 路由到服务（lb 从 Nacos 找实例）→ 服务间用 Feign + LoadBalancer 调用 → 调外部依赖时有超时、熔断、降级保护。"],
      ["本周最容易答错的 3 个点？","Nacos 心跳和剔除时间、blockHandler 和 fallback 的区别、非幂等请求不能随便重试。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week33-review.md</code> 写周复盘：① 画出\"用户提问\"的完整请求链路图，标出每个组件 ② 周测和模拟面试里答错的点及原因 ③ 用 5 句话讲清 M33 的超时熔断降级方案，带上演练数据 ④ 下周目标。push 到 GitHub。",
    ai: "请你扮演腾讯的后端面试官，围绕\"微服务\"做一场 20 分钟的模拟面试。从我的项目切入：\"你的 AI 知识库为什么拆成微服务？一次用户提问会经过哪些服务和组件？\"然后按 服务拆分 → 注册发现 → 网关鉴权 → Feign 重试 → 熔断降级 的顺序追问。一次只问一个问题，等我回答后点评，最后按 1～5 分给每个知识点打分并指出最薄弱的两个。",
  },
});

Object.assign(window.VISUALS, {
  218: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">网络断了以后，要么<b>拒绝请求保数据一致</b>（CP），要么<b>先给旧数据保能用</b>（AP）</div></div>
<div class="meta"><div class="emo">📞</div><div class="txt">两家分店电话线断了。一种做法是暂停办卡，等线通了再说（CP）；另一种是照常办，事后对账（AP）。</div></div>
<h4 class="vt">网络分区：{A, B} 和 {C} 联系不上</h4>
<div class="duo">
  <div class="side a"><h4>🔒 CP：保一致</h4><div class="sr">写入要多数派（≥2 个）确认</div><div class="sr ok">A 写 v2：成功</div><div class="sr bad">C 写 v3：拒绝，C 这边不可用</div><div class="sr">例子：ZooKeeper、etcd</div></div>
  <div class="side b"><h4>🟢 AP：保可用</h4><div class="sr">谁能联系上就写谁</div><div class="sr ok">C 写 v4：立刻成功</div><div class="sr bad">A 读 v2，C 读 v4，不一致</div><div class="sr">例子：Nacos 临时实例、Eureka</div></div>
</div>
<h4 class="vt">AP 路线怎么收场：BASE</h4>
<div class="steps">
  <div class="st"><b>1</b>基本可用：出故障先保核心功能，非核心降级</div>
  <div class="st"><b>2</b>软状态：允许"支付中"这类中间状态存在</div>
  <div class="st ok"><b>3</b>最终一致：分区恢复后按版本号合并，三个副本都变成 v4</div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>大家读到的都一样</td><td>一致性 C</td><td>多 tab 登录态同步</td></tr>
  <tr><td>总能给个回应</td><td>可用性 A</td><td>PWA 离线缓存</td></tr>
  <tr><td>网络断成两半</td><td>网络分区 P</td><td>-</td></tr>
  <tr><td>超过一半同意才算数</td><td>多数派 quorum</td><td>-</td></tr>
  <tr><td>版本大的覆盖小的</td><td>最后写入者胜 LWW</td><td>乐观更新以服务端为准</td></tr></table>`,

  219: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">雪花 ID = <b>时间戳 + 机器号 + 序列号</b>，每台机器自己发号，不用问别人</div></div>
<div class="meta"><div class="emo">🎫</div><div class="txt">像银行叫号：号码前面是日期时间，中间是窗口编号，后面是这个窗口今天的第几号。窗口之间不用商量，号也不会重复。</div></div>
<h4 class="vt">64 位怎么分（格子里是位数）</h4>
<div class="arr"><span class="al">符号</span><i class="z">1</i></div>
<div class="arr"><span class="al">时间</span><i>41</i><i>毫秒</i><i>69年</i></div>
<div class="arr"><span class="al">机器</span><i>10</i><i>1024台</i></div>
<div class="arr"><span class="al">序号</span><i>12</i><i>4096</i><i>每毫秒</i></div>
<h4 class="vt">三个要防的坑</h4>
<div class="traps">
  <div class="trap"><code>时钟回拨</code><b>可能重复</b><span>小回拨等待，大回拨拒绝发号</span></div>
  <div class="trap"><code>Pod 重启</code><b>机器号撞车</b><span>启动时去 Redis / ZooKeeper 领号</span></div>
  <div class="trap"><code>JSON 数字</code><b>前端丢精度</b><span>超过 2^53-1，Long 要转成字符串返回</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ UUID 做主键</b>无序插入，B+ 树频繁页分裂<br>36 个字符，索引变大</div>
  <div class="box right"><b>✅ 雪花 / 号段</b>趋势递增，按顺序追加<br>一个 long，8 字节</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>大致越来越大</td><td>趋势递增</td><td>-</td></tr>
  <tr><td>一次领一批号</td><td>号段模式 segment</td><td>分页预加载</td></tr>
  <tr><td>系统时间往回走</td><td>时钟回拨</td><td>-</td></tr>
  <tr><td>JS 能精确表示的最大整数</td><td>MAX_SAFE_INTEGER</td><td>Number.MAX_SAFE_INTEGER</td></tr></table>`,

  220: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">跨服务不能一起回滚，就<b>先预留</b>（TCC）、<b>做完再撤销</b>（Saga）或<b>一直重试到成功</b>（消息表）</div></div>
<div class="meta"><div class="emo">✈️</div><div class="txt">订机票、酒店、租车三件事分属三家公司。租车订不到，就按相反顺序先退酒店、再退机票，这就是 Saga 补偿。</div></div>
<h4 class="vt">Saga：正向一步步提交</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#3ecf8e">📦</div><b>扣库存</b><span>已提交</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">💰</div><b>扣余额</b><span>已提交</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">🎟️</div><b>发优惠券</b><span>失败</span></div>
</div>
<h4 class="vt">失败后倒着补偿</h4>
<div class="steps">
  <div class="st"><b>1</b>退回余额（补偿第 2 步）</div>
  <div class="st"><b>2</b>加回库存（补偿第 1 步）</div>
  <div class="st ok"><b>3</b>补偿也要幂等，失败就重试，多次失败转人工</div>
</div>
<h4 class="vt">一致性越强，性能越差</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">2PC</span><i style="width:95%;--c:#ff6b6b"></i><em>强一致 · 一直锁资源 · 最慢</em></div>
  <div class="cup"><span class="cup-n">TCC</span><i style="width:75%;--c:#f5b94a"></i><em>预留资源 · 写三个方法</em></div>
  <div class="cup"><span class="cup-n">Saga</span><i style="width:50%;--c:#6c8cff"></i><em>先提交后补偿 · 有中间态</em></div>
  <div class="cup"><span class="cup-n">消息表</span><i style="width:35%;--c:#3ecf8e"></i><em>异步重试 · 最终一致 · 最常用</em></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>先问大家能不能提交</td><td>两阶段提交 2PC</td><td>-</td></tr>
  <tr><td>先冻结，再确认或解冻</td><td>TCC</td><td>-</td></tr>
  <tr><td>做完了再撤销</td><td>Saga 补偿</td><td>撤销栈 undo</td></tr>
  <tr><td>没 Try 就收到 Cancel</td><td>空回滚</td><td>-</td></tr>
  <tr><td>和业务一起写进库的消息</td><td>本地消息表</td><td>离线请求队列</td></tr></table>`,

  221: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">分布式锁三件事：<b>加锁带过期</b>、<b>只删自己的锁</b>、<b>活着就续期</b></div></div>
<div class="meta"><div class="emo">🚻</div><div class="txt">像商场厕所门锁：进去要锁门；人晕倒了锁要能自动打开；你不能去开别人的锁；在里面久一点就按铃续时间。</div></div>
<h4 class="vt">一把合格的锁要过三道关</h4>
<div class="gates">
  <div class="gt g-in"><b>加锁</b>SET key uuid NX PX 30000<span>加锁和过期一条命令，崩了也会自动释放</span></div>
  <div class="gt g-chk"><b>续期</b>看门狗每 10 秒续到 30 秒<span>不传 leaseTime 才启用</span></div>
  <div class="gt g-safe"><b>释放</b>Lua：value 是我的才删<span>不会误删别人的锁</span></div>
</div>
<h4 class="vt">示例代码重现的三个坑</h4>
<div class="traps">
  <div class="trap"><code>不设过期</code><b>死锁</b><span>持有者崩了，谁都拿不到</span></div>
  <div class="trap"><code>直接 DEL</code><b>两人同时持有</b><span>删掉了别人刚加的锁</span></div>
  <div class="trap ok"><code>fencing token</code><b>旧请求被拒</b><span>写库时只认更大的编号</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>⚡ Redis / Redisson</h4><div class="sr">性能高，用得最多</div><div class="sr">看门狗、可重入开箱即用</div><div class="sr bad">主从切换可能丢锁</div></div>
  <div class="side b"><h4>🐘 ZooKeeper</h4><div class="sr">临时顺序节点，断开自动删</div><div class="sr">只监听前一个，没有惊群</div><div class="sr ok">CP，更可靠但更慢</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>不存在才设置</td><td>SET NX</td><td>-</td></tr>
  <tr><td>自动续时间的守护线程</td><td>看门狗 watchdog</td><td>心跳保活</td></tr>
  <tr><td>递增的令牌编号</td><td>fencing token</td><td>请求序号丢弃旧响应</td></tr>
  <tr><td>同一线程能再进</td><td>可重入</td><td>-</td></tr>
  <tr><td>一起醒来抢</td><td>惊群 / 羊群效应</td><td>-</td></tr></table>`,

  222: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">把机器和数据都放到<b>一个圆环</b>上，加机器时<b>只搬旁边一小段</b></div></div>
<div class="meta"><div class="emo">🕰️</div><div class="txt">像钟面上站着几个快递员，每个包裹顺时针交给遇到的第一个人。新来一个快递员，只接走他前面那段的包裹。</div></div>
<h4 class="vt">key 怎么找到机器：顺时针走</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🔑</div><b>算哈希</b><span>MD5(user:0)</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">⭕</div><b>落到环上</b><span>0 ~ 2^32-1</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">➡️</div><b>顺时针找点</b><span>ceilingEntry</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🖥️</div><b>属于哪台</b><span>cache-4</span></div>
</div>
<h4 class="vt">3 台扩到 4 台，要搬多少数据（理想 25%）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">取模</span><i style="width:75%;--c:#ff6b6b"></i><em>74.8% · 几乎全搬</em></div>
  <div class="cup"><span class="cup-n">环 1 点</span><i style="width:30%;--c:#f5b94a"></i><em>30.2% · 但最多 4399 最少 811</em></div>
  <div class="cup"><span class="cup-n">虚拟节点</span><i style="width:20%;--c:#3ecf8e"></i><em>20.2% · 分布也均匀</em></div>
</div>
<div class="pair"><div class="box wrong"><b>⚠️ 别搞混</b>Redis Cluster 不是一致性哈希</div>
  <div class="box right"><b>✅ 它用哈希槽</b>CRC16(key) % 16384<br>扩容时迁移槽</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>首尾相连的数字圈</td><td>哈希环</td><td>-</td></tr>
  <tr><td>一台机器放很多个点</td><td>虚拟节点</td><td>-</td></tr>
  <tr><td>找第一个不小于它的</td><td>ceilingEntry</td><td>有序数组二分查找</td></tr>
  <tr><td>固定 16384 个格子</td><td>哈希槽 slot</td><td>-</td></tr></table>`,

  223: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：<b>Token 挡重复提交</b>，<b>唯一索引挡重复上传</b>，<b>锁 + 条件更新挡超扣</b></div></div>
<div class="meta"><div class="emo">🎟️</div><div class="txt">像演唱会检票：每张票只能撕一次（Token）；同一个座位号不能卖两次（唯一索引）；检票口一次只放一人过（锁）。</div></div>
<h4 class="vt">一次扣配额请求，层层把关</h4>
<div class="gates">
  <div class="gt g-in"><b>幂等 Token</b>DEL idem:xxx<span>删成功才往下走，连点 20 次只过 1 次</span></div>
  <div class="gt g-chk"><b>Redisson 锁</b>lock:quota:1001<span>按用户加锁，包在事务外层</span></div>
  <div class="gt g-safe"><b>数据库兜底</b>WHERE remain &gt; 0<span>影响 0 行就是配额不足</span></div>
</div>
<h4 class="vt">示例代码的并发结果</h4>
<div class="traps">
  <div class="trap ok"><code>重复提交 20 次</code><b>成功 1 次</b><span>拦截 19 次</span></div>
  <div class="trap ok"><code>100 并发扣 50 配额</code><b>成功 50 次</b><span>剩余 0，没有超扣</span></div>
  <div class="trap ok"><code>同文件上传 5 次</code><b>入库 1 次</b><span>(user_id, sha256) 唯一</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 事务里面加锁</b>锁先释放、事务后提交<br>下一个请求读到旧配额</div>
  <div class="box right"><b>✅ 锁包住事务</b>事务提交后再释放锁</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>做一次和做多次一样</td><td>幂等</td><td>PUT 请求</td></tr>
  <tr><td>只能用一次的票</td><td>幂等 Token</td><td>表单防重复提交</td></tr>
  <tr><td>文件指纹</td><td>SHA-256</td><td>crypto.subtle.digest</td></tr>
  <tr><td>同时起跑的发令枪</td><td>CountDownLatch</td><td>Promise.all 同时发起</td></tr></table>`,

  224: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：分布式的题是<b>连着问</b>的，先闭卷画图，再让 AI 面试官<b>一路追问</b></div></div>
<div class="meta"><div class="emo">🧱</div><div class="txt">本周五块知识像一栋楼：底层是 CAP，往上是 ID、事务、锁、哈希。面试官会从顶楼一路问到地基。</div></div>
<h4 class="vt">第 32 周知识楼</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#ff7eb6"><div class="fl-l"><b>幂等 M32</b>第 223 天</div><div class="fl-r">Token、唯一索引、条件更新<em>考点：锁和事务谁在外层</em></div></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>一致性哈希</b>第 222 天</div><div class="fl-r">环、顺时针、虚拟节点<em>考点：Redis Cluster 用哈希槽</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>分布式锁</b>第 221 天</div><div class="fl-r">SET NX PX、Lua 释放、看门狗<em>考点：主从切换丢锁</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>分布式事务</b>第 220 天</div><div class="fl-r">2PC、TCC、Saga、本地消息表<em>考点：空回滚和悬挂</em></div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>分布式 ID</b>第 219 天</div><div class="fl-r">雪花 41 + 10 + 12 位<em>考点：时钟回拨、前端精度</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>CAP / BASE</b>第 218 天</div><div class="fl-r">分区时 C 和 A 二选一<em>考点：注册中心选 AP 还是 CP</em></div></div>
<div class="base"></div></div>
<h4 class="vt">今天约 2 小时</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸画图</b><span>不看资料</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>6 道题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>核对数字</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">30'</div><b>模拟面试</b><span>系统设计</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">5'</div><b>记错题</b><span>写周复盘</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>网络断成两半</td><td>网络分区</td></tr>
  <tr><td>重复做也没事</td><td>幂等</td></tr>
  <tr><td>失败了再试</td><td>重试</td></tr>
  <tr><td>最后一道防线</td><td>数据库约束兜底</td></tr></table>`,

  225: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">按<b>业务能力</b>拆，每个服务<b>只管自己的数据</b>，调用关系<b>不能绕圈</b></div></div>
<div class="meta"><div class="emo">🏬</div><div class="txt">像把杂货铺拆成商场里的专柜：每个专柜有自己的库存和收银台。专柜之间要货只能打电话问，不能进别人仓库搬。</div></div>
<h4 class="vt">AI 知识库按业务能力拆</h4>
<div class="tree">
  <div class="tn top">🚪 网关<i>鉴权、限流、路由</i></div>
  <div class="tk">
    <div class="tn">👤 用户服务<i>user 表</i></div>
    <div class="tn">📄 文档服务<i>切片向量化，单独扩容</i></div>
    <div class="tn">💬 问答服务<i>调大模型，限流熔断</i></div>
    <div class="tn shared">💳 计费服务<i>quota 只归它写</i></div>
  </div>
</div>
<h4 class="vt">示例代码查出的三个问题（按技术层拆）</h4>
<div class="traps">
  <div class="trap"><code>quota 表</code><b>两个服务同时写</b><span>共享数据库，拆了等于没拆</span></div>
  <div class="trap"><code>订单 ⇄ AI</code><b>循环依赖</b><span>两个服务没法独立发布</span></div>
  <div class="trap"><code>网关 → 4 层</code><b>同步链太深</b><span>每多一跳可用性就降一点</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 分布式单体</b>拆成多个服务，却要一起发布</div>
  <div class="box right"><b>✅ 先模块化单体</b>包和数据先分清，真需要时再拆</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一块业务的边界</td><td>限界上下文</td><td>业务模块目录</td></tr>
  <tr><td>自己的数据自己管</td><td>数据自治</td><td>组件私有 state</td></tr>
  <tr><td>系统长得像组织</td><td>康威定律</td><td>微前端按团队拆</td></tr>
  <tr><td>拆了又绑在一起</td><td>分布式单体</td><td>-</td></tr></table>`,

  226: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">服务<b>报到 + 定时报平安</b>，太久没消息就被<b>除名</b>；配置改了<b>主动推</b>给大家</div></div>
<div class="meta"><div class="emo">🏨</div><div class="txt">像酒店前台：客人入住要登记（注册），每天报一声平安（心跳），连续几天没消息就当退房（剔除）。</div></div>
<h4 class="vt">注册发现四步</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📝</div><b>注册</b><span>IP + 端口</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">💓</div><b>心跳</b><span>每 5 秒</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">⚠️</div><b>不健康</b><span>超过 15 秒</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">🗑️</div><b>删除</b><span>超过 30 秒</span></div>
</div>
<h4 class="vt">10.0.0.2 宕机后，健康列表里有几台（秒）</h4>
<div class="arr"><span class="al">t</span><i class="z">0</i><i class="z">5</i><i class="z">10</i><i class="z">15</i><i class="z">20</i><i class="z">25</i><i class="z">30</i><i class="z">35</i></div>
<div class="arr"><span class="al">健康</span><i>2</i><i>2</i><i>2</i><i>2</i><i>1</i><i>1</i><i>1</i><i>1</i></div>
<div class="arr"><span class="al">注册</span><i>2</i><i>2</i><i>2</i><i>2</i><i>2</i><i>2</i><i>2</i><i>1</i></div>
<h4 class="vt">配置中心：改一次，所有实例都收到</h4>
<div class="sock">
  <div class="sk-c">⚙️ ai-service.yaml<i>qps=100 → qps=20</i></div>
  <div class="sk-p">
    <div class="sk">🖥️ 实例 1 收到推送</div>
    <div class="sk">🖥️ 实例 2 收到推送</div>
    <div class="sk future">🖥️ 新扩容的实例<i>启动时拉取最新配置</i></div>
  </div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>报平安</td><td>心跳 heartbeat</td><td>WebSocket ping</td></tr>
  <tr><td>除名</td><td>剔除 eviction</td><td>-</td></tr>
  <tr><td>请求挂着等变化</td><td>长轮询</td><td>long polling</td></tr>
  <tr><td>改配置不重启</td><td>@RefreshScope</td><td>远程 Feature Flag</td></tr>
  <tr><td>环境 / 分组 / 文件</td><td>namespace / group / dataId</td><td>.env.production</td></tr></table>`,

  227: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">网关是<b>唯一的大门</b>：先<b>查证件</b>，再<b>贴好标签</b>，最后<b>指路</b>到对应服务</div></div>
<div class="meta"><div class="emo">🏢</div><div class="txt">像写字楼前台：没工牌不让进（401）；进门时前台给你贴访客贴（X-User-Id），你自己写的贴纸撕掉；再告诉你去几楼。</div></div>
<h4 class="vt">一个请求穿过过滤器链</h4>
<div class="gates">
  <div class="gt g-in"><b>防伪造 order=-200</b>删掉客户端带的 X-User-Id<span>只信网关写入的</span></div>
  <div class="gt g-chk"><b>鉴权 order=-100</b>白名单放行，其余校验 JWT<span>不通过 → 401</span></div>
  <div class="gt g-safe"><b>路由转发</b>/api/ai/chat → lb://ai-service/chat<span>StripPrefix=2，带上 X-User-Id=1001</span></div>
</div>
<h4 class="vt">一条路由由三部分组成</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>Route</b>id=ai，uri=lb://ai-service<i>一条转发规则</i></div>
  <div class="nb n2"><div class="nl"><b>Predicate</b>Path=/api/ai/**<i>什么请求走这条</i></div>
    <div class="nb n3"><div class="nl"><b>Filter</b>StripPrefix=2、鉴权、限流<i>转发前后做什么</i></div></div></div></div></div>
<div class="pair"><div class="box wrong"><b>❌ 过滤器里查数据库</b>阻塞 Netty 线程，整个网关变慢</div>
  <div class="box right"><b>✅ 无状态验签</b>JWT 本地验签，或用响应式客户端</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>转发规则</td><td>Route</td><td>路由表</td></tr>
  <tr><td>匹配条件</td><td>Predicate</td><td>路由 path 匹配</td></tr>
  <tr><td>前后加工</td><td>Filter / GlobalFilter</td><td>Next.js middleware</td></tr>
  <tr><td>去掉路径前缀</td><td>StripPrefix</td><td>rewrite</td></tr>
  <tr><td>从注册中心找实例</td><td>lb://</td><td>-</td></tr></table>`,

  228: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Feign 让你<b>像调本地方法一样调远程服务</b>，背后是<b>动态代理 + 负载均衡</b></div></div>
<div class="meta"><div class="emo">📮</div><div class="txt">像寄快递只写收件人名字，快递公司（代理）查地址、挑网点（负载均衡），送不到就换个网点再送。</div></div>
<h4 class="vt">一次 Feign 调用</h4>
<div class="sock">
  <div class="sk-c">📜 interface QuotaClient<i>@GetMapping("/quota/{uid}")</i></div>
  <div class="sk-p">
    <div class="sk">🖥️ 10.0.0.1</div>
    <div class="sk">🖥️ 10.0.0.2（宕机，换下一台）</div>
    <div class="sk">🖥️ 10.0.0.3</div>
  </div>
</div>
<h4 class="vt">平滑加权轮询 5:1:1，7 次选择</h4>
<div class="arr"><span class="al">次</span><i class="z">1</i><i class="z">2</i><i class="z">3</i><i class="z">4</i><i class="z">5</i><i class="z">6</i><i class="z">7</i></div>
<div class="arr"><span class="al">选</span><i>1</i><i>1</i><i>2</i><i>1</i><i>3</i><i>1</i><i>1</i></div>
<div class="duo">
  <div class="side a"><h4>✅ 可以重试</h4><div class="sr">GET 查询</div><div class="sr">连接失败（对方没收到）</div><div class="sr">带幂等 Token 的写请求</div></div>
  <div class="side b"><h4>❌ 别乱重试</h4><div class="sr">没做幂等的扣费 POST</div><div class="sr">读超时（对方可能已处理）</div><div class="sr bad">重试 × 超时超过上游预算</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>运行时生成的替身</td><td>动态代理 Proxy</td><td>JS Proxy</td></tr>
  <tr><td>挑一台机器</td><td>负载均衡</td><td>-</td></tr>
  <tr><td>按配置高低分配</td><td>加权轮询</td><td>-</td></tr>
  <tr><td>给下游加请求头</td><td>RequestInterceptor</td><td>axios 拦截器</td></tr>
  <tr><td>总时间不能超</td><td>超时预算</td><td>AbortSignal.timeout</td></tr></table>`,

  229: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>限流</b>挡住太多请求，<b>熔断</b>暂停调用坏掉的下游，<b>降级</b>给个备用答案</div></div>
<div class="meta"><div class="emo">⚡</div><div class="txt">像家里的电闸：电器出故障就跳闸（熔断），过一会儿试着合闸（半开）。不跳闸，整栋楼都可能烧坏。</div></div>
<h4 class="vt">滑动窗口：1 秒拆成 4 格，QPS 上限 5</h4>
<div class="arr"><span class="al">ms</span><i>0</i><i>100</i><i>200</i><i>300</i><i>600</i><i class="z">900</i><i>1000</i><i>1100</i><i>1300</i></div>
<div class="arr"><span class="al">结果</span><i>✓</i><i>✓</i><i>✓</i><i>✓</i><i>✓</i><i class="z">✗</i><i>✓</i><i>✓</i><i>✓</i></div>
<h4 class="vt">熔断器三个状态</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🟢</div><b>关闭</b><span>正常调用，统计错误率</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">🔴</div><b>打开</b><span>错误率 &gt; 50%，直接降级</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🟡</div><b>半开</b><span>5 秒后放 1 个探测</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">🔁</div><b>结果</b><span>成功→关闭，失败→打开</span></div>
</div>
<div class="traps">
  <div class="trap"><code>t=400</code><b>OPEN</b><span>5 个请求错了 4 个</span></div>
  <div class="trap"><code>t=5400</code><b>OPEN</b><span>探测失败，重新计时</span></div>
  <div class="trap ok"><code>t=10400</code><b>CLOSED</b><span>下游恢复，探测成功</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>每秒最多放多少</td><td>限流 QPS</td><td>节流 throttle</td></tr>
  <tr><td>跳闸</td><td>熔断 circuit breaker</td><td>失败多次后停止重试</td></tr>
  <tr><td>试着合闸</td><td>半开 HALF_OPEN</td><td>-</td></tr>
  <tr><td>备用答案</td><td>降级 fallback</td><td>错误边界的兜底 UI</td></tr>
  <tr><td>按时间格子统计</td><td>滑动窗口</td><td>-</td></tr></table>`,

  230: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：大模型挂了，<b>3 秒超时</b>、<b>熔断不再调</b>、<b>一层层换备用答案</b>，系统不跟着倒</div></div>
<div class="meta"><div class="emo">🚒</div><div class="txt">像医院急诊：主治医生不在，先找值班医生；值班也忙，先按常见病处理；都不行就请病人稍等，不能让走廊堵死。</div></div>
<h4 class="vt">降级链：一层不行换下一层</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🤖</div><b>主模型</b><span>超时 3 秒</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🤖</div><b>备用模型</b><span>degraded=true</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">💾</div><b>缓存答案</b><span>精确 / 语义缓存</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#8b91a5">💬</div><b>兜底文案</b><span>请稍后再试</span></div>
</div>
<h4 class="vt">50 QPS 打到挂 30 秒的上游，要占多少线程（池子 200）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">不设超时</span><i style="width:100%;--c:#ff6b6b"></i><em>1500 个 · 4 秒耗尽 · 雪崩</em></div>
  <div class="cup"><span class="cup-n">超时 3 秒</span><i style="width:30%;--c:#f5b94a"></i><em>150 个 · 扛得住但用户白等</em></div>
  <div class="cup"><span class="cup-n">熔断打开</span><i style="width:2%;--c:#3ecf8e"></i><em>0 个 · 直接走备用模型</em></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 和其他接口共用线程池</b>大模型一慢，登录也卡住</div>
  <div class="box right"><b>✅ 舱壁隔离</b>大模型独立线程池，最多 50 并发</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>等多久就放弃</td><td>超时 timeout</td><td>AbortController</td></tr>
  <tr><td>一处故障拖垮全部</td><td>雪崩</td><td>-</td></tr>
  <tr><td>分舱防进水</td><td>舱壁隔离 Bulkhead</td><td>-</td></tr>
  <tr><td>当前是备用回答</td><td>degraded 标记</td><td>黄色提示条</td></tr>
  <tr><td>故意制造故障</td><td>故障演练</td><td>Mock 接口返回 500</td></tr></table>`,

  231: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：把本周组件串成<b>一次提问请求的完整链路</b>，再让 AI 面试官<b>顺着链路追问</b></div></div>
<div class="meta"><div class="emo">🚇</div><div class="txt">一次请求像坐地铁：进站安检（网关），查线路图（注册中心），换乘（Feign），某站故障就跳站或改走公交（熔断降级）。</div></div>
<h4 class="vt">第 33 周知识楼</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#ff7eb6"><div class="fl-l"><b>限流熔断 M33</b>第 230 天</div><div class="fl-r">超时、熔断、降级链、舱壁<em>考点：大模型挂了怎么办</em></div></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>Sentinel</b>第 229 天</div><div class="fl-r">滑动窗口、三态熔断<em>考点：半开怎么切换</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>Feign</b>第 228 天</div><div class="fl-r">动态代理、平滑加权轮询<em>考点：什么请求能重试</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>网关</b>第 227 天</div><div class="fl-r">Route、Predicate、Filter<em>考点：防伪造用户 ID</em></div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>Nacos</b>第 226 天</div><div class="fl-r">心跳 5 / 15 / 30 秒、配置推送<em>考点：宕机后多久感知</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>服务拆分</b>第 225 天</div><div class="fl-r">业务能力、数据自治、无环<em>考点：什么时候不该拆</em></div></div>
<div class="base"></div></div>
<h4 class="vt">今天按顺序走</h4>
<div class="steps">
  <div class="st"><b>1</b>10 分钟：白纸画出"用户提问"的请求链路</div>
  <div class="st"><b>2</b>15 分钟：做 6 道周测，过复习卡</div>
  <div class="st"><b>3</b>15 分钟：对照第 225～230 天找漏，核对数字</div>
  <div class="st"><b>4</b>30 分钟："面试"页选系统设计，再做一轮项目深挖</div>
  <div class="st ok"><b>5</b>5 分钟：记错题，写周复盘</div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>统一大门</td><td>网关</td></tr>
  <tr><td>通讯录</td><td>注册中心</td></tr>
  <tr><td>远程调用</td><td>OpenFeign</td></tr>
  <tr><td>保护自己</td><td>限流 / 熔断 / 降级</td></tr></table>`,
});
