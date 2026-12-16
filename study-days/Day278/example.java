import java.util.*;

// 压测报告计算：QPS、平均值、P50 / P90 / P99、错误率、利特尔法则
// 样本是固定数据，代替 JMeter / wrk 导出的结果
public class LoadReport {
    public static void main(String[] args) {
        // 100 个请求的耗时（ms）：大部分 20～69ms，混入 3 个慢请求
        long[] rt = new long[100];
        for (int i = 0; i < 100; i++) rt[i] = 20 + (i * 37) % 50;
        rt[17] = 480; rt[58] = 950; rt[91] = 1200;   // 慢 SQL、Full GC、下游抖动
        boolean[] error = new boolean[100];
        error[58] = true; error[91] = true;          // 其中 2 个超时报错

        // 每秒完成的请求数（压测 10 秒，总共 2400 个请求）
        int[] perSecond = {180, 230, 250, 255, 248, 252, 246, 250, 249, 240};
        int total = Arrays.stream(perSecond).sum();
        System.out.println("总请求：" + total + "，压测 " + perSecond.length + " 秒");
        System.out.println("平均 QPS：" + total / perSecond.length);
        System.out.println("稳态 QPS（去掉第 1 秒爬坡）：" + Arrays.stream(perSecond).skip(1).sum() / (perSecond.length - 1));

        long sum = Arrays.stream(rt).sum();
        System.out.printf("平均耗时：%.1f ms%n", sum / 100.0);
        long[] sorted = rt.clone();
        Arrays.sort(sorted);
        for (int p : new int[]{50, 90, 99}) {
            // 最近排名法：第 ceil(p% × N) 个
            int rank = (int) Math.ceil(p / 100.0 * sorted.length);
            System.out.println("P" + p + "：" + sorted[rank - 1] + " ms");
        }
        System.out.println("最大值：" + sorted[sorted.length - 1] + " ms");

        long errors = 0;
        for (boolean e : error) if (e) errors++;
        System.out.printf("错误率：%.1f%%%n", errors * 100.0 / error.length);

        // 利特尔法则：系统里同时在处理的请求数 = QPS × 平均耗时（秒）
        double avgSec = sum / 100.0 / 1000;
        System.out.printf("需要的并发数 ≈ 250 × %.4f = %.1f%n", avgSec, 250 * avgSec);
        // 反推：200 个线程、平均 50ms，理论 QPS 上限
        System.out.println("200 线程 × 平均 50ms 的理论 QPS 上限：" + 200 * 1000 / 50);
    }
}
