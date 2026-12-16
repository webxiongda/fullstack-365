import java.util.*;

// 线上故障模拟："接口超时 + CPU 100%"的定位过程
// 真实命令：top -Hp <pid> → printf '%x' <tid> → jstack <pid> | grep -A 10 nid=0x...
public class CpuTriage {
    // 第 1 步拿到的 top -H 输出：线程 ID 和 CPU 占用
    static final String TOP_H = """
            PID   %CPU  COMMAND
            23452 97.3  java
            23410  1.2  java
            23398  0.4  java
            """;

    // 第 3 步拿到的 jstack 片段（nid 是十六进制的线程 ID）
    static final String JSTACK = """
            "http-nio-8080-exec-7" #41 daemon prio=5 nid=0x5b9c runnable
               at java.util.regex.Pattern$Loop.match(Pattern.java:4785)
               at java.util.regex.Matcher.matches(Matcher.java:712)
               at com.demo.UserService.checkEmail(UserService.java:58)
               at com.demo.UserController.register(UserController.java:31)

            "http-nio-8080-exec-2" #36 daemon prio=5 nid=0x5b72 waiting on condition
               at sun.misc.Unsafe.park(Native Method)
               at java.util.concurrent.locks.LockSupport.park(LockSupport.java:175)
            """;

    public static void main(String[] args) {
        // 第 1 步：找最耗 CPU 的线程
        String[] best = TOP_H.lines().skip(1).map(String::trim).map(l -> l.split("\\s+"))
                .max(Comparator.comparingDouble(p -> Double.parseDouble(p[1]))).orElseThrow();
        int tid = Integer.parseInt(best[0]);
        System.out.println("① 最耗 CPU 的线程：tid=" + tid + "，CPU " + best[1] + "%");

        // 第 2 步：十进制转十六进制，才能在 jstack 里搜到
        String nid = "nid=0x" + Integer.toHexString(tid);
        System.out.println("② 转十六进制：" + nid);

        // 第 3 步：在线程栈里找到这个线程，打印它在干什么
        List<String> block = new ArrayList<>();
        boolean in = false;
        for (String line : JSTACK.lines().toList()) {
            if (line.startsWith("\"")) in = line.contains(nid);
            if (in && !line.isBlank()) block.add(line);
        }
        System.out.println("③ 线程栈：");
        block.forEach(l -> System.out.println("   " + l.trim()));

        // 第 4 步：从栈顶往下找第一行业务代码
        String bizFrame = block.stream().filter(l -> l.contains("com.demo")).findFirst().orElse("未找到");
        System.out.println("④ 第一行业务代码：" + bizFrame.trim());
        boolean regex = block.stream().anyMatch(l -> l.contains("regex"));
        System.out.println("⑤ 结论：" + (regex ? "正则回溯爆炸（ReDoS），先限流 / 回滚，再改正则或加长度校验" : "继续看 GC 和锁"));
    }
}
