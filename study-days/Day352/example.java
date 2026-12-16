import java.util.*;
import java.util.regex.*;

// 线上排障第一步看 GC 日志：算停顿、频率，再看 Full GC 后堆占用能不能降下来（判断是不是内存泄漏）
// Full GC 结束时新生代已清空，这时的堆占用约等于老年代占用
public class GcLogAnalyzer {
    // 示例日志，格式和 JDK 17+ 的 -Xlog:gc 一致
    static final String LOG = """
        [10.010s][info][gc] GC(1) Pause Young (Normal) (G1 Evacuation Pause) 900M->320M(2048M) 12.4ms
        [20.020s][info][gc] GC(2) Pause Young (Normal) (G1 Evacuation Pause) 1100M->520M(2048M) 15.1ms
        [30.030s][info][gc] GC(3) Pause Young (Normal) (G1 Evacuation Pause) 1300M->760M(2048M) 18.9ms
        [41.500s][info][gc] GC(4) Pause Full (G1 Compaction Pause) 1900M->1210M(2048M) 1480.2ms
        [50.100s][info][gc] GC(5) Pause Young (Normal) (G1 Evacuation Pause) 1800M->1350M(2048M) 25.7ms
        [58.800s][info][gc] GC(6) Pause Full (G1 Compaction Pause) 2000M->1530M(2048M) 1720.6ms
        """;

    static final Pattern P = Pattern.compile("\\[([\\d.]+)s].*Pause (Young|Full).* (\\d+)M->(\\d+)M\\((\\d+)M\\) ([\\d.]+)ms");

    public static void main(String[] args) {
        int young = 0, full = 0;
        double youngSum = 0, maxPause = 0, firstTs = -1, lastTs = 0;
        List<Integer> afterFull = new ArrayList<>();
        for (String line : LOG.strip().split("\n")) {
            Matcher m = P.matcher(line.strip());
            if (!m.find()) continue;
            double ts = Double.parseDouble(m.group(1)), ms = Double.parseDouble(m.group(6));
            int after = Integer.parseInt(m.group(4)), cap = Integer.parseInt(m.group(5));
            if (firstTs < 0) firstTs = ts;
            lastTs = ts;
            maxPause = Math.max(maxPause, ms);
            if (m.group(2).equals("Young")) { young++; youngSum += ms; }
            else { full++; afterFull.add(after * 100 / cap); }
        }
        System.out.printf("Young GC %d 次，平均停顿 %.1f ms%n", young, youngSum / young);
        System.out.printf("Full GC %d 次，最长停顿 %.1f ms%n", full, maxPause);
        System.out.printf("统计窗口 %.1f 秒，平均每 %.1f 秒一次 GC%n", lastTs - firstTs, (lastTs - firstTs) / (young + full - 1));
        System.out.println("每次 Full GC 后堆占用：" + afterFull + " %");
        // 判断规则：Full GC 后占用还在涨，说明对象一直被引用，回收不掉
        boolean rising = afterFull.size() >= 2 && afterFull.get(afterFull.size() - 1) > afterFull.get(0);
        if (rising && afterFull.get(afterFull.size() - 1) > 70)
            System.out.println("结论：疑似内存泄漏 → jmap dump 堆，用 MAT 看 Dominator Tree");
        else
            System.out.println("结论：更像堆偏小或突发流量 → 先调堆大小 / 看分配速率");
    }
}
