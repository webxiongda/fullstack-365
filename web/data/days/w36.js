// 第 246～259 天（第 36～37 周：系统设计（上）、系统设计（下））
// 所有 verified: true 的代码都已在 JDK 21 实际运行，output 为真实输出。
Object.assign(window.DAYS, {
  246: {
    goal: "能用\"需求澄清 → 容量估算 → 核心架构 → 数据模型 → 关键流程 → 扩展与瓶颈 → 面试追问\"七步框架答系统设计题，并当场口算 QPS 和存储",
    why: "大厂高级岗二面、三面几乎必考系统设计。面试官看的是你有没有结构、会不会算账、能不能讲清取舍，背标准答案没用",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>DAU</td><td>日活跃用户数：一天内至少打开过一次的人数</td></tr><tr><td>Base62</td><td>用 0-9、a-z、A-Z 共 62 个字符写数字，类似 toString(36)</td></tr><tr><td>ES</td><td>Elasticsearch，专做全文搜索的数据库，第 253 天细讲</td></tr><tr><td>对象存储</td><td>存图片、视频等文件的云服务（OSS / S3），按 URL 读写</td></tr><tr><td>分片键</td><td>分库分表时决定"这行放哪个库"的字段，比如 user_id</td></tr></table>
<p><b>结论</b>：系统设计题没有标准答案，面试官给你 40 分钟，是想看你像带过项目的人一样推进：先问清楚要做什么，再算清楚有多大，然后才画架构。<b>一上来就画 Redis + Kafka 是最常见的扣分点。</b></p>
<table>
<tr><th>步骤</th><th>时间</th><th>要产出什么</th><th>常见坑</th></tr>
<tr><td>① 需求澄清</td><td>5 分钟</td><td>功能需求 3～5 条（只做核心）、非功能需求（延迟、可用性、一致性）</td><td>不问就开干，做了一堆面试官不关心的功能</td></tr>
<tr><td>② 容量估算</td><td>5 分钟</td><td>读写 QPS（平均 + 峰值）、存储、带宽、缓存大小</td><td>只说"量很大"，没有数字</td></tr>
<tr><td>③ 核心架构</td><td>10 分钟</td><td>一张框图：客户端 → 网关 → 服务 → 缓存 / DB / MQ</td><td>组件堆满却说不出每个为什么在那</td></tr>
<tr><td>④ 数据模型</td><td>5 分钟</td><td>核心表、主键、索引、分片键</td><td>忘了索引和分片键</td></tr>
<tr><td>⑤ 关键流程</td><td>8 分钟</td><td>读路径、写路径各走一遍</td><td>只讲正常流程，不讲失败重试</td></tr>
<tr><td>⑥ 扩展与瓶颈</td><td>5 分钟</td><td>单点、热点、一致性、降级方案</td><td>说"加机器就行"</td></tr>
<tr><td>⑦ 面试追问</td><td>剩余</td><td>主动说出 1～2 个你知道的薄弱点</td><td>被问住就慌，其实可以说"我会这样取舍"</td></tr>
</table>
<p><b>容量估算的常用数字</b>（记量级，不用精确）：</p>
<ul>
<li>一天 86400 秒，口算按 <b>10^5 秒</b>；平均 QPS = 日请求量 ÷ 10^5，<b>峰值 ≈ 平均 × 2～3</b>。</li>
<li>单机经验值：MySQL 简单查询几千～1 万 QPS，写入几千；Redis 单实例约 10 万 QPS；一台 Java 服务几百～几千 QPS（看业务复杂度）。</li>
<li>2^10 = 1024 ≈ 10^3（千，对应 KB），2^20 ≈ 10^6（百万，对应 MB），2^30 ≈ 10^9（十亿，对应 GB），2^40 ≈ 10^12（万亿，对应 TB）。括号里的单位是字节数的量级：比如 10 亿字节 ≈ 1 GB。口算时把二进制（1024）和十进制（1000）当成相等，误差不到 10%，不影响量级判断。</li>
<li>二八定律：20% 的热数据承担 80% 的访问，缓存按热数据算。</li>
</ul>
<p><b>示例：短链系统的估算过程</b>（示例代码就是这段计算）：日活 1 亿，每 10 人生成 1 条 → 每天写 1000 万条 → 写 QPS 约 115，峰值约 345；读写比 100:1 → 读 QPS 约 1.16 万，峰值约 3.5 万。每条 500 字节，5 年 182.5 亿条，约 8.3 TB；热点缓存约 1 GB，一个 Redis 就够。<b>结论直接指导设计</b>：写不高，单库发号够用；读高，必须有缓存；数据量 TB 级，要分库分表。</p>
<p><b>通用架构模板</b>：客户端 → CDN（静态资源）→ 负载均衡 / API 网关（鉴权、限流）→ 无状态业务服务（可横向扩展）→ 缓存（Redis）→ 数据库（主从，读多就加从库，量大就分片）；耗时或可以晚点做的事丢 MQ 异步处理；文件进对象存储，搜索进 ES。每道题都是在这个模板上做加减法。</p>
<p><b>和前端的对比</b>：这套流程跟你写前端技术方案很像。需求澄清像对齐 PRD，容量估算像评估首屏资源和接口并发，扩展与瓶颈像考虑弱网和降级。区别是后端要把"量"放在最前面，量决定架构。</p>
<p><b>面试追问准备</b>：被问"估算不准怎么办"，回答：估算是为了定数量级，选型差 10 倍才会变；上线后用压测和监控数据修正。被问"为什么峰值乘 3"，回答：经验值，有活动或热点事件时要按历史峰值或乘 5～10 准备，并配合限流兜底。</p>
<p><b>面试这样答：</b>"我答系统设计按七步走：先花几分钟澄清核心功能和非功能指标，比如延迟、可用性、一致性要求；然后做容量估算，用日活算出读写 QPS 和峰值、存储和缓存大小，用数字决定要不要缓存、要不要分库分表；接着画核心架构，讲清每个组件为什么存在；再给出核心表结构、索引和分片键；然后分别走一遍读写流程，包括失败重试；最后讲热点、单点、一致性这些瓶颈和降级方案。整个过程我会主动说明取舍，而不是堆组件。"</p>`,
    code: { file: "CapacityEstimate.java", verified: true, src: "// 系统设计第 2 步：容量估算。以\"短链系统\"为例，把 DAU 换算成 QPS、存储、带宽、缓存\npublic class CapacityEstimate {\n    static final long DAY = 86_400;          // 一天的秒数，口算时按 10^5 取整\n\n    static String human(double bytes) {      // 字节数换算成 GB / TB，方便口头报数\n        String[] u = {\"B\", \"KB\", \"MB\", \"GB\", \"TB\", \"PB\"};\n        int i = 0;\n        while (bytes >= 1024 && i < u.length - 1) { bytes /= 1024; i++; }\n        return String.format(\"%.1f %s\", bytes, u[i]);\n    }\n\n    public static void main(String[] args) {\n        long dau = 100_000_000L;              // 日活 1 亿\n        double writePerUser = 0.1;            // 每 10 个用户每天生成 1 条短链\n        double readWriteRatio = 100;          // 读写比 100:1，短链是典型读多写少\n        int peakFactor = 3;                   // 峰值 ≈ 平均值 × 3（晚高峰、热点事件）\n\n        long writesPerDay = (long) (dau * writePerUser);\n        long readsPerDay = (long) (writesPerDay * readWriteRatio);\n        long writeQps = writesPerDay / DAY, readQps = readsPerDay / DAY;\n        System.out.println(\"每天新增短链：\" + writesPerDay + \" 条\");\n        System.out.println(\"写 QPS：平均 \" + writeQps + \"，峰值 \" + writeQps * peakFactor);\n        System.out.println(\"读 QPS：平均 \" + readQps + \"，峰值 \" + readQps * peakFactor);\n        // 口算版：1000 万 / 10^5 秒 = 100，误差在一个数量级以内就够用\n        System.out.println(\"口算写 QPS ≈ \" + writesPerDay / 100_000);\n\n        int recordBytes = 500;                // 一条记录：短码 + 长链 + 创建人 + 时间 + 索引开销\n        int years = 5;\n        double storage = (double) writesPerDay * 365 * years * recordBytes;\n        System.out.println(years + \" 年存储：\" + human(storage) + \"（不含副本）\");\n        System.out.println(\"总条数：\" + writesPerDay * 365 * years + \"，6 位 Base62 够用（62^6 ≈ 568 亿），留余量用 7 位\");\n\n        // 带宽：每次跳转返回约 500 字节的 302 响应\n        double bandwidth = readQps * peakFactor * 500.0 * 8 / 1_000_000;\n        System.out.println(String.format(\"峰值出口带宽：%.0f Mbps\", bandwidth));\n\n        // 缓存：二八定律，20% 的热门短链承担 80% 的访问，缓存一天内的热门数据\n        double cache = writesPerDay * 0.2 * recordBytes;\n        System.out.println(\"热点缓存：\" + human(cache) + \" → 单个 Redis 就能放下\");\n    }\n}", run: "java CapacityEstimate.java", output: "每天新增短链：10000000 条\n写 QPS：平均 115，峰值 345\n读 QPS：平均 11574，峰值 34722\n口算写 QPS ≈ 100\n5 年存储：8.3 TB（不含副本）\n总条数：18250000000，6 位 Base62 够用（62^6 ≈ 568 亿），留余量用 7 位\n峰值出口带宽：139 Mbps\n热点缓存：953.7 MB → 单个 Redis 就能放下" },
    quiz: [
      { code: "面试官说\"设计一个短链系统\"，你的第一句话最好是？", opts: ["\"我先写一下 Base62 算法\"","\"这题我做过，标准答案是……\"","\"我用 Redis + Kafka + 分库分表来做\"","\"先确认几个需求：需要自定义短码和过期吗？日活和读写比大概多少？\""], ans: 3, explain: "第一步是需求澄清，问清功能范围和量级，后面的设计都依赖它。" },
      { code: "每天 2000 万次请求，平均 QPS 口算约是多少？", opts: ["约 200","约 2000","约 2 万","约 20"], ans: 0, explain: "2000 万 ÷ 10^5 秒 = 200。精确值是 231，量级一致就够。" },
      { code: "估算出读 QPS 峰值 3.5 万、写 QPS 峰值 345，最合理的推论是？", opts: ["读写都要分库分表","写压力小，单库能扛；读压力大，必须加缓存","不需要缓存，MySQL 能扛 3.5 万","必须用 MQ 削峰写入"], ans: 1, explain: "单个 MySQL 扛不住 3.5 万读，但几百写入毫无压力，所以重点是缓存。" },
      { code: "哪种说法最不该在扩展与瓶颈环节说？", opts: ["\"超过容量时限流降级，保护核心链路\"","\"热点数据用本地缓存 + Redis 两级\"","\"有问题就加机器\"","\"数据库单点用主从 + 自动切换\""], ans: 2, explain: "加机器解决不了热点 key、单点、一致性问题，面试官会认为你没想过瓶颈在哪。" },
    ],
    recall: [
      ["系统设计答题的七步？","需求澄清 → 容量估算 → 核心架构 → 数据模型 → 关键流程 → 扩展与瓶颈 → 面试追问。"],
      ["QPS 怎么口算？","日请求量 ÷ 10^5 秒得平均 QPS，峰值按平均的 2～3 倍；活动场景按历史峰值准备并配限流。"],
      ["容量估算的结果怎么用？","决定架构：读高加缓存，写高考虑 MQ 削峰和分片，存储 TB 级要分库分表，热数据大小决定缓存规格。"],
    ],
    task: "用七步框架给\"<b>知识库问答平台的评论区</b>\"做一份 1 页纸设计（写在 <code>system-design/01-framework.md</code>）：① 列 3 条功能需求和 2 条非功能需求 ② 假设日活 500 万，写出 QPS、存储的估算过程（每一步有数字）③ 用文字画出架构 ④ 写出评论表的字段、主键和索引。限时 20 分钟，不查资料。",
    ai: "我在练系统设计的答题框架。请你扮演大厂面试官，给我出一道中等难度的系统设计题，然后只做两件事：1) 我每完成一步（需求澄清、容量估算……）你就判断我有没有跳步、有没有给出具体数字；2) 对每一步提一个追问。不要给我参考答案，等我全部答完再按\"结构、估算、取舍\"三项打分。",
  },

  247: {
    goal: "能完整设计一个短链系统，讲清发号器 + Base62、301 和 302 的选择、缓存与布隆过滤器",
    why: "短链是系统设计的\"入门必考题\"，它把 ID 生成、读多写少的缓存设计、分库分表一次全考到",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>布隆过滤器</td><td>多个哈希把 key 标到位数组；查时有一位是 0 就肯定没存过，全 1 只是可能存在</td></tr><tr><td>雪花算法</td><td>64 位 ID = 时间戳 + 机器号 + 序号，各机器本地生成、大致递增</td></tr><tr><td>MD5</td><td>把任意文本算成 32 位十六进制摘要，同样输入同样输出，可用来查重</td></tr><tr><td>号段双 buffer</td><td>内存备两段号：当前段快用完就异步领下一段，切换时不卡</td></tr></table>
<p><b>结论</b>：短链 = <b>发号器生成唯一 ID + Base62 编码</b>成 7 位短码；跳转是读多写少的典型场景，靠 <b>Redis 缓存 + 布隆过滤器</b>扛住；用 <b>302</b> 才能统计点击。</p>
<p><b>① 需求澄清</b>：功能：长链转短链、访问短链跳转、可选的自定义短码和过期时间、点击统计。非功能：跳转延迟低（P99 几十毫秒）、高可用、短码不能被轻易遍历。</p>
<p><b>② 容量估算</b>（沿用第 246 天的数字）：写 QPS 平均 115、峰值约 345；读 QPS 平均 1.16 万、峰值约 3.5 万；5 年 182.5 亿条、约 8.3 TB。62^6 ≈ 568 亿，6 位够用，留余量选 7 位（62^7 ≈ 3.5 万亿）。</p>
<p><b>③ 核心架构</b>：生成服务（校验 URL → 去重 → 发号 → 编码 → 落库）；跳转服务（无状态，前面放 Redis）；统计服务（跳转时发 MQ 消息，异步累计，不拖慢跳转）。</p>
<p><b>④ 数据模型</b>：</p>
<pre>short_url(
  id          BIGINT PRIMARY KEY,      -- 发号器生成
  code        VARCHAR(8) UNIQUE,       -- Base62 短码，也是分片键
  long_url    VARCHAR(2048),
  url_md5     CHAR(32) UNIQUE,         -- 长链去重
  expire_at   DATETIME, created_at DATETIME)</pre>
<p><b>ID 生成方案对比</b>：</p>
<table>
<tr><th>方案</th><th>优点</th><th>问题</th></tr>
<tr><td>长链哈希取前几位</td><td>无需发号器</td><td>会冲突，冲突要加盐重试；查重要多查一次库</td></tr>
<tr><td>数据库自增 + Base62</td><td>简单、不冲突</td><td>单库是瓶颈；短码连续可被遍历</td></tr>
<tr><td><b>号段模式</b> + Base62</td><td>每次从库里领 1000 个号，本地发完再领，库压力降 1000 倍</td><td>服务重启会浪费一段号（可接受）</td></tr>
<tr><td>雪花算法</td><td>完全本地生成</td><td>64 位 ID 编码后 11 位，太长</td></tr>
</table>
<p>示例代码用号段模式：发了 2502 个号只访问数据库 3 次。连续短码可被遍历的问题，可以先对 ID 做一次可逆的混淆（比如乘一个大质数再取模，或打乱字母表顺序）再编码。</p>
<p><b>⑤ 关键流程</b>：</p>
<ul>
<li><b>生成</b>：校验 URL 合法、是否在黑名单 → 按 url_md5 查重，已存在直接返回 → 发号 → Base62 → 写库 → 写缓存。</li>
<li><b>跳转</b>：查 Redis → 命中直接 302；未命中先查<b>布隆过滤器</b>，说"肯定不存在"就直接 404，防止恶意请求随机短码打穿到数据库 → 查库 → 回填缓存 → 302。</li>
<li><b>301 还是 302</b>：301 永久重定向，浏览器会缓存，下次不再请求你，省流量但<b>统计不到点击</b>；302 临时重定向，每次都经过你的服务，能统计、能随时改目标或下线。要统计就选 302。</li>
</ul>
<p><b>⑥ 扩展与瓶颈</b>：热门短链（比如春晚活动链接）用本地缓存再挡一层；数据按 code 哈希分库分表，跳转只靠 code 就能定位分片；生成接口要按用户限流，防止被刷号；跳转接口没有登录态，按 IP 限流，挡住脚本随机扫短码；钓鱼链接要接入安全检测。</p>
<p><b>和前端的对比</b>：Base62 和 JS 的 <code>(255).toString(36)</code> 是同一个原理，只是字母表多了大写字母。</p>
<p><b>⑦ 面试追问</b>：同一个长链多次提交返回同一个短码吗？（看业务，想省号就用 url_md5 唯一索引去重；需要按用户分别统计就每次生成新的。）发号器挂了怎么办？（号段双 buffer：用到 10% 时异步预取下一段，数据库短暂不可用也能撑一会。）</p>
<p><b>面试这样答：</b>"短链核心是把一个唯一 ID 用 Base62 编码成 7 位短码。按日活 1 亿估算，写 QPS 只有几百，读峰值几万，5 年 8 TB。所以 ID 我用号段模式发号，每次从数据库领 1000 个号，库压力很小；跳转走 Redis 缓存，未命中先过布隆过滤器挡住不存在的短码，再查库回填。重定向用 302，这样每次访问都经过服务端，能异步发 MQ 做点击统计。数据按短码哈希分库分表，热门链接再加一层本地缓存。"</p>`,
    code: { file: "ShortUrl.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.atomic.AtomicLong;\n\n// 短链核心：号段发号器生成唯一 ID → Base62 编码成短码；同一长链重复提交返回同一短码\npublic class ShortUrl {\n    static final String ALPHABET = \"0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ\";\n\n    // 模拟数据库里的号段表：UPDATE id_segment SET max_id = max_id + step，每次领一段\n    static final AtomicLong DB_MAX_ID = new AtomicLong(56_800_235_584L); // 从 62^6 起步，保证短码至少 7 位\n    static final int STEP = 1000;\n    static long cur = 0, max = -1;\n    static int dbCalls = 0;\n\n    static synchronized long nextId() {\n        if (cur > max) {                       // 本地号段用完，才访问一次数据库\n            long end = DB_MAX_ID.addAndGet(STEP);\n            cur = end - STEP; max = end - 1; dbCalls++;\n        }\n        return cur++;\n    }\n\n    static String encode(long id) {            // 十进制 → 62 进制，和 Number.toString(36) 同理\n        StringBuilder sb = new StringBuilder();\n        do { sb.append(ALPHABET.charAt((int) (id % 62))); id /= 62; } while (id > 0);\n        return sb.reverse().toString();\n    }\n\n    static long decode(String code) {\n        long id = 0;\n        for (char c : code.toCharArray()) id = id * 62 + ALPHABET.indexOf(c);\n        return id;\n    }\n\n    static final Map<String, String> codeToUrl = new HashMap<>(); // 生产上是 MySQL 表 + Redis 缓存\n    static final Map<String, String> urlToCode = new HashMap<>(); // 长链去重：对长链 MD5 建唯一索引\n\n    static String shorten(String url) {\n        String exist = urlToCode.get(url);\n        if (exist != null) return exist;      // 重复提交返回同一个短码，避免浪费号\n        String code = encode(nextId());\n        codeToUrl.put(code, url); urlToCode.put(url, code);\n        return code;\n    }\n\n    public static void main(String[] args) {\n        System.out.println(\"62^6 = \" + (long) Math.pow(62, 6) + \"，62^7 = \" + (long) Math.pow(62, 7));\n        System.out.println(\"encode(0)=\" + encode(0) + \"，encode(61)=\" + encode(61) + \"，encode(62)=\" + encode(62));\n        String a = shorten(\"https://example.com/article/2026/system-design?from=wechat\");\n        String b = shorten(\"https://example.com/item/9527\");\n        String c = shorten(\"https://example.com/article/2026/system-design?from=wechat\");\n        System.out.println(\"短码 a=\" + a + \"，b=\" + b + \"，c=\" + c + \"，a 和 c 相同：\" + a.equals(c));\n        System.out.println(\"decode(\" + b + \") = \" + decode(b));\n        System.out.println(\"访问 /\" + b + \" → 302 \" + codeToUrl.get(b));\n        System.out.println(\"访问 /zzzzzzz → \" + codeToUrl.getOrDefault(\"zzzzzzz\", \"404（布隆过滤器先挡掉不存在的码）\"));\n        for (int i = 0; i < 2500; i++) nextId();   // 再发 2500 个号\n        System.out.println(\"共发号 \" + (2500 + 2) + \" 个，只访问数据库 \" + dbCalls + \" 次\");\n    }\n}", run: "java ShortUrl.java", output: "62^6 = 56800235584，62^7 = 3521614606208\nencode(0)=0，encode(61)=Z，encode(62)=10\n短码 a=1000000，b=1000001，c=1000000，a 和 c 相同：true\ndecode(1000001) = 56800235585\n访问 /1000001 → 302 https://example.com/item/9527\n访问 /zzzzzzz → 404（布隆过滤器先挡掉不存在的码）\n共发号 2502 个，只访问数据库 3 次" },
    quiz: [
      { code: "运营要求能统计每个短链的点击量，重定向状态码选？", opts: ["404","301","302","200 + 前端 location.href"], ans: 2, explain: "301 会被浏览器缓存，后续访问不经过服务端，统计不到。" },
      { code: "62^7 大约是多少？", opts: ["约 3.5 万亿","约 62 万亿","约 3.5 亿","约 568 亿"], ans: 0, explain: "62^6 ≈ 568 亿，62^7 ≈ 3.5 万亿。示例代码第一行打印了精确值。" },
      { code: "有人用脚本随机生成短码疯狂访问，大部分都不存在，数据库被打满。最合适的防护？", opts: ["布隆过滤器判断\"肯定不存在\"直接返回 404，并对 IP 限流","改用 301","把短码改成 12 位","把所有短码都放进 Redis"], ans: 0, explain: "这是缓存穿透。布隆过滤器说不存在就一定不存在，可以挡掉绝大多数无效请求。" },
      { code: "号段模式下 STEP = 1000，发 2502 个号要访问几次数据库？", opts: ["1 次","3 次","2502 次","25 次"], ans: 1, explain: "每段 1000 个号，2502 个号需要 3 段。" },
    ],
    recall: [
      ["短链的 ID 怎么生成？","号段模式发号（每次从数据库领一段，本地递增），再 Base62 编码成 7 位；可先做可逆混淆防止被遍历。"],
      ["301 和 302 怎么选？","301 永久重定向会被浏览器缓存，统计不到；302 每次经过服务端，能统计、能改目标。要统计选 302。"],
      ["跳转链路怎么扛高读？","Redis 缓存热点短码，未命中先查布隆过滤器挡掉不存在的码，再查库回填；热门链接再加本地缓存。"],
    ],
    task: "在 <code>ShortUrl.java</code> 基础上加两个功能：① 给 <code>shorten</code> 增加过期时间参数，跳转时过期返回 \"410 已失效\" ② 在 encode 之前加一个可逆混淆（例如 <code>id * 一个大奇数 % 62^7</code>，并写出 decode 时的逆运算或改用打乱的字母表），让连续 ID 生成的短码看起来不连续。运行并贴出输出。",
    ai: "我刚学完短链系统设计。请你扮演面试官，从\"日活 1 亿的短链系统怎么设计\"开始，每次只问一个问题，重点追问 ID 生成方案、缓存穿透、301/302 和分库分表的分片键。我答完你先指出漏洞再追问下一层，不要直接给答案。",
  },

  248: {
    goal: "能设计一个关注流（Feed）系统，讲清推模式、拉模式、推拉结合的取舍和游标分页",
    why: "微博、朋友圈、抖音关注页都是 Feed 流，\"大 V 发帖怎么办\"是字节、腾讯最爱问的追问",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Redis ZSet</td><td>有序集合：每个成员带一个分数，按分数排序取范围，适合按时间排的列表</td></tr><tr><td>雪花算法</td><td>见第 247 天</td></tr><tr><td>fanout（扩散）</td><td>把一条帖子复制写进 N 个粉丝的收件箱，像群发消息</td></tr></table>
<p><b>结论</b>：普通用户发帖用<b>推模式</b>（写扩散到粉丝收件箱），大 V 发帖用<b>拉模式</b>（只写自己的发件箱，粉丝读时去拉），读的时候把两边<b>按时间合并</b>。翻页用<b>游标</b>，不用 offset。</p>
<p><b>① 需求澄清</b>：功能：发帖、关注 / 取关、刷新关注流（按时间倒序）、下拉翻页。非功能：读 P99 在 200 毫秒内；发帖后几秒内粉丝可见就行（最终一致）；读远多于写。</p>
<p><b>② 容量估算</b>：日活 1 亿，人均每天刷 20 次 → 20 亿次读 → 平均 2 万 QPS，峰值约 6 万。人均每天发 0.1 条 → 1000 万条 → 发帖 QPS 约 100。平均每人 200 个粉丝，纯推模式每天要写 20 亿次收件箱，约 2 万 QPS；而一个 1000 万粉丝的大 V 发一条，就要写 1000 万次，这就是纯推模式的死穴。</p>
<p><b>③ 核心架构</b>：发帖服务写帖子表 → 发 MQ → 扩散服务（fanout worker）异步写粉丝收件箱；Feed 服务读收件箱 + 拉关注的大 V 发件箱 → 合并排序 → 批量查帖子内容（帖子缓存）→ 返回。</p>
<table>
<tr><th>模式</th><th>怎么做</th><th>优点</th><th>缺点</th></tr>
<tr><td>推（写扩散）</td><td>发帖时写到每个粉丝的收件箱</td><td>读极快，只读自己的收件箱</td><td>大 V 写放大；存储多份</td></tr>
<tr><td>拉（读扩散）</td><td>读时遍历关注的人，取各自最新帖合并</td><td>写一次就好，存储少</td><td>关注 2000 人就要查 2000 个发件箱，读慢</td></tr>
<tr><td><b>推拉结合</b></td><td>普通人推，大 V 拉；也可以只推给活跃粉丝</td><td>兼顾读写</td><td>实现复杂，要维护大 V 名单</td></tr>
</table>
<p><b>④ 数据模型</b>：</p>
<ul>
<li>帖子表 <code>post(id, author_id, content, created_at)</code>：id 用雪花算法，本身带时间，可直接当排序依据。</li>
<li>关注关系要存两张：<code>following(user_id, followee_id)</code> 查我关注谁，<code>follower(user_id, fan_id)</code> 查谁关注我，各自按 user_id 分片。</li>
<li>发件箱 / 收件箱：Redis ZSet，<code>outbox:{uid}</code> 和 <code>inbox:{uid}</code>，member 是帖子 id，score 是时间。<b>只存 id</b>，内容单独缓存，收件箱只保留最近 500～1000 条。示例代码为了打印方便，直接把整个 Post 对象放进了收件箱；生产里只放"帖子 id + 时间"，读时再批量查帖子内容。</li>
</ul>
<p><b>⑤ 关键流程</b>：读 Feed 时，取收件箱里 cursor 之前的 20 条，再对每个关注的大 V 取发件箱里 cursor 之前的 20 条，合并后按时间倒序取前 20，返回最后一条的时间作为下一页游标。示例代码里，小明关注了大 V 和同事，读到的是两边合并后的结果。</p>
<p><b>为什么不用 offset 分页</b>：刷第二页之前有新帖插入，offset=20 会让第一页最后一条再出现一次。游标（"给我比这条更早的 20 条"）不受新数据影响。这和前端无限滚动用 <code>lastId</code> 请求下一页是一回事。</p>
<p><b>⑥ 扩展与瓶颈</b>：</p>
<ul>
<li>大 V 阈值不固定，可以按粉丝数（比如 10 万）划分；还可以只推给最近 7 天活跃的粉丝，不活跃的回来时再拉。</li>
<li>删帖：不去逐个删收件箱，读的时候批量查帖子状态，已删的过滤掉。</li>
<li>取关：收件箱里残留的帖子读时按关注关系过滤，或后台异步清理。</li>
<li>Redis 内存：1 亿用户 × 500 条 × 约 16 字节 ≈ 800 GB，要用 Redis 集群，冷用户的收件箱可以不保留，回来时重建。</li>
</ul>
<p><b>⑦ 面试追问</b>：粉丝刚关注一个人，Feed 里马上有他的帖子吗？（关注时把对方最近 N 条帖子异步补进收件箱。）推送的 MQ 积压了怎么办？（扩散任务按粉丝分批，扩容 worker；大 V 本来就不走推送，积压主要来自突发流量。）</p>
<p><b>面试这样答：</b>"Feed 流我用推拉结合。按日活 1 亿估算，读峰值 6 万 QPS，发帖只有 100 QPS，但纯推模式下千万粉丝的大 V 发一条就要写千万次。所以普通用户发帖后通过 MQ 异步写扩散到粉丝的 Redis 收件箱，只存帖子 id；粉丝数超过阈值的大 V 只写自己的发件箱。读的时候取收件箱，再拉关注的大 V 发件箱，按时间合并取前 20 条，用最后一条的时间做游标翻页，避免 offset 分页出现重复。删帖和取关在读时过滤，不去改每个收件箱。"</p>`,
    code: { file: "FeedDemo.java", verified: true, src: "import java.util.*;\n\n// Feed 推拉结合：普通作者发帖\"推\"到粉丝收件箱；大 V 发帖只写自己的发件箱，粉丝读时再\"拉\"\npublic class FeedDemo {\n    record Post(long ts, String author, String text) {}\n\n    static final int BIG_V = 3;                                    // 粉丝数 ≥ 3 算大 V（生产上是几十万）\n    static final Map<String, List<String>> fans = new HashMap<>();\n    static final Map<String, List<String>> follows = new HashMap<>();\n    static final Map<String, Deque<Post>> outbox = new HashMap<>(); // 发件箱：每个作者自己的帖子\n    static final Map<String, Deque<Post>> inbox = new HashMap<>();  // 收件箱：推给粉丝的帖子\n    static int pushWrites = 0;\n\n    static void follow(String fan, String author) {\n        fans.computeIfAbsent(author, k -> new ArrayList<>()).add(fan);\n        follows.computeIfAbsent(fan, k -> new ArrayList<>()).add(author);\n    }\n\n    static boolean isBigV(String author) { return fans.getOrDefault(author, List.of()).size() >= BIG_V; }\n\n    static void publish(Post p) {\n        outbox.computeIfAbsent(p.author(), k -> new ArrayDeque<>()).addFirst(p);\n        if (isBigV(p.author())) return;                            // 大 V 不写扩散，避免一次写几百万\n        for (String f : fans.getOrDefault(p.author(), List.of())) { // 普通作者：写扩散到每个粉丝\n            inbox.computeIfAbsent(f, k -> new ArrayDeque<>()).addFirst(p);\n            pushWrites++;\n        }\n    }\n\n    // 读 Feed：自己的收件箱 + 拉取关注的大 V 发件箱，按时间倒序合并，取前 n 条\n    static List<String> timeline(String user, int n) {\n        List<Post> all = new ArrayList<>(inbox.getOrDefault(user, new ArrayDeque<>()));\n        for (String a : follows.getOrDefault(user, List.of()))\n            if (isBigV(a)) outbox.get(a).stream().limit(n).forEach(all::add); // 每个大 V 只取最新 n 条\n        all.sort(Comparator.comparingLong(Post::ts).reversed());\n        return all.stream().limit(n).map(p -> p.ts() + \" \" + p.author() + \"：\" + p.text()).toList();\n    }\n\n    public static void main(String[] args) {\n        for (String u : List.of(\"小明\", \"小红\", \"小刚\")) follow(u, \"科技博主\");  // 科技博主 3 个粉丝 → 大 V\n        follow(\"小明\", \"同事A\");\n        follow(\"小红\", \"同事A\");\n        System.out.println(\"科技博主是大 V：\" + isBigV(\"科技博主\") + \"，同事A是大 V：\" + isBigV(\"同事A\"));\n\n        publish(new Post(1001, \"同事A\", \"今天上线了\"));\n        publish(new Post(1002, \"科技博主\", \"新品发布会\"));\n        publish(new Post(1003, \"同事A\", \"周末爬山\"));\n        publish(new Post(1004, \"科技博主\", \"感谢大家支持\"));\n        System.out.println(\"写扩散次数：\" + pushWrites + \"（大 V 的 2 条帖子没有扩散）\");\n\n        System.out.println(\"小明的 Feed：\");\n        timeline(\"小明\", 3).forEach(s -> System.out.println(\"  \" + s));\n        System.out.println(\"小刚的 Feed：\");\n        timeline(\"小刚\", 3).forEach(s -> System.out.println(\"  \" + s));\n    }\n}", run: "java FeedDemo.java", output: "科技博主是大 V：true，同事A是大 V：false\n写扩散次数：4（大 V 的 2 条帖子没有扩散）\n小明的 Feed：\n  1004 科技博主：感谢大家支持\n  1003 同事A：周末爬山\n  1002 科技博主：新品发布会\n小刚的 Feed：\n  1004 科技博主：感谢大家支持\n  1002 科技博主：新品发布会" },
    quiz: [
      { code: "纯推模式最大的问题是？", opts: ["读太慢","大 V 发一条帖子要写几百万个收件箱，写放大严重","无法按时间排序","不能删帖"], ans: 1, explain: "推模式读快写慢，粉丝越多写放大越严重。" },
      { code: "刷 Feed 第二页时，第一页的最后一条又出现了一次，最可能的原因？", opts: ["前端渲染了两次","Redis 数据丢了","用了 offset 分页，期间有新帖插入，整体往后挪了","帖子 id 重复"], ans: 2, explain: "应改用游标分页：请求\"比上一页最后一条更早的 N 条\"。" },
      { code: "示例代码中，小刚只关注了大 V\"科技博主\"，他的 Feed 数据来自？", opts: ["数据库全表扫描","同事A的收件箱","他的收件箱","读时拉取大 V 的发件箱"], ans: 3, explain: "大 V 的帖子不扩散，小刚的收件箱是空的，Feed 全部来自读时拉取。" },
      { code: "Redis 收件箱里应该存什么？", opts: ["只存帖子 id 和时间，内容单独缓存","粉丝列表","帖子的评论","完整帖子内容和图片"], ans: 0, explain: "只存 id 能节省大量内存，帖子内容改了也只需改一处。" },
    ],
    recall: [
      ["推模式和拉模式的区别？","推：发帖时写到每个粉丝收件箱，读快写放大；拉：读时遍历关注的人合并，写一次但读慢。"],
      ["Feed 流怎么处理大 V？","推拉结合：普通用户写扩散，大 V 只写发件箱，粉丝读时拉取后按时间合并。"],
      ["Feed 为什么用游标分页？","offset 分页遇到新数据插入会重复或遗漏，游标按\"上一页最后一条之前\"查询，结果稳定。"],
    ],
    task: "改造 <code>FeedDemo.java</code>：① 给 <code>timeline</code> 增加 <code>cursor</code> 参数（只返回 ts &lt; cursor 的帖子），连续翻两页并打印 ② 增加\"取关\"：小明取关同事A后，读 Feed 时过滤掉同事A的帖子（不去删收件箱）。运行并贴出输出。",
    ai: "我在准备 Feed 流系统设计。请你扮演面试官，先让我讲推拉结合的整体方案，然后依次追问：大 V 阈值怎么定、删帖和取关怎么处理、刚关注的人怎么出现在 Feed、Redis 内存怎么估算。每次一个问题，我答完你点评漏洞再追问，不要给答案。",
  },

  249: {
    goal: "能设计一个 IM 即时通讯系统，讲清长连接接入、消息不丢不重不乱（msgId + seq + ack）和已读未读",
    why: "腾讯、字节、钉钉都有 IM 业务，\"消息怎么保证可靠\"是高频追问；AI 对话平台的流式推送也用同样的长连接思路",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>NAT</td><td>运营商让很多手机共用一个公网 IP，空闲太久的连接映射会被悄悄回收</td></tr><tr><td>HBase</td><td>按行键有序存储的分布式数据库，适合按"会话 + seq"顺序扫海量消息</td></tr><tr><td>Redis INCR</td><td>把 key 的值原子加 1 并返回新值，多台机器同时调也不会发重号</td></tr></table>
<p><b>结论</b>：IM 的可靠性靠三件事：<b>客户端 msgId 去重</b>（不重）、<b>服务端会话内递增 seq</b>（有序、能发现缺口）、<b>ack + 按 seq 补拉</b>（不丢）。未读数 = 会话最大 seq − 我的已读 seq。</p>
<p><b>① 需求澄清</b>：功能：单聊、群聊（500 人以内）、在线实时推送、离线消息、多端同步、已读未读。非功能：消息不丢、不重、同一会话内有序；端到端延迟 200 毫秒内。</p>
<p><b>② 容量估算</b>：日活 1 亿，人均每天发 40 条 → 40 亿条 → 平均 4 万 QPS，峰值约 12 万。同时在线约 3000 万长连接，单台接入机按经验 50 万连接，<b>理论上需要 60 台</b>；再考虑单机故障时连接要转移到别的机器、发版时要分批腾挪连接、单机不能跑满，按约 1.5 倍留余量，<b>实际准备约 100 台</b>。每条消息约 200 字节，每天约 0.8 TB，一年近 300 TB，要冷热分离。</p>
<p><b>③ 核心架构</b>（分层，接入层只管连接）：</p>
<ul>
<li><b>接入层</b>：WebSocket / TCP 长连接网关，负责握手鉴权、心跳、把消息转给逻辑层。不放业务逻辑，方便单独扩容。</li>
<li><b>路由</b>：Redis 记录 <code>user → 所在网关节点</code>，推送时先查用户连在哪台机器。</li>
<li><b>逻辑层</b>：消息服务做鉴权、去重、分配 seq、落库、找接收方推送；群聊服务展开成员。</li>
<li><b>存储</b>：消息表（按会话分片）、会话表、离线消息；历史消息可用 HBase 等适合按 key 顺序扫描的存储。</li>
</ul>
<p><b>④ 数据模型</b>：</p>
<pre>message(conv_id, seq, msg_id, from_uid, type, content, created_at)
  PRIMARY KEY (conv_id, seq)        -- 按会话拉取天然有序
  UNIQUE (conv_id, msg_id)          -- 客户端重发去重
user_conv(user_id, conv_id, read_seq, last_seq, muted)
  -- 会话列表和未读数都从这张表来</pre>
<p><b>⑤ 关键流程</b>（发送一条单聊消息）：</p>
<ol>
<li>客户端生成唯一 msgId，本地显示"发送中"，发给接入层。</li>
<li>消息服务按 msgId 去重 → 用 Redis <code>INCR seq:{conv_id}</code> 分配 seq → 落库 → <b>回 ack 给发送方</b>，这时客户端才显示"已发送"。超时没收到 ack 就用<b>同一个 msgId</b> 重发，服务端去重保证不会存两条。</li>
<li>查路由，接收方在线就推送；接收方收到后回 ack。没有 ack 或不在线，就当离线消息。</li>
<li>接收方上线或发现 seq 不连续（收到 1、2、4），就用"我连续收到的最大 seq"去服务端拉取后面的消息。示例代码演示了这个补拉过程。</li>
</ol>
<p><b>已读未读</b>：已读回执只上报"我读到了第几条"，服务端用 <code>max</code> 更新 read_seq，旧回执乱序到达也不会倒退。群聊每人一个 read_seq；"这条消息几个人读了"在大群里代价很高，一般只在小群或工作场景做。</p>
<p><b>⑥ 扩展与瓶颈</b>：</p>
<ul>
<li><b>群聊写扩散还是读扩散</b>：小群可以给每个成员写一份收件箱；大群只存一份消息，成员各自维护 read_seq，读扩散。</li>
<li><b>心跳</b>：移动网络的 NAT 会悄悄回收空闲连接，客户端要定时发心跳（几十秒到几分钟，可自适应），断开后指数退避重连。</li>
<li><b>多端同步</b>：每个设备记自己的同步位置，上线后按 seq 增量拉取。</li>
<li><b>接入层发版</b>：重启会断开大量连接，要分批灰度，客户端重连时打散时间避免"重连风暴"。</li>
</ul>
<p><b>和前端的对比</b>：你做过 WebSocket 断线重连和心跳，那是客户端一半；今天补的是服务端一半：连接在哪台机器、消息编号谁来发、断线期间的消息怎么补。</p>
<p><b>⑦ 面试追问</b>：seq 为什么不用全局递增？（全局递增要单点发号，压力大；只要求同一会话内有序，按会话递增就够。）为什么先落库再 ack？（先 ack 后落库，服务端挂了消息就丢了。）</p>
<p><b>面试这样答：</b>"IM 我分接入层和逻辑层：接入层是长连接网关，只管连接、心跳和鉴权，用户连在哪台机器记在 Redis 里；逻辑层负责消息处理。可靠性靠三点：客户端为每条消息生成 msgId，超时用同一个 msgId 重发，服务端按 msgId 去重；服务端给每个会话分配递增 seq，落库后再回 ack；接收方发现 seq 有缺口或重新上线时，按最大连续 seq 去拉取。未读数用会话最大 seq 减已读 seq 算，已读进度只能前进。大群只存一份消息，读扩散。"</p>`,
    code: { file: "ImDemo.java", verified: true, src: "import java.util.*;\n\n// IM 核心：每个会话一个递增序号 seq；客户端按 msgId 去重、按 seq 发现缺口补拉；未读数 = 最大 seq - 已读 seq\npublic class ImDemo {\n    record Msg(long seq, String msgId, String from, String text) {}\n\n    static class Conversation {                       // 服务端：会话消息存储（生产上 seq 用 Redis INCR 生成）\n        long maxSeq = 0;\n        final List<Msg> store = new ArrayList<>();\n        final Map<String, Long> dedup = new HashMap<>(); // 客户端重发同一 msgId，不重复入库\n        final Map<String, Long> readSeq = new HashMap<>();\n\n        Msg send(String msgId, String from, String text) {\n            Long old = dedup.get(msgId);\n            if (old != null) return store.get((int) (old - 1)); // 幂等：返回第一次的结果\n            Msg m = new Msg(++maxSeq, msgId, from, text);\n            store.add(m); dedup.put(msgId, m.seq());\n            return m;\n        }\n        List<Msg> pull(long afterSeq) { return store.subList((int) afterSeq, (int) maxSeq); } // 拉取 seq > afterSeq\n        void markRead(String user, long seq) { readSeq.merge(user, seq, Math::max); } // 已读只能前进\n        long unread(String user) { return maxSeq - readSeq.getOrDefault(user, 0L); }\n    }\n\n    static class Client {                              // 客户端：本地按 seq 排好的消息\n        final TreeMap<Long, Msg> local = new TreeMap<>();\n        void receive(Msg m) { local.put(m.seq(), m); }\n        long continuousSeq() {                         // 从 1 开始连续收到的最大 seq\n            long s = 0;\n            while (local.containsKey(s + 1)) s++;\n            return s;\n        }\n    }\n\n    public static void main(String[] args) {\n        Conversation conv = new Conversation();\n        Client bob = new Client();\n        Msg m1 = conv.send(\"a-001\", \"alice\", \"在吗\");\n        Msg m2 = conv.send(\"a-002\", \"alice\", \"下午开会\");\n        Msg retry = conv.send(\"a-002\", \"alice\", \"下午开会\");  // 网络超时后客户端重发\n        Msg m3 = conv.send(\"a-003\", \"alice\", \"3 点 A 会议室\");\n        Msg m4 = conv.send(\"a-004\", \"alice\", \"带电脑\");\n        System.out.println(\"重发后 seq 仍是 \" + retry.seq() + \"，服务端共 \" + conv.maxSeq + \" 条\");\n\n        bob.receive(m1); bob.receive(m2); bob.receive(m4);   // 长连接推送时 m3 丢了\n        long cont = bob.continuousSeq();\n        System.out.println(\"bob 本地 seq：\" + bob.local.keySet() + \"，连续到 \" + cont + \"，发现缺口\");\n        for (Msg m : conv.pull(cont)) bob.receive(m);        // 按 seq 补拉，重复的直接覆盖\n        System.out.println(\"补拉后：\" + bob.local.keySet());\n        bob.local.values().forEach(m -> System.out.println(\"  #\" + m.seq() + \" \" + m.from() + \"：\" + m.text()));\n\n        System.out.println(\"bob 未读：\" + conv.unread(\"bob\"));\n        conv.markRead(\"bob\", 3);\n        conv.markRead(\"bob\", 2);                             // 乱序的旧已读回执不能让进度倒退\n        System.out.println(\"bob 读到 #3 后未读：\" + conv.unread(\"bob\"));\n    }\n}", run: "java ImDemo.java", output: "重发后 seq 仍是 2，服务端共 4 条\nbob 本地 seq：[1, 2, 4]，连续到 2，发现缺口\n补拉后：[1, 2, 3, 4]\n  #1 alice：在吗\n  #2 alice：下午开会\n  #3 alice：3 点 A 会议室\n  #4 alice：带电脑\nbob 未读：4\nbob 读到 #3 后未读：1" },
    quiz: [
      { code: "客户端发消息后迟迟没收到 ack，重发时应该？", opts: ["用同一个 msgId 重发，由服务端去重","不重发，等用户手动重试","直接显示发送成功","生成一个新的 msgId 再发"], ans: 0, explain: "同一个 msgId 才能让服务端识别这是重发，从而只存一条。" },
      { code: "客户端本地收到的 seq 是 [1, 2, 4]，接下来应该？", opts: ["直接显示，3 号可能不重要","用 2 作为起点向服务端拉取 seq > 2 的消息","清空本地重新拉全部","等服务端重推 4 号"], ans: 1, explain: "seq 连续才能发现缺口，按最大连续 seq 补拉即可。" },
      { code: "会话最大 seq = 50，用户 read_seq = 42，又收到一个迟到的\"已读到 40\"回执，处理后未读数是？", opts: ["50","10","8","0"], ans: 2, explain: "read_seq 用 max 更新，迟到的旧回执不会让进度倒退，未读仍是 50 − 42 = 8。" },
      { code: "为什么 IM 的 seq 通常按会话递增，而不是全局递增？", opts: ["按会话递增更安全","Redis 不支持全局递增","全局递增会溢出","只需保证同一会话内有序，按会话递增避免全局单点发号"], ans: 3, explain: "全局有序既不需要，代价也高，按会话分片更容易扩展。" },
    ],
    recall: [
      ["IM 怎么保证消息不丢、不重、有序？","不重：msgId 幂等；有序：会话内递增 seq；不丢：落库后 ack，接收方按 seq 发现缺口并补拉。"],
      ["未读数怎么算？","会话最大 seq 减用户已读 seq；已读回执用 max 更新，只能前进。"],
      ["IM 接入层和逻辑层为什么分开？","接入层只管长连接和心跳，状态重、发版难；逻辑层无状态易扩展，两者独立扩容和发布。"],
    ],
    task: "给 <code>ImDemo.java</code> 增加群聊已读统计：一个群有 alice、bob、carol 三人，发 5 条消息，bob 读到 5、carol 读到 2。写方法 <code>readCount(seq)</code> 返回第 seq 条有几个人读了（发送者不算），打印每条消息的已读人数。思考并在注释里写：群成员 500 人时，这种做法的代价在哪里。",
    ai: "我在准备 IM 系统设计。请你扮演面试官，先让我画整体架构，然后重点追问消息可靠性：断网重连、服务端宕机、消息乱序、多端同步、大群已读回执。每次只问一个问题，我答完先指出遗漏再追问，不要给标准答案。",
  },

  250: {
    goal: "能设计点赞、评论数、浏览量的计数系统，讲清去重、热点 key 分片、写合并和最终一致",
    why: "计数无处不在，面试常问\"热门帖子每秒十万点赞怎么扛\"\"Redis 和数据库计数不一致怎么办\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>行锁</td><td>MySQL 改某一行时锁住这一行，别人要改同一行得排队</td></tr><tr><td>HMGET</td><td>一次读取一个 Redis Hash 里的多个字段，少走几次网络</td></tr><tr><td>pipeline</td><td>把多条 Redis 命令打包一次发出去，像前端把多个请求合并成 batch</td></tr><tr><td>listpack</td><td>Redis 小 Hash 的紧凑存储格式，字段少时比普通哈希表省内存</td></tr><tr><td>Lua 脚本（Redis）</td><td>把几条命令写成一段脚本交给 Redis 一次执行，中间不会插进别的命令</td></tr></table>
<p><b>结论</b>：计数不用 <code>COUNT(*)</code> 现查，而是<b>单独存一份计数</b>放 Redis。点赞要精确，先<b>去重</b>再计数；浏览量允许误差，<b>本地聚合后批量写</b>；热点帖子把一个 key <b>拆成多个分片</b>，读时合并。</p>
<p><b>① 需求澄清</b>：功能：点赞 / 取消点赞（一人一次）、评论数、浏览量；帖子列表一次展示 20 条帖子的三种计数；"我是否点过赞"。非功能：点赞数要准；浏览量晚几秒、差一点没关系；列表页读延迟要低。</p>
<p><b>② 容量估算</b>：列表页峰值 5 万 QPS，每页 20 条帖子、每条 3 个计数 → 每秒约 300 万次计数读，必须用 Redis 批量读（HMGET / pipeline），不能逐个查。点赞写平均 1 万 QPS，但一条爆款帖子可能单 key 每秒 10 万次写，Redis 单线程单 key 会成为热点。</p>
<p><b>③ 核心架构</b>：</p>
<ul>
<li><b>写路径</b>：点赞 API → Redis 去重（SADD 或按帖子的用户集合）→ 成功才 INCR 计数 → 发 MQ → 消费者批量写 MySQL（点赞记录 + 计数表）。</li>
<li><b>读路径</b>：Redis Hash 一次取 like / comment / view 三个字段；未命中查 MySQL 计数表回填。</li>
<li><b>对账</b>：定时任务对热门帖子用点赞记录表重新统计，修正 Redis 和计数表的偏差。</li>
</ul>
<p><b>④ 数据模型</b>：</p>
<pre>like_record(user_id, post_id, status, updated_at)
  UNIQUE (user_id, post_id)        -- 一人一次；"我的点赞列表"按 user_id 查
post_counter(post_id PRIMARY KEY, like_cnt, comment_cnt, view_cnt)
Redis：cnt:{post_id} -> Hash {like, comment, view}</pre>
<p>为什么计数要单独一张表：在帖子表上做 <code>UPDATE post SET like_cnt = like_cnt + 1</code>，热门帖子会产生行锁竞争，还会让帖子表的缓存频繁失效。</p>
<p><b>⑤ 关键流程</b>：</p>
<table>
<tr><th>场景</th><th>做法</th></tr>
<tr><td>点赞去重</td><td>先写"谁点过"，写入成功（之前没点过）才 +1；取消同理 −1。示例代码 48000 次请求里有 7000 次重复，最终精确是 41000</td></tr>
<tr><td>热点 key</td><td>把 <code>like:{post}</code> 拆成 8 个分片 key，按 userId 取模写入，读时 8 个相加。示例中 8 个分片各 5125</td></tr>
<tr><td>写合并</td><td>浏览量在本机内存累加，每 1000 次或每秒刷一次，示例 1 万次浏览只写 10 次</td></tr>
<tr><td>读热点</td><td>爆款帖子的计数在本地缓存几秒，列表页展示"10 万+"即可，不追求实时</td></tr>
</table>
<p><b>⑥ 扩展与瓶颈</b>：</p>
<ul>
<li>Redis 宕机：计数可以从 MySQL 计数表恢复，最多丢最后一批未落库的增量；点赞关系以 MySQL 为准。</li>
<li>内存：亿级帖子计数用 Hash 存，小 Hash 会用紧凑编码（listpack），比一个计数一个 key 省很多内存。</li>
<li>"我是否点过赞"：列表页一次判断 20 条，对用户最近的点赞集合做批量判断；超大用户量可以只缓存近期活跃数据。</li>
<li><b>SADD 和 INCR 不是原子的</b>：这是两条命令，SADD 成功后进程挂了，就会"记了人、没加数"。解决：用 Lua 脚本把"SADD 返回 1 才 INCR"合成一步原子执行；剩下的偏差由对账兜底，以点赞记录表（或集合大小 SCARD）为准覆盖计数。</li>
<li>本地聚合的代价：机器宕机会丢失未刷出的增量，所以只用于浏览量这类允许误差的计数。</li>
</ul>
<p><b>和前端的对比</b>：写合并就像前端的节流 / 批量上报埋点：先攒在内存里，到时间或数量阈值再一次发出去。</p>
<p><b>⑦ 面试追问</b>：先写 Redis 还是先写 MySQL？（点赞这种高频写先写 Redis 再异步落库，换来高吞吐，接受短暂不一致，靠对账修正；钱相关的计数必须以数据库为准。）分片数怎么定？（按热点 key 的峰值写 QPS 除以单 key 能承受的 QPS，再留余量；大部分帖子不分片，只有探测到热点才拆。）</p>
<p><b>面试这样答：</b>"计数我不用 COUNT 现查，而是单独维护计数。点赞要求精确：先在 Redis 里记录谁点过，写入成功才加一，再通过 MQ 批量落库到点赞记录表和计数表，定时对账修正偏差。读的时候用 Redis Hash 一次取三种计数，列表页批量读。热门帖子单 key 写压力大，就把计数拆成多个分片 key，按用户取模写，读时合并。浏览量允许误差，在本机内存聚合后每秒批量写一次。"</p>`,
    code: { file: "CounterShard.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\nimport java.util.concurrent.atomic.AtomicLongArray;\n\n// 计数系统：热点 key 拆成 N 个分片分散写压力，读时合并；点赞用\"去重集合 + 计数\"两步，保证一人只算一次\npublic class CounterShard {\n    static final int SHARDS = 8;\n    // 模拟 Redis 里的 like:count:{postId}:0 ~ like:count:{postId}:7 八个 key\n    static final AtomicLongArray shards = new AtomicLongArray(SHARDS);\n    static final long[] hits = new long[SHARDS];\n\n    static void incr(long userId) {\n        int idx = (int) (userId % SHARDS);   // 按用户 ID 选分片，同一个热点帖的写压力被摊到 8 个 key\n        shards.incrementAndGet(idx);\n    }\n\n    static long total() {                     // 读时把所有分片加起来（可再缓存几秒）\n        long sum = 0;\n        for (int i = 0; i < SHARDS; i++) sum += shards.get(i);\n        return sum;\n    }\n\n    // 点赞去重：生产上是 Redis SADD like:users:{postId} uid，返回 1 才计数\n    static final Set<Long> likedUsers = ConcurrentHashMap.newKeySet();\n    static boolean like(long userId) {\n        if (!likedUsers.add(userId)) return false;   // 已点过，直接忽略\n        incr(userId);\n        return true;\n    }\n\n    public static void main(String[] args) throws Exception {\n        ExecutorService pool = Executors.newFixedThreadPool(8);\n        List<Future<Integer>> fs = new ArrayList<>();\n        for (int t = 0; t < 8; t++) {\n            final int base = t * 5000;\n            fs.add(pool.submit(() -> {\n                int ok = 0;\n                // 每个线程模拟 6000 次点赞请求，其中 1000 次与下一个线程的用户重叠（重复点赞）\n                for (int u = base; u < base + 6000; u++) if (like(u)) ok++;\n                return ok;\n            }));\n        }\n        int success = 0;\n        for (Future<Integer> f : fs) success += f.get();   // 等所有线程结束，只打印最终结果\n        pool.shutdown();\n        System.out.println(\"请求 48000 次，成功点赞 \" + success + \" 次，总数 \" + total());\n        for (int i = 0; i < SHARDS; i++) hits[i] = shards.get(i);\n        System.out.println(\"各分片：\" + Arrays.toString(hits));\n\n        // 浏览量这类可以不精确的计数：先在本机内存累加，每 N 次合并写一次存储（写合并）\n        long pending = 0, flushes = 0, stored = 0;\n        for (int i = 0; i < 10_000; i++) {\n            pending++;\n            if (pending == 1000) { stored += pending; pending = 0; flushes++; }\n        }\n        System.out.println(\"浏览 10000 次，只写存储 \" + flushes + \" 次，存储值 \" + stored);\n    }\n}", run: "java CounterShard.java", output: "请求 48000 次，成功点赞 41000 次，总数 41000\n各分片：[5125, 5125, 5125, 5125, 5125, 5125, 5125, 5125]\n浏览 10000 次，只写存储 10 次，存储值 10000" },
    quiz: [
      { code: "为什么不在帖子表上直接 UPDATE like_cnt = like_cnt + 1？", opts: ["会导致计数为负","没有区别","MySQL 不支持这种写法","热门帖子行锁竞争严重，还会让帖子缓存频繁失效"], ans: 3, explain: "计数和帖子内容的读写频率差别很大，应该分开存。" },
      { code: "示例代码中 8 个线程共发起 48000 次点赞请求，为什么最终总数是 41000？", opts: ["有 7000 次是同一用户重复点赞，被去重集合挡掉","分片合并时算错了","线程池没跑完","线程不安全，丢了计数"], ans: 0, explain: "每个线程的最后 1000 个用户和下一个线程重叠，去重后共 41000 个不同用户。" },
      { code: "下面哪个计数最适合\"本地内存聚合，定期批量写\"？", opts: ["账户余额","订单库存","文章浏览量","点赞关系"], ans: 2, explain: "本地聚合在宕机时会丢少量增量，只适合允许误差的计数。" },
      { code: "一条帖子的点赞 key 每秒 10 万次写，Redis 这个 key 所在节点 CPU 打满。最直接的办法？", opts: ["改用 String 存","换成 MySQL","把 key 拆成多个分片 key，写时按用户取模，读时合并","把过期时间调短"], ans: 2, explain: "热点 key 分片把单节点压力分散到多个 key（可落在不同节点）。" },
    ],
    recall: [
      ["点赞计数怎么保证一人一次？","先记录点赞关系（Redis 集合 / 唯一索引），写入成功才加一；取消同理减一，定时对账。"],
      ["热点计数 key 怎么处理？","拆成 N 个分片 key，写按用户取模分散，读时合并求和，可再加几秒本地缓存。"],
      ["浏览量为什么可以本地聚合？","允许少量误差，内存累加后批量写，写次数降几个数量级，宕机最多丢一小批。"],
    ],
    task: "在 <code>CounterShard.java</code> 里实现\"取消点赞\"：<code>unlike(userId)</code> 只有之前点过才减一（分片要减在同一个分片上）。并发跑 4 个线程，每个线程给 0～999 号用户先点赞再取消一半，最后打印总数并解释为什么是这个数。",
    ai: "我在练计数系统的设计题。请你扮演面试官问我：\"抖音一个爆款视频每秒十万点赞，点赞数和我是否点过赞怎么设计？\"每次只问一个问题，依次追问去重、热点 key、Redis 宕机、缓存和数据库不一致。我答完你指出问题再追问，不要直接给答案。",
  },

  251: {
    goal: "项目日 M36：给知识库平台加上多租户隔离和 Token 配额，隔离在数据访问层统一处理，配额扣减并发安全",
    why: "\"SaaS 多租户怎么隔离数据\"和\"配额扣减如何防超卖\"是 B 端 AI 平台必问题；做完它，你的项目就能讲\"团队版\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>JWT</td><td>登录后发的签名令牌，里面可放 userId、tenantId，后端验签通过就信任</td></tr><tr><td>拦截器</td><td>请求进 Controller 之前统一执行的代码，像 axios 请求拦截器</td></tr><tr><td>MyBatis-Plus</td><td>MyBatis 的增强库，自带分页、多租户等插件，能自动改写 SQL</td></tr><tr><td>Lua 脚本</td><td>见第 250 天：在 Redis 里把"判断 + 扣减"一次原子执行</td></tr><tr><td>行锁</td><td>见第 250 天</td></tr><tr><td>CAS</td><td>比较并交换：值还是我刚读到的旧值才改成新值，否则重读再试</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，在 Java 版知识库上完成 M36：<b>按团队隔离数据，每个租户有 Token 配额</b>。三条验收标准：隔离在数据访问层统一处理、配额扣减并发安全、超配额时友好提示。</p>
<p><b>第 1 步：选隔离方案（15 分钟）</b>。三种方式：独立数据库（最安全，成本高）、同库不同 schema、<b>共享表 + tenant_id 字段</b>（成本最低，靠代码保证隔离）。中小规模选第三种，大客户以后可单独迁出。坑：tenant_id 要放进所有业务表的联合索引最左边，比如 <code>(tenant_id, kb_id, created_at)</code>，否则查询全表扫。</p>
<p><b>第 2 步：租户上下文（20 分钟）</b>。登录时把 tenantId 写进 JWT；拦截器解析后放进 ThreadLocal，<b>请求结束在 finally 里 remove</b>。示例代码里这个 ThreadLocal 变量叫 <code>TENANT</code>；生产里一般封装成 <code>TenantContext</code> 工具类（set / get / remove），下面插件代码里的 <code>TenantContext.get()</code> 就是它。坑：线程池复用线程，不清理会把上一个请求的租户带给下一个请求，这是严重的数据泄露。异步任务（MQ 消费、@Async）要显式传递 tenantId。</p>
<p><b>第 3 步：数据访问层自动加条件（40 分钟）</b>。用 MyBatis-Plus 的租户插件，业务代码写普通 SQL，插件自动追加 <code>tenant_id = ?</code>：</p>
<pre>@Bean
MybatisPlusInterceptor mp() {
  MybatisPlusInterceptor i = new MybatisPlusInterceptor();
  i.addInnerInterceptor(new TenantLineInnerInterceptor(new TenantLineHandler() {
    public Expression getTenantId() { return new StringValue(TenantContext.get()); }
    public boolean ignoreTable(String t) { return "tenant".equals(t); } // 全局表不加
  }));
  return i;
}</pre>
<p>没有租户上下文时<b>直接抛异常</b>，而不是不加条件放行。向量库检索也要带 tenant_id 过滤条件（第 257 天细讲）。</p>
<p><b>第 4 步：配额表与原子扣减（30 分钟）</b>。表 <code>tenant_quota(tenant_id, period, total_limit, used)</code>。扣减用一条带条件的 UPDATE，影响行数为 1 才算成功，数据库行锁保证并发安全：</p>
<pre>UPDATE tenant_quota SET used = used + #{tokens}
WHERE tenant_id = #{tid} AND period = #{period}
  AND used + #{tokens} &lt;= total_limit</pre>
<p>QPS 高时可以把额度放 Redis，用 Lua 脚本"判断 + 扣减"一步完成，再异步落库。示例代码用 CAS 模拟（AtomicLong.compareAndSet：读出旧值，算出新值，只有当前值仍等于旧值才写入，否则说明被别的线程抢先，重读再试）：20 个并发请求各要 600 Token，额度 1 万，正好成功 16 次、拒绝 4 次，不会超。</p>
<p><b>第 5 步：预扣 + 结算（30 分钟）</b>。大模型输出多少 Token 事先不知道：请求前按"输入 Token + max_tokens"<b>预扣</b>，流式结束后按实际用量<b>结算</b>，多扣的退回。坑：用户中途停止或报错也要走结算，否则额度只扣不退。</p>
<p><b>第 6 步：友好提示与告警（20 分钟）</b>。超额返回 HTTP 429 和明确文案（剩余多少、需要多少、找谁扩容），前端展示配额进度条；用到 80% 时给租户管理员发通知。</p>
<p><b>第 7 步：测试（25 分钟）</b>。① 越权测试：用 A 团队的 token 请求 B 团队的文档 id，必须 404 或 403 ② 并发测试：100 个线程同时扣减，最终 used 不超过 limit ③ 清理测试：同一线程连续处理两个租户的请求，第二个不能看到第一个的数据。</p>`,
    code: { file: "TenantQuota.java", verified: true, src: "import java.util.*;\nimport java.util.concurrent.*;\nimport java.util.concurrent.atomic.AtomicLong;\n\n// M36：多租户隔离 + Token 配额。隔离在数据访问层统一加 tenant_id；配额用 CAS 扣减，并发下不超卖\npublic class TenantQuota {\n    static final ThreadLocal<String> TENANT = new ThreadLocal<>(); // 请求进来时由拦截器从 JWT 里取出租户\n\n    // 模拟 MyBatis 拦截器：业务只写原始 SQL，拦截器统一追加租户条件（演示用拼接，生产用 ? 占位参数）\n    static String withTenant(String sql) {\n        String t = TENANT.get();\n        if (t == null) throw new IllegalStateException(\"没有租户上下文，拒绝执行\");\n        return sql + (sql.contains(\" WHERE \") ? \" AND\" : \" WHERE\") + \" tenant_id = '\" + t + \"'\";\n    }\n\n    static class Quota {\n        final long limit; final AtomicLong used = new AtomicLong();\n        Quota(long limit) { this.limit = limit; }\n        // 等价 SQL：UPDATE quota SET used = used + ? WHERE tenant_id = ? AND used + ? <= total_limit\n        boolean tryConsume(long tokens) {\n            while (true) {\n                long cur = used.get();\n                if (cur + tokens > limit) return false;              // 不够就拒绝，不扣成负数\n                if (used.compareAndSet(cur, cur + tokens)) return true; // 失败说明被别人抢先，重试\n            }\n        }\n    }\n\n    public static void main(String[] args) throws Exception {\n        TENANT.set(\"team-a\");\n        System.out.println(withTenant(\"SELECT * FROM kb_doc\"));\n        System.out.println(withTenant(\"SELECT * FROM kb_doc WHERE id = 42\"));\n        TENANT.remove();                                              // 线程池复用线程，用完必须清理\n        try { withTenant(\"DELETE FROM kb_doc\"); } catch (IllegalStateException e) { System.out.println(\"拦截：\" + e.getMessage()); }\n\n        Quota quota = new Quota(10_000);                              // team-a 本月 1 万 Token\n        ExecutorService pool = Executors.newFixedThreadPool(10);\n        List<Future<Boolean>> fs = new ArrayList<>();\n        for (int i = 0; i < 20; i++) fs.add(pool.submit(() -> quota.tryConsume(600))); // 20 个请求同时到\n        int ok = 0, rejected = 0;\n        for (Future<Boolean> f : fs) { if (f.get()) ok++; else rejected++; }\n        pool.shutdown();\n        System.out.println(\"成功 \" + ok + \" 次，拒绝 \" + rejected + \" 次，已用 \" + quota.used.get() + \" / \" + quota.limit);\n\n        long remain = quota.limit - quota.used.get();\n        if (!quota.tryConsume(800))\n            System.out.println(\"HTTP 429：本月额度剩余 \" + remain + \" Token，本次预计需要 800，请联系管理员扩容\");\n        System.out.println(\"小请求 400：\" + (quota.tryConsume(400) ? \"放行\" : \"拒绝\") + \"，剩余 \" + (quota.limit - quota.used.get()));\n    }\n}", run: "java TenantQuota.java", output: "SELECT * FROM kb_doc WHERE tenant_id = 'team-a'\nSELECT * FROM kb_doc WHERE id = 42 AND tenant_id = 'team-a'\n拦截：没有租户上下文，拒绝执行\n成功 16 次，拒绝 4 次，已用 9600 / 10000\nHTTP 429：本月额度剩余 400 Token，本次预计需要 800，请联系管理员扩容\n小请求 400：放行，剩余 0" },
    quiz: [
      { code: "用 ThreadLocal 存租户 ID，请求结束不 remove，最可能出什么事故？", opts: ["没有影响","内存溢出导致服务崩溃","线程池复用线程，下一个请求带着上一个租户的 ID，看到别人的数据","数据库连接泄漏"], ans: 2, explain: "Tomcat 线程会被复用，ThreadLocal 不清理就会串租户。" },
      { code: "下面哪种配额扣减方式并发安全？", opts: ["把配额存在前端 localStorage","每次扣减前 sleep 一下","先 SELECT used，Java 里判断够不够，再 UPDATE used = 新值","UPDATE ... SET used = used + ? WHERE used + ? <= total_limit，判断影响行数"], ans: 3, explain: "先查后改有竞态；带条件的原子 UPDATE 由数据库行锁保证正确。" },
      { code: "大模型流式回答到一半用户点了停止，配额应该？", opts: ["按实际生成的 Token 结算，退回多预扣的部分","一分不扣","扣双倍","按预扣额度全部扣掉"], ans: 0, explain: "预扣 + 结算模式，中断和报错路径也必须结算。" },
    ],
    recall: [
      ["多租户数据隔离怎么做？","共享表加 tenant_id，拦截器从 JWT 取租户放 ThreadLocal（finally 清理），MyBatis 插件自动追加条件，缺上下文直接报错。"],
      ["Token 配额怎么防超扣？","带条件的原子 UPDATE（used + n <= limit）或 Redis Lua；请求前预扣，结束按实际用量结算退回。"],
    ],
    task: "① 按第 1～7 步给 Java 版知识库加上多租户和配额，所有业务表加 tenant_id 和联合索引 ② 写 3 个测试：越权访问返回 403/404、100 线程并发扣减不超额、ThreadLocal 清理 ③ 前端加配额进度条和 429 提示 ④ README 补一段\"多租户设计\"说明。⑤ 到\"项目\"页填写仓库链接，勾选 M36 的验收标准。",
    ai: "这是我给知识库平台加的多租户和配额代码（粘贴拦截器、扣减 SQL、预扣结算逻辑）。请按大厂 Code Review 标准检查：有没有漏加租户条件的路径（异步任务、向量检索、导出）、扣减是否有竞态、中断时会不会只扣不退。只指出问题和原因，不要直接给改好的代码。",
  },

  252: {
    goal: "闭卷复盘第 36 周：能独立用七步框架讲完短链、Feed、IM、计数四道题，并说清 M36 的多租户方案",
    why: "系统设计靠\"讲出来\"而不是\"看懂了\"，复盘日用白纸画图和模拟面试检验能不能在 40 分钟内讲完整",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>不要先翻笔记</b>：</p>
<ol>
<li><b>15 分钟</b>：白纸闭卷，选短链或 Feed 中的一道，按七步框架画出架构图、写出估算数字和核心表。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 246～251 天，找出白纸上漏掉的步骤和算错的数字。</li>
<li><b>40 分钟</b>：到"面试"页选 <b>系统设计</b> 类型做一轮模拟面试，题目可以从本周四题里挑一题，或让面试官出一道新题（比如"设计一个评论系统"）检验迁移能力。</li>
<li><b>10 分钟</b>：把答不顺的追问记进错题本，规划下周。</li>
</ol>
<p><b>本周知识地图</b>：</p>
<table>
<tr><th>题目</th><th>核心矛盾</th><th>关键解法</th><th>来自</th></tr>
<tr><td>答题框架</td><td>不知道从哪开始</td><td>七步走，先澄清再估算，用数字决定架构</td><td>第 246 天</td></tr>
<tr><td>短链</td><td>唯一短码 + 读多写少</td><td>号段发号 + Base62、Redis + 布隆过滤器、302</td><td>第 247 天</td></tr>
<tr><td>Feed 流</td><td>大 V 写放大</td><td>推拉结合、收件箱只存 id、游标分页</td><td>第 248 天</td></tr>
<tr><td>IM</td><td>消息不丢不重不乱</td><td>msgId 去重、会话 seq、ack + 补拉、read_seq</td><td>第 249 天</td></tr>
<tr><td>计数</td><td>精确去重 + 热点写</td><td>先去重再计数、分片 key、写合并、对账</td><td>第 250 天</td></tr>
<tr><td>M36 多租户</td><td>数据隔离 + 配额并发</td><td>tenant_id 拦截器、原子扣减、预扣结算</td><td>第 251 天</td></tr>
</table>
<p><b>串讲练习</b>：这四道题有共同的套路，读多写少靠缓存，写放大靠异步和分流，一致性靠幂等和对账。试着用 2 分钟把这三条讲出来，并各举一个本周的例子。</p>`,
    quiz: [
      { code: "日活 5000 万，人均每天 4 次写操作，平均写 QPS 口算约是？", opts: ["约 20","约 200","约 2000","约 2 万"], ans: 2, explain: "2 亿 ÷ 10^5 = 2000，峰值约 4000～6000。" },
      { code: "短链系统中，布隆过滤器主要解决什么问题？", opts: ["发号器单点","短码冲突","大量不存在的短码请求打穿缓存直达数据库","301 缓存"], ans: 2, explain: "布隆过滤器说不存在就一定不存在，用来挡缓存穿透。" },
      { code: "Feed 推拉结合中，哪类作者走拉模式？", opts: ["所有作者","不活跃用户","新注册用户","粉丝数超过阈值的大 V"], ans: 3, explain: "大 V 写扩散代价太高，只写发件箱，粉丝读时拉。" },
      { code: "IM 中服务端应该在什么时候给发送方回 ack？", opts: ["消息落库成功之后","接收方读了之后","不需要 ack","收到消息立刻回"], ans: 0, explain: "先 ack 后落库，服务端宕机就会丢消息。" },
      { code: "点赞计数先写 Redis、再异步落库，Redis 和数据库出现偏差怎么办？", opts: ["不用管","定时用点赞记录表重新统计对账修正","每次读都 COUNT(*)","关掉 Redis"], ans: 1, explain: "异步落库接受短暂不一致，靠对账保证最终一致。" },
      { code: "多租户共享表方案中，tenant_id 在联合索引里应该放在哪？", opts: ["单独建索引就行","最后","最左边","不需要索引"], ans: 2, explain: "几乎所有查询都带 tenant_id 等值条件，放最左才能利用联合索引。" },
    ],
    recall: [
      ["本周四道系统设计题的共同套路？","读多写少靠缓存，写放大靠异步和分流，一致性靠幂等和对账。（写出你自己的版本）"],
      ["本周最容易答乱的 3 个点？","容量估算的单位换算、Feed 游标分页、IM 先落库再 ack。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week36-review.md</code> 写周复盘：① 四道题各画一张架构草图（可以拍照）并写 30 秒标准回答 ② 周测和模拟面试中答错 / 答不顺的点及原因 ③ M36 完成情况和遇到的坑 ④ 下周目标。push 到 GitHub。",
    ai: "你是一位大厂后端高级岗的系统设计面试官，面试一位 7 年前端转全栈的工程师。请从\"短链、Feed 流、IM、计数系统\"中随机选一题，进行 35 分钟模拟面试：先让我做需求澄清和容量估算，再画架构、讲数据模型和流程，最后连续追问 3 个瓶颈问题。每次只问一个问题，不要给答案。结束后按\"结构完整度、估算准确度、取舍表达\"三项打分，并指出最需要补的 3 个点。",
  },

  253: {
    goal: "能设计知识库的全文搜索系统，讲清倒排索引、ES 的分片与近实时写入、数据同步和深分页",
    why: "\"为什么不用 MySQL LIKE\"\"ES 为什么快\"\"写进去为什么搜不到\"是搜索题的三连问；RAG 的关键词检索也是同一套原理",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>binlog / Canal</td><td>binlog 是 MySQL 记录每次数据变更的日志；Canal 伪装成从库来订阅它</td></tr><tr><td>translog</td><td>ES 的写前日志：数据还没刷到磁盘时宕机，可以靠它恢复</td></tr><tr><td>BM25</td><td>搜索相关度打分公式，TF-IDF 的改进版，词频再高加分也会封顶</td></tr><tr><td>IK 分词器</td><td>中文分词：ik_max_word 细切建索引，ik_smart 粗切做查询</td></tr><tr><td>DSL</td><td>ES 的 JSON 查询语法，用嵌套对象描述查询条件</td></tr><tr><td>协调节点</td><td>接收查询的那台 ES 节点：把请求分给各分片，再汇总排序</td></tr><tr><td>别名 alias</td><td>指向真实索引的"软链接"，换索引只改指向，业务无感</td></tr><tr><td>B+ 树</td><td>MySQL 的索引结构，按值有序存放，只能从左边前缀开始快速定位</td></tr></table>
<p><b>结论</b>：搜索快靠<b>倒排索引</b>（词 → 文档列表），多词查询就是几个列表<b>求交集</b>再按相关度排序。ES 把索引拆成<b>分片</b>分布到多台机器，写入<b>约 1 秒后可搜</b>（近实时）。MySQL 仍是数据的唯一来源，ES 只是用来搜索的副本。</p>
<p><b>① 需求澄清</b>：功能：按关键词搜文档标题和正文、高亮、按租户 / 标签 / 时间过滤、按相关度或时间排序、分页、输入联想。非功能：P99 在 300 毫秒内；新文档几秒内能搜到；不同租户的数据互相搜不到。</p>
<p><b>② 容量估算</b>：1000 万篇文档，平均正文 5 KB → 原始 50 GB，建索引后约 1.5～2 倍，按 100 GB 算，加 1 个副本共 200 GB。单分片建议 10～50 GB，主分片设 5 个。搜索峰值 2000 QPS，写入约 100 篇 / 秒，3 个数据节点起步。</p>
<p><b>③ 核心架构</b>：业务写 MySQL → <b>Canal 订阅 binlog</b> → MQ → 索引服务把数据转成 ES 文档写入；搜索服务接收查询、拼 DSL、强制加租户过滤后查 ES。为什么不在业务代码里双写：双写时一边成功一边失败就不一致，binlog 方式解耦且可以重放。</p>
<p><b>ES 内部一句话</b>：一个索引分成多个主分片，每个分片有副本；分片内部由多个不可变的 <b>segment</b> 组成。写入先进内存缓冲和 translog，每秒 <b>refresh</b> 生成新 segment 才能被搜到，所以叫近实时；后台不断 merge 小 segment。</p>
<p><b>④ 数据模型</b>（mapping）：</p>
<pre>{ "mappings": { "properties": {
  "title":      { "type": "text", "analyzer": "ik_max_word", "search_analyzer": "ik_smart",
                  "fields": { "raw": { "type": "keyword" } } },
  "content":    { "type": "text", "analyzer": "ik_max_word" },
  "tenant_id":  { "type": "keyword" },
  "tags":       { "type": "keyword" },
  "updated_at": { "type": "date" } } } }</pre>
<p>text 会分词，用来全文搜；keyword 不分词，用来精确过滤、排序、聚合。中文要装 IK 分词器，否则会一个字一个字地切。</p>
<p><b>⑤ 关键流程</b>：</p>
<ul>
<li><b>查询</b>：<code>bool</code> 里 <code>must</code> 放关键词匹配（参与打分），<code>filter</code> 放 tenant_id、标签、时间（不打分、可缓存，更快）。</li>
<li><b>执行</b>：分两阶段。query 阶段每个分片各自算出自己的前 N 条 id 和分数，协调节点汇总排序；fetch 阶段再按 id 取文档内容。</li>
<li><b>打分</b>：默认 BM25，思路和示例代码的 TF-IDF 一样：词在这篇文档里出现越多、在全部文档里越少见，分数越高。示例中 doc2 含两次"线程池"，排在 doc1 前面。</li>
<li><b>深分页</b>：from + size 每个分片都要取 from + size 条再汇总，翻到第 1000 页非常慢，默认限制 1 万条。用 <code>search_after</code>（拿上一页最后一条的排序值继续），和 Feed 的游标是同一个思路。</li>
</ul>
<p><b>⑥ 扩展与瓶颈</b>：</p>
<ul>
<li><b>改 mapping / 换分词器</b>：已有字段不能直接改类型，要建新索引全量重建，再用<b>别名</b>原子切换，业务无感。</li>
<li><b>主分片数</b>建好后不能直接改，按 1～2 年的数据量预估；数据按时间增长的（日志）用按天或按月滚动的索引。</li>
<li><b>一致性</b>：同步链路有延迟，用户刚上传的文档在列表页从 MySQL 读，搜索页提示"索引中"。</li>
</ul>
<p><b>和前端的对比</b>：倒排索引就像你在前端为了快速搜索，提前建一个 <code>Map&lt;关键词, id[]&gt;</code>，而不是每次 <code>list.filter(x =&gt; x.title.includes(q))</code>。</p>
<p><b>⑦ 面试追问</b>：为什么不用 MySQL？（<code>LIKE '%词%'</code> 用不了 B+ 树索引，要全表扫；也没有分词和相关度排序。MySQL 全文索引中文支持和扩展性都弱。）写入后马上搜搜不到？（refresh 间隔 1 秒；确实需要时可以写入时带 <code>refresh=wait_for</code>，但不能每次都强制 refresh，会产生大量小 segment。）</p>
<p><b>面试这样答：</b>"搜索我用 ES，MySQL 是数据源。业务写 MySQL，通过 Canal 订阅 binlog 发 MQ，索引服务异步写 ES，避免双写不一致。ES 的核心是倒排索引，多词查询是对词的文档列表求交集，再用 BM25 打分。mapping 里正文用 IK 分词的 text 字段，租户、标签用 keyword，查询时放 filter 里不打分还能缓存。千万级文档约 100 GB，设 5 个主分片 1 个副本。深分页用 search_after，改 mapping 时建新索引用别名切换。ES 是近实时的，写入约 1 秒后才能搜到。"</p>`,
    code: { file: "InvertedIndex.java", verified: true, src: "import java.util.*;\n\n// 搜索核心：倒排索引（词 → 文档列表）+ 多词求交集 + TF-IDF 打分排序\npublic class InvertedIndex {\n    static final Map<String, TreeMap<Integer, Integer>> index = new TreeMap<>(); // 词 → {文档ID → 词频}\n    static final Map<Integer, String> docs = new LinkedHashMap<>();\n\n    // 分词：这里文档已用空格切好；中文生产上用 IK 分词器，\"线程池\" 会切成 线程池 / 线程 / 池\n    static List<String> tokenize(String text) { return Arrays.asList(text.toLowerCase().split(\"\\\\s+\")); }\n\n    static void add(int id, String text) {\n        docs.put(id, text);\n        for (String w : tokenize(text)) index.computeIfAbsent(w, k -> new TreeMap<>()).merge(id, 1, Integer::sum);\n    }\n\n    // TF-IDF：词在这篇文档里出现越多（tf）、在所有文档里越少见（idf），得分越高\n    static double score(String w, int doc) {\n        Map<Integer, Integer> postings = index.getOrDefault(w, new TreeMap<>());\n        int tf = postings.getOrDefault(doc, 0);\n        double idf = Math.log((double) docs.size() / postings.size()) + 1;\n        return tf * idf;\n    }\n\n    static List<String> search(String query) {\n        List<String> words = tokenize(query);\n        Set<Integer> hit = null;\n        for (String w : words) {                    // AND 查询：每个词的文档列表求交集\n            Set<Integer> ids = index.getOrDefault(w, new TreeMap<>()).keySet();\n            if (hit == null) hit = new TreeSet<>(ids); else hit.retainAll(ids);\n        }\n        List<Integer> ids = new ArrayList<>(hit == null ? Set.of() : hit);\n        Map<Integer, Double> s = new HashMap<>();\n        for (int id : ids) s.put(id, words.stream().mapToDouble(w -> score(w, id)).sum());\n        ids.sort((a, b) -> Double.compare(s.get(b), s.get(a)));\n        return ids.stream().map(id -> String.format(\"doc%d(%.2f) %s\", id, s.get(id), docs.get(id))).toList();\n    }\n\n    public static void main(String[] args) {\n        add(1, \"Java 线程池 参数 详解\");\n        add(2, \"Java 线程池 拒绝策略 线程池 监控\");\n        add(3, \"React Hooks 原理\");\n        add(4, \"Java 虚拟线程 入门\");\n        System.out.println(\"倒排表 java → \" + index.get(\"java\"));\n        System.out.println(\"倒排表 线程池 → \" + index.get(\"线程池\"));\n        System.out.println(\"搜 \\\"Java 线程池\\\"：\");\n        search(\"Java 线程池\").forEach(r -> System.out.println(\"  \" + r));\n        System.out.println(\"搜 \\\"React\\\"：\" + search(\"React\"));\n        System.out.println(\"搜 \\\"Vue\\\"：\" + search(\"Vue\"));\n        // 对比 MySQL：LIKE '%线程池%' 要扫全表，倒排索引直接查到 2 篇\n        System.out.println(\"词典大小：\" + index.size() + \" 个词\");\n    }\n}", run: "java InvertedIndex.java", output: "倒排表 java → {1=1, 2=1, 4=1}\n倒排表 线程池 → {1=1, 2=2}\n搜 \"Java 线程池\"：\n  doc2(4.67) Java 线程池 拒绝策略 线程池 监控\n  doc1(2.98) Java 线程池 参数 详解\n搜 \"React\"：[doc3(2.39) React Hooks 原理]\n搜 \"Vue\"：[]\n词典大小：11 个词" },
    quiz: [
      { code: "为什么 MySQL 的 LIKE '%线程池%' 在大表上很慢？", opts: ["前缀是通配符，用不了 B+ 树索引，只能全表扫描","字符串太长","LIKE 会锁表","MySQL 不支持中文"], ans: 0, explain: "B+ 树按前缀有序，%开头无法定位。倒排索引直接按词找到文档。" },
      { code: "在 ES 查询里，tenant_id 条件应该放在哪？", opts: ["must，参与打分","filter，不打分且可缓存","should，可选匹配","不需要放，前端过滤"], ans: 1, explain: "精确过滤条件放 filter：更快，而且租户隔离必须在服务端强制加上。" },
      { code: "新文档写入 ES 后立刻搜索搜不到，1 秒后能搜到，原因是？", opts: ["分词器坏了","ES 写入失败了","近实时：数据要等 refresh 生成新 segment 后才可搜索","副本没同步"], ans: 2, explain: "默认 refresh 间隔 1 秒，这就是\"近实时\"。" },
      { code: "用户要翻到第 2000 页，ES 最合适的分页方式？", opts: ["把结果全部取回前端分页","调大 max_result_window 到 1 亿","from = 20000, size = 10","search_after，用上一页最后一条的排序值继续"], ans: 3, explain: "from + size 越深每个分片要取的数据越多；search_after 是游标思路。" },
    ],
    recall: [
      ["ES 为什么搜索快？","倒排索引：词 → 文档列表，多词查询求交集再按 BM25 打分；数据分片分布在多台机器并行查询。"],
      ["MySQL 和 ES 怎么同步？","业务只写 MySQL，Canal 订阅 binlog 发 MQ，索引服务异步写 ES；避免双写，可重放，有秒级延迟。"],
      ["ES 深分页怎么办？","from + size 有深度限制且越深越慢，用 search_after 游标翻页；导出全量用 scroll / PIT。"],
    ],
    task: "在 <code>InvertedIndex.java</code> 里加两个功能：① 支持 OR 查询（任意一个词命中即可），对比 \"Java React\" 的 AND 和 OR 结果 ② 给每篇文档加 <code>tenant</code> 字段，<code>search</code> 必须传租户并先过滤，验证 A 租户搜不到 B 租户的文档。运行并贴出输出。",
    ai: "我在准备搜索系统的设计题。请你扮演面试官，题目是\"给一个千万级文档的知识库设计全文搜索\"。依次追问：为什么不用 MySQL、ES 和 MySQL 怎么同步、mapping 怎么设计、深分页、改分词器怎么不停机。每次一个问题，我答完你先点评再追问，不要给答案。",
  },

  254: {
    goal: "能设计文件上传下载系统，讲清客户端直传对象存储、分片上传、断点续传、秒传和 CDN 加速",
    why: "知识库要上传几百 MB 的 PDF，\"大文件上传怎么做\"前后端都会问；CDN 缓存和防盗链是高级前端也必须懂的",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>STS 临时凭证</td><td>云厂商发的短期上传密钥，几分钟后自动失效，可以放心给前端直传</td></tr><tr><td>魔数</td><td>文件开头几个固定字节，标明真实类型，比如 PNG 开头是 89 50 4E 47</td></tr><tr><td>MQ</td><td>消息队列：生产者丢消息，消费者异步处理，像一个持久化的任务队列</td></tr><tr><td>Referer 防盗链</td><td>看请求头 Referer 是哪个网站发起的，不是自家页面就拒绝</td></tr><tr><td>冷热分层</td><td>常访问的文件放标准存储，久不访问的自动转低频或归档，省钱</td></tr></table>
<p><b>结论</b>：文件<b>不经过业务服务器</b>，客户端拿临时凭证<b>直传对象存储</b>（OSS / S3）；大文件<b>切片</b>上传，服务端记住哪些片传过了实现<b>断点续传</b>；整文件哈希相同就<b>秒传</b>；下载走 <b>CDN</b>。</p>
<p><b>① 需求澄清</b>：功能：上传文档（最大 1 GB）、图片；断点续传；同一文件不重复存；下载和在线预览；私有文件只有有权限的人能下载。非功能：上传不占业务服务器带宽；下载就近、快。</p>
<p><b>② 容量估算</b>：日活 100 万，5% 的人每天上传 2 个文件、平均 10 MB → 10 万个文件 / 天、约 1 TB / 天，一年约 365 TB，必须用对象存储。读写比 10:1 → 下载约 10 TB / 天，平均约 0.9 Gbps，晚高峰再乘 3，靠 CDN 承接，回源流量只占一小部分。</p>
<p><b>③ 核心架构</b>：</p>
<ol>
<li>客户端算文件哈希 → 调业务服务 <code>prepare</code>：秒传判断、返回 uploadId 和每个分片的<b>预签名 URL</b>（或 STS 临时凭证）。</li>
<li>客户端用预签名 URL <b>并发直传分片</b>到 OSS（分片上传 multipart upload）。</li>
<li>全部传完调 <code>complete</code>，OSS 合并，业务服务记录文件元数据，发 MQ 触发后续解析、切片、向量化。</li>
<li>下载：私有文件由业务服务鉴权后生成<b>带过期时间的签名 URL</b>，经 CDN 访问；公开静态资源直接走 CDN。</li>
</ol>
<p><b>④ 数据模型</b>：</p>
<pre>file(id, sha256 UNIQUE, size, oss_key, ref_count, status)   -- 物理文件，按哈希只存一份
user_file(id, user_id, tenant_id, file_id, name, folder_id)  -- 用户看到的文件，指向物理文件
upload_task(upload_id, sha256, chunk_size, total, done_parts, expire_at)</pre>
<p>秒传的本质是<b>引用计数</b>：第二个人上传同样的文件，只新增一条 user_file，ref_count + 1；删除时减一，归零才真正删物理文件。</p>
<p><b>⑤ 关键流程</b>：</p>
<table>
<tr><th>环节</th><th>做法</th><th>坑</th></tr>
<tr><td>算哈希</td><td>前端 Web Worker 里分块增量计算，不卡主线程</td><td>1 GB 全量算要几十秒，可先用"抽样哈希"（头、尾、中间各取一段）快速判断，再补全量</td></tr>
<tr><td>分片</td><td><code>file.slice</code> 切成 5～10 MB，并发 3～6 个</td><td>并发太高会被浏览器同域名连接数限制，还会挤占其他请求</td></tr>
<tr><td>断点续传</td><td>重新 prepare，服务端返回缺失分片列表，只传缺的</td><td>uploadId 要设过期时间，定期清理未完成的分片，否则一直占存储</td></tr>
<tr><td>合并校验</td><td>合并后重算哈希，和客户端上报的一致才算成功</td><td>示例中断在第 3 片，续传只补 [3, 4]，合并后校验通过</td></tr>
</table>
<p><b>CDN 要点</b>：文件名带内容哈希（比如 <code>app.3f9a.js</code>），就可以设置很长的 <code>Cache-Control: max-age</code>，更新时换文件名，不用刷新 CDN；不带哈希的文件更新后要主动刷新，大促前可以预热。防盗链用 Referer 白名单或 URL 签名 + 过期时间。</p>
<p><b>⑥ 扩展与瓶颈</b>：</p>
<ul>
<li><b>秒传安全</b>：只凭哈希就能"秒传"，攻击者拿到别人文件的哈希就能把文件挂到自己名下。防护：秒传时服务端随机要求客户端上传几段指定位置的字节，证明他真的有这个文件。</li>
<li><b>文件安全</b>：校验文件头的魔数而不只看扩展名；限制大小；异步病毒扫描；用户上传的 HTML / SVG 放独立域名，防 XSS。</li>
<li><b>成本</b>：按访问频率做冷热分层（标准 → 低频 → 归档），生命周期规则自动迁移。</li>
</ul>
<p><b>⑦ 面试追问</b>：为什么不让文件经过 Java 服务？（1 GB 文件会长时间占用服务器带宽和线程，扩容也贵；直传让 OSS 承担流量，服务端只发凭证。）预签名 URL 泄露了怎么办？（有效期设短，比如 15 分钟，只允许指定 key 和方法。）</p>
<p><b>面试这样答：</b>"文件上传我用客户端直传对象存储：前端在 Web Worker 里算文件哈希，先调 prepare 接口，哈希已存在就秒传，只加一条用户文件记录和引用计数；不存在就返回 uploadId 和各分片的预签名 URL，前端切 5～10 MB 一片并发直传 OSS。断网后重新 prepare，服务端返回缺失的分片，只补传缺的。全部完成后合并并校验哈希，再发 MQ 做解析。下载时鉴权生成带过期时间的签名 URL，走 CDN，静态资源用内容哈希命名、长缓存。"</p>`,
    code: { file: "ChunkUpload.java", verified: true, src: "import java.nio.charset.StandardCharsets;\nimport java.security.MessageDigest;\nimport java.util.*;\n\n// 大文件上传：整文件哈希做秒传 → 切片上传 → 服务端记录已传分片实现断点续传 → 合并后校验哈希\npublic class ChunkUpload {\n    static final int CHUNK = 8;                                    // 演示用 8 字节一片，生产上 5～10 MB\n    static final Map<String, String> fileStore = new HashMap<>();  // 哈希 → 对象存储路径（已存在的文件）\n    static final Map<String, TreeMap<Integer, byte[]>> parts = new HashMap<>(); // 上传中的分片\n\n    static String sha256(byte[] data) throws Exception {\n        byte[] d = MessageDigest.getInstance(\"SHA-256\").digest(data);\n        StringBuilder sb = new StringBuilder();\n        for (int i = 0; i < 6; i++) sb.append(String.format(\"%02x\", d[i])); // 演示只取前 12 位，生产用完整 64 位\n        return sb.toString();\n    }\n\n    // 第一步：客户端先报哈希，服务端回答\"秒传\"或\"还缺哪些分片\"\n    static List<Integer> prepare(String hash, int total) {\n        if (fileStore.containsKey(hash)) return List.of();         // 秒传：别人传过同样的文件\n        Set<Integer> done = parts.computeIfAbsent(hash, k -> new TreeMap<>()).keySet();\n        List<Integer> missing = new ArrayList<>();\n        for (int i = 0; i < total; i++) if (!done.contains(i)) missing.add(i);\n        return missing;\n    }\n\n    static void uploadPart(String hash, int idx, byte[] data) { parts.get(hash).put(idx, data); }\n\n    static boolean merge(String hash) throws Exception {\n        var buf = new java.io.ByteArrayOutputStream();\n        for (byte[] p : parts.get(hash).values()) buf.write(p);       // TreeMap 保证按分片序号拼接\n        boolean ok = sha256(buf.toByteArray()).equals(hash);         // 合并后重新算哈希，防止分片损坏\n        if (ok) { fileStore.put(hash, \"oss://kb/\" + hash); parts.remove(hash); }\n        return ok;\n    }\n\n    public static void main(String[] args) throws Exception {\n        byte[] file = \"Fullstack365-system-design-notes-v1\".getBytes(StandardCharsets.UTF_8);\n        int total = (file.length + CHUNK - 1) / CHUNK;               // 向上取整\n        String hash = sha256(file);\n        System.out.println(\"文件 \" + file.length + \" 字节，切成 \" + total + \" 片，哈希 \" + hash);\n\n        List<Integer> todo = prepare(hash, total);\n        System.out.println(\"第一次 prepare，需要上传：\" + todo);\n        for (int i : todo) {\n            if (i == 3) { System.out.println(\"上传第 3 片时断网了\"); break; }\n            uploadPart(hash, i, Arrays.copyOfRange(file, i * CHUNK, Math.min(file.length, (i + 1) * CHUNK)));\n        }\n        todo = prepare(hash, total);                                   // 恢复网络后重新问一次\n        System.out.println(\"断点续传，只需补传：\" + todo);\n        for (int i : todo) uploadPart(hash, i, Arrays.copyOfRange(file, i * CHUNK, Math.min(file.length, (i + 1) * CHUNK)));\n        System.out.println(\"合并校验：\" + (merge(hash) ? \"通过，存到 \" + fileStore.get(hash) : \"失败\"));\n\n        // 另一个用户上传同一份文件：哈希相同，直接秒传\n        System.out.println(\"同文件再传：\" + (prepare(hash, total).isEmpty() ? \"秒传，0 字节上传\" : \"需要上传\"));\n        byte[] other = \"Fullstack365-system-design-notes-v2\".getBytes(StandardCharsets.UTF_8);\n        System.out.println(\"改了 1 个字的文件：哈希 \" + sha256(other) + \"，需要上传 \" + prepare(sha256(other), total));\n    }\n}", run: "java ChunkUpload.java", output: "文件 35 字节，切成 5 片，哈希 930e6bae5c93\n第一次 prepare，需要上传：[0, 1, 2, 3, 4]\n上传第 3 片时断网了\n断点续传，只需补传：[3, 4]\n合并校验：通过，存到 oss://kb/930e6bae5c93\n同文件再传：秒传，0 字节上传\n改了 1 个字的文件：哈希 1484abcb6574，需要上传 [0, 1, 2, 3, 4]" },
    quiz: [
      { code: "用户上传 1 GB 文件，为什么推荐直传 OSS 而不是先传到 Java 服务？", opts: ["OSS 会自动压缩","直传不需要鉴权","Java 不能处理二进制","避免长时间占用业务服务器带宽和线程，OSS 承担流量更便宜、更好扩展"], ans: 3, explain: "服务端只负责签发短期凭证和记录元数据。" },
      { code: "示例代码中，上传到第 3 片时断网，恢复后需要补传哪些分片？", opts: ["[3, 4]","[3]","[]","[0, 1, 2, 3, 4]"], ans: 0, explain: "服务端记录已完成 0、1、2，续传只需要 3 和 4。" },
      { code: "静态资源用 app.3f9a.js 这种带哈希的文件名，主要好处是？", opts: ["文件更小","可以设很长的缓存时间，更新时换文件名，不用刷新 CDN","防止被下载","提高压缩率"], ans: 1, explain: "内容变了哈希就变，URL 变了缓存自然失效。" },
      { code: "只要知道文件哈希就能秒传，存在什么风险？", opts: ["CDN 会失效","没有风险","攻击者拿到别人文件的哈希就能把文件据为己有","哈希会冲突导致文件损坏"], ans: 2, explain: "要让客户端证明真的持有文件，比如上传随机指定位置的几段字节。" },
    ],
    recall: [
      ["大文件上传的完整方案？","前端算哈希 → prepare 判断秒传 / 返回缺失分片和预签名 URL → 并发直传分片到 OSS → complete 合并并校验哈希 → MQ 异步处理。"],
      ["秒传的原理？","按整文件哈希判断物理文件已存在，只新增用户文件记录并引用计数 + 1，不传任何字节。"],
      ["CDN 缓存怎么设计？","静态资源文件名带内容哈希、长 max-age；私有文件用带过期时间的签名 URL；更新不带哈希的文件要刷新，大促前预热。"],
    ],
    task: "扩展 <code>ChunkUpload.java</code>：① 加一个 <code>ref_count</code>，第二个用户秒传时 +1，实现 <code>delete(hash)</code>，计数归零才从 fileStore 删除 ② 实现\"秒传证明\"：服务端随机（用固定种子）指定 2 个偏移量，客户端返回这些位置的字节，服务端核对后才允许秒传。运行并贴出输出。",
    ai: "我在准备文件上传与 CDN 的设计题。请你扮演面试官，题目是\"给知识库设计一个支持 1 GB 文件上传和下载的系统\"。依次追问：为什么直传、分片大小和并发数怎么定、断点续传服务端存什么、秒传的安全问题、CDN 缓存和防盗链。每次一个问题，答完先点评再追问，不要给答案。",
  },

  255: {
    goal: "能设计一个开放平台和 API 网关，讲清 AppKey / Secret 签名、时间戳 + nonce 防重放、限流计量和 Webhook 回调",
    why: "把知识库问答开放给第三方调用，就是一个开放平台；\"签名为什么要带时间戳和 nonce\"是安全类高频追问",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>令牌桶</td><td>桶里按固定速度放令牌，请求拿到令牌才放行，允许短时突发</td></tr><tr><td>KMS</td><td>云上的密钥管理服务：Secret 加密保存，业务要用时再解密</td></tr><tr><td>熔断</td><td>下游连续出错就暂停调用一段时间、直接快速失败，像电路保险丝</td></tr><tr><td>WebFlux</td><td>Spring 的非阻塞 Web 框架，少量线程扛大量连接，像 Node 事件循环</td></tr><tr><td>ClickHouse</td><td>列式分析数据库，擅长对海量日志做统计聚合</td></tr><tr><td>OpenResty / APISIX</td><td>基于 Nginx + Lua 的高性能网关，可以写插件做鉴权、限流</td></tr></table>
<p><b>结论</b>：开放平台的入口是 <b>API 网关</b>，它把所有接口都要做的事集中处理：<b>验签、防重放、限流、计量、路由</b>。签名用 <b>HMAC-SHA256</b>（Secret 不在网络上传输），<b>时间戳</b>限定有效期，<b>nonce</b> 保证同一个请求只能用一次。</p>
<p><b>① 需求澄清</b>：功能：开发者注册应用拿到 AppKey / Secret；调用问答、文档上传等 API；按应用限流和计费；异步结果通过 Webhook 回调；文档和沙箱环境。非功能：网关额外延迟在几毫秒内；网关不能成为单点。</p>
<p><b>② 容量估算</b>：接入 1000 个应用，峰值 5000 QPS。每个请求网关做一次 HMAC（微秒级）、一次 Redis nonce 写入、一次限流判断，单台网关几千～上万 QPS，部署 3～4 台并留余量。调用日志每天约 1 亿条（每条 300 字节 ≈ 30 GB），写入 ClickHouse 这类分析库做计量和报表。</p>
<p><b>③ 核心架构</b>：调用方 → 负载均衡 → <b>API 网关集群</b>（过滤器链）→ 后端服务；管理后台写配置（路由、应用、限流规则），配置中心推送到网关，热更新不重启。网关选型：Spring Cloud Gateway（基于 WebFlux 非阻塞）、Nginx / OpenResty、APISIX。</p>
<p><b>④ 数据模型</b>：</p>
<pre>app(app_key, secret_cipher, tenant_id, status, qps_limit, scopes, callback_url)
api_route(id, path, method, upstream, timeout_ms, need_scope)
call_log(app_key, api, status, latency_ms, tokens, ts)   -- 异步写入，用于计量计费</pre>
<p>Secret 加密存储（KMS），支持一个应用同时有新旧两个 Secret，方便开发者平滑轮换。</p>
<p><b>⑤ 关键流程</b>（网关过滤器链，按顺序）：</p>
<table>
<tr><th>过滤器</th><th>做什么</th><th>失败返回</th></tr>
<tr><td>AppKey 校验</td><td>应用存在且未禁用（本地缓存应用信息）</td><td>401</td></tr>
<tr><td>时间戳</td><td>和服务器时间相差不超过 5 分钟</td><td>401 已过期</td></tr>
<tr><td>验签</td><td>参数按 key 排序拼成字符串，用 Secret 做 HMAC，<b>常量时间比较</b></td><td>401 签名错误</td></tr>
<tr><td>防重放</td><td>Redis <code>SET nonce NX EX 300</code>，已存在就拒绝</td><td>401 重放</td></tr>
<tr><td>权限</td><td>应用的 scopes 包含这个接口</td><td>403</td></tr>
<tr><td>限流</td><td>每个应用一个令牌桶（Redis + Lua 做集群限流）</td><td>429</td></tr>
<tr><td>路由 + 熔断</td><td>转发到后端，超时和熔断保护后端</td><td>502 / 503</td></tr>
<tr><td>计量日志</td><td>异步记录调用结果和用量</td><td>-</td></tr>
</table>
<p>示例代码演示了五种情况：正常通过、原样重放被拒、篡改金额签名不对、10 分钟前的请求过期、伪造 AppKey。<b>为什么时间戳和 nonce 都要</b>：只有 nonce，服务端要永久保存所有 nonce；只有时间戳，5 分钟内可以无限重放。两者配合，nonce 只需保存 5 分钟。</p>
<p><b>签名和 OAuth2 的区别</b>：签名证明"是哪个应用在调"，适合服务器对服务器；OAuth2 是用户授权第三方应用"代表我"访问我的数据，比如"用飞书账号登录"。开放平台两者常常同时存在。</p>
<p><b>Webhook 回调</b>：平台回调开发者时同样要签名（让对方能验证是平台发的）；对方没返回 2xx 就按指数退避重试（1 分钟、5 分钟、30 分钟……），并带上事件 id，要求对方<b>幂等处理</b>。</p>
<p><b>⑥ 扩展与瓶颈</b>：网关无状态、横向扩展，配置走推送 + 本地缓存，配置中心挂了网关仍按最后一份配置运行；Redis 挂了时限流降级为单机令牌桶，nonce 校验按策略选择放行或拒绝；大客户单独的限流和路由实现隔离。</p>
<p><b>和前端的对比</b>：网关的过滤器链就像 Koa / Express 的中间件洋葱模型，每层做一件事，不通过就提前返回。BFF 是为某个前端聚合接口，网关是所有流量的统一入口，两者不冲突。</p>
<p><b>⑦ 面试追问</b>：HTTPS 已经加密了，为什么还要签名？（HTTPS 防的是传输中被窃听和篡改；签名证明调用方身份并防重放，HTTPS 不负责身份。）签名比较为什么要常量时间？（普通字符串比较遇到第一个不同字符就返回，耗时差异可能被用来逐位猜签名。）</p>
<p><b>面试这样答：</b>"开放平台我用 API 网关做统一入口，过滤器链依次做 AppKey 校验、时间戳校验、验签、nonce 防重放、权限、限流、路由熔断和异步计量。签名是把参数按 key 排序拼接后用 Secret 做 HMAC-SHA256，Secret 不在网络上传输，服务端用常量时间比较。时间戳限定 5 分钟有效，nonce 用 Redis SET NX 保存 5 分钟，两者配合防重放。限流每个应用一个令牌桶，用 Redis Lua 做集群限流。回调开发者时也签名，失败指数退避重试，要求对方按事件 id 幂等。"</p>`,
    code: { file: "ApiSign.java", verified: true, src: "import javax.crypto.Mac;\nimport javax.crypto.spec.SecretKeySpec;\nimport java.nio.charset.StandardCharsets;\nimport java.security.MessageDigest;\nimport java.util.*;\n\n// 开放平台 API 签名：参数按 key 排序拼接 → HMAC-SHA256；网关校验 AppKey、时间窗口、nonce 防重放、签名\npublic class ApiSign {\n    static final Map<String, String> SECRETS = Map.of(\"app_1001\", \"demo-secret-only-for-test\"); // 生产存 KMS，不进代码\n    static final Set<String> usedNonce = new HashSet<>();      // 生产上是 Redis SET nonce NX EX 300\n    static final long WINDOW = 300;                            // 时间戳允许误差 5 分钟\n\n    static String sign(TreeMap<String, String> params, String secret) throws Exception {\n        StringJoiner sj = new StringJoiner(\"&\");\n        params.forEach((k, v) -> { if (!k.equals(\"sign\")) sj.add(k + \"=\" + v); }); // TreeMap 已按 key 排序\n        Mac mac = Mac.getInstance(\"HmacSHA256\");\n        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), \"HmacSHA256\"));\n        return HexFormat.of().formatHex(mac.doFinal(sj.toString().getBytes(StandardCharsets.UTF_8)));\n    }\n\n    static String verify(TreeMap<String, String> p, long now) throws Exception {\n        String secret = SECRETS.get(p.get(\"app_key\"));\n        if (secret == null) return \"401 AppKey 不存在\";\n        long ts = Long.parseLong(p.get(\"timestamp\"));\n        if (Math.abs(now - ts) > WINDOW) return \"401 请求已过期\";\n        String expect = sign(p, secret);\n        // 用常量时间比较，防止按\"第几个字符开始不同\"的耗时差猜出签名\n        if (!MessageDigest.isEqual(expect.getBytes(), p.get(\"sign\").getBytes())) return \"401 签名错误\";\n        if (!usedNonce.add(p.get(\"nonce\"))) return \"401 重放请求\";   // 验签通过后再占用 nonce\n        return \"200 OK\";\n    }\n\n    public static void main(String[] args) throws Exception {\n        long now = 1_767_225_600L;                               // 固定\"当前时间\"，保证输出确定\n        TreeMap<String, String> req = new TreeMap<>(Map.of(\n                \"app_key\", \"app_1001\", \"timestamp\", String.valueOf(now - 10),\n                \"nonce\", \"n-8f3a\", \"order_id\", \"A20260001\", \"amount\", \"9900\"));\n        req.put(\"sign\", sign(req, SECRETS.get(\"app_1001\")));\n        System.out.println(\"待签名串：amount=9900&app_key=app_1001&nonce=n-8f3a&order_id=A20260001&timestamp=\" + (now - 10));\n        System.out.println(\"签名前 16 位：\" + req.get(\"sign\").substring(0, 16));\n\n        System.out.println(\"① 正常请求：\" + verify(new TreeMap<>(req), now));\n        System.out.println(\"② 原样重放：\" + verify(new TreeMap<>(req), now));\n\n        TreeMap<String, String> tampered = new TreeMap<>(req);\n        tampered.put(\"amount\", \"1\"); tampered.put(\"nonce\", \"n-9b2c\"); // 中间人把金额改成 1 分\n        System.out.println(\"③ 篡改金额：\" + verify(tampered, now));\n\n        TreeMap<String, String> old = new TreeMap<>(req);\n        old.put(\"timestamp\", String.valueOf(now - 600)); old.put(\"nonce\", \"n-0001\");\n        old.put(\"sign\", sign(old, SECRETS.get(\"app_1001\")));\n        System.out.println(\"④ 10 分钟前的请求：\" + verify(old, now));\n\n        TreeMap<String, String> fake = new TreeMap<>(req);\n        fake.put(\"app_key\", \"app_9999\");\n        System.out.println(\"⑤ 伪造 AppKey：\" + verify(fake, now));\n    }\n}", run: "java ApiSign.java", output: "待签名串：amount=9900&app_key=app_1001&nonce=n-8f3a&order_id=A20260001&timestamp=1767225590\n签名前 16 位：641d93edfd58cf18\n① 正常请求：200 OK\n② 原样重放：401 重放请求\n③ 篡改金额：401 签名错误\n④ 10 分钟前的请求：401 请求已过期\n⑤ 伪造 AppKey：401 AppKey 不存在" },
    quiz: [
      { code: "签名请求里只有 nonce、没有时间戳，会有什么问题？", opts: ["没有任何问题","签名无法计算","服务端要永久保存所有 nonce，存储无限增长","无法防篡改"], ans: 2, explain: "有了时间戳，超过有效期的请求直接拒绝，nonce 只需保存一个窗口期。" },
      { code: "示例代码中，中间人把 amount 从 9900 改成 1，网关返回什么？", opts: ["401 重放请求","429","200 OK","401 签名错误"], ans: 3, explain: "参数变了，服务端重算的签名和请求里带的不一致。" },
      { code: "已经用了 HTTPS，开放平台 API 还需要签名吗？", opts: ["需要：HTTPS 保护传输，签名证明调用方身份并防重放","只有 HTTP 才需要","签名能代替 HTTPS","不需要，HTTPS 已经够了"], ans: 0, explain: "两者解决的问题不同，通常同时使用。" },
      { code: "平台给开发者发 Webhook 回调，对方返回 500，平台应该？", opts: ["放弃，记录失败","按指数退避重试，带事件 id 让对方幂等处理","每秒重试一次直到成功","改成同步调用"], ans: 1, explain: "重试一定会带来重复，所以接收方要按事件 id 去重。" },
    ],
    recall: [
      ["开放平台 API 签名怎么做？","参数按 key 排序拼接，用 Secret 做 HMAC-SHA256；带时间戳（5 分钟有效）和 nonce（Redis SET NX 防重放），服务端常量时间比较。"],
      ["API 网关负责哪些事？","鉴权验签、防重放、权限、限流、路由、熔断、计量日志、灰度；配置热更新，网关无状态横向扩展。"],
      ["Webhook 回调怎么保证可靠？","回调带签名，失败按指数退避重试，带唯一事件 id，接收方幂等处理。"],
    ],
    task: "在 <code>ApiSign.java</code> 里加一个按应用的令牌桶限流：每个 AppKey 容量 3、每秒补充 1 个（用传入的 now 计算，不读系统时间）。在同一秒连续发 5 个合法请求（nonce 各不相同），打印前 3 个 200、后 2 个 429；再把 now 加 2 秒，验证又能通过 2 个。",
    ai: "我在准备开放平台和 API 网关的设计题。请你扮演面试官，题目是\"把公司的 AI 问答能力开放给第三方开发者\"。依次追问：签名算法细节、为什么要时间戳和 nonce、Secret 怎么存和轮换、按应用限流怎么做、网关挂了怎么办、Webhook 可靠性。每次一个问题，答完先点评再追问，不要直接给答案。",
  },

  256: {
    goal: "能设计一个类 ChatGPT 的 AI 对话平台，讲清流式长连接、上下文截断与摘要、模型路由、配额和停止生成",
    why: "AI 应用岗的系统设计题十有八九是它；你的知识库项目就是它的缩小版，能把项目经验直接讲成设计方案",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>WebFlux</td><td>见第 255 天</td></tr><tr><td>虚拟线程</td><td>JDK 21 的轻量线程：等待 IO 时不占系统线程，一台机器能开几十万个</td></tr><tr><td>SSE</td><td>服务端推送：一个 HTTP 响应持续写 data: 行，前端用 EventSource 读</td></tr><tr><td>proxy_buffering</td><td>Nginx"先攒一批响应再转发"的开关，流式输出必须关掉</td></tr><tr><td>语义缓存</td><td>新问题和缓存里的问题意思相近（向量相似），就直接返回旧回答</td></tr><tr><td>前缀缓存</td><td>厂商缓存相同开头的提示词计算结果，再次命中更快更便宜</td></tr></table>
<p><b>结论</b>：AI 对话平台和普通 Web 系统最大的区别是<b>请求慢且长</b>（一次回答 10～30 秒）、<b>按 Token 花钱</b>。所以设计重点是：<b>非阻塞的流式长连接</b>、<b>上下文按 Token 预算截断</b>、<b>按难度路由模型</b>、<b>预扣 + 结算的配额</b>。</p>
<p><b>① 需求澄清</b>：功能：多轮对话、流式输出、会话列表、停止生成、重新生成、选择模型、免费 / 付费额度。非功能：首字时间（TTFT）1.5 秒内；支持大量同时进行的回答；成本可控；输入输出都要内容安全审核。</p>
<p><b>② 容量估算</b>：日活 100 万，人均 15 次提问 → 1500 万次 / 天 → 平均约 170 QPS，峰值约 500。QPS 不高，但每个回答持续约 20 秒，<b>同时在流的连接数 = QPS × 时长 = 500 × 20 = 1 万</b>。如果每个连接占一个线程，要 1 万个线程，所以要用 WebFlux 非阻塞或 Java 21 虚拟线程。Token：每次输入约 2000、输出约 500，每天约 375 亿 Token，按每百万 Token 1 元的示意价，每天约 3.75 万元，<b>成本是第一位的约束</b>。消息存储每天约 3000 万条 × 1 KB ≈ 30 GB。</p>
<p><b>③ 核心架构</b>（从上到下）：前端（fetch 读流 / SSE）→ API 网关（鉴权、按用户限流）→ <b>对话服务</b>（会话管理、上下文构建、配额、审核）→ <b>模型网关</b>（路由、重试、熔断，下一个项目日实现）→ 各家大模型。旁路：MySQL 存会话和消息，Redis 缓存最近几轮和配额，MQ 异步做计量、标题生成、离线审核。</p>
<p><b>④ 数据模型</b>：</p>
<pre>conversation(id, user_id, title, model, summary, created_at, updated_at)
  INDEX (user_id, updated_at)         -- 左侧会话列表
message(id, conv_id, parent_id, role, content, tokens, model, status, created_at)
  -- status: streaming / done / stopped / failed
  -- parent_id：重新生成时同一个问题下有多个回答，形成分支</pre>
<p>消息量大以后按 conv_id 或 user_id 分库分表，历史会话冷数据归档。</p>
<p><b>⑤ 关键流程</b>（一次提问）：</p>
<ol>
<li>配额预扣（按输入 + max_tokens）→ 输入内容安全检测。</li>
<li><b>构建上下文</b>：system 提示词 + 会话摘要 + 最近几轮，按 Token 预算从新往旧<b>按整轮</b>装入，装不下的旧轮次用摘要代替。示例代码中 7 条消息约 148 Token；<b>预算 100 Token 指整个上下文</b>（system + 摘要 + 历史一起算，不只是历史），所以只保留最近一轮加摘要，发送约 94 Token。</li>
<li><b>路由</b>：简单寒暄走便宜模型，设计 / 代码类走强模型，超长上下文走长窗口模型，免费用户的难题降一档。</li>
<li><b>流式转发</b>：边收上游边推给前端，同时在内存里拼接完整回答；输出分段做安全检测，命中就中止。</li>
<li><b>结束落库</b>：正常结束、用户停止、上游报错都要把已生成的部分落库并标记状态，再按实际 Token 结算配额。</li>
</ol>
<p><b>停止生成</b>：前端 AbortController 断开 → 服务端感知连接关闭 → <b>取消上游请求</b>（不取消的话模型还在生成，Token 照样计费）→ 保存已生成部分，状态 stopped。</p>
<p><b>⑥ 扩展与瓶颈</b>：</p>
<ul>
<li><b>Nginx / 网关</b>：关闭代理缓冲（<code>proxy_buffering off</code>），读超时调到 60 秒以上，否则流会被攒住或被掐断。</li>
<li><b>断线续传</b>：手机切网后重连，用消息 id + 已收到的字符位置，从 Redis 里暂存的流缓冲接着推。</li>
<li><b>限流按 Token</b>：只按次数限流不够，一个超长问题顶一百个短问题。实际三个维度一起限：每分钟 Token 用量、请求次数、<b>同时在流的回答数（并发数）</b>，比如每个用户最多同时生成 2 个回答，防止一个人占满连接。</li>
<li><b>省钱</b>：常见问题做语义缓存；摘要和标题生成用便宜模型；system 提示词固定放前面，利用厂商的前缀缓存。</li>
</ul>
<p><b>和前端的对比</b>：你在 M1、M2 做过前端读流和停止生成，今天补的是服务端视角：连接数怎么估、上下文谁来截、停止时怎么把上游也停掉。</p>
<p><b>⑦ 面试追问</b>：上下文太长怎么办？（滑动窗口 + 摘要；关键信息抽取成结构化记忆；文档类内容走 RAG 只放相关片段。）怎么做到多机部署时用户刷新后还能看到正在生成的回答？（生成过程写 Redis 流缓冲，任何一台机器都能接着推。）</p>
<p><b>面试这样答：</b>"AI 对话平台的特点是请求慢、按 Token 计费。按日活 100 万估，峰值 500 QPS，但每个回答 20 秒，同时在流约 1 万个连接，所以对话服务用 WebFlux 或虚拟线程做非阻塞流式转发，网关关闭缓冲。一次提问先预扣配额、做输入审核，然后按 Token 预算构建上下文：system 加摘要加最近几轮，按整轮从新往旧装，装不下的用摘要代替；再按问题难度和用户套餐路由模型。流式过程中分段审核，结束、停止、报错都要落库已生成内容并按实际 Token 结算。停止生成时必须取消上游请求，否则还在计费。"</p>`,
    code: { file: "ChatContext.java", verified: true, src: "import java.util.*;\n\n// AI 对话平台两个核心算法：① 按 Token 预算截断上下文（保留 system + 摘要 + 最近几轮）② 按问题难度和用户套餐路由模型\npublic class ChatContext {\n    record Msg(String role, String content) {}\n\n    // 粗估 Token：中文约 1 字 1 Token，英文约 4 字符 1 Token；生产用厂商的 tokenizer\n    static int tokens(String s) {\n        int cn = 0, other = 0;\n        for (char c : s.toCharArray()) if (c >= 0x4e00 && c <= 0x9fff) cn++; else other++;\n        return cn + (other + 3) / 4 + 4;                          // +4 是每条消息的角色等固定开销\n    }\n\n    // budget 是整个上下文的预算：先扣掉 system 和摘要，剩下的从最新往前按\"轮\"（user + assistant 两条）装，装不下就停；丢掉的旧轮次用摘要代替\n    static List<Msg> fit(Msg system, List<Msg> history, int budget) {\n        Msg summary = new Msg(\"system\", \"前情摘要：用户在准备系统设计面试，已讨论短链和 Feed\");\n        int used = tokens(system.content()) + tokens(summary.content());\n        Deque<Msg> kept = new ArrayDeque<>();\n        int i = history.size() - 2;\n        for (; i >= 0; i -= 2) {                                   // 一次退一整轮，避免只剩回答没有问题\n            int t = tokens(history.get(i).content()) + tokens(history.get(i + 1).content());\n            if (used + t > budget) break;\n            used += t; kept.addFirst(history.get(i + 1)); kept.addFirst(history.get(i));\n        }\n        List<Msg> out = new ArrayList<>(List.of(system));\n        if (i >= 0) out.add(summary);                              // 有轮次被丢掉才加摘要\n        out.addAll(kept);\n        return out;\n    }\n\n    // 路由：免费用户 + 简单问题走便宜模型；长上下文或代码 / 推理类走强模型\n    static String route(String plan, String question, int ctxTokens) {\n        boolean hard = question.contains(\"设计\") || question.contains(\"代码\") || question.length() > 60;\n        if (ctxTokens > 6000) return \"long-ctx-model（长上下文）\";\n        if (hard && plan.equals(\"pro\")) return \"strong-model（强模型，示意价 ¥0.02 / 千 Token）\";\n        if (hard) return \"mid-model（免费用户的难题，降一档）\";\n        return \"cheap-model（便宜模型，示意价 ¥0.001 / 千 Token）\";\n    }\n\n    public static void main(String[] args) {\n        Msg sys = new Msg(\"system\", \"你是系统设计面试教练，回答先给结论再给细节。\");\n        List<Msg> history = new ArrayList<>();\n        String[][] turns = {\n            {\"user\", \"短链系统怎么估算 QPS？\"}, {\"assistant\", \"先从日活和人均写入算出每天写入量，再除以十万秒，峰值乘三。\"},\n            {\"user\", \"Feed 流推模式和拉模式怎么选？\"}, {\"assistant\", \"普通用户推，大 V 拉，读的时候合并。\"},\n            {\"user\", \"IM 消息怎么保证不丢不重？\"}, {\"assistant\", \"客户端 msgId 去重，服务端会话内 seq 递增，缺口按 seq 补拉。\"},\n        };\n        for (String[] t : turns) history.add(new Msg(t[0], t[1]));\n        int all = tokens(sys.content()) + history.stream().mapToInt(m -> tokens(m.content())).sum();\n        System.out.println(\"完整历史 \" + (history.size() + 1) + \" 条，约 \" + all + \" Token\");\n\n        List<Msg> ctx = fit(sys, history, 100);                   // 整个上下文（system + 摘要 + 历史）共 100 Token 预算\n        int used = ctx.stream().mapToInt(m -> tokens(m.content())).sum();\n        System.out.println(\"预算 100 Token → 发送 \" + ctx.size() + \" 条，约 \" + used + \" Token：\");\n        ctx.forEach(m -> System.out.println(\"  [\" + m.role() + \"] \" + m.content()));\n\n        System.out.println(\"路由① free  \\\"你好\\\" → \" + route(\"free\", \"你好\", 300));\n        System.out.println(\"路由② pro   \\\"设计一个秒杀系统\\\" → \" + route(\"pro\", \"设计一个秒杀系统\", 800));\n        System.out.println(\"路由③ free  \\\"写段代码\\\" → \" + route(\"free\", \"写段代码实现 LRU\", 800));\n        System.out.println(\"路由④ pro   上传长文档 → \" + route(\"pro\", \"总结这份文档\", 9000));\n    }\n}", run: "java ChatContext.java", output: "完整历史 7 条，约 148 Token\n预算 100 Token → 发送 4 条，约 94 Token：\n  [system] 你是系统设计面试教练，回答先给结论再给细节。\n  [system] 前情摘要：用户在准备系统设计面试，已讨论短链和 Feed\n  [user] IM 消息怎么保证不丢不重？\n  [assistant] 客户端 msgId 去重，服务端会话内 seq 递增，缺口按 seq 补拉。\n路由① free  \"你好\" → cheap-model（便宜模型，示意价 ¥0.001 / 千 Token）\n路由② pro   \"设计一个秒杀系统\" → strong-model（强模型，示意价 ¥0.02 / 千 Token）\n路由③ free  \"写段代码\" → mid-model（免费用户的难题，降一档）\n路由④ pro   上传长文档 → long-ctx-model（长上下文）" },
    quiz: [
      { code: "峰值 500 QPS，每个回答平均 20 秒，同时在流的连接数约为？", opts: ["500","1 万","25","100 万"], ans: 1, explain: "并发数 = 到达率 × 平均时长（利特尔法则），500 × 20 = 1 万。" },
      { code: "上下文截断时，为什么要按\"整轮\"（user + assistant）丢弃，而不是逐条丢？", opts: ["没有区别","整轮丢更快","逐条丢可能只剩回答没有问题，模型看不懂上下文","模型只接受偶数条消息"], ans: 2, explain: "示例代码最初版本就出现了\"只剩回答\"的问题，改成按轮装入后才正确。" },
      { code: "用户点了停止生成，服务端只关闭了和前端的连接，没有取消上游请求，会怎样？", opts: ["前端会报错","数据库会锁住","没有影响","模型继续生成直到结束，Token 照样计费，浪费钱和连接"], ans: 3, explain: "停止要贯穿整条链路：前端 → 对话服务 → 模型网关 → 厂商。" },
      { code: "AI 对话接口的限流，最合理的维度是？", opts: ["按用户的 Token 用量（加上次数和并发数）","按 IP 每天 10 次","不限流","只按请求次数"], ans: 0, explain: "成本和资源占用由 Token 决定，一个长请求可能顶一百个短请求。" },
    ],
    recall: [
      ["AI 对话平台和普通 Web 系统设计上的最大区别？","请求慢且长（并发连接 = QPS × 时长）、按 Token 计费；所以要非阻塞流式、按 Token 截断上下文、模型路由、预扣结算配额。"],
      ["上下文超出预算怎么截断？","system + 摘要 + 最近几轮，按 Token 预算从新往旧按整轮装入，被丢弃的旧轮次用摘要代替。"],
      ["停止生成要做哪些事？","前端 abort → 服务端感知断开 → 取消上游模型请求 → 保存已生成部分标记 stopped → 按实际 Token 结算。"],
    ],
    task: "扩展 <code>ChatContext.java</code>：① 给 <code>fit</code> 增加\"置顶消息\"：用户标记为重要的某一轮（例如第 1 轮）无论多旧都必须保留，其他轮次再按预算装入 ② 给 <code>route</code> 加一条规则：用户本月剩余配额低于 1000 Token 时一律走便宜模型。打印 3 种情况的结果。",
    ai: "我要练习\"设计一个类 ChatGPT 的对话平台\"。请你扮演字节 AI 应用岗的面试官，先让我做需求澄清和容量估算，然后依次追问：同时在流的连接数怎么扛、上下文怎么截断、模型怎么路由、停止生成的链路、配额怎么防超扣、多机部署下的断线续传。每次一个问题，我答完你先指出漏洞再追问，不要给答案。",
  },

  257: {
    goal: "能设计一个多租户 RAG 知识库平台，讲清入库与问答两条链路、检索时的权限过滤、文档更新和向量存储估算",
    why: "RAG 平台是 AI 应用岗最贴近业务的设计题，而\"员工会不会通过问答看到无权限的文档\"是面试官最爱挖的坑",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Embedding</td><td>把一段文字变成一串数字（向量），意思相近的文字向量也相近</td></tr><tr><td>余弦相似度</td><td>看两个向量的夹角，越接近 1 越相似，和向量长度无关</td></tr><tr><td>HNSW</td><td>多层"邻居图"索引，从粗到细跳着找最近的向量，近似但很快</td></tr><tr><td>int8 量化</td><td>把每维 4 字节浮点压成 1 字节整数，内存约省 3/4，精度略降</td></tr><tr><td>RRF 融合</td><td>按名次合并多路结果：每路得分 1/(k + 名次) 相加，再排序</td></tr><tr><td>Rerank</td><td>用更精细的模型给候选的几十条重新打分排序</td></tr><tr><td>Recall@5</td><td>正确答案出现在前 5 条检索结果里的比例</td></tr></table>
<p><b>结论</b>：RAG 平台是<b>两条链路</b>：异步的<b>入库链路</b>（解析 → 切片 → 向量化 → 写索引）和实时的<b>问答链路</b>（改写 → 混合检索 → 重排 → 生成 → 引用校验）。权限必须<b>在检索条件里过滤</b>（前过滤），不能指望模型"不说出去"。</p>
<p><b>① 需求澄清</b>：功能：租户创建知识库、上传文档（PDF / Word / 网页）、问答并给出引用来源；按部门和密级控制谁能看到哪些文档；文档更新和删除后问答结果同步变化。非功能：入库可以异步（几分钟内完成）；问答首字 P95 在 3 秒内；可以用 Recall@5 等指标衡量效果。</p>
<p><b>② 容量估算</b>：1000 个租户 × 每个 1 万篇文档 × 每篇 20 个切片 = <b>2 亿个切片</b>。向量 1024 维 × 4 字节 = 4 KB，2 亿个就是 <b>800 GB</b>，再加 HNSW 图索引的额外开销，单机内存放不下，要分片，或做 int8 量化把向量压到约 1/4。问答峰值 200 QPS；入库每天 10 万篇文档 = 200 万个切片要算 Embedding，要走批量接口并控制并发，避免触发厂商限流。</p>
<p><b>③ 核心架构</b>：</p>
<ul>
<li><b>入库链路</b>：上传（第 254 天的直传方案）→ MQ → 解析服务（PDF 提文本、表格、标题层级）→ 切片（按标题和段落，300～800 字，带重叠）→ 批量 Embedding → 同时写<b>向量库</b>和 <b>ES</b>（关键词检索），元数据写 MySQL。每一步状态可查，失败可重试。</li>
<li><b>问答链路</b>：查询改写（补全指代、拆分多问题）→ <b>带权限过滤</b>的混合检索（向量 + BM25）→ RRF 融合 → Rerank 取前 5 → 组装 Prompt（要求只依据资料、标注引用）→ 大模型流式生成 → 引用校验。</li>
</ul>
<p><b>④ 数据模型</b>：</p>
<pre>kb_document(id, tenant_id, kb_id, title, version, status, dept_ids, level, sha256)
kb_chunk(id, doc_id, tenant_id, version, seq, text, page, heading, dept_ids, level)
向量库 metadata：tenant_id, kb_id, doc_id, version, dept_ids, level</pre>
<p>权限字段要<b>冗余到每个切片</b>和向量的 metadata 里，检索时才能直接过滤，不用回表。</p>
<p><b>⑤ 关键流程：权限过滤</b>（示例代码重点）：</p>
<table>
<tr><th>方式</th><th>做法</th><th>结果</th></tr>
<tr><td>后过滤</td><td>先取相似度前 K 条，再删掉没权限的</td><td>示例中研发小王问薪资，前 3 条全是 HR 文档和别的租户的数据，删完结果为空；而且一旦漏删就是泄露</td></tr>
<tr><td><b>前过滤</b></td><td>tenant_id、部门、密级作为检索条件，只在有权限的切片里排相似度</td><td>小王拿到的是报销、请假这些他能看的文档，TopK 不会被占满</td></tr>
</table>
<p>再加一道兜底：<b>回答里的引用只允许出现本次检索返回的切片 id</b>，模型编出来的引用直接丢弃。</p>
<p><b>文档更新</b>：新版本走完整个入库链路，切片带新 version；就绪后把文档的"当前版本"切到新版本，检索时按当前版本过滤；再异步删除旧版本的向量和索引。这样更新过程中问答不会出现空窗或新旧混杂。删除文档时向量库、ES、MySQL 三处都要删，用 MQ 保证最终都执行到。</p>
<p><b>⑥ 扩展与瓶颈</b>：</p>
<ul>
<li><b>租户隔离方式</b>：小租户共享一个集合，用 tenant_id 过滤；大租户单独一个集合甚至单独集群，避免互相影响。</li>
<li><b>Embedding 模型升级</b>：新旧向量不能混用，要全量重算：新建索引、双写、回填历史数据、用评估集对比效果，再切换读流量。</li>
<li><b>效果</b>：维护评估集（问题 + 标准答案所在切片），每次改切片策略或模型都跑一遍 Recall@5 和忠实度，防止效果悄悄变差。</li>
<li><b>成本</b>：重复文档按 sha256 去重；Rerank 只对前几十条做。</li>
</ul>
<p><b>⑦ 面试追问</b>：权限变更了怎么办？（用户换部门是改用户侧的属性，检索时实时读取，立即生效；文档权限变更要批量更新切片 metadata，过程中以 MySQL 为准再过滤一次。）为什么不把权限写进 Prompt 让模型判断？（模型会被提示注入绕过，也会出错，权限必须由代码保证。）</p>
<p><b>面试这样答：</b>"RAG 平台我拆成两条链路。入库是异步的：上传后经 MQ 解析、按标题和段落切片、批量 Embedding，同时写向量库和 ES，权限字段冗余到每个切片的 metadata。问答是实时的：查询改写，然后带 tenant_id、部门、密级条件做向量加 BM25 的混合检索，RRF 融合后 Rerank 取前 5，生成时要求只依据资料并标注引用，最后校验引用必须来自本次检索结果。权限一定用前过滤，后过滤会让 TopK 被无权限的结果占满，还有泄露风险。2 亿切片的向量约 800 GB，需要分片或量化；文档更新用版本号切换，避免新旧混杂。"</p>`,
    code: { file: "RagAcl.java", verified: true, src: "import java.util.*;\n\n// RAG 知识库的权限过滤检索：先按租户 + 部门 + 密级过滤，再在有权限的切片里算相似度取 TopK\npublic class RagAcl {\n    record Chunk(String id, String tenant, Set<String> depts, int level, String text, double[] vec) {}\n    record User(String name, String tenant, Set<String> depts, int level) {}\n\n    static double cosine(double[] a, double[] b) {\n        double dot = 0, na = 0, nb = 0;\n        for (int i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }\n        return dot / (Math.sqrt(na) * Math.sqrt(nb));\n    }\n\n    // 权限判断放在检索条件里（向量库的 metadata filter），而不是交给模型\"别说出去\"\n    static boolean canRead(User u, Chunk c) {\n        boolean deptOk = c.depts().contains(\"ALL\") || c.depts().stream().anyMatch(u.depts()::contains);\n        return c.tenant().equals(u.tenant()) && deptOk && u.level() >= c.level();\n    }\n\n    static List<String> search(List<Chunk> kb, User u, double[] q, int k, boolean preFilter) {\n        List<Chunk> cand = new ArrayList<>(kb);\n        if (preFilter) cand.removeIf(c -> !canRead(u, c));          // 前过滤：先筛权限再排相似度\n        cand.sort((a, b) -> Double.compare(cosine(q, b.vec()), cosine(q, a.vec())));\n        List<Chunk> top = cand.subList(0, Math.min(k, cand.size()));\n        if (!preFilter) top = top.stream().filter(c -> canRead(u, c)).toList(); // 后过滤：TopK 之后再删\n        return top.stream().map(c -> String.format(\"%s(%.3f)\", c.id(), cosine(q, c.vec()))).toList();\n    }\n\n    public static void main(String[] args) {\n        List<Chunk> kb = List.of(\n            new Chunk(\"薪酬制度\", \"acme\", Set.of(\"HR\"), 3, \"各职级薪资带宽\", new double[]{0.9, 0.1, 0.0}),\n            new Chunk(\"年终奖方案\", \"acme\", Set.of(\"HR\"), 3, \"年终奖系数\", new double[]{0.85, 0.2, 0.05}),\n            new Chunk(\"报销流程\", \"acme\", Set.of(\"ALL\"), 1, \"差旅报销标准\", new double[]{0.6, 0.5, 0.1}),\n            new Chunk(\"请假制度\", \"acme\", Set.of(\"ALL\"), 1, \"年假与调休\", new double[]{0.5, 0.6, 0.2}),\n            new Chunk(\"别家薪酬\", \"other\", Set.of(\"ALL\"), 1, \"其他租户的数据\", new double[]{0.95, 0.05, 0.0}),\n            new Chunk(\"研发规范\", \"acme\", Set.of(\"R&D\"), 2, \"代码评审规范\", new double[]{0.1, 0.2, 0.9}));\n\n        double[] q = {0.9, 0.15, 0.0};                                 // \"公司的薪资和奖金怎么定？\"的向量\n        User hr = new User(\"HR 经理\", \"acme\", Set.of(\"HR\"), 3);\n        User dev = new User(\"研发小王\", \"acme\", Set.of(\"R&D\"), 2);\n\n        System.out.println(\"HR 经理  前过滤：\" + search(kb, hr, q, 3, true));\n        System.out.println(\"研发小王 前过滤：\" + search(kb, dev, q, 3, true));\n        System.out.println(\"研发小王 后过滤：\" + search(kb, dev, q, 3, false) + \" ← TopK 被无权限的切片占满\");\n        // 引用溯源：回答里只允许出现本次检索到的切片 ID，模型编出来的引用直接丢弃\n        Set<String> allowed = Set.of(\"报销流程\", \"请假制度\");\n        List<String> cited = List.of(\"报销流程\", \"薪酬制度\");\n        System.out.println(\"模型引用 \" + cited + \" → 合法引用 \" + cited.stream().filter(allowed::contains).toList());\n    }\n}", run: "java RagAcl.java", output: "HR 经理  前过滤：[薪酬制度(0.999), 年终奖方案(0.996), 报销流程(0.856)]\n研发小王 前过滤：[报销流程(0.856), 请假制度(0.734), 研发规范(0.142)]\n研发小王 后过滤：[] ← TopK 被无权限的切片占满\n模型引用 [报销流程, 薪酬制度] → 合法引用 [报销流程]" },
    quiz: [
      { code: "2 亿个 1024 维 float32 向量，原始数据大约多大？", opts: ["约 80 GB","约 800 GB","约 8 TB","约 8 GB"], ans: 1, explain: "1024 × 4 字节 = 4 KB，× 2 亿 = 800 GB，还没算索引开销。" },
      { code: "示例代码中，研发小王用\"后过滤\"检索薪资问题，结果为什么是空的？", opts: ["向量算错了","相似度前 3 条都是他无权访问的切片，过滤后一条不剩","他没有登录","知识库为空"], ans: 1, explain: "后过滤让 TopK 被无权限的结果占满，前过滤才能拿到他能看的内容。" },
      { code: "文档更新时，为什么不直接覆盖旧切片的向量？", opts: ["旧版本还要给模型看","向量库不支持更新","新版本入库要几分钟，直接覆盖会出现空窗或新旧切片混杂，应按版本号就绪后切换","覆盖会让 Embedding 变贵"], ans: 2, explain: "版本号切换让问答始终看到一个完整版本。" },
      { code: "\"把用户权限写进 system prompt，让模型不要泄露无权限的内容\"，这个方案的问题是？", opts: ["模型看不懂权限","没有问题","Prompt 太长","模型可能被提示注入绕过或出错，权限必须在检索层由代码保证"], ans: 3, explain: "安全边界不能交给模型，资料一旦进了上下文就可能被说出来。" },
    ],
    recall: [
      ["RAG 平台的两条链路？","入库（异步）：解析 → 切片 → Embedding → 写向量库和 ES；问答（实时）：改写 → 带权限过滤的混合检索 → RRF → Rerank → 生成 → 引用校验。"],
      ["RAG 的权限怎么做？","权限字段冗余到切片 metadata，检索时前过滤（租户、部门、密级）；引用只允许出现本次检索的切片；不交给模型判断。"],
      ["文档更新怎么同步到向量库？","新版本完整入库后切换当前版本号，检索按当前版本过滤，再异步删除旧版本向量和索引。"],
    ],
    task: "扩展 <code>RagAcl.java</code>：① 给 Chunk 加 <code>version</code>，文档\"报销流程\"出 v2（向量稍有变化），实现\"当前版本表\"，切换前后各检索一次，证明不会新旧同时出现 ② 实现简单的混合检索：再给每个切片一个关键词分数，用 RRF（k = 60）融合向量排名和关键词排名，打印融合后的前 3 名。",
    ai: "我在准备\"设计一个企业级 RAG 知识库平台\"的面试题。请你扮演面试官，先让我讲两条链路，然后依次追问：向量存储怎么估算和扩展、权限过滤放在哪、文档更新和删除怎么同步、Embedding 模型升级怎么迁移、怎么评估效果。每次一个问题，答完先点评再追问，不要给答案。",
  },

  258: {
    goal: "项目日 M37：做一个模型网关，统一接入至少 2 个模型，路由策略可配置，失败自动切换，并记录每个模型的成功率和延迟",
    why: "模型网关是 AI 平台的核心基础设施；\"一家模型挂了你的服务怎么办\"\"怎么省钱\"都靠它回答",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Flux</td><td>Reactor 里"0 到多个元素的异步流"，像 RxJS 的 Observable</td></tr><tr><td>Resilience4j</td><td>Java 容错库，提供熔断、重试、限流、超时等组件</td></tr><tr><td>Micrometer</td><td>Java 指标打点门面，可对接 Prometheus，像前端埋点 SDK</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，完成 M37：<b>统一接入多个模型，按成本、延迟、可用性路由，失败自动切换</b>。验收标准：至少接入 2 个模型、路由策略可配置、记录每个模型的成功率和延迟。</p>
<p><b>第 1 步：统一接口（30 分钟）</b>。定义内部的 <code>ChatRequest</code> / <code>ChatChunk</code>，每家厂商实现一个 <code>ModelProvider</code>：</p>
<pre>public interface ModelProvider {
  String name();
  Flux&lt;ChatChunk&gt; stream(ChatRequest req);   // 流式
  boolean supports(Capability c);             // 长上下文、函数调用、视觉
}</pre>
<p>大多数厂商兼容 OpenAI 格式，一个实现类改 baseUrl 和 model 就能接多家。坑：不同厂商的错误码、Token 统计字段、流结束标记略有差别，在适配层统一。</p>
<p><b>第 2 步：路由策略配置化（30 分钟）</b>。写在配置里而不是代码里，改配置不发版：</p>
<pre>gateway:
  models:
    - { name: cheap,  price-per-1k: 0.001, max-ctx: 32000, tags: [chat] }
    - { name: strong, price-per-1k: 0.02,  max-ctx: 128000, tags: [code, reasoning] }
  routes:
    - { when: "tag == 'code'", order: [strong, cheap] }
    - { when: "default",       order: [cheap, strong] }</pre>
<p>策略至少支持：按成本（便宜优先）、按延迟（P95 低的优先）、按权重（灰度新模型 10% 流量）。</p>
<p><b>第 3 步：失败切换（30 分钟）</b>。区分错误：<b>429、5xx、连接超时、首字超时</b>可以切到下一个模型；<b>400 参数错误、内容违规</b>换模型也没用，直接返回。最重要的坑：<b>流式已经开始输出后不能切换</b>，否则用户会看到两段拼在一起的回答，只能在首个 Token 到达前切换。流开始后出错的收尾：结束本次输出，把已生成部分落库并标记 failed（第 256 天的消息 status），按实际 Token 结算，提示用户"生成中断，可重试"。</p>
<p><b>第 4 步：熔断（25 分钟）</b>。某个模型连续失败 N 次就熔断一段时间，期间直接跳过，到时间后半开放少量请求试探。生产用 Resilience4j 的 CircuitBreaker；示例代码手写了最小版本：cheap 连续失败 3 次后被熔断 4 个周期，期间流量都走 backup；到期后的第一个请求（请求 9）就是<b>半开试探</b>：因为 <code>consecutiveFail</code> 没清零，试探再失败会立刻重新熔断，成功才清零、回到正常。示例是单线程、一次只来一个请求，所以没写"只放少量请求"的限制；生产的 Resilience4j 在半开状态只放行配置的 N 个请求（permittedNumberOfCallsInHalfOpenState），其余并发请求仍被拒绝。</p>
<p><b>第 5 步：超时分三层（15 分钟）</b>。连接超时（约 3 秒）、首字超时（约 10 秒，没有首字就切换）、总超时（约 120 秒）。只设一个总超时，用户会对着空白等两分钟。</p>
<p><b>第 6 步：指标（30 分钟）</b>。用 Micrometer 按模型打点：调用次数、成功率、TTFT、总耗时 P95、输入输出 Token、费用，接到第 33 周搭的监控面板上。成功率低于阈值时告警。</p>
<p><b>第 7 步：测试（20 分钟）</b>。写一个可注入故障的 MockProvider（指定第几次调用失败、延迟多少），覆盖：主模型失败切备用、全部失败返回兜底文案、熔断后恢复、400 不重试、流开始后出错不切换。</p>`,
    code: { file: "ModelGateway.java", verified: true, src: "import java.util.*;\nimport java.util.function.IntPredicate;\n\n// M37 模型网关：按成本路由 → 失败自动切换下一个 → 连续失败熔断 → 统计每个模型的成功率和延迟\npublic class ModelGateway {\n    static class Provider {\n        final String name; final double pricePer1k; final int latencyMs; final IntPredicate failAt; // 模拟第几次调用失败\n        int calls, ok, totalLatency, consecutiveFail; long openUntil = -1;\n        Provider(String n, double p, int l, IntPredicate f) { name = n; pricePer1k = p; latencyMs = l; failAt = f; }\n        boolean available(long now) { return now >= openUntil; }      // 熔断期内直接跳过\n        String stats() {\n            return String.format(\"%-8s 调用 %d 次，成功率 %3.0f%%，平均延迟 %s\", name, calls,\n                calls == 0 ? 0 : 100.0 * ok / calls, ok == 0 ? \"-\" : (totalLatency / ok) + \"ms\");\n        }\n    }\n\n    static final int BREAK_AFTER = 3;      // 连续失败 3 次就熔断\n    static final int OPEN_TICKS = 4;       // 熔断 4 个请求周期后半开重试\n\n    // 路由策略：按单价从低到高排序，依次尝试（可配置成按延迟或按任务难度）\n    static String call(List<Provider> ps, long now) {\n        List<Provider> order = new ArrayList<>(ps);\n        order.sort(Comparator.comparingDouble(p -> p.pricePer1k));\n        StringBuilder path = new StringBuilder();\n        for (Provider p : order) {\n            if (!p.available(now)) { path.append(p.name).append(\"(熔断) \"); continue; }\n            p.calls++;\n            if (p.failAt.test(p.calls)) {\n                path.append(p.name).append(\"✗ \");\n                if (++p.consecutiveFail >= BREAK_AFTER) p.openUntil = now + OPEN_TICKS;\n                continue;                    // 失败：切到下一个模型\n            }\n            p.ok++; p.totalLatency += p.latencyMs; p.consecutiveFail = 0;\n            return path.append(p.name).append(\"✓\").toString();\n        }\n        return path.append(\"→ 全部失败，返回兜底文案\").toString();\n    }\n\n    public static void main(String[] args) {\n        Provider cheap = new Provider(\"cheap\", 0.001, 900, n -> n >= 3 && n <= 5); // 第 3～5 次调用故障\n        Provider strong = new Provider(\"strong\", 0.02, 1500, n -> false);\n        Provider backup = new Provider(\"backup\", 0.01, 2000, n -> n == 1);\n        List<Provider> ps = List.of(strong, backup, cheap);\n        for (long t = 1; t <= 10; t++) System.out.println(\"请求 \" + t + \"：\" + call(ps, t));\n        System.out.println(\"---- 监控面板 ----\");\n        for (Provider p : ps) System.out.println(p.stats());\n        double cost = (cheap.ok * cheap.pricePer1k + backup.ok * backup.pricePer1k + strong.ok * strong.pricePer1k) * 2;\n        System.out.println(String.format(\"按每次 2 千 Token 算，本轮成本 ¥%.3f\", cost));\n    }\n}", run: "java ModelGateway.java", output: "请求 1：cheap✓\n请求 2：cheap✓\n请求 3：cheap✗ backup✗ strong✓\n请求 4：cheap✗ backup✓\n请求 5：cheap✗ backup✓\n请求 6：cheap(熔断) backup✓\n请求 7：cheap(熔断) backup✓\n请求 8：cheap(熔断) backup✓\n请求 9：cheap✓\n请求 10：cheap✓\n---- 监控面板 ----\nstrong   调用 1 次，成功率 100%，平均延迟 1500ms\nbackup   调用 6 次，成功率  83%，平均延迟 2000ms\ncheap    调用 7 次，成功率  57%，平均延迟 900ms\n按每次 2 千 Token 算，本轮成本 ¥0.148" },
    quiz: [
      { code: "主模型返回 400（请求参数不合法），网关应该？", opts: ["无限重试","熔断主模型","切到下一个模型重试","直接返回错误，换模型也解决不了"], ans: 3, explain: "只有 429、5xx、超时这类\"换一家可能就好\"的错误才切换。" },
      { code: "流式回答已经输出了 200 个字，上游连接断了，网关最合理的处理？", opts: ["结束这次输出，保存已生成部分，提示用户重试","把 200 个字删掉重新生成","忽略错误","悄悄切到另一个模型从头生成，接在后面"], ans: 0, explain: "首个 Token 之后切换会让两个模型的回答拼在一起，用户看到的是错乱的内容。" },
      { code: "示例代码中，cheap 在第 3～5 次调用失败，请求 6～8 为什么直接跳过 cheap？", opts: ["cheap 太贵","连续失败 3 次触发熔断，熔断期内直接跳过","路由配置改了","cheap 没有接入"], ans: 1, explain: "熔断避免每次请求都先在故障模型上浪费时间，到期后再试探恢复。" },
    ],
    recall: [
      ["模型网关做哪些事？","统一接口屏蔽厂商差异、配置化路由（成本 / 延迟 / 权重）、可重试错误自动切换、熔断、三层超时、按模型统计成功率和延迟。"],
      ["模型失败切换有什么限制？","只对 429 / 5xx / 超时切换，400 和内容违规不切；流式输出开始后不能切，只能在首个 Token 前切换。"],
    ],
    task: "① 在 Java 版项目里实现模型网关：至少接入 2 个模型（可以是同一家的两个型号），路由策略写在 yml 里 ② 实现失败切换和熔断（Resilience4j），区分可重试和不可重试错误 ③ 按模型记录调用次数、成功率、TTFT、P95，在监控面板上能看到 ④ 用 MockProvider 写 5 个测试覆盖第 7 步的场景。⑤ 到\"项目\"页填写仓库链接，勾选 M37 的验收标准。",
    ai: "这是我模型网关的核心代码（粘贴路由、切换和熔断逻辑）。请按大厂 Code Review 标准检查：哪些错误不该重试却重试了、流式开始后会不会误切换、熔断参数是否合理、超时有没有分层、指标是否足够排查问题。只指出问题和原因，不要直接给改好的代码。",
  },

  259: {
    goal: "闭卷复盘第 37 周：能独立讲完搜索、文件存储、开放平台、AI 对话平台、RAG 平台五道题，并把 M37 模型网关讲成项目亮点",
    why: "系统设计两周学完，下一步面试会混着考；复盘日用模拟面试检验能不能把 AI 平台题讲到\"有数字、有取舍\"",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>不要先翻笔记</b>：</p>
<ol>
<li><b>15 分钟</b>：白纸闭卷，画出"AI 对话平台 + RAG 知识库 + 模型网关"的整体架构图，标出每条线走的协议和关键数字（并发连接数、向量存储大小）。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 253～258 天，找出图上漏掉的组件和讲不清的流程。</li>
<li><b>40 分钟</b>：到"面试"页选 <b>系统设计</b> 类型做一轮模拟面试，建议让面试官出"AI 对话平台"或"RAG 知识库平台"；时间够再选 <b>AI 应用</b> 类型做一轮，让面试官从工程角度追问。</li>
<li><b>10 分钟</b>：把答不顺的追问记进错题本，规划下周。</li>
</ol>
<p><b>本周知识地图</b>：</p>
<table>
<tr><th>题目</th><th>核心矛盾</th><th>关键解法</th><th>来自</th></tr>
<tr><td>搜索</td><td>全文检索快 + 和 MySQL 一致</td><td>倒排索引、binlog 同步、filter、search_after、别名重建</td><td>第 253 天</td></tr>
<tr><td>文件存储</td><td>大文件 + 带宽</td><td>直传 OSS、分片续传、哈希秒传 + 引用计数、CDN 长缓存</td><td>第 254 天</td></tr>
<tr><td>开放平台</td><td>身份 + 防重放 + 限流</td><td>HMAC 签名、时间戳 + nonce、令牌桶、Webhook 重试幂等</td><td>第 255 天</td></tr>
<tr><td>AI 对话平台</td><td>慢请求 + 按 Token 花钱</td><td>非阻塞流式、按整轮截断 + 摘要、路由、预扣结算、停止取消上游</td><td>第 256 天</td></tr>
<tr><td>RAG 平台</td><td>效果 + 权限</td><td>两条链路、前过滤、引用校验、版本切换</td><td>第 257 天</td></tr>
<tr><td>M37 模型网关</td><td>多模型可用性和成本</td><td>配置化路由、可重试错误切换、熔断、三层超时、指标</td><td>第 258 天</td></tr>
</table>
<p><b>两周串讲</b>：把第 36、37 周的 11 个主题按"读多写少 / 写放大 / 长连接 / 安全 / 成本"五类归一下，每类说一句通用解法。面试遇到没见过的题，就从这五类里找相似的套路。</p>`,
    quiz: [
      { code: "ES 查询中，租户和时间范围条件应该放在？", opts: ["must_not","must","filter","should"], ans: 2, explain: "filter 不参与打分，可以缓存，更快。" },
      { code: "大文件断点续传，服务端需要记录什么？", opts: ["文件的下载次数","上传者的 IP","用户的浏览器版本","每个 uploadId 已经完成的分片序号"], ans: 3, explain: "重新 prepare 时根据已完成的分片返回缺失列表。" },
      { code: "开放平台签名中，nonce 用 Redis 存多久合适？", opts: ["和时间戳有效窗口一样，比如 5 分钟","1 秒","不需要存","永久"], ans: 0, explain: "超出窗口的请求已被时间戳拒绝，nonce 不需要存更久。" },
      { code: "AI 对话平台峰值 300 QPS，每次回答平均 30 秒，同时在流连接约为？", opts: ["300","9000","30","10 万"], ans: 1, explain: "300 × 30 = 9000，所以要用非阻塞或虚拟线程。" },
      { code: "RAG 检索时权限过滤的正确做法？", opts: ["前端隐藏","取 TopK 后再删掉无权限的","在检索条件里按租户 / 部门 / 密级前过滤","让模型自己判断"], ans: 2, explain: "后过滤会让结果被占满，还有泄露风险。" },
      { code: "模型网关中，下面哪种错误适合自动切换到备用模型？", opts: ["429 限流或首字超时","用户配额不足","400 参数错误","内容安全拦截"], ans: 0, explain: "只有\"换一家可能就好\"的错误才切换。" },
    ],
    recall: [
      ["用 3 句话讲你的 AI 平台整体架构","（写出你自己的版本）例：网关鉴权限流 → 对话服务按 Token 截断上下文并预扣配额 → 模型网关按成本路由、失败切换；RAG 入库异步、检索前过滤权限。"],
      ["本周最容易答乱的 3 个点？","ES 近实时和同步链路、秒传的安全问题、流式开始后不能切换模型。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week37-review.md</code> 写周复盘：① 五道题各写 30 秒标准回答，并画一张 AI 平台整体架构图 ② 两周 11 个主题按五类套路归类 ③ 周测和模拟面试中答错 / 答不顺的点 ④ M37 完成情况（接了哪些模型、测试覆盖了哪些场景）⑤ 下周目标。push 到 GitHub。",
    ai: "你是一位字节跳动 AI 应用岗的系统设计面试官，面试一位 7 年前端转全栈、做过\"Next.js BFF + Spring Boot + pgvector\"知识库项目的工程师。请出一道题：\"设计一个面向企业的 AI 知识库问答平台，支持多租户和流式对话\"，进行 40 分钟模拟面试：先让我做需求澄清和容量估算，再追问权限过滤、上下文截断、模型网关的切换与熔断、成本控制，最后问一个\"如果日活涨 10 倍哪里先扛不住\"。每次只问一个问题，不要给答案。结束后按\"结构、估算、AI 工程深度、取舍表达\"四项打分，并列出 3 个最需要补的点。",
  },
});

Object.assign(window.VISUALS, {
  246: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">系统设计先<b>问清楚</b>、再<b>算清楚</b>，最后才<b>画架构</b>；数字决定用什么组件</div></div>
<div class="meta"><div class="emo">🏗</div><div class="txt">像<b>装修房子</b>：先问住几口人、预算多少（需求），再量面积（估算），最后才选家具（组件）。没量尺寸就买沙发，十有八九放不下。</div></div>
<h4 class="vt">七步答题框架，40 分钟按顺序走</h4>
<div class="steps">
  <div class="st"><b>1</b>需求澄清：核心功能 3～5 条 + 延迟、可用性、一致性要求</div>
  <div class="st"><b>2</b>容量估算：读写 QPS（平均 / 峰值）、存储、带宽、缓存</div>
  <div class="st"><b>3</b>核心架构：网关 → 服务 → 缓存 / DB / MQ，每个组件说出理由</div>
  <div class="st"><b>4</b>数据模型：核心表、主键、索引、分片键</div>
  <div class="st"><b>5</b>关键流程：读路径、写路径，包括失败重试</div>
  <div class="st"><b>6</b>扩展与瓶颈：热点、单点、一致性、降级</div>
  <div class="st ok"><b>7</b>面试追问：主动说出薄弱点和你的取舍</div>
</div>
<h4 class="vt">短链系统的估算结果（日活 1 亿）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">写 QPS</span><i style="width:8%;--c:#3ecf8e"></i><em>平均 115，峰值 345 → 单库够用</em></div>
  <div class="cup"><span class="cup-n">读 QPS</span><i style="width:70%;--c:#ff6b6b"></i><em>平均 1.16 万，峰值 3.5 万 → 必须加缓存</em></div>
  <div class="cup"><span class="cup-n">存储</span><i style="width:55%;--c:#f5b94a"></i><em>5 年 8.3 TB → 要分库分表</em></div>
  <div class="cup"><span class="cup-n">缓存</span><i style="width:15%;--c:#6c8cff"></i><em>热点约 1 GB → 一个 Redis 放得下</em></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>每秒多少次请求</td><td>QPS</td><td>接口并发数</td></tr>
  <tr><td>最忙那一刻</td><td>峰值 peak</td><td>大促首页流量</td></tr>
  <tr><td>功能以外的要求</td><td>非功能需求</td><td>性能指标 LCP / FID</td></tr>
  <tr><td>按什么字段拆库</td><td>分片键 shard key</td><td>-</td></tr>
  <tr><td>出事时保住核心</td><td>降级 degrade</td><td>骨架屏 + 兜底文案</td></tr></table>`,

  247: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">短链 = <b>发一个唯一号</b> + 用 <b>62 进制</b>写短；跳转靠<b>缓存</b>扛，用 <b>302</b> 才能统计</div></div>
<div class="meta"><div class="emo">🎫</div><div class="txt">像<b>银行取号机</b>：每来一个人发一个号（发号器），号码用更短的写法印出来（Base62）。叫号时查号码对应的人，就是跳转。</div></div>
<h4 class="vt">跳转链路：大多数请求在前两步就结束</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🔗</div><b>访问短码</b><span>/1000001</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">⚡</div><b>查 Redis</b><span>命中直接 302</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🧱</div><b>布隆过滤器</b><span>不存在就 404</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🗄</div><b>查数据库</b><span>回填缓存</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">📊</div><b>异步统计</b><span>发 MQ</span></div>
</div>
<h4 class="vt">Base62：ID 56800235585 写成 7 位</h4>
<div class="arr"><span class="al">短码</span><i>1</i><i class="z">0</i><i class="z">0</i><i class="z">0</i><i class="z">0</i><i class="z">0</i><i>1</i></div>
<div class="arr"><span class="al">位数</span><i class="z">6</i><i class="z">5</i><i class="z">4</i><i class="z">3</i><i class="z">2</i><i class="z">1</i><i class="z">0</i></div>
<div class="pair"><div class="box wrong"><b>❌ 301 永久重定向</b>浏览器缓存后不再访问你<br>→ 点击量统计不到</div>
  <div class="box right"><b>✅ 302 临时重定向</b>每次都经过服务端<br>→ 能统计、能改目标、能下线</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>62 个字符的进制</td><td>Base62</td><td>toString(36)</td></tr>
  <tr><td>一次领一批号</td><td>号段模式</td><td>分页预加载</td></tr>
  <tr><td>说"肯定没有"的筛子</td><td>布隆过滤器</td><td>-</td></tr>
  <tr><td>查不存在的数据打穿缓存</td><td>缓存穿透</td><td>-</td></tr>
  <tr><td>临时跳转</td><td>302</td><td>location.replace</td></tr></table>`,

  248: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">普通人发帖<b>送货上门</b>（推），大 V 发帖<b>自己去取</b>（拉），读的时候<b>按时间合并</b></div></div>
<div class="meta"><div class="emo">📮</div><div class="txt">朋友寄信，<b>直接塞进你家信箱</b>；明星给千万粉丝写信，挨家塞不过来，就<b>贴在公告栏</b>，你路过时自己看。</div></div>
<div class="duo">
  <div class="side a"><h4>📤 推模式（写扩散）</h4><div class="sr">发帖时写进每个粉丝的收件箱</div><div class="sr ok">读很快：只读自己的收件箱</div><div class="sr bad">千万粉丝大 V 发一条要写千万次</div><div class="sr">适合：普通用户</div></div>
  <div class="side b"><h4>📥 拉模式（读扩散）</h4><div class="sr">只写自己的发件箱</div><div class="sr ok">写一次就好，省存储</div><div class="sr bad">关注 2000 人就要查 2000 个发件箱</div><div class="sr">适合：大 V</div></div>
</div>
<h4 class="vt">示例里各种情况的结果</h4>
<div class="traps">
  <div class="trap ok"><code>同事A 发 2 条</code><b>写 4 次</b><span>2 个粉丝 × 2 条，推到收件箱</span></div>
  <div class="trap ok"><code>大 V 发 2 条</code><b>写 0 次</b><span>只进发件箱，不扩散</span></div>
  <div class="trap"><code>offset 翻页</code><b>出现重复</b><span>新帖插入后整体后移，要用游标</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>关注的人的动态列表</td><td>Feed / Timeline</td><td>无限滚动列表</td></tr>
  <tr><td>写到每个粉丝那</td><td>写扩散 fanout</td><td>-</td></tr>
  <tr><td>读时现拼</td><td>读扩散</td><td>前端聚合多个接口</td></tr>
  <tr><td>从上一条之后继续取</td><td>游标分页 cursor</td><td>lastId 加载更多</td></tr>
  <tr><td>按时间排序的集合</td><td>Redis ZSet</td><td>按时间排序的数组</td></tr></table>`,

  249: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">IM 可靠靠三件事：<b>msgId 去重</b>、<b>seq 排队号</b>、<b>ack 回执 + 缺号补拉</b></div></div>
<div class="meta"><div class="emo">📦</div><div class="txt">像<b>快递编号</b>：每个包裹有运单号（msgId），重复寄也只算一件；每个收件人的包裹按序号排（seq），发现少了 3 号，就去网点补领。</div></div>
<h4 class="vt">IM 分层架构：接入层只管连接</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>客户端</b>App / Web</div><div class="fl-r">生成 msgId、心跳、断线重连、按 seq 补拉<em>没收到 ack 就用同一个 msgId 重发</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>接入层</b>长连接网关</div><div class="fl-r">WebSocket / TCP、鉴权、心跳；用户在哪台机器记在 Redis<em>单机约 50 万连接，3000 万在线理论 60 台，留余量备约 100 台</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>逻辑层</b>消息服务</div><div class="fl-r">去重 → INCR 分配 seq → 落库 → ack → 路由推送<em>先落库再 ack</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>存储层</b>消息 / 会话</div><div class="fl-r">message 主键 (conv_id, seq)；user_conv 存 read_seq<em>未读 = 最大 seq − 已读 seq</em></div></div>
<div class="base"></div></div>
<h4 class="vt">示例：bob 收到 1、2、4，发现缺 3 号去补拉</h4>
<div class="arr"><span class="al">收到</span><i>1</i><i>2</i><i class="z">?</i><i>4</i></div>
<div class="arr"><span class="al">补拉后</span><i>1</i><i>2</i><i>3</i><i>4</i></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一直连着的通道</td><td>长连接</td><td>WebSocket</td></tr>
  <tr><td>"我收到了"回执</td><td>ack</td><td>-</td></tr>
  <tr><td>同一件事做两次结果一样</td><td>幂等</td><td>防重复提交</td></tr>
  <tr><td>会话里的排队号</td><td>seq</td><td>列表 index</td></tr>
  <tr><td>证明还活着</td><td>心跳 heartbeat</td><td>ping / pong</td></tr></table>`,

  250: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">计数要<b>单独存</b>：点赞<b>先去重再加一</b>，热门 key <b>拆成多份</b>，浏览量<b>攒一批再写</b></div></div>
<div class="meta"><div class="emo">🎟</div><div class="txt">像演唱会<b>检票</b>：一张票只能进一次（去重）；人太多就多开几个检票口（分片），最后把各口人数加起来。</div></div>
<h4 class="vt">点赞写入：去重成功才计数</h4>
<div class="gates">
  <div class="gt g-in"><b>点赞请求</b>user 1024 → post 88<span>48000 次请求</span></div>
  <div class="gt g-chk"><b>① 去重</b>SADD like:users:88 1024<span>❌ 已点过 7000 次，直接忽略</span></div>
  <div class="gt g-chk"><b>② 分片计数</b>1024 % 8 → 写第 0 片<span>8 个分片各 5125</span></div>
  <div class="gt g-safe"><b>③ 异步落库 + 对账</b>MQ 批量写 MySQL<span>✅ 合计 41000，精确</span></div>
</div>
<h4 class="vt">浏览量：内存里攒 1000 次再写一次</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">👀</div><b>浏览 1 万次</b><span>view++</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🧮</div><b>本地累加</b><span>pending</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">💾</div><b>写 10 次</b><span>每 1000 次刷一次</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一人只算一次</td><td>去重</td><td>Set 去重</td></tr>
  <tr><td>大家都抢同一个 key</td><td>热点 key</td><td>-</td></tr>
  <tr><td>一个计数拆成几份</td><td>分片计数</td><td>-</td></tr>
  <tr><td>攒一批再写</td><td>写合并</td><td>埋点批量上报</td></tr>
  <tr><td>定期核对修正</td><td>对账</td><td>-</td></tr></table>`,

  251: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：租户隔离交给<b>数据访问层自动加条件</b>，配额用<b>原子扣减</b>，不靠开发者自觉</div></div>
<div class="meta"><div class="emo">🏢</div><div class="txt">像<b>写字楼门禁</b>：每家公司的员工卡只能刷开自己那层（tenant_id）。门禁由物业统一装，不靠每家公司自己记得锁门。</div></div>
<h4 class="vt">一个请求要过的三道关</h4>
<div class="gates">
  <div class="gt g-in"><b>请求进来</b>JWT 里带 tenantId=team-a<span>拦截器放进 ThreadLocal</span></div>
  <div class="gt g-chk"><b>① 自动加条件</b>SELECT ... WHERE tenant_id = 'team-a'<span>没有租户上下文直接报错</span></div>
  <div class="gt g-chk"><b>② 配额扣减</b>used + 600 &lt;= 10000 才成功<span>20 个并发：16 成功、4 拒绝</span></div>
  <div class="gt g-safe"><b>③ finally 清理</b>TENANT.remove()<span>✅ 线程复用也不串租户（生产封装成 TenantContext）</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 先查后改</b>SELECT used → Java 判断 → UPDATE<br>并发时两个请求都以为够用</div>
  <div class="box right"><b>✅ 一条原子 UPDATE</b>SET used = used + ?<br>WHERE used + ? &lt;= total_limit</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一套系统给多家公司用</td><td>多租户 multi-tenant</td><td>-</td></tr>
  <tr><td>线程自己的小口袋</td><td>ThreadLocal</td><td>React Context</td></tr>
  <tr><td>先占额度后结算</td><td>预扣 + 结算</td><td>购物车锁库存</td></tr>
  <tr><td>比较后再交换</td><td>CAS</td><td>乐观更新</td></tr>
  <tr><td>额度用完了</td><td>HTTP 429</td><td>Too Many Requests</td></tr></table>`,

  252: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：<b>白纸画图</b>讲完一道题，再让 AI 面试官<b>连续追问瓶颈</b></div></div>
<div class="meta"><div class="emo">🧭</div><div class="txt">系统设计像<b>带人逛城市</b>：先说清去哪（需求），算好路程（估算），再一条街一条街地讲。能不看地图讲下来，才算记住了。</div></div>
<h4 class="vt">本周知识地图（从下往上）</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>M36 多租户</b>第 251 天</div><div class="fl-r">tenant_id 拦截器、原子扣减、预扣结算<em>考点：ThreadLocal 为什么要清理</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>计数系统</b>第 250 天</div><div class="fl-r">去重、分片 key、写合并、对账<em>考点：热点帖子每秒十万赞</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>IM</b>第 249 天</div><div class="fl-r">接入层 / 逻辑层、msgId、seq、ack<em>考点：消息不丢不重</em></div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>Feed 流</b>第 248 天</div><div class="fl-r">推拉结合、收件箱只存 id、游标分页<em>考点：大 V 发帖怎么办</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>短链 + 框架</b>第 246～247 天</div><div class="fl-r">七步框架、估算、号段 + Base62、302<em>考点：QPS 当场口算</em></div></div>
<div class="base"></div></div>
<h4 class="vt">今天约 2 小时</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">15'</div><b>白纸画图</b><span>选一题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>做下面的题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>翻第 246～251 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">40'</div><b>模拟面试</b><span>选"系统设计"</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">10'</div><b>记错题</b><span>写周复盘</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>多存一份换读得快</td><td>空间换时间</td><td>memo 缓存</td></tr>
  <tr><td>慢的事丢给后台做</td><td>异步化</td><td>requestIdleCallback</td></tr>
  <tr><td>重复做也没副作用</td><td>幂等</td><td>防重复提交</td></tr></table>`,

  253: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">搜索快靠<b>倒排索引</b>：先按词找到文档列表，多个词<b>求交集</b>再<b>打分排序</b></div></div>
<div class="meta"><div class="emo">📖</div><div class="txt">像书后面的<b>索引页</b>："线程池 → 第 12、35 页"。想找内容不用从头翻书（全表扫描），直接查索引页翻到对应页。</div></div>
<h4 class="vt">倒排表：词 → 出现在哪些文档</h4>
<div class="arr"><span class="al">java</span><i>1</i><i>2</i><i>4</i></div>
<div class="arr"><span class="al">线程池</span><i>1</i><i>2</i><i class="z">-</i></div>
<div class="arr"><span class="al">交集</span><i>1</i><i>2</i><i class="z">-</i></div>
<h4 class="vt">ES 的结构：索引 → 分片 → segment</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>索引 kb_doc</b>约 100 GB，5 个主分片 + 1 副本<i>≈ 一张表</i></div>
  <div class="nb n2"><div class="nl"><b>分片 shard</b>分布在不同机器，并行查询<i>≈ 分库分表的一个库</i></div>
    <div class="nb n3"><div class="nl"><b>segment</b>不可变的小倒排索引，refresh 后才可搜<i>写入约 1 秒后可见</i></div></div></div></div></div>
<div class="pair"><div class="box wrong"><b>❌ MySQL LIKE '%线程池%'</b>用不了索引，全表扫描<br>没有分词，没有相关度排序</div>
  <div class="box right"><b>✅ ES 倒排索引</b>按词直接取文档列表<br>BM25 打分，filter 过滤租户</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>词 → 文档的目录</td><td>倒排索引</td><td>Map&lt;词, id[]&gt;</td></tr>
  <tr><td>把句子切成词</td><td>分词 analyzer</td><td>Intl.Segmenter</td></tr>
  <tr><td>相关度打分</td><td>BM25 / TF-IDF</td><td>-</td></tr>
  <tr><td>写入后约 1 秒可搜</td><td>近实时 refresh</td><td>-</td></tr>
  <tr><td>接着上一页往后翻</td><td>search_after</td><td>游标分页</td></tr>
  <tr><td>订阅 MySQL 变更</td><td>binlog / Canal</td><td>MutationObserver</td></tr></table>`,

  254: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">文件<b>不经过业务服务器</b>：拿临时凭证直传对象存储，<b>切片续传</b>，<b>哈希相同就秒传</b></div></div>
<div class="meta"><div class="emo">🚚</div><div class="txt">搬家时<b>大件直接让物流送到新家</b>（直传 OSS），你只负责开收货单（预签名 URL）。家具拆成几箱分批送，丢了哪箱补哪箱。</div></div>
<h4 class="vt">上传流程：业务服务只发凭证</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">#</div><b>算哈希</b><span>Web Worker</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">?</div><b>prepare</b><span>秒传 / 缺哪片</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">⇪</div><b>直传分片</b><span>预签名 URL</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">✓</div><b>合并校验</b><span>complete</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">⚙</div><b>异步解析</b><span>MQ</span></div>
</div>
<h4 class="vt">示例：传到第 3 片断网，续传只补缺的</h4>
<div class="arr"><span class="al">断网前</span><i>0</i><i>1</i><i>2</i><i class="z">3</i><i class="z">4</i></div>
<div class="arr"><span class="al">续传后</span><i>0</i><i>1</i><i>2</i><i>3</i><i>4</i></div>
<div class="traps">
  <div class="trap ok"><code>同一文件再传</code><b>秒传</b><span>只加一条用户记录，引用计数 +1</span></div>
  <div class="trap"><code>只凭哈希秒传</code><b>能被冒领</b><span>要随机抽几段字节做持有证明</span></div>
  <div class="trap ok"><code>app.3f9a.js</code><b>长缓存</b><span>内容变了换文件名，不用刷新 CDN</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>云上的大仓库</td><td>对象存储 OSS / S3</td><td>-</td></tr>
  <tr><td>限时有效的上传链接</td><td>预签名 URL</td><td>带 token 的临时链接</td></tr>
  <tr><td>切成小块上传</td><td>分片上传 multipart</td><td>file.slice</td></tr>
  <tr><td>断了接着传</td><td>断点续传</td><td>-</td></tr>
  <tr><td>就近的缓存节点</td><td>CDN</td><td>静态资源加速</td></tr></table>`,

  255: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">开放平台的每个请求都要过网关的<b>关卡</b>：验签证明你是谁，<b>时间戳 + nonce</b> 防止请求被重放</div></div>
<div class="meta"><div class="emo">✉</div><div class="txt">像寄<b>挂号信</b>：信封上有你的专属火漆印（签名），盖了邮戳日期（时间戳），还有一次性编号（nonce）。别人复印一封再寄，编号用过了，直接退回。</div></div>
<h4 class="vt">网关过滤器链：任何一关不过就提前返回（灰字是示例代码的用例在哪一关被拦下）</h4>
<div class="gates">
  <div class="gt g-in"><b>请求</b>app_key + timestamp + nonce + sign<span>参数按 key 排序后 HMAC</span></div>
  <div class="gt g-chk"><b>① AppKey</b>应用存在且启用<span>用例「伪造 AppKey」→ 401</span></div>
  <div class="gt g-chk"><b>② 时间戳</b>和服务器相差 ≤ 5 分钟<span>用例「10 分钟前的请求」→ 401 过期</span></div>
  <div class="gt g-chk"><b>③ 验签</b>常量时间比较<span>用例「篡改金额」→ 401 签名错误</span></div>
  <div class="gt g-chk"><b>④ nonce</b>SET NX EX 300<span>用例「原样重放」→ 401</span></div>
  <div class="gt g-chk"><b>⑤ 限流</b>每个应用一个令牌桶<span>超了 → 429</span></div>
  <div class="gt g-safe"><b>⑥ 路由 + 计量</b>转发后端，异步记日志<span>用例「正常请求」→ 200</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🔏 AppKey 签名</h4><div class="sr">证明"哪个应用在调"</div><div class="sr">服务器对服务器</div><div class="sr ok">Secret 不在网络上传输</div></div>
  <div class="side b"><h4>🔑 OAuth2</h4><div class="sr">用户授权应用"代表我"</div><div class="sr">第三方登录、读我的数据</div><div class="sr ok">令牌可撤销、有范围</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>应用的账号和密码</td><td>AppKey / Secret</td><td>-</td></tr>
  <tr><td>带密钥的指纹</td><td>HMAC-SHA256</td><td>-</td></tr>
  <tr><td>一次性随机串</td><td>nonce</td><td>请求 id</td></tr>
  <tr><td>拿旧请求再发一遍</td><td>重放攻击</td><td>-</td></tr>
  <tr><td>统一入口</td><td>API 网关</td><td>Koa 中间件链</td></tr>
  <tr><td>反过来通知你</td><td>Webhook</td><td>回调函数</td></tr></table>`,

  256: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">AI 对话平台的两个约束：请求<b>又慢又长</b>，每个字都<b>花钱</b>，所以要流式非阻塞、按 Token 截断、按难度选模型</div></div>
<div class="meta"><div class="emo">📞</div><div class="txt">像<b>客服热线</b>：每通电话要聊 20 秒（长请求），同时在线的人很多。坐席有贵有便宜，简单问题转普通坐席，难题才转专家。</div></div>
<h4 class="vt">一次提问经过的楼层</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>前端</b>fetch 读流</div><div class="fl-r">逐字渲染、AbortController 停止<em>停止要一路传到厂商</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>API 网关</b>鉴权限流</div><div class="fl-r">按用户 Token 用量限流，关闭代理缓冲<em>proxy_buffering off</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>对话服务</b>WebFlux / 虚拟线程</div><div class="fl-r">预扣配额 → 审核 → 截断上下文 → 流式转发 → 落库结算<em>同时在流 = 500 QPS × 20 秒 = 1 万</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>模型网关</b>路由切换</div><div class="fl-r">简单走便宜模型，难题走强模型，失败切备用<em>M37 项目日实现</em></div></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>存储</b>MySQL / Redis / MQ</div><div class="fl-r">会话、消息（带 status 和 parent_id）、最近几轮缓存、计量<em>每天约 30 GB 消息</em></div></div>
<div class="base"></div></div>
<h4 class="vt">示例：整个上下文预算 100 Token（含 system + 摘要）时装了什么</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">完整历史</span><i style="width:100%;--c:#ff6b6b"></i><em>7 条，约 148 Token，超预算</em></div>
  <div class="cup"><span class="cup-n">截断后</span><i style="width:64%;--c:#3ecf8e"></i><em>system + 摘要 + 最近 1 轮，约 94 Token</em></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>第一个字出来的时间</td><td>TTFT</td><td>首屏时间</td></tr>
  <tr><td>不占线程地等</td><td>非阻塞 IO</td><td>async / await</td></tr>
  <tr><td>只保留最近几轮</td><td>滑动窗口截断</td><td>虚拟列表</td></tr>
  <tr><td>按难度挑模型</td><td>模型路由</td><td>按网络选图片清晰度</td></tr>
  <tr><td>先占额度后结算</td><td>预扣 + 结算</td><td>-</td></tr></table>`,

  257: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">RAG 平台 = 异步<b>入库</b> + 实时<b>问答</b>两条链路；权限在<b>检索时就过滤</b>，不交给模型</div></div>
<div class="meta"><div class="emo">🗂</div><div class="txt">像公司<b>档案室</b>：档案员先查你的工牌能看哪些柜子（前过滤），再在这些柜子里找最相关的几份给你，而不是先拿出所有档案再叮嘱你别看。</div></div>
<h4 class="vt">入库链路（异步，分钟级）</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📄</div><b>上传</b><span>直传 OSS</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🔍</div><b>解析</b><span>文本 / 标题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">✂</div><b>切片</b><span>带权限字段</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🔢</div><b>Embedding</b><span>批量</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">💾</div><b>双写</b><span>向量库 + ES</span></div>
</div>
<h4 class="vt">示例：研发小王问"薪资怎么定"</h4>
<div class="duo">
  <div class="side a"><h4>✅ 前过滤</h4><div class="sr">先按租户、部门、密级筛</div><div class="sr">再在能看的切片里排相似度</div><div class="sr ok">返回：报销流程、请假制度、研发规范</div></div>
  <div class="side b"><h4>❌ 后过滤</h4><div class="sr">先取相似度前 3</div><div class="sr">别家薪酬、薪酬制度、年终奖方案</div><div class="sr bad">全部无权限，删完为空；漏删就泄露</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>先找资料再回答</td><td>RAG</td><td>-</td></tr>
  <tr><td>文字变成坐标</td><td>Embedding 向量</td><td>-</td></tr>
  <tr><td>切片上附带的标签</td><td>metadata</td><td>data-* 属性</td></tr>
  <tr><td>先筛权限再排序</td><td>前过滤 pre-filter</td><td>后端分页前先 where</td></tr>
  <tr><td>精挑细选前几条</td><td>Rerank</td><td>二次排序</td></tr>
  <tr><td>新版本就绪再切换</td><td>版本切换</td><td>蓝绿发布</td></tr></table>`,

  258: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：模型网关是<b>多个模型的统一插座</b>，便宜的先上，坏了<b>自动切备用</b>，坏太多次就<b>熔断</b></div></div>
<div class="meta"><div class="emo">🔌</div><div class="txt">像家里的<b>智能电源</b>：优先用便宜的谷电，谷电断了自动切到电池；某路电反复跳闸，就先隔离一会儿再试。</div></div>
<div class="sock">
  <div class="sk-c">🔌 ModelGateway<i>统一接口 · 配置化路由 · 失败切换 · 熔断 · 指标</i></div>
  <div class="sk-p">
    <div class="sk">💰 cheap<i>¥0.001 / 千 Token · 900ms</i></div>
    <div class="sk">🛟 backup<i>¥0.01 / 千 Token · 2000ms</i></div>
    <div class="sk">🧠 strong<i>¥0.02 / 千 Token · 1500ms</i></div>
  </div>
</div>
<h4 class="vt">示例：10 个请求的走向</h4>
<div class="steps">
  <div class="st ok"><b>1</b>请求 1～2：cheap 成功，最便宜</div>
  <div class="st"><b>2</b>请求 3：cheap 失败 → backup 失败 → strong 成功</div>
  <div class="st"><b>3</b>请求 4～5：cheap 再失败，切 backup；cheap 连续失败 3 次被熔断</div>
  <div class="st"><b>4</b>请求 6～8：熔断期直接跳过 cheap，走 backup</div>
  <div class="st ok"><b>5</b>请求 9～10：熔断到期，cheap 恢复，流量切回</div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>统一接入多家模型</td><td>模型网关</td><td>适配器模式</td></tr>
  <tr><td>坏了换下一个</td><td>failover</td><td>CDN 多域名兜底</td></tr>
  <tr><td>反复失败先隔离</td><td>熔断 circuit breaker</td><td>-</td></tr>
  <tr><td>放少量请求试探</td><td>半开 half-open</td><td>-</td></tr>
  <tr><td>改配置不发版</td><td>配置化路由</td><td>远程开关</td></tr></table>`,

  259: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：把两周的系统设计归成<b>五类套路</b>，遇到新题先找最像的那一类</div></div>
<div class="meta"><div class="emo">🧩</div><div class="txt">系统设计像<b>拼乐高</b>：缓存、MQ、分片、网关、限流就是那几种积木。题目换了，拼法变了，积木还是这几块。</div></div>
<h4 class="vt">本周知识地图（从下往上）</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>M37 模型网关</b>第 258 天</div><div class="fl-r">配置化路由、可重试错误切换、熔断、三层超时<em>考点：流开始后能不能切</em></div></div>
  <div class="fl" style="--c:#ff7eb6"><div class="fl-l"><b>RAG 平台</b>第 257 天</div><div class="fl-r">两条链路、前过滤、引用校验、版本切换<em>考点：怎么防越权</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>AI 对话平台</b>第 256 天</div><div class="fl-r">并发连接估算、按整轮截断、路由、停止生成<em>考点：1 万个流怎么扛</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>开放平台</b>第 255 天</div><div class="fl-r">HMAC 签名、时间戳 + nonce、令牌桶、Webhook<em>考点：HTTPS 了还要签名吗</em></div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>文件存储</b>第 254 天</div><div class="fl-r">直传、分片续传、秒传、CDN<em>考点：秒传安全</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>搜索</b>第 253 天</div><div class="fl-r">倒排索引、binlog 同步、search_after<em>考点：为什么不用 LIKE</em></div></div>
<div class="base"></div></div>
<h4 class="vt">今天约 2 小时</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">15'</div><b>白纸画图</b><span>AI 平台全景</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>做下面的题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>翻第 253～258 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">40'</div><b>模拟面试</b><span>选"系统设计"</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">10'</div><b>记错题</b><span>写周复盘</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>读多写少</td><td>缓存 + 读写分离</td><td>SWR 缓存</td></tr>
  <tr><td>一次写变成很多次写</td><td>写放大 → 异步 / 分流</td><td>-</td></tr>
  <tr><td>一直连着</td><td>长连接 → 接入层分离</td><td>WebSocket</td></tr>
  <tr><td>防坏人</td><td>签名 / 权限前置</td><td>CSP</td></tr>
  <tr><td>省钱</td><td>路由 / 缓存 / 配额</td><td>按需加载</td></tr></table>`,
});
