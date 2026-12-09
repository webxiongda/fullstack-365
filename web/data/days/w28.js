// 第 190～203 天（第 28～29 周：JVM（下）、MySQL 原理（上））
// 所有 verified: true 的代码都已在 JDK 21 实际运行，output 为真实输出。
Object.assign(window.DAYS, {
  190: {
    goal: "能讲清 CMS、G1、ZGC 各自的工作流程和适用场景，用三色标记解释并发标记为什么会漏标、两种屏障怎么补救",
    why: "\"CMS 和 G1 有什么区别\"\"G1 怎么做到可预测停顿\"\"ZGC 为什么停顿不到 1 毫秒\"是 JVM 面试的高频三连，选错收集器也是线上接口毛刺的常见原因",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>吞吐量</td><td>业务代码运行时间占总时间的比例，GC 停得越少越高</td></tr><tr><td>染色指针</td><td>ZGC 在对象指针的几个空闲位上打标记，记录对象是否已被移动</td></tr><tr><td>读屏障</td><td>读引用时自动插入的一小段检查代码，发现对象已搬走就修正指针</td></tr><tr><td>Remark</td><td>G1 重新标记：短暂 STW，补上并发标记期间漏掉的变化</td></tr><tr><td>Cleanup</td><td>G1 清理：统计每个 Region 的垃圾量，回收完全空的 Region</td></tr><tr><td>Orinoco</td><td>V8 的垃圾回收器代号，也做并发 / 并行标记</td></tr><tr><td>TB 级堆</td><td>堆内存达到 1TB 以上，ZGC 这类收集器才能把停顿压在毫秒级</td></tr></table>
<p><b>结论</b>：收集器的演进只有一条主线：<b>让 Stop The World 越来越短</b>。Serial / Parallel 全程停顿；CMS 把最耗时的标记改成和业务线程<b>并发</b>；G1 把堆切成小块，每次只回收<b>最值钱的几块</b>，停顿可预测；ZGC 连"搬对象"也并发做，停顿和堆多大基本无关。</p>
<table>
<tr><th>收集器</th><th>算法</th><th>特点</th><th>现状</th></tr>
<tr><td>Serial / Serial Old</td><td>复制 / 整理</td><td>单线程，全程 STW</td><td>客户端、小内存</td></tr>
<tr><td>Parallel Scavenge / Old</td><td>复制 / 整理</td><td>多线程，<b>吞吐量优先</b></td><td>JDK 8 默认，适合批处理</td></tr>
<tr><td>CMS</td><td>标记-清除</td><td>老年代并发收集，<b>低停顿</b></td><td>JDK 9 废弃，JDK 14 删除</td></tr>
<tr><td>G1</td><td>Region + 复制</td><td><b>停顿可预测</b>，兼顾吞吐</td><td>JDK 9 起默认</td></tr>
<tr><td>ZGC</td><td>染色指针 + 读屏障</td><td>停顿通常 &lt; 1ms，支持 TB 级堆</td><td>JDK 15 可用于生产，JDK 21 有分代版</td></tr>
</table>
<p><b>CMS 的四个阶段</b>：① 初始标记（STW，只标 GC Roots 直接引用的对象，很快）② 并发标记（和业务线程一起跑，最耗时）③ 重新标记（STW，修正并发期间变化的引用）④ 并发清除。三个缺点要背：<b>占 CPU</b>（并发阶段抢业务线程的核）；<b>浮动垃圾</b>，清理期间新产生的垃圾要等下次，所以老年代不能用满才开始，满之前（如 92%）就要启动，来不及就报 <code>Concurrent Mode Failure</code>，退化成单线程的 Serial Old 做 Full GC，停顿几秒；<b>内存碎片</b>，因为用的是标记-清除。</p>
<p><b>G1 的做法</b>：</p>
<ul>
<li>把堆切成约 2048 个大小相同的 <b>Region</b>，每块临时扮演 Eden、Survivor、Old 或 Humongous（放超过半个 Region 的大对象）。分代还在，只是不再是连续的大块。</li>
<li><b>Young GC</b>：回收所有 Eden 和 Survivor Region，STW，多线程复制。</li>
<li><b>并发标记周期</b>：老年代占用超过 <code>-XX:InitiatingHeapOccupancyPercent</code>（默认 45%）时启动：初始标记（搭 Young GC 的车）→ 并发标记 → 最终标记 Remark（STW）→ 清理 Cleanup（统计每个 Region 的垃圾量）。</li>
<li><b>Mixed GC</b>：回收全部年轻代 + <b>部分</b>老年代 Region。挑哪些？按回收价值排序（垃圾多、复制成本低的优先），在 <code>-XX:MaxGCPauseMillis</code>（默认 200ms）预算内尽量多挑。这就是"Garbage First"名字的来源，示例代码第二部分就在模拟这个选择。</li>
<li><b>RSet（记忆集）</b>：每个 Region 记录"谁引用了我"，回收某几块时不用扫全堆。代价是额外占用内存，通常百分之几到 20%。</li>
<li>Region 之间用复制，整体上没有碎片；回收速度赶不上分配速度时，仍会退化成 Full GC。</li>
</ul>
<p><b>ZGC 的做法</b>：把标记信息存在<b>指针</b>里（染色指针），读对象引用时经过<b>读屏障</b>：如果对象已经被搬走，屏障顺手把引用改成新地址。所以标记、转移、重定位都能并发，STW 只剩扫描 GC Roots 这类很短的步骤。代价是吞吐量略低、需要更多内存余量。JDK 21 用 <code>-XX:+UseZGC -XX:+ZGenerational</code> 开启分代 ZGC，JDK 23 起分代成为默认模式。</p>
<p><b>三色标记和漏标</b>：白 = 还没扫到，灰 = 自己扫了、引用还没扫完，黑 = 全扫完。并发标记时，<b>同时满足</b>两个条件就会漏标：① 黑对象新增了指向白对象的引用 ② 所有灰对象到这个白对象的引用都被删了。白对象最后被当成垃圾回收，但它还在用，这是严重 bug。两种补救各破坏一个条件：</p>
<table>
<tr><th>方案</th><th>谁在用</th><th>怎么做</th><th>代价</th></tr>
<tr><td>增量更新</td><td>CMS</td><td>写屏障发现"黑 → 白"新引用，把黑对象重新变灰，重新标记时再扫</td><td>重新标记阶段可能较长</td></tr>
<tr><td>SATB 原始快照</td><td>G1</td><td>写屏障在删除引用前把旧值记下来，按"标记开始那一刻"的快照处理</td><td>会多留一些浮动垃圾</td></tr>
</table>
<p><b>怎么选</b>：堆 4～32GB 的普通 Web 服务用 G1，先只设 <code>-Xmx</code> 和停顿目标；对延迟极敏感（交易、实时推荐）或堆很大，用 ZGC；离线批处理只看吞吐，用 Parallel。</p>
<p><b>和 JS 对比</b>：V8 的 Orinoco 也做并发标记，同样靠<b>写屏障</b>防漏标；你在 Performance 面板看到的"Major GC"长条就是 STW。JVM 只是把这件事做得更可配置。</p>
<p><b>面试这样答：</b>"CMS 是老年代并发收集器，分初始标记、并发标记、重新标记、并发清除四步，两次短暂停顿，缺点是占 CPU、有浮动垃圾和碎片，并发失败会退化成 Serial Old，JDK 14 已经删除。G1 把堆分成等大的 Region，Young GC 回收年轻代，老年代占用到 45% 启动并发标记，之后用 Mixed GC 按回收价值挑一部分老年代 Region，在 MaxGCPauseMillis 的预算内完成，所以停顿可预测，用 RSet 避免扫全堆，用 SATB 解决并发标记漏标。ZGC 用染色指针加读屏障，让转移对象也能并发，停顿通常在 1 毫秒以内，和堆大小无关，适合大堆和低延迟场景。"</p>`,
    code: { file: "CollectorSim.java", verified: true, src: "import java.util.*;\n\n// 两个模拟：① 并发标记时的\"漏标\"问题，以及 CMS / G1 各自怎么补救 ② G1 在停顿预算内挑\"最值得回收\"的 Region\npublic class CollectorSim {\n    // 三色标记：黑 = 自己和引用都扫完，灰 = 自己扫了、引用还没扫，白 = 还没扫到（标记结束仍是白就当垃圾）\n    static String mark(String barrier) {\n        Map<String, String> color = new LinkedHashMap<>(Map.of(\"A\", \"黑\", \"B\", \"灰\", \"C\", \"白\"));\n        Map<String, Set<String>> refs = new HashMap<>();\n        refs.put(\"A\", new HashSet<>());\n        refs.put(\"B\", new HashSet<>(Set.of(\"C\")));     // 初始：A 已扫完，B → C 还没扫\n        Deque<String> gray = new ArrayDeque<>(List.of(\"B\"));\n\n        // 标记线程正在跑的时候，用户线程同时做了两件事：\n        refs.get(\"A\").add(\"C\");                         // ① 黑色 A 新引用了白色 C\n        if (barrier.equals(\"增量更新\")) { color.put(\"A\", \"灰\"); gray.add(\"A\"); } // CMS：A 变回灰，重新标记阶段再扫一遍\n        refs.get(\"B\").remove(\"C\");                      // ② 灰色 B 删掉了对 C 的引用\n        if (barrier.equals(\"SATB\")) { color.put(\"C\", \"灰\"); gray.add(\"C\"); }     // G1：删除前把旧引用 C 记下来，当作存活\n\n        while (!gray.isEmpty()) {                       // 继续标记：从灰色对象往下扫\n            String o = gray.poll();\n            for (String r : refs.getOrDefault(o, Set.of()))\n                if (color.get(r).equals(\"白\")) { color.put(r, \"灰\"); gray.add(r); }\n            color.put(o, \"黑\");\n        }\n        return color.get(\"C\").equals(\"白\") ? \"C 仍是白色 → 被当成垃圾回收，但 A 还在用它 ❌\" : \"C 被标记存活 ✅\";\n    }\n\n    record Region(String id, int liveMb) {}\n\n    public static void main(String[] args) {\n        for (String b : List.of(\"无屏障\", \"增量更新\", \"SATB\")) System.out.println(b + \"：\" + mark(b));\n\n        // G1：每个 Region 16MB，复制 1MB 存活对象约 3ms，固定开销 2ms；停顿目标 -XX:MaxGCPauseMillis（这里取 40ms）\n        int regionMb = 16, budgetMs = 40, usedMs = 0, freedMb = 0;\n        List<Region> old = new ArrayList<>(List.of(new Region(\"R1\", 2), new Region(\"R2\", 12), new Region(\"R3\", 1),\n                new Region(\"R4\", 6), new Region(\"R5\", 15), new Region(\"R6\", 4)));\n        old.sort(Comparator.comparingInt(Region::liveMb)); // 存活越少 = 垃圾越多、复制越便宜 → 越先回收（Garbage First）\n        List<String> picked = new ArrayList<>();\n        for (Region r : old) {\n            int cost = r.liveMb() * 3 + 2;\n            if (usedMs + cost > budgetMs) { System.out.println(\"下一个 \" + r.id() + \" 预计 \" + cost + \"ms，超出预算，留到下次\"); break; }\n            usedMs += cost;\n            freedMb += regionMb - r.liveMb();\n            picked.add(r.id() + \"(存活\" + r.liveMb() + \"MB)\");\n        }\n        System.out.println(\"本次回收集合 CSet：\" + picked);\n        System.out.println(\"预计停顿 \" + usedMs + \"ms / 目标 \" + budgetMs + \"ms，释放 \" + freedMb + \"MB\");\n    }\n}", run: "java CollectorSim.java", output: "无屏障：C 仍是白色 → 被当成垃圾回收，但 A 还在用它 ❌\n增量更新：C 被标记存活 ✅\nSATB：C 被标记存活 ✅\n下一个 R4 预计 20ms，超出预算，留到下次\n本次回收集合 CSet：[R3(存活1MB), R1(存活2MB), R6(存活4MB)]\n预计停顿 27ms / 目标 40ms，释放 41MB" },
    quiz: [
      { code: "CMS 发生 Concurrent Mode Failure 后会怎样？", opts: ["退化成单线程的 Serial Old 做 Full GC，停顿可能长达数秒","直接抛 OOM","自动切换成 G1","什么都不会发生，下次再收"], ans: 0, explain: "原因是并发清理期间老年代被填满，所以 CMS 要提前启动，留出余量。" },
      { code: "G1 名字里的 Garbage First 指什么？", opts: ["先回收新对象","先回收大对象","优先回收垃圾最多、回收价值最高的 Region，在停顿预算内尽量多回收","先执行 Full GC"], ans: 2, explain: "Mixed GC 按回收价值给老年代 Region 排序，示例里存活少的 R3、R1、R6 先被选中。" },
      { code: "并发标记时，黑色对象 A 新引用了白色对象 C，同时灰色对象 B 删掉了对 C 的引用。不做任何处理会怎样？", opts: ["C 被正常标记","C 仍是白色被回收，但 A 还在引用它，程序出错","A 被回收","JVM 自动重新开始标记"], ans: 1, explain: "两个条件同时满足就漏标。CMS 用增量更新、G1 用 SATB 各破坏一个条件。" },
      { code: "ZGC 停顿能控制在 1 毫秒左右，关键是？", opts: ["堆很小","不做标记","只回收新生代","标记和转移对象都并发进行，靠染色指针和读屏障在访问时修正引用"], ans: 3, explain: "STW 只剩扫描根这类短步骤，所以停顿和堆大小基本无关。" },
    ],
    recall: [
      ["CMS 的四个阶段和三个缺点？","初始标记（STW）、并发标记、重新标记（STW）、并发清除；缺点是占 CPU、浮动垃圾（失败退化 Serial Old）、标记-清除产生碎片。"],
      ["G1 怎么做到停顿可预测？","堆分成等大 Region，Mixed GC 按回收价值排序，在 MaxGCPauseMillis 预算内挑一部分老年代 Region 回收；RSet 记录跨 Region 引用，不用扫全堆。"],
      ["并发标记漏标的两个条件和补救？","黑对象新增指向白对象的引用，且灰对象到它的引用全被删除；CMS 用增量更新把黑变灰重扫，G1 用 SATB 记录被删除的旧引用。"],
    ],
    task: "运行 <code>CollectorSim.java</code>，然后：① 把停顿预算改成 25ms，先预测 CSet 里有哪几个 Region，再运行验证 ② 在 <code>mark</code> 里把用户线程的两步顺序对调（先删 B → C 再加 A → C），看三种情况结果是否变化，写一句话解释 ③ 用本机 JDK 跑 <code>java -XX:+PrintCommandLineFlags -version</code>，记下默认用的是哪个收集器。",
    ai: "我今天学了 CMS、G1、ZGC 和三色标记。请扮演字节跳动 Java 面试官，一次只问一个问题：CMS 的流程和缺点、Concurrent Mode Failure、G1 的 Region 和 Mixed GC、MaxGCPauseMillis 设得很小会怎样、漏标的条件、增量更新和 SATB 的区别、什么场景选 ZGC。我答完后你指出遗漏并追问一层，不要直接给答案。",
  },
  191: {
    goal: "能开启并读懂一段 G1 GC 日志，从中算出停顿次数、最长停顿和吞吐量，说出 10 个常用 JVM 参数的作用",
    why: "面试里\"你做过 JVM 调优吗\"的第一个追问就是\"GC 日志怎么看、看什么指标\"；项目里 M28 也要求解读一次 Full GC",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>P99</td><td>排序后 99% 的停顿都比它短，见第 172 天</td></tr><tr><td>dump</td><td>把堆内存整个导出成 .hprof 文件，事后用 MAT 分析</td></tr><tr><td>jstat 各列</td><td>jstat -gcutil 的 S0 / S1 / E / O / M 是各区使用率，YGC / FGC 是次数</td></tr><tr><td>GCEasy</td><td>上传 GC 日志自动出图表和诊断的在线工具</td></tr><tr><td>MaxRAMPercentage</td><td>按容器内存百分比设最大堆，比如 75 表示堆最多占容器内存 75%</td></tr></table>
<p><b>结论</b>：调优前先看日志，日志只看 4 个数：<b>停顿多长</b>（最大值、P99）、<b>多久一次</b>、<b>吞吐量</b>（业务时间占比）、<b>Full GC 后还剩多少</b>。参数一次只改一个，改完压测对比。</p>
<p><b>开启 GC 日志</b>（JDK 9 起统一日志，生产环境一直开着，开销很小）：</p>
<pre>java -Xms4g -Xmx4g -XX:+UseG1GC   -Xlog:gc*:file=/var/log/kb/gc-%p.log:time,uptime,level,tags:filecount=5,filesize=20m   -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/var/log/kb/   -jar kb-server.jar
# JDK 8 写法：-XX:+PrintGCDetails -XX:+PrintGCDateStamps -Xloggc:/var/log/kb/gc.log</pre>
<p><b>读一行日志</b>：</p>
<pre>[6.875s][info][gc] GC(2) Pause Young (Concurrent Start) (G1 Humongous Allocation) 120M->40M(256M) 12.300ms</pre>
<table>
<tr><th>片段</th><th>含义</th></tr>
<tr><td>[6.875s]</td><td>JVM 启动后的时间</td></tr>
<tr><td>GC(2)</td><td>第几次 GC，同一个并发周期的 Remark、Cleanup 编号相同</td></tr>
<tr><td>Pause Young (Normal)</td><td>普通 Young GC；(Concurrent Start) 表示顺便做并发标记的初始标记；(Mixed) 表示 Mixed GC</td></tr>
<tr><td>(G1 Humongous Allocation)</td><td>触发原因：分配大对象。常见还有 G1 Evacuation Pause（Eden 满了）</td></tr>
<tr><td>120M->40M(256M)</td><td>回收前堆占用 → 回收后占用（堆总大小）</td></tr>
<tr><td>12.300ms</td><td>这次停顿时间</td></tr>
</table>
<p><b>危险信号</b>：出现 <code>Pause Full</code>（G1 里本不该有 Full GC）；Full GC 后占用仍在 70% 以上（回收不掉，怀疑泄漏，明天讲）；Young GC 每秒好几次（分配太快或 Eden 太小）；频繁出现 Humongous Allocation（大对象太多，比如一次读整个文件）。<code>gc*</code> 级别还会打印各阶段耗时（Evacuate、Object Copy 等），定位具体慢在哪步时再看。</p>
<p><b>常用参数</b>：</p>
<table>
<tr><th>参数</th><th>作用</th><th>建议</th></tr>
<tr><td>-Xms / -Xmx</td><td>初始 / 最大堆</td><td>设成一样，避免运行中扩缩容</td></tr>
<tr><td>-XX:MaxRAMPercentage</td><td>按容器内存百分比定堆大小</td><td>容器里常用 70～75</td></tr>
<tr><td>-Xmn / -XX:NewRatio</td><td>新生代大小</td><td>G1 下<b>不要设</b>，会让停顿目标失效。G1 想改新生代就调 MaxGCPauseMillis（或堆大小），让它自己伸缩；Parallel / CMS 才直接用 -Xmn 调</td></tr>
<tr><td>-XX:MaxGCPauseMillis</td><td>G1 停顿目标，默认 200</td><td>别设太小，否则每次回收太少，反而更频繁、吞吐下降；严重时回收速度赶不上分配，退化成 Full GC</td></tr>
<tr><td>-XX:InitiatingHeapOccupancyPercent</td><td>G1 启动并发标记的阈值，默认 45</td><td>老年代涨得快就调低</td></tr>
<tr><td>-XX:MaxMetaspaceSize</td><td>元空间上限，默认不限</td><td>建议设，防止吃光机器内存</td></tr>
<tr><td>-Xss</td><td>线程栈大小，默认 1MB</td><td>线程多时可调小</td></tr>
<tr><td>-XX:MaxDirectMemorySize</td><td>堆外内存上限</td><td>Netty 应用要关注</td></tr>
<tr><td>-XX:+HeapDumpOnOutOfMemoryError</td><td>OOM 时自动 dump</td><td>生产必开，配 HeapDumpPath</td></tr>
</table>
<p><b>实时看</b>：<code>jstat -gcutil &lt;pid&gt; 1000</code> 每秒打印各区使用率和 GC 次数、累计耗时；离线分析把日志上传 GCEasy 或用 GCViewer 出图。</p>
<p><b>调优思路</b>：① 先定目标（如 P99 停顿 &lt; 100ms，吞吐 &gt; 95%）② 先查代码（大对象、无界缓存、一次查全表），大部分"GC 问题"是代码问题 ③ 再调参数，一次一个 ④ 压测前后对比日志。</p>
<p><b>和前端对比</b>：像看 Lighthouse 报告：不先盯着改 webpack 配置，而是先看 LCP、TBT 这几个指标，再找出最大的那个 bundle。</p>
<p><b>面试这样答：</b>"我会用 -Xlog:gc* 把 GC 日志写到文件并滚动保留。看日志主要看四个指标：停顿的最大值和 P99、GC 频率、吞吐量，也就是 1 减去总停顿占运行时间的比例，以及 Full GC 后堆还剩多少。比如 Full GC 后还占 70% 以上，说明活对象太多，可能是泄漏或堆太小，就去 dump 分析。参数上 Xms 和 Xmx 设成一样，G1 只设停顿目标不设新生代大小，容器里用 MaxRAMPercentage，生产开启 OOM 自动 dump。调优前先排查代码，参数一次只改一个，用压测对比效果。"</p>`,
    code: { file: "GcLogStats.java", verified: true, src: "import java.util.*;\nimport java.util.regex.*;\n\n// 读一段固定的 G1 GC 日志（JDK 9+ 统一日志格式 -Xlog:gc），统计停顿、吞吐量，并判断 Full GC 后老年代是否还很满\npublic class GcLogStats {\n    static final String LOG = \"\"\"\n            [1.020s][info][gc] GC(0) Pause Young (Normal) (G1 Evacuation Pause) 24M->4M(256M) 6.100ms\n            [3.512s][info][gc] GC(1) Pause Young (Normal) (G1 Evacuation Pause) 60M->9M(256M) 8.400ms\n            [6.875s][info][gc] GC(2) Pause Young (Concurrent Start) (G1 Humongous Allocation) 120M->40M(256M) 12.300ms\n            [6.990s][info][gc] GC(2) Pause Remark 52M->52M(256M) 3.200ms\n            [7.105s][info][gc] GC(2) Pause Cleanup 54M->54M(256M) 0.400ms\n            [9.640s][info][gc] GC(3) Pause Young (Mixed) (G1 Evacuation Pause) 150M->70M(256M) 18.600ms\n            [14.200s][info][gc] GC(4) Pause Young (Normal) (G1 Evacuation Pause) 230M->200M(256M) 25.000ms\n            [15.000s][info][gc] GC(5) Pause Full (G1 Compaction Pause) 250M->190M(256M) 420.000ms\n            \"\"\";\n    // 时间戳、GC 类型、回收前 -> 回收后(堆总大小)、停顿毫秒\n    static final Pattern P = Pattern.compile(\"\\\\[(\\\\d+\\\\.\\\\d+)s].*Pause (\\\\w+).*? (\\\\d+)M->(\\\\d+)M\\\\((\\\\d+)M\\\\) (\\\\d+\\\\.\\\\d+)ms\");\n\n    public static void main(String[] args) {\n        Map<String, List<Double>> byType = new TreeMap<>();\n        double totalPause = 0, max = 0, end = 0;\n        String maxLine = \"\";\n        for (String line : LOG.strip().split(\"\\n\")) {\n            Matcher m = P.matcher(line);\n            if (!m.find()) continue;\n            String type = m.group(2);                                   // Young / Remark / Cleanup / Full\n            double ms = Double.parseDouble(m.group(6));\n            int before = Integer.parseInt(m.group(3)), after = Integer.parseInt(m.group(4)), heap = Integer.parseInt(m.group(5));\n            byType.computeIfAbsent(type, k -> new ArrayList<>()).add(ms);\n            totalPause += ms;\n            end = Double.parseDouble(m.group(1));\n            if (ms > max) { max = ms; maxLine = type + \" \" + before + \"M->\" + after + \"M\"; }\n            if (type.equals(\"Full\")) {\n                int pct = after * 100 / heap;                           // Full GC 后还剩多少：高说明活对象多（泄漏或堆太小）\n                System.out.println(\"Full GC 后堆占用 \" + pct + \"%\" + (pct >= 70 ? \" → 回收不掉，怀疑内存泄漏或堆太小，去 dump\" : \"\"));\n            }\n        }\n        byType.forEach((t, list) -> System.out.printf(Locale.ROOT, \"%-8s 次数=%d 平均=%.1fms%n\", t, list.size(),\n                list.stream().mapToDouble(Double::doubleValue).average().orElse(0)));\n        System.out.printf(Locale.ROOT, \"最长停顿 %.1fms（%s）%n\", max, maxLine);\n        System.out.printf(Locale.ROOT, \"总停顿 %.1fms / 运行 %.1fs，吞吐量 %.2f%%%n\", totalPause, end, (1 - totalPause / 1000 / end) * 100);\n    }\n}", run: "java GcLogStats.java", output: "Full GC 后堆占用 74% → 回收不掉，怀疑内存泄漏或堆太小，去 dump\nCleanup  次数=1 平均=0.4ms\nFull     次数=1 平均=420.0ms\nRemark   次数=1 平均=3.2ms\nYoung    次数=5 平均=14.1ms\n最长停顿 420.0ms（Full 250M->190M）\n总停顿 494.0ms / 运行 15.0s，吞吐量 96.71%" },
    quiz: [
      { code: "日志 [9.640s] GC(3) Pause Young (Mixed) ... 150M->70M(256M) 18.600ms 里，(Mixed) 表示什么？", opts: ["这次是 Full GC","CMS 和 G1 混用","Mixed GC：回收全部年轻代加一部分老年代 Region","新生代和元空间一起回收"], ans: 2, explain: "Mixed GC 发生在并发标记周期之后。" },
      { code: "运行 15 秒，GC 总停顿 494ms，吞吐量约是？", opts: ["96.7%","3.3%","49.4%","99.9%"], ans: 0, explain: "1 - 0.494 / 15 ≈ 96.7%，和示例输出一致。" },
      { code: "使用 G1 时，下面哪个做法不推荐？", opts: ["-Xms 和 -Xmx 设成一样","开启 HeapDumpOnOutOfMemoryError","设置 MaxMetaspaceSize","用 -Xmn 固定新生代大小"], ans: 3, explain: "G1 靠动态调整新生代大小来满足停顿目标，固定后停顿目标基本失效。" },
      { code: "把 -XX:MaxGCPauseMillis 设成 5，最可能的结果是？", opts: ["所有停顿都小于 5ms","每次回收的 Region 很少，GC 变得更频繁，吞吐下降，严重时回收跟不上而 Full GC","没有任何影响","JVM 启动失败"], ans: 1, explain: "停顿目标只是\"尽量\"，设太小反而更差。" },
    ],
    recall: [
      ["看 GC 日志主要看哪几个指标？","停顿最大值和 P99、GC 频率、吞吐量（1 - 总停顿 / 运行时间）、Full GC 后堆占用比例。"],
      ["G1 下最常设的几个参数？","-Xms = -Xmx、MaxGCPauseMillis（默认 200）、MaxMetaspaceSize、HeapDumpOnOutOfMemoryError + HeapDumpPath；容器里用 MaxRAMPercentage；不设 -Xmn。"],
    ],
    task: "① 运行 <code>GcLogStats.java</code>，给它加一个功能：算出 Young GC 停顿的 P90（排序后取第 ceil(0.9×n) 个）② 在知识库项目的启动脚本加上 <code>-Xlog:gc*</code> 和 OOM dump 参数，本地跑 5 分钟，用 <code>jstat -gcutil &lt;pid&gt; 1000</code> 观察 10 秒，截图保存 ③ 写 3 句话：你的项目现在的 GC 频率和最长停顿是多少。",
    ai: "我今天学了 GC 日志和调优参数。下面是我项目的一段 GC 日志和启动参数（粘贴）。请你像资深 SRE 一样带我分析：先问我这次分析的目标是什么，然后一步步提示我该看哪几行、算哪个指标，让我自己得出结论；我说完你再点评是否准确、遗漏了什么，不要直接告诉我结论。",
  },
  192: {
    goal: "能根据 OOM 的报错信息判断是哪块内存出问题，并用 heap dump + MAT 的支配树和引用链定位到泄漏的代码",
    why: "\"线上 OOM 了你怎么排查\"几乎每场 Java 面试都会问，答得出完整流程和一个真实案例，比背十个参数更有说服力",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>K8s / Pod</td><td>K8s 是容器编排平台；Pod 是它调度的最小单位，通常一个应用容器</td></tr><tr><td>kubectl</td><td>操作 K8s 集群的命令行工具</td></tr><tr><td>dmesg</td><td>查看 Linux 内核日志，进程被 OOM Killer 杀掉会记录在这里</td></tr><tr><td>摘流量</td><td>先把这台机器从负载均衡里移除，不再接新请求，再做 dump 等重操作</td></tr><tr><td>Caffeine</td><td>Java 高性能本地缓存库，支持容量上限和过期，类似 lru-cache</td></tr><tr><td>Groovy</td><td>JVM 上的脚本语言，动态执行脚本会不断生成新类，撑满元空间</td></tr></table>
<p><b>结论</b>：OOM 排查四步：<b>看报错类型 → 保留现场（dump）→ MAT 找最大的对象和它的 GC Roots 引用链 → 回到代码修复并验证</b>。关键是区分"果"和"因"：byte[]、String 占最多只是结果，要顺着引用链找到持有它们的业务对象。</p>
<p><b>第 1 步：看报错信息是哪一种</b></p>
<table>
<tr><th>报错</th><th>哪块满了</th><th>常见原因</th></tr>
<tr><td>Java heap space</td><td>堆</td><td>无界缓存、一次查全表、大文件读进内存、堆太小</td></tr>
<tr><td>GC overhead limit exceeded</td><td>堆</td><td>98% 时间在 GC 却回收不到 2%，本质是堆快满了</td></tr>
<tr><td>Metaspace</td><td>元空间</td><td>动态代理、Groovy 脚本、反复创建 ClassLoader</td></tr>
<tr><td>Direct buffer memory</td><td>堆外</td><td>NIO / Netty 的 DirectByteBuffer 没释放</td></tr>
<tr><td>unable to create native thread</td><td>系统线程数</td><td>线程池无上限、每个请求 new Thread</td></tr>
<tr><td>Requested array size exceeds VM limit</td><td>单个数组</td><td>一次申请接近 Integer.MAX_VALUE 的数组</td></tr>
</table>
<p>另一种情况要区分：容器里进程直接消失、日志里没有 OutOfMemoryError，<code>dmesg</code> 或 <code>kubectl describe pod</code> 显示 OOMKilled，是<b>整个进程</b>超过了容器内存限制（堆 + 元空间 + 线程栈 + 堆外），是操作系统杀的，heap dump 帮不上忙，要回去算内存账（第 181 天）。</p>
<p><b>第 2 步：保留现场</b></p>
<pre># 启动参数里提前加好（生产必开）
-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/var/log/kb/
# 还没 OOM 但内存一直涨，手动 dump（会 STW，先把这台机器从负载均衡摘掉）
jcmd &lt;pid&gt; GC.heap_dump /tmp/heap.hprof
jmap -dump:live,format=b,file=/tmp/heap.hprof &lt;pid&gt;   # live 会先触发一次 Full GC
jmap -histo:live &lt;pid&gt; | head -20                       # 只看各类实例数和字节数，快</pre>
<p><b>jcmd 和 jmap 选哪个</b>：都能 dump。优先用 <code>jcmd</code>，它是官方推荐的统一诊断工具；<code>jmap -dump:live</code> 会先触发一次 Full GC，停顿更长，一定要先摘流量再做。</p>
<p><b>第 3 步：用 MAT（Eclipse Memory Analyzer）分析</b></p>
<ul>
<li><b>Leak Suspects</b>：自动报告，先看它指出的大对象。</li>
<li><b>Histogram</b>：按类统计实例数和大小，和 <code>jmap -histo</code> 一样。<b>Shallow Heap</b> 是对象自己的大小，<b>Retained Heap</b> 是"它被回收后能一起释放多少"，找泄漏看 Retained。</li>
<li><b>Dominator Tree（支配树）</b>：按 Retained Heap 排序，最上面通常就是那个巨大的 Map 或 List。</li>
<li><b>Path to GC Roots</b>（排除弱引用 / 软引用）：看是谁一直拉着它，通常会走到某个 static 字段或线程的 ThreadLocalMap。</li>
</ul>
<p><b>第 4 步：常见泄漏点和修法</b></p>
<table>
<tr><th>泄漏点</th><th>修法</th></tr>
<tr><td>static HashMap 当缓存，只放不删</td><td>换成有上限 + 过期的缓存（Caffeine），示例里 LRU 只保留 1000 条</td></tr>
<tr><td>ThreadLocal 用完不 remove</td><td>finally 里 remove（第 186 天）</td></tr>
<tr><td>一次查出几十万行</td><td>分页 / 流式读取，接口加上限</td></tr>
<tr><td>监听器、回调注册了不注销</td><td>成对注册注销，或用弱引用</td></tr>
<tr><td>流、连接没关闭</td><td>try-with-resources</td></tr>
</table>
<p><b>和前端对比</b>：和 Chrome DevTools 的 Memory 面板一模一样：拍 Heap Snapshot、按 Retained Size 排序、看 Retainers 链找到是哪个全局变量或没解绑的事件监听拉着 Detached DOM。你已经有这套思路了，只是工具换成 MAT。</p>
<p><b>面试这样答：</b>"先看 OOM 的类型：heap space 是堆，Metaspace 是类太多，Direct buffer memory 是堆外，unable to create native thread 是线程太多；如果是容器 OOMKilled 没有 Java 报错，就是整个进程超限。堆溢出的话，生产都开了 HeapDumpOnOutOfMemoryError，拿到 hprof 用 MAT 打开，看支配树里 Retained Heap 最大的对象，再看它到 GC Roots 的引用链。我遇到过一次：byte[] 和 String 占了一大半，但实例数和一个会话缓存的 Entry 一样多，引用链指向一个 static 的 ConcurrentHashMap，只放不删。改成 Caffeine 加 maximumSize 和过期时间，压测后 Full GC 后的老年代占用稳定了。"</p>`,
    code: { file: "OomTriage.java", verified: true, src: "import java.util.*;\n\n// OOM 排查三步的模拟：① 看报错信息判断是哪块内存 ② 读 jmap -histo 找最大的对象 ③ 无界缓存 vs 有界 LRU\npublic class OomTriage {\n    // 报错信息 → 哪块内存满了 → 第一步该做什么\n    static final Map<String, String> CAUSE = new LinkedHashMap<>();\n    static {\n        CAUSE.put(\"Java heap space\", \"堆满了：泄漏或堆太小 → 看 heap dump 的大对象和引用链\");\n        CAUSE.put(\"GC overhead limit exceeded\", \"98% 时间在 GC 却只回收不到 2% → 本质也是堆快满，同上\");\n        CAUSE.put(\"Metaspace\", \"类太多：动态代理 / Groovy 脚本反复生成类 → 看类加载数量\");\n        CAUSE.put(\"Direct buffer memory\", \"堆外内存：Netty / NIO 的 ByteBuffer 没释放 → 查 MaxDirectMemorySize 和释放逻辑\");\n        CAUSE.put(\"unable to create native thread\", \"线程太多：线程池无上限或每请求 new Thread → jstack 数线程\");\n        CAUSE.put(\"Requested array size exceeds VM limit\", \"一次申请超大数组 → 查是谁一次性读了整个大文件或大结果集\");\n    }\n\n    static String triage(String error) {\n        for (var e : CAUSE.entrySet()) if (error.contains(e.getKey())) return e.getKey() + \" → \" + e.getValue();\n        return \"未知类型，先看完整堆栈\";\n    }\n\n    public static void main(String[] args) {\n        for (String err : List.of(\"java.lang.OutOfMemoryError: Java heap space\",\n                \"java.lang.OutOfMemoryError: Metaspace\",\n                \"java.lang.OutOfMemoryError: unable to create native thread: possibly out of memory or process/resource limits reached\"))\n            System.out.println(triage(err));\n\n        // jmap -histo:live <pid> 的前几行（固定样本）：序号、实例数、字节数、类名\n        String histo = \"\"\"\n                 1:   1000000   96000000  [B\n                 2:   1000000   32000000  java.util.HashMap$Node\n                 3:   1000000   24000000  java.lang.String\n                 4:   1000000   24000000  com.demo.SessionCache$Entry\n                \"\"\";\n        long total = 0;\n        List<String[]> rows = new ArrayList<>();\n        for (String line : histo.strip().split(\"\\n\")) { String[] f = line.trim().split(\"\\\\s+\"); rows.add(f); total += Long.parseLong(f[2]); }\n        for (String[] f : rows)\n            System.out.printf(\"%-28s %4d MB  %2d%%%n\", f[3], Long.parseLong(f[2]) / 1_000_000, Long.parseLong(f[2]) * 100 / total);\n        System.out.println(\"四个类都是 100 万个实例：byte[]、String 是\\\"果\\\"，业务类 SessionCache$Entry 才是\\\"因\\\"\");\n\n        // 修复前：静态 HashMap 当缓存，只放不删；修复后：LinkedHashMap 访问顺序 + 超过上限淘汰最久没用的\n        Map<Integer, String> leak = new HashMap<>();\n        Map<Integer, String> lru = new LinkedHashMap<>(16, 0.75f, true) {\n            protected boolean removeEldestEntry(Map.Entry<Integer, String> e) { return size() > 1000; }\n        };\n        for (int i = 0; i < 100_000; i++) { leak.put(i, \"session-\" + i); lru.put(i, \"session-\" + i); }\n        System.out.println(\"10 万次请求后：无界缓存 \" + leak.size() + \" 条，LRU 缓存 \" + lru.size() + \" 条\");\n        System.out.println(\"LRU 里最老的 key = \" + lru.keySet().iterator().next() + \"（更早的已被淘汰）\");\n    }\n}", run: "java OomTriage.java", output: "Java heap space → 堆满了：泄漏或堆太小 → 看 heap dump 的大对象和引用链\nMetaspace → 类太多：动态代理 / Groovy 脚本反复生成类 → 看类加载数量\nunable to create native thread → 线程太多：线程池无上限或每请求 new Thread → jstack 数线程\n[B                             96 MB  54%\njava.util.HashMap$Node         32 MB  18%\njava.lang.String               24 MB  13%\ncom.demo.SessionCache$Entry    24 MB  13%\n四个类都是 100 万个实例：byte[]、String 是\"果\"，业务类 SessionCache$Entry 才是\"因\"\n10 万次请求后：无界缓存 100000 条，LRU 缓存 1000 条\nLRU 里最老的 key = 99000（更早的已被淘汰）" },
    quiz: [
      { code: "MAT 里找内存泄漏，应该按哪个指标排序？", opts: ["Retained Heap：这个对象被回收后能一起释放的内存","Shallow Heap","对象创建时间","类名字母顺序"], ans: 0, explain: "一个 HashMap 的 Shallow Heap 只有几十字节，但 Retained Heap 可能有几个 GB。" },
      { code: "K8s 里 Java 服务被重启，日志里没有任何 OutOfMemoryError，Pod 状态是 OOMKilled。最可能的原因是？", opts: ["堆溢出","CPU 太高","整个进程（堆 + 非堆 + 线程栈 + 堆外）超过容器内存限制，被操作系统杀掉","磁盘满了"], ans: 2, explain: "这种情况 heap dump 不会生成，要检查 -Xmx 是否留够了非堆内存。" },
      { code: "jmap -histo 显示 byte[] 占了 60%，下一步应该？", opts: ["直接加大堆","找出谁持有这些 byte[]：看实例数相近的业务类，或在 MAT 里看引用链","把 byte[] 改成 String","重启服务"], ans: 1, explain: "byte[] 是\"果\"，要找到持有它的业务对象这个\"因\"。" },
      { code: "报错 java.lang.OutOfMemoryError: Metaspace，最该怀疑？", opts: ["缓存太大","线程太多","大数组","动态生成的类太多，比如每次请求都创建新的代理类或脚本类"], ans: 3, explain: "元空间存类的元数据，和对象数量无关。" },
    ],
    recall: [
      ["线上 OOM 的排查步骤？","看报错类型判断是哪块内存；用自动 dump 或 jcmd GC.heap_dump 保留现场；MAT 看支配树和 Retained Heap，再看到 GC Roots 的引用链；回到代码修复，压测验证。"],
      ["Shallow Heap 和 Retained Heap 的区别？","Shallow 是对象自己的大小；Retained 是这个对象被回收后能一起释放的总大小，找泄漏看 Retained。"],
      ["最常见的内存泄漏有哪些？","static 集合当无界缓存、ThreadLocal 不 remove、一次查全表、监听器不注销、流和连接不关。"],
    ],
    task: "① 运行 <code>OomTriage.java</code>，给 <code>CAUSE</code> 再加一条你能想到的 OOM 场景 ② 本地写一个 20 行的 <code>LeakDemo.java</code>：static List 里不停加 1MB 的 byte[]，用 <code>java -Xmx32m -XX:+HeapDumpOnOutOfMemoryError LeakDemo.java</code> 跑出 OOM，确认当前目录生成了 .hprof 文件 ③ 用 MAT 打开它，截一张支配树的图。（MAT 第一次打开可能要配置内存，遇到问题记下来，明天和项目日一起解决。）",
    ai: "我今天学了 OOM 排查。请你扮演线上告警：每次给我一个现象（报错信息、监控曲线、jmap -histo 片段），让我说出下一步执行什么命令、想看到什么。我回答后你再给出\"执行结果\"，一步步引导我定位到根因。至少 3 个不同类型的案例，不要提前告诉我答案。",
  },
  193: {
    goal: "能用 top -H → 线程号转十六进制 → jstack 的步骤，或用 Arthas 的 thread -n 命令，定位到吃满 CPU 的那一行代码",
    why: "\"CPU 100% 怎么排查\"是和 OOM 并列的两大线上排查题，面试官要听到具体命令和步骤，而不是\"看看监控\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>park</td><td>线程挂起等待（LockSupport.park），线程池空闲线程就停在这里</td></tr><tr><td>attach</td><td>诊断工具连接到正在运行的 JVM 进程，Arthas、jstack 都靠它</td></tr><tr><td>Unsafe</td><td>JDK 内部的底层操作类，park 和 CAS 最终都调它</td></tr><tr><td>http-nio-8080-exec-*</td><td>Tomcat 处理 HTTP 请求的工作线程名，8080 是端口</td></tr><tr><td>正则回溯</td><td>正则匹配失败时退回去换一种拆法重试，写法不当时尝试次数指数级增长</td></tr></table>
<p><b>结论</b>：CPU 高的排查就是<b>从进程找到线程，从线程找到代码</b>：<code>top</code> 找进程 → <code>top -H</code> 找线程 → 线程号转十六进制 → 在 <code>jstack</code> 输出里按 <code>nid</code> 找到堆栈，栈顶就是正在执行的代码。Arthas 能把这几步合成一条命令。</p>
<p><b>五步命令</b></p>
<pre>top                                   # 1. 找到 CPU 最高的 Java 进程，比如 PID 12300
top -H -p 12300                       # 2. 看这个进程里哪个线程最忙，比如线程号 12351
printf "%x\\n" 12351                   # 3. 转十六进制 → 303f
jstack 12300 | grep -A 20 "nid=0x303f" # 4. 找到这个线程的堆栈
# 5. 间隔 5 秒连续 jstack 3 次：每次栈顶都在同一个方法 = 热点；每次都不同 = 只是正好在算</pre>
<p><b>先看是谁在忙</b>：如果最忙的是 <code>GC Thread</code> 或 <code>G1 Conc</code> 这类线程，CPU 高的根源是频繁 GC，转去看 GC 日志和内存（前两天的内容）；如果是 <code>http-nio-8080-exec-*</code> 这类业务线程，才去看代码。</p>
<p><b>常见原因</b></p>
<table>
<tr><th>原因</th><th>jstack 里的样子</th></tr>
<tr><td>死循环（循环条件写错、重试没有上限）</td><td>同一线程 RUNNABLE，栈顶多次都在同一行</td></tr>
<tr><td>正则回溯爆炸（如 <code>(a+)+b</code> 遇到长字符串）</td><td>栈顶在 java.util.regex.Pattern 的内部类里</td></tr>
<tr><td>频繁 GC</td><td>GC 线程 CPU 高，GC 日志里 GC 很密</td></tr>
<tr><td>大 JSON 序列化、大量日志拼接</td><td>栈顶在 Jackson、Logback 里</td></tr>
<tr><td>CAS 自旋竞争激烈</td><td>大量线程在 Atomic / Unsafe 的方法里</td></tr>
</table>
<p><b>线程状态怎么读</b>：<b>RUNNABLE</b> 正在跑（或在等 IO，也显示 RUNNABLE）；<b>BLOCKED</b> 在等 synchronized 锁，堆栈里有 <code>waiting to lock &lt;0x...&gt;</code>，大量 BLOCKED 说明锁竞争；<b>WAITING / TIMED_WAITING</b> 在 park、sleep、wait，线程池空闲时就是这个状态，不耗 CPU。发生死锁时，jstack 末尾会直接打印 <code>Found one Java-level deadlock</code> 和两个线程各自持有、等待的锁。</p>
<p><b>Arthas（阿里开源的诊断工具）</b>：不用重启、不用改代码，attach 到进程上：</p>
<pre>java -jar arthas-boot.jar             # 选择要 attach 的进程
dashboard                             # 总览：线程 CPU、内存、GC
thread -n 3                           # 最忙的 3 个线程和堆栈，一步完成上面 1～4 步
thread -b                             # 找出持有锁、阻塞了其他线程的那个线程
trace com.kb.rag.IngestService ingest '#cost > 200'   # 方法内部每一步耗时，只看超过 200ms 的
watch com.kb.rag.TextSplitter split '{params, returnObj}' -x 2   # 看入参和返回值
profiler start / profiler stop        # 采样生成 CPU 火焰图
jad com.kb.rag.TextSplitter           # 反编译线上的类，确认跑的是不是你以为的版本</pre>
<p>注意：<code>trace</code>、<code>watch</code> 会给方法加增强代码，排查完执行 <code>stop</code> 或 <code>reset</code> 还原。</p>
<p><b>和前端对比</b>：jstack 像 Chrome Performance 面板里某一刻的调用栈快照；连续 jstack 3 次像手动采样；Arthas 的 profiler 火焰图就是 Performance 面板里的 Flame Chart，越宽的方法越耗时。</p>
<p><b>面试这样答：</b>"先用 top 找到 CPU 高的 Java 进程，再用 top -H -p 找到最忙的线程，把线程号用 printf 转成十六进制，在 jstack 输出里搜 nid 找到它的堆栈，栈顶就是正在执行的代码。会间隔几秒 jstack 几次，确认每次都停在同一处。如果最忙的是 GC 线程，就转去分析 GC 和内存。线上我更常用 Arthas：thread -n 3 直接列出最忙的线程和堆栈，thread -b 找死锁，trace 看方法内部哪一步慢，profiler 生成火焰图。比如我们文档切片接口有个正则在超长文本上回溯，就是这样定位到的。"</p>`,
    code: { file: "CpuHotThread.java", verified: true, src: "import java.util.*;\n\n// CPU 飙高排查的模拟：top -H 找最忙的线程 → 线程号转十六进制 → 在 jstack 里按 nid 找到它的堆栈\npublic class CpuHotThread {\n    // 第 1 步：top -H -p <pid> 的输出（固定样本）：线程号 PID、CPU%、线程名\n    static final String TOP = \"\"\"\n            12351  98.7  http-nio-8080-e\n            12360  12.0  GC Thread#0\n            12352   0.3  http-nio-8080-e\n            12302   0.0  main\n            \"\"\";\n    // 第 2 步：jstack <pid> 的输出（固定样本，节选），nid 是十六进制的操作系统线程号\n    static final String JSTACK = \"\"\"\n            \"http-nio-8080-exec-1\" #31 daemon prio=5 tid=0x00007f8a1c0d2000 nid=0x303f runnable\n               java.lang.Thread.State: RUNNABLE\n                    at com.demo.rag.TextSplitter.split(TextSplitter.java:42)\n                    at com.demo.rag.IngestService.ingest(IngestService.java:77)\n                    at com.demo.rag.IngestController.upload(IngestController.java:30)\n\n            \"http-nio-8080-exec-2\" #32 daemon prio=5 tid=0x00007f8a1c0d3000 nid=0x3040 waiting on condition\n               java.lang.Thread.State: WAITING (parking)\n                    at jdk.internal.misc.Unsafe.park(Native Method)\n                    at java.util.concurrent.locks.LockSupport.park(LockSupport.java:371)\n\n            \"GC Thread#0\" os_prio=0 tid=0x00007f8a1c02a000 nid=0x3048 runnable\n            \"\"\";\n\n    public static void main(String[] args) {\n        String[] hot = null;\n        for (String line : TOP.strip().split(\"\\n\")) {\n            String[] f = line.trim().split(\"\\\\s+\", 3);\n            if (hot == null || Double.parseDouble(f[1]) > Double.parseDouble(hot[1])) hot = f;\n        }\n        String nid = \"0x\" + Integer.toHexString(Integer.parseInt(hot[0]));   // 等价于 printf \"%x\" 12351\n        System.out.println(\"最忙的线程：PID=\" + hot[0] + \" CPU=\" + hot[1] + \"% → nid=\" + nid);\n\n        for (String block : JSTACK.strip().split(\"\\n\\\\s*\\n\")) {             // 每个线程一段，空行分隔\n            if (!block.contains(\"nid=\" + nid + \" \")) continue;\n            String[] lines = block.split(\"\\n\");\n            System.out.println(\"线程名：\" + lines[0].substring(1, lines[0].indexOf('\"', 1)));\n            System.out.println(\"状态：\" + lines[1].trim().replace(\"java.lang.Thread.State: \", \"\"));\n            System.out.println(\"热点代码（栈顶 = 正在执行的方法）：\" + lines[2].trim().substring(3));\n        }\n\n        // 统计每种状态的线程数：大量 BLOCKED 说明锁竞争，大量 RUNNABLE 且 CPU 高说明在算或死循环\n        Map<String, Integer> states = new TreeMap<>();\n        for (String line : JSTACK.split(\"\\n\"))\n            if (line.contains(\"Thread.State:\")) states.merge(line.trim().split(\"\\\\s+\")[1], 1, Integer::sum);\n        System.out.println(\"业务线程状态统计：\" + states);\n\n        // GC 线程也在榜上：如果 GC Thread 的 CPU 也很高，要同时看 GC 日志，可能是频繁 GC 导致 CPU 高\n        System.out.println(\"Arthas 一步到位：thread -n 3（最忙的 3 个线程及堆栈）\");\n    }\n}", run: "java CpuHotThread.java", output: "最忙的线程：PID=12351 CPU=98.7% → nid=0x303f\n线程名：http-nio-8080-exec-1\n状态：RUNNABLE\n热点代码（栈顶 = 正在执行的方法）：com.demo.rag.TextSplitter.split(TextSplitter.java:42)\n业务线程状态统计：{RUNNABLE=1, WAITING=1}\nArthas 一步到位：thread -n 3（最忙的 3 个线程及堆栈）" },
    quiz: [
      { code: "top -H 看到最忙的线程号是 12351，在 jstack 里应该搜什么？", opts: ["tid=12351","#12351","nid=0x303f","prio=12351"], ans: 2, explain: "nid 是十六进制的操作系统线程号，printf \"%x\" 12351 得到 303f。" },
      { code: "top -H 显示最忙的几个线程都叫 \"GC Thread#N\"，应该先做什么？", opts: ["去看 GC 日志和内存情况：可能是频繁 GC 或内存快满导致","用 Arthas trace 业务方法","重启服务","把线程数调小"], ans: 0, explain: "GC 线程忙，问题在内存，不在业务代码。" },
      { code: "jstack 里大量线程是 BLOCKED (on object monitor)，说明什么？", opts: ["CPU 计算太多","线程池是空闲的","网络 IO 慢","这些线程在等同一把 synchronized 锁，存在锁竞争；是不是死锁要看有没有 Found one Java-level deadlock"], ans: 3, explain: "BLOCKED 本身只说明在等锁，不等于死锁；死锁时 jstack 会单独打印 Found one Java-level deadlock。可以用 Arthas thread -b 找出持有锁的那个线程。" },
      { code: "Arthas 的哪个命令能一步列出最忙的 3 个线程及其堆栈？", opts: ["dashboard","thread -n 3","jad","watch"], ans: 1, explain: "thread -b 找阻塞源，trace 看方法耗时，profiler 出火焰图。" },
    ],
    recall: [
      ["CPU 100% 的排查步骤？","top 找进程 → top -H -p 找线程 → printf %x 转十六进制 → jstack 按 nid 找堆栈 → 间隔几秒多 dump 几次确认热点；或 Arthas thread -n 3。"],
      ["jstack 里的线程状态怎么判断问题？","RUNNABLE 且多次栈顶相同 = 热点或死循环；大量 BLOCKED = 锁竞争；WAITING 多半是空闲线程；末尾 Found one Java-level deadlock = 死锁。"],
    ],
    task: "① 运行 <code>CpuHotThread.java</code>，把 TOP 里第一行的线程号改成 12352，再运行，确认它找到的是 WAITING 的线程 ② 写一个 10 行的 <code>Spin.java</code>：起一个线程跑 <code>while (true) { n++; }</code>，运行起来后用 <code>jps</code>、<code>top -H -p</code>（macOS 用 <code>ps -M &lt;pid&gt;</code>）、<code>jstack</code> 找到它，记下命令和截图 ③ 有余力的话下载 Arthas，对同一个进程执行 <code>thread -n 3</code>。",
    ai: "我今天学了 CPU 飙高排查。请扮演运维告警系统，给我一个\"知识库服务 CPU 持续 100%\"的场景，每次只给一条信息（top 输出、top -H 输出、jstack 片段、Arthas 输出），让我说下一步执行什么命令、我期望看到什么。我说完你再给下一条信息。最后让我总结根因和修复方案，并点评我的排查顺序，不要提前给答案。",
  },
  194: {
    goal: "能用\"现象 → 指标 → 工具 → 根因 → 修复\"的结构，回答 JVM 的 10 道高频题和 5 类线上场景题",
    why: "面试时 JVM 题常常是从一道基础题追问到线上场景；把两周的内容按面试的顺序串一遍，答题才不会东一句西一句",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>NMT</td><td>Native Memory Tracking，统计 JVM 堆外各部分用了多少内存</td></tr><tr><td>Prometheus</td><td>拉取并存储监控指标的系统，见第 172 天</td></tr><tr><td>jvm_gc_pause</td><td>Spring Boot Actuator 暴露的 GC 停顿耗时指标名</td></tr><tr><td>socketRead</td><td>线程正阻塞在读网络响应上，等下游返回数据</td></tr><tr><td>连接 / 读超时</td><td>建连和等响应的最长时间；不设就可能一直等，线程永远不释放</td></tr><tr><td>M28</td><td>第 28 周项目里程碑"JVM 实战"，见"项目"页</td></tr></table>
<p><b>结论</b>：JVM 面试分两类。<b>概念题</b>按"是什么 → 为什么 → 有什么问题"三句话答；<b>场景题</b>按"现象 → 看哪个指标 → 用什么工具 → 根因 → 怎么修 → 怎么防"答。示例代码把场景题写成了一棵决策树。</p>
<p><b>高频概念题（每题 30 秒）</b></p>
<table>
<tr><th>题目</th><th>答题要点</th></tr>
<tr><td>JVM 内存分哪几块</td><td>私有：程序计数器、虚拟机栈、本地方法栈；共享：堆、方法区（元空间）。只有程序计数器不会 OOM</td></tr>
<tr><td>new 一个对象发生了什么</td><td>类加载检查 → 分配内存（指针碰撞 / 空闲列表、TLAB）→ 清零 → 设置对象头 → 执行构造方法</td></tr>
<tr><td>双亲委派是什么、为什么</td><td>先交给父加载器，父加载不了才自己加载；防止核心类被替换、避免重复加载；Tomcat、SPI 会打破</td></tr>
<tr><td>怎么判断对象可回收</td><td>可达性分析，从 GC Roots（栈里的局部变量、静态变量、锁对象等）出发找不到的就是垃圾</td></tr>
<tr><td>强软弱虚</td><td>强引用不回收；软引用内存不足才回收；弱引用下次 GC 就回收；虚引用只用来收回收通知</td></tr>
<tr><td>GC 算法和分代</td><td>清除有碎片、复制浪费空间、整理要移动；新生代复制，老年代清除或整理</td></tr>
<tr><td>对象什么时候进老年代</td><td>年龄到 15、动态年龄判定、大对象、Survivor 放不下</td></tr>
<tr><td>CMS 和 G1 的区别</td><td>CMS 只管老年代、标记-清除有碎片、已删除；G1 Region 化、整体复制无碎片、停顿可预测</td></tr>
<tr><td>三色标记漏标</td><td>黑引用白 + 灰到白的引用全断；CMS 增量更新，G1 SATB</td></tr>
<tr><td>为什么用元空间取代永久代</td><td>永久代大小难定、容易 OOM；元空间用本地内存，按需增长</td></tr>
</table>
<p><b>场景题模板</b></p>
<table>
<tr><th>现象</th><th>先看</th><th>工具</th><th>常见根因</th></tr>
<tr><td>接口偶发卡几秒</td><td>GC 日志里有没有长停顿 / Full GC</td><td>GC 日志、jstat</td><td>Full GC、老年代快满</td></tr>
<tr><td>Young GC 太频繁</td><td>分配速率、Eden 大小</td><td>GC 日志、jstat</td><td>临时对象太多。先改代码；G1 调 MaxGCPauseMillis 让它自己扩新生代，不手动固定；Parallel / CMS 才直接加大 -Xmn</td></tr>
<tr><td>内存只涨不跌，最后 OOM</td><td>Full GC 后老年代占用的趋势</td><td>jmap -histo、heap dump、MAT</td><td>无界缓存、ThreadLocal</td></tr>
<tr><td>CPU 100%</td><td>是 GC 线程还是业务线程</td><td>top -H、jstack、Arthas</td><td>死循环、正则回溯、频繁 GC</td></tr>
<tr><td>请求堆积、超时</td><td>线程状态分布</td><td>jstack、Arthas thread -b</td><td>锁竞争、死锁；下游慢又没设连接 / 读超时，线程全卡在 socketRead 上，把线程池占满</td></tr>
<tr><td>容器被 OOMKilled</td><td>堆 + 非堆是否超过 limit</td><td>NMT（-XX:NativeMemoryTracking）</td><td>-Xmx 设得太接近容器内存</td></tr>
</table>
<p><b>面试官最爱的追问</b>：① "你真的调过吗？调之前和之后的数据是多少？"所以 M28 一定要留下前后对比的 GC 日志 ② "为什么不直接加内存？"答：加内存只是推迟，泄漏会继续涨；而且堆越大，一次 Full GC 越久 ③ "怎么防止再次发生？"答：GC 和堆内存的监控告警（Prometheus + Grafana 看 jvm_gc_pause、老年代使用率）、OOM 自动 dump、缓存一律设上限、代码评审检查 static 集合。</p>
<p><b>和前端对比</b>：像前端性能题"页面卡顿怎么排查"：先分清是网络、渲染还是 JS 长任务，再用对应工具。答题结构一样，换了一套工具。</p>
<p><b>面试这样答：</b>（以"线上服务越来越慢，偶尔超时"为例）"我先看监控确认现象，再看 GC 日志：如果 Full GC 越来越频繁，而且每次 Full GC 后老年代占用都比上次高，基本就是内存泄漏。我会把一台机器摘流量，用 jcmd 做 heap dump，MAT 里看支配树找到 Retained Heap 最大的对象，再看引用链。之前定位到的是一个 static Map 做的会话缓存没有上限，改成 Caffeine 加容量上限和过期时间，压测对比 Full GC 后的占用稳定在 30% 左右。最后加了老年代使用率的告警，生产开启 OOM 自动 dump。"</p>`,
    code: { file: "JvmDiagnose.java", verified: true, src: "import java.util.*;\n\n// JVM 面试场景题的\"决策树\"：给一组监控指标，按排查顺序推出最可能的原因和下一步动作\npublic class JvmDiagnose {\n    // 监控指标：CPU%、每分钟 Young GC 次数、每小时 Full GC 次数、Full GC 后老年代占用%、元空间占用%、线程数\n    record Metrics(String scene, int cpu, int youngPerMin, int fullPerHour, int oldAfterFull, int metaspace, int threads) {}\n\n    static List<String> diagnose(Metrics m) {\n        List<String> r = new ArrayList<>();\n        if (m.fullPerHour() >= 6 && m.oldAfterFull() >= 70)\n            r.add(\"Full GC 频繁且回收后老年代仍 ≥70% → 内存泄漏或堆太小：jmap dump + MAT 看支配树\");\n        else if (m.fullPerHour() >= 6)\n            r.add(\"Full GC 频繁但每次都能回收很多 → 对象晋升过快或大对象：看 Young GC 后 Survivor 是否放不下、是否有 System.gc()\");\n        if (m.metaspace() >= 90) r.add(\"元空间快满 → 动态生成的类太多：看 CGLIB 代理、脚本引擎，限制 MaxMetaspaceSize 并排查\");\n        if (m.youngPerMin() >= 60) r.add(\"Young GC 每秒一次以上 → Eden 太小或分配速率太高：先减少临时对象；G1 调 MaxGCPauseMillis 让它自己扩新生代，Parallel / CMS 才直接加大 -Xmn\");\n        if (m.threads() >= 2000) r.add(\"线程数过多 → 线程池无上限或线程泄漏：jstack 按线程名分组统计\");\n        if (m.cpu() >= 90 && r.isEmpty()) r.add(\"CPU 高但 GC 正常 → 业务线程在死循环或密集计算：top -H + jstack / Arthas thread -n 3\");\n        if (r.isEmpty()) r.add(\"指标正常 → 不要为了调优而调优\");\n        return r;\n    }\n\n    public static void main(String[] args) {\n        List<Metrics> cases = List.of(\n                new Metrics(\"接口偶发超时 3 秒\", 60, 10, 12, 85, 40, 300),\n                new Metrics(\"每晚报表任务时卡顿\", 70, 20, 8, 30, 40, 300),\n                new Metrics(\"发布后 CPU 100%\", 100, 5, 0, 20, 40, 300),\n                new Metrics(\"运行几天后越来越慢\", 50, 80, 0, 0, 95, 2500),\n                new Metrics(\"一切平稳\", 30, 6, 0, 25, 50, 200));\n        for (Metrics m : cases) {\n            System.out.println(\"【\" + m.scene() + \"】\");\n            diagnose(m).forEach(s -> System.out.println(\"  - \" + s));\n        }\n    }\n}", run: "java JvmDiagnose.java", output: "【接口偶发超时 3 秒】\n  - Full GC 频繁且回收后老年代仍 ≥70% → 内存泄漏或堆太小：jmap dump + MAT 看支配树\n【每晚报表任务时卡顿】\n  - Full GC 频繁但每次都能回收很多 → 对象晋升过快或大对象：看 Young GC 后 Survivor 是否放不下、是否有 System.gc()\n【发布后 CPU 100%】\n  - CPU 高但 GC 正常 → 业务线程在死循环或密集计算：top -H + jstack / Arthas thread -n 3\n【运行几天后越来越慢】\n  - 元空间快满 → 动态生成的类太多：看 CGLIB 代理、脚本引擎，限制 MaxMetaspaceSize 并排查\n  - Young GC 每秒一次以上 → Eden 太小或分配速率太高：先减少临时对象；G1 调 MaxGCPauseMillis 让它自己扩新生代，Parallel / CMS 才直接加大 -Xmn\n  - 线程数过多 → 线程池无上限或线程泄漏：jstack 按线程名分组统计\n【一切平稳】\n  - 指标正常 → 不要为了调优而调优" },
    quiz: [
      { code: "面试官：\"内存不够了，直接把 -Xmx 从 4G 加到 16G 不行吗？\"最好的回答是？", opts: ["如果是泄漏，加内存只能推迟 OOM；而且堆越大，一次 Full GC 停顿越长，要先找到根因","可以，越大越好","不行，JVM 最多支持 4G","加内存会让 CPU 变高"], ans: 0, explain: "先定位再决定，加内存只是止血手段。" },
      { code: "Full GC 很频繁，但每次 Full GC 后老年代只剩 30%，更可能是？", opts: ["内存泄漏","CPU 不够","对象晋升过快、大对象太多或代码里调用了 System.gc()","线程太多"], ans: 2, explain: "能回收掉说明不是泄漏，是\"进老年代太快\"。" },
      { code: "下面哪个区域不会发生 OutOfMemoryError？", opts: ["堆","元空间","程序计数器","虚拟机栈"], ans: 2, explain: "虚拟机栈可能 StackOverflowError，也可能 OOM（创建线程时栈内存不够）。" },
      { code: "请求大量超时，jstack 发现 200 个 Tomcat 线程都卡在调用下游 HTTP 接口的 socketRead 上，根因最可能是？", opts: ["内存泄漏","下游接口慢且没设超时，把线程池占满了","GC 太频繁","死循环"], ans: 1, explain: "修法：设置连接和读超时、熔断，给下游调用单独的线程池（隔离）。" },
    ],
    recall: [
      ["JVM 场景题的答题结构？","现象 → 先看哪个指标 → 用什么工具 → 根因 → 怎么修 → 怎么防（监控告警、自动 dump、缓存上限）。"],
      ["Full GC 频繁怎么区分是泄漏还是晋升过快？","看 Full GC 后的老年代占用：越来越高、回收不掉是泄漏；每次能回收很多是晋升过快、大对象或 System.gc()。"],
    ],
    task: "① 运行 <code>JvmDiagnose.java</code>，再加一个场景：\"请求大量超时，CPU 很低，线程数 200 且都在等下游\"，给 <code>Metrics</code> 加一个字段并写出对应的诊断规则 ② 把本周概念题表格里的 10 道题，每道录一段 30 秒的语音回答，回听后挑出 2 道最不流利的重写答案。",
    ai: "请扮演阿里 P7 Java 面试官，对我做 20 分钟的 JVM 专项面试。规则：先问 3 道概念题（内存区域、GC 算法、G1），再给 2 道线上场景题（比如服务越来越慢、CPU 100%）。场景题我每说一步，你就告诉我那一步看到的\"现象\"，直到我找到根因。每题结束指出我答案里缺少的关键词，全部结束后按准确性、深度、条理三项打分。不要直接给答案。",
  },
  195: {
    goal: "项目日 M28：给知识库项目开启 GC 日志，故意制造一次内存泄漏导致的 OOM，用 heap dump + MAT 定位到代码并修复，写出排查记录",
    why: "\"讲一次真实的线上排查\"是高级岗必问的题，自己完整走一遍，面试时现象、命令、数据、结论都能说出来",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>@Component</td><td>标在类上，让 Spring 自动创建它并放进容器</td></tr><tr><td>record</td><td>只装数据的不可变类，自动生成构造器和 getter</td></tr><tr><td>ConcurrentHashMap</td><td>线程安全的 HashMap，多个请求同时读写不会乱</td></tr><tr><td>k6</td><td>用 JS 写脚本的压测工具</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>。目标：在本地完整走一遍"现象 → 监控 → dump → 定位 → 修复 → 验证"，留下 GC 日志、MAT 截图和一份排查记录。</p>
<p><b>第 1 步：启动参数加上 GC 日志和 OOM dump（15 分钟）</b>。在项目的启动脚本或 Dockerfile 里写好，以后一直保留。故意用小堆，让问题更快暴露：</p>
<pre>java -Xms256m -Xmx256m -XX:+UseG1GC   -Xlog:gc*:file=logs/gc.log:time,uptime,level,tags:filecount=5,filesize=20m   -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=logs/   -jar kb-server.jar --spring.profiles.active=dev</pre>
<p><b>第 2 步：写一个"有泄漏"的缓存（20 分钟）</b>。模拟真实的错误写法：用 static Map 缓存每个会话的上下文，只放不删。只在 dev 环境生效：不要合进主分支；如果必须合进去，就用配置开关包住，默认关闭：</p>
<pre>@Component
public class ConversationCache {
  // 错误示范：没有上限、没有过期，会话越多占用越多
  private static final Map&lt;String, Entry&gt; CACHE = new ConcurrentHashMap&lt;&gt;();
  public record Entry(String conversationId, byte[] context) {}
  public void put(String id) { CACHE.put(id, new Entry(id, new byte[100 * 1024])); }
}</pre>
<p><b>第 3 步：压测制造现象（20 分钟）</b>。用 <code>wrk</code>、<code>hey</code> 或 k6 持续请求"新建会话"接口，每次用新的会话 id。同时开一个终端看 <code>jstat -gcutil &lt;pid&gt; 1000</code>：O（老年代使用率）一路往上涨，FGC 次数增加。</p>
<p><b>第 4 步：从 GC 日志确认是泄漏（20 分钟）</b>。搜 <code>Pause Full</code>，把每次 Full GC 后的占用抄下来。如果每轮只涨不跌（示例代码第一部分），就是泄漏；有涨有跌更像堆偏小。在 OOM 之前用 <code>jmap -histo:live &lt;pid&gt;</code> 间隔几分钟拍两次，对比增长最多的类（示例代码第二部分）。</p>
<p><b>第 5 步：MAT 分析 dump（40 分钟）</b>。OOM 后 logs 目录会出现 <code>java_pid*.hprof</code>。MAT 打开后：① Leak Suspects 报告 ② Dominator Tree 按 Retained Heap 排序，找到 ConcurrentHashMap ③ 右键 Path To GC Roots → exclude weak/soft references，确认链路是 <code>ConversationCache.CACHE</code>（static 字段）→ Map → Entry → byte[]。每一步截图。坑：MAT 默认内存小，打开大 dump 会失败，改 <code>MemoryAnalyzer.ini</code> 里的 <code>-Xmx</code>。</p>
<p><b>第 6 步：修复并回归（30 分钟）</b>。换成有上限、有过期的本地缓存：</p>
<pre>private final Cache&lt;String, Entry&gt; cache = Caffeine.newBuilder()
    .maximumSize(10_000)
    .expireAfterAccess(Duration.ofMinutes(30))
    .recordStats()          // 命中率可以接到监控
    .build();</pre>
<p>用同样的压测脚本再跑同样的时间，对比两份 GC 日志：Full GC 次数、Full GC 后的老年代占用。数据记进表格。</p>
<p><b>第 7 步：写排查记录（35 分钟）</b>。在 <code>docs/incident-oom.md</code> 按这个结构写：现象（什么接口、什么报错）→ 时间线 → 证据（GC 日志片段、histo 对比、MAT 截图）→ 根因 → 修复 → 修复前后数据 → 预防措施（老年代使用率告警、缓存必须设上限的代码规范）。这份文档就是面试时的素材。</p>`,
    code: { file: "LeakHunt.java", verified: true, src: "import java.util.*;\n\n// M28 排查记录的核心两步：① 看 Full GC 后老年代是否\"只涨不跌\"② 对比两次 jmap -histo，找增长最多的类\npublic class LeakHunt {\n    static Map<String, long[]> parse(String histo) {                  // 类名 → [实例数, 字节数]\n        Map<String, long[]> m = new HashMap<>();\n        for (String line : histo.strip().split(\"\\n\")) {\n            String[] f = line.trim().split(\"\\\\s+\");\n            m.put(f[3], new long[]{Long.parseLong(f[1]), Long.parseLong(f[2])});\n        }\n        return m;\n    }\n\n    public static void main(String[] args) {\n        // 每次 Full GC 后的老年代占用（MB），来自 GC 日志：250M->xxxM\n        int[] oldAfterFull = {120, 152, 181, 205, 231};\n        boolean rising = true;\n        for (int i = 1; i < oldAfterFull.length; i++) rising &= oldAfterFull[i] > oldAfterFull[i - 1];\n        int perRound = (oldAfterFull[oldAfterFull.length - 1] - oldAfterFull[0]) / (oldAfterFull.length - 1);\n        System.out.println(\"Full GC 后老年代：\" + Arrays.toString(oldAfterFull) + \" MB\");\n        System.out.println(rising ? \"每轮只涨不跌，平均 +\" + perRound + \"MB → 有对象回收不掉，判定为泄漏\" : \"有涨有跌 → 更像是堆偏小\");\n\n        // 间隔 10 分钟的两次 jmap -histo:live（固定样本）\n        Map<String, long[]> t1 = parse(\"\"\"\n                 1:   200000   19200000  [B\n                 2:   200000    4800000  java.lang.String\n                 3:   180000    7200000  com.kb.chat.ConversationCache$Entry\n                 4:    50000    1600000  java.util.concurrent.ConcurrentHashMap$Node\n                 5:    20000     960000  com.kb.rag.Chunk\n                \"\"\");\n        Map<String, long[]> t2 = parse(\"\"\"\n                 1:   520000   49920000  [B\n                 2:   520000   12480000  java.lang.String\n                 3:   500000   20000000  com.kb.chat.ConversationCache$Entry\n                 4:   370000   11840000  java.util.concurrent.ConcurrentHashMap$Node\n                 5:    20500     984000  com.kb.rag.Chunk\n                \"\"\");\n        List<String> names = new ArrayList<>(t2.keySet());\n        names.sort(Comparator.comparingLong((String n) -> t2.get(n)[1] - t1.get(n)[1]).reversed());\n        System.out.println(\"10 分钟内增长最多的类：\");\n        for (String n : names) {\n            long dCount = t2.get(n)[0] - t1.get(n)[0], dMb = (t2.get(n)[1] - t1.get(n)[1]) / 1_000_000;\n            System.out.printf(\"  %-45s +%d 个  +%d MB%n\", n, dCount, dMb);\n        }\n        // 结论要落到\"业务类\"：JDK 的 byte[] / String / Node 是被它引用的\n        String suspect = names.stream().filter(n -> n.startsWith(\"com.kb\")).findFirst().orElseThrow();\n        System.out.println(\"嫌疑对象：\" + suspect + \" → 去 MAT 看它的 GC Roots 引用链\");\n        System.out.println(\"修复：ConcurrentHashMap 换成 Caffeine.maximumSize(10_000).expireAfterAccess(30 分钟)\");\n    }\n}", run: "java LeakHunt.java", output: "Full GC 后老年代：[120, 152, 181, 205, 231] MB\n每轮只涨不跌，平均 +27MB → 有对象回收不掉，判定为泄漏\n10 分钟内增长最多的类：\n  [B                                            +320000 个  +30 MB\n  com.kb.chat.ConversationCache$Entry           +320000 个  +12 MB\n  java.util.concurrent.ConcurrentHashMap$Node   +320000 个  +10 MB\n  java.lang.String                              +320000 个  +7 MB\n  com.kb.rag.Chunk                              +500 个  +0 MB\n嫌疑对象：com.kb.chat.ConversationCache$Entry → 去 MAT 看它的 GC Roots 引用链\n修复：ConcurrentHashMap 换成 Caffeine.maximumSize(10_000).expireAfterAccess(30 分钟)" },
    quiz: [
      { code: "Full GC 后老年代依次是 120、152、181、205、231 MB，最可能的结论是？", opts: ["一切正常","堆太大了","GC 线程太少","有对象一直回收不掉，内存泄漏"], ans: 3, explain: "每轮只涨不跌就是泄漏的典型特征。" },
      { code: "两次 jmap -histo 对比，增长最多的是 [B，其次是 com.kb.chat.ConversationCache$Entry，应该先查哪个？", opts: ["[B，因为它最大","java.lang.String","ConversationCache$Entry：业务类才是持有者，byte[] 是它引用的数据","都不用查，直接加内存"], ans: 2, explain: "从业务类入手，在 MAT 里看它到 GC Roots 的引用链。" },
      { code: "修复无界缓存，下面哪种做法最合适？", opts: ["换成 Caffeine 并设置 maximumSize 和 expireAfterAccess","定时 System.gc()","把 HashMap 换成 ConcurrentHashMap","把堆调大到 8G"], ans: 0, explain: "ConcurrentHashMap 只解决线程安全，不解决上限。" },
    ],
    recall: [
      ["讲一次 OOM 排查（项目版）","压测时老年代只涨不跌，Full GC 后从 120MB 涨到 231MB；histo 对比发现 ConversationCache$Entry 持续增长；MAT 引用链指向 static ConcurrentHashMap；改成 Caffeine 加上限和过期，回归后 Full GC 后占用稳定。"],
      ["怎么防止同类问题再发生？","老年代使用率和 Full GC 次数告警、生产开启 OOM 自动 dump、本地缓存一律设上限和过期、代码评审检查 static 集合。"],
    ],
    task: "① 按第 1～7 步完成：GC 日志、一次 OOM、MAT 定位、Caffeine 修复 ② 提交：<code>docs/incident-oom.md</code>（含修复前后对比表）、3 张 MAT 截图、修复前后各一段 GC 日志片段 ③ 泄漏接口只保留在 dev 分支或用配置开关关闭。④ 到\"项目\"页填写仓库链接，勾选 M28 的验收标准。",
    ai: "我在知识库项目里完成了一次 OOM 排查练习，下面是我的排查记录、GC 日志片段和修复代码（粘贴）。请你按大厂故障复盘的标准审阅：时间线是否清楚、证据能否支撑结论、根因是否挖到了\"为什么会写出这种代码\"、预防措施是否可执行。只提问题和追问，不要替我改写文档。",
  },
  196: {
    goal: "闭卷复盘第 28 周：能对比三种收集器，读懂 GC 日志，并完整讲出 OOM 和 CPU 飙高两套排查流程",
    why: "JVM 线上排查是区分\"背过八股\"和\"真做过\"的分水岭；下周开始 MySQL，这两套排查流程要先讲熟",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>"复习"页 / "面试"页</td><td>本学习网站顶部导航里的页面：复习页刷回忆卡，面试页做模拟面试</td></tr></table>
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先不要翻笔记</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷写出：CMS 四个阶段、G1 的 Young / 并发标记 / Mixed 流程、OOM 排查四步、CPU 飙高五步命令。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 190～194 天和项目日的排查记录，找出白纸上漏掉的命令和概念。</li>
<li><b>40 分钟</b>：到"面试"页选 <b>Java 后端八股</b> 做一轮，要求面试官只问 JVM 收集器和线上排查；再选 <b>项目深挖</b> 做一轮，讲 M28 的 OOM 排查记录，让面试官追问数据。</li>
<li><b>10 分钟</b>：错题记进错题本，规划下周（InnoDB、B+ 树、索引）。</li>
</ol>
<p><b>本周知识地图</b></p>
<table>
<tr><th>主题</th><th>必须能讲出的点</th><th>来自</th></tr>
<tr><td>收集器</td><td>CMS 四阶段和三个缺点、G1 的 Region / Mixed GC / 停顿预算 / RSet、ZGC 染色指针 + 读屏障、三色标记漏标和两种屏障</td><td>第 190 天</td></tr>
<tr><td>GC 日志</td><td>每个字段的含义、四个指标、吞吐量怎么算、G1 不设 -Xmn</td><td>第 191 天</td></tr>
<tr><td>OOM</td><td>六种报错、OOMKilled 的区别、dump 命令、Retained Heap、支配树、引用链</td><td>第 192 天</td></tr>
<tr><td>CPU 飙高</td><td>top -H、printf %x、jstack 的 nid、线程状态、Arthas thread -n / -b / trace</td><td>第 193 天</td></tr>
<tr><td>场景题</td><td>现象 → 指标 → 工具 → 根因 → 修复 → 预防</td><td>第 194、195 天</td></tr>
</table>
<p><b>串讲练习</b>：用 3 分钟讲"知识库服务上线一周后接口越来越慢，最后 OOM 重启"，从看监控讲到修复上线和加告警，中间每个命令都说出来。</p>`,
    quiz: [
      { code: "CMS 的哪两个阶段需要 Stop The World？", opts: ["并发标记和并发清除","全部四个阶段","都不需要","初始标记和重新标记"], ans: 3, explain: "最耗时的并发标记和并发清除和业务线程一起跑。" },
      { code: "G1 的 Mixed GC 回收哪些 Region？", opts: ["只回收老年代","全部年轻代 + 按回收价值挑出的一部分老年代 Region","整个堆","只回收 Humongous"], ans: 1, explain: "挑多少由 MaxGCPauseMillis 的停顿预算决定。" },
      { code: "GC 日志 \"Pause Full (G1 Compaction Pause) 250M->190M(256M) 420.000ms\" 最值得关注的是？", opts: ["发生了 Full GC，停顿 420ms，回收后仍占 74%，怀疑泄漏或堆太小","GC 很正常","堆太大","只说明发生了 Young GC"], ans: 0, explain: "G1 里出现 Full GC 本身就是危险信号。" },
      { code: "找内存泄漏时，MAT 里哪个视图最快找到\"占内存最多的那个对象\"？", opts: ["Dominator Tree（按 Retained Heap 排序）","Thread Overview","Top Consumers 的类加载器","OQL 控制台"], ans: 0, explain: "找到后再看 Path to GC Roots。其他选项：Thread Overview 看各线程和线程栈；Top Consumers 按类、类加载器、包汇总大户，不直接给引用关系；OQL 是用类 SQL 语句查对象，要先知道查什么。" },
      { code: "printf \"%x\" 12351 的结果 303f 用来做什么？", opts: ["算内存大小","设置线程优先级","在 jstack 输出里按 nid=0x303f 找到这个线程的堆栈","kill 线程"], ans: 2, explain: "top -H 显示十进制线程号，jstack 用十六进制 nid。" },
      { code: "Arthas 里想知道某个方法内部哪一步最慢，用哪个命令？", opts: ["thread -n 3","trace","jad","dashboard"], ans: 1, explain: "trace 会打印方法内每个调用的耗时，排查完记得 reset。" },
    ],
    recall: [
      ["用一段话讲 OOM 排查","看报错类型 → 自动 dump 或 jcmd 拿 hprof → MAT 支配树找 Retained 最大的对象 → Path to GC Roots 看谁持有 → 改代码（缓存加上限）→ 压测对比 → 加告警。"],
      ["本周最容易错的 3 个点？","CMS 哪两个阶段 STW、G1 下不该设 -Xmn、jstack 的 nid 是十六进制。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week28-review.md</code> 写周复盘：① 用表格对比 CMS、G1、ZGC（算法、停顿、优缺点、适用场景）② 用两张流程图（Mermaid）画出 OOM 和 CPU 飙高的排查步骤，每步写上命令 ③ 周测和模拟面试中答错的题及原因 ④ 下周目标：能画 B+ 树、讲清回表和最左前缀、读懂 EXPLAIN。push 到 GitHub。",
    ai: "你是一位大厂 Java 后端面试官，正在面一位转型全栈的高级前端工程师。请做一场 25 分钟的 JVM 实战模拟面试：先问 CMS 和 G1 的区别、G1 怎么保证停顿时间、三色标记漏标；然后给一个场景\"服务运行三天后接口变慢并 OOM\"，让我讲排查过程，追问每一步用的命令和看到的数据；最后问 CPU 100% 怎么排查。每次只问一个问题，我答完先追问一层再换题，不要给答案。结束后按准确性、深度、表达结构三项打分，列出 3 个最需要补的点。",
  },
  197: {
    goal: "能画出 InnoDB 的内存和磁盘结构，讲清 MySQL 为什么选 B+ 树、三层 B+ 树大约能存多少行、自增主键为什么比 UUID 好",
    why: "\"为什么用 B+ 树不用 B 树 / 红黑树 / 哈希\"是 MySQL 第一题，后面的回表、最左前缀、深分页全都建立在这棵树上",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>随机 IO</td><td>读写位置在磁盘上跳来跳去，比连续读写慢很多</td></tr><tr><td>redo / undo log</td><td>redo 记"改成了什么"用于崩溃恢复；undo 记"改之前是什么"用于回滚</td></tr><tr><td>MVCC</td><td>多版本并发控制：读旧版本数据，读写互不阻塞，第 205 天详讲</td></tr><tr><td>Change Buffer</td><td>二级索引页不在内存时，先把修改记下来，以后再合并</td></tr><tr><td>Doublewrite Buffer</td><td>刷页前先写一份副本，防止只写了半页导致数据损坏</td></tr><tr><td>雪花 ID</td><td>时间戳 + 机器号 + 序号拼成的 64 位 ID，趋势递增</td></tr><tr><td>O(1)</td><td>耗时和数据量无关，像 JS 对象按 key 取值</td></tr></table>
<p><b>结论</b>：InnoDB 把数据存在一个个 <b>16KB 的页</b>里，用 <b>B+ 树</b>把页组织起来：非叶子页只放"key + 指向下一层的指针"，所以一页能放上千个 key，<b>3 层就能存约 2000 万行</b>，查任意一行只读 3 个页；叶子页之间用双向链表连接，范围查询顺着链表读就行。</p>
<p><b>InnoDB 架构（先有个全局图，第 30 周细讲日志）</b></p>
<table>
<tr><th>位置</th><th>组件</th><th>作用</th></tr>
<tr><td rowspan="4">内存</td><td>Buffer Pool</td><td>缓存数据页和索引页，读写都先在这里；通常配成机器内存的 50%～70%</td></tr>
<tr><td>Change Buffer</td><td>二级索引页不在内存时，先把修改记下来，以后再合并，减少随机 IO</td></tr>
<tr><td>Log Buffer</td><td>redo log 的内存缓冲</td></tr>
<tr><td>自适应哈希索引</td><td>InnoDB 自动给热点页建哈希，加速等值查询</td></tr>
<tr><td rowspan="3">磁盘</td><td>表空间 .ibd</td><td>每张表的数据和索引</td></tr>
<tr><td>redo log / undo log</td><td>崩溃恢复 / 回滚和 MVCC</td></tr>
<tr><td>Doublewrite Buffer</td><td>防止 16KB 的页只写了一半（部分写）</td></tr>
</table>
<p><b>Buffer Pool 的 LRU 改进</b>：普通 LRU 会被一次全表扫描冲掉热点数据，所以 InnoDB 把链表分成 young（约 5/8）和 old（约 3/8）两段，新读入的页先放 old 段头部，在 old 段待满 1 秒（<code>innodb_old_blocks_time</code>）后再被访问才进 young 段。全表扫描读进来的页很快被淘汰，不影响热点。</p>
<p><b>为什么是 B+ 树</b></p>
<table>
<tr><th>候选</th><th>问题</th></tr>
<tr><td>哈希表</td><td>等值查询 O(1)，但不支持范围查询和排序（<code>&gt;</code>、<code>ORDER BY</code>、<code>LIKE 'x%'</code>）</td></tr>
<tr><td>二叉树 / 红黑树</td><td>每个节点只有 2 个分叉，1000 万行要 20 多层，每层一次磁盘 IO 太慢</td></tr>
<tr><td>B 树</td><td>非叶子节点也存整行数据，一页放的 key 少，树更高；范围查询要在树里来回跳</td></tr>
<tr><td><b>B+ 树</b></td><td>非叶子只存 key 和指针，<b>扇出大、树矮</b>；数据全在叶子，<b>叶子有链表</b>，范围查询顺序读；每次查询都走到叶子，耗时稳定</td></tr>
</table>
<p><b>三层能存多少</b>：主键 BIGINT 8 字节 + 页指针 6 字节 = 14 字节，16KB / 14 ≈ <b>1170</b>。叶子页存整行，按一行 1KB 算一页 16 行。3 层 = 1170 × 1170 × 16 ≈ <b>2190 万行</b>（示例代码最后一行）。指针按 6 字节算是面试通用的估算口径，真实的非叶子记录还有页号和行头开销，算出来在 1000 万～2000 万量级，结论不变。根页和第二层通常常驻 Buffer Pool，实际查询往往只有 1 次磁盘 IO。这也是"单表 2000 万行"经验值的来源，但它不是硬上限，行越大、上限越低。</p>
<p><b>页分裂</b>：页满了还要插入，就分成两页并把一部分数据搬过去，这是一次额外的随机 IO 和加锁。<b>自增主键</b>每次都插到最右边的页，满了直接开新页，老页保持满；<b>UUID</b> 这种乱序主键会插到中间的页，频繁分裂，页里留下很多空洞。示例代码里同样 16 条数据，乱序插入多分裂一次、多用一个页，数据量大时差别会更明显。另外 UUID 有 36 个字符，所有二级索引都要存一份主键，索引也会变大（明天讲）。</p>
<pre>CREATE TABLE conversation (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,   -- 或雪花 ID：趋势递增，分库分表也能用
  user_id BIGINT NOT NULL,
  title VARCHAR(200) NOT NULL,
  created_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;</pre>
<p><b>和前端对比</b>：B+ 树像一个<b>多级目录</b>：一级目录写"第 1～1000 章在第 1 卷"，二级目录写"第 1～10 章在第 3 页"。前端里虚拟列表按索引定位、IndexedDB 的索引底层也是类似的有序结构。</p>
<p><b>面试这样答：</b>"InnoDB 用 B+ 树组织数据页，一页 16KB。选 B+ 树是因为它非叶子节点只存键和指针，一页能放一千多个键，树很矮，三层就能存两千万左右的数据，一次查询最多三次 IO，而且根节点常驻内存；所有数据在叶子节点，叶子之间有双向链表，范围查询和排序很快。哈希不支持范围查询，红黑树太高，B 树非叶子也存数据导致扇出小。主键建议用自增或雪花这种递增的 ID，插入时追加到最后一页，减少页分裂，二级索引也更小。"</p>`,
    code: { file: "BPlusTree.java", verified: true, src: "import java.util.*;\n\n// 迷你 B+ 树：每页最多 3 个 key。演示查找路径、页分裂、叶子链表范围查询，以及自增主键和乱序主键的页利用率差别\npublic class BPlusTree {\n    static final int MAX = 3;                       // 真实 InnoDB 一页 16KB，非叶子页能放 1000+ 个 key\n    static class Node { boolean leaf; List<Integer> keys = new ArrayList<>(); List<Node> kids = new ArrayList<>(); Node next;\n        Node(boolean leaf) { this.leaf = leaf; } }\n\n    Node root = new Node(true);\n    int splits, upKey;\n\n    Node insert(Node n, int k) {                    // 返回分裂出的右页（没分裂返回 null），上推的 key 放在 upKey\n        if (n.leaf) {\n            int i = 0;\n            while (i < n.keys.size() && n.keys.get(i) < k) i++;\n            n.keys.add(i, k);\n            if (n.keys.size() <= MAX) return null;\n            // 顺序插到最右页的末尾：只把新 key 挪到新页，老页保持满（InnoDB 对自增主键的优化）；否则对半分\n            int cut = (n.next == null && i == n.keys.size() - 1) ? MAX : n.keys.size() / 2;\n            Node r = new Node(true);\n            r.keys.addAll(n.keys.subList(cut, n.keys.size()));\n            n.keys.subList(cut, n.keys.size()).clear();\n            r.next = n.next; n.next = r;            // 叶子页之间用链表串起来，范围查询顺着走\n            upKey = r.keys.get(0); splits++; return r;\n        }\n        int i = 0;\n        while (i < n.keys.size() && k >= n.keys.get(i)) i++;\n        Node r = insert(n.kids.get(i), k);\n        if (r == null) return null;\n        n.keys.add(i, upKey); n.kids.add(i + 1, r);\n        if (n.keys.size() <= MAX) return null;\n        int mid = n.keys.size() / 2;                 // 非叶子页分裂：中间 key 上推，自己不保留\n        Node nr = new Node(false); upKey = n.keys.get(mid);\n        nr.keys.addAll(n.keys.subList(mid + 1, n.keys.size())); nr.kids.addAll(n.kids.subList(mid + 1, n.kids.size()));\n        n.keys.subList(mid, n.keys.size()).clear(); n.kids.subList(mid + 1, n.kids.size()).clear();\n        splits++; return nr;\n    }\n\n    void put(int k) {\n        Node r = insert(root, k);\n        if (r != null) { Node nr = new Node(false); nr.keys.add(upKey); nr.kids.add(root); nr.kids.add(r); root = nr; } // 根分裂，树高 +1\n    }\n\n    String stats() {\n        int pages = 0, keys = 0;\n        for (Node n = find(0, new StringBuilder()); n != null; n = n.next) { pages++; keys += n.keys.size(); }\n        return \"叶子页 \" + pages + \" 个，页分裂 \" + splits + \" 次，平均每页 \" + String.format(\"%.1f\", keys * 1.0 / pages) + \" 条\";\n    }\n\n    Node find(int k, StringBuilder path) {          // 每往下一层 = 读一个页 = 一次磁盘 IO（页不在 Buffer Pool 时）\n        Node n = root;\n        while (!n.leaf) {\n            path.append(n.keys).append(\" → \");\n            int i = 0;\n            while (i < n.keys.size() && k >= n.keys.get(i)) i++;\n            n = n.kids.get(i);\n        }\n        path.append(\"叶子\").append(n.keys);\n        return n;\n    }\n\n    public static void main(String[] args) {\n        BPlusTree seq = new BPlusTree();\n        for (int k = 1; k <= 16; k++) seq.put(k);\n        StringBuilder path = new StringBuilder(); seq.find(11, path);\n        System.out.println(\"查找 id=11：\" + path + \"，共读 \" + (path.toString().split(\"→\").length) + \" 个页\");\n        List<Integer> range = new ArrayList<>();      // 范围查询：先定位到 5 所在的叶子，再顺着链表往右走\n        for (Node p = seq.find(5, new StringBuilder()); p != null && p.keys.get(0) <= 8; p = p.next)\n            for (int k : p.keys) if (k >= 5 && k <= 8) range.add(k);\n        System.out.println(\"id BETWEEN 5 AND 8 → \" + range + \"（叶子链表顺序读，不回到根）\");\n\n        BPlusTree rnd = new BPlusTree();\n        for (int k : new int[]{9, 2, 14, 6, 11, 1, 16, 4, 12, 7, 3, 15, 10, 5, 13, 8}) rnd.put(k); // 像 UUID 一样乱序\n        System.out.println(\"自增主键：\" + seq.stats());\n        System.out.println(\"乱序主键：\" + rnd.stats());\n\n        long perPage = 16 * 1024 / (8 + 6);         // 非叶子页：BIGINT 主键 8 字节 + 页指针 6 字节\n        System.out.println(\"3 层能存约 \" + perPage + \" × \" + perPage + \" × 16 = \" + perPage * perPage * 16 + \" 行（每行 1KB）\");\n    }\n}", run: "java BPlusTree.java", output: "查找 id=11：[10] → [13, 16] → 叶子[10, 11, 12]，共读 3 个页\nid BETWEEN 5 AND 8 → [5, 6, 7, 8]（叶子链表顺序读，不回到根）\n自增主键：叶子页 6 个，页分裂 6 次，平均每页 2.7 条\n乱序主键：叶子页 7 个，页分裂 7 次，平均每页 2.3 条\n3 层能存约 1170 × 1170 × 16 = 21902400 行（每行 1KB）" },
    quiz: [
      { code: "InnoDB 默认页大小是？", opts: ["4KB","8KB","16KB","64KB"], ans: 2, explain: "由 innodb_page_size 决定，默认 16KB，是 InnoDB 读写磁盘的最小单位。" },
      { code: "MySQL 不用哈希表做默认索引，主要原因是？", opts: ["哈希表太占内存","哈希冲突太多","哈希表不能持久化","哈希只适合等值查询，不支持范围查询和排序"], ans: 3, explain: "Memory 引擎支持哈希索引，InnoDB 只有自适应哈希索引作为辅助。" },
      { code: "B+ 树比 B 树更适合做数据库索引的理由，下面哪个不对？", opts: ["非叶子节点不存数据，扇出更大，树更矮","叶子节点有链表，范围查询快","所有查询都走到叶子，耗时稳定","B+ 树的节点比 B 树少一半"], ans: 3, explain: "节点数量取决于数据量和扇出，不存在\"少一半\"这种关系。" },
      { code: "为什么不推荐用 UUID 字符串做 InnoDB 主键？", opts: ["UUID 会重复","InnoDB 不支持字符串主键","乱序插入导致频繁页分裂、页利用率低，而且主键长，每个二级索引都变大","UUID 不能建索引"], ans: 2, explain: "需要全局唯一时用雪花 ID 这类趋势递增的 BIGINT。" },
    ],
    recall: [
      ["为什么 InnoDB 用 B+ 树？","非叶子只存键和指针，扇出大树矮，3 层约 2000 万行；数据全在叶子且叶子有链表，范围查询顺序读；哈希不支持范围，红黑树太高，B 树扇出小。"],
      ["3 层 B+ 树能存多少行怎么算？","BIGINT 主键 8 字节 + 指针 6 字节，16KB / 14 ≈ 1170；每行 1KB 时叶子页存 16 行；1170 × 1170 × 16 ≈ 2190 万。"],
      ["自增主键为什么比 UUID 好？","自增插在最后一页，满了直接开新页，很少页分裂；UUID 乱序插入频繁分裂、页有空洞，主键又长，所有二级索引都变大。"],
    ],
    task: "① 运行 <code>BPlusTree.java</code>，把 <code>MAX</code> 改成 4，预测查找 id=11 要读几个页，再运行验证 ② 假设主键改成 36 字节的 UUID 字符串，算一下非叶子页能放多少个 key，3 层能存多少行（每行仍按 1KB），写出计算过程 ③ 用一句话向一个前端同事解释\"为什么范围查询在 B+ 树上很快\"。",
    ai: "我今天学了 InnoDB 架构和 B+ 树。请扮演腾讯后端面试官，一次一个问题：Buffer Pool 是什么、LRU 为什么要分冷热、为什么选 B+ 树而不是 B 树 / 红黑树 / 哈希、三层能存多少行怎么算、页分裂是什么、主键怎么选。我答完你指出不准确的地方并追问，比如\"如果一行是 4KB 呢\"，不要直接给答案。",
  },
  198: {
    goal: "能讲清聚簇索引和二级索引的结构差别，判断一条 SQL 是否回表、回表几次，并用覆盖索引和索引下推减少回表",
    why: "\"什么是回表\"\"什么是覆盖索引\"几乎是 MySQL 必考题，也是优化慢 SQL 最常用的手段，后天的 EXPLAIN 里 Using index 就是它",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Server 层</td><td>MySQL 的公共部分：连接、解析 SQL、优化器、执行器，和用哪种引擎无关</td></tr><tr><td>存储引擎层</td><td>真正存取数据的部分，可插拔，InnoDB 是默认引擎</td></tr><tr><td>MyISAM</td><td>MySQL 的老引擎，不支持事务和行锁，索引是非聚簇的</td></tr><tr><td>EXPLAIN</td><td>查看 SQL 执行计划的命令，第 200 天详细讲</td></tr></table>
<p><b>结论</b>：InnoDB 每张表有一棵<b>聚簇索引</b>（主键 B+ 树，叶子存<b>整行</b>）和若干棵<b>二级索引</b>（叶子只存<b>索引列 + 主键</b>）。用二级索引查到主键后，再去聚簇索引拿其他列，这一步叫<b>回表</b>。查询要的列在二级索引里都有，就不用回表，这叫<b>覆盖索引</b>。</p>
<p><b>两种索引对比</b></p>
<table>
<tr><th></th><th>聚簇索引</th><th>二级索引</th></tr>
<tr><td>按什么排序</td><td>主键</td><td>索引列，相同时按主键</td></tr>
<tr><td>叶子存什么</td><td>整行数据</td><td>索引列 + 主键值</td></tr>
<tr><td>一张表几个</td><td>只有 1 个（数据本身就是按它存的）</td><td>可以多个</td></tr>
<tr><td>查到之后</td><td>直接拿到整行</td><td>要其他列就回表</td></tr>
</table>
<p>没有定义主键时，InnoDB 用第一个非空唯一索引当聚簇索引；再没有，就生成一个隐藏的 6 字节 <code>row_id</code>。所以建表一定要显式定义主键。<b>MyISAM</b> 不一样：索引叶子存的是数据文件里的行地址，主键索引和普通索引结构相同（非聚簇）。</p>
<p><b>二级索引为什么存主键而不是行地址</b>：行会因为页分裂移动位置，存地址就要跟着改所有索引；存主键只需要改聚簇索引。代价是要多查一次（回表），而且主键越长，每个二级索引越大。</p>
<p><b>判断是否回表（对照示例代码）</b>，假设有索引 <code>idx_name_age(name, age)</code>：</p>
<pre>SELECT * FROM user WHERE id = 3;                         -- 主键查询，直接走聚簇索引，不回表
SELECT * FROM user WHERE name = '张三';                  -- 二级索引找到 3 个主键，回表 3 次拿 city
SELECT id, name, age FROM user WHERE name = '张三';      -- 覆盖索引，不回表，EXPLAIN 的 Extra: Using index
SELECT * FROM user WHERE name LIKE '张%' AND age = 20;   -- 索引下推：在索引里先过滤 age，再回表</pre>
<p><b>索引下推 ICP（MySQL 5.6 起）</b>：第 4 条 SQL 里 name 是范围条件，age 不能用来在树上定位（明天讲原因）。没有下推时，存储引擎把每条"张%"都回表交给 Server 层判断 age；有了下推，引擎在二级索引里就先判断 age，不满足的不回表。示例里回表从 6 次降到 3 次。EXPLAIN 显示 <code>Using index condition</code>。</p>
<p><b>怎么用好覆盖索引</b></p>
<ul>
<li>高频查询只查需要的列，<b>不要 SELECT *</b>。</li>
<li>把常一起查的列放进联合索引，比如列表页 <code>SELECT id, title, updated_at FROM conversation WHERE user_id = ? ORDER BY updated_at DESC</code> 建 <code>idx_user_updated(user_id, updated_at, title)</code>，筛选、排序、取值都在索引里完成。</li>
<li>主键不用额外加进索引，二级索引天然带着主键。</li>
<li>代价：索引越多、越宽，写入越慢、占空间越大。一张表的索引一般控制在 5 个左右。</li>
</ul>
<p><b>和前端对比</b>：像前端的两层缓存：<code>Map&lt;id, User&gt;</code> 存完整对象（聚簇索引），<code>Map&lt;name, id[]&gt;</code> 只存 id（二级索引）。按名字查要先拿 id 再查一次（回表）；如果你只要 id，第一个 Map 都不用查（覆盖索引）。</p>
<p><b>面试这样答：</b>"InnoDB 的聚簇索引就是主键 B+ 树，叶子节点存整行数据；二级索引的叶子存索引列和主键值。用二级索引查询时，如果要的列不在索引里，就要拿主键回到聚簇索引再查一次，这就是回表。如果查询的列都在索引里，比如只查 id、name、age 而索引是 name、age，就不用回表，这叫覆盖索引，EXPLAIN 里显示 Using index。5.6 之后还有索引下推，联合索引里没法用来定位的列，可以在引擎层先过滤，减少回表次数。所以高频查询我会避免 select *，按查询的列设计联合索引。"</p>`,
    code: { file: "IndexLookup.java", verified: true, src: "import java.util.*;\n\n// 模拟 InnoDB 的两棵树：聚簇索引（主键 → 整行）和二级索引 idx_name_age（name, age → 主键），数一数每条 SQL 回表几次\npublic class IndexLookup {\n    record Row(int id, String name, int age, String city) {}\n    record IdxEntry(String name, int age, int id) {}                 // 二级索引叶子只存索引列 + 主键\n\n    static final TreeMap<Integer, Row> CLUSTERED = new TreeMap<>();  // 聚簇索引：叶子就是整行数据\n    static final List<IdxEntry> IDX = new ArrayList<>();             // 按 (name, age, id) 排好序\n    static int lookups;                                              // 回表次数\n\n    static Row backToTable(int id) { lookups++; return CLUSTERED.get(id); }\n\n    public static void main(String[] args) {\n        String[][] data = {{\"张三\", \"20\", \"深圳\"}, {\"李四\", \"25\", \"北京\"}, {\"张三\", \"31\", \"上海\"}, {\"张伟\", \"20\", \"深圳\"},\n                {\"王五\", \"28\", \"杭州\"}, {\"张伟\", \"35\", \"广州\"}, {\"张三\", \"20\", \"北京\"}, {\"张敏\", \"22\", \"成都\"}};\n        for (int i = 0; i < data.length; i++) {\n            Row r = new Row(i + 1, data[i][0], Integer.parseInt(data[i][1]), data[i][2]);\n            CLUSTERED.put(r.id(), r);\n            IDX.add(new IdxEntry(r.name(), r.age(), r.id()));\n        }\n        IDX.sort(Comparator.comparing(IdxEntry::name).thenComparingInt(IdxEntry::age).thenComparingInt(IdxEntry::id));\n\n        // ① SELECT * FROM user WHERE id = 3：直接走聚簇索引，一次查到整行\n        System.out.println(\"① 主键查询：\" + CLUSTERED.get(3) + \"，回表 0 次\");\n\n        // ② SELECT * FROM user WHERE name = '张三'：二级索引找到 3 个主键，每个都要回聚簇索引拿 city\n        lookups = 0;\n        List<String> cities = new ArrayList<>();\n        for (IdxEntry e : IDX) if (e.name().equals(\"张三\")) cities.add(backToTable(e.id()).city());\n        System.out.println(\"② SELECT * WHERE name='张三' → \" + cities + \"，回表 \" + lookups + \" 次\");\n\n        // ③ SELECT id, name, age ... WHERE name = '张三'：要的列二级索引里都有 → 覆盖索引，不回表（Extra: Using index）\n        lookups = 0;\n        List<String> covered = new ArrayList<>();\n        for (IdxEntry e : IDX) if (e.name().equals(\"张三\")) covered.add(e.id() + \"/\" + e.age());\n        System.out.println(\"③ 覆盖索引 → \" + covered + \"，回表 \" + lookups + \" 次\");\n\n        // ④ WHERE name LIKE '张%' AND age = 20：age 在范围条件后面，不能用来定位，但可以在索引里先过滤\n        lookups = 0;\n        int hit = 0;\n        for (IdxEntry e : IDX) if (e.name().startsWith(\"张\") && backToTable(e.id()).age() == 20) hit++;\n        System.out.println(\"④ 无下推：命中 \" + hit + \" 行，回表 \" + lookups + \" 次（每条 '张%' 都回表，回到 Server 层再判断 age）\");\n        lookups = 0;\n        hit = 0;\n        for (IdxEntry e : IDX) if (e.name().startsWith(\"张\") && e.age() == 20) { backToTable(e.id()); hit++; }\n        System.out.println(\"④ 索引下推 ICP：命中 \" + hit + \" 行，回表 \" + lookups + \" 次（Extra: Using index condition）\");\n    }\n}", run: "java IndexLookup.java", output: "① 主键查询：Row[id=3, name=张三, age=31, city=上海]，回表 0 次\n② SELECT * WHERE name='张三' → [深圳, 北京, 上海]，回表 3 次\n③ 覆盖索引 → [1/20, 7/20, 3/31]，回表 0 次\n④ 无下推：命中 3 行，回表 6 次（每条 '张%' 都回表，回到 Server 层再判断 age）\n④ 索引下推 ICP：命中 3 行，回表 3 次（Extra: Using index condition）" },
    quiz: [
      { code: "二级索引的叶子节点存的是？", opts: ["索引列的值 + 主键值","整行数据","行在磁盘上的物理地址","只有索引列的值"], ans: 0, explain: "存物理地址的是 MyISAM。" },
      { code: "有索引 idx_name_age(name, age)，下面哪条 SQL 不需要回表？", opts: ["SELECT * FROM user WHERE name='张三'","SELECT city FROM user WHERE name='张三'","SELECT name, city FROM user WHERE age=20","SELECT id, age FROM user WHERE name='张三'"], ans: 3, explain: "id 是主键，二级索引里天然就有；age 在索引里。" },
      { code: "EXPLAIN 的 Extra 显示 Using index condition，表示？", opts: ["用到了覆盖索引","用到了索引下推：在存储引擎层先用索引里的列过滤，再回表","没有用到索引","用到了临时表"], ans: 1, explain: "Using index 才是覆盖索引，两个很容易搞混。" },
      { code: "InnoDB 表没有定义主键，也没有非空唯一索引，会怎样？", opts: ["建表失败","没有聚簇索引","自动生成一个隐藏的 6 字节 row_id 作为聚簇索引","用第一列作为主键"], ans: 2, explain: "隐藏的 row_id 不能用来查询，所以一定要自己定义主键。" },
    ],
    recall: [
      ["聚簇索引和二级索引的区别？","聚簇索引按主键组织，叶子存整行，一张表一个；二级索引叶子存索引列 + 主键，查其他列要回表。"],
      ["什么是覆盖索引和索引下推？","覆盖索引：查询的列都在索引里，不回表（Using index）；索引下推：联合索引里不能定位的列在引擎层先过滤，减少回表（Using index condition）。"],
    ],
    task: "① 运行 <code>IndexLookup.java</code>，加一条查询 <code>SELECT id FROM user WHERE name = '张伟'</code>，打印回表次数 ② 给知识库项目的\"我的会话列表\"接口写出现在的 SQL，判断它会不会回表；如果会，设计一个覆盖索引让它不回表，写出建索引语句和改后的 SQL ③ 用 3 句话解释为什么二级索引存主键而不是行地址。",
    ai: "我今天学了聚簇索引、回表、覆盖索引和索引下推。请你出 6 道\"给出表结构和索引，判断这条 SQL 是否回表、回表几次、EXPLAIN 的 Extra 会显示什么\"的题，一次一道，我答完你点评并追问\"怎么改成不回表\"。题目难度逐步加大，最后一道结合 ORDER BY。不要直接给答案。",
  },
  199: {
    goal: "能根据联合索引的排序方式判断一条 WHERE 能用上几列，说出 8 种常见的索引失效场景和原因",
    why: "\"联合索引 (a,b,c)，where a=1 and c=3 能用上吗\"是 MySQL 面试的经典题；慢 SQL 里一大半是索引写了却没用上",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>区分度</td><td>列里不同值的比例，手机号区分度高，性别区分度低</td></tr><tr><td>filesort</td><td>不能按索引顺序取数据，MySQL 额外排一次序，第 200 天详讲</td></tr><tr><td>索引合并</td><td>一条查询同时用两个索引再合并结果，通常不如一个联合索引</td></tr><tr><td>UNION ALL</td><td>把两次查询结果直接拼起来，不去重，比 UNION 快</td></tr><tr><td>全文索引 / ES</td><td>按词搜索文本的索引；ES 即 Elasticsearch，专门的搜索引擎</td></tr><tr><td>utf8 / utf8mb4</td><td>MySQL 的 utf8 每字符最多 3 字节存不了 emoji；utf8mb4 最多 4 字节</td></tr></table>
<p><b>结论</b>：联合索引 <code>(a, b, c)</code> 在 B+ 树里<b>先按 a 排，a 相同再按 b 排，b 相同再按 c 排</b>。所以只有 a 确定了，b 才是有序的；只有 a、b 都是等值，c 才是有序的。这就是<b>最左前缀</b>：从最左列开始连续匹配，遇到缺失、范围、函数就断开。</p>
<p><b>为什么会断</b>：看这组数据在索引里的顺序：</p>
<pre>(1,1,5) (1,2,3) (1,2,9) (1,3,1) (2,1,7) (2,2,2)
a=1 时，b 是 1,2,2,3 有序    → a=1 AND b=2 能定位
不看 a，b 是 1,2,2,3,1,2 无序 → 只有 b=2 没法在树上二分查找
a=1 AND b&gt;1 时，c 是 3,9,1 无序 → c 只能逐条过滤（索引下推）</pre>
<p><b>匹配规则（对照示例代码输出）</b></p>
<table>
<tr><th>WHERE</th><th>用到</th><th>原因</th></tr>
<tr><td>a=1 AND b=2 AND c=3</td><td>a, b, c</td><td>全部等值</td></tr>
<tr><td>c=3 AND b=2 AND a=1</td><td>a, b, c</td><td>优化器会调整顺序，书写顺序无所谓</td></tr>
<tr><td>a=1 AND c=3</td><td>a</td><td>缺 b，c 断开（c 可以用索引下推过滤）</td></tr>
<tr><td>b=2 AND c=3</td><td>无</td><td>缺最左列 a</td></tr>
<tr><td>a=1 AND b&gt;2 AND c=3</td><td>a, b</td><td>b 是范围，后面的 c 无序</td></tr>
<tr><td>a=1 AND b LIKE 'x%'</td><td>a, b</td><td>前缀匹配是一种范围</td></tr>
</table>
<p><b>8 种常见失效场景</b></p>
<table>
<tr><th>场景</th><th>例子</th><th>改法</th></tr>
<tr><td>列上用函数</td><td><code>WHERE DATE(created_at) = '2024-12-01'</code></td><td>改成范围：<code>created_at &gt;= '2024-12-01' AND created_at &lt; '2024-12-02'</code></td></tr>
<tr><td>列上做计算</td><td><code>WHERE id + 1 = 10</code></td><td><code>WHERE id = 9</code></td></tr>
<tr><td>隐式类型转换</td><td>phone 是 VARCHAR，<code>WHERE phone = 13800000000</code></td><td>加引号。MySQL 会把字符串列转成数字比较，等于套了函数</td></tr>
<tr><td>前导模糊</td><td><code>LIKE '%退款%'</code></td><td>改前缀匹配，或用全文索引 / ES</td></tr>
<tr><td>OR 的另一边没索引</td><td><code>WHERE a = 1 OR d = 5</code></td><td>给 d 建索引（走索引合并），或改成 UNION ALL</td></tr>
<tr><td>不满足最左前缀</td><td>只有 b、c 条件</td><td>调整索引列顺序或新建索引</td></tr>
<tr><td>联表字段的字符集或类型不一致</td><td>utf8 关联 utf8mb4、INT 关联 VARCHAR</td><td>统一类型和字符集</td></tr>
<tr><td>优化器认为全表更快</td><td>区分度低（status 只有 0/1）、要回表的行太多</td><td>用覆盖索引，或接受全表扫描</td></tr>
</table>
<p>注意两个"不一定"：<code>!=</code>、<code>NOT IN</code>、<code>IS NOT NULL</code> 不是一定不走索引，取决于优化器估算的成本；<code>IS NULL</code> 可以走索引。反过来，数字列和字符串比较（<code>WHERE id = '9'</code>）不会失效，因为转换发生在常量上，不在列上。MySQL 8.0.13 起还有<b>索引跳跃扫描</b>（Skip Scan）：最左列区分度很低时，只有 b、c 条件也可能用上 (a,b,c)，但不要依赖它。</p>
<p><b>联合索引怎么排列</b>：① 等值条件的列放前面，范围条件的列放后面 ② 同为等值时，区分度高的放前面 ③ 考虑 ORDER BY：<code>WHERE user_id = ? ORDER BY created_at</code> 建 <code>(user_id, created_at)</code>，排序直接用索引顺序，不用 filesort。反过来 <code>WHERE a = 1 AND b &gt; 5 ORDER BY c</code>：b 是范围，满足条件的多个 b 值里 c 各自有序、合起来无序，只能额外排序（EXPLAIN 显示 Using filesort） ④ 考虑覆盖：把要查的列放在最后。</p>
<p><b>和前端对比</b>：像按"省 → 市 → 区"排好序的地址列表：知道省和市能直接跳到那一段；只知道"区"就只能从头翻；知道省、市是"以'广'开头"的范围，区就不连续了。</p>
<p><b>面试这样答：</b>"联合索引 a、b、c 在 B+ 树里先按 a 排，a 相同按 b 排，再按 c 排，所以只有前面的列等值时后面的列才有序，查询要从最左列开始连续匹配。where a=1 and c=3 只能用到 a，c 可以用索引下推过滤；where b=2 用不上；a 等值 b 范围时，c 用不上。常见失效场景有：列上用函数或计算、字符串列和数字比较导致隐式转换、前导模糊、OR 另一边没有索引、联表字段类型不一致，还有优化器判断回表太多而选全表扫描。建联合索引时等值列在前、范围列在后，同时考虑排序和覆盖。"</p>`,
    code: { file: "LeftmostPrefix.java", verified: true, src: "import java.util.*;\n\n// 联合索引 idx_a_b_c(a, b, c) 的最左前缀判断器：给出 WHERE 条件，算出能用上几列、在哪一列断掉、为什么\npublic class LeftmostPrefix {\n    // op：= 等值，> 范围，like 前缀匹配，%like 前导模糊；fn 表示列上套了函数；cast 表示发生了隐式类型转换\n    record Cond(String col, String op, boolean fn, boolean cast) {\n        static Cond eq(String c) { return new Cond(c, \"=\", false, false); }\n    }\n\n    static String check(String sql, List<Cond> where, boolean orWithOtherCol) {\n        if (orWithOtherCol) return sql + \" → 用不上（OR 的另一边列没有索引，只能全表扫描）\";\n        Map<String, Cond> byCol = new HashMap<>();\n        for (Cond c : where) byCol.put(c.col(), c);                 // 优化器会重排条件，书写顺序无所谓\n        List<String> used = new ArrayList<>();\n        String stop = \"三列全用上\";\n        for (String col : List.of(\"a\", \"b\", \"c\")) {\n            Cond c = byCol.get(col);\n            if (c == null) { stop = \"缺少 \" + col + \"，后面的列断开\"; break; }\n            if (c.fn()) { stop = col + \" 上套了函数，索引里存的是原值，没法查\"; break; }\n            if (c.cast()) { stop = col + \" 发生隐式类型转换（等于套了函数）\"; break; }\n            if (c.op().equals(\"%like\")) { stop = col + \" 是前导模糊 '%x'，不知道从哪开始找\"; break; }\n            used.add(col);\n            if (!c.op().equals(\"=\")) { stop = col + \" 是范围查询，后面的列在范围内无序\"; break; }\n        }\n        return sql + \" → 用到 \" + (used.isEmpty() ? \"0 列\" : used) + \"；\" + stop;\n    }\n\n    public static void main(String[] args) {\n        Cond a = Cond.eq(\"a\"), b = Cond.eq(\"b\"), c = Cond.eq(\"c\");\n        System.out.println(check(\"a=1 AND b=2 AND c=3\", List.of(a, b, c), false));\n        System.out.println(check(\"c=3 AND b=2 AND a=1\", List.of(c, b, a), false));\n        System.out.println(check(\"a=1 AND c=3\", List.of(a, c), false));\n        System.out.println(check(\"b=2 AND c=3\", List.of(b, c), false));\n        System.out.println(check(\"a=1 AND b>2 AND c=3\", List.of(a, new Cond(\"b\", \">\", false, false), c), false));\n        System.out.println(check(\"a=1 AND b LIKE 'x%' AND c=3\", List.of(a, new Cond(\"b\", \"like\", false, false), c), false));\n        System.out.println(check(\"a=1 AND b LIKE '%x'\", List.of(a, new Cond(\"b\", \"%like\", false, false)), false));\n        System.out.println(check(\"YEAR(a)=2024\", List.of(new Cond(\"a\", \"=\", true, false)), false));\n        System.out.println(check(\"a=1 AND b=123（b 是 VARCHAR）\", List.of(a, new Cond(\"b\", \"=\", false, true)), false));\n        System.out.println(check(\"a=1 OR d=5\", List.of(a), true));\n    }\n}", run: "java LeftmostPrefix.java", output: "a=1 AND b=2 AND c=3 → 用到 [a, b, c]；三列全用上\nc=3 AND b=2 AND a=1 → 用到 [a, b, c]；三列全用上\na=1 AND c=3 → 用到 [a]；缺少 b，后面的列断开\nb=2 AND c=3 → 用到 0 列；缺少 a，后面的列断开\na=1 AND b>2 AND c=3 → 用到 [a, b]；b 是范围查询，后面的列在范围内无序\na=1 AND b LIKE 'x%' AND c=3 → 用到 [a, b]；b 是范围查询，后面的列在范围内无序\na=1 AND b LIKE '%x' → 用到 [a]；b 是前导模糊 '%x'，不知道从哪开始找\nYEAR(a)=2024 → 用到 0 列；a 上套了函数，索引里存的是原值，没法查\na=1 AND b=123（b 是 VARCHAR） → 用到 [a]；b 发生隐式类型转换（等于套了函数）\na=1 OR d=5 → 用不上（OR 的另一边列没有索引，只能全表扫描）" },
    quiz: [
      { code: "联合索引 (a, b, c)，WHERE a = 1 AND c = 3 能用到索引的哪些列来定位？", opts: ["a, b, c","a 和 c","只有 a，c 可以用索引下推过滤","完全用不上"], ans: 2, explain: "缺了 b，c 在 a=1 的范围里是无序的。" },
      { code: "phone 是 VARCHAR(20) 并有索引，WHERE phone = 13800000000 会怎样？", opts: ["发生隐式类型转换，相当于在列上套了函数，索引失效","正常走索引","报错","只走一半索引"], ans: 0, explain: "字符串列和数字比较时，MySQL 把列的值转成数字再比。" },
      { code: "联合索引 (a, b, c)，WHERE a = 1 AND b > 5 ORDER BY c，会出现什么？", opts: ["完全走索引，没有额外排序","用不上索引","用到 a、b 定位，但 c 在范围内无序，需要 Using filesort","报错"], ans: 2, explain: "b 是范围，c 的顺序被打乱了。" },
      { code: "下面哪个写法不会导致 created_at 上的索引失效？", opts: ["WHERE DATE(created_at) = '2024-12-01'","WHERE YEAR(created_at) = 2024","WHERE created_at >= '2024-12-01' AND created_at < '2024-12-02'","WHERE created_at + 0 = 20241201"], ans: 2, explain: "把函数从列上挪走，改写成范围条件。" },
    ],
    recall: [
      ["什么是最左前缀？为什么？","联合索引先按第一列排，相同再按第二列排；所以只有前面列等值时后面列才有序，查询要从最左列连续匹配，遇到缺失或范围就断开。"],
      ["索引失效的常见场景？","列上函数或计算、隐式类型转换、前导模糊 LIKE、OR 另一边无索引、不满足最左前缀、联表字段类型或字符集不一致、优化器认为全表更快。"],
    ],
    task: "① 运行 <code>LeftmostPrefix.java</code>，再加 3 条：<code>a=1 AND b=2 AND c&gt;3</code>、<code>a IN (1,2) AND b=2</code>（提示：IN 在这里按等值处理）、<code>a=1 AND b=2 AND c LIKE '%x'</code>，先写出你的预测再运行 ② 看知识库项目的 3 条最常用的查询，检查有没有本节的 8 种失效写法，有就记下来，项目日一起改。",
    ai: "我今天学了最左前缀和索引失效。请你给我一张表的建表语句（含 2 个联合索引），然后出 8 条 WHERE 条件，一次一条，让我判断：走哪个索引、用到几列、为什么。我答完你只说对错并追问\"如果改成 xx 呢\"，最后让我自己总结规律。不要直接给答案。",
  },
  200: {
    goal: "能逐个字段读懂 EXPLAIN，用 type、key_len、rows、Extra 判断一条 SQL 慢在哪里，并按\"慢日志 → EXPLAIN → 改写 → 验证\"优化",
    why: "面试问\"你怎么优化慢 SQL\"，面试官要听到具体字段和具体数字；项目日 M29 每条优化都要给出前后的 EXPLAIN",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>派生表</td><td>FROM 后面的子查询结果，MySQL 当成一张临时表</td></tr><tr><td>驱动表 / 被驱动表</td><td>JOIN 时先遍历的是驱动表，拿每行去另一张（被驱动表）里查</td></tr><tr><td>optimizer_trace</td><td>MySQL 开关，打印优化器为什么选这个执行计划</td></tr><tr><td>pt-query-digest</td><td>Percona 的工具，把慢查询日志按 SQL 类型汇总排序</td></tr></table>
<p><b>结论</b>：EXPLAIN 先看 4 个字段：<b>type</b>（怎么找的，至少要到 range）、<b>key / key_len</b>（用了哪个索引、用了几列）、<b>rows × filtered</b>（预计扫多少行）、<b>Extra</b>（有没有 filesort、temporary 这类额外工作）。</p>
<p><b>全部字段</b></p>
<table>
<tr><th>字段</th><th>含义</th></tr>
<tr><td>id / select_type</td><td>第几个 SELECT；SIMPLE、PRIMARY、SUBQUERY、DERIVED（派生表）</td></tr>
<tr><td>table</td><td>访问的表</td></tr>
<tr><td>type</td><td>访问方式，见下表</td></tr>
<tr><td>possible_keys / key</td><td>可能用的索引 / 实际用的索引</td></tr>
<tr><td>key_len</td><td>用到的索引字节数，用来判断联合索引用到了几列</td></tr>
<tr><td>ref</td><td>和索引比较的是常量（const）还是别的表的列</td></tr>
<tr><td>rows</td><td>预计扫描的行数（估算值）</td></tr>
<tr><td>filtered</td><td>扫描的行里预计有百分之多少满足剩下的条件</td></tr>
<tr><td>Extra</td><td>额外信息</td></tr>
</table>
<p><b>type 从好到差</b>：<code>system</code>（表只有一行）&gt; <code>const</code>（主键或唯一索引等值，最多一行）&gt; <code>eq_ref</code>（联表时用被驱动表的主键或唯一索引关联）&gt; <code>ref</code>（普通索引等值）&gt; <code>range</code>（索引范围：&gt;、BETWEEN、IN、LIKE 'x%'）&gt; <code>index</code>（扫描整棵索引树）&gt; <code>ALL</code>（全表扫描）。</p>
<p><b>key_len 怎么算</b>：INT 4、BIGINT 8、DATETIME 5、DATE 3、TINYINT 1；允许 NULL 再加 1；VARCHAR(n) 在 utf8mb4 下是 n × 4 + 2（2 字节存长度）。示例里 <code>idx_user_status_time(user_id BIGINT NOT NULL, status TINYINT NULL, created_at DATETIME NOT NULL)</code>：key_len 8 = 只用了 user_id，10 = 用了前两列，15 = 三列全用。注意 key_len 只统计用来<b>定位查找</b>的列：前两列等值定位后，ORDER BY created_at 直接借用第三列的索引顺序排序，这一列不计入 key_len，所以 key_len=10 也能没有 filesort。</p>
<p><b>Extra 常见值</b></p>
<table>
<tr><th>值</th><th>好坏</th><th>说明</th></tr>
<tr><td>Using index</td><td>好</td><td>覆盖索引，不回表</td></tr>
<tr><td>Using index condition</td><td>好</td><td>索引下推</td></tr>
<tr><td>Using where</td><td>中性</td><td>Server 层还要再过滤</td></tr>
<tr><td>Backward index scan</td><td>好</td><td>MySQL 8.0 倒序读索引，ORDER BY DESC 不用排序</td></tr>
<tr><td>Using filesort</td><td>注意</td><td>不能用索引顺序，要额外排序，数据多时很慢</td></tr>
<tr><td>Using temporary</td><td>注意</td><td>用了临时表，常见于 GROUP BY、DISTINCT</td></tr>
<tr><td>Using join buffer</td><td>注意</td><td>联表的关联列没有索引</td></tr>
</table>
<p><b>看真实执行</b>：EXPLAIN 只是估算，MySQL 8.0.18 起用 <code>EXPLAIN ANALYZE</code> 会真的执行，给出每一步的实际行数和耗时；<code>EXPLAIN FORMAT=JSON</code> 能看到成本；还想知道优化器为什么不选某个索引，用 <code>optimizer_trace</code>。</p>
<pre>EXPLAIN ANALYZE
SELECT id, title FROM conversation WHERE user_id = 42 AND status = 1
ORDER BY created_at DESC LIMIT 20;
-- -&gt; Limit: 20 row(s)  (actual time=0.05..0.09 rows=20 loops=1)
--    -&gt; Index lookup on conversation using idx_user_status_time (user_id=42, status=1) (reverse) ...</pre>
<p><b>慢 SQL 优化流程</b>：① 开慢查询日志（<code>slow_query_log=ON</code>，<code>long_query_time=0.5</code>）② 用 <code>pt-query-digest</code> 或 <code>mysqldumpslow</code> 按总耗时排序 ③ 对排第一的 SQL 做 EXPLAIN ④ 改写或建索引 ⑤ 用同样的参数再跑，记录前后耗时和 EXPLAIN。常见改法：建合适的联合索引让 WHERE + ORDER BY 都走索引；去掉 SELECT * 做覆盖；把列上的函数挪走；联表时小表驱动大表、关联列加索引；大 SQL 拆成几个小查询；深分页改游标（明天讲）。</p>
<p><b>和前端对比</b>：EXPLAIN 像 Chrome 的 Performance 面板加 Lighthouse 诊断：type 是总评分，rows 是"扫了多少"，Extra 是诊断建议。EXPLAIN ANALYZE 就是真的录一次 Performance。</p>
<p><b>面试这样答：</b>"我先开慢查询日志，用 pt-query-digest 按总耗时找出最值得优化的 SQL，再看 EXPLAIN。主要看 type 至少要到 range，ALL 和 index 要警惕；看 key 和 key_len 判断用了哪个索引、联合索引用到了几列；看 rows 乘 filtered 估算扫描量；看 Extra 有没有 Using filesort、Using temporary。比如会话列表原来只有 user_id 索引，EXPLAIN 是 ref 但有 filesort，扫 5000 行；建了 user_id、status、created_at 的联合索引后，key_len 显示用了前两列，排序走索引倒序扫描，扫描行数降到 500。MySQL 8 还会用 EXPLAIN ANALYZE 看实际耗时。"</p>`,
    code: { file: "ExplainReader.java", verified: true, src: "import java.util.*;\n\n// 读 EXPLAIN 的小工具：按 type 排好坏、用 key_len 反推用了联合索引的几列、看 Extra 里的危险信号，给出优化建议\npublic class ExplainReader {\n    record Plan(String sql, String type, String key, int keyLen, int rows, int filtered, String extra) {}\n\n    // type 从好到差；一般要求至少到 range，最好 ref\n    static final List<String> TYPES = List.of(\"system\", \"const\", \"eq_ref\", \"ref\", \"range\", \"index\", \"ALL\");\n\n    // 联合索引 idx_user_status_time(user_id BIGINT NOT NULL, status TINYINT 可为 NULL, created_at DATETIME NOT NULL)\n    // key_len：BIGINT 8；TINYINT 1 + NULL 标记 1 = 2；DATETIME 5 → 累加值对应用到的列\n    static String usedCols(int keyLen) {\n        return switch (keyLen) {\n            case 8 -> \"user_id\";\n            case 10 -> \"user_id, status\";\n            case 15 -> \"user_id, status, created_at\";\n            default -> \"-\";\n        };\n    }\n\n    static void read(Plan p) {\n        System.out.println(\"SQL：\" + p.sql());\n        int rank = TYPES.indexOf(p.type());\n        System.out.println(\"  type=\" + p.type() + \"（第 \" + (rank + 1) + \"/7 档\" + (rank >= 5 ? \"，太差\" : \"\") + \"）\"\n                + \" key=\" + p.key() + \" 用到列=\" + usedCols(p.keyLen()));\n        System.out.println(\"  预估扫描 \" + p.rows() + \" 行，过滤后约 \" + p.rows() * p.filtered() / 100 + \" 行进入下一步\");\n        List<String> advice = new ArrayList<>();\n        if (p.type().equals(\"ALL\")) advice.add(p.sql().matches(\".*[A-Z]+\\\\(\\\\w+\\\\).*\")\n                ? \"全表扫描：列上套了函数，改成 created_at >= '2024-12-01' AND created_at < '2024-12-02'，并给 created_at 单独建索引\"\n                : \"全表扫描：给 WHERE 条件列建索引\");\n        if (p.extra().contains(\"Using filesort\")) advice.add(\"额外排序：把 ORDER BY 的列接到联合索引后面\");\n        if (p.extra().contains(\"Using temporary\")) advice.add(\"用了临时表：GROUP BY 的列建索引或改写 SQL\");\n        if (p.extra().contains(\"Using index condition\")) advice.add(\"索引下推生效（不是问题）\");\n        if (p.extra().contains(\"Using index\") && !p.extra().contains(\"condition\")) advice.add(\"覆盖索引，不回表（好）\");\n        System.out.println(\"  Extra=\" + p.extra() + \" → \" + (advice.isEmpty() ? \"无明显问题\" : String.join(\"；\", advice)));\n    }\n\n    public static void main(String[] args) {\n        // 同一条\"查某用户最近的已完成会话\"，优化前后的 EXPLAIN（固定样本，表里 100 万行）\n        read(new Plan(\"WHERE user_id=42 AND status=1 ORDER BY created_at DESC LIMIT 20（只有 idx_user）\",\n                \"ref\", \"idx_user\", 8, 5000, 10, \"Using where; Using filesort\"));\n        read(new Plan(\"同上，建了 idx_user_status_time 之后\", \"ref\", \"idx_user_status_time\", 10, 500, 100, \"Backward index scan\"));\n        read(new Plan(\"WHERE DATE(created_at)='2024-12-01'\", \"ALL\", \"NULL\", 0, 998000, 100, \"Using where\"));\n        read(new Plan(\"SELECT user_id, status FROM t WHERE user_id IN (1,2,3)\", \"range\", \"idx_user_status_time\", 8, 1500, 100, \"Using where; Using index\"));\n    }\n}", run: "java ExplainReader.java", output: "SQL：WHERE user_id=42 AND status=1 ORDER BY created_at DESC LIMIT 20（只有 idx_user）\n  type=ref（第 4/7 档） key=idx_user 用到列=user_id\n  预估扫描 5000 行，过滤后约 500 行进入下一步\n  Extra=Using where; Using filesort → 额外排序：把 ORDER BY 的列接到联合索引后面\nSQL：同上，建了 idx_user_status_time 之后\n  type=ref（第 4/7 档） key=idx_user_status_time 用到列=user_id, status\n  预估扫描 500 行，过滤后约 500 行进入下一步\n  Extra=Backward index scan → 无明显问题\nSQL：WHERE DATE(created_at)='2024-12-01'\n  type=ALL（第 7/7 档，太差） key=NULL 用到列=-\n  预估扫描 998000 行，过滤后约 998000 行进入下一步\n  Extra=Using where → 全表扫描：列上套了函数，改成 created_at >= '2024-12-01' AND created_at < '2024-12-02'，并给 created_at 单独建索引\nSQL：SELECT user_id, status FROM t WHERE user_id IN (1,2,3)\n  type=range（第 5/7 档） key=idx_user_status_time 用到列=user_id\n  预估扫描 1500 行，过滤后约 1500 行进入下一步\n  Extra=Using where; Using index → 覆盖索引，不回表（好）" },
    quiz: [
      { code: "EXPLAIN 的 type 从好到差，下面顺序正确的是？", opts: ["ALL > index > range > ref > const","const > ref > range > index > ALL","ref > const > ALL > range > index","index > range > ref > const > ALL"], ans: 1, explain: "完整顺序：system > const > eq_ref > ref > range > index > ALL。" },
      { code: "联合索引 (user_id BIGINT NOT NULL, status TINYINT NULL, created_at DATETIME NOT NULL)，EXPLAIN 的 key_len = 10，说明用到了？", opts: ["只有 user_id","三列全部","无法判断","user_id 和 status"], ans: 3, explain: "8（BIGINT）+ 1（TINYINT）+ 1（可为 NULL）= 10。" },
      { code: "Extra 出现 Using filesort，说明？", opts: ["用了文件存储引擎","用了覆盖索引","结果不能直接按索引顺序返回，需要额外排序","查询被缓存了"], ans: 2, explain: "通常把 ORDER BY 的列接到联合索引的等值列后面来消除。" },
      { code: "EXPLAIN 和 EXPLAIN ANALYZE 的区别？", opts: ["EXPLAIN 只估算执行计划；EXPLAIN ANALYZE（8.0.18+）会真正执行，给出实际行数和耗时","没有区别","EXPLAIN ANALYZE 不会执行 SQL","EXPLAIN ANALYZE 只能用于 UPDATE"], ans: 0, explain: "因为会真的执行，别对 DELETE / UPDATE 在生产上随便用。" },
    ],
    recall: [
      ["EXPLAIN 重点看哪几个字段？","type（至少 range）、key 和 key_len（用了哪个索引、几列）、rows × filtered（预计扫描量）、Extra（Using filesort / temporary 要警惕，Using index 是覆盖）。"],
      ["慢 SQL 的优化流程？","开慢日志 → pt-query-digest 按总耗时排序 → EXPLAIN 分析 → 建联合索引 / 覆盖索引 / 改写 SQL → 同参数复测，记录前后耗时和 EXPLAIN。"],
    ],
    task: "① 运行 <code>ExplainReader.java</code>，加一条你自己构造的 EXPLAIN 样本（type=index、Extra 含 Using temporary），让程序输出建议 ② 算出 <code>VARCHAR(50) NOT NULL</code>（utf8mb4）和 <code>INT NULL</code> 组成的联合索引，两列都用上时 key_len 是多少 ③ 在本地的知识库数据库对\"会话列表\"SQL 执行 <code>EXPLAIN</code>，把结果抄下来逐字段解释（不要在生产库上做）。",
    ai: "我今天学了 EXPLAIN 和慢 SQL 优化。我会贴几条 SQL、表结构和 EXPLAIN 结果。请你像 DBA 一样，先问我：这条 SQL 慢在哪、你从哪个字段看出来的；我回答后你再追问\"你打算怎么改、改完 EXPLAIN 预计会变成什么样\"。只点评和提示，不要直接给出索引方案。",
  },
  201: {
    goal: "能算出 LIMIT 大偏移量时 MySQL 实际扫描和回表的行数，用游标分页和延迟关联两种方法优化，并说清各自的限制",
    why: "\"LIMIT 1000000, 20 为什么慢、怎么优化\"是 MySQL 必考场景题；项目里会话列表、消息列表都会遇到深分页，M29 要求至少优化一条",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>B+ 树</td><td>InnoDB 组织索引的多叉树，矮胖、叶子相连，见第 197 天</td></tr><tr><td>二级索引</td><td>主键以外的索引，叶子存"索引列 + 主键"，见第 198 天</td></tr><tr><td>回表</td><td>从二级索引拿到主键，再回主键索引取整行，见第 198 天</td></tr><tr><td>覆盖索引</td><td>要查的列都在二级索引里，不用回表，见第 198 天</td></tr></table>
<p><b>结论</b>：<code>LIMIT 900000, 20</code> 不是"跳到第 900000 行"，而是<b>读出 900020 行、扔掉前 900000 行</b>。如果是 SELECT * 走二级索引，被扔掉的行也都回表了。优化思路就是<b>不读要扔掉的行</b>：游标分页直接从上一页的位置开始；延迟关联先只在索引里跳过，再回表 20 行。</p>
<p><b>为什么慢（对照示例代码）</b>：MySQL 的 LIMIT 在 Server 层执行，存储引擎不知道哪些行会被扔掉，只能一条条读给 Server。示例里翻到第 9001 页：</p>
<table>
<tr><th>写法</th><th>扫描索引</th><th>回表</th></tr>
<tr><td>LIMIT 90000, 10</td><td>90010</td><td>90010</td></tr>
<tr><td>延迟关联</td><td>90010</td><td>10</td></tr>
<tr><td>游标分页</td><td>10</td><td>10</td></tr>
</table>
<p><b>方案 1：游标分页（推荐，也叫 keyset / seek 分页）</b></p>
<pre>-- 第一页
SELECT id, title, created_at FROM conversation WHERE user_id = 42 ORDER BY id DESC LIMIT 20;
-- 下一页：带上上一页最后一条的 id
SELECT id, title, created_at FROM conversation WHERE user_id = 42 AND id &lt; 10001 ORDER BY id DESC LIMIT 20;

-- 按非唯一列（如 created_at）排序时，要加主键做第二排序键，否则同一时间的数据会丢或重复
SELECT id, title, created_at FROM conversation
WHERE user_id = 42 AND (created_at &lt; ? OR (created_at = ? AND id &lt; ?))
ORDER BY created_at DESC, id DESC LIMIT 20;      -- 索引：(user_id, created_at, id)</pre>
<p>优点：每页耗时一样，和翻到第几页无关；翻页途中插入新数据<b>不会重复也不会漏</b>（示例最后一行：OFFSET 写法第 2 页又出现了 99998）。限制：<b>不能跳页</b>，只能上一页、下一页，适合无限滚动、聊天记录、Feed 流。</p>
<p><b>方案 2：延迟关联（必须支持跳页时）</b></p>
<pre>SELECT c.* FROM conversation c
JOIN (SELECT id FROM conversation WHERE user_id = 42 ORDER BY id DESC LIMIT 900000, 20) t ON c.id = t.id;</pre>
<p>子查询只查 id，走覆盖索引，不回表；跳过的 90 万行只在索引里扫一遍，最后只回表 20 次。仍然要扫 90 万条索引，偏移越大越慢，只是比原来快很多。</p>
<p><b>方案 3：业务上限制</b>：搜索引擎和电商只让翻到第 100 页左右；超过就提示"请缩小搜索范围"。数据在 ES 里时，用 <code>search_after</code>（同样是游标思路），不要用很大的 from + size。</p>
<p><b>另一个坑：COUNT(*) 也慢</b>。分页组件要显示总页数时，<code>SELECT COUNT(*)</code> 也要扫整个索引。办法：不显示精确总数（"1000+"），或用 Redis 维护计数，或只在第一页查一次。</p>
<p><b>接口怎么设计</b>：</p>
<pre>GET /api/conversations?limit=20&amp;cursor=eyJpZCI6MTAwMDF9
→ { "items": [...], "nextCursor": "eyJpZCI6OTk4MX0", "hasMore": true }</pre>
<p>cursor 用 Base64 包一层 JSON（如 <code>{"id":10001}</code>），前端不用关心里面是什么，以后排序字段变了也不用改接口。</p>
<p><b>和前端对比</b>：你一定用过：GraphQL Relay 的 <code>after: cursor</code>、无限滚动的"加载更多"，React Query 的 <code>useInfiniteQuery</code> 用 <code>getNextPageParam</code> 返回 nextCursor，都是游标分页。后端今天学的是它为什么快。</p>
<p><b>面试这样答：</b>"LIMIT 大偏移慢，是因为 MySQL 要先读出 offset 加 size 行再扔掉前面的，SELECT * 走二级索引的话被扔掉的行也都回表了。优化首选游标分页：记住上一页最后一条的排序键，下一页用 where id 小于它再 limit，直接在 B+ 树上定位，每页耗时一样，翻页时有新数据插入也不会重复，缺点是不能跳页；按时间这类不唯一的列排序时，要加主键当第二排序键。必须跳页时用延迟关联：子查询用覆盖索引只查 id 并做分页，再关联回表，回表次数从几十万降到 20。业务上也会限制最大页数，总数用估算或缓存。"</p>`,
    code: { file: "DeepPaging.java", verified: true, src: "import java.util.*;\n\n// 深分页三种写法对比：数一数每种写法扫了多少条索引、回表多少次；再演示翻页时插入新数据，OFFSET 会重复而游标不会\npublic class DeepPaging {\n    static final int N = 100_000;                     // 用户 42 有 10 万条会话，走 idx_user_id（叶子按 user_id, id 有序）\n    static int scanned, lookups;\n\n    // ① SELECT * FROM conv WHERE user_id=42 ORDER BY id DESC LIMIT offset, size：前 offset 条也要读出来再扔掉\n    static List<Integer> offsetPage(List<Integer> ids, int offset, int size) {\n        List<Integer> page = new ArrayList<>();\n        for (int i = 0; i < ids.size() && page.size() < size; i++) {\n            scanned++;\n            lookups++;                                // SELECT * 要整行：引擎层每条都回表，Server 层再丢弃前 offset 条\n            if (i >= offset) page.add(ids.get(i));\n        }\n        return page;\n    }\n\n    // ② 延迟关联：子查询只在覆盖索引里跳过 offset 条拿到 id，再用这 size 个 id 回表\n    static List<Integer> deferredJoin(List<Integer> ids, int offset, int size) {\n        List<Integer> page = new ArrayList<>();\n        for (int i = 0; i < ids.size() && page.size() < size; i++) { scanned++; if (i >= offset) page.add(ids.get(i)); }\n        lookups += page.size();\n        return page;\n    }\n\n    // ③ 游标分页：WHERE user_id=42 AND id < 上一页最后的 id ORDER BY id DESC LIMIT size，B+ 树直接定位，不跳过任何行\n    static List<Integer> cursorPage(TreeSet<Integer> ids, int lastId, int size) {\n        List<Integer> page = new ArrayList<>();\n        for (int id : ids.headSet(lastId, false).descendingSet()) { if (page.size() == size) break; scanned++; lookups++; page.add(id); }\n        return page;\n    }\n\n    static void report(String name, List<Integer> page) {\n        System.out.println(name + \"：第一条=\" + page.get(0) + \" 扫描索引=\" + scanned + \" 回表=\" + lookups);\n        scanned = 0; lookups = 0;\n    }\n\n    public static void main(String[] args) {\n        List<Integer> desc = new ArrayList<>();\n        for (int id = N; id >= 1; id--) desc.add(id);\n        TreeSet<Integer> tree = new TreeSet<>(desc);\n\n        // 翻到第 9001 页（每页 10 条）\n        report(\"OFFSET\", offsetPage(desc, 90_000, 10));\n        report(\"延迟关联\", deferredJoin(desc, 90_000, 10));\n        report(\"游标\", cursorPage(tree, 10_001, 10));   // 上一页最后一条 id = 10001\n\n        // 用户看完第 1 页，这时来了一条新会话 id=100001，再翻第 2 页\n        List<Integer> p1 = offsetPage(desc, 0, 3);\n        desc.add(0, N + 1);\n        tree.add(N + 1);\n        List<Integer> p2Offset = offsetPage(desc, 3, 3);\n        List<Integer> p2Cursor = cursorPage(tree, p1.get(p1.size() - 1), 3);\n        System.out.println(\"第 1 页 \" + p1 + \" → 插入新数据后第 2 页：OFFSET \" + p2Offset + \"（\" + p1.get(2) + \" 重复了），游标 \" + p2Cursor);\n    }\n}", run: "java DeepPaging.java", output: "OFFSET：第一条=10000 扫描索引=90010 回表=90010\n延迟关联：第一条=10000 扫描索引=90010 回表=10\n游标：第一条=10000 扫描索引=10 回表=10\n第 1 页 [100000, 99999, 99998] → 插入新数据后第 2 页：OFFSET [99998, 99997, 99996]（99998 重复了），游标 [99997, 99996, 99995]" },
    quiz: [
      { code: "SELECT * FROM t WHERE user_id = 42 ORDER BY id DESC LIMIT 100000, 10 走 idx_user_id，大约要回表多少次？", opts: ["10 次","100000 次","0 次","100010 次"], ans: 3, explain: "被扔掉的 100000 行也要回表拿整行，之后才在 Server 层丢弃。" },
      { code: "游标分页最大的限制是？", opts: ["不能排序","不能直接跳到第 N 页，只能一页页往后翻","必须用 UUID 主键","只能查 10 条"], ans: 1, explain: "所以适合无限滚动和聊天记录，不适合要跳页的后台表格。" },
      { code: "按 created_at 排序做游标分页，只用 WHERE created_at < 上一页最后的时间，会有什么问题？", opts: ["同一时刻有多条数据时，会漏掉或重复，要加主键作为第二排序键","没有问题","SQL 报错","不能走索引"], ans: 0, explain: "条件改成 created_at < ? OR (created_at = ? AND id < ?)，索引 (user_id, created_at, id)。" },
      { code: "延迟关联为什么比直接 LIMIT 大偏移快？", opts: ["不扫描任何行","用了缓存","子查询只在覆盖索引里跳过偏移量、拿到 id，不回表；最后只回表 size 行","它会并行执行"], ans: 2, explain: "它仍然要扫过偏移量那么多条索引，只是省掉了回表。" },
    ],
    recall: [
      ["LIMIT 大偏移为什么慢？","要读出 offset + size 行再扔掉前 offset 行，走二级索引时被扔的行也都回表了。"],
      ["深分页怎么优化？","首选游标分页（where id < 上一页最后 id，不能跳页）；要跳页用延迟关联（子查询覆盖索引查 id 再回表）；业务上限制最大页数，总数用估算或缓存。"],
    ],
    task: "① 运行 <code>DeepPaging.java</code>，把偏移量改成 99990 再跑，观察三种写法扫描数的变化 ② 给知识库项目设计\"会话列表\"的游标分页接口：写出请求参数、返回结构、SQL 和需要的索引 ③ 写一句话解释：为什么 OFFSET 分页翻页时会出现重复数据。",
    ai: "我今天学了深分页优化。请扮演面试官，从\"LIMIT 1000000, 20 为什么慢\"开始问，追问方向：回表次数、游标分页怎么写、按时间排序有重复时间怎么办、要支持跳页怎么办、COUNT 总数怎么处理、ES 里怎么分页。一次一个问题，我答完你指出遗漏并继续追问，不要直接给答案。",
  },
  202: {
    goal: "项目日 M29：给知识库造 100 万条测试数据，找出 3 条慢查询，用 EXPLAIN 优化并记录前后耗时，其中至少一条是深分页或回表问题",
    why: "\"会话列表深分页从几秒优化到几毫秒\"是面试里最好讲的数据库案例，有前后 EXPLAIN 和数字，比背索引原理有说服力",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>递归 CTE</td><td>WITH RECURSIVE 写的查询，自己引用自己，用来查树形数据</td></tr><tr><td>EXPLAIN ANALYZE</td><td>真的执行一遍 SQL，报告每一步实际耗时和行数</td></tr><tr><td>type / rows</td><td>EXPLAIN 字段：type 是访问方式，rows 是预计扫描行数，见第 200 天</td></tr><tr><td>Online DDL</td><td>改表结构时不长时间锁表，业务可以继续读写</td></tr><tr><td>gh-ost</td><td>GitHub 开源的在线改表工具：建影子表同步数据后切换</td></tr><tr><td>ngram</td><td>把中文按固定长度切词的全文索引分词器</td></tr><tr><td>Buffer Pool</td><td>InnoDB 在内存里缓存数据页的区域，见第 197 天</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>。目标：本地造数据 → 开慢日志 → 找出 3 条慢查询 → 每条给出优化前后的 EXPLAIN 和耗时 → 写进 README。<b>全部在本地或测试库做，不碰生产库。</b></p>
<p><b>第 1 步：造 100 万条数据（30 分钟）</b>。用 MySQL 8 的递归 CTE 一次生成（默认递归深度只有 1000，要先调大），或者写脚本批量插入（每批 1000 条）：</p>
<pre>SET SESSION cte_max_recursion_depth = 1000000;
INSERT INTO message (conversation_id, user_id, role, content, created_at)
WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n &lt; 1000000)
SELECT n % 50000 + 1, n % 2000 + 1, IF(n % 2 = 0, 'user', 'assistant'),
       CONCAT('测试消息 ', n), NOW() - INTERVAL (1000000 - n) SECOND
FROM seq;</pre>
<p>坑：数据分布要像真的，比如少数用户有大量会话，否则 EXPLAIN 的结果和线上差别很大。造完执行 <code>ANALYZE TABLE message;</code> 更新统计信息。</p>
<p><b>第 2 步：开慢查询日志（10 分钟）</b></p>
<pre>SET GLOBAL slow_query_log = ON;
SET GLOBAL long_query_time = 0.5;          -- 超过 0.5 秒记录
SHOW VARIABLES LIKE 'slow_query_log_file'; -- 日志文件位置</pre>
<p><b>第 3 步：跑业务找出慢查询（20 分钟）</b>。用前端把会话列表翻到很后面、打开管理后台的统计页、做一次文档搜索，然后用 <code>pt-query-digest slow.log</code> 按总耗时排序（示例代码模拟了它的原理：把常量换成 ?，同类 SQL 合并统计）。建议的 3 个目标：</p>
<table>
<tr><th>场景</th><th>问题</th><th>优化方向</th></tr>
<tr><td>会话 / 消息列表翻到很后面</td><td>LIMIT 大偏移 + SELECT * 回表</td><td>游标分页 + 覆盖索引</td></tr>
<tr><td>管理后台按天统计消息数</td><td><code>DATE(created_at) = ?</code> 函数导致全表扫描</td><td>改范围条件 + 给 created_at 建索引</td></tr>
<tr><td>文档标题搜索</td><td><code>LIKE '%退款%'</code> 前导模糊</td><td>FULLTEXT 索引（WITH PARSER ngram）或 ES</td></tr>
</table>
<p><b>第 4 步：记录优化前（20 分钟）</b>。每条 SQL 保存 <code>EXPLAIN</code> 和 <code>EXPLAIN ANALYZE</code> 的结果。耗时取 5 次的中位数，第一次往往要从磁盘读页，比后面慢很多，要么都算预热后的，要么说明清楚。MySQL 8.0 已经删除了查询缓存，不需要 SQL_NO_CACHE。</p>
<p><b>第 5 步：逐条优化（50 分钟）</b></p>
<pre>-- ① 深分页：建索引，改游标
ALTER TABLE conversation ADD INDEX idx_user_updated (user_id, updated_at, id);
SELECT id, title, updated_at FROM conversation
WHERE user_id = ? AND (updated_at &lt; ? OR (updated_at = ? AND id &lt; ?))
ORDER BY updated_at DESC, id DESC LIMIT 20;
-- ② 函数改范围
ALTER TABLE message ADD INDEX idx_created_at (created_at);
SELECT COUNT(*) FROM message WHERE created_at &gt;= '2024-12-01' AND created_at &lt; '2024-12-02';
-- ③ 全文索引
ALTER TABLE document ADD FULLTEXT INDEX ft_title (title) WITH PARSER ngram;
SELECT id, title FROM document WHERE kb_id = ? AND MATCH(title) AGAINST('退款' IN BOOLEAN MODE);</pre>
<p>坑：线上大表加索引要用 Online DDL（<code>ALGORITHM=INPLACE, LOCK=NONE</code>）或 gh-ost、pt-online-schema-change，并避开高峰。今天在本地，可以直接加。</p>
<p><b>第 6 步：改接口（30 分钟）</b>。会话列表接口改成 <code>?limit=20&amp;cursor=...</code>，返回 <code>nextCursor</code>；前端改成"加载更多"或无限滚动（React Query 的 <code>useInfiniteQuery</code>）。</p>
<p><b>第 7 步：写结果（20 分钟）</b>。README 里加一张表：SQL、优化前 type / rows / 耗时、改了什么、优化后 type / rows / 耗时。这张表就是面试时的数据。</p>`,
    code: { file: "SlowLogDigest.java", verified: true, src: "import java.util.*;\nimport java.util.regex.*;\n\n// 慢查询日志汇总（pt-query-digest 的原理）：把 SQL 里的常量换成 ?，同一类 SQL 归成一个\"指纹\"，按总耗时排序\npublic class SlowLogDigest {\n    // 固定的慢日志样本（slow_query_log=ON，long_query_time=0.5）：每条两行，统计行 + SQL\n    static final String LOG = \"\"\"\n            # Query_time: 2.310  Rows_sent: 20  Rows_examined: 900020\n            SELECT * FROM conversation WHERE user_id = 42 ORDER BY id DESC LIMIT 900000, 20;\n            # Query_time: 0.820  Rows_sent: 1  Rows_examined: 1000000\n            SELECT COUNT(*) FROM message WHERE DATE(created_at) = '2024-12-01';\n            # Query_time: 2.050  Rows_sent: 20  Rows_examined: 800020\n            SELECT * FROM conversation WHERE user_id = 7 ORDER BY id DESC LIMIT 800000, 20;\n            # Query_time: 0.910  Rows_sent: 1  Rows_examined: 1000000\n            SELECT COUNT(*) FROM message WHERE DATE(created_at) = '2024-12-02';\n            # Query_time: 0.650  Rows_sent: 35  Rows_examined: 520000\n            SELECT id, title FROM document WHERE kb_id = 3 AND title LIKE '%退款%';\n            \"\"\";\n\n    static String fingerprint(String sql) {\n        return sql.replaceAll(\"'[^']*'\", \"?\")          // 字符串常量\n                .replaceAll(\"\\\\b\\\\d+\\\\b\", \"?\")         // 数字常量\n                .replaceAll(\"\\\\s+\", \" \").replace(\";\", \"\").trim();\n    }\n\n    public static void main(String[] args) {\n        Pattern stat = Pattern.compile(\"Query_time: ([\\\\d.]+)\\\\s+Rows_sent: (\\\\d+)\\\\s+Rows_examined: (\\\\d+)\");\n        Map<String, double[]> agg = new LinkedHashMap<>();   // 指纹 → [次数, 总耗时, 总返回行, 总扫描行]\n        String[] lines = LOG.strip().split(\"\\n\");\n        for (int i = 0; i + 1 < lines.length; i += 2) {\n            Matcher m = stat.matcher(lines[i]);\n            if (!m.find()) continue;\n            double[] a = agg.computeIfAbsent(fingerprint(lines[i + 1]), k -> new double[4]);\n            a[0]++;\n            a[1] += Double.parseDouble(m.group(1));\n            a[2] += Long.parseLong(m.group(2));\n            a[3] += Long.parseLong(m.group(3));\n        }\n        List<Map.Entry<String, double[]>> top = new ArrayList<>(agg.entrySet());\n        top.sort((x, y) -> Double.compare(y.getValue()[1], x.getValue()[1]));\n        int rank = 1;\n        for (var e : top) {\n            double[] a = e.getValue();\n            long ratio = Math.round(a[3] / a[2]);           // 扫描行 / 返回行：越大说明白干的活越多\n            System.out.printf(Locale.ROOT, \"#%d 总耗时 %.2fs 次数 %.0f 扫描/返回 = %d : 1%n   %s%n\", rank++, a[1], a[0], ratio, e.getKey());\n        }\n        System.out.println(\"优化顺序：先做总耗时最高的，不是单次最慢的\");\n    }\n}", run: "java SlowLogDigest.java", output: "#1 总耗时 4.36s 次数 2 扫描/返回 = 42501 : 1\n   SELECT * FROM conversation WHERE user_id = ? ORDER BY id DESC LIMIT ?, ?\n#2 总耗时 1.73s 次数 2 扫描/返回 = 1000000 : 1\n   SELECT COUNT(*) FROM message WHERE DATE(created_at) = ?\n#3 总耗时 0.65s 次数 1 扫描/返回 = 14857 : 1\n   SELECT id, title FROM document WHERE kb_id = ? AND title LIKE ?\n优化顺序：先做总耗时最高的，不是单次最慢的" },
    quiz: [
      { code: "pt-query-digest 把 \"WHERE user_id = 42\" 和 \"WHERE user_id = 7\" 归成同一类，靠的是？", opts: ["按执行时间","SQL 指纹：把常量替换成 ? 后再分组","按表名","按客户端 IP"], ans: 1, explain: "示例代码的 fingerprint 方法就是这个原理。" },
      { code: "慢查询优化应该先做哪一条？", opts: ["单次最慢的","最短的 SQL","最新出现的","总耗时（次数 × 平均耗时）最高的"], ans: 3, explain: "一条 0.1 秒但每秒执行 1000 次的 SQL，比一条每天跑一次的 10 秒 SQL 影响大得多。" },
      { code: "MySQL 8.0 下测 SQL 耗时，第一次 2 秒，后面 4 次都是 50ms，原因最可能是？", opts: ["查询缓存","网络抖动","第一次要从磁盘读页进 Buffer Pool，后面直接命中内存","SQL 被改写了"], ans: 2, explain: "MySQL 8.0 已删除查询缓存。记录耗时要说明是冷数据还是热数据。" },
    ],
    recall: [
      ["讲一下你的慢 SQL 优化案例（项目版）","会话列表翻页用 LIMIT 大偏移 + SELECT *，EXPLAIN 扫几十万行并回表；改成 (user_id, updated_at, id) 索引 + 游标分页 + 只查需要的列，扫描行数降到 20，耗时从秒级降到毫秒级。"],
      ["慢 SQL 优化的数据怎么记录才可信？","同样的数据量和参数，保存优化前后的 EXPLAIN 和 EXPLAIN ANALYZE，耗时取多次中位数并说明是否预热。"],
    ],
    task: "① 按第 1～7 步完成：100 万数据、慢日志、3 条慢查询的优化 ② 提交：README 里的前后对比表（每条含 EXPLAIN 的 type、key、rows、Extra 和耗时）、建索引的迁移脚本（放进 Flyway 的 migration）、改成游标分页后的接口和前端代码 ③ 至少一条涉及深分页或回表。④ 到\"项目\"页填写仓库链接，勾选 M29 的验收标准。",
    ai: "我给知识库项目做了慢 SQL 优化，下面是 3 条 SQL 的优化前后 EXPLAIN、耗时和新建的索引（粘贴）。请你按资深 DBA 的标准审查：数据是否可信（数据量、预热、取值方式）、索引是否多余或可以合并、游标分页有没有重复和遗漏的风险、线上加索引的风险。只提问题和追问，不要直接给我改好的方案。",
  },
  203: {
    goal: "闭卷复盘第 29 周：能从\"一条 SELECT 在 InnoDB 里怎么找到数据\"讲到索引设计和慢 SQL 优化，连续回答面试官的追问",
    why: "MySQL 索引题面试官最爱一路追问：B+ 树 → 回表 → 最左前缀 → EXPLAIN → 深分页；下周学事务、MVCC 和锁之前，这条线要先讲顺",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先不要翻笔记</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷画出：一棵 3 层 B+ 树（标出非叶子页存什么、叶子页存什么、叶子链表）；一棵二级索引指向聚簇索引的回表过程；写出 type 的 7 个等级。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 197～201 天和项目日的 README 对比表，找出漏掉的点。</li>
<li><b>40 分钟</b>：到"面试"页选 <b>数据库与中间件</b> 做一轮模拟面试，要求只问 MySQL 索引；再选 <b>项目深挖</b>，讲 M29 的慢 SQL 优化，让面试官追问数据和取舍。</li>
<li><b>10 分钟</b>：错题记进错题本，规划下周（事务、MVCC、锁、日志）。</li>
</ol>
<p><b>本周知识地图：一条 SELECT 怎么找到数据</b></p>
<table>
<tr><th>环节</th><th>必须能讲出的点</th><th>来自</th></tr>
<tr><td>数据存在哪</td><td>16KB 页、Buffer Pool 和冷热 LRU、B+ 树为什么矮、3 层约 2000 万行、自增主键和页分裂</td><td>第 197 天</td></tr>
<tr><td>按什么找</td><td>聚簇索引存整行、二级索引存主键、回表、覆盖索引、索引下推</td><td>第 198 天</td></tr>
<tr><td>索引用不用得上</td><td>联合索引排序方式、最左前缀、范围断开、8 种失效场景、联合索引列顺序</td><td>第 199 天</td></tr>
<tr><td>怎么验证</td><td>type 七级、key_len 计算、rows × filtered、Extra、EXPLAIN ANALYZE、慢日志流程</td><td>第 200 天</td></tr>
<tr><td>典型场景</td><td>深分页为什么慢、游标分页、延迟关联、COUNT 优化、接口 cursor 设计</td><td>第 201、202 天</td></tr>
</table>
<p><b>串讲练习</b>：用 3 分钟讲"<code>SELECT * FROM conversation WHERE user_id = 42 ORDER BY id DESC LIMIT 100000, 20</code> 在 InnoDB 里是怎么执行的、为什么慢、怎么改"，要提到 B+ 树、二级索引、回表、EXPLAIN 的字段和游标分页。</p>`,
    quiz: [
      { code: "主键是 BIGINT，一行约 1KB，3 层 B+ 树大约能存多少行？", opts: ["约 2 万","约 200 万","约 2000 万","约 20 亿"], ans: 2, explain: "非叶子页每条记录 = BIGINT 主键 8 字节 + 指针 6 字节 = 14 字节，16KB / 14 ≈ 1170；叶子页每行 1KB，一页 16 行；1170 × 1170 × 16 ≈ 2190 万。" },
      { code: "索引 idx_user(user_id)，SELECT id FROM conversation WHERE user_id = 42 要回表吗？", opts: ["不要，二级索引叶子里本来就有主键 id，是覆盖索引","要，每行回表一次","要看数据量","只回表一次"], ans: 0, explain: "二级索引天然包含主键。" },
      { code: "联合索引 (a, b, c)，下面哪个条件三列都能用上？", opts: ["a = 1 AND b > 2 AND c = 3","a = 1 AND c = 3","a > 1 AND b = 2 AND c = 3","b = 2 AND c = 3 AND a = 1"], ans: 3, explain: "最左前缀规则：必须从 a 开始连续使用，遇到范围条件后面的列就用不上；WHERE 里条件的书写顺序无所谓，优化器会重排。A 的 b 是范围，c 用不上；B 跳过了 b；C 的 a 是范围。" },
      { code: "EXPLAIN 显示 type=ALL、key=NULL，WHERE 是 DATE(created_at) = '2024-12-01'，而 created_at 有索引。原因和改法？", opts: ["索引坏了，重建","列上用了函数导致索引失效；改成 created_at >= '2024-12-01' AND created_at < '2024-12-02'","数据太少","要加 FORCE INDEX"], ans: 1, explain: "type=ALL 是全表扫描，key=NULL 是没用任何索引。对列用函数后，索引里存的是原值，没法按函数结果查找；把函数从列上挪走，改成范围条件。" },
      { code: "Extra 里 Using index 和 Using index condition 的区别？", opts: ["Using index 是覆盖索引不回表；Using index condition 是索引下推，仍会回表但次数变少","一样","前者是全表扫描","后者表示没用索引"], ans: 0, explain: "Using index：要的列都在二级索引里，不回表（覆盖索引）；Using index condition：在索引里先用 WHERE 条件过滤再回表（索引下推），回表次数变少但仍要回表。" },
      { code: "聊天记录\"加载更早的消息\"，最合适的分页方式是？", opts: ["LIMIT offset, size","每次查全部再前端分页","游标分页：WHERE conversation_id = ? AND id < 上一批最早的 id ORDER BY id DESC LIMIT 20","延迟关联"], ans: 2, explain: "不需要跳页，而且有新消息插入时不会重复。" },
    ],
    recall: [
      ["用一段话讲\"一条 SELECT 怎么找到数据\"","先看能用哪个索引（最左前缀）；走二级索引从根页往下 2～3 层找到叶子，拿到主键；需要其他列就回聚簇索引取整行（回表），覆盖索引可省掉；范围查询沿叶子链表读；用 EXPLAIN 的 type、key_len、rows、Extra 验证。"],
      ["本周最容易错的 3 个点？","Using index 和 Using index condition 的区别、隐式转换只在字符串列比数字时失效、key_len 里 NULL 要加 1。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week29-review.md</code> 写周复盘：① 用 Mermaid 画出 B+ 树、聚簇索引和二级索引的关系图 ② 用 300 字写\"一条深分页 SQL 的执行过程和优化\" ③ 列出 8 种索引失效场景，每种配一个反例 SQL 和改法 ④ 周测和模拟面试中答错的题及原因 ⑤ 下周目标：讲清 ACID、MVCC 的 ReadView、间隙锁和两阶段提交。push 到 GitHub。",
    ai: "你是一位大厂后端面试官，正在面一位转型全栈的高级前端工程师。请做一场 25 分钟的 MySQL 索引专项模拟面试：从\"InnoDB 为什么用 B+ 树\"开始，顺着追问三层能存多少行、聚簇索引和二级索引、回表和覆盖索引、联合索引最左前缀和失效场景、EXPLAIN 怎么看、深分页怎么优化。最后让我讲一个自己优化慢 SQL 的案例，追问数据是怎么测的。每次只问一个问题，我答完先追问一层再换题，不要给答案。结束后按准确性、深度、表达结构三项打分，列出 3 个最需要补的点。",
  },
});

Object.assign(window.VISUALS, {
  190: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">收集器越新，<b>全员暂停</b>越短：CMS 边干活边标记，G1 每次只扫<b>最脏的几块</b>，ZGC 连搬家都不停工</div></div>
<div class="meta"><div class="emo">🧽</div><div class="txt">打扫商场：老办法闭店大扫除（Serial）；CMS 营业时扫，只在开始和收尾关门几分钟；G1 把商场分成很多格，每次只扫最脏的几格；ZGC 连搬货架都不闭店。</div></div>
<div class="duo">
  <div class="side a"><h4>🧹 CMS（已删除）</h4><div class="sr">初始标记 STW → 并发标记</div><div class="sr">重新标记 STW → 并发清除</div><div class="sr">增量更新防漏标</div><div class="sr bad">碎片、浮动垃圾、失败退化 Serial Old</div></div>
  <div class="side b"><h4>🧩 G1（JDK 9 起默认）</h4><div class="sr">堆切成约 2048 个 Region</div><div class="sr">Mixed GC 按回收价值挑 Region</div><div class="sr">SATB 防漏标，RSet 记跨区引用</div><div class="sr ok">停顿目标 MaxGCPauseMillis</div></div>
</div>
<h4 class="vt">典型停顿量级（示意，越短越好）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">Serial</span><i style="width:100%;--c:#ff6b6b"></i><em>全程停顿，堆越大越久</em></div>
  <div class="cup"><span class="cup-n">CMS</span><i style="width:45%;--c:#f5b94a"></i><em>两次短停顿，失败时秒级</em></div>
  <div class="cup"><span class="cup-n">G1</span><i style="width:25%;--c:#6c8cff"></i><em>按目标控制，默认 200ms</em></div>
  <div class="cup"><span class="cup-n">ZGC</span><i style="width:3%;--c:#3ecf8e"></i><em>通常 1ms 以内</em></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>边营业边打扫</td><td>并发标记</td><td>V8 并发标记</td></tr>
  <tr><td>商场里的小格子</td><td>Region</td><td>-</td></tr>
  <tr><td>扫到一半被改了</td><td>漏标</td><td>-</td></tr>
  <tr><td>改引用时记一笔</td><td>写屏障</td><td>V8 write barrier</td></tr>
  <tr><td>读引用时顺手修正</td><td>读屏障（ZGC）</td><td>Proxy get 拦截</td></tr>
  <tr><td>谁引用了我</td><td>RSet 记忆集</td><td>-</td></tr></table>`,

  191: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">GC 日志只看 4 个数：<b>停多久、多久一次、吞吐量、Full GC 后还剩多少</b></div></div>
<div class="meta"><div class="emo">🩺</div><div class="txt">像<b>体检报告</b>：先看几项关键指标有没有超标，再决定查哪里。不看报告就调参数，等于没量血压就开药。</div></div>
<h4 class="vt">示例日志里 8 次停顿（ms），最后一次是 Full GC</h4>
<div class="arr"><span class="al">ms</span><i>6.1</i><i>8.4</i><i>12.3</i><i>3.2</i><i>0.4</i><i>18.6</i><i>25.0</i><i class="z">420</i></div>
<div class="traps">
  <div class="trap ok"><code>吞吐量</code><b>96.71%</b><span>1 - 0.494s / 15s</span></div>
  <div class="trap"><code>最长停顿</code><b>420ms</b><span>Pause Full，G1 里不该出现</span></div>
  <div class="trap"><code>Full GC 后</code><b>74%</b><span>回收不掉，怀疑泄漏或堆太小</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ G1 下固定 -Xmn</b>停顿目标失效，G1 没法自己调新生代</div>
  <div class="box right"><b>✅ 只设 -Xmx 和停顿目标</b>-Xms4g -Xmx4g -XX:MaxGCPauseMillis=200</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>JDK 9 起的统一日志</td><td>-Xlog:gc*</td><td>-</td></tr>
  <tr><td>业务时间占比</td><td>吞吐量</td><td>-</td></tr>
  <tr><td>超过半个 Region 的大对象</td><td>Humongous</td><td>-</td></tr>
  <tr><td>每秒看一次各区使用率</td><td>jstat -gcutil</td><td>Performance Monitor</td></tr>
  <tr><td>开始并发标记的水位</td><td>IHOP（默认 45%）</td><td>-</td></tr></table>`,

  192: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">OOM 排查：<b>看报错 → 拍快照 → 找最大的对象 → 顺着绳子找到谁拉着它</b></div></div>
<div class="meta"><div class="emo">🎈</div><div class="txt">房间被气球塞满：先看是哪个房间满了（报错类型），拍照（dump），找最大的那串气球，再顺着绳子找到是谁一直攥着不放手。</div></div>
<h4 class="vt">四步走完</h4>
<div class="steps">
  <div class="st"><b>1</b>看报错：heap space / Metaspace / Direct buffer / native thread，先确定是哪块内存</div>
  <div class="st"><b>2</b>保留现场：HeapDumpOnOutOfMemoryError 自动 dump，或 jcmd GC.heap_dump（先摘流量）</div>
  <div class="st"><b>3</b>MAT 支配树按 Retained Heap 排序，找到最大的 Map / List</div>
  <div class="st"><b>4</b>Path to GC Roots：一路走到某个 static 字段或 ThreadLocal</div>
  <div class="st ok"><b>5</b>改代码（缓存加上限和过期）→ 压测对比 → 加告警</div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 只看"谁最大"</b>byte[] 占 54% → 去查 byte[]？<br>它只是被持有的数据</div>
  <div class="box right"><b>✅ 找持有者</b>实例数一样多的 SessionCache$Entry<br>→ static Map 只放不删</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>内存快照</td><td>heap dump（.hprof）</td><td>Heap Snapshot</td></tr>
  <tr><td>自己有多大</td><td>Shallow Heap</td><td>Shallow Size</td></tr>
  <tr><td>它没了能腾出多少</td><td>Retained Heap</td><td>Retained Size</td></tr>
  <tr><td>谁拉着它</td><td>Path to GC Roots</td><td>Retainers</td></tr>
  <tr><td>被系统直接杀掉</td><td>OOMKilled</td><td>标签页崩溃"喔唷"</td></tr></table>`,

  193: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">CPU 高就是<b>从进程找线程，从线程找代码</b>，栈顶那一行就是凶手</div></div>
<div class="meta"><div class="emo">🔍</div><div class="txt">办公楼电费暴涨：先找哪栋楼（进程），再找哪个房间（线程），推门看他正在干什么（堆栈）。连看三次都在干同一件事，就是他了。</div></div>
<h4 class="vt">五步命令</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">1</div><b>top</b><span>找进程 12300</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">2</div><b>top -H -p</b><span>找线程 12351</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">3</div><b>printf %x</b><span>→ 303f</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">4</div><b>jstack</b><span>grep nid=0x303f</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">5</div><b>再看两次</b><span>栈顶相同 = 热点</span></div>
</div>
<div class="traps">
  <div class="trap"><code>RUNNABLE + 栈顶不变</code><b>死循环 / 正则回溯</b><span>看业务代码那一行</span></div>
  <div class="trap"><code>大量 BLOCKED</code><b>锁竞争</b><span>Arthas thread -b 找持锁者</span></div>
  <div class="trap ok"><code>GC Thread 最忙</code><b>频繁 GC</b><span>转去看 GC 日志和内存</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>所有线程此刻在干嘛</td><td>jstack 线程快照</td><td>调用栈快照</td></tr>
  <tr><td>十六进制线程号</td><td>nid</td><td>-</td></tr>
  <tr><td>在线诊断工具箱</td><td>Arthas</td><td>React DevTools</td></tr>
  <tr><td>谁最宽谁最耗时</td><td>火焰图</td><td>Flame Chart</td></tr>
  <tr><td>方法里每步多久</td><td>trace</td><td>performance.mark</td></tr></table>`,

  194: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">JVM 场景题按<b>现象 → 指标 → 工具 → 根因 → 修复 → 预防</b>答，别一上来就说"调参数"</div></div>
<div class="meta"><div class="emo">🧭</div><div class="txt">像医生问诊：先问哪里不舒服，再量指标、做检查，最后才开药，还要叮嘱以后怎么预防。</div></div>
<h4 class="vt">先看 GC，再看线程</h4>
<div class="tree">
  <div class="tn top">🚨 服务变慢 / 报警<i>先打开 GC 日志和监控</i></div>
  <div class="tk">
    <div class="tn">📈 Full GC 频繁，回收后 ≥70%<i>泄漏 → dump + MAT</i></div>
    <div class="tn">🔁 Full GC 频繁，回收后很低<i>晋升过快 / 大对象 / System.gc()</i></div>
    <div class="tn">🔥 GC 正常但 CPU 100%<i>top -H + jstack / Arthas</i></div>
    <div class="tn shared">🧵 CPU 低、请求堆积<i>jstack 看 BLOCKED 和等下游</i></div>
  </div>
</div>
<div class="pair"><div class="box wrong"><b>❌ "直接把内存加到 16G"</b>泄漏只是推迟，堆越大 Full GC 越久</div>
  <div class="box right"><b>✅ "先定位，再止血，再根治"</b>摘流量 dump → 找到 static Map → 加上限 → 加告警</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>堆外内存账本</td><td>NMT</td><td>-</td></tr>
  <tr><td>GC 停顿监控指标</td><td>jvm_gc_pause</td><td>Long Task 监控</td></tr>
  <tr><td>只停一台排查</td><td>摘流量</td><td>灰度下线</td></tr>
  <tr><td>出事自动拍照</td><td>OOM 自动 dump</td><td>Sentry 自动上报</td></tr></table>`,

  195: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：亲手<b>造一次泄漏</b>，再用 GC 日志 + dump <b>抓住它</b>，留下排查记录</div></div>
<div class="meta"><div class="emo">🕵</div><div class="txt">像消防演习：自己点一把可控的小火，按流程报警、定位、扑灭，再写演习报告。真着火时就不慌了。</div></div>
<h4 class="vt">证据链：从现象一路追到代码</h4>
<div class="gates">
  <div class="gt g-in"><b>GC 日志</b>Full GC 后 120 → 231 MB<span>只涨不跌 = 泄漏</span></div>
  <div class="gt g-chk"><b>两次 histo 对比</b>ConversationCache$Entry +32 万个<span>byte[] 是果，Entry 是因</span></div>
  <div class="gt g-safe"><b>MAT 引用链</b>static CACHE → Map → Entry → byte[]<span>改成 Caffeine 加上限和过期</span></div>
</div>
<h4 class="vt">10 分钟内增长量（MB）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">byte[]</span><i style="width:100%;--c:#ff6b6b"></i><em>+30 MB</em></div>
  <div class="cup"><span class="cup-n">Entry</span><i style="width:40%;--c:#f5b94a"></i><em>+12 MB · 业务类，嫌疑最大</em></div>
  <div class="cup"><span class="cup-n">Node</span><i style="width:33%;--c:#b18cff"></i><em>+10 MB</em></div>
  <div class="cup"><span class="cup-n">String</span><i style="width:23%;--c:#6c8cff"></i><em>+7 MB</em></div>
  <div class="cup"><span class="cup-n">Chunk</span><i style="width:1%;--c:#3ecf8e"></i><em>+0 MB · 正常</em></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>按类数实例</td><td>jmap -histo:live</td><td>Heap Snapshot 的 Summary</td></tr>
  <tr><td>有上限会过期的缓存</td><td>Caffeine</td><td>lru-cache</td></tr>
  <tr><td>压测工具</td><td>wrk / hey / k6</td><td>autocannon</td></tr>
  <tr><td>事故复盘文档</td><td>Postmortem</td><td>线上事故复盘</td></tr></table>`,

  196: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：能对比三种收集器，能把 <b>OOM</b> 和 <b>CPU 飙高</b>两套排查流程连着命令讲出来</div></div>
<div class="meta"><div class="emo">🚒</div><div class="txt">像消防员复训：器材（收集器、参数）要认得，两套出警流程（OOM、CPU）要闭着眼都能背出每一步。</div></div>
<h4 class="vt">本周知识像一栋楼，从下往上搭</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>项目实战</b>第 195 天</div><div class="fl-r">造泄漏、GC 日志、MAT、排查记录<em>考点：讲一次真实排查</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>场景题</b>第 194 天</div><div class="fl-r">现象 → 指标 → 工具 → 根因<em>考点：为什么不直接加内存</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>CPU 飙高</b>第 193 天</div><div class="fl-r">top -H、nid、jstack、Arthas<em>考点：五步命令</em></div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>OOM</b>第 192 天</div><div class="fl-r">六种报错、dump、支配树<em>考点：Retained Heap</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>收集器与日志</b>第 190、191 天</div><div class="fl-r">CMS / G1 / ZGC、三色标记、四个指标<em>考点：G1 怎么控制停顿</em></div></div>
<div class="base"></div></div>
<h4 class="vt">今天约 2 小时</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸默写</b><span>流程 + 命令</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>6 道题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>第 190～195 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">40'</div><b>模拟面试</b><span>八股 + 项目深挖</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">10'</div><b>记错题</b><span>写周复盘</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>挑最脏的格子扫</td><td>Garbage First</td><td>-</td></tr>
  <tr><td>业务时间占比</td><td>吞吐量</td><td>-</td></tr>
  <tr><td>它没了能腾多少</td><td>Retained Heap</td><td>Retained Size</td></tr>
  <tr><td>十六进制线程号</td><td>nid</td><td>-</td></tr>
  <tr><td>一步找最忙线程</td><td>thread -n 3</td><td>-</td></tr></table>`,

  197: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">InnoDB 用一棵<b>又矮又胖</b>的 B+ 树管数据：3 层就能放约 <b>2000 万行</b>，叶子之间<b>手拉手</b></div></div>
<div class="meta"><div class="emo">📚</div><div class="txt">像图书馆的<b>多级目录</b>：总目录告诉你在哪个区，区目录告诉你在哪个书架，书架上书按编号排好、挨个相连，找一段编号顺着往右拿就行。</div></div>
<h4 class="vt">示例里 16 条数据建出的 3 层树，查 id=11 读 3 个页</h4>
<div class="tree">
  <div class="tn top">📕 根页 [10]<i>非叶子只放 key + 指针</i></div>
  <div class="tk">
    <div class="tn">📗 [4, 7]<i>管 1～9</i></div>
    <div class="tn">📗 [13, 16]<i>管 10～16</i></div>
    <div class="tn shared">📄 叶子 [10, 11, 12]<i>经 [13, 16] 走到这里，存整行，左右用链表相连</i></div>
  </div>
</div>
<div class="pair"><div class="box wrong"><b>❌ UUID 乱序主键</b>插到中间的页，频繁页分裂<br>示例：7 个叶子页，平均每页 2.3 条</div>
  <div class="box right"><b>✅ 自增 / 雪花 ID</b>总是追加到最后一页<br>示例：6 个叶子页，平均每页 2.7 条</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>读写的最小单位</td><td>页（16KB）</td><td>-</td></tr>
  <tr><td>内存里的页缓存</td><td>Buffer Pool</td><td>HTTP 缓存</td></tr>
  <tr><td>一页能分多少叉</td><td>扇出（约 1170）</td><td>-</td></tr>
  <tr><td>页满了拆成两页</td><td>页分裂</td><td>数组中间插入要挪元素</td></tr>
  <tr><td>叶子手拉手</td><td>双向链表</td><td>链表</td></tr></table>`,

  198: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">二级索引只记<b>主键</b>，要其他列就得<b>回主索引再查一次</b>（回表）；要的都在索引里就不用回（覆盖索引）</div></div>
<div class="meta"><div class="emo">🗂</div><div class="txt">像通讯录<b>索引卡</b>：按名字排的卡片上只写了工号，想知道住址，还得拿工号去人事档案柜（聚簇索引）里翻一次。</div></div>
<h4 class="vt">两棵树：二级索引指向聚簇索引</h4>
<div class="mem">
  <div class="mrow"><div class="vars"><span class="var">name='张三'</span></div><div class="ma">查到</div>
    <div class="mo pool"><span class="zl">二级索引 idx_name_age：name + age + 主键</span><span class="obj">张三,20 → 1</span><span class="obj">张三,20 → 7</span><span class="obj">张三,31 → 3</span></div></div>
  <div class="mrow"><div class="vars"><span class="var">id = 1, 7, 3</span></div><div class="ma">回表</div>
    <div class="mo heap"><span class="zl">聚簇索引：主键 → 整行</span><span class="obj">1 深圳</span><span class="obj">7 北京</span><span class="obj">3 上海</span></div></div>
</div>
<div class="duo">
  <div class="side a"><h4>🔁 要回表</h4><div class="sr">SELECT * WHERE name='张三'</div><div class="sr bad">回表 3 次拿 city</div><div class="sr">LIKE '张%' AND age=20 无下推</div><div class="sr bad">回表 6 次</div></div>
  <div class="side b"><h4>✅ 少回或不回</h4><div class="sr">SELECT id, name, age ...</div><div class="sr ok">覆盖索引，回表 0 次</div><div class="sr">索引下推先过滤 age</div><div class="sr ok">回表 3 次</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>档案柜：主键 → 整行</td><td>聚簇索引</td><td>Map&lt;id, User&gt;</td></tr>
  <tr><td>索引卡：列 → 主键</td><td>二级索引</td><td>Map&lt;name, id[]&gt;</td></tr>
  <tr><td>拿工号再查一次</td><td>回表</td><td>先查 id 再请求详情接口</td></tr>
  <tr><td>卡片上就有答案</td><td>覆盖索引</td><td>列表接口直接带全字段</td></tr>
  <tr><td>翻卡片时先筛一遍</td><td>索引下推 ICP</td><td>-</td></tr></table>`,

  199: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">联合索引 (a, b, c) <b>先按 a 排</b>，所以查询要<b>从 a 开始连续用</b>，中间缺了或遇到范围就断</div></div>
<div class="meta"><div class="emo">🗺</div><div class="txt">像按"省 → 市 → 区"排好的地址簿：知道省和市能直接翻到那一页；只知道区，就只能从第一页翻到最后。</div></div>
<h4 class="vt">同一批数据在索引里的顺序：只看 b 是乱的</h4>
<div class="arr"><span class="al">a</span><i>1</i><i>1</i><i>1</i><i>1</i><i class="z">2</i><i class="z">2</i></div>
<div class="arr"><span class="al">b</span><i>1</i><i>2</i><i>2</i><i>3</i><i class="z">1</i><i class="z">2</i></div>
<div class="arr"><span class="al">c</span><i>5</i><i>3</i><i>9</i><i>1</i><i class="z">7</i><i class="z">2</i></div>
<div class="traps">
  <div class="trap ok"><code>c=3 AND b=2 AND a=1</code><b>a, b, c</b><span>优化器会调顺序</span></div>
  <div class="trap"><code>a=1 AND b&gt;2 AND c=3</code><b>a, b</b><span>范围之后的列断开</span></div>
  <div class="trap"><code>DATE(created_at)=?</code><b>失效</b><span>列上套函数，改成范围条件</span></div>
  <div class="trap"><code>phone = 138...</code><b>失效</b><span>字符串列比数字，隐式转换</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>从最左列开始用</td><td>最左前缀</td><td>多级排序 sort</td></tr>
  <tr><td>悄悄转了类型</td><td>隐式类型转换</td><td>== 的类型转换</td></tr>
  <tr><td>'%x' 开头不确定</td><td>前导模糊</td><td>includes 只能遍历</td></tr>
  <tr><td>跳过最左列试着用</td><td>Skip Scan（8.0.13+）</td><td>-</td></tr></table>`,

  200: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">EXPLAIN 先看 <b>type</b>（怎么找）、<b>key_len</b>（用了几列）、<b>rows</b>（扫多少）、<b>Extra</b>（有没有额外的活）</div></div>
<div class="meta"><div class="emo">🧾</div><div class="txt">像外卖的<b>配送路线预览</b>：走哪条路（key）、绕不绕路（type）、要经过多少站（rows），中途还要不要换车（filesort、临时表）。</div></div>
<h4 class="vt">type 从好到差，至少要到 range</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">const</span><i style="width:8%;--c:#3ecf8e"></i><em>主键 / 唯一索引等值，最多 1 行</em></div>
  <div class="cup"><span class="cup-n">eq_ref</span><i style="width:15%;--c:#3ecf8e"></i><em>联表时按主键关联</em></div>
  <div class="cup"><span class="cup-n">ref</span><i style="width:28%;--c:#6c8cff"></i><em>普通索引等值</em></div>
  <div class="cup"><span class="cup-n">range</span><i style="width:45%;--c:#b18cff"></i><em>索引范围：&gt;、IN、BETWEEN</em></div>
  <div class="cup"><span class="cup-n">index</span><i style="width:75%;--c:#f5b94a"></i><em>扫整棵索引树</em></div>
  <div class="cup"><span class="cup-n">ALL</span><i style="width:100%;--c:#ff6b6b"></i><em>全表扫描</em></div>
</div>
<h4 class="vt">慢 SQL 优化五步</h4>
<div class="steps">
  <div class="st"><b>1</b>开慢查询日志：long_query_time = 0.5</div>
  <div class="st"><b>2</b>pt-query-digest 按总耗时排序</div>
  <div class="st"><b>3</b>EXPLAIN：type、key_len、rows × filtered、Extra</div>
  <div class="st"><b>4</b>建联合索引 / 覆盖索引 / 把函数挪走 / 改游标</div>
  <div class="st ok"><b>5</b>同样参数复测，留下前后 EXPLAIN 和耗时</div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>用了索引的几个字节</td><td>key_len</td><td>-</td></tr>
  <tr><td>还要额外排序</td><td>Using filesort</td><td>拿到数据再 sort</td></tr>
  <tr><td>还要建临时表</td><td>Using temporary</td><td>中间数组</td></tr>
  <tr><td>真跑一遍看耗时</td><td>EXPLAIN ANALYZE</td><td>录一次 Performance</td></tr></table>`,

  201: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">LIMIT 90000, 10 会<b>读 90010 行再扔掉 90000 行</b>；游标分页直接<b>从上次的位置</b>接着读</div></div>
<div class="meta"><div class="emo">🔖</div><div class="txt">看书看到第 900 页：OFFSET 是每次从第 1 页数过来；游标是夹了一张<b>书签</b>，翻开直接接着读。</div></div>
<div class="duo">
  <div class="side a"><h4>🐢 LIMIT 90000, 10</h4><div class="sr">扫描索引 90010 条</div><div class="sr bad">回表 90010 次</div><div class="sr">翻页时插入新数据</div><div class="sr bad">上一页最后一条又出现</div></div>
  <div class="side b"><h4>🚀 WHERE id &lt; 10001 LIMIT 10</h4><div class="sr">扫描索引 10 条</div><div class="sr ok">回表 10 次</div><div class="sr">翻页时插入新数据</div><div class="sr ok">不重复不遗漏</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 只按 created_at 做游标</b>同一秒有多条，翻页会漏或重复</div>
  <div class="box right"><b>✅ 加主键当第二排序键</b>(created_at, id) &lt; (?, ?)<br>索引 (user_id, created_at, id)</div></div>
<div class="pair"><div class="box wrong"><b>⚠ 必须跳页时</b>游标做不到第 N 页直达</div>
  <div class="box right"><b>✅ 延迟关联</b>子查询只在覆盖索引里跳过、拿 id<br>回表从 90010 次降到 10 次</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>书签</td><td>游标 cursor</td><td>Relay 的 after</td></tr>
  <tr><td>先拿 id 再取详情</td><td>延迟关联</td><td>-</td></tr>
  <tr><td>加载更多</td><td>keyset 分页</td><td>useInfiniteQuery</td></tr>
  <tr><td>ES 里的游标</td><td>search_after</td><td>-</td></tr></table>`,

  202: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：造 100 万条数据，用慢日志找出<b>最费时的 3 类 SQL</b>，每条留下<b>优化前后的 EXPLAIN 和耗时</b></div></div>
<div class="meta"><div class="emo">🏋</div><div class="txt">像健身前后对比照：同样的光线、同样的角度拍两张，数据才有说服力。测 SQL 也要同样的数据和参数。</div></div>
<h4 class="vt">三小时流程</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🏗</div><b>造数据</b><span>递归 CTE 100 万</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🐢</div><b>慢日志</b><span>long_query_time</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🧮</div><b>按指纹汇总</b><span>pt-query-digest</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🔧</div><b>EXPLAIN + 优化</b><span>索引 / 改写</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">📊</div><b>前后对比表</b><span>README</span></div>
</div>
<div class="traps">
  <div class="trap"><code>LIMIT ?, ?</code><b>4.36s · 第 1</b><span>扫描 / 返回 = 42501 : 1 → 游标分页</span></div>
  <div class="trap"><code>DATE(created_at) = ?</code><b>1.73s · 第 2</b><span>全表扫描 → 改范围 + 索引</span></div>
  <div class="trap"><code>LIKE '%退款%'</code><b>0.65s · 第 3</b><span>前导模糊 → 全文索引 ngram</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>把常量换成 ? 再归类</td><td>SQL 指纹</td><td>路由模板 /user/:id</td></tr>
  <tr><td>慢 SQL 汇总工具</td><td>pt-query-digest</td><td>-</td></tr>
  <tr><td>不锁表加索引</td><td>Online DDL / gh-ost</td><td>-</td></tr>
  <tr><td>中文分词全文索引</td><td>FULLTEXT ngram</td><td>前端搜索分词</td></tr></table>`,

  203: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：把本周串成<b>"一条 SELECT 怎么找到数据"</b>，从 B+ 树讲到深分页</div></div>
<div class="meta"><div class="emo">🧵</div><div class="txt">像讲一次<b>取快递</b>：先看驿站在哪（B+ 树），按手机尾号找格子（二级索引），再凭取件码去柜子拿包裹（回表）；排队太长就换个取法（游标）。</div></div>
<h4 class="vt">本周知识像一栋楼，从下往上搭</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>深分页</b>第 201、202 天</div><div class="fl-r">OFFSET 扫描量、游标、延迟关联<em>考点：LIMIT 100 万为什么慢</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>EXPLAIN</b>第 200 天</div><div class="fl-r">type 七级、key_len、Extra<em>考点：从哪个字段看出慢</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>最左前缀</b>第 199 天</div><div class="fl-r">联合索引排序、8 种失效<em>考点：a=1 AND c=3 用几列</em></div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>回表</b>第 198 天</div><div class="fl-r">聚簇 / 二级索引、覆盖、ICP<em>考点：Using index 的含义</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>B+ 树</b>第 197 天</div><div class="fl-r">16KB 页、扇出 1170、页分裂<em>考点：为什么不用 B 树</em></div></div>
<div class="base"></div></div>
<h4 class="vt">今天约 2 小时</h4>
<div class="steps">
  <div class="st"><b>10'</b>白纸画 B+ 树、回表过程、type 七级</div>
  <div class="st"><b>15'</b>周测 6 道题 + 复习卡片</div>
  <div class="st"><b>15'</b>对照第 197～202 天找漏</div>
  <div class="st"><b>40'</b>模拟面试：数据库与中间件 + 项目深挖</div>
  <div class="st ok"><b>10'</b>记错题，写周复盘</div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>档案柜</td><td>聚簇索引</td><td>Map&lt;id, row&gt;</td></tr>
  <tr><td>拿工号再查一次</td><td>回表</td><td>先列表后详情</td></tr>
  <tr><td>从最左列开始用</td><td>最左前缀</td><td>多级排序</td></tr>
  <tr><td>书签</td><td>游标分页</td><td>useInfiniteQuery</td></tr></table>`,
});
