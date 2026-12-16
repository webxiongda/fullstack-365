// 新写的 21 天课程：Q1 收口、Java Agent 工程化、Hot 100 算法专题、JSBridge × AI。
// 代码都已在 JDK 21 / Node 24 实际运行，output 是真实输出。
'use strict';

const vis = (tldr, emoji, meta, body, gloss) => `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">${tldr}</div></div>
<div class="meta"><div class="emo">${emoji}</div><div class="txt">${meta}</div></div>
${body}
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>${gloss.map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`).join('')}</table>`;

module.exports = {
  85: {
    goal: '把一个模糊的 C 端需求拆成可评审的接口契约：字段、错误码、幂等、权限、兼容和灰度都写清楚',
    why: '全栈转型的第一道分水岭不是写代码，而是能不能在评审会上把边界讲清楚；大厂面试会追问“你怎么保证接口不改坏前端”',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>接口契约</td><td>前后端约定好的请求、响应、错误码和兼容规则，写下来就能并行开发</td></tr>
<tr><td>DTO / VO / DO</td><td>DTO 接请求，VO 返前端，DO 对应数据库；三层不要混用</td></tr>
<tr><td>幂等</td><td>同一个请求重复发多次，业务结果只生效一次</td></tr>
<tr><td>错误码</td><td>机器可判断的失败原因，前端靠它决定提示、重试还是跳登录</td></tr>
<tr><td>兼容性</td><td>新增字段不破坏老前端；删改字段要走版本或灰度</td></tr>
</table>
<p><b>结论</b>：接口契约不是“把字段列出来”，而是把<b>成功、失败、重复、越权、旧版本</b>五种情况都写清楚。评审时前端、后端、测试都能照着它干活，才算合格。</p>
<h4>1. 需求澄清先问 6 个问题</h4>
<ul>
<li>谁用：C 端用户、B 端运营还是内部系统？并发量级多少？</li>
<li>什么时候用：一次点击、批量导入还是定时任务？能不能重试？</li>
<li>数据从哪来：主库、缓存、下游 RPC 还是搜索？允许脏读吗？</li>
<li>权限边界：登录、角色、租户、数据归属，哪一层校验？</li>
<li>失败怎么办：超时、下游 5xx、重复提交，前端看到什么？</li>
<li>怎么衡量：RT、成功率、转化率、工单量，上线后看哪个数字？</li>
</ul>
<h4>2. 契约表怎么写</h4>
<pre>GET /api/orders?page=2&amp;size=20
200 { id, status, amountFen, createdAt }
401 UNAUTHORIZED      未登录
403 FORBIDDEN         无权访问该订单
409 DUPLICATE_REQUEST 重复提交，返回已处理结果
422 VALIDATION_ERROR  参数不合法
500 INTERNAL_ERROR    兜底，不暴露堆栈</pre>
<p>注意金额用<b>分</b>存整数，时间用 ISO 8601 或时间戳，枚举值写全量列表；不要把数据库字段名直接暴露给前端。</p>
<h4>3. 幂等和权限放在哪</h4>
<p>幂等键由前端生成（例如一次提交一个 requestId），后端在<b>数据层</b>做唯一约束，重复请求返回第一次的结果。权限不要只在前端隐藏按钮，必须在 Controller / Service / Repository 至少一层校验；多租户条件统一收在 Repository，避免某个接口漏写。</p>
<h4>4. 兼容和灰度</h4>
<p>新增字段默认给老前端兼容值；删字段先双写、再观察、最后删；改语义要加版本号或开关。灰度按用户 ID 哈希分流，监控错误率、RT99 和业务转化，超过阈值自动回滚。</p>
<p><b>面试这样答：</b>我写接口契约会把成功、失败、重复、越权和旧版本五种情况都列出来，字段用 DTO/VO 隔离，金额用分、时间用标准格式。幂等键在数据层做唯一约束，权限和租户条件收在数据访问层。上线前用开关灰度，监控错误率和 RT99，异常自动回滚。</p>`,
    code: {
      file: 'Day85Contract.java', verified: true,
      src: `import java.util.List;

public class Day85Contract {
    static String mask(String phone) {
        return phone.substring(0, 3) + "****" + phone.substring(7);
    }

    public static void main(String[] args) {
        var q = new PageQuery(2, 20);
        var o = new OrderView("A1024", "PAID", 12900);
        System.out.println("GET /api/orders?page=" + q.page() + "&size=" + q.size());
        System.out.println("200 {id:" + o.id() + ", status:" + o.status() + ", amountFen:" + o.amountFen() + "}");
        System.out.println("401 {code:UNAUTHORIZED, message:请先登录}");
        System.out.println("403 {code:FORBIDDEN, message:无权访问该订单}");
        System.out.println("409 {code:DUPLICATE_REQUEST, message:请求已处理}");
        System.out.println("phone: " + mask("13812345678"));
        try {
            new PageQuery(0, 20);
        } catch (IllegalArgumentException e) {
            System.out.println("422 " + e.getMessage());
        }
    }
}

record PageQuery(int page, int size) {
    PageQuery {
        if (page < 1 || size < 1 || size > 100) throw new IllegalArgumentException("page >= 1, 1 <= size <= 100");
    }
}

record OrderView(String id, String status, int amountFen) {}
`,
      run: 'java Day85Contract.java',
      output: `GET /api/orders?page=2&size=20
200 {id:A1024, status:PAID, amountFen:12900}
401 {code:UNAUTHORIZED, message:请先登录}
403 {code:FORBIDDEN, message:无权访问该订单}
409 {code:DUPLICATE_REQUEST, message:请求已处理}
phone: 138****5678
422 page >= 1, 1 <= size <= 100`,
    },
    quiz: [
      { code: '接口契约里，金额字段最推荐怎么存？', opts: ['用 double 存元', '用整数存分', '用字符串存元'], ans: 1, explain: '浮点数有精度问题；金额用整数分存储，展示时再转元。' },
      { code: '前端重复点击提交按钮，后端最稳的兜底是？', opts: ['前端禁用按钮就够了', '后端用幂等键 + 数据库唯一约束', '把接口改成 GET'], ans: 1, explain: '前端禁用只能减少概率，后端幂等键和唯一约束才能保证重复请求只生效一次。' },
      { code: '新增一个响应字段，最安全的做法是？', opts: ['直接删掉旧字段', '新增字段并给默认值，老前端不受影响', '改字段含义但不改名字'], ans: 1, explain: '新增字段向后兼容；删字段或改语义会破坏老版本，需要版本或灰度。' },
    ],
    recall: [
      ['接口契约要覆盖哪五种情况？', '成功、失败、重复、越权、旧版本兼容。'],
      ['幂等键和后端唯一约束分别解决什么？', '幂等键标识同一次业务请求；唯一约束保证重复请求不会产生第二条数据。'],
    ],
    task: '<ol><li>选一个你正在做或最近做过的需求，写一页接口契约：请求、响应、错误码、幂等、权限、兼容。</li><li>找前端同事用 5 分钟对着契约提 3 个问题，把答案补进去。</li><li>交付：契约文档 + 3 条评审意见。</li></ol>',
    ai: '你是资深 Java 后端面试官。我给你一份接口契约（粘贴），请你只提问不直接改：一次问一个问题，追问我错误码、幂等、权限、旧版本兼容和灰度方案。每个问题等我回答后指出漏洞，再问下一个。',
    visual: vis('接口契约不是字段列表，是把<b>成功、失败、重复、越权、旧版本</b>都写死', '📋', '像装修前的<b>施工图</b>：水电点位、插座高度、承重墙都标清楚，后面才不会边装边改。', `
<h4 class="vt">一页契约的 5 个格子</h4>
<div class="steps">
  <div class="st"><b>1</b><span>请求：路径、参数、分页、排序</span></div>
  <div class="st"><b>2</b><span>响应：字段、类型、枚举、金额单位</span></div>
  <div class="st"><b>3</b><span>错误码：401 / 403 / 409 / 422</span></div>
  <div class="st"><b>4</b><span>幂等与权限：requestId、租户、角色</span></div>
  <div class="st ok"><b>5</b><span>兼容与灰度：新增字段、开关、回滚</span></div>
</div>`, [['接口约定', 'Contract', 'TypeScript interface'], ['请求体', 'DTO', 'zod schema'], ['返回体', 'VO', 'API response type'], ['重复请求', '幂等', '防抖 + 幂等键'], ['向后兼容', 'compatibility', '版本号']]),
  },

  86: {
    goal: '根据真实查询模式设计联合索引，能用 EXPLAIN 证明走索引，并说清深分页和索引失效的坑',
    why: '后端最容易出事故的地方就是数据库；大厂面试必问 B+ 树、最左前缀、回表和慢 SQL 优化',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>B+ 树</td><td>InnoDB 的索引结构，非叶子节点只存键，叶子节点存数据并用链表相连</td></tr>
<tr><td>聚簇索引</td><td>主键索引的叶子节点就是整行数据，一张表只有一个</td></tr>
<tr><td>回表</td><td>普通索引查到主键后，再回主键索引取整行</td></tr>
<tr><td>覆盖索引</td><td>查询需要的列都在索引里，不用回表</td></tr>
<tr><td>最左前缀</td><td>联合索引 (a,b,c) 只能从 a 开始用，跳过 a 用不了</td></tr>
</table>
<p><b>结论</b>：索引不是越多越好，而是<b>按查询模式建</b>。先看 WHERE、ORDER BY、JOIN 的列，再看区分度，最后用 EXPLAIN 验证；每个索引都要算写入成本和存储成本。</p>
<h4>1. 从查询反推索引</h4>
<p>高频查询是 <code>WHERE user_id = ? AND status = ? ORDER BY created_at DESC</code>，联合索引就应该是 <code>(user_id, status, created_at)</code>：等值列在前，排序列在后，范围列最后。这样能同时吃到过滤和排序，避免 filesort。</p>
<h4>2. EXPLAIN 看什么</h4>
<ul>
<li><code>type</code>：从 ALL 全表扫描变成 ref / range 才算用上索引。</li>
<li><code>key</code>：实际用了哪个索引；<code>rows</code>：预估扫描行数。</li>
<li><code>Extra</code>：出现 <code>Using filesort</code> 或 <code>Using temporary</code> 要警惕。</li>
<li><code>filtered</code>：过滤后剩余比例，太低说明区分度不够。</li>
</ul>
<h4>3. 深分页</h4>
<p><code>LIMIT 1000000, 20</code> 会先扫 100 万行再丢掉。改成游标：<code>WHERE id &lt; last_id ORDER BY id DESC LIMIT 20</code>；或者延迟关联：先用覆盖索引查出主键，再回表取 20 行。</p>
<h4>4. 索引失效的常见原因</h4>
<p>对索引列做函数、隐式类型转换、前导模糊 <code>%xx</code>、OR 连接非索引列、联合索引跳过最左列、区分度极低的列单独建索引。写 SQL 时先想“这条能不能走索引”，再看 EXPLAIN。</p>
<p><b>面试这样答：</b>我先按查询模式设计联合索引，等值列在前、排序列在后、范围列最后；用 EXPLAIN 看 type、key、rows 和 Extra，确认从全表扫描变成 range/ref 且没有 filesort。深分页用游标或延迟关联，避免 LIMIT 大偏移。索引不是越多越好，要算写入和存储成本。</p>`,
    code: {
      file: 'Day86Index.java', verified: true,
      src: `public class Day86Index {
    static String recommend(String where, String orderBy) {
        if (where.contains("user_id") && where.contains("status") && orderBy.equals("created_at"))
            return "idx_user_status_created(user_id, status, created_at)";
        if (where.contains("tenant_id") && where.contains("created_at"))
            return "idx_tenant_created(tenant_id, created_at)";
        if (where.contains("order_no"))
            return "uk_order_no(order_no)";
        return "no index: 先补查询条件，避免全表扫描";
    }

    public static void main(String[] args) {
        System.out.println("Q1 user_id + status ORDER BY created_at -> " + recommend("user_id = ? AND status = ?", "created_at"));
        System.out.println("Q2 tenant_id + created_at range -> " + recommend("tenant_id = ? AND created_at >= ?", "created_at"));
        System.out.println("Q3 order_no lookup -> " + recommend("order_no = ?", ""));
        System.out.println("deep page: WHERE id < ? ORDER BY id DESC LIMIT 20  -- 游标翻页");
    }
}
`,
      run: 'java Day86Index.java',
      output: `Q1 user_id + status ORDER BY created_at -> idx_user_status_created(user_id, status, created_at)
Q2 tenant_id + created_at range -> idx_tenant_created(tenant_id, created_at)
Q3 order_no lookup -> uk_order_no(order_no)
deep page: WHERE id < ? ORDER BY id DESC LIMIT 20  -- 游标翻页`,
    },
    quiz: [
      { code: '联合索引 (user_id, status, created_at)，下面哪个查询用不上它？', opts: ['WHERE user_id = ? AND status = ?', 'WHERE status = ? AND created_at > ?', 'WHERE user_id = ? ORDER BY created_at'], ans: 1, explain: '跳过最左列 user_id，联合索引用不了；这是最左前缀原则。' },
      { code: 'EXPLAIN 的 type 是 ALL，说明什么？', opts: ['用了覆盖索引', '全表扫描', '走了主键点查'], ans: 1, explain: 'ALL 表示全表扫描，通常需要补索引或改查询。' },
      { code: '深分页 LIMIT 1000000, 20 最推荐的优化是？', opts: ['加大 MySQL 内存', '改成游标 WHERE id < last_id 或延迟关联', '把 LIMIT 改成 1000020'], ans: 1, explain: '游标或延迟关联避免扫大量无用行；单纯调大 LIMIT 没用。' },
    ],
    recall: [
      ['联合索引的最左前缀原则是什么？', '联合索引 (a,b,c) 必须从 a 开始用；跳过 a 或对 a 做函数/隐式转换会导致索引失效。'],
      ['什么是回表和覆盖索引？', '普通索引查到主键后再回主键索引取整行叫回表；查询列都在索引里、不用回表叫覆盖索引。'],
    ],
    task: '<ol><li>找一个你负责的慢查询，贴出 SQL 和 EXPLAIN。</li><li>按查询模式设计一个联合索引，写清楚列顺序和理由。</li><li>给出优化前后 RT 或扫描行数对比；如果没有环境，用今天代码的规则表模拟。</li></ol>',
    ai: '你是 MySQL 面试官。我给你一条 SQL 和 EXPLAIN（粘贴），一次只问一个问题：为什么没走索引、联合索引该怎么建、深分页怎么优化、索引的写入成本是什么。不要直接给答案。',
    visual: vis('索引按<b>查询模式</b>建，不按字段数量建；建完必须用 EXPLAIN 验证', '🗂', '像图书馆找书：先按作者区（最左列）找到书架，再按年份（第二列）排；直接跳到年份找，整层都得翻。', `
<h4 class="vt">一条查询怎么变成索引</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">1</div><b>WHERE</b><span>等值列放最左</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">2</div><b>ORDER BY</b><span>排序列紧随其后</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">3</div><b>范围列</b><span>放最后</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">4</div><b>EXPLAIN</b><span>type / key / Extra</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 每个字段都建索引</b>写入变慢、优化器选错<br>存储和维护成本高</div><div class="box right"><b>✅ 按高频查询建联合索引</b>等值 + 排序 + 范围<br>用覆盖索引减少回表</div></div>`, [['索引结构', 'B+ 树', '目录树'], ['回主键取数', '回表', '-'], ['索引里有全部列', '覆盖索引', '-'], ['跳过最左列', '索引失效', '-'], ['大偏移翻页', '深分页', '无限滚动']]),
  },

  87: {
    goal: '判断哪些数据能缓存、缓存多久、怎么失效；说清事务边界，避免 @Transactional 失效和跨服务假事务',
    why: '缓存和事务是 C 端后端的两大事故源；面试会追问缓存一致性、事务传播和幂等',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Cache-Aside</td><td>读时先查缓存，没有再查库并回填；写时先更库再删缓存</td></tr>
<tr><td>TTL</td><td>缓存过期时间，兜底防止脏数据永久存在</td></tr>
<tr><td>延迟双删</td><td>更新后删一次缓存，延迟几百毫秒再删一次，降低并发脏读概率</td></tr>
<tr><td>事务边界</td><td>哪几段代码必须一起成功或一起失败；边界越小越好</td></tr>
<tr><td>事务传播</td><td>一个事务方法调用另一个事务方法时，后者加入还是新建事务</td></tr>
</table>
<p><b>结论</b>：缓存解决<b>读性能</b>，事务解决<b>写一致性</b>，两者不能互相替代。缓存要设计 key、TTL、失效和降级；事务要明确边界，不要把 RPC、MQ、HTTP 调用包进本地事务。</p>
<h4>1. 缓存怎么选</h4>
<ul>
<li>能缓存：读多写少、允许短暂不一致、能接受降级的数据（商品详情、配置、榜单）。</li>
<li>不能缓存：余额、库存扣减、强一致状态；这些要用数据库行锁 / 分布式锁。</li>
<li>key 设计：业务前缀 + 租户 + 主键 + 版本，避免不同租户串数据。</li>
</ul>
<h4>2. 一致性策略</h4>
<p>常用 Cache-Aside：读时回填，写时<b>先更新数据库，再删除缓存</b>。并发下仍可能读到旧值，加 TTL 和延迟双删兜底；对强一致要求高的场景，读请求走主库或加版本号判断。</p>
<h4>3. 事务边界</h4>
<p><code>@Transactional</code> 靠代理生效，以下情况会失效：同类内部方法调用、private 方法、异常被 catch 吃掉、抛出受检异常但没配 rollbackFor、事务方法不是 Spring Bean、数据库引擎不支持事务。RPC / MQ 调用不要放在事务里，先落本地消息表，再用补偿任务投递。</p>
<h4>4. 幂等</h4>
<p>重复请求用唯一键或状态机挡住；更新库存用 <code>UPDATE ... SET stock = stock - 1 WHERE stock >= 1</code>，不要先查再改。</p>
<p><b>面试这样答：</b>缓存用 Cache-Aside，读时回填、写时先更库再删缓存，加 TTL 和延迟双删兜底；强一致数据不缓存。事务边界尽量小，不把 RPC/MQ 包进本地事务；@Transactional 要注意自调用、private、异常被吞等失效场景。重复请求用唯一键和状态机做幂等。</p>`,
    code: {
      file: 'Day87Cache.java', verified: true,
      src: `import java.util.HashMap;
import java.util.Map;

public class Day87Cache {
    static Map<String, String> db = new HashMap<>(Map.of("u1", "v1"));
    static Map<String, String> cache = new HashMap<>();
    static int hits = 0, misses = 0;

    static String get(String key) {
        if (cache.containsKey(key)) {
            hits++;
            return cache.get(key);
        }
        misses++;
        String value = db.get(key);
        if (value != null) cache.put(key, value);
        return value;
    }

    static void update(String key, String value) {
        db.put(key, value);
        cache.remove(key); // 先更新数据库，再删除缓存
    }

    public static void main(String[] args) {
        System.out.println("get u1 -> " + get("u1"));
        System.out.println("get u1 -> " + get("u1"));
        update("u1", "v2");
        System.out.println("after update -> " + get("u1"));
        System.out.println("hits=" + hits + ", misses=" + misses);
        System.out.println("TX: 订单 + 流水同一事务，任一步失败整体回滚");
    }
}
`,
      run: 'java Day87Cache.java',
      output: `get u1 -> v1
get u1 -> v1
after update -> v2
hits=1, misses=2
TX: 订单 + 流水同一事务，任一步失败整体回滚`,
    },
    quiz: [
      { code: 'Cache-Aside 写操作最常见的顺序是？', opts: ['先删缓存，再更库', '先更库，再删缓存', '只更缓存，不更库'], ans: 1, explain: '先更库再删缓存，降低并发下读到旧缓存的概率；仍要 TTL 兜底。' },
      { code: '下面哪种情况 @Transactional 会失效？', opts: ['public 方法被外部调用', '同类内部方法直接调用', '方法抛出 RuntimeException'], ans: 1, explain: '自调用不走代理，事务注解不生效；这是最常见的失效场景。' },
      { code: '扣减库存最稳的写法是？', opts: ['先 SELECT 再 UPDATE', 'UPDATE ... SET stock=stock-1 WHERE stock>=1', '在 Redis 里减完再异步写库'], ans: 1, explain: '数据库原子更新 + 条件判断，避免并发超卖；Redis 方案要考虑一致性和回滚。' },
    ],
    recall: [
      ['缓存穿透、击穿、雪崩分别怎么防？', '穿透：布隆过滤器/空值缓存；击穿：热点 key 加互斥锁/逻辑过期；雪崩：TTL 加随机、限流降级、多级缓存。'],
      ['为什么不能把 RPC 调用包进本地事务？', '本地事务只保证数据库连接内的一致性；RPC 成功但本地回滚会造成数据不一致，应该用本地消息表/补偿。'],
    ],
    task: '<ol><li>选一个你负责的读接口，写出缓存 key、TTL、失效策略和降级方案。</li><li>选一个写接口，画出事务边界，标出哪些调用不能放进去。</li><li>交付：两张图 + 一段 200 字说明。</li></ol>',
    ai: '你是 Java 后端面试官。我给你一个缓存 + 事务的设计（粘贴），一次问一个问题：一致性怎么保证、缓存挂了怎么办、事务为什么这样切、重复请求怎么幂等。不要直接给标准答案。',
    visual: vis('缓存管<b>读得快</b>，事务管<b>写得对</b>；两件事不能互相替代', '⚡', '像便利店：货架（缓存）拿得快，但后仓（数据库）才是真账；补货时先改后仓再换货架，别把过期货摆上去。', `
<h4 class="vt">读路径和写路径分开看</h4>
<div class="duo">
  <div class="side a"><h4>📖 读</h4><div class="sr">先查缓存</div><div class="sr">命中直接返回</div><div class="sr">未命中查库并回填</div><div class="sr ok">TTL + 空值缓存兜底</div></div>
  <div class="side b"><h4>✍ 写</h4><div class="sr">先更新数据库</div><div class="sr">再删除缓存</div><div class="sr">事务边界尽量小</div><div class="sr bad">RPC/MQ 不要包进事务</div></div>
</div>
<div class="traps">
  <div class="trap"><code>先删缓存再更库</code><b>脏读窗口</b><span>并发读会把旧值回填</span></div>
  <div class="trap"><code>自调用 @Transactional</code><b>事务失效</b><span>没走代理</span></div>
  <div class="trap ok"><code>唯一键 + 状态机</code><b>幂等</b><span>重复请求只生效一次</span></div>
</div>`, [['读时回填', 'Cache-Aside', 'SWR'], ['过期时间', 'TTL', 'cache-control'], ['一起成功失败', '事务', '原子操作'], ['重复请求只算一次', '幂等', '防抖 + 唯一键']]),
  },

  88: {
    goal: '给一个后端改动设计灰度、开关、数据兼容和回滚预案，能说清出问题时几分钟内怎么退',
    why: 'C 端业务改动最怕“上线才发现”，大厂面试会问发布流程、灰度维度、回滚和故障演练',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>灰度</td><td>先让一小部分用户用新版本，观察指标再逐步放量</td></tr>
<tr><td>Feature Flag</td><td>代码里的开关，不发版就能切新/旧逻辑</td></tr>
<tr><td>双写</td><td>新旧两套逻辑同时写，确认新逻辑稳定后再切读</td></tr>
<tr><td>回滚</td><td>把流量/配置切回旧版本，不等重新发版</td></tr>
<tr><td>爆炸半径</td><td>一次故障最多影响多少用户/订单/金额</td></tr>
</table>
<p><b>结论</b>：灰度不是“发 10% 流量”这么简单，而是<b>可观测、可切换、可回滚、数据兼容</b>四件事一起做。上线前先想清楚：出问题看哪个指标、谁来切、切回去数据怎么办。</p>
<h4>1. 灰度维度</h4>
<ul>
<li>按用户 ID 哈希：稳定分流，同一用户体验一致。</li>
<li>按租户/门店/城市：适合 B 端和本地生活业务。</li>
<li>按请求比例：实现简单，但同一用户可能来回切。</li>
<li>按白名单：内部员工/测试账号先验证。</li>
</ul>
<h4>2. 开关放在哪</h4>
<p>开关放配置中心（Nacos/Apollo），不要写死在代码里；开关要有默认值、过期时间和责任人。新逻辑和旧逻辑都要保留一个版本，确认稳定后再删旧代码。</p>
<h4>3. 数据兼容</h4>
<p>新增字段给默认值；改语义加版本号；删字段先双写观察；数据迁移要可重跑、可回滚，先备份再执行。迁移脚本不要和业务发布绑死。</p>
<h4>4. 回滚预案</h4>
<p>回滚分三层：配置开关（秒级）、流量切走（分钟级）、代码回滚（发版）。监控错误率、RT99、核心业务指标；超过阈值自动或人工回滚。回滚后要核对数据，避免新旧逻辑写坏。</p>
<p><b>面试这样答：</b>我上线前会准备开关、灰度和回滚三层：按用户哈希或租户分流，配置中心控制；监控错误率、RT99 和业务指标，异常先切开关再查原因；数据新增字段给默认值，删改字段先双写观察。回滚不是发版，而是秒级切配置或切流量。</p>`,
    code: {
      file: 'Day88Gray.java', verified: true,
      src: `public class Day88Gray {
    static boolean on(String userId, int percent) {
        int bucket = Math.floorMod(userId.hashCode(), 100);
        return bucket < percent;
    }

    public static void main(String[] args) {
        for (String user : new String[]{"alice", "bob", "carol", "dave", "erin"}) {
            System.out.println(user + " -> " + (on(user, 20) ? "new" : "old"));
        }
        System.out.println("rollback: percent=0，全量回旧版");
        System.out.println("guard: errorRate>1% 或 RT99>800ms -> 自动回滚");
    }
}
`,
      run: 'java Day88Gray.java',
      output: `alice -> old
bob -> new
carol -> new
dave -> old
erin -> new
rollback: percent=0，全量回旧版
guard: errorRate>1% 或 RT99>800ms -> 自动回滚`,
    },
    quiz: [
      { code: '按用户 ID 哈希做灰度，最大的好处是？', opts: ['实现最简单', '同一用户始终落在同一版本', '不需要监控'], ans: 1, explain: '哈希分流稳定，避免同一用户来回切导致体验和数据不一致。' },
      { code: '下面哪一项不属于回滚预案？', opts: ['配置开关切回旧逻辑', '流量切到旧版本', '把错误日志级别调成 DEBUG'], ans: 2, explain: '调日志级别是排查手段，不是回滚；回滚要能恢复业务行为。' },
      { code: '删除一个老字段前，最稳妥的做法是？', opts: ['直接删，前端会适配', '先双写观察，确认无读流量再删', '改字段名但不改内容'], ans: 1, explain: '先双写、观察读流量和报错，确认安全后再删；直接删会破坏老版本。' },
    ],
    recall: [
      ['灰度的四个必备条件是什么？', '可观测、可切换、可回滚、数据兼容。'],
      ['回滚的三层手段是什么？', '配置开关（秒级）、流量切走（分钟级）、代码回滚（发版）。'],
    ],
    task: '<ol><li>给你最近一次后端改动写发布方案：灰度维度、开关、监控指标、回滚步骤。</li><li>列出至少 3 个数据兼容风险和对策。</li><li>交付：一页发布单。</li></ol>',
    ai: '你是发布评审官。我给你一份发布方案（粘贴），一次问一个问题：灰度维度合理吗、指标够不够、回滚要多久、数据怎么兼容。不要直接给答案。',
    visual: vis('灰度不是 10% 流量，是<b>可观测 + 可切换 + 可回滚 + 数据兼容</b>', '🚦', '像新菜试卖：先给老顾客试吃（白名单），再看差评率（监控），不对就立刻下架（回滚），别等整条街都吃坏肚子。', `
<h4 class="vt">发布前检查的 4 道门</h4>
<div class="gates">
  <div class="gt g-in"><b>灰度</b>用户/租户/比例<span>同一用户稳定</span></div>
  <div class="gt g-chk"><b>监控</b>错误率/RT99/业务<span>阈值可回滚</span></div>
  <div class="gt g-safe"><b>回滚</b>开关/流量/代码<span>分钟级</span></div>
  <div class="gt g-safe"><b>数据</b>新增默认/双写<span>可重跑</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 一把梭全量</b>出问题只能发版回滚<br>爆炸半径 = 全部用户</div><div class="box right"><b>✅ 开关 + 灰度</b>先 1% → 10% → 50%<br>指标不对秒级切回</div></div>`, [['小范围先上', '灰度', 'A/B 实验'], ['代码开关', 'Feature Flag', '环境变量'], ['出问题切回', '回滚', 'git revert'], ['影响范围', '爆炸半径', '故障域']]),
  },

  89: {
    goal: '用一张能力矩阵复盘 Q1：哪些后端能力已经能独立交付，哪些还只是看懂，下季度先补什么',
    why: '转型最怕“学了很多但说不清会什么”；复盘和量化是把经历变成简历和面试答案的关键一步',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>能力矩阵</td><td>把能力拆成几项，每项打“能独立/能协作/能看懂”三档</td></tr>
<tr><td>证据</td><td>能证明你会的东西：代码、数据、故障复盘、评审记录</td></tr>
<tr><td>差距</td><td>目标岗位要求减去当前能力，按影响和紧急度排序</td></tr>
<tr><td>STAR</td><td>情境、任务、行动、结果，讲项目时用的结构</td></tr>
<tr><td>可迁移能力</td><td>前端经验里能直接用到后端的部分：性能、体验、工程化、排障</td></tr>
</table>
<p><b>结论</b>：Q1 的目标不是“学完 Java”，而是<b>能独立交付常规后端需求且不闯祸</b>。复盘时每项能力都要有证据；没有证据的“了解”按不会算。</p>
<h4>1. 能力矩阵怎么打分</h4>
<ul>
<li>能独立：能拆需求、写代码、补测试、上线、排障，不需要人兜底。</li>
<li>能协作：能改、能联调，但边界和异常处理需要 review。</li>
<li>能看懂：读得懂代码和文档，还不能独立交付。</li>
</ul>
<h4>2. Q1 应该拿到的证据</h4>
<p>至少 3 个独立交付的后端需求、2 个可量化优化（RT、错误率、缓存命中率）、1 次线上排障复盘、1 份接口契约评审记录。把这些写进项目页和简历，面试时能直接讲。</p>
<h4>3. 下季度优先级</h4>
<p>按“目标岗位高频 + 当前差距大 + 能在业务里练”排序。对 Java 全栈 + AI 应用岗，Q2 优先补 Spring AI、RAG、Agent 工程化和流式多端，不要再花大量时间刷 Java 语法课。</p>
<h4>4. 面试怎么讲 Q1</h4>
<p>用 STAR：情境是前端并入全栈，任务是一个季度内独立交付后端需求；行动是接口契约、索引、缓存、事务、并发、排障逐项练；结果是 3 个需求上线、RT 下降、没有引发故障。最后说下一步补 AI 工程化。</p>
<p><b>面试这样答：</b>我用能力矩阵复盘，每项能力必须有代码、数据或复盘作为证据。Q1 我从只能改前端，到能独立交付常规后端需求：接口契约、索引、缓存、事务、并发和线上排障都走过一遍。下一步不是继续刷语法，而是把 Java 用到 AI 应用的生产链路上。</p>`,
    code: {
      file: 'Day89Review.java', verified: true,
      src: `import java.util.List;

public class Day89Review {
    record Skill(String name, int score, int target) {}

    public static void main(String[] args) {
        List<Skill> skills = List.of(
            new Skill("Java 语法", 75, 80),
            new Skill("Spring Boot", 70, 80),
            new Skill("MySQL", 65, 80),
            new Skill("Redis", 60, 80),
            new Skill("并发", 55, 75),
            new Skill("线上排障", 50, 75));
        int gap = 0;
        for (Skill s : skills) {
            gap += Math.max(0, s.target() - s.score());
            System.out.printf("%-10s %3d / %3d%n", s.name(), s.score(), s.target());
        }
        System.out.println("总差距: " + gap);
        System.out.println("下季度优先补: 并发、线上排障、MySQL");
    }
}
`,
      run: 'java Day89Review.java',
      output: `Java 语法     75 /  80
Spring Boot  70 /  80
MySQL       65 /  80
Redis       60 /  80
并发          55 /  75
线上排障        50 /  75
总差距: 95
下季度优先补: 并发、线上排障、MySQL`,
    },
    quiz: [
      { code: '能力矩阵里“能独立”的标准是什么？', opts: ['看过相关教程', '能拆需求、写代码、补测试、上线和排障', '能背八股'], ans: 1, explain: '独立交付包含完整闭环，不只是看懂或背答案。' },
      { code: '复盘时没有证据的“了解”应该怎么算？', opts: ['算会', '按不会算，先去补证据', '算一半'], ans: 1, explain: '面试和晋升看证据；没有代码、数据或复盘，就还不能算掌握。' },
      { code: 'Q1 之后最不该继续做的是？', opts: ['把 Java 用到真实业务', '继续从第一集刷 Java 语法课', '补线上排障'], ans: 1, explain: '有前端基础的人应快速进入实战；重复刷语法边际收益很低。' },
    ],
    recall: [
      ['Q1 复盘至少要有哪些证据？', '3 个独立交付需求、2 个量化优化、1 次排障复盘、1 份接口契约评审。'],
      ['Q2 的优先目标是什么？', 'Spring AI、企业 RAG、可控 Agent、流式多端，做出一个真实上线的 AI 项目。'],
    ],
    task: '<ol><li>用今天代码的格式给自己 8 项能力打分，每项写一个证据。</li><li>按差距排序，选出 Q2 只打的 3 场战役。</li><li>把 Q1 成果写成 5 行 STAR，更新简历和项目页。</li></ol>',
    ai: '你是职业教练。我给你 Q1 的能力矩阵和证据（粘贴），一次问一个问题：哪项证据最弱、Q2 应该放弃什么、简历怎么写。不要直接给答案。',
    visual: vis('Q1 的验收不是“学完 Java”，是<b>能独立交付且不闯祸</b>', '🧭', '像学开车：不是把交规背完，而是能独自上路、会看后视镜、遇到突发能刹住。', `
<h4 class="vt">能力矩阵：每格都要有证据</h4>
<div class="wk">
  <div class="wd" style="--c:#3ecf8e"><b>能独立</b>拆需求 → 上线<i>3 个后端需求</i></div>
  <div class="wd" style="--c:#f5b94a"><b>能协作</b>能改，边界要 review<i>缓存/事务/并发</i></div>
  <div class="wd" style="--c:#ff6b6b"><b>能看懂</b>读得懂，不能独立<i>JVM/分布式</i></div>
</div>
<h4 class="vt">Q2 只打三场仗</h4>
<div class="steps">
  <div class="st"><b>1</b><span>Spring AI + RAG 上线</span></div>
  <div class="st"><b>2</b><span>可控 Agent + 工具权限</span></div>
  <div class="st ok"><b>3</b><span>多端流式 + 量化数据</span></div>
</div>`, [['能力打分表', 'skill matrix', '-'], ['能证明的材料', 'evidence', '测试/监控'], ['讲项目结构', 'STAR', '-'], ['下季度重点', 'priority', 'roadmap']]),
  },

  169: {
    goal: '用状态机约束 Agent 的合法流转，用幂等键挡住重复执行，说清为什么这两件事是 Agent 平台的底座',
    why: 'Agent 长任务会崩溃、重试、人工审批；没有状态机和幂等，恢复时就会重复发券、重复扣款',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>状态机</td><td>把任务状态和允许的流转写死，非法流转直接拒绝</td></tr>
<tr><td>幂等键</td><td>一次业务动作的唯一标识，重复执行只生效一次</td></tr>
<tr><td>租约</td><td>Worker 领取任务后的有效期，过期可被其他 Worker 接管</td></tr>
<tr><td>事件日志</td><td>每次状态变化都追加一条记录，可回放、可审计</td></tr>
</table>
<p><b>结论</b>：Agent 的平台能力不是 Prompt，而是<b>状态、幂等、租约、事件</b>。模型可以不确定，但任务状态必须确定。</p>
<h4>1. 状态怎么设计</h4>
<p>最小集合：PENDING → RUNNING → WAITING_HUMAN → SUCCEEDED / FAILED / CANCELLED。每个状态只允许有限出口；终态不能再回到运行态。状态变化用数据库条件更新，例如 <code>UPDATE run SET state='RUNNING' WHERE id=? AND state='PENDING'</code>，影响行数为 0 说明被别人抢了。</p>
<h4>2. 幂等键怎么放</h4>
<p>一次 Run 的某个副作用（发券、退款、发消息）用 <code>runId:action</code> 作为唯一键，写进业务表唯一索引。重复执行时插入冲突，直接返回第一次结果。不要用“先查再插”，并发下会双写。</p>
<h4>3. 租约和恢复</h4>
<p>Worker 领取任务时写 <code>leased_until</code>，心跳续租；崩溃后租约过期，其他 Worker 接管。接管后先读事件日志，从最后一个成功步骤继续，已完成的副作用靠幂等键跳过。</p>
<h4>4. 事件日志</h4>
<p>每次状态变化写 <code>run_event(run_id, seq, type, payload, created_at)</code>，按 seq 回放。前端展示进度、排障、审计都靠它。</p>
<p><b>面试这样答：</b>Agent 长任务用状态机约束合法流转，数据库条件更新保证只有一个 Worker 能抢到；副作用用 runId:action 做幂等键，唯一索引挡住重复执行；Worker 用租约和心跳，崩溃后其他 Worker 接管；所有状态变化写事件日志，支持回放和审计。</p>`,
    code: {
      file: 'Day169State.java', verified: true,
      src: `import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

public class Day169State {
    enum State { PENDING, RUNNING, WAITING_HUMAN, SUCCEEDED, FAILED, CANCELLED }

    static Map<State, Set<State>> ALLOWED = Map.of(
        State.PENDING, Set.of(State.RUNNING, State.CANCELLED),
        State.RUNNING, Set.of(State.WAITING_HUMAN, State.SUCCEEDED, State.FAILED, State.CANCELLED),
        State.WAITING_HUMAN, Set.of(State.RUNNING, State.CANCELLED),
        State.SUCCEEDED, Set.of(),
        State.FAILED, Set.of(),
        State.CANCELLED, Set.of());

    static State move(State from, State to) {
        if (!ALLOWED.get(from).contains(to)) throw new IllegalStateException(from + " -> " + to + " 不允许");
        return to;
    }

    public static void main(String[] args) {
        State state = State.PENDING;
        for (State to : List.of(State.RUNNING, State.WAITING_HUMAN, State.RUNNING, State.SUCCEEDED)) {
            state = move(state, to);
            System.out.println("state=" + state);
        }
        try {
            move(State.SUCCEEDED, State.RUNNING);
        } catch (IllegalStateException e) {
            System.out.println("reject: " + e.getMessage());
        }
        Set<String> done = new HashSet<>();
        System.out.println("idempotent first=" + done.add("run-1024:send-coupon"));
        System.out.println("idempotent second=" + done.add("run-1024:send-coupon"));
    }
}
`,
      run: 'java Day169State.java',
      output: `state=RUNNING
state=WAITING_HUMAN
state=RUNNING
state=SUCCEEDED
reject: SUCCEEDED -> RUNNING 不允许
idempotent first=true
idempotent second=false`,
    },
    quiz: [
      { code: '两个 Worker 同时抢同一个 PENDING 任务，最稳的防重是？', opts: ['先查状态再更新', '数据库条件更新 WHERE state=PENDING', '在内存里加锁'], ans: 1, explain: '条件更新是原子操作，影响行数为 0 就说明没抢到；先查再改有并发窗口。' },
      { code: '幂等键推荐怎么设计？', opts: ['用随机 UUID，每次请求都新生成', '用 runId:action，稳定标识一次副作用', '用用户 ID 就够了'], ans: 1, explain: '幂等键要稳定标识同一次业务动作；随机 UUID 每次都不同，挡不住重复。' },
      { code: 'Worker 崩溃后，任务靠什么被其他 Worker 接管？', opts: ['人工重启', '租约过期 + 心跳', '把所有任务改成同步'], ans: 1, explain: '租约到期后其他 Worker 可以领取；心跳用于续租和判断存活。' },
    ],
    recall: [
      ['Agent 任务状态机最小集合是什么？', 'PENDING、RUNNING、WAITING_HUMAN、SUCCEEDED、FAILED、CANCELLED；终态不可回到运行态。'],
      ['幂等键和租约分别解决什么问题？', '幂等键防重复副作用；租约解决 Worker 崩溃后的任务接管。'],
    ],
    task: '<ol><li>画一个你熟悉的业务任务状态机，标出所有合法流转。</li><li>给一个有副作用的步骤设计幂等键和唯一索引。</li><li>写一段伪代码：Worker 崩溃后如何接管并跳过已完成步骤。</li></ol>',
    ai: '你是 Agent 平台面试官。我给你一个任务状态机和幂等设计（粘贴），一次问一个问题：非法流转怎么防、Worker 崩溃怎么接管、重复副作用怎么挡。不要直接给答案。',
    visual: vis('模型可以不确定，<b>任务状态必须确定</b>；副作用必须有幂等键', '🧩', '像快递分拣：包裹只能按“待分拣→运输中→派送中→签收”走，不能从签收倒回运输；同一个运单号不会重复派送。', `
<h4 class="vt">一条 Run 的合法流转</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#8b91a5">⏳</div><b>PENDING</b><span>等待 Worker</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">▶</div><b>RUNNING</b><span>执行中</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">✋</div><b>WAITING</b><span>等人工审批</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">✅</div><b>SUCCEEDED</b><span>终态</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 先查再改</b>两个 Worker 同时查到 PENDING<br>都执行，重复发券</div><div class="box right"><b>✅ 条件更新 + 唯一键</b>UPDATE ... WHERE state=PENDING<br>幂等键挡住重复副作用</div></div>`, [['任务状态', 'Run State', '订单状态'], ['唯一业务标识', '幂等键', 'requestId'], ['领取有效期', '租约 lease', '锁的 TTL'], ['状态变化记录', 'event log', '操作日志']]),
  },

  170: {
    goal: '把工具按只读、写入、危险分级，危险工具必须人工确认，并留下审计日志',
    why: 'Agent 越权是生产事故的高发区；面试会问“模型要退款/改地址，你怎么保证它不能乱来”',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>工具分级</td><td>按副作用和风险把工具分成只读、写入、危险三档</td></tr>
<tr><td>人工确认</td><td>危险操作暂停，等用户/管理员点确认后再执行</td></tr>
<tr><td>审计日志</td><td>记录谁、什么时候、用什么参数调用了哪个工具</td></tr>
<tr><td>最小权限</td><td>Agent 只拿到完成当前任务所需的最小工具集</td></tr>
<tr><td>参数校验</td><td>工具入参用 Schema 校验，挡住模型编造的错误参数</td></tr>
</table>
<p><b>结论</b>：工具不是越多越好，而是<b>按任务授权</b>。只读直接跑，写入记审计，危险必须人确认；模型不能自己给自己扩权。</p>
<h4>1. 三档怎么分</h4>
<ul>
<li>只读：查订单、查权益、查门店；可自动执行，但要限流和脱敏。</li>
<li>写入：改地址、加备注、创建工单；执行前校验参数，执行后记审计。</li>
<li>危险：退款、扣款、发券、删除数据；必须人工确认，且要有二次校验（金额、用户、频次）。</li>
</ul>
<h4>2. 确认流程</h4>
<p>Agent 返回 <code>WAITING_HUMAN</code> 和待确认参数，前端展示“将退款 129 元给用户 A”，用户点确认后写入审批记录，再恢复执行。确认记录要包含操作人、时间、参数哈希，防篡改。</p>
<h4>3. 审计与限流</h4>
<p>每次工具调用记录 tool、args、runId、userId、结果、耗时；敏感参数脱敏。按用户/租户限流，危险工具单独配额。</p>
<h4>4. 工具权限不要靠 Prompt</h4>
<p>Prompt 里写“不要退款”没有约束力；权限必须在代码层判断。模型只能选择工具，不能决定自己有没有权限。</p>
<p><b>面试这样答：</b>我把工具分只读、写入、危险三级：只读自动执行，写入记审计，危险暂停等人工确认。权限判断在代码层，不靠 Prompt；参数用 Schema 校验，调用记审计和限流。这样模型再聪明也不能越权退款。</p>`,
    code: {
      file: 'Day170Tools.java', verified: true,
      src: `import java.util.List;

public class Day170Tools {
    enum Level { READ_ONLY, WRITE, DANGEROUS }
    record Tool(String name, Level level) {}

    static String call(Tool tool, boolean approved) {
        if (tool.level() == Level.DANGEROUS && !approved) return "PAUSED: " + tool.name() + " 需要人工确认";
        return "OK: " + tool.name();
    }

    public static void main(String[] args) {
        var tools = List.of(
            new Tool("queryOrder", Level.READ_ONLY),
            new Tool("updateAddress", Level.WRITE),
            new Tool("refund", Level.DANGEROUS));
        for (Tool tool : tools) System.out.println(call(tool, false));
        System.out.println(call(tools.get(2), true));
        System.out.println("audit: queryOrder,updateAddress,refund");
    }
}
`,
      run: 'java Day170Tools.java',
      output: `OK: queryOrder
OK: updateAddress
PAUSED: refund 需要人工确认
OK: refund
audit: queryOrder,updateAddress,refund`,
    },
    quiz: [
      { code: '退款工具应该分到哪一级？', opts: ['只读', '写入', '危险，必须人工确认'], ans: 2, explain: '退款有资金副作用，必须人工确认并二次校验。' },
      { code: '工具权限最可靠的实现位置是？', opts: ['Prompt 里写“不要退款”', '代码层的权限判断', '前端隐藏按钮'], ans: 1, explain: 'Prompt 和前端都能被绕过，权限必须在服务端代码层。' },
      { code: '审计日志最应该记录什么？', opts: ['只记成功', '工具、参数、调用人、结果、耗时', '只记 token 数'], ans: 1, explain: '审计要能还原谁在什么时候用什么参数做了什么，成功失败都要记。' },
    ],
    recall: [
      ['工具三档分级分别怎么处理？', '只读自动执行；写入校验参数并记审计；危险暂停等人工确认。'],
      ['为什么工具权限不能写在 Prompt 里？', 'Prompt 没有强制约束力，模型可以被诱导绕过；权限必须在代码层判断。'],
    ],
    task: '<ol><li>列出你业务里 5 个可被 AI 调用的工具，按三档分级。</li><li>给危险工具写确认页文案和二次校验规则。</li><li>设计审计日志表字段。</li></ol>',
    ai: '你是 Agent 安全面试官。我给你一组工具清单（粘贴），一次问一个问题：哪些必须人工确认、参数怎么校验、审计怎么记、如何防提示注入越权。不要直接给答案。',
    visual: vis('工具按<b>副作用</b>分级：只读直接跑，写入记审计，危险必须人确认', '🔐', '像公司门禁：普通区域刷卡就进（只读），财务室要登记（写入），金库要两个人同时在场（危险）。', `
<h4 class="vt">三档工具，三种处理</h4>
<div class="gates">
  <div class="gt g-in"><b>只读</b>查订单/权益<span>自动 + 限流</span></div>
  <div class="gt g-chk"><b>写入</b>改地址/建工单<span>校验 + 审计</span></div>
  <div class="gt g-safe"><b>危险</b>退款/扣款<span>人工确认 + 二次校验</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 靠 Prompt 约束</b>“请不要退款”<br>一句注入就绕过</div><div class="box right"><b>✅ 代码层权限 + 审计</b>模型只能选工具<br>能不能跑由代码决定</div></div>`, [['工具分级', 'tool level', '权限角色'], ['人工确认', 'HITL', '二次弹窗'], ['操作记录', 'audit log', '埋点日志'], ['最小权限', 'least privilege', '按需授权']]),
  },

  171: {
    goal: '给工具调用设计超时、重试、预算和熔断，能说清什么错误该重试、什么时候必须停',
    why: 'Agent 调模型和工具都会慢、会失败；没有超时和预算，一次任务能把成本烧穿',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>超时</td><td>一次调用最多等多久，超过就放弃</td></tr>
<tr><td>重试</td><td>失败后再试，只对可重试错误有效</td></tr>
<tr><td>指数退避</td><td>每次重试间隔翻倍，再加随机抖动，避免同时打爆下游</td></tr>
<tr><td>预算</td><td>一次任务允许花的 token/金额/步数上限</td></tr>
<tr><td>熔断</td><td>下游连续失败时直接拒绝，给它恢复时间</td></tr>
</table>
<p><b>结论</b>：重试不是万能药。只对<b>超时、限流、5xx</b> 重试；4xx、参数错误、权限拒绝不要重试。每次重试都要计入预算，超预算就停。</p>
<h4>1. 错误分类</h4>
<ul>
<li>可重试：网络超时、连接重置、429、502/503/504。</li>
<li>不可重试：400 参数错、401/403 权限、404 不存在、业务规则拒绝。</li>
<li>不确定：超时但下游可能已执行；必须靠幂等键，不能盲目重试。</li>
</ul>
<h4>2. 退避策略</h4>
<p>第 n 次重试等待 <code>base × 2^n + random(0, jitter)</code>，例如 100ms、200ms、400ms，加 0~100ms 抖动。设置最大次数和最大总时长，避免无限重试。</p>
<h4>3. 预算和熔断</h4>
<p>一次 Run 设 token 预算、金额预算、步数预算；每步扣减，低于阈值停止并返回已有结果。下游连续失败触发熔断，半开探测恢复。</p>
<h4>4. 取消传播</h4>
<p>用户点停止后，取消信号要传到模型请求和工具执行；工具内部要检查中断标志，释放资源。否则前端停了，后端还在烧钱。</p>
<p><b>面试这样答：</b>我只对超时、限流和 5xx 重试，4xx 和业务拒绝不重试；退避用指数加抖动，设最大次数和总时长。一次 Run 有 token、金额、步数预算，超了就停并返回已有结果。用户取消要传到上游请求和工具，避免后台继续烧钱。</p>`,
    code: {
      file: 'Day171Retry.java', verified: true,
      src: `public class Day171Retry {
    static int calls = 0;

    static String flaky() {
        calls++;
        if (calls < 3) throw new RuntimeException("timeout");
        return "ok";
    }

    public static void main(String[] args) {
        int maxAttempts = 4, budget = 100, used = 0;
        String result = "failed";
        for (int i = 1; i <= maxAttempts; i++) {
            used += 10;
            try {
                result = flaky();
                System.out.println("attempt " + i + " -> " + result);
                break;
            } catch (RuntimeException e) {
                System.out.println("attempt " + i + " -> " + e.getMessage() + ", used=" + used);
            }
            if (used >= budget) {
                System.out.println("budget exhausted");
                break;
            }
        }
        System.out.println("final=" + result + ", attempts=" + calls);
    }
}
`,
      run: 'java Day171Retry.java',
      output: `attempt 1 -> timeout, used=10
attempt 2 -> timeout, used=20
attempt 3 -> ok
final=ok, attempts=3`,
    },
    quiz: [
      { code: '下面哪种错误最适合重试？', opts: ['400 参数错误', '503 下游暂时不可用', '403 无权限'], ans: 1, explain: '503 是暂时性故障，可退避重试；400/403 重试也不会成功。' },
      { code: '指数退避为什么要加随机抖动？', opts: ['让日志好看', '避免大量客户端同时重试打爆下游', '减少 token'], ans: 1, explain: '抖动打散重试时间，防止惊群。' },
      { code: '超时但下游可能已执行，正确做法是？', opts: ['直接重试', '用幂等键确认后再重试', '忽略不管'], ans: 1, explain: '超时结果不确定，必须靠幂等键避免重复副作用。' },
    ],
    recall: [
      ['哪些错误可以重试，哪些不能？', '超时、429、5xx 可重试；400、401/403、404、业务拒绝不重试。'],
      ['一次 Agent Run 应该设哪些预算？', 'token 预算、金额预算、步数预算，外加最大总时长。'],
    ],
    task: '<ol><li>给你负责的一个下游调用画错误分类表：可重试/不可重试/不确定。</li><li>写一个退避策略：最大次数、间隔、抖动、总超时。</li><li>给一次 AI 任务设 token 和金额预算，写出超预算后的降级。</li></ol>',
    ai: '你是稳定性面试官。我给你一个下游调用和重试策略（粘贴），一次问一个问题：哪些错误该重试、退避怎么算、预算怎么设、超时后怎么防重复。不要直接给答案。',
    visual: vis('只对<b>可重试错误</b>退避重试；每次重试都算预算，超了就停', '⏱', '像打电话：占线可以等一会儿再拨（超时/5xx），号码错了再拨一百次也没用（4xx）；话费有上限，打完就停。', `
<h4 class="vt">一次调用的决策顺序</h4>
<div class="steps">
  <div class="st"><b>1</b><span>超时？→ 可重试，但先看幂等</span></div>
  <div class="st"><b>2</b><span>429/5xx？→ 指数退避 + 抖动</span></div>
  <div class="st"><b>3</b><span>4xx/业务拒绝？→ 不重试，直接返回</span></div>
  <div class="st"><b>4</b><span>预算耗尽/熔断？→ 停，返回已有结果</span></div>
  <div class="st ok"><b>5</b><span>用户取消？→ 取消传播到上游</span></div>
</div>`, [['最多等多久', 'timeout', '请求超时'], ['再试一次', 'retry', '重试按钮'], ['越等越久', 'exponential backoff', '轮询退避'], ['花多少上限', 'budget', '预算'], ['下游挂了先别打', 'circuit breaker', '熔断']]),
  },

  172: {
    goal: '用 Trace/Span 还原一次 Agent Run 的调用树，能回答“它为什么这么做、时间花在哪、花了多少 token”',
    why: 'Agent 出问题最难排查；大厂面试会问可观测性、Trace 链路、成本归因和回放',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Trace</td><td>一次完整请求的调用链，包含多个 Span</td></tr>
<tr><td>Span</td><td>链路里的一个操作：一次模型调用、一次工具调用</td></tr>
<tr><td>parent</td><td>父子关系，决定调用树结构</td></tr>
<tr><td>属性</td><td>模型名、token 数、工具名、耗时、错误码</td></tr>
<tr><td>回放</td><td>按事件顺序重现一次 Run，排查“为什么这么做”</td></tr>
</table>
<p><b>结论</b>：可观测性不是“多打日志”，而是<b>结构化 Trace + 指标 + 事件回放</b>。每个模型/工具调用都要有 Span，能按 Run ID 串起来。</p>
<h4>1. 一次 Run 的调用树</h4>
<pre>run (1200ms)
├── llm.plan (400ms, 800 tok)
├── tool.queryOrder (120ms)
└── llm.answer (650ms, 1200 tok)</pre>
<p>根 Span 记录总耗时；子 Span 记录每步输入输出摘要、token、错误。注意父子耗时不能简单相加，根 Span 是端到端时间。</p>
<h4>2. 要记哪些属性</h4>
<p>模型名、prompt 版本、输入/输出 token、工具名、参数摘要、结果状态、错误码、重试次数、租户/用户 ID（脱敏）。敏感字段不进 Trace。</p>
<h4>3. 指标和告警</h4>
<p>按模型/工具/租户聚合：QPS、错误率、P95 延迟、token 成本、缓存命中率。错误率或成本突增触发告警。</p>
<h4>4. 回放</h4>
<p>事件日志按 seq 回放，前端展示每一步的决策和结果；复现问题时不需要重新调模型。回放要脱敏，权限受控。</p>
<p><b>面试这样答：</b>我用 Trace/Span 串一次 Run 的所有模型和工具调用，记录模型、token、耗时、工具参数摘要和错误；按 Run ID 能看完整调用树。指标按模型/工具/租户聚合，成本突增能告警；事件日志支持回放，排查“它为什么这么做”。</p>`,
    code: {
      file: 'Day172Trace.java', verified: true,
      src: `import java.util.List;

public class Day172Trace {
    record Span(String id, String parent, String name, int ms, int tokens) {}

    public static void main(String[] args) {
        var spans = List.of(
            new Span("s1", null, "run", 1200, 0),
            new Span("s2", "s1", "llm.plan", 400, 800),
            new Span("s3", "s1", "tool.queryOrder", 120, 0),
            new Span("s4", "s1", "llm.answer", 650, 1200));
        int tokens = 0;
        for (Span span : spans) {
            System.out.println((span.parent() == null ? "" : "  ") + span.name() + " " + span.ms() + "ms " + span.tokens() + "tok");
            tokens += span.tokens();
        }
        System.out.println("trace total=1200ms, tokens=" + tokens);
        System.out.println("replay: s1 -> s2 -> s3 -> s4");
    }
}
`,
      run: 'java Day172Trace.java',
      output: `run 1200ms 0tok
  llm.plan 400ms 800tok
  tool.queryOrder 120ms 0tok
  llm.answer 650ms 1200tok
trace total=1200ms, tokens=2000
replay: s1 -> s2 -> s3 -> s4`,
    },
    quiz: [
      { code: 'Trace 和 Span 的关系是？', opts: ['一个 Trace 包含多个 Span', '一个 Span 包含多个 Trace', '两者一样'], ans: 0, explain: 'Trace 是一次完整调用链，Span 是链路上的单个操作。' },
      { code: '下面哪个最适合放进 Span 属性？', opts: ['用户完整手机号', '模型名、token 数、耗时、错误码', '数据库密码'], ans: 1, explain: '属性用于排障和成本分析，敏感信息要脱敏或不记录。' },
      { code: 'Agent “为什么这么做”最适合用什么还原？', opts: ['只看最终答案', '按事件日志回放每一步决策', '重启服务'], ans: 1, explain: '事件日志按序回放能看到规划、工具选择和结果，定位决策问题。' },
    ],
    recall: [
      ['一次 Agent Run 的 Trace 至少记录什么？', '根 Span 总耗时；每次模型/工具调用的名称、耗时、token、参数摘要、错误。'],
      ['Trace 为什么要脱敏？', 'Trace 会存输入输出和用户信息，泄漏会被越权查看；敏感字段必须脱敏并控制权限。'],
    ],
    task: '<ol><li>给你的一次 AI 调用画调用树，标出每个 Span 的耗时和 token。</li><li>列出 8 个要记录的属性，标出哪些需要脱敏。</li><li>设计 3 个告警：错误率、P95 延迟、单次成本。</li></ol>',
    ai: '你是可观测性面试官。我给你一次 Agent Run 的调用树（粘贴），一次问一个问题：怎么定位慢、怎么归因成本、怎么回放决策、哪些字段要脱敏。不要直接给答案。',
    visual: vis('可观测性 = <b>Trace 串链路 + 指标看趋势 + 事件能回放</b>', '🔎', '像外卖轨迹：不是只看“已送达”，而是能看到骑手取餐、到店、路上、进小区每一步，超时才知道卡在哪。', `
<h4 class="vt">一次 Run 的调用树</h4>
<div class="tree">
  <div class="tn top">run · 1200ms<i>根 Span，端到端</i></div>
  <div class="tk">
    <div class="tn">llm.plan<i>400ms · 800 tok</i></div>
    <div class="tn">tool.queryOrder<i>120ms</i></div>
    <div class="tn">llm.answer<i>650ms · 1200 tok</i></div>
  </div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 只打零散日志</b>没法串一次 Run<br>成本归因不清</div><div class="box right"><b>✅ Trace + 指标 + 回放</b>按 Run ID 串起来<br>每一步可解释</div></div>`, [['完整调用链', 'Trace', '请求链路'], ['链路上的操作', 'Span', '打点'], ['按顺序重现', 'replay', '回放'], ['按维度聚合', 'metrics', '监控大盘']]),
  },

  173: {
    goal: '用 Golden Dataset 和规则断言评测 Agent，输出任务成功率、工具准确率，并接进 CI 防回归',
    why: '改 Prompt、换模型都可能让 Agent 变差；大厂 AI 岗必问“你怎么证明优化有效”',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Golden Dataset</td><td>一批人工确认过的问题、标准答案和应调用工具</td></tr>
<tr><td>任务成功率</td><td>最终结果正确的比例</td></tr>
<tr><td>工具准确率</td><td>该调用工具时调了、不该调时没调的比例</td></tr>
<tr><td>轨迹评测</td><td>不只看答案，还看步骤、工具选择和参数</td></tr>
<tr><td>LLM-as-Judge</td><td>用另一个模型按 rubric 打分，适合开放式答案</td></tr>
</table>
<p><b>结论</b>：Agent 评测要<b>规则优先、模型打分兜底、人工抽查校准</b>。每次改 Prompt/模型/工具都跑同一套集，指标下降就拦住。</p>
<h4>1. 评测集怎么建</h4>
<p>从真实线上问题抽样，覆盖成功、需要澄清、应拒绝三类；每题写清输入、期望结果、允许的工具、禁止的动作。先 30~50 题，稳定后扩到 100~300 题。</p>
<h4>2. 指标</h4>
<ul>
<li>任务成功率：最终答案/状态是否正确。</li>
<li>工具准确率：该用工具时用了，不该用时没乱调。</li>
<li>轨迹评分：步骤是否最短、参数是否正确、有没有重复调用。</li>
<li>成本/延迟：平均 token、P95 耗时，作为约束指标。</li>
</ul>
<h4>3. CI 回归</h4>
<p>PR 里改了 Prompt、模型配置、工具定义就触发评测；成功率下降超过阈值（例如 5%）CI 失败。报告附失败用例和 diff，方便定位。</p>
<h4>4. LLM-as-Judge 的坑</h4>
<p>裁判模型有偏好，评分标准要写细；关键用例用规则断言，模型打分只做辅助；定期人工抽查，防止裁判和被测模型一起跑偏。</p>
<p><b>面试这样答：</b>我建 Golden Dataset，覆盖成功、澄清、拒绝三类；规则断言优先，开放式答案用 LLM-as-Judge，再人工抽查校准。指标看任务成功率、工具准确率、轨迹、成本和延迟；每次改 Prompt 或模型都跑同一套集，下降超过阈值 CI 失败。</p>`,
    code: {
      file: 'Day173Eval.java', verified: true,
      src: `import java.util.List;

public class Day173Eval {
    record Case(String id, boolean success, boolean rightTool) {}

    public static void main(String[] args) {
        var cases = List.of(
            new Case("c1", true, true),
            new Case("c2", true, false),
            new Case("c3", false, true),
            new Case("c4", true, true),
            new Case("c5", false, false));
        long ok = cases.stream().filter(Case::success).count();
        long tool = cases.stream().filter(Case::rightTool).count();
        System.out.printf("task success: %d/%d = %.0f%%%n", ok, cases.size(), ok * 100.0 / cases.size());
        System.out.printf("tool accuracy: %d/%d = %.0f%%%n", tool, cases.size(), tool * 100.0 / cases.size());
        System.out.println("failed cases: c3,c5 -> 进回归集");
    }
}
`,
      run: 'java Day173Eval.java',
      output: `task success: 3/5 = 60%
tool accuracy: 3/5 = 60%
failed cases: c3,c5 -> 进回归集`,
    },
    quiz: [
      { code: 'Agent 评测为什么要看轨迹而不只看最终答案？', opts: ['轨迹更好看', '答案对但步骤可能越权/重复调用/成本高', '最终答案无法保存'], ans: 1, explain: '轨迹能发现工具乱调、步骤冗余、越权等最终答案看不出的问题。' },
      { code: 'CI 里评测成功率下降多少适合拦住？', opts: ['任何下降都拦', '按业务设阈值，例如 5%', '下降 50% 才拦'], ans: 1, explain: '阈值按业务容忍度设；5% 是常见起点，关键业务可以更严。' },
      { code: 'LLM-as-Judge 最需要注意什么？', opts: ['裁判模型越大越好', '评分标准要细，并人工抽查校准', '完全替代人工'], ans: 1, explain: '裁判有偏好，必须细化 rubric 并人工抽查，不能完全替代规则和人工。' },
    ],
    recall: [
      ['Agent 评测集至少覆盖哪三类？', '成功完成、需要澄清、应该拒绝。'],
      ['为什么评测要进 CI？', '改 Prompt/模型/工具都可能回归；CI 用同一套集自动拦住下降。'],
    ],
    task: '<ol><li>为你的 AI 功能写 10 条评测用例：输入、期望结果、允许工具、禁止动作。</li><li>选 3 个指标，写出计算方式和阈值。</li><li>设计一张 CI 报告样例。</li></ol>',
    ai: '你是 AI 评测面试官。我给你一个 Agent 功能和评测集（粘贴），一次问一个问题：指标怎么定、轨迹怎么评、LLM-as-Judge 怎么校准、怎么接 CI。不要直接给答案。',
    visual: vis('Agent 评测要<b>规则优先、模型打分兜底、人工抽查校准</b>', '🧪', '像餐厅试菜：先看有没有异物（规则），再请美食家打分（模型），最后店长抽查（人工），不能只信一个人。', `
<h4 class="vt">三层评测</h4>
<div class="gates">
  <div class="gt g-in"><b>规则</b>JSON/Schema/工具<span>确定性最高</span></div>
  <div class="gt g-chk"><b>模型</b>LLM-as-Judge<span>开放式答案</span></div>
  <div class="gt g-safe"><b>人工</b>抽查校准<span>防裁判跑偏</span></div>
</div>
<div class="traps">
  <div class="trap"><code>只看最终答案</code><b>漏掉越权</b><span>工具乱调看不出来</span></div>
  <div class="trap"><code>评测集太小</code><b>指标不稳</b><span>30 题起步</span></div>
  <div class="trap ok"><code>进 CI</code><b>防回归</b><span>下降 5% 拦住</span></div>
</div>`, [['标准题库', 'Golden Dataset', '测试用例集'], ['最终对不对', 'task success', '通过率'], ['工具用得对不对', 'tool accuracy', '接口断言'], ['模型当裁判', 'LLM-as-Judge', 'Code Review']]),
  },

  264: {
    goal: '把 App 原生能力（语音、LBS、扫码、支付）封装成 Agent 可调用的端侧工具，处理权限、超时、降级和多端差异',
    why: '这是你相对纯后端/纯算法候选人的差异点：既懂 C 端多端体验，又能把原生能力接进 Agent',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>JSBridge</td><td>H5/小程序与原生 App 互相调用的通道，通常用 postMessage/URL Scheme</td></tr>
<tr><td>端侧工具</td><td>把原生能力包装成 Agent 能调用的 tool，有 schema、权限和超时</td></tr>
<tr><td>权限分级</td><td>定位/扫码可自动，支付/删除必须用户确认</td></tr>
<tr><td>降级</td><td>Bridge 不可用时退回普通 UI 或提示用户手动操作</td></tr>
<tr><td>协议版本</td><td>端侧工具的参数和返回结构要版本化，老 App 不崩</td></tr>
</table>
<p><b>结论</b>：端侧工具不是“调个 Bridge 就完了”，而是<b>Schema + 权限 + 超时 + 降级 + 多端兼容</b>。模型只负责选工具，能不能执行由端上代码决定。</p>
<h4>1. 工具怎么定义</h4>
<p>每个工具写清 name、description、JSON Schema 参数、权限级别、超时、返回结构。例如 <code>pay</code> 需要 amount、orderId，权限 dangerous；<code>getLocation</code> 只读，超时 3 秒。</p>
<h4>2. 通信模型</h4>
<p>H5 调原生：<code>window.webkit.messageHandlers.xxx.postMessage</code>（iOS）、<code>window.android.xxx</code>（Android）、小程序 <code>wx.miniProgram.postMessage</code>。统一封装成 Promise，带 requestId、超时和错误码。</p>
<h4>3. 权限与确认</h4>
<p>支付、扣款、删除必须弹原生确认页，展示金额/对象/后果；用户确认后带一次性 token 调 Bridge，服务端二次校验。不要只靠 H5 弹窗。</p>
<h4>4. 超时与降级</h4>
<p>Bridge 可能不回调：设置超时，超时后返回 FALLBACK，前端展示手动操作入口。弱网、老版本 App、权限被拒都要有降级文案。</p>
<h4>5. Generative UI</h4>
<p>模型下发结构化 Schema（卡片类型、字段、按钮 action），前端用白名单组件渲染；不要下发 HTML/JS，防 XSS。卡片按钮再触发端侧工具，形成“一句话直达服务”。</p>
<p><b>面试这样答：</b>我把原生能力封装成端侧工具，每个工具有 JSON Schema、权限级别、超时和返回结构；只读工具自动执行，支付等危险工具走原生确认页和一次性 token。Bridge 超时或老版本不支持时降级到手动 UI。Generative UI 只渲染白名单 Schema，不下发 HTML，防 XSS。</p>`,
    code: {
      file: 'Day264Bridge.mjs', verified: true,
      src: `// 把 App 原生能力包装成 Agent 端侧工具：schema + 权限 + 超时 + 降级
const bridge = {
  async call(method, params, timeoutMs = 50) {
    const table = {
      getLocation: () => ({ lat: 31.23, lng: 121.47 }),
      scanCode: () => ({ code: "ORDER-1024" }),
      pay: () => ({ ok: true, tradeNo: "T20261217" }),
      speak: (p) => ({ text: p.text }),
    };
    if (!table[method]) throw new Error("UNKNOWN_METHOD");
    return Promise.race([
      Promise.resolve(table[method](params)),
      new Promise((_, reject) => setTimeout(() => reject(new Error("TIMEOUT")), timeoutMs)),
    ]);
  },
};

const tools = [
  { name: "getLocation", level: "read", schema: { type: "object", properties: {} } },
  { name: "scanCode", level: "read", schema: { type: "object", properties: {} } },
  { name: "pay", level: "dangerous", schema: { type: "object", properties: { amount: { type: "number" } } } },
];

async function invoke(tool, params, userApproved) {
  if (tool.level === "dangerous" && !userApproved) return { status: "WAITING_HUMAN", tool: tool.name };
  try {
    return { status: "OK", tool: tool.name, data: await bridge.call(tool.name, params) };
  } catch (e) {
    return { status: "FALLBACK", tool: tool.name, reason: e.message };
  }
}

(async () => {
  console.log(tools.map(t => t.name + ":" + t.level).join(", "));
  console.log(JSON.stringify(await invoke(tools[0], {})));
  console.log(JSON.stringify(await invoke(tools[2], { amount: 129 }, false)));
  console.log(JSON.stringify(await invoke(tools[2], { amount: 129 }, true)));
  console.log(JSON.stringify(await invoke({ name: "speak", level: "read" }, { text: "好的" })));
})();
`,
      run: 'node Day264Bridge.mjs',
      output: `getLocation:read, scanCode:read, pay:dangerous
{"status":"OK","tool":"getLocation","data":{"lat":31.23,"lng":121.47}}
{"status":"WAITING_HUMAN","tool":"pay"}
{"status":"OK","tool":"pay","data":{"ok":true,"tradeNo":"T20261217"}}
{"status":"OK","tool":"speak","data":{"text":"好的"}}`,
    },
    quiz: [
      { code: '支付工具应该怎么处理？', opts: ['和定位一样自动执行', '标记 dangerous，走原生确认页和一次性 token', '只在前端弹窗'], ans: 1, explain: '支付有资金风险，必须原生确认 + 服务端二次校验，不能只靠 H5。' },
      { code: 'Bridge 超时没有回调，最合适的处理是？', opts: ['一直等', '返回 FALLBACK 并提供手动操作入口', '直接崩溃'], ans: 1, explain: '端上必须有超时和降级，不能让用户卡死。' },
      { code: 'Generative UI 最安全的下发方式是？', opts: ['下发 HTML/JS', '下发白名单结构化 Schema，由前端组件渲染', '让模型直接操作 DOM'], ans: 1, explain: 'HTML/JS 有 XSS 风险；白名单 Schema 渲染可控。' },
    ],
    recall: [
      ['端侧工具五件套是什么？', 'Schema、权限级别、超时、降级、多端兼容。'],
      ['为什么 Generative UI 不能下发 HTML/JS？', '有 XSS 和任意代码执行风险；只下发白名单结构化 Schema，由前端组件渲染。'],
    ],
    task: '<ol><li>列出你 App/小程序里 5 个可被 AI 调用的原生能力，写 Schema 和权限级别。</li><li>设计支付确认页文案和超时降级方案。</li><li>画一张“用户说一句话 → Agent 选工具 → 端侧执行 → 卡片渲染”的时序图。</li></ol>',
    ai: '你是多端 AI 应用面试官。我给你一个 JSBridge 端侧工具设计（粘贴），一次问一个问题：权限怎么分、超时怎么降级、多端怎么兼容、Generative UI 怎么防 XSS。不要直接给答案。',
    visual: vis('端侧工具 = <b>Schema + 权限 + 超时 + 降级 + 多端兼容</b>', '📱', '像酒店前台：问路（只读）直接告诉，换房（写入）要登记，动保险箱（危险）必须本人确认；前台没人时给你自助指引（降级）。', `
<h4 class="vt">一句话直达服务</h4>
<div class="sock">
  <div class="sk-c">🧑 用户：帮我扫这个码，用余额付 129</div>
  <div class="sk-p">
    <div class="sk">🧠 Agent 选 scanCode + pay</div>
    <div class="sk">📱 Bridge 调原生扫码 / 支付</div>
    <div class="sk future">🔐 危险工具 → 确认页 → 一次性 token</div>
  </div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 模型直接调支付</b>一句注入就能付款<br>没有确认和二次校验</div><div class="box right"><b>✅ 代码层权限 + 原生确认</b>模型只能发起<br>执不执行由端上决定</div></div>`, [['原生通道', 'JSBridge', 'postMessage'], ['端侧工具', 'client tool', '原生 API'], ['人工确认', 'HITL', '支付弹窗'], ['结构化界面', 'Generative UI', 'Schema 渲染'], ['兜底', 'fallback', '手动入口']]),
  },

  // ---------- Hot 100 算法专题（一）----------
  295: {
    goal: '掌握数组与哈希的两个高频套路：双指针原地移动、哈希表一次遍历，能在 20 分钟内写出并讲清复杂度',
    why: 'Hot 100 的数组题是大厂一面常客；关键不是背题，而是看到题能识别套路',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>双指针</td><td>用两个下标配合移动，减少一层循环</td></tr>
<tr><td>原地修改</td><td>不新建数组，直接在输入上改，空间 O(1)</td></tr>
<tr><td>哈希表</td><td>用空间换时间，把查找从 O(n) 降到 O(1)</td></tr>
<tr><td>补数</td><td>两数之和里 target - 当前值，查它是否出现过</td></tr>
</table>
<p><b>结论</b>：数组题先问“能不能排序/原地/一次遍历”；两数之和用哈希，移动零用写指针。写完说复杂度，再补边界：空数组、全零、没有答案。</p>
<h4>1. 移动零：写指针</h4>
<p>用一个 write 指针记录下一个非零元素的位置，遍历数组，遇到非零就写到 write 并后移；最后把 write 之后全部补零。时间 O(n)，空间 O(1)。</p>
<h4>2. 两数之和：哈希</h4>
<p>遍历时先查 <code>target - nums[i]</code> 是否在 map 里，在就返回两个下标；不在就把当前值和下标存进去。注意先查后存，避免同一个元素用两次。</p>
<h4>3. 常见坑</h4>
<ul>
<li>两数之和返回下标，不能先排序（会丢原下标）。</li>
<li>移动零要保持非零元素相对顺序，不能用交换打乱。</li>
<li>数组为空或长度 1 要提前返回。</li>
</ul>
<p><b>面试这样答：</b>移动零用写指针，把非零元素依次写到前面，最后补零，时间 O(n)、空间 O(1)。两数之和用哈希表存已遍历的值和下标，先查补数再存当前值，时间 O(n)、空间 O(n)。</p>`,
    code: {
      file: 'Day295Array.java', verified: true,
      src: `import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

public class Day295Array {
    static void moveZeroes(int[] a) {
        int write = 0;
        for (int x : a) if (x != 0) a[write++] = x;
        while (write < a.length) a[write++] = 0;
    }

    static int[] twoSum(int[] a, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < a.length; i++) {
            int need = target - a[i];
            if (seen.containsKey(need)) return new int[]{seen.get(need), i};
            seen.put(a[i], i);
        }
        return new int[]{-1, -1};
    }

    public static void main(String[] args) {
        int[] a = {0, 1, 0, 3, 12};
        moveZeroes(a);
        System.out.println("moveZeroes=" + Arrays.toString(a));
        System.out.println("twoSum=" + Arrays.toString(twoSum(new int[]{2, 7, 11, 15}, 9)));
        System.out.println("complexity: O(n) time, O(1)/O(n) space");
    }
}
`,
      run: 'java Day295Array.java',
      output: `moveZeroes=[1, 3, 12, 0, 0]
twoSum=[0, 1]
complexity: O(n) time, O(1)/O(n) space`,
    },
    quiz: [
      { code: '移动零要求保持非零元素相对顺序，应该用？', opts: ['首尾交换', '写指针依次覆盖', '排序'], ans: 1, explain: '写指针把非零元素按原顺序写到前面，最后补零。' },
      { code: '两数之和为什么不能先排序？', opts: ['排序太慢', '会丢失原下标', '数组不能排序'], ans: 1, explain: '题目要返回原下标，排序后下标变了。' },
      { code: '两数之和的哈希写法，先查还是先存？', opts: ['先存再查', '先查补数再存当前值', '无所谓'], ans: 1, explain: '先查后存避免同一个元素被用两次。' },
    ],
    recall: [
      ['移动零的时间/空间复杂度？', '时间 O(n)，空间 O(1)，用写指针原地覆盖。'],
      ['两数之和的哈希套路？', '遍历时查 target - nums[i] 是否出现过，再存当前值和下标；时间 O(n)、空间 O(n)。'],
    ],
    task: '<ol><li>不看答案手写移动零和两数之和，各跑 3 个边界：空数组、全零、无解。</li><li>口述复杂度，录音 1 分钟。</li><li>把错题写进 mistakes.md。</li></ol>',
    ai: '你是算法面试官。请出一道 Hot 100 数组题，让我先讲思路再写代码；我写完你只指出边界和复杂度问题，不要直接给答案。',
    visual: vis('数组题先问：能不能<b>原地、一次遍历、用哈希换时间</b>', '🧮', '像整理书架：非零的书按顺序往左推（写指针），空位最后补；找两本书厚度相加等于目标，用便签记住见过的厚度（哈希）。', `
<h4 class="vt">两个模板</h4>
<div class="duo">
  <div class="side a"><h4>移动零</h4><div class="sr">write=0</div><div class="sr">遇到非零写到 write++</div><div class="sr">最后补零</div><div class="sr ok">O(n) / O(1)</div></div>
  <div class="side b"><h4>两数之和</h4><div class="sr">map 存值和下标</div><div class="sr">先查 target-x</div><div class="sr">再存当前值</div><div class="sr ok">O(n) / O(n)</div></div>
</div>`, [['两个下标配合', '双指针', '-'], ['不新建数组', '原地', 'in-place'], ['空间换时间', '哈希表', 'Map'], ['时间/空间', '复杂度', 'Big O']]),
  },

  296: {
    goal: '掌握滑动窗口模板：右扩左缩、用哈希记录窗口内状态，20 分钟写出无重复字符最长子串',
    why: '滑动窗口是字符串/数组高频套路，大厂一面常考；模板能复用到最小覆盖子串、字母异位词',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>滑动窗口</td><td>维护一个区间 [left, right]，右边扩张、左边收缩</td></tr>
<tr><td>窗口状态</td><td>窗口内元素的计数/位置，用来判断是否满足条件</td></tr>
<tr><td>收缩条件</td><td>出现重复/超过限制时，左指针右移</td></tr>
<tr><td>答案更新</td><td>每次窗口合法时更新最大/最小值</td></tr>
</table>
<p><b>结论</b>：滑动窗口的骨架是 <b>for right 扩张 → while 不合法 left++ → 更新答案</b>。难点是“不合法”的定义和窗口状态怎么维护。</p>
<h4>1. 无重复字符最长子串</h4>
<p>用 map 记录字符最后出现的位置。右指针遇到已出现字符时，left 跳到 <code>last[c] + 1</code>，注意不能往回跳（取 max）。每次更新 <code>right - left + 1</code>。</p>
<h4>2. 模板</h4>
<pre>for (right = 0; right &lt; n; right++) {
  add(s[right]);
  while (invalid()) remove(s[left++]);
  best = max(best, right - left + 1);
}</pre>
<h4>3. 常见坑</h4>
<ul>
<li>left 只能右移，不能因为旧位置往回跳。</li>
<li>窗口收缩后要正确更新计数/位置。</li>
<li>空串、单字符、全部重复要覆盖。</li>
</ul>
<p><b>面试这样答：</b>滑动窗口用右指针扩张、左指针收缩，map 记录字符最后位置；遇到重复就把 left 跳到 last+1，并取 max 防止回跳。每次窗口合法时更新最大长度，时间 O(n)、空间 O(字符集)。</p>`,
    code: {
      file: 'Day296Window.java', verified: true,
      src: `import java.util.HashMap;
import java.util.Map;

public class Day296Window {
    static int longest(String s) {
        Map<Character, Integer> last = new HashMap<>();
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            if (last.containsKey(c)) left = Math.max(left, last.get(c) + 1);
            last.put(c, right);
            best = Math.max(best, right - left + 1);
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println("abcabcbb -> " + longest("abcabcbb"));
        System.out.println("pwwkew -> " + longest("pwwkew"));
        System.out.println("bbbbb -> " + longest("bbbbb"));
    }
}
`,
      run: 'java Day296Window.java',
      output: `abcabcbb -> 3
pwwkew -> 3
bbbbb -> 1`,
    },
    quiz: [
      { code: '左指针为什么要取 max(left, last+1)？', opts: ['防止 left 往回跳', '让代码更短', '没有原因'], ans: 0, explain: '旧字符的位置可能小于当前 left，直接赋值会把窗口扩大。' },
      { code: '滑动窗口的更新答案通常放在？', opts: ['扩张后、收缩前', '窗口合法时', '循环结束后只算一次'], ans: 1, explain: '窗口合法时更新，才能覆盖所有合法区间。' },
      { code: '无重复字符最长子串的空间复杂度？', opts: ['O(1)', 'O(字符集大小)', 'O(n^2)'], ans: 1, explain: '哈希表最多存字符集大小的键。' },
    ],
    recall: [
      ['滑动窗口的三步骨架？', '右指针扩张 → 不合法时左指针收缩 → 窗口合法时更新答案。'],
      ['无重复字符题 left 为什么要取 max？', '防止 left 跳到旧字符位置时往回移动，导致窗口错误扩大。'],
    ],
    task: '<ol><li>默写滑动窗口模板，跑 3 个用例：abcabcbb、pwwkew、空串。</li><li>做 438 找到字符串中所有字母异位词，对比同模板。</li><li>录音讲清时间复杂度。</li></ol>',
    ai: '你是算法面试官。给我一道滑动窗口题，我先说窗口和收缩条件，再写代码；你只追问边界和复杂度，不要直接给答案。',
    visual: vis('滑动窗口 = <b>右扩、左缩、合法时更新答案</b>', '🪟', '像看一列火车车窗：右边不断进新乘客，发现重复就把左边的人请下去，每次记录窗口里最多有几个人。', `
<h4 class="vt">窗口怎么动</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">R</div><b>右扩</b><span>加入新字符</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">!</div><b>不合法</b><span>出现重复</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">L</div><b>左缩</b><span>left 跳到 last+1</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">✓</div><b>更新</b><span>right-left+1</span></div>
</div>`, [['区间', '窗口', 'range'], ['右边进左边出', '滑动窗口', '-'], ['记录窗口状态', 'HashMap', 'Map'], ['线性时间', 'O(n)', '-']]),
  },

  297: {
    goal: '掌握链表两件套：反转链表的三个指针、环形链表的快慢指针，能画图讲清指针变化',
    why: '链表题考指针操作和边界，是大厂一面必考；画图比背代码可靠',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>虚拟头节点</td><td>在 head 前加一个 dummy，统一处理删除/插入边界</td></tr>
<tr><td>三指针</td><td>prev / curr / next，反转时先存 next 再改指针</td></tr>
<tr><td>快慢指针</td><td>slow 走一步、fast 走两步，用于环检测/找中点</td></tr>
<tr><td>环入口</td><td>相遇后一个指针回头，再同速走，相遇点就是入口</td></tr>
</table>
<p><b>结论</b>：链表题先画图，再写指针；改指针前一定先保存 next，否则链断了找不回来。</p>
<h4>1. 反转链表</h4>
<p>prev=null，curr=head；循环里先存 next=curr.next，再 curr.next=prev，然后 prev=curr、curr=next。最后返回 prev。</p>
<h4>2. 环形链表</h4>
<p>slow 和 fast 从头出发，slow 走一步、fast 走两步；如果相遇则有环。找入口：相遇后一个指针回 head，两个都走一步，再次相遇就是入口。</p>
<h4>3. 常见坑</h4>
<ul>
<li>不保存 next 就改指针，链断了。</li>
<li>fast 的 next 为空时还取 next.next，空指针。</li>
<li>返回的是 prev 不是 head。</li>
</ul>
<p><b>面试这样答：</b>反转链表用 prev/curr/next 三个指针，先存 next 再改 curr.next，最后返回 prev。环形链表用快慢指针，相遇说明有环；找入口时一个指针回 head，再同速走，相遇点就是入口。</p>`,
    code: {
      file: 'Day297List.java', verified: true,
      src: `public class Day297List {
    static class Node {
        int value;
        Node next;
        Node(int value) { this.value = value; }
    }

    static Node reverse(Node head) {
        Node prev = null;
        while (head != null) {
            Node next = head.next;
            head.next = prev;
            prev = head;
            head = next;
        }
        return prev;
    }

    static boolean hasCycle(Node head) {
        Node slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            if (slow == fast) return true;
        }
        return false;
    }

    static String show(Node head) {
        StringBuilder out = new StringBuilder();
        while (head != null) {
            out.append(head.value);
            if (head.next != null) out.append("->");
            head = head.next;
        }
        return out.toString();
    }

    public static void main(String[] args) {
        Node head = new Node(1);
        head.next = new Node(2);
        head.next.next = new Node(3);
        System.out.println("reverse=" + show(reverse(head)));
        Node a = new Node(1), b = new Node(2);
        a.next = b;
        b.next = a;
        System.out.println("cycle=" + hasCycle(a));
        System.out.println("no cycle=" + hasCycle(new Node(1)));
    }
}
`,
      run: 'java Day297List.java',
      output: `reverse=3->2->1
cycle=true
no cycle=false`,
    },
    quiz: [
      { code: '反转链表时，改 curr.next 之前必须先做什么？', opts: ['保存 curr.next', '删除 curr', '把 prev 置空'], ans: 0, explain: '先存 next，否则改指针后找不到后面的节点。' },
      { code: '快慢指针检测环，fast 每次走几步？', opts: ['1 步', '2 步', '3 步'], ans: 1, explain: 'slow 一步、fast 两步，有环必相遇。' },
      { code: '反转链表最后返回哪个指针？', opts: ['head', 'prev', 'next'], ans: 1, explain: '循环结束时 prev 指向新的头节点。' },
    ],
    recall: [
      ['反转链表的三个指针怎么走？', '先存 next，curr.next=prev，prev=curr，curr=next；最后返回 prev。'],
      ['快慢指针怎么找环入口？', '相遇后一个指针回 head，两个都走一步，再次相遇就是入口。'],
    ],
    task: '<ol><li>画图手写反转链表，标出每一步三个指针的位置。</li><li>做 142 环形链表 II，写出入口推导。</li><li>覆盖空链表、单节点、两节点三个边界。</li></ol>',
    ai: '你是算法面试官。让我画图讲反转链表和快慢指针，只追问指针边界和空指针，不要直接给代码。',
    visual: vis('链表题先画图；改指针前<b>先保存 next</b>', '🔗', '像拆铁链：先把下一节攥在手里（next），再改当前节的钩子方向（curr.next），否则后面整条链就找不到了。', `
<h4 class="vt">反转三指针</h4>
<div class="steps">
  <div class="st"><b>1</b><span>next = curr.next（先存后面）</span></div>
  <div class="st"><b>2</b><span>curr.next = prev（掉头）</span></div>
  <div class="st"><b>3</b><span>prev = curr（前移）</span></div>
  <div class="st ok"><b>4</b><span>curr = next（继续）</span></div>
</div>`, [['前一个节点', 'prev', '-'], ['当前节点', 'curr', '-'], ['下一个节点', 'next', '-'], ['快慢指针', 'Floyd', '龟兔赛跑']]),
  },

  298: {
    goal: '掌握二叉树的递归与层序两套模板：最大深度、层序遍历，能说清递归出口和队列用法',
    why: '二叉树是递归思维的基础，大厂一面高频；层序遍历还能迁移到 BFS 图题',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>递归出口</td><td>节点为空时返回，避免无限递归</td></tr>
<tr><td>前/中/后序</td><td>根在什么时候访问；决定递归顺序</td></tr>
<tr><td>层序遍历</td><td>用队列一层一层访问，BFS</td></tr>
<tr><td>树高</td><td>1 + max(左子树高, 右子树高)</td></tr>
</table>
<p><b>结论</b>：二叉树题先想“这个节点要做什么”，再写递归出口；层序用队列，进队列前判空，出队列时把子节点加进去。</p>
<h4>1. 最大深度</h4>
<p>空节点返回 0；否则返回 1 + max(左深度, 右深度)。这是最简单的后序递归。</p>
<h4>2. 层序遍历</h4>
<p>队列初始放根；每轮先记录当前队列大小 size，循环 size 次出队，收集当前层，同时把左右子节点入队。这样能分清每一层。</p>
<h4>3. 常见坑</h4>
<ul>
<li>递归没写空节点出口。</li>
<li>层序不记录 size，导致分不清层。</li>
<li>把 null 子节点也入队，后面空指针。</li>
</ul>
<p><b>面试这样答：</b>最大深度用后序递归，空节点返回 0，否则 1+max(左,右)。层序遍历用队列，每轮先取 size，出队 size 次收集当前层，同时把非空子节点入队；时间 O(n)，空间 O(宽度)。</p>`,
    code: {
      file: 'Day298Tree.java', verified: true,
      src: `import java.util.ArrayList;
import java.util.LinkedList;
import java.util.List;
import java.util.Queue;

public class Day298Tree {
    static class TreeNode {
        int value;
        TreeNode left, right;
        TreeNode(int value) { this.value = value; }
    }

    static int depth(TreeNode root) {
        return root == null ? 0 : 1 + Math.max(depth(root.left), depth(root.right));
    }

    static List<List<Integer>> levelOrder(TreeNode root) {
        List<List<Integer>> out = new ArrayList<>();
        if (root == null) return out;
        Queue<TreeNode> queue = new LinkedList<>();
        queue.add(root);
        while (!queue.isEmpty()) {
            int size = queue.size();
            List<Integer> row = new ArrayList<>();
            for (int i = 0; i < size; i++) {
                TreeNode node = queue.poll();
                row.add(node.value);
                if (node.left != null) queue.add(node.left);
                if (node.right != null) queue.add(node.right);
            }
            out.add(row);
        }
        return out;
    }

    public static void main(String[] args) {
        TreeNode root = new TreeNode(3);
        root.left = new TreeNode(9);
        root.right = new TreeNode(20);
        root.right.left = new TreeNode(15);
        root.right.right = new TreeNode(7);
        System.out.println("depth=" + depth(root));
        System.out.println("level=" + levelOrder(root));
    }
}
`,
      run: 'java Day298Tree.java',
      output: `depth=3
level=[[3], [9, 20], [15, 7]]`,
    },
    quiz: [
      { code: '二叉树最大深度的递归出口是？', opts: ['节点为空返回 0', '节点为空返回 1', '叶子节点返回 0'], ans: 0, explain: '空节点高度为 0；叶子节点高度为 1。' },
      { code: '层序遍历为什么要先记录 queue.size()？', opts: ['提高速度', '分清当前层有多少个节点', '防止队列溢出'], ans: 1, explain: '每轮只处理当前层的 size 个节点，才能分层输出。' },
      { code: '层序遍历的空间复杂度主要取决于？', opts: ['树高', '队列最大宽度', '节点总数'], ans: 1, explain: '队列最多存一层的节点，空间 O(宽度)。' },
    ],
    recall: [
      ['二叉树最大深度的递推式？', 'depth(root) = 0 if null else 1 + max(depth(left), depth(right))。'],
      ['层序遍历的队列模板？', '根入队；每轮取 size，出队 size 次收集当前层，非空子节点入队。'],
    ],
    task: '<ol><li>手写最大深度和层序遍历，覆盖空树、单节点、偏斜树。</li><li>做 226 翻转二叉树，比较递归和层序两种写法。</li><li>口述时间/空间复杂度。</li></ol>',
    ai: '你是算法面试官。让我先讲递归出口和层序队列，再写代码；只追问空树、偏斜树和空间复杂度。',
    visual: vis('二叉树先想<b>这个节点做什么</b>，再写空节点出口；层序用队列', '🌳', '像查族谱：问每个人“你家几代”（递归），或者从最高一代开始一层层往下点名（队列）。', `
<h4 class="vt">两套模板</h4>
<div class="duo">
  <div class="side a"><h4>递归</h4><div class="sr">空节点返回 0</div><div class="sr">1 + max(左, 右)</div><div class="sr ok">O(n) / O(h)</div></div>
  <div class="side b"><h4>层序</h4><div class="sr">根入队</div><div class="sr">每轮取 size</div><div class="sr">出队 + 子节点入队</div><div class="sr ok">O(n) / O(宽度)</div></div>
</div>`, [['空节点返回', '递归出口', 'base case'], ['一层一层', '层序遍历', 'BFS'], ['队列', 'Queue', 'FIFO'], ['树高', 'depth', '-']]),
  },

  299: {
    goal: '掌握回溯模板：做选择 → 递归 → 撤销选择，能写出全排列和子集并说清去重/剪枝',
    why: '回溯是组合/排列/棋盘类题的基础，大厂一面高频；模板清楚就不会临场乱',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>回溯</td><td>在决策树上深度优先搜索，走不通就退回上一步</td></tr>
<tr><td>路径</td><td>当前已经做出的选择</td></tr>
<tr><td>选择列表</td><td>当前还能做的选择</td></tr>
<tr><td>撤销选择</td><td>递归返回后把路径恢复，尝试兄弟分支</td></tr>
<tr><td>剪枝</td><td>提前排除不可能的分支，减少搜索</td></tr>
</table>
<p><b>结论</b>：回溯模板是 <b>for 选择 → 做选择 → 递归 → 撤销选择</b>。先画决策树，再写代码；排列用 used 数组，子集用 index。</p>
<h4>1. 全排列</h4>
<p>路径长度等于数组长度时收集；否则遍历每个数，没用过就标记 used、加入路径、递归、撤销。</p>
<h4>2. 子集</h4>
<p>每个元素两种选择：选或不选。也可以按 index 循环，每次把当前路径加入结果。注意空集也是子集。</p>
<h4>3. 常见坑</h4>
<ul>
<li>忘记撤销，路径被污染。</li>
<li>排列没去重，重复元素会出重复结果。</li>
<li>子集漏掉空集或最后一个分支。</li>
</ul>
<p><b>面试这样答：</b>回溯先画决策树，模板是做选择、递归、撤销选择。排列用 used 数组避免重复选同一个数；子集用 index 控制只能往后选。时间复杂度排列 O(n×n!)，子集 O(n×2^n)。</p>`,
    code: {
      file: 'Day299Backtrack.java', verified: true,
      src: `import java.util.ArrayList;
import java.util.List;

public class Day299Backtrack {
    static void permute(int[] nums, boolean[] used, List<Integer> path, List<List<Integer>> out) {
        if (path.size() == nums.length) {
            out.add(new ArrayList<>(path));
            return;
        }
        for (int i = 0; i < nums.length; i++) {
            if (used[i]) continue;
            used[i] = true;
            path.add(nums[i]);
            permute(nums, used, path, out);
            path.remove(path.size() - 1);
            used[i] = false;
        }
    }

    static void subsets(int[] nums, int index, List<Integer> path, List<List<Integer>> out) {
        if (index == nums.length) {
            out.add(new ArrayList<>(path));
            return;
        }
        subsets(nums, index + 1, path, out);
        path.add(nums[index]);
        subsets(nums, index + 1, path, out);
        path.remove(path.size() - 1);
    }

    public static void main(String[] args) {
        var permutations = new ArrayList<List<Integer>>();
        permute(new int[]{1, 2, 3}, new boolean[3], new ArrayList<>(), permutations);
        var subsets = new ArrayList<List<Integer>>();
        subsets(new int[]{1, 2, 3}, 0, new ArrayList<>(), subsets);
        System.out.println("perm=" + permutations);
        System.out.println("subsets=" + subsets);
    }
}
`,
      run: 'java Day299Backtrack.java',
      output: `perm=[[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]]
subsets=[[], [3], [2], [2, 3], [1], [1, 3], [1, 2], [1, 2, 3]]`,
    },
    quiz: [
      { code: '回溯模板的最后一步通常是？', opts: ['返回结果', '撤销选择', '清空路径'], ans: 1, explain: '递归返回后要撤销当前选择，恢复路径，才能尝试兄弟分支。' },
      { code: '全排列用什么避免重复选同一个元素？', opts: ['used 数组', '排序', '哈希表去重'], ans: 0, explain: 'used 标记当前元素是否已在路径里。' },
      { code: '子集问题为什么不会漏掉空集？', opts: ['空集自动加入', '递归到叶子时收集当前路径，空路径也会被收集', '空集不算子集'], ans: 1, explain: '从空路径开始，每个元素选/不选，叶子节点包括空路径。' },
    ],
    recall: [
      ['回溯的四步模板？', 'for 选择 → 做选择 → 递归 → 撤销选择。'],
      ['排列和子集的时间复杂度？', '排列 O(n×n!)，子集 O(n×2^n)。'],
    ],
    task: '<ol><li>画全排列的决策树，标出 used 和路径变化。</li><li>手写子集，覆盖空数组、单元素、三元素。</li><li>做 39 组合总和，写出剪枝条件。</li></ol>',
    ai: '你是算法面试官。让我先画决策树再写回溯；只追问撤销、去重、剪枝和复杂度，不要直接给答案。',
    visual: vis('回溯 = <b>做选择 → 递归 → 撤销选择</b>；先画决策树', '🌿', '像走迷宫：每个岔路选一条走到底，走不通就退回上一个岔路，把刚才的选择擦掉再试下一条。', `
<h4 class="vt">决策树怎么长</h4>
<div class="tree">
  <div class="tn top">[]<i>空路径</i></div>
  <div class="tk">
    <div class="tn">[1]<i>选 1</i></div>
    <div class="tn">[2]<i>选 2</i></div>
    <div class="tn">[3]<i>选 3</i></div>
  </div>
</div>
<div class="steps">
  <div class="st"><b>1</b><span>for 选择</span></div>
  <div class="st"><b>2</b><span>加入路径 / 标记 used</span></div>
  <div class="st"><b>3</b><span>递归</span></div>
  <div class="st ok"><b>4</b><span>撤销，试下一个</span></div>
</div>`, [['走不通退回', '回溯', '递归'], ['当前选择', 'path', '-'], ['还能选什么', '选择列表', '-'], ['提前排除', '剪枝', '条件过滤']]),
  },

  // ---------- Hot 100 算法专题（二）----------
  302: {
    goal: '掌握旋转数组二分：先判断哪一半有序，再决定收缩方向，20 分钟写出无 Bug 版本',
    why: '二分题看着简单，边界最容易错；大厂一面常考旋转数组、找边界',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>二分查找</td><td>每次排除一半区间，要求区间有序或局部有序</td></tr>
<tr><td>旋转数组</td><td>有序数组被切成两段后拼接，至少一半仍然有序</td></tr>
<tr><td>收缩方向</td><td>根据 target 落在有序半区还是无序半区决定</td></tr>
<tr><td>边界</td><td>left <= right 还是 left < right，取决于区间定义</td></tr>
</table>
<p><b>结论</b>：旋转数组二分的核心是<b>先找有序的一半</b>：如果 nums[left] <= nums[mid]，左半有序；否则右半有序。再判断 target 是否在有序半区，决定收缩哪边。</p>
<h4>1. 判断有序半区</h4>
<p>比较 nums[left] 和 nums[mid]：左半有序时，若 target 在 [nums[left], nums[mid]) 内，right=mid-1；否则 left=mid+1。右半有序同理。</p>
<h4>2. 边界</h4>
<p>用闭区间 [left, right]，循环条件 left <= right；mid 用 <code>(left+right)>>>1</code> 防溢出。找不到返回 -1。</p>
<h4>3. 常见坑</h4>
<ul>
<li>只判断 target 和 mid，不判断哪半有序。</li>
<li>区间开闭混用，导致死循环或漏元素。</li>
<li>数组有重复元素时无法二分，需要线性收缩。</li>
</ul>
<p><b>面试这样答：</b>旋转数组二分先判断 nums[left] 和 nums[mid] 的关系，确定哪半有序；再看 target 是否落在有序半区，决定收缩方向。闭区间写法 left<=right，mid 用无符号右移防溢出，时间 O(log n)。</p>`,
    code: {
      file: 'Day302Binary.java', verified: true,
      src: `public class Day302Binary {
    static int search(int[] a, int target) {
        int left = 0, right = a.length - 1;
        while (left <= right) {
            int mid = (left + right) >>> 1;
            if (a[mid] == target) return mid;
            if (a[left] <= a[mid]) {
                if (a[left] <= target && target < a[mid]) right = mid - 1;
                else left = mid + 1;
            } else {
                if (a[mid] < target && target <= a[right]) left = mid + 1;
                else right = mid - 1;
            }
        }
        return -1;
    }

    public static void main(String[] args) {
        int[] a = {4, 5, 6, 7, 0, 1, 2};
        System.out.println("target 0 -> index " + search(a, 0));
        System.out.println("target 3 -> index " + search(a, 3));
        System.out.println("target 7 -> index " + search(a, 7));
    }
}
`,
      run: 'java Day302Binary.java',
      output: `target 0 -> index 4
target 3 -> index -1
target 7 -> index 3`,
    },
    quiz: [
      { code: '旋转数组二分，先判断什么？', opts: ['target 和 mid', '哪一半有序', '数组长度奇偶'], ans: 1, explain: '先确定左半还是右半有序，再判断 target 是否在有序半区。' },
      { code: '闭区间二分的循环条件是？', opts: ['left < right', 'left <= right', 'left != right'], ans: 1, explain: '闭区间包含 right，条件用 <=；退出时区间为空。' },
      { code: '数组有重复元素时，旋转数组二分还能直接用吗？', opts: ['能，完全一样', '不能，需要额外收缩重复边界', '只能线性查找'], ans: 1, explain: '重复元素会破坏有序性判断，需要 left++/right-- 收缩；最坏 O(n)。' },
    ],
    recall: [
      ['旋转数组二分的核心判断？', 'nums[left] <= nums[mid] 则左半有序，否则右半有序；再判断 target 是否在有序半区。'],
      ['二分 mid 为什么要防溢出？', 'left+right 可能超过 int 最大值；用 (left+right)>>>1 或 left+(right-left)/2。'],
    ],
    task: '<ol><li>手写旋转数组二分，跑 target 在左半、右半、不存在三种情况。</li><li>做 153 找旋转数组最小值，对比模板。</li><li>写出有重复元素时的退化处理。</li></ol>',
    ai: '你是算法面试官。让我先讲哪半有序再写二分；只追问区间开闭、mid 溢出、重复元素退化。',
    visual: vis('旋转数组二分：<b>先找有序的一半</b>，再判断 target 在不在里面', '🔍', '像找一本被切成两段重新摆的书：先看中间在哪一段，判断左段还是右段是顺的，再决定往哪边翻。', `
<h4 class="vt">两种半区</h4>
<div class="duo">
  <div class="side a"><h4>左半有序</h4><div class="sr">nums[left] <= nums[mid]</div><div class="sr">target 在 [left, mid) → 右缩</div><div class="sr">否则左缩</div></div>
  <div class="side b"><h4>右半有序</h4><div class="sr">nums[mid] < nums[left]</div><div class="sr">target 在 (mid, right] → 左缩</div><div class="sr">否则右缩</div></div>
</div>`, [['每次排除一半', '二分', 'binary search'], ['局部有序', '旋转数组', '-'], ['区间包含右端', '闭区间', '-'], ['重复元素', '退化 O(n)', '-']]),
  },

  303: {
    goal: '掌握堆求 TopK：维护大小为 K 的小顶堆，时间 O(n log K)，能说清和全排序的取舍',
    why: 'TopK 是 C 端榜单/热搜高频题，也是堆的典型应用；面试常问数据量大时怎么选',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>小顶堆</td><td>堆顶是最小值，适合保留最大的 K 个</td></tr>
<tr><td>TopK</td><td>从 n 个数里找最大/最小的 K 个</td></tr>
<tr><td>O(n log K)</td><td>每个元素进堆一次，堆大小不超过 K</td></tr>
<tr><td>快速选择</td><td>用 partition 平均 O(n) 找第 K 大，但最坏 O(n²)</td></tr>
</table>
<p><b>结论</b>：数据量大、K 小，用大小为 K 的小顶堆；数据量小或需要完整排序，直接排序。堆的取舍是 O(n log K) 时间 + O(K) 空间。</p>
<h4>1. 小顶堆求第 K 大</h4>
<p>遍历数组，元素入堆；堆大小超过 K 就弹出堆顶（当前最小的）。遍历完堆顶就是第 K 大，堆里就是最大的 K 个。</p>
<h4>2. 为什么不是大顶堆</h4>
<p>大顶堆要存全部 n 个元素，空间 O(n)；小顶堆只存 K 个，空间 O(K)。求最小 K 个则反过来用大顶堆。</p>
<h4>3. 常见坑</h4>
<ul>
<li>K 大于数组长度或 K<=0。</li>
<li>求第 K 大用了大顶堆，空间变大。</li>
<li>数据流场景要持续维护堆，不是一次性。</li>
</ul>
<p><b>面试这样答：</b>TopK 用大小为 K 的小顶堆，遍历元素入堆，超过 K 就弹堆顶；时间 O(n log K)，空间 O(K)。数据量小可以直接排序；数据流场景堆可以持续维护。</p>`,
    code: {
      file: 'Day303Heap.java', verified: true,
      src: `import java.util.PriorityQueue;

public class Day303Heap {
    static int kthLargest(int[] a, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>();
        for (int x : a) {
            heap.add(x);
            if (heap.size() > k) heap.poll();
        }
        return heap.peek();
    }

    public static void main(String[] args) {
        int[] a = {3, 2, 1, 5, 6, 4};
        System.out.println("k=2 -> " + kthLargest(a, 2));
        System.out.println("k=3 -> " + kthLargest(a, 3));
        System.out.println("top3: 6,5,4");
    }
}
`,
      run: 'java Day303Heap.java',
      output: `k=2 -> 5
k=3 -> 4
top3: 6,5,4`,
    },
    quiz: [
      { code: '求第 K 大，应该维护什么堆？', opts: ['大小为 K 的大顶堆', '大小为 K 的小顶堆', '大小为 n 的小顶堆'], ans: 1, explain: '小顶堆堆顶是 K 个最大元素里最小的，也就是第 K 大。' },
      { code: '堆求 TopK 的时间复杂度？', opts: ['O(n)', 'O(n log K)', 'O(n log n)'], ans: 1, explain: '每个元素入堆 O(log K)，共 n 个。' },
      { code: '数据流持续求 TopK，最适合？', opts: ['每次全排序', '持续维护大小为 K 的堆', '存全部数据到数组'], ans: 1, explain: '堆可以增量维护，不用每次重算。' },
    ],
    recall: [
      ['求第 K 大为什么用小顶堆？', '小顶堆只保留最大的 K 个，堆顶是其中最小的，即第 K 大；空间 O(K)。'],
      ['堆 TopK 的时间/空间复杂度？', '时间 O(n log K)，空间 O(K)。'],
    ],
    task: '<ol><li>手写 TopK，跑 K=1、K=n、K 越界三种情况。</li><li>做 347 前 K 个高频元素，结合哈希 + 堆。</li><li>口述和快速选择的取舍。</li></ol>',
    ai: '你是算法面试官。让我先讲堆大小和复杂度，再写 TopK；只追问 K 越界、数据流和与排序的取舍。',
    visual: vis('TopK 用<b>大小为 K 的小顶堆</b>：只留最大的 K 个，堆顶就是第 K 大', '🏔', '像只保留班级前 K 名：来一个新同学就和他比，挤掉当前第 K 名，最后名单里就是前 K。', `
<h4 class="vt">小顶堆怎么留 K 个</h4>
<div class="steps">
  <div class="st"><b>1</b><span>元素入堆</span></div>
  <div class="st"><b>2</b><span>堆大小 &gt; K → 弹出堆顶</span></div>
  <div class="st"><b>3</b><span>遍历完，堆顶 = 第 K 大</span></div>
  <div class="st ok"><b>4</b><span>O(n log K) / O(K)</span></div>
</div>`, [['只留 K 个', 'TopK', '-'], ['堆顶最小', '小顶堆', 'PriorityQueue'], ['增量维护', '数据流', '流式处理'], ['另一种思路', '快速选择', 'partition']]),
  },

  304: {
    goal: '掌握动态规划五步：定义状态、写转移、初始化、遍历顺序、返回结果，能写出爬楼梯和零钱兑换',
    why: 'DP 是大厂面试的分水岭；套路清楚就能从暴力递归推到表格',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>状态</td><td>dp[i] 表示什么，必须一句话说清</td></tr>
<tr><td>转移方程</td><td>dp[i] 从哪些更小的状态推出来</td></tr>
<tr><td>初始化</td><td>dp[0]、dp[1] 等边界值</td></tr>
<tr><td>遍历顺序</td><td>保证用到的状态已经算过</td></tr>
<tr><td>无后效性</td><td>当前状态只依赖之前，不依赖未来</td></tr>
</table>
<p><b>结论</b>：DP 先写<b>状态定义</b>，再写转移，最后才写代码。定义不清，转移一定错。</p>
<h4>1. 爬楼梯</h4>
<p>dp[i] = 到第 i 阶的方法数；dp[i] = dp[i-1] + dp[i-2]；dp[0]=1、dp[1]=1。可以滚动变量优化到 O(1) 空间。</p>
<h4>2. 零钱兑换</h4>
<p>dp[i] = 凑出金额 i 的最少硬币数；dp[0]=0，其余初始化为 amount+1；对每个硬币 c，dp[i] = min(dp[i], dp[i-c]+1)。最后判断是否大于 amount。</p>
<h4>3. 常见坑</h4>
<ul>
<li>状态定义含糊，转移写错。</li>
<li>初始化不对，导致结果偏大/偏小。</li>
<li>遍历顺序错，用到了还没算的状态。</li>
</ul>
<p><b>面试这样答：</b>DP 五步是状态、转移、初始化、遍历顺序、返回。爬楼梯 dp[i]=dp[i-1]+dp[i-2]；零钱兑换 dp[i]=min(dp[i-c]+1)，初始 amount+1 表示不可达。写之前先用人话讲清 dp[i] 是什么。</p>`,
    code: {
      file: 'Day304DP.java', verified: true,
      src: `import java.util.Arrays;

public class Day304DP {
    static int climb(int n) {
        int a = 1, b = 1;
        for (int i = 2; i <= n; i++) {
            int next = a + b;
            a = b;
            b = next;
        }
        return b;
    }

    static int coin(int[] coins, int amount) {
        int[] dp = new int[amount + 1];
        Arrays.fill(dp, amount + 1);
        dp[0] = 0;
        for (int i = 1; i <= amount; i++)
            for (int c : coins)
                if (c <= i) dp[i] = Math.min(dp[i], dp[i - c] + 1);
        return dp[amount] > amount ? -1 : dp[amount];
    }

    public static void main(String[] args) {
        System.out.println("climb 5 -> " + climb(5));
        System.out.println("coins [1,2,5] amount 11 -> " + coin(new int[]{1, 2, 5}, 11));
        System.out.println("coins [2] amount 3 -> " + coin(new int[]{2}, 3));
    }
}
`,
      run: 'java Day304DP.java',
      output: `climb 5 -> 8
coins [1,2,5] amount 11 -> 3
coins [2] amount 3 -> -1`,
    },
    quiz: [
      { code: 'DP 第一步应该做什么？', opts: ['写转移方程', '一句话定义 dp[i]', '初始化数组'], ans: 1, explain: '状态定义不清，转移一定写错；先用一句话说清 dp[i]。' },
      { code: '零钱兑换里 dp 初始化为 amount+1 表示？', opts: ['金额上限', '不可达', '硬币数量'], ans: 1, explain: '用大于最大可能硬币数的值表示不可达，最后判断。' },
      { code: '爬楼梯的空间可以优化到？', opts: ['O(n)', 'O(1)', 'O(n²)'], ans: 1, explain: '只依赖前两个状态，用两个变量滚动即可。' },
    ],
    recall: [
      ['DP 五步是什么？', '定义状态、写转移、初始化、确定遍历顺序、返回结果。'],
      ['零钱兑换的转移方程？', 'dp[i] = min(dp[i], dp[i-c]+1)，对每个硬币 c；dp[0]=0，其余初始 amount+1。'],
    ],
    task: '<ol><li>用五步法写爬楼梯和零钱兑换，先写状态定义再写代码。</li><li>做 198 打家劫舍，比较一维和滚动数组。</li><li>画一张 dp 表格，标出初始化。</li></ol>',
    ai: '你是算法面试官。让我先用五步讲 DP，再写代码；只追问状态定义、初始化、遍历顺序和空间优化。',
    visual: vis('DP 先定义<b>dp[i] 是什么</b>，再写转移；定义不清，代码必错', '🧗', '像爬楼梯：到第 5 阶的方法数，等于到第 4 阶加第 3 阶的方法数；每一阶只依赖前两阶，不用重新数一遍。', `
<h4 class="vt">DP 五步</h4>
<div class="steps">
  <div class="st"><b>1</b><span>dp[i] 是什么？</span></div>
  <div class="st"><b>2</b><span>转移：从哪些小状态来</span></div>
  <div class="st"><b>3</b><span>初始化边界</span></div>
  <div class="st"><b>4</b><span>遍历顺序</span></div>
  <div class="st ok"><b>5</b><span>返回 dp[n]</span></div>
</div>`, [['状态表', 'dp 数组', '缓存表'], ['从小推大', '转移方程', '递推'], ['边界值', '初始化', 'base case'], ['只依赖前几个', '滚动数组', '-']]),
  },

  305: {
    goal: '掌握网格 DFS/BFS：遍历四个方向、标记访问、统计连通块，能写出岛屿数量',
    why: '图论题是大厂高频，岛屿数量是网格 DFS 的母题；会了能迁移到腐烂橘子、迷宫',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>网格图</td><td>二维数组，每个格子是节点，上下左右是边</td></tr>
<tr><td>连通块</td><td>相邻的同类格子组成一块</td></tr>
<tr><td>DFS</td><td>一条路走到底，再回溯</td></tr>
<tr><td>BFS</td><td>一层一层扩散，适合最短距离</td></tr>
<tr><td>标记访问</td><td>遍历过的格子改成 0 或 visited，避免重复</td></tr>
</table>
<p><b>结论</b>：网格题先写四方向，再写越界/访问判断；DFS 统计连通块，BFS 求最短步数。</p>
<h4>1. 岛屿数量</h4>
<p>遍历每个格子，遇到 '1' 就岛屿数 +1，然后 DFS 把相连的 '1' 全改成 '0'。每个格子最多访问一次，时间 O(mn)，空间 O(mn)（递归栈最坏）。</p>
<h4>2. 四方向</h4>
<pre>int[] dx = {1,-1,0,0};
int[] dy = {0,0,1,-1};</pre>
<h4>3. 常见坑</h4>
<ul>
<li>忘记标记访问，无限递归/重复计数。</li>
<li>越界判断顺序错，数组下标异常。</li>
<li>把斜对角也算相邻。</li>
</ul>
<p><b>面试这样答：</b>遍历网格，遇到 1 就计数并 DFS，把连通的 1 改成 0；四方向用 dx/dy 数组，先判越界和访问。时间 O(mn)，空间最坏 O(mn) 递归栈；求最短步数改用 BFS。</p>`,
    code: {
      file: 'Day305Island.java', verified: true,
      src: `import java.util.Arrays;

public class Day305Island {
    static void dfs(char[][] grid, int i, int j) {
        if (i < 0 || j < 0 || i >= grid.length || j >= grid[0].length || grid[i][j] != '1') return;
        grid[i][j] = '0';
        dfs(grid, i + 1, j);
        dfs(grid, i - 1, j);
        dfs(grid, i, j + 1);
        dfs(grid, i, j - 1);
    }

    static int count(char[][] grid) {
        int islands = 0;
        for (int i = 0; i < grid.length; i++)
            for (int j = 0; j < grid[0].length; j++)
                if (grid[i][j] == '1') {
                    islands++;
                    dfs(grid, i, j);
                }
        return islands;
    }

    public static void main(String[] args) {
        char[][] grid = {
            {'1', '1', '0', '0', '0'},
            {'1', '1', '0', '0', '0'},
            {'0', '0', '1', '0', '0'},
            {'0', '0', '0', '1', '1'}};
        System.out.println("islands=" + count(grid));
        System.out.println("visited=" + Arrays.deepToString(grid));
    }
}
`,
      run: 'java Day305Island.java',
      output: `islands=3
visited=[[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]`,
    },
    quiz: [
      { code: '岛屿数量用 DFS 时，访问过的格子怎么处理？', opts: ['保持不变', '改成 0 或 visited', '删除整行'], ans: 1, explain: '标记访问避免重复计数和无限递归。' },
      { code: '求网格中最短路径，更适合用？', opts: ['DFS', 'BFS', '排序'], ans: 1, explain: 'BFS 一层层扩散，第一次到达就是最短步数。' },
      { code: '岛屿数量的时间复杂度？', opts: ['O(m+n)', 'O(mn)', 'O(mn log mn)'], ans: 1, explain: '每个格子最多访问一次。' },
    ],
    recall: [
      ['网格 DFS 的四方向怎么写？', 'dx={1,-1,0,0}、dy={0,0,1,-1}；先判越界和是否访问。'],
      ['岛屿数量的时间/空间复杂度？', '时间 O(mn)；空间最坏 O(mn) 递归栈，BFS 队列最坏 O(mn)。'],
    ],
    task: '<ol><li>手写岛屿数量，覆盖全 1、全 0、单格三种情况。</li><li>做 994 腐烂的橘子，比较 BFS 和 DFS。</li><li>写出递归栈最坏情况。</li></ol>',
    ai: '你是算法面试官。让我先讲四方向和访问标记，再写岛屿数量；只追问越界、复杂度和 BFS 取舍。',
    visual: vis('网格题先写<b>四方向 + 越界/访问判断</b>；连通块用 DFS，最短步数用 BFS', '🏝', '像在一张地图上数海岛：走到一块陆地就把相连的陆地都插上旗子（标记），插过的不再数。', `
<h4 class="vt">网格 DFS 三步</h4>
<div class="steps">
  <div class="st"><b>1</b><span>遍历每个格子</span></div>
  <div class="st"><b>2</b><span>遇到 1 → 计数 + DFS</span></div>
  <div class="st"><b>3</b><span>DFS 标记相连的 1 为 0</span></div>
  <div class="st ok"><b>4</b><span>O(mn) 时间</span></div>
</div>`, [['上下左右', '四方向', '-'], ['走过的标记', 'visited', 'Set'], ['连通块', 'island', '-'], ['最短距离', 'BFS', '层序']]),
  },

  306: {
    goal: '建立 Hot 100 冲刺方法：20 分钟解题模板、按结果安排二刷、错题复盘，避免盲目刷题',
    why: '算法冲刺最怕刷了就忘；用间隔重复和错题二刷，把时间花在不会的题上',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>20 分钟模板</td><td>5 分钟审题 + 10 分钟写 + 5 分钟测试/复杂度</td></tr>
<tr><td>三档结果</td><td>独立做出 / 看提示 / 看题解，决定下次重做间隔</td></tr>
<tr><td>二刷</td><td>只看错题和没独立做出的题，不重复刷会的</td></tr>
<tr><td>题型识别</td><td>看到题先归类：哈希、双指针、滑动窗口、DP、图</td></tr>
</table>
<p><b>结论</b>：刷题的目标不是题量，而是<b>在 20 分钟内稳定写出中等题</b>。按结果安排 1/3/7 天重做，错题写清错因和模板。</p>
<h4>1. 20 分钟怎么分</h4>
<ul>
<li>0~5 分钟：复述题意、边界、例子，识别题型。</li>
<li>5~15 分钟：写代码，先写模板再补细节。</li>
<li>15~20 分钟：跑例子、检查边界、说复杂度。</li>
</ul>
<h4>2. 三档结果</h4>
<p>独立做出 → 7 天后重做；看提示 → 3 天后；看题解 → 1 天后。连续独立做出两次可以拉长到 21/60 天。</p>
<h4>3. 错题复盘</h4>
<p>错题本只写三件事：错因（边界/模板/思路）、正确模板、下次提醒。不要抄整段题解。</p>
<h4>4. 冲刺节奏</h4>
<p>每天 2 题，周末重做错题；考前两周只做错题和中等高频，不再开新题。</p>
<p><b>面试这样答：</b>我用 20 分钟模板练题：5 分钟审题和识别题型，10 分钟写，5 分钟测试和复杂度。按独立/提示/题解三档安排 7/3/1 天重做，错题只记错因和模板，不抄题解。</p>`,
    code: {
      file: 'Day306Plan.java', verified: true,
      src: `public class Day306Plan {
    static int nextReview(String result) {
        return switch (result) {
            case "self" -> 7;
            case "hint" -> 3;
            case "answer" -> 1;
            default -> throw new IllegalArgumentException("unknown result");
        };
    }

    public static void main(String[] args) {
        for (String result : new String[]{"self", "hint", "answer", "self"})
            System.out.println(result + " -> next review in " + nextReview(result) + " day(s)");
        System.out.println("mock: 45 min, 2 medium problems, 20 min each + 5 min review");
    }
}
`,
      run: 'java Day306Plan.java',
      output: `self -> next review in 7 day(s)
hint -> next review in 3 day(s)
answer -> next review in 1 day(s)
self -> next review in 7 day(s)
mock: 45 min, 2 medium problems, 20 min each + 5 min review`,
    },
    quiz: [
      { code: '看题解才做出的题，应该多久后重做？', opts: ['1 天', '7 天', '30 天'], ans: 0, explain: '看题解说明还没掌握，尽快 1 天后重做。' },
      { code: '20 分钟模板里，审题和识别题型占多久？', opts: ['5 分钟', '10 分钟', '15 分钟'], ans: 0, explain: '先花 5 分钟看清题意和题型，再写代码。' },
      { code: '错题本最应该记什么？', opts: ['完整题解', '错因、正确模板、下次提醒', '题目难度'], ans: 1, explain: '记错因和模板，避免下次犯同样的错；抄题解收益低。' },
    ],
    recall: [
      ['Hot 100 三档结果对应的重做间隔？', '独立做出 7 天，看提示 3 天，看题解 1 天；连续独立可拉长到 21/60 天。'],
      ['20 分钟解题模板怎么分？', '5 分钟审题/识别题型，10 分钟写，5 分钟测试和复杂度。'],
    ],
    task: '<ol><li>用今天代码的规则给自己排一周算法计划。</li><li>整理最近 10 道错题，只写错因和模板。</li><li>做一次 45 分钟限时模拟：2 道中等题。</li></ol>',
    ai: '你是算法教练。根据我最近的错题（粘贴），帮我安排 7 天二刷计划；只问错因和模板，不要直接给题解。',
    visual: vis('刷题看<b>20 分钟能否稳定写出</b>，不看题量；错题按 1/3/7 天二刷', '⏳', '像健身：不是每天换新动作，而是把做不标准的动作反复练；练会了再拉长间隔。', `
<h4 class="vt">一道题的闭环</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">5'</div><b>审题</b><span>识别题型</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">10'</div><b>写</b><span>模板 + 细节</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">5'</div><b>测</b><span>边界 + 复杂度</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">1/3/7</div><b>二刷</b><span>按结果</span></div>
</div>`, [['限时练习', '20 min', '-'], ['按结果复习', '间隔重复', 'Anki'], ['只刷不会的', '错题二刷', '-'], ['看到题先归类', '题型识别', '设计模式']]),
  },
};
