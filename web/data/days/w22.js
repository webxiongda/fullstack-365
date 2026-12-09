// 第 148～161 天（第 22～23 周：Linux 与网络、Node.js 与 BFF）。所有 verified: true 的代码在 JDK 21 / Node 24 上实际运行过，output 为真实输出。
Object.assign(window.DAYS, {
  148: {
    goal: "记住一套线上排障命令组合，能用 top / free / df / ss / grep / awk 在 10 分钟内判断\"接口变慢\"是 CPU、内存、磁盘还是网络的问题",
    why: "\"线上 CPU 飙高 / 接口变慢怎么排查\"是后端面试必考场景题；你部署在 ECS 上的项目出问题时，手里也只有这些命令",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>us / sy / wa</td><td>CPU 时间：业务代码 / 内核（系统调用、线程切换）/ 等磁盘 IO</td></tr><tr><td>page cache</td><td>内核把读过的文件缓存在空闲内存里，free 里的 buff/cache</td></tr><tr><td>OOM Killer</td><td>内存耗尽时内核挑一个进程强制杀掉，常是最占内存的 Java</td></tr><tr><td>jstat</td><td>JDK 命令：按秒打印 GC 次数和各区内存占用</td></tr><tr><td>TIME_WAIT / CLOSE_WAIT</td><td>TCP 关闭过程中的两种状态，第 149 天细讲</td></tr></table>
<p><b>结论</b>：排障按<b>"机器 → 进程 → 线程 → 日志"</b>一层层往下钻。先用 10 秒确认是哪类资源出了问题，再去找具体的进程和代码，不要一上来就翻日志。</p>
<table>
<tr><th>命令</th><th>看什么</th><th>关键点</th></tr>
<tr><td><code>uptime</code> / <code>nproc</code></td><td>load average（1 / 5 / 15 分钟）</td><td>持续高于 CPU 核数就是忙不过来；load 高但 CPU 不高，多半是 IO 等待</td></tr>
<tr><td><code>top -c</code></td><td>%CPU、%MEM、us / sy / wa</td><td>按 P 排 CPU、按 M 排内存；<b>wa 高 = 磁盘慢</b>，us 高 = 业务代码在算</td></tr>
<tr><td><code>free -h</code></td><td>内存</td><td>看 <b>available</b> 不看 free，Linux 会把空闲内存拿去做 page cache</td></tr>
<tr><td><code>df -h</code> / <code>du -sh *</code></td><td>磁盘用量</td><td>磁盘满了日志写不进去、MySQL 直接挂</td></tr>
<tr><td><code>ss -lntp</code> / <code>ss -s</code></td><td>监听端口、连接状态统计</td><td>大量 TIME_WAIT / CLOSE_WAIT 都是信号（明天细讲）</td></tr>
<tr><td><code>lsof -i :8080</code></td><td>谁占了端口</td><td>"端口被占用"启动失败时用</td></tr>
<tr><td><code>dmesg -T | grep -i oom</code></td><td>进程是不是被系统杀了</td><td>Java 进程"无声消失"，常是 OOM Killer</td></tr>
<tr><td><code>curl -w</code></td><td>接口各阶段耗时</td><td>区分 DNS、建连、首字节分别花了多久</td></tr>
</table>
<p><b>Java 进程 CPU 飙高的标准四步</b>（面试原样能讲）：</p>
<pre># 1. 找到最吃 CPU 的进程
top -c
# 2. 看这个进程里哪个线程最忙
top -Hp &lt;pid&gt;
# 3. 线程 id 转 16 进制（jstack 里的 nid 是 16 进制）
printf '%x' &lt;tid&gt;
# 4. 在线程栈里找到这个线程在执行哪行代码
jstack &lt;pid&gt; | grep -A 20 'nid=0x&lt;16进制&gt;'</pre>
<p>常见根因：死循环、正则回溯、频繁 Full GC（这时最忙的是 GC 线程，用 <code>jstat -gcutil &lt;pid&gt; 1000</code> 确认）。线上更推荐 Arthas 的 <code>thread -n 3</code>，一步看到最忙的 3 个线程栈。</p>
<p><b>日志分析：管道组合</b>。Linux 命令的核心思想和 JS 的链式调用一样，每个命令只做一件事，用 <code>|</code> 串起来：</p>
<pre># 访问最多的 IP（uniq 只合并相邻行，所以前面必须 sort）
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -3
# 5xx 集中在哪个接口
grep ' 5[0-9][0-9] ' access.log | awk '{print $3}' | sort | uniq -c
# 耗时超过 1 秒的请求（最后一列是耗时）
awk '$NF &gt; 1000' access.log
# 实时盯错误，带上下文 3 行
tail -f app.log | grep --line-buffered -C 3 ERROR</pre>
<p>今天的 Java 代码把这几条命令用 Stream 复刻了一遍：<code>awk</code> ≈ <code>split</code>，<code>sort | uniq -c</code> ≈ <code>groupingBy + counting</code>，<code>head</code> ≈ <code>limit</code>。</p>
<p><b>三个高频坑</b></p>
<ul>
<li><b>删了大文件磁盘不释放</b>：文件还被进程打开着。<code>lsof | grep deleted</code> 找到进程，重启它或者用 <code>&gt; app.log</code> 清空而不是 rm。</li>
<li><b>CLOSE_WAIT 堆积</b>：对方关了连接，自己代码没 close（HTTP 客户端没关 response、连接池泄漏），这是自己的 bug。</li>
<li><b>权限</b>：<code>.env</code>、私钥要 <code>chmod 600</code>；服务别用 root 跑。</li>
</ul>
<p><b>面试这样答：</b>线上接口变慢，我先用 uptime 和 top 看整机负载和 CPU 的 us / wa，用 free 看 available 内存、df 看磁盘、ss -s 看连接状态，确定是哪类资源。如果是 Java 进程 CPU 高，就 top -Hp 找最忙线程，转 16 进制后到 jstack 里定位代码，同时用 jstat 排除频繁 GC；如果资源都正常，就用 grep / awk 统计日志里的慢请求和错误分布，再看下游依赖和慢 SQL。</p>`,
    code: { file: "LogTop.java", verified: true, src: "import java.util.*;\nimport java.util.stream.*;\n\n// 用 Java 复刻线上排障最常用的一条命令：\n// awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -3\npublic class LogTop {\n    // 一段 Nginx 访问日志：IP 方法 路径 状态码 耗时(ms)\n    static final String LOG = \"\"\"\n            10.0.0.1 GET /api/chat 200 120\n            10.0.0.2 GET /api/chat 200 95\n            10.0.0.1 POST /api/upload 500 3020\n            10.0.0.3 GET /api/kb 200 40\n            10.0.0.1 GET /api/chat 200 110\n            10.0.0.2 POST /api/upload 500 2980\n            10.0.0.4 GET /health 200 2\n            10.0.0.1 GET /api/kb 404 8\n            10.0.0.2 GET /api/chat 200 101\n            10.0.0.3 POST /api/upload 200 870\n            \"\"\";\n\n    record Line(String ip, String method, String path, int status, int ms) {}\n\n    static Line parse(String s) {\n        String[] f = s.trim().split(\"\\\\s+\"); // 相当于 awk 按空白切列\n        return new Line(f[0], f[1], f[2], Integer.parseInt(f[3]), Integer.parseInt(f[4]));\n    }\n\n    public static void main(String[] args) {\n        List<Line> lines = LOG.lines().map(LogTop::parse).toList();\n        System.out.println(\"总请求 \" + lines.size()); // wc -l\n\n        // 1. 访问最多的 IP：sort | uniq -c | sort -rn | head -3\n        System.out.println(\"== Top3 IP ==\");\n        lines.stream().collect(Collectors.groupingBy(Line::ip, TreeMap::new, Collectors.counting()))\n                .entrySet().stream()\n                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())\n                .limit(3)\n                .forEach(e -> System.out.println(e.getValue() + \" \" + e.getKey()));\n\n        // 2. 5xx 集中在哪个接口：grep ' 5[0-9][0-9] ' | awk '{print $3}' | sort | uniq -c\n        System.out.println(\"== 5xx 接口 ==\");\n        new TreeMap<>(lines.stream().filter(l -> l.status() >= 500)\n                .collect(Collectors.groupingBy(Line::path, Collectors.counting())))\n                .forEach((p, c) -> System.out.println(c + \" \" + p));\n\n        // 3. 慢请求（>1000ms）：awk '$5 > 1000'\n        System.out.println(\"== 慢请求 ==\");\n        lines.stream().filter(l -> l.ms() > 1000)\n                .forEach(l -> System.out.println(l.ms() + \"ms \" + l.method() + \" \" + l.path()));\n\n        // 4. 耗时 P90：sort -n 后取第 90% 位\n        int[] ms = lines.stream().mapToInt(Line::ms).sorted().toArray();\n        int p90 = ms[(int) Math.ceil(ms.length * 0.9) - 1];\n        System.out.println(\"P90 = \" + p90 + \"ms\");\n    }\n}", run: "java LogTop.java", output: "总请求 10\n== Top3 IP ==\n4 10.0.0.1\n3 10.0.0.2\n2 10.0.0.3\n== 5xx 接口 ==\n2 /api/upload\n== 慢请求 ==\n3020ms POST /api/upload\n2980ms POST /api/upload\nP90 = 2980ms" },
    quiz: [
      { code: "free -h 显示 free 只有 200M，available 有 6G。内存紧张吗？", opts: ["很紧张，马上要 OOM","不紧张，Linux 把空闲内存拿去做 page cache，available 才是真正能用的","说明内存泄漏了"], ans: 1, explain: "page cache 在需要时会被回收，所以看 available。" },
      { code: "awk '{print $1}' access.log | uniq -c\n// 少了 sort，结果会怎样？", opts: ["结果完全正确","同一个 IP 不相邻时会被统计成多行","报错"], ans: 1, explain: "uniq 只合并相邻的重复行，必须先 sort 让相同的行挨在一起。" },
      { code: "rm 掉了一个 20G 的日志，df -h 显示磁盘还是 100%，为什么？", opts: ["要重启机器才能生效","文件还被进程打开着，空间没释放，用 lsof | grep deleted 找到进程","rm 需要加 sudo"], ans: 1, explain: "文件被打开时 rm 只删了目录项，进程关闭文件后空间才释放。线上清日志用 > file 截断。" },
      { code: "top 里 CPU 的 wa 很高、us 很低，最可能是什么问题？", opts: ["业务代码死循环","磁盘 IO 慢，CPU 在等 IO","网络带宽打满"], ans: 1, explain: "wa 是 CPU 等待 IO 的时间占比，常见于磁盘写满、慢 SQL 扫盘、日志刷盘过多。" },
    ],
    recall: [
      ["Java 进程 CPU 飙高怎么定位到代码？", "top 找进程 → top -Hp 找最忙线程 → printf %x 转 16 进制 → jstack 里按 nid 找线程栈；或者 Arthas thread -n 3。"],
      ["load average 是什么？多少算高？", "1 / 5 / 15 分钟内在运行和等待运行（含不可中断 IO）的平均任务数，持续超过 CPU 核数就是过载。"],
      ["大量 CLOSE_WAIT 说明什么？", "对方已经关闭连接，但自己的程序没有调用 close，通常是连接或 response 没关导致的泄漏。"],
    ],
    task: "把今天代码里的 10 行日志存成 <code>access.log</code>，<b>只用 shell 命令</b>（awk / sort / uniq / grep / head）分别算出：① Top3 IP ② 5xx 接口 ③ 耗时超过 1000ms 的请求，结果要和 Java 版一致。命令和输出整理进 <code>java-365/day148/commands.md</code>。",
    ai: "请扮演资深运维面试官，给我一个\"线上接口突然变慢\"的场景。我每说一条排查命令，你就编一份合理的输出给我看，引导我一步步缩小范围。不要直接告诉我根因，我定位到根因后再点评我的排查顺序哪里可以更快。",
  },

  149: {
    goal: "画出三次握手、四次挥手每一步的报文（SYN / ACK / FIN、seq / ack）和双方状态，说清为什么是三次、为什么要 TIME_WAIT",
    why: "TCP 握手挥手是网络面试第一题；线上的 TIME_WAIT / CLOSE_WAIT 堆积、连接池和 backlog 配置都要靠它来理解",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>MSL</td><td>报文在网络里最长能活多久；Linux 的 TIME_WAIT 固定 60 秒</td></tr><tr><td>RST</td><td>TCP 的“强制断开”包，收到后连接立刻作废</td></tr><tr><td>四元组</td><td>源 IP、源端口、目的 IP、目的端口，唯一确定一条连接</td></tr><tr><td>ISN 随机</td><td>初始序号随机生成，防旧连接的包混进来，也防别人伪造</td></tr><tr><td>tcp_tw_reuse</td><td>Linux 参数：允许发起新连接时复用 TIME_WAIT 的端口</td></tr><tr><td>EADDRNOTAVAIL</td><td>本地端口用光了，connect 报“无法分配请求的地址”</td></tr></table>
<p><b>结论</b>：TCP 是<b>可靠的字节流</b>。可靠靠的是"序号 + 确认 + 超时重传"；握手的本质是<b>双方交换并确认初始序号（ISN）</b>，挥手的本质是<b>两个方向分别关闭</b>。</p>
<p><b>三次握手</b>（客户端 ISN=100，服务端 ISN=300）</p>
<pre>客户端                         服务端（已 listen）
  SYN seq=100           ──▶   CLOSED→SYN_SENT  /  LISTEN→SYN_RCVD
  ◀── SYN+ACK seq=300 ack=101
  ACK seq=101 ack=301   ──▶   双方 ESTABLISHED</pre>
<ul>
<li><b>ack = 对方 seq + 1</b>：SYN 和 FIN 虽然不带数据，但各占 1 个序号。数据传输时 ack = 对方下一个要发的字节号。</li>
<li><b>为什么是三次</b>：① 双方都要确认"我能发、你能收"，两次只证明了服务端能收发、客户端能发；② 防止网络里滞留的<b>旧 SYN</b> 突然到达，服务端白白建立连接（客户端收到不认识的 SYN+ACK 会回 RST）；③ 同步双方 ISN。四次没必要，因为服务端的 SYN 和 ACK 可以合并成一个包。</li>
<li><b>两个队列</b>：SYN 到达放进<b>半连接队列</b>，第三次 ACK 到达后移入<b>全连接队列</b>，等应用 accept()。SYN Flood 攻击就是只发 SYN 不回 ACK，打满半连接队列，防御靠 <code>tcp_syncookies</code>。全连接队列长度由 backlog 决定，Spring Boot 里是 <code>server.tomcat.accept-count</code>。</li>
</ul>
<p><b>四次挥手</b>（客户端主动关闭）</p>
<pre>  FIN          ──▶   客户端 FIN_WAIT_1
  ◀── ACK            服务端 CLOSE_WAIT，客户端 FIN_WAIT_2
       （服务端把剩下的数据发完）
  ◀── FIN            服务端 LAST_ACK
  ACK          ──▶   客户端 TIME_WAIT（等 2MSL）→ CLOSED，服务端 CLOSED</pre>
<ul>
<li><b>为什么四次</b>：TCP 是全双工，每个方向单独关。服务端收到 FIN 时可能还有数据没发完，所以 ACK 先回，FIN 等数据发完再发，不能合并。</li>
<li><b>TIME_WAIT 为什么要等 2MSL</b>（Linux 固定 60 秒）：① 最后一个 ACK 可能丢失，对方会重发 FIN，自己还在才能再回 ACK；② 让这条连接残留在网络里的旧报文全部过期，不会串到下一个相同四元组的新连接里。</li>
<li><b>谁会有 TIME_WAIT</b>：<b>主动关闭的一方</b>。BFF 用短连接疯狂调 Java 时，BFF 机器上会堆满 TIME_WAIT，端口耗尽后报 <code>EADDRNOTAVAIL</code>。解决：HTTP keep-alive + 连接池复用连接，必要时开 <code>tcp_tw_reuse</code>。</li>
<li><b>CLOSE_WAIT 堆积</b>是被动关闭方没调 close，几乎都是代码 bug，不是调内核参数能解决的。</li>
</ul>
<p><b>TCP 怎么做到可靠</b></p>
<table>
<tr><th>机制</th><th>解决什么</th></tr>
<tr><td>序号 + 确认 + 重传</td><td>丢包重发、乱序重排、重复丢弃</td></tr>
<tr><td>滑动窗口（流量控制）</td><td>接收方处理不过来时让发送方慢一点，和 Stream 背压是一个思路</td></tr>
<tr><td>拥塞控制</td><td>慢启动、拥塞避免、快重传、快恢复，防止把整个网络打爆</td></tr>
</table>
<table>
<tr><th></th><th>TCP</th><th>UDP</th></tr>
<tr><td>连接</td><td>要握手</td><td>直接发</td></tr>
<tr><td>可靠性</td><td>不丢、不乱、不重</td><td>尽力而为</td></tr>
<tr><td>边界</td><td>字节流，没有消息边界（所以有"粘包"，要靠协议分帧）</td><td>一个数据报就是一条消息</td></tr>
<tr><td>场景</td><td>HTTP/1.1、HTTP/2、MySQL、Redis</td><td>DNS、音视频、QUIC（HTTP/3）</td></tr>
</table>
<p><b>面试这样答：</b>三次握手是客户端发 SYN、服务端回 SYN+ACK、客户端再回 ACK，目的是确认双方收发能力并同步初始序号，三次还能防止历史 SYN 导致的无效连接。挥手要四次，因为 TCP 全双工，被动方收到 FIN 后可能还有数据要发，ACK 和 FIN 要分开。主动关闭方最后进入 TIME_WAIT 等 2MSL，一是保证最后的 ACK 丢了能重发，二是让旧报文过期。线上短连接多会导致 TIME_WAIT 堆积，用连接池和 keep-alive 解决；CLOSE_WAIT 多则是代码没关连接。</p>`,
    code: { file: "TcpState.java", verified: true, src: "import java.util.*;\n\n// 用状态机模拟 TCP 三次握手、数据传输、四次挥手（客户端主动关闭）\npublic class TcpState {\n    enum S { CLOSED, LISTEN, SYN_SENT, SYN_RCVD, ESTABLISHED, FIN_WAIT_1, FIN_WAIT_2, CLOSE_WAIT, LAST_ACK, TIME_WAIT }\n\n    static class Peer {\n        final String name;\n        S state;\n        long seq; // 自己的序号，真实 TCP 是随机 ISN，这里固定方便看\n        Peer(String name, S init, long isn) { this.name = name; this.state = init; this.seq = isn; }\n        void to(S next) {\n            System.out.printf(\"  %-6s %-11s -> %s%n\", name, state, next);\n            state = next;\n        }\n    }\n\n    static void send(Peer from, String flags, long seq, long ack) {\n        System.out.printf(\"%s 发送 [%s] seq=%d ack=%d%n\", from.name, flags, seq, ack);\n    }\n\n    public static void main(String[] args) {\n        Peer c = new Peer(\"客户端\", S.CLOSED, 100);\n        Peer s = new Peer(\"服务端\", S.LISTEN, 300); // 服务端已 listen()\n\n        System.out.println(\"== 三次握手 ==\");\n        send(c, \"SYN\", c.seq, 0);            c.to(S.SYN_SENT);\n        send(s, \"SYN,ACK\", s.seq, c.seq + 1); s.to(S.SYN_RCVD); // SYN 消耗 1 个序号\n        send(c, \"ACK\", c.seq + 1, s.seq + 1); c.to(S.ESTABLISHED); s.to(S.ESTABLISHED);\n        c.seq++; s.seq++;\n\n        System.out.println(\"== 传输 5 字节 ==\");\n        send(c, \"PSH,ACK\", c.seq, s.seq);    // 数据 \"hello\"\n        c.seq += 5;\n        send(s, \"ACK\", s.seq, c.seq);        // 确认号 = 对方下一个要发的字节\n\n        System.out.println(\"== 四次挥手 ==\");\n        send(c, \"FIN\", c.seq, s.seq);         c.to(S.FIN_WAIT_1);\n        send(s, \"ACK\", s.seq, c.seq + 1);     s.to(S.CLOSE_WAIT); c.to(S.FIN_WAIT_2);\n        System.out.println(\"  （服务端还能继续发剩余数据，发完才关）\");\n        send(s, \"FIN\", s.seq, c.seq + 1);     s.to(S.LAST_ACK);\n        send(c, \"ACK\", c.seq + 1, s.seq + 1); c.to(S.TIME_WAIT); s.to(S.CLOSED);\n        System.out.println(\"  客户端等待 2MSL，防止最后的 ACK 丢失\");\n        c.to(S.CLOSED);\n\n        // 非法事件：ESTABLISHED 之前不能发数据\n        Map<S, Set<String>> allowed = Map.of(S.SYN_SENT, Set.of(\"SYN,ACK\"), S.ESTABLISHED, Set.of(\"PSH\", \"FIN\", \"ACK\"));\n        System.out.println(\"SYN_SENT 收到 PSH 合法吗：\" + allowed.get(S.SYN_SENT).contains(\"PSH\"));\n    }\n}", run: "java TcpState.java", output: "== 三次握手 ==\n客户端 发送 [SYN] seq=100 ack=0\n  客户端    CLOSED      -> SYN_SENT\n服务端 发送 [SYN,ACK] seq=300 ack=101\n  服务端    LISTEN      -> SYN_RCVD\n客户端 发送 [ACK] seq=101 ack=301\n  客户端    SYN_SENT    -> ESTABLISHED\n  服务端    SYN_RCVD    -> ESTABLISHED\n== 传输 5 字节 ==\n客户端 发送 [PSH,ACK] seq=101 ack=301\n服务端 发送 [ACK] seq=301 ack=106\n== 四次挥手 ==\n客户端 发送 [FIN] seq=106 ack=301\n  客户端    ESTABLISHED -> FIN_WAIT_1\n服务端 发送 [ACK] seq=301 ack=107\n  服务端    ESTABLISHED -> CLOSE_WAIT\n  客户端    FIN_WAIT_1  -> FIN_WAIT_2\n  （服务端还能继续发剩余数据，发完才关）\n服务端 发送 [FIN] seq=301 ack=107\n  服务端    CLOSE_WAIT  -> LAST_ACK\n客户端 发送 [ACK] seq=107 ack=302\n  客户端    FIN_WAIT_2  -> TIME_WAIT\n  服务端    LAST_ACK    -> CLOSED\n  客户端等待 2MSL，防止最后的 ACK 丢失\n  客户端    TIME_WAIT   -> CLOSED\nSYN_SENT 收到 PSH 合法吗：false" },
    quiz: [
      { code: "客户端发 SYN seq=1000，服务端回 SYN+ACK 时 ack 是多少？", opts: ["1000","1001","随机值"], ans: 1, explain: "SYN 占一个序号，ack 表示\"期望你下一个序号是 1001\"。" },
      { code: "客户端主动断开连接，哪一方会进入 TIME_WAIT？", opts: ["客户端","服务端","双方都会"], ans: 0, explain: "TIME_WAIT 出现在主动关闭的一方。如果是服务端主动关（例如 Nginx 关闭空闲连接），服务端就会有 TIME_WAIT。" },
      { code: "为什么握手是三次，挥手却要四次？", opts: ["挥手要多确认一次更安全","握手时服务端的 SYN 和 ACK 能合并；挥手时被动方可能还有数据没发完，ACK 和 FIN 要分开","历史原因，没有道理"], ans: 1, explain: "TCP 全双工，每个方向单独关闭。" },
      { code: "SYN Flood 攻击打满的是哪个队列？", opts: ["全连接队列（accept 队列）","半连接队列（SYN 队列）","发送缓冲区"], ans: 1, explain: "攻击者只发 SYN 不回最后的 ACK，连接一直停在 SYN_RCVD，占满半连接队列。用 syncookies 防御。" },
    ],
    recall: [
      ["为什么是三次握手而不是两次？", "确认双方都能收发并同步初始序号；防止网络里滞留的旧 SYN 让服务端建立无效连接。"],
      ["TIME_WAIT 的作用和危害？", "等 2MSL 保证最后 ACK 能重传、让旧报文过期；短连接多时会占满本地端口，用连接池 / keep-alive 解决。"],
      ["TCP 和 UDP 的核心区别？", "TCP 面向连接、可靠、字节流、有流量和拥塞控制；UDP 无连接、不保证可靠、按数据报收发、开销小。"],
    ],
    task: "在本机执行 <code>ss -tan | awk '{print $1}' | sort | uniq -c</code>，统计当前各 TCP 状态的连接数；然后开一个终端 <code>curl -s https://www.baidu.com &gt; /dev/null</code>，马上再统计一次，找到新出现的 TIME_WAIT（macOS 用 <code>netstat -an -p tcp</code>）。把两次结果和你的解释写进 <code>java-365/day149/tcp.md</code>，并手画一张三次握手 + 四次挥手的时序图。",
    ai: "我刚学完 TCP 三次握手和四次挥手。请连续追问我 5 个由浅到深的问题（例如：第三次握手丢了会怎样、TIME_WAIT 太多怎么办、半连接队列满了会怎样），一次只问一个，我回答后你先指出不准确的地方，再问下一个，不要提前给答案。",
  },

  150: {
    goal: "说清 HTTP/1.1、HTTP/2、HTTP/3 各自解决了什么问题，能讲清 HTTPS（TLS 1.3）的握手过程和证书校验",
    why: "\"HTTP/2 比 1.1 好在哪\"\"HTTPS 怎么保证安全\"前后端都必问；你项目里的 SSE 流式、Nginx 反代、CDN 缓存都和这些细节相关",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>RTT</td><td>一个包发出去再收到回应的往返时间，像 ping 值</td></tr><tr><td>0-RTT</td><td>复连时第一个包就带上请求数据，不用等握手完成</td></tr><tr><td>ECDHE</td><td>每次连接临时生成密钥对来协商会话密钥，带来前向安全</td></tr><tr><td>HPACK</td><td>HTTP/2 的头部压缩：重复出现的头用索引号代替</td></tr><tr><td>AES-GCM</td><td>握手后真正加密数据用的对称加密算法</td></tr><tr><td>103 Early Hints</td><td>正式响应前先回一个 103，让浏览器提前预加载资源</td></tr></table>
<p><b>结论</b>：HTTP 报文就是一段有格式的文本：<b>起始行 + 头部 + 空行 + body</b>。三个版本的演进主线只有一条：<b>减少等待</b>，也就是解决队头阻塞和握手太慢。</p>
<pre>POST /api/chat HTTP/1.1
Host: localhost
Content-Type: application/json
Content-Length: 10
（空行）
{"q":"hi"}</pre>
<p>TCP 是字节流，没有消息边界。HTTP/1.1 靠 <b>Content-Length</b> 或 <b>Transfer-Encoding: chunked</b>（流式输出、SSE 用的就是它）来判断 body 在哪结束，今天的代码手动实现了这个解析。</p>
<table>
<tr><th>版本</th><th>关键改进</th><th>遗留问题</th></tr>
<tr><td>HTTP/1.1</td><td>keep-alive 复用连接、Host 头（一台机器多个站点）、chunked</td><td><b>队头阻塞</b>：一个连接上请求只能排队，浏览器只好同域名开 6 个连接。雪碧图、合并打包、域名分片这些前端优化都是为了绕开它</td></tr>
<tr><td>HTTP/2</td><td><b>二进制分帧 + 多路复用</b>：一个连接上多个 stream 并发；HPACK 压缩头部</td><td>HTTP 层的队头阻塞解决了，但 <b>TCP 层</b>还在：丢一个包，所有 stream 都要等重传</td></tr>
<tr><td>HTTP/3</td><td>基于 UDP 的 <b>QUIC</b>：每个 stream 独立重传；握手 1-RTT，复连 0-RTT；连接迁移（Wi-Fi 切 4G 不断线）</td><td>部分网络会限制 UDP，要能回退到 HTTP/2</td></tr>
</table>
<p>HTTP/2 时代"合并成一个大 bundle"已经不是必须的，代码分割反而更好；服务端推送（Server Push）已经被 Chrome 移除，用 <code>103 Early Hints</code> 和 preload 替代。</p>
<p><b>状态码里面试爱问的几个</b></p>
<ul>
<li><b>301 / 302</b>：永久 / 临时重定向；<b>304</b>：协商缓存命中，没有 body。</li>
<li><b>401</b> 没登录、<b>403</b> 登录了但没权限、<b>429</b> 被限流。</li>
<li><b>502</b>：Nginx 连上游失败或上游返回了坏响应（Java 进程挂了）；<b>504</b>：上游超时没回（慢 SQL、大模型太慢），等多久由 Nginx 的 <code>proxy_read_timeout</code> 决定（默认 60 秒，第 132 天给 SSE 调大过它）；<b>499</b>：Nginx 特有，客户端等不及先断开了。</li>
</ul>
<p><b>缓存</b>：强缓存 <code>Cache-Control: max-age=31536000</code> 命中时浏览器根本不发请求；协商缓存带 <code>If-None-Match: ETag</code> 去问，没变就返回 304。前端打包文件名带 hash 配长缓存，<code>index.html</code> 用 <code>no-cache</code>。</p>
<p><b>HTTPS = HTTP + TLS</b>。TLS 1.3 的握手只要 1 个 RTT：</p>
<ol>
<li><b>ClientHello</b>：支持的加密套件 + 客户端的 ECDHE 公钥参数 + 随机数。</li>
<li><b>ServerHello</b>：选定套件 + 服务端的 ECDHE 参数 + <b>证书</b> + 用私钥对握手内容的签名 + Finished。</li>
<li><b>客户端校验证书</b>：证书链能追溯到系统内置的根 CA、签名正确、域名匹配、没过期没吊销。</li>
<li>双方用 ECDHE 各自算出<b>同一个会话密钥</b>，之后全部用对称加密（AES-GCM）。</li>
</ol>
<ul>
<li><b>为什么非对称 + 对称混合</b>：非对称加密慢，只用来协商密钥；对称加密快，用来传数据。</li>
<li><b>证书防的是中间人</b>：没有证书，攻击者可以把自己的公钥冒充成服务器的。</li>
<li><b>前向安全</b>：ECDHE 的密钥每次临时生成，就算服务器私钥以后泄露，也解不开以前录下的流量。TLS 1.2 用 RSA 交换密钥时没有这个性质，TLS 1.3 直接删掉了 RSA 密钥交换。</li>
</ul>
<p><b>面试这样答：</b>HTTP/1.1 支持长连接，但一个连接上请求要排队，有队头阻塞，浏览器只能开多个连接；HTTP/2 用二进制分帧和多路复用，一个连接并发多个请求，还压缩了头部，但底层 TCP 丢包时所有流都会阻塞；HTTP/3 换成基于 UDP 的 QUIC，每个流独立重传，握手更快还支持连接迁移。HTTPS 是在 TCP 之上加 TLS：用证书验证服务器身份防中间人，用 ECDHE 协商出会话密钥，之后用对称加密传数据，TLS 1.3 握手只要 1 个 RTT 且保证前向安全。</p>`,
    code: { file: "http-raw.mjs", verified: true, src: "// 不用 node:http，直接在 TCP 上手动拼装和解析 HTTP/1.1 报文\nimport net from 'node:net'\n\n// 解析一个报文：起始行 + 头部 + 空行 + 按 Content-Length 截取的 body\nfunction parse(buf) {\n  const end = buf.indexOf('\\r\\n\\r\\n')\n  if (end < 0) return null // 头还没收完整（TCP 是字节流，会分包）\n  const [start, ...lines] = buf.slice(0, end).split('\\r\\n')\n  const headers = Object.fromEntries(lines.map(l => {\n    const i = l.indexOf(':')\n    return [l.slice(0, i).toLowerCase(), l.slice(i + 1).trim()] // 头名不区分大小写\n  }))\n  const len = Number(headers['content-length'] ?? 0)\n  if (buf.length < end + 4 + len) return null // body 还没收完整\n  return { start, headers, body: buf.slice(end + 4, end + 4 + len), rest: buf.slice(end + 4 + len) }\n}\n\nconst server = net.createServer(sock => {\n  let buf = ''\n  sock.on('data', chunk => {\n    buf += chunk\n    let msg\n    while ((msg = parse(buf))) { // 同一个连接上可能连着好几个请求（keep-alive）\n      buf = msg.rest\n      const [method, path] = msg.start.split(' ')\n      const body = JSON.stringify({ method, path, got: msg.body })\n      console.log(`[服务端] ${msg.start} | host=${msg.headers.host} | body=${msg.body || '(空)'}`)\n      sock.write(`HTTP/1.1 200 OK\\r\\nContent-Type: application/json\\r\\nContent-Length: ${Buffer.byteLength(body)}\\r\\n\\r\\n${body}`)\n    }\n  })\n})\n\nserver.listen(0, '127.0.0.1', () => {\n  const { port } = server.address()\n  const client = net.connect(port, '127.0.0.1', () => {\n    const json = '{\"q\":\"hi\"}'\n    // 两个请求故意拆成三段发送，模拟 TCP 分包\n    const raw = 'GET /api/kb HTTP/1.1\\r\\nHost: localhost\\r\\n\\r\\n' +\n      `POST /api/chat HTTP/1.1\\r\\nHost: localhost\\r\\nContent-Type: application/json\\r\\nContent-Length: ${json.length}\\r\\n\\r\\n${json}`\n    client.write(raw.slice(0, 10))\n    setTimeout(() => client.write(raw.slice(10, 60)), 20)\n    setTimeout(() => client.write(raw.slice(60)), 40)\n  })\n  let buf = '', n = 0\n  client.on('data', chunk => {\n    buf += chunk\n    let msg\n    while ((msg = parse(buf))) {\n      buf = msg.rest\n      console.log(`[客户端] ${msg.start} | ${msg.headers['content-type']} | ${msg.body}`)\n      if (++n === 2) { client.end(); server.close(() => console.log('同一条 TCP 连接处理了 2 个请求')) }\n    }\n  })\n})", run: "node http-raw.mjs", output: "[服务端] GET /api/kb HTTP/1.1 | host=localhost | body=(空)\n[客户端] HTTP/1.1 200 OK | application/json | {\"method\":\"GET\",\"path\":\"/api/kb\",\"got\":\"\"}\n[服务端] POST /api/chat HTTP/1.1 | host=localhost | body={\"q\":\"hi\"}\n[客户端] HTTP/1.1 200 OK | application/json | {\"method\":\"POST\",\"path\":\"/api/chat\",\"got\":\"{\\\"q\\\":\\\"hi\\\"}\"}\n同一条 TCP 连接处理了 2 个请求" },
    quiz: [
      { code: "HTTP/2 彻底解决了队头阻塞吗？", opts: ["彻底解决了","只解决了 HTTP 层的；TCP 丢包时所有 stream 还是要等重传","完全没有解决"], ans: 1, explain: "TCP 层的队头阻塞要到 HTTP/3（QUIC）才解决。" },
      { code: "Nginx 返回 504，最可能是什么问题？", opts: ["Java 服务没启动","上游处理太慢，超过了 proxy_read_timeout","客户端主动断开"], ans: 1, explain: "502 是连不上或响应无效，504 是超时，499 是客户端先断开。" },
      { code: "HTTPS 里证书的作用是什么？", opts: ["加密传输的数据","证明这个公钥确实属于这个域名，防止中间人冒充","压缩数据"], ans: 1, explain: "数据是用协商出的会话密钥对称加密的，证书负责身份认证。" },
      { code: "同一个 TCP 连接上连着收到两个 HTTP/1.1 请求，服务端怎么知道第一个请求的 body 在哪结束？", opts: ["读到空行就结束","按 Content-Length（或 chunked 的块长度）截取","等连接关闭"], ans: 1, explain: "空行只是头部和 body 的分隔。keep-alive 下必须靠长度信息分帧，否则无法区分下一个请求。" },
    ],
    recall: [
      ["HTTP/1.1、2、3 的核心区别？", "1.1 长连接但排队；2 二进制分帧 + 多路复用 + 头部压缩，仍有 TCP 队头阻塞；3 基于 UDP 的 QUIC，流独立、握手快、连接迁移。"],
      ["HTTPS 握手过程（TLS 1.3）？", "ClientHello 带密钥参数 → ServerHello 回参数 + 证书 + 签名 → 客户端验证书 → 双方用 ECDHE 算出会话密钥 → 对称加密，1 个 RTT。"],
      ["502 和 504 的区别？", "502 是网关连不上上游或上游返回无效响应；504 是上游在超时时间内没有响应。"],
    ],
    task: "用 <code>curl -v https://你的域名或任意 HTTPS 站点</code> 观察 TLS 握手输出，找到协议版本、证书颁发者和 ALPN 协商出的 HTTP 版本；再用 <code>curl -o /dev/null -s -w \"dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer}\"</code> 测各阶段耗时。把结果和每项含义写进 <code>java-365/day150/http.md</code>。",
    ai: "请你扮演字节的前端 / 全栈面试官，围绕\"HTTP/2 和 HTTPS\"连续追问我，从\"HTTP/2 为什么快\"开始，一路问到 TCP 队头阻塞、QUIC、TLS 1.3 握手、前向安全。一次只问一个问题，我答完先给 1～10 分并指出漏点，再继续追问，不要直接告诉我标准答案。",
  },

  151: {
    goal: "讲清一次 DNS 解析经过哪几级、CDN 怎么把用户引到最近节点、四层和七层负载均衡的区别，并手写轮询、平滑加权轮询、一致性哈希",
    why: "系统设计题几乎都从\"用户请求怎么进到机器\"讲起；一致性哈希还会在分布式缓存、分库分表、网关路由里反复出现",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>GSLB</td><td>全局负载均衡：按用户位置把域名解析到最近的机房</td></tr><tr><td>HTTPS 卸载</td><td>Nginx 负责 TLS 解密，后面的服务只走普通 HTTP</td></tr><tr><td>灰度</td><td>新版本先只放一小部分流量，没问题再全量</td></tr><tr><td>限流</td><td>超过阈值的请求直接拒绝或排队，保护后端</td></tr><tr><td>keepalive</td><td>连接用完不关，留着给下一个请求复用</td></tr><tr><td>TreeMap.ceilingEntry</td><td>有序 Map 里找第一个 ≥ 给定 key 的项，即“顺时针找节点”</td></tr><tr><td>CRC32</td><td>一种校验和算法，这里当作每次结果都一样的哈希函数</td></tr></table>
<p><b>结论</b>：一个请求进入机房要过三关：<b>DNS 把域名变成 IP</b>，<b>CDN 让静态资源就近返回</b>，<b>负载均衡把动态请求分给多台机器</b>。</p>
<p><b>DNS 解析顺序</b></p>
<ol>
<li>浏览器缓存 → 操作系统缓存和 <code>/etc/hosts</code>。</li>
<li>问<b>本地 DNS</b>（运营商或公司的 DNS、8.8.8.8）。浏览器到本地 DNS 是<b>递归查询</b>：你只问一次，它负责给你最终结果。</li>
<li>本地 DNS 没缓存时做<b>迭代查询</b>：问根服务器 → 被告知去问 <code>.com</code> → 再被告知去问 <code>example.com</code> 的权威服务器 → 拿到记录。</li>
</ol>
<table>
<tr><th>记录</th><th>含义</th></tr>
<tr><td>A / AAAA</td><td>域名 → IPv4 / IPv6</td></tr>
<tr><td>CNAME</td><td>别名，指向另一个域名（接 CDN 就是把域名 CNAME 到 CDN 厂商）</td></tr>
<tr><td>NS</td><td>这个域由哪台 DNS 服务器负责</td></tr>
<tr><td>TXT</td><td>验证域名所有权、SPF 等</td></tr>
</table>
<ul>
<li><b>TTL</b>：记录能缓存多久。切换 IP 前要提前把 TTL 调小，否则一部分用户会一直访问旧 IP。</li>
<li><b>DNS 劫持</b>：运营商返回错误 IP。App 端常用 <b>HTTPDNS</b>，直接用 HTTP 问云厂商要 IP，绕过本地 DNS。</li>
</ul>
<p><b>CDN</b>：静态域名 CNAME 到 CDN，CDN 的调度 DNS（GSLB）根据用户 IP 返回<b>最近且负载低</b>的边缘节点。边缘节点有缓存就直接返回，没有就<b>回源</b>到你的服务器拿，再按 Cache-Control 缓存。前端发版时，带 hash 的文件不用刷新，<code>index.html</code> 设置 no-cache 或发版后主动刷新 CDN。</p>
<p><b>四层 vs 七层负载均衡</b></p>
<table>
<tr><th></th><th>四层（LVS、云 NLB）</th><th>七层（Nginx、云 ALB、网关）</th></tr>
<tr><td>看什么</td><td>只看 IP + 端口，转发 TCP 包</td><td>看 URL、Header、Cookie</td></tr>
<tr><td>能力</td><td>性能极高，功能少</td><td>按路径路由、HTTPS 卸载、限流、灰度</td></tr>
</table>
<p>大厂常见链路：<b>DNS → LVS（四层）→ Nginx 集群（七层）→ 应用实例</b>。</p>
<p><b>负载均衡算法</b></p>
<ul>
<li><b>轮询</b>：依次分配，最简单。</li>
<li><b>平滑加权轮询</b>（Nginx 默认）：每轮每个节点 <code>current += weight</code>，选 current 最大的，被选中的再减去总权重。权重 5:1:1 时得到 AABACAA，而不是 AAAAABC，避免把请求一股脑压到一台机器。</li>
<li><b>最少连接</b>：适合请求耗时差别大的场景，比如大模型长连接。</li>
<li><b>IP Hash / 一致性哈希</b>：同一个用户或同一个 key 固定落到同一台，用于会话保持、本地缓存命中。</li>
</ul>
<p><b>一致性哈希</b>：把节点和 key 都哈希到一个 0～2^32 的环上，key 顺时针找到的第一个节点就是它的归属。加一台机器只影响它逆时针方向的一小段，约 1/N 的 key 迁移（N 是加机器<b>之后</b>的总台数：3 台加到 4 台，新机器平均接管 1/4，今天代码 1 万个 key 迁了 2504 个）；普通取模 <code>hash % N</code> 从 3 台变 4 台，约 3/4 的 key 都要换位置，缓存会瞬间大面积失效。节点少时分布不均，用<b>虚拟节点</b>（每台机器放 100～200 个点）解决。注意：<b>Redis Cluster 用的是 16384 个哈希槽</b>，不是一致性哈希：每个 key 的槽号是 <code>CRC16(key) % 16384</code>（CRC16 也是一种校验和算法），每个节点负责一段槽，扩容时按槽整体迁移。</p>
<pre>upstream java_backend {
    server 10.0.0.1:8080 weight=5;
    server 10.0.0.2:8080 weight=1;
    # hash $arg_userId consistent;   # 改成一致性哈希
    keepalive 32;                     # 和上游保持长连接，避免 TIME_WAIT 堆积
}</pre>
<p><b>面试这样答：</b>DNS 先查浏览器和系统缓存，再递归问本地 DNS，本地 DNS 从根、顶级域到权威服务器迭代查询，结果按 TTL 缓存。静态资源通过 CNAME 接入 CDN，由调度 DNS 返回离用户最近的节点，未命中再回源。动态请求经过四层 LVS 和七层 Nginx 分发，常用平滑加权轮询、最少连接和一致性哈希。一致性哈希把节点和 key 放到环上，增减节点只迁移约 1/N 的数据，并用虚拟节点解决倾斜。</p>`,
    code: { file: "LoadBalance.java", verified: true, src: "import java.nio.charset.StandardCharsets;\nimport java.util.*;\nimport java.util.zip.CRC32;\n\n// 三种负载均衡算法：轮询、平滑加权轮询（Nginx 的做法）、带虚拟节点的一致性哈希\npublic class LoadBalance {\n    // 1. 轮询：下标 % 节点数\n    static int rr = 0;\n    static String roundRobin(List<String> nodes) { return nodes.get(rr++ % nodes.size()); }\n\n    // 2. 平滑加权轮询：每轮 current += weight，选最大的，被选中的再减去总权重\n    static String[] names = {\"A\", \"B\", \"C\"};\n    static int[] weight = {5, 1, 1}, current = new int[3];\n    static String smoothWeighted() {\n        int total = 0, best = 0;\n        for (int i = 0; i < names.length; i++) {\n            current[i] += weight[i];\n            total += weight[i];\n            if (current[i] > current[best]) best = i;\n        }\n        current[best] -= total;\n        return names[best];\n    }\n\n    // 3. 一致性哈希：节点和 key 都映射到 0～2^32 的环上，key 顺时针找第一个节点\n    static long hash(String s) {\n        CRC32 crc = new CRC32(); // 用 CRC32 保证每次运行结果一样（不用 hashCode）\n        crc.update(s.getBytes(StandardCharsets.UTF_8));\n        return crc.getValue();\n    }\n    static TreeMap<Long, String> ring(List<String> nodes, int vnodes) {\n        TreeMap<Long, String> r = new TreeMap<>();\n        for (String n : nodes) for (int i = 0; i < vnodes; i++) r.put(hash(n + \"#\" + i), n);\n        return r;\n    }\n    static String locate(TreeMap<Long, String> r, String key) {\n        Map.Entry<Long, String> e = r.ceilingEntry(hash(key));\n        return (e != null ? e : r.firstEntry()).getValue(); // 走到环尾就绕回开头\n    }\n\n    public static void main(String[] args) {\n        List<String> nodes = List.of(\"A\", \"B\", \"C\");\n        StringBuilder sb = new StringBuilder();\n        for (int i = 0; i < 6; i++) sb.append(roundRobin(nodes));\n        System.out.println(\"轮询     \" + sb);\n\n        sb.setLength(0);\n        for (int i = 0; i < 7; i++) sb.append(smoothWeighted());\n        System.out.println(\"平滑加权 \" + sb + \"（权重 5:1:1，A 不会连着 5 次）\");\n\n        // 一致性哈希：10000 个 key，先 3 个节点，再加 1 个节点\n        List<String> keys = new ArrayList<>();\n        for (int i = 0; i < 10000; i++) keys.add(\"user:\" + i);\n        TreeMap<Long, String> r3 = ring(nodes, 150);\n        TreeMap<Long, String> r4 = ring(List.of(\"A\", \"B\", \"C\", \"D\"), 150);\n        Map<String, Integer> dist = new TreeMap<>();\n        int moved = 0, movedToD = 0;\n        for (String k : keys) {\n            String before = locate(r3, k), after = locate(r4, k);\n            dist.merge(after, 1, Integer::sum);\n            if (!before.equals(after)) { moved++; if (after.equals(\"D\")) movedToD++; }\n        }\n        System.out.println(\"加节点后分布 \" + dist);\n        System.out.println(\"迁移 key \" + moved + \" 个，其中迁到 D 的 \" + movedToD + \" 个\");\n\n        // 对比：普通取模 hash % N，节点数从 3 变 4\n        int modMoved = 0;\n        for (String k : keys) if (hash(k) % 3 != hash(k) % 4) modMoved++;\n        System.out.println(\"取模迁移 key \" + modMoved + \" 个\");\n    }\n}", run: "java LoadBalance.java", output: "轮询     ABCABC\n平滑加权 AABACAA（权重 5:1:1，A 不会连着 5 次）\n加节点后分布 {A=2769, B=2663, C=2064, D=2504}\n迁移 key 2504 个，其中迁到 D 的 2504 个\n取模迁移 key 7489 个" },
    quiz: [
      { code: "平滑加权轮询，A:B:C 权重 5:1:1，前 7 次的选择顺序是？", opts: ["AAAAABC","AABACAA","ABCAAAA"], ans: 1, explain: "每轮 current 加上权重选最大，被选中的减去总权重 7，A 的请求被均匀打散。" },
      { code: "一致性哈希（带虚拟节点、数据均匀）从 3 台机器加到 4 台，大约多少比例的 key 需要迁移？", opts: ["约 1/4","约 3/4","全部"], ans: 0, explain: "加完共 4 台，新机器平均接管环上 1/4 的区间，只有落在这些区间的 key 迁移，今天代码 1 万个 key 迁了 2504 个。取模方式才是约 3/4。" },
      { code: "Redis Cluster 的数据分片用的是一致性哈希吗？", opts: ["是","不是，用的是 CRC16(key) % 16384 的哈希槽","是随机分配"], ans: 1, explain: "槽位分配给节点，扩容时迁移槽位，这是面试常见陷阱。" },
      { code: "DNS 记录已经改成新 IP，但一部分用户半天还在访问旧 IP，最可能的原因？", opts: ["DNS 改错了","旧记录还在各级缓存里，没到 TTL","CDN 坏了"], ans: 1, explain: "迁移前先把 TTL 调小，等旧 TTL 过期后再切换。" },
    ],
    recall: [
      ["DNS 递归查询和迭代查询的区别？", "递归：客户端问本地 DNS，本地 DNS 负责给出最终结果；迭代：本地 DNS 依次问根、顶级域、权威服务器，每一级只告诉它下一步去问谁。"],
      ["四层和七层负载均衡的区别？", "四层只看 IP 和端口转发 TCP，性能高；七层能解析 HTTP，按 URL / Header 路由，做 HTTPS 卸载和灰度。"],
      ["一致性哈希解决什么问题？虚拟节点干什么？", "解决增减节点时大量 key 迁移的问题，只迁移约 1/N；虚拟节点让每台机器在环上分布更均匀，避免倾斜。"],
    ],
    task: "在 <code>LoadBalance.java</code> 基础上加一个\"<b>最少连接</b>\"策略：每个节点记录当前连接数，请求进来选连接数最少的（相同时选下标小的），请求结束时连接数减 1。模拟 6 个请求，其中第 1、2 个请求一直不结束，打印每次选中的节点。再用 <code>dig +trace www.baidu.com</code> 看一次真实的迭代查询，把输出贴进 <code>java-365/day151/dns.md</code>。",
    ai: "我刚写完轮询、平滑加权轮询和一致性哈希。请出一道系统设计小题：一个有 8 台机器的缓存集群要扩容到 10 台，问我怎么设计路由让缓存命中率不雪崩。只通过提问引导我（例如\"取模会怎样？\"\"虚拟节点设多少？\"），不要直接给方案，最后点评我的答案。",
  },

  152: {
    goal: "用\"输入 URL 到页面展示\"一道题，把 DNS、TCP、TLS、HTTP、CDN、后端处理、浏览器渲染串成 3 分钟回答，并能算出不同协议要几个 RTT",
    why: "这道题是前后端面试出场率最高的综合题；你的前端背景能把渲染部分讲得比纯后端深，后端部分又是这一周的成果，正好体现全栈",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>幂等</td><td>同一个请求执行 1 次和执行 N 次，结果一样</td></tr><tr><td>ALPN</td><td>TLS 握手时顺便商量好用 HTTP/2 还是 HTTP/1.1</td></tr><tr><td>CSSOM</td><td>CSS 解析成的对象树，和 DOM 合并成渲染树</td></tr><tr><td>合成层</td><td>单独交给 GPU 画的图层，transform 动画不触发重排</td></tr><tr><td>流式 SSR</td><td>服务端边渲染边把 HTML 一段段发出去</td></tr><tr><td>BFF / DispatcherServlet / Filter</td><td>见第 132 天 / 第 122 天</td></tr><tr><td>HSTS</td><td>服务器告诉浏览器：以后只用 HTTPS 访问我</td></tr><tr><td>会话票据</td><td>上次 TLS 连接留下的凭证，复连时凭它省掉握手（0-RTT）</td></tr></table>
<p><b>结论</b>：这道题没有标准长度，考的是<b>能不能按顺序讲清楚、在面试官追问的地方讲得深</b>。按下面 8 步答，每一步一句话，面试官追问哪步就展开哪步。</p>
<ol>
<li><b>解析 URL 与查缓存</b>：补全协议，HSTS 强制 HTTPS；先查 Service Worker 和强缓存，命中就直接从内存或磁盘缓存读，不发请求；强缓存过期了才带着 ETag 去问服务器，资源没变就回 304，这叫协商缓存。</li>
<li><b>DNS</b>：浏览器 / 系统缓存 → 本地 DNS 递归 → 根、顶级域、权威迭代；CNAME 到 CDN 时返回最近的边缘节点 IP。</li>
<li><b>TCP 三次握手</b>：1 个 RTT。</li>
<li><b>TLS 握手</b>：TLS 1.3 是 1 个 RTT，验证证书、协商会话密钥；ALPN 协商用 HTTP/2 还是 1.1。</li>
<li><b>发 HTTP 请求</b>：经过 CDN / LVS / Nginx，转发给 Next.js BFF，再到 Spring Boot：Filter → DispatcherServlet → Controller → Service → Redis / MySQL。<b>后端岗就在这里展开。</b></li>
<li><b>返回响应</b>：状态码、缓存头、gzip / br 压缩，HTML 可能是流式 SSR 一段一段返回。</li>
<li><b>浏览器渲染</b>：解析 HTML 建 DOM，CSS 建 CSSOM，合成渲染树 → 布局 → 绘制 → 合成层上 GPU。CSS 阻塞渲染，普通 script 阻塞解析，所以用 defer / async。<b>前端岗就在这里展开。</b></li>
<li><b>连接复用</b>：keep-alive 复用连接，空闲超时后由一方四次挥手关闭。</li>
</ol>
<p><b>RTT 账本</b>（假设一次往返 50ms，不算 DNS）：</p>
<table>
<tr><th>组合</th><th>建连</th><th>首字节</th></tr>
<tr><td>HTTP/1.1 + TLS 1.2</td><td>TCP 1 + TLS 2</td><td>4 RTT ≈ 200ms</td></tr>
<tr><td>HTTP/2 + TLS 1.3</td><td>TCP 1 + TLS 1</td><td>3 RTT ≈ 150ms</td></tr>
<tr><td>HTTP/3 首次</td><td>QUIC 1（传输和加密握手合并）</td><td>2 RTT ≈ 100ms</td></tr>
<tr><td>HTTP/3 0-RTT 复连</td><td>0</td><td>1 RTT ≈ 50ms</td></tr>
</table>
<p>这张表说明了为什么移动端首屏优化要做 <b>preconnect / dns-prefetch</b>、为什么 CDN 节点要离用户近：RTT 才是首屏的大头。</p>
<p><b>高频追问清单</b></p>
<table>
<tr><th>追问</th><th>答题要点</th></tr>
<tr><td>GET 和 POST 区别</td><td>语义不同：GET 取数据，应该幂等、可缓存；POST 提交数据。本质都是 TCP 上的 HTTP 报文，"GET 不能带 body、POST 更安全"都不准确，安全靠 HTTPS</td></tr>
<tr><td>跨域 CORS</td><td>浏览器的限制，不是服务端的。非简单请求（JSON、自定义头 Authorization）会先发 OPTIONS 预检。后端在网关统一配 Access-Control-Allow-*；用 BFF 同域转发可以根本避开跨域</td></tr>
<tr><td>Cookie / Session / Token</td><td>Session 状态在服务端，扩容要共享存储；JWT 无状态但难以主动失效，要配合短过期 + Refresh Token。Cookie 记得设 HttpOnly、Secure、SameSite</td></tr>
<tr><td>WebSocket vs SSE</td><td>WebSocket 双向、要升级协议；SSE 单向、就是普通 HTTP 流，自动重连，大模型流式输出首选 SSE</td></tr>
<tr><td>HTTP keep-alive vs TCP keepalive</td><td>前者是复用连接发多个请求；后者是内核定期发探测包，检查连接是否还活着</td></tr>
</table>
<p><b>面试这样答：</b>输入 URL 后浏览器先查强缓存，没命中就做 DNS 解析，经本地 DNS 迭代查询拿到 IP，静态资源会解析到 CDN 节点。然后 TCP 三次握手、TLS 握手验证证书并协商密钥，发送 HTTP 请求，请求经过负载均衡和 Nginx 到 BFF 和 Java 服务，处理后返回响应。浏览器解析 HTML 和 CSS 生成渲染树，布局、绘制、合成后显示页面，连接通过 keep-alive 复用。HTTP/1.1 加 TLS 1.2 要 4 个 RTT 才拿到首字节，HTTP/3 首次只要 2 个。</p>`,
    code: { file: "url-journey.mjs", verified: true, src: "// \"输入 URL 到页面出来\"：模拟 DNS 迭代查询 + 统计建连要几个 RTT\n// 假的 DNS 世界：根 → 顶级域 → 权威服务器（真实场景里每一跳都是一次 UDP 查询）\nconst ZONES = {\n  '.': { 'com.': 'NS a.gtld-servers.net', 'net.': 'NS b.gtld-servers.net' },\n  'com.': { 'example.com.': 'NS ns1.example.com' },\n  'net.': { 'cdn.net.': 'NS ns1.cdn.net' },\n  'example.com.': { 'www.example.com.': 'CNAME www.example.com.cdn.net.' },\n  'cdn.net.': { 'www.example.com.cdn.net.': 'A 203.0.113.7' },\n}\nconst cache = new Map() // 本地 DNS 服务器（运营商 / 8.8.8.8）的缓存，真实场景按 TTL 过期\n\n// 本地 DNS 替浏览器跑腿：从根开始，一级一级问下去\nfunction resolve(name, trace) {\n  if (cache.has(name)) { trace.push(`缓存命中 ${name}`); return cache.get(name) }\n  let zone = '.'\n  while (true) {\n    // 在当前区里找\"最长的、是 name 后缀的\"记录\n    const key = Object.keys(ZONES[zone]).filter(k => name.endsWith(k)).sort((a, b) => b.length - a.length)[0]\n    const [type, value] = ZONES[zone][key].split(' ')\n    trace.push(`问 ${zone} → ${type} ${value}`)\n    if (type === 'NS') { zone = key; continue } // 被告知\"去问下一级\"\n    // CNAME 是别名：换个名字从头再解析，CDN 就是这么接入的\n    const ip = type === 'CNAME' ? resolve(value, trace) : value\n    cache.set(name, ip)\n    return ip\n  }\n}\n\nfor (const round of [1, 2]) {\n  const trace = []\n  const ip = resolve('www.example.com.', trace)\n  console.log(`第 ${round} 次访问 www.example.com：${ip}，查询 ${trace.length} 步`)\n  trace.forEach(t => console.log('  ' + t))\n}\n\n// 拿到 IP 后，要几个 RTT 才能收到第一个字节（不算 DNS）\nconst plans = [\n  ['HTTP/1.1 + TLS 1.2', { tcp: 1, tls: 2, req: 1 }],\n  ['HTTP/2 + TLS 1.3', { tcp: 1, tls: 1, req: 1 }],\n  ['HTTP/3 首次连接', { tcp: 0, tls: 1, req: 1 }], // QUIC 把传输握手和加密握手合成一次\n  ['HTTP/3 0-RTT 复连', { tcp: 0, tls: 0, req: 1 }], // 带着上次的会话票据，第一个包就带请求\n]\nconst RTT = 50 // 假设一次往返 50ms（跨省移动网络常见值）\nfor (const [name, p] of plans) {\n  const n = p.tcp + p.tls + p.req\n  console.log(`${name} | TCP ${p.tcp} + TLS ${p.tls} + 请求 ${p.req} = ${n} RTT ≈ ${n * RTT}ms`)\n}", run: "node url-journey.mjs", output: "第 1 次访问 www.example.com：203.0.113.7，查询 6 步\n  问 . → NS a.gtld-servers.net\n  问 com. → NS ns1.example.com\n  问 example.com. → CNAME www.example.com.cdn.net.\n  问 . → NS b.gtld-servers.net\n  问 net. → NS ns1.cdn.net\n  问 cdn.net. → A 203.0.113.7\n第 2 次访问 www.example.com：203.0.113.7，查询 1 步\n  缓存命中 www.example.com.\nHTTP/1.1 + TLS 1.2 | TCP 1 + TLS 2 + 请求 1 = 4 RTT ≈ 200ms\nHTTP/2 + TLS 1.3 | TCP 1 + TLS 1 + 请求 1 = 3 RTT ≈ 150ms\nHTTP/3 首次连接 | TCP 0 + TLS 1 + 请求 1 = 2 RTT ≈ 100ms\nHTTP/3 0-RTT 复连 | TCP 0 + TLS 0 + 请求 1 = 1 RTT ≈ 50ms" },
    quiz: [
      { code: "强缓存（Cache-Control: max-age）命中时，浏览器会向服务器发请求吗？", opts: ["会，服务器返回 304","不会，直接从内存或磁盘缓存读取","会，但不带 body"], ans: 1, explain: "304 是协商缓存。强缓存命中时 Network 面板显示 200 (from disk cache)。" },
      { code: "前端发 fetch(url, { headers: { Authorization: \"Bearer x\" } }) 跨域请求，会发生什么？", opts: ["直接发送","先发一个 OPTIONS 预检请求，通过后才发正式请求","浏览器直接拦截不发"], ans: 1, explain: "带自定义头或 Content-Type 为 application/json 都属于非简单请求，需要预检。" },
      { code: "HTTP/3 首次连接，不算 DNS，最快几个 RTT 能收到首字节？", opts: ["1","2","3","4"], ans: 1, explain: "QUIC 把传输握手和 TLS 握手合成 1 个 RTT，再加 1 个 RTT 的请求响应。" },
      { code: "下面关于 GET 和 POST 的说法，哪个最准确？", opts: ["GET 不能带 body","POST 比 GET 安全，因为参数不在 URL 里","主要是语义区别：GET 应该幂等、可缓存，POST 用来提交数据"], ans: 2, explain: "两者都是 HTTP 报文，安全性要靠 HTTPS。" },
    ],
    recall: [
      ["输入 URL 到页面展示的主线？", "查缓存 → DNS → TCP 握手 → TLS 握手 → 发请求（CDN / LB / 应用）→ 响应 → 解析渲染（DOM、CSSOM、布局、绘制、合成）→ 连接复用。"],
      ["为什么 HTTP/3 首屏更快？", "QUIC 把传输和加密握手合并成 1 个 RTT，复连可以 0-RTT，并且没有 TCP 队头阻塞。"],
      ["CORS 预检什么时候发生？", "非简单请求：方法不是 GET / HEAD / POST，或带自定义头、Content-Type 为 application/json 等，浏览器会先发 OPTIONS。"],
    ],
    task: "用手机录音或对着镜子，<b>不看稿</b>讲一遍\"输入 URL 到页面展示\"，控制在 3 分钟。然后写下文字稿 <code>java-365/day152/url.md</code>，在第 5 步（后端）和第 7 步（渲染）各加一段 1 分钟的展开版，作为面试官追问时的备用答案。",
    ai: "请你扮演阿里的全栈面试官，问我\"从输入 URL 到页面展示发生了什么\"。我先完整回答一遍，你再从我回答里最薄弱的环节开始追问 3 层（例如 DNS → HTTPDNS → DNS 劫持），一次只问一个问题。最后按\"完整性、深度、条理\"三项打分，并告诉我哪一步最该补。",
  },

  153: {
    goal: "项目日 M22：给 Java 后端补上核心 Service 单元测试和 Testcontainers 接口集成测试，mvn test 一条命令全部通过",
    why: "后端从 TS 迁到 Java 后，没有测试就不敢重构；\"你们怎么保证代码质量 / 测试怎么写\"是高级岗必问，用 Testcontainers 起真实 MySQL 是明显的加分项",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Mockito</td><td>Java 的 mock 库，造假依赖对象，像 jest.fn / vi.mock</td></tr><tr><td>AssertJ</td><td>链式断言：assertThat(x).isEqualTo(y)，像 expect</td></tr><tr><td>@ExtendWith</td><td>给 JUnit 5 挂扩展；MockitoExtension 初始化 @Mock</td></tr><tr><td>@InjectMocks</td><td>创建被测对象，并把 @Mock 的假对象注入进去</td></tr><tr><td>Flyway</td><td>数据库迁移工具，按版本号执行 SQL 脚本，像 Prisma migrate</td></tr><tr><td>@ServiceConnection</td><td>Boot 3.1+：把测试容器的地址自动配成数据源</td></tr><tr><td>JaCoCo</td><td>Java 的测试覆盖率工具，像前端的 istanbul / c8</td></tr><tr><td>H2</td><td>Java 写的内存数据库，随测试启动、结束即清空</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，目标对应 M22：核心业务覆盖率 60% 以上、Testcontainers 起真实 MySQL、<code>mvn test</code> 一条命令全绿。先跑一下下面的代码，看看 JUnit 底层到底在做什么：<b>用注解标记测试方法，反射调用，每个测试一个新实例</b>。</p>
<p><b>第 1 步：依赖（15 分钟）</b></p>
<ul>
<li><code>spring-boot-starter-test</code> 已经带了 JUnit 5、Mockito、AssertJ，不用单独加。</li>
<li>再加 <code>org.testcontainers:junit-jupiter</code>、<code>org.testcontainers:mysql</code> 和 <code>spring-boot-testcontainers</code>（Spring Boot 3.1+ 支持 <code>@ServiceConnection</code>，自动把容器地址注入数据源，不用手写配置）。</li>
<li>坑：先确认本机 <code>docker ps</code> 能用。Mac 上用 Colima / OrbStack 时可能要设置 <code>DOCKER_HOST</code>。</li>
</ul>
<p><b>第 2 步：选测试对象（15 分钟）</b>。按测试金字塔分配：<b>单元测试多</b>（毫秒级，不起 Spring）、<b>切片测试</b>（<code>@WebMvcTest</code> 只测 Controller 层）、<b>集成测试少而关键</b>（起完整应用 + 真实数据库）。优先覆盖：会话创建与上限、知识库权限判断、限流、统一异常处理。</p>
<p><b>第 3 步：Service 单元测试（50 分钟）</b></p>
<pre>@ExtendWith(MockitoExtension.class)
class SessionServiceTest {
    @Mock SessionMapper mapper;
    @InjectMocks SessionService service;

    @Test
    void 超过上限时拒绝创建() {
        when(mapper.countByUser(1L)).thenReturn(20);            // given
        assertThatThrownBy(() -&gt; service.create(1L, "新会话"))   // when + then
            .isInstanceOf(BizException.class).hasMessageContaining("上限");
        verify(mapper, never()).insert(any());                  // 没有写库
    }
}</pre>
<p>一个测试只验证一件事，命名写清"什么场景下期望什么结果"，按 given / when / then 三段写。</p>
<ul>
<li><b>测试实例的生命周期</b>：JUnit 5 默认是 <code>PER_METHOD</code>，每个 @Test 方法都会 new 一个新的测试类实例，字段不会在测试之间串（今天代码模拟的就是这个）。想让同一个类的测试共用一个实例，在类上加 <code>@TestInstance(TestInstance.Lifecycle.PER_CLASS)</code>。</li>
<li><b>@Mock 和 @MockitoBean</b>：@Mock 造出来的假对象只是普通 Mockito 对象，不进 Spring 容器，配合 @InjectMocks 用在不启动 Spring 的单元测试里。@MockitoBean（Spring Boot 3.4 起，旧版叫 @MockBean，已废弃）用在 @SpringBootTest / @WebMvcTest 里，会<b>替换掉 Spring 容器里同类型的 Bean</b>，别的 Bean 注入它时拿到的就是假对象。</li>
</ul>
<p><b>第 4 步：Testcontainers 集成测试（50 分钟）</b></p>
<pre>@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
class SessionApiIT {
    @Container @ServiceConnection
    static MySQLContainer&lt;?&gt; mysql = new MySQLContainer&lt;&gt;("mysql:8.0");

    @Autowired TestRestTemplate rest;

    @Test
    void 创建会话后能查到() {
        var created = rest.postForEntity("/api/sessions", Map.of("title", "JVM"), String.class);
        assertThat(created.getStatusCode().is2xxSuccessful()).isTrue();
        assertThat(rest.getForObject("/api/sessions", String.class)).contains("JVM");
    }
}</pre>
<ul>
<li>容器启动时 Flyway 会自动跑迁移脚本，<b>顺便验证了迁移脚本本身</b>。</li>
<li>容器声明成 <code>static</code>，同一个测试类只启动一次；多个测试类共用可以抽一个基类。</li>
<li>为什么不用 H2：H2 和 MySQL 的语法、索引、锁行为不一样，测试通过不代表线上能跑。</li>
</ul>
<p><b>第 5 步：测试数据隔离（20 分钟）</b>。坑：<code>RANDOM_PORT</code> 下请求在服务器线程里执行，测试方法上的 <code>@Transactional</code> <b>不会回滚</b>这些数据。用 <code>@BeforeEach</code> 清表，或者每个测试用唯一的用户 id。</p>
<p><b>第 6 步：覆盖率（15 分钟）</b>。加 <code>jacoco-maven-plugin</code>，<code>mvn test</code> 后打开 <code>target/site/jacoco/index.html</code>，看核心 Service 包的行覆盖率，补齐没测到的分支（异常分支最容易漏）。</p>
<p><b>第 7 步：收尾（15 分钟）</b>。<code>mvn test</code> 全绿后截图，README 加"如何运行测试"。CI 自动跑测试放到后面 Docker 化 + CI 的里程碑做。</p>`,
    code: { file: "MiniJUnit.java", verified: true, src: "import java.lang.annotation.*;\nimport java.lang.reflect.*;\nimport java.util.*;\n\n// 手写一个迷你 JUnit：注解 + 反射找到测试方法，每个测试用新实例，统计通过 / 失败\npublic class MiniJUnit {\n    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.METHOD) @interface Test {}\n    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.METHOD) @interface BeforeEach {}\n\n    static void assertEquals(Object expect, Object actual) {\n        if (!Objects.equals(expect, actual)) throw new AssertionError(\"期望 \" + expect + \"，实际 \" + actual);\n    }\n    static void assertThrows(Class<? extends Throwable> type, Runnable r) {\n        try { r.run(); } catch (Throwable t) { if (type.isInstance(t)) return; throw new AssertionError(\"异常类型不对：\" + t); }\n        throw new AssertionError(\"没有抛出 \" + type.getSimpleName());\n    }\n\n    // ---- 被测业务：会话服务，依赖仓储接口（测试里换成内存实现）----\n    interface SessionRepo { void save(long userId, String title); int countByUser(long userId); }\n    static class SessionService {\n        static final int MAX = 2; // 每个用户最多 2 个会话\n        private final SessionRepo repo;\n        SessionService(SessionRepo repo) { this.repo = repo; }\n        void create(long userId, String title) {\n            if (title == null || title.isBlank()) throw new IllegalArgumentException(\"标题不能为空\");\n            if (repo.countByUser(userId) >= MAX) throw new IllegalStateException(\"会话数已达上限\");\n            repo.save(userId, title.trim());\n        }\n    }\n\n    // ---- 测试类：相当于 SessionServiceTest ----\n    public static class SessionServiceTest {\n        Map<Long, List<String>> db;\n        SessionService service;\n\n        @BeforeEach void setUp() { // 每个测试前重置，测试之间互不影响\n            db = new HashMap<>();\n            service = new SessionService(new SessionRepo() {\n                public void save(long u, String t) { db.computeIfAbsent(u, k -> new ArrayList<>()).add(t); }\n                public int countByUser(long u) { return db.getOrDefault(u, List.of()).size(); }\n            });\n        }\n        @Test void a_创建成功并去掉空格() { service.create(1, \"  Java 学习 \"); assertEquals(List.of(\"Java 学习\"), db.get(1L)); }\n        @Test void b_标题为空抛异常() { assertThrows(IllegalArgumentException.class, () -> service.create(1, \" \")); }\n        @Test void c_超过上限拒绝() {\n            service.create(1, \"A\"); service.create(1, \"B\");\n            assertThrows(IllegalStateException.class, () -> service.create(1, \"C\"));\n        }\n        @Test void d_故意写错的断言() { service.create(2, \"X\"); assertEquals(2, db.get(2L).size()); }\n    }\n\n    public static void main(String[] args) throws Exception {\n        Class<?> cls = SessionServiceTest.class;\n        Method[] ms = cls.getDeclaredMethods();\n        Arrays.sort(ms, Comparator.comparing(Method::getName)); // 反射顺序不固定，排序保证输出稳定\n        int pass = 0, fail = 0;\n        for (Method m : ms) {\n            if (!m.isAnnotationPresent(Test.class)) continue;\n            Object inst = cls.getDeclaredConstructor().newInstance(); // 每个测试一个新实例\n            for (Method b : ms) if (b.isAnnotationPresent(BeforeEach.class)) b.invoke(inst);\n            try {\n                m.invoke(inst);\n                pass++; System.out.println(\"✔ \" + m.getName());\n            } catch (InvocationTargetException e) {\n                fail++; System.out.println(\"✘ \" + m.getName() + \"：\" + e.getCause().getMessage());\n            }\n        }\n        System.out.println(\"Tests run: \" + (pass + fail) + \", Failures: \" + fail);\n    }\n}", run: "java MiniJUnit.java", output: "✔ a_创建成功并去掉空格\n✔ b_标题为空抛异常\n✔ c_超过上限拒绝\n✘ d_故意写错的断言：期望 2，实际 1\nTests run: 4, Failures: 1" },
    quiz: [
      { code: "JUnit 5 默认情况下，同一个测试类的多个 @Test 方法共用一个实例吗？", opts: ["共用一个实例","每个测试方法创建一个新实例","看方法数量"], ans: 1, explain: "默认生命周期是 PER_METHOD，防止测试之间通过字段互相影响。" },
      { code: "@SpringBootTest(webEnvironment = RANDOM_PORT) 的测试方法上加 @Transactional，用 TestRestTemplate 写入的数据会回滚吗？", opts: ["会回滚","不会，请求在服务器线程执行，不在测试的事务里"], ans: 1, explain: "只有 MockMvc 这类同线程调用才会被测试事务回滚。" },
      { code: "集成测试为什么推荐 Testcontainers 而不是 H2？", opts: ["H2 太慢","H2 和 MySQL 的 SQL 方言、锁、索引行为不同，测试通过不代表线上能跑","H2 不支持 JUnit 5"], ans: 1, explain: "测试环境越接近生产，测试结果越可信。" },
      { code: "@Mock 和 @MockitoBean（旧版 @MockBean）的区别？", opts: ["完全一样","@Mock 是纯 Mockito 对象，不进 Spring 容器；@MockitoBean 会替换 Spring 容器里的 Bean","@Mock 只能用在 Controller"], ans: 1, explain: "单元测试用 @Mock + @InjectMocks，不启动 Spring，速度快得多。" },
    ],
    recall: [
      ["测试金字塔怎么分配？", "单元测试最多（快、隔离依赖），切片测试其次，集成测试少而关键，E2E 最少。"],
      ["Testcontainers 的好处？", "测试时用 Docker 起真实的 MySQL / Redis，避免 H2 和生产行为不一致，还能验证迁移脚本。"],
      ["单元测试怎么隔离数据库？", "用 Mockito 模拟 Mapper / Repository，只测 Service 的业务逻辑，用 verify 检查有没有调用写库。"],
    ],
    task: "3 小时交付：① 核心 Service（会话、知识库权限、限流）至少 10 个单元测试，覆盖正常和异常分支；② 至少 2 个 Testcontainers 集成测试，起真实 MySQL 跑通完整接口；③ JaCoCo 报告显示核心业务包覆盖率 60% 以上；④ <code>mvn test</code> 一条命令全部通过，截图放进 README。最后到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我在给 Spring Boot 项目写测试。下面是我的一个 Service 和它的测试类（粘贴）。请按大厂 Code Review 标准指出：漏测的分支、断言是否有力、测试之间有没有互相依赖、命名是否清楚。只指出问题和原因，不要直接给我改好的测试代码。",
  },

  154: {
    goal: "闭卷复盘第 22 周：能不看资料讲清线上排障、TCP、HTTP / HTTPS、DNS / CDN / 负载均衡，并完整回答\"输入 URL 到页面展示\"",
    why: "网络题前后端都考，而且常作为面试的开场题；这周的内容能不能脱稿讲出来，直接影响面试官对你基础的第一印象",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>us / wa、available</td><td>见第 148 天</td></tr><tr><td>SYN Flood、半连接 / 全连接队列</td><td>见第 149 天</td></tr><tr><td>TIME_WAIT 2MSL、CLOSE_WAIT</td><td>见第 149 天</td></tr><tr><td>502 / 504 / 499</td><td>见第 150 天</td></tr><tr><td>Content-Length 分帧</td><td>见第 150 天</td></tr><tr><td>TLS 1.3 四步、ECDHE、前向安全</td><td>见第 150 天</td></tr></table>
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷画出本周知识地图（见下表），再默画一张三次握手 + 四次挥手时序图，标出 seq / ack 和状态。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 148～152 天，找出漏掉的和做错的。重点检查：TIME_WAIT 的两个原因、TLS 1.3 握手四步、一致性哈希为什么只迁移 1/N。</li>
<li><b>40 分钟</b>：到"面试"页选 <b>Java 后端八股</b> 做一轮模拟面试，要求面试官重点问计算机网络；时间够再选 <b>前端深度</b> 练一遍"输入 URL"的渲染部分。</li>
<li><b>10 分钟</b>：记错题本，规划下周（Node.js 与 BFF）。</li>
</ol>
<p><b>本周知识地图</b></p>
<table>
<tr><th>主题</th><th>必须讲清的点</th></tr>
<tr><td>Linux 排障</td><td>机器 → 进程 → 线程 → 日志；top 的 us / wa；free 看 available；CPU 飙高四步（top -Hp、printf %x、jstack）；awk | sort | uniq -c；删文件不释放</td></tr>
<tr><td>TCP</td><td>三次握手为什么三次；半连接 / 全连接队列与 SYN Flood；四次挥手为什么四次；TIME_WAIT 2MSL 的两个原因；CLOSE_WAIT 是代码 bug；TCP vs UDP</td></tr>
<tr><td>HTTP / HTTPS</td><td>报文结构与 Content-Length 分帧；1.1 队头阻塞 → 2 多路复用 → 3 QUIC；502 / 504 / 499；强缓存与协商缓存；TLS 1.3 一个 RTT、证书防中间人、前向安全</td></tr>
<tr><td>DNS / CDN / LB</td><td>递归与迭代；CNAME 接 CDN、回源；四层 vs 七层；平滑加权轮询；一致性哈希 + 虚拟节点；Redis Cluster 是哈希槽</td></tr>
<tr><td>综合题</td><td>输入 URL 的 8 步；各协议组合的 RTT 账本；CORS 预检；GET vs POST；SSE vs WebSocket</td></tr>
</table>
<p>本周最值得练熟的一条线：<b>"BFF 调 Java 的机器上 TIME_WAIT 堆积，怎么排查和解决"</b>。它能把 ss 排障、TCP 挥手、HTTP keep-alive、Nginx upstream keepalive 串在一起，下周学 BFF 时会再用到。</p>
<p><b>周测前必记</b>（忘了就回对应那天看原文）：</p>
<table>
<tr><th>考点</th><th>一句话</th><th>出处</th></tr>
<tr><td>CPU 飙高定位</td><td><code>top -Hp &lt;pid&gt;</code> 找最忙线程 → <code>printf "%x" 线程id</code> 转十六进制 → <code>jstack &lt;pid&gt;</code> 里搜 <code>nid=0x...</code> 看代码行；先留现场再重启</td><td>第 148 天</td></tr>
<tr><td>TIME_WAIT 堆积</td><td>出现在主动关闭的一方；BFF 用短连接调下游会堆满，根本解法是 keep-alive / 连接池复用连接，Nginx 配 upstream keepalive</td><td>第 149、151 天</td></tr>
<tr><td>HTTP/2 弱网变慢</td><td>多个 stream 共用一条 TCP 连接，TCP 丢一个包，后面所有 stream 都要等它重传（TCP 层队头阻塞），HTTP/3 用 QUIC 每个流独立重传</td><td>第 150 天</td></tr>
<tr><td>前向安全</td><td>ECDHE 每次连接临时生成密钥，服务器长期私钥以后泄露，也解不开以前录下的流量</td><td>第 150 天</td></tr>
</table>
`,
    quiz: [
      { code: "top 看到 Java 进程 CPU 300%，下一步最合适的是？", opts: ["直接重启","top -Hp <pid> 找到最忙的线程，转 16 进制后在 jstack 里定位代码","先看 df -h"], ans: 1, explain: "先保留现场定位到线程栈，重启会丢失证据。线上可以先摘流量再排查。" },
      { code: "BFF 机器上出现几万个 TIME_WAIT，最好的解决办法是？", opts: ["把 TIME_WAIT 时间改成 0","让 BFF 调下游时复用连接（HTTP keep-alive / 连接池）","多加几台 Java 服务器"], ans: 1, explain: "TIME_WAIT 出现在主动关闭方，短连接越多越严重，根本办法是复用连接。" },
      { code: "HTTP/2 在弱网（高丢包）环境下有时比 HTTP/1.1 还慢，原因是？", opts: ["HTTP/2 头部更大","所有请求共用一个 TCP 连接，丢一个包所有 stream 都要等重传","HTTP/2 不支持压缩"], ans: 1, explain: "这就是 TCP 层的队头阻塞，HTTP/3 用 QUIC 解决。" },
      { code: "TLS 1.3 用 ECDHE 交换密钥带来的\"前向安全\"是指？", opts: ["握手更快","服务器私钥将来泄露，也解不开以前录下的流量","证书不会过期"], ans: 1, explain: "每次会话的密钥都是临时生成的，和服务器长期私钥无关。" },
      { code: "缓存集群从 3 台扩到 4 台，用 hash(key) % N 路由，会发生什么？", opts: ["只有约 1/4 的 key 失效","约 3/4 的 key 换了机器，缓存大面积失效，请求打到数据库","没有影响"], ans: 1, explain: "所以要用一致性哈希（或哈希槽），只迁移约 1/N。" },
      { code: "\"输入 URL\"题里，下面哪一步一般不会发生网络请求？", opts: ["DNS 解析（无缓存）","强缓存命中的静态资源","TLS 握手"], ans: 1, explain: "强缓存命中直接从缓存读取，所以静态资源要配长缓存 + 文件名 hash。" },
    ],
    recall: [
      ["用 30 秒讲清 TIME_WAIT", "主动关闭方在最后一个 ACK 后等 2MSL：保证 ACK 丢失时能重传、让旧报文过期；短连接多会耗尽端口，用连接池和 keep-alive 解决。"],
      ["本周最容易混的 3 组概念？", "502 / 504；递归 / 迭代查询；一致性哈希 / Redis 哈希槽。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week22-review.md</code> 写周复盘：① 本周知识地图（照上表自己默写）② 手画的握手挥手时序图拍照 ③ 周测错题和原因 ④ \"输入 URL 到页面展示\"的 3 分钟讲稿 ⑤ M22 测试的完成情况和覆盖率数字。push 到 GitHub。",
    ai: "请你扮演腾讯的后端面试官，进行一场 20 分钟的计算机网络专项面试。从\"输入 URL 到页面展示\"开始，根据我的回答追问 TCP 握手挥手、TIME_WAIT、HTTP/2 和 HTTP/3、HTTPS 握手、DNS 和负载均衡，中间穿插一道线上排障场景题（例如服务器上大量 CLOSE_WAIT）。规则：一次只问一个问题；我回答后先追问一个细节再换题；我答错时只给提示；结束后按\"准确性、深度、表达\"各打 10 分，并列出我最该补的 3 个知识点。",
  },

  155: {
    goal: "说清 Node 事件循环的阶段、nextTick / Promise / setTimeout / setImmediate 的执行顺序，会用 pipeline 正确处理 Stream 背压",
    why: "你熟悉浏览器事件循环，但 Node 的阶段模型和浏览器不一样，是 Node 面试的必考题；BFF 透传 SSE、上传大文件、导出报表都离不开 Stream 背压",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>V8</td><td>Chrome 和 Node 共用的 JS 引擎，负责执行 JS</td></tr><tr><td>epoll / kqueue</td><td>Linux / macOS 的 IO 多路复用：一个线程同时等上万个连接</td></tr><tr><td>Netty EventLoop</td><td>Java 网络框架 Netty 的事件循环线程，思路和 Node 一样</td></tr><tr><td>WebFlux</td><td>Spring 的响应式 Web 框架，默认跑在 Netty 上</td></tr><tr><td>Reactor request(n)</td><td>订阅方告诉上游“再给我 n 个”，是背压的实现方式</td></tr><tr><td>宏任务 / 微任务</td><td>宏任务如定时器、IO 回调；微任务如 Promise.then，每个宏任务后清空</td></tr></table>
<p><b>结论</b>：Node = <b>V8</b>（执行 JS）+ <b>libuv</b>（事件循环和异步 IO）。JS 代码只在一个线程上跑；网络 IO 交给操作系统的 epoll / kqueue，文件读写、<code>dns.lookup</code>、<code>crypto</code>、<code>zlib</code> 交给 libuv 的<b>线程池</b>（默认 4 个线程，用 <code>UV_THREADPOOL_SIZE</code> 调整）。</p>
<p><b>事件循环每一圈的阶段</b></p>
<table>
<tr><th>阶段</th><th>执行什么</th></tr>
<tr><td>timers</td><td>到期的 setTimeout / setInterval 回调</td></tr>
<tr><td>pending callbacks</td><td>上一轮延迟的少量系统回调（如 TCP 错误）</td></tr>
<tr><td>poll</td><td><b>大部分 IO 回调在这里</b>；没事干时在这里阻塞等待新事件</td></tr>
<tr><td>check</td><td>setImmediate 回调</td></tr>
<tr><td>close callbacks</td><td>socket.on('close') 这类关闭回调</td></tr>
</table>
<p><b>插队规则</b>：每执行完<b>一个</b>回调，先清空 <code>process.nextTick</code> 队列，再清空 Promise 微任务队列，然后才执行下一个回调（Node 11 起和浏览器一致）。所以优先级是：<b>同步代码 → nextTick → Promise → 下一个宏任务</b>。</p>
<table>
<tr><th></th><th>浏览器</th><th>Node</th></tr>
<tr><td>宏任务</td><td>一个任务队列 + 渲染时机</td><td>按阶段分多个队列</td></tr>
<tr><td>微任务</td><td>Promise、MutationObserver</td><td>nextTick 队列（更优先）+ Promise</td></tr>
<tr><td>特有</td><td>requestAnimationFrame</td><td>setImmediate、process.nextTick</td></tr>
</table>
<p><b>三个面试坑</b></p>
<ul>
<li><b>主模块里</b> <code>setTimeout(fn, 0)</code> 和 <code>setImmediate</code> 谁先<b>不确定</b>：取决于进入第一轮循环时 1ms 有没有过去。在 <b>IO 回调里</b>则一定是 setImmediate 先，因为 poll 之后紧接着就是 check。今天的代码就是放在 readFile 回调里，所以输出稳定。</li>
<li><b>ESM 的顶层代码</b>本身就跑在一个 Promise 微任务里，所以 .mjs 顶层先写 nextTick 再写 Promise.then，<b>反而是 Promise 先输出</b>；CommonJS 里则是 nextTick 先。</li>
<li>递归调用 <code>process.nextTick</code> 会让事件循环永远到不了 poll，<b>IO 全部饿死</b>。需要"让出一下"时用 setImmediate。</li>
</ul>
<p><b>Stream 与背压</b>。四种流：Readable、Writable、Duplex（双工，如 socket）、Transform（边读边改，如 gzip）。<b>背压</b>：生产快、消费慢时，<code>write()</code> 在内部缓冲达到或超过 <code>highWaterMark</code> 时返回 <code>false</code>，生产者必须停下，等 <code>'drain'</code> 事件再继续，否则数据全堆在内存里。不传 highWaterMark 时用默认值：字节流从 Node 22 起是 64KB（Windows 上是 16KB，Node 22 之前统一是 16KB），对象模式是 16 个对象，具体数字以 Node 官方文档的 <code>stream.getDefaultHighWaterMark()</code> 为准，本机可以直接调用它查看（Node 24 + macOS 实测 65536）。今天的代码为了演示，把它设成了 4 字节。实际开发用 <code>pipeline</code>，它自动处理背压、错误传播和销毁：</p>
<pre>import { pipeline } from 'node:stream/promises'
import { createReadStream, createWriteStream } from 'node:fs'
import { createGzip } from 'node:zlib'

// 2GB 的日志压缩，内存占用始终只有几十 KB
await pipeline(createReadStream('app.log'), createGzip(), createWriteStream('app.log.gz'))</pre>
<p>不要用 <code>a.pipe(b)</code> 串多级：中间某个流出错时其他流不会自动关闭，会泄漏文件句柄。</p>
<p><b>对照 Java</b>：Node 的单线程事件循环 ≈ Netty 的 EventLoop / Spring WebFlux；传统 Spring MVC + Tomcat 是一个请求占一个线程。背压在 Reactor 里叫 <code>request(n)</code>，订阅方告诉上游"我只要 n 个"。</p>
<p><b>面试这样答：</b>Node 的事件循环由 libuv 实现，一圈分 timers、pending、poll、check、close 几个阶段，IO 回调主要在 poll，setImmediate 在 check。每执行完一个回调都会先清空 nextTick 队列，再清空 Promise 微任务。所以顺序是同步代码、nextTick、Promise，然后才是下一个宏任务；IO 回调里 setImmediate 一定早于 setTimeout。Stream 的背压是 write 返回 false 时暂停生产，等 drain 再继续，实际用 pipeline 自动处理背压和错误。</p>`,
    code: { file: "event-loop.mjs", verified: true, src: "// Node 事件循环的执行顺序 + Stream 背压\nimport { readFile } from 'node:fs'\nimport { Writable } from 'node:stream'\n\nconst log = []\nconst done = () => {\n  console.log('== 事件循环顺序 ==')\n  console.log(log.join(' → '))\n  backpressure()\n}\n\n// 放在 I/O 回调里跑，这样 setTimeout 和 setImmediate 的先后是确定的\nreadFile(import.meta.filename, () => {\n  log.push('1 同步')\n  setTimeout(() => log.push('6 timeout'), 0)                // timers 阶段（下一轮）\n  setImmediate(() => {                                       // check 阶段（本轮 poll 之后）\n    log.push('5 immediate')\n    process.nextTick(() => log.push('5.1 immediate 里的 nextTick')) // 每个回调结束都清微任务\n  })\n  Promise.resolve().then(() => log.push('3 promise'))        // 微任务队列\n  process.nextTick(() => {                                   // nextTick 队列，比 Promise 还早\n    log.push('2 nextTick')\n    Promise.resolve().then(() => log.push('4 nextTick 里的 promise'))\n  })\n  log.push('1.1 同步')\n  setTimeout(done, 20)\n})\n\n// 背压：消费者每次只能处理一块，缓冲达到或超过 highWaterMark 时 write() 返回 false\nfunction backpressure() {\n  console.log('== Stream 背压 ==')\n  const slow = new Writable({\n    highWaterMark: 4, // 演示设成 4 字节；不设时 Node 22+ 默认 64KB（Windows 16KB），以 Node 官方文档为准\n    write(chunk, _enc, cb) { setTimeout(cb, 5) }, // 模拟慢消费者：写磁盘 / 写网络\n  })\n  let i = 0, pauses = 0\n  const total = 6\n  function pump() {\n    while (i < total) {\n      const ok = slow.write(`ab${i}`) // 每块 3 字节\n      console.log(`write #${i++} 返回 ${ok}，缓冲 ${slow.writableLength} 字节`)\n      if (!ok) { // 生产者暂停，等 drain 再继续，内存就不会被撑爆\n        pauses++\n        slow.once('drain', () => { console.log('  drain：缓冲清空，继续写'); pump() })\n        return\n      }\n    }\n    slow.end(() => console.log(`写完 ${total} 块，暂停 ${pauses} 次`))\n  }\n  pump()\n}", run: "node event-loop.mjs", output: "== 事件循环顺序 ==\n1 同步 → 1.1 同步 → 2 nextTick → 3 promise → 4 nextTick 里的 promise → 5 immediate → 5.1 immediate 里的 nextTick → 6 timeout\n== Stream 背压 ==\nwrite #0 返回 true，缓冲 3 字节\nwrite #1 返回 false，缓冲 6 字节\n  drain：缓冲清空，继续写\nwrite #2 返回 true，缓冲 3 字节\nwrite #3 返回 false，缓冲 6 字节\n  drain：缓冲清空，继续写\nwrite #4 返回 true，缓冲 3 字节\nwrite #5 返回 false，缓冲 6 字节\n  drain：缓冲清空，继续写\n写完 6 块，暂停 3 次" },
    quiz: [
      { code: "// CommonJS 文件（.cjs）\nsetTimeout(() => console.log('A'), 0)\nPromise.resolve().then(() => console.log('B'))\nprocess.nextTick(() => console.log('C'))\nconsole.log('D')", opts: ["D C B A","D B C A","A B C D","D A B C"], ans: 0, explain: "同步 D 先；然后 nextTick 队列 C；再 Promise 微任务 B；最后 timers 阶段 A。" },
      { code: "fs.readFile(f, () => {\n  setTimeout(() => console.log('timeout'), 0)\n  setImmediate(() => console.log('immediate'))\n})", opts: ["timeout 先","immediate 先","不确定"], ans: 1, explain: "IO 回调在 poll 阶段执行，下一个阶段就是 check，所以 setImmediate 一定先。" },
      { code: "writable.write(chunk) 返回 false，正确的做法是？", opts: ["忽略，继续写","停止写入，等 drain 事件再继续","马上调用 end()"], ans: 1, explain: "返回 false 说明缓冲已超过 highWaterMark，继续写会让内存无限增长。" },
      { code: "下面哪个操作会用到 libuv 线程池？", opts: ["http 请求的网络 IO","fs.readFile 读文件","setTimeout"], ans: 1, explain: "网络 IO 用操作系统的 epoll / kqueue；文件、dns.lookup、crypto、zlib 走线程池。" },
    ],
    recall: [
      ["Node 事件循环的阶段和微任务规则？", "timers → pending → poll → check → close；每执行完一个回调，先清空 nextTick 队列，再清空 Promise 微任务队列。"],
      ["什么是背压？怎么处理？", "消费比生产慢时数据堆积在内存。write 返回 false 就暂停，等 drain 再写；实际用 stream.pipeline 自动处理。"],
      ["Node 是单线程的吗？", "JS 执行是单线程；libuv 有线程池处理文件、DNS、加密等任务，还可以用 worker_threads 开新的 JS 线程。"],
    ],
    task: "写 <code>day155/order.mjs</code>：在 <code>setTimeout</code> 回调里依次注册 setImmediate、setTimeout(0)、Promise.then、nextTick，<b>先在纸上写出预测顺序</b>，再运行对照。然后用 <code>pipeline</code> 写一个把 <code>access.log</code> 逐行转成大写再写入新文件的 Transform 流，交付两个文件和预测记录。",
    ai: "我是 7 年前端，熟悉浏览器事件循环。请出 3 道 Node 事件循环\"猜输出\"题，难度递增（要包含 nextTick、Promise、setImmediate、IO 回调，最后一道包含 ESM 顶层代码的情况）。一次给一道，我答完你再揭晓答案并解释是哪条规则导致的。",
  },

  156: {
    goal: "把 Spring 的 Controller、Service、依赖注入、Filter、Interceptor、全局异常处理，逐一对应到 NestJS 和 Hono，并理解洋葱中间件",
    why: "BFF 层用 NestJS、Hono 还是 Next.js Route Handler，是全栈面试常问的选型题；对照着学，Spring 的概念能直接迁移到 Node，反过来 Node 经验也能帮你理解 Spring",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>AOP</td><td>面向切面：不改业务代码统一加日志、事务，像 axios 拦截器</td></tr><tr><td>ThreadLocal</td><td>见第 131 天：每个线程一份的变量</td></tr><tr><td>包扫描</td><td>启动时扫描指定包下带 @Component 等注解的类，自动注册</td></tr><tr><td>@Configuration</td><td>标记配置类，里面的 @Bean 方法负责产出 Bean</td></tr><tr><td>Bean Validation</td><td>Java 参数校验标准，用 @NotNull、@Size 等注解声明规则</td></tr><tr><td>class-validator</td><td>NestJS 常用的装饰器式参数校验库</td></tr><tr><td>zod / zValidator</td><td>TS 的校验库；zValidator 是 Hono 用 zod 的中间件</td></tr><tr><td>Cloudflare Workers / Bun</td><td>边缘函数平台 / 新的 JS 运行时，Hono 都能跑</td></tr></table>
<p><b>结论</b>：NestJS 几乎是<b>"TypeScript 版的 Spring"</b>（装饰器、依赖注入、模块），Hono 是<b>"基于 Web 标准的极简路由 + 中间件"</b>，能跑在 Node、Bun、Cloudflare Workers 等运行时。</p>
<table>
<tr><th>概念</th><th>Spring Boot</th><th>NestJS</th><th>Hono</th></tr>
<tr><td>路由</td><td>@GetMapping</td><td>@Get()</td><td>app.get()</td></tr>
<tr><td>业务类 + 注入</td><td>@Service + 构造器注入</td><td>@Injectable() + 构造器注入</td><td>无 DI，手动 import 或 c.set / c.get</td></tr>
<tr><td>模块组织</td><td>@Configuration、包扫描</td><td>@Module</td><td>app.route() 挂子路由</td></tr>
<tr><td>请求前后处理</td><td>Filter / HandlerInterceptor / AOP</td><td>Middleware / Interceptor</td><td>app.use 中间件</td></tr>
<tr><td>鉴权</td><td>Spring Security</td><td>Guard</td><td>中间件</td></tr>
<tr><td>参数校验</td><td>@Valid + Bean Validation</td><td>ValidationPipe + class-validator</td><td>zValidator + zod</td></tr>
<tr><td>全局异常</td><td>@RestControllerAdvice</td><td>ExceptionFilter</td><td>app.onError</td></tr>
</table>
<p><b>NestJS 写法</b>（和 Spring 几乎一一对应）：</p>
<pre>@Controller('sessions')
export class SessionController {
  constructor(private readonly service: SessionService) {}   // 构造器注入

  @Get(':id')
  @UseGuards(AuthGuard)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id)
  }
}</pre>
<p><b>Hono 写法</b>（示意）：</p>
<pre>const app = new Hono()
app.use('/api/*', authMiddleware)
app.get('/api/sessions/:id', zValidator('param', z.object({ id: z.coerce.number() })), async c =&gt; {
  const { id } = c.req.valid('param')
  return c.json({ code: 0, data: await findSession(id) })
})
app.onError((err, c) =&gt; c.json({ code: 500, msg: err.message }, 500))</pre>
<p><b>洋葱模型</b>：中间件里 <code>await next()</code> 之前的代码是"进去"，之后的代码是"出来"。最先注册的中间件在最外层，所以<b>异常处理要放第一个</b>，才能兜住里面所有层。这和 Spring 的 Filter 链一样：<code>chain.doFilter()</code> 前后就是进和出。</p>
<p><b>今天代码里的一个真实坑</b>：抛异常时，日志中间件的"出"没有执行，因为 <code>await next()</code> 抛错后后面的代码被跳过了。要用 <code>try / finally</code> 包住 next。Spring 里也一样：<code>HandlerInterceptor.postHandle</code> 在异常时不会调用，<code>afterCompletion</code> 才保证一定调用，统计耗时、清理 ThreadLocal 要放在后者。</p>
<p><b>怎么选</b></p>
<ul>
<li><b>Next.js Route Handler</b>：BFF 逻辑不多、和页面放一起，<b>你的主线项目就用它</b>。</li>
<li><b>Hono</b>：要轻、要快、要部署到边缘，或者想用 Web 标准的 Request / Response。</li>
<li><b>NestJS</b>：BFF 很重（几十个接口、多人协作），需要模块化、DI、统一规范，团队有 Spring / Angular 背景。</li>
</ul>
<p><b>HandlerInterceptor 三个方法的时机</b>（详见第 122 天）：<code>preHandle</code> 在 Controller 之前，返回 false 就拦下请求；<code>postHandle</code> 在 Controller 正常返回之后，抛异常时不调用；<code>afterCompletion</code> 在整个请求结束后，成功失败都会调用。对应到 Koa 就是 <code>await next()</code> 之前、之后和 finally 里。</p>
<p><b>面试这样答：</b>NestJS 的设计和 Spring 很像，Controller、Injectable 服务、构造器注入、Module、Guard、Pipe、ExceptionFilter 分别对应 Spring 的 Controller、Service、DI、配置类、Security、Validation 和 RestControllerAdvice。Hono 更轻，没有 DI，靠中间件组合，基于 Web 标准能跑在多种运行时。它们的中间件都是洋葱模型，异常处理放最外层，需要"一定执行"的逻辑要用 finally，对应 Spring 拦截器的 afterCompletion。BFF 轻的话我选 Next.js Route Handler，重的话选 NestJS。</p>`,
    code: { file: "mini-hono.mjs", verified: true, src: "// 手写一个迷你 Hono / Koa：洋葱中间件 + 路由 + 统一异常处理，对照 Spring 的 Filter / Controller / @RestControllerAdvice\nimport http from 'node:http'\n\nclass App {\n  mws = []\n  routes = new Map()\n  use(fn) { this.mws.push(fn); return this }                      // ≈ Filter / HandlerInterceptor\n  get(path, h) { this.routes.set('GET ' + path, h); return this }  // ≈ @GetMapping\n  // 洋葱模型：compose 把中间件串成 next() 链，和 koa-compose 一个思路\n  async handle(c) {\n    const chain = [...this.mws, async c => {\n      const h = this.routes.get(`${c.method} ${c.path}`)\n      if (!h) { c.status = 404; c.body = { code: 404, msg: 'Not Found' }; return }\n      c.body = { code: 0, data: await h(c) }                      // 统一返回体 ≈ Result<T>\n    }]\n    const dispatch = i => chain[i](c, () => dispatch(i + 1))\n    await dispatch(0)\n  }\n  listen() {\n    return http.createServer(async (req, res) => {\n      const url = new URL(req.url, 'http://x')\n      const c = { method: req.method, path: url.pathname, query: url.searchParams, headers: req.headers, status: 200, body: null }\n      await this.handle(c)\n      res.writeHead(c.status, { 'content-type': 'application/json' }).end(JSON.stringify(c.body))\n    })\n  }\n}\n\nconst trace = []\nconst app = new App()\n  .use(async (c, next) => { // 全局异常处理 ≈ @RestControllerAdvice，放最外层\n    try { await next() } catch (e) {\n      c.status = e.status ?? 500\n      c.body = { code: c.status, msg: e.message }\n    }\n  })\n  .use(async (c, next) => { trace.push('日志 进'); await next(); trace.push(`日志 出 ${c.status}`) })\n  .use(async (c, next) => { // 鉴权 ≈ Spring Security Filter，失败直接抛，不再往里走\n    trace.push('鉴权')\n    if (c.path.startsWith('/api') && c.headers.authorization !== 'Bearer demo') throw Object.assign(new Error('未登录'), { status: 401 })\n    await next()\n  })\n  .get('/api/user', c => { trace.push('Controller'); return { id: 1, name: c.query.get('name') ?? 'Bear' } })\n  .get('/api/boom', () => { throw new Error('数据库连接超时') })\n\nconst server = app.listen().listen(0, '127.0.0.1', async () => {\n  const base = `http://127.0.0.1:${server.address().port}`\n  const auth = { authorization: 'Bearer demo' }\n  const cases = [['/api/user?name=Panda', auth], ['/api/user', {}], ['/api/boom', auth], ['/nope', auth]]\n  for (const [path, headers] of cases) {\n    trace.length = 0\n    const res = await fetch(base + path, { headers })\n    console.log(`${path} → ${res.status} ${await res.text()}`)\n    console.log('  经过：' + trace.join(' → '))\n  }\n  server.close()\n})", run: "node mini-hono.mjs", output: "/api/user?name=Panda → 200 {\"code\":0,\"data\":{\"id\":1,\"name\":\"Panda\"}}\n  经过：日志 进 → 鉴权 → Controller → 日志 出 200\n/api/user → 401 {\"code\":401,\"msg\":\"未登录\"}\n  经过：日志 进 → 鉴权\n/api/boom → 500 {\"code\":500,\"msg\":\"数据库连接超时\"}\n  经过：日志 进 → 鉴权\n/nope → 404 {\"code\":404,\"msg\":\"Not Found\"}\n  经过：日志 进 → 鉴权 → 日志 出 404" },
    quiz: [
      { code: "app.use(async (c, next) => { log('A进'); await next(); log('A出') })\napp.use(async (c, next) => { log('B进'); await next(); log('B出') })\n// 正常请求的日志顺序？", opts: ["A进 A出 B进 B出","A进 B进 B出 A出","B进 A进 A出 B出"], ans: 1, explain: "洋葱模型：先注册的在外层，进的时候先进外层，出的时候最后出外层。" },
      { code: "Controller 抛出异常时，Spring HandlerInterceptor 的哪个方法一定会被调用？", opts: ["preHandle","postHandle","afterCompletion"], ans: 2, explain: "postHandle 只在正常返回时调用；afterCompletion 无论是否异常都会调用，适合清理 ThreadLocal、记录耗时。" },
      { code: "NestJS 里和 Spring 的 @RestControllerAdvice 作用最接近的是？", opts: ["Guard","Pipe","ExceptionFilter"], ans: 2, explain: "Guard 对应鉴权，Pipe 对应参数转换和校验，ExceptionFilter 对应全局异常处理。" },
    ],
    recall: [
      ["NestJS 和 Spring 的核心对应关系？", "Controller ↔ Controller，Injectable ↔ Service + DI，Module ↔ 配置类，Guard ↔ Security，Pipe ↔ Validation，ExceptionFilter ↔ RestControllerAdvice。"],
      ["洋葱模型中，异常处理中间件为什么要放第一个？", "先注册的在最外层，只有最外层的 try / catch 才能兜住里面所有中间件和路由抛出的异常。"],
    ],
    task: "在 <code>mini-hono.mjs</code> 上改两处：① 把日志中间件改成 <code>try / finally</code>，让 401 和 500 的请求也打印\"日志 出\"和状态码；② 新增一个计时中间件，在响应头里加 <code>x-cost-ms</code>。运行后对比修改前后的输出，交付代码和一段说明（对应到 Spring 的哪个机制）。",
    ai: "我是前端，正在学 Spring，今天对照了 NestJS 和 Hono。请给我 5 个 Spring 概念（如 @Transactional、AOP、Bean 作用域、@Async、拦截器），让我分别说出 NestJS 里有没有对应物、怎么实现。一次问一个，我答完你点评并补充我没想到的差异，不要先给答案。",
  },

  157: {
    goal: "讲清 BFF 解决什么问题、该做什么不该做什么，用 Promise.allSettled + 超时实现\"一个下游失败不拖垮整页\"的接口聚合",
    why: "这是本周项目日 M23 的核心能力，也是全栈和前端架构面试的高频题；高级前端转全栈，最有说服力的就是讲清楚自己做过的 BFF",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>gRPC</td><td>Google 的 RPC 框架，基于 HTTP/2 + protobuf</td></tr><tr><td>GraphQL</td><td>前端声明要哪些字段，服务端按字段返回的查询语言</td></tr><tr><td>supplyAsync / orTimeout</td><td>见第 143 天：异步发起任务 / 超时就以异常结束</td></tr><tr><td>completeOnTimeout</td><td>见第 143 天：超时就用给定的默认值完成</td></tr><tr><td>单点</td><td>只有一个实例，它挂了整个功能就不可用</td></tr><tr><td>traceId</td><td>一次请求的全链路编号，各服务日志靠它串起来</td></tr></table>
<p><b>结论</b>：BFF（Backend For Frontend）是<b>给某一个前端专门做的一层薄服务</b>，负责把后端按领域拆好的接口，<b>翻译成页面刚好需要的数据</b>。一个端（Web、App、小程序）可以各有一个 BFF。</p>
<table>
<tr><th>BFF 该做</th><th>BFF 不该做</th></tr>
<tr><td><b>聚合</b>：首页要 4 个接口，合成 1 个</td><td>核心业务规则（下单、扣库存、权限判断）</td></tr>
<tr><td><b>裁剪</b>：去掉前端用不到的字段</td><td>数据库事务</td></tr>
<tr><td><b>适配</b>：枚举转文案、时间格式、字段改名</td><td>直接连业务数据库</td></tr>
<tr><td><b>透传</b>：Token、traceId、SSE 流</td><td>保存会话状态（BFF 要无状态，才能随便扩容）</td></tr>
<tr><td>SSR、协议转换（gRPC → HTTP）</td><td>-</td></tr>
</table>
<p>原则：<b>业务规则只在 Java 里有一份</b>。如果 BFF 里也写了一份"会员价怎么算"，迟早两边不一致。</p>
<p><b>四个 Promise 组合器怎么选</b></p>
<table>
<tr><th>方法</th><th>什么时候结束</th><th>BFF 场景</th></tr>
<tr><td>Promise.all</td><td>全部成功，或<b>第一个失败</b>就 reject</td><td>关键数据，缺一个页面就没法渲染</td></tr>
<tr><td>Promise.allSettled</td><td>全部结束，返回每个的成功 / 失败</td><td><b>可选数据</b>，失败就降级</td></tr>
<tr><td>Promise.race</td><td>第一个结束的（成功或失败）</td><td>手写超时（现在用 AbortSignal 更好）</td></tr>
<tr><td>Promise.any</td><td>第一个成功的</td><td>多个副本谁快用谁</td></tr>
</table>
<p><b>超时一定要自己加</b>。fetch 本身没有"几百毫秒就放弃"的超时，下游卡住时 BFF 的请求会一直挂着。用 <code>AbortSignal.timeout(300)</code>，超时会抛 <code>TimeoutError</code>，同时真正中断底层连接。按<b>超时预算</b>分配：页面整体 800ms，每个下游 300ms，串行调用的总和不能超过整体预算。</p>
<p><b>另一个坑</b>：fetch 收到 500 <b>不会 reject</b>，只有网络错误才 reject，所以要自己判断 <code>res.ok</code> 再抛错，否则失败的数据会被当成成功。</p>
<p><b>降级</b>：失败的字段返回 null 或默认值，并带上 <code>degraded: ['kb']</code>，前端据此显示"统计暂不可用"，而不是整页白屏。</p>
<p><b>对照 Java</b>：同样的事在 Java 里用 CompletableFuture 做：</p>
<pre>var user  = supplyAsync(() -&gt; userClient.me(token), pool).orTimeout(300, MILLISECONDS);
var stats = supplyAsync(() -&gt; statsClient.kb(token), pool)
        .completeOnTimeout(Stats.EMPTY, 300, MILLISECONDS)
        .exceptionally(e -&gt; Stats.EMPTY);          // 可选数据：失败给默认值
CompletableFuture.allOf(user, stats).join();</pre>
<p>Node 写起来更短，是因为 IO 本来就是异步的，不需要线程池。另一个聚合方案是 <b>GraphQL</b>：前端自己声明要哪些字段，服务端按字段解析，适合字段组合非常多的场景，代价是缓存和权限控制更复杂。</p>
<p><b>BFF 的代价</b>：多了一跳网络（内网通常 1～2ms）、多了一个要运维的服务、可能成为单点，所以要多实例部署并保持无状态。</p>
<p><b>“鉴权透传”和“权限判断”的边界</b>：BFF 只负责把用户的 Token 原样带给 Java（最多判断一下“有没有登录”，没登录直接跳登录页）；“这个用户能不能看、能不能改这条数据”属于权限判断，只在 Java 里做。原因是规则只维护一份，绕过 BFF 直接调 Java 也照样受保护。</p>
<p><b>面试这样答：</b>BFF 是为特定前端定制的接口层，负责聚合、裁剪、适配和鉴权透传，不放核心业务规则，也不直接连数据库。聚合时我按关键数据和可选数据分开处理：关键数据用 Promise.all，失败就整体返回错误；可选数据用 Promise.allSettled，失败给默认值并标记降级。每个下游都用 AbortSignal.timeout 加超时，并检查 res.ok。这样首屏请求从 N 个降到 1 个，单个下游挂了页面其他部分照常显示。</p>`,
    code: { file: "bff-aggregate.mjs", verified: true, src: "// BFF 接口聚合：起两个假下游（用户服务、统计服务），一次请求并行调用，失败的那个降级\nimport http from 'node:http'\n\n// 启动一个假下游服务，handler 返回 [状态码, 数据, 延迟ms]\nfunction fakeService(name, handler) {\n  const calls = []\n  const server = http.createServer((req, res) => {\n    calls.push(req.url)\n    const [status, data, delay = 0] = handler(req)\n    setTimeout(() => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data)), delay)\n  })\n  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ name, server, calls, base: `http://127.0.0.1:${server.address().port}` })))\n}\n\n// 带超时的下游调用：非 2xx 也当失败抛出（fetch 默认只有网络错误才 reject）\nasync function call(base, path, token, ms = 200) {\n  const res = await fetch(base + path, { headers: { authorization: token }, signal: AbortSignal.timeout(ms) })\n  if (!res.ok) throw new Error(`${path} HTTP ${res.status}`)\n  return res.json()\n}\n\nconst user = await fakeService('user', req =>\n  req.url === '/me' ? [200, { id: 1, name: 'Bear' }] : [200, [{ id: 11, title: 'JVM 调优' }, { id: 12, title: 'RAG 评估' }]])\nconst stats = await fakeService('stats', req =>\n  req.url === '/kb' ? [500, { msg: '统计库挂了' }] : [200, { tokens: 1234 }, 500]) // /usage 很慢，500ms 才返回\n\n// BFF 的 /home：把 4 个下游接口聚合成一个，给前端一份\"刚好够用\"的数据\nasync function home(token) {\n  const tasks = {\n    me: call(user.base, '/me', token),\n    sessions: call(user.base, '/sessions', token),\n    kb: call(stats.base, '/kb', token),\n    usage: call(stats.base, '/usage', token),\n  }\n  const keys = Object.keys(tasks)\n  const results = await Promise.allSettled(Object.values(tasks)) // 不会因为一个失败就整体失败\n  const data = {}, errors = []\n  results.forEach((r, i) => {\n    if (r.status === 'fulfilled') data[keys[i]] = r.value\n    else { data[keys[i]] = null; errors.push(`${keys[i]}: ${r.reason.name === 'TimeoutError' ? '超时' : r.reason.message}`) }\n  })\n  // 字段裁剪：前端只要标题，不要整条会话对象\n  if (data.sessions) data.sessions = data.sessions.map(s => s.title)\n  return { data, degraded: errors.length > 0, errors }\n}\n\nconst out = await home('Bearer demo')\nconsole.log(JSON.stringify(out.data))\nconsole.log('降级：' + out.degraded)\nout.errors.forEach(e => console.log('  ' + e))\nconsole.log(`下游调用：user ${user.calls.length} 次，stats ${stats.calls.length} 次；前端只请求了 1 次 /home`)\n\n// 对照：Promise.all 遇到第一个失败就整体 reject，已经成功的数据也拿不到\ntry {\n  await Promise.all([call(user.base, '/me', 't'), call(stats.base, '/kb', 't')])\n} catch (e) { console.log('Promise.all 直接失败：' + e.message) }\n\nfor (const s of [user, stats]) { s.server.closeAllConnections(); s.server.close() }", run: "node bff-aggregate.mjs", output: "{\"me\":{\"id\":1,\"name\":\"Bear\"},\"sessions\":[\"JVM 调优\",\"RAG 评估\"],\"kb\":null,\"usage\":null}\n降级：true\n  kb: /kb HTTP 500\n  usage: 超时\n下游调用：user 2 次，stats 2 次；前端只请求了 1 次 /home\nPromise.all 直接失败：/kb HTTP 500" },
    quiz: [
      { code: "const r = await fetch('/api/kb')  // 下游返回 500\n// 这个 await 会抛异常吗？", opts: ["会，状态码 500 就 reject","不会，只有网络错误才 reject，要自己判断 res.ok","看浏览器"], ans: 1, explain: "fetch 拿到任何 HTTP 响应都算成功，500 也是。" },
      { code: "首页的用户信息拿不到就没法渲染，知识库统计拿不到可以显示\"暂不可用\"。怎么组合？", opts: ["全部用 Promise.all","全部用 Promise.allSettled","用户信息用 Promise.all（失败整体报错），统计用 allSettled（失败降级）"], ans: 2, explain: "区分关键数据和可选数据，是 BFF 聚合的核心设计。" },
      { code: "下面哪件事不应该放在 BFF 里做？", opts: ["把 4 个接口合并成 1 个","把状态码 1 转成文案\"已支付\"","计算订单的会员折扣价"], ans: 2, explain: "核心业务规则只能在后端有一份，否则两边迟早不一致。" },
      { code: "AbortSignal.timeout(300) 超时后，fetch 抛出的错误 name 是？", opts: ["AbortError","TimeoutError","NetworkError"], ans: 1, explain: "手动调用 controller.abort() 是 AbortError，AbortSignal.timeout 触发的是 TimeoutError，可以据此区分。" },
    ],
    recall: [
      ["BFF 做什么、不做什么？", "做聚合、裁剪、适配、鉴权透传、SSR；不做核心业务规则和事务，不直接连业务库，保持无状态。"],
      ["Promise.all 和 allSettled 在 BFF 里怎么选？", "关键数据用 all，失败就整体报错；可选数据用 allSettled，失败给默认值并标记降级。"],
      ["BFF 调下游要注意哪些坑？", "自己加超时（AbortSignal.timeout），检查 res.ok，透传 Token 和 traceId，复用连接避免 TIME_WAIT。"],
    ],
    task: "在 <code>bff-aggregate.mjs</code> 上加两个功能：① 用户服务的 <code>/me</code> 是<b>关键数据</b>，模拟它返回 401 时，<code>home()</code> 要整体返回 401 而不是降级；② 给每个下游加一次<b>失败重试</b>（只对 5xx 重试 1 次，超时不重试）。打印每个下游的调用次数，验证重试只发生在 /kb 上。",
    ai: "我在设计一个 BFF 首页聚合接口，要调用户、会话、知识库统计三个 Java 服务。请扮演架构评审的同事，连续问我 5 个问题挑战我的设计（例如超时怎么定、要不要重试、缓存放哪层、怎么排查是哪个下游慢）。一次只问一个，我答完你指出风险，不要直接给方案。",
  },

  158: {
    goal: "说清 CSR、SSR、SSG、ISR、流式 SSR 和 React Server Components 的区别，知道水合在做什么、RSC Payload 里装的是什么",
    why: "主线项目的前端是 Next.js，它就是你的 BFF；\"SSR 原理\"\"水合不一致\"\"RSC 和 SSR 的区别\"是高级前端和全栈面试的深水区，也是你相比纯后端候选人的优势",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>chunked</td><td>HTTP/1.1 分块传输：不先说总长度，一块一块发</td></tr><tr><td>TTFB</td><td>从发请求到收到第一个字节的时间</td></tr><tr><td>SEO</td><td>搜索引擎优化，爬虫要能直接拿到完整 HTML</td></tr><tr><td>revalidateTag</td><td>Next.js 按标签让对应的缓存数据失效</td></tr><tr><td>cookies()</td><td>Next.js 在服务端读取当前请求 Cookie 的函数</td></tr><tr><td>Thymeleaf / JSP</td><td>Java 的服务端 HTML 模板引擎，类似 EJS</td></tr><tr><td>内联脚本替换占位</td><td>流式 SSR 后到的片段附带一小段脚本，把它塞进先前的占位处</td></tr><tr><td>$$client / $L0</td><td>代码里的标记：$$client 标客户端组件，$L0 指第 0 个客户端模块</td></tr></table>
<p><b>结论</b>：<b>SSR 决定"首屏是不是 HTML"</b>，<b>RSC 决定"组件在哪里运行"</b>，两者是不同维度的东西。Next.js App Router 两个都用：服务端组件在服务端执行，整页再 SSR 成 HTML 流式发给浏览器。</p>
<table>
<tr><th>模式</th><th>HTML 什么时候生成</th><th>适合</th><th>代价</th></tr>
<tr><td>CSR</td><td>浏览器里用 JS 生成</td><td>后台管理</td><td>首屏白屏、SEO 差</td></tr>
<tr><td>SSR</td><td>每次请求时在服务端生成</td><td>个性化页面</td><td>服务器压力、TTFB 变长</td></tr>
<tr><td>SSG</td><td>构建时生成</td><td>文档、博客</td><td>数据更新要重新构建</td></tr>
<tr><td>ISR</td><td>构建时生成，过期后后台重新生成</td><td>商品详情</td><td>会短暂看到旧数据</td></tr>
<tr><td>流式 SSR</td><td>先发外壳，慢的部分好了再补</td><td>有慢数据的页面</td><td>要关掉代理缓冲</td></tr>
</table>
<p><b>SSR + 水合（hydrate）</b>：服务端执行组件得到 HTML → 浏览器先把 HTML 画出来（能看不能点）→ 下载 JS → React 在浏览器<b>再执行一遍组件</b>，把事件绑到已有 DOM 上，并检查结果和 HTML 是否一致。组件里用了 <code>Date.now()</code>、<code>Math.random()</code>、<code>window</code> 会导致两边渲染结果不同，报<b>水合不一致</b>。</p>
<p><b>流式 SSR</b>：用 <code>Suspense</code> 包住慢组件。服务端先把外壳和 fallback 发出去，慢组件渲染完后再发一段 HTML 加一小段内联脚本，把占位替换掉。浏览器用的是同一个 HTTP 响应（chunked），所以 Nginx 必须 <code>proxy_buffering off</code>，否则还是一次性到达。</p>
<p><b>React Server Components</b></p>
<ul>
<li><b>服务端组件（默认）</b>：只在服务端执行，可以是 async，直接查数据库、调 Java 接口；<b>代码和依赖不进浏览器 bundle</b>（比如 markdown 解析库）。不能用 state、effect、事件。</li>
<li><b>客户端组件（文件顶部 'use client'）</b>：要交互的部分。注意它仍然会在服务端 SSR 一次生成 HTML，只是还会被发到浏览器水合。</li>
<li><b>RSC Payload</b>：服务端组件执行完的<b>结果树</b>，里面客户端组件只剩一个<b>"模块引用 + props"</b>。浏览器端 React 用它构建和更新组件树。页面间客户端导航时，只拉 payload，不拉整页 HTML。</li>
</ul>
<p><b>边界规则</b>（面试常考）：</p>
<ul>
<li>客户端组件不能 import 服务端组件，但可以通过 <code>children</code> 把服务端组件当参数传进去。</li>
<li>服务端传给客户端组件的 props 必须<b>可序列化</b>，普通函数不行（Server Action 例外）。</li>
<li>只在服务端用的模块加 <code>import 'server-only'</code>，防止密钥被误打包到前端。</li>
</ul>
<p><b>数据获取</b>：在服务端组件里直接 <code>await fetch(JAVA_BASE + '/api/me')</code>，Token 从 <code>cookies()</code> 读。Next.js 15 起 fetch <b>默认不缓存</b>，要缓存时显式写 <code>next: { revalidate: 60 }</code>，数据变化后用 <code>revalidateTag</code> 刷新。<b>Server Actions</b>（<code>'use server'</code>）本质是一个 POST 接口，<b>一定要在里面做鉴权和参数校验</b>。</p>
<p><b>对照 Java</b>：SSR 和 Thymeleaf / JSP 一样是服务端拼 HTML，区别在于水合让<b>同一份组件</b>在两端都能运行，首屏之后就是 SPA 的体验。</p>
<p><b>面试这样答：</b>SSR 是在服务端把组件渲染成 HTML，浏览器先显示，再下载 JS 水合，水合时重新执行组件、绑定事件并校验一致性；流式 SSR 配合 Suspense 先发外壳，慢的部分渲染完再补发。RSC 是另一个维度，它把组件分成服务端组件和客户端组件，服务端组件只在服务端执行、可以直接取数据、代码不进 bundle，执行结果序列化成 RSC Payload，其中客户端组件只保留模块引用和 props。Next.js App Router 同时使用 RSC 和流式 SSR。</p>`,
    code: { file: "rsc-sim.mjs", verified: true, src: "// 模拟 Next.js App Router 的两件事：① 流式 SSR + Suspense ② RSC Payload（服务端组件树的序列化）\nconst h = (type, props, ...children) => ({ type, props: props ?? {}, children: children.flat() })\nconst client = (name, fn) => Object.assign(fn, { $$client: name }) // 相当于文件顶部写了 'use client'\nconst Suspense = 'Suspense'\nconst sleep = ms => new Promise(r => setTimeout(r, ms))\n\n// ---- 组件 ----\nconst LikeButton = client('LikeButton', ({ count }) => h('button', null, `👍 ${count}`)) // 客户端组件：要交互\nasync function Article({ id }) { // 服务端组件：直接查库，代码和依赖不会发到浏览器\n  await sleep(30) // 模拟查数据库\n  return h('article', null, h('h1', null, `文章 ${id}`), h(LikeButton, { count: 7 }))\n}\nasync function Comments() { await sleep(60); return h('ul', null, h('li', null, '写得好'), h('li', null, '已收藏')) }\nconst Page = () => h('main', null, h('nav', null, '首页'),\n  h(Article, { id: 42 }),\n  h(Suspense, { fallback: h('p', null, '评论加载中…') }, h(Comments)))\n\n// ---- ① 流式 SSR：先吐外壳，Suspense 里的慢内容好了再补一块 ----\nasync function renderSSR(node, write, pending) {\n  if (typeof node === 'string') return node\n  if (node.type === Suspense) { // 不等它：先输出 fallback 占位，后台继续渲染\n    const id = `B:${pending.length}`\n    pending.push(Promise.all(node.children.map(c => renderSSR(c, write, pending)))\n      .then(html => write(`[补块 ${id}] ${html.join('')}`)))\n    return `<!--${id}-->${await renderSSR(node.props.fallback, write, pending)}`\n  }\n  if (typeof node.type === 'function') return renderSSR(await node.type(node.props), write, pending)\n  const inner = await Promise.all(node.children.map(c => renderSSR(c, write, pending)))\n  return `<${node.type}>${inner.join('')}</${node.type}>`\n}\n\n// ---- ② RSC Payload：服务端组件执行完只留结果，客户端组件变成\"模块引用 + props\" ----\nconst modules = []\nasync function toPayload(node) {\n  if (typeof node === 'string') return node\n  if (node.type === Suspense) return { suspense: await Promise.all(node.children.map(toPayload)) }\n  if (node.type.$$client) {\n    if (!modules.includes(node.type.$$client)) modules.push(node.type.$$client)\n    return { ref: `$L${modules.indexOf(node.type.$$client)}`, props: node.props } // props 必须可序列化\n  }\n  if (typeof node.type === 'function') return toPayload(await node.type(node.props))\n  return [node.type, ...(await Promise.all(node.children.map(toPayload)))]\n}\n\nconst chunks = []\nconst write = s => chunks.push(s)\nconst pending = []\nwrite('[外壳] ' + await renderSSR(h(Page), write, pending)) // 外壳先到，浏览器已经能画出来\nawait Promise.all(pending)\nchunks.forEach((c, i) => console.log(`chunk ${i + 1}: ${c}`))\n\nconsole.log('RSC Payload: ' + JSON.stringify(await toPayload(h(Page))))\nconsole.log('需要下载 JS 的组件: ' + modules.join(', ') + '（Article、Comments 的代码不进浏览器）')", run: "node rsc-sim.mjs", output: "chunk 1: [外壳] <main><nav>首页</nav><article><h1>文章 42</h1><button>👍 7</button></article><!--B:0--><p>评论加载中…</p></main>\nchunk 2: [补块 B:0] <ul><li>写得好</li><li>已收藏</li></ul>\nRSC Payload: [\"main\",[\"nav\",\"首页\"],[\"article\",[\"h1\",\"文章 42\"],{\"ref\":\"$L0\",\"props\":{\"count\":7}}],{\"suspense\":[[\"ul\",[\"li\",\"写得好\"],[\"li\",\"已收藏\"]]]}]\n需要下载 JS 的组件: LikeButton（Article、Comments 的代码不进浏览器）" },
    quiz: [
      { code: "\"RSC 就是 SSR 的新名字\"，这个说法对吗？", opts: ["对","不对：SSR 解决首屏 HTML，RSC 解决组件在哪运行；客户端组件同样会被 SSR","不对：RSC 只能用于静态页面"], ans: 1, explain: "两者维度不同，Next.js App Router 两个都用。" },
      { code: "// 'use client' 组件里\nexport default function Clock() { return <span>{Date.now()}</span> }\n// 会有什么问题？", opts: ["没有问题","服务端和浏览器渲染出的时间不同，报水合不一致","编译错误"], ans: 1, explain: "客户端组件也会先在服务端 SSR 一次。随时间、随机数、window 变化的内容要放进 useEffect。" },
      { code: "服务端组件给客户端组件传 props，下面哪个不行？", opts: ["{ count: 7 }","{ title: 'RAG' }","{ onClick: () => {} }"], ans: 2, explain: "props 要序列化进 RSC Payload，普通函数不能序列化。" },
      { code: "本地流式 SSR 正常，部署后页面\"等很久一次性出来\"，最可能的原因？", opts: ["React 版本太低","Nginx 开着 proxy_buffering，把流攒满才转发","服务器 CPU 太慢"], ans: 1, explain: "流式经过的每一层都不能缓冲，和 SSE 流式输出是同一个坑。" },
    ],
    recall: [
      ["水合（hydrate）在做什么？", "浏览器下载 JS 后重新执行组件，把事件绑定到服务端生成的 DOM 上，并校验渲染结果是否一致。"],
      ["RSC Payload 里有什么？", "服务端组件执行后的结果树；客户端组件只保留模块引用和可序列化的 props。"],
      ["服务端组件的好处？", "可以直接在服务端取数据，代码和依赖不进浏览器 bundle，减少 JS 体积，密钥不会暴露。"],
    ],
    task: "在主线项目的 Next.js 里找一个页面：① 把取数据的部分改成 <b>async 服务端组件</b>，交互按钮抽成 <code>'use client'</code> 组件；② 给慢的部分包一层 <code>Suspense</code> 加 fallback；③ 用 <code>curl -N</code> 请求这个页面，观察 HTML 是不是分段到达。截图和改动说明写进 <code>java-365/day158/rsc.md</code>。",
    ai: "请你扮演字节的高级前端面试官，围绕 Next.js 的 SSR 和 RSC 连续追问我：从\"SSR 和 CSR 区别\"开始，深入到水合过程、水合不一致、流式 SSR 原理、RSC Payload、服务端和客户端组件的边界。一次只问一个问题，我答完先指出错误再追问，结束时告诉我哪部分讲得最不清楚。",
  },

  159: {
    goal: "能讲清 Node 和 Java 各自擅长什么、在一个系统里怎么分层，并用实验说明为什么 CPU 密集任务不能放在 Node 主线程",
    why: "\"既然会 Node，为什么还要 Java？\"\"BFF 为什么用 Node？\"是全栈候选人一定会被问的问题，答得好能体现架构判断，而不是只会写代码",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>虚拟线程 / Arthas</td><td>见第 144 天 / 第 145 天</td></tr><tr><td>JFR</td><td>JDK 自带的低开销性能录制器，线上也能开</td></tr><tr><td>clinic</td><td>Node 的性能诊断工具 clinic.js，能找事件循环卡顿</td></tr><tr><td>GraalVM native</td><td>把 Java 提前编译成原生可执行文件，启动毫秒级</td></tr><tr><td>Serverless</td><td>按请求计费、不用自己管服务器的函数部署方式</td></tr><tr><td>springdoc / openapi-typescript</td><td>Java 生成 OpenAPI 文档 / 由文档生成 TS 类型</td></tr><tr><td>pgvector</td><td>PostgreSQL 的向量检索扩展</td></tr><tr><td>MQ / M21</td><td>见第 141 天消息队列 / 第 146 天文档入库异步化</td></tr></table>
<p><b>结论</b>：<b>Node 擅长 IO 密集、和前端同语言的"胶水层"</b>；<b>Java 擅长复杂业务、强事务、CPU 密集和大团队长期维护</b>。不是谁替代谁，而是各放在最合适的位置。</p>
<table>
<tr><th></th><th>Node</th><th>Java</th></tr>
<tr><td>并发模型</td><td>单线程事件循环，IO 异步</td><td>线程池；Java 21 虚拟线程让同步写法也能扛高并发 IO</td></tr>
<tr><td>CPU 密集</td><td><b>会卡住所有请求</b>，要用 worker_threads 或拆服务</td><td>多核天然并行</td></tr>
<tr><td>生态</td><td>npm、和前端同构、SSR</td><td>Spring 全家桶，事务、MQ、分布式中间件成熟</td></tr>
<tr><td>类型</td><td>TS 只在编译期，运行时不检查</td><td>编译期 + 运行时都有类型</td></tr>
<tr><td>排障</td><td>--inspect、clinic</td><td>jstack、Arthas、JFR，线上排障手段更多</td></tr>
<tr><td>启动和内存</td><td>启动快、占用小，适合 Serverless</td><td>启动慢、占用大（GraalVM native 能改善）</td></tr>
</table>
<p><b>今天的实验说明了三件事</b>：</p>
<ul>
<li><b>主线程算质数时，心跳 0 次</b>：一个同步的 CPU 任务期间，事件循环停住，所有其他用户的请求都在排队。线上表现就是"一个人上传了个大 PDF，所有人都卡了"。</li>
<li><b>交给 worker 线程后，心跳照常</b>：worker_threads 有自己的 V8 实例和事件循环，相当于 Java 把任务丢给线程池。</li>
<li><b>100 个 IO 并发等待只用一个线程</b>：这正是 Node 做 BFF 的理由，大部分时间在等下游返回，不占 CPU。</li>
</ul>
<p><b>主线项目里的分层</b></p>
<pre>浏览器
  → Nginx（HTTPS、静态资源、限流）
  → Next.js BFF：SSR / RSC、接口聚合、字段裁剪、Token 透传、SSE 透传
  → Spring Boot：用户、权限、会话、知识库、RAG 编排、事务
  → MySQL / Redis / pgvector / MQ / 大模型 API</pre>
<ul>
<li>业务规则只在 Java 里有一份；BFF 无状态，可以随便加实例。</li>
<li>文档解析、向量化这类 CPU 和耗时任务放在 Java 的线程池里异步做（M21 已经做过）。</li>
<li><b>接口契约</b>：Java 用 springdoc 生成 OpenAPI 文档，前端用 <code>openapi-typescript</code> 生成 TS 类型，前后端用同一份定义，字段改了编译期就能发现。</li>
</ul>
<p><b>什么时候 Node 也可以做主后端</b>：中小团队、读多写少的内容型产品、实时通讯（WebSocket）、Serverless 和边缘计算。<b>什么时候反过来必须 Java</b>：订单、支付、库存这类强事务；复杂领域模型；需要成熟分布式中间件的场景。</p>
<p><b>libuv 线程池和 worker_threads 不是一回事</b>：libuv 线程池只跑 Node 内置的 C++ 任务（fs 读写、crypto、zlib、dns.lookup），你自己写的 JS 进不去；worker_threads 是新开一个带独立 V8 和事件循环的线程，跑的是你自己的 JS 文件。所以自己写的 CPU 密集计算想挪出主线程，只能用 worker_threads 或子进程（见第 155 天）。</p>
<p><b>面试这样答：</b>Node 是单线程事件循环，IO 并发能力强、启动快、和前端同语言，所以我把它放在 BFF 层做 SSR、接口聚合和协议适配；但 CPU 密集任务会阻塞事件循环，影响所有请求，必须用 worker_threads 或交给别的服务。Java 多线程、类型和工程体系完善，事务、消息队列、分布式生态成熟，所以核心业务、权限和数据放在 Spring Boot。两层之间用 OpenAPI 定义契约，生成 TS 类型，业务规则只在 Java 里维护一份。</p>`,
    code: { file: "cpu-block.mjs", verified: true, src: "// 为什么 CPU 密集的活不该放在 Node 主线程：一个同步计算会卡住所有请求\nimport { Worker } from 'node:worker_threads'\n\n// CPU 密集任务：数 2..n 里有多少个质数（模拟 PDF 解析、大 JSON 处理、加密）\nfunction countPrimes(n) {\n  let c = 0\n  for (let i = 2; i <= n; i++) {\n    let p = true\n    for (let j = 2; j * j <= i; j++) if (i % j === 0) { p = false; break }\n    if (p) c++\n  }\n  return c\n}\n\n// 实验 1：主线程直接算。期间定时器（代表其他用户的请求）一次都跑不了\nasync function onMainThread() {\n  let ticks = 0\n  const timer = setInterval(() => ticks++, 1)\n  await new Promise(r => setTimeout(r, 5)) // 先让心跳跑起来\n  const before = ticks\n  const result = countPrimes(3_000_000)  // 同步计算，事件循环被占住\n  const during = ticks - before\n  clearInterval(timer)\n  console.log(`主线程计算：质数 ${result} 个，计算期间心跳 ${during} 次 → 其他请求全被卡住`)\n}\n\n// 实验 2：丢给 worker 线程。主线程继续处理心跳（≈ Java 把任务交给线程池）\nasync function onWorker() {\n  let ticks = 0\n  const timer = setInterval(() => ticks++, 1)\n  const src = `const { parentPort, workerData } = require('node:worker_threads');\n    ${countPrimes.toString()}\n    parentPort.postMessage(countPrimes(workerData))`\n  const result = await new Promise((resolve, reject) => {\n    const w = new Worker(src, { eval: true, workerData: 3_000_000 })\n    w.once('message', resolve).once('error', reject)\n  })\n  clearInterval(timer)\n  console.log(`worker 计算：质数 ${result} 个，主线程期间仍有心跳：${ticks > 0} → 请求照常响应`)\n}\n\nawait onMainThread()\nawait onWorker()\n\n// 实验 3：IO 密集反而是 Node 的强项：100 个\"慢下游\"并发等待，总耗时≈最慢那一个\nconst t0 = performance.now()\nawait Promise.all(Array.from({ length: 100 }, () => new Promise(r => setTimeout(r, 50))))\nconst cost = performance.now() - t0\nconsole.log(`100 个 50ms 的 IO 并发完成，总耗时远小于串行的 5000ms：${cost < 1000}`)", run: "node cpu-block.mjs", output: "主线程计算：质数 216816 个，计算期间心跳 0 次 → 其他请求全被卡住\nworker 计算：质数 216816 个，主线程期间仍有心跳：true → 请求照常响应\n100 个 50ms 的 IO 并发完成，总耗时远小于串行的 5000ms：true" },
    quiz: [
      { code: "Node 服务里有个接口要同步解析 50MB 的 JSON，上线后会怎样？", opts: ["只有这个接口慢","解析期间事件循环被占住，所有接口都会卡住","Node 会自动放到线程池"], ans: 1, explain: "JSON.parse 是同步 CPU 操作，期间整个进程无法处理其他回调。" },
      { code: "下面哪个任务最适合放在 Node BFF 层？", opts: ["订单扣库存 + 扣余额（同一个事务）","首页聚合 4 个下游接口并裁剪字段","对 1 万份 PDF 做向量化"], ans: 1, explain: "聚合是 IO 密集的胶水工作，正是 Node 的强项；事务和 CPU 密集任务放 Java。" },
      { code: "worker_threads 和 libuv 线程池的区别？", opts: ["没有区别","libuv 线程池跑 Node 内置的 C++ 任务（文件、加密）；worker_threads 能跑你自己的 JS 代码","worker_threads 只能做网络 IO"], ans: 1, explain: "自己写的 CPU 密集 JS 代码只能用 worker_threads 或子进程来分担。" },
    ],
    recall: [
      ["Node 和 Java 在系统里怎么分工？", "Node 做 BFF：SSR、聚合、裁剪、透传，IO 密集；Java 做核心业务、事务、权限和 CPU 密集任务。"],
      ["为什么 CPU 密集任务不适合 Node？", "JS 在单线程上执行，同步计算期间事件循环停止，所有请求排队；要用 worker_threads 或交给其他服务。"],
      ["前后端（Node 与 Java）怎么保证接口字段一致？", "Java 生成 OpenAPI 文档，前端用 openapi-typescript 生成 TS 类型，字段变化在编译期暴露。"],
    ],
    task: "写一页 <code>java-365/day159/architecture.md</code>：画出主线项目的分层图（浏览器 → Nginx → Next.js → Spring Boot → 存储），列一张表，把项目里<b>现有的每个功能</b>（登录、对话、RAG、上传、统计、SSE）标注放在哪一层、为什么。再写 3 句话回答\"为什么 BFF 用 Node 而不是全用 Java\"。",
    ai: "我准备回答面试题\"既然你会 Node，为什么项目后端还要用 Java？\"。请先让我完整回答一遍，然后扮演一个偏向\"全用 Node\"的面试官反驳我 3 轮（例如\"NestJS 也能做事务\"\"虚拟线程出来后 Java 也能做 BFF\"），每轮一个观点。我回应后你评价我的论证是否站得住，最后帮我把回答压缩到 1 分钟。",
  },

  160: {
    goal: "项目日 M23：在 Next.js 里实现首页聚合接口，一个请求拿到用户信息、会话列表、知识库统计，单个下游失败时其他数据照常返回",
    why: "BFF 聚合是你作为前端转全栈最有说服力的项目亮点；能拿出\"首屏请求从 N 个降到 1 个、耗时从多少降到多少\"的数据，面试时比讲概念有力得多",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>LCP</td><td>最大内容绘制：首屏最大的那块内容显示出来的时间</td></tr><tr><td>SWR</td><td>先返回缓存数据，后台再去刷新的策略</td></tr><tr><td>DataLoader</td><td>把同一轮里的多次查询合并成一次批量查询</td></tr><tr><td>Fast 4G 节流</td><td>DevTools Network 面板里模拟较慢网络的选项</td></tr><tr><td>XSS</td><td>跨站脚本：注入的 JS 在页面执行，能偷非 HttpOnly 的 Cookie</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，目标对应 M23：BFF 并行调用多个 Java 接口、某个接口失败时其他数据照常返回、对比聚合前后首屏请求数和耗时。下面的代码是今天的核心逻辑，先运行看清楚"关键 / 可选""去重""401 透传"三件事。</p>
<p><b>第 1 步：先量基线（20 分钟）</b>。Chrome DevTools 打开首页，Network 选 Fast 4G 节流、勾 Disable cache，记录<b>首屏请求数</b>、<b>最后一个接口返回的时间</b>、LCP。截图保存，这是 README 里"优化前"的数据。</p>
<p><b>第 2 步：定义页面需要的数据（15 分钟）</b>。只写页面要用的字段，并标出哪些是关键数据：</p>
<pre>type HomeVM = {
  user: { name: string; isAdmin: boolean }       // 关键：没有就跳登录
  sessions: { id: number; title: string }[]       // 关键
  kb: { docs: number }                            // 可选：失败显示"暂不可用"
  degraded: string[]                              // 哪些块降级了
}</pre>
<p><b>第 3 步：写 Route Handler（50 分钟）</b></p>
<pre>// app/api/home/route.ts
import { cookies } from 'next/headers'

export async function GET() {
  const token = (await cookies()).get('token')?.value
  if (!token) return Response.json({ msg: '未登录' }, { status: 401 })
  const call = (path: string) =&gt;
    fetch(process.env.JAVA_BASE + path, {
      headers: { authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(300),
      cache: 'no-store',
    }).then(async r =&gt; {
      if (!r.ok) throw Object.assign(new Error(path), { status: r.status })
      return (await r.json()).data
    })
  try {
    const [me, sessions] = await Promise.all([call('/api/me'), call('/api/sessions')])
    const [kb] = await Promise.allSettled([call('/api/kb/stats')])
    return Response.json({ user: { name: me.name, isAdmin: me.role === 'admin' }, ... })
  } catch (e: any) {
    return Response.json({ msg: e.status === 401 ? '登录已过期' : '服务繁忙' }, { status: e.status ?? 502 })
  }
}</pre>
<ul>
<li>Token 放在 HttpOnly Cookie 里，BFF 读出来再放进 Authorization 头透传给 Java，<b>浏览器 JS 碰不到 Token</b>。</li>
<li><code>cookies()</code> 在 Next.js 15 是异步的，要 await。读了 cookies 的路由本身就是动态的，不会被缓存。</li>
<li>坑：日志里不要打印 Token；错误信息给前端用稳定的文案，详细原因写服务端日志。</li>
</ul>
<p><b>第 4 步：关键数据并行、可选数据降级（20 分钟）</b>。关键数据<b>也要并行</b>，用 Promise.all；可选数据和关键数据可以同时发出，只是用 allSettled 收结果。按代码里的 <code>degraded</code> 字段让前端显示降级 UI。</p>
<p><b>第 5 步：去重与透传（20 分钟）</b>。同一次请求里多个地方要 <code>/api/me</code> 时只调一次：在服务端组件里用 React 的 <code>cache()</code> 包住取数函数，Route Handler 里用今天代码的 loader 做法。再透传一个 <code>x-trace-id</code> 头，Java 日志里打出来，出问题时能串起整条链路。Java 侧做法：写一个 Filter 读请求头 <code>x-trace-id</code>，放进 MDC（<code>MDC.put("traceId", id)</code>，请求结束 remove），日志格式里加 <code>%X{traceId}</code> 就会每行带上。</p>
<p><b>第 6 步：前端改造（30 分钟）</b>。首页如果是服务端组件，<b>直接调用同一个聚合函数</b>，不用自己再走一遍 HTTP 请求 /api/home；客户端刷新时再用 SWR 请求 /api/home。降级的区块显示占位卡片和"重试"按钮。</p>
<p><b>第 7 步：破坏性验证 + 记录数据（25 分钟）</b>。① 停掉 Java 的统计接口（或让它 sleep 2 秒），首页其他部分正常、统计块显示降级；② 清掉 Cookie，首页跳登录；③ 快速刷新 10 次没有报错。重新量一次第 1 步的指标，把前后对比写进 README。</p>`,
    code: { file: "bff-home.mjs", verified: true, src: "// M23 首页聚合：区分\"关键 / 可选\"下游，透传 Token，请求内去重，可选数据降级\nimport http from 'node:http'\n\n// 假的 Java 服务：校验 Token，记录每个接口被调了几次\nconst calls = {}\nconst java = http.createServer((req, res) => {\n  calls[req.url] = (calls[req.url] ?? 0) + 1\n  const send = (s, d) => res.writeHead(s, { 'content-type': 'application/json' }).end(JSON.stringify({ code: s === 200 ? 0 : s, data: d }))\n  if (req.headers.authorization !== 'Bearer ok') return send(401, null)\n  if (req.url === '/api/me') return send(200, { id: 1, name: 'Bear', role: 'admin' })\n  if (req.url === '/api/sessions') return send(200, [{ id: 11, title: 'JVM 调优', tokens: 900 }])\n  if (req.url === '/api/kb/stats') return send(503, null) // 统计服务正在发布\n})\nawait new Promise(r => java.listen(0, '127.0.0.1', r))\nconst BASE = `http://127.0.0.1:${java.address().port}`\n\nclass HttpError extends Error { constructor(status, msg) { super(msg); this.status = status } }\n\n// 每个前端请求创建一个 loader：同一路径只调一次下游（≈ React cache / DataLoader）\nfunction createLoader(token) {\n  const memo = new Map()\n  const load = path => {\n    if (!memo.has(path)) memo.set(path, fetch(BASE + path, { headers: { authorization: token }, signal: AbortSignal.timeout(300) })\n      .then(async r => { if (!r.ok) throw new HttpError(r.status, `${path} ${r.status}`); return (await r.json()).data }))\n    return memo.get(path)\n  }\n  load.settle = () => Promise.allSettled(memo.values()) // 等所有在途请求结束，方便统计\n  return load\n}\n\n// 首页 BFF 接口：GET /bff/home\nasync function home(token) {\n  const load = createLoader(token)\n  try {\n    // 关键数据：拿不到用户就没法渲染，失败要把状态码原样返回（401 让前端跳登录）\n    const [me, sessions] = await Promise.all([load('/api/me'), load('/api/sessions')])\n    // 可选数据：失败给默认值，并告诉前端哪块降级了\n    const [stats, again] = await Promise.allSettled([load('/api/kb/stats'), load('/api/me')]) // 第二次 /api/me 走去重\n    return { status: 200, body: {\n      user: { name: me.name, isAdmin: me.role === 'admin' }, // 字段裁剪 + 前端友好的布尔值\n      sessions: sessions.map(s => ({ id: s.id, title: s.title })),\n      kb: stats.status === 'fulfilled' ? stats.value : { docs: 0 },\n      degraded: stats.status === 'rejected' ? ['kb'] : [],\n      sameUser: again.value === me,\n    } }\n  } catch (e) {\n    // 并行时谁先失败不确定，所以按状态码给前端稳定的提示，详细原因写日志\n    return { status: e.status ?? 502, body: { msg: e.status === 401 ? '登录已过期' : '服务繁忙' } }\n  } finally {\n    await load.settle()\n  }\n}\n\nfor (const token of ['Bearer ok', 'Bearer expired']) {\n  for (const k in calls) delete calls[k]\n  const r = await home(token)\n  console.log(`${token} → ${r.status} ${JSON.stringify(r.body)}`)\n  console.log('  下游调用 ' + Object.keys(calls).sort().map(k => `${k}×${calls[k]}`).join(' '))\n}\nconsole.log('首屏请求数：聚合前 3 个（me / sessions / kb/stats）→ 聚合后 1 个（/bff/home）')\njava.closeAllConnections(); java.close()", run: "node bff-home.mjs", output: "Bearer ok → 200 {\"user\":{\"name\":\"Bear\",\"isAdmin\":true},\"sessions\":[{\"id\":11,\"title\":\"JVM 调优\"}],\"kb\":{\"docs\":0},\"degraded\":[\"kb\"],\"sameUser\":true}\n  下游调用 /api/kb/stats×1 /api/me×1 /api/sessions×1\nBearer expired → 401 {\"msg\":\"登录已过期\"}\n  下游调用 /api/me×1 /api/sessions×1\n首屏请求数：聚合前 3 个（me / sessions / kb/stats）→ 聚合后 1 个（/bff/home）" },
    quiz: [
      { code: "BFF 聚合时，用户信息接口返回 401，应该怎么处理？", opts: ["降级成游客数据继续返回 200","整体返回 401，让前端跳转登录","重试 3 次"], ans: 1, explain: "用户信息是关键数据，401 说明登录失效，降级会掩盖问题。" },
      { code: "首页是服务端组件，要拿聚合数据，最好的做法是？", opts: ["fetch 自己的 /api/home","直接调用聚合函数，不绕一圈 HTTP","改成客户端组件再请求"], ans: 1, explain: "服务端组件本来就在服务端，再请求自己的 Route Handler 只会多一跳网络和序列化。" },
      { code: "为什么 Token 放在 HttpOnly Cookie 里，由 BFF 透传给 Java？", opts: ["写起来简单","浏览器 JS 读不到 HttpOnly Cookie，XSS 偷不走 Token","Java 只认 Cookie"], ans: 1, explain: "BFF 在服务端读 Cookie 再放进 Authorization 头，Token 不进前端 JS。" },
    ],
    recall: [
      ["M23 用一句话怎么讲？", "BFF 用 Promise.all 并行取关键数据、allSettled 取可选数据并降级，首屏请求从 N 个降到 1 个，单个下游失败不影响整页。"],
      ["BFF 里同一个下游接口被多处需要，怎么避免重复调用？", "同一次请求内做去重：服务端组件用 React cache()，或自己用 Map 缓存 Promise。"],
    ],
    task: "3 小时交付：① <code>/api/home</code> 聚合用户信息、会话列表、知识库统计，关键数据并行、可选数据降级；② 停掉统计服务时首页其他部分照常显示，未登录时跳登录；③ 透传 Token 和 x-trace-id；④ README 写清聚合前后的首屏请求数和耗时对比（附 DevTools 截图）。最后到\"项目\"页填仓库链接、勾验收标准。",
    ai: "下面是我写的 Next.js 首页聚合接口（粘贴代码）。请按大厂 Code Review 标准检查：超时和降级是否合理、关键数据和可选数据是否分清、Token 是否有泄露风险、有没有重复调用下游、错误信息是否暴露内部细节。只指出问题和原因，不要直接给我改好的代码。",
  },

  161: {
    goal: "闭卷复盘第 23 周：能不看资料讲清 Node 事件循环和背压、NestJS / Hono 与 Spring 的对应、BFF 聚合设计、SSR 与 RSC、Node 与 Java 的分工",
    why: "这一周是你\"前端经验\"和\"Java 后端\"的交汇点，面试官最爱在这里深挖你的项目；讲清楚了，\"前端转全栈\"就变成了你的优势",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷画出本周知识地图（见下表），再默写一段 BFF 聚合代码：关键数据 Promise.all、可选数据 allSettled、AbortSignal.timeout、检查 res.ok。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 155～159 天，找出漏掉的和做错的。重点检查：IO 回调里 setImmediate 和 setTimeout 的顺序、洋葱模型异常时为什么"出"不执行、RSC 和 SSR 的区别。</li>
<li><b>40 分钟</b>：到"面试"页选 <b>项目深挖</b>，让面试官围绕 M23 的 BFF 聚合追问；时间够再选 <b>前端深度</b> 练 SSR / RSC。</li>
<li><b>10 分钟</b>：记错题本，规划下周（设计模式与代码质量）。</li>
</ol>
<p><b>本周知识地图</b></p>
<table>
<tr><th>主题</th><th>必须讲清的点</th></tr>
<tr><td>事件循环与 Stream</td><td>V8 + libuv；timers / poll / check 阶段；nextTick → Promise → 下一个宏任务；IO 回调里 immediate 先；ESM 顶层的特殊顺序；背压、drain、pipeline</td></tr>
<tr><td>NestJS / Hono</td><td>和 Spring 的一一对应；洋葱模型；异常处理放最外层；finally 对应 afterCompletion；三种选型</td></tr>
<tr><td>BFF 聚合</td><td>做什么不做什么；关键 vs 可选；all / allSettled / race / any；AbortSignal.timeout；res.ok；降级标记；对照 CompletableFuture</td></tr>
<tr><td>SSR / RSC</td><td>五种渲染模式；水合与水合不一致；流式 SSR 与 proxy_buffering；服务端 / 客户端组件边界；RSC Payload；Server Action 要鉴权</td></tr>
<tr><td>Node 与 Java</td><td>CPU 密集阻塞事件循环、worker_threads；分层图；业务规则只在 Java；OpenAPI 生成 TS 类型</td></tr>
</table>
<p>本周可以串成一个完整的项目回答：<b>"你的项目为什么要有 BFF 层，它做了什么"</b>。从分层讲起，讲聚合的关键 / 可选设计和超时降级，再讲 Token 透传和 SSR，最后给出首屏请求数和耗时的对比数据。练习时就按这条线讲 3 分钟。</p>
<p><b>说明</b>：“复习”页和“面试”页是这个学习站顶部导航里的两个页面。“复习”页按 1 / 3 / 7 / 14 / 30 / 60 天的间隔推送你完成过的回忆卡；“面试”页可以选面试类型（如项目深挖、前端深度），由 AI 扮演面试官连环追问并打分（没配置 AI 时，复制页面给出的提示词到外部 AI 工具里面）。</p>
`,
    quiz: [
      { code: "// .cjs 文件\nsetImmediate(() => console.log('I'))\nprocess.nextTick(() => console.log('T'))\nPromise.resolve().then(() => console.log('P'))\nconsole.log('S')\n// 前三个输出是？", opts: ["S T P","S P T","T P S"], ans: 0, explain: "同步代码先，然后 nextTick，再 Promise；setImmediate 在之后的 check 阶段。" },
      { code: "一个上传接口里用同步代码解析大文件，导致所有接口变慢。最合适的修复？", opts: ["加大 UV_THREADPOOL_SIZE","用 worker_threads 或交给 Java 的异步任务处理","把 setTimeout 改成 setImmediate"], ans: 1, explain: "线程池只服务 Node 内置的 C++ 任务，你自己的同步 JS 代码还是跑在主线程。" },
      { code: "洋葱中间件里，要保证\"无论成功还是异常都记录耗时\"，应该怎么写？", opts: ["await next(); log(cost)","try { await next() } finally { log(cost) }","放在最后一个中间件里"], ans: 1, explain: "next() 抛错时后面的代码不会执行，要用 finally。对应 Spring 拦截器的 afterCompletion。" },
      { code: "BFF 用 Promise.all 聚合 4 个接口，每个下游都设了 AbortSignal.timeout，其中统计接口偶尔超时（超时后它的 Promise 会 reject），会有什么后果？", opts: ["只有统计数据为空","整个首页接口失败，用户看到白屏或错误页","没有影响"], ans: 1, explain: "可选数据要用 allSettled 并降级，Promise.all 遇到一个失败就整体 reject。" },
      { code: "关于服务端组件，下面哪个说法是错的？", opts: ["可以是 async 函数，直接取数据","代码不会打包进浏览器 bundle","可以使用 useState 管理状态"], ans: 2, explain: "state、effect、事件只能在客户端组件里用。" },
      { code: "\"BFF 里顺便把会员折扣价算好，省得 Java 再写一遍\"，这个做法的问题是？", opts: ["性能差","业务规则分散在两处，迟早不一致，应该只在 Java 里有一份","没有问题"], ans: 1, explain: "BFF 只做聚合、裁剪、适配，核心规则留在后端。" },
    ],
    recall: [
      ["用 30 秒讲清你的 BFF 层", "Next.js 做 BFF：SSR、聚合、裁剪、Token 透传；关键数据 Promise.all、可选数据 allSettled 降级，每个下游 300ms 超时；首屏请求从 N 个降到 1 个。"],
      ["本周最容易混的 3 组概念？", "nextTick / Promise / setImmediate 的顺序；SSR / RSC；libuv 线程池 / worker_threads。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week23-review.md</code> 写周复盘：① 本周知识地图（照上表自己默写）② 周测错题和原因 ③ 用 3 分钟讲稿回答\"你的项目为什么要有 BFF 层，它做了什么\"，必须带上 M23 的真实前后对比数据 ④ 下周想重点补的一个点。push 到 GitHub。",
    ai: "请你扮演阿里的高级全栈面试官，进行一场 20 分钟的项目深挖面试，主题是我项目里的 Next.js BFF 层。从\"为什么要有 BFF\"开始，逐步追问：聚合时关键和可选数据怎么区分、超时和重试怎么定、Token 怎么透传、SSR 和 RSC 怎么用、Node 事件循环被阻塞怎么排查、为什么核心业务放 Java。规则：一次只问一个问题；我回答后先追问一个细节再换题；我答错时只给提示；结束后按\"准确性、深度、表达\"各打 10 分，并列出我最该补的 3 个点。",
  },
});

Object.assign(window.VISUALS, {
  148: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">线上排障按<b>机器 → 进程 → 线程 → 日志</b>一层层往下钻</div></div>
<div class="meta"><div class="emo">🩺</div><div class="txt">像去医院看病：先量<b>体温血压</b>（top、free、df），再查是哪个<b>器官</b>（进程），最后拍<b>片子</b>看细节（jstack、日志）。</div></div>
<h4 class="vt">日志统计的一条流水线：每个命令只做一件事</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📄</div><b>读日志</b><span>access.log</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">✂</div><b>取列</b><span>awk $1</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">↕</div><b>排序</b><span>sort</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🔢</div><b>计数</b><span>uniq -c</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">🏆</div><b>取前 3</b><span>sort -rn | head</span></div>
</div>
<h4 class="vt">三个高频现场</h4>
<div class="traps">
  <div class="trap"><code>top</code><b>CPU 300%</b><span>top -Hp 找线程 → 转 16 进制 → jstack</span></div>
  <div class="trap"><code>ss -s</code><b>CLOSE_WAIT 上万</b><span>自己代码没关连接</span></div>
  <div class="trap"><code>df -h</code><b>rm 后仍 100%</b><span>文件还被进程打开，lsof | grep deleted</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>机器有多忙</td><td>load average</td><td>-</td></tr>
  <tr><td>CPU 在等磁盘</td><td>wa（iowait）</td><td>-</td></tr>
  <tr><td>真正还能用的内存</td><td>available</td><td>-</td></tr>
  <tr><td>按列切文本</td><td>awk</td><td>line.split(' ')</td></tr>
  <tr><td>把命令串起来</td><td>管道 |</td><td>链式调用 .map().filter()</td></tr>
  <tr><td>看线程在干什么</td><td>jstack</td><td>Performance 面板的调用栈</td></tr></table>`,

  149: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">握手是<b>互相确认能收能发</b>，挥手是<b>两个方向分别关门</b></div></div>
<div class="meta"><div class="emo">📞</div><div class="txt">像打电话："喂，听得到吗？""听得到，你听得到我吗？""听得到。"挂电话时，双方要<b>各自说完再见</b>才算挂断。</div></div>
<h4 class="vt">三次握手：交换并确认双方的起始序号</h4>
<div class="steps">
  <div class="st"><b>1</b>客户端 → SYN seq=100，进入 SYN_SENT</div>
  <div class="st"><b>2</b>服务端 → SYN+ACK seq=300 ack=101，进入 SYN_RCVD（放进半连接队列）</div>
  <div class="st ok"><b>3</b>客户端 → ACK ack=301，双方 ESTABLISHED（移入全连接队列等 accept）</div>
</div>
<div class="duo">
  <div class="side a"><h4>主动关闭方（客户端）</h4><div class="sr">发 FIN → FIN_WAIT_1</div><div class="sr">收到 ACK → FIN_WAIT_2</div><div class="sr">收到 FIN，回 ACK → TIME_WAIT</div><div class="sr ok">等 2MSL → CLOSED</div></div>
  <div class="side b"><h4>被动关闭方（服务端）</h4><div class="sr">收到 FIN，回 ACK → CLOSE_WAIT</div><div class="sr">把剩下的数据发完</div><div class="sr">发 FIN → LAST_ACK</div><div class="sr ok">收到 ACK → CLOSED</div></div>
</div>
<div class="traps">
  <div class="trap"><code>TIME_WAIT 堆积</code><b>端口耗尽</b><span>短连接太多，用连接池复用</span></div>
  <div class="trap"><code>CLOSE_WAIT 堆积</code><b>代码 bug</b><span>收到 FIN 后没调 close</span></div>
  <div class="trap"><code>SYN Flood</code><b>半连接队列满</b><span>开 syncookies</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>我要连你</td><td>SYN</td><td>-</td></tr>
  <tr><td>收到了</td><td>ACK</td><td>-</td></tr>
  <tr><td>我说完了</td><td>FIN</td><td>-</td></tr>
  <tr><td>报文的编号</td><td>seq 序号</td><td>-</td></tr>
  <tr><td>挂断后再等一会儿</td><td>TIME_WAIT / 2MSL</td><td>-</td></tr>
  <tr><td>浏览器同域最多 6 条</td><td>HTTP/1.1 连接数限制</td><td>Network 面板里的排队 Stalled</td></tr></table>`,

  150: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">HTTP 三代演进只为一件事：<b>少排队、少握手</b>；HTTPS 是在外面套一层<b>加密信封</b></div></div>
<div class="meta"><div class="emo">🚚</div><div class="txt">1.1 是<b>单车道</b>，车只能排队；2 是<b>一条路分多车道</b>，但路一堵全堵；3 换成<b>每条车道独立的立交桥</b>，一条堵了别的照跑。</div></div>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#ff6b6b"><b>HTTP/3</b>QUIC over UDP</div><div class="fl-r">每个流独立重传，握手 1-RTT，复连 0-RTT<em>连接迁移：Wi-Fi 切 4G 不断</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>HTTP/2</b>二进制分帧</div><div class="fl-r">一个连接多路复用 + HPACK 头部压缩<em>TCP 丢包时所有流一起等</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>HTTP/1.1</b>文本报文</div><div class="fl-r">keep-alive、Host、chunked<em>请求排队，浏览器同域开 6 个连接</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>TLS 1.3</b>加密层</div><div class="fl-r">证书验身份 + ECDHE 协商密钥<em>1 个 RTT，前向安全</em></div></div>
  <div class="base"></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ HTTPS 全程用非对称加密</b>太慢，每个请求都算一遍 RSA</div>
  <div class="box right"><b>✅ 非对称只用来协商密钥</b>之后用对称加密（AES-GCM）传数据</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>前面的不走后面的只能等</td><td>队头阻塞</td><td>Network 面板的 Stalled</td></tr>
  <tr><td>一条连接同时跑多个请求</td><td>多路复用</td><td>-</td></tr>
  <tr><td>按块分段发送</td><td>chunked</td><td>ReadableStream</td></tr>
  <tr><td>证明"我就是这个网站"</td><td>证书 + CA</td><td>地址栏的小锁</td></tr>
  <tr><td>不发请求直接用缓存</td><td>强缓存 max-age</td><td>from disk cache</td></tr>
  <tr><td>问一下有没有变</td><td>协商缓存 304</td><td>ETag</td></tr></table>`,

  151: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>DNS</b> 查门牌号，<b>CDN</b> 就近发货，<b>负载均衡</b>把客人分给不同的窗口</div></div>
<div class="meta"><div class="emo">📮</div><div class="txt">像寄快递查地址：先翻自己的<b>通讯录</b>（缓存），没有就问<b>前台</b>（本地 DNS），前台再一级一级去问省、市、小区（根、顶级域、权威）。</div></div>
<h4 class="vt">一次 DNS 迭代查询</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#8b91a5">💾</div><b>本地缓存</b><span>浏览器 / hosts</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">🏢</div><b>本地 DNS</b><span>递归代办</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🌐</div><b>根</b><span>.</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🏷</div><b>顶级域</b><span>com.</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">✅</div><b>权威</b><span>example.com.</span></div>
</div>
<h4 class="vt">三种分配方式，前 7 个请求去了哪（哈希一行：7 个请求来自同一个用户，按用户 id 算哈希）</h4>
<div class="arr"><span class="al">轮询</span><i>A</i><i>B</i><i>C</i><i>A</i><i>B</i><i>C</i><i>A</i></div>
<div class="arr"><span class="al">加权</span><i>A</i><i>A</i><i class="z">B</i><i>A</i><i class="z">C</i><i>A</i><i>A</i></div>
<div class="arr"><span class="al">哈希</span><i>B</i><i>B</i><i>B</i><i>B</i><i>B</i><i>B</i><i>B</i></div>
<div class="duo">
  <div class="side a"><h4>四层：LVS</h4><div class="sr">只看 IP + 端口</div><div class="sr">转发 TCP 包，性能极高</div><div class="sr">不懂 URL</div></div>
  <div class="side b"><h4>七层：Nginx</h4><div class="sr">看 URL、Header、Cookie</div><div class="sr">按路径路由、HTTPS 卸载</div><div class="sr">灰度、限流</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>域名换 IP</td><td>A 记录</td><td>-</td></tr>
  <tr><td>起个别名</td><td>CNAME</td><td>路由别名</td></tr>
  <tr><td>缓存多久</td><td>TTL</td><td>max-age</td></tr>
  <tr><td>边缘节点没有就回家拿</td><td>回源</td><td>SWR 的 revalidate</td></tr>
  <tr><td>同一个用户固定去一台</td><td>一致性哈希</td><td>-</td></tr>
  <tr><td>一台机器在环上放很多点</td><td>虚拟节点</td><td>-</td></tr></table>`,

  152: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">"输入 URL"按 <b>8 步</b>讲，面试官问哪一步就<b>展开哪一步</b></div></div>
<div class="meta"><div class="emo">🧳</div><div class="txt">像网购一件衣服：先看<b>家里有没有</b>（缓存），再<b>查店铺地址</b>（DNS），<b>打电话确认</b>（握手），<b>下单发货</b>（请求响应），最后<b>拆包试穿</b>（渲染）。</div></div>
<h4 class="vt">主线 8 步（和讲解一一对应）</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#8b91a5">💾</div><b>① 查缓存</b><span>强缓存 / SW</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">📮</div><b>② DNS</b><span>域名 → IP</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🤝</div><b>③ TCP</b><span>三次握手</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔐</div><b>④ TLS</b><span>证书 + 密钥</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">📦</div><b>⑤ 请求</b><span>Nginx → BFF → Java</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">📨</div><b>⑥ 响应</b><span>状态码 / 压缩</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">🎨</div><b>⑦ 渲染</b><span>DOM → 布局 → 绘制</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#8b91a5">♻️</div><b>⑧ 复用</b><span>keep-alive</span></div>
</div>
<h4 class="vt">拿到首字节要几个 RTT（不算 DNS）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">1.1+TLS1.2</span><i style="width:100%;--c:#ff6b6b"></i><em>4 RTT ≈ 200ms</em></div>
  <div class="cup"><span class="cup-n">2+TLS1.3</span><i style="width:75%;--c:#f5b94a"></i><em>3 RTT ≈ 150ms</em></div>
  <div class="cup"><span class="cup-n">3 首次</span><i style="width:50%;--c:#6c8cff"></i><em>2 RTT ≈ 100ms</em></div>
  <div class="cup"><span class="cup-n">3 复连</span><i style="width:25%;--c:#3ecf8e"></i><em>1 RTT ≈ 50ms（0-RTT）</em></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一来一回的时间</td><td>RTT</td><td>ping 值</td></tr>
  <tr><td>收到第一个字节的时间</td><td>TTFB</td><td>Network 面板的 Waiting</td></tr>
  <tr><td>强制走 HTTPS</td><td>HSTS</td><td>-</td></tr>
  <tr><td>跨域前先问一声</td><td>CORS 预检 OPTIONS</td><td>fetch 跨域报错</td></tr>
  <tr><td>提前建好连接</td><td>preconnect</td><td>link rel="preconnect"</td></tr></table>`,

  153: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M22：<b>单元测试多而快</b>，<b>集成测试少而真</b>，mvn test 一条命令全绿</div></div>
<div class="meta"><div class="emo">🧪</div><div class="txt">像造车：零件出厂前<b>单独检测</b>（单元测试），装好整车再上<b>真实路面</b>跑一圈（Testcontainers 集成测试）。只在模拟器里跑过的车不敢卖。</div></div>
<h4 class="vt">测试金字塔：越往下越多、越快</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#ff6b6b"><b>E2E</b>浏览器点一遍</div><div class="fl-r">最慢最贵，只测主流程<em>后面再做</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>集成测试</b>@SpringBootTest</div><div class="fl-r">起完整应用 + Testcontainers 真实 MySQL<em>今天 ≥ 2 个</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>切片测试</b>@WebMvcTest</div><div class="fl-r">只加载 Controller 层，测参数校验和返回体<em>可选</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>单元测试</b>JUnit + Mockito</div><div class="fl-r">不启动 Spring，毫秒级<em>今天 ≥ 10 个</em></div></div>
  <div class="base"></div>
</div>
<h4 class="vt">今天交付三样</h4>
<div class="wk">
  <div class="wd" style="--c:#3ecf8e"><b>① 单元 + 集成测试</b>会话、权限、限流<i>正常分支 + 异常分支都要有</i></div>
  <div class="wd" style="--c:#6c8cff"><b>② 覆盖率</b>JaCoCo<i>核心业务 ≥ 60%</i></div>
  <div class="wd" style="--c:#f5b94a"><b>③ 一键全绿</b>mvn test<i>截图进 README</i></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>标记这是个测试</td><td>@Test</td><td>it() / test()</td></tr>
  <tr><td>每个测试前先准备</td><td>@BeforeEach</td><td>beforeEach</td></tr>
  <tr><td>假的依赖</td><td>@Mock</td><td>vi.fn() / jest.mock</td></tr>
  <tr><td>测试时临时起个真数据库</td><td>Testcontainers</td><td>MSW 的反面：用真服务</td></tr>
  <tr><td>测了多少代码</td><td>覆盖率 JaCoCo</td><td>istanbul / c8</td></tr></table>`,

  154: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘网络：能把<b>"输入 URL 到页面展示"</b>脱稿讲 3 分钟，这周就过关了</div></div>
<div class="meta"><div class="emo">🧅</div><div class="txt">网络像<b>洋葱</b>：HTTP 包在 TLS 里，TLS 包在 TCP 里，TCP 包在 IP 里。每一层只管自己的事，面试时一层层剥开讲。</div></div>
<h4 class="vt">本周知识按网络分层装好</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>应用层</b>HTTP/1.1 · 2 · 3、HTTPS、DNS、CDN、七层负载均衡<i>≈ fetch 能看到的部分</i></div>
  <div class="nb n2"><div class="nl"><b>传输层</b>TCP 握手挥手、TIME_WAIT、UDP、QUIC、四层负载均衡<i>≈ 浏览器帮你管的连接</i></div>
    <div class="nb n3"><div class="nl"><b>排障工具</b>top · free · df · ss · lsof · awk · jstack<i>≈ DevTools</i></div></div></div></div></div>
<h4 class="vt">今天约 2 小时</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸默画</b><span>地图 + 时序图</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>6 道题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>第 148～152 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">40'</div><b>模拟面试</b><span>Java 后端八股</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">10'</div><b>记错题</b><span>写周复盘</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>一来一回</td><td>RTT</td></tr>
  <tr><td>挂断后再等一会儿</td><td>TIME_WAIT</td></tr>
  <tr><td>一条路分多车道</td><td>HTTP/2 多路复用</td></tr>
  <tr><td>加一台机器只动一小段</td><td>一致性哈希</td></tr>
  <tr><td>合上书自己讲一遍</td><td>检索练习</td></tr></table>`,

  155: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Node 的事件循环是<b>一圈好几个窗口</b>，每办完一件事，先处理<b>插队的 nextTick 和 Promise</b></div></div>
<div class="meta"><div class="emo">🏦</div><div class="txt">像银行大厅<b>按顺序转一圈窗口</b>：定时取号、业务办理、立即办理……每个客户办完，先让 <b>VIP（nextTick）</b>和<b>预约客户（Promise）</b>插队，再叫下一位。</div></div>
<h4 class="vt">一圈事件循环的主要阶段</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">⏰</div><b>timers</b><span>setTimeout</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#8b91a5">↩</div><b>pending</b><span>系统回调</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">📥</div><b>poll</b><span>IO 回调</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">⚡</div><b>check</b><span>setImmediate</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">🔒</div><b>close</b><span>on('close')</span></div>
</div>
<h4 class="vt">在 IO 回调里注册，谁先执行</h4>
<div class="traps">
  <div class="trap ok"><code>nextTick</code><b>第 1</b><span>回调一结束马上执行</span></div>
  <div class="trap ok"><code>Promise.then</code><b>第 2</b><span>nextTick 清空后执行</span></div>
  <div class="trap"><code>immediate / timeout</code><b>第 3 / 第 4</b><span>poll 后面紧跟 check，timers 要等下一圈</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 不管 write 的返回值</b>生产比消费快<br>数据全堆在内存里</div>
  <div class="box right"><b>✅ 背压</b>write 返回 false 就暂停<br>等 drain 再写，或直接用 pipeline</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>管排队和 IO 的底层库</td><td>libuv</td><td>浏览器的事件循环实现</td></tr>
  <tr><td>最优先的插队</td><td>process.nextTick</td><td>-</td></tr>
  <tr><td>本轮 IO 后马上执行</td><td>setImmediate</td><td>-</td></tr>
  <tr><td>下游处理不过来就让上游慢点</td><td>背压 backpressure</td><td>ReadableStream 的 desiredSize</td></tr>
  <tr><td>缓冲区上限</td><td>highWaterMark</td><td>-</td></tr>
  <tr><td>自动处理背压的管道</td><td>stream.pipeline</td><td>pipeTo / pipeThrough</td></tr></table>`,

  156: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>NestJS</b> 是 TypeScript 版的 Spring，<b>Hono</b> 是极简的中间件 + 路由，它们都是<b>洋葱模型</b></div></div>
<div class="meta"><div class="emo">🧅</div><div class="txt">请求像一根<b>竹签穿洋葱</b>：从外到内穿过每一层（进），到达中心的 Controller，再从内到外穿出来（出）。最外层是异常处理，兜住一切。</div></div>
<h4 class="vt">今天代码的三层洋葱</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>异常处理</b>try / catch 包住 next()<i>≈ @RestControllerAdvice</i></div>
  <div class="nb n2"><div class="nl"><b>日志</b>进：记开始；出：记状态码<i>≈ HandlerInterceptor</i></div>
    <div class="nb n3"><div class="nl"><b>鉴权 → Controller</b>没 Token 直接抛 401<i>≈ Spring Security → @GetMapping</i></div></div></div></div></div>
<div class="duo">
  <div class="side a"><h4>☕ Spring Boot</h4><div class="sr">@Service + 构造器注入</div><div class="sr">Filter / Interceptor</div><div class="sr">@Valid 校验</div><div class="sr">@RestControllerAdvice</div></div>
  <div class="side b"><h4>🟥 NestJS / Hono</h4><div class="sr">@Injectable() / 手动 import</div><div class="sr">Middleware / app.use</div><div class="sr">ValidationPipe / zValidator</div><div class="sr">ExceptionFilter / app.onError</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ await next() 后直接写日志</b>里面抛异常时这行不执行</div>
  <div class="box right"><b>✅ try / finally</b>无论成败都执行<br>≈ Spring 的 afterCompletion</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一层层穿进去再穿出来</td><td>洋葱模型</td><td>Koa / Redux 中间件</td></tr>
  <tr><td>交给下一层</td><td>next()</td><td>Express 的 next</td></tr>
  <tr><td>框架帮你 new 好传进来</td><td>依赖注入 DI</td><td>React Context 注入</td></tr>
  <tr><td>门卫</td><td>Guard / Security</td><td>路由守卫</td></tr>
  <tr><td>参数检查</td><td>Pipe / Validation</td><td>zod 校验表单</td></tr></table>`,

  157: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">BFF 替页面<b>跑腿凑数据</b>：一次请求拿齐，<b>某个窗口关门也不耽误其他</b></div></div>
<div class="meta"><div class="emo">🛵</div><div class="txt">像<b>外卖跑腿</b>：你只下一单，跑腿同时去三家店取餐。奶茶店关门了，就把饭菜先送到，备注"奶茶暂缺"，而不是整单取消。</div></div>
<div class="sock">
  <div class="sk-c">🛵 BFF：GET /home<i>Promise.allSettled + AbortSignal.timeout</i></div>
  <div class="sk-p">
    <div class="sk">👤 用户服务 /me<i>✅ 200</i></div>
    <div class="sk">💬 会话服务 /sessions<i>✅ 200，裁剪成标题</i></div>
    <div class="sk future">📊 统计服务 /kb /usage<i>❌ 500 + 超时 → 降级为 null</i></div>
  </div>
</div>
<div class="duo">
  <div class="side a"><h4>Promise.all</h4><div class="sr">全部成功才成功</div><div class="sr bad">一个失败，整体失败</div><div class="sr">用于关键数据</div></div>
  <div class="side b"><h4>Promise.allSettled</h4><div class="sr">等全部结束</div><div class="sr ok">失败的单独降级</div><div class="sr">用于可选数据</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 以为 fetch 遇到 500 会 reject</b>失败数据被当成成功塞给前端</div>
  <div class="box right"><b>✅ 自己检查 res.ok</b>非 2xx 主动抛错，再交给 allSettled</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>给前端专门做的接口层</td><td>BFF</td><td>Next.js 的 Route Handler</td></tr>
  <tr><td>多个接口合成一个</td><td>聚合</td><td>Promise.all 一把拿</td></tr>
  <tr><td>只留需要的字段</td><td>裁剪</td><td>pick</td></tr>
  <tr><td>出问题给个保底值</td><td>降级</td><td>骨架屏 / 占位卡片</td></tr>
  <tr><td>等太久就放弃</td><td>超时 AbortSignal.timeout</td><td>AbortController</td></tr></table>`,

  158: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>SSR</b> 管"首屏是不是 HTML"，<b>RSC</b> 管"组件在哪运行"，Next.js 两个都用</div></div>
<div class="meta"><div class="emo">🏗</div><div class="txt">像<b>样板房</b>：先把装修好的房子给你看（SSR 的 HTML），再派电工接通开关（水合）。家具厂里做好的柜子（服务端组件）直接搬进来，工具不用带到你家。</div></div>
<h4 class="vt">流式 SSR + 水合的顺序</h4>
<div class="steps">
  <div class="st"><b>1</b>服务端执行组件，先把外壳和 Suspense 的 fallback 发出去</div>
  <div class="st"><b>2</b>浏览器马上画出外壳（能看，还不能点）</div>
  <div class="st"><b>3</b>慢组件渲染完，补发一段 HTML 替换占位</div>
  <div class="st"><b>4</b>下载客户端组件的 JS</div>
  <div class="st ok"><b>5</b>水合：重新执行客户端组件，绑定事件，页面可交互</div>
</div>
<div class="duo">
  <div class="side a"><h4>🖥 服务端组件（默认）</h4><div class="sr">可以 async，直接查库 / 调 Java</div><div class="sr">代码不进浏览器 bundle</div><div class="sr bad">不能用 state、effect、事件</div></div>
  <div class="side b"><h4>🖱 客户端组件 'use client'</h4><div class="sr">可以用 state、事件</div><div class="sr">也会先在服务端 SSR 一次</div><div class="sr ok">在 Payload 里只是"模块引用 + props"</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>服务端生成 HTML</td><td>SSR</td><td>renderToString</td></tr>
  <tr><td>给 HTML 接上事件</td><td>水合 hydrate</td><td>hydrateRoot</td></tr>
  <tr><td>先发外壳后补内容</td><td>流式 SSR</td><td>Suspense</td></tr>
  <tr><td>只在服务端跑的组件</td><td>Server Component</td><td>-</td></tr>
  <tr><td>服务端组件树的序列化结果</td><td>RSC Payload</td><td>-</td></tr>
  <tr><td>表单直接调服务端函数</td><td>Server Action</td><td>一个自动生成的 POST 接口</td></tr></table>`,

  159: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>Node 做跑腿和翻译</b>（IO 密集），<b>Java 做核心业务</b>（事务、CPU 密集）</div></div>
<div class="meta"><div class="emo">🍜</div><div class="txt">Node 像<b>一个超快的服务员</b>，同时照看 100 桌点单上菜；但让他亲自去<b>揉面</b>（CPU 计算），整个大厅都没人管了。揉面要交给后厨（worker / Java）。</div></div>
<h4 class="vt">今天三个实验的结果</h4>
<div class="traps">
  <div class="trap"><code>主线程算质数</code><b>心跳 0 次</b><span>计算期间所有请求排队</span></div>
  <div class="trap ok"><code>worker 线程算</code><b>心跳照常</b><span>≈ Java 交给线程池</span></div>
  <div class="trap ok"><code>100 个 IO 并发</code><b>≈ 一次的时间</b><span>等待不占 CPU，Node 的强项</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🟩 Node（BFF 层）</h4><div class="sr">SSR / RSC</div><div class="sr">接口聚合、字段裁剪</div><div class="sr">Token、SSE 透传</div><div class="sr bad">CPU 密集会卡住所有请求</div></div>
  <div class="side b"><h4>☕ Java（业务层）</h4><div class="sr">用户、权限、会话、RAG</div><div class="sr">事务、MQ、分布式</div><div class="sr">文档解析等耗时任务</div><div class="sr ok">多核并行、排障工具成熟</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>主要在等网络和磁盘</td><td>IO 密集</td><td>页面等接口返回</td></tr>
  <tr><td>主要在算</td><td>CPU 密集</td><td>长任务 Long Task</td></tr>
  <tr><td>再开一个 JS 线程</td><td>worker_threads</td><td>Web Worker</td></tr>
  <tr><td>接口字段的合同</td><td>OpenAPI</td><td>后端给的 TS 类型</td></tr></table>`,

  160: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M23：首页<b>一个请求拿齐数据</b>，统计挂了<b>其他照常显示</b></div></div>
<div class="meta"><div class="emo">🍱</div><div class="txt">像<b>便当</b>：以前米饭、菜、汤要排三次队（3 个请求），现在打包成一份便当（/api/home）。汤卖完了就空着那格贴张纸条，饭菜照样给你。</div></div>
<h4 class="vt">一次首页请求的旅程</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🌐</div><b>浏览器</b><span>GET /api/home</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🍪</div><b>读 Cookie</b><span>HttpOnly token</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🔀</div><b>并行调 Java</b><span>me / sessions / kb</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🧩</div><b>裁剪 + 降级</b><span>degraded: [kb]</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">✅</div><b>一次返回</b><span>HomeVM</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 用户信息 401 也降级</b>页面显示"游客"，掩盖了登录失效</div>
  <div class="box right"><b>✅ 关键数据失败整体返回 401</b>前端跳登录；可选数据才降级</div></div>
<h4 class="vt">今天交付三样</h4>
<div class="wk">
  <div class="wd" style="--c:#3ecf8e"><b>① /api/home</b>关键并行 + 可选降级<i>透传 Token 和 x-trace-id</i></div>
  <div class="wd" style="--c:#6c8cff"><b>② 破坏测试</b>停统计服务<i>其他照常、未登录跳转</i></div>
  <div class="wd" style="--c:#f5b94a"><b>③ 对比数据</b>请求数 + 耗时<i>写进 README</i></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>Next.js 里的接口文件</td><td>Route Handler</td><td>app/api/xxx/route.ts</td></tr>
  <tr><td>JS 读不到的 Cookie</td><td>HttpOnly</td><td>document.cookie 看不到</td></tr>
  <tr><td>同一次请求只调一次</td><td>请求内去重</td><td>React cache()</td></tr>
  <tr><td>整条链路的编号</td><td>traceId</td><td>Sentry 的 trace</td></tr></table>`,

  161: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘 Node 与 BFF：能讲清<b>"你的项目为什么要有 BFF 层，它做了什么"</b>，这周就过关了</div></div>
<div class="meta"><div class="emo">🧭</div><div class="txt">这一周是你<b>前端老本行</b>和<b>Java 新技能</b>的交汇点。面试官最爱从这里挖项目，讲清楚了，"前端转全栈"就是你的优势。</div></div>
<div class="tree">
  <div class="tn top">🟩 Next.js BFF<i>本周主线</i></div>
  <div class="tk">
    <div class="tn">事件循环与 Stream<i>nextTick → Promise → 宏任务；背压</i></div>
    <div class="tn">NestJS / Hono<i>对照 Spring；洋葱模型</i></div>
    <div class="tn">接口聚合<i>关键 all / 可选 allSettled</i></div>
    <div class="tn">SSR / RSC<i>水合、流式、Payload</i></div>
    <div class="tn shared">Node 与 Java 分工<i>IO 密集 vs 业务和事务</i></div>
  </div>
</div>
<h4 class="vt">今天约 2 小时</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸默写</b><span>地图 + 聚合代码</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>6 道题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>第 155～159 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">40'</div><b>模拟面试</b><span>项目深挖</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">10'</div><b>记错题</b><span>写周复盘</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>给前端专门做的接口层</td><td>BFF</td></tr>
  <tr><td>插队最快的回调</td><td>process.nextTick</td></tr>
  <tr><td>一层层穿进穿出</td><td>洋葱模型</td></tr>
  <tr><td>给 HTML 接上事件</td><td>水合 hydrate</td></tr>
  <tr><td>合上书自己讲一遍</td><td>检索练习</td></tr></table>`,
});
