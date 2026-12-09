// 第 204～217 天（第 30～31 周：MySQL 原理（下）、消息队列）
// 所有 verified: true 的代码都已在 JDK 21 实际运行，output 为真实输出。
Object.assign(window.DAYS, {
  204: {
    goal: "讲清 ACID 各靠什么实现，能用一段模拟代码演示四种隔离级别下的脏读、不可重复读、幻读",
    why: "隔离级别是 MySQL 面试第一问，后面的 MVCC、锁、日志都是它的展开；线上\"读到别人没提交的数据\"\"两次查询结果不一样\"也都出在这里",
    theory: "\n<table class=\"terms\"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>临键锁</td><td>锁住一条记录加它左边的空隙，防别人插进来；第 206 天细讲</td></tr><tr><td>ReadView</td><td>事务读数据时拍的\"快照名单\"，决定看得见哪些版本；第 205 天细讲</td></tr><tr><td>binlog</td><td>MySQL 记下所有改动的日志，从库靠它同步；第 207 天细讲</td></tr><tr><td>binlog_format=STATEMENT</td><td>binlog 记 SQL 原文，像记\"操作步骤\"，回放结果可能不同</td></tr><tr><td>binlog_format=ROW</td><td>binlog 记每行改前改后的值，像记最终 diff，回放结果确定</td></tr><tr><td>主从不一致</td><td>主库和复制出来的从库数据对不上；复制原理见第 208 天</td></tr><tr><td>@Transactional</td><td>Spring 注解，加在方法上，方法里的 SQL 自动包进一个事务</td></tr></table>\n<p><b>结论</b>：ACID 里 A、I、D 是手段，C 是目的。InnoDB 用 <b>undo log</b> 保证原子性，用 <b>锁 + MVCC</b> 保证隔离性，用 <b>redo log</b> 保证持久性。隔离级别越高，并发问题越少，性能越差。</p>\n<table>\n<tr><th>特性</th><th>人话</th><th>InnoDB 靠什么</th></tr>\n<tr><td><b>A</b> 原子性</td><td>要么全做，要么全不做</td><td>undo log：记下旧值，失败时反着改回去</td></tr>\n<tr><td><b>C</b> 一致性</td><td>转账前后总额不变，约束不被破坏</td><td>由 A、I、D 加上业务代码共同保证</td></tr>\n<tr><td><b>I</b> 隔离性</td><td>并发事务互不干扰</td><td>锁（写写冲突）+ MVCC（读写不冲突）</td></tr>\n<tr><td><b>D</b> 持久性</td><td>提交了就不会丢，断电也不丢</td><td>redo log 先写盘（WAL）</td></tr>\n</table>\n<p><b>三种并发读问题</b>（T1 读，T2 写）：</p>\n<ul>\n<li><b>脏读</b>：T1 读到 T2 <b>还没提交</b>的数据，T2 回滚后，T1 拿着一个从没存在过的值去算账。</li>\n<li><b>不可重复读</b>：T1 两次读<b>同一行</b>，中间 T2 改了并提交，两次结果不一样。重点在\"改\"。</li>\n<li><b>幻读</b>：T1 两次按<b>同一个条件</b>查，中间 T2 插入了新行，第二次多出一行。重点在\"插\"。</li>\n</ul>\n<table>\n<tr><th>隔离级别</th><th>脏读</th><th>不可重复读</th><th>幻读</th><th>实现方式</th></tr>\n<tr><td>READ UNCOMMITTED</td><td>有</td><td>有</td><td>有</td><td>直接读最新数据，不加读锁</td></tr>\n<tr><td>READ COMMITTED（RC）</td><td>无</td><td>有</td><td>有</td><td>MVCC，<b>每条 SELECT</b> 生成一次快照</td></tr>\n<tr><td>REPEATABLE READ（RR，InnoDB 默认）</td><td>无</td><td>无</td><td>标准说\"有\"，InnoDB 基本解决</td><td>MVCC，<b>第一条 SELECT</b> 生成快照后一直复用；当前读加临键锁</td></tr>\n<tr><td>SERIALIZABLE</td><td>无</td><td>无</td><td>无</td><td>普通 SELECT 也加共享锁，读写互相阻塞</td></tr>\n</table>\n<p><b>快照读和当前读</b>：普通 <code>SELECT</code> 是<b>快照读</b>，读 MVCC 里的历史版本，不加锁；<code>SELECT ... FOR UPDATE</code>、<code>UPDATE</code>、<code>DELETE</code>、<code>INSERT</code> 是<b>当前读</b>，读最新版本并加锁。InnoDB 的 RR 下，快照读靠 MVCC 不出幻读，当前读靠<b>临键锁</b>挡住插入。但有一个特例：T1 先快照读，T2 插入并提交，T1 再 <code>UPDATE</code> 这批行（当前读会改到新行），之后 T1 的快照读就能看到这一行，幻读出现了。</p>\n<pre>-- 查看 / 修改当前会话的隔离级别（MySQL 8）\nSELECT @@transaction_isolation;\nSET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;\n\n-- 复现不可重复读：开两个客户端窗口\n-- 窗口 1                                  -- 窗口 2\nBEGIN;\nSELECT balance FROM account WHERE id = 1;  -- 100\n                                           UPDATE account SET balance = 200 WHERE id = 1;  -- 自动提交\nSELECT balance FROM account WHERE id = 1;  -- RC 下 200，RR 下仍是 100\nCOMMIT;</pre>\n<p><b>为什么很多大厂把默认级别改成 RC</b>：RC 基本没有间隙锁，锁冲突和死锁少，并发更高；配合 <code>binlog_format=ROW</code> 不会有主从不一致问题。MySQL 默认 RR 是历史原因：早期 binlog 只有 STATEMENT 格式，RC 下主从会不一致。Spring 里可以用 <code>@Transactional(isolation = Isolation.READ_COMMITTED)</code> 单独指定。</p>\n<p><b>示例代码</b>用\"每次提交后的快照列表 + T2 未提交的修改\"模拟四种级别：RU 把未提交修改也合进来；RC 每次读最新的提交快照；RR 记住第一次读时的快照编号；SERIALIZABLE 让 T1 读过后 T2 的写直接被挡住。</p>\n<p><b>前端类比</b>：脏读像读到了别人表单里还没点保存的草稿；RR 像组件挂载时拷贝一份 store 快照，之后 store 怎么变都不影响这次渲染。</p>\n<p><b>面试这样答：</b>\"ACID 里原子性靠 undo log 回滚，持久性靠 redo log 先写盘，隔离性靠锁和 MVCC，一致性是目的。并发读有脏读、不可重复读、幻读三种问题，对应四种隔离级别：RU 全有，RC 解决脏读，RR 再解决不可重复读，串行化全解决。InnoDB 默认 RR，快照读用 MVCC 复用第一次读时的 ReadView，当前读用临键锁防插入，所以幻读基本解决，但快照读和当前读混用时仍可能出现。我们线上用 RC + ROW 格式 binlog，锁冲突更少。\"</p>",
    code: {
      "file": "IsolationDemo.java",
      "verified": true,
      "src": "import java.util.*;\n\n// 用\"提交快照 + 未提交修改\"模拟 InnoDB 四种隔离级别下，T1 用普通 SELECT 读到什么\npublic class IsolationDemo {\n    enum Level { READ_UNCOMMITTED, READ_COMMITTED, REPEATABLE_READ, SERIALIZABLE }\n\n    static List<Map<Integer, Integer>> commits = new ArrayList<>(); // 每次提交后的全表快照\n    static Map<Integer, Integer> dirty = new TreeMap<>();            // T2 还没提交的修改\n    static Level lv;\n    static int snap;          // RR：T1 第一次读时拿到的快照编号，之后一直用它\n    static boolean t1Locked;  // SERIALIZABLE：T1 读过就持有共享锁\n\n    static void reset(Level level) {\n        commits.clear(); dirty.clear(); lv = level; snap = -1; t1Locked = false;\n        commits.add(new TreeMap<>(Map.of(1, 100, 2, 300))); // 初始：id=1 余额 100，id=2 余额 300\n    }\n\n    static Map<Integer, Integer> last() { return commits.get(commits.size() - 1); }\n\n    // T1 的一次普通 SELECT\n    static Map<Integer, Integer> t1Read() {\n        if (lv == Level.SERIALIZABLE) t1Locked = true;\n        if (lv == Level.REPEATABLE_READ && snap < 0) snap = commits.size() - 1;\n        Map<Integer, Integer> view = new TreeMap<>(lv == Level.REPEATABLE_READ ? commits.get(snap) : last());\n        if (lv == Level.READ_UNCOMMITTED) view.putAll(dirty); // 连别人没提交的都看得见\n        return view;\n    }\n\n    // T2 写：SERIALIZABLE 下 T1 持有共享锁，T2 只能等 T1 结束\n    static boolean t2Write(int id, int val) {\n        if (lv == Level.SERIALIZABLE && t1Locked) return false;\n        dirty.put(id, val);\n        return true;\n    }\n\n    static void t2Commit() { Map<Integer, Integer> m = new TreeMap<>(last()); m.putAll(dirty); commits.add(m); dirty.clear(); }\n\n    // 脏读：T2 改了没提交，T1 读到了，T2 随后回滚\n    static String dirtyRead() {\n        t2Write(1, 200);\n        int v = t1Read().get(1);\n        dirty.clear(); // T2 回滚\n        return v == 200 ? \"有\" : \"无\";\n    }\n\n    // 不可重复读：T1 两次读同一行，中间 T2 改了并提交\n    static String nonRepeatable() {\n        int a = t1Read().get(1);\n        boolean ok = t2Write(1, 200);\n        if (ok) t2Commit();\n        int b = t1Read().get(1);\n        return a != b ? \"有\" : ok ? \"无\" : \"无(T2 被阻塞)\";\n    }\n\n    // 幻读：T1 两次按条件数行数，中间 T2 插入一行并提交\n    static String phantom() {\n        long a = t1Read().values().stream().filter(x -> x >= 100).count();\n        boolean ok = t2Write(3, 500);\n        if (ok) t2Commit();\n        long b = t1Read().values().stream().filter(x -> x >= 100).count();\n        return a != b ? \"有\" : ok ? \"无\" : \"无(T2 被阻塞)\";\n    }\n\n    public static void main(String[] args) {\n        for (Level level : Level.values()) {\n            reset(level); String d = dirtyRead();\n            reset(level); String n = nonRepeatable();\n            reset(level); String p = phantom();\n            System.out.printf(\"%-16s 脏读:%s  不可重复读:%s  幻读:%s%n\", level, d, n, p);\n        }\n    }\n}",
      "run": "java IsolationDemo.java",
      "output": "READ_UNCOMMITTED 脏读:有  不可重复读:有  幻读:有\nREAD_COMMITTED   脏读:无  不可重复读:有  幻读:有\nREPEATABLE_READ  脏读:无  不可重复读:无  幻读:无\nSERIALIZABLE     脏读:无  不可重复读:无(T2 被阻塞)  幻读:无(T2 被阻塞)"
    },
    quiz: [
      {
        "code": "事务 T1 在 READ COMMITTED 下两次读同一行，中间 T2 修改并提交。T1 会看到什么问题？",
        "opts": [
          "脏读",
          "不可重复读",
          "什么问题都没有"
        ],
        "ans": 1,
        "explain": "RC 每条 SELECT 都重新生成快照，第二次能读到 T2 已提交的新值，这就是不可重复读。"
      },
      {
        "code": "InnoDB 的 ACID 中，\"提交后断电也不丢\"主要靠哪个日志？",
        "opts": [
          "undo log",
          "redo log",
          "binlog",
          "slow log"
        ],
        "ans": 1,
        "explain": "持久性靠 redo log：提交时先把 redo 写盘，数据页之后再慢慢刷，断电后用 redo 重做。undo 负责回滚。"
      },
      {
        "code": "RR 级别下执行 SELECT * FROM t WHERE id > 10 FOR UPDATE，属于哪种读？",
        "opts": [
          "快照读，不加锁",
          "当前读，读最新版本并加临键锁"
        ],
        "ans": 1,
        "explain": "FOR UPDATE、UPDATE、DELETE 都是当前读，读最新版本并加锁，RR 下会锁住范围内的记录和间隙。"
      },
      {
        "code": "在 IsolationDemo 里，REPEATABLE_READ 为什么第二次读还是 100？",
        "opts": [
          "T2 的提交失败了",
          "T1 复用了第一次读时的快照编号 snap",
          "T2 被锁阻塞了"
        ],
        "ans": 1,
        "explain": "代码里 RR 第一次读时记下 snap，之后都读 commits.get(snap)，T2 提交的新快照看不到。被阻塞的是 SERIALIZABLE。"
      }
    ],
    recall: [
      [
        "ACID 分别靠什么实现？",
        "原子性靠 undo log，持久性靠 redo log，隔离性靠锁 + MVCC，一致性是前三者加业务共同保证的目的。"
      ],
      [
        "四种隔离级别分别解决了什么？",
        "RU 都不解决；RC 解决脏读；RR 再解决不可重复读，InnoDB 还用 MVCC + 临键锁基本解决幻读；串行化全部解决。"
      ],
      [
        "不可重复读和幻读的区别？",
        "不可重复读是同一行被改了；幻读是同一条件下多出（或少了）行，关键在插入。"
      ]
    ],
    task: "有 MySQL 就开两个客户端窗口，按讲解里的 SQL 在 RC 和 RR 下各复现一次不可重复读，截图记下两次的结果。没有 MySQL 就改 <code>IsolationDemo.java</code>：加一个 <code>lostUpdate()</code> 场景（T1、T2 都先读余额 100，各自加 50 后写回），打印最终余额，说明为什么需要 <code>UPDATE ... SET balance = balance + 50</code> 或 <code>FOR UPDATE</code>。交付：截图或改好的代码 + 3 句话结论。",
    ai: "我今天学了 MySQL 的 ACID 和隔离级别。请你扮演面试官，从\"ACID 各靠什么实现\"开始，一路追问到\"RR 到底有没有解决幻读\"\"为什么有公司改用 RC\"。每次只问一个问题，我答完先指出错误和遗漏，再给一点提示让我补充，不要直接给标准答案。",
  },
  205: {
    goal: "能画出 MVCC 的版本链，按 ReadView 的四个字段手算任意版本是否可见，讲清 RC 和 RR 的区别",
    why: "MVCC 是\"InnoDB 为什么读写不冲突\"的答案，大厂 MySQL 面试几乎必问 ReadView 可见性规则和长事务的危害",
    theory: "\n<p><b>结论</b>：MVCC = <b>版本链 + ReadView</b>。每次修改都把旧值存进 undo log，串成一条链；读的时候拿一个\"快照名单\"（ReadView），沿着链从新往旧找，找到第一个对自己可见的版本就返回。读不加锁，所以读写不冲突。</p>\n<p><b>1. 每行数据的隐藏列</b></p>\n<table>\n<tr><th>隐藏列</th><th>作用</th></tr>\n<tr><td><code>DB_TRX_ID</code></td><td>最后一次修改这行的事务 id</td></tr>\n<tr><td><code>DB_ROLL_PTR</code></td><td>回滚指针，指向 undo log 里的上一个版本</td></tr>\n<tr><td><code>DB_ROW_ID</code></td><td>没有主键时 InnoDB 自动生成的行 id</td></tr>\n</table>\n<p><b>2. ReadView 的四个字段</b></p>\n<ul>\n<li><code>m_ids</code>：生成 ReadView 时还<b>活跃（没提交）</b>的事务 id 列表。</li>\n<li><code>min_trx_id</code>：<code>m_ids</code> 里最小的那个。</li>\n<li><code>max_trx_id</code>：生成时系统<b>下一个要分配</b>的事务 id（不是 m_ids 的最大值，这里常答错）。</li>\n<li><code>creator_trx_id</code>：创建这个 ReadView 的事务自己的 id。</li>\n</ul>\n<p><b>3. 可见性规则</b>（版本的 trx_id 记为 x）：</p>\n<ol>\n<li><code>x == creator_trx_id</code>：自己改的，可见。</li>\n<li><code>x &lt; min_trx_id</code>：拍快照前就提交了，可见。</li>\n<li><code>x &gt;= max_trx_id</code>：拍快照之后才开启，不可见。</li>\n<li>在两者之间：<code>x</code> 在 <code>m_ids</code> 里就不可见（还没提交），不在就可见（已经提交）。</li>\n</ol>\n<p>不可见就顺着 <code>DB_ROLL_PTR</code> 找上一个版本，重复判断。</p>\n<p><b>4. RC 和 RR 唯一的区别是 ReadView 什么时候生成</b>：RC <b>每条 SELECT</b> 都新生成一个，所以能看到别人刚提交的；RR 只在事务里<b>第一条 SELECT</b> 时生成，之后一直复用，所以可重复读。示例代码里 trx 102 提交后，RC 的新视图读到\"李四\"，RR 的旧视图还是\"张三\"。</p>\n<p><b>5. 工程上的坑：长事务</b>。undo log 只有在没有任何 ReadView 还需要它时，才会被后台 purge 线程清理。一个事务开了几小时不提交，它的 ReadView 让所有旧版本都删不掉，undo 空间暴涨，查询要沿着很长的版本链往回找，越来越慢。排查方法：</p>\n<pre>-- 找出运行超过 60 秒的事务\nSELECT trx_id, trx_started, trx_mysql_thread_id\nFROM information_schema.innodb_trx\nWHERE trx_started &lt; NOW() - INTERVAL 60 SECOND;\n\n-- History list length 越大，说明待清理的旧版本越多\nSHOW ENGINE INNODB STATUS;</pre>\n<p>补充：只读事务在第一次写之前不会分配真正的事务 id，所以 <code>innodb_trx</code> 里看到的只读事务 id 是一个很大的临时数。MVCC 只对快照读生效，当前读（<code>FOR UPDATE</code>、<code>UPDATE</code>）总是读最新版本并加锁。</p>\n<p><b>前端类比</b>：版本链像 Redux DevTools 的时间旅行，每个 state 都保留，并能找到上一个；ReadView 像 React 一次渲染拿到的 state 快照，渲染过程中外面再 setState 也不影响这次渲染。</p>\n<p><b>面试这样答：</b>\"MVCC 由版本链和 ReadView 组成。每行有 trx_id 和回滚指针，每次修改把旧版本写进 undo log 串成链。快照读时生成 ReadView，记下活跃事务列表 m_ids、最小活跃 id、下一个要分配的 id 和自己的 id：版本 id 小于最小活跃 id 或是自己的就可见，大于等于下一个 id 不可见，中间看在不在活跃列表里。不可见就沿链找旧版本。RC 每条 SELECT 生成新 ReadView，RR 只在第一条 SELECT 生成。所以要避免长事务，它会让 undo 无法清理，版本链变长。\"</p>",
    code: {
      "file": "MvccDemo.java",
      "verified": true,
      "src": "import java.util.*;\n\n// 模拟 InnoDB 的 MVCC：一行数据的版本链 + ReadView 可见性判断，对比 RC 和 RR\npublic class MvccDemo {\n    record Version(int trxId, String value) {} // 一个版本：哪个事务改的、改成了什么\n\n    // ReadView：拍快照那一刻\"还有哪些事务没提交\"\n    record ReadView(List<Integer> mIds, int minTrxId, int maxTrxId, int creatorTrxId) {\n        boolean visible(int trxId) {\n            if (trxId == creatorTrxId) return true; // 自己改的，看得见\n            if (trxId < minTrxId) return true;      // 拍快照前就已提交\n            if (trxId >= maxTrxId) return false;    // 拍快照后才开启的事务\n            return !mIds.contains(trxId);           // 在区间内：不在活跃列表里（已提交）才看得见\n        }\n        public String toString() { return \"m_ids=\" + mIds + \" min=\" + minTrxId + \" max=\" + maxTrxId; }\n    }\n\n    static Deque<Version> chain = new ArrayDeque<>(); // 头部是最新版本，后面是 undo log 里的旧版本\n    static Set<Integer> active = new TreeSet<>();     // 当前活跃（未提交）的事务\n    static int nextTrxId = 100;\n\n    static int begin() { int id = nextTrxId++; active.add(id); return id; }\n    static void update(int trx, String v) { chain.addFirst(new Version(trx, v)); }\n    static void commit(int trx) { active.remove(trx); }\n\n    static ReadView newView(int creator) {\n        List<Integer> ids = new ArrayList<>(active);\n        return new ReadView(ids, ids.isEmpty() ? nextTrxId : ids.get(0), nextTrxId, creator);\n    }\n\n    // 从最新版本往回找，返回第一个可见的版本\n    static String read(ReadView rv) {\n        for (Version v : chain) if (rv.visible(v.trxId())) return v.value() + \"(trx \" + v.trxId() + \")\";\n        return \"不可见\";\n    }\n\n    public static void main(String[] args) {\n        int t0 = begin(); update(t0, \"张三\"); commit(t0); // trx 100 插入并提交\n\n        int reader = begin();                              // trx 101：只读事务 A\n        int b = begin(); update(b, \"李四\");                // trx 102：改成李四，未提交\n        ReadView rr = newView(reader);                     // A 第一次 SELECT 时生成\n        System.out.println(\"第 1 次读 \" + rr + \" → \" + read(rr));\n\n        commit(b);                                         // 102 提交\n        ReadView rc = newView(reader);                     // RC：每次 SELECT 都新建 ReadView\n        System.out.println(\"102 提交后 RC 新视图 \" + rc + \" → \" + read(rc));\n        System.out.println(\"102 提交后 RR 复用旧视图 → \" + read(rr));\n\n        int c = begin(); update(c, \"王五\"); commit(c);     // trx 103：A 开始后才开启并提交\n        System.out.println(\"103 提交后 RC → \" + read(newView(reader)) + \"，RR → \" + read(rr));\n\n        StringBuilder sb = new StringBuilder(\"版本链：\");\n        for (Version v : chain) sb.append(v.value()).append(\"(\").append(v.trxId()).append(\") -> \");\n        System.out.println(sb.append(\"null\"));\n    }\n}",
      "run": "java MvccDemo.java",
      "output": "第 1 次读 m_ids=[101, 102] min=101 max=103 → 张三(trx 100)\n102 提交后 RC 新视图 m_ids=[101] min=101 max=103 → 李四(trx 102)\n102 提交后 RR 复用旧视图 → 张三(trx 100)\n103 提交后 RC → 王五(trx 103)，RR → 张三(trx 100)\n版本链：王五(103) -> 李四(102) -> 张三(100) -> null"
    },
    quiz: [
      {
        "code": "ReadView: m_ids=[101,102], min_trx_id=101, max_trx_id=103, creator=101\n某版本 trx_id=102，可见吗？",
        "opts": [
          "可见",
          "不可见，102 还在活跃列表里"
        ],
        "ans": 1,
        "explain": "101 ≤ 102 < 103，落在区间内，且 102 在 m_ids 里，说明拍快照时还没提交，不可见。"
      },
      {
        "code": "同一个 ReadView，某版本 trx_id=105，可见吗？",
        "opts": [
          "可见",
          "不可见，它是快照之后才开启的事务"
        ],
        "ans": 1,
        "explain": "105 ≥ max_trx_id=103，是生成 ReadView 之后才开启的事务，一律不可见。"
      },
      {
        "code": "RC 和 RR 在 MVCC 上的区别是？",
        "opts": [
          "RC 不用 MVCC",
          "ReadView 的生成时机：RC 每条 SELECT 都生成，RR 只在第一条 SELECT 生成",
          "RR 读不加锁，RC 读加锁"
        ],
        "ans": 1,
        "explain": "两者都用 MVCC，也都不给普通 SELECT 加锁，区别只在 ReadView 何时生成。"
      },
      {
        "code": "为什么要避免长事务？",
        "opts": [
          "会让 redo log 写满",
          "它的 ReadView 让旧版本 undo 无法 purge，版本链变长、空间膨胀",
          "会自动升级成表锁"
        ],
        "ans": 1,
        "explain": "只要还有 ReadView 可能用到，旧版本就不能删，长事务会拖住整个实例的 undo 清理。"
      }
    ],
    recall: [
      [
        "ReadView 的四个字段？",
        "m_ids 活跃事务列表、min_trx_id 最小活跃 id、max_trx_id 下一个要分配的 id、creator_trx_id 创建者 id。"
      ],
      [
        "MVCC 可见性规则？",
        "是自己或小于 min 可见；大于等于 max 不可见；中间的看是否在 m_ids 里，在就不可见，不可见就沿 undo 版本链找上一个版本。"
      ],
      [
        "RC 和 RR 的 MVCC 区别？",
        "RC 每次 SELECT 生成新 ReadView，能读到别人新提交的；RR 第一次 SELECT 生成后复用，所以可重复读。"
      ]
    ],
    task: "在 <code>MvccDemo.java</code> 里加一个场景：读事务 A 自己执行 <code>update(reader, \"熊大\")</code>，再用 RR 的旧视图读一次，预测输出（提示：<code>creator_trx_id</code> 规则）后运行验证。再画一张版本链图（纸笔或 Excalidraw），标出每个版本的 trx_id 和回滚指针。交付：代码 + 图 + 预测是否正确。",
    ai: "我今天学了 MVCC。请你给我出 4 道\"手算可见性\"题：每题给出版本链（每个版本的 trx_id 和值）和一个 ReadView 的四个字段，让我说出读到哪个值。一次一道，我答完你再判断，答错时只提示我错在哪条规则，不直接给答案。最后问我一个关于长事务的追问。",
  },
  206: {
    goal: "能判断一条 SQL 在 RR 下加的是行锁、间隙锁还是临键锁，锁住哪个范围，会挡住哪些插入",
    why: "\"这条 SQL 加了什么锁\"\"为什么死锁\"是大厂数据库面试的难点题；线上 UPDATE 没走索引锁全表、并发插入死锁都要靠这个分析",
    theory: "\n<table class=\"terms\"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>supremum</td><td>InnoDB 每页末尾一条\"比所有值都大\"的假记录，锁到它就锁住了最大值之后</td></tr></table>\n<p><b>结论</b>：InnoDB 的行锁加在<b>索引</b>上，不是加在行上。RR 下加锁的基本单位是<b>临键锁</b>（左开右闭区间），然后在等值查询时\"退化\"成行锁或间隙锁。间隙锁的唯一目的是<b>挡住插入</b>，防止幻读。</p>\n<table>\n<tr><th>锁</th><th>锁什么</th><th>data_locks 里的 LOCK_MODE</th></tr>\n<tr><td>行锁 Record Lock</td><td>索引上的一条记录</td><td><code>X,REC_NOT_GAP</code></td></tr>\n<tr><td>间隙锁 Gap Lock</td><td>两条记录之间的空隙，开区间，不含记录本身</td><td><code>X,GAP</code></td></tr>\n<tr><td>临键锁 Next-Key Lock</td><td>间隙 + 右边那条记录，左开右闭 <code>(5,10]</code></td><td><code>X</code></td></tr>\n<tr><td>插入意向锁</td><td>INSERT 前申请，和间隙锁冲突</td><td><code>X,GAP,INSERT_INTENTION</code></td></tr>\n</table>\n<p><b>加锁规则</b>（RR 级别，常被总结为\"两个原则、两个优化\"）：</p>\n<ol>\n<li>原则 1：加锁的基本单位是临键锁 <code>(前一个值, 当前值]</code>。</li>\n<li>原则 2：只有查找过程中<b>访问到</b>的对象才加锁。</li>\n<li>优化 1：<b>唯一索引等值</b>查询命中记录时，临键锁退化为<b>行锁</b>。</li>\n<li>优化 2：索引上的<b>等值</b>查询，向右扫到第一个不满足条件的值时，这一段退化为<b>间隙锁</b>。</li>\n</ol>\n<p>以索引上已有 5、10、15、20 为例（示例代码的输出）：</p>\n<table>\n<tr><th>SQL（都是 FOR UPDATE）</th><th>锁住</th><th>为什么</th></tr>\n<tr><td>主键 <code>id = 10</code></td><td>行锁 10</td><td>唯一索引等值命中，优化 1</td></tr>\n<tr><td>主键 <code>id = 7</code>（不存在）</td><td>间隙锁 (5,10)</td><td>扫到 10 不满足，优化 2</td></tr>\n<tr><td>普通索引 <code>c = 10</code></td><td>临键锁 (5,10] + 间隙锁 (10,15)，外加主键上 id=10 的行锁</td><td>普通索引可能有多个 10，要继续扫到 15</td></tr>\n<tr><td>主键 <code>id &gt; 15</code></td><td>(15,20] + (20, supremum]</td><td>范围查询，扫到的每条都加临键锁；20 之后没有真实记录，最后一段锁到 supremum 伪记录，id &gt; 20 的插入全被挡</td></tr>\n<tr><td><code>d = 10</code>（d 没索引）</td><td>所有记录 + 所有间隙</td><td>全表扫描，每条都访问到了，效果等于锁表</td></tr>\n</table>\n<p><b>为什么不写 (20,+∞]</b>：+∞ 不是一个值，数学上只能写开区间 (20,+∞)，右闭的 ] 不成立。InnoDB 的做法是在每个数据页末尾放一条 <b>supremum 伪记录</b>，它比任何值都大，临键锁就锁 (20, supremum]，<code>data_locks</code> 里 LOCK_DATA 显示为 <code>supremum pseudo-record</code>。效果上等于\"20 以后全锁\"。</p>\n<p>范围查询在不同 MySQL 小版本上细节有差异（例如新版本修复过唯一索引范围查询多锁一条记录的问题），答题时说明\"以 8.0 为例\"，并建议用 <code>performance_schema.data_locks</code> 实际验证：</p>\n<pre>BEGIN;\nSELECT * FROM t WHERE c = 10 FOR UPDATE;\n-- 另一个窗口查看当前持有的锁\nSELECT INDEX_NAME, LOCK_TYPE, LOCK_MODE, LOCK_DATA\nFROM performance_schema.data_locks;</pre>\n<p><b>两个线上高频坑</b>：</p>\n<ul>\n<li><b>UPDATE 没走索引</b>：<code>UPDATE t SET ... WHERE d = 10</code>，d 没有索引，全表记录和间隙都被锁，其他写全部卡住。改大表前先 EXPLAIN，或开 <code>sql_safe_updates</code>。</li>\n<li><b>间隙锁死锁</b>：两个事务都执行 <code>SELECT ... WHERE id = 7 FOR UPDATE</code>（记录不存在），间隙锁之间<b>不互斥</b>，两边都拿到 (5,10)；然后都 <code>INSERT id = 7</code>，插入意向锁都要等对方的间隙锁，死锁。\"先查不存在再插入\"的业务改用唯一索引 + <code>INSERT ... ON DUPLICATE KEY UPDATE</code>，或者改 RC 级别（RC 基本不加间隙锁）。</li>\n</ul>\n<p><b>前端类比</b>：行锁像锁住列表里的某一项；间隙锁像禁止在两项之间插入新项，用来保证\"列表长度\"在事务里不变。</p>\n<p><b>面试这样答：</b>\"InnoDB 的锁加在索引上。RR 下基本单位是临键锁，左开右闭；唯一索引等值命中退化成行锁，等值查询扫到不满足的值时退化成间隙锁。比如主键 5、10、15、20，id=7 FOR UPDATE 锁间隙 (5,10)；普通索引 c=10 锁 (5,10] 和 (10,15)；没索引就锁全表。间隙锁只为挡插入，彼此不互斥，所以两个事务对同一个不存在的值 FOR UPDATE 后再插入会死锁。我会先用 data_locks 看实际锁，再考虑加索引、改唯一索引写法或用 RC。\"</p>",
    code: {
      "file": "LockRangeDemo.java",
      "verified": true,
      "src": "import java.util.*;\n\n// 模拟 InnoDB 在 RR 级别下的加锁范围：索引上已有 5、10、15、20 四条记录\n// 原则：加锁基本单位是临键锁 (前一个值, 当前值]；只锁扫描到的记录；等值查询会\"退化\"\npublic class LockRangeDemo {\n    static final int[] IDX = {5, 10, 15, 20};\n    static final int INF = Integer.MAX_VALUE, NEG = Integer.MIN_VALUE;\n\n    record Lock(String type, int lo, int hi) {\n        // 另一个事务往这个索引里插入 x，会不会被挡住\n        boolean blocksInsert(int x) {\n            return switch (type) {\n                case \"行锁\" -> false;\n                case \"间隙锁\" -> lo < x && x < hi;\n                default -> lo < x && x <= hi; // 临键锁 = 间隙 + 右边那条记录\n            };\n        }\n        public String toString() {\n            String l = lo == NEG ? \"-∞\" : String.valueOf(lo), h = hi == INF ? \"supremum\" : String.valueOf(hi); // 最后一段锁到 supremum 伪记录\n            return switch (type) {\n                case \"行锁\" -> \"行锁 \" + lo;\n                case \"间隙锁\" -> \"间隙锁 (\" + l + \",\" + h + \")\";\n                default -> \"临键锁 (\" + l + \",\" + h + \"]\";\n            };\n        }\n    }\n\n    static int prev(int v) { int p = NEG; for (int x : IDX) if (x < v) p = x; return p; }\n    static int next(int v) { for (int x : IDX) if (x > v) return x; return INF; }\n    static boolean has(int v) { return Arrays.stream(IDX).anyMatch(x -> x == v); }\n\n    // 唯一索引等值：命中 → 退化成行锁；没命中 → 退化成间隙锁\n    static List<Lock> uniqueEq(int v) {\n        return has(v) ? List.of(new Lock(\"行锁\", v, v)) : List.of(new Lock(\"间隙锁\", prev(v), next(v)));\n    }\n    // 普通索引等值：值可能重复，要继续扫到下一个不相等的值，最后一段退化成间隙锁\n    static List<Lock> normalEq(int v) {\n        if (!has(v)) return List.of(new Lock(\"间隙锁\", prev(v), next(v)));\n        return List.of(new Lock(\"临键锁\", prev(v), v), new Lock(\"间隙锁\", v, next(v)));\n    }\n    // 范围查询 > v：扫到的每条记录加临键锁，最后锁到 supremum（InnoDB 页里\"比所有值都大\"的伪记录）\n    static List<Lock> rangeGt(int v) {\n        List<Lock> r = new ArrayList<>();\n        for (int x : IDX) if (x > v) r.add(new Lock(\"临键锁\", prev(x), x));\n        r.add(new Lock(\"临键锁\", IDX[IDX.length - 1], INF));\n        return r;\n    }\n    // 没有索引：全表扫描，每条记录 + 每个间隙都被锁，相当于锁表\n    static List<Lock> noIndex() { return rangeGt(NEG); }\n\n    static void show(String sql, List<Lock> locks) {\n        StringBuilder sb = new StringBuilder();\n        for (int x : new int[]{7, 12, 25}) {\n            boolean blocked = locks.stream().anyMatch(l -> l.blocksInsert(x));\n            sb.append(\" 插\").append(x).append(blocked ? \"阻塞\" : \"成功\");\n        }\n        System.out.println(sql + \" → \" + locks + \" |\" + sb);\n    }\n\n    public static void main(String[] args) {\n        show(\"主键 id=10      \", uniqueEq(10));\n        show(\"主键 id=7       \", uniqueEq(7));\n        show(\"普通索引 c=10   \", normalEq(10));\n        show(\"主键 id>15      \", rangeGt(15));\n        show(\"无索引 d=10     \", noIndex());\n    }\n}",
      "run": "java LockRangeDemo.java",
      "output": "主键 id=10       → [行锁 10] | 插7成功 插12成功 插25成功\n主键 id=7        → [间隙锁 (5,10)] | 插7阻塞 插12成功 插25成功\n普通索引 c=10    → [临键锁 (5,10], 间隙锁 (10,15)] | 插7阻塞 插12阻塞 插25成功\n主键 id>15       → [临键锁 (15,20], 临键锁 (20,supremum]] | 插7成功 插12成功 插25阻塞\n无索引 d=10      → [临键锁 (-∞,5], 临键锁 (5,10], 临键锁 (10,15], 临键锁 (15,20], 临键锁 (20,supremum]] | 插7阻塞 插12阻塞 插25阻塞"
    },
    quiz: [
      {
        "code": "主键已有 5、10、15、20，RR 下执行：\nSELECT * FROM t WHERE id = 12 FOR UPDATE;\n锁住什么？",
        "opts": [
          "行锁 12",
          "间隙锁 (10,15)",
          "临键锁 (10,15]"
        ],
        "ans": 1,
        "explain": "12 不存在，唯一索引等值查询扫到 15 不满足，退化为间隙锁 (10,15)，15 本身不锁。"
      },
      {
        "code": "两个间隙锁锁的是同一个间隙 (5,10)，会冲突吗？",
        "opts": [
          "会，第二个要等第一个释放",
          "不会，间隙锁之间不互斥，只和插入意向锁冲突"
        ],
        "ans": 1,
        "explain": "间隙锁只为了阻止插入，两个事务可以同时持有，这正是\"先查后插\"死锁的根源。"
      },
      {
        "code": "UPDATE t SET x = 1 WHERE d = 10;  -- d 列没有索引\nRR 下会怎样？",
        "opts": [
          "只锁 d=10 那几行",
          "扫全表，所有记录和间隙都被锁，相当于锁表",
          "不加锁"
        ],
        "ans": 1,
        "explain": "锁加在扫描过的索引记录上，没索引就走主键全表扫描，每条都加临键锁。"
      },
      {
        "code": "只看区间本身：临键锁 (5,10] 的范围包含记录 10 吗？包含记录 5 吗？",
        "opts": [
          "包含 10，不包含 5",
          "包含 5，不包含 10",
          "都包含"
        ],
        "ans": 0,
        "explain": "左开右闭：包含记录 10，不含 5（5 属于前一个区间 (-∞,5]）。所以这把锁会锁住记录 10（别人不能改、删它），并挡住往 5 和 10 之间插入新值。"
      }
    ],
    recall: [
      [
        "行锁、间隙锁、临键锁分别锁什么？",
        "行锁锁一条索引记录；间隙锁锁两条记录间的开区间；临键锁是间隙加右边记录，左开右闭。"
      ],
      [
        "RR 下加锁的两个原则两个优化？",
        "基本单位是临键锁、只锁访问到的对象；唯一索引等值命中退化为行锁，等值查询最后不满足的一段退化为间隙锁。"
      ],
      [
        "\"先查不存在再插入\"为什么会死锁？",
        "两个事务对不存在的值 FOR UPDATE 都拿到同一个间隙锁（不互斥），各自插入时插入意向锁要等对方的间隙锁，互相等待。"
      ]
    ],
    task: "在 <code>LockRangeDemo.java</code> 里加一个方法 <code>normalRange(lo, hi)</code>，模拟普通索引上 <code>c &gt;= 10 AND c &lt; 15</code> 的加锁：扫到的 10、15 各加临键锁 (5,10]、(10,15]（范围查询不做等值退化）。打印锁范围和插入 7、12、16 的结果。有 MySQL 的话再用 <code>data_locks</code> 实际查一次，记下和模拟结果的差异。交付：代码 + 一句话结论。",
    ai: "我今天学了 InnoDB 的行锁、间隙锁、临键锁。请给我出 5 道判断题：每题给出表结构（哪些列有主键 / 普通索引 / 无索引）、已有数据和一条 FOR UPDATE 或 UPDATE 语句，让我说出加锁范围和哪些 INSERT 会被阻塞。一次一道，我答完你点评，答错只告诉我违反了哪条规则。最后出一道死锁分析题。",
  },
  207: {
    goal: "讲清 redo、undo、binlog 各自的作用，能说出两阶段提交每个崩溃点重启后是提交还是回滚",
    why: "\"MySQL 怎么保证数据不丢\"\"为什么要两阶段提交\"是 MySQL 原理的压轴题；主从不一致、数据恢复都要用到这三种日志",
    theory: "\n<table class=\"terms\"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>fsync</td><td>系统调用，强制把操作系统缓存里的数据真正写到磁盘</td></tr><tr><td>操作系统缓存 page cache</td><td>写文件先落到内存缓存，系统稍后再刷盘；断电会丢</td></tr><tr><td>物理日志</td><td>记\"第几页第几字节改成什么\"，像记 DOM 节点的具体改动</td></tr><tr><td>逻辑日志</td><td>记\"执行了哪条 SQL / 哪行改前改后\"，像记 Redux action</td></tr><tr><td>组提交</td><td>多个事务攒一批只 fsync 一次，像请求合并 batch</td></tr><tr><td>并行复制</td><td>从库用多个线程同时回放 binlog，追主库更快</td></tr></table>\n<p><b>结论</b>：redo 管<b>崩溃恢复</b>（已提交的不丢），undo 管<b>回滚和 MVCC</b>，binlog 管<b>主从复制和备份恢复</b>。redo 和 binlog 是两个模块各写各的，用<b>两阶段提交</b>保证两份日志对一个事务的结论一致。</p>\n<table>\n<tr><th></th><th>redo log</th><th>undo log</th><th>binlog</th></tr>\n<tr><td>属于</td><td>InnoDB 引擎</td><td>InnoDB 引擎</td><td>MySQL Server 层，所有引擎都有</td></tr>\n<tr><td>记什么</td><td>物理日志：\"某页某偏移改成了什么\"</td><td>逻辑反向操作：旧值</td><td>逻辑日志：SQL 语句或行的前后值</td></tr>\n<tr><td>干什么</td><td>崩溃后重做已提交的修改</td><td>回滚；给 MVCC 提供历史版本</td><td>从库复制、按时间点恢复</td></tr>\n<tr><td>怎么写</td><td>固定大小，循环写</td><td>随事务产生，由 purge 清理</td><td>追加写，写满换下一个文件</td></tr>\n</table>\n<p><b>WAL（先写日志）</b>：改数据时只改内存里的页（Buffer Pool），同时把改动顺序写进 redo log；数据页之后再慢慢刷盘。顺序写日志比随机写数据页快得多，断电时用 redo 把没刷盘的修改重做一遍。</p>\n<p><b>一条 UPDATE 的完整流程</b>：</p>\n<ol>\n<li>执行器调用 InnoDB 找到这一行，所在页不在内存就从磁盘读进 Buffer Pool。</li>\n<li>写 undo log，记下旧值（用于回滚和 MVCC）。</li>\n<li>修改 Buffer Pool 里的页，这时它是\"脏页\"。</li>\n<li>写 redo log，状态标记为 <b>prepare</b>。</li>\n<li>写 binlog。</li>\n<li>把 redo log 状态改成 <b>commit</b>，事务提交完成。</li>\n</ol>\n<p><b>崩溃恢复规则</b>：redo 是 commit 就提交；redo 是 prepare 时，去 binlog 找这个事务的 XID，binlog 完整就提交，不完整就用 undo 回滚。示例代码在每个位置断电，主库和从库最终都一致。</p>\n<p><b>为什么不能只写一份或者分开写</b>：</p>\n<ul>\n<li>先写 redo 提交再写 binlog，中间崩溃：主库重启后有这次修改，binlog 没有，从库少了一次更新，<b>主从不一致</b>。</li>\n<li>先写 binlog 再写 redo，中间崩溃：主库没这次修改，从库有，同样不一致。</li>\n</ul>\n<p><b>\"双 1\"配置</b>保证提交后不丢：</p>\n<pre>innodb_flush_log_at_trx_commit = 1  # 每次提交 redo 都 fsync 到磁盘（0/2 更快但可能丢 1 秒）\nsync_binlog = 1                     # 每次提交 binlog 都 fsync\nbinlog_format = ROW                 # 记录行的前后值，主从最安全\n\n-- 查看 binlog 内容\nSHOW BINARY LOGS;\nmysqlbinlog --base64-output=decode-rows -v binlog.000012</pre>\n<table>\n<tr><th>innodb_flush_log_at_trx_commit</th><th>提交时做什么</th><th>什么情况会丢约 1 秒数据</th></tr>\n<tr><td>0</td><td>提交时什么都不做，后台每秒写一次并 fsync</td><td>MySQL 进程崩溃就会丢</td></tr>\n<tr><td><b>1</b></td><td>每次提交都写入并 fsync 到磁盘</td><td>不丢（最安全，最慢）</td></tr>\n<tr><td>2</td><td>每次提交只写到<b>操作系统缓存</b>，后台约每秒 fsync</td><td>MySQL 进程挂了不丢（数据在系统缓存里）；机器断电或操作系统崩溃会丢</td></tr>\n</table>\n<p>每次提交都 fsync 两次很慢，MySQL 用<b>组提交</b>（group commit）把多个事务的刷盘合并成一次。它和并行复制的关系：能在同一组里一起提交的事务，说明彼此没有锁冲突，binlog 会标记它们属于同一组，从库就可以让多个线程<b>同时回放</b>这一组，这就是并行复制。</p>\n<p><b>前端类比</b>：undo 像编辑器的 Ctrl+Z 历史栈；binlog 像 git 提交记录，从库就是不停 <code>git pull</code> 回放的另一台机器；redo 像离线应用先写进 IndexedDB 的操作队列，断网恢复后重放。</p>\n<p><b>面试这样答：</b>\"redo 是 InnoDB 的物理日志，循环写，用于崩溃恢复，保证持久性；undo 记录旧值，用于回滚和 MVCC；binlog 是 Server 层的逻辑日志，追加写，用于主从复制和备份恢复。更新时先写 undo、改内存页，然后 redo prepare、写 binlog、redo commit，这就是两阶段提交。崩溃后 redo 是 prepare 就看 binlog 里有没有这个 XID，有就提交，没有就回滚，保证主库和从库对同一事务结论一致。生产上配双 1 加 ROW 格式。\"</p>",
    code: {
      "file": "TwoPhaseCommit.java",
      "verified": true,
      "src": "import java.util.*;\n\n// 模拟 update balance=200（原值 100）的提交过程：在不同位置崩溃，重启后主库和从库各是什么值\npublic class TwoPhaseCommit {\n    static String redo;     // redo log 里这条事务的状态：无 / prepare / commit\n    static boolean binlog;  // binlog 里有没有这条事务（带 XID）\n\n    // 按顺序执行写盘步骤，执行完 crashAfter 步后\"断电\"\n    static void runUntilCrash(List<String> steps, int crashAfter) {\n        redo = \"无\"; binlog = false;\n        // 写 undo（旧值 100）和改 Buffer Pool 在内存里，断电即丢，所以不用记\n        for (int i = 0; i < crashAfter && i < steps.size(); i++) {\n            switch (steps.get(i)) {\n                case \"redo-prepare\" -> redo = \"prepare\";\n                case \"binlog\" -> binlog = true;\n                case \"redo-commit\" -> redo = \"commit\";\n            }\n        }\n    }\n\n    // 崩溃恢复：redo 已 commit 直接提交；prepare 状态就去 binlog 找 XID，找到才提交\n    static int recoverMaster() {\n        if (redo.equals(\"commit\")) return 200;\n        if (redo.equals(\"prepare\") && binlog) return 200;\n        return 100; // 其余情况用 undo 回滚\n    }\n\n    static int replica() { return binlog ? 200 : 100; } // 从库只认 binlog\n\n    static void report(String name, List<String> steps, int crashAfter) {\n        runUntilCrash(steps, crashAfter);\n        int m = recoverMaster(), s = replica();\n        String where = crashAfter >= steps.size() ? \"未崩溃\" : \"崩在 \" + steps.get(crashAfter) + \" 之前\";\n        System.out.printf(\"[%s] %s：主库=%d 从库=%d %s%n\", name, where, m, s, m == s ? \"一致\" : \"不一致!\");\n    }\n\n    public static void main(String[] args) {\n        List<String> twoPc = List.of(\"redo-prepare\", \"binlog\", \"redo-commit\");\n        for (int k = 0; k <= twoPc.size(); k++) report(\"两阶段提交\", twoPc, k);\n\n        // 反例：不用两阶段提交，两份日志各写各的\n        report(\"先 redo 后 binlog\", List.of(\"redo-commit\", \"binlog\"), 1);\n        report(\"先 binlog 后 redo\", List.of(\"binlog\", \"redo-commit\"), 1);\n    }\n}",
      "run": "java TwoPhaseCommit.java",
      "output": "[两阶段提交] 崩在 redo-prepare 之前：主库=100 从库=100 一致\n[两阶段提交] 崩在 binlog 之前：主库=100 从库=100 一致\n[两阶段提交] 崩在 redo-commit 之前：主库=200 从库=200 一致\n[两阶段提交] 未崩溃：主库=200 从库=200 一致\n[先 redo 后 binlog] 崩在 binlog 之前：主库=200 从库=100 不一致!\n[先 binlog 后 redo] 崩在 redo-commit 之前：主库=100 从库=200 不一致!"
    },
    quiz: [
      {
        "code": "崩溃时 redo log 状态是 prepare，binlog 里有完整的这条事务。重启后？",
        "opts": [
          "回滚",
          "提交",
          "丢弃 binlog"
        ],
        "ans": 1,
        "explain": "binlog 已经完整，从库会执行它，主库也必须提交，才能主从一致。"
      },
      {
        "code": "崩溃时 redo 是 prepare，binlog 还没写。重启后？",
        "opts": [
          "回滚",
          "提交"
        ],
        "ans": 0,
        "explain": "binlog 里没有，从库不会执行，主库用 undo 回滚，双方都没有这次修改。"
      },
      {
        "code": "哪个日志是 MySQL Server 层的、所有存储引擎都有？",
        "opts": [
          "redo log",
          "undo log",
          "binlog"
        ],
        "ans": 2,
        "explain": "redo 和 undo 是 InnoDB 特有的，binlog 在 Server 层。"
      },
      {
        "code": "innodb_flush_log_at_trx_commit = 2 意味着什么？",
        "opts": [
          "每次提交都 fsync，最安全",
          "每次提交写到操作系统缓存，约每秒 fsync，操作系统崩溃可能丢约 1 秒数据",
          "不写 redo"
        ],
        "ans": 1,
        "explain": "1 是每次 fsync；2 写到 OS page cache，MySQL 进程挂了不丢，机器断电可能丢；0 每秒写一次。"
      }
    ],
    recall: [
      [
        "redo、undo、binlog 各干什么？",
        "redo 崩溃恢复保证持久性；undo 回滚和提供 MVCC 历史版本；binlog 主从复制和按时间点恢复。"
      ],
      [
        "两阶段提交的顺序和恢复规则？",
        "redo prepare → 写 binlog → redo commit。恢复时 redo commit 直接提交；prepare 就看 binlog 有没有 XID，有提交、没有回滚。"
      ],
      [
        "为什么需要两阶段提交？",
        "redo 和 binlog 分属引擎和 Server 两层，分开写时中间崩溃会让主库和从库（或备份恢复出的库）对同一事务结论不同。"
      ]
    ],
    task: "在 <code>TwoPhaseCommit.java</code> 的 <code>main</code> 里再加一个场景：\"binlog 写了一半（不完整，没有 XID）时崩溃\"。提示：给 binlog 加一个状态，<code>recoverMaster</code> 只认完整的 binlog。运行后写 3 句话：这种情况主库和从库各是多少，为什么一致。交付：代码 + 3 句话。",
    ai: "我今天学了 redo / undo / binlog 和两阶段提交。请你扮演字节的数据库面试官，从\"一条 UPDATE 语句的执行过程\"开始问，逐步追问到\"每个崩溃点怎么恢复\"\"双 1 配置为什么慢、怎么优化\"。每次只问一个问题，我答完先指出错误和遗漏，再给提示让我补，不要直接给答案。",
  },
  208: {
    goal: "讲清主从复制的流程和延迟原因，能给出\"写完马上读\"的解决方案，知道分库分表要解决哪些新问题",
    why: "读写分离和分库分表是\"数据量和并发上来之后怎么办\"的标准答案，系统设计面试必考；主从延迟导致\"刚改的数据看不到\"是常见线上问题",
    theory: "\n<table class=\"terms\"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>QPS</td><td>每秒请求数，衡量系统忙不忙</td></tr><tr><td>GTID</td><td>全局事务 ID，每个事务在整个集群里唯一的编号</td></tr><tr><td>WAIT_FOR_EXECUTED_GTID_SET</td><td>MySQL 函数：在从库上等到某个 GTID 回放完再返回，可设超时</td></tr><tr><td>ShardingSphere</td><td>Java 分库分表中间件，按配置把 SQL 路由到对应分表</td></tr><tr><td>缓存击穿</td><td>热点 key 过期瞬间大量请求打到数据库；见第 12、16 周</td></tr></table>\n<p><b>结论</b>：主从复制就是从库<b>拉主库的 binlog 来回放</b>。它天生是异步的，所以读写分离一定会遇到\"刚写完从从库读，读到旧数据\"。分库分表解决单库扛不住的问题，代价是跨分片查询、分布式事务、全局 ID 这些新问题。</p>\n<p><b>1. 复制流程（三个线程）</b></p>\n<ol>\n<li>主库提交事务时写 binlog，<b>dump 线程</b>把新的 binlog 发给从库。</li>\n<li>从库 <b>IO 线程</b>收到后写进本地的 relay log（中继日志）。</li>\n<li>从库 <b>SQL 线程</b>（5.7 以后是多个 worker 并行）读 relay log 回放。</li>\n</ol>\n<table>\n<tr><th>复制模式</th><th>主库什么时候返回成功</th><th>特点</th></tr>\n<tr><td>异步（默认）</td><td>写完自己的 binlog 就返回</td><td>最快；主库宕机可能丢最后几个事务</td></tr>\n<tr><td>半同步</td><td>至少一个从库写进 relay log 后返回</td><td>多一次网络往返，基本不丢</td></tr>\n<tr><td>组复制 MGR</td><td>多数节点达成一致后返回</td><td>强一致，延迟最高</td></tr>\n</table>\n<p><b>2. 主从延迟的原因</b>：大事务（一次删 100 万行，从库也要回放这么久）；从库机器配置差；从库上跑大查询抢资源；老版本单线程回放。监控看 <code>SHOW REPLICA STATUS</code> 里的 <code>Seconds_Behind_Source</code>（老版本叫 <code>Seconds_Behind_Master</code>）。</p>\n<p><b>3. 写完马上读的解决方案</b></p>\n<table>\n<tr><th>方案</th><th>做法</th><th>代价</th></tr>\n<tr><td>① 关键读走主库</td><td>改完个人资料、支付结果查询这类强一致读强制走主库</td><td>主库压力变大，要控制范围</td></tr>\n<tr><td>② 写后一段时间读主</td><td>用户写完后 1～3 秒内，他的读请求都走主库（标记存 Redis 或 Cookie）</td><td>时间窗口是估计值</td></tr>\n<tr><td>③ 比较位点 / GTID</td><td>记下这次写的 GTID，从库 <code>WAIT_FOR_EXECUTED_GTID_SET</code> 等到回放完再读，超时就读主库</td><td>最精确，实现复杂</td></tr>\n<tr><td>④ 前端乐观更新</td><td>提交成功后前端直接用本地数据更新界面，不立刻重新拉取</td><td>只适合展示类场景</td></tr>\n</table>\n<p>示例代码对比了两种读法：不做任何处理、全部读从库（对照组，读到\"小熊\"旧值），和表里的<b>方案 ③ 比较位点</b>（从库没追上这次写就读主库）。</p>\n<p><b>4. 分库分表</b></p>\n<ul>\n<li><b>垂直拆分</b>：按业务把用户、订单、消息拆到不同的库，或把大字段拆到单独的表。</li>\n<li><b>水平拆分</b>：同一张表按<b>分片键</b>拆成多张结构相同的表，例如 <code>message_0</code>～<code>message_15</code>。</li>\n<li><b>什么时候拆</b>：经验上单表超过千万级、索引放不进内存、单库写入 QPS 或磁盘到瓶颈。能先加索引、做归档、加缓存、读写分离就先不拆。</li>\n<li><b>拆完的新问题</b>：查询不带分片键要扫所有分片；跨分片分页和排序；跨库事务；自增 id 不能用，要用雪花算法等全局 ID；扩容时要迁移数据。</li>\n</ul>\n<pre># ShardingSphere-JDBC 分表配置片段（行表达式用 $->{} 写法）\nrules:\n  - !SHARDING\n    tables:\n      message:\n        actualDataNodes: ds0.message_$->{0..15}\n        tableStrategy:\n          standard:\n            shardingColumn: conversation_id\n            shardingAlgorithmName: msg_mod\n    shardingAlgorithms:\n      msg_mod:\n        type: INLINE\n        props:\n          algorithm-expression: message_$->{conversation_id % 16}</pre>\n<p><b>前端类比</b>：从库像 CDN 节点，源站更新后要等一会儿才同步过去，刚发布完立刻访问可能拿到旧文件，所以关键资源要回源。</p>\n<p><b>面试这样答：</b>\"主从复制是主库 dump 线程发 binlog，从库 IO 线程写 relay log，SQL 线程并行回放，默认异步，可以开半同步。延迟主要来自大事务、从库配置低和大查询。写完马上读，我们对强一致的读强制走主库，其他读用写后几秒内读主的标记，要求更高的可以用 GTID 等待。数据量再大就按分片键水平分表，比如消息表按会话 id 取模，保证一个会话的消息在一张表；代价是不带分片键的查询要广播、需要全局 ID 和扩容迁移方案。\"</p>",
    code: {
      "file": "ReplicaLagDemo.java",
      "verified": true,
      "src": "import java.util.*;\n\n// 模拟主从延迟：从库按 binlog 位点追主库；读写分离下\"刚改完马上读\"可能读到旧数据\npublic class ReplicaLagDemo {\n    static Map<String, String> master = new HashMap<>(), replica = new HashMap<>();\n    static List<String[]> binlog = new ArrayList<>(); // 主库 binlog，每条是 [key, value]\n    static int applied = 0;                           // 从库已经回放到第几条\n\n    // 写永远走主库，返回这次写对应的 binlog 位点\n    static int write(String k, String v) {\n        master.put(k, v);\n        binlog.add(new String[]{k, v});\n        return binlog.size();\n    }\n\n    // 从库回放 n 条 binlog（真实环境里是 IO 线程拉取 + SQL 线程回放）\n    static void replicate(int n) {\n        for (; n > 0 && applied < binlog.size(); n--, applied++) {\n            String[] e = binlog.get(applied);\n            replica.put(e[0], e[1]);\n        }\n    }\n\n    // 不做处理：读全部走从库（对照组）\n    static String readReplica(String k) { return \"从库:\" + replica.get(k); }\n\n    // 方案③：比较位点，从库还没回放到这次写的位点就读主库（类似 GTID 等待的思路）\n    static String readByPos(String k, int writePos) {\n        return applied >= writePos ? \"从库:\" + replica.get(k) : \"主库:\" + master.get(k);\n    }\n\n    // 分表路由：同一个会话的消息落在同一张表\n    static String route(long conversationId) { return \"message_\" + conversationId % 4; }\n\n    public static void main(String[] args) {\n        write(\"nick:1\", \"小熊\");\n        replicate(10);                                   // 从库追平\n        int pos = write(\"nick:1\", \"大熊\");               // 用户改昵称\n        write(\"order:9\", \"PAID\");                       // 其他写入，从库继续落后\n        System.out.println(\"延迟 = \" + (binlog.size() - applied) + \" 条 binlog\");\n        System.out.println(\"改完立刻读，全读从库 → \" + readReplica(\"nick:1\") + \"（读到旧值）\");\n        System.out.println(\"改完立刻读，方案③ → \" + readByPos(\"nick:1\", pos));\n\n        replicate(1);                                    // 从库追上了改昵称那条\n        System.out.println(\"追上 1 条后，方案③ → \" + readByPos(\"nick:1\", pos));\n        System.out.println(\"延迟 = \" + (binlog.size() - applied) + \" 条 binlog\");\n\n        for (long cid : new long[]{1001, 1002, 1005}) System.out.println(\"会话 \" + cid + \" → \" + route(cid));\n    }\n}",
      "run": "java ReplicaLagDemo.java",
      "output": "延迟 = 2 条 binlog\n改完立刻读，全读从库 → 从库:小熊（读到旧值）\n改完立刻读，方案③ → 主库:大熊\n追上 1 条后，方案③ → 从库:大熊\n延迟 = 1 条 binlog\n会话 1001 → message_1\n会话 1002 → message_2\n会话 1005 → message_1"
    },
    quiz: [
      {
        "code": "从库上负责把 relay log 回放成数据的是哪个线程？",
        "opts": [
          "dump 线程",
          "IO 线程",
          "SQL 线程（或并行回放的 worker）"
        ],
        "ans": 2,
        "explain": "主库 dump 线程发送 binlog，从库 IO 线程接收写 relay log，SQL 线程回放。"
      },
      {
        "code": "用户改完昵称立刻刷新页面，看到的还是旧昵称。最可能的原因？",
        "opts": [
          "缓存击穿",
          "读写分离下读到了还没追上的从库",
          "事务隔离级别是 RR"
        ],
        "ans": 1,
        "explain": "写在主库，读在从库，从库回放有延迟。解决办法是这类读走主库或等从库追上。"
      },
      {
        "code": "消息表按 message_id 取模分表，\"查某个会话最近 20 条消息\"会怎样？",
        "opts": [
          "只查一张表",
          "要查所有分表再合并排序",
          "无法查询"
        ],
        "ans": 1,
        "explain": "查询条件里没有分片键，路由层不知道这个会话的消息在哪几张表，只能广播到所有分表。就算数据实际只落在其中两三张（第 209 天示例平均 2 张），也得全部查一遍才知道。所以分片键要选最常用的查询条件。"
      }
    ],
    recall: [
      [
        "MySQL 主从复制流程？",
        "主库写 binlog，dump 线程发给从库；从库 IO 线程写 relay log，SQL 线程回放。默认异步，可开半同步。"
      ],
      [
        "主从延迟下\"写完马上读\"怎么办？",
        "强一致的读走主库；写后几秒内该用户读主库；或记录 GTID 等从库回放到再读，超时读主库。"
      ],
      [
        "分库分表带来哪些问题？",
        "不带分片键要全分片扫描、跨分片分页排序、分布式事务、全局 ID、扩容数据迁移。"
      ]
    ],
    task: "在 <code>ReplicaLagDemo.java</code> 里实现方案 2\"写后 N 步内读主库\"：用一个 <code>Map&lt;String, Integer&gt;</code> 记录每个 key 最后一次写的位点，读的时候如果 <code>当前位点 - 写位点 &lt; 3</code> 就读主库。打印改昵称后连续 4 次读的来源。交付：代码 + 一句话说明它和比较位点方案的区别。",
    ai: "我今天学了主从复制、读写分离和分库分表。请你扮演阿里的面试官，出一道场景题：IM 系统的消息表每天新增 5000 万条，问我怎么设计存储。请一步步追问：读写分离怎么做、主从延迟怎么处理、分片键怎么选、扩容怎么迁移。每次只问一个问题，我答完你点评并指出漏掉的风险，不要直接给方案。",
  },
  209: {
    goal: "项目日 M30：写出知识库项目消息表的分表方案和读写分离方案，用代码验证分片键和扩容的数据迁移量",
    why: "\"数据量涨 100 倍你怎么办\"是项目深挖必问题。手里有一份带数字的设计文档，比空谈\"分库分表\"有说服力得多",
    theory: "\n<table class=\"terms\"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>AbstractRoutingDataSource</td><td>Spring 提供的\"数据源路由器\"，每次取连接前问你要用哪个库</td></tr><tr><td>TransactionSynchronizationManager</td><td>Spring 记录当前线程事务状态的工具类，可查是否只读事务</td></tr><tr><td>HintManager</td><td>ShardingSphere 的\"强制路由\"开关，可指定这次查询走主库</td></tr><tr><td>/*master*/ 标记</td><td>写在 SQL 里的注释，代理中间件看到就把这条 SQL 发给主库</td></tr><tr><td>雪花算法</td><td>用时间戳 + 机器号 + 序号拼出全局唯一 ID；第 219 天细讲</td></tr><tr><td>UUID</td><td>随机生成的 36 位字符串 ID，唯一但无序</td></tr></table>\n<p>今天是<b>项目日（3 小时）</b>，交付物是一份<b>设计文档</b>，可以不写实现代码。按下面 8 步走，每步都在文档里留一节。</p>\n<p><b>第 1 步：摸清现状（20 分钟）</b>。列出 <code>message</code> 表字段、索引、当前行数、每天新增量、读写比例、最常见的 3 条查询。关键点：用真实数字或合理估算，例如\"每个活跃用户每天 50 条消息，1 万日活就是每天 50 万行，一年 1.8 亿行\"。坑：只写\"数据量很大\"，没有数字，面试官无法判断方案是否必要。</p>\n<p><b>第 2 步：选分片键（30 分钟）</b>。最常见的查询是\"按会话分页拉消息\"，所以选 <code>conversation_id</code>，同一会话的消息落在同一张表，不用跨表查询。对比写进文档：</p>\n<table>\n<tr><th>候选分片键</th><th>优点</th><th>问题</th></tr>\n<tr><td>message_id</td><td>数据最均匀</td><td>一个会话的消息散在多张表（示例代码里平均落在 2 张），但查询时不知道是哪几张，只能广播查全部分表再合并</td></tr>\n<tr><td>user_id</td><td>查\"我的会话\"方便</td><td>一个会话有多个参与者时不知道该放谁那边</td></tr>\n<tr><td><b>conversation_id</b></td><td>会话内查询只打一张表</td><td>超大会话（大群）会成热点，需要单独处理</td></tr>\n</table>\n<p><b>第 3 步：定分表数量（15 分钟）</b>。按\"单表控制在 1000 万行左右、能撑 2～3 年\"估算，再取 <b>2 的幂</b>，例如 16 张。2 的幂的好处见第 6 步。</p>\n<p><b>第 4 步：全局 ID 和分页（20 分钟）</b>。分表后不能用自增主键，用雪花算法生成 <code>message_id</code>（趋势递增，含时间）。不用 UUID：它是无序的长字符串，当主键时新行会随机插到 B+ 树中间，频繁页分裂，索引也更大。会话内分页用游标：<code>WHERE conversation_id = ? AND id &lt; ? ORDER BY id DESC LIMIT 20</code>，索引 <code>(conversation_id, id)</code>，顺便避免第 29 周讲的深分页。</p>\n<p><b>第 5 步：读写分离（25 分钟）</b>。1 主 2 从，写和\"发完消息立刻拉取\"走主库，历史消息翻页走从库。写清主从延迟的处理办法：发送接口返回完整消息，前端直接追加到列表（乐观更新），不立刻重新拉；必须强一致的读加 <code>/*master*/</code> 标记或 ShardingSphere 的 <code>HintManager.setWriteRouteOnly()</code> 强制走主库。</p>\n<pre>// Spring 自己实现读写路由的核心：按当前线程的标记决定数据源\npublic class RoutingDataSource extends AbstractRoutingDataSource {\n    @Override\n    protected Object determineCurrentLookupKey() {\n        return DbContext.isForceMaster() || !TransactionSynchronizationManager.isCurrentTransactionReadOnly()\n                ? \"master\" : \"slave\";\n    }\n}</pre>\n<p><b>第 6 步：扩容和数据迁移（30 分钟）</b>。翻倍扩容（16 → 32）时，每条数据要么不动，要么从 <code>t_i</code> 搬到 <code>t_(i+16)</code>，只迁移约一半；16 → 24 要迁移约 2/3，而且到处都要搬（示例代码算出 49% 和 66%）。迁移步骤写进文档：</p>\n<ol>\n<li>新老表<b>双写</b>（以老表为准）。</li>\n<li>后台任务按批次把历史数据拷到新表。</li>\n<li>对账：按会话比对行数和最大 id。</li>\n<li>灰度切读到新表，观察错误率。</li>\n<li>切写，停双写，老表保留一段时间后下线。每一步都能回退。</li>\n</ol>\n<p><b>第 7 步：风险清单（20 分钟）</b>。超大会话热点（单独的表或按时间二次拆分）；后台\"按关键词搜全部消息\"不带分片键，交给 Elasticsearch；跨表事务尽量避免，会话表和消息表的一致性用消息队列做最终一致（下周内容）。</p>\n<p><b>第 8 步：用代码验证（20 分钟）</b>。运行下面的 <code>ShardRouter.java</code>，把\"平均扫几张表\"\"每张表行数\"\"扩容迁移比例\"三个数字贴进文档。</p>",
    code: {
      "file": "ShardRouter.java",
      "verified": true,
      "src": "import java.util.*;\n\n// M30：消息表分表方案验证。对比按 message_id 分表和按 conversation_id 分表，再算扩容要搬多少数据\npublic class ShardRouter {\n    record Msg(long id, long conversationId) {}\n\n    static int route(long key, int tables) { return (int) (key % tables); }\n\n    public static void main(String[] args) {\n        // 造 1 万条消息、1000 个会话；会话 id 用固定公式打散，保证每次运行结果一样\n        List<Msg> msgs = new ArrayList<>();\n        for (long id = 1; id <= 10_000; id++) msgs.add(new Msg(id, id * 7919 % 1000 + 1));\n\n        // 1. 查一个会话的消息要扫几张表\n        for (String by : List.of(\"message_id\", \"conversation_id\")) {\n            Map<Long, Set<Integer>> touched = new HashMap<>();\n            for (Msg m : msgs) {\n                long key = by.equals(\"message_id\") ? m.id() : m.conversationId();\n                touched.computeIfAbsent(m.conversationId(), k -> new HashSet<>()).add(route(key, 16));\n            }\n            double avg = touched.values().stream().mapToInt(Set::size).average().orElse(0);\n            System.out.printf(\"按 %s 分 16 张表：查一个会话平均扫 %.1f 张表%n\", by, avg);\n        }\n\n        // 2. 数据是否均匀：每张表的行数\n        int[] rows = new int[16];\n        for (Msg m : msgs) rows[route(m.conversationId(), 16)]++;\n        IntSummaryStatistics st = Arrays.stream(rows).summaryStatistics();\n        System.out.println(\"每张表行数：最少 \" + st.getMin() + \"，最多 \" + st.getMax());\n\n        // 3. 扩容：16 → 32（翻倍）和 16 → 24（不翻倍）各要搬多少行\n        for (int to : new int[]{32, 24}) {\n            int moved = 0;\n            boolean onlyToPlus16 = true;\n            for (Msg m : msgs) {\n                int a = route(m.conversationId(), 16), b = route(m.conversationId(), to);\n                if (a != b) { moved++; if (b != a + 16) onlyToPlus16 = false; }\n            }\n            System.out.printf(\"16 → %d 张表：要迁移 %d 行（%d%%），只从 t_i 搬到 t_(i+16)：%s%n\",\n                    to, moved, moved * 100 / msgs.size(), onlyToPlus16);\n        }\n    }\n}",
      "run": "java ShardRouter.java",
      "output": "按 message_id 分 16 张表：查一个会话平均扫 2.0 张表\n按 conversation_id 分 16 张表：查一个会话平均扫 1.0 张表\n每张表行数：最少 620，最多 630\n16 → 32 张表：要迁移 4960 行（49%），只从 t_i 搬到 t_(i+16)：true\n16 → 24 张表：要迁移 6650 行（66%），只从 t_i 搬到 t_(i+16)：false"
    },
    quiz: [
      {
        "code": "消息表的主要查询是\"按会话分页拉消息\"，分片键选哪个最合适？",
        "opts": [
          "message_id",
          "conversation_id",
          "created_at"
        ],
        "ans": 1,
        "explain": "分片键要等于最常用查询的条件，这样一次查询只路由到一张表。"
      },
      {
        "code": "分表数量从 16 扩到 32（取模路由），数据怎么移动？",
        "opts": [
          "全部重新分布",
          "约一半数据从 t_i 搬到 t_(i+16)，其余不动",
          "不用迁移"
        ],
        "ans": 1,
        "explain": "x % 32 只可能等于 x % 16 或 x % 16 + 16，所以翻倍扩容迁移量最小、规则最简单。"
      },
      {
        "code": "分表后消息主键怎么生成？",
        "opts": [
          "继续用每张表的自增 id",
          "雪花算法等全局唯一、趋势递增的 ID",
          "UUID 字符串当主键"
        ],
        "ans": 1,
        "explain": "各表自增会重复；UUID 无序会导致 B+ 树频繁页分裂。雪花 ID 全局唯一且趋势递增。"
      }
    ],
    recall: [
      [
        "消息表为什么按 conversation_id 分表？",
        "最常见的查询是按会话拉消息，同一会话落在同一张表，查询只打一张表，不用跨表合并。"
      ],
      [
        "为什么分表数量取 2 的幂并翻倍扩容？",
        "翻倍时每条数据要么不动要么搬到 i+N，只迁移一半，路由规则简单，便于双写和对账。"
      ],
      [
        "不停机迁移数据的步骤？",
        "双写 → 历史数据分批拷贝 → 对账 → 灰度切读 → 切写并停双写 → 老表保留后下线，每步可回退。"
      ]
    ],
    task: "在项目仓库新建 <code>docs/m30-sharding.md</code>，按 8 步写出：① 现状和数据量估算 ② 分片键选择和理由（含对比表）③ 分表数量 ④ 全局 ID 与游标分页 ⑤ 读写分离和主从延迟处理 ⑥ 扩容与迁移步骤 ⑦ 风险清单 ⑧ <code>ShardRouter.java</code> 跑出的三个数字。最后写一段 30 秒面试讲法。完成后到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我写了知识库项目的消息表分表与读写分离设计文档（粘贴在下面）。请你按大厂架构评审的标准审阅：分片键是否合理、数据量估算是否有依据、扩容迁移能否回退、主从延迟处理是否覆盖了关键场景。只指出问题和你会追问的点，不要替我改写方案。",
  },
  210: {
    goal: "闭卷复盘第 30 周：把隔离级别 → MVCC → 锁 → 日志 → 复制分表串成一条线，能连续回答面试官的追问",
    why: "MySQL 原理面试是连环追问，单点会了不够，要能从\"隔离级别\"一路讲到\"主从一致\"",
    theory: "\n<p>今天是<b>复盘日（约 2 小时）</b>，<b>不要先翻笔记</b>：</p>\n<ol>\n<li><b>10 分钟</b>：白纸闭卷，画出 MVCC 版本链 + ReadView 四个字段，写出两阶段提交的 3 步和恢复规则。</li>\n<li><b>15 分钟</b>：做下面的周测，再到\"复习\"页把本周卡片过一遍。</li>\n<li><b>15 分钟</b>：对照第 204～208 天，找出白纸上漏掉的和测验错的。</li>\n<li><b>40 分钟</b>：到\"面试\"页选 <b>数据库与中间件</b> 类型做一轮模拟面试；时间够再做一轮 <b>项目深挖</b>，让面试官追问你的 M30 分表文档。</li>\n<li><b>10 分钟</b>：把错题记进错题本，规划下周。</li>\n</ol>\n<p><b>本周知识地图</b>（面试官常按这个顺序追问）：</p>\n<table>\n<tr><th>层次</th><th>必须能讲出的点</th><th>来自</th></tr>\n<tr><td>隔离级别</td><td>ACID 各靠什么、三种读问题、四种级别、快照读 vs 当前读、为什么有公司用 RC</td><td>第 204 天</td></tr>\n<tr><td>MVCC</td><td>隐藏列、undo 版本链、ReadView 四字段、可见性规则、RC/RR 区别、长事务危害</td><td>第 205 天</td></tr>\n<tr><td>锁</td><td>行锁 / 间隙锁 / 临键锁、两个原则两个优化、无索引锁全表、间隙锁死锁</td><td>第 206 天</td></tr>\n<tr><td>日志</td><td>redo / undo / binlog 对比、WAL、两阶段提交和崩溃恢复、双 1 配置</td><td>第 207 天</td></tr>\n<tr><td>扩展</td><td>复制三线程、半同步、主从延迟与写后读、分片键、全局 ID、翻倍扩容</td><td>第 208～209 天</td></tr>\n</table>\n<p><b>串讲练习</b>：用 3 分钟讲完\"一条 UPDATE 从发出到从库生效\"：加什么锁 → 写 undo → 改内存页 → redo prepare → binlog → redo commit → 从库拉 binlog 回放 → 读写分离下怎么读到新值。</p>",
    quiz: [
      {
        "code": "InnoDB 默认隔离级别下，普通 SELECT 怎么做到\"可重复读\"？",
        "opts": [
          "给读到的行加共享锁",
          "第一条 SELECT 生成 ReadView，之后复用",
          "每次读都去主库"
        ],
        "ans": 1,
        "explain": "RR 下普通 SELECT 是快照读，不加锁，靠复用同一个 ReadView。"
      },
      {
        "code": "ReadView 中 max_trx_id 的含义？",
        "opts": [
          "m_ids 里最大的事务 id",
          "生成 ReadView 时系统下一个要分配的事务 id",
          "已提交的最大事务 id"
        ],
        "ans": 1,
        "explain": "这是高频易错点，它不是活跃列表的最大值。"
      },
      {
        "code": "普通索引 c 上已有 5、10、15，RR 下 SELECT * FROM t WHERE c = 10 FOR UPDATE，插入 c=12 会怎样？",
        "opts": [
          "成功",
          "被阻塞",
          "报主键冲突"
        ],
        "ans": 1,
        "explain": "普通索引等值查询会锁 (5,10] 和间隙 (10,15)，12 落在间隙里。"
      },
      {
        "code": "两阶段提交中，崩溃时 redo 为 prepare 且 binlog 完整，恢复后？",
        "opts": [
          "回滚",
          "提交"
        ],
        "ans": 1,
        "explain": "binlog 完整意味着从库会执行，主库也要提交才能一致。"
      },
      {
        "code": "主从复制默认是什么模式？",
        "opts": [
          "同步",
          "半同步",
          "异步"
        ],
        "ans": 2,
        "explain": "默认异步，主库写完自己的 binlog 就返回，所以会有延迟和极端情况下丢数据。"
      },
      {
        "code": "分表从 16 张扩到 32 张，哪个说法正确？",
        "opts": [
          "所有数据都要重新分布",
          "大约一半数据要迁移，且只从 t_i 迁到 t_(i+16)",
          "扩容不需要停双写"
        ],
        "ans": 1,
        "explain": "取模翻倍扩容的迁移量最小，规则也最简单。"
      }
    ],
    recall: [
      [
        "用一句话串起本周：一条 UPDATE 发生了什么？",
        "按索引加锁 → 写 undo → 改 Buffer Pool → redo prepare → 写 binlog → redo commit → 从库拉 binlog 回放。"
      ],
      [
        "本周最容易错的 3 个点？",
        "max_trx_id 是下一个要分配的 id；间隙锁之间不互斥；redo prepare 时看 binlog 决定提交还是回滚。（写出你自己的版本）"
      ]
    ],
    task: "在 <code>java-365/week30-review.md</code> 写周复盘：① 本周掌握了什么（按知识地图五层各写一句）② 周测和模拟面试错了哪些、为什么 ③ 把\"一条 UPDATE 到从库生效\"的 3 分钟串讲写成文字稿 ④ 下周目标。push 到 GitHub。",
    ai: "你是腾讯的后端面试官，请就 MySQL 原理对我做一轮 20 分钟的模拟面试：从隔离级别开始，按\"隔离级别 → MVCC → 锁 → 日志与两阶段提交 → 主从复制与分库分表\"逐层追问，至少问一道加锁范围判断题和一道场景设计题。每次只问一个问题，我答完先点评再追问，不要直接给答案。结束后按\"原理准确性、表达清晰度、工程经验\"三项各打 1～5 分，并列出我最该补的 3 个点。",
  },
  211: {
    goal: "能说清 MQ 的三大作用（解耦、异步、削峰）和它带来的三个新问题，并能按场景在 RabbitMQ、RocketMQ、Kafka 之间做选型",
    why: "\"项目里为什么用 MQ、为什么选这个 MQ\"是简历上写了 MQ 必被问的第一题；答不出代价，面试官会认为你只是跟风引入",
    theory: "\n<table class=\"terms\"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>RPC</td><td>远程过程调用：像调本地函数一样调另一台服务的接口，类似 fetch 封装成函数</td></tr></table>\n<p><b>结论</b>：MQ 是一个<b>存消息的中转站</b>。生产者把消息放进去就走，消费者按自己的节奏取。它换来<b>解耦、异步、削峰</b>，代价是<b>系统更复杂、多了一个要保证可用的组件、消息可能丢 / 重 / 乱序</b>。</p>\n<table>\n<tr><th>作用</th><th>没有 MQ</th><th>有 MQ</th></tr>\n<tr><td><b>解耦</b></td><td>下单代码里直接调积分、短信、搜索；新加一个\"推荐系统\"要改下单代码</td><td>下单只发一条\"订单已支付\"消息，谁关心谁订阅，下单代码不用改</td></tr>\n<tr><td><b>异步</b></td><td>接口耗时 = 所有下游耗时之和（示例 700ms）</td><td>写库 + 发消息就返回（示例 55ms），下游慢慢做</td></tr>\n<tr><td><b>削峰</b></td><td>秒杀时 1000 请求/秒直接打到只能扛 300/秒的下游，下游被打挂</td><td>请求先进队列，下游按 300/秒消费，堆积几秒后消化完</td></tr>\n</table>\n<p>示例代码还演示了<b>故障隔离</b>：短信服务挂了，同步方案整单失败；MQ 方案下单照样成功，短信消息留在队列里等重试。</p>\n<p><b>引入 MQ 的三个代价</b>（面试一定要主动说）：</p>\n<ul>\n<li><b>可用性降低</b>：MQ 挂了，所有依赖它的链路都受影响，所以 MQ 本身要集群部署。</li>\n<li><b>复杂度上升</b>：要处理消息丢失、重复消费、顺序错乱、消息积压，这周后面四天讲的都是这些。</li>\n<li><b>一致性问题</b>：下单成功了，积分可能几秒后才到账，业务要接受<b>最终一致</b>。</li>\n</ul>\n<p><b>不该用 MQ 的场景</b>：调用方必须马上拿到结果才能继续，比如\"扣库存是否成功\"决定能不能下单，这种用同步 RPC。</p>\n<p><b>选型对比</b>（吞吐是量级，具体看机器和配置）：</p>\n<table>\n<tr><th></th><th>RabbitMQ</th><th>RocketMQ</th><th>Kafka</th></tr>\n<tr><td>语言 / 出身</td><td>Erlang，AMQP 协议</td><td>Java，阿里开源，经历过双十一</td><td>Scala/Java，LinkedIn 开源</td></tr>\n<tr><td>单机吞吐</td><td>万级</td><td>十万级</td><td>十万到百万级</td></tr>\n<tr><td>延迟</td><td>很低（微秒到毫秒）</td><td>毫秒级</td><td>毫秒级，批量越大越高</td></tr>\n<tr><td>特色功能</td><td>路由规则灵活（exchange）</td><td>事务消息、延迟消息、顺序消息、重试和死信队列内置</td><td>超高吞吐、消息可长期保存和回溯，生态对接 Flink、Spark</td></tr>\n<tr><td>适合</td><td>中小规模业务、路由复杂</td><td><b>业务消息</b>：订单、支付、通知</td><td><b>日志、埋点、数据管道、流处理</b></td></tr>\n</table>\n<p><b>我们项目的选择</b>：文档入库、订单通知这类业务消息用 <b>RocketMQ</b>（Java 生态好，重试和死信开箱即用）；用户行为埋点、调用日志上报用 <b>Kafka</b>。</p>\n<p><b>前端类比</b>：MQ 像 <code>EventEmitter</code> 发布订阅，但消息会持久化、能跨机器、消费者挂了消息还在；削峰像给高频事件加一个缓冲队列，按固定节奏处理，而不是每来一个就同步执行。</p>\n<p><b>面试这样答：</b>\"我们用 MQ 主要为了三件事：解耦，下单只发一条消息，积分、通知、搜索各自订阅；异步，接口从几百毫秒降到几十毫秒；削峰，大促流量先进队列，下游按能力消费。代价是多了一个要高可用的组件，还要处理丢失、重复、顺序和积压，业务要接受最终一致。选型上业务消息用 RocketMQ，因为事务消息、延迟消息、重试死信都内置；日志和埋点这种大吞吐场景用 Kafka。\"</p>",
    code: {
      "file": "MqDecoupleDemo.java",
      "verified": true,
      "src": "import java.util.*;\n\n// 用模拟耗时（不是真实计时）对比\"同步调用下游\"和\"发 MQ 异步\"，再看削峰：突发流量先进队列\npublic class MqDecoupleDemo {\n    record Downstream(String name, int costMs, boolean up) {}\n\n    public static void main(String[] args) {\n        int core = 50, sendMq = 5; // 下单写库 50ms，发一条消息 5ms\n        List<Downstream> ds = List.of(\n                new Downstream(\"加积分\", 200, true),\n                new Downstream(\"发短信\", 300, false), // 短信服务挂了\n                new Downstream(\"写搜索索引\", 150, true));\n\n        // 同步：一个个调过去，耗时相加，任何一个挂了整单失败\n        int sync = core;\n        boolean syncOk = true;\n        for (Downstream d : ds) { sync += d.costMs(); if (!d.up()) syncOk = false; }\n        System.out.println(\"同步调用：耗时 \" + sync + \"ms，下单\" + (syncOk ? \"成功\" : \"失败（短信挂了连累下单）\"));\n\n        // 异步：下单写库 + 发一条消息就返回，下游各自订阅\n        Deque<String> pending = new ArrayDeque<>();\n        for (Downstream d : ds) if (!d.up()) pending.add(d.name());\n        System.out.println(\"发 MQ：耗时 \" + (core + sendMq) + \"ms，下单成功，消息里待重试的下游：\" + pending);\n\n        // 削峰：前 2 秒每秒来 1000 个请求，下游每秒最多处理 300 个\n        int[] incoming = {1000, 1000, 0, 0, 0, 0, 0, 0};\n        int capacity = 300, backlog = 0;\n        StringBuilder sb = new StringBuilder(\"队列堆积：\");\n        for (int sec = 0; sec < incoming.length; sec++) {\n            backlog += incoming[sec];\n            backlog -= Math.min(backlog, capacity);\n            sb.append(\"第\").append(sec + 1).append(\"秒=\").append(backlog).append(\" \");\n        }\n        System.out.println(sb.toString().trim());\n        System.out.println(\"下游始终按 \" + capacity + \"/秒 处理，没被 1000/秒 的洪峰打垮\");\n    }\n}",
      "run": "java MqDecoupleDemo.java",
      "output": "同步调用：耗时 700ms，下单失败（短信挂了连累下单）\n发 MQ：耗时 55ms，下单成功，消息里待重试的下游：[发短信]\n队列堆积：第1秒=700 第2秒=1400 第3秒=1100 第4秒=800 第5秒=500 第6秒=200 第7秒=0 第8秒=0\n下游始终按 300/秒 处理，没被 1000/秒 的洪峰打垮"
    },
    quiz: [
      {
        "code": "下单接口要调用加积分（200ms）、发短信（300ms）、写搜索（150ms），改成发 MQ 后最大的收益是？",
        "opts": [
          "积分加得更快",
          "接口响应时间不再是所有下游之和，下游故障不影响下单",
          "消息绝对不会丢"
        ],
        "ans": 1,
        "explain": "异步 + 解耦。MQ 本身也可能丢消息，需要额外机制保证。"
      },
      {
        "code": "下面哪个场景不适合用 MQ？",
        "opts": [
          "下单后发通知短信",
          "下单前必须确认库存扣减成功",
          "用户行为日志上报"
        ],
        "ans": 1,
        "explain": "调用方要马上根据结果决定下一步，应该用同步调用。"
      },
      {
        "code": "做用户行为埋点、每天几十亿条日志，优先选？",
        "opts": [
          "RabbitMQ",
          "Kafka",
          "不用 MQ，直接写 MySQL"
        ],
        "ans": 1,
        "explain": "Kafka 吞吐最高，消息可长期保留、支持回溯，和大数据生态对接好。"
      }
    ],
    recall: [
      [
        "MQ 的三大作用？",
        "解耦（发布订阅，新增下游不改上游）、异步（缩短接口耗时）、削峰（突发流量先进队列，下游按能力消费）。"
      ],
      [
        "引入 MQ 的代价？",
        "可用性依赖 MQ 集群；要处理丢失、重复、乱序、积压；数据变成最终一致。"
      ],
      [
        "RocketMQ 和 Kafka 怎么选？",
        "业务消息选 RocketMQ（事务、延迟、顺序消息，重试死信内置）；日志、埋点、流处理选 Kafka（吞吐最高、可回溯）。"
      ]
    ],
    task: "列出你的知识库项目里 3 个适合改成 MQ 的地方（例如：文档上传后解析入库、对话结束后统计 Token 用量、新文档入库后通知订阅者），每个写清：生产者是谁、消费者是谁、为什么适合异步、能接受多长的延迟。再写 1 个<b>不适合</b>用 MQ 的地方和原因。交付：一张 4 行的表格，记进 <code>docs/mq-plan.md</code>。",
    ai: "我今天学了 MQ 的作用和选型。请你扮演面试官，先问我\"你的项目为什么要用 MQ\"，然后追问\"不用会怎样\"\"引入后带来了什么新问题\"\"为什么选 RocketMQ 不选 Kafka\"。每次只问一个问题，我答完你指出说得空泛或不准确的地方，给一点提示让我补充，不要直接给答案。",
  },
  212: {
    goal: "能画出 RocketMQ 和 Kafka 的架构图，讲清 Topic、队列 / 分区、消费者组、位点之间的关系",
    why: "后面的可靠投递、顺序消息、积压扩容全都建立在\"队列 / 分区 + 消费者组\"这个模型上；面试官常让你现场画架构图",
    theory: "\n<table class=\"terms\"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>page cache</td><td>操作系统用空闲内存缓存文件内容，读写先走内存</td></tr><tr><td>用户态 / 内核态</td><td>普通程序跑在用户态；读写磁盘网卡要切到内核态由系统做</td></tr><tr><td>零拷贝</td><td>数据不经过应用程序内存，直接从文件缓存送到网卡</td></tr><tr><td>sendfile</td><td>Linux 系统调用：把文件内容直接发到网络连接，Kafka 用它零拷贝</td></tr><tr><td>mmap</td><td>把文件映射成一段内存，读写内存就是读写文件，RocketMQ 用它</td></tr><tr><td>长轮询</td><td>请求发过去没消息就挂着等，有消息或超时才返回</td></tr><tr><td>日志压缩</td><td>Kafka 对同一个 key 只保留最新一条消息，像 Map 只留最新值</td></tr><tr><td>ZooKeeper</td><td>分布式协调服务，老版 Kafka 用它存元数据和选主</td></tr></table>\n<p><b>结论</b>：两者模型几乎一样：<b>Topic 拆成多个队列（RocketMQ 叫 MessageQueue，Kafka 叫 Partition）</b>，并行度由队列数决定。<b>同一个消费者组内</b>，一个队列同一时刻只给一个消费者；<b>不同消费者组</b>之间互不影响，各自记自己的消费位点。</p>\n<p><b>RocketMQ 的组件</b></p>\n<ul>\n<li><b>NameServer</b>：路由注册中心，记录\"哪个 Topic 在哪些 Broker 上\"。节点之间不通信，无状态，挂一台不影响。</li>\n<li><b>Broker</b>：存消息，主从部署。所有 Topic 的消息都<b>顺序追加到同一个 CommitLog 文件</b>，再给每个队列建一个轻量的 ConsumeQueue 索引（记 CommitLog 偏移量）。</li>\n<li><b>Producer / Consumer</b>：启动时从 NameServer 拉路由，直接连 Broker 收发。</li>\n</ul>\n<p><b>Kafka 的组件</b></p>\n<ul>\n<li><b>Broker</b>：存消息。每个 Partition 是一个独立的日志目录，按段（segment）追加写。</li>\n<li><b>副本</b>：每个 Partition 有一个 leader 和多个 follower，读写都走 leader；跟得上 leader 的副本集合叫 <b>ISR</b>。</li>\n<li><b>Controller</b>：负责选 leader、管元数据。Kafka 3.x 起用内置的 <b>KRaft</b> 替代 ZooKeeper，4.0 已完全移除 ZooKeeper。</li>\n<li><b>位点</b>：消费者组的 offset 存在内部 Topic <code>__consumer_offsets</code> 里。</li>\n</ul>\n<table>\n<tr><th></th><th>RocketMQ</th><th>Kafka</th></tr>\n<tr><td>存储</td><td>所有 Topic 共用一个 CommitLog</td><td>每个 Partition 一组文件</td></tr>\n<tr><td>Topic / 分区很多时</td><td>依然是顺序写，影响小</td><td>文件太多，磁盘写变得随机，性能下降</td></tr>\n<tr><td>消费方式</td><td>Push 模式本质是长轮询 Pull</td><td>Pull</td></tr>\n<tr><td>内置功能</td><td>重试队列、死信队列、延迟消息、事务消息</td><td>幂等生产者、事务（读-处理-写）、日志压缩</td></tr>\n</table>\n<p><b>为什么都这么快</b>：① 顺序追加写磁盘；② 利用操作系统 page cache，刚写的消息大多直接从内存读；③ 零拷贝（Kafka 用 sendfile，RocketMQ 用 mmap），数据不经过用户态；④ 批量发送和压缩。</p>\n<p><b>消费者组与 Rebalance</b>：组内消费者增减、队列数变化时，会重新分配队列，这个过程叫 Rebalance。示例代码里 4 个队列：组内 2 个消费者各拿 2 个；5 个消费者时第 5 个分不到队列，<b>空闲</b>。这就是\"加消费者不一定能加快消费\"的原因（第 215 天会用到）。</p>\n<pre>// RocketMQ 原生客户端：生产者（KEYS 用于按业务 key 查消息）\nDefaultMQProducer producer = new DefaultMQProducer(\"order_producer_group\");\nproducer.setNamesrvAddr(\"127.0.0.1:9876\");\nproducer.start();\nMessage msg = new Message(\"order_paid\", \"TagA\", \"order-1001\", body);\nSendResult r = producer.send(msg);           // 同步发送，等 Broker 返回\n\n// 消费者：同一个 consumerGroup 的实例分摊队列\nDefaultMQPushConsumer consumer = new DefaultMQPushConsumer(\"points_group\");\nconsumer.setNamesrvAddr(\"127.0.0.1:9876\");\nconsumer.subscribe(\"order_paid\", \"*\");\nconsumer.registerMessageListener((MessageListenerConcurrently) (msgs, ctx) -&gt; {\n    msgs.forEach(m -&gt; addPoints(m));\n    return ConsumeConcurrentlyStatus.CONSUME_SUCCESS;\n});\nconsumer.start();</pre>\n<p><b>前端类比</b>：Topic 像一个频道，队列像频道里的多条车道；消费者组像一个团队，车道分给团队成员各管几条；另一个团队订阅同一频道，拿到的是完整的一份，互不影响。</p>\n<p><b>面试这样答：</b>\"RocketMQ 由 NameServer、Broker、生产者和消费者组成，NameServer 做无状态的路由注册，Broker 主从部署，所有消息顺序写进一个 CommitLog，再按队列建 ConsumeQueue 索引。Kafka 由 Broker 和 Controller 组成，Topic 分成多个 Partition，每个 Partition 有 leader 和 follower 副本，新版本用 KRaft 替代 ZooKeeper。两者的消费模型一样：组内一个队列只给一个消费者，组之间各自记位点，所以并行度上限是队列数。快的原因是顺序写、page cache、零拷贝和批量。\"</p>",
    code: {
      "file": "MqArchDemo.java",
      "verified": true,
      "src": "import java.util.*;\n\n// 模拟 Topic → 多个队列（分区），消费者组内分摊队列、组之间各自独立消费，各记各的位点\npublic class MqArchDemo {\n    static final int QUEUES = 4;\n    static List<List<String>> topic = new ArrayList<>(); // topic.get(i) 就是第 i 个队列里的消息\n\n    // 平均分配：队列按顺序切成连续的几段分给消费者（RocketMQ 默认策略、Kafka RangeAssignor 都是这个思路）\n    static Map<String, List<Integer>> assign(List<String> consumers) {\n        Map<String, List<Integer>> r = new LinkedHashMap<>();\n        for (String c : consumers) r.put(c, new ArrayList<>());\n        int n = consumers.size(), per = QUEUES / n, extra = QUEUES % n, q = 0;\n        for (int i = 0; i < n; i++) {\n            int cnt = per + (i < extra ? 1 : 0);\n            for (int k = 0; k < cnt; k++) r.get(consumers.get(i)).add(q++);\n        }\n        return r;\n    }\n\n    // 一个消费者组消费一遍：每个消费者只拉自己分到的队列，位点按\"组 + 队列\"记录\n    static void consume(String group, List<String> consumers) {\n        Map<String, List<Integer>> plan = assign(consumers);\n        int[] offset = new int[QUEUES];\n        System.out.println(group + \" 分配：\" + plan);\n        for (var e : plan.entrySet()) {\n            List<String> got = new ArrayList<>();\n            for (int q : e.getValue()) { got.addAll(topic.get(q)); offset[q] = topic.get(q).size(); }\n            System.out.println(\"  \" + e.getKey() + \" 消费 \" + got);\n        }\n        System.out.println(\"  \" + group + \" 位点 \" + Arrays.toString(offset));\n    }\n\n    public static void main(String[] args) {\n        for (int i = 0; i < QUEUES; i++) topic.add(new ArrayList<>());\n        // 生产者：按订单号取模选队列，同一订单的消息一定在同一个队列\n        for (int orderId = 1; orderId <= 8; orderId++) topic.get(orderId % QUEUES).add(\"订单\" + orderId);\n        System.out.println(\"Topic order_paid 的 4 个队列：\" + topic);\n\n        consume(\"积分组\", List.of(\"c1\", \"c2\"));       // 组内 2 个消费者分摊\n        consume(\"通知组\", List.of(\"n1\"));             // 另一个组独立消费全部消息\n        consume(\"扩容后积分组\", List.of(\"c1\", \"c2\", \"c3\", \"c4\", \"c5\")); // 消费者比队列多\n    }\n}",
      "run": "java MqArchDemo.java",
      "output": "Topic order_paid 的 4 个队列：[[订单4, 订单8], [订单1, 订单5], [订单2, 订单6], [订单3, 订单7]]\n积分组 分配：{c1=[0, 1], c2=[2, 3]}\n  c1 消费 [订单4, 订单8, 订单1, 订单5]\n  c2 消费 [订单2, 订单6, 订单3, 订单7]\n  积分组 位点 [2, 2, 2, 2]\n通知组 分配：{n1=[0, 1, 2, 3]}\n  n1 消费 [订单4, 订单8, 订单1, 订单5, 订单2, 订单6, 订单3, 订单7]\n  通知组 位点 [2, 2, 2, 2]\n扩容后积分组 分配：{c1=[0], c2=[1], c3=[2], c4=[3], c5=[]}\n  c1 消费 [订单4, 订单8]\n  c2 消费 [订单1, 订单5]\n  c3 消费 [订单2, 订单6]\n  c4 消费 [订单3, 订单7]\n  c5 消费 []\n  扩容后积分组 位点 [2, 2, 2, 2]"
    },
    quiz: [
      {
        "code": "Topic 有 4 个队列，同一个消费者组起了 6 个消费者，会怎样？",
        "opts": [
          "6 个消费者平分 4 个队列，每个都在干活",
          "只有 4 个消费者分到队列，另外 2 个空闲",
          "报错启动不了"
        ],
        "ans": 1,
        "explain": "组内一个队列同一时刻只分给一个消费者，并行度上限是队列数。"
      },
      {
        "code": "积分组和通知组订阅同一个 Topic，一条消息会被消费几次？",
        "opts": [
          "1 次，两个组抢",
          "2 次，每个组各消费一次"
        ],
        "ans": 1,
        "explain": "不同消费者组相互独立，各记位点，相当于广播到各个组。"
      },
      {
        "code": "RocketMQ 在 Topic 很多时性能比 Kafka 稳定，主要原因是？",
        "opts": [
          "RocketMQ 用 Java 写的",
          "所有 Topic 共用一个 CommitLog，始终是顺序写",
          "RocketMQ 不持久化"
        ],
        "ans": 1,
        "explain": "Kafka 每个 Partition 一组文件，分区多了磁盘写会变得随机。"
      },
      {
        "code": "Kafka 4.0 用什么管理集群元数据？",
        "opts": [
          "ZooKeeper",
          "KRaft（内置 Raft 协议的 Controller）",
          "NameServer"
        ],
        "ans": 1,
        "explain": "Kafka 3.x 引入 KRaft，4.0 完全移除了 ZooKeeper 依赖。NameServer 是 RocketMQ 的组件。"
      }
    ],
    recall: [
      [
        "RocketMQ 的四个组件？",
        "NameServer 无状态路由注册；Broker 主从存储（CommitLog + ConsumeQueue）；Producer；Consumer（按消费者组）。"
      ],
      [
        "消费者组和队列是什么关系？",
        "组内一个队列同一时刻只给一个消费者，并行度上限是队列数；不同组相互独立，各自记位点。"
      ],
      [
        "RocketMQ / Kafka 为什么快？",
        "顺序追加写、page cache、零拷贝（sendfile / mmap）、批量发送和压缩。"
      ]
    ],
    task: "修改 <code>MqArchDemo.java</code>：模拟 Rebalance。积分组先是 c1、c2 两个消费者，各消费完自己队列的第 1 条消息后（位点记 1），c2 宕机，重新分配后 c1 接管全部 4 个队列，从各队列<b>已记录的位点</b>继续消费。打印 c1 接管后消费到的消息，确认没有漏也没有重复。交付：代码 + 一句话说明位点为什么要按\"组 + 队列\"记录。",
    ai: "我今天学了 RocketMQ 和 Kafka 的架构。请你让我口头\"画\"一遍 RocketMQ 的架构（我用文字描述组件和箭头），然后你指出漏掉的组件或错误的关系；接着追问 3 个问题：NameServer 挂了会怎样、消费者比队列多会怎样、为什么 Kafka 分区不能无限加。每次只问一个，不要直接给答案。",
  },
  213: {
    goal: "能分三段讲清\"消息不丢\"：生产者确认、Broker 持久化、消费成功后才提交位点，并说出 Kafka 和 RocketMQ 的关键配置",
    why: "\"怎么保证消息不丢\"是 MQ 面试出现频率最高的题；本地消息表和事务消息也是分布式事务的常见答案",
    theory: "\n<p><b>结论</b>：消息会在三个地方丢：<b>发出去时</b>、<b>存在 Broker 时</b>、<b>消费时</b>。对应三段保证：生产者等 ack 并重试、Broker 同步刷盘 + 多副本、消费者<b>处理成功后才提交位点</b>。三段都做到后，消息不丢，但<b>可能重复</b>，所以消费端必须幂等（明天讲）。</p>\n<p><b>第 1 段：生产者</b></p>\n<ul>\n<li>用<b>同步发送</b>并检查结果（RocketMQ 看 <code>SendStatus.SEND_OK</code>），或异步发送并在回调里处理失败；不要用 oneway（只管发不管结果）发重要消息。</li>\n<li>失败重试：RocketMQ 默认重试 2 次；Kafka 设置 <code>retries</code>。示例代码里 m2 请求丢了、重试后到达；m3 的 ack 丢了、重试后 Broker 里有两条 m3。</li>\n<li>重试用尽还失败：记录到本地表或日志，后台任务补发，不能只打个日志就算了。</li>\n</ul>\n<p><b>第 2 段：Broker</b></p>\n<ul>\n<li>RocketMQ：<code>flushDiskType=SYNC_FLUSH</code> 同步刷盘，主从之间 <code>brokerRole=SYNC_MASTER</code> 同步复制。</li>\n<li>Kafka：<code>acks=all</code>（ISR 里的副本都写入才返回；对比 <code>acks=0</code> 发出去不等任何确认，<code>acks=1</code> 只等 leader 写入，leader 还没同步给 follower 就宕机会丢），<code>replication.factor=3</code>，<code>min.insync.replicas=2</code>，<code>unclean.leader.election.enable=false</code>（不让落后的副本当 leader）。</li>\n<li>代价：同步刷盘、同步复制会降低吞吐，所以只对订单、支付这类核心消息开启，日志类可以异步。</li>\n</ul>\n<p><b>第 3 段：消费者</b></p>\n<ul>\n<li>Kafka 关掉自动提交 <code>enable.auto.commit=false</code>，业务处理成功后再 <code>commitSync()</code>。自动提交是按时间间隔提交的，消息拉下来还没处理完就可能已经提交，进程一崩，这条就丢了（示例代码里的 m3）。</li>\n<li>RocketMQ 监听器<b>业务成功后</b>才返回 <code>CONSUME_SUCCESS</code>，失败返回 <code>RECONSUME_LATER</code> 或抛异常，消息会进重试队列。常见坑：在监听器里把消息丢给另一个线程池处理，然后立刻返回成功，线程池里失败了消息就丢了。</li>\n</ul>\n<pre>// Kafka 生产者：等所有同步副本确认，开启幂等防止重试产生重复\nprops.put(\"acks\", \"all\");\nprops.put(\"retries\", Integer.MAX_VALUE);\nprops.put(\"enable.idempotence\", true);\n\n// Kafka 消费者：手动提交位点\nprops.put(\"enable.auto.commit\", false);\nwhile (true) {\n    ConsumerRecords&lt;String, String&gt; records = consumer.poll(Duration.ofMillis(500));\n    for (ConsumerRecord&lt;String, String&gt; r : records) handle(r);   // 业务处理，失败就抛出，不提交\n    consumer.commitSync();                                          // 这一批都成功后才提交\n}</pre>\n<p><b>还有一个\"丢\"：数据库和消息不一致</b>。先写库再发消息，写库成功后应用崩了，消息没发出去。两种标准解法：</p>\n<ul>\n<li><b>本地消息表</b>：业务数据和一条\"待发送消息\"在<b>同一个本地事务</b>里写进库，后台任务扫描未发送的记录去发，发成功再标记。简单可靠，各种 MQ 都能用。</li>\n<li><b>RocketMQ 事务消息</b>：先发\"半消息\"（消费者看不到），执行本地事务，成功就提交、失败就回滚；如果 Broker 迟迟收不到结果，会<b>回查</b>生产者的本地事务状态。</li>\n</ul>\n<p><b>前端类比</b>：生产者等 ack 像 fetch 要看 <code>res.ok</code> 而不是发出去就算成功；手动提交位点像表单提交成功后才清空草稿，失败了草稿还在。</p>\n<p><b>面试这样答：</b>\"消息不丢分三段。生产者用同步发送检查返回状态，失败重试，重试用尽落库补发；Broker 端核心 Topic 开同步刷盘和同步复制，Kafka 配 acks=all、三副本、min.insync.replicas=2、禁止 unclean 选主；消费者关掉自动提交，业务成功后才提交位点或返回成功，不在监听器里异步处理后直接返回成功。另外数据库和消息的一致性用本地消息表或 RocketMQ 事务消息。三段都做了之后消息可能重复，所以消费端要幂等。\"</p>",
    code: {
      "file": "ReliableDelivery.java",
      "verified": true,
      "src": "import java.util.*;\n\n// 消息不丢的三段：生产者确认、Broker 刷盘、消费成功后才提交位点。故障点是写死的，结果可复现\npublic class ReliableDelivery {\n    // 第 1 段：生产者。m2 的请求在网络里丢了，m3 的 ack 在回来的路上丢了\n    static List<String> produce(boolean waitAck) {\n        List<String> broker = new ArrayList<>();\n        for (String m : List.of(\"m1\", \"m2\", \"m3\", \"m4\", \"m5\")) {\n            for (int attempt = 1; attempt <= 3; attempt++) {\n                boolean requestLost = m.equals(\"m2\") && attempt == 1;\n                boolean ackLost = m.equals(\"m3\") && attempt == 1;\n                if (!requestLost) broker.add(m);        // 请求到了 Broker 就存下来\n                if (!waitAck) break;                    // 只管发不等结果（oneway）\n                if (!requestLost && !ackLost) break;    // 收到 ack，发下一条\n            }                                           // 没收到 ack：重试\n        }\n        return broker;\n    }\n\n    // 第 2 段：Broker 收到 5 条后宕机。异步刷盘每 3 条刷一次，同步刷盘每条都落盘再回 ack\n    static int survivedAfterCrash(boolean syncFlush, int received) {\n        return syncFlush ? received : received / 3 * 3;\n    }\n\n    // 第 3 段：消费者处理 m3 时进程崩溃一次，重启后从已提交的位点继续拉\n    static List<String> consume(boolean commitBeforeProcess) {\n        List<String> queue = List.of(\"m1\", \"m2\", \"m3\", \"m4\", \"m5\"), done = new ArrayList<>();\n        int committed = 0;\n        boolean crashed = false;\n        while (committed < queue.size()) {\n            int off = committed;\n            String m = queue.get(off);\n            if (commitBeforeProcess) committed = off + 1; // 自动提交：拉到就算消费了\n            if (m.equals(\"m3\") && !crashed) { crashed = true; continue; } // 崩溃，重启\n            done.add(m);\n            if (!commitBeforeProcess) committed = off + 1; // 手动提交：业务成功后才提交\n        }\n        return done;\n    }\n\n    public static void main(String[] args) {\n        System.out.println(\"生产 oneway       → Broker 收到 \" + produce(false));\n        System.out.println(\"生产 同步+重试    → Broker 收到 \" + produce(true) + \"（不丢，但 m3 重复）\");\n        System.out.println(\"刷盘 异步 宕机后  → 剩 \" + survivedAfterCrash(false, 5) + \"/5 条\");\n        System.out.println(\"刷盘 同步 宕机后  → 剩 \" + survivedAfterCrash(true, 5) + \"/5 条\");\n        System.out.println(\"消费 先提交后处理 → 处理了 \" + consume(true) + \"（m3 丢了）\");\n        System.out.println(\"消费 处理完再提交 → 处理了 \" + consume(false));\n    }\n}",
      "run": "java ReliableDelivery.java",
      "output": "生产 oneway       → Broker 收到 [m1, m3, m4, m5]\n生产 同步+重试    → Broker 收到 [m1, m2, m3, m3, m4, m5]（不丢，但 m3 重复）\n刷盘 异步 宕机后  → 剩 3/5 条\n刷盘 同步 宕机后  → 剩 5/5 条\n消费 先提交后处理 → 处理了 [m1, m2, m4, m5]（m3 丢了）\n消费 处理完再提交 → 处理了 [m1, m2, m3, m4, m5]"
    },
    quiz: [
      {
        "code": "Kafka 消费者开着 enable.auto.commit=true，拉到一批消息还没处理完进程就崩了，会怎样？",
        "opts": [
          "重启后重新消费这批，不丢",
          "位点可能已经自动提交，没处理完的消息丢了",
          "Kafka 会自动回滚位点"
        ],
        "ans": 1,
        "explain": "自动提交按时间间隔提交已拉取的位点，不关心是否处理完。重要消息要手动提交。"
      },
      {
        "code": "Kafka acks=1 的含义？",
        "opts": [
          "所有副本写入才返回",
          "leader 写入就返回，leader 在同步给 follower 前宕机会丢",
          "不等任何确认"
        ],
        "ans": 1,
        "explain": "acks=0 不等确认，acks=1 只等 leader，acks=all 等 ISR 里所有副本。"
      },
      {
        "code": "RocketMQ 监听器里把消息交给线程池异步处理，然后立刻返回 CONSUME_SUCCESS，有什么问题？",
        "opts": [
          "没问题，更快",
          "线程池里处理失败或进程重启时，消息已被确认，就丢了",
          "会导致消息乱序以外没有问题"
        ],
        "ans": 1,
        "explain": "返回成功等于告诉 Broker 可以推进位点，必须在业务真正成功后再返回。"
      },
      {
        "code": "写库成功后发消息前应用崩溃，消息没发出。标准解法是？",
        "opts": [
          "发消息前多打日志",
          "本地消息表或 RocketMQ 事务消息",
          "先发消息再写库就行"
        ],
        "ans": 1,
        "explain": "先发消息再写库也会不一致（消息发了库没写）。要让\"写业务数据\"和\"记录待发消息\"在同一个本地事务里，或用事务消息。"
      }
    ],
    recall: [
      [
        "消息不丢的三段保证？",
        "生产者同步发送 + 检查结果 + 重试；Broker 同步刷盘 + 多副本同步；消费者业务成功后才提交位点。"
      ],
      [
        "Kafka 不丢消息的关键配置？",
        "acks=all、retries 加 enable.idempotence、replication.factor=3、min.insync.replicas=2、unclean.leader.election.enable=false、消费者 enable.auto.commit=false。"
      ],
      [
        "数据库和消息怎么保证一致？",
        "本地消息表：业务数据和待发消息同一事务写入，后台扫描补发；或 RocketMQ 事务消息：半消息 + 本地事务 + 回查。"
      ]
    ],
    task: "在 <code>ReliableDelivery.java</code> 里加一个\"本地消息表\"模拟：<code>placeOrder()</code> 在同一个\"事务\"里把订单和一条 <code>status=NEW</code> 的消息记录写进两个 List；发送时第 1 次失败；后台 <code>relay()</code> 扫描 NEW 记录重发，成功后改成 SENT。打印最终 Broker 收到的消息和消息表状态。交付：代码 + 一句话说明为什么不能\"先发消息再写库\"。",
    ai: "我今天学了 MQ 消息不丢的三段保证和本地消息表。请你扮演阿里的面试官问我\"你们怎么保证消息不丢\"，然后针对我回答里的每一段继续追问细节（比如\"同步刷盘对性能影响多大\"\"重试用尽怎么办\"\"事务消息回查查什么\"）。每次只问一个问题，我答完先点评再追问，不要直接给答案。",
  },
  214: {
    goal: "能说出重复消费的三个来源，用唯一索引和状态机实现消费幂等，避开\"先查后插\"和\"用 msgId 去重\"两个坑",
    why: "MQ 只保证\"至少一次\"，重复消费一定会发生；\"重复扣款、重复加积分\"是真金白银的事故，面试必问幂等怎么做",
    theory: "\n<p><b>结论</b>：消息不丢的代价是<b>可能重复</b>，主流 MQ 都只保证<b>至少投递一次</b>。所以不要想着\"让 MQ 不重复\"，而是让消费者<b>处理多少次结果都一样</b>（幂等）。最可靠的做法是<b>数据库唯一索引</b>和<b>带条件的状态更新</b>。</p>\n<p><b>重复从哪来</b></p>\n<ul>\n<li><b>生产者重试</b>：消息其实到了，ack 丢了，生产者又发一条。这时两条的 msgId 可能不同。</li>\n<li><b>消费者提交位点失败</b>：处理成功了，提交位点前崩溃或超时，重启后从旧位点再消费一次。</li>\n<li><b>Rebalance</b>：消费者增减时队列重新分配，新接手的消费者从上次提交的位点开始，中间那段会再消费一遍。</li>\n</ul>\n<p><b>幂等方案对比</b></p>\n<table>\n<tr><th>方案</th><th>做法</th><th>适合</th></tr>\n<tr><td><b>唯一索引</b></td><td>去重表或业务表上建唯一索引，插入重复就报 <code>DuplicateKeyException</code>，捕获后直接确认消息</td><td>新增类操作：加积分流水、创建订单</td></tr>\n<tr><td><b>状态机</b></td><td><code>UPDATE ... WHERE id = ? AND status = 'PAID'</code>，影响行数为 0 说明已经处理过</td><td>状态流转：发货、退款</td></tr>\n<tr><td>乐观锁版本号</td><td><code>UPDATE ... SET version = version + 1 WHERE id = ? AND version = ?</code></td><td>更新类操作</td></tr>\n<tr><td>Redis SETNX</td><td><code>SET key 1 NX EX 86400</code>，设置成功才处理</td><td>性能要求高、允许极少数重复的场景；Redis 和业务库不在一个事务里</td></tr>\n</table>\n<pre>-- 积分流水表：同一订单只能加一次积分\nCREATE TABLE point_log (\n  id BIGINT PRIMARY KEY,\n  order_id BIGINT NOT NULL,\n  user_id BIGINT NOT NULL,\n  points INT NOT NULL,\n  UNIQUE KEY uk_order (order_id)\n);\n\n// 消费者：插入流水和加积分在同一个事务里\n@Transactional\npublic void onOrderPaid(OrderPaid e) {\n    try {\n        pointLogMapper.insert(e.orderId(), e.userId(), e.points());\n    } catch (DuplicateKeyException dup) {\n        return;                                  // 处理过了，直接当成功\n    }\n    userMapper.addPoints(e.userId(), e.points());\n}</pre>\n<p><b>两个常见坑</b></p>\n<ul>\n<li><b>先查后插</b>：<code>if (!exists(orderId)) insert(...)</code>。两个消费者线程同时查都不存在，然后都插入、都加积分。查询和插入之间不是原子的，必须靠唯一索引兜底。</li>\n<li><b>用 msgId 去重</b>：生产者重发时 msgId 会变（示例代码里的 m9），按 msgId 挡不住。去重 key 要用<b>业务唯一键</b>，比如订单号，或者生产者自己生成的业务消息 id。</li>\n</ul>\n<p>还要注意：去重记录和业务操作要在<b>同一个事务</b>里。如果先写去重表、业务失败了没回滚，下次重投会被误判成\"已处理\"，变成丢消息。耗时很长的任务可以加\"处理中\"状态和超时时间。</p>\n<p><b>前端类比</b>：和\"防止按钮重复提交\"是一回事。前端禁用按钮只是体验优化，真正可靠的是后端用幂等 token 或唯一键兜底；MQ 消费端就是那个后端。</p>\n<p><b>面试这样答：</b>\"MQ 只保证至少一次，生产者重试、消费者提交位点失败、Rebalance 都会导致重复，所以消费端必须幂等。新增类操作我用业务唯一键加唯一索引，比如积分流水表对订单号建唯一索引，插入冲突就直接确认消息，流水和加积分在同一个事务里；状态流转用带条件的 UPDATE，影响行数为 0 就跳过。不用先查后插，因为有并发窗口；也不用 msgId 去重，因为生产者重发时 msgId 会变。\"</p>",
    code: {
      "file": "IdempotentConsumer.java",
      "verified": true,
      "src": "import java.util.*;\n\n// 重复消费与幂等：同一笔订单的\"加积分\"消息被投递了 3 次，看三种消费者的结果\npublic class IdempotentConsumer {\n    record Msg(String msgId, String orderId, int points) {}\n\n    // 模拟数据库唯一索引：插入重复的 key 会失败（真实场景是 DuplicateKeyException）\n    static class UniqueIndex {\n        private final Set<String> keys = new HashSet<>();\n        boolean insert(String key) { return keys.add(key); }\n    }\n\n    static int consume(List<Msg> msgs, String dedupBy) {\n        UniqueIndex idx = new UniqueIndex();\n        int total = 0;\n        for (Msg m : msgs) {\n            if (dedupBy != null) {\n                String key = dedupBy.equals(\"msgId\") ? m.msgId() : m.orderId();\n                if (!idx.insert(key)) continue; // 插入去重表失败 = 处理过了，直接确认消息\n            }\n            total += m.points();                // 真正的业务：加积分\n        }\n        return total;\n    }\n\n    // 状态机幂等：UPDATE orders SET status='SHIPPED' WHERE id=? AND status='PAID'\n    static Map<String, String> status = new HashMap<>(Map.of(\"o1\", \"PAID\"));\n    static int ship(String orderId) {\n        if (!\"PAID\".equals(status.get(orderId))) return 0; // 影响行数 0：已经发过货\n        status.put(orderId, \"SHIPPED\");\n        return 1;\n    }\n\n    public static void main(String[] args) {\n        List<Msg> msgs = List.of(\n                new Msg(\"m1\", \"o1\", 10),  // 第一次投递\n                new Msg(\"m1\", \"o1\", 10),  // 消费超时，Broker 重新投递，msgId 相同\n                new Msg(\"m9\", \"o1\", 10),  // 生产者没收到 ack 重发，msgId 变了\n                new Msg(\"m2\", \"o2\", 20));\n        System.out.println(\"不去重          → 积分 \" + consume(msgs, null));\n        System.out.println(\"按 msgId 去重   → 积分 \" + consume(msgs, \"msgId\") + \"（重发换了 msgId，没挡住）\");\n        System.out.println(\"按订单号去重    → 积分 \" + consume(msgs, \"orderId\") + \"（正确）\");\n\n        System.out.println(\"发货消息第 1 次 → 影响行数 \" + ship(\"o1\") + \"，状态 \" + status.get(\"o1\"));\n        System.out.println(\"发货消息第 2 次 → 影响行数 \" + ship(\"o1\") + \"，状态 \" + status.get(\"o1\"));\n    }\n}",
      "run": "java IdempotentConsumer.java",
      "output": "不去重          → 积分 50\n按 msgId 去重   → 积分 40（重发换了 msgId，没挡住）\n按订单号去重    → 积分 30（正确）\n发货消息第 1 次 → 影响行数 1，状态 SHIPPED\n发货消息第 2 次 → 影响行数 0，状态 SHIPPED"
    },
    quiz: [
      {
        "code": "if (!logMapper.exists(orderId)) {\n    logMapper.insert(orderId);\n    addPoints(userId, 10);\n}\n两个消费者线程同时处理同一条重复消息，会怎样？",
        "opts": [
          "只加一次积分",
          "可能两个线程都查到不存在，都加了积分",
          "一定抛异常"
        ],
        "ans": 1,
        "explain": "查询和插入之间有并发窗口。要给 order_id 建唯一索引，靠插入冲突兜底。"
      },
      {
        "code": "生产者没收到 ack 重发了一条，用 msgId 去重能挡住吗？",
        "opts": [
          "能，msgId 全局唯一",
          "不一定，重发的消息可能有新的 msgId，要用业务唯一键去重"
        ],
        "ans": 1,
        "explain": "msgId 标识的是\"一次发送\"，不是\"一笔业务\"。示例代码里 m9 就是重发生成的新 msgId。"
      },
      {
        "code": "UPDATE orders SET status = 'SHIPPED' WHERE id = 1 AND status = 'PAID';\n第二次执行影响行数是？",
        "opts": [
          "1",
          "0",
          "报错"
        ],
        "ans": 1,
        "explain": "第一次执行后状态已是 SHIPPED，条件不满足，影响 0 行，据此判断已处理过。"
      }
    ],
    recall: [
      [
        "重复消费的三个来源？",
        "生产者没收到 ack 重发；消费者处理完提交位点前崩溃；Rebalance 后从旧位点重新消费。"
      ],
      [
        "消费幂等怎么做？",
        "新增类用业务唯一键 + 唯一索引，冲突就当成功；状态流转用带条件的 UPDATE 看影响行数；去重记录和业务在同一事务。"
      ],
      [
        "为什么不用\"先查后插\"和 msgId 去重？",
        "先查后插有并发窗口；生产者重发时 msgId 会变，要用业务唯一键。"
      ]
    ],
    task: "给 <code>IdempotentConsumer.java</code> 加一个\"退款\"场景：订单状态 <code>SHIPPED → REFUNDING → REFUNDED</code>，退款消息被投递 3 次，其中第 2 次投递时状态已经是 <code>REFUNDING</code>（正在处理中）。用状态机写出 <code>refund()</code>，保证只退一次钱，打印每次投递的处理结果。交付：代码 + 一句话说明\"处理中\"状态要配超时时间的原因。",
    ai: "我今天学了 MQ 重复消费和幂等。请你给我出 3 个业务场景（例如加积分、扣库存、发优惠券），每个场景让我设计幂等方案：去重 key 用什么、靠什么保证原子性、失败了怎么办。一次一个场景，我答完你指出漏洞（比如并发窗口、事务边界），给提示但不直接给方案。",
  },
  215: {
    goal: "能用\"按 key 分区\"实现局部顺序消息，说出延迟消息的几种实现，并能一步步处理线上消息积压",
    why: "\"订单状态消息乱序\"\"30 分钟未支付自动关单\"\"消息积压了几百万条怎么办\"是 MQ 场景题的三大经典，考的是你有没有真的处理过线上问题",
    theory: "\n<table class=\"terms\"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>MessageQueueSelector</td><td>RocketMQ 发送时的\"选队列函数\"，可按订单号固定选同一个队列</td></tr><tr><td>MessageListenerOrderly</td><td>RocketMQ 顺序消费监听器，一个队列同时只给一个线程</td></tr><tr><td>时间轮</td><td>像钟表的环形格子，每格挂到点要执行的任务，指针转到就执行</td></tr><tr><td>TTL</td><td>消息存活时间，到时间没被消费就过期</td></tr><tr><td>死信交换机</td><td>RabbitMQ 里接收过期 / 失败消息的交换机，可转发到另一个队列</td></tr></table>\n<p><b>结论</b>：<b>顺序</b>只能做到同一个 key 内有序：同一订单的消息发到同一个队列，并且这个队列<b>单线程消费</b>。<b>延迟消息</b>本质是\"到点才让消费者看见\"。<b>积压</b>先找原因再扩容，扩容消费者的上限是<b>队列数</b>。</p>\n<p><b>1. 顺序消息</b></p>\n<ul>\n<li>全局有序要求整个 Topic 只有一个队列，吞吐太低，业务上几乎不需要。实际要的是<b>局部有序</b>：同一订单\"创建 → 支付 → 发货\"有序，不同订单之间无所谓。</li>\n<li>生产端：按订单号选队列。RocketMQ 用 <code>MessageQueueSelector</code>，Kafka 发送时指定 key（默认按 key 哈希选分区）。示例代码里轮询分区后订单 A 变成\"支付、发货、创建\"，按订单号分区后完全有序。</li>\n<li>消费端：RocketMQ 用 <code>MessageListenerOrderly</code>，会锁住队列，一个队列同一时间只有一个线程消费；Kafka 一个分区本来就只给组内一个消费者，但不要在消费者里再开多线程乱序处理。</li>\n<li>坑：顺序消费时某条消息一直失败会<b>卡住整个队列</b>（RocketMQ 顺序消费默认无限重试），要设最大重试次数并告警；扩容队列数会改变 key 到队列的映射，切换瞬间可能短暂乱序。</li>\n</ul>\n<p><b>2. 延迟消息</b></p>\n<table>\n<tr><th>方案</th><th>说明</th></tr>\n<tr><td>RocketMQ 4.x</td><td>18 个固定等级：1s 5s 10s 30s 1m 2m 3m 4m 5m 6m 7m 8m 9m 10m 20m 30m 1h 2h，<code>msg.setDelayTimeLevel(16)</code> 就是 30 分钟</td></tr>\n<tr><td>RocketMQ 5.x</td><td>支持任意时间点，基于时间轮实现</td></tr>\n<tr><td>Kafka</td><td>不原生支持，常见做法是按延迟时长建多个 Topic，或交给外部调度</td></tr>\n<tr><td>RabbitMQ</td><td>TTL + 死信交换机，或延迟插件</td></tr>\n<tr><td>不用 MQ</td><td>Redis ZSet（score 是到期时间，定时取到期的）、数据库定时扫描</td></tr>\n</table>\n<p>\"30 分钟未支付关单\"：下单时发一条 30 分钟的延迟消息，到点后消费者<b>先查订单状态</b>，还是未支付才关单（示例代码里订单 B 已支付就忽略）。关单要用状态机条件更新，和支付回调并发时只有一个能成功。</p>\n<p><b>3. 消息积压怎么处理</b></p>\n<ol>\n<li><b>先止血、先定位</b>：止血是先让损失不再扩大，例如对异常突增的生产方限流、把反复失败的毒消息跳过转进死信、非核心消费暂停让资源给核心业务；定位是看监控是生产突增还是消费变慢；消费变慢就看消费者日志，常见原因是下游接口变慢、数据库慢 SQL、某条毒消息反复重试。</li>\n<li><b>修复消费者</b>：问题不解决，扩多少台都没用。</li>\n<li><b>扩容消费者到队列数</b>：示例代码里 8 个队列，4 个消费者永远追不上，8 个约 100 分钟清空，16 个和 8 个一样，因为多出的消费者分不到队列。</li>\n<li><b>队列也不够时</b>：新建一个队列数更多的临时 Topic，原消费者改成只转发不处理，再起一批消费者消费临时 Topic。</li>\n<li>提高单机效率：批量消费、批量写库；非核心消息可以先降级或跳过，事后补数据。</li>\n<li>事后：配置消费延迟（lag）告警，压测得出每台消费者的能力。</li>\n</ol>\n<pre>// RocketMQ 顺序消息：同一订单号选同一个队列\nproducer.send(msg, (mqs, m, arg) -&gt; mqs.get((int) ((Long) arg % mqs.size())), orderId);\n\n// Kafka：指定 key，同一 key 进同一分区\nproducer.send(new ProducerRecord&lt;&gt;(\"order_events\", String.valueOf(orderId), json));</pre>\n<p><b>前端类比</b>：顺序消息像同一个聊天窗口的消息必须按序显示，不同窗口之间无所谓；延迟消息像 <code>setTimeout</code>，但到点后要重新检查状态，不能直接执行；积压像请求队列堆满了，加并发前先看是不是有一个请求卡死了。</p>\n<p><b>面试这样答：</b>\"顺序消息我们只保证局部有序：生产端按订单号选队列，消费端用 RocketMQ 的顺序监听器保证一个队列单线程消费，并设最大重试和告警防止一条消息卡住整个队列。延迟关单用 RocketMQ 延迟消息，到点先查订单状态再用条件更新关单。积压先看监控定位原因，修好消费者，再把消费者扩到队列数；队列不够就建一个更多队列的临时 Topic，原消费者只做转发，新消费者并行处理，事后加 lag 告警。\"</p>",
    code: {
      "file": "OrderDelayBacklog.java",
      "verified": true,
      "src": "import java.util.*;\n\n// 三个场景：顺序消息（按 key 分区）、延迟消息（按投递时间出队）、消息积压（扩容消费者）\npublic class OrderDelayBacklog {\n    record Event(String orderId, String step) {}\n\n    // 顺序消息：3 个队列各有一个消费者并行跑。这里故意按 2→1→0 的队列顺序消费，模拟\"谁先跑完不确定\"\n    static Map<String, List<String>> consume(List<Event> events, boolean byKey) {\n        List<List<Event>> queues = List.of(new ArrayList<>(), new ArrayList<>(), new ArrayList<>());\n        for (int i = 0; i < events.size(); i++) {\n            Event e = events.get(i);\n            int q = byKey ? Math.abs(e.orderId().hashCode()) % 3 : i % 3; // 按订单号哈希 vs 轮询\n            queues.get(q).add(e);\n        }\n        Map<String, List<String>> seen = new TreeMap<>();\n        for (int q = 2; q >= 0; q--)\n            for (Event e : queues.get(q)) seen.computeIfAbsent(e.orderId(), k -> new ArrayList<>()).add(e.step());\n        return seen;\n    }\n\n    record Delayed(long deliverAt, String body) {}\n\n    public static void main(String[] args) {\n        List<Event> events = List.of(new Event(\"A\", \"创建\"), new Event(\"B\", \"创建\"), new Event(\"A\", \"支付\"),\n                new Event(\"B\", \"支付\"), new Event(\"A\", \"发货\"), new Event(\"B\", \"发货\"));\n        System.out.println(\"轮询分区 → \" + consume(events, false));\n        System.out.println(\"按订单号分区 → \" + consume(events, true));\n\n        // 延迟消息：下单后 30 分钟检查是否支付；用虚拟时钟（分钟）代替真实时间\n        PriorityQueue<Delayed> delayQ = new PriorityQueue<>(Comparator.comparingLong(Delayed::deliverAt));\n        delayQ.add(new Delayed(0 + 30, \"订单A 超时检查\"));\n        delayQ.add(new Delayed(5 + 30, \"订单B 超时检查\"));\n        delayQ.add(new Delayed(2 + 1, \"订单C 1 分钟后提醒\"));\n        Set<String> paid = Set.of(\"订单B\");\n        for (long now = 0; !delayQ.isEmpty(); now++) {\n            while (!delayQ.isEmpty() && delayQ.peek().deliverAt() <= now) {\n                String body = delayQ.poll().body(), order = body.split(\" \")[0];\n                String act = body.contains(\"超时\") ? (paid.contains(order) ? \"已支付，忽略\" : \"未支付，关单\") : \"发送提醒\";\n                System.out.println(\"第 \" + now + \" 分钟投递：\" + body + \" → \" + act);\n            }\n        }\n\n        // 消息积压：堆了 360 万条，生产 1000 条/秒，每个消费者 200 条/秒，Topic 有 8 个队列\n        long backlog = 3_600_000, produce = 1000, perConsumer = 200, queues = 8;\n        for (long consumers : new long[]{4, 8, 16}) {\n            long working = Math.min(consumers, queues);           // 一个队列同时只给组内一个消费者\n            long net = working * perConsumer - produce;           // 每秒净消化多少\n            String eta = net <= 0 ? \"永远消化不完\" : backlog / net / 60 + \" 分钟清空\";\n            System.out.println(consumers + \" 个消费者（干活的 \" + working + \" 个）→ \" + eta);\n        }\n    }\n}",
      "run": "java OrderDelayBacklog.java",
      "output": "轮询分区 → {A=[支付, 发货, 创建], B=[发货, 创建, 支付]}\n按订单号分区 → {A=[创建, 支付, 发货], B=[创建, 支付, 发货]}\n第 3 分钟投递：订单C 1 分钟后提醒 → 发送提醒\n第 30 分钟投递：订单A 超时检查 → 未支付，关单\n第 35 分钟投递：订单B 超时检查 → 已支付，忽略\n4 个消费者（干活的 4 个）→ 永远消化不完\n8 个消费者（干活的 8 个）→ 100 分钟清空\n16 个消费者（干活的 8 个）→ 100 分钟清空"
    },
    quiz: [
      {
        "code": "要让同一订单的\"创建、支付、发货\"消息按顺序消费，关键是？",
        "opts": [
          "整个 Topic 只开一个队列",
          "按订单号把消息发到同一个队列，并且这个队列单线程消费",
          "消费者按时间戳排序"
        ],
        "ans": 1,
        "explain": "只需要局部有序。单队列会把吞吐压到最低；消费端排序无法处理还没到的消息。"
      },
      {
        "code": "Topic 有 8 个队列，积压严重，消费者从 8 台扩到 16 台，消费速度会？",
        "opts": [
          "翻倍",
          "基本不变，多出的 8 台分不到队列",
          "变慢一半"
        ],
        "ans": 1,
        "explain": "组内一个队列只给一个消费者，并行度上限是队列数。要再提速只能加队列或提高单机效率。"
      },
      {
        "code": "30 分钟未支付关单，延迟消息到点后消费者应该？",
        "opts": [
          "直接关单",
          "先查订单状态，仍未支付再用条件更新关单",
          "再发一条延迟消息"
        ],
        "ans": 1,
        "explain": "用户可能已经支付。关单用 WHERE status = 'UNPAID' 的条件更新，避免和支付回调冲突。"
      },
      {
        "code": "积压时第一步应该做什么？",
        "opts": [
          "立刻扩容消费者",
          "看监控和日志，定位是生产突增还是消费变慢、有没有毒消息",
          "清空队列"
        ],
        "ans": 1,
        "explain": "如果是消费者 bug 或下游慢，扩容没用甚至会把下游压垮。"
      }
    ],
    recall: [
      [
        "顺序消息怎么实现？",
        "只做局部有序：生产端按业务 key 选队列，消费端保证一个队列单线程消费；设最大重试防止一条消息卡住队列。"
      ],
      [
        "延迟消息有哪些实现？",
        "RocketMQ 4.x 18 个固定等级、5.x 任意时间；RabbitMQ TTL + 死信；Kafka 多个延迟 Topic；或 Redis ZSet、数据库扫描。"
      ],
      [
        "消息积压怎么处理？",
        "先定位原因并修复消费者，再扩消费者到队列数；队列不够就建更多队列的临时 Topic 转发分流；事后加 lag 告警。"
      ]
    ],
    task: "修改 <code>OrderDelayBacklog.java</code> 的积压部分：Topic 改成 8 个队列、积压 360 万条，模拟\"建 32 个队列的临时 Topic、原 8 个消费者只转发（每台 2000 条/秒）、新起 32 个消费者处理（每台 200 条/秒）\"，算出清空时间，和直接扩到 8 台的 100 分钟对比。交付：代码 + 一句话说明临时 Topic 方案的风险（提示：顺序和幂等）。",
    ai: "我今天学了顺序消息、延迟消息和消息积压。请你出一道线上故障场景题：\"大促期间订单消息积压了 500 万条，用户投诉积分迟迟不到账\"，扮演 leader 一步步追问我怎么排查、怎么处理、怎么防止再发生。每次只问一个问题，我答完你点评，指出我遗漏的风险（比如顺序、幂等、下游压力），不要直接给答案。",
  },
  216: {
    goal: "项目日 M31：知识库的文档入库改成消息驱动，做到生产者确认、手动提交、消费幂等、失败进死信并能人工重放",
    why: "这是简历上\"引入 MQ\"那一行的实物证据。面试官深挖时会一路问到不丢、不重、失败怎么办，今天把这三件事都做出来",
    theory: "\n<table class=\"terms\"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>切片</td><td>把长文档切成几百字一段，方便检索和喂给大模型</td></tr><tr><td>向量化</td><td>用 Embedding 模型把一段文字变成一串数字，语义近的数字也近</td></tr><tr><td>SSE</td><td>服务端单向推送，一个连接持续推消息，前端用 EventSource 收</td></tr><tr><td>Docker</td><td>把程序和环境打包成容器，一条命令在本机跑起来</td></tr><tr><td>Dashboard</td><td>MQ 自带的网页控制台，看 Topic、消息、消费进度</td></tr><tr><td>MultipartFile</td><td>Spring 接收上传文件的参数类型，像前端 FormData 里的 File</td></tr><tr><td>DefaultErrorHandler</td><td>Spring Kafka 的消费失败处理器，负责重试几次</td></tr><tr><td>DeadLetterPublishingRecoverer</td><td>Spring Kafka 重试用尽后把消息转发到死信 Topic</td></tr></table>\n<p>今天是<b>项目日（3 小时）</b>。目标：上传文档接口只负责存文件和发消息，解析、切片、向量化交给消费者异步做。按下面 8 步走。</p>\n<p><b>第 1 步：画链路（15 分钟）</b>。上传 → 写 <code>document</code> 表（<code>status=PENDING</code>）→ 发消息 <code>doc_ingest</code>（内容只放 <code>docId</code>，不放文件本身；文件存磁盘或<b>对象存储</b>，即 OSS / S3 / MinIO 这类按 key 存取文件的服务，像前端传图到 CDN 拿回一个 URL）→ 消费者解析、切片、向量化、写 <code>doc_chunk</code> → <code>status=DONE</code>。前端轮询或 SSE 查看状态。坑：把整个文件塞进消息体，消息太大，RocketMQ 默认上限 4MB。</p>\n<p><b>第 2 步：本地起 MQ（20 分钟）</b>。用 Docker 起 RocketMQ（NameServer + Broker + Dashboard），创建 Topic <code>doc_ingest</code> 和消费者组 <code>doc_ingest_group</code>。用 Kafka 也可以，后面每步都给了对应写法。</p>\n<p><b>第 3 步：生产者确认 + 库和消息一致（30 分钟）</b>。同步发送并检查结果；\"写 document 表\"和\"记录待发消息\"放进同一个本地事务（本地消息表），后台定时任务补发未发送成功的。</p>\n<pre>@Transactional\npublic Long upload(MultipartFile file) {\n    Long docId = documentMapper.insertPending(storage.save(file));\n    outboxMapper.insert(\"doc_ingest\", String.valueOf(docId));   // 同一事务\n    return docId;\n}\n\n// 定时任务：扫描未发送的 outbox 记录\nSendResult r = producer.send(new Message(\"doc_ingest\", \"\", \"doc-\" + docId, body));\nif (r.getSendStatus() == SendStatus.SEND_OK) outboxMapper.markSent(id);</pre>\n<p><b>第 4 步：消费者手动提交（25 分钟）</b>。RocketMQ：业务全部成功才返回 <code>CONSUME_SUCCESS</code>，失败返回 <code>RECONSUME_LATER</code>。Kafka：<code>enable.auto.commit=false</code>，Spring Kafka 配 <code>ack-mode: manual</code>，成功后 <code>ack.acknowledge()</code>。</p>\n<pre>consumer.setMaxReconsumeTimes(3);   // 重试 3 次后进死信 Topic：%DLQ%doc_ingest_group\nconsumer.registerMessageListener((MessageListenerConcurrently) (msgs, ctx) -&gt; {\n    try {\n        for (MessageExt m : msgs) ingestService.ingestOnce(Long.valueOf(new String(m.getBody())));\n        return ConsumeConcurrentlyStatus.CONSUME_SUCCESS;\n    } catch (Exception e) {\n        log.warn(\"入库失败，稍后重试\", e);\n        return ConsumeConcurrentlyStatus.RECONSUME_LATER;\n    }\n});</pre>\n<p><b>第 5 步：消费幂等（25 分钟）</b>。两层保护：① 状态机：<code>UPDATE document SET status='PROCESSING' WHERE id=? AND status='PENDING'</code>，影响 0 行说明别人处理过或正在处理；② <code>doc_chunk</code> 表建唯一索引 <code>(doc_id, chunk_no)</code>，就算重复写也插不进去。坑：PROCESSING 状态要有超时时间，消费者处理到一半崩溃，超时后允许重新处理。</p>\n<p><b>第 6 步：死信与人工重放（25 分钟）</b>。RocketMQ 超过最大重试次数自动进 <code>%DLQ%消费者组</code>；Kafka 用 Spring Kafka 的 <code>DefaultErrorHandler</code> + <code>DeadLetterPublishingRecoverer</code> 发到 <code>doc_ingest.DLT</code>。写一个管理接口 <code>POST /admin/dlq/replay</code>：把死信消息重新发回主 Topic，并把 document 状态重置为 PENDING。</p>\n<p><b>第 7 步：故障演练验收（30 分钟）</b>。① 消费到一半 kill 掉消费者，重启后文档最终是 DONE 且切片不重复；② 手动重复发同一个 docId，切片数不变；③ 上传一个坏 PDF，重试 3 次后进死信，修复后重放成功。每项截图或记日志。</p>\n<p><b>第 8 步：写面试讲法（10 分钟）</b>。先运行下面的 <code>DocIngestPipeline.java</code>，它把\"ack 丢失导致重复 → 幂等跳过 → 坏文件重试 3 次进死信 → 修复后人工重放\"完整走了一遍，对照着把你的真实实现讲顺。</p>",
    code: {
      "file": "DocIngestPipeline.java",
      "verified": true,
      "src": "import java.util.*;\n\n// M31：文档入库改成消息驱动。生产者确认 + 手动提交位点 + 唯一键幂等 + 重试 3 次进死信 + 人工重放\npublic class DocIngestPipeline {\n    record Msg(String docId, int retry) {}\n\n    static List<Msg> topic = new ArrayList<>();   // 主 Topic，下标就是位点\n    static List<Msg> dlq = new ArrayList<>();     // 死信队列\n    static Set<String> indexed = new HashSet<>(); // 模拟 doc_chunk 表上 doc_id 的唯一索引\n    static Set<String> broken = new HashSet<>(Set.of(\"doc3\")); // doc3 是坏 PDF，解析必失败\n    static int committed = 0;\n\n    // 生产者：同步发送，没收到 ack 就重试。doc2 第一次的 ack 丢了，所以 Broker 里有两条 doc2\n    static void send(String docId) {\n        for (int attempt = 1; attempt <= 3; attempt++) {\n            topic.add(new Msg(docId, 0));\n            boolean ack = !(docId.equals(\"doc2\") && attempt == 1);\n            System.out.println(\"发送 \" + docId + \" 第 \" + attempt + \" 次，\" + (ack ? \"收到 ack\" : \"没收到 ack，重试\"));\n            if (ack) return;\n        }\n    }\n\n    // 业务处理：解析 → 切片 → 向量化 → 写库（这里只模拟成功或失败）\n    static void ingest(String docId) {\n        if (broken.contains(docId)) throw new IllegalStateException(\"PDF 解析失败\");\n        indexed.add(docId);\n    }\n\n    static void consumeAll() {\n        while (committed < topic.size()) {\n            Msg m = topic.get(committed);\n            if (indexed.contains(m.docId())) {\n                System.out.println(\"  \" + m.docId() + \" 已入库，幂等跳过\");\n            } else {\n                try {\n                    ingest(m.docId());\n                    System.out.println(\"  \" + m.docId() + \" 入库成功\");\n                } catch (IllegalStateException e) {\n                    if (m.retry() + 1 >= 3) { dlq.add(m); System.out.println(\"  \" + m.docId() + \" 第 3 次失败 → 死信队列\"); }\n                    else { topic.add(new Msg(m.docId(), m.retry() + 1)); System.out.println(\"  \" + m.docId() + \" 失败，稍后重试 \" + (m.retry() + 1)); }\n                }\n            }\n            committed++; // 处理完（成功、跳过或已转交重试 / 死信）才提交位点\n        }\n    }\n\n    public static void main(String[] args) {\n        for (String d : List.of(\"doc1\", \"doc2\", \"doc3\", \"doc4\")) send(d);\n        System.out.println(\"消费：\");\n        consumeAll();\n        System.out.println(\"已入库 \" + new TreeSet<>(indexed) + \"，死信 \" + dlq.size() + \" 条，位点 \" + committed);\n\n        broken.clear(); // 修好解析器后，人工把死信重放回主 Topic\n        for (Msg m : dlq) topic.add(new Msg(m.docId(), 0));\n        dlq.clear();\n        System.out.println(\"人工重放：\");\n        consumeAll();\n        System.out.println(\"已入库 \" + new TreeSet<>(indexed) + \"，死信 \" + dlq.size() + \" 条，位点 \" + committed);\n    }\n}",
      "run": "java DocIngestPipeline.java",
      "output": "发送 doc1 第 1 次，收到 ack\n发送 doc2 第 1 次，没收到 ack，重试\n发送 doc2 第 2 次，收到 ack\n发送 doc3 第 1 次，收到 ack\n发送 doc4 第 1 次，收到 ack\n消费：\n  doc1 入库成功\n  doc2 入库成功\n  doc2 已入库，幂等跳过\n  doc3 失败，稍后重试 1\n  doc4 入库成功\n  doc3 失败，稍后重试 2\n  doc3 第 3 次失败 → 死信队列\n已入库 [doc1, doc2, doc4]，死信 1 条，位点 7\n人工重放：\n  doc3 入库成功\n已入库 [doc1, doc2, doc3, doc4]，死信 0 条，位点 8"
    },
    quiz: [
      {
        "code": "文档入库消息里应该放什么？",
        "opts": [
          "整个文件的二进制内容",
          "只放 docId 等标识，文件存对象存储或磁盘",
          "文件内容的 Base64"
        ],
        "ans": 1,
        "explain": "消息体有大小上限，也会拖慢 Broker。消费者按 docId 去取文件。"
      },
      {
        "code": "RocketMQ 消费失败超过 maxReconsumeTimes 后，消息去哪？",
        "opts": [
          "直接丢弃",
          "进入 %DLQ%消费者组 这个死信 Topic",
          "回到生产者"
        ],
        "ans": 1,
        "explain": "死信 Topic 按消费者组命名，可以在控制台查看，也可以写程序重放。"
      },
      {
        "code": "消费者把 document 状态改成 PROCESSING 后崩溃了，这条文档会怎样？",
        "opts": [
          "永远卡在 PROCESSING，除非设计了超时重置",
          "自动变回 PENDING",
          "自动变成 DONE"
        ],
        "ans": 0,
        "explain": "\"处理中\"状态必须带开始时间，超时后允许重新抢占处理，否则文档会永远卡住。"
      }
    ],
    recall: [
      [
        "文档入库怎么保证不丢？",
        "写库和待发消息同一事务（本地消息表）补发；同步发送检查结果；Broker 持久化；消费成功才返回成功或提交位点。"
      ],
      [
        "怎么保证不重？",
        "状态机 PENDING → PROCESSING → DONE 条件更新，加 doc_chunk(doc_id, chunk_no) 唯一索引兜底，PROCESSING 带超时。"
      ],
      [
        "失败怎么处理？",
        "有限次重试（3 次）后进死信队列，告警；修复问题后通过管理接口把死信重放回主 Topic。"
      ]
    ],
    task: "在知识库项目里完成：① 上传接口改为写 PENDING + 本地消息表 + 定时补发 ② 消费者手动确认、最多重试 3 次 ③ 状态机 + 唯一索引幂等 ④ 死信重放接口 ⑤ 按第 7 步做 3 项故障演练并截图，写进 <code>docs/m31-mq.md</code>，最后附 30 秒面试讲法。完成后到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我把知识库项目的文档入库改成了消息驱动，下面是生产者、消费者和死信重放的代码（粘贴）。请你按大厂 Code Review 标准检查：会不会丢消息、会不会重复处理、失败和崩溃时状态会不会卡住、重放是否安全。只指出问题、原因和你会怎么测，不要直接给改好的代码。",
  },
  217: {
    goal: "闭卷复盘第 31 周：能把\"MQ 选型 → 架构 → 不丢 → 不重 → 顺序 / 延迟 / 积压\"讲成一条完整链路，并结合 M31 项目回答追问",
    why: "MQ 面试题基本都是连环问：从\"为什么用\"一路问到\"积压怎么办\"。能结合自己的项目讲，比背八股有说服力得多",
    theory: "\n<p>今天是<b>复盘日（约 2 小时）</b>，<b>不要先翻笔记</b>：</p>\n<ol>\n<li><b>10 分钟</b>：白纸闭卷，画出 RocketMQ 架构图，写出\"不丢三段\"和\"幂等两种做法\"。</li>\n<li><b>15 分钟</b>：做下面的周测，再到\"复习\"页把本周卡片过一遍。</li>\n<li><b>15 分钟</b>：对照第 211～215 天，找出白纸上漏掉的和测验错的。</li>\n<li><b>40 分钟</b>：到\"面试\"页选 <b>数据库与中间件</b> 类型做一轮模拟面试；时间够再做一轮 <b>项目深挖</b>，让面试官追问 M31 的文档入库链路。</li>\n<li><b>10 分钟</b>：把错题记进错题本，规划下周。</li>\n</ol>\n<p><b>本周知识地图</b>（面试官常按这个顺序追问）：</p>\n<table>\n<tr><th>层次</th><th>必须能讲出的点</th><th>来自</th></tr>\n<tr><td>为什么用</td><td>解耦、异步、削峰；三个代价；什么时候不用；RabbitMQ / RocketMQ / Kafka 选型</td><td>第 211 天</td></tr>\n<tr><td>架构</td><td>NameServer、Broker、CommitLog；Partition、ISR、KRaft；消费者组与位点；为什么快</td><td>第 212 天</td></tr>\n<tr><td>不丢</td><td>生产确认重试、同步刷盘多副本、处理成功才提交；本地消息表、事务消息</td><td>第 213 天</td></tr>\n<tr><td>不重</td><td>至少一次；重复的三个来源；唯一索引、状态机；先查后插和 msgId 两个坑</td><td>第 214 天</td></tr>\n<tr><td>场景</td><td>局部顺序、延迟关单、积压排查与扩容上限、临时 Topic</td><td>第 215 天</td></tr>\n<tr><td>项目</td><td>文档入库消息驱动：本地消息表、手动确认、幂等、死信重放、故障演练</td><td>第 216 天</td></tr>\n</table>\n<p><b>串讲练习</b>：用 3 分钟讲完\"用户上传一份文档\"：写库 + 本地消息表 → 同步发送 → Broker 持久化 → 消费者抢占 PROCESSING → 入库成功提交 → 失败重试 3 次进死信 → 人工重放。每一步说清\"如果这里出错会怎样\"。</p>",
    quiz: [
      {
        "code": "下面哪项不是引入 MQ 的代价？",
        "opts": [
          "多了一个需要高可用的组件",
          "消息可能重复和乱序",
          "接口响应时间变长"
        ],
        "ans": 2,
        "explain": "异步化后接口响应通常更短。代价是可用性依赖、复杂度和最终一致。"
      },
      {
        "code": "Topic 有 6 个队列，同一消费者组有 3 个消费者，另一个组有 1 个消费者。一条消息被消费几次？",
        "opts": [
          "1 次",
          "2 次，每个组各一次",
          "4 次"
        ],
        "ans": 1,
        "explain": "组内分摊，组之间独立。"
      },
      {
        "code": "Kafka 想做到消息尽量不丢，生产者 acks 应该设为？",
        "opts": [
          "0",
          "1",
          "all"
        ],
        "ans": 2,
        "explain": "acks=all 等 ISR 里所有副本写入，再配 min.insync.replicas=2。"
      },
      {
        "code": "积分消费者已经给订单 1001 加了积分，提交位点前崩溃，重启后会？",
        "opts": [
          "不会再收到这条消息",
          "再次收到这条消息，需要靠唯一索引幂等",
          "消息进入死信队列"
        ],
        "ans": 1,
        "explain": "位点没提交，从旧位点重新消费，这是重复消费最常见的来源。"
      },
      {
        "code": "想让同一订单的消息有序，同时保持较高吞吐，应该？",
        "opts": [
          "Topic 只建 1 个队列",
          "多个队列，按订单号选队列，队列内单线程消费",
          "多个队列轮询发送"
        ],
        "ans": 1,
        "explain": "局部有序：同一 key 同一队列，不同 key 之间并行。"
      },
      {
        "code": "积压时把消费者从 8 台扩到 20 台，Topic 只有 8 个队列，效果是？",
        "opts": [
          "消费速度提高 2.5 倍",
          "只有 8 台在干活，速度基本不变",
          "会导致消息丢失"
        ],
        "ans": 1,
        "explain": "并行度上限是队列数，要么扩队列、要么用临时 Topic 分流、要么提高单机效率。"
      }
    ],
    recall: [
      [
        "用一句话串起本周：一条消息怎么做到不丢不重？",
        "生产确认 + 本地消息表补发，Broker 同步刷盘多副本，消费成功才提交；消费端用唯一索引或状态机幂等，失败有限重试后进死信可重放。"
      ],
      [
        "本周最容易错的 3 个点？",
        "自动提交会丢消息；msgId 不能当去重 key；消费者数超过队列数不再提速。（写出你自己的版本）"
      ]
    ],
    task: "在 <code>java-365/week31-review.md</code> 写周复盘：① 本周掌握了什么（按知识地图各写一句）② 周测和模拟面试错了哪些、为什么 ③ \"用户上传一份文档\"的 3 分钟串讲文字稿，每一步标出出错时的处理 ④ M31 故障演练的结果和截图链接 ⑤ 下周目标。push 到 GitHub。",
    ai: "你是字节的后端面试官，请就消息队列对我做一轮 20 分钟的模拟面试：先问我项目里为什么用 MQ、为什么选这个 MQ，然后按\"架构 → 消息不丢 → 重复消费与幂等 → 顺序和延迟 → 积压处理\"逐层追问，至少出一道线上故障场景题，并结合我的文档入库项目深挖。每次只问一个问题，我答完先点评再追问，不要直接给答案。结束后按\"原理准确性、项目结合度、故障处理思路\"三项各打 1～5 分，列出我最该补的 3 个点。",
  },
});

Object.assign(window.VISUALS, {
  204: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">隔离级别越高，<b>读到的越\"干净\"</b>，但并发越差；InnoDB 默认 <b>RR</b></div></div>\n<div class=\"meta\"><div class=\"emo\">📝</div><div class=\"txt\">像几个人合写一份在线文档：能不能看到别人<b>还没保存</b>的草稿、看到别人<b>刚保存</b>的修改、看到别人<b>新加</b>的段落，就是隔离级别的区别。</div></div>\n<h4 class=\"vt\">三种并发读问题（T1 读，T2 写）</h4>\n<div class=\"traps\">\n  <div class=\"trap\"><code>脏读</code><b>读到没提交的</b><span>T2 改成 200 还没提交，T1 读到 200，T2 回滚了</span></div>\n  <div class=\"trap\"><code>不可重复读</code><b>同一行变了</b><span>T1 两次读 id=1，中间 T2 改了并提交</span></div>\n  <div class=\"trap\"><code>幻读</code><b>多出一行</b><span>T1 两次查 balance&gt;=100，中间 T2 插入了一行</span></div>\n</div>\n<h4 class=\"vt\">四种隔离级别：越长隔离越强、并发越低</h4>\n<div class=\"cups\">\n  <div class=\"cup\"><span class=\"cup-n\">RU</span><i style=\"width:20%;--c:#ff6b6b\"></i><em>三种问题都有，几乎不用</em></div>\n  <div class=\"cup\"><span class=\"cup-n\">RC</span><i style=\"width:45%;--c:#f5b94a\"></i><em>解决脏读 · 每条 SELECT 一个新快照 · 很多大厂线上用它</em></div>\n  <div class=\"cup\"><span class=\"cup-n\">RR</span><i style=\"width:70%;--c:#6c8cff\"></i><em>再解决不可重复读 · InnoDB 默认 · 幻读基本解决</em></div>\n  <div class=\"cup\"><span class=\"cup-n\">SER</span><i style=\"width:95%;--c:#b18cff\"></i><em>读也加锁，读写互相等，全解决但最慢</em></div>\n</div>\n<div class=\"pair\"><div class=\"box wrong\"><b>❌ \"RR 下完全没有幻读\"</b>快照读和当前读混用时还会出现</div>\n  <div class=\"box right\"><b>✅ 分开说</b>快照读靠 MVCC，当前读（FOR UPDATE）靠临键锁</div></div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>要么全做要么不做</td><td>原子性 · undo log</td><td>Promise.all 全成功才算</td></tr>\n  <tr><td>提交了就不丢</td><td>持久性 · redo log</td><td>-</td></tr>\n  <tr><td>读历史版本，不加锁</td><td>快照读</td><td>读 store 的快照</td></tr>\n  <tr><td>读最新版本并加锁</td><td>当前读</td><td>-</td></tr>\n  <tr><td>别人没保存的草稿</td><td>未提交数据</td><td>表单未提交的输入</td></tr></table>",
  205: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">MVCC = <b>版本链</b> + <b>ReadView</b>：从新往旧找，第一个\"看得见\"的版本就是答案</div></div>\n<div class=\"meta\"><div class=\"emo\">📸</div><div class=\"txt\">像翻<b>聊天记录的编辑历史</b>：每次修改都留底。你手里有一张\"拍照时谁还在编辑\"的名单，名单上的人改的内容你都假装没看见。</div></div>\n<h4 class=\"vt\">一行数据的版本链（最新在左）</h4>\n<div class=\"mem\">\n  <div class=\"mrow\"><div class=\"vars\"><span class=\"var\">id=1</span></div><div class=\"ma\">最新</div>\n    <div class=\"mo heap\"><span class=\"zl\">当前行：trx_id + 回滚指针</span><span class=\"obj\">王五 · 103</span></div></div>\n  <div class=\"mrow\"><div class=\"vars\"><span class=\"var\">roll_ptr</span></div><div class=\"ma\">上一版</div>\n    <div class=\"mo pool\"><span class=\"zl\">undo log 里的旧版本</span><span class=\"obj\">李四 · 102</span><span class=\"obj\">张三 · 100</span></div></div>\n</div>\n<h4 class=\"vt\">拿一个版本过安检：能不能看见？</h4>\n<div class=\"gates\">\n  <div class=\"gt g-in\"><b>版本 trx_id = x</b>从最新版本开始<span>ReadView：m_ids=[101,102] min=101 max=103</span></div>\n  <div class=\"gt g-chk\"><b>判断</b>x 是自己 或 x &lt; min → 看得见；x &gt;= max → 看不见<span>中间：在 m_ids 里看不见，不在看得见</span></div>\n  <div class=\"gt g-safe\"><b>看不见就沿 roll_ptr 往回</b>直到找到可见版本<span>103 不可见 → 102 不可见 → 张三(100) 可见</span></div>\n</div>\n<div class=\"duo\">\n  <div class=\"side a\"><h4>RC：每次 SELECT 新拍一张</h4><div class=\"sr\">能看到别人刚提交的</div><div class=\"sr\">102 提交后读到\"李四\"</div><div class=\"sr bad\">同一事务两次读可能不同</div></div>\n  <div class=\"side b\"><h4>RR：第一次 SELECT 拍完一直用</h4><div class=\"sr\">别人提交了也看不到</div><div class=\"sr\">一直读到\"张三\"</div><div class=\"sr ok\">可重复读</div></div>\n</div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>谁最后改的</td><td>DB_TRX_ID</td><td>-</td></tr>\n  <tr><td>指向上一版的箭头</td><td>DB_ROLL_PTR</td><td>链表 prev 指针</td></tr>\n  <tr><td>拍照时的在编名单</td><td>ReadView</td><td>一次渲染的 state 快照</td></tr>\n  <tr><td>还没提交的事务</td><td>m_ids 活跃事务</td><td>-</td></tr>\n  <tr><td>清理没人要的旧版本</td><td>purge</td><td>垃圾回收</td></tr></table>",
  206: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">锁加在<b>索引</b>上；基本单位是<b>临键锁</b>，等值查询会退化成行锁或间隙锁</div></div>\n<div class=\"meta\"><div class=\"emo\">🎬</div><div class=\"txt\">像电影院选座：<b>行锁</b>是锁一个座位；<b>间隙锁</b>是不许在两个座位之间加椅子；<b>临键锁</b>是空隙加右边那个座位一起锁。</div></div>\n<h4 class=\"vt\">索引上有 5、10、15、20：每格标明 🔒 锁住 或 空闲（空闲 = 别的事务能插入 / 修改）</h4>\n<div class=\"arr\"><span class=\"al\">id=10</span><i class=\"z\">空闲 (-∞,5]</i><i class=\"z\">空闲 (5,10)</i><i>🔒 10</i><i class=\"z\">空闲 (10,15)</i><i class=\"z\">空闲 15</i><i class=\"z\">空闲 (15,20]</i><i class=\"z\">空闲 (20,supremum]</i></div>\n<div class=\"arr\"><span class=\"al\">id=7</span><i class=\"z\">空闲 (-∞,5]</i><i>🔒 (5,10)</i><i class=\"z\">空闲 10</i><i class=\"z\">空闲 (10,15)</i><i class=\"z\">空闲 15</i><i class=\"z\">空闲 (15,20]</i><i class=\"z\">空闲 (20,supremum]</i></div>\n<div class=\"arr\"><span class=\"al\">c=10</span><i class=\"z\">空闲 (-∞,5]</i><i>🔒 (5,10)</i><i>🔒 10</i><i>🔒 (10,15)</i><i class=\"z\">空闲 15</i><i class=\"z\">空闲 (15,20]</i><i class=\"z\">空闲 (20,supremum]</i></div>\n<div class=\"arr\"><span class=\"al\">id&gt;15</span><i class=\"z\">空闲 (-∞,5]</i><i class=\"z\">空闲 (5,10)</i><i class=\"z\">空闲 10</i><i class=\"z\">空闲 (10,15)</i><i class=\"z\">空闲 15</i><i>🔒 (15,20]</i><i>🔒 (20,supremum]</i></div>\n<div class=\"arr\"><span class=\"al\">无索引</span><i>🔒 (-∞,5]</i><i>🔒 (5,10)</i><i>🔒 10</i><i>🔒 (10,15)</i><i>🔒 15</i><i>🔒 (15,20]</i><i>🔒 (20,supremum]</i></div>\n<div class=\"pair\"><div class=\"box wrong\"><b>❌ 写成 (20,+∞]</b>+∞ 不是值，不能右闭</div>\n  <div class=\"box right\"><b>✅ (20, supremum]</b>supremum 是页末\"比所有值都大\"的伪记录</div></div>\n<h4 class=\"vt\">两个线上事故</h4>\n<div class=\"traps\">\n  <div class=\"trap\"><code>UPDATE ... WHERE d=10</code><b>锁全表</b><span>d 没索引，全表扫描，每条记录和间隙都锁</span></div>\n  <div class=\"trap\"><code>先 FOR UPDATE 再 INSERT</code><b>死锁</b><span>两个间隙锁不互斥，插入时互相等</span></div>\n  <div class=\"trap ok\"><code>唯一索引 + ON DUPLICATE KEY</code><b>安全</b><span>不靠\"先查后插\"，或改用 RC</span></div>\n</div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>锁一个座位</td><td>行锁 Record Lock</td><td>-</td></tr>\n  <tr><td>不许在中间加椅子</td><td>间隙锁 Gap Lock</td><td>禁止往数组中间 splice</td></tr>\n  <tr><td>空隙 + 右边座位</td><td>临键锁 Next-Key Lock</td><td>-</td></tr>\n  <tr><td>插入前举手</td><td>插入意向锁</td><td>-</td></tr>\n  <tr><td>页末的\"无穷大\"占位记录</td><td>supremum 伪记录</td><td>列表末尾的哨兵节点</td></tr>\n  <tr><td>看当前持有哪些锁</td><td>performance_schema.data_locks</td><td>DevTools 面板</td></tr></table>",
  207: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">redo 管<b>不丢</b>，undo 管<b>回滚</b>，binlog 管<b>复制</b>；两阶段提交让 redo 和 binlog <b>说法一致</b></div></div>\n<div class=\"meta\"><div class=\"emo\">🧾</div><div class=\"txt\">像餐厅记账：<b>草稿本</b>（redo）防止断电忘单，<b>退菜记录</b>（undo）用来撤销，<b>正式账本</b>（binlog）给总部对账。草稿和账本对不上，总部就算错钱。</div></div>\n<h4 class=\"vt\">三种日志</h4>\n<div class=\"tower\">\n  <div class=\"roof\"></div>\n  <div class=\"fl\"><div class=\"fl-l\" style=\"--c:#6c8cff\"><b>redo log</b>InnoDB · 物理日志</div><div class=\"fl-r\">\"某页某位置改成了什么\"，固定大小循环写<em>崩溃恢复，保证持久性</em></div></div>\n  <div class=\"fl\"><div class=\"fl-l\" style=\"--c:#b18cff\"><b>undo log</b>InnoDB · 旧值</div><div class=\"fl-r\">记下修改前的值，串成版本链<em>回滚 + MVCC 读历史版本</em></div></div>\n  <div class=\"fl\"><div class=\"fl-l\" style=\"--c:#f5b94a\"><b>binlog</b>Server 层 · 逻辑日志</div><div class=\"fl-r\">SQL 或行的前后值，追加写<em>主从复制 + 按时间点恢复</em></div></div>\n  <div class=\"base\"></div>\n</div>\n<h4 class=\"vt\">两阶段提交：每一步断电会怎样</h4>\n<div class=\"steps\">\n  <div class=\"st\"><b>1</b>写 undo、改 Buffer Pool（内存）· 此时断电 → 什么都没留下，等于没做</div>\n  <div class=\"st\"><b>2</b>redo 写盘，状态 prepare · 此后、binlog 前断电 → binlog 没有，回滚</div>\n  <div class=\"st\"><b>3</b>binlog 写盘 · 此后、commit 前断电 → binlog 完整，补提交</div>\n  <div class=\"st ok\"><b>4</b>redo 改成 commit · 提交完成，主库和从库都是 200</div>\n</div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>先记日志后改数据</td><td>WAL</td><td>离线队列先存 IndexedDB</td></tr>\n  <tr><td>内存里改过还没落盘的页</td><td>脏页</td><td>未保存的编辑</td></tr>\n  <tr><td>事务的身份证号</td><td>XID</td><td>-</td></tr>\n  <tr><td>每次提交都真写盘</td><td>双 1 配置</td><td>-</td></tr>\n  <tr><td>多个事务一起刷盘</td><td>组提交</td><td>请求合并 batch</td></tr></table>",
  208: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">从库靠<b>回放 binlog</b> 追主库，天生有延迟；数据再大就按<b>分片键</b>拆表</div></div>\n<div class=\"meta\"><div class=\"emo\">📮</div><div class=\"txt\">像总店和分店：总店（主库）改了价目表，抄一份寄给分店（从库）。邮件路上那几分钟，去分店问价就是旧价格。</div></div>\n<h4 class=\"vt\">复制流程：binlog 从主库到从库</h4>\n<div class=\"pipe\">\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#6c8cff\">✍️</div><b>主库提交</b><span>写 binlog</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#b18cff\">📤</div><b>dump 线程</b><span>发送 binlog</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#f5b94a\">📥</div><b>IO 线程</b><span>写 relay log</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#3ecf8e\">🔁</div><b>SQL 线程</b><span>并行回放</span></div>\n</div>\n<div class=\"pair\"><div class=\"box wrong\"><b>❌ 写完立刻读从库</b>改了\"大熊\"，读到\"小熊\"</div>\n  <div class=\"box right\"><b>✅ 写后读主 / 比较位点</b>从库没追上这次写，就去主库读</div></div>\n<div class=\"duo\">\n  <div class=\"side a\"><h4>✂️ 垂直拆分</h4><div class=\"sr\">按业务拆库：用户库、订单库、消息库</div><div class=\"sr\">大字段拆到附表</div><div class=\"sr ok\">改动小，先做它</div></div>\n  <div class=\"side b\"><h4>🧱 水平拆分</h4><div class=\"sr\">同一张表拆成 message_0～15</div><div class=\"sr\">按分片键路由</div><div class=\"sr bad\">跨分片查询、全局 ID、扩容迁移</div></div>\n</div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>从库收到的抄本</td><td>relay log 中继日志</td><td>-</td></tr>\n  <tr><td>从库落后多少</td><td>Seconds_Behind_Source</td><td>CDN 回源延迟</td></tr>\n  <tr><td>至少一个从库收到才返回</td><td>半同步复制</td><td>-</td></tr>\n  <tr><td>决定数据去哪张表的字段</td><td>分片键</td><td>路由参数</td></tr>\n  <tr><td>全局唯一递增 id</td><td>雪花算法</td><td>-</td></tr></table>",
  209: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">项目日：消息表按 <b>conversation_id</b> 分 16 张表，翻倍扩容，写一份<b>带数字</b>的设计文档</div></div>\n<div class=\"meta\"><div class=\"emo\">🗄️</div><div class=\"txt\">像给图书馆加书架：按<b>书系</b>（会话）分架，同一套书放一个架子，找书只跑一趟。书架不够就<b>翻倍</b>，每套书要么不动、要么搬到对面新架子。</div></div>\n<div class=\"pair\"><div class=\"box wrong\"><b>❌ 按 message_id 分</b>一个会话的消息散在多张表<br>查一页要扫多张表再合并</div>\n  <div class=\"box right\"><b>✅ 按 conversation_id 分</b>同一会话在一张表<br>示例：平均只扫 1.0 张</div></div>\n<h4 class=\"vt\">不停机扩容迁移：每一步都能回退</h4>\n<div class=\"pipe\">\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#6c8cff\">✌️</div><b>双写</b><span>老表为准</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#b18cff\">📦</div><b>拷历史</b><span>分批迁移</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#f5b94a\">🔍</div><b>对账</b><span>行数 + 最大 id</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#3ecf8e\">🚦</div><b>灰度切读</b><span>看错误率</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#ff6b6b\">✅</div><b>切写下线</b><span>老表保留一段</span></div>\n</div>\n<h4 class=\"vt\">ShardRouter 跑出来的三个数字</h4>\n<div class=\"traps\">\n  <div class=\"trap ok\"><code>按会话分表</code><b>1.0 张</b><span>查一个会话平均扫的表数</span></div>\n  <div class=\"trap ok\"><code>16 → 32</code><b>49%</b><span>只从 t_i 搬到 t_(i+16)</span></div>\n  <div class=\"trap\"><code>16 → 24</code><b>66%</b><span>不翻倍，迁移多且到处搬</span></div>\n</div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>新老两边一起写</td><td>双写</td><td>新旧接口并行灰度</td></tr>\n  <tr><td>核对两边数据一致</td><td>对账</td><td>快照对比测试</td></tr>\n  <tr><td>按上次最后一条往后翻</td><td>游标分页</td><td>无限滚动的 cursor</td></tr>\n  <tr><td>某个分片特别忙</td><td>数据热点</td><td>-</td></tr></table>",
  210: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">复盘日：能把<b>一条 UPDATE</b> 从加锁讲到从库生效，本周就过关了</div></div>\n<div class=\"meta\"><div class=\"emo\">🧵</div><div class=\"txt\">本周五个知识点像一串珠子：隔离级别是线头，MVCC 和锁是中间的珠子，日志把它们串牢，复制和分表是线尾。面试官会顺着线一路拉。</div></div>\n<h4 class=\"vt\">今天约 2 小时，按顺序走</h4>\n<div class=\"pipe\">\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#6c8cff\">10'</div><b>白纸回忆</b><span>画版本链和 2PC</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#b18cff\">15'</div><b>周测</b><span>做下面的题</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#f5b94a\">15'</div><b>对照找漏</b><span>翻第 204～208 天</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#3ecf8e\">40'</div><b>模拟面试</b><span>数据库与中间件</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#ff6b6b\">10'</div><b>记错题</b><span>写周复盘</span></div>\n</div>\n<h4 class=\"vt\">每一层的关键词（灰色 = 最容易答错）</h4>\n<div class=\"arr\"><span class=\"al\">隔离</span><i>ACID</i><i>RC</i><i>RR</i><i class=\"z\">当前读</i></div>\n<div class=\"arr\"><span class=\"al\">MVCC</span><i>版本链</i><i>m_ids</i><i>purge</i><i class=\"z\">max_id</i></div>\n<div class=\"arr\"><span class=\"al\">锁</span><i>行锁</i><i>临键</i><i>退化</i><i class=\"z\">间隙</i></div>\n<div class=\"arr\"><span class=\"al\">日志</span><i>WAL</i><i>2PC</i><i>双 1</i><i class=\"z\">XID</i></div>\n<div class=\"arr\"><span class=\"al\">扩展</span><i>relay</i><i>半同步</i><i>分片键</i><i class=\"z\">扩容</i></div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>合上书自己回想</td><td>检索练习</td><td>-</td></tr>\n  <tr><td>按顺序一路追问</td><td>连环追问</td><td>-</td></tr>\n  <tr><td>把知识串成一段话</td><td>串讲</td><td>-</td></tr></table>",
  211: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">MQ 用<b>多一个中转站</b>换来解耦、异步、削峰，代价是要处理<b>丢、重、乱、堆</b></div></div>\n<div class=\"meta\"><div class=\"emo\">📦</div><div class=\"txt\">像小区<b>快递柜</b>：快递员（生产者）放进柜子就走，不用等你下楼；你（消费者）什么时候有空什么时候取。柜子坏了，大家都取不了件。</div></div>\n<div class=\"duo\">\n  <div class=\"side a\"><h4>☎️ 同步调用</h4><div class=\"sr\">下单 50 + 积分 200 + 短信 300 + 搜索 150</div><div class=\"sr\">接口耗时 700ms</div><div class=\"sr bad\">短信挂了，整单失败</div><div class=\"sr\">新加下游要改下单代码</div></div>\n  <div class=\"side b\"><h4>📮 发 MQ</h4><div class=\"sr\">下单 50 + 发消息 5</div><div class=\"sr\">接口耗时 55ms</div><div class=\"sr ok\">短信挂了，下单照常，消息等重试</div><div class=\"sr\">新加下游只要新订阅</div></div>\n</div>\n<h4 class=\"vt\">三种 MQ：条越长单机吞吐越大（量级）</h4>\n<div class=\"cups\">\n  <div class=\"cup\"><span class=\"cup-n\">RabbitMQ</span><i style=\"width:30%;--c:#ff7eb6\"></i><em>万级 · 延迟最低 · 路由灵活 · 中小规模业务</em></div>\n  <div class=\"cup\"><span class=\"cup-n\">RocketMQ</span><i style=\"width:65%;--c:#f5b94a\"></i><em>十万级 · 事务 / 延迟 / 顺序 / 死信内置 · 业务消息</em></div>\n  <div class=\"cup\"><span class=\"cup-n\">Kafka</span><i style=\"width:95%;--c:#6c8cff\"></i><em>十万到百万级 · 可回溯 · 日志、埋点、流处理</em></div>\n</div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>放消息的人</td><td>生产者 Producer</td><td>emit</td></tr>\n  <tr><td>取消息的人</td><td>消费者 Consumer</td><td>on 监听</td></tr>\n  <tr><td>新增下游不改上游</td><td>解耦</td><td>发布订阅</td></tr>\n  <tr><td>洪峰先排队</td><td>削峰填谷</td><td>请求队列 + 节流</td></tr>\n  <tr><td>过一会儿才一致</td><td>最终一致</td><td>乐观更新后再同步</td></tr></table>",
  212: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">Topic 拆成多个<b>队列</b>；组内一个队列只给<b>一个</b>消费者，组之间<b>各消费一份</b></div></div>\n<div class=\"meta\"><div class=\"emo\">🛣️</div><div class=\"txt\">Topic 是一条<b>高速路</b>，队列是车道。一个车队（消费者组）每辆车负责几条车道；另一个车队也能跑同一条路，互不影响。车比车道多，就有车闲着。</div></div>\n<div class=\"tree\">\n  <div class=\"tn top\">📨 Topic order_paid<i>4 个队列，订单号 % 4 选队列</i></div>\n  <div class=\"tk\">\n    <div class=\"tn\">积分组 c1<i>队列 0、1</i></div>\n    <div class=\"tn\">积分组 c2<i>队列 2、3</i></div>\n    <div class=\"tn shared\">通知组 n1<i>队列 0～3，独立位点</i></div>\n  </div>\n</div>\n<div class=\"duo\">\n  <div class=\"side a\"><h4>🚀 RocketMQ</h4><div class=\"sr\">NameServer：无状态路由</div><div class=\"sr\">Broker 主从</div><div class=\"sr\">所有 Topic 共用一个 CommitLog</div><div class=\"sr ok\">Topic 很多也是顺序写</div></div>\n  <div class=\"side b\"><h4>🌊 Kafka</h4><div class=\"sr\">KRaft Controller（替代 ZooKeeper）</div><div class=\"sr\">Partition 有 leader / follower</div><div class=\"sr\">每个 Partition 一组文件</div><div class=\"sr bad\">分区太多，写盘变随机</div></div>\n</div>\n<div class=\"pair\"><div class=\"box wrong\"><b>❌ 消费者越多越快</b>5 个消费者抢 4 个队列<br>c5 分不到，白白空跑</div>\n  <div class=\"box right\"><b>✅ 并行度上限 = 队列数</b>要更快先加队列</div></div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>车道</td><td>MessageQueue / Partition</td><td>-</td></tr>\n  <tr><td>一个车队</td><td>消费者组 Consumer Group</td><td>-</td></tr>\n  <tr><td>读到第几条了</td><td>位点 offset</td><td>分页游标</td></tr>\n  <tr><td>重新分车道</td><td>Rebalance</td><td>-</td></tr>\n  <tr><td>跟得上的副本</td><td>ISR</td><td>-</td></tr>\n  <tr><td>数据不经过用户态</td><td>零拷贝</td><td>Transferable 转移所有权</td></tr></table>",
  213: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">消息不丢靠三道关：<b>发出去要确认</b>、<b>存下来要落盘</b>、<b>处理完才提交</b></div></div>\n<div class=\"meta\"><div class=\"emo\">📬</div><div class=\"txt\">像寄挂号信：寄件要拿<b>回执</b>，邮局要<b>入库登记</b>，收件人<b>签收后</b>才算送到。少一步，信就可能在中间丢了。</div></div>\n<h4 class=\"vt\">三道关，每道关的做法</h4>\n<div class=\"gates\">\n  <div class=\"gt g-in\"><b>生产者</b>同步发送，检查 SEND_OK / acks=all<span>没 ack 就重试，重试用尽落库补发</span></div>\n  <div class=\"gt g-chk\"><b>Broker</b>同步刷盘 + 同步复制<span>Kafka：3 副本、min.insync.replicas=2</span></div>\n  <div class=\"gt g-safe\"><b>消费者</b>业务成功后才提交位点<span>关闭自动提交，不在监听器里异步后直接返回成功</span></div>\n</div>\n<div class=\"pair\"><div class=\"box wrong\"><b>❌ 先提交后处理</b>处理 m3 时崩溃<br>重启后从 m4 开始，m3 丢了</div>\n  <div class=\"box right\"><b>✅ 处理完再提交</b>重启后从 m3 重来<br>不丢，但可能重复 → 要幂等</div></div>\n<div class=\"pair\"><div class=\"box wrong\"><b>❌ 写库后直接发消息</b>中间崩溃，库有数据、消息没发</div>\n  <div class=\"box right\"><b>✅ 本地消息表 / 事务消息</b>业务数据和待发消息同一事务，后台补发</div></div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>回执</td><td>ack</td><td>res.ok</td></tr>\n  <tr><td>真正写到磁盘</td><td>同步刷盘</td><td>-</td></tr>\n  <tr><td>读完才标记已读</td><td>手动提交位点</td><td>提交成功才清草稿</td></tr>\n  <tr><td>待发消息记在本地库</td><td>本地消息表 Outbox</td><td>离线发送队列</td></tr>\n  <tr><td>先发个草稿，确认后生效</td><td>半消息 / 事务消息</td><td>-</td></tr></table>",
  214: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">MQ 只保证<b>至少一次</b>，重复一定会来；让消费者<b>处理几次结果都一样</b></div></div>\n<div class=\"meta\"><div class=\"emo\">🧾</div><div class=\"txt\">像财务<b>报销</b>：同一张发票交了三次，财务按<b>发票号</b>登记，第二次一查已经报过就退回。按\"交单次数编号\"登记就挡不住。</div></div>\n<h4 class=\"vt\">重复从哪来</h4>\n<div class=\"traps\">\n  <div class=\"trap\"><code>生产者重试</code><b>ack 丢了</b><span>消息其实到了，又发一条，msgId 可能变</span></div>\n  <div class=\"trap\"><code>提交位点失败</code><b>处理完就崩</b><span>重启后从旧位点再来一次</span></div>\n  <div class=\"trap\"><code>Rebalance</code><b>换人接手</b><span>新消费者从上次提交处开始</span></div>\n</div>\n<div class=\"pair\"><div class=\"box wrong\"><b>❌ 先查后插</b>if (!exists) insert<br>两个线程同时查到\"不存在\"，都加了积分</div>\n  <div class=\"box right\"><b>✅ 唯一索引兜底</b>UNIQUE KEY (order_id)<br>插入冲突 = 处理过了，直接确认</div></div>\n<div class=\"pair\"><div class=\"box wrong\"><b>❌ 按 msgId 去重</b>重发换了 msgId<br>示例：积分 40，多加了一次</div>\n  <div class=\"box right\"><b>✅ 按业务键去重</b>按订单号<br>示例：积分 30，正确</div></div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>做几次结果都一样</td><td>幂等</td><td>防重复提交</td></tr>\n  <tr><td>至少送到一次</td><td>At Least Once</td><td>-</td></tr>\n  <tr><td>业务上唯一的编号</td><td>业务唯一键</td><td>幂等 token</td></tr>\n  <tr><td>只在旧状态对时才改</td><td>状态机条件更新</td><td>-</td></tr>\n  <tr><td>插入重复被拒</td><td>DuplicateKeyException</td><td>-</td></tr></table>",
  215: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">顺序靠<b>同 key 同队列</b>，延迟靠<b>到点才可见</b>，积压先<b>找原因</b>再扩到队列数</div></div>\n<div class=\"meta\"><div class=\"emo\">🚚</div><div class=\"txt\">同一个订单的包裹要<b>同一辆车</b>按顺序送；\"30 分钟后提醒\"像定时闹钟，响了先看看事办没办；包裹堆积时先查哪辆车坏了，再加车，车道数就是加车的上限。</div></div>\n<h4 class=\"vt\">3 个队列并行消费，订单 A 收到的顺序</h4>\n<div class=\"arr\"><span class=\"al\">轮询</span><i>支付</i><i>发货</i><i class=\"z\">创建</i></div>\n<div class=\"arr\"><span class=\"al\">按 key</span><i>创建</i><i>支付</i><i>发货</i></div>\n<h4 class=\"vt\">消息积压了，按这个顺序处理</h4>\n<div class=\"steps\">\n  <div class=\"st\"><b>1</b>看监控：生产突增还是消费变慢？有没有一条毒消息反复重试</div>\n  <div class=\"st\"><b>2</b>修复消费者：下游慢、慢 SQL、bug，不修好扩多少台都没用</div>\n  <div class=\"st\"><b>3</b>消费者扩到队列数：8 个队列，扩到 8 台约 100 分钟清空，16 台也一样</div>\n  <div class=\"st\"><b>4</b>队列不够：建更多队列的临时 Topic，原消费者只转发</div>\n  <div class=\"st ok\"><b>5</b>事后：加 lag 告警，压测出单台消费能力</div>\n</div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>同一订单内有序</td><td>局部顺序消息</td><td>同一会话消息按序渲染</td></tr>\n  <tr><td>到点才能看到</td><td>延迟消息</td><td>setTimeout</td></tr>\n  <tr><td>RocketMQ 4.x 的 18 档延迟</td><td>delayTimeLevel</td><td>-</td></tr>\n  <tr><td>堆着没消费的量</td><td>消费延迟 lag</td><td>任务队列长度</td></tr>\n  <tr><td>一直失败卡住队列的消息</td><td>毒消息</td><td>-</td></tr></table>",
  216: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">项目日：文档入库改成<b>消息驱动</b>，做到<b>不丢、不重、失败可重放</b></div></div>\n<div class=\"meta\"><div class=\"emo\">🏭</div><div class=\"txt\">像工厂流水线：前台只收货登记（上传 + 发消息），后面工位慢慢加工（解析入库）。坏件挑出来放<b>返修区</b>（死信），修好再放回流水线。</div></div>\n<h4 class=\"vt\">一份文档的旅程</h4>\n<div class=\"pipe\">\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#6c8cff\">📤</div><b>上传</b><span>PENDING + 本地消息表</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#b18cff\">📨</div><b>同步发送</b><span>等 ack，失败补发</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#f5b94a\">⚙️</div><b>消费</b><span>抢 PROCESSING</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#3ecf8e\">✅</div><b>入库</b><span>DONE 后才确认</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#ff6b6b\">🧯</div><b>死信</b><span>失败 3 次，可重放</span></div>\n</div>\n<h4 class=\"vt\">验收：3 项故障演练</h4>\n<div class=\"traps\">\n  <div class=\"trap ok\"><code>kill 消费者</code><b>不丢</b><span>重启后文档最终 DONE，切片不重复</span></div>\n  <div class=\"trap ok\"><code>重复发 docId</code><b>不重</b><span>状态机 + 唯一索引，切片数不变</span></div>\n  <div class=\"trap ok\"><code>坏 PDF</code><b>可重放</b><span>重试 3 次进死信，修好后重放成功</span></div>\n</div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>返修区</td><td>死信队列 DLQ</td><td>失败任务列表</td></tr>\n  <tr><td>把返修件放回流水线</td><td>重放 replay</td><td>重试按钮</td></tr>\n  <tr><td>正在加工的标记</td><td>PROCESSING 状态</td><td>loading</td></tr>\n  <tr><td>待发消息记在本地</td><td>本地消息表 Outbox</td><td>离线队列</td></tr></table>",
  217: "\n<div class=\"tldr\"><div class=\"tag\">一句话说清</div><div class=\"say\">复盘日：能把<b>\"上传一份文档\"</b>从发消息讲到死信重放，每一步说出出错怎么办</div></div>\n<div class=\"meta\"><div class=\"emo\">🔗</div><div class=\"txt\">MQ 面试像拉一条链子：为什么用 → 怎么搭 → 怎么不丢 → 怎么不重 → 顺序、延迟、积压。哪一环答不上，后面就拉不动了。</div></div>\n<h4 class=\"vt\">今天约 2 小时，按顺序走</h4>\n<div class=\"pipe\">\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#6c8cff\">10'</div><b>白纸回忆</b><span>画架构图</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#b18cff\">15'</div><b>周测</b><span>做下面的题</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#f5b94a\">15'</div><b>对照找漏</b><span>翻第 211～215 天</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#3ecf8e\">40'</div><b>模拟面试</b><span>数据库与中间件</span></div><div class=\"pa\"></div>\n  <div class=\"pn\"><div class=\"ring\" style=\"--c:#ff6b6b\">10'</div><b>记错题</b><span>写周复盘</span></div>\n</div>\n<h4 class=\"vt\">本周五层，面试官从上往下问</h4>\n<div class=\"tower\">\n  <div class=\"roof\"></div>\n  <div class=\"fl\"><div class=\"fl-l\" style=\"--c:#6c8cff\"><b>为什么用</b>第 211 天</div><div class=\"fl-r\">解耦、异步、削峰；代价；选型<em>说清代价，别只说好处</em></div></div>\n  <div class=\"fl\"><div class=\"fl-l\" style=\"--c:#b18cff\"><b>架构</b>第 212 天</div><div class=\"fl-r\">队列 / 分区、消费者组、位点、CommitLog、ISR<em>并行度上限 = 队列数</em></div></div>\n  <div class=\"fl\"><div class=\"fl-l\" style=\"--c:#f5b94a\"><b>不丢</b>第 213 天</div><div class=\"fl-r\">生产确认、刷盘副本、处理完才提交、本地消息表<em>自动提交会丢</em></div></div>\n  <div class=\"fl\"><div class=\"fl-l\" style=\"--c:#3ecf8e\"><b>不重</b>第 214 天</div><div class=\"fl-r\">唯一索引、状态机、同一事务<em>msgId 不能当去重键</em></div></div>\n  <div class=\"fl\"><div class=\"fl-l\" style=\"--c:#ff6b6b\"><b>场景</b>第 215～216 天</div><div class=\"fl-r\">局部顺序、延迟关单、积压处理、死信重放<em>先定位原因再扩容</em></div></div>\n  <div class=\"base\"></div>\n</div>\n<table class=\"gloss\"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>\n  <tr><td>合上书自己回想</td><td>检索练习</td><td>-</td></tr>\n  <tr><td>结合项目回答</td><td>项目深挖</td><td>-</td></tr>\n  <tr><td>按出错点逐步讲</td><td>故障推演</td><td>-</td></tr></table>",
});
